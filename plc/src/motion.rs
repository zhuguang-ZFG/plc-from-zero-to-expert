//! Kinematic teaching models. Positions are thousandths of a displayed 0.1 unit;
//! time is integer milliseconds. No torque, electrical or pneumatic solver.
use crate::arm_cell::{ArmCell, Pose};

const ARM_SWEEP_STEP: i64 = 1_000;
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
            // Brake to zero before using the acceleration rate in the new direction.
            || (self.precise_velocity != 0
                && self.precise_velocity.signum() != distance.signum())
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
/// Relative move captured at the rising edge. Time advances only when ready.
#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub(crate) struct PulseCommand {
    pub start: bool,
    pub stop: bool,
    pub forward: bool,
    pub steps: i16,
    pub hz: i16,
    pub accel: i16,
    pub decel: i16,
}
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct PulseTrain {
    command: PulseCommand,
    previous_start: bool,
    elapsed_ms: u32,
    pub busy: bool,
    pub done: bool,
    pub error: bool,
    pub sent: i32,
    pub hz: i32,
    pub target: i64,
}
impl PulseTrain {
    fn abort(&mut self) {
        self.busy = false;
        self.done = false;
        self.hz = 0;
    }
    // Integrate the continuous triangular/trapezoidal velocity profile at integer
    // millisecond boundaries. Quantize cumulative distance, never per-tick speed.
    fn tick(&mut self) -> i64 {
        self.elapsed_ms += 1;
        let c = self.command;
        let (a, d, n) = (f64::from(c.accel), f64::from(c.decel), f64::from(c.steps));
        let peak = f64::from(c.hz).min((2.0 * n * a * d / (a + d)).sqrt());
        let up = peak / a;
        let down = peak / d;
        let duration = n / peak + (up + down) * 0.5;
        let t = f64::from(self.elapsed_ms) / 1000.0;
        let (speed, distance) = if t + 1e-10 >= duration {
            self.busy = false;
            self.done = true;
            (0.0, n)
        } else if t < up {
            (a * t, 0.5 * a * t * t)
        } else if t < duration - down {
            (peak, peak * (t - up * 0.5))
        } else {
            let left = duration - t;
            (d * left, n - 0.5 * d * left * left)
        };
        self.hz = speed.round() as i32;
        let next = if self.done {
            i32::from(c.steps)
        } else {
            ((distance + 1e-9).floor() as i32).clamp(self.sent, i32::from(c.steps) - 1)
        };
        let delta = next - self.sent;
        self.sent = next;
        i64::from(delta)
    }
}
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Motion {
    pub axes: [Axis; 6],
    pub alarm: bool,
    pub in_position: bool,
    pub gripper_command: bool,
    pub gripper_closed: bool,
    pub(crate) cell: ArmCell,
    pub pto: PulseTrain,
    pub hsc: i64,
    hsc_reset_held: bool,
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
            cell: ArmCell::default(),
            pto: PulseTrain::default(),
            hsc: 0,
            hsc_reset_held: false,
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
            self.cell.clear_contact();
            self.blocked_since = None;
        }
        if invalid {
            self.alarm = true;
            return;
        }
        for (axis, &target) in self.axes.iter_mut().zip(targets) {
            axis.target = target;
        }
        self.in_position = !self.alarm && self.axes[..targets.len()].iter().all(Axis::settled);
    }
    pub(crate) fn pulse(&mut self, enabled: bool, pulse: bool, direction: bool, jam: bool) {
        self.direction = direction;
        if pulse && !self.previous_pulse && enabled {
            self.emit_steps(1, jam);
        }
        self.previous_pulse = pulse;
    }
    pub(crate) fn reset_counter(&mut self, reset: bool) {
        if reset && !self.hsc_reset_held {
            self.hsc = 0;
        }
        self.hsc_reset_held = reset;
    }
    pub(crate) fn position_command(&mut self, c: PulseCommand, enabled: bool) {
        let rising = c.start && !self.pto.previous_start;
        self.pto.previous_start = c.start;
        if !enabled || c.stop {
            self.pto.abort();
            self.pto.error = false;
            self.in_position = false;
        } else if rising && !self.pto.busy {
            self.pto.abort();
            self.pto.sent = 0;
            self.in_position = false;
            self.pto.error = [c.steps, c.hz, c.accel, c.decel].iter().any(|&v| v <= 0);
            if self.pto.error {
                return;
            }
            self.direction = c.forward;
            let count = i64::from(c.steps);
            self.pto.target = self.pulse_count + if c.forward { count } else { -count };
            self.pto.command = c;
            self.pto.elapsed_ms = 0;
            self.pto.busy = true;
        }
    }
    pub(crate) fn pulse_tick(&mut self, ready: bool, failed: bool, jam: bool) {
        if !self.pto.busy {
            return;
        }
        if failed {
            self.pto.abort();
            self.pto.error = true;
            return;
        }
        if !ready {
            return;
        }
        let count = self.pto.tick();
        self.emit_steps(count, jam);
        self.in_position = self.pto.done && self.actual_steps == self.pto.target;
    }
    fn emit_steps(&mut self, count: i64, jam: bool) {
        let delta = if self.direction { count } else { -count };
        self.pulse_count += delta;
        if jam {
            self.missed_steps += count as u64;
        } else {
            self.actual_steps += delta;
            self.hsc += delta;
        }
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
        let before = arm.then(|| self.axes.clone());
        for (index, axis) in self.axes[..count].iter_mut().enumerate() {
            axis.tick(
                enabled && !self.alarm,
                jam || (arm && self.alarm),
                speed,
                accel,
                decel,
            );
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
        if let Some(before) = before {
            let mut pose = self.pose();
            if self
                .axes
                .iter()
                .zip(&before)
                .any(|(a, b)| a.precise_position != b.precise_position)
            {
                let after = self.axes.clone();
                let max_delta = before
                    .iter()
                    .zip(&after)
                    .map(|(start, end)| (end.precise_position - start.precise_position).abs())
                    .max()
                    .unwrap_or(0);
                let steps =
                    (max_delta / ARM_SWEEP_STEP + (max_delta % ARM_SWEEP_STEP != 0) as i64).max(1);
                let mut hit = None;
                for step in 1..=steps {
                    for (axis, (start, end)) in self.axes.iter_mut().zip(before.iter().zip(&after))
                    {
                        let delta = end.precise_position - start.precise_position;
                        axis.precise_position = start.precise_position + delta * step / steps;
                    }
                    let next_pose = self.pose();
                    if let Some(contact) = self.cell.collision(&next_pose, self.gripper_closed) {
                        hit = Some(contact);
                        break;
                    }
                }
                if let Some(contact) = hit {
                    self.cell.latch_contact(contact);
                    self.alarm = true;
                    self.axes = before;
                    for axis in &mut self.axes {
                        axis.tick(false, true, speed, accel, decel);
                    }
                    pose = self.pose();
                } else {
                    self.axes = after;
                    pose = self.pose();
                }
            }
            if self.grip_due.is_some_and(|due| now >= due) && !jam {
                let mut next = self.cell.clone();
                next.grip(&pose, self.gripper_command);
                if let Some(contact) = next.collision(&pose, self.gripper_command) {
                    self.cell.latch_contact(contact);
                    self.alarm = true;
                } else {
                    self.cell = next;
                    self.gripper_closed = self.gripper_command;
                }
                self.grip_due = None;
            }
            self.cell.tick(&pose, self.gripper_closed);
        } else if self.grip_due.is_some_and(|due| now >= due) && !jam {
            self.gripper_closed = self.gripper_command;
            self.grip_due = None;
        }
        self.in_position = !self.alarm && self.axes[..count].iter().all(Axis::settled);
    }
    /// Six revolute joints, local axes Z/Y/Y/X/Y/X; millimetre link dimensions.
    pub fn joints(&self) -> Vec<[i32; 3]> {
        self.kinematics()
            .0
            .map(|p| p.map(|v| (v * 10.0).round() as i32))
            .to_vec()
    }
    pub fn tool_frame(&self) -> Vec<[i32; 3]> {
        let (joints, rotation) = self.kinematics();
        let origin = joints[6].map(|v| (v * 10.0).round() as i32);
        let mut frame = vec![origin];
        for (column, _) in rotation[0].iter().enumerate() {
            frame.push(std::array::from_fn(|row| {
                origin[row] + (rotation[row][column] * 300.0).round() as i32
            }));
        }
        frame
    }
    fn pose(&self) -> Pose {
        let (points, rotation) = self.kinematics();
        Pose::new(points, rotation)
    }
    fn kinematics(&self) -> ([[f64; 3]; 7], [[f64; 3]; 3]) {
        let mut result = [[0.0; 3]; 7];
        let mut rotation = [[1.0, 0.0, 0.0], [0.0, 1.0, 0.0], [0.0, 0.0, 1.0]];
        let mut p = [0.0; 3];
        for (index, axis) in self.axes.iter().enumerate() {
            let angle = (axis.precise_position as f64 / 10_000.0).to_radians();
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
            result[index + 1] = p;
        }
        (result, rotation)
    }
}
