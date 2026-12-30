use plc_lesson_core::{compile, Phase, Plant, PlantKind, Simulator, Value};

fn sim(source: &str) -> Simulator {
    Simulator::new(compile(source).unwrap(), 10).unwrap()
}
const TIMER: &str = "PROGRAM T VAR_INPUT x: BOOL; END_VAR VAR_OUTPUT q: BOOL; END_VAR VAR t: TON; END_VAR t(IN := x, PT := T#20ms); q := t.Q; END_PROGRAM";

#[test]
fn input_and_output_images_are_isolated() {
    let mut s =
        sim("PROGRAM P VAR_INPUT x:BOOL; END_VAR VAR_OUTPUT q:BOOL; END_VAR q:=x; END_PROGRAM");
    s.step().unwrap();
    s.set_input("x", Value::Bool(true)).unwrap();
    s.step().unwrap();
    assert_eq!(s.phase(), Phase::Executed);
    assert_eq!(s.get("q").unwrap(), Value::Bool(false));
    s.scan().unwrap();
    s.step().unwrap();
    s.step().unwrap();
    assert_eq!(s.get("q").unwrap(), Value::Bool(true));
    assert_eq!(s.output("q").unwrap(), Value::Bool(false));
    s.step().unwrap();
    assert_eq!(s.output("q").unwrap(), Value::Bool(true));
}

#[test]
fn timer_boundaries_and_snapshot_memory() {
    let mut s = sim(TIMER);
    s.set_input("x", Value::Bool(true)).unwrap();
    s.scan_at(0).unwrap();
    s.scan_at(19).unwrap();
    assert_eq!(s.get("q").unwrap(), Value::Bool(false));
    let snap = s.snapshot();
    s.scan_at(20).unwrap();
    assert_eq!(s.get("q").unwrap(), Value::Bool(true));
    let expected = s.json();
    s.restore(&snap).unwrap();
    s.scan_at(20).unwrap();
    assert_eq!(s.json(), expected);
    s.set_input("x", Value::Bool(false)).unwrap();
    s.scan_at(21).unwrap();
    assert_eq!(s.get("t.ET").unwrap(), Value::Time(0));
    assert!(sim(TIMER).restore(&snap).is_err());
}

#[test]
fn types_precedence_and_fault_rollback() {
    let mut s = sim("PROGRAM P VAR_OUTPUT n:INT; q:BOOL; END_VAR n:=2+3*4; IF n=14 AND NOT FALSE THEN q:=TRUE; ELSE q:=FALSE; END_IF; END_PROGRAM");
    s.scan().unwrap();
    assert_eq!(s.get("n").unwrap(), Value::Int(14));
    assert_eq!(s.get("q").unwrap(), Value::Bool(true));
    for (source, code) in [
        (
            "PROGRAM P VAR n:INT; END_VAR n:=TRUE; END_PROGRAM",
            "E_TYPE",
        ),
        ("PROGRAM P q:=TRUE; END_PROGRAM", "E_NAME"),
    ] {
        assert_eq!(compile(source).unwrap_err().code, code);
    }
    let mut s = sim("PROGRAM P VAR_OUTPUT n:INT:=32767; END_VAR n:=n+1; END_PROGRAM");
    assert_eq!(s.scan().unwrap_err().code, "R_OVERFLOW");
    assert_eq!(s.get("n").unwrap(), Value::Int(32767));
    assert_eq!(s.output("n").unwrap(), Value::Int(32767));
    let mut s = sim("PROGRAM P VAR n:INT; END_VAR n:=1/n; END_PROGRAM");
    assert_eq!(s.scan().unwrap_err().code, "R_ZERO");
}

#[test]
fn edge_counter_reset_priority() {
    let mut s = sim("PROGRAM P VAR_INPUT x:BOOL; reset:BOOL; END_VAR VAR c:CTU; r:R_TRIG; END_VAR r(CLK:=x); c(CU:=r.Q, RESET:=reset, PV:=2); END_PROGRAM");
    for (x, reset, count) in [
        (true, false, 1),
        (true, false, 1),
        (false, false, 1),
        (true, false, 2),
        (false, false, 2),
        (true, true, 0),
        (true, false, 0),
    ] {
        s.set_input("x", Value::Bool(x)).unwrap();
        s.set_input("reset", Value::Bool(reset)).unwrap();
        s.scan().unwrap();
        assert_eq!(s.get("c.CV").unwrap(), Value::Int(count));
    }
}

