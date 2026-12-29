"""Build first; verify new real photos and guided mechanism animations in Chrome."""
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
            page = browser.new_page(viewport={'width': 1440, 'height': 1000}, reduced_motion='reduce')
            errors, missing = [], []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('response', lambda response: missing.append(response.url) if response.status >= 400 and response.url.startswith(base) else None)
            page.goto(base + '/atlas-hardware/')
            photos = page.locator('.hardware-photo')
            expect(photos).to_have_count(8)
            page.locator('.hardware-photo img').evaluate_all('''async images => {
                await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode(); }));
            }''')
            for photo in photos.all():
                image = photo.locator('img')
                assert image.evaluate('e => e.naturalWidth > 500 && e.naturalHeight > 500')
                assert image.evaluate('e => e.naturalWidth === +e.getAttribute("width") && e.naturalHeight === +e.getAttribute("height")')
                assert image.get_attribute('alt')
                expect(photo.locator('.hardware-credit a')).to_have_count(2)
            figures = page.locator('figure.fig')
            expect(figures).to_have_count(6)
            shots = ROOT / '.tmp'
            shots.mkdir(exist_ok=True)
            for scene_index, figure in enumerate(figures.all()):
                svg = figure.locator('svg')
                guide = figure.locator('xpath=following-sibling::*[1]')
                guide.locator('summary').click()
                count = int(svg.get_attribute('data-step-count'))
                expect(guide.get_by_role('button')).to_have_count(count)
                controls = figure.locator('xpath=preceding-sibling::*[1]')
                guide.get_by_role('button').first.click()
                expect(controls.get_by_role('button', name='上一步', exact=True)).to_be_disabled()
                controls.get_by_role('button', name='下一步', exact=True).click()
                assert svg.evaluate('s => s.getCurrentTime()') == 2
                expect(controls.locator('.fig-current-step')).to_contain_text(f'第 2 / {count} 步')
                controls.get_by_role('button', name='上一步', exact=True).click()
                assert svg.evaluate('s => s.getCurrentTime()') == 0
                overflow = svg.evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                    const b=t.getBBox(); return b.x<0 || b.x+b.width>920 || b.y<0 || b.y+b.height>600;
                }).map(t=>t.textContent)''')
                assert not overflow, overflow
                labels_in_tabs = svg.evaluate('''s => [...s.querySelectorAll('[data-step] text')].filter(t => t.getBBox().y < 137).map(t=>t.textContent)''')
                assert not labels_in_tabs, labels_in_tabs
                for i in range(count):
                    target = guide.get_by_role('button').nth(i)
                    target.focus()
                    page.keyboard.press('Enter')
                    assert svg.evaluate('s => s.getCurrentTime()') == i * 2
                    assert svg.evaluate('s => s.animationsPaused()')
                    expect(target).to_have_attribute('aria-current', 'step')
                    expect(controls.locator('.fig-current-step')).to_contain_text(target.text_content())
                    phase = svg.locator(f'[data-step="{i}"]')
                    page.wait_for_timeout(25)
                    assert phase.evaluate('e => getComputedStyle(e).opacity') == '1'
                expect(controls.get_by_role('button', name='下一步', exact=True)).to_be_disabled()
                chosen = [2, 3, 1, 6, 4, 4][scene_index]
                guide.get_by_role('button').nth(chosen).click()
                page.wait_for_timeout(25)
                figure.screenshot(path=str(shots / f'field-scene-{scene_index}.png'),
                                  style='.md-header, .md-top { visibility: hidden !important; }')
                guide.locator('summary').click()
            # Verify the worked example at the actual DOM frame, independent of caption text.
            position = figures.nth(4).locator('svg')
            final = position.locator('[data-step="4"]')
            expect(final.locator('text').filter(has_text='250 + 100 = 350')).to_have_count(1)
            expect(final.locator('rect[x="480.0"][y="207"]')).to_have_count(1)
            expect(final.locator('rect[x="180.0"][y="337"]')).to_have_count(1)
            # Autoplay must update the explanation and wrap to the first step.
            first = figures.first
            first.scroll_into_view_if_needed()
            first_guide = first.locator('xpath=following-sibling::*[1]')
            first_guide.locator('summary').click()
            first_guide.get_by_role('button').last.click()
            first_controls = first.locator('xpath=preceding-sibling::*[1]')
            first_controls.get_by_role('button', name='继续动画', exact=True).click()
            expect(first_controls.locator('.fig-current-step')).to_contain_text('第 1 / 6 步', timeout=3500)
            first_controls.get_by_role('button', name='暂停动画', exact=True).click()
            first_guide.locator('summary').click()
            page.locator('#contactor').scroll_into_view_if_needed()
            page.screenshot(path=str(shots / 'hardware-desktop.png'))
            for scheme in ['default', 'slate']:
                page.evaluate('(s) => document.body.dataset.mdColorScheme=s', scheme)
                for width in [320, 390, 768, 1440]:
                    page.set_viewport_size({'width': width, 'height': 900})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (scheme, width)
            page.set_viewport_size({'width': 390, 'height': 844})
            page.locator('#cylinder').scroll_into_view_if_needed()
            page.screenshot(path=str(shots / 'hardware-mobile-dark.png'))
            full_photo = page.locator('#h08-pneumatic-cylinder .hardware-photo-open')
            full_photo.click()
            viewer = page.get_by_role('dialog', name='H08 · 装机气缸与位置开关', exact=True)
            expect(viewer).to_be_visible()
            expect(viewer.get_by_role('heading')).to_have_text('H08 · 装机气缸与位置开关')
            expect(viewer.locator('.hardware-credit a')).to_have_count(2)
            assert viewer.locator('img').get_attribute('alt')
            viewer.get_by_role('button', name='放大细节', exact=True).click()
            expect(viewer.get_by_role('button', name='适合窗口', exact=True)).to_have_attribute('aria-pressed', 'true')
            assert viewer.locator('.hardware-viewer-viewport').evaluate('e => e.scrollWidth > e.clientWidth')
            assert viewer.evaluate('e => e.scrollWidth <= e.clientWidth')
            page.screenshot(path=str(shots / 'hardware-viewer-mobile.png'))
            page.keyboard.press('Escape')
            expect(viewer).not_to_be_visible()
            expect(full_photo).to_be_focused()
            expect(page).to_have_url(base + '/atlas-hardware/')
            full_photo.click()
            expect(viewer.get_by_role('button', name='放大细节', exact=True)).to_have_attribute('aria-pressed', 'false')
            viewer.get_by_role('button', name='关闭大图', exact=True).click()
            expect(full_photo).to_be_focused()
            assert not errors, errors
            assert not missing, missing
            fallback = browser.new_context(java_script_enabled=False)
            static = fallback.new_page()
            static.goto(base + '/atlas-hardware/')
            expect(static.locator('.hardware-photo')).to_have_count(8)
            expect(static.get_by_role('heading', name='先分清安装与电气连接', exact=False)).to_be_visible()
            expect(static.locator('.hardware-credit a')).to_have_count(16)
            static.locator('.hardware-photo-open').first.click()
            expect(static).to_have_url(base + '/assets/hardware/h01-din-rail.jpg')
            for route, count in [('ch03', 4), ('ch10', 1), ('ch13', 2)]:
                page.goto(base + '/' + route + '/')
                expect(page.locator('.hardware-photo')).to_have_count(count)
                page.locator('.hardware-photo img').evaluate_all('''async images => {
                    await Promise.all(images.map(image => { image.loading = 'eager'; return image.decode(); }));
                }''')
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            assert not missing, missing
            assert not errors, errors
            fallback.close()
            browser.close()
            print('Hardware browser checks passed: photos, credits, every guided frame, positions, mobile/dark, full photos and no-JS fallback.')
    finally:
        server.shutdown()


if __name__ == '__main__':
    run()
