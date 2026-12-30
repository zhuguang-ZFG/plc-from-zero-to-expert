"""Prepare the offline book and build the Windows desktop executable/installer."""
import argparse
import json
import os
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tomllib
import zlib

ROOT = Path(__file__).resolve().parents[1]


def icon():
    """Small original ladder mark, encoded as PNG-in-ICO without image dependencies."""
    size = 256
    pixels = bytearray()
    for y in range(size):
        pixels.append(0)
        for x in range(size):
            rail = (35 <= x < 43 or 213 <= x < 221) and 38 <= y < 218
            rung = 123 <= y < 132 and 40 <= x < 216
            contact = (84 <= x < 93 or 112 <= x < 121) and 101 <= y < 155
            coil = 23 ** 2 <= (x - 175) ** 2 + (y - 128) ** 2 <= 31 ** 2
            gap = 94 <= x < 112 and 123 <= y < 132
            green = (rail or rung or contact or coil) and not gap
            pixels.extend((87, 219, 178, 255) if green else (17, 30, 48, 255))

    def chunk(kind, data):
        return struct.pack('>I', len(data)) + kind + data + struct.pack('>I', zlib.crc32(kind + data))

    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(pixels)) + chunk(b'IEND', b'')
    folder = ROOT / 'desktop/src-tauri/icons'
    folder.mkdir(parents=True, exist_ok=True)
    (folder / 'icon.ico').write_bytes(struct.pack('<HHH', 0, 1, 1) + struct.pack('<BBBBHHII', 0, 0, 0, 0, 1, 32, len(png), 22) + png)


def prepare():
    subprocess.run([sys.executable, str(ROOT / 'tools/build_studio.py')], check=True, cwd=ROOT)
    destination = ROOT / '.tmp/desktop-site'
    subprocess.run([sys.executable, '-m', 'mkdocs', 'build', '--strict', '--site-dir', str(destination)], check=True, cwd=ROOT)
    for page in destination.rglob('*.html'):
        text = page.read_text(encoding='utf-8')
        if 'src="platform.js"' not in text:
            text = text.replace('</head>', '<script src="/assets/studio/platform.js" defer></script></head>')
            page.write_text(text, encoding='utf-8')
    icon()
    print(f'Prepared offline application: {destination}', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--prepare', action='store_true', help='stage offline assets only (Tauri hook)')
    parser.add_argument('--no-bundle', action='store_true', help='build EXE only, without installer')
    args = parser.parse_args()
    if args.prepare:
        prepare()
        return
    desktop = ROOT / 'desktop'
    if sys.platform != 'win32':
        raise SystemExit('Run the Windows app build on Windows, or use --prepare for assets only.')
    environment = os.environ.copy()
    cargo = shutil.which('cargo') or str(Path.home() / '.cargo/bin/cargo.exe')
    environment['PATH'] = str(Path(cargo).parent) + os.pathsep + environment.get('PATH', '')
    npm = shutil.which('npm.cmd') or shutil.which('npm')
    if not npm:
        raise SystemExit('Node.js/npm is required to run the pinned Tauri CLI.')
    subprocess.run([npm, 'ci'], cwd=desktop, env=environment, check=True)
    command = [npm, 'run', 'build']
    if args.no_bundle:
        command += ['--', '--no-bundle']
    subprocess.run(command, cwd=desktop, env=environment, check=True)
    metadata = json.loads(subprocess.check_output([cargo, 'metadata', '--manifest-path', str(desktop / 'src-tauri/Cargo.toml'), '--no-deps', '--format-version', '1'], text=True, encoding='utf-8'))
    release = Path(metadata['target_directory']) / 'release'
    destination = ROOT / 'dist'
    destination.mkdir(exist_ok=True)
    version = tomllib.loads((desktop / 'src-tauri/Cargo.toml').read_text(encoding='utf-8'))['package']['version']
    shutil.copyfile(release / 'plc-studio.exe', destination / f'PLC-Studio-{version}-windows-x64.exe')
    if not args.no_bundle:
        installer = release / 'bundle/nsis' / f'PLC Studio_{version}_x64-setup.exe'
        shutil.copyfile(installer, destination / installer.name)
    print(f'Desktop artifacts: {destination}', flush=True)


if __name__ == '__main__':
    main()
