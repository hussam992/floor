# Optional end-to-end smoke test. Start npm start first, then run with Python Playwright.
# Set FLOOR_BASE_URL to the local test app and FLOOR_CHROMIUM for a custom Chromium.
import os
from playwright.sync_api import sync_playwright, expect
BASE=os.getenv('FLOOR_BASE_URL','http://127.0.0.1:3000')
MOCK="""
window.speechSessions=[];
window.speechStartsHang=0;
window.speechStartsFlicker=0;
window.announcements=[];
window.SpeechSynthesisUtterance=class {constructor(text){this.text=text}};
Object.defineProperty(window,'speechSynthesis',{value:{getVoices:()=>[],speak:u=>{if(u.volume!==0){announcements.push(u);queueMicrotask(()=>u.onstart?.())}},cancel:()=>{}},configurable:true});
class FakeSR {
 constructor(){speechSessions.push(this)}
 start(){if(speechStartsHang){if(speechStartsHang>0)speechStartsHang--;return}queueMicrotask(()=>{this.onstart?.();if(speechStartsFlicker){if(speechStartsFlicker>0)speechStartsFlicker--;this.onend?.()}else{this.onaudiostart?.()}})}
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
        expect(page.locator('#build')).to_have_text('VOICE-4')
        page.evaluate("""async()=>{const cats=await (await fetch('/api/solo-categories')).json();
          window.fixtureAnswers=Object.fromEntries(cats.flatMap(c=>c.i.map(i=>[i[0],i[1]])));}""")
    solo.locator('#solo').click()
    expect(solo.locator('#childvoice')).to_have_count(0)
    assert solo.evaluate("FloorAnswers.decideVoice(['أثد'],['أسد'],{childPronunciation:true})")=='answer'
    solo.locator('#easy').click()
    solo.locator('#pn').fill('فردي');solo.locator('#pgo').click()
    solo.locator('button[data-i]').first.click();solo.evaluate('speechStartsHang=1');solo.locator('.tile.can').first.click()
    state(solo,'starting');state(solo,'listening')
    assert solo.evaluate('speechSessions.length===2 && speechSessions[0].killed')
    assert solo.locator('#mic').bounding_box()['y'] < solo.locator('#pic').bounding_box()['y']
    assert solo.get_by_role('button',name='تشغيل أو إيقاف الميكروفون').count()==1
    solo.locator('#mic').click();state(solo,'off')
    solo.locator('#mic').click();state(solo,'listening')
    solo.evaluate('speechSessions.at(-1).onspeechstart()');state(solo,'speech')
    expect(solo.locator('#mic .bars i')).to_have_count(9)
    solo.evaluate('speechSessions.at(-1).onspeechend()');state(solo,'processing')
    speak(solo,'سؤال مستحيل تماما');expect(solo.locator('#heardSolo')).to_contain_text('مستحيل')
    solo.evaluate('()=>{const on=speechSessions.at(-1).onresult; window.stale=()=>on({resultIndex:0,results:[[{transcript:"باس"}]]});}')
    skipped_solo=answer(solo)
    speak(solo,'سؤال مستحيل تماما باس')
    expect(solo.locator('#fl')).to_contain_text('تم التخطي')
    expect(solo.locator('#heardSolo')).to_be_empty()
    solo.evaluate('stale()')
    expect(solo.locator('#heardSolo')).to_be_empty()
    state(solo,'narrating')
    assert solo.evaluate('announcements.map(u=>u.text)')==[skipped_solo]
    solo.evaluate('announcements[0].onerror()');state(solo,'listening')
    expect(solo.locator('#hintSolo')).to_contain_text('ما اشتغل النطق')
    solo.locator('#replaySolo').click();state(solo,'narrating')
    assert solo.evaluate('announcements.map(u=>u.text)')==[skipped_solo,skipped_solo]
    solo.evaluate('announcements[1].onend()');state(solo,'listening')
    speak(solo,answer(solo))
    expect(solo.locator('#fl')).to_contain_text('إجابة صحيحة')
    expect(solo.locator('#heardSolo')).to_be_empty()
    for page,name in [(a,'أ'),(z,'ب')]:
        page.locator('#fr').click();page.locator('#nm').fill(name)
    a.locator('#mk').click()
    code=a.locator('.top b').first.inner_text()
    z.locator('#cd').fill(code);z.locator('#jn').click()
    expect(a.locator('#childvoice')).to_have_count(0)
    a.locator('#go').click()
    for page in (a,z):
        for i in range(10): page.locator('button[data-k]').first.click()
        page.locator('#ok').click()
    for _ in range(30):
        ready=next((page for page in (a,z) if page.locator('.tile.can').count()),None)
        if ready: break
        a.wait_for_timeout(500)
    assert ready
    ready.locator('.tile.can').first.click()
    for page in (a,z):
        expect(page.locator('#mic')).to_be_visible()
        assert page.locator('#pic').bounding_box()['y'] > page.locator('#mic').bounding_box()['y']
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    current=next(page for page in (a,z) if page.locator('#mic').get_attribute('data-state')=='listening')
    waiting = z if current==a else a
    state(waiting,'idle')
    current.locator('#mic').click();state(current,'off')
    current.evaluate('speechStartsFlicker=-1');current.locator('#mic').click();state(current,'error')
    expect(current.locator('#micStatus')).to_contain_text('إعادة المحاولة')
    current.evaluate('speechStartsFlicker=0');current.locator('#mic').click();state(current,'listening')
    speak(current,'جواب خاطئ');expect(current.locator('#heard')).to_contain_text('خاطئ')
    skipped_mp=answer(current)
    speak(current,'جواب خاطئ باس')
    expect(current.locator('#fl')).to_contain_text('تخطي')
    expect(current.locator('#heard')).to_be_empty()
    state(current,'narrating')
    assert current.evaluate('announcements.map(u=>u.text)')==[skipped_mp]
    assert waiting.evaluate('announcements.length')==0
    current.evaluate('announcements[0].onend()');state(current,'listening')
    current.locator('#nearby').click();state(current,'nearby')
    count=current.evaluate('speechSessions.length')
    current.locator('#mic').click();state(current,'listening')
    assert current.evaluate('speechSessions.length')==count+1
    current.locator('#ps').click();state(current,'narrating')
    current.evaluate('announcements.at(-1).onend()');state(current,'nearby')
    current.locator('#mic').click();state(current,'listening')
    speak(current,answer(current))
    expect(current.locator('#fl')).to_contain_text('✅')
    expect(current.locator('#heard')).to_be_empty()
    state(waiting,'listening')
    state(current,'idle')
    waiting.evaluate("speechSessions.at(-1).onerror({error:'not-allowed'})")
    state(waiting,'error')
    print('Stage 3 Chromium: solo and two real Socket.IO room clients; mic toggle, speech/processing, wrong → voice skip, correct answer, stale callback rejected, transcript reset, microphone denied; startup hangs recover or show a retryable error; spoken skips gate the mic; nearby mode opens only on tap; pronunciation tolerance is on for all; failed voiced answers can be replayed by tapping.')
