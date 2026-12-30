use plc_lesson_core::{compile, Plant, PlantKind, Simulator, Value};
fn sim(source: &str, kind: PlantKind) -> Simulator {
    let mut s = Simulator::new(compile(source).unwrap(), 10).unwrap();
    s.set_plant(Plant::new(kind)).unwrap();
    s
}
const AXIS: &str="PROGRAM P VAR_INPUT enable:BOOL; reset:BOOL; target:INT:=800; xAxisReady:BOOL; xInPosition:BOOL; xAxisFault:BOOL; iActualPosition:INT; END_VAR VAR_OUTPUT xAxisEnable:BOOL; xAxisReset:BOOL; iTargetPosition:INT; END_VAR xAxisEnable:=enable; xAxisReset:=reset; iTargetPosition:=target; END_PROGRAM";
fn input(s: &mut Simulator, name: &str, v: bool) {
    s.set_input(name, Value::Bool(v)).unwrap();
}
#[test]
fn servo_accelerates_arrives_and_restores_all_motion_memory() {
    let mut s = sim(AXIS, PlantKind::Servo);
    input(&mut s, "enable", true);
    s.scan_at(0).unwrap();
    assert!(!s.plant().motion.in_position);
    s.scan_at(200).unwrap();
    assert!(s.plant().position > 0 && s.plant().position < 800);
    assert!(s.plant().velocity > 0);
    let snapshot = s.snapshot();
    s.scan_at(2000).unwrap();
    assert_eq!(s.plant().position, 800);
    assert!(s.plant().motion.in_position);
    assert_eq!(s.plant().velocity, 0);
    assert_eq!(s.get("iActualPosition").unwrap(), Value::Int(800));
    let expected = s.json();
    s.restore(&snapshot).unwrap();
    s.scan_at(2000).unwrap();
    assert_eq!(s.json(), expected);
    s.set_input("target", Value::Int(200)).unwrap();
    s.scan_at(2010).unwrap();
    s.scan_at(4000).unwrap();
    assert_eq!(s.plant().position, 200);
    assert!(s.plant().motion.in_position);
}
#[test]
fn servo_jam_latches_alarm_until_explicit_reset() {
    let mut s = sim(AXIS, PlantKind::Servo);
    input(&mut s, "enable", true);
    s.scan_at(0).unwrap();
    s.set_faults(true, false, false);
    s.scan_at(1200).unwrap();
    assert!(s.plant().motion.alarm);
    s.set_faults(false, false, false);
    s.scan_at(1300).unwrap();
    assert!(s.plant().motion.alarm);
    assert_eq!(s.plant().position, 0);
    input(&mut s, "reset", true);
    s.scan_at(1310).unwrap();
    input(&mut s, "reset", false);
    s.scan_at(4000).unwrap();
    assert!(!s.plant().motion.alarm);
    assert_eq!(s.plant().position, 800);
}
#[test]
fn servo_out_of_range_never_creates_unbounded_motion() {
    let mut s = sim(AXIS, PlantKind::Servo);
    input(&mut s, "enable", true);
    s.set_input("target", Value::Int(1001)).unwrap();
    s.scan_at(0).unwrap();
    s.scan_at(1000).unwrap();
    assert!(s.plant().motion.alarm);
    assert_eq!(s.plant().position, 0);
}
#[test]
fn servo_startup_uses_acceleration_even_when_deceleration_is_much_larger() {
    let mut s = sim(AXIS, PlantKind::Servo);
    let mut p = Plant::new(PlantKind::Servo);
    p.acceleration = 1;
    p.deceleration = 100000;
    s.set_plant(p).unwrap();
    input(&mut s, "enable", true);
    s.scan_at(0).unwrap();
    s.scan_at(120).unwrap();
    assert_eq!(s.plant().position, 0);
    assert_eq!(s.plant().velocity, 0);
    s.scan_at(1120).unwrap();
    assert!(s.plant().position <= 7);
    assert_eq!(s.plant().velocity, 1);
}
#[test]
fn conveyor_direction_release_pickup_and_coast_are_separate() {
    let mut s=sim("PROGRAM P VAR_INPUT f:BOOL; r:BOOL; xFeedback:BOOL; END_VAR VAR_OUTPUT xForward:BOOL; xReverse:BOOL; END_VAR xForward:=f; xReverse:=r; END_PROGRAM",PlantKind::Conveyor);
    input(&mut s, "f", true);
    s.scan_at(0).unwrap();
    s.scan_at(20).unwrap();
    assert_eq!(s.plant().drive_direction, 1);
    s.scan_at(1000).unwrap();
    assert_eq!(s.plant().velocity, 200);
    input(&mut s, "f", false);
    input(&mut s, "r", true);
    s.scan_at(1010).unwrap();
    s.scan_at(1039).unwrap();
    assert_eq!(s.plant().drive_direction, 1);
    s.scan_at(1040).unwrap();
    assert_eq!(s.plant().drive_direction, 0);
    s.scan_at(1060).unwrap();
    assert_eq!(s.plant().drive_direction, -1);
    assert!(s.plant().velocity > 0);
    s.scan_at(2000).unwrap();
    assert_eq!(s.plant().velocity, -200);
    input(&mut s, "f", true);
    s.scan_at(2010).unwrap();
    assert!(s.plant().interlock);
    s.scan_at(2600).unwrap();
    assert_eq!(s.plant().velocity, 0);
}
#[test]
fn feedback_failure_and_drive_failure_have_different_effects() {
    let mut s=sim("PROGRAM P VAR_INPUT xFeedback:BOOL; END_VAR VAR_OUTPUT xMotor:BOOL; END_VAR xMotor:=TRUE; END_PROGRAM",PlantKind::Conveyor);
    s.scan_at(0).unwrap();
    s.set_faults(false, true, false);
    s.scan_at(1000).unwrap();
    assert_eq!(s.plant().velocity, 200);
    assert!(!s.plant().reported_feedback());
    assert!(s.plant().feedback);
    s.set_drive_failure(true);
    s.scan_at(2000).unwrap();
    assert_eq!(s.plant().velocity, 0);
    assert!(!s.plant().feedback);
}
#[test]
fn stepper_counts_edges_and_preserves_lost_steps_after_recovery() {
    let mut s=sim("PROGRAM P VAR_INPUT enable:BOOL; pulse:BOOL; forward:BOOL:=TRUE; END_VAR VAR_OUTPUT xStepEnable:BOOL; xStep:BOOL; xDirection:BOOL; END_VAR xStepEnable:=enable; xStep:=pulse; xDirection:=forward; END_PROGRAM",PlantKind::Stepper);
    input(&mut s, "enable", true);
    s.scan_at(0).unwrap();
    s.scan_at(20).unwrap();
    input(&mut s, "pulse", true);
    s.scan_at(30).unwrap();
    s.scan_at(40).unwrap();
    assert_eq!(s.plant().motion.actual_steps, 1);
    input(&mut s, "pulse", false);
    s.scan_at(50).unwrap();
    s.set_faults(true, false, false);
    input(&mut s, "pulse", true);
    s.scan_at(60).unwrap();
    assert_eq!(s.plant().motion.pulse_count, 2);
    assert_eq!(s.plant().motion.actual_steps, 1);
    assert_eq!(s.plant().motion.missed_steps, 1);
    s.set_faults(false, false, false);
    s.scan_at(70).unwrap();
    assert_eq!(s.plant().motion.actual_steps, 1);
    input(&mut s, "pulse", false);
    input(&mut s, "forward", false);
    s.scan_at(80).unwrap();
    input(&mut s, "pulse", true);
    s.scan_at(90).unwrap();
    assert_eq!(s.plant().motion.actual_steps, 0);
}
#[test]
fn six_axis_arm_joint_limits_gripper_and_forward_kinematics() {
    let mut s=sim("PROGRAM P VAR_INPUT enable:BOOL; j:INT:=300; grip:BOOL; END_VAR VAR_OUTPUT xAxisEnable:BOOL; iJoint1:INT; iJoint2:INT; iJoint3:INT; iJoint4:INT; iJoint5:INT; iJoint6:INT; xGrip:BOOL; END_VAR xAxisEnable:=enable;iJoint1:=j;iJoint2:=-350;iJoint3:=650;iJoint4:=0;iJoint5:=-300;iJoint6:=100;xGrip:=grip;END_PROGRAM",PlantKind::Arm);
    let initial = s.plant().motion.joints();
    input(&mut s, "enable", true);
    input(&mut s, "grip", true);
    s.scan_at(0).unwrap();
    s.scan_at(3000).unwrap();
    assert!(s.plant().motion.in_position);
    assert!(s.plant().motion.gripper_closed);
    assert_eq!(s.plant().motion.axes[5].position, 100);
    assert_ne!(s.plant().motion.joints(), initial);
    let joints = s.plant().motion.joints();
    assert_eq!(joints.len(), 7);
    for (index, pair) in joints.windows(2).enumerate() {
        let length = pair[0]
            .iter()
            .zip(pair[1])
            .map(|(a, b)| f64::from(a - b).powi(2))
            .sum::<f64>()
            .sqrt()
            / 10.0;
        assert!((length - [120.0, 180.0, 160.0, 60.0, 50.0, 70.0][index]).abs() < 0.3);
    }
    s.set_input("j", Value::Int(1801)).unwrap();
    s.scan_at(3010).unwrap();
    assert!(s.plant().motion.alarm);
}
#[test]
fn cylinder_configured_stroke_and_limit_feedback() {
    let mut s=sim("PROGRAM P VAR_INPUT xExtended:BOOL; xRetracted:BOOL; END_VAR VAR_OUTPUT xExtend:BOOL; END_VAR xExtend:=TRUE; END_PROGRAM",PlantKind::Cylinder);
    let mut p = Plant::new(PlantKind::Cylinder);
    p.stroke = 250;
    p.travel_ms = 2000;
    s.set_plant(p).unwrap();
    s.scan_at(0).unwrap();
    s.scan_at(1020).unwrap();
    assert!((s.plant().position - 1250).abs() < 3);
    assert!(!s.plant().extended && !s.plant().retracted);
    s.scan_at(2020).unwrap();
    assert_eq!(s.plant().position, 2500);
    assert!(s.plant().extended);
    s.reset();
    assert_eq!(s.plant().stroke, 250);
    assert_eq!(s.plant().travel_ms, 2000);
}
#[test]
fn photo_response_filter_and_metal_proximity_are_independent() {
    let mut s = sim(
        "PROGRAM P VAR_INPUT xPhotoBlocked:BOOL; xProximity:BOOL; END_VAR END_PROGRAM",
        PlantKind::Conveyor,
    );
    let mut p = Plant::new(PlantKind::Conveyor);
    p.parcels = vec![4700, 6000];
    p.sensor_response = 2;
    p.input_filter = 3;
    p.metal_target = false;
    s.set_plant(p).unwrap();
    s.scan_at(0).unwrap();
    assert!(s.plant().raw_sensor);
    assert!(!s.plant().sensor);
    s.scan_at(2).unwrap();
    assert!(s.plant().sensor_output);
    assert!(!s.plant().sensor);
    s.scan_at(5).unwrap();
    assert!(s.plant().sensor);
    assert!(!s.plant().proximity);
}
#[test]
fn short_geometric_photo_pulse_is_rejected_before_sampling() {
    let mut s=sim("PROGRAM P VAR_INPUT xPhotoBlocked:BOOL; END_VAR VAR_OUTPUT xMotor:BOOL; END_VAR xMotor:=TRUE; END_PROGRAM",PlantKind::Conveyor);
    let mut p = Plant::new(PlantKind::Conveyor);
    p.parcels = vec![5000];
    p.parcel_length = 1;
    p.sensor_response = 20;
    p.target_speed = 2000;
    p.acceleration = 100000;
    p.on_delay = 0;
    s.set_plant(p).unwrap();
    s.scan_at(0).unwrap();
    assert!(s.plant().raw_sensor);
    s.scan_at(100).unwrap();
    assert!(!s.plant().raw_sensor);
    assert!(!s.plant().sensor_output);
    assert!(!s.plant().sensor);
}
