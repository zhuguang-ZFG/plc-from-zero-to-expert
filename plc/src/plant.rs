//! Equipment kinematics; integer milliseconds, positions in 0.1 mm.
use crate::motion::Motion;
use crate::sensor::{SensorChannel, SensorConfig};
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum PlantKind {
    None,
    Conveyor,
    Line,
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
            Self::Line => "line",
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
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct MotorConfig {
    pub mass_kg: u32,
    pub radius_mm: u32,
    pub friction_n: u32,
    pub static_n: u32,
    pub rated_mnm: u32,
    pub peak_mnm: u32,
    pub trip_ms: u32,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Plant {
    pub kind: PlantKind,
    pusher: Option<Box<Plant>>,
    pub sorted: u64,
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
    pub pressure_kpa: u32,
    pub bore_mm: u32,
    pub rod_mm: u32,
    pub resistance_n: u32,
    pub extend_flow: u32,
    pub retract_flow: u32,
    pub target_speed: u32,
    pub acceleration: u32,
    pub deceleration: u32,
    pub sensor_response: u32,
    pub input_filter: u32,
    pub stroke: u32,
    pub parcel_length: u32,
    pub metal_target: bool,
    pub motion: Motion,
    pub motor: Option<MotorConfig>,
    pub sensors: SensorConfig,
    pub photo_edges: u64,
    photo_channel: SensorChannel,
    proximity_channel: SensorChannel,
    pub overload: bool,
    overload_ms: u32,
    reset_held: bool,
    torque_unm: i64,
    velocity_remainder: i64,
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
            pusher: None,
            sorted: 0,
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
            motor: None,
            sensors: SensorConfig::default(),
            photo_edges: 0,
            photo_channel: SensorChannel::default(),
            proximity_channel: SensorChannel::default(),
            overload: false,
            overload_ms: 0,
            reset_held: false,
            torque_unm: 0,
            velocity_remainder: 0,
            parcels: vec![1000, 3800],
            on_delay: 20,
            off_delay: 30,
            travel_ms: 1000,
            pressure_kpa: 600,
            bore_mm: 32,
            rod_mm: 12,
            resistance_n: 0,
            extend_flow: 100,
            retract_flow: 100,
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
            pusher: (kind == PlantKind::Line).then(|| Box::new(Self::new(PlantKind::Cylinder))),
            ..Self::default()
        }
    }
    pub(crate) fn reset_model(&self) -> Self {
        let mut result = Self::new(self.kind);
        result.enabled = self.enabled;
        result.motor = self.motor;
        result.sensors = self.sensors;
        result.on_delay = self.on_delay;
        result.off_delay = self.off_delay;
        result.travel_ms = self.travel_ms;
        result.pressure_kpa = self.pressure_kpa;
        result.bore_mm = self.bore_mm;
        result.rod_mm = self.rod_mm;
        result.resistance_n = self.resistance_n;
        result.extend_flow = self.extend_flow;
        result.retract_flow = self.retract_flow;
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
        if self.kind == PlantKind::Cylinder {
            self.velocity = self.cylinder_speed().round() as i32;
        }
    }
    fn process_pending(&mut self, now: u64) {
        let desired = if self.drive_failure || self.interlock || self.overload {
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
        if !self.feedback {
            self.torque_unm = 0;
            if !self.overload {
                self.overload_ms = 0;
            }
        }
    }
    pub(crate) fn motor_reset(&mut self, reset: bool, stopped: bool) {
        if reset && !self.reset_held && stopped && self.drive_direction == 0 && self.overload {
            self.overload = false;
            self.overload_ms = 0;
        }
        self.reset_held = reset;
    }

    fn motor_tick(&mut self, m: MotorConfig, target: i64) {
        // Torque in µN·m, velocity in µm/s. At a 1 ms step, one mm/s²
        // changes velocity by one µm/s. Keep sub-unit impulses between ticks.
        let radius = i64::from(m.radius_mm);
        let inertia = (radius * i64::from(m.mass_kg)).max(1);
        let peak = i64::from(m.peak_mnm) * 1000;
        let v = self.precise_velocity;
        let moving = v != 0;
        let powered = self.drive_direction != 0 && !self.overload;
        let target = if powered { target } else { 0 };
        let direction = if moving { v.signum() } else { target.signum() };
        let drag = i64::from(if moving { m.friction_n } else { m.static_n }) * radius * 1000;
        let delta = target - v;
        let rate = if target.abs() < v.abs() {
            self.deceleration
        } else {
            self.acceleration
        };
        let torque = if powered {
            let step = delta.clamp(-i64::from(rate), i64::from(rate));
            (step * inertia + direction * drag).clamp(-peak, peak)
        } else {
            0
        };
        self.torque_unm = torque;
        let blocked = !moving && peak <= drag;
        if !blocked {
            let impulse = torque - direction * drag + self.velocity_remainder;
            let next = v + impulse / inertia;
            self.velocity_remainder = impulse % inertia;
            self.precise_velocity = if moving && next.signum() != v.signum() {
                0
            } else if delta != 0 && (target - next).signum() != delta.signum() {
                target
            } else {
                next
            };
            if self.precise_velocity == target || (moving && self.precise_velocity == 0) {
                self.velocity_remainder = 0;
            }
        }
        if torque.abs() > i64::from(m.rated_mnm) * 1000 {
            self.overload_ms += 1;
            if self.overload_ms >= m.trip_ms {
                self.overload = true;
                self.torque_unm = 0;
            }
        } else if !self.overload {
            self.overload_ms = 0;
        }
    }
    fn cylinder_area(&self) -> f64 {
        let rod = if self.feedback { 0 } else { self.rod_mm };
        std::f64::consts::FRAC_PI_4 * (f64::from(self.bore_mm).powi(2) - f64::from(rod).powi(2))
    }
    fn cylinder_force(&self) -> f64 {
        self.cylinder_area() * f64::from(self.pressure_kpa) / 1000.0
    }
    // Signed percentage of calibrated full flow. Static resistance opposes both directions.
    fn cylinder_flow(&self) -> i64 {
        if !self.enabled || self.jam || self.cylinder_force() <= f64::from(self.resistance_n) {
            return 0;
        }
        if self.feedback && self.position < self.stroke as i32 * 10 {
            i64::from(self.extend_flow)
        } else if !self.feedback && (self.position > 0 || self.cylinder_remainder > 0) {
            -i64::from(self.retract_flow)
        } else {
            0
        }
    }
    fn cylinder_speed(&self) -> f64 {
        f64::from(self.stroke) * 10.0 * self.cylinder_flow() as f64
            / f64::from(self.travel_ms.max(1))
    }
    fn signals(&mut self, now: u64) {
        match self.kind {
            PlantKind::Conveyor | PlantKind::Line => {
                let length = self.parcel_length as i32 * 10;
                let gap = |mm: u32, radius: i32| {
                    let center = mm as i32 * 10;
                    self.parcels
                        .iter()
                        .map(|p| (*p - center).max(center - (*p + length)) - radius)
                        .min()
                        .unwrap_or(i32::MAX)
                };
                let photo_gap = gap(self.sensors.photo_mm, 0);
                let near_gap = if self.metal_target {
                    gap(self.sensors.proximity_mm, 50)
                } else {
                    i32::MAX
                };
                let photo =
                    self.photo_channel
                        .detect(photo_gap, now, 1, self.sensors, self.sensor_stuck);
                self.raw_sensor = self.photo_channel.raw;
                let previous = self.sensor_output;
                self.sensor_output = self.photo_response.update(photo, now, self.sensor_response);
                if self.sensor_output && !previous {
                    self.photo_edges += 1;
                }
                self.sensor = self
                    .photo_filter
                    .update(self.sensor_output, now, self.input_filter);
                let near = self.proximity_channel.detect(
                    near_gap,
                    now,
                    2,
                    self.sensors,
                    self.sensor_stuck,
                );
                let output = self
                    .proximity_response
                    .update(near, now, self.sensor_response);
                self.proximity = self.proximity_filter.update(output, now, self.input_filter);
            }
            PlantKind::Cylinder | PlantKind::Servo => {
                self.extended = !self.sensor_stuck && self.position >= self.stroke as i32 * 10 - 10;
                let past_origin_zone = self.position > 10
                    || (self.kind == PlantKind::Cylinder
                        && self.position == 10
                        && self.cylinder_remainder > 0);
                self.retracted = !self.sensor_stuck && !past_origin_zone;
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
    pub(crate) fn stopped(&self) -> bool {
        self.precise_velocity == 0 && self.drive_direction == 0
    }
    pub(crate) fn push_command(&mut self, extend: bool, now: u64) {
        if let Some(pusher) = &mut self.pusher {
            pusher.commit(extend, false, now);
        }
    }
    fn advance_pusher(&mut self) {
        let stopped = self.stopped();
        let Some(pusher) = &mut self.pusher else {
            return;
        };
        pusher.jam = self.jam;
        let was_extended = pusher.extended;
        pusher.advance(self.last_time);
        self.position = pusher.position;
        self.extended = pusher.extended;
        self.retracted = pusher.retracted;
        // A stroke removes at most one parcel, independent of sensor faults.
        if !was_extended && self.extended && stopped {
            let beam = self.sensors.photo_mm as i32 * 10;
            let length = self.parcel_length as i32 * 10;
            if let Some(i) = self
                .parcels
                .iter()
                .position(|&x| x <= beam && beam <= x + length)
            {
                self.parcels.remove(i);
                self.sorted += 1;
            }
        }
    }
    pub(crate) fn advance(&mut self, now: u64) {
        if let Some(pusher) = &mut self.pusher {
            pusher.travel_ms = self.travel_ms;
            pusher.stroke = self.stroke;
            pusher.on_delay = self.on_delay;
            pusher.off_delay = self.off_delay;
        }
        self.process_pending(self.last_time);
        self.signals(self.last_time);
        while self.last_time < now {
            self.last_time += 1;
            // Integrate [t, t+1) with the drive state at t. Events at t+1
            // are visible to that scan but cannot move the preceding interval.
            if !self.enabled {
                self.process_pending(self.last_time);
                continue;
            }
            match self.kind {
                PlantKind::Conveyor | PlantKind::Line => {
                    let requested =
                        i64::from(self.drive_direction) * i64::from(self.target_speed) * 1000;
                    let target = if requested.signum() != self.precise_velocity.signum()
                        && self.precise_velocity != 0
                    {
                        0
                    } else {
                        requested
                    };
                    let before = self.precise_velocity;
                    if let Some(motor) = self.motor {
                        self.motor_tick(motor, target);
                    } else {
                        let rate = if target == 0 || target.abs() < self.precise_velocity.abs() {
                            self.deceleration
                        } else {
                            self.acceleration
                        };
                        self.precise_velocity += (target - self.precise_velocity)
                            .clamp(-i64::from(rate), i64::from(rate));
                    }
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
                    let flow = self.cylinder_flow();
                    if flow != 0 {
                        // Keep fractional position through reversals, clamping the
                        // entire numerator so idle time never accumulates travel.
                        let duration = i64::from(self.travel_ms.max(1)) * 100;
                        let stroke = i64::from(self.stroke) * 10;
                        let current = i64::from(self.position) * duration + self.cylinder_remainder;
                        let next = (current + stroke * flow).clamp(0, stroke * duration);
                        self.position = (next / duration) as i32;
                        self.cylinder_remainder = next % duration;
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
                PlantKind::Stepper => {
                    self.motion
                        .pulse_tick(self.feedback, self.drive_failure, self.jam)
                }
                PlantKind::None => (),
            }
            self.process_pending(self.last_time);
            if self.kind == PlantKind::Line {
                self.advance_pusher();
            }
            self.signals(self.last_time);
        }
        if self.kind == PlantKind::Cylinder {
            self.velocity = self.cylinder_speed().round() as i32;
        }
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
        if self.kind == PlantKind::Cylinder {
            let speed = self.cylinder_speed();
            field!("speed", speed);
            field!("pressureKpa", self.pressure_kpa);
            field!("boreMm", self.bore_mm);
            field!("rodMm", self.rod_mm);
            field!("resistanceN", self.resistance_n);
            field!("extendFlow", self.extend_flow);
            field!("retractFlow", self.retract_flow);
            field!("forceN", self.cylinder_force());
            let at_stop = if self.feedback {
                self.position >= self.stroke as i32 * 10
            } else {
                self.position == 0 && self.cylinder_remainder == 0
            };
            field!(
                "stalled",
                self.enabled && !self.jam && !at_stop && speed == 0.0
            );
            // Piston displacement flow at cylinder conditions, mm³/s to L/min.
            field!("flowLpm", self.cylinder_area() * speed.abs() * 0.00006);
        } else {
            field!("speed", self.velocity);
        }
        field!("position", self.position);
        field!("beltTravel", self.belt_travel);
        if let Some(pusher) = &self.pusher {
            field!("sorted", self.sorted);
            field!("stopped", self.stopped());
            field!("pushCommand", pusher.command);
        }
        if let Some(m) = self.motor {
            field!("motorEnabled", true);
            field!("torqueMnm", self.torque_unm as f64 / 1000.0);
            field!("ratedMnm", m.rated_mnm);
            field!("peakMnm", m.peak_mnm);
            field!("overloadMs", self.overload_ms);
            field!("tripMs", m.trip_ms);
            field!("overload", self.overload);
        }
        field!("rawSensor", self.raw_sensor);
        if matches!(self.kind, PlantKind::Conveyor | PlantKind::Line) {
            field!("photoMm", self.sensors.photo_mm);
            field!("photoEdges", self.photo_edges);
            field!("proximityMm", self.sensors.proximity_mm);
            field!("hysteresisTenths", self.sensors.hysteresis_tenths);
            field!("photoDetected", self.photo_channel.detected);
            field!("photoCause", crate::quote(self.photo_channel.cause));
            field!("rawProximity", self.proximity_channel.raw);
            field!("proximityDetected", self.proximity_channel.detected);
            field!("proximityCause", crate::quote(self.proximity_channel.cause));
            field!("proximityOutput", self.proximity_response.value);
        }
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
        if self.kind == PlantKind::Arm {
            field!("armCell", self.motion.cell.json(self.motion.gripper_closed));
        }
        if self.kind == PlantKind::Stepper {
            let train = &self.motion.pto;
            field!("ptoBusy", train.busy);
            field!("ptoDone", train.done);
            field!("ptoError", train.error);
            field!("ptoHz", train.hz);
            field!("ptoSent", train.sent);
            field!("ptoTarget", train.target);
            field!("ptoForward", self.motion.direction);
            field!("hsc", self.motion.hsc);
            field!("hscOverflow", i16::try_from(self.motion.hsc).is_err());
        }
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
