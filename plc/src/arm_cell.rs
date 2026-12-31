//! Three-dimensional teaching cell. Lengths are in mm and time in seconds.
use std::ops::{Add, Mul, Sub};

#[derive(Clone, Copy, Debug, Default)]
struct Vec3([f64; 3]);

impl Add for Vec3 {
    type Output = Self;
    fn add(self, rhs: Self) -> Self {
        Self(std::array::from_fn(|i| self.0[i] + rhs.0[i]))
    }
}
impl Sub for Vec3 {
    type Output = Self;
    fn sub(self, rhs: Self) -> Self {
        self + rhs * -1.0
    }
}
impl Mul<f64> for Vec3 {
    type Output = Self;
    fn mul(self, rhs: f64) -> Self {
        Self(self.0.map(|x| x * rhs))
    }
}
impl Vec3 {
    fn dot(self, rhs: Self) -> f64 {
        self.0.iter().zip(rhs.0).map(|(a, b)| a * b).sum()
    }
    fn fixed(self) -> [i64; 3] {
        self.0.map(|v| (v * 1_000_000.0).round() as i64)
    }
    fn from_fixed(v: [i64; 3]) -> Self {
        Self(v.map(|x| x as f64 / 1_000_000.0))
    }
}

const RADIUS: f64 = 15.0;
const DT: f64 = 0.001;
const PICK: Vec3 = Vec3([421.0, 243.0, 113.0]);
pub(crate) const LINK_RADII: [f64; 6] = [25.0, 19.0, 15.0, 11.0, 9.0, 8.0];
const PARTS: [&str; 9] = ["J1", "J2", "J3", "J4", "J5", "J6", "夹爪座", "左指", "右指"];
const JAW_RADIUS: f64 = 3.0;
const JAW_LENGTH: f64 = 36.0;
const OPEN_GAP: f64 = 30.0;
const HOLD_GAP: f64 = RADIUS + JAW_RADIUS;
const EMPTY_GAP: f64 = 9.0;

#[derive(Clone, Copy)]
struct Block {
    name: &'static str,
    min: Vec3,
    max: Vec3,
}
const BLOCKS: [Block; 3] = [
    Block {
        name: "pickup",
        min: Vec3([390.0, 209.0, 0.0]),
        max: Vec3([452.0, 277.0, 98.0]),
    },
    Block {
        name: "dropoff",
        min: Vec3([380.0, -290.0, 0.0]),
        max: Vec3([465.0, -200.0, 55.0]),
    },
    Block {
        name: "obstacle",
        min: Vec3([0.0, 300.0, 0.0]),
        max: Vec3([55.0, 355.0, 215.0]),
    },
];

