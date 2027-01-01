"""Exercise the actual Windows WebView2 app, native Rust IPC and file dialogs."""
import argparse
from contextlib import ExitStack
import ctypes
from ctypes import wintypes
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import time
from urllib.request import urlopen

from playwright.sync_api import sync_playwright, expect
from canvas_browser import exercise_canvas
from curriculum_browser import exercise_curriculum
from equipment_browser import exercise_equipment
from scheduler_browser import exercise_scheduler
from repair_browser import exercise_repair, exercise_repair_draft
from studio_video_browser import exercise_studio_video

ROOT = Path(__file__).resolve().parents[1]


def configure_ci_webview(stack, executable, arguments, profile):
    # WebView2 150+ ignores environment overrides in elevated Windows runners.
    # https://github.com/MicrosoftEdge/WebView2Feedback/issues/5645
    # Scope policy to this test executable on GitHub's disposable runner only.
    if os.environ.get('GITHUB_ACTIONS') != 'true':
        return
    import winreg
    for leaf, value in [('AdditionalBrowserArguments', arguments), ('UserDataFolder', str(profile))]:
        key = stack.enter_context(winreg.CreateKeyEx(
            winreg.HKEY_LOCAL_MACHINE,
            'Software\\Policies\\Microsoft\\Edge\\WebView2\\' + leaf,
            access=winreg.KEY_QUERY_VALUE | winreg.KEY_SET_VALUE | winreg.KEY_WOW64_64KEY))
        try:
            previous = winreg.QueryValueEx(key, executable.name)
        except FileNotFoundError:
            previous = None

        def restore(key=key, previous=previous):
            if previous is None:
                winreg.DeleteValue(key, executable.name)
            else:
                winreg.SetValueEx(key, executable.name, 0, previous[1], previous[0])

        winreg.SetValueEx(key, executable.name, 0, winreg.REG_SZ, value)
        stack.callback(restore)
    print('Configured temporary per-app WebView2 policy for elevated GitHub runner', flush=True)


