//! Bounded single-core scheduling experiment. Each task owns a real ST VM.
use crate::{compile, quote, Diagnostic, Location, Phase, Simulator, Value};
use std::collections::BTreeMap;

#[derive(Default)]
struct Stats {
    cpu: u32,
    completed: u32,
    skipped: u32,
    preemptions: u32,
    late: u32,
    max_response: u32,
    max_wait: u32,
}
struct Job {
    release: u32,
    started: bool,
    remaining: u32,
    cpu: u32,
}
struct Task {
    vm: Simulator,
    period: u32,
    priority: u32,
    cost: u32,
    watchdog: u32,
    next: u32,
    job: Option<Job>,
    stats: Stats,
    inputs: Vec<String>,
    outputs: Vec<String>,
}
fn error(msg: &str) -> Diagnostic {
    Diagnostic::new("E_TASK", Location::default(), msg)
}
fn number(s: &str, min: u32, max: u32) -> Result<u32, Diagnostic> {
    s.parse()
        .ok()
        .filter(|v| (min..=max).contains(v))
        .ok_or_else(|| error(&format!("参数必须是 {min}..{max} 之间的整数")))
}
fn context(i: usize, mut err: Diagnostic) -> Diagnostic {
    err.message = format!("任务 {} · {}", i + 1, err.message);
    err
}
type Bus = BTreeMap<String, Value>;
impl Task {
    fn parse(text: &str, bus: &mut Bus) -> Result<Self, Diagnostic> {
        let (settings, source) = text.split_once('\n').ok_or_else(|| error("缺少 ST 源码"))?;
        let values: Vec<_> = settings.trim().split(',').collect();
        let [period, priority, cost, watchdog] = values.as_slice() else {
            return Err(error("任务需要周期、优先级、指令耗时和看门狗"));
        };
        let period = number(period, 1, 1000)?;
        let program = compile(source)?;
        if program.instruction_count() == 0 {
            return Err(error("任务至少需要一条指令"));
        }
        let mut inputs = Vec::new();
        let mut outputs = Vec::new();
        for v in program.variables() {
            let key = v.name.to_ascii_uppercase();
            match v.scope {
                "input" => inputs.push(key),
                "output" => {
                    if bus.insert(key, v.initial).is_some() {
                        return Err(error(&format!("输出 {} 已有其他任务写入", v.name)));
                    }
                    outputs.push(v.name.clone());
                }
                _ => (),
            }
        }
        if inputs.len() + outputs.len() > 64 {
            return Err(error("每个任务最多 64 个输入输出"));
        }
        Ok(Self {
            vm: Simulator::new(program, period)?,
            period: period * 1000,
            priority: number(priority, 1, 32)?,
            cost: number(cost, 100, 10000)?,
            watchdog: number(watchdog, 0, 1000)? * 1000,
            next: 0,
            job: None,
            stats: Stats::default(),
            inputs,
            outputs,
        })
    }
    fn sample(&mut self, now: u32, bus: &Bus) -> Result<(), Diagnostic> {
        for name in &self.inputs {
            if let Some(&v) = bus.get(name) {
                self.vm.set_input(name, v)?;
            }
        }
        self.vm.task_sample(now / 1000)
    }
    fn commit(&mut self, now: u32, bus: &mut Bus) -> Result<(), Diagnostic> {
        self.vm.task_instruction(now / 1000)?;
        if self.vm.phase() == Phase::Executed {
            self.vm.step()?;
            for name in &self.outputs {
                bus.insert(name.to_ascii_uppercase(), self.vm.output(name)?);
            }
            let job = self.job.take().unwrap();
            let response = now - job.release;
            self.stats.completed += 1;
            self.stats.max_response = self.stats.max_response.max(response);
            self.stats.max_wait = self.stats.max_wait.max(response - job.cpu);
        } else {
            self.job.as_mut().unwrap().remaining = self.cost;
        }
        Ok(())
    }
    fn json(&self, bus: &Bus) -> String {
        let outputs = self
            .outputs
            .iter()
            .map(|name| format!("{}:{}", quote(name), bus[&name.to_ascii_uppercase()].json()))
            .collect::<Vec<_>>()
            .join(",");
        let s = &self.stats;
        format!(
            r#"{{"name":{},"cpu":{},"completed":{},"skipped":{},"preemptions":{},"late":{},"maxResponse":{},"maxWait":{},"active":{},"outputs":{{{}}}}}"#,
            quote(&self.vm.program().name),
            s.cpu,
            s.completed,
            s.skipped,
            s.preemptions,
            s.late,
            s.max_response,
            s.max_wait,
            self.job.is_some(),
            outputs
        )
    }
}
struct Slice {
    task: usize,
    start: u32,
    end: u32,
    release: u32,
    resumed: bool,
}
struct Run {
    tasks: Vec<Task>,
    bus: Bus,
    now: u32,
    end: u32,
    slices: Vec<Slice>,
    events: Vec<String>,
}
impl Run {
    fn new(payload: &str) -> Result<Self, Diagnostic> {
        let mut parts = payload.split('\x1e');
        let end = number(parts.next().unwrap_or(""), 1, 500)? * 1000;
        let mut tasks = Vec::new();
        let mut bus = Bus::new();
        for (i, part) in parts.enumerate() {
            if i >= 4 {
                return Err(error("最多 4 个周期任务"));
            }
            tasks.push(Task::parse(part, &mut bus).map_err(|e| context(i, e))?);
        }
        if tasks.len() < 2 {
            return Err(error("至少需要两个任务"));
        }
        for (i, t) in tasks.iter().enumerate() {
            for name in &t.inputs {
                if let Some(v) = bus.get(name) {
                    if t.vm.get(name)?.ty() != v.ty() {
                        return Err(context(i, error(&format!("共享信号 {name} 类型不匹配"))));
                    }
                }
            }
        }
        Ok(Self {
            tasks,
            bus,
            now: 0,
            end,
            slices: Vec::new(),
            events: Vec::new(),
        })
    }
    fn event(&mut self, i: usize, kind: &str) {
        self.events
            .push(format!(r#"[{},{},"{}"]"#, self.now, i, kind));
    }
    fn execute(&mut self) -> Result<(), Diagnostic> {
        let mut running: Option<usize> = None;
        loop {
            // A completion at an exact deadline wins. An unfinished job is
            // retained, and subsequent releases are skipped instead of queued.
            for i in 0..self.tasks.len() {
                let t = &mut self.tasks[i];
                if let Some(job) = &t.job {
                    if job.release + t.period == self.now {
                        t.stats.late += 1;
                        self.event(i, "late");
                    }
                }
                let t = &self.tasks[i];
                if t.watchdog > 0
                    && t.job
                        .as_ref()
                        .is_some_and(|j| j.release + t.watchdog == self.now)
                {
                    return Err(context(
                        i,
                        Diagnostic::new(
                            "R_WATCHDOG",
                            t.vm.pending_location(),
                            "响应时间达到看门狗限值，未完成任务保留上次提交的输出",
                        ),
                    ));
                }
            }
            if self.now == self.end {
                return Ok(());
            }
            for i in 0..self.tasks.len() {
                let t = &mut self.tasks[i];
                if t.next != self.now {
                    continue;
                }
                t.next += t.period;
                if t.job.is_some() {
                    t.stats.skipped += 1;
                    self.event(i, "skip");
                } else {
                    t.job = Some(Job {
                        release: self.now,
                        started: false,
                        remaining: t.cost,
                        cpu: 0,
                    });
                    self.event(i, "release");
                }
            }
            let selected = self
                .tasks
                .iter()
                .enumerate()
                .filter(|(_, t)| t.job.is_some())
                .min_by_key(|(i, t)| (t.priority, t.job.as_ref().unwrap().release, *i))
                .map(|(i, _)| i);
            let mut until = self.end;
            for t in &self.tasks {
                until = until.min(t.next);
                if let Some(j) = &t.job {
                    if t.watchdog > 0 {
                        until = until.min(j.release + t.watchdog);
                    }
                }
            }
            let Some(i) = selected else {
                self.now = until;
                continue;
            };
            if running != Some(i) {
                if let Some(prev) = running {
                    self.tasks[prev].stats.preemptions += 1;
                    self.event(prev, "preempt");
                }
                let t = &mut self.tasks[i];
                let job = t.job.as_mut().unwrap();
                let resumed = job.started;
                self.slices.push(Slice {
                    task: i,
                    start: self.now,
                    end: self.now,
                    release: job.release,
                    resumed,
                });
                if !resumed {
                    job.started = true;
                    t.sample(self.now, &self.bus).map_err(|e| context(i, e))?;
                }
                self.event(i, if resumed { "resume" } else { "start" });
                running = Some(i);
            }
            // Split the synthetic CPU cost at releases. A partially executed
            // instruction changes memory only after its remaining cost is paid.
            let t = &mut self.tasks[i];
            let job = t.job.as_mut().unwrap();
            let delta = job.remaining.min(until - self.now);
            self.now += delta;
            job.remaining -= delta;
            job.cpu += delta;
            t.stats.cpu += delta;
            self.slices.last_mut().unwrap().end = self.now;
            if job.remaining == 0 {
                t.commit(self.now, &mut self.bus)
                    .map_err(|e| context(i, e))?;
                if t.job.is_none() {
                    self.event(i, "finish");
                    running = None;
                }
            }
        }
    }
    fn json(&self, fault: Option<Diagnostic>) -> String {
        let tasks = self
            .tasks
            .iter()
            .map(|t| t.json(&self.bus))
            .collect::<Vec<_>>()
            .join(",");
        let slices = self
            .slices
            .iter()
            .map(|s| {
                format!(
                    "[{},{},{},{},{}]",
                    s.task, s.start, s.end, s.release, s.resumed
                )
            })
            .collect::<Vec<_>>()
            .join(",");
        format!(
            r#"{{"ok":true,"now":{},"tasks":[{}],"slices":[{}],"events":[{}],"fault":{}}}"#,
            self.now,
            tasks,
            slices,
            self.events.join(","),
            fault.map_or_else(|| "null".into(), |e| e.json())
        )
    }
}
/// Stateless workload replay. It cannot replace or mutate the main Studio session.
pub(crate) fn dispatch(payload: &str) -> String {
    match Run::new(payload) {
        Err(e) => format!(r#"{{"ok":false,"error":{}}}"#, e.json()),
        Ok(mut run) => {
            let fault = run.execute().err();
            run.json(fault)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const FAST: &str = "PROGRAM Fast VAR_OUTPUT count:INT; END_VAR count:=count+1; END_PROGRAM";
    const SLOW:&str="PROGRAM Slow VAR_INPUT Count:INT; END_VAR VAR_OUTPUT Seen,Total:INT; END_VAR VAR cached:INT; END_VAR cached:=Count; Total:=Total+cached; Seen:=Count; END_PROGRAM";
    fn pair(duration: u32, slow: &str) -> Run {
        Run::new(&format!(
            "{duration}\x1e5,1,1000,0\n{FAST}\x1e{slow}\n{SLOW}"
        ))
        .unwrap()
    }
    #[test]
    fn preempt_and_resume_freezes_inputs_and_keeps_partial_instruction_cost() {
        let mut run = pair(12, "20,2,3000,0");
        run.execute().unwrap();
        let spans: Vec<_> = run
            .slices
            .iter()
            .map(|s| (s.task, s.start, s.end, s.resumed))
            .collect();
        assert_eq!(
            spans,
            [
                (0, 0, 1000, false),
                (1, 1000, 5000, false),
                (0, 5000, 6000, false),
                (1, 6000, 10000, true),
                (0, 10000, 11000, false),
                (1, 11000, 12000, true)
            ]
        );
        let s = &run.tasks[1].stats;
        assert_eq!(
            (s.cpu, s.preemptions, s.max_wait, s.max_response),
            (9000, 2, 3000, 12000)
        );
        assert_eq!(run.bus["COUNT"], Value::Int(3));
        assert_eq!(run.bus["SEEN"], Value::Int(1));
    }
    #[test]
    fn equal_priorities_queue_and_exact_deadlines_succeed() {
        let mut run = pair(10, "10,1,3000,10");
        run.execute().unwrap();
        let s = &run.tasks[1].stats;
        assert_eq!((s.completed, s.preemptions, s.late), (1, 0, 0));
        assert_eq!(run.tasks[0].stats.late, 1);
        assert_eq!(run.tasks[0].stats.skipped, 0);
    }
    #[test]
    fn overlapping_releases_are_skipped_and_runtime_state_persists() {
        let mut run = pair(40, "10,2,3000,0");
        run.execute().unwrap();
        let s = &run.tasks[1].stats;
        assert_eq!((s.completed, s.late, s.skipped), (2, 2, 2));
        assert_eq!(run.bus["TOTAL"], Value::Int(6));
        assert_eq!(run.bus["SEEN"], Value::Int(5));
    }
    #[test]
    fn watchdog_includes_wait_and_holds_last_committed_output() {
        let mut run = pair(40, "20,2,3000,8");
        assert_eq!(run.execute().unwrap_err().code, "R_WATCHDOG");
        assert_eq!(run.now, 8000);
        assert_eq!(run.bus["TOTAL"], Value::Int(0));
        assert_eq!(run.tasks[1].vm.get("Total").unwrap(), Value::Int(1));
        let mut starved = pair(20, "10,2,200,1");
        assert_eq!(starved.execute().unwrap_err().code, "R_WATCHDOG");
        assert_eq!(starved.tasks[1].stats.cpu, 0);
    }
    #[test]
    fn typed_bus_and_single_writer_validation() {
        for st in [
            FAST,
            "PROGRAM S VAR_INPUT Count:BOOL; END_VAR VAR q:BOOL; END_VAR q:=Count; END_PROGRAM",
        ] {
            assert!(Run::new(&format!("20\x1e5,1,1000,0\n{FAST}\x1e20,2,500,0\n{st}")).is_err());
        }
    }
    #[test]
    fn conditional_path_changes_cost_and_timer_sees_preempted_wall_time() {
        let st="PROGRAM P VAR t:TON; END_VAR VAR_OUTPUT q:BOOL; END_VAR t(IN:=TRUE,PT:=T#10ms); IF t.Q THEN q:=TRUE; END_IF; END_PROGRAM";
        let mut run = Run::new(&format!("20\x1e5,1,1000,0\n{FAST}\x1e10,2,500,0\n{st}")).unwrap();
        run.execute().unwrap();
        assert_eq!(run.bus["Q"], Value::Bool(true));
        assert_eq!(run.tasks[1].stats.cpu, 3000);
    }
}
