//! Conveyor switch front end. Geometry and interference precede response and filtering.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SensorConfig {
    pub photo_mm: u32,
    pub proximity_mm: u32,
    pub hysteresis_tenths: u32,
    pub bounce_ms: u32,
    pub false_per_mille: u32,
    pub miss_per_mille: u32,
    pub window_ms: u32,
    pub seed: u32,
}

impl Default for SensorConfig {
    fn default() -> Self {
        Self {
            photo_mm: 500,
            proximity_mm: 600,
            hysteresis_tenths: 0,
            bounce_ms: 0,
            false_per_mille: 0,
            miss_per_mille: 0,
            window_ms: 10,
            seed: 1,
        }
    }
}

#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub(crate) struct SensorChannel {
    pub raw: bool,
    held: bool,
    edge: Option<u64>,
    pub detected: bool,
    pub cause: &'static str,
}

impl SensorChannel {
    pub fn detect(
        &mut self,
        gap: i32,
        now: u64,
        channel: u64,
        cfg: SensorConfig,
        stuck: bool,
    ) -> bool {
        // Signed distance from the closest parcel to the nominal sensing zone, in 0.1 mm.
        self.raw = gap <= 0;
        let held = self.raw || (self.held && gap <= cfg.hysteresis_tenths as i32);
        if held != self.held {
            self.held = held;
            self.edge = Some(now);
        }
        let bouncing = self.edge.is_some_and(|edge| {
            let age = now - edge;
            age < u64::from(cfg.bounce_ms) && age % 2 == 0
        });
        let limit = if held {
            cfg.miss_per_mille
        } else {
            cfg.false_per_mille
        };
        let (value, cause) = if stuck {
            (true, "stuck")
        } else if limit > 0 && noise_sample(now, channel, cfg) < limit {
            (!held, if held { "miss" } else { "false" })
        } else if bouncing {
            (!held, "bounce")
        } else if held && !self.raw {
            (true, "hold")
        } else {
            (held, "")
        };
        self.detected = value;
        self.cause = cause;
        value
    }
}

// Index the pseudo-random draw by virtual time, never by the number of calls.
// Adjacent scans can both evaluate the same boundary millisecond.
fn noise_sample(now: u64, channel: u64, cfg: SensorConfig) -> u32 {
    let window = now / u64::from(cfg.window_ms.max(1));
    let mut x = window.wrapping_mul(2).wrapping_add(channel);
    x = x
        .wrapping_mul(0x9e37_79b9_7f4a_7c15)
        .wrapping_add(u64::from(cfg.seed));
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58_476d_1ce4_e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d0_49bb_1331_11eb);
    ((x ^ (x >> 31)) % 1000) as u32
}
