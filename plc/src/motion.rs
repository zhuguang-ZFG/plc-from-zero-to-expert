//! Kinematic teaching models. Positions are thousandths of a displayed 0.1 unit;
//! time is integer milliseconds. No torque, electrical or pneumatic solver.
#[derive(Debug, Clone, PartialEq, Eq, Default)]
pub struct Axis {
    pub position: i32,
    pub velocity: i32,
    pub target: i32,
    precise_position: i64,
    precise_velocity: i64,
    remainder: i64,
}
impl Axis {
    fn stop_at(&mut self, position: i32) {
        self.position = position;
        self.precise_position = i64::from(position) * 1000;
        self.velocity = 0;
        self.precise_velocity = 0;
        self.remainder = 0;
    }
    pub(crate) fn tick(&mut self, enabled: bool, jam: bool, speed: u32, accel: u32, decel: u32) {
        if jam {
            self.precise_velocity = 0;
            self.velocity = 0;
            self.remainder = 0;
            return;
        }
        let distance = i64::from(self.target) * 1000 - self.precise_position;
        // Units: 0.1 mm (or 0.1 degree), velocity in 0.0001 unit/s.
        let stopping =
            self.precise_velocity * self.precise_velocity / (2 * i64::from(decel.max(1)) * 10_000);
        let goal = if !enabled
            || distance == 0
            || (self.precise_velocity.signum() == distance.signum() && distance.abs() <= stopping)
        {
            0
        } else {
            distance.signum() * i64::from(speed) * 10_000
        };
        let rate = if goal == 0
            || (self.precise_velocity != 0 && goal.signum() != self.precise_velocity.signum())
            || goal.abs() < self.precise_velocity.abs()
        {
            decel
        } else {
            accel
        };
        let before = self.precise_velocity;
        let step = i64::from(rate) * 10;
        self.precise_velocity += (goal - self.precise_velocity).clamp(-step, step);
        self.remainder += before + self.precise_velocity;
        let movement = self.remainder / 2000;
        self.remainder %= 2000;
        let next = self.precise_position + movement;
        if enabled
            && ((distance > 0 && next >= i64::from(self.target) * 1000)
                || (distance < 0 && next <= i64::from(self.target) * 1000))
        {
            self.precise_position = i64::from(self.target) * 1000;
            self.precise_velocity = 0;
            self.remainder = 0;
        } else {
            self.precise_position = next;
        }
        self.position = (self.precise_position / 1000) as i32;
        self.velocity = (self.precise_velocity / 10_000) as i32;
    }
    pub fn settled(&self) -> bool {
        self.precise_position == i64::from(self.target) * 1000 && self.precise_velocity == 0
    }
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Motion {
    pub axes: [Axis; 6],
    pub alarm: bool,
    pub in_position: bool,
    pub gripper_command: bool,
    pub gripper_closed: bool,
    pub pulse_count: i64,
    pub actual_steps: i64,
    pub missed_steps: u64,
    pub steps_per_rev: u32,
    pub microsteps: u32,
    pub direction: bool,
    previous_pulse: bool,
    blocked_since: Option<u64>,
    grip_due: Option<u64>,
}
impl Default for Motion {
    fn default() -> Self {
        Self {
            axes: std::array::from_fn(|_| Axis::default()),
            alarm: false,
            in_position: true,
            gripper_command: false,
            gripper_closed: false,
            pulse_count: 0,
            actual_steps: 0,
            missed_steps: 0,
            steps_per_rev: 200,
            microsteps: 16,
            direction: true,
            previous_pulse: false,
            blocked_since: None,
            grip_due: None,
        }
    }
}
pub const JOINT_LIMITS: [i32; 6] = [1800, 900, 1350, 1800, 1200, 1800];
impl Motion {
    pub(crate) fn targets(&mut self, targets: &[i32], arm: bool, stroke: u32, reset: bool) {
        let invalid = targets.iter().enumerate().any(|(i, &p)| {
            if arm {
                p.abs() > JOINT_LIMITS[i]
            } else {
                p < 0 || p > stroke as i32 * 10
            }
        });
        if reset && !invalid {
            self.alarm = false;
            self.blocked_since = None;
        }
        if invalid {
            self.alarm = true;
            return;
        }
        for (axis, &target) in self.axes.iter_mut().zip(targets) {
            axis.target = target;
        }
        self.in_position = self.axes[..targets.len()].iter().all(Axis::settled);
    }
    pub(crate) fn pulse(&mut self, enabled: bool, pulse: bool, direction: bool, jam: bool) {
        self.direction = direction;
        if pulse && !self.previous_pulse && enabled {
            let delta = if direction { 1 } else { -1 };
            self.pulse_count += delta;
            if jam {
                self.missed_steps += 1;
            } else {
                self.actual_steps += delta;
            }
        }
        self.previous_pulse = pulse;
        self.axes[0].position = (self.actual_steps * 3600
            / i64::from(self.steps_per_rev * self.microsteps))
        .clamp(i64::from(i32::MIN), i64::from(i32::MAX)) as i32;
    }
    pub(crate) fn grip(&mut self, command: bool, now: u64) {
        if command != self.gripper_command {
            self.gripper_command = command;
            self.grip_due = Some(now + 100);
        }
    }
    pub(crate) fn tick(
        &mut self,
        now: u64,
        enabled: bool,
        jam: bool,
        arm: bool,
        rates: (u32, u32, u32),
        stroke: u32,
    ) {
        let (speed, accel, decel) = rates;
        let count = if arm { 6 } else { 1 };
        if enabled && jam && !self.in_position {
            let start = *self.blocked_since.get_or_insert(now);
            if now - start >= 1000 {
                self.alarm = true;
            }
        } else {
            self.blocked_since = None;
        }
        for (index, axis) in self.axes[..count].iter_mut().enumerate() {
            axis.tick(enabled && !self.alarm, jam, speed, accel, decel);
            let (low, high) = if arm {
                (-JOINT_LIMITS[index], JOINT_LIMITS[index])
            } else {
                (0, stroke as i32 * 10)
            };
            if axis.precise_position < i64::from(low) * 1000
                || axis.precise_position > i64::from(high) * 1000
            {
                axis.stop_at(axis.position.clamp(low, high));
                self.alarm = true;
            }
        }
        self.in_position = !self.alarm && self.axes[..count].iter().all(Axis::settled);
        if self.grip_due.is_some_and(|due| now >= due) && !jam {
            self.gripper_closed = self.gripper_command;
            self.grip_due = None;
        }
    }
    /// Six revolute joints, local axes Z/Y/Y/X/Y/X; millimetre link dimensions.
    pub fn joints(&self) -> Vec<[i32; 3]> {
        self.kinematics().0
    }
    pub fn tool_frame(&self) -> Vec<[i32; 3]> {
        let (joints, rotation) = self.kinematics();
        let origin = *joints.last().expect("tool point");
        let mut frame = vec![origin];
        for (column, _) in rotation[0].iter().enumerate() {
            frame.push(std::array::from_fn(|row| {
                origin[row] + (rotation[row][column] * 300.0).round() as i32
            }));
        }
        frame
    }
    fn kinematics(&self) -> (Vec<[i32; 3]>, [[f64; 3]; 3]) {
        let mut result = vec![[0, 0, 0]];
        let mut rotation = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]];
        let mut p = [0.0; 3];
        for (index, axis) in self.axes.iter().enumerate() {
            let angle = f64::from(axis.position) / 10.0 * std::f64::consts::PI / 180.0;
            let (s, c) = angle.sin_cos();
            let local = match index {
                0 => [[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]],
                1 | 2 | 4 => [[c, 0.0, s], [0.0, 1.0, 0.0], [-s, 0.0, c]],
                _ => [[1.0, 0.0, 0.0], [0.0, c, -s], [0.0, s, c]],
            };
            let mut next = [[0.0; 3]; 3];
            for i in 0..3 {
                for j in 0..3 {
                    for (k, row) in local.iter().enumerate() {
                        next[i][j] += rotation[i][k] * row[j];
                    }
                }
            }
            rotation = next;
            let length = [120.0, 180.0, 160.0, 60.0, 50.0, 70.0][index];
            for i in 0..3 {
                p[i] += rotation[i][if index == 0 { 2 } else { 0 }] * length;
            }
            result.push(p.map(|v| (v * 10.0).round() as i32));
        }
        (result, rotation)
    }
}
