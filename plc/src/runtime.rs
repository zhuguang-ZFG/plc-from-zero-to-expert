use crate::compiler::{evaluate, BlockKind, Op, Program};
use crate::{Diagnostic, Location, Plant, PlantKind, Value};
use std::sync::Arc;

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
        let old = &self.state.plant;
        let mut plant = Plant::new(old.kind);
        plant.enabled = old.enabled;
        plant.on_delay = old.on_delay;
        plant.off_delay = old.off_delay;
        plant.travel_ms = old.travel_ms;
        plant.target_speed = old.target_speed;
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
    fn sample(&mut self, now: u64) -> Result<(), Diagnostic> {
        if (self.state.scans > 0 && now <= self.state.now)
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
            if kind == PlantKind::Conveyor {
                self.bind_input("xPhotoBlocked", sensor);
            }
            if kind == PlantKind::Cylinder {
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
        self.state.phase = Phase::Sample;
        self.state.at = Location::default();
        Ok(())
    }
    fn refresh(&mut self) {
        for (i, v) in self.program.variables.iter().enumerate() {
            if v.scope == "output" {
                self.state.outputs[i] = self.state.memory[i];
            }
        }
        let command = ["xMotor", "xRun", "xForward", "xExtend"]
            .iter()
            .find_map(|name| {
                self.program
                    .names
                    .get(&name.to_ascii_uppercase())
                    .filter(|&&i| self.program.variables[i].scope == "output")
                    .map(|&i| self.state.outputs[i].boolean())
            })
            .unwrap_or(false);
        self.state.plant.commit(command, self.state.now);
        self.state.phase = Phase::Refresh;
        self.state.at = Location::default();
    }
    pub fn step(&mut self) -> Result<(), Diagnostic> {
        if let Some(fault) = &self.state.fault {
            return Err(fault.clone());
        }
        match self.state.phase {
            Phase::Ready | Phase::Refresh => {
                let now = if self.state.scans == 0 {
                    0
                } else {
                    self.state
                        .now
                        .checked_add(u64::from(self.state.period))
                        .ok_or_else(|| {
                            Diagnostic::new("E_TIME", self.state.at, "虚拟时间超出范围")
                        })?
                };
                self.sample(now)
            }
            Phase::Sample | Phase::Execute => {
                if self.state.pc >= self.program.code.len() {
                    self.refresh();
                    return Ok(());
                }
                let instruction = self.program.code[self.state.pc].clone();
                let before = self.state.clone();
                self.state.at = instruction.at;
                self.state.phase = Phase::Execute;
                self.state.pc += 1;
                let result = self.execute(instruction.op);
                if let Err(error) = result {
                    self.state = before;
                    self.state.at = error.location;
                    self.state.phase = Phase::Fault;
                    self.state.fault = Some(error.clone());
                    return Err(error);
                }
                if self.state.pc >= self.program.code.len() {
                    self.state.phase = Phase::Executed;
                }
                Ok(())
            }
            Phase::Executed => {
                self.refresh();
                Ok(())
            }
            Phase::Fault => unreachable!(),
        }
    }
    fn execute(&mut self, op: Op) -> Result<(), Diagnostic> {
        match op {
            Op::Store(slot, code) => self.state.memory[slot] = evaluate(&code, &self.state.memory)?,
            Op::Branch(code, target) => {
                if !evaluate(&code, &self.state.memory)?.boolean() {
                    self.state.pc = target;
                }
            }
            Op::Jump(target) => self.state.pc = target,
            Op::Call(index, args) => {
                let args: Vec<_> = args
                    .iter()
                    .map(|(slot, code)| Ok((*slot, evaluate(code, &self.state.memory)?)))
                    .collect::<Result<_, Diagnostic>>()?;
                for (slot, value) in args {
                    self.state.memory[slot] = value;
                }
                let block = &self.program.blocks[index];
                let pins = &block.pins;
                let memory = &mut self.state.memory;
                let state = &mut self.state.blocks[index];
                state.calls += 1;
                match block.kind {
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
    let plant = &state.plant;
    format!(
        r#"{{"time":{},"scan":{},"phase":{},"line":{},"column":{},"period":{},"variables":[{}],"fault":{},"plant":{{"kind":{},"enabled":{},"command":{},"feedback":{},"speed":{},"position":{},"sensor":{},"extended":{},"retracted":{},"jam":{},"feedbackFailure":{},"sensorStuck":{},"onDelay":{},"offDelay":{},"travelMs":{},"targetSpeed":{},"parcels":[{}]}}}}"#,
        state.now,
        state.scans,
        quote(state.phase.name()),
        state.at.line,
        state.at.column,
        state.period,
        variables,
        state
            .fault
            .as_ref()
            .map(Diagnostic::json)
            .unwrap_or_else(|| "null".into()),
        quote(match plant.kind {
            PlantKind::None => "none",
            PlantKind::Conveyor => "conveyor",
            PlantKind::Cylinder => "cylinder",
        }),
        plant.enabled,
        plant.command,
        plant.reported_feedback(),
        plant.velocity,
        plant.position,
        plant.sensor,
        plant.extended,
        plant.retracted,
        plant.jam,
        plant.feedback_failure,
        plant.sensor_stuck,
        plant.on_delay,
        plant.off_delay,
        plant.travel_ms,
        plant.target_speed,
        plant
            .parcels
            .iter()
            .map(ToString::to_string)
            .collect::<Vec<_>>()
            .join(",")
    )
}
