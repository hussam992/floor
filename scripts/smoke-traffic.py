"""Practice the actual traffic deck on a mobile viewport with simulated speech."""
import os
from playwright.sync_api import sync_playwright, expect

BASE = os.getenv('FLOOR_BASE_URL', 'http://127.0.0.1:3000')
MOCK = """
Math.random=()=>0.5; // Preserve deck order for this acceptance test.
window.lastMic=null;
class FakeSR {
  constructor(){window.lastMic=this}
  start(){queueMicrotask(()=>{this.onstart?.();this.onaudiostart?.()})}
  abort(){}
}
window.SpeechRecognition=window.webkitSpeechRecognition=FakeSR;
window.recognize=text=>{
  const r=Object.assign([{transcript:text}],{isFinal:true});
  lastMic.onresult?.({resultIndex:0,results:[r]});
}
"""
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('FLOOR_CHROMIUM') or None)
    page = b.new_page(viewport={'width':375,'height':667},is_mobile=True,has_touch=True)
    page.add_init_script(MOCK)
    page.goto(BASE)
    expect(page.locator('#build')).to_have_text('MIC-BG-1')
    page.get_by_role('button',name='اختبر نفسك').click()
    page.locator('#practiceDuration').select_option('60')
    page.get_by_role('button',name='لوحات مرورية',exact=True).click()
    pic = page.locator('#pic img')
    speak = lambda text:page.evaluate('x=>window.recognize(x)',text)

    expect(pic).to_have_attribute('src','img/sign-simple-stop.webp')
    assert pic.evaluate('e=>e.complete && e.naturalWidth > 0')
    speak('قف')
    expect(pic).to_have_attribute('src','img/sign-simple-hump.webp')
    speak('مطب')
    expect(page.locator('#practiceScore')).to_have_text('2')
    for _ in range(6):
        page.locator('#ps').click()

    expect(pic).to_have_attribute('src','img/sign-simple-winding.webp')
    speak('صخور')
    expect(pic).to_have_attribute('src','img/sign-simple-winding.webp')
    speak('رج')
    expect(pic).to_have_attribute('src','img/sign-simple-falling-rocks.webp')
    speak('متعرج')
    expect(pic).to_have_attribute('src','img/sign-simple-falling-rocks.webp')
    speak('صخو')
    expect(pic).to_have_attribute('src','img/sign-simple-works.webp')
    expect(page.locator('#practiceScore')).to_have_text('4')
    b.close()
    print('Traffic practice: readable sheets, short answers, unique 3-letter starts and 2-letter endings, distinct winding/rocks.')
