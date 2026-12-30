"""Exercise equipment through the real UI on WASM and native WebView2."""
from pathlib import Path
from playwright.sync_api import expect


def exercise_equipment(page):
    scan = page.locator('#scan')

    def ready():
        expect(scan).to_be_enabled()

    def value(name):
        return page.locator('#variables tr').filter(
            has=page.locator('td:first-child', has_text=name)).first.locator('td').nth(2)

    def lesson(key):
        page.locator('#lesson').select_option(key)
        expect(page.locator('#plant')).to_have_value('conveyor' if key == 'sensors' else key)
        ready()

    def bit(name, state=True):
        page.get_by_role('checkbox', name=name, exact=True).set_checked(state)
        ready()

    def step(count=1):
        for _ in range(count):
            page.locator('#scan').click()
            ready()

    def run_until(name, expected):
        page.locator('#speed').select_option('20')
        page.locator('#run').click()
        try:
            expect(value(name)).to_have_text(expected, timeout=15000)
        except AssertionError:
            print('EQUIPMENT DEBUG:', page.locator('#diagnostic').inner_text(),
                  page.locator('#run').inner_text(), page.locator('#variables').inner_text(), flush=True)
            raise
        page.locator('#run').click()
        ready()

    lesson('servo')
    expect(page.locator('#motor-scene')).to_be_visible()
    expect(page.get_by_role('checkbox', name='xAxisReady', exact=True)).to_be_disabled()
    bit('xEnable')
    run_until('iActualPosition', '800')
    expect(value('xInPosition')).to_have_text('1')
    expect(page.locator('#equipment-chain')).to_contain_text('80.0 / 80.0 mm')
    page.get_by_role('spinbutton', name='iTarget', exact=True).fill('200')
    page.get_by_role('spinbutton', name='iTarget', exact=True).press('Tab')
    ready()
    run_until('iActualPosition', '200')
    latest_time = int(page.locator('#time').inner_text().split()[0])
    page.locator('#history').fill('0')
    page.locator('#history').dispatch_event('change')
    ready()
    assert int(page.locator('#time').inner_text().split()[0]) < latest_time
    position = int(value('iActualPosition').inner_text())
    assert abs(float(page.locator('#servo-carriage').get_attribute('x')) - (390 + position / 1000 * 170)) < 0.01

    lesson('stepper')
    bit('xEnable')
    step(4)
    bit('xPulse')
    step(2)
    expect(page.locator('#axis-position-label')).to_have_text('实际 1 / 命令 1 微步')
    bit('xPulse', False)
    step()
    page.locator('.lessons details > summary').click()
    page.locator('#jam').check()
    ready()
    bit('xPulse')
    step()
    expect(page.locator('#axis-position-label')).to_have_text('实际 1 / 命令 2 微步')
    expect(page.locator('#equipment-chain')).to_contain_text('丢失微步1')
    page.locator('#jam').uncheck()
    ready()
    step()
    expect(page.locator('#axis-position-label')).to_have_text('实际 1 / 命令 2 微步')

    lesson('arm')
    expect(page.locator('#arm-scene')).to_be_visible()
    bit('xEnable')
    bit('xCloseGrip')
    run_until('iActualJoint3', '650')
    expect(value('xGripperClosed')).to_have_text('1')
    expect(page.locator('#arm-links line')).to_have_count(6)
    expect(page.locator('#arm-tool-label')).to_contain_text('TCP X')
    page.get_by_role('spinbutton', name='iJ1', exact=True).fill('1801')
    page.get_by_role('spinbutton', name='iJ1', exact=True).press('Tab')
    ready()
    step(2)
    expect(value('xAxisFault')).to_have_text('1')
    expect(page.locator('#equipment-state')).to_contain_text('轴报警')
    folder = Path(__file__).resolve().parents[1] / '.tmp'
    page.locator('.plant-panel').screenshot(path=str(folder / 'equipment-arm.png'))

    lesson('sensors')
    expect(page.get_by_role('checkbox', name='xProximity', exact=True)).to_be_disabled()
    bit('xEnable')
    run_until('xPhotoBlocked', '1')
    expect(page.locator('#equipment-chain')).to_contain_text('光电几何遮挡')
    page.locator('.plant-panel').screenshot(path=str(folder / 'equipment-sensors.png'))
    # Original lessons are still available after the new equipment exercises.
    page.locator('#lesson').select_option('start')
    expect(page.locator('#source')).to_have_value(__import__('re').compile('PROGRAM StartStop'))
    ready()
