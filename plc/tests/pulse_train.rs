use plc_lesson_core::{compile, Plant, PlantKind, Simulator, Value};
const SOURCE: &str = include_str!("../../manuscript/assets/examples/PulsePosition.st");
fn sim() -> Simulator {
    let mut s = Simulator::new(compile(SOURCE).unwrap(), 10).unwrap();
    s.set_plant(Plant::new(PlantKind::Stepper)).unwrap();
    bit(&mut s, "xEnable", true);
    bit(&mut s, "xStart", true);
    s
}
fn bit(s: &mut Simulator, key: &str, b: bool) {
    s.set_input(key, Value::Bool(b)).unwrap();
}
fn num(s: &mut Simulator, key: &str, n: i16) {
    s.set_input(key, Value::Int(n)).unwrap();
}
#[test]
fn trapezoid_is_independent_of_scan_spacing_and_captures_settings() {
    let mut s = sim();
    for (time, hz, count) in [
        (0, 0, 0),
        (20, 0, 0),
        (120, 2000, 100),
        (220, 4000, 400),
        (230, 4000, 440),
    ] {
        s.scan_at(time).unwrap();
        assert_eq!(s.get("iActualHz").unwrap(), Value::Int(hz));
        assert_eq!(s.get("iHscCount").unwrap(), Value::Int(count));
    }
    bit(&mut s, "xForward", false);
    num(&mut s, "iDistance", 1);
    let snap = s.snapshot();
    for (time, hz, count) in [
        (420, 4000, 1200),
        (520, 2000, 1500),
        (619, 20, 1599),
        (620, 0, 1600),
        (900, 0, 1600),
    ] {
        s.scan_at(time).unwrap();
        assert_eq!(s.plant().motion.pto.hz, hz);
        assert_eq!(s.plant().motion.hsc, count);
    }
    assert_eq!(s.output("xVerified").unwrap(), Value::Bool(true));
    assert_eq!(s.plant().motion.axes[0].position, 1800);
    let state = s.plant().motion.clone();
    s.restore(&snap).unwrap();
    s.scan_at(900).unwrap();
    assert_eq!(s.plant().motion, state);
    bit(&mut s, "xStart", false);
    s.scan().unwrap();
    bit(&mut s, "xStart", true);
    s.scan().unwrap();
    s.scan_at(1000).unwrap();
    assert_eq!(s.plant().motion.hsc, 1599);
}
#[test]
fn short_move_is_triangular_and_jam_separates_done_from_position() {
    let mut s = sim();
    num(&mut s, "iDistance", 200);
    bit(&mut s, "xForward", false);
    s.scan_at(0).unwrap();
    s.scan_at(120).unwrap();
    assert_eq!(s.plant().motion.pto.hz, 2000);
    assert_eq!(s.plant().motion.hsc, -100);
    s.set_faults(true, false, false);
    s.scan_at(220).unwrap();
    assert_eq!(s.get("xPtoDone").unwrap(), Value::Bool(true));
    assert_eq!(s.output("xVerified").unwrap(), Value::Bool(false));
    assert_eq!(s.plant().motion.missed_steps, 100);
    assert_eq!(s.plant().motion.pulse_count, -200);
    s.set_faults(false, false, false);
    s.scan_at(500).unwrap();
    assert_eq!(s.plant().motion.hsc, -100);
}
#[test]
fn invalid_start_and_abort_require_new_edge() {
    let mut s = sim();
    num(&mut s, "iFrequency", 0);
    s.scan_at(0).unwrap();
    assert!(s.plant().motion.pto.error);
    num(&mut s, "iFrequency", 1234);
    s.scan_at(200).unwrap();
    assert_eq!(s.plant().motion.pulse_count, 0);
    bit(&mut s, "xStart", false);
    s.scan().unwrap();
    bit(&mut s, "xStart", true);
    s.scan().unwrap();
    bit(&mut s, "xStop", true);
    s.scan_at(420).unwrap();
    let sent = s.plant().motion.pto.sent;
    assert!(sent > 0 && sent < 1600);
    bit(&mut s, "xStop", false);
    s.scan_at(2000).unwrap();
    let train = &s.plant().motion.pto;
    assert!(!train.busy && !train.done && !train.error);
    assert_eq!(sent, train.sent);
}
#[test]
fn encoder_overflow_clamps_only_the_input_and_zero_keeps_position() {
    let mut s = sim();
    num(&mut s, "iDistance", 32767);
    s.scan_at(0).unwrap();
    s.scan_at(9000).unwrap();
    bit(&mut s, "xStart", false);
    s.scan().unwrap();
    bit(&mut s, "xStart", true);
    s.scan().unwrap();
    s.scan_at(18000).unwrap();
    assert_eq!(s.plant().motion.hsc, 65534);
    assert_eq!(s.get("iHscCount").unwrap(), Value::Int(32767));
    assert_eq!(s.get("xHscOverflow").unwrap(), Value::Bool(true));
    bit(&mut s, "xZero", true);
    s.scan().unwrap();
    s.scan().unwrap();
    assert_eq!(s.get("iHscCount").unwrap(), Value::Int(0));
    assert_eq!(s.plant().motion.actual_steps, 65534);
}

#[test]
fn asymmetric_ramp_and_drive_loss_do_not_restart_automatically() {
    let mut s = sim();
    num(&mut s, "iDecel", 10000);
    s.scan_at(0).unwrap();
    // 400 pulses up, 400 cruising, 800 down. After 200 ms of braking 200 remain.
    s.scan_at(520).unwrap();
    assert_eq!(s.plant().motion.pto.hz, 2000);
    assert_eq!(s.plant().motion.pto.sent, 1400);
    s.set_drive_failure(true);
    s.scan_at(530).unwrap();
    assert_eq!(s.get("xPtoError").unwrap(), Value::Bool(true));
    s.set_drive_failure(false);
    s.scan_at(1000).unwrap();
    assert_eq!(s.plant().motion.pto.sent, 1400);
    assert!(!s.plant().motion.pto.busy && !s.plant().motion.pto.done);
}

#[test]
fn held_zero_does_not_suppress_future_counts_or_shift_the_move_target() {
    let mut s = sim();
    s.scan_at(0).unwrap();
    bit(&mut s, "xZero", true);
    s.scan_at(220).unwrap();
    assert_eq!(s.get("iHscCount").unwrap(), Value::Int(400));
    assert_eq!(s.plant().motion.hsc, 0);
    s.scan_at(620).unwrap();
    assert_eq!(s.get("iHscCount").unwrap(), Value::Int(1200));
    assert_eq!(s.plant().motion.actual_steps, 1600);
    assert!(s.plant().motion.in_position);
}
