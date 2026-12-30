//! Shared command protocol for the browser Worker and CLI protocol tests.
use crate::{compile, Diagnostic, Location, Plant, PlantKind, Simulator, Snapshot, Value};
use std::collections::VecDeque;
#[derive(Default)]
pub struct Session {
    simulator: Option<Simulator>,
    history: VecDeque<Snapshot>,
    cursor: usize,
}
impl Session {
    pub fn dispatch(&mut self, operation: u32, payload: &str) -> String {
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
            r#"{{"ok":{},"error":{},"state":{},"cursor":{},"history":[{}]}}"#,
            result.is_ok(),
            result
                .err()
                .map(|e| e.json())
                .unwrap_or_else(|| "null".into()),
            state,
            self.cursor,
            history
        )
    }
    fn error(message: &str) -> Diagnostic {
        Diagnostic::new("E_COMMAND", Location::default(), message)
    }
    fn record(&mut self) {
        if let Some(simulator) = &self.simulator {
            self.history.truncate(self.cursor + 1);
            self.history.push_back(simulator.snapshot());
            // Include execution evidence in the serialized history budget.
            while self.history.len() > 4
                && (self.history.len() > 256
                    || self.history.iter().map(Snapshot::cost).sum::<usize>() > 131_072)
            {
                self.history.pop_front();
            }
            self.cursor = self.history.len() - 1;
        }
    }
    fn apply(&mut self, operation: u32, payload: &str) -> Result<(), Diagnostic> {
        if operation == 0 {
            // Failed compilation invalidates the old runnable session.
            self.simulator = None;
            self.history.clear();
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
                let fields: Vec<_> = payload.split(',').collect();
                if ![6, 15].contains(&fields.len()) {
                    return Err(Self::error(
                        "设备配置需要 kind,enabled,on_delay,off_delay,travel_ms,speed",
                    ));
                }
                let kind = match fields[0] {
                    "none" => PlantKind::None,
                    "conveyor" => PlantKind::Conveyor,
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
                if numbers.len() == 13 {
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
