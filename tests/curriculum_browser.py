"""Real WASM auto-grading, learning path progress and graded exercise UI (shared by Studio browser/native checks)."""
import re
from pathlib import Path
from playwright.sync_api import expect

ROOT = Path(__file__).resolve().parents[1]


def exercise_curriculum(page, base, scan):
    page.goto(base)
    page.evaluate('localStorage.clear()')
    page.reload()
    expect(scan).to_be_enabled(timeout=20000)
    path = page.locator('.path-panel')
    expect(path).to_be_visible()
    expect(path.locator('.path-unit')).to_have_count(19)
    expect(path.locator('.path-level')).to_have_count(3)
    expect(page.locator('.path-badge')).to_have_text('0 / 19')

    # First graded exercise from the visible learning path.
    path.locator('.path-unit[data-unit="ex-basic-logic"]').click()
    expect(page.locator('.exercise-panel')).to_be_visible()
    expect(page.locator('#exercise-title')).to_have_text('基础逻辑：串并联与常闭')
    expect(page.locator('.task-panel')).to_be_hidden()
    expect(page.locator('#plant')).to_be_disabled()
    expect(page.locator('.exercise-cases li')).to_have_count(6)
    assert 'xLamp := xA OR xB;' in page.locator('#source').input_value()

    # Starter compiles but fails behavior checks with visible reasons.
    page.locator('#grade-run').click()
    expect(page.locator('#grade-result .grade-summary')).to_contain_text('未通过', timeout=20000)
    expect(scan).to_be_enabled(timeout=20000)
    expect(page.locator('.exercise-cases li.case-fail')).to_have_count(2)
    expect(page.locator('.exercise-cases li.case-fail').first).to_contain_text('实际')
    expect(page.locator('.path-badge')).to_have_text('0 / 19')

    # Grading restores a runnable session for manual steps.
    page.get_by_role('checkbox', name='xA', exact=True).check()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#scan').click()
    expect(page.locator('#variables tr').filter(has=page.locator('td:first-child', has_text='xLamp')).first.locator('td').nth(3)).to_have_text('1')

    # Reference solution passes; progress and next-unit action persist.
    page.locator('#grade-answer').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#grade-run').click()
    expect(page.locator('#grade-result .grade-summary')).to_contain_text('验收通过', timeout=20000)
    expect(scan).to_be_enabled(timeout=20000)
    expect(page.locator('#next-unit')).to_be_visible()
    expect(page.locator('#next-unit')).to_contain_text('继续下一关')
    expect(page.locator('.path-badge')).to_have_text('1 / 19')
    expect(page.locator('.path-unit[data-unit="ex-basic-logic"]')).to_have_class(re.compile(r'\bdone\b'))
    page.reload()
    expect(scan).to_be_enabled(timeout=20000)
    expect(page.locator('.path-badge')).to_have_text('1 / 19')
    expect(page.locator('.path-unit[data-unit="ex-basic-logic"]')).to_have_class(re.compile(r'\bdone\b'))

    # Drafts survive switching units; the plant is fixed per exercise.
    path.locator('.path-unit[data-unit="ex-start-hold"]').click()
    expect(page.locator('#exercise-title')).to_have_text('分级练习：启保停与停止优先')
    page.locator('#source').fill(page.locator('#source').input_value().replace('xMotor := xPermit AND (xStart OR xMotor);', 'xMotor := xPermit;'))
    path.locator('.path-unit[data-unit="lesson-start"]').click()
    expect(page.locator('.task-panel')).to_be_visible()
    expect(page.locator('.exercise-panel')).to_be_hidden()
    expect(page.locator('#plant')).to_be_enabled()
    path.locator('.path-unit[data-unit="ex-start-hold"]').click()
    expect(page.locator('#source')).to_have_value(re.compile(r'xMotor := xPermit;'))
    expect(page.locator('#plant')).to_be_disabled()

    # A broken program reports compile failure inside the exercise panel.
    page.locator('#source').fill('PROGRAM Broken q := TRUE; END_PROGRAM')
    page.locator('#grade-run').click()
    expect(page.locator('#grade-result .grade-summary')).to_contain_text('编译失败', timeout=20000)
    expect(page.locator('#diagnostic')).to_contain_text('E_NAME')
    expect(scan).to_be_disabled()
    page.locator('#grade-restart').click()
    expect(scan).to_be_enabled(timeout=20000)
    expect(page.locator('.exercise-cases li.case-fail')).to_have_count(0)
    expect(page.locator('#source')).to_have_value(re.compile(r'xMotor := xPermit AND \(xStart OR xMotor\);'))

    # Observation tasks mark their path unit done without an exam.
    path.locator('.path-unit[data-unit="lesson-start"]').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#reset').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.get_by_role('checkbox', name='xStart', exact=True).check()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#step').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#step').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#step').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.get_by_role('checkbox', name='xStart', exact=True).uncheck()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#scan').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.get_by_role('checkbox', name='xPermit', exact=True).uncheck()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#scan').click()
    expect(scan).to_be_enabled(timeout=20000)
    expect(page.locator('.task-list .complete')).to_have_count(4)
    expect(path.locator('.path-unit[data-unit="lesson-start"]')).to_have_class(re.compile(r'\bdone\b'))
    expect(page.locator('.path-badge')).to_have_text('2 / 19')

    # Reset clears both observation and graded progress.
    page.locator('.path-reset').click()
    expect(page.locator('.path-badge')).to_have_text('0 / 19')
    expect(page.locator('.task-list .complete')).to_have_count(0)

    # A timed exercise fails from its starter and shows per-case details.
    page.locator('.path-unit[data-unit="ex-timer-edge"]').click()
    expect(scan).to_be_enabled(timeout=20000)
    page.locator('#grade-run').click()
    expect(page.locator('#grade-result .grade-summary')).to_contain_text('未通过', timeout=20000)
    expect(scan).to_be_enabled(timeout=20000)
    expect(page.locator('.exercise-cases li.case-fail')).to_have_count(2)
    page.locator('.editor-panel').screenshot(path=str(ROOT / '.tmp/studio-curriculum.png'))
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    page.locator('.path-panel').scroll_into_view_if_needed()
    page.screenshot(path=str(ROOT / '.tmp/studio-curriculum-mobile.png'), full_page=True)
    page.set_viewport_size({'width': 1440, 'height': 1100})
