"""Optional: build first, then python tests/workbench_browser.py.
Requires Playwright and Chrome; --screenshots saves three previews under .tmp/.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from threading import Thread
from playwright.sync_api import sync_playwright, expect
from browser_support import launch_browser
from pulse_browser import check_pulse
from undo_browser import check_undo

ROOT = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def run():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT / "site")))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base = "http://127.0.0.1:" + str(server.server_port)
    try:
        with sync_playwright() as pw:
            browser = launch_browser(pw)
            page = browser.new_page(viewport={"width": 1280, "height": 1000})
            errors = []
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.goto(base + "/", wait_until="domcontentloaded")
            entry = page.locator('.home-actions a.home-button[href="workbench/"]')
            assert entry.get_attribute("href") == "workbench/"
            entry.click()
            lab = page.locator("[data-plc-lab]")
            expect(lab).to_have_attribute("data-ready", "true")
            start = page.locator('[data-lab-input="start"]')
            stop = page.locator('[data-lab-input="stop"]')
            next_step = page.locator("[data-lab-next]")
            output = page.locator('[data-lab-register="output"]')
            result = page.locator("[data-lab-result]")
            def steps(count=3):
                for _ in range(count):
                    next_step.click()
            check_undo(page)
            page.locator('[data-lab-challenge="hold"]').click()
            start.focus()
            page.keyboard.press("Space")
            expect(start).to_have_attribute("aria-pressed", "true")
            inspector = page.locator(".lab-inspector")
            expect(page.locator('[data-ladder="start"]')).not_to_have_class("ladder-contact is-active")
            steps(1)
            expect(page.locator('[data-ladder="start"]')).to_have_class("ladder-contact is-active")
            steps(1)
            expect(page.locator('[data-ladder="coil"]')).to_have_class("ladder-contact is-active")
            expect(page.locator("[data-lab-trace] .trace-signal")).to_have_count(5)
            expect(output).to_have_text("0")
            steps(1)
            expect(output).to_have_text("1")
            start.click()
            steps()
            expect(result).to_contain_text("完成。")
            stop.click()
            steps()
            expect(output).to_have_text("0")
            page.locator('[data-lab-challenge="priority"]').click()
            start.click()
            stop.click()
            steps()
            expect(result).to_contain_text("停止优先")
            page.locator('[data-lab-challenge="miss"]').click()
            steps(1)
            start.click()
            start.click()
            steps(2)
            expect(result).to_contain_text("脉冲被漏掉了")
            expect(page.locator("[data-lab-log] li")).to_have_count(3)
            page.locator("[data-lab-reset]").click()
            expect(result).to_have_text("")
            expect(output).to_have_text("0")
            start.click()
            steps()
            page.locator(".lab-scene").scroll_into_view_if_needed()
            expect(lab).to_have_attribute("data-running", "true")
            page.locator("[data-lab-motion]").check()
            expect(lab).to_have_attribute("data-running", "false")
            page.locator("[data-lab-motion]").uncheck()
            page.locator("h2", has_text="这个模型省略了什么").scroll_into_view_if_needed()
            expect(lab).to_have_attribute("data-running", "false")
            page.locator(".lab-scene").scroll_into_view_if_needed()
            expect(lab).to_have_attribute("data-running", "true")
            assert page.locator(".lab-phases").evaluate("el => getComputedStyle(el).display") == "grid"
            # Keep the sticky site header out of element previews.
            page.add_style_tag(content=".md-header { visibility: hidden !important; }")
            if "--screenshots" in sys.argv:
                lab.screenshot(path=str(ROOT / ".tmp/workbench-desktop.png"), animations="disabled")
            page.emulate_media(reduced_motion="reduce")
            expect(page.locator("[data-lab-motion]")).to_be_checked()
            expect(lab).to_have_attribute("data-running", "false")
            assert page.locator(".bench-roller").first.evaluate("el => getComputedStyle(el).animationName") == "none"
            page.set_viewport_size({"width": 390, "height": 844})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Page overflows narrow viewport"
            visual = page.locator(".lab-visual").first
            assert visual.evaluate("el => el.scrollWidth > el.clientWidth"), "Illustration should scroll on mobile"
            if "--screenshots" in sys.argv:
                lab.screenshot(path=str(ROOT / ".tmp/workbench-mobile.png"), animations="disabled")
            page.set_viewport_size({"width": 1280, "height": 1000})
            page.evaluate("document.body.setAttribute('data-md-color-scheme', 'slate')")
            if "--screenshots" in sys.argv:
                lab.screenshot(path=str(ROOT / ".tmp/workbench-dark.png"), animations="disabled")
            inspector.locator("summary").click()
            expect(page.locator(".lab-ladder")).to_be_visible()
            expect(page.locator(".lab-trace")).to_be_visible()
            if "--screenshots" in sys.argv:
                inspector.screenshot(path=str(ROOT / ".tmp/workbench-inspector.png"), animations="disabled")
            for _ in range(20):
                start.click()
            expect(page.locator("[data-lab-trace] text.bench-small")).to_have_count(16)
            page.locator("[data-lab-reset]").click()
            expect(page.locator("[data-lab-trace] text.bench-small")).to_have_count(1)
            # Real inline chapter SVGs must rewind/step without restarting on zoom.
            chapter = browser.new_page(viewport={"width": 1280, "height": 900})
            chapter.on("pageerror", lambda error: errors.append(str(error)))
            chapter.goto(base + "/ch02/", wait_until="domcontentloaded")
            controls = chapter.locator(".fig-motion-control").first
            svg = chapter.locator("figure.fig > svg").first
            controls.locator(".fig-rewind").click()
            assert abs(svg.evaluate("el => el.getCurrentTime()")) < 0.01
            expect(controls.locator(".fig-motion-toggle")).to_have_attribute("aria-pressed", "true")
            controls.locator(".fig-step").click()
            chapter.wait_for_function("el => Math.abs(el.getCurrentTime() - 0.5) < 0.02", arg=svg.element_handle())
            controls.locator(".fig-step").click()
            chapter.wait_for_function("el => Math.abs(el.getCurrentTime() - 1.0) < 0.02", arg=svg.element_handle())
            controls.locator(".fig-zoom-toggle").click()
            chapter.wait_for_function("el => Math.abs(el.getCurrentTime() - 1.0) < 0.02", arg=svg.element_handle())
            controls.locator(".fig-motion-toggle").click()
            expect(controls.locator(".fig-motion-toggle")).to_have_attribute("aria-pressed", "false")
            chapter.emulate_media(reduced_motion="reduce")
            expect(controls.locator(".fig-motion-toggle")).to_have_attribute("aria-pressed", "true")
            check_pulse(browser, base, "--screenshots" in sys.argv, errors)
            assert not errors, errors
            context = browser.new_context(java_script_enabled=False)
            fallback = context.new_page()
            fallback.goto(base + "/workbench/", wait_until="domcontentloaded")
            expect(fallback.locator("[data-lab-next]")).to_be_disabled()
            expect(fallback.locator("[data-lab-undo]")).to_be_disabled()
            expect(fallback.locator("[data-lab-feedback]")).to_contain_text("需要 JavaScript")
            expect(fallback.locator("h2", has_text="在纸上也能做")).to_be_visible()
            context.close()
            browser.close()
            print("Browser checks passed: undo snapshots, history bounds, challenge rollback, 3 challenges, ladder, bounded traces, scan timing, keyboard, reset, SVG rewind/step/zoom, motion, mobile, dark and no-JS fallback")
    finally:
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    run()
