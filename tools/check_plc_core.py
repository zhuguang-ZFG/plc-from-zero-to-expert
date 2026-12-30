"""Differential regression: original textbook ST vs independent Python model."""
import itertools
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
from qualified_count import lesson_samples, qualified_trace

ROOT = Path(__file__).resolve().parents[1]


def main():
    cargo = shutil.which("cargo") or str(Path.home() / ".cargo/bin/cargo.exe")
    manifest = ROOT / "plc/Cargo.toml"
    subprocess.run([cargo, "build", "--manifest-path", str(manifest), "--offline"], check=True)
    meta = json.loads(subprocess.check_output([cargo, "metadata", "--manifest-path", str(manifest),
                                              "--no-deps", "--format-version", "1"], text=True))
    binary = Path(meta["target_directory"]) / "debug" / ("plc-lesson.exe" if __import__("os").name == "nt" else "plc-lesson")
    source = ROOT / "manuscript/assets/examples/ladder/FB_QualifiedBatch.st"
    cases = [lesson_samples(), [(0,1,1,0),(19,1,1,0),(20,1,1,0)]]
    cases.extend([
        [(0,0,1,0),(10,0,1,0),(20,0,1,0),(30,1,0,0),(40,1,0,0),(50,1,0,0),(60,1,1,0),(90,1,1,0)],
        [(i*10,level,1,0) for i,level in enumerate((1,1,1,0,0,0,1,1,1))],
        [(0,0,1,0),(10,0,1,0),(20,0,1,0),(30,1,1,0),(40,1,1,0),(50,1,1,1),
         (60,1,1,0),(80,1,1,0),(90,0,1,0),(110,0,1,0),(120,1,1,0),(140,1,1,0)],
        [(0,0,1,0),(19,0,1,0),(20,0,1,0),(30,1,1,0),(49,1,1,0),(50,1,1,0)]+
        [(t+offset,blocked,1,0) for t in (60,120,180) for offset,blocked in ((0,0),(20,0),(30,1),(50,1))],
    ])
    for bits in itertools.product((0,1), repeat=9):
        cases.append([(0,0,1,0),(10,0,1,0),(20,0,1,0)] +
                     [(t,*bits[i*3:i*3+3]) for i,t in enumerate((30,40,60))])
    mapping = {"xConfirmed":"confirmed", "xClear":"clear", "xCountEvent":"event",
               "xArmed":"armed", "iCount":"count", "xBatchFull":"full",
               "tonBlocked.ET":"blocked_et", "tonClear.ET":"clear_et", "rtBlocked.Q":"rise"}
    with tempfile.TemporaryDirectory() as directory:
        scenario = Path(directory) / "scenario.csv"
        for index, samples in enumerate(cases):
            scenario.write_text("time_ms,xPhotoBlocked,xEnable,xResetEvent\n" + "\n".join(
                ",".join(str(int(v)) for v in row) for row in samples), encoding="utf-8")
            output = subprocess.check_output([str(binary), "trace", str(source), str(scenario)], encoding="utf-8")
            states = [json.loads(line) for line in output.splitlines()]
            expected = qualified_trace(samples)
            assert len(states) == len(expected)
            for state, frame in zip(states, expected):
                values = {v["name"]:v["value"] for v in state["variables"]}
                for name, key in mapping.items():
                    assert values[name] == frame[key], (index, state["time"], name, values[name], frame[key])
    print(f"PASS: {len(cases)} scenarios, 9 signals per scan against independent reference")


if __name__ == "__main__":
    main()
