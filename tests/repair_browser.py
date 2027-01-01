"""Run the ladder repair workflow against the browser or desktop kernel."""
from playwright.sync_api import expect


def classroom_state(page):
    return page.evaluate("""() => ({
        inputs: [...document.querySelectorAll('#inputs input')].map(input =>
            [input.getAttribute('aria-label'), input.type === 'checkbox' ? input.checked : input.value]),
        variables: document.getElementById('variables').textContent,
        history: [document.getElementById('history').value, document.getElementById('history').max],
        stats: document.getElementById('scan-stats').textContent,
        instruction: document.getElementById('source-location').textContent,
        waves: document.getElementById('waves').innerHTML
    })""")


def exercise_repair_resume(page):
    runtime = classroom_state(page)
    progress = page.locator('#practice-progress').text_content()
    page.locator('#open-repairs').click()
    page.locator('#repair-picker').get_by_role('button', name='CTU 复位与虚假上升沿').click()
    page.locator('#compile').click()
    expect(page.locator('#scan')).to_be_enabled()
    page.locator('#inputs').get_by_role('checkbox', name='xPulse', exact=True).check()
    expect(page.locator('#scan')).to_be_enabled()
    page.locator('#scan').click()
    expect(page.locator('#workbench')).to_be_enabled()
    page.locator('#workbench').click()
    page.locator('#repair-exit').get_by_role('button', name='返回课堂').click()
    expect(page.locator('body.repair-mode')).to_have_count(0)
    expect(page.locator('#scan')).to_be_enabled()
    expect(page.locator('#practice-progress')).to_have_text(progress)
    restored = classroom_state(page)
    assert restored == runtime, {key: (runtime[key], restored[key]) for key in runtime if runtime[key] != restored[key]}


def exercise_repair_abandon(page):
    page.locator('#save').click()
    project = page.evaluate("localStorage.getItem('plc-studio-v1')")
    page.locator('#open-repairs').click()
    page.locator('#repair-picker').get_by_role('button', name='CTU 复位与虚假上升沿').click()
    expect(page.locator('#import')).to_be_enabled()
    page.locator('#import').set_input_files({
        'name': 'classroom.json', 'mimeType': 'application/json', 'buffer': project.encode('utf-8')
    })
    expect(page.locator('#storage')).to_have_text('工程已导入；仿真从初始状态开始。')
    expect(page.locator('#scan')).to_be_enabled()
    expect(page.locator('#workbench')).to_have_text('高级仿真')
    expect(page.locator('#practice-example')).to_have_value('series')
    # A stale suspended session would reject the next repair entry.
    exercise_repair_resume(page)


