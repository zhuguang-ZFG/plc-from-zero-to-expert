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
fn servo_reversal_brakes_to_zero_then_uses_acceleration_and_replays() {
    let mut s = sim(AXIS, PlantKind::Servo);
    let mut p = Plant::new(PlantKind::Servo);
    p.acceleration = 10;
    p.deceleration = 100000;
    s.set_plant(p).unwrap();
    input(&mut s, "enable", true);
    s.scan_at(0).unwrap();
    s.scan_at(1000).unwrap();
    assert!(s.plant().velocity > 0);
    assert!(s.plant().position > 0);
    s.set_input("target", Value::Int(0)).unwrap();
    s.scan_at(1010).unwrap();
    let reversing = s.snapshot();
    s.scan_at(1011).unwrap();
    assert_eq!(
        s.plant().velocity,
        0,
        "reversal must brake before accelerating backward"
    );
    s.scan_at(1111).unwrap();
    assert!((-2..=0).contains(&s.plant().velocity));
    assert!(!s.plant().motion.alarm);
    let expected = s.json();
    s.restore(&reversing).unwrap();
    s.scan_at(1011).unwrap();
    s.scan_at(1111).unwrap();
    assert_eq!(s.json(), expected);
    s.scan_at(5000).unwrap();
    assert_eq!(s.plant().position, 0);
    assert!(s.plant().motion.in_position);
}
fn loaded_conveyor(mass: u32, start: u32, trip: u32) -> Simulator {
    let mut s = sim(
        "PROGRAM P VAR_INPUT f:BOOL; r:BOOL; reset:BOOL; xOverload:BOOL; END_VAR VAR_OUTPUT xMotor:BOOL; xReverse:BOOL; xMotorReset:BOOL; alarm:BOOL; END_VAR xMotor:=f; xReverse:=r; xMotorReset:=reset; alarm:=xOverload; END_PROGRAM",
        PlantKind::Conveyor,
    );
    let mut p = Plant::new(PlantKind::Conveyor);
    p.on_delay = 0;
    p.off_delay = 0;
    p.motor = Some(plc_lesson_core::MotorConfig {
        mass_kg: mass,
        radius_mm: 50,
        friction_n: 5,
        static_n: start,
        rated_mnm: 600,
        peak_mnm: 1000,
        trip_ms: trip,
    });
    s.set_plant(p).unwrap();
    input(&mut s, "f", true);
    s.scan_at(0).unwrap();
    s
}
#[test]
fn loaded_conveyor_obeys_traction_and_coasting_distance() {
    let mut s = loaded_conveyor(60, 5, 1000);
    // (1 N·m / 0.05 m - 5 N) / 60 kg = 250 mm/s².
    s.scan_at(400).unwrap();
    assert_eq!(s.plant().velocity, 100);
    assert_eq!(s.plant().belt_travel, 200);
    s.scan_at(800).unwrap();
    assert_eq!(s.plant().velocity, 200);
    s.scan_at(1100).unwrap();
    assert!(!s.plant().overload); // cruise torque drops below rated
    let mut light = loaded_conveyor(20, 5, 1000);
    input(&mut light, "f", false);
    light.scan_at(400).unwrap();
    assert_eq!(light.plant().velocity, 200);
    assert!(!light.plant().feedback);
    let start = light.plant().belt_travel;
    light.scan_at(800).unwrap();
    assert_eq!(light.plant().velocity, 100);
    light.scan_at(1200).unwrap();
    assert_eq!(light.plant().velocity, 0);
    assert_eq!(light.plant().belt_travel - start, 800); // v² / 2a = 80 mm
}
#[test]
fn blocked_motor_latches_on_deadline_and_requires_stopped_reset_edge() {
    let mut s = loaded_conveyor(20, 20, 100);
    s.scan_at(99).unwrap();
    assert!(!s.plant().overload);
    let saved = s.snapshot();
    s.scan_at(100).unwrap();
    assert!(s.plant().overload);
    assert_eq!(s.output("alarm").unwrap(), Value::Bool(true));
    assert_eq!(s.plant().belt_travel, 0);
    let trip = s.json();
    s.restore(&saved).unwrap();
    s.scan_at(100).unwrap();
    assert_eq!(s.json(), trip);
    input(&mut s, "reset", true);
    s.scan_at(110).unwrap();
    input(&mut s, "f", false);
    s.scan_at(120).unwrap();
    assert!(s.plant().overload);
    input(&mut s, "reset", false);
    s.scan_at(130).unwrap();
    input(&mut s, "reset", true);
    s.scan_at(140).unwrap();
    assert!(!s.plant().overload);
    s.scan_at(150).unwrap();
    assert_eq!(s.output("alarm").unwrap(), Value::Bool(false));
    s.reset();
    assert_eq!(s.plant().motor.unwrap().static_n, 20);
}
#[test]
fn motor_trip_coasts_and_reversal_brakes_before_accelerating() {
    let mut s = loaded_conveyor(20, 5, 100);
    s.scan_at(100).unwrap();
    assert!(s.plant().overload);
    assert_eq!(s.plant().velocity, 50);
    s.scan_at(200).unwrap();
    assert_eq!(s.plant().velocity, 25);
    s.scan_at(400).unwrap();
    assert_eq!(s.plant().velocity, 0);
    let mut s = loaded_conveyor(20, 5, 1000);
    input(&mut s, "f", false);
    input(&mut s, "r", true);
    s.scan_at(400).unwrap();
    s.scan_at(800).unwrap();
    assert_eq!(s.plant().velocity, 0);
    s.scan_at(1200).unwrap();
    assert_eq!(s.plant().velocity, -200);
}
#[test]
fn conveyor_direction_release_pickup_and_coast_are_separate() {
    let mut s=sim("PROGRAM P VAR_INPUT f:BOOL; r:BOOL; xFeedback:BOOL; END_VAR VAR_OUTPUT xForward:BOOL; xReverse:BOOL; END_VAR xForward:=f; xReverse:=r; END_PROGRAM",PlantKind::Conveyor);
    input(&mut s, "f", true);
    s.scan_at(0).unwrap();
    s.scan_at(20).unwrap();
    assert_eq!(s.plant().drive_direction, 1);
    s.scan_at(21).unwrap();
    assert_eq!(s.plant().velocity, 0); // 500 mm/s² for 1 ms, truncated to integer
    s.scan_at(22).unwrap();
    assert_eq!(s.plant().velocity, 1);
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
    s.scan_at(0).unwrap();
    s.scan_at(3000).unwrap();
    assert!(s.plant().motion.in_position, "{:?}", s.plant().motion);
    input(&mut s, "grip", true);
    s.scan_at(3010).unwrap();
    s.scan_at(3120).unwrap();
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
    s.scan_at(3130).unwrap();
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
    s.scan_at(20).unwrap();
    assert!(s.plant().feedback);
    assert_eq!(s.plant().position, 0);
    s.scan_at(28).unwrap();
    assert!(s.plant().retracted);
    s.scan_at(29).unwrap();
    assert!(!s.plant().retracted);
    s.scan_at(1020).unwrap();
    assert_eq!(s.plant().position, 1250);
    assert_eq!(s.plant().velocity, 125);
    assert!(!s.plant().extended && !s.plant().retracted);
    s.scan_at(2019).unwrap();
    assert_eq!(s.plant().position, 2498);
    assert_eq!(s.plant().velocity, 125);
    s.scan_at(2020).unwrap();
    assert_eq!(s.plant().position, 2500);
    assert_eq!(s.plant().velocity, 0);
    assert!(s.plant().extended);
    s.reset();
    assert_eq!(s.plant().stroke, 250);
    assert_eq!(s.plant().travel_ms, 2000);
}
#[test]
fn cylinder_rod_side_force_can_be_insufficient_only_on_return() {
    let mut s = sim(
        "PROGRAM P VAR_INPUT run:BOOL; END_VAR VAR_OUTPUT xExtend:BOOL; END_VAR xExtend:=run; END_PROGRAM",
        PlantKind::Cylinder,
    );
    let mut p = Plant::new(PlantKind::Cylinder);
    // 600 kPa on a 32 mm piston with a 12 mm rod gives 482.5 N / 414.7 N.
    p.resistance_n = 450;
    p.extend_flow = 50;
    p.retract_flow = 25;
    s.set_plant(p).unwrap();
    input(&mut s, "run", true);
    s.scan_at(0).unwrap();
    s.scan_at(1020).unwrap();
    assert_eq!(s.plant().position, 500);
    assert_eq!(s.plant().velocity, 50);
    input(&mut s, "run", false);
    s.scan_at(2020).unwrap();
    s.scan_at(4020).unwrap();
    assert!(!s.plant().feedback);
    assert_eq!(s.plant().position, 1000);
    assert_eq!(s.plant().velocity, 0);
    assert!(!s.plant().jam);
    s.reset();
    assert_eq!(s.plant().resistance_n, 450);
    assert_eq!(s.plant().extend_flow, 50);
    assert_eq!(s.plant().retract_flow, 25);
}
#[test]
fn cylinder_reverses_from_exact_fraction_after_jam_and_restore() {
    let mut s = sim(
        "PROGRAM P VAR_INPUT run:BOOL; END_VAR VAR_OUTPUT xExtend:BOOL; END_VAR xExtend:=run; END_PROGRAM",
        PlantKind::Cylinder,
    );
    let mut p = Plant::new(PlantKind::Cylinder);
    p.travel_ms = 3000;
    p.on_delay = 0;
    p.off_delay = 2;
    s.set_plant(p).unwrap();
    s.scan_at(0).unwrap();
    input(&mut s, "run", true);
    s.scan_at(101).unwrap(); // idle at the stop must not build fractional travel
    s.scan_at(132).unwrap();
    assert_eq!(s.plant().position, 10);
    assert!(!s.plant().retracted); // 1.033 mm, displayed as 1.0 mm
    let saved = s.snapshot();
    for pause in [0, 500] {
        s.restore(&saved).unwrap();
        if pause > 0 {
            s.set_faults(true, false, false);
            s.scan_at(132 + pause).unwrap();
            assert_eq!(s.plant().velocity, 0);
            s.set_faults(false, false, false);
        }
        input(&mut s, "run", false);
        s.scan_at(133 + pause).unwrap();
        s.scan_at(135 + pause).unwrap();
        assert!(!s.plant().feedback);
        assert_eq!(s.plant().position, 11);
        s.scan_at(168 + pause).unwrap();
        assert_eq!(s.plant().velocity, -33);
        s.scan_at(169 + pause).unwrap();
        assert_eq!(s.plant().position, 0);
        assert_eq!(s.plant().velocity, 0);
    }
}
#[test]
fn conveyor_switches_release_only_after_leaving_the_hysteresis_band() {
    let mut s = sim(
        "PROGRAM P VAR_OUTPUT xMotor:BOOL; END_VAR xMotor:=TRUE; END_PROGRAM",
        PlantKind::Conveyor,
    );
    let mut p = Plant::new(PlantKind::Conveyor);
    p.sensors.photo_mm = 410;
    p.sensors.proximity_mm = 550;
    p.sensors.hysteresis_tenths = 50;
    p.parcels = vec![4100, 5550];
    p.sensor_response = 0;
    p.input_filter = 0;
    p.on_delay = 0;
    p.acceleration = 100000;
    p.target_speed = 1000;
    s.set_plant(p).unwrap();
    s.scan_at(0).unwrap();
    assert!(s.plant().sensor && s.plant().proximity);
    s.scan_at(10).unwrap();
    assert_eq!(s.plant().belt_travel, 50);
    assert!(!s.plant().raw_sensor);
    assert!(s.plant().sensor && s.plant().proximity);
    s.scan_at(11).unwrap();
    assert!(!s.plant().sensor && !s.plant().proximity);
    s.reset();
    assert_eq!(s.plant().sensors.photo_mm, 410);
    assert_eq!(s.plant().sensors.hysteresis_tenths, 50);
}
#[test]
fn edge_bounce_precedes_response_and_module_filter() {
    let mut s = sim(
        "PROGRAM P VAR_INPUT xPhotoBlocked:BOOL; END_VAR END_PROGRAM",
        PlantKind::Conveyor,
    );
    let mut p = Plant::new(PlantKind::Conveyor);
    p.parcels = vec![5000];
    p.sensors.bounce_ms = 5;
    s.set_plant(p).unwrap();
    for ms in 0..=10 {
        s.scan_at(ms).unwrap();
        assert!(s.plant().raw_sensor);
        assert_eq!(s.plant().sensor_output, ms >= 7);
        assert_eq!(s.get("xPhotoBlocked").unwrap(), Value::Bool(ms >= 10));
    }
}
#[test]
fn interference_is_repeatable_across_snapshot_and_scan_spacing() {
    let mut s = sim(
        "PROGRAM P VAR_INPUT xPhotoBlocked:BOOL; xProximity:BOOL; END_VAR END_PROGRAM",
        PlantKind::Conveyor,
    );
    let mut p = Plant::new(PlantKind::Conveyor);
    p.sensors.false_per_mille = 500;
    p.sensors.window_ms = 13;
    p.sensors.seed = 79;
    s.set_plant(p).unwrap();
    s.scan_at(7).unwrap();
    let saved = s.snapshot();
    let mut trace = Vec::new();
    for ms in 8..=400 {
        s.scan_at(ms).unwrap();
        trace.push((s.plant().sensor, s.plant().proximity));
    }
    assert!(trace.contains(&(true, false)) && trace.contains(&(false, true)));
    let end = s.plant().clone();
    s.restore(&saved).unwrap();
    for ms in (10..400).step_by(10) {
        s.scan_at(ms).unwrap();
        assert_eq!(
            trace[ms as usize - 8],
            (s.plant().sensor, s.plant().proximity)
        );
    }
    s.scan_at(400).unwrap();
    assert_eq!(s.plant(), &end);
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

#[test]
fn sorting_line_replays_one_stroke_and_resets_both_devices() {
    let mut s = sim("PROGRAM P VAR_INPUT push:BOOL; iSorted:INT; xExtended:BOOL; END_VAR VAR_OUTPUT xExtend:BOOL; END_VAR xExtend:=push; END_PROGRAM", PlantKind::Line);
    let mut plant = Plant::new(PlantKind::Line);
    plant.parcels = vec![4700, 1200];
    plant.travel_ms = 400;
    s.set_plant(plant).unwrap();
    input(&mut s, "push", true);
    s.scan().unwrap();
    s.scan_at(200).unwrap();
    assert!(s.plant().position > 0 && !s.plant().extended);
    let halfway = s.snapshot();
    s.scan_at(600).unwrap();
    assert_eq!(s.get("iSorted").unwrap(), Value::Int(1));
    assert_eq!(s.plant().parcels, vec![1200]);
    let expected = s.json();
    s.restore(&halfway).unwrap();
    s.scan_at(600).unwrap();
    assert_eq!(s.json(), expected);
    s.scan_at(900).unwrap();
    assert_eq!(s.plant().sorted, 1);
    s.reset();
    assert_eq!(s.plant().sorted, 0);
    assert_eq!(s.plant().position, 0);
    assert!(s.plant().retracted);
}