#[derive(Clone, Copy)]
struct Capsule(Vec3, Vec3, f64);
impl Capsule {
    fn bottom(self) -> f64 {
        let Self(Vec3([_, _, z0]), Vec3([_, _, z1]), radius) = self;
        z0.min(z1) - radius
    }
    fn nearest(self, p: Vec3) -> Vec3 {
        let d = self.1 - self.0;
        let length2 = d.dot(d);
        self.0
            + d * if length2 > 0.0 {
                ((p - self.0).dot(d) / length2).clamp(0.0, 1.0)
            } else {
                0.0
            }
    }
    fn hits_sphere(self, p: Vec3, r: f64) -> bool {
        let d = p - self.nearest(p);
        d.dot(d) < (self.2 + r).powi(2)
    }
    fn hits_capsule(self, other: Self) -> bool {
        if [other.0, other.1]
            .into_iter()
            .any(|p| self.hits_sphere(p, other.2))
            || [self.0, self.1]
                .into_iter()
                .any(|p| other.hits_sphere(p, self.2))
        {
            return true;
        }
        let (u, v, w) = (self.1 - self.0, other.1 - other.0, self.0 - other.0);
        let (a, b, c, d, e) = (u.dot(u), u.dot(v), v.dot(v), u.dot(w), v.dot(w));
        let det = a * c - b * b;
        if det <= 1e-12 {
            return false;
        }
        let (s, t) = ((b * e - c * d) / det, (a * e - b * d) / det);
        let delta = w + u * s - v * t;
        (0.0..=1.0).contains(&s)
            && (0.0..=1.0).contains(&t)
            && delta.dot(delta) < (self.2 + other.2).powi(2)
    }
    fn hits_block(self, block: Block) -> bool {
        // Distance to a box is piecewise quadratic along a segment. Split at
        // the face planes and check the minimum within each interval.
        let d = self.1 - self.0;
        let mut cuts = [1.0; 8];
        cuts[0] = 0.0;
        let mut n = 1;
        for i in 0..3 {
            if d.0[i] == 0.0 {
                continue;
            }
            for face in [block.min.0[i], block.max.0[i]] {
                let t = (face - self.0 .0[i]) / d.0[i];
                if t > 0.0 && t < 1.0 {
                    cuts[n] = t;
                    n += 1;
                }
            }
        }
        cuts[..n + 1].sort_unstable_by(f64::total_cmp);
        cuts[..n + 1].windows(2).any(|w| {
            let p = self.0 + d * ((w[0] + w[1]) * 0.5);
            let mut numerator = 0.0;
            let mut denom = 0.0;
            for i in 0..3 {
                let face = p.0[i].clamp(block.min.0[i], block.max.0[i]);
                if face != p.0[i] {
                    numerator += d.0[i] * (face - self.0 .0[i]);
                    denom += d.0[i].powi(2);
                }
            }
            let t = if denom == 0.0 {
                w[0]
            } else {
                (numerator / denom).clamp(w[0], w[1])
            };
            let p = self.0 + d * t;
            let delta = p - block.closest(p);
            delta.dot(delta) < self.2.powi(2)
        })
    }
}
impl Block {
    fn closest(self, p: Vec3) -> Vec3 {
        Vec3(std::array::from_fn(|i| {
            p.0[i].clamp(self.min.0[i], self.max.0[i])
        }))
    }
}

