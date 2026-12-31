use plc_lesson_core::{compile, Phase, Simulator, Value};

const STATIONS: &str = include_str!("../../manuscript/assets/examples/StationCounts.st");
fn sim(source: &str) -> Simulator {
    Simulator::new(compile(source).unwrap(), 10).unwrap()
}

#[test]
fn dynamic_faults_preserve_elements_and_last_terminal_image() {
    let mut s = sim(STATIONS);
    s.set_input("Station", Value::Int(3)).unwrap();
    s.set_input("AddPart", Value::Bool(true)).unwrap();
    s.scan().unwrap();
    s.set_input("AddPart", Value::Bool(false)).unwrap();
    s.scan().unwrap();
    let snapshot = s.snapshot();
    for (bad, write, line) in [(4, true, 17), (-1, false, 19)] {
        s.restore(&snapshot).unwrap();
        s.set_input("Station", Value::Int(bad)).unwrap();
        s.set_input("AddPart", Value::Bool(write)).unwrap();
        let err = s.scan().unwrap_err();
        assert_eq!(s.phase(), Phase::Fault);
        assert_eq!(err.code, "R_BOUNDS");
        assert_eq!(err.location.line, line);
        assert!(
            err.message.contains("Counts")
                && err.message.contains("0..3")
                && err.message.contains(&bad.to_string())
        );
        assert_eq!(s.output("SelectedCount").unwrap(), Value::Int(1));
        for i in 0..4 {
            assert_eq!(
                s.get(&format!("Counts[{i}]")).unwrap(),
                Value::Int(i16::from(i == 3))
            );
        }
    }
    s.restore(&snapshot).unwrap();
    s.set_input("Station", Value::Int(0)).unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("SelectedCount").unwrap(), Value::Int(0));
}

#[test]
fn negative_bounds_nested_indices_and_typed_io() {
    let mut s = sim("PROGRAM P VAR_INPUT flags:ARRAY[-2..+1] OF BOOL; END_VAR
        VAR_OUTPUT delays:ARRAY[5..6] OF TIME; END_VAR
        VAR i:INT:=-2; a,b:ARRAY[-2..1] OF INT; END_VAR
        a[i]:=1; B[a[i]]:=5; IF flags[i] THEN delays[b[1]+1]:=T#20ms; END_IF; END_PROGRAM");
    s.set_input("Flags[-2]", Value::Bool(true)).unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("delays[6]").unwrap(), Value::Time(20));
    assert_eq!(s.output("delays[5]").unwrap(), Value::Time(0));
    assert_eq!(s.get("a[1]").unwrap(), Value::Int(0));
    assert_eq!(s.get("b[1]").unwrap(), Value::Int(5));
    let mut edge =
        sim("PROGRAM P VAR a: ARRAY[-32768..-32768] OF INT; END_VAR a[-32768]:=42; END_PROGRAM");
    edge.scan().unwrap();
    assert_eq!(edge.get("a[-32768]").unwrap(), Value::Int(42));
}

#[test]
fn instances_own_arrays_and_publish_indexed_outputs() {
    let mut s = sim("FUNCTION_BLOCK Counter VAR_INPUT n:INT; END_VAR
        VAR data:ARRAY[1..2] OF INT; END_VAR VAR_OUTPUT totals:ARRAY[1..2] OF INT; END_VAR
        data[n]:=data[n]+1; totals[n]:=data[n]; END_FUNCTION_BLOCK
        PROGRAM P VAR a,b:Counter; END_VAR VAR_OUTPUT result:INT; END_VAR
        a(n:=1); b(n:=2); result:=a.totals[1]+b.totals[1]; END_PROGRAM");
    s.scan().unwrap();
    s.scan().unwrap();
    assert_eq!(s.output("result").unwrap(), Value::Int(2));
    assert_eq!(s.get("b.data[2]").unwrap(), Value::Int(2));
    assert_eq!(s.get("a.data[2]").unwrap(), Value::Int(0));
}

#[test]
fn declaration_index_and_static_range_diagnostics() {
    for (decl, stmt, code) in [
        ("ARRAY[2..1] OF INT", "", "E_BOUNDS"),
        ("ARRAY[-32769..1] OF INT", "", "E_BOUNDS"),
        ("ARRAY[0..2048] OF INT", "", "E_LIMIT"),
        ("ARRAY[0..1] OF TON", "", "E_TYPE"),
        ("ARRAY[0..1] OF BOOL", "a[1]:=1;", "E_TYPE"),
        ("ARRAY[1..2] OF INT", "a[1+2]:=0;", "E_BOUNDS"),
        ("ARRAY[1..2] OF INT", "i:=a[0];", "E_BOUNDS"),
        ("ARRAY[1..2] OF INT", "i:=a[TRUE];", "E_TYPE"),
        ("ARRAY[1..2] OF INT", "i:=a;", "E_INDEX"),
        ("INT", "i:=a[0];", "E_INDEX"),
    ] {
        let src = format!("PROGRAM P VAR i:INT; a:{decl}; END_VAR {stmt} END_PROGRAM");
        assert_eq!(compile(&src).unwrap_err().code, code, "{src}");
    }
    assert_eq!(
        compile("PROGRAM P VAR_INPUT a:ARRAY[0..1] OF INT; END_VAR a[1]:=0; END_PROGRAM")
            .unwrap_err()
            .code,
        "E_WRITE"
    );
}
