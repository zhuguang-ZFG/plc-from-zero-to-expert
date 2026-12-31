use plc_lesson_core::{compile, Simulator, Value};
const PUMPS: &str = include_str!("../../manuscript/assets/examples/PumpFleet.st");
fn sim(st: &str) -> Simulator {
    Simulator::new(compile(st).unwrap(), 10).unwrap()
}

#[test]
fn selected_pump_owns_its_latch_fault_and_counter() {
    let mut s = sim(PUMPS);
    s.set_input("Start", Value::Bool(true)).unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("Pumps[1].Running").unwrap(), Value::Bool(true));
    let snapshot = s.snapshot();
    s.set_input("Selected", Value::Int(2)).unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("Pumps[2].Starts").unwrap(), Value::Int(0));
    s.set_input("Start", Value::Bool(false)).unwrap();
    s.scan().unwrap();
    s.set_input("Start", Value::Bool(true)).unwrap();
    s.scan().unwrap();
    s.set_input("Trip", Value::Bool(true)).unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("Pumps[2].Running").unwrap(), Value::Bool(false));
    assert_eq!(s.output("Pumps[2].Fault").unwrap(), Value::Bool(true));
    assert_eq!(s.output("Pumps[1].Running").unwrap(), Value::Bool(true));
    s.set_input("Trip", Value::Bool(false)).unwrap();
    s.set_input("Reset", Value::Bool(true)).unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("Pumps[2].Fault").unwrap(), Value::Bool(false));
    assert_eq!(s.output("Pumps[2].Running").unwrap(), Value::Bool(false));
    assert_eq!(s.output("Pumps[2].Starts").unwrap(), Value::Int(1));
    s.restore(&snapshot).unwrap();
    assert_eq!(s.output("Pumps[2].Starts").unwrap(), Value::Int(0));
    assert_eq!(s.output("Pumps[1].Starts").unwrap(), Value::Int(1));
    s.set_input("Selected", Value::Int(0)).unwrap();
    s.set_input("Trip", Value::Bool(true)).unwrap();
    assert_eq!(s.scan().unwrap_err().code, "R_BOUNDS");
    assert_eq!(s.get("Pumps[1].Fault").unwrap(), Value::Bool(false));
}

#[test]
fn nested_fields_array_members_and_fb_outputs() {
    let mut s = sim(
        "TYPE Device:STRUCT cfg:Settings; samples:ARRAY[-1..1] OF INT; END_STRUCT;
 Settings:STRUCT delay:TIME:=T#12ms; enabled:BOOL:=TRUE; END_STRUCT; END_TYPE
 FUNCTION_BLOCK Meter VAR_INPUT up:BOOL; END_VAR VAR_OUTPUT data:Device; END_VAR
 IF up THEN data.samples[-1]:=data.samples[-1]+1; END_IF; END_FUNCTION_BLOCK
 PROGRAM P VAR_INPUT panel:Settings; END_VAR VAR a,b:Meter; i:INT:=-1; END_VAR
 VAR_OUTPUT result:Device; END_VAR a(up:=panel.enabled); b(up:=FALSE);
 result.samples[i]:=a.data.samples[i]; result.cfg.delay:=B.DATA.CFG.delay; END_PROGRAM",
    );
    s.scan().unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("result.samples[-1]").unwrap(), Value::Int(2));
    assert_eq!(s.output("result.cfg.delay").unwrap(), Value::Time(12));
    assert_eq!(s.get("b.data.samples[-1]").unwrap(), Value::Int(0));
    s.set_input("panel.enabled", Value::Bool(false)).unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("result.samples[-1]").unwrap(), Value::Int(2));
}

#[test]
fn invalid_types_and_private_fields_are_rejected() {
    for (source,code) in [
 ("TYPE R:STRUCT x,X:INT; END_STRUCT; END_TYPE PROGRAM P END_PROGRAM","E_DUPLICATE"),
 ("TYPE R:STRUCT x:S; END_STRUCT; S:STRUCT y:R; END_STRUCT; END_TYPE PROGRAM P END_PROGRAM","E_RECURSION"),
 ("TYPE R:STRUCT x:Missing; END_STRUCT; END_TYPE PROGRAM P END_PROGRAM","E_TYPE"),
 ("TYPE R:STRUCT x:INT:=TRUE; END_STRUCT; END_TYPE PROGRAM P END_PROGRAM","E_TYPE"),
 ("TYPE R:STRUCT x:INT; END_STRUCT; END_TYPE PROGRAM P VAR_INPUT a:R; END_VAR a.x:=1; END_PROGRAM","E_WRITE"),
 ("TYPE R:STRUCT x:INT; END_STRUCT; END_TYPE FUNCTION_BLOCK F VAR d:R; END_VAR END_FUNCTION_BLOCK PROGRAM P VAR f1:F; n:INT; END_VAR n:=f1.d.x; END_PROGRAM","E_PIN"),
 ("FUNCTION_BLOCK F VAR t:TON; END_VAR END_FUNCTION_BLOCK PROGRAM P VAR f1:F; q:BOOL; END_VAR q:=f1.t.Q; END_PROGRAM","E_PIN"),
 ] {assert_eq!(compile(source).unwrap_err().code,code,"{source}");}
    for (path, code) in [
        ("Pumps[1].Missing", "E_FIELD"),
        ("Pumps[1].Starts", "E_TYPE"),
        ("Pumps[3].Fault", "E_BOUNDS"),
        ("Pumps.Fault", "E_INDEX"),
        ("Pumps[1]", "E_FIELD"),
    ] {
        assert_eq!(
            compile(&PUMPS.replacen("Pumps[Selected].Fault", path, 1))
                .unwrap_err()
                .code,
            code,
            "{path}"
        );
    }
}
