//! Explicit, simple teaching models; all motion uses integer virtual milliseconds.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PlantKind {
    None,
    Conveyor,
    Cylinder,
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Plant {
    pub kind: PlantKind,
    pub enabled: bool,
    pub jam: bool,
    pub feedback_failure: bool,
    pub sensor_stuck: bool,
    pub command: bool,
    pub feedback: bool,
    pub sensor: bool,
    pub extended: bool,
    pub retracted: bool,
    /// Conveyor velocity in mm/s. Cylinder position in tenths of a millimetre.
    pub velocity: i32,
    pub position: i32,
    pub parcels: Vec<i32>,
    pub on_delay: u32,
    pub off_delay: u32,
    pub travel_ms: u32,
    pub target_speed: u32,
    pending: Option<(u64, bool)>,
    last_time: u64,
    move_remainder: i64,
    ramp_remainder: i64,
    spawn_remainder: i32,
}
impl Default for Plant {
    fn default() -> Self {
        Self {
            kind: PlantKind::None,
            enabled: false,
            jam: false,
            feedback_failure: false,
            sensor_stuck: false,
            command: false,
            feedback: false,
            sensor: false,
            extended: false,
            retracted: true,
            velocity: 0,
            position: 0,
            parcels: vec![1000, 3800],
            on_delay: 20,
            off_delay: 30,
            travel_ms: 1000,
            target_speed: 200,
            pending: None,
            last_time: 0,
            move_remainder: 0,
            ramp_remainder: 0,
            spawn_remainder: 0,
        }
    }
}
impl Plant {
    pub fn new(kind: PlantKind) -> Self {
        Self {
            kind,
            enabled: kind != PlantKind::None,
            ..Self::default()
        }
    }
    pub(crate) fn commit(&mut self, command: bool, now: u64) {
        if !self.enabled {
            return;
        }
        if command != self.command {
            self.command = command;
            self.pending = Some((
                now + u64::from(if command {
                    self.on_delay
                } else {
                    self.off_delay
                }),
                command,
            ));
        }
        self.process_pending(now);
    }
    fn process_pending(&mut self, now: u64) {
        if let Some((due, value)) = self.pending {
            if now >= due {
                self.feedback = value;
                self.pending = None;
            }
        }
    }
    pub(crate) fn advance(&mut self, now: u64) {
        // One-millisecond integration is deterministic and independent of frame rate.
        // Long run jumps are rejected by the simulator before this function.
        while self.last_time < now {
            self.last_time += 1;
            self.process_pending(self.last_time);
            if !self.enabled {
                continue;
            }
            match self.kind {
                PlantKind::Conveyor => {
                    let target = if self.feedback {
                        self.target_speed as i32
                    } else {
                        0
                    };
                    self.ramp_remainder += 500;
                    if self.ramp_remainder >= 1000 {
                        self.ramp_remainder -= 1000;
                        self.velocity += (target - self.velocity).signum();
                    }
                    if !self.jam {
                        self.move_remainder += i64::from(self.velocity) * 10;
                        let delta = (self.move_remainder / 1000) as i32;
                        self.move_remainder %= 1000;
                        for position in &mut self.parcels {
                            *position += delta;
                        }
                        self.spawn_remainder += delta;
                        if self.spawn_remainder >= 2800 {
                            self.spawn_remainder -= 2800;
                            self.parcels.push(0);
                        }
                        self.parcels.retain(|position| *position < 8500);
                    }
                    self.sensor = self
                        .parcels
                        .iter()
                        .any(|position| *position <= 5000 && *position + 600 >= 5000);
                }
                PlantKind::Cylinder => {
                    if !self.jam {
                        self.move_remainder += 1000;
                        let delta = (self.move_remainder / i64::from(self.travel_ms.max(1))) as i32;
                        self.move_remainder %= i64::from(self.travel_ms.max(1));
                        self.position = (self.position
                            + if self.feedback { delta } else { -delta })
                        .clamp(0, 1000);
                    }
                    self.extended = self.position >= 990;
                    self.retracted = self.position <= 10;
                }
                PlantKind::None => (),
            }
        }
        if self.sensor_stuck {
            self.sensor = true;
            self.extended = false;
            self.retracted = false;
        }
    }
    pub fn reported_feedback(&self) -> bool {
        self.feedback && !self.feedback_failure
    }
}
