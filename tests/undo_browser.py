"""Undo checks for the scan workbench, exercised by workbench_browser.py."""
from playwright.sync_api import expect


def check_undo(page):
    lab = page.locator("[data-plc-lab]")
    undo = lab.locator("[data-lab-undo]")
    next_step = lab.locator("[data-lab-next]")
    start = lab.locator('[data-lab-input="start"]')
    stop = lab.locator('[data-lab-input="stop"]')
    reset = lab.locator("[data-lab-reset]")
    result = lab.locator("[data-lab-result]")

    def snapshot():
        return lab.evaluate("""el => ({
            inputs: [...el.querySelectorAll('[data-lab-input]')].map(n => n.getAttribute('aria-pressed')),
            registers: [...el.querySelectorAll('[data-lab-register]')].map(n => n.textContent),
            phase: el.querySelector('[aria-current="step"]').dataset.labPhase,
            cycle: el.querySelector('[data-lab-cycle]').textContent,
            ladder: [...el.querySelectorAll('[data-ladder]')].map(n => n.getAttribute('class')),
            trace: el.querySelector('[data-lab-trace]').innerHTML,
            log: el.querySelector('[data-lab-log]').innerHTML,
            feedback: el.querySelector('[data-lab-feedback]').textContent,
            result: el.querySelector('[data-lab-result]').textContent,
            machine: el.querySelector('[data-lab-machine]').textContent
        })""")

    # Every scan stage and switch restores all observable teaching state.
    expect(undo).to_be_disabled()
    snapshots = []
    for button in [start, next_step, next_step, next_step, start, stop]:
        snapshots.append(snapshot())
        button.click()
    for before in reversed(snapshots):
        undo.click()
        assert snapshot() == before
    expect(undo).to_be_disabled()

    # A completed challenge becomes unfinished, then can be completed again.
    lab.locator('[data-lab-challenge="priority"]').click()
    start.click()
    stop.click()
    next_step.click()
    next_step.click()
    before = snapshot()
    next_step.click()
    expect(result).to_contain_text("停止优先")
    undo.focus()
    page.keyboard.press("Enter")
    assert snapshot() == before
    expect(result).to_have_text("")
    next_step.click()
    expect(result).to_contain_text("停止优先")

    # Undoing a pulse edge must remove its evidence from challenge scoring.
    lab.locator('[data-lab-challenge="miss"]').click()
    expect(undo).to_be_disabled()
    next_step.click()
    start.click()
    undo.click()
    start.click()
    next_step.click()
    next_step.click()
    expect(result).to_have_text("")
    reset.click()
    next_step.click()
    start.click()
    start.click()
    undo.click()
    next_step.click()
    next_step.click()
    expect(result).to_have_text("")

    # Snapshot restoration also works after visible logs and traces truncate.
    reset.click()
    for _ in range(20):
        next_step.click()
    before = snapshot()
    next_step.click()
    undo.click()
    assert snapshot() == before

    # History is bounded; exhausting it leaves the oldest retained state.
    reset.click()
    for _ in range(70):
        start.click()
    expect(lab.locator("[data-lab-undo-state]")).to_have_text("还能退回 64 步")
    for _ in range(64):
        undo.click()
    expect(undo).to_be_disabled()
    expect(start).to_have_attribute("aria-pressed", "false")
    expect(lab.locator("[data-lab-trace] text.bench-small")).to_have_count(7)
    start.click()
    expect(undo).to_be_enabled()
    reset.click()
    expect(undo).to_be_disabled()
