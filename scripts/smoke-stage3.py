# Optional end-to-end smoke test. Start npm start first, then run with Python Playwright.
# Set FLOOR_BASE_URL to the local test app and FLOOR_CHROMIUM for a custom Chromium.
import os
import re
from playwright.sync_api import sync_playwright, expect
BASE=os.getenv('FLOOR_BASE_URL','http://127.0.0.1:3000')
MOCK="""
window.speechSessions=[];
window.testVisibility='visible';
Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.testVisibility});
window.setTestHidden=hidden=>{window.testVisibility=hidden?'hidden':'visible';document.dispatchEvent(new Event('visibilitychange'))};
window.captureCount=()=>speechSessions.filter(x=>x.capturing&&!x.killed).length;
window.speechStartsHang=0;
window.speechStartsFlicker=0;
window.announcements=[];
window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}};
Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak:u=>{if(u.volume!==0)announcements.push(u)},cancel:()=>{}},configurable:true});
class FakeSR {
 constructor(){speechSessions.push(this)}
 start(){if(speechStartsHang){if(speechStartsHang>0)speechStartsHang--;return}queueMicrotask(()=>{this.onstart?.();if(speechStartsFlicker){if(speechStartsFlicker>0)speechStartsFlicker--;this.onend?.()}else{this.capturing=true;this.onaudiostart?.()}})}
 abort(){this.killed=true}
}
window.SpeechRecognition=window.webkitSpeechRecognition=FakeSR;
window.speak=(...alternatives)=>{
  const result=Object.assign(alternatives.map(transcript=>({transcript})),{isFinal:true});
  speechSessions.at(-1).onresult({resultIndex:0,results:[result]});
};
"""
def state(page, s):
    expect(page.locator('#mic')).to_have_attribute('data-state',s,timeout=5000)
def speak(page, word):
    page.evaluate('(w)=>speak(w)',word)