#[test]
fn off_delay_and_pulse_timers_hold_boundaries() {
    let mut s = sim("PROGRAM T VAR_INPUT x:BOOL; s:BOOL; END_VAR VAR_OUTPUT q:BOOL; p:BOOL; END_VAR VAR off:TOF; pulse:TP; END_VAR off(IN:=x, PT:=T#20ms); q:=off.Q; pulse(IN:=s, PT:=T#30ms); p:=pulse.Q; END_PROGRAM");
    s.scan_at(0).unwrap();
    assert_eq!(s.get("q").unwrap(), Value::Bool(false));
    s.set_input("x", Value::Bool(true)).unwrap();
    s.scan_at(10).unwrap();
    assert_eq!(s.get("q").unwrap(), Value::Bool(true));
    s.set_input("x", Value::Bool(false)).unwrap();
    s.scan_at(20).unwrap();
    assert_eq!(s.get("off.ET").unwrap(), Value::Time(0));
    assert_eq!(s.get("q").unwrap(), Value::Bool(true));
    s.scan_at(39).unwrap();
    assert_eq!(s.get("off.ET").unwrap(), Value::Time(19));
    assert_eq!(s.get("q").unwrap(), Value::Bool(true));
    s.scan_at(40).unwrap();
    assert_eq!(s.get("off.ET").unwrap(), Value::Time(20));
    assert_eq!(s.get("q").unwrap(), Value::Bool(false));
    s.set_input("s", Value::Bool(true)).unwrap();
    s.scan_at(50).unwrap();
    assert_eq!(s.get("p").unwrap(), Value::Bool(true));
    s.set_input("s", Value::Bool(false)).unwrap();
    s.scan_at(60).unwrap();
    assert_eq!(s.get("pulse.ET").unwrap(), Value::Time(10));
    assert_eq!(s.get("p").unwrap(), Value::Bool(true));
    s.scan_at(70).unwrap();
    assert_eq!(s.get("pulse.ET").unwrap(), Value::Time(20));
    s.scan_at(80).unwrap();
    assert_eq!(s.get("pulse.ET").unwrap(), Value::Time(30));
    assert_eq!(s.get("p").unwrap(), Value::Bool(false));
    s.set_input("s", Value::Bool(true)).unwrap();
    s.scan_at(90).unwrap();
    assert_eq!(s.get("p").unwrap(), Value::Bool(true));
    s.set_input("s", Value::Bool(false)).unwrap();
    s.scan_at(100).unwrap();
    s.set_input("s", Value::Bool(true)).unwrap();
    s.scan_at(110).unwrap();
    assert_eq!(
        s.get("p").unwrap(),
        Value::Bool(true),
        "TP 不应在脉冲期间重触发"
    );
    s.scan_at(120).unwrap();
    assert_eq!(s.get("p").unwrap(), Value::Bool(false));
}

#[test]
fn textbook_original_source() {
    let mut s = sim(include_str!(
        "../../manuscript/assets/examples/ladder/FB_QualifiedBatch.st"
    ));
    let levels = [0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1];
    s.set_input("xEnable", Value::Bool(true)).unwrap();
    let mut events = Vec::new();
    for (index, level) in levels.iter().enumerate() {
        s.set_input("xPhotoBlocked", Value::Bool(*level == 1))
            .unwrap();
        s.scan().unwrap();
        if s.get("xCountEvent").unwrap() == Value::Bool(true) {
            events.push(index * 10);
        }
    }
    assert_eq!(events, vec![70, 170]);
    assert_eq!(s.get("iCount").unwrap(), Value::Int(2));
}

#[test]
fn physical_feedback_delay_and_jam_restore() {
    let mut s = sim("PROGRAM P VAR_INPUT xFeedback:BOOL; END_VAR VAR_OUTPUT xMotor:BOOL; END_VAR xMotor:=TRUE; END_PROGRAM");
    let mut plant = Plant::new(PlantKind::Conveyor);
    plant.enabled = true;
    s.set_plant(plant).unwrap();
    s.scan_at(0).unwrap();
    assert!(!s.plant().feedback);
    s.scan_at(19).unwrap();
    assert!(!s.plant().feedback);
    s.scan_at(20).unwrap();
    assert!(s.plant().feedback);
    s.scan_at(1020).unwrap();
    assert!(s.plant().velocity > 0);
    s.set_faults(true, false, false);
    let snapshot = s.snapshot();
    let positions = s.plant().parcels.clone();
    s.scan_at(2020).unwrap();
    assert_eq!(s.plant().parcels, positions);
    let expected = s.json();
    s.restore(&snapshot).unwrap();
    s.scan_at(2020).unwrap();
    assert_eq!(s.json(), expected);
}

#[test]
fn invalid_compile_invalidates_session() {
    let mut s = plc_lesson_core::session::Session::default();
    assert!(s.dispatch(0, TIMER).contains("\"ok\":true"));
    assert!(s.dispatch(0, "invalid").contains("\"state\":null"));
    assert!(s.dispatch(3, "").contains("\"ok\":false"));
    assert_eq!(plc_lesson_core::quote("\"\\\n中文"), "\"\\\"\\\\\\n中文\"");
}