def run(executable):
    if os.name != 'nt':
        raise SystemExit('This test requires Windows and WebView2.')
    user32 = ctypes.windll.user32
    callback_type = ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    user32.SendMessageW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    user32.SendMessageW.restype = wintypes.LPARAM
    user32.GetDlgCtrlID.argtypes = [wintypes.HWND]
    user32.IsWindowVisible.argtypes = [wintypes.HWND]
    user32.IsWindowEnabled.argtypes = [wintypes.HWND]
    user32.SetWindowTextW.argtypes = [wintypes.HWND, wintypes.LPCWSTR]
    user32.PostMessageW.argtypes = [wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    user32.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
    user32.GetClassNameW.argtypes = [wintypes.HWND, wintypes.LPWSTR, ctypes.c_int]
    user32.EnumWindows.argtypes = [callback_type, wintypes.LPARAM]
    user32.EnumChildWindows.argtypes = [wintypes.HWND, callback_type, wintypes.LPARAM]
    user32.GetParent.argtypes = [wintypes.HWND]
    user32.GetParent.restype = wintypes.HWND

    def windows(parent=None):
        found = []
        def callback(handle, _):
            name = ctypes.create_unicode_buffer(256)
            user32.GetClassNameW(handle, name, len(name))
            found.append((handle, name.value, user32.GetDlgCtrlID(handle)))
            return True
        callback = callback_type(callback)
        if parent:
            user32.EnumChildWindows(parent, callback, 0)
        else:
            user32.EnumWindows(callback, 0)
        return found

    with socket.socket() as listener:
        listener.bind(('127.0.0.1', 0))
        port = listener.getsockname()[1]
    folder = ROOT / '.tmp/desktop-test'
    folder.mkdir(parents=True, exist_ok=True)
    profile = folder / f'profile-{time.time_ns()}'
    environment = os.environ.copy()
    environment['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = f'--remote-debugging-port={port} --remote-debugging-address=127.0.0.1'
    environment['WEBVIEW2_USER_DATA_FOLDER'] = str(profile)
    startup = subprocess.STARTUPINFO()
    startup.dwFlags |= subprocess.STARTF_USESHOWWINDOW
    startup.wShowWindow = 0
    process = None
    policy = ExitStack()

    def dialog(path=None):
        deadline = time.monotonic() + 20
        while time.monotonic() < deadline:
            for handle, kind, _ in windows():
                pid = wintypes.DWORD()
                user32.GetWindowThreadProcessId(handle, ctypes.byref(pid))
                if kind != '#32770' or pid.value != process.pid or not user32.IsWindowVisible(handle):
                    continue
                if path is None:
                    user32.SendMessageW(handle, 0x0111, 2, 0)  # IDCANCEL
                    return
                edits = [item for item in windows(handle) if item[1] == 'Edit' and item[2] in (1001, 1148)]
                if not edits:
                    edits = [item for item in windows(handle) if item[1] == 'Edit' and user32.IsWindowVisible(item[0]) and user32.IsWindowEnabled(item[0])]
                if not edits:
                    continue
                # Type into the filename edit so the common dialog updates its internal state.
                edit=edits[0][0]
                user32.SendMessageW(edit, 0x00B1, 0, -1)  # EM_SETSEL
                user32.SendMessageW(edit, 0x0303, 0, 0)  # WM_CLEAR
                for character in str(path):
                    user32.SendMessageW(edit, 0x0102, ord(character), 0)  # WM_CHAR
                parent=user32.GetParent(edit)
                user32.SendMessageW(parent, 0x0111, user32.GetDlgCtrlID(edit) | (0x0300 << 16), int(edit))
                buttons=[item for item in windows(handle) if item[1]=='Button' and item[2]==1]
                assert len(buttons)==1
                user32.PostMessageW(buttons[0][0], 0x00F5, 0, 0)  # BM_CLICK
                return
            time.sleep(0.1)
        raise AssertionError('Native file dialog did not appear')

    try:
        configure_ci_webview(policy, executable, environment['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'], profile)
        process = subprocess.Popen([str(executable)], env=environment, startupinfo=startup)
        deadline = time.monotonic() + 30
        while True:
            if process.poll() is not None:
                raise AssertionError(f'App exited during startup: {process.returncode}')
            try:
                with urlopen(f'http://127.0.0.1:{port}/json/version', timeout=1) as response:
                    json.load(response)
                break
            except OSError:
                if time.monotonic() > deadline:
                    raise
                time.sleep(0.2)
        with sync_playwright() as pw:
            browser = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{port}')
            context = browser.contexts[0]
            page = context.pages[0]
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            scan = page.locator('#scan')
            expect(scan).to_be_enabled(timeout=30000)
            assert page.evaluate('PlcPlatform.desktop') is True
            expect(page.locator('#build-state')).to_contain_text('Rust 原生内核')
            # Blocking network access proves assets and experiments are packaged.
            context.set_offline(True)

            def click_ready(selector):
                page.locator(selector).click()
                expect(scan).to_be_enabled()

            def value(name, column=2):
                return page.locator('#variables tr').filter(has=page.locator('td:first-child', has_text=name)).first.locator('td').nth(column)

            expect(page.locator('#practice-example')).to_have_value('series')
            page.locator('#open-knowledge').click()
            expect(page.locator('#knowledge-status')).to_contain_text('24 章')
            page.locator('#knowledge-query').fill('输入映像')
            expect(page.locator('#knowledge-status')).to_contain_text('找到')
            page.locator('#knowledge button').click()
            exercise_studio_video(page, responsive=False)
            exercise_repair(page)
            page.locator('#practice-example').select_option('hold')
            expect(page.locator('#network-step')).to_be_enabled()
            exercise_repair_draft(page)
            click_ready('#workbench')
            page.locator('#ladder-focus').click()
            page.locator('.ld').get_by_role('button', name='生成 ST', exact=True).click()
            click_ready('#compile')
            for name in ('xPermit', 'xStart'):
                page.get_by_role('checkbox', name=name, exact=True).check()
                expect(scan).to_be_enabled()
            click_ready('#network-step');click_ready('#network-step')
            expect(value('xMotor')).to_have_text('1')
            expect(value('xMotor', 3)).to_have_text('0')
            expect(page.locator('.ld-status')).to_contain_text('xMotor：0 → 1')
            page.locator('.ld-inspector > summary').click()
            page.get_by_role('combobox',name='N1 详解触点',exact=True).select_option('1:1')
            expect(page.locator('.ld-inspector')).to_contain_text('xMotor = 0')
            expect(page.locator('.ld-inspector')).to_contain_text('至少一条支路导通')
            page.locator('.ld-diagram-contact[data-contact="0:1"]').click()
            expect(page.get_by_role('combobox',name='N1 详解触点',exact=True)).to_have_value('0:1')
            expect(page.locator('.ld-diagram-contact[aria-pressed=true]')).to_be_focused()
            page.keyboard.press('End')
            expect(page.locator('.ld-diagram-contact[aria-pressed=true]')).to_have_attribute('data-contact','1:1')
            expect(page.locator('.ld-diagram-contact[aria-pressed=true]')).to_be_focused()
            click_ready('#network-step')
            expect(value('xMotor', 3)).to_have_text('1')

            # Use actual native dialogs rather than intercepting the bridge.
            saved = folder / f'工程-{time.time_ns()}.json'
            page.evaluate("document.getElementById('save').click()")
            dialog(saved)
            expect(page.locator('#storage')).to_contain_text(str(saved), timeout=15000)
            project = json.loads(saved.read_text(encoding='utf-8'))
            assert project['format'] == 'plc-studio' and 'LadderLesson' in project['source']
            assert project['equipment']['stroke'] == 100 and project['equipment']['microsteps'] == 16
            page.evaluate("document.getElementById('export').click()")
            dialog()  # cancel export, no file creation or error
            expect(scan).to_be_enabled()
            trace = folder / f'trace-{time.time_ns()}.csv'
            page.evaluate("document.getElementById('csv').click()")
            dialog(trace)
            expect(page.locator('#storage')).to_contain_text(str(trace))
            assert 'xMotor@terminal' in trace.read_text(encoding='utf-8')

            # The packaged app contains the progressive examples and compiles them natively.
            page.locator('#ladder-focus').click()
            expect(page.locator('#source')).to_be_hidden()
            page.get_by_role('combobox',name='梯形图学习示例',exact=True).select_option('ton')
            page.get_by_role('button',name='载入示例（可撤销）',exact=True).click()
            page.locator('#compile').click();expect(page.locator('#network-step')).to_be_enabled()
            expect(page.locator('#guide')).to_contain_text('梯形图练习 · 05 定时器')
            expect(page.locator('.task-panel')).to_be_hidden()
            expect(page.locator('.ld svg.ld-diagram rect')).to_have_count(1)
            page.get_by_role('checkbox',name='xEnable',exact=True).check();expect(scan).to_be_enabled()
            for _ in range(3):click_ready('#scan')
            expect(value('xTimed',3)).to_have_text('1')
            expect(page.locator('.ld-pins')).to_contain_text('delay.ET 10 → 20 ms')
            page.locator('.ld-diagram-contact').click()
            expect(page.locator('.ld-inspector')).to_contain_text('已达到设定时间')
            page.screenshot(path=str(folder/'windows-ladder-learning.png'),full_page=True)
            original_source=page.locator('#source').input_value()
            page.get_by_role('button',name='新建梯形图',exact=True).click()
            expect(page.locator('.ld-contact')).to_have_count(1)
            assert page.locator('#source').input_value()==original_source
            page.get_by_role('button',name='+ 常闭触点',exact=True).click()
            page.get_by_label('N1 支路1 触点2',exact=True).fill('xStop')
            page.get_by_label('N1 支路1 触点2',exact=True).press('Tab')
            page.locator('#compile').click();expect(page.locator('#network-step')).to_be_enabled()
            page.get_by_role('checkbox',name='xInput',exact=True).check();expect(scan).to_be_enabled()
            click_ready('#scan');expect(value('xOutput',3)).to_have_text('1')
            page.get_by_role('checkbox',name='xStop',exact=True).check();expect(scan).to_be_enabled()
            click_ready('#scan');expect(value('xOutput',3)).to_have_text('0')
            page.locator('.editor-panel').screenshot(path=str(folder/'windows-ladder-builder.png'))
            exercise_canvas(page)
            page.locator('#ladder-focus').click();expect(page.locator('#source')).to_be_visible()

            page.locator('#source').fill('PROGRAM Broken q:=TRUE; END_PROGRAM')
            page.locator('#compile').click()
            expect(page.locator('#diagnostic')).to_contain_text('E_NAME')
            expect(scan).to_be_disabled()
            page.evaluate("document.getElementById('desktop-open').click()")
            dialog(saved)
            expect(scan).to_be_enabled()
            expect(page.locator('#network-step')).to_be_enabled()

            # Original textbook FB must also load with networking disabled.
            exercise_scheduler(page)
            exercise_equipment(page)
            page.locator('#lesson').select_option('count')
            expect(page.locator('#source')).to_have_value(re.compile('FUNCTION_BLOCK FB_QualifiedBatch'))
            expect(scan).to_be_enabled()
            page.get_by_role('checkbox', name='xEnable', exact=True).check();expect(scan).to_be_enabled()
            for _ in range(3):click_ready('#scan')
            page.get_by_role('checkbox', name='xPhotoBlocked', exact=True).check();expect(scan).to_be_enabled()
            for _ in range(3):click_ready('#scan')
            expect(value('iCount')).to_have_text('1')

            source = page.locator('#source').input_value()
            page.locator('#chapter').click()
            expect(page.locator('h1')).to_contain_text('11')
            expect(page.get_by_role('link', name='返回仿真课堂', exact=True)).to_be_visible()
            assert page.locator('svg').count() > 0
            page.screenshot(path=str(folder / 'offline-book.png'), full_page=True)
            page.get_by_role('link', name='返回仿真课堂', exact=True).click()
            expect(scan).to_be_enabled()
            assert page.locator('#source').input_value() == source
            # State is deliberately recompiled/reset when returning from the book.
            expect(value('iCount')).to_have_text('0')
            page.screenshot(path=str(folder / 'windows-native-app.png'), full_page=True)
            # The packaged app includes the same learning path and real-kernel auto-grading.
            exercise_curriculum(page, page.url, scan)
            page.locator('#open-interpolation').click()
            lab = page.frame_locator('#interpolation-dialog iframe')
            expect(lab.locator('#draft-motion')).to_be_enabled()
            editor = lab.locator('#motion-source')
            example = editor.input_value()
            lab.locator('#draft-motion').click()
            editor.fill(example)
            lab.locator('#grade-motion').click()
            expect(lab.locator('#grade-status')).to_contain_text('实训完成', timeout=15000)
            report_path = folder / f'motion-{time.time_ns()}.json'
            lab.locator('#export-motion').evaluate('button => button.click()')
            dialog(report_path)
            deadline = time.monotonic() + 10
            while not report_path.exists() and time.monotonic() < deadline:
                time.sleep(0.1)
            report = json.loads(report_path.read_text(encoding='utf-8'))
            assert report['score'] == 100 and report['source'] == example
            assert report['mode'] == 'full' and len(report['checks']) == 10
            page.locator('#interpolation-dialog button').click()
            page.locator('#open-library').click()
            page.locator('#print-best').click()
            preview = page.locator('#motion-preview')
            expect(preview.locator('li')).to_have_count(10)
            preview.get_by_role('checkbox').check()
            assert preview.locator('pre').text_content() == example
            preview.get_by_text('关闭预览').click()
            for target in ('progress', 'best'):
                path = folder / f'{target}-{time.time_ns()}.json'
                page.locator('#export-' + target).evaluate('button => button.click()')
                dialog(path)
                expect(page.locator('#storage')).to_contain_text(str(path), timeout=15000)
                data = json.loads(path.read_text(encoding='utf-8'))
                if target == 'best':
                    assert data == report
                else:
                    assert data['total'] == 23 and data['motion']['best'] == 100
            page.locator('#close-library').click()
            assert not errors, errors
            recovered_source=source+'\n(* desktop recovery *)'
            page.locator('#source').fill(recovered_source)
            page.wait_for_function("expected=>JSON.parse(localStorage.getItem('plc-studio-v1')).source===expected",arg=recovered_source)
            browser.close()
            process.terminate();process.wait(timeout=10)
            time.sleep(1)
            process=subprocess.Popen([str(executable)],env=environment,startupinfo=startup)
            deadline=time.monotonic()+30
            while True:
                try:
                    browser=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{port}',timeout=1000)
                    break
                except Exception:
                    if time.monotonic()>deadline:raise
                    time.sleep(0.2)
            restored=browser.contexts[0].pages[0]
            expect(restored.locator('#scan')).to_be_enabled(timeout=30000)
            assert restored.locator('#source').input_value()==recovered_source
            expect(restored.locator('#storage')).to_contain_text('已恢复本机')
            browser.close()
        print('PASS: actual Windows WebView2, native Rust, offline LD/book/FB, native save/open/cancel/CSV, recovery')
    finally:
        try:
            if process is not None and process.poll() is None:
                process.terminate()
                process.wait(timeout=10)
        finally:
            policy.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('executable', type=Path)
    run(parser.parse_args().executable.resolve())
