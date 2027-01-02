#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct State {
    pub phase: u8,
    pub cycles: u64,
    pub start: bool,
    pub stop: bool,
    pub image_start: bool,
    pub image_stop: bool,
    pub run: bool,
    pub output: bool,
}

impl State {
    pub const fn initial() -> Self {
        Self {
            phase: 0,
            cycles: 0,
            start: false,
            stop: false,
            image_start: false,
            image_stop: false,
            run: false,
            output: false,
        }
    }

    pub fn step(self) -> Self {
        let mut next = self;
        match self.phase {
            0 => {
                next.image_start = self.start;
                next.image_stop = self.stop;
            }
            1 => next.run = (self.image_start || self.run) && !self.image_stop,
            _ => {
                next.output = self.run;
                next.cycles = self.cycles.saturating_add(1);
            }
        }
        next.phase = (self.phase + 1) % 3;
        next
    }

    fn json(self) -> String {
        format!(
            "{{\"phase\":{},\"cycles\":{},\"start\":{},\"stop\":{},\"imageStart\":{},\"imageStop\":{},\"run\":{},\"output\":{}}}",
            self.phase, self.cycles, self.start, self.stop,
            self.image_start, self.image_stop, self.run, self.output
        )
    }
}

pub fn solved(
    kind: &str,
    before: State,
    after: State,
    started: bool,
    _rose: bool,
    missed: bool,
) -> bool {
    if before.phase != 2 {
        return false;
    }
    match kind {
        "hold" => started && !after.image_start && !after.image_stop && after.output,
        "priority" => after.image_start && after.image_stop && !after.run && !after.output,
        "miss" => missed && !after.image_start && !after.run && !after.output,
        _ => false,
    }
}

/// Worker operation 25. A short, fixed-field protocol avoids accepting executable code.
pub fn dispatch(payload: &str) -> String {
    let mut fields = payload.split('|');
    match fields.next() {
        Some("init") if fields.next().is_none() => {
            format!("{{\"ok\":true,\"state\":{}}}", State::initial().json())
        }
        Some("step") => match parse_step(fields) {
            Ok(state) => format!("{{\"ok\":true,\"state\":{}}}", state.step().json()),
            Err(()) => "{\"ok\":false,\"error\":\"invalid PLC scan state\"}".into(),
        },
        Some("solved") => {
            let Some(kind) = fields.next() else {
                return invalid();
            };
            let before = match parse_state(&mut fields) {
                Ok(s) => s,
                Err(()) => return invalid(),
            };
            let after = match parse_state(&mut fields) {
                Ok(s) => s,
                Err(()) => return invalid(),
            };
            let evidence = (fields.next(), fields.next(), fields.next());
            let (Some(started), Some(rose), Some(missed)) = evidence else {
                return invalid();
            };
            if fields.next().is_some() {
                return invalid();
            }
            let Some(started) = parse_bool(started) else {
                return invalid();
            };
            let Some(rose) = parse_bool(rose) else {
                return invalid();
            };
            let Some(missed) = parse_bool(missed) else {
                return invalid();
            };
            format!(
                "{{\"ok\":true,\"solved\":{}}}",
                solved(kind, before, after, started, rose, missed)
            )
        }
        _ => invalid(),
    }
}

fn parse_step(mut fields: impl Iterator<Item = impl AsRef<str>>) -> Result<State, ()> {
    let mut raw = Vec::new();
    for field in fields.by_ref() {
        raw.push(field.as_ref().to_string());
    }
    if raw.len() != 8 {
        return Err(());
    }
    let mut iter = raw.iter().map(String::as_str);
    parse_state(&mut iter)
}

fn invalid() -> String {
    "{\"ok\":false,\"error\":\"invalid PLC scan payload\"}".into()
}

fn parse_bool(text: &str) -> Option<bool> {
    match text {
        "0" => Some(false),
        "1" => Some(true),
        _ => None,
    }
}

fn parse_state<'a>(fields: &mut impl Iterator<Item = &'a str>) -> Result<State, ()> {
    let phase = fields.next().ok_or(())?.parse::<u8>().map_err(|_| ())?;
    let cycles = fields.next().ok_or(())?.parse::<u64>().map_err(|_| ())?;
    let mut bit = || fields.next().and_then(parse_bool).ok_or(());
    let state = State {
        phase,
        cycles,
        start: bit()?,
        stop: bit()?,
        image_start: bit()?,
        image_stop: bit()?,
        run: bit()?,
        output: bit()?,
    };
    if phase >= 3 {
        return Err(());
    }
    Ok(state)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cycle(mut state: State) -> State {
        for _ in 0..3 {
            state = state.step();
        }
        state
    }

    #[test]
    fn input_sampling_program_and_output_refresh_are_separate() {
        let mut state = State {
            start: true,
            ..State::initial()
        };
        let sampled = state.step();
        assert!(sampled.image_start);
        assert!(!sampled.run);
        state = State {
            start: false,
            ..sampled
        }
        .step();
        assert!(state.run);
        assert!(!state.output);
        state = state.step();
        assert!(state.output);
        assert_eq!(state.cycles, 1);
    }

    #[test]
    fn stop_priority_and_missed_pulse_match_the_teaching_cases() {
        for running in [false, true] {
            let sampled = State {
                start: true,
                stop: true,
                run: running,
                output: running,
                ..State::initial()
            }
            .step();
            let executed = sampled.step();
            let refreshed = executed.step();
            assert!(!refreshed.run && !refreshed.output);
        }
        let mut state = State::initial().step();
        state.start = true;
        state.start = false;
        let sampled = state.step();
        let executed = sampled.step();
        assert!(!executed.image_start && !executed.output);
        assert!(solved("miss", sampled, executed, false, true, true));
    }

    #[test]
    fn holding_and_stop_after_sampling_have_scan_accurate_results() {
        let before = State {
            start: false,
            ..cycle(State {
                start: true,
                ..State::initial()
            })
        }
        .step()
        .step();
        let after = before.step();
        assert!(solved("hold", before, after, true, false, false));
        let running = cycle(State {
            start: true,
            ..State::initial()
        });
        let sampled = State {
            start: false,
            ..running
        }
        .step();
        let executed = State {
            stop: true,
            ..sampled
        }
        .step();
        assert!(executed.output);
        let refreshed = executed.step();
        assert!(refreshed.output);
        assert!(!cycle(refreshed).output);
    }

    #[test]
    fn protocol_rejects_out_of_range_phase_and_trailing_fields() {
        assert!(dispatch("init").contains("\"ok\":true"));
        assert!(dispatch("step|3|0|0|0|0|0|0|0").contains("\"ok\":false"));
        assert!(dispatch("step|0|0|0|0|0|0|0|0|1").contains("\"ok\":false"));
        assert!(dispatch("solved|anything|0|0|0").contains("\"ok\":false"));
    }
}