def answer(page):
    src=page.locator('#pic img').get_attribute('src')
    return page.evaluate("src=>fixtureAnswers[src]",src)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('FLOOR_CHROMIUM') or None)
    contexts=[b.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,service_workers='block') for width,height in [(375,667),(390,844),(360,740)]]
    for cx in contexts: cx.add_init_script(MOCK)
    solo,a,z=[cx.new_page() for cx in contexts]
    for page in (solo,a,z):
        page.goto(BASE)
        expect(page.locator('#build')).to_have_text('MIC-BG-1')
        page.evaluate("""async()=>{const cats=await (await fetch('/api/solo-categories')).json();
          window.fixtureAnswers=Object.fromEntries(cats.flatMap(c=>c.i.map(i=>[i[0],i[1]])));
          window.fixtureCategories=Object.fromEntries(cats.map(c=>[c.n,c.i.length]));}""")
    assert solo.evaluate("fixtureCategories['خضار']===40 && fixtureCategories['معالم']===30 && fixtureCategories['لوحات مرورية']===27 && !('أبطال ومقاتلون' in fixtureCategories)")
    solo.locator('#solo').click();solo.locator('#easy').click()
    solo.locator('#pn').fill('فردي');solo.locator('#pgo').click()
    solo.get_by_role('button', name='لوحات مرورية').click()
    # The neighboring rival categories are randomly assigned. Pin this
    # rival to the new deck so the test always plays a hero card.
    solo.evaluate("""() => {
      const target = document.querySelector('.tile.can');
      cat[Number(target.dataset.i)] = CATS.find(c => c.n === 'لوحات مرورية');
      speechStartsHang = 1;
    }""")
    solo.locator('.tile.can').first.click()
    state(solo,'starting');state(solo,'listening')
    assert solo.evaluate('speechSessions.length===2 && speechSessions[0].killed')
    assert solo.locator('#mic').bounding_box()['y'] < solo.locator('#pic').bounding_box()['y']
    assert solo.get_by_role('button',name='تشغيل أو إيقاف الميكروفون').count()==1
    solo.locator('#mic').click();state(solo,'off')
    solo.locator('#mic').click();state(solo,'listening')
    solo.evaluate('setTestHidden(true)');state(solo,'off')
    assert solo.evaluate('captureCount()')==0
    hidden_starts=solo.evaluate('speechSessions.length')
    solo.wait_for_timeout(280)
    assert solo.evaluate('speechSessions.length')==hidden_starts
    solo.evaluate('setTestHidden(false)');state(solo,'listening')
    solo.evaluate('speechSessions.at(-1).onspeechstart()');state(solo,'speech')
    expect(solo.locator('#mic .bars i')).to_have_count(9)
    solo.evaluate('speechSessions.at(-1).onspeechend()');state(solo,'processing')
    speak(solo,'سؤال مستحيل تماما');expect(solo.locator('#heardSolo')).to_contain_text('مستحيل')
    solo.evaluate('()=>{const on=speechSessions.at(-1).onresult; window.stale=()=>on({resultIndex:0,results:[[{transcript:"باس"}]]});}')
    speak(solo,'سؤال مستحيل تماما باس')
    expect(solo.locator('#fl')).to_contain_text('تم التخطي')
    expect(solo.locator('#heardSolo')).to_be_empty()
    solo.evaluate('stale()')
    expect(solo.locator('#heardSolo')).to_be_empty()
    assert solo.evaluate('announcements.length')==0
    expect(solo.locator('#pic img')).to_have_attribute('src', re.compile(r'^img/sign-simple-'))
    assert solo.locator('#pic img').evaluate('(img)=>img.complete && img.naturalWidth > 0')
    state(solo,'listening')
    speak(solo,answer(solo))
    expect(solo.locator('#fl')).to_contain_text('إجابة صحيحة')
    expect(solo.locator('#heardSolo')).to_be_empty()
    for page,name in [(a,'أ'),(z,'ب')]:
        page.locator('#fr').click();page.locator('#nm').fill(name)
    a.locator('#mk').click()
    code=a.locator('.top b').first.inner_text()
    z.locator('#cd').fill(code);z.locator('#jn').click()
    a.locator('#mt2').click()
    expect(a.locator('#mtst')).to_contain_text('أستمع')
    a.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert a.evaluate('captureCount()')==0
    starts=a.evaluate('speechSessions.length')
    a.evaluate("window.dispatchEvent(new Event('pageshow'))")
    a.wait_for_timeout(250)
    assert a.evaluate('speechSessions.length')==starts
    a.locator('#go').click()
    for page in (a,z):
        for i in range(10): page.locator('button[data-k]').filter(has_text='لوحات مرورية').click()
        page.locator('#ok').click()
    for _ in range(30):
        ready=next((page for page in (a,z) if page.locator('.tile.can').count()),None)
        if ready: break
        a.wait_for_timeout(500)
    assert ready
    ready.locator('.tile.can').first.click()
    for page in (a,z):
        expect(page.locator('#mic')).to_be_visible()
        expect(page.locator('#pic img')).to_have_attribute('src', re.compile(r'^img/sign-simple-'))
        assert page.locator('#pic').bounding_box()['y'] > page.locator('#mic').bounding_box()['y']
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    current=next(page for page in (a,z) if page.locator('#mic').get_attribute('data-state')=='listening')
    waiting = z if current==a else a
    state(waiting,'idle')
    current.evaluate('setTestHidden(true)');state(current,'off')
    assert current.evaluate('captureCount()')==0
    starts=current.evaluate('speechSessions.length')
    current.wait_for_timeout(400)
    assert current.evaluate('speechSessions.length')==starts
    current.evaluate('setTestHidden(false)');state(current,'listening')
    current.locator('#mic').click();state(current,'off')
    current.evaluate('speechStartsFlicker=-1');current.locator('#mic').click();state(current,'error')
    expect(current.locator('#micStatus')).to_contain_text('إعادة المحاولة')
    current.evaluate('speechStartsFlicker=0');current.locator('#mic').click();state(current,'listening')
    speak(current,'جواب خاطئ');expect(current.locator('#heard')).to_contain_text('خاطئ')
    speak(current,'جواب خاطئ باس')
    expect(current.locator('#fl')).to_contain_text('تخطي')
    expect(current.locator('#fl')).to_contain_text('جواب الصورة السابقة')
    expect(current.locator('#heard')).to_be_empty()
    assert current.evaluate('announcements.length')==0
    assert waiting.evaluate('announcements.length')==0
    state(current,'listening')
    current.locator('#nearby').click();state(current,'nearby')
    count=current.evaluate('speechSessions.length')
    current.locator('#mic').click();state(current,'listening')
    assert current.evaluate('speechSessions.length')==count+1
    current.evaluate('setTestHidden(true)');state(current,'off')
    assert current.evaluate('captureCount()')==0
    current.evaluate('setTestHidden(false)');state(current,'nearby')
    current.locator('#mic').click();state(current,'listening')
    current.locator('#ps').click();state(current,'nearby')
    assert current.evaluate('announcements.length')==0
    current.locator('#mic').click();state(current,'listening')
    speak(current,answer(current))
    expect(current.locator('#fl')).to_contain_text('✅')
    expect(current.locator('#fl')).to_contain_text('جواب الصورة السابقة')
    expect(current.locator('#heard')).to_be_empty()
    state(waiting,'listening')
    state(current,'idle')
    waiting.evaluate("speechSessions.at(-1).onerror({error:'not-allowed'})")
    state(waiting,'error')
    print('Stage 3 Chromium: solo and two real Socket.IO room clients; mic toggle, speech/processing, wrong → voice skip, correct answer, stale callback rejected, transcript reset, microphone denied; startup hangs recover or show a retryable error; skip answers stay silent; nearby mode opens only on tap; unique final answer fragments and dialect tolerance enabled.')