def exercise_repair(page):
    example = page.locator('#practice-example')
    previous = example.input_value()
    progress = page.locator('#practice-progress').text_content()
    runtime = classroom_state(page)
    page.locator('#open-repairs').click()
    picker = page.locator('#repair-picker')
    expect(picker.locator('#repair-choices button')).to_have_count(5)
    picker.get_by_role('button', name='CTU 复位与虚假上升沿').click()
    repair = page.locator('.repair-panel')
    expect(repair).to_have_attribute('open', '')
    expect(page.locator('#source')).to_be_hidden()
    expect(page.locator('.monitor')).to_be_hidden()
    expect(page.locator('.scene-frame')).to_be_hidden()
    page.locator('#compile').click()
    scan = page.locator('#scan')
    expect(scan).to_be_enabled()
    for name in ('xPulse', 'xReset'):
        page.locator('#inputs').get_by_role('checkbox', name=name, exact=True).check()
        expect(scan).to_be_enabled()
    scan.click()
    expect(page.locator('#practice-outputs')).to_contain_text('iCount 0')
    expect(scan).to_be_enabled()
    page.locator('#inputs').get_by_role('checkbox', name='xReset', exact=True).uncheck()
    expect(scan).to_be_enabled()
    scan.click()
    expect(page.locator('#practice-outputs')).to_contain_text('iCount 1')
    repair.get_by_role('button', name='预测 1', exact=True).click()
    expect(repair).to_contain_text('预测正确')
    check = repair.get_by_role('button', name='验收当前梯形图')
    check.click()
    expect(page.locator('#grade-result')).to_contain_text('未通过')
    expect(page.locator('.case-fail')).to_contain_text('第 1 拍首次不符')
    page.locator('.ld-contact').filter(has=page.get_by_role('textbox', name='N1 支路1 触点2', exact=True)).get_by_role('button', name='×').click()
    check.click()
    expect(page.locator('#grade-result')).to_contain_text('6 / 6')
    expect(page.locator('#workbench')).to_be_enabled()
    page.locator('#workbench').click()
    exit_dialog = page.locator('#repair-exit')
    exit_dialog.get_by_role('button', name='继续排错').click()
    expect(page.locator('#grade-result')).to_contain_text('6 / 6')
    page.locator('#workbench').click()
    exit_dialog.get_by_role('button', name='返回课堂').click()
    expect(page.locator('body.repair-mode')).to_have_count(0)
    expect(page.locator('#scan')).to_be_enabled()
    expect(example).to_have_value(previous)
    expect(page.locator('#practice-progress')).to_have_text(progress)
    assert classroom_state(page) == runtime, 'Returning from repair must resume the classroom runtime'

    page.locator('#open-repairs').click()
    picker.get_by_role('button', name='顺序控制 · 同一扫描跳步').click()
    repair.get_by_role('button', name='预测 1', exact=True).click()
    expect(repair).to_contain_text('预测正确')
    page.locator('#compile').click()
    for name in ('xStart', 'xArrived'):
        expect(scan).to_be_enabled()
        page.locator('#inputs').get_by_role('checkbox', name=name, exact=True).check()
    expect(scan).to_be_enabled()
    scan.click()
    outputs = page.locator('#practice-outputs')
    expect(outputs).to_contain_text('xFeed 0')
    expect(outputs).to_contain_text('xProcess 1')
    check.click()
    expect(page.locator('#grade-result')).to_contain_text('未通过')
    expect(page.locator('.case-fail')).to_contain_text('第 1 拍首次不符')
    contact = page.get_by_role('textbox', name='N3 支路2 触点2', exact=True)
    contact.fill('xWasFeed')
    check.click()
    expect(page.locator('#grade-result')).to_contain_text('5 / 5')
    expect(page.locator('.case-fail')).to_have_count(0)
    saved = page.evaluate("JSON.parse(localStorage.getItem('plc-studio-path-v1')).completed['ex-sequence-scan']")
    assert saved['cases'] == 5
    page.locator('#workbench').click()
    exit_dialog.get_by_role('button', name='返回课堂').click()
    expect(page.locator('body.repair-mode')).to_have_count(0)
    expect(scan).to_be_enabled()
    expect(example).to_have_value(previous)
    expect(page.locator('#practice-progress')).to_have_text(progress)
    assert classroom_state(page) == runtime, 'Repeated repairs must preserve the same classroom runtime'


def exercise_repair_draft(page):
    example = page.locator('#practice-example')
    previous = example.input_value()
    edit = page.locator('#edit-rung')
    scan = page.locator('#scan')
    edit.click()
    field = page.get_by_role('textbox', name='N1 支路1 触点1', exact=True)
    original = field.input_value()
    for draft in ('xDraftContact', ''):
        field.fill(draft)
        field.press('Tab')
        expect(scan).to_be_disabled()
    page.locator('#open-repairs').click()
    page.locator('#repair-picker').get_by_role('button', name='CTU 复位与虚假上升沿').click()
    undo = page.get_by_role('button', name='撤销', exact=True)
    redo = page.get_by_role('button', name='重做', exact=True)
    expect(undo).to_be_disabled()
    expect(redo).to_be_disabled()
    page.locator('#workbench').click()
    page.locator('#repair-exit').get_by_role('button', name='返回课堂').click()
    expect(page.locator('body.repair-mode')).to_have_count(0)
    expect(edit).to_have_attribute('aria-pressed', 'true')
    expect(field).to_have_value('')
    expect(scan).to_be_disabled()
    undo.click()
    expect(field).to_have_value('xDraftContact')
    redo.click()
    expect(field).to_have_value('')
    undo.click()
    undo.click()
    expect(field).to_have_value(original)
    page.locator('#compile').click()
    expect(scan).to_be_enabled()
    expect(example).to_have_value(previous)
    edit.click()
