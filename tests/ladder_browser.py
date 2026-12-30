"""Build first; check ch08 guided ladders, source downloads and mobile layout."""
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
            page = browser.new_page(viewport={'width': 1440, 'height': 1050}, reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(base + '/ch08/', wait_until='networkidle')
            page.evaluate('document.fonts.ready')
            guided = page.locator('figure.fig').filter(has=page.locator('svg[data-step-count]'))
            expect(guided).to_have_count(5)
            shots = ROOT / '.tmp'
            shots.mkdir(exist_ok=True)
            for figure in guided.all():
                svg = figure.locator('svg')
                controls = figure.locator('xpath=preceding-sibling::*[1]')
                guide = figure.locator('xpath=following-sibling::*[1]')
                guide.locator('summary').click()
                count = int(svg.get_attribute('data-step-count'))
                expect(guide.get_by_role('button')).to_have_count(count)
                for index in range(count):
                    guide.get_by_role('button').nth(index).click()
                    expect(controls.locator('.fig-current-step')).to_contain_text(f'第 {index + 1} / {count} 步')
                    frame = svg.locator(f'g[data-step="{index}"]')
                    page.wait_for_function('e => getComputedStyle(e).opacity === "1"', arg=frame.element_handle())
                    expect(guide.get_by_role('button').nth(index)).to_have_attribute('aria-current', 'step')
                guide.get_by_role('button').first.click()
                expect(controls.get_by_role('button', name='上一步', exact=True)).to_be_disabled()
                controls.get_by_role('button', name='下一步', exact=True).click()
                expect(controls.locator('.fig-current-step')).to_contain_text(f'第 2 / {count} 步')
                controls.get_by_role('button', name='上一步', exact=True).click()
                expect(controls.locator('.fig-current-step')).to_contain_text(f'第 1 / {count} 步')
                # Every frame, including hidden ones, must stay inside its SVG canvas.
                outside = svg.evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                    const b=t.getBBox(), v=s.viewBox.baseVal;
                    return b.x < -1 || b.y < -1 || b.x+b.width > v.width+1 || b.y+b.height > v.height+1;
                }).map(t => t.textContent)''')
                assert not outside, outside
                title = svg.locator('title').text_content()
                for prefix, filename, selected in [('实物', 'lad-input-contact', 1), ('串联', 'lad-series-parallel', 2),
                                                   ('启保停', 'lad-start-stop', 3), ('普通线圈', 'lad-coil-memory', 2)]:
                    if title.startswith(prefix):
                        guide.get_by_role('button').nth(selected).click()
                        page.wait_for_timeout(50)
                        figure.screenshot(path=str(shots / (filename + '-desktop.png')),
                                          style='.md-header, .md-top { visibility: hidden !important; }')
            conveyor = page.locator('figure.fig').filter(has=page.locator('svg title', has_text='传送带 LAD'))
            expect(conveyor).to_have_count(1)
            outside = conveyor.locator('svg').evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                const b=t.getBBox(), v=s.viewBox.baseVal;
                return b.x<0 || b.x+b.width>v.width || b.y<0 || b.y+b.height>v.height;
            }).map(t=>t.textContent)''')
            assert not outside, outside
            conveyor.screenshot(path=str(shots / 'lad-conveyor-desktop.png'),
                                style='.md-header, .md-top { visibility: hidden !important; }')
            download = page.locator('a[href="../assets/examples/ladder/FB_Conveyor.st"]')
            expect(download).to_have_count(1)
            response = page.request.get(base + '/assets/examples/ladder/FB_Conveyor.st')
            assert response.ok and 'xResetAccepted' in response.text()
            for scheme in ('default', 'slate'):
                page.evaluate('(scheme) => document.body.dataset.mdColorScheme=scheme', scheme)
                for width in (320, 390, 768, 1280):
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (scheme, width)
            page.set_viewport_size({'width': 390, 'height': 844})
            target = guided.filter(has=page.locator('metadata[id$="scan-frames"]'))
            target.locator('xpath=preceding-sibling::*[1]').get_by_role('button', name='放大插图').click()
            assert target.evaluate('f => f.scrollWidth > f.clientWidth')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            target.screenshot(path=str(shots / 'lad-start-stop-mobile-dark.png'))
            fallback = browser.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844})
            static = fallback.new_page()
            static.goto(base + '/ch08/')
            expect(static.locator('svg[data-step-count]')).to_have_count(5)
            expect(static.locator('a[href="../assets/examples/ladder/FB_Conveyor.st"]')).to_be_visible()
            assert static.locator('svg[data-step-count="13"] [data-step="0"]').evaluate('e => getComputedStyle(e).opacity === "1"')
            fallback.close()
            page.set_viewport_size({'width': 1440, 'height': 1050})
            page.goto(base + '/ladder-cases/', wait_until='networkidle')
            page.evaluate('document.fonts.ready')
            figures = page.locator('figure.fig')
            expect(figures).to_have_count(8)
            for number, figure in enumerate(figures.all()):
                svg = figure.locator('svg')
                count = svg.get_attribute('data-step-count')
                if count:
                    guide = figure.locator('xpath=following-sibling::*[1]')
                    guide.locator('summary').click()
                    for index in range(int(count)):
                        guide.get_by_role('button').nth(index).click()
                        frame = svg.locator(f'g[data-step="{index}"]')
                        page.wait_for_function('e => getComputedStyle(e).opacity === "1"', arg=frame.element_handle())
                        expect(guide.get_by_role('button').nth(index)).to_have_attribute('aria-current', 'step')
                    guide.get_by_role('button').nth(int(count)//2).click()
                outside = svg.evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                    const b=t.getBBox(), v=s.viewBox.baseVal;
                    return b.x < -1 || b.y < -1 || b.x+b.width > v.width+1 || b.y+b.height > v.height+1;
                }).map(t => t.textContent)''')
                assert not outside, (number, outside)
                figure.screenshot(path=str(shots / f'lad-case-{number}-desktop.png'),
                                  style='.md-header, .md-top { visibility: hidden !important; }')
            for scheme in ('default', 'slate'):
                page.evaluate('(scheme) => document.body.dataset.mdColorScheme=scheme', scheme)
                for width in (320, 390, 768, 1280):
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (scheme, width)
            static = browser.new_context(java_script_enabled=False).new_page()
            static.goto(base + '/ladder-cases/')
            expect(static.locator('svg[data-step-count]')).to_have_count(7)
            expect(static.get_by_role('heading', name='7. 接回整机与验收', exact=False)).to_be_visible()
            static.context.close()
            page.set_viewport_size({'width': 1440, 'height': 1050})
            page.goto(base + '/ladder-diagnostics/', wait_until='networkidle')
            page.evaluate('document.fonts.ready')
            diagnostic_figures = page.locator('figure.fig')
            expect(diagnostic_figures).to_have_count(2)
            for number, figure in enumerate(diagnostic_figures.all()):
                svg = figure.locator('svg')
                count = int(svg.get_attribute('data-step-count'))
                assert count == (5, 6)[number]
                guide = figure.locator('xpath=following-sibling::*[1]')
                guide.locator('summary').click()
                for index in range(count):
                    guide.get_by_role('button').nth(index).click()
                    frame = svg.locator(f'g[data-step="{index}"]')
                    page.wait_for_function('e => getComputedStyle(e).opacity === "1"', arg=frame.element_handle())
                    expect(guide.get_by_role('button').nth(index)).to_have_attribute('aria-current', 'step')
                outside = svg.evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                    const b=t.getBBox(), v=s.viewBox.baseVal;
                    return b.x < -1 || b.y < -1 || b.x+b.width > v.width+1 || b.y+b.height > v.height+1;
                }).map(t => t.textContent)''')
                assert not outside, (number, outside)
                guide.get_by_role('button').nth(2 if number == 0 else 4).click()
                figure.screenshot(path=str(shots / f'lad-diagnostic-{number}-desktop.png'),
                                  style='.md-header, .md-top { visibility: hidden !important; }')
            for scheme in ('default', 'slate'):
                page.evaluate('(scheme) => document.body.dataset.mdColorScheme=scheme', scheme)
                for width in (320, 390, 768, 1280):
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), ('diagnosis', scheme, width)
            page.set_viewport_size({'width': 390, 'height': 844})
            figure = diagnostic_figures.nth(1)
            figure.locator('xpath=preceding-sibling::*[1]').get_by_role('button', name='放大插图').click()
            assert figure.evaluate('f => f.scrollWidth > f.clientWidth')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            figure.screenshot(path=str(shots / 'lad-diagnostic-mobile-dark.png'))
            response = page.request.get(base + '/assets/examples/ladder/diagnosis-worksheet.csv')
            assert response.ok and response.body().decode('utf-8-sig').count('\n') == 7
            static = browser.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844}).new_page()
            static.goto(base + '/ladder-diagnostics/')
            expect(static.locator('svg[data-step-count]')).to_have_count(2)
            expect(static.locator('a[href="../assets/examples/ladder/diagnosis-worksheet.csv"]')).to_be_visible()
            answers = static.locator('details.question').filter(has_text='参考答案')
            expect(answers).to_have_count(2)
            for answer in answers.all():
                answer.locator('summary').click()
                expect(answer.locator('p').last).to_be_visible()
            assert static.locator('svg[data-step-count="5"] [data-step="0"]').evaluate('e => getComputedStyle(e).opacity === "1"')
            static.context.close()
            page.set_viewport_size({'width': 1440, 'height': 1050})
            page.goto(base + '/ladder-sequence/', wait_until='networkidle')
            page.evaluate('document.fonts.ready')
            sequence_figures = page.locator('figure.fig')
            expect(sequence_figures).to_have_count(2)
            for number, figure in enumerate(sequence_figures.all()):
                svg = figure.locator('svg')
                expect(svg).to_have_attribute('data-step-count', '11')
                guide = figure.locator('xpath=following-sibling::*[1]')
                guide.locator('summary').click()
                expect(guide.get_by_role('button')).to_have_count(11)
                for index in range(11):
                    guide.get_by_role('button').nth(index).click()
                    frame = svg.locator(f'g[data-step="{index}"]')
                    page.wait_for_function('e => getComputedStyle(e).opacity === "1"', arg=frame.element_handle())
                    expect(guide.get_by_role('button').nth(index)).to_have_attribute('aria-current', 'step')
                outside = svg.evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                    const b=t.getBBox(), v=s.viewBox.baseVal;
                    return b.x < -1 || b.y < -1 || b.x+b.width > v.width+1 || b.y+b.height > v.height+1;
                }).map(t => t.textContent)''')
                assert not outside, ('sequence', number, outside)
                cramped = svg.evaluate('''s => [...s.querySelectorAll('[data-move-box]')].flatMap(g => {
                    const r=g.querySelector('rect').getBBox();
                    return [...g.querySelectorAll('text')].filter(t => {
                        const b=t.getBBox();
                        return b.x < r.x+2 || b.x+b.width > r.x+r.width-2 || b.y < r.y || b.y+b.height > r.y+r.height;
                    }).map(t => t.textContent);
                })''')
                assert not cramped, cramped
                guide.get_by_role('button').nth(2 if number == 0 else 7).click()
                figure.screenshot(path=str(shots / f'lad-sequence-{number}-desktop.png'),
                                  style='.md-header, .md-top { visibility: hidden !important; }')
            for scheme in ('default', 'slate'):
                page.evaluate('(scheme) => document.body.dataset.mdColorScheme=scheme', scheme)
                for width in (320, 390, 768, 1280):
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), ('sequence', scheme, width)
            page.set_viewport_size({'width': 390, 'height': 844})
            figure = sequence_figures.nth(1)
            figure.locator('xpath=preceding-sibling::*[1]').get_by_role('button', name='放大插图').click()
            assert figure.evaluate('f => f.scrollWidth > f.clientWidth')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            figure.screenshot(path=str(shots / 'lad-sequence-mobile-dark.png'))
            response = page.request.get(base + '/assets/examples/ladder/sequence-worksheet.csv')
            assert response.ok and response.body().decode('utf-8-sig').count('\n') == 23
            response = page.request.get(base + '/assets/examples/ladder/FB_SequenceLesson.st')
            assert response.ok
            expected_source = ' '.join(response.text().split())
            assert sum(' '.join(code.split()) == expected_source for code in page.locator('pre > code').all_text_contents()) == 1
            static = browser.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844}).new_page()
            static.goto(base + '/ladder-sequence/')
            expect(static.locator('svg[data-step-count="11"]')).to_have_count(2)
            expect(static.locator('a[href="../assets/examples/ladder/sequence-worksheet.csv"]')).to_be_visible()
            expect(static.locator('a[href="../assets/examples/ladder/FB_SequenceLesson.st"]')).to_be_visible()
            expect(static.locator('table').filter(has=static.get_by_role('columnheader', name='网络后')).locator('tbody tr')).to_have_count(22)
            answer = static.locator('details.question').filter(has_text='参考答案：每题说出决定性网络')
            answer.locator('summary').click()
            expect(answer.locator('p').last).to_be_visible()
            static.context.close()
            page.set_viewport_size({'width': 1440, 'height': 1050})
            page.goto(base + '/ch11/', wait_until='networkidle')
            page.evaluate('document.fonts.ready')
            for number, (title, count, selected) in enumerate([
                    ('使能放在边沿前面', 4, 3), ('计一件之前', 18, 11)]):
                figure = page.locator('figure.fig').filter(has=page.locator('svg title', has_text=title))
                expect(figure).to_have_count(1)
                svg = figure.locator('svg')
                expect(svg).to_have_attribute('data-step-count', str(count))
                guide = figure.locator('xpath=following-sibling::*[1]')
                guide.locator('summary').click()
                expect(guide.get_by_role('button')).to_have_count(count)
                for index in range(count):
                    guide.get_by_role('button').nth(index).click()
                    frame = svg.locator(f'g[data-step="{index}"]')
                    page.wait_for_function('e => getComputedStyle(e).opacity === "1"', arg=frame.element_handle())
                    expect(guide.get_by_role('button').nth(index)).to_have_attribute('aria-current', 'step')
                outside = svg.evaluate('''s => [...s.querySelectorAll('text')].filter(t => {
                    const b=t.getBBox(), v=s.viewBox.baseVal;
                    return b.x < -1 || b.y < -1 || b.x+b.width > v.width+1 || b.y+b.height > v.height+1;
                }).map(t => t.textContent)''')
                assert not outside, ('count', number, outside)
                guide.get_by_role('button').nth(selected).click()
                figure.screenshot(path=str(shots / f'lad-qualified-count-{number}-desktop.png'),
                                  style='.md-header, .md-top { visibility: hidden !important; }')
            response = page.request.get(base + '/assets/examples/ladder/FB_QualifiedBatch.st')
            assert response.ok
            expected_source = ' '.join(response.text().split())
            assert sum(' '.join(code.split()) == expected_source for code in page.locator('pre > code').all_text_contents()) == 1
            response = page.request.get(base + '/assets/examples/ladder/qualified-count-worksheet.csv')
            assert response.ok and response.body().decode('utf-8-sig').count('\n') == 19
            for scheme in ('default', 'slate'):
                page.evaluate('(scheme) => document.body.dataset.mdColorScheme=scheme', scheme)
                for width in (320, 390, 768, 1280):
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), ('count', scheme, width)
            static = browser.new_context(java_script_enabled=False, viewport={'width': 390, 'height': 844}).new_page()
            static.goto(base + '/ch11/')
            expect(static.locator('svg[data-step-count="18"]')).to_have_count(1)
            expect(static.locator('a[href="../assets/examples/ladder/FB_QualifiedBatch.st"]')).to_be_visible()
            expect(static.locator('a[href="../assets/examples/ladder/qualified-count-worksheet.csv"]')).to_be_visible()
            answer = static.locator('details.question').filter(has_text='参考答案与恢复条件')
            answer.locator('summary').click()
            expect(answer.locator('p').last).to_be_visible()
            static.context.close()
            for chapter, names in [('ch10', ['wash/E_WashState.st', 'wash/FB_WashStation.st']),
                                   ('ch15', ['assembly/StationTypes.st', 'assembly/FB_Clamp.st',
                                             'assembly/FB_Station.st', 'assembly/FB_AlarmSummary.st',
                                             'assembly/PRG_AssemblyDemo.st'])]:
                page.goto(base + '/' + chapter + '/', wait_until='networkidle')
                for name in names:
                    response = page.request.get(base + '/assets/examples/' + name)
                    assert response.ok, name
                    expect(page.locator('a[href="../assets/examples/' + name + '"]')).to_have_count(1)
                    expected_source = ' '.join(response.text().split())
                    displayed = page.locator('pre > code').all_text_contents()
                    assert sum(' '.join(code.split()) == expected_source for code in displayed) == 1, name
                for width in (320, 390, 768, 1280):
                    page.set_viewport_size({'width': width, 'height': 844})
                    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (chapter, width)
            assert not errors, errors
            browser.close()
            print('Ladder browser checks passed: ch08, eight cases, diagnosis, sequence and qualified counting; every frame, bounds, downloads, themes, mobile zoom and no-JS.')
    finally:
        server.shutdown()


if __name__ == '__main__':
    run()
