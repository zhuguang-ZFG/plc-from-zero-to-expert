use plc_lesson_core::{compile, Simulator, Value};
use std::{
    env, fs,
    io::{self, Write},
};

fn run() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<_> = env::args().skip(1).collect();
    if args.first().is_some_and(|s| s == "--help") || args.is_empty() {
        println!("plc-lesson check SOURCE.st\nplc-lesson run SOURCE.st SCENARIO.csv\nplc-lesson trace SOURCE.st SCENARIO.csv\nScenario: time_ms,input1,input2,... (full input values per row).\nrun emits CSV; trace emits JSON per scan. No hardware I/O.");
        return Ok(());
    }
    let mode = args.first().map(String::as_str).unwrap_or_default();
    if !["check", "run", "trace"].contains(&mode)
        || args.len() != if mode == "check" { 2 } else { 3 }
    {
        return Err("参数错误；使用 --help".into());
    }
    let program = compile(&fs::read_to_string(&args[1])?)?;
    if mode == "check" {
        println!(
            "OK {}: {} variables, {} instructions",
            program.name,
            program.variables().len(),
            program.instruction_count()
        );
        return Ok(());
    }
    let mut simulator = Simulator::new(program, 10)?;
    let scenario = fs::read_to_string(&args[2])?;
    let mut lines = scenario
        .trim_start_matches(char::from_u32(0xfeff).unwrap())
        .lines()
        .filter(|s| !s.trim().is_empty());
    let header: Vec<_> = lines
        .next()
        .ok_or("场景为空")?
        .split(',')
        .map(str::trim)
        .collect();
    if header.first() != Some(&"time_ms") {
        return Err("首列必须是 time_ms".into());
    }
    let input_names: Vec<_> = simulator
        .program()
        .variables()
        .iter()
        .filter(|v| v.scope == "input")
        .map(|v| v.name.clone())
        .collect();
    if header.len() != input_names.len() + 1
        || input_names.iter().any(|name| {
            header
                .iter()
                .skip(1)
                .filter(|s| s.eq_ignore_ascii_case(name))
                .count()
                != 1
        })
    {
        return Err("场景必须且只能包含每个已声明输入一次".into());
    }
    let fields: Vec<_> = simulator
        .program()
        .variables()
        .iter()
        .map(|v| v.name.clone())
        .collect();
    let mut out = io::BufWriter::new(io::stdout().lock());
    if mode == "run" {
        write!(out, "time_ms")?;
        for variable in simulator.program().variables() {
            let unit = if variable.ty == plc_lesson_core::Type::Time {
                "_ms"
            } else {
                ""
            };
            write!(out, ",{}{unit}", variable.name)?;
        }
        writeln!(out)?;
    }
    let mut count = 0;
    for line in lines {
        count += 1;
        if count > 100_000 {
            return Err("场景最多 100000 行".into());
        }
        let cells: Vec<_> = line.split(',').map(str::trim).collect();
        if cells.len() != header.len() {
            return Err(format!("第 {} 行列数错误", count + 1).into());
        }
        let now: u64 = cells[0].parse()?;
        for (name, value) in header.iter().zip(&cells).skip(1) {
            let ty = simulator
                .program()
                .variables()
                .iter()
                .find(|v| v.name.eq_ignore_ascii_case(name))
                .ok_or("未知输入")?
                .ty;
            simulator.set_input(name, Value::parse(ty, value)?)?;
        }
        simulator.scan_at(now)?;
        if mode == "trace" {
            writeln!(out, "{}", simulator.json())?;
        } else {
            write!(out, "{now}")?;
            for name in &fields {
                write!(out, ",{}", simulator.get(name)?)?;
            }
            writeln!(out)?;
        }
    }
    out.flush()?;
    Ok(())
}
fn main() {
    if let Err(error) = run() {
        eprintln!("{error}");
        std::process::exit(1);
    }
}
