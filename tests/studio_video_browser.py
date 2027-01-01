"""Classroom video navigation, with external playback replaced by a local stub."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import expect, sync_playwright

from browser_support import launch_browser


def exercise_studio_video(page, *, responsive=True):
    # Test our player URL and lifecycle without contacting the video provider.
    def stub_player(route):
        route.fulfill(status=200, content_type='text/html', body='<title>Video test</title><body>PLC Studio video test</body>')

    page.route('https://player.bilibili.com/**', stub_player)
    dialog = page.locator('#video-dialog')
    episode = page.locator('#video-episode')
    player = page.locator('#video-player')
    source = page.locator('#video-source')
    rows = dialog.locator('.video-mapping-item')
    lesson = page.locator('#practice-example')
    original_lesson = lesson.input_value()
    viewport = page.viewport_size
    scan = page.locator('#scan')

    def choose(key):
        lesson.select_option(key)
        expect(scan).to_be_enabled()
        expect(lesson).to_have_value(key)

    def open_video():
        page.locator('#open-video').click()
        expect(dialog).to_be_visible()
        expect(page.frame_locator('#video-player').locator('body')).to_have_text('PLC Studio video test')

    try:
        # Direct, related, and program-structure recommendations.
        for key, recommended, label in (
            ('sequence', 'BV1ju4y1x7D9:5', '主题对应'),
            ('hold', 'BV1ju4y1x7D9:9', '相关示例'),
            ('ton', 'BV18LcFzKE6a:1', '相关示例'),
        ):
            choose(key)
            open_video()
            expect(episode).to_have_value(recommended)
            expect(page.locator('#video-tip')).to_contain_text(label)
            expect(rows).to_have_count(4)
            expect(rows.locator('.video-course-tag.current')).to_have_count(1)
            expect(rows.locator('[aria-pressed=true]')).to_have_count(1)
            dialog.get_by_role('button', name='关闭视频', exact=True).click()
            expect(player).to_have_attribute('src', 'about:blank')

        choose('sequence')
        before = page.locator('#source').input_value()
        inputs = page.locator('#inputs input').evaluate_all('(els)=>els.map(el=>[el.value,el.checked])')
        progress = page.locator('#practice-progress').text_content()
        open_video()
        dialog.locator('summary').click()
        expect(rows.first.locator('.video-course-line').first).to_contain_text('直接对应')
        expect(rows.first.locator('.video-course-tag.current')).to_contain_text('顺序')
        expect(rows.nth(1)).to_contain_text('通用工程步骤')
        watch = rows.nth(1).get_by_role('button', name='观看：第 4 集 · 下载程序（11:32）', exact=True)
        watch.focus()
        watch.press('Enter')
        expect(episode).to_have_value('BV1ju4y1x7D9:4')
        expect(rows.nth(1)).to_have_attribute('aria-current', 'true')
        expect(watch).to_be_focused()
        expect(watch).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#video-tip')).to_contain_text('无直接对应')
        expect(source).to_have_attribute('href', 'https://www.bilibili.com/video/BV1ju4y1x7D9/?p=4')
        expect(player).to_have_attribute('src', 'https://player.bilibili.com/player.html?isOutside=true&bvid=BV1ju4y1x7D9&p=4&autoplay=0')
        expect(page.frame_locator('#video-player').locator('body')).to_have_text('PLC Studio video test')
        # Selecting the active episode must not reload the player.
        player.evaluate("el=>{window.videoChanges=0;window.videoObserver=new MutationObserver(ms=>window.videoChanges+=ms.length);window.videoObserver.observe(el,{attributes:true,attributeFilter:['src']});}")
        watch.press('Space')
        assert page.evaluate('window.videoChanges') == 0
        page.evaluate('window.videoObserver.disconnect()')
        # The select follows the same navigation path and updates all rows.
        episode.select_option('BV18LcFzKE6a:1')
        expect(rows.last).to_have_attribute('aria-current', 'true')
        expect(rows.locator('[aria-pressed=true]')).to_have_count(1)
        expect(source).to_have_attribute('href', 'https://www.bilibili.com/video/BV18LcFzKE6a/?p=1')
        if responsive:
            page.set_viewport_size({'width': 320, 'height': 740})
        assert dialog.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        page.keyboard.press('Escape')
        expect(dialog).not_to_be_visible()
        expect(player).to_have_attribute('src', 'about:blank')
        expect(page.locator('#open-video')).to_be_focused()
        expect(lesson).to_have_value('sequence')
        assert page.locator('#source').input_value() == before
        assert page.locator('#inputs input').evaluate_all('(els)=>els.map(el=>[el.value,el.checked])') == inputs
        expect(page.locator('#practice-progress')).to_have_text(progress)
        # Reopening recommends for the current lesson again.
        open_video()
        expect(episode).to_have_value('BV1ju4y1x7D9:5')
        dialog.get_by_role('button', name='关闭视频', exact=True).click()
        expect(player).to_have_attribute('src', 'about:blank')
    finally:
        if dialog.is_visible():
            dialog.get_by_role('button', name='关闭视频', exact=True).click()
        if responsive and viewport:
            page.set_viewport_size(viewport)
        choose(original_lesson)
        page.unroute('https://player.bilibili.com/**', stub_player)


def run():
    root = Path(__file__).resolve().parents[1]
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root / 'site')))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = launch_browser(pw)
            page = browser.new_page(viewport={'width': 1440, 'height': 1100})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/assets/studio/index.html')
            expect(page.locator('#scan')).to_be_enabled()
            exercise_studio_video(page)
            assert not errors, errors
            browser.close()
            print('PASS: classroom video recommendations, navigation, focus, close and mobile layout')
    finally:
        server.shutdown()


if __name__ == '__main__':
    run()
