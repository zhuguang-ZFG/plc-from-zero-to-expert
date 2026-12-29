"""Build site first; run with Playwright and local Chrome."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from browser_support import launch_browser

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT / 'site')))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as pw:
            browser = launch_browser(pw)
            page = browser.new_page(viewport={'width': 1280, 'height': 1000})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(base + '/state-lab/')
            lab = page.locator('[data-state-lab]')
            expect(lab).to_have_attribute('data-ready', 'true')
            value = lambda key: lab.locator(f'[data-state-value="{key}"]')
            toggle = lambda key: lab.locator(f'[data-state-input="{key}"]').click()
            step = lambda: lab.locator('[data-state-next]').click()
            step()
            toggle('start')
            expect(value('state')).to_have_text('待机')
            lab.locator('[data-state-next]').focus()
            page.keyboard.press('Enter')
            expect(value('state')).to_have_text('运行')
            toggle('start')
            toggle('blocked')
            for _ in range(3):
                step()
            expect(value('state')).to_have_text('故障锁存')
            expect(value('output')).to_have_text('0 / 不发运行命令')
            expect(value('fault')).to_have_text('连续遮挡')
            expect(lab.locator('[data-state-node="fault"]')).to_have_class('state-node is-current')
            toggle('ack')
            step()
            expect(value('ack')).to_have_text('已确认')
            expect(value('state')).to_have_text('故障锁存')
            toggle('reset')
            step()
            expect(value('state')).to_have_text('故障锁存')
            toggle('blocked')
            step()
            expect(value('state')).to_have_text('故障锁存')
            toggle('reset')
            step()
            toggle('reset')
            toggle('start')
            step()
            expect(value('state')).to_have_text('待机')
            step()
            expect(value('state')).to_have_text('待机')
            toggle('start')
            step()
            toggle('start')
            step()
            expect(value('state')).to_have_text('运行')
            expect(lab.locator('[data-state-rows] tr')).to_have_count(12)
            with page.expect_download() as download_event:
                lab.locator('[data-state-export]').click()
            download = download_event.value
            assert download.suggested_filename == 'plc-state-trace.csv'
            csv = Path(download.path()).read_text(encoding='utf-8-sig').splitlines()
            assert csv[0] == '拍,启动,停止,遮挡,许可,确认,复位,状态,运行命令,故障,已确认'
            assert len(csv) == 14
            assert csv[5].endswith('fault,0,JAM,0')
            assert csv[-1].split(',')[7:9] == ['running', '1']
            lab.locator('summary').click()
            page.set_viewport_size({'width': 390, 'height': 844})
            page.evaluate('document.body.setAttribute("data-md-color-scheme", "slate")')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert lab.locator('.state-table-scroll').evaluate('e => e.scrollWidth > e.clientWidth')
            shots = ROOT / '.tmp'
            shots.mkdir(exist_ok=True)
            page.screenshot(path=str(shots / 'state-lab-mobile-dark.png'), full_page=True)
            lab.locator('[data-state-reset]').click()
            expect(value('state')).to_have_text('待机')
            expect(lab.locator('[data-state-export]')).to_be_disabled()
            page.evaluate('''() => {
                const step = document.querySelector('[data-state-next]');
                for (let i = 0; i < 205; i++) step.click();
            }''')
            expect(value('tick')).to_have_text('已执行 205 拍')
            expect(lab.locator('[data-state-rows] tr')).to_have_count(12)
            with page.expect_download() as bounded_event:
                lab.locator('[data-state-export]').click()
            bounded = Path(bounded_event.value.path()).read_text(encoding='utf-8-sig').splitlines()
            assert len(bounded) == 201
            assert bounded[1].startswith('6,') and bounded[-1].startswith('205,')
            page.goto(base + '/ch23/')
            svg = page.locator('svg').filter(has=page.locator('text', has_text='双缓冲：先保证读槽不被覆盖'))
            expect(svg).to_have_count(1)
            assert svg.evaluate('''s => [...s.querySelectorAll('text')].every(t => {
                const b=t.getBBox(); return b.x>=0 && b.y>=0 && b.x+b.width<=920 && b.y+b.height<=440;
            })''')
            page.goto(base + '/learning-path/')
            expect(page.locator('h2[id^="stage"]')).to_have_count(6)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            fallback = browser.new_context(java_script_enabled=False)
            static = fallback.new_page()
            static.goto(base + '/state-lab/')
            expect(static.get_by_role('heading', name='纸上推演：先走完一次故障恢复', exact=False)).to_be_visible()
            expect(static.locator('[data-state-next]')).to_be_disabled()
            assert not errors, errors
            fallback.close()
            browser.close()
            print('State lab browser checks passed: fault recovery, keyboard, CSV, mobile dark, no-JS fallback.')
    finally:
        server.shutdown()


if __name__ == '__main__':
    run()
