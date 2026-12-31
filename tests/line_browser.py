"""Check the integrated offline line without navigating away from Studio."""
from playwright.sync_api import expect


def exercise_line(page):
    page.locator('#open-line').click()
    lab = page.frame_locator('#line-dialog iframe')
    lab.locator('#fast').click()
    assert int(lab.locator('#count').inner_text()) >= 2
    lab.locator('#mode').select_option('TCP')
    lab.locator('#command').fill('65')
    lab.locator('#send').click()
    lab.locator('#one').click()
    lab.locator('#one').click()
    lab.locator('#tag').select_option(index=1)
    expect(lab.locator('#display')).to_contain_text('650')
    expect(lab.locator('#format')).to_contain_text('MBAP')
    lab.locator('#fault').select_option('late')
    lab.locator('#one').click()
    expect(lab.locator('#frames')).to_contain_text('迟到')
    expect(lab.locator('#display')).to_contain_text('无效')
    expect(lab.locator('#send')).to_be_disabled()
    lab.locator('#fault').select_option('none')
    lab.locator('#one').click()
    lab.locator('#command').fill('60')
    lab.locator('#send').click()
    lab.locator('#grade').click()
    expect(lab.locator('#result')).to_contain_text('8 / 8', timeout=60000)
    lab.locator('#challenge').click()
    lab.locator('#submit').click()
    expect(lab.locator('#result')).to_contain_text('证据')
    original = page.viewport_size
    page.set_viewport_size({'width': 320, 'height': 700})
    assert lab.locator('body').evaluate('b => b.scrollWidth <= innerWidth')
    # Wide glyphs can make the 32-character ST inputs wider than the mobile grid.
    lab.locator('body').evaluate("b => b.style.setProperty('--font-sans', 'monospace')")
    for selector in ('#feed', '#pack'):
        assert lab.locator(selector).evaluate('e => e.offsetWidth <= e.parentElement.clientWidth')
    assert lab.locator('body').evaluate('b => b.scrollWidth <= innerWidth')
    lab.locator('body').evaluate("b => b.style.removeProperty('--font-sans')")
    page.set_viewport_size(original)
    page.locator('#line-dialog button').click()
    expect(page.locator('#scan')).to_be_enabled()
