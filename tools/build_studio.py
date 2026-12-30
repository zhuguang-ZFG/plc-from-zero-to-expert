"""Build the local Rust teaching core for the static browser workbench."""
import json
from pathlib import Path
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[1]


def main():
    cargo = shutil.which("cargo") or str(Path.home() / ".cargo/bin/cargo.exe")
    manifest = ROOT / "plc/Cargo.toml"
    subprocess.run([cargo, "build", "--manifest-path", str(manifest), "--lib",
                    "--target", "wasm32-unknown-unknown", "--release", "--offline"], check=True)
    metadata = json.loads(subprocess.check_output(
        [cargo, "metadata", "--manifest-path", str(manifest), "--no-deps", "--format-version", "1"],
        text=True, encoding="utf-8"))
    source = Path(metadata["target_directory"]) / "wasm32-unknown-unknown/release/plc_lesson_core.wasm"
    destination = ROOT / "manuscript/assets/studio/plc_lesson.wasm"
    destination.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(source, destination)
    print(f"Built {destination.relative_to(ROOT)} ({destination.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