pub(crate) struct Pose {
    points: [Vec3; 7],
    basis: [Vec3; 3],
}
impl Pose {
    pub(crate) fn new(points: [[f64; 3]; 7], rotation: [[f64; 3]; 3]) -> Self {
        Self {
            points: points.map(Vec3),
            basis: std::array::from_fn(|i| Vec3(rotation.map(|row| row[i]))),
        }
    }
    fn world(&self, local: Vec3) -> Vec3 {
        self.points[6]
            + self.basis[0] * local.0[0]
            + self.basis[1] * local.0[1]
            + self.basis[2] * local.0[2]
    }
    fn local(&self, point: Vec3) -> Vec3 {
        Vec3(self.basis.map(|b| b.dot(point - self.points[6])))
    }
    fn colliders(&self, gap: f64) -> [Capsule; 9] {
        std::array::from_fn(|i| match i {
            0..=5 => Capsule(self.points[i], self.points[i + 1], LINK_RADII[i]),
            6 => Capsule(
                self.world(Vec3([0.0, -gap, 0.0])),
                self.world(Vec3([0.0, gap, 0.0])),
                JAW_RADIUS,
            ),
            _ => {
                let y = if i == 7 { -gap } else { gap };
                Capsule(
                    self.world(Vec3([0.0, y, 0.0])),
                    self.world(Vec3([JAW_LENGTH, y, 0.0])),
                    JAW_RADIUS,
                )
            }
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) struct Collision {
    pub(crate) object: &'static str,
    pub(crate) part: &'static str,
    pub(crate) other: &'static str,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ArmCell {
    position: [i64; 3],
    velocity: [i64; 3],
    offset: Option<[i64; 3]>,
    pub(crate) contact: &'static str,
    pub(crate) contact_part: &'static str,
    pub(crate) contact_with: &'static str,
}
impl Default for ArmCell {
    fn default() -> Self {
        Self {
            position: PICK.fixed(),
            velocity: [0; 3],
            offset: None,
            contact: "",
            contact_part: "",
            contact_with: "",
        }
    }
}
impl ArmCell {
    pub(crate) fn holding(&self) -> bool {
        self.offset.is_some()
    }
    pub(crate) fn latch_contact(&mut self, contact: Collision) {
        self.contact = contact.object;
        self.contact_part = contact.part;
        self.contact_with = contact.other;
    }
    pub(crate) fn clear_contact(&mut self) {
        self.contact = "";
        self.contact_part = "";
        self.contact_with = "";
    }
    fn gap(&self, closed: bool) -> f64 {
        if let Some(offset) = self.offset {
            HOLD_GAP + Vec3::from_fixed(offset).0[1].abs()
        } else if closed {
            EMPTY_GAP
        } else {
            OPEN_GAP
        }
    }
    fn placed_sphere(&self, pose: &Pose) -> Vec3 {
        self.offset.map_or(Vec3::from_fixed(self.position), |p| {
            pose.world(Vec3::from_fixed(p))
        })
    }
    pub(crate) fn collision(&self, pose: &Pose, closed: bool) -> Option<Collision> {
        let colliders = pose.colliders(self.gap(closed));
        let sphere = self.placed_sphere(pose);
        for (i, shape) in colliders.iter().copied().enumerate() {
            if i != 0 && shape.bottom() < 0.0 {
                return Some(Collision {
                    object: "floor",
                    part: PARTS[i],
                    other: "floor",
                });
            }
            for block in BLOCKS {
                if shape.hits_block(block) {
                    return Some(Collision {
                        object: block.name,
                        part: PARTS[i],
                        other: block.name,
                    });
                }
            }
            // Exclude neighbors and the pieces sharing the tool mount.
            let upstream = if i == 6 {
                4
            } else {
                i.saturating_sub(1).min(5)
            };
            for (j, other) in colliders[..upstream].iter().copied().enumerate() {
                if shape.hits_capsule(other) {
                    return Some(Collision {
                        object: "self",
                        part: PARTS[i],
                        other: PARTS[j],
                    });
                }
            }
            if (!self.holding() || i < 6) && shape.hits_sphere(sphere, RADIUS - 0.00001) {
                return Some(Collision {
                    object: "workpiece",
                    part: PARTS[i],
                    other: "workpiece",
                });
            }
        }
        if self.holding() {
            if sphere.0[2] < RADIUS - 0.00001 {
                return Some(Collision {
                    object: "floor",
                    part: "workpiece",
                    other: "floor",
                });
            }
            for block in BLOCKS {
                if Capsule(sphere, sphere, RADIUS - 0.00001).hits_block(block) {
                    return Some(Collision {
                        object: block.name,
                        part: "workpiece",
                        other: block.name,
                    });
                }
            }
        }
        None
    }
    pub(crate) fn grip(&mut self, pose: &Pose, closed: bool) {
        if !closed {
            self.offset = None;
        } else if !self.holding() {
            let local = pose.local(Vec3::from_fixed(self.position));
            let [x, y, z] = local.0;
            if (26.0..=35.0).contains(&x) && y.abs() <= 4.0 && z.abs() <= 5.0 {
                self.offset = Some(local.fixed());
            }
        }
    }
    pub(crate) fn tick(&mut self, pose: &Pose, closed: bool) {
        let old = Vec3::from_fixed(self.position);
        if self.holding() {
            let p = self.placed_sphere(pose);
            self.position = p.fixed();
            self.velocity = ((p - old) * (1.0 / DT)).fixed();
            return;
        }
        let mut p = old;
        let mut v = Vec3::from_fixed(self.velocity);
        v.0[2] -= 9810.0 * DT;
        let colliders = pose.colliders(self.gap(closed));
        // Sweep each component against rounded box faces and the floor. Small
        // steps also limit tunneling when the tool releases a fast workpiece.
        let steps = ((v.dot(v).sqrt() * DT / 2.0).ceil() as usize).max(1);
        for _ in 0..steps {
            for i in [2, 0, 1] {
                let mut q = p;
                q.0[i] += v.0[i] * DT / steps as f64;
                if i == 2 {
                    q.0[i] = q.0[i].max(RADIUS);
                }
                for block in BLOCKS {
                    let other: f64 = (0..3)
                        .filter(|&j| j != i)
                        .map(|j| (p.0[j] - p.0[j].clamp(block.min.0[j], block.max.0[j])).powi(2))
                        .sum();
                    if other >= RADIUS.powi(2) {
                        continue;
                    }
                    let clearance = (RADIUS.powi(2) - other).sqrt();
                    let lower = block.min.0[i] - clearance;
                    let upper = block.max.0[i] + clearance;
                    if p.0[i] <= lower + 0.00001 && q.0[i] > lower {
                        q.0[i] = lower;
                    }
                    if p.0[i] >= upper - 0.00001 && q.0[i] < upper {
                        q.0[i] = upper;
                    }
                }
                if q.0[i] != p.0[i] + v.0[i] * DT / steps as f64 {
                    v.0[i] = if v.0[i].abs() < 35.0 {
                        0.0
                    } else {
                        -0.22 * v.0[i]
                    };
                    for (j, velocity) in v.0.iter_mut().enumerate() {
                        if j != i {
                            *velocity *= 0.86;
                        }
                    }
                }
                // Arrest a fall against the arm while keeping the sphere clear.
                if colliders.iter().any(|c| {
                    c.hits_sphere(q, RADIUS - 0.00001) && !c.hits_sphere(p, RADIUS - 0.00001)
                }) {
                    v.0[i] = if v.0[i].abs() < 35.0 {
                        0.0
                    } else {
                        -0.22 * v.0[i]
                    };
                } else {
                    p = q;
                }
            }
        }
        self.position = p.fixed();
        self.velocity = v.fixed();
    }
    pub(crate) fn json(&self, closed: bool) -> String {
        let coords = |v: Vec3| format!("{:?}", v.0.map(|x| (x * 10.0).round() as i32));
        let blocks = BLOCKS
            .map(|b| {
                format!(
                    r#"{{"id":"{}","min":{},"max":{}}}"#,
                    b.name,
                    coords(b.min),
                    coords(b.max)
                )
            })
            .join(",");
        format!(
            r#"{{"contact":"{}","contactPart":"{}","contactWith":"{}","holding":{},"position":{},"velocity":{},"radius":{},"jawGap":{},"jawLength":{},"linkRadii":{:?},"blocks":[{}]}}"#,
            self.contact,
            self.contact_part,
            self.contact_with,
            self.holding(),
            coords(Vec3::from_fixed(self.position)),
            coords(Vec3::from_fixed(self.velocity)),
            RADIUS * 10.0,
            self.gap(closed) * 10.0,
            JAW_LENGTH * 10.0,
            LINK_RADII.map(|r| r * 10.0),
            blocks
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cap_capsule_and_box_contacts_use_all_three_coordinates() {
        let v = |x, y, z| Vec3([x, y, z]);
        let a = Capsule(v(-10.0, 0.0, 0.0), v(10.0, 0.0, 0.0), 1.0);
        let crossing = |z| Capsule(v(0.0, -10.0, z), v(0.0, 10.0, z), 1.0);
        assert!(a.hits_capsule(crossing(1.9)));
        assert!(!a.hits_capsule(crossing(2.1)));
        let b = Block {
            name: "test",
            min: v(-1.0, -1.0, -1.0),
            max: v(1.0, 1.0, 1.0),
        };
        assert!(a.hits_block(b));
        assert!(crossing(1.9).hits_block(b));
        assert!(!crossing(2.1).hits_block(b));
        assert!(!Capsule(v(1.8, 1.8, 0.0), v(1.8, 1.8, 0.0), 1.0).hits_block(b));
    }
}