#[test]
fn network_steps_preserve_scan_phases_and_snapshot_evidence() {
    let mut s = sim("PROGRAM P\nVAR_OUTPUT x:BOOL; END_VAR\nx:=NOT x;\nx:=FALSE;\nEND_PROGRAM");
    let ends = [3, 4];
    let initial = s.json();
    assert!(s.step_network(&[4, 3]).is_err());
    assert_eq!(s.json(), initial);
    s.step_network(&ends).unwrap();
    assert_eq!(s.phase(), Phase::Sample);
    s.step_network(&ends).unwrap();
    assert_eq!(s.get("x").unwrap(), Value::Bool(true));
    assert_eq!(s.output("x").unwrap(), Value::Bool(false));
    let saved = s.snapshot();
    s.step_network(&ends).unwrap();
    assert_eq!(s.phase(), Phase::Executed);
    let expected = s.json();
    s.restore(&saved).unwrap();
    s.step_network(&ends).unwrap();
    assert_eq!(s.json(), expected);
    s.step_network(&ends).unwrap();
    assert_eq!(s.phase(), Phase::Refresh);
    s.step_network(&ends).unwrap();
    assert_eq!(s.phase(), Phase::Sample);
    assert!(s.json().contains("\"evidence\":[]"));
}

#[test]
fn bounded_and_malformed_sources_return_diagnostics() {
    for source in [
        "PROGRAM P VAR a:BOOL; A:INT; END_VAR END_PROGRAM".to_owned(),
        "PROGRAM P VAR_INPUT x:BOOL; END_VAR x:=TRUE; END_PROGRAM".to_owned(),
        "PROGRAM P VAR t:TON; END_VAR t(IN:=TRUE); END_PROGRAM".to_owned(),
        "PROGRAM P VAR x:TIME:=T#1ms2s; END_VAR END_PROGRAM".to_owned(),
        "PROGRAM P (* unclosed".to_owned(),
        format!(
            "PROGRAM P VAR x:BOOL; END_VAR x:={}TRUE{}; END_PROGRAM",
            "(".repeat(100),
            ")".repeat(100)
        ),
        " ".repeat(262_145),
    ] {
        assert!(compile(&source).is_err(), "accepted malformed source");
    }
    let alphabet =
        b"PROGRAM P VAR x:BOOL; END_VAR IF x THEN x:=TRUE; END_IF; END_PROGRAM (*\n)0123";
    let mut seed = 1729_u32;
    for _ in 0..500 {
        let mut text = String::new();
        for _ in 0..80 {
            seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
            text.push(alphabet[seed as usize % alphabet.len()] as char);
        }
        let _ = compile(&text);
    }
}

#[test]
fn watchdog_accepts_exact_limit_and_preserves_last_terminal_on_trip() {
    let mut s = sim("PROGRAM P VAR_INPUT slow:BOOL; END_VAR VAR_OUTPUT q:BOOL; END_VAR q:=NOT slow; IF slow THEN q:=FALSE; END_IF; END_PROGRAM");
    s.set_timing(
        10,
        plc_lesson_core::ScanTiming {
            instruction_us: 500,
            watchdog_ms: 1,
            ..Default::default()
        },
    )
    .unwrap();
    s.scan().unwrap();
    assert_eq!(s.time(), 1);
    assert_eq!(s.output("q").unwrap(), Value::Bool(true));
    s.set_input("slow", Value::Bool(true)).unwrap();
    assert_eq!(s.scan().unwrap_err().code, "R_WATCHDOG");
    assert_eq!(s.time(), 11);
    assert_eq!(s.get("q").unwrap(), Value::Bool(false));
    assert_eq!(s.output("q").unwrap(), Value::Bool(true));
    assert_eq!(s.step().unwrap_err().code, "R_WATCHDOG");
    s.reset();
    s.scan().unwrap();
    assert_eq!(s.time(), 1);
}

#[test]
fn mid_scan_restore_preserves_fractional_cost_and_next_release() {
    let mut s = sim(TIMER);
    s.set_timing(
        8,
        plc_lesson_core::ScanTiming {
            jitter_ms: 3,
            input_ms: 1,
            instruction_us: 625,
            output_ms: 2,
            ..Default::default()
        },
    )
    .unwrap();
    s.step().unwrap();
    s.step().unwrap();
    assert_eq!(s.time(), 1);
    let snapshot = s.snapshot();
    s.scan().unwrap();
    assert_eq!(s.time(), 5);
    s.scan().unwrap();
    let expected = s.json();
    s.restore(&snapshot).unwrap();
    s.scan().unwrap();
    s.scan().unwrap();
    assert_eq!(s.json(), expected);
}

#[test]
fn failed_block_argument_does_not_commit_earlier_pins() {
    let mut s =
        sim("PROGRAM P VAR c:CTU; n:INT; END_VAR c(CU:=TRUE, RESET:=FALSE, PV:=1/n); END_PROGRAM");
    assert_eq!(s.scan().unwrap_err().code, "R_ZERO");
    assert_eq!(s.get("c.CU").unwrap(), Value::Bool(false));
    assert_eq!(s.get("c.CV").unwrap(), Value::Int(0));
    assert_eq!(s.phase(), Phase::Fault);
}
