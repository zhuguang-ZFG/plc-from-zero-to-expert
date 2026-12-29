"""Local Chrome by default; pinned Playwright Chromium in CI."""
import os


def launch_browser(playwright):
    channel = os.environ.get('PLC_BROWSER_CHANNEL', 'chrome')
    options = {} if channel == 'chromium' else {'channel': channel}
    return playwright.chromium.launch(headless=True, **options)
