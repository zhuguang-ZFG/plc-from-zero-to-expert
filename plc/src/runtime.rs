use crate::compiler::{evaluate, BlockKind, Op, Program, Target};
use crate::{Diagnostic, Location, Plant, PlantKind, Value};
use std::collections::VecDeque;
use std::sync::Arc;

// Evidence belongs to the scan and is shared by snapshots, never inferred from final memory.
#[derive(Debug, Clone, PartialEq, Eq)]
struct Evidence {
    pc: usize,
    at: Location,
    reads: Vec<(usize, Value)>,
    writes: Vec<(usize, Value, Value)>,
}
impl Evidence {
    fn cost(&self) -> usize {
        4 + self.reads.len() + self.writes.len() * 2
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Phase {
    Ready,
    Sample,
    Execute,
    Executed,
    Refresh,
    Fault,
}
impl Phase {
    pub fn name(self) -> &'static str {
        match self {
            Self::Ready => "ready",
            Self::Sample => "sample",
            Self::Execute => "execute",
            Self::Executed => "executed",
            Self::Refresh => "refresh",
            Self::Fault => "fault",
        }
    }
}
#[derive(Debug, Clone, PartialEq, Eq, Default)]
struct BlockState {
    since: Option<u64>,
    calls: u64,
    previous: bool,
}
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub struct ScanTiming {
    pub jitter_ms: u32,
    pub input_ms: u32,
    pub instruction_us: u32,
    pub output_ms: u32,
    pub watchdog_ms: u32,
}

// Keep the latest completed overrun even after its history entry is evicted.
// Snapshots share the immutable I/O image until another deadline is missed.
#[derive(Debug, PartialEq, Eq)]
struct Overrun {
    scan: u64,
    start: u64,
    planned: u32,
    elapsed_us: u64,
    io: Vec<(usize, Value)>,
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
struct ScanClock {
    timing: ScanTiming,
    start: u64,
    interval: u64,
    planned: u32,
    elapsed_us: u64,
    random: u32,
    sampled_edges: u64,
    completed: u64,
    overruns: u64,
    peak_us: u64,
    worst_late_us: u64,
    last_overrun: Option<Arc<Overrun>>,
}

impl ScanClock {
    // Only a successful terminal refresh closes a scan. Faults and partial
    // instruction steps must not affect the completed-scan statistics.
    fn finish_cycle(&mut self, scan: u64, program: &Program, memory: &[Value], outputs: &[Value]) {
        self.completed += 1;
        self.peak_us = self.peak_us.max(self.elapsed_us);
        let late = self
            .elapsed_us
            .saturating_sub(u64::from(self.planned) * 1000);
        if late > 0 {
            self.overruns += 1;
            let io = program
                .variables
                .iter()
                .enumerate()
                .filter_map(|(i, v)| match v.scope {
                    "input" => Some((i, memory[i])),
                    "output" => Some((i, outputs[i])),
                    _ => None,
                })
                .collect();
            self.last_overrun = Some(Arc::new(Overrun {
                scan,
                start: self.start,
                planned: self.planned,
                elapsed_us: self.elapsed_us,
                io,
            }));
            self.worst_late_us = self.worst_late_us.max(late);
        }
    }
    fn start_cycle(&mut self, now: u64, period: u32, first: bool) {
        self.interval = if first { 0 } else { now - self.start };
        self.start = now;
        self.elapsed_us = 0;
        let jitter = self.timing.jitter_ms;
        // Reproducible schedule, independent of playback speed and scan batching.
        self.random = self.random.wrapping_mul(1664525).wrapping_add(1013904223);
        self.planned = period - jitter + (self.random >> 8) % (2 * jitter + 1);
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
struct State {
    memory: Vec<Value>,
    external: Vec<Value>,
    outputs: Vec<Value>,
    blocks: Vec<BlockState>,
    now: u64,
    scans: u64,
    pc: usize,
    phase: Phase,
    at: Location,
    fault: Option<Diagnostic>,
    plant: Plant,
    period: u32,
    clock: ScanClock,
    evidence: VecDeque<Arc<Evidence>>,
    evidence_truncated: bool,
}
#[derive(Debug, Clone)]
pub struct Snapshot {
    program: Arc<Program>,
    state: State,
}
#[derive(Debug, Clone)]
pub struct Simulator {
    pub(crate) program: Arc<Program>,
    state: State,
}
impl Simulator {
    pub fn new(program: Program, period_ms: u32) -> Result<Self, Diagnostic> {
        if !(1..=1000).contains(&period_ms) {
            return Err(Diagnostic::new(
                "E_PERIOD",
                Location::default(),
                "扫描周期需要在 1..1000 ms",
            ));
        }
        let memory: Vec<_> = program.variables.iter().map(|v| v.initial).collect();
        let blocks = vec![BlockState::default(); program.blocks.len()];
        Ok(Self {
            program: Arc::new(program),
            state: State {
                external: memory.clone(),
                outputs: memory.clone(),
                memory,
                blocks,
                now: 0,
                scans: 0,
                pc: 0,
                phase: Phase::Ready,
                at: Location::default(),
                fault: None,
                plant: Plant::default(),
                period: period_ms,
                clock: ScanClock::default(),
                evidence: VecDeque::new(),
                evidence_truncated: false,
            },
        })
    }
    pub fn program(&self) -> &Program {
        &self.program
    }
    pub fn phase(&self) -> Phase {
        self.state.phase
    }
    pub fn time(&self) -> u64 {
        self.state.now
    }
    pub fn scans(&self) -> u64 {
        self.state.scans
    }
    pub fn location(&self) -> Location {
        self.state.at
    }
    pub fn fault(&self) -> Option<&Diagnostic> {
        self.state.fault.as_ref()
    }
    pub fn plant(&self) -> &Plant {
        &self.state.plant
    }
    pub fn set_timing(&mut self, period: u32, timing: ScanTiming) -> Result<(), Diagnostic> {
        if self.state.scans != 0
            || !(1..=1000).contains(&period)
            || timing.jitter_ms >= period
            || timing.input_ms > 1000
            || timing.output_ms > 1000
            || timing.instruction_us > 1000
            || timing.watchdog_ms > 60000
        {
            return Err(Diagnostic::new(
                "E_PERIOD",
                self.state.at,
                "请先复位，确认周期为 1～1000 ms、抖动小于周期，且执行与传输时间在范围内",
            ));
        }
        self.state.period = period;
        self.state.clock = ScanClock {
            timing,
            ..ScanClock::default()
        };
        Ok(())
    }
    pub fn set_plant(&mut self, plant: Plant) -> Result<(), Diagnostic> {
        if self.state.scans != 0 {
            return Err(Diagnostic::new(
                "E_STATE",
                Location::default(),
                "设备配置需要先重置仿真",
            ));
        }
        self.state.plant = plant;
        Ok(())
    }
    pub fn set_faults(&mut self, jam: bool, feedback_failure: bool, sensor_stuck: bool) {
        self.state.plant.jam = jam;
        self.state.plant.feedback_failure = feedback_failure;
        self.state.plant.sensor_stuck = sensor_stuck;
    }
    pub fn set_drive_failure(&mut self, failed: bool) {
        self.state.plant.drive_failure = failed;
    }
    pub fn get(&self, name: &str) -> Result<Value, Diagnostic> {
        Ok(self.state.memory[self.program.slot(name, self.state.at)?])
    }
    pub fn external(&self, name: &str) -> Result<Value, Diagnostic> {
        Ok(self.state.external[self.program.slot(name, self.state.at)?])
    }
    pub fn output(&self, name: &str) -> Result<Value, Diagnostic> {
        let slot = self.program.slot(name, self.state.at)?;
        if self.program.variables[slot].scope != "output" {
            return Err(Diagnostic::new(
                "E_OUTPUT",
                self.state.at,
                "变量不是输出映像",
            ));
        }
        Ok(self.state.outputs[slot])
    }
    pub fn set_input(&mut self, name: &str, value: Value) -> Result<(), Diagnostic> {
        let slot = self.program.slot(name, self.state.at)?;
        let variable = &self.program.variables[slot];
        if variable.scope != "input" || variable.ty != value.ty() {
            return Err(Diagnostic::new(
                "E_INPUT",
                self.state.at,
                "只能按声明类型设置外部输入",
            ));
        }
        self.state.external[slot] = value;
        Ok(())
    }
    pub fn snapshot(&self) -> Snapshot {
        Snapshot {
            program: Arc::clone(&self.program),
            state: self.state.clone(),
        }
    }
    pub fn restore(&mut self, snapshot: &Snapshot) -> Result<(), Diagnostic> {
        if !Arc::ptr_eq(&self.program, &snapshot.program) {
            return Err(Diagnostic::new(
                "E_SNAPSHOT",
                self.state.at,
                "快照不属于当前程序实例",
            ));
        }
        self.state = snapshot.state.clone();
        Ok(())
    }
    pub fn reset(&mut self) {
        let plant = self.state.plant.reset_model();
        let memory: Vec<_> = self.program.variables.iter().map(|v| v.initial).collect();
        self.state = State {
            external: memory.clone(),
            outputs: memory.clone(),
            memory,
            blocks: vec![BlockState::default(); self.program.blocks.len()],
            now: 0,
            scans: 0,
            pc: 0,
            phase: Phase::Ready,
            at: Location::default(),
            fault: None,
            plant,
            period: self.state.period,
            clock: ScanClock {
                timing: self.state.clock.timing,
                ..ScanClock::default()
            },
            evidence: VecDeque::new(),
            evidence_truncated: false,
        };
    }
    fn bind_input(&mut self, name: &str, value: bool) {
        if let Some(&slot) = self.program.names.get(&name.to_ascii_uppercase()) {
            if self.program.variables[slot].scope == "input"
                && self.program.variables[slot].ty == crate::Type::Bool
            {
                self.state.external[slot] = Value::Bool(value);
            }
        }
    }
    fn bind_number(&mut self, name: &str, value: i32) {
        if let Some(&slot) = self.program.names.get(&name.to_ascii_uppercase()) {
            if self.program.variables[slot].scope == "input"
                && self.program.variables[slot].ty == crate::Type::Int
            {
                self.state.external[slot] = Value::Int(value.clamp(-32768, 32767) as i16);
            }
        }
    }
    fn terminal(&self, name: &str) -> Option<Value> {
        self.program
            .names
            .get(&name.to_ascii_uppercase())
            .filter(|&&slot| self.program.variables[slot].scope == "output")
            .map(|&slot| self.state.outputs[slot])
    }
    fn charge(&mut self, us: u32, finish: bool) -> Result<(), Diagnostic> {
        let clock = &mut self.state.clock;
        clock.elapsed_us += u64::from(us);
        let limit = u64::from(clock.timing.watchdog_ms) * 1000;
        let expired = limit != 0 && clock.elapsed_us > limit;
        if expired {
            clock.elapsed_us = limit;
        }
        // Accumulate fractional instruction costs. Round only the final refresh up.
        let ms = if finish {
            clock.elapsed_us.div_ceil(1000)
        } else {
            clock.elapsed_us / 1000
        };
        let end = clock
            .start
            .checked_add(ms)
            .ok_or_else(|| Diagnostic::new("E_TIME", self.state.at, "虚拟时间超出范围"))?;
        if end > self.state.now {
            self.state.plant.advance(end);
            self.state.now = end;
        }
        if expired {
            let fault = Diagnostic::new(
                "R_WATCHDOG",
                self.state.at,
                "扫描看门狗超时，已暂停并保留上次刷新的输出。请复位后检查任务耗时。",
            );
            self.state.phase = Phase::Fault;
            self.state.fault = Some(fault.clone());
            return Err(fault);
        }
        Ok(())
    }
    fn sample(&mut self, now: u64) -> Result<(), Diagnostic> {
        if (self.state.scans > 0 && (now <= self.state.clock.start || now < self.state.now))
            || now.saturating_sub(self.state.now) > 60_000
        {
            return Err(Diagnostic::new(
                "E_TIME",
                self.state.at,
                "时间必须严格递增，单次推进不能超过 60000 ms",
            ));
        }
        self.state.plant.advance(now);
        self.state.now = now;
        self.state
            .clock
            .start_cycle(now, self.state.period, self.state.scans == 0);
        if self.state.plant.enabled {
            let plant = &self.state.plant;
            let (sensor, feedback, extended, retracted, kind) = (
                plant.sensor,
                plant.reported_feedback(),
                plant.extended,
                plant.retracted,
                plant.kind,
            );
            self.bind_input("xFeedback", feedback);
            if matches!(kind, PlantKind::Conveyor | PlantKind::Line) {
                self.bind_input("xPhotoBlocked", sensor);
                let edges = self.state.plant.photo_edges;
                self.bind_input("xPhotoPulse", edges != self.state.clock.sampled_edges);
                self.bind_number("iPhotoCount", (edges % 32768) as i32);
                self.state.clock.sampled_edges = edges;
                if self.state.plant.motor.is_some() {
                    self.bind_input("xOverload", self.state.plant.overload);
                }
            }
            if kind == PlantKind::Line {
                self.bind_input("xStopped", self.state.plant.stopped());
                self.bind_number("iSorted", (self.state.plant.sorted % 32768) as i32);
            }
            if matches!(kind, PlantKind::Cylinder | PlantKind::Line) {
                self.bind_input("xExtended", extended);
                self.bind_input("xRetracted", retracted);
            }
            let plant = &self.state.plant;
            let proximity = plant.proximity;
            let ready = plant.reported_feedback() && !plant.motion.alarm;
            let in_position = plant.motion.in_position;
            let alarm = plant.motion.alarm;
            let gripped = plant.motion.gripper_closed;
            let workpiece_held = plant.motion.cell.holding();
            let collision = !plant.motion.cell.contact.is_empty();
            let position = if kind == PlantKind::Stepper {
                plant.motion.axes[0].position
            } else {
                plant.position
            };
            let joints: Vec<_> = plant.motion.axes.iter().map(|a| a.position).collect();
            self.bind_input("xProximity", proximity);
            if matches!(kind, PlantKind::Servo | PlantKind::Stepper | PlantKind::Arm) {
                self.bind_input("xAxisReady", ready);
                self.bind_input("xInPosition", in_position);
                self.bind_input("xAxisFault", alarm);
                self.bind_number("iActualPosition", position);
                if kind == PlantKind::Arm {
                    self.bind_input("xGripperClosed", gripped);
                    self.bind_input("xWorkpieceHeld", workpiece_held);
                    self.bind_input("xArmCollision", collision);
                    for (index, position) in joints.iter().enumerate() {
                        self.bind_number(&format!("iActualJoint{}", index + 1), *position);
                    }
                }
            }
            if kind == PlantKind::Stepper {
                let motion = &self.state.plant.motion;
                let (busy, done, error, hz, sent, hsc) = (
                    motion.pto.busy,
                    motion.pto.done,
                    motion.pto.error,
                    motion.pto.hz,
                    motion.pto.sent,
                    motion.hsc,
                );
                self.bind_input("xPtoBusy", busy);
                self.bind_input("xPtoDone", done);
                self.bind_input("xPtoError", error);
                self.bind_number("iActualHz", hz);
                self.bind_number("iPtoSent", sent);
                self.bind_input("xHscOverflow", i16::try_from(hsc).is_err());
                self.bind_number("iHscCount", hsc.clamp(-32768, 32767) as i32);
            }
            if kind == PlantKind::Servo {
                self.bind_input("xExtended", extended);
                self.bind_input("xRetracted", retracted);
            }
        }
        for (i, v) in self.program.variables.iter().enumerate() {
            if v.scope == "input" {
                self.state.memory[i] = self.state.external[i];
            }
        }
        self.state.scans += 1;
        self.state.pc = 0;
        self.state.evidence.clear();
        self.state.evidence_truncated = false;
        self.state.phase = Phase::Sample;
        self.state.at = Location::default();
        self.charge(self.state.clock.timing.input_ms * 1000, false)
    }
    fn refresh(&mut self) -> Result<(), Diagnostic> {
        self.state.at = Location::default();
        self.charge(self.state.clock.timing.output_ms * 1000, true)?;
        for (i, v) in self.program.variables.iter().enumerate() {
            if v.scope == "output" {
                self.state.outputs[i] = self.state.memory[i];
            }
        }
        let kind = self.state.plant.kind;
        let bool_output = |name: &str| self.terminal(name).is_some_and(Value::boolean);
        let command = match kind {
            PlantKind::Cylinder => bool_output("xExtend"),
            PlantKind::Servo | PlantKind::Arm => bool_output("xAxisEnable"),
            PlantKind::Stepper => bool_output("xStepEnable"),
            _ => ["xForward", "xMotor", "xRun"]
                .iter()
                .find_map(|name| self.terminal(name))
                .is_some_and(Value::boolean),
        };
        let reverse = kind == PlantKind::Conveyor && bool_output("xReverse");
        let reset = bool_output("xAxisReset");
        let motor_reset = bool_output("xMotorReset");
        let extend = bool_output("xExtend");
        let pulse = bool_output("xStep");
        let direction = bool_output("xDirection");
        let hsc_reset = bool_output("xHscReset");
        let number = |name| match self.terminal(name) {
            Some(Value::Int(v)) => v,
            _ => 0,
        };
        let train = if kind == PlantKind::Stepper && self.terminal("xPtoStart").is_some() {
            Some(crate::motion::PulseCommand {
                start: bool_output("xPtoStart"),
                stop: bool_output("xPtoStop"),
                forward: direction,
                steps: number("iPtoSteps"),
                hz: number("iPtoHz"),
                accel: number("iPtoAccel"),
                decel: number("iPtoDecel"),
            })
        } else {
            None
        };
        let grip = bool_output("xGrip");
        let targets: Vec<_> = (0..if kind == PlantKind::Arm { 6 } else { 1 })
            .map(|index| {
                let name = if kind == PlantKind::Arm {
                    format!("iJoint{}", index + 1)
                } else {
                    "iTargetPosition".into()
                };
                match self.terminal(&name) {
                    Some(Value::Int(v)) => i32::from(v),
                    _ => 0,
                }
            })
            .collect();
        let plant = &mut self.state.plant;
        if plant.motor.is_some() {
            plant.motor_reset(motor_reset, !command && !reverse);
        }
        plant.commit(command, reverse, self.state.now);
        if plant.enabled {
            plant.push_command(extend, self.state.now);
            if matches!(kind, PlantKind::Servo | PlantKind::Arm) {
                plant
                    .motion
                    .targets(&targets, kind == PlantKind::Arm, plant.stroke, reset);
                plant.motion.grip(grip, self.state.now);
            }
            if kind == PlantKind::Stepper {
                plant.motion.reset_counter(hsc_reset);
                if let Some(c) = train {
                    plant.motion.position_command(c, command);
                } else {
                    plant.motion.pulse(
                        command && plant.feedback && !plant.drive_failure,
                        pulse,
                        direction,
                        plant.jam,
                    );
                }
            }
        }
        self.state.clock.finish_cycle(
            self.state.scans,
            &self.program,
            &self.state.memory,
            &self.state.outputs,
        );
        self.state.phase = Phase::Refresh;
        self.state.at = Location::default();
        Ok(())
    }
    // Serialize once per reply, never once per history entry.
    pub(crate) fn overrun_json(&self) -> Option<String> {
        let clock = &self.state.clock;
        let event = clock.last_overrun.as_ref()?;
        let io = event
            .io
            .iter()
            .map(|&(slot, value)| {
                let v = &self.program.variables[slot];
                format!(
                    r#"{{"name":{},"scope":{},"value":{}}}"#,
                    crate::quote(&v.name),
                    crate::quote(v.scope),
                    value.json()
                )
            })
            .collect::<Vec<_>>()
            .join(",");
        let input_us = u64::from(clock.timing.input_ms) * 1000;
        let output_us = u64::from(clock.timing.output_ms) * 1000;
        Some(format!(
            r#"{{"scan":{},"start":{},"planned":{},"elapsedUs":{},"inputUs":{},"executionUs":{},"outputUs":{},"io":[{}]}}"#,
            event.scan,
            event.start,
            event.planned,
            event.elapsed_us,
            input_us,
            event.elapsed_us - input_us - output_us,
            output_us,
            io
        ))
    }
    pub(crate) fn next_start(&self) -> Result<u64, Diagnostic> {
        if self.state.phase != Phase::Refresh {
            return Ok(self.state.now);
        }
        self.state
            .clock
            .start
            .checked_add(u64::from(self.state.clock.planned))
            .map(|t| t.max(self.state.now))
            .ok_or_else(|| Diagnostic::new("E_TIME", self.state.at, "虚拟时间超出范围"))
    }
    // The scheduler owns elapsed CPU time. Its isolated VMs use zero scan costs
    // and observe the virtual wall clock when each instruction completes.
    pub(crate) fn task_sample(&mut self, ms: u32) -> Result<(), Diagnostic> {
        self.sample(u64::from(ms))
    }
    pub(crate) fn pending_location(&self) -> Location {
        self.program
            .code
            .get(self.state.pc)
            .map_or_else(Location::default, |i| i.at)
    }
    pub(crate) fn task_instruction(&mut self, ms: u32) -> Result<(), Diagnostic> {
        self.state.now = u64::from(ms);
        self.step()
    }
    pub fn step(&mut self) -> Result<(), Diagnostic> {
        if let Some(fault) = &self.state.fault {
            return Err(fault.clone());
        }
        match self.state.phase {
            Phase::Ready | Phase::Refresh => self.sample(self.next_start()?),
            Phase::Sample | Phase::Execute => {
                if self.state.pc >= self.program.code.len() {
                    return self.refresh();
                }
                let instruction = self.program.code[self.state.pc].clone();
                self.state.at = instruction.at;
                self.charge(self.state.clock.timing.instruction_us, false)?;
                let mut evidence = Evidence {
                    pc: self.state.pc,
                    at: instruction.at,
                    reads: Vec::new(),
                    writes: Vec::new(),
                };
                self.state.pc += 1;
                if let Err(error) = self.execute(instruction.op, &mut evidence) {
                    self.state.pc -= 1;
                    self.state.at = error.location;
                    self.state.phase = Phase::Fault;
                    self.state.fault = Some(error.clone());
                    return Err(error);
                }
                self.state.phase = Phase::Execute;
                for (slot, _, value) in &mut evidence.writes {
                    *value = self.state.memory[*slot];
                }
                self.state.evidence.push_back(Arc::new(evidence));
                while self.state.evidence.len() > 64
                    || self.state.evidence.iter().map(|e| e.cost()).sum::<usize>() > 2048
                {
                    self.state.evidence.pop_front();
                    self.state.evidence_truncated = true;
                }
                if self.state.pc >= self.program.code.len() {
                    self.state.phase = Phase::Executed;
                }
                Ok(())
            }
            Phase::Executed => self.refresh(),
            Phase::Fault => unreachable!(),
        }
    }
    // Evaluate all fallible expressions before committing any writes, including
    // every argument of a block. On failure the caller only restores the PC.
    fn execute(&mut self, op: Op, evidence: &mut Evidence) -> Result<(), Diagnostic> {
        match op {
            Op::Store(target, code) => {
                let slot = match target {
                    Target::Direct(i) => i,
                    Target::Indexed(access, index) => access.slot(
                        evaluate(&index, &self.state.memory, &mut evidence.reads)?,
                        "R_BOUNDS",
                    )?,
                };
                let value = evaluate(&code, &self.state.memory, &mut evidence.reads)?;
                let old = self.state.memory[slot];
                evidence.writes.push((slot, old, value));
                self.state.memory[slot] = value;
            }
            Op::Branch(code, target) => {
                if !evaluate(&code, &self.state.memory, &mut evidence.reads)?.boolean() {
                    self.state.pc = target;
                }
            }
            Op::Jump(target) => self.state.pc = target,
            Op::Call(index, args) => {
                let args: Vec<_> = args
                    .iter()
                    .map(|(slot, code)| {
                        Ok((
                            *slot,
                            evaluate(code, &self.state.memory, &mut evidence.reads)?,
                        ))
                    })
                    .collect::<Result<_, Diagnostic>>()?;
                for &slot in self.program.blocks[index].pins.values() {
                    let old = self.state.memory[slot];
                    evidence.writes.push((slot, old, old));
                }
                for (slot, value) in args {
                    self.state.memory[slot] = value;
                }
                let block = &self.program.blocks[index];
                let pins = &block.pins;
                let memory = &mut self.state.memory;
                let state = &mut self.state.blocks[index];
                state.calls += 1;
                match block.kind {
                    BlockKind::Custom => {} // The body follows this input transfer.
                    BlockKind::Ton => {
                        let level = memory[pins["IN"]].boolean();
                        let Value::Time(pt) = memory[pins["PT"]] else {
                            unreachable!()
                        };
                        if !level {
                            state.since = None;
                        } else if state.since.is_none() {
                            state.since = Some(self.state.now);
                        }
                        let elapsed = state
                            .since
                            .map(|since| self.state.now - since)
                            .unwrap_or(0)
                            .min(u64::from(pt)) as u32;
                        memory[pins["ET"]] = Value::Time(elapsed);
                        memory[pins["Q"]] = Value::Bool(level && elapsed >= pt);
                    }
                    BlockKind::Tof => {
                        let level = memory[pins["IN"]].boolean();
                        let Value::Time(pt) = memory[pins["PT"]] else {
                            unreachable!()
                        };
                        if level {
                            state.since = None;
                            state.previous = true;
                            memory[pins["ET"]] = Value::Time(0);
                            memory[pins["Q"]] = Value::Bool(true);
                        } else {
                            if state.previous {
                                state.previous = false;
                                state.since = Some(self.state.now);
                            }
                            let (elapsed, q) = state
                                .since
                                .map(|since| {
                                    let elapsed = (self.state.now - since).min(u64::from(pt));
                                    (elapsed, elapsed < u64::from(pt))
                                })
                                .unwrap_or((0, false));
                            memory[pins["ET"]] = Value::Time(elapsed as u32);
                            memory[pins["Q"]] = Value::Bool(q);
                        }
                    }
                    BlockKind::Tp => {
                        let level = memory[pins["IN"]].boolean();
                        let Value::Time(pt) = memory[pins["PT"]] else {
                            unreachable!()
                        };
                        if let Some(since) = state.since {
                            let elapsed = (self.state.now - since).min(u64::from(pt));
                            memory[pins["ET"]] = Value::Time(elapsed as u32);
                            if elapsed >= u64::from(pt) {
                                state.since = None;
                                memory[pins["Q"]] = Value::Bool(false);
                            } else {
                                memory[pins["Q"]] = Value::Bool(true);
                            }
                        } else {
                            memory[pins["ET"]] = Value::Time(0);
                            memory[pins["Q"]] = Value::Bool(false);
                            if level && !state.previous && pt > 0 {
                                state.since = Some(self.state.now);
                                memory[pins["Q"]] = Value::Bool(true);
                            }
                        }
                        state.previous = level;
                    }
                    BlockKind::Edge => {
                        let level = memory[pins["CLK"]].boolean();
                        memory[pins["Q"]] = Value::Bool(level && !memory[pins["M"]].boolean());
                        memory[pins["M"]] = Value::Bool(level);
                    }
                    BlockKind::Ctu => {
                        let level = memory[pins["CU"]].boolean();
                        let previous = memory[pins["M"]].boolean();
                        let Value::Int(mut cv) = memory[pins["CV"]] else {
                            unreachable!()
                        };
                        let Value::Int(pv) = memory[pins["PV"]] else {
                            unreachable!()
                        };
                        if memory[pins["RESET"]].boolean() {
                            cv = 0;
                        } else if level && !previous {
                            cv = cv.saturating_add(1);
                        }
                        memory[pins["CV"]] = Value::Int(cv);
                        memory[pins["Q"]] = Value::Bool(cv >= pv);
                        memory[pins["M"]] = Value::Bool(level);
                    }
                }
            }
        }
        Ok(())
    }
    pub fn scan(&mut self) -> Result<(), Diagnostic> {
        self.step()?;
        for _ in 0..20_002 {
            if self.state.phase == Phase::Refresh {
                return Ok(());
            }
            self.step()?;
        }
        Err(Diagnostic::new(
            "R_BUDGET",
            self.state.at,
            "扫描执行预算耗尽",
        ))
    }
    /// Execute one source group; sampling and output refresh remain separate steps.
    pub fn step_network(&mut self, ends: &[usize]) -> Result<(), Diagnostic> {
        if ends.is_empty()
            || ends.len() > 24
            || ends.windows(2).any(|pair| pair[0] >= pair[1])
            || ends
                .iter()
                .any(|line| !self.program.code.iter().any(|i| i.at.line == *line))
            || self.program.code.last().map(|i| i.at.line) != ends.last().copied()
        {
            return Err(Diagnostic::new(
                "E_NETWORK",
                self.state.at,
                "网络结束行无效，请重新生成并编译梯形图",
            ));
        }
        if !matches!(self.state.phase, Phase::Sample | Phase::Execute) {
            return self.step();
        }
        let Some(instruction) = self.program.code.get(self.state.pc) else {
            return self.step();
        };
        let end = *ends
            .iter()
            .find(|&&line| line >= instruction.at.line)
            .expect("validated final line");
        for _ in 0..20_002 {
            self.step()?;
            if self.state.phase != Phase::Execute
                || self
                    .program
                    .code
                    .get(self.state.pc)
                    .is_none_or(|i| i.at.line > end)
            {
                return Ok(());
            }
        }
        Err(Diagnostic::new(
            "R_BUDGET",
            self.state.at,
            "网络执行预算耗尽",
        ))
    }
    pub fn scan_at(&mut self, now: u64) -> Result<(), Diagnostic> {
        if !matches!(self.phase(), Phase::Ready | Phase::Refresh) {
            return Err(Diagnostic::new(
                "E_STATE",
                self.state.at,
                "请先完成当前扫描",
            ));
        }
        self.sample(now)?;
        for _ in 0..20_002 {
            if self.state.phase == Phase::Refresh {
                return Ok(());
            }
            self.step()?;
        }
        Err(Diagnostic::new(
            "R_BUDGET",
            self.state.at,
            "扫描执行预算耗尽",
        ))
    }
    pub fn json(&self) -> String {
        state_json(&self.program, &self.state)
    }
}
impl Snapshot {
    pub(crate) fn cost(&self) -> usize {
        192 + self.state.plant.parcels.len()
            + self.state.memory.len() * 3
            + self.state.evidence.iter().map(|e| e.cost()).sum::<usize>()
    }
    pub fn json(&self) -> String {
        state_json(&self.program, &self.state)
    }
}
fn state_json(program: &Program, state: &State) -> String {
    use crate::quote;
    let variables = program
        .variables
        .iter()
        .enumerate()
        .map(|(i, v)| {
            format!(
                r#"{{"name":{},"type":{},"scope":{},"value":{},"external":{},"output":{}}}"#,
                quote(&v.name),
                quote(match v.ty {
                    crate::Type::Bool => "BOOL",
                    crate::Type::Int => "INT",
                    crate::Type::Time => "TIME",
                }),
                quote(v.scope),
                state.memory[i].json(),
                if v.scope == "input" {
                    state.external[i].json()
                } else {
                    "null".into()
                },
                if v.scope == "output" {
                    state.outputs[i].json()
                } else {
                    "null".into()
                }
            )
        })
        .collect::<Vec<_>>()
        .join(",");
    let evidence = state
        .evidence
        .iter()
        .map(|e| {
            let reads = e
                .reads
                .iter()
                .map(|(slot, value)| {
                    format!(
                        r#"{{"name":{},"value":{}}}"#,
                        quote(&program.variables[*slot].name),
                        value.json()
                    )
                })
                .collect::<Vec<_>>()
                .join(",");
            let writes = e
                .writes
                .iter()
                .map(|(slot, before, after)| {
                    format!(
                        r#"{{"name":{},"before":{},"after":{}}}"#,
                        quote(&program.variables[*slot].name),
                        before.json(),
                        after.json()
                    )
                })
                .collect::<Vec<_>>()
                .join(",");
            format!(
                r#"{{"pc":{},"line":{},"column":{},"reads":[{}],"writes":[{}]}}"#,
                e.pc, e.at.line, e.at.column, reads, writes
            )
        })
        .collect::<Vec<_>>()
        .join(",");
    let plant = &state.plant;
    let clock = &state.clock;
    let timing = clock.timing;
    let task = format!(
        r#"{{"start":{},"interval":{},"planned":{},"elapsedUs":{},"completed":{},"overruns":{},"peakUs":{},"worstLateUs":{},"lastOverrun":{},"watchdogMs":{},"jitterMs":{},"instructionUs":{},"inputMs":{},"outputMs":{}}}"#,
        clock.start,
        clock.interval,
        clock.planned,
        clock.elapsed_us,
        clock.completed,
        clock.overruns,
        clock.peak_us,
        clock.worst_late_us,
        clock.last_overrun.as_ref().map_or(0, |event| event.scan),
        timing.watchdog_ms,
        timing.jitter_ms,
        timing.instruction_us,
        timing.input_ms,
        timing.output_ms
    );
    format!(
        r#"{{"time":{},"scan":{},"phase":{},"line":{},"column":{},"period":{},"task":{},"variables":[{}],"evidence":[{}],"evidenceTruncated":{},"fault":{},"plant":{}}}"#,
        state.now,
        state.scans,
        quote(state.phase.name()),
        state.at.line,
        state.at.column,
        state.period,
        task,
        variables,
        evidence,
        state.evidence_truncated,
        state
            .fault
            .as_ref()
            .map(Diagnostic::json)
            .unwrap_or_else(|| "null".into()),
        plant.json()
    )
}
