//! Shared command protocol for the browser Worker and CLI protocol tests.
use crate::{compile, Diagnostic, Location, Plant, PlantKind, Simulator, Snapshot, Value};
use std::collections::VecDeque;
#[derive(Default)]
pub struct Session {
    simulator: Option<Simulator>,
    history: VecDeque<Snapshot>,
    history_cost: usize,
    cursor: usize,
    suspended: Option<Box<Session>>,
}
impl Session {
    pub fn dispatch(&mut self, operation: u32, payload: &str) -> String {
        // One temporary lesson may replace the active session without losing its runtime.
        match operation {
            22 => {
                if self.suspended.is_some() {
                    return self.reply(Err(Self::error("已有暂存的课堂会话")));
                }
                let classroom = std::mem::take(self);
                self.suspended = Some(Box::new(classroom));
                return self.reply(Ok(()));
            }
            23 => {
                let Some(classroom) = self.suspended.take() else {
                    return self.reply(Err(Self::error("没有可恢复的课堂会话")));
                };
                *self = *classroom;
                return self.reply(Ok(()));
            }
            24 => {
                self.suspended = None;
                return self.reply(Ok(()));
            }
            _ => {}
        }
        if operation == 25 {
            return crate::workbench::dispatch(payload);
        }
        if operation == 21 {
            return crate::scheduler::dispatch(payload);
        }
        // Line controllers consume one input image and only need the current scan.
        if operation == 20 {
            let result = self.apply(4, payload).and_then(|_| self.apply(3, ""));
            if let Err(error) = result {
                return format!(r#"{{"ok":false,"error":{}}}"#, error.json());
            }
            let state = self.simulator.as_ref().unwrap().json();
            return format!(r#"{{"ok":true,"state":{state}}}"#);
        }
        let result = self.apply(operation, payload);
        self.reply(result)
    }
    pub(crate) fn reply(&self, result: Result<(), Diagnostic>) -> String {
        let state = self
            .simulator
            .as_ref()
            .map(Simulator::json)
            .unwrap_or_else(|| "null".into());
        let history = self
            .history
            .iter()
            .map(Snapshot::json)
            .collect::<Vec<_>>()
            .join(",");
        format!(
            r#"{{"ok":{},"error":{},"state":{},"cursor":{},"overrun":{},"history":[{}]}}"#,
            result.is_ok(),
            result
                .err()
                .map(|e| e.json())
                .unwrap_or_else(|| "null".into()),
            state,
            self.cursor,
            self.simulator
                .as_ref()
                .and_then(Simulator::overrun_json)
                .unwrap_or_else(|| "null".into()),
            history
        )
    }
    fn error(message: &str) -> Diagnostic {
        Diagnostic::new("E_COMMAND", Location::default(), message)
    }
    fn record(&mut self) {
        if let Some(simulator) = &self.simulator {
            // A step after rewind replaces the previous future.
            while self.history.len() > self.cursor + 1 {
                self.history_cost -= self.history.pop_back().unwrap().cost();
            }
            let snapshot = simulator.snapshot();
            self.history_cost += snapshot.cost();
            self.history.push_back(snapshot);
            // Include execution evidence in the serialized history budget.
            while self.history.len() > 4
                && (self.history.len() > 256 || self.history_cost > 131_072)
            {
                self.history_cost -= self.history.pop_front().unwrap().cost();
            }
            self.cursor = self.history.len() - 1;
        }
    }
    fn apply(&mut self, operation: u32, payload: &str) -> Result<(), Diagnostic> {
        if operation == 0 {
            // Failed compilation invalidates the old runnable session.
            self.simulator = None;
            self.history.clear();
            self.history_cost = 0;
            self.cursor = 0;
            let program = compile(payload)?;
            self.simulator = Some(Simulator::new(program, 10)?);
            self.record();
            return Ok(());
        }
        let simulator = self
            .simulator
            .as_mut()
            .ok_or_else(|| Self::error("请先成功编译程序"))?;
        match operation {
            1 => return Ok(()),
            2 => {
                let result = simulator.step();
                self.record();
                result?;
            }
            3 => {
                let result = simulator.scan();
                self.record();
                result?;
            }
            4 => {
                let mut changes = Vec::new();
                for line in payload.lines().filter(|s| !s.trim().is_empty()) {
                    let (name, value) = line
                        .split_once('=')
                        .ok_or_else(|| Self::error("输入格式需要 name=value"))?;
                    let variable = simulator
                        .program()
                        .variables()
                        .iter()
                        .find(|v| v.name.eq_ignore_ascii_case(name.trim()) && v.scope == "input")
                        .ok_or_else(|| Self::error("未知输入变量"))?;
                    changes.push((
                        variable.name.clone(),
                        Value::parse(variable.ty, value.trim()).map_err(|s| Self::error(&s))?,
                    ));
                }
                for (name, value) in changes {
                    simulator.set_input(&name, value)?;
                }
                self.record();
            }
            5 => {
                simulator.reset();
                self.history.clear();
                self.history_cost = 0;
                self.cursor = 0;
                self.record();
            }
            6 => {
                let index = payload
                    .parse::<usize>()
                    .map_err(|_| Self::error("快照索引格式错误"))?;
                let snapshot = self
                    .history
                    .get(index)
                    .ok_or_else(|| Self::error("快照不在保留窗口内"))?;
                simulator.restore(snapshot)?;
                self.cursor = index;
            }
            7 => {
                let fields: Vec<_> = payload.split(',').collect();
                if ![3, 4].contains(&fields.len()) || fields.iter().any(|s| !["0", "1"].contains(s))
                {
                    return Err(Self::error(
                        "故障参数需要 jam,feedback,sensor[,drive] 的 0/1",
                    ));
                }
                simulator.set_faults(fields[0] == "1", fields[1] == "1", fields[2] == "1");
                simulator.set_drive_failure(fields.get(3) == Some(&"1"));
                self.record();
            }
            8 => {
                let (payload, timing) = payload
                    .split_once("|timing,")
                    .map_or((payload, None), |(base, t)| (base, Some(t)));
                let (payload, sensor_fields) = match payload.split_once("|sensors,") {
                    Some((base, suffix)) => (base, Some(suffix)),
                    None => (payload, None),
                };
                let fields: Vec<_> = payload.split(',').collect();
                if ![6, 15, 21, 22].contains(&fields.len()) {
                    return Err(Self::error(
                        "设备配置需要 kind,enabled,on_delay,off_delay,travel_ms,speed",
                    ));
                }
                let kind = match fields[0] {
                    "none" => PlantKind::None,
                    "conveyor" => PlantKind::Conveyor,
                    "line" => PlantKind::Line,
                    "cylinder" => PlantKind::Cylinder,
                    "servo" => PlantKind::Servo,
                    "stepper" => PlantKind::Stepper,
                    "arm" => PlantKind::Arm,
                    _ => return Err(Self::error("未知设备模型")),
                };
                if !["0", "1"].contains(&fields[1]) {
                    return Err(Self::error("enabled 需要 0/1"));
                }
                let numbers = fields[2..]
                    .iter()
                    .map(|s| {
                        s.parse::<u32>()
                            .map_err(|_| Self::error("设备参数需要非负整数"))
                    })
                    .collect::<Result<Vec<_>, _>>()?;
                if numbers[0] > 10_000
                    || numbers[1] > 10_000
                    || !(1..=60_000).contains(&numbers[2])
                    || numbers[3] > 2000
                {
                    return Err(Self::error("设备参数超出范围"));
                }
                let mut plant = Plant::new(kind);
                plant.enabled = fields[1] == "1" && kind != PlantKind::None;
                plant.on_delay = numbers[0];
                plant.off_delay = numbers[1];
                plant.travel_ms = numbers[2];
                plant.target_speed = numbers[3];
                if numbers.len() >= 13 {
                    if !(1..=100_000).contains(&numbers[4])
                        || !(1..=100_000).contains(&numbers[5])
                        || numbers[6] > 1000
                        || numbers[7] > 1000
                        || !(1..=2000).contains(&numbers[8])
                        || !(1..=200).contains(&numbers[9])
                        || numbers[10] > 1
                        || !(1..=10_000).contains(&numbers[11])
                        || !(1..=256).contains(&numbers[12])
                    {
                        return Err(Self::error("运动或传感器参数超出范围"));
                    }
                    plant.acceleration = numbers[4];
                    plant.deceleration = numbers[5];
                    plant.sensor_response = numbers[6];
                    plant.input_filter = numbers[7];
                    plant.stroke = numbers[8];
                    plant.parcel_length = numbers[9];
                    plant.metal_target = numbers[10] == 1;
                    plant.motion.steps_per_rev = numbers[11];
                    plant.motion.microsteps = numbers[12];
                }
                if numbers.len() == 19 {
                    plant.pressure_kpa = numbers[13];
                    plant.bore_mm = numbers[14];
                    plant.rod_mm = numbers[15];
                    plant.resistance_n = numbers[16];
                    plant.extend_flow = numbers[17];
                    plant.retract_flow = numbers[18];
                    if kind != PlantKind::Cylinder
                        || plant.pressure_kpa > 1000
                        || !(2..=250).contains(&plant.bore_mm)
                        || !(1..plant.bore_mm).contains(&plant.rod_mm)
                        || plant.resistance_n > 50_000
                        || plant.extend_flow > 100
                        || plant.retract_flow > 100
                    {
                        return Err(Self::error("气缸参数超出范围或杆径不小于缸径"));
                    }
                }
                if numbers.len() == 20 {
                    let motor = crate::MotorConfig {
                        mass_kg: numbers[13],
                        radius_mm: numbers[14],
                        friction_n: numbers[15],
                        static_n: numbers[16],
                        rated_mnm: numbers[17],
                        peak_mnm: numbers[18],
                        trip_ms: numbers[19],
                    };
                    if kind != PlantKind::Conveyor
                        || !(1..=10_000).contains(&motor.mass_kg)
                        || !(1..=1000).contains(&motor.radius_mm)
                        || !(motor.friction_n..=10_000).contains(&motor.static_n)
                        || !(1..=1_000_000).contains(&motor.peak_mnm)
                        || !(1..=motor.peak_mnm).contains(&motor.rated_mnm)
                        || !(1..=60_000).contains(&motor.trip_ms)
                    {
                        return Err(Self::error("输送带负载或过载保护参数无效"));
                    }
                    plant.motor = Some(motor);
                }
                if let Some(suffix) = sensor_fields {
                    let values = suffix
                        .split(',')
                        .map(str::parse::<u32>)
                        .collect::<Result<Vec<_>, _>>()
                        .map_err(|_| Self::error("开关检测参数需要非负整数"))?;
                    if !matches!(kind, PlantKind::Conveyor | PlantKind::Line)
                        || values.len() != 8
                        || !(400..=600).contains(&values[0])
                        || !(500..=700).contains(&values[1])
                        || values[2] > 200
                        || values[3] > 100
                        || values[4] > 1000
                        || values[5] > 1000
                        || !(1..=1000).contains(&values[6])
                        || !(1..=1000000).contains(&values[7])
                    {
                        return Err(Self::error("输送带开关位置或干扰参数无效"));
                    }
                    plant.sensors = crate::SensorConfig {
                        photo_mm: values[0],
                        proximity_mm: values[1],
                        hysteresis_tenths: values[2],
                        bounce_ms: values[3],
                        false_per_mille: values[4],
                        miss_per_mille: values[5],
                        window_ms: values[6],
                        seed: values[7],
                    };
                }
                if let Some(fields) = timing {
                    let values = fields
                        .split(',')
                        .map(str::parse::<u32>)
                        .collect::<Result<Vec<_>, _>>()
                        .map_err(|_| Self::error("扫描参数需要非负整数"))?;
                    let [period, jitter_ms, input_ms, instruction_us, output_ms, watchdog_ms] =
                        values[..]
                    else {
                        return Err(Self::error("扫描配置需要六个参数"));
                    };
                    simulator.set_timing(
                        period,
                        crate::ScanTiming {
                            jitter_ms,
                            input_ms,
                            instruction_us,
                            output_ms,
                            watchdog_ms,
                        },
                    )?;
                }
                simulator.set_plant(plant)?;
                self.record();
            }
            9 => {
                let count: usize = payload
                    .parse()
                    .map_err(|_| Self::error("扫描次数格式错误"))?;
                if !(1..=1000).contains(&count) {
                    return Err(Self::error("每批运行 1..1000 个扫描周期"));
                }
                for _ in 0..count {
                    let result = self.simulator.as_mut().expect("checked session").scan();
                    self.record();
                    result?;
                }
            }
            // Finish each due scan even if refresh crosses the playback target.
            11 => {
                let target = payload
                    .parse::<u64>()
                    .map_err(|_| Self::error("目标时间需要非负整数"))?;
                for _ in 0..1000 {
                    let sim = self.simulator.as_mut().expect("checked session");
                    if sim.next_start()? > target {
                        break;
                    }
                    let result = sim.scan();
                    self.record();
                    result?;
                }
            }
            10 => {
                let ends = payload
                    .split(',')
                    .map(|line| {
                        line.parse::<usize>()
                            .map_err(|_| Self::error("网络结束行格式错误"))
                    })
                    .collect::<Result<Vec<_>, _>>()?;
                let result = simulator.step_network(&ends);
                self.record();
                result?;
            }
            _ => return Err(Self::error("未知命令")),
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suspended_classroom_restores_history_and_in_flight_execution() {
        let mut session = Session::default();
        let mut baseline = Session::default();
        let source = "PROGRAM P VAR_INPUT x:BOOL; END_VAR VAR_OUTPUT q:BOOL; END_VAR VAR t:TON; END_VAR t(IN:=x,PT:=T#20ms); q:=t.Q; END_PROGRAM";
        for (operation, payload) in [(0, source), (4, "x=1"), (3, ""), (2, ""), (2, ""), (6, "3")] {
            assert_eq!(
                session.dispatch(operation, payload),
                baseline.dispatch(operation, payload)
            );
        }
        let before = baseline.dispatch(1, "");
        assert!(session.dispatch(22, "").contains("\"ok\":true"));
        session.dispatch(0, "PROGRAM Repair VAR q:BOOL; END_VAR q:=TRUE; END_PROGRAM");
        session.dispatch(9, "40");
        session.dispatch(5, "");
        assert!(session
            .dispatch(0, "invalid source")
            .contains("\"ok\":false"));
        assert_eq!(session.dispatch(23, ""), before);
        assert_eq!(session.dispatch(2, ""), baseline.dispatch(2, ""));
        assert_eq!(session.dispatch(3, ""), baseline.dispatch(3, ""));
        assert_eq!(
            session.history_cost,
            session.history.iter().map(Snapshot::cost).sum()
        );
    }

    #[test]
    fn only_one_classroom_can_be_suspended_and_discard_keeps_the_active_lesson() {
        let mut session = Session::default();
        let source = "PROGRAM P VAR q:BOOL; END_VAR q:=NOT q; END_PROGRAM";
        session.dispatch(0, source);
        session.dispatch(3, "");
        let classroom = session.dispatch(1, "");
        session.dispatch(22, "");
        session.dispatch(0, source);
        let repair = session.dispatch(1, "");
        assert!(session.dispatch(22, "").contains("\"ok\":false"));
        assert_eq!(session.dispatch(1, ""), repair);
        assert_eq!(session.dispatch(23, ""), classroom);
        session.dispatch(22, "");
        session.dispatch(0, source);
        assert_eq!(session.dispatch(24, ""), repair);
        assert!(session.dispatch(23, "").contains("\"ok\":false"));
        assert_eq!(session.dispatch(1, ""), repair);
        session.dispatch(22, "");
        assert_eq!(session.dispatch(23, ""), repair);
    }

    #[test]
    fn history_budget_tracks_eviction_branch_reset_and_recompile() {
        let mut session = Session::default();
        let source = format!(
            "PROGRAM P VAR q:BOOL; END_VAR {} END_PROGRAM",
            "q:=NOT q;".repeat(64)
        );
        for (operation, payload) in [
            (0, source.as_str()),
            (9, "300"),
            (6, "2"),
            (3, ""),
            (9, "300"),
            (5, ""),
            (9, "20"),
            (0, source.as_str()),
        ] {
            session.apply(operation, payload).unwrap();
            assert_eq!(
                session.history_cost,
                session.history.iter().map(Snapshot::cost).sum::<usize>()
            );
            assert!(session.history_cost <= 131_072);
            match operation {
                3 => assert_eq!(session.history.len(), 4),
                0 | 5 => assert_eq!(session.history.len(), 1),
                9 if payload == "300" => assert!(session.history.len() < 256),
                _ => (),
            }
        }
    }
}
