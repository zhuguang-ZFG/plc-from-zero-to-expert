use plc_lesson_core::{compile, Simulator, Value};

const MOTORS: &str = include_str!("../../manuscript/assets/examples/DualMotor.st");

#[test]
fn independent_latches_timers_and_snapshot() {
    let mut sim = Simulator::new(compile(MOTORS).unwrap(), 10).unwrap();
    assert!(sim.set_input("A.Start", Value::Bool(true)).is_err());
    assert!(sim.output("A.Running").is_err());
    sim.set_input("StartA", Value::Bool(true)).unwrap();
    sim.scan_at(0).unwrap();
    sim.set_input("StartA", Value::Bool(false)).unwrap();
    sim.set_input("StartB", Value::Bool(true)).unwrap();
    sim.scan_at(10).unwrap();
    sim.set_input("StartB", Value::Bool(false)).unwrap();
    let snapshot = sim.snapshot();
    for _ in 0..2 {
        sim.restore(&snapshot).unwrap();
        sim.scan_at(20).unwrap();
        assert_eq!(sim.output("MotorA").unwrap(), Value::Bool(true));
        assert_eq!(sim.output("MotorB").unwrap(), Value::Bool(false));
        assert_eq!(sim.get("B.Delay.ET").unwrap(), Value::Time(10));
        sim.set_input("StopA", Value::Bool(true)).unwrap();
        sim.scan_at(30).unwrap();
        assert_eq!(sim.output("MotorA").unwrap(), Value::Bool(false));
        assert_eq!(sim.output("MotorB").unwrap(), Value::Bool(true));
    }
}

#[test]
fn nested_repeated_and_skipped_calls() {
    let source = "PROGRAM Main VAR a,b: Pair; END_VAR
      a(); IF a.n=2 THEN b(); END_IF; END_PROGRAM
      FUNCTION_BLOCK Pair VAR_OUTPUT n:INT; END_VAR VAR c:adder; END_VAR
      c(delta:=1); c(DELTA:=C.sum); n:=c.sum; END_FUNCTION_BLOCK
      FUNCTION_BLOCK Adder VAR_INPUT delta:INT; END_VAR VAR_OUTPUT sum:INT; END_VAR
      sum:=sum+delta; END_FUNCTION_BLOCK";
    let mut sim = Simulator::new(compile(source).unwrap(), 10).unwrap();
    for (a, b) in [(2, 2), (6, 2), (14, 2)] {
        sim.scan().unwrap();
        assert_eq!(sim.get("a.n").unwrap(), Value::Int(a));
        assert_eq!(sim.get("b.n").unwrap(), Value::Int(b));
    }
}

#[test]
fn interface_and_definition_diagnostics() {
    for (call, code) in [
        ("A(Start:=TRUE);", "E_PIN"),
        ("A(Start:=1,Stop:=FALSE);", "E_TYPE"),
        ("A(Start:=TRUE,start:=FALSE);", "E_PIN"),
        ("A(Running:=TRUE);", "E_PIN"),
        ("A.Running:=TRUE;", "E_WRITE"),
        ("MotorA:=A.Requested;", "E_PIN"),
        ("MotorA:=A.Start;", "E_PIN"),
        ("A.Delay(IN:=TRUE,PT:=T#1ms);", "E_CALL"),
    ] {
        let err = compile(&MOTORS.replace("A(Start := StartA, Stop := StopA);", call)).unwrap_err();
        assert_eq!(err.code, code, "{call}");
        assert_eq!(err.location.line, 30);
    }
    for (source,code) in [
        ("FUNCTION_BLOCK A VAR x:B; END_VAR END_FUNCTION_BLOCK FUNCTION_BLOCK B VAR y:A; END_VAR END_FUNCTION_BLOCK PROGRAM P END_PROGRAM","E_RECURSION"),
        ("FUNCTION_BLOCK A END_FUNCTION_BLOCK FUNCTION_BLOCK a END_FUNCTION_BLOCK PROGRAM P END_PROGRAM","E_DUPLICATE"),
        ("PROGRAM P END_PROGRAM PROGRAM Q END_PROGRAM","E_PARSE"),
        ("FUNCTION_BLOCK A END_FUNCTION_BLOCK FUNCTION_BLOCK B END_FUNCTION_BLOCK","E_PARSE"),
        ("FUNCTION_BLOCK A q:=TRUE; END_FUNCTION_BLOCK PROGRAM P VAR q:BOOL; END_VAR END_PROGRAM","E_NAME"),
    ] { assert_eq!(compile(source).unwrap_err().code,code); }
}
