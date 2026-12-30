//! Equipment kinematics; integer milliseconds, positions in 0.1 mm.
use crate::motion::Motion;
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PlantKind {
    None,
    Conveyor,
    Cylinder,
    Servo,
    Stepper,
    Arm,
}
impl PlantKind {
    pub fn name(self) -> &'static str {
        match self {
            Self::None => "none",
            Self::Conveyor => "conveyor",
            Self::Cylinder => "cylinder",
            Self::Servo => "servo",
            Self::Stepper => "stepper",
            Self::Arm => "arm",
        }
    }
}
#[derive(Debug, Clone, PartialEq, Eq, Default)]
struct DelayedSignal {
    value: bool,
    since: Option<u64>,
}
impl DelayedSignal {
    fn update(&mut self, raw: bool, now: u64, delay: u32) -> bool {
        if raw == self.value {
            self.since = None;
        } else {
            let since = *self.since.get_or_insert(now);
            if now - since >= u64::from(delay) {
                self.value = raw;
                self.since = None;
            }
        }
        self.value
    }
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Plant {
    pub kind: PlantKind,
    pub enabled: bool,
    pub jam: bool,
    pub feedback_failure: bool,
    pub sensor_stuck: bool,
    pub drive_failure: bool,
    pub command: bool,
    pub reverse_command: bool,
    pub feedback: bool,
    pub drive_direction: i8,
    pub interlock: bool,
    pub raw_sensor: bool,
    pub sensor_output: bool,
    pub sensor: bool,
    pub proximity: bool,
    pub extended: bool,
    pub retracted: bool,
    pub velocity: i32,
    pub position: i32,
    pub belt_travel: i64,
    pub parcels: Vec<i32>,
    pub on_delay: u32,
    pub off_delay: u32,
    pub travel_ms: u32,
    pub target_speed: u32,
    pub acceleration: u32,
    pub deceleration: u32,
    pub sensor_response: u32,
    pub input_filter: u32,
    pub stroke: u32,
    pub parcel_length: u32,
    pub metal_target: bool,
    pub motion: Motion,
    pending: Option<(u64, i8)>,
    last_time: u64,
    precise_velocity: i64,
    move_remainder: i64,
    cylinder_remainder: i64,
    spawn_remainder: i32,
    photo_response: DelayedSignal,
    photo_filter: DelayedSignal,
    proximity_response: DelayedSignal,
    proximity_filter: DelayedSignal,
}
impl Default for Plant {
    fn default() -> Self {
        Self {
            kind: PlantKind::None,
            enabled: false,
            jam: false,
            feedback_failure: false,
            sensor_stuck: false,
            drive_failure: false,
            command: false,
            reverse_command: false,
            feedback: false,
            drive_direction: 0,
            interlock: false,
            raw_sensor: false,
            sensor_output: false,
            sensor: false,
            proximity: false,
            extended: false,
            retracted: true,
            velocity: 0,
            position: 0,
            belt_travel: 0,
            parcels: vec![1000, 3800],
            on_delay: 20,
            off_delay: 30,
            travel_ms: 1000,
            target_speed: 200,
            acceleration: 500,
            deceleration: 500,
            sensor_response: 2,
            input_filter: 3,
            stroke: 100,
            parcel_length: 60,
            metal_target: true,
            motion: Motion::default(),
            pending: None,
            last_time: 0,
            precise_velocity: 0,
            move_remainder: 0,
            cylinder_remainder: 0,
            spawn_remainder: 0,
            photo_response: DelayedSignal::default(),
            photo_filter: DelayedSignal::default(),
            proximity_response: DelayedSignal::default(),
            proximity_filter: DelayedSignal::default(),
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
    pub(crate) fn reset_model(&self) -> Self {
        let mut result = Self::new(self.kind);
        result.enabled = self.enabled;
        result.on_delay = self.on_delay;
        result.off_delay = self.off_delay;
        result.travel_ms = self.travel_ms;
        result.target_speed = self.target_speed;
        result.acceleration = self.acceleration;
        result.deceleration = self.deceleration;
        result.sensor_response = self.sensor_response;
        result.input_filter = self.input_filter;
        result.stroke = self.stroke;
        result.parcel_length = self.parcel_length;
        result.metal_target = self.metal_target;
        result.motion.steps_per_rev = self.motion.steps_per_rev;
        result.motion.microsteps = self.motion.microsteps;
        result
    }
    pub(crate) fn commit(&mut self, forward: bool, reverse: bool, now: u64) {
        if !self.enabled {
            return;
        }
        self.command = forward;
        self.reverse_command = reverse;
        self.interlock = forward && reverse;
        self.process_pending(now);
    }
    fn process_pending(&mut self, now: u64) {
        let desired = if self.drive_failure || self.interlock {
            0
        } else if self.command {
            1
        } else if self.reverse_command {
            -1
        } else {
            0
        };
        // Release old contactor before starting the opposite pickup timer.
        for _ in 0..3 {
            if desired == self.drive_direction {
                self.pending = None;
                break;
            }
            let next = if self.drive_direction != 0 {
                0
            } else {
                desired
            };
            if self.pending.is_none_or(|(_, v)| v != next) {
                self.pending = Some((
                    now + u64::from(if next == 0 {
                        self.off_delay
                    } else {
                        self.on_delay
                    }),
                    next,
                ));
            }
            let (due, next) = self.pending.expect("transition");
            if due > now {
                break;
            }
            self.drive_direction = next;
            self.pending = None;
        }
        self.feedback = self.drive_direction != 0;
    }
    fn signals(&mut self, now: u64) {
        match self.kind {
            PlantKind::Conveyor => {
                let length = self.parcel_length as i32 * 10;
                self.raw_sensor = self
                    .parcels
                    .iter()
                    .any(|p| *p <= 5000 && *p + length >= 5000);
                self.sensor_output = self.photo_response.update(
                    self.raw_sensor || self.sensor_stuck,
                    now,
                    self.sensor_response,
                );
                self.sensor = self
                    .photo_filter
                    .update(self.sensor_output, now, self.input_filter);
                let near = self.metal_target
                    && self
                        .parcels
                        .iter()
                        .any(|p| *p <= 6050 && *p + length >= 5950);
                let output = self.proximity_response.update(
                    near || self.sensor_stuck,
                    now,
                    self.sensor_response,
                );
                self.proximity = self.proximity_filter.update(output, now, self.input_filter);
            }
            PlantKind::Cylinder | PlantKind::Servo => {
                self.extended = !self.sensor_stuck && self.position >= self.stroke as i32 * 10 - 10;
                self.retracted = !self.sensor_stuck && self.position <= 10;
                self.proximity = self.extended || self.retracted;
            }
            PlantKind::Stepper => {
                self.proximity = !self.sensor_stuck
                    && self.motion.actual_steps.rem_euclid(i64::from(
                        self.motion.steps_per_rev * self.motion.microsteps,
                    )) == 0
            }
            _ => (),
        }
    }
    pub(crate) fn advance(&mut self, now: u64) {
        self.process_pending(self.last_time);
        self.signals(self.last_time);
        while self.last_time < now {
            self.last_time += 1;
            self.process_pending(self.last_time);
            if !self.enabled {
                continue;
            }
            match self.kind {
                PlantKind::Conveyor => {
                    let requested =
                        i64::from(self.drive_direction) * i64::from(self.target_speed) * 1000;
                    let target = if requested.signum() != self.precise_velocity.signum()
                        && self.precise_velocity != 0
                    {
                        0
                    } else {
                        requested
                    };
                    let rate = if target == 0 || target.abs() < self.precise_velocity.abs() {
                        self.deceleration
                    } else {
                        self.acceleration
                    };
                    let before = self.precise_velocity;
                    self.precise_velocity +=
                        (target - self.precise_velocity).clamp(-i64::from(rate), i64::from(rate));
                    self.velocity = (self.precise_velocity / 1000) as i32;
                    self.move_remainder += before + self.precise_velocity;
                    let delta = (self.move_remainder / 200_000) as i32;
                    self.move_remainder %= 200_000;
                    self.belt_travel += i64::from(delta);
                    if !self.jam {
                        for p in &mut self.parcels {
                            *p += delta;
                        }
                        if delta > 0 {
                            self.spawn_remainder += delta;
                        }
                        let gap = (self.parcel_length as i32 * 10 + 200).max(2800);
                        if self.spawn_remainder >= gap && self.parcels.iter().all(|p| *p >= gap) {
                            self.spawn_remainder = 0;
                            self.parcels.push(0);
                        }
                        self.parcels
                            .retain(|p| *p < 8500 && *p >= -(self.parcel_length as i32 * 10));
                    }
                }
                PlantKind::Cylinder => {
                    if !self.jam {
                        self.cylinder_remainder += i64::from(self.stroke) * 10;
                        let delta =
                            (self.cylinder_remainder / i64::from(self.travel_ms.max(1))) as i32;
                        self.cylinder_remainder %= i64::from(self.travel_ms.max(1));
                        let before = self.position;
                        self.position = (self.position
                            + if self.feedback { delta } else { -delta })
                        .clamp(0, self.stroke as i32 * 10);
                        self.velocity = (self.position - before) * 100;
                    } else {
                        self.velocity = 0;
                    }
                }
                PlantKind::Servo | PlantKind::Arm => {
                    self.motion.tick(
                        self.last_time,
                        self.feedback,
                        self.jam,
                        self.kind == PlantKind::Arm,
                        (self.target_speed, self.acceleration, self.deceleration),
                        self.stroke,
                    );
                    self.position = self.motion.axes[0].position;
                    self.velocity = self.motion.axes[0].velocity;
                }
                PlantKind::None | PlantKind::Stepper => (),
            }
            self.signals(self.last_time);
        }
        self.signals(now);
    }
    pub fn reported_feedback(&self) -> bool {
        self.feedback && !self.feedback_failure
    }
    pub(crate) fn json(&self) -> String {
        let mut fields = vec![format!("\"kind\":{}", crate::quote(self.kind.name()))];
        macro_rules! field {
            ($key:literal,$value:expr) => {
                fields.push(format!("\"{}\":{}", $key, $value));
            };
        }
        field!("enabled", self.enabled);
        field!("command", self.command);
        field!("reverseCommand", self.reverse_command);
        field!("feedback", self.reported_feedback());
        field!("driveDirection", self.drive_direction);
        field!("interlock", self.interlock);
        field!("speed", self.velocity);
        field!("position", self.position);
        field!("beltTravel", self.belt_travel);
        field!("rawSensor", self.raw_sensor);
        field!("sensorOutput", self.sensor_output);
        field!("sensor", self.sensor);
        field!("proximity", self.proximity);
        field!("extended", self.extended);
        field!("retracted", self.retracted);
        field!("jam", self.jam);
        field!("feedbackFailure", self.feedback_failure);
        field!("sensorStuck", self.sensor_stuck);
        field!("driveFailure", self.drive_failure);
        field!("onDelay", self.on_delay);
        field!("offDelay", self.off_delay);
        field!("travelMs", self.travel_ms);
        field!("targetSpeed", self.target_speed);
        field!("acceleration", self.acceleration);
        field!("deceleration", self.deceleration);
        field!("sensorResponse", self.sensor_response);
        field!("inputFilter", self.input_filter);
        field!("stroke", self.stroke);
        field!("parcelLength", self.parcel_length);
        field!("metalTarget", self.metal_target);
        field!("axisAlarm", self.motion.alarm);
        field!("inPosition", self.motion.in_position);
        field!("gripperClosed", self.motion.gripper_closed);
        field!("pulseCount", self.motion.pulse_count);
        field!("actualSteps", self.motion.actual_steps);
        field!("missedSteps", self.motion.missed_steps);
        field!("stepsPerRev", self.motion.steps_per_rev);
        field!("microsteps", self.motion.microsteps);
        let array = |items: Vec<String>| format!("[{}]", items.join(","));
        field!(
            "parcels",
            array(self.parcels.iter().map(ToString::to_string).collect())
        );
        field!(
            "axes",
            array(
                self.motion
                    .axes
                    .iter()
                    .map(|a| format!(
                        "{{\"position\":{},\"velocity\":{},\"target\":{}}}",
                        a.position, a.velocity, a.target
                    ))
                    .collect()
            )
        );
        field!(
            "joints",
            array(
                self.motion
                    .joints()
                    .iter()
                    .map(|p| array(p.iter().map(ToString::to_string).collect()))
                    .collect()
            )
        );
        field!(
            "toolFrame",
            array(
                self.motion
                    .tool_frame()
                    .iter()
                    .map(|p| array(p.iter().map(ToString::to_string).collect()))
                    .collect()
            )
        );
        format!("{{{}}}", fields.join(","))
    }
}
