"""Local Chrome by default; pinned Playwright Chromium in CI."""
import os


def launch_browser(playwright):
    channel = os.environ.get('PLC_BROWSER_CHANNEL', 'chrome')
    options = {} if channel == 'chromium' else {'channel': channel}
    if os.environ.get('PLC_ARM_RENDERER') == 'webgl':
        options['args'] = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    elif os.environ.get('PLC_ARM_RENDERER') == 'svg':
        options['args'] = ['--disable-webgl']
    return playwright.chromium.launch(headless=True, **options)
