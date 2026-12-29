"""Build first, then python tests/media_browser.py; requires Playwright and Chrome."""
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
            page = browser.new_page(viewport={'width': 1280, 'height': 1000}, reduced_motion='reduce')
            errors, remote_media = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('request', lambda request: remote_media.append(request.url)
                    if any(domain in request.url for domain in ('bilibili.com', 'youtube.com')) else None)
            page.goto(base + '/video-guide/', wait_until='domcontentloaded')
            expect(page.locator('.video-card')).to_have_count(8)
            expect(page.locator('.video-card:visible')).to_have_count(8)
            platform, topic = page.locator('.video-filters select').all()
            platform.select_option('B站')
            expect(page.locator('.video-card:visible')).to_have_count(4)
            topic.select_option('模拟量与PID')
            expect(page.locator('.video-card:visible')).to_have_count(0)
            expect(page.locator('.video-filters output')).to_contain_text('暂无视频')
            page.locator('a[href="#pou"]').click()
            expect(page.locator('#pou')).to_be_visible()
            expect(page.locator('.video-card:visible')).to_have_count(8)
            platform.select_option('B站')
            expect(page.locator('#pou')).to_be_hidden()
            page.locator('a[href="#pou"]').click()
            expect(page.locator('#pou')).to_be_visible()
            page.locator('#pid a[href="../ch12/"]').click()
            expect(page).to_have_url(base + '/ch12/')
            svg = page.locator('svg[data-step-count="5"]')
            expect(svg).to_have_count(1)
            figure = svg.locator('..')
            guide = figure.locator('xpath=following-sibling::*[1]')
            guide.locator('summary').click()
            target = guide.get_by_role('button').nth(2)
            target.focus()
            page.keyboard.press('Enter')
            # Keyboard activation and the SVG timeline can settle on the next browser frame.
            page.wait_for_function('(svg) => svg.getCurrentTime() === 4', arg=svg.element_handle())
            assert svg.evaluate('s => s.animationsPaused()')
            assert svg.evaluate('s => s.getCurrentTime()') == 4
            expect(figure.locator('xpath=preceding-sibling::*[1]').locator('.fig-current-step')).to_contain_text('第 3 / 5 步')
            page.wait_for_timeout(50)
            phase = svg.locator('[data-step="2"]')
            assert phase.evaluate('s => getComputedStyle(s).opacity') == '1'
            assert phase.locator('text[font-size="38.0"]').all_text_contents() == ['12', '13824', '50%', '50']
            overflow = svg.evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                const b=t.getBBox(); return b.x<0 || b.x+b.width>920 || b.y<0 || b.y+b.height>560;
            }).map(t=>t.textContent)''')
            assert not overflow, overflow
            controls = figure.locator('xpath=preceding-sibling::*[1]')
            controls.get_by_role('button', name='后退半秒').click()
            assert svg.evaluate('s => s.getCurrentTime()') == 3.5
            controls.get_by_role('button', name='回到开头').click()
            controls.get_by_role('button', name='后退半秒').click()
            assert svg.evaluate('s => s.getCurrentTime()') == 0
            guide.get_by_role('button').nth(4).click()
            assert svg.evaluate('s => s.getCurrentTime()') == 8
            shots = ROOT / '.tmp'
            shots.mkdir(exist_ok=True)
            figure.screenshot(path=str(shots / 'analog-scale-desktop.png'),
                              style='.md-header, .md-top { visibility: hidden !important; }')
            page.set_viewport_size({'width': 390, 'height': 844})
            page.evaluate('document.body.setAttribute("data-md-color-scheme", "slate")')
            controls.get_by_role('button', name='放大插图').click()
            assert figure.evaluate('e => e.scrollWidth > e.clientWidth')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=str(shots / 'analog-scale-mobile-dark.png'))
            page.goto(base + '/video-guide/')
            expect(page.locator('.video-card')).to_have_count(8)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.screenshot(path=str(shots / 'video-guide-mobile.png'))
            page.goto(base + '/worked-examples/')
            expect(page.locator('.md-content details')).to_have_count(8)
            for summary in page.locator('.md-content details summary').all():
                summary.click()
            expect(page.locator('.md-content table')).to_have_count(5)
            expect(page.locator('.md-content .highlight')).to_have_count(6)
            for scheme in ['default', 'slate']:
                page.evaluate('(scheme) => document.body.dataset.mdColorScheme=scheme', scheme)
                for width in [320, 390, 768, 1280]:
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (scheme, width)
            page.set_viewport_size({'width': 390, 'height': 844})
            page.locator('#confirmation').scroll_into_view_if_needed()
            page.screenshot(path=str(shots / 'worked-examples-mobile.png'))
            page.goto(base + '/ch12/')
            plot = page.locator('img[src="../assets/plots/pid-reference.png"]')
            plot.scroll_into_view_if_needed()
            plot.evaluate('image => image.decode()')
            assert plot.evaluate('image => image.naturalWidth >= 1500 && image.naturalHeight >= 1000')
            for scheme in ['default', 'slate']:
                page.evaluate('(scheme) => document.body.dataset.mdColorScheme=scheme', scheme)
                for width in [320, 390, 768, 1280]:
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), ('pid', scheme, width)
            for name in ['FB_PID_Pos.st', 'FB_FirstOrderPlant.st', 'PRG_PIDLab.st', 'pid-reference.csv']:
                link = page.locator(f'a[href="../assets/examples/pid/{name}"]').first
                expect(link).to_be_attached()
                response = page.request.get(base + '/ch12/' + link.get_attribute('href'))
                assert response.ok, name
                assert len(response.body()) > 100, name
            assert not errors, errors
            assert not remote_media, remote_media
            fallback = browser.new_context(java_script_enabled=False)
            static = fallback.new_page()
            static.goto(base + '/video-guide/')
            expect(static.locator('.video-card a[target="_blank"]')).to_have_count(8)
            expect(static.locator('.video-card:visible')).to_have_count(8)
            static.goto(base + '/worked-examples/')
            static.locator('.md-content details summary').first.click()
            expect(static.locator('.md-content table').nth(1)).to_be_visible()
            fallback.close()
            browser.close()
            print('Media browser checks passed: filters, fallback links, keyboard step jumps, rewind, worked examples, PID downloads and mobile themes.')
    finally:
        server.shutdown()


if __name__ == '__main__':
    run()
