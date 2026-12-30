"""Actual WASM compilation, scan images, plants, persistence and responsive UI."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json
from playwright.sync_api import sync_playwright, expect
from browser_support import launch_browser

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run():
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(ROOT / 'site')))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = launch_browser(pw)
            page = browser.new_page(viewport={'width':1440,'height':1100}, reduced_motion='reduce')
            errors=[]
            def page_error(error):
                errors.append(str(error))
                print('PAGE ERROR:', error, flush=True)
            page.on('pageerror', page_error)
            base=f'http://127.0.0.1:{server.server_port}/assets/studio/index.html'
            page.goto(base)
            scan=page.locator('#scan')
            expect(scan).to_be_enabled()

            def click_ready(selector):
                page.locator(selector).click()
                expect(scan).to_be_enabled()

            def value(name, column=2):
                return page.locator('#variables tr').filter(has=page.locator('td:first-child',has_text=name)).first.locator('td').nth(column)

            page.get_by_role('checkbox',name='xStart',exact=True).focus()
            page.keyboard.press('Space')
            expect(scan).to_be_enabled()
            expect(page.get_by_role('checkbox',name='xStart',exact=True)).to_be_focused()
            expect(value('xStart',1)).to_have_text('1')
            expect(value('xStart')).to_have_text('0')
            click_ready('#step')
            expect(value('xStart')).to_have_text('1')
            click_ready('#step')
            expect(value('xMotor')).to_have_text('1')
            expect(value('xMotor',3)).to_have_text('0')
            click_ready('#step')
            expect(value('xMotor',3)).to_have_text('1')
            page.get_by_role('checkbox',name='xStart',exact=True).uncheck()
            expect(scan).to_be_enabled()
            click_ready('#scan')
            expect(value('xMotor',3)).to_have_text('1')
            click_ready('#scan');click_ready('#scan')
            expect(page.locator('#feedback-led')).to_have_css('fill','rgb(87, 219, 178)')
            page.get_by_role('checkbox',name='xPermit',exact=True).uncheck()
            expect(scan).to_be_enabled();click_ready('#scan')
            expect(value('xMotor',3)).to_have_text('0')
            assert page.locator('.task-list .complete').count()>=3

            original=page.locator('#source').input_value()
            page.locator('#source').fill('PROGRAM Broken q := TRUE; END_PROGRAM')
            expect(scan).to_be_disabled();page.locator('#compile').click()
            expect(page.locator('#diagnostic')).to_contain_text('E_NAME')
            expect(scan).to_be_disabled()
            page.locator('#source').fill(original.replace('xPermit AND (xStart OR xMotor)','TRUE'))
            page.locator('#compile').click();expect(scan).to_be_enabled();click_ready('#scan')
            expect(value('xMotor',3)).to_have_text('1')
            page.locator('#save').click();page.reload();expect(scan).to_be_enabled()
            assert 'xMotor := TRUE' in page.locator('#source').input_value()
            with page.expect_download() as info:
                page.locator('#export').click()
            assert info.value.suggested_filename=='plc-studio.json'
            exported=Path(info.value.path()).read_bytes()
            data=json.loads(exported)
            assert data['format']=='plc-studio' and data['version']==1 and 'ladder' in data
            page.locator('#source').fill('PROGRAM Empty END_PROGRAM')
            page.locator('#import').set_input_files({'name':'restored.json','mimeType':'application/json','buffer':exported})
            expect(scan).to_be_enabled()
            assert 'xMotor := TRUE' in page.locator('#source').input_value()
            with page.expect_download() as info:
                page.locator('#report').click()
            assert info.value.suggested_filename=='plc-experiment.json'
            with page.expect_download() as info:
                page.locator('#csv').click()
            assert 'xMotor@terminal' in Path(info.value.path()).read_text(encoding='utf-8')
            click_ready('#scan');click_ready('#scan')
            page.locator('#history').fill('1');page.locator('#history').dispatch_event('change');expect(scan).to_be_enabled()
            expect(page.locator('#time')).to_contain_text('0')

            page.goto(base+'?lesson=count');expect(scan).to_be_enabled()
            assert 'FUNCTION_BLOCK FB_QualifiedBatch' in page.locator('#source').input_value()
            page.get_by_role('checkbox',name='xEnable',exact=True).check();expect(scan).to_be_enabled()
            for _ in range(3):click_ready('#scan')
            page.get_by_role('checkbox',name='xPhotoBlocked',exact=True).check();expect(scan).to_be_enabled()
            for _ in range(3):click_ready('#scan')
            expect(value('iCount')).to_have_text('1')

            page.goto(base+'?lesson=cylinder');expect(scan).to_be_enabled()
            page.get_by_role('checkbox',name='xStart',exact=True).check();expect(scan).to_be_enabled()
            click_ready('#scan');expect(value('iStep')).to_have_text('10')
            page.locator('#speed').select_option('20');page.locator('#run').click()
            expect(value('iStep')).to_have_text('0',timeout=15000)
            page.locator('#run').click();expect(scan).to_be_enabled()
            expect(value('xFault')).to_have_text('0')
            click_ready('#reset')
            page.get_by_role('checkbox',name='xStart',exact=True).check();expect(scan).to_be_enabled()
            click_ready('#scan')
            page.get_by_text('设备参数与故障',exact=True).click()
            page.locator('#jam').check();expect(scan).to_be_enabled()
            page.locator('#run').click()
            expect(value('xFault')).to_have_text('1',timeout=15000)
            page.locator('#run').click();expect(scan).to_be_enabled()

            page.goto(base+'?lesson=start');expect(scan).to_be_enabled()
            page.locator('.ld > summary').click()
            ld=page.locator('.ld')
            ld.get_by_role('button',name='+ 网络',exact=True).click()
            expect(ld.locator('.ld-network')).to_have_count(2)
            ld.get_by_role('button',name='撤销',exact=True).click()
            expect(ld.locator('.ld-network')).to_have_count(1)
            ld.get_by_role('button',name='重做',exact=True).click()
            expect(ld.locator('.ld-network')).to_have_count(2)
            ld.get_by_role('button',name='撤销',exact=True).click()
            ld.get_by_role('button',name='生成 ST',exact=True).click()
            expect(scan).to_be_disabled()
            expect(page.locator('#network-step')).to_be_disabled()
            expect(ld.locator('.ld-status')).to_contain_text('待生成 ST 并编译绑定')
            page.locator('#compile').click();expect(scan).to_be_enabled()
            expect(page.locator('#network-step')).to_be_enabled()
            page.get_by_role('checkbox',name='xPermit',exact=True).check();expect(scan).to_be_enabled()
            page.get_by_role('checkbox',name='xStart',exact=True).check();expect(scan).to_be_enabled()
            page.locator('#network-step').focus();page.keyboard.press('Enter');expect(scan).to_be_enabled()
            expect(ld.locator('.ld-status')).to_contain_text('本扫描尚未执行')
            click_ready('#network-step')
            expect(ld.locator('.ld-network.current')).to_have_count(1)
            expect(value('xMotor')).to_have_text('1')
            expect(value('xMotor',3)).to_have_text('0')
            expect(ld.locator('.ld-status')).to_contain_text('xMotor：0 → 1')
            expect(ld.locator('svg')).to_contain_text('读 0 / 断开')
            ld.locator('.ld-inspector > summary').click()
            inspector=ld.locator('.ld-inspector')
            picker=ld.get_by_role('combobox',name='N1 详解触点',exact=True)
            picker.focus();page.keyboard.press('End');page.keyboard.press('Enter')
            expect(picker).to_have_value('1:1')
            expect(picker).to_be_focused()
            expect(inspector).to_contain_text('xMotor = 0')
            expect(inspector).to_contain_text('至少一条支路导通')
            expect(inspector).to_contain_text('xMotor 从 0 变为 1')
            selected=ld.locator('.ld-diagram-contact[aria-pressed=true]')
            expect(selected).to_have_attribute('data-contact','1:1')
            expect(ld.locator('.ld-diagram-contact')).to_have_count(4)
            # SVG selection opens the explanation and survives repaint without losing focus.
            selected_scan=ld.locator('.ld-status').inner_text()
            inspector.locator('summary').click()
            expect(selected).to_have_count(0)
            diagram_contact=ld.locator('.ld-diagram-contact[data-contact="0:1"]')
            diagram_contact.click()
            expect(inspector).to_have_attribute('open','')
            expect(picker).to_have_value('0:1')
            expect(diagram_contact).to_be_focused()
            expect(inspector).to_contain_text('xStart = 1')
            page.keyboard.press('End')
            expect(picker).to_have_value('1:1')
            expect(selected).to_be_focused()
            page.keyboard.press('Home');page.keyboard.press('ArrowRight')
            expect(picker).to_have_value('0:1')
            page.keyboard.press('Space')
            expect(diagram_contact).to_be_focused()
            assert ld.locator('.ld-status').inner_text()==selected_scan
            click_ready('#network-step')
            expect(value('xMotor',3)).to_have_text('1')
            page.get_by_role('checkbox',name='xPermit',exact=True).uncheck();expect(scan).to_be_enabled()
            click_ready('#scan')
            expect(ld.locator('svg')).to_contain_text('前级阻断')
            expect(ld.locator('.ld-status')).to_contain_text('xMotor：1 → 0')
            picker.select_option('0:1')
            expect(inspector).to_contain_text('xPermit（第 1 个）断开')
            expect(ld.locator('.ld-blocker')).to_have_attribute('data-contact','0:0')
            expect(ld.locator('.ld-blocker')).to_contain_text('断点')
            expect(selected).to_have_attribute('data-contact','0:1')
            page.set_viewport_size({'width':390,'height':844})
            ld.locator('.ld-diagram-contact[data-contact="0:0"]').focus()
            page.keyboard.press('End')
            expect(selected).to_have_attribute('data-contact','1:1')
            scroll_end=ld.locator('.ld-viewport').evaluate('(node)=>node.scrollLeft')
            assert scroll_end>0
            expect(selected).to_be_focused()
            page.keyboard.press('Home')
            assert ld.locator('.ld-viewport').evaluate('(node)=>node.scrollLeft')<scroll_end
            expect(selected).to_have_attribute('data-contact','0:0')
            page.set_viewport_size({'width':1440,'height':1100})
            picker.select_option('0:1')
            # Historical replay removes blockers that did not exist in that scan.
            history_end=page.locator('#history').get_attribute('max')
            page.locator('#history').fill('2');page.locator('#history').dispatch_event('change');expect(scan).to_be_enabled()
            expect(ld.locator('.ld-blocker')).to_have_count(0)
            expect(selected).to_have_attribute('data-contact','0:1')
            page.locator('#history').fill(history_end);page.locator('#history').dispatch_event('change');expect(scan).to_be_enabled()
            expect(ld.locator('.ld-blocker')).to_have_attribute('data-contact','0:0')

            # Binding survives a matching import, and rejects a different compiled source.
            with page.expect_download() as info:
                page.locator('#export').click()
            matching=Path(info.value.path()).read_bytes()
            ld.get_by_role('button',name='+ 网络',exact=True).click()
            ld.locator('[data-network="N1"] .ld-inspector > summary').click()
            ld.get_by_role('combobox',name='N1 详解触点',exact=True).select_option('0:1')
            page.evaluate("""() => {
                const read=File.prototype.text;
                File.prototype.text=function(){File.prototype.text=read;return read.call(this).then(text=>new Promise(resolve=>setTimeout(()=>resolve(text),1000)));};
            }""")
            page.locator('#import').set_input_files({'name':'ladder.json','mimeType':'application/json','buffer':matching})
            expect(scan).to_be_disabled()
            expect(page.locator('#source')).to_have_attribute('readonly','')
            expect(page.locator('#plant')).to_be_disabled()
            expect(ld.locator('.ld-diagram-contact').first).to_have_attribute('aria-disabled','true')
            expect(ld.locator('.ld-diagram-contact').first).to_have_attribute('tabindex','-1')
            page.evaluate("""() => document.querySelector('.ld-diagram-contact').dispatchEvent(new MouseEvent('click',{bubbles:true}))""")
            expect(ld.get_by_role('combobox',name='N1 详解触点',exact=True)).to_have_value('0:1')
            page.evaluate("""() => {
                document.querySelector('.ld-network strong').dispatchEvent(new DragEvent('dragstart',{bubbles:true}));
                document.querySelectorAll('.ld-network')[1].dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true}));
            }""")
            assert ld.locator('.ld-network').first.get_attribute('data-network')=='N1'
            expect(page.locator('#network-step')).to_be_enabled()
            expect(ld.locator('.ld-network')).to_have_count(1)
            mismatch=json.loads(matching);mismatch['source']=mismatch['source'].replace('xMotor :=','xMotor := NOT')
            page.locator('#import').set_input_files({'name':'different.json','mimeType':'application/json','buffer':json.dumps(mismatch).encode()})
            expect(scan).to_be_enabled();expect(page.locator('#network-step')).to_be_disabled()
            expect(ld.locator('.ld-status')).to_contain_text('待生成 ST 并编译绑定')
            ld.get_by_role('button',name='生成 ST',exact=True).click()
            page.locator('#compile').click();expect(page.locator('#network-step')).to_be_enabled()
            page.locator('#source').fill('PROGRAM Broken q := TRUE; END_PROGRAM')
            expect(page.locator('#network-step')).to_be_disabled()
            page.locator('#compile').click();expect(page.locator('#diagnostic')).to_contain_text('E_NAME')
            expect(ld.locator('.ld-status')).to_contain_text('待生成 ST 并编译绑定')

            ld.get_by_label('N1 元件类型',exact=True).select_option('TON')
            ld.get_by_role('button',name='生成 ST',exact=True).click()
            page.locator('#compile').click();expect(page.locator('#network-step')).to_be_enabled()
            page.get_by_role('checkbox',name='xPermit',exact=True).check();expect(scan).to_be_enabled()
            page.get_by_role('checkbox',name='xStart',exact=True).check();expect(scan).to_be_enabled()
            click_ready('#network-step');click_ready('#network-step')
            expect(ld.locator('.ld-status')).to_contain_text('已执行')
            expect(ld.locator('.ld-pins')).to_contain_text('fb1.PT 0 → 20 ms')
            expect(value('xMotor')).to_have_text('0')
            click_ready('#network-step');click_ready('#scan');click_ready('#scan')
            expect(ld.locator('.ld-pins')).to_contain_text('fb1.ET 10 → 20 ms')
            expect(value('xMotor',3)).to_have_text('1')
            shots=ROOT/'.tmp';shots.mkdir(exist_ok=True)
            page.screenshot(path=str(shots/'studio-ladder-evidence.png'),full_page=True)
            page.set_viewport_size({'width':390,'height':844})
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            viewport=ld.get_by_role('region',name='N1 梯形图，可横向滚动查看')
            assert viewport.evaluate('(node)=>node.scrollWidth>node.clientWidth')
            viewport.focus();expect(viewport).to_be_focused()
            page.screenshot(path=str(shots/'studio-ladder-evidence-mobile.png'),full_page=True)
            page.set_viewport_size({'width':1440,'height':1100})
            # Editing the graph invalidates evidence immediately, even before generating ST.
            ld.get_by_label('N1 输出变量',exact=True).fill('xChanged')
            ld.get_by_label('N1 输出变量',exact=True).press('Tab')
            expect(page.locator('#network-step')).to_be_disabled()
            expect(ld.locator('.ld-status')).to_contain_text('待生成 ST 并编译绑定')
            expect(ld.locator('.ld-output-reason')).to_contain_text('尚不能判断')
            expect(ld.locator('.ld-blocker')).to_have_count(0)
            ld.locator(':scope > summary').click()

            # Learning examples preserve the draft, support undo, and compile real graphs.
            page.goto(base+'?lesson=start');expect(scan).to_be_enabled()
            original=page.locator('#source').input_value()
            page.locator('#ladder-focus').click()
            expect(page.locator('#source')).to_be_hidden()
            expect(page.locator('#ladder-focus')).to_have_attribute('aria-pressed','true')
            expect(page.locator('#compile')).to_have_text('编译梯形图')
            examples=page.get_by_role('combobox',name='梯形图学习示例',exact=True)
            expect(examples.locator('option')).to_have_count(6)
            examples.select_option('series')
            ld.get_by_role('button',name='载入示例（可撤销）',exact=True).click()
            assert page.locator('#source').input_value()==original
            expect(ld.locator('.ld-example-current')).to_contain_text('01 串联')
            ld.get_by_role('button',name='撤销',exact=True).click()
            expect(ld.locator('.ld-example-current')).to_contain_text('04 自保持')
            ld.get_by_role('button',name='重做',exact=True).click()
            page.locator('#compile').click();expect(page.locator('#network-step')).to_be_enabled()
            expect(page.locator('#guide')).to_contain_text('梯形图练习 · 01 串联')
            expect(page.locator('.task-panel')).to_be_hidden()
            page.get_by_role('checkbox',name='xA',exact=True).check();expect(scan).to_be_enabled()
            click_ready('#scan');expect(value('xLamp',3)).to_have_text('0')
            page.get_by_role('checkbox',name='xB',exact=True).check();expect(scan).to_be_enabled()
            click_ready('#scan');expect(value('xLamp',3)).to_have_text('1')
            page.locator('#ladder-focus').click();expect(page.locator('#source')).to_be_visible()
            assert 'xA AND xB' in page.locator('#source').input_value()
            page.locator('#ladder-focus').click()
            examples.select_option('ton');ld.get_by_role('button',name='载入示例（可撤销）',exact=True).click()
            ld.get_by_role('button',name='生成并编译',exact=True).click()
            expect(page.locator('#network-step')).to_be_enabled()
            expect(ld.locator('svg rect')).to_have_count(1)
            ld.locator('.ld-diagram-contact').click()
            expect(ld.locator('.ld-output-reason')).to_contain_text('尚不能判断')
            page.get_by_role('checkbox',name='xEnable',exact=True).check();expect(scan).to_be_enabled()
            for _ in range(3):click_ready('#scan')
            expect(value('xTimed',3)).to_have_text('1')
            expect(ld.locator('.ld-pins')).to_contain_text('delay.ET 10 → 20 ms')
            expect(page.locator('#inputs')).to_contain_text('计时使能')
            expect(ld.locator('.ld-inspector')).to_contain_text('已达到设定时间')
            page.screenshot(path=str(shots/'studio-ladder-learning.png'),full_page=True)
            shots=ROOT/'.tmp';shots.mkdir(exist_ok=True)
            page.screenshot(path=str(shots/'studio-real-dark.png'),full_page=True)
            page.locator('#theme').click()
            page.screenshot(path=str(shots/'studio-real-light.png'),full_page=True)
            for width in (320,390,768,1024,1440):
                page.set_viewport_size({'width':width,'height':1000})
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), width
            page.set_viewport_size({'width':390,'height':844})
            page.screenshot(path=str(shots/'studio-real-mobile.png'),full_page=True)
            assert not errors,errors
            browser.close()
            print('PASS: real WASM compiler, scan images, devices, faults, persistence, downloads and responsive layouts')
    finally:
        server.shutdown()


if __name__=='__main__':
    run()
