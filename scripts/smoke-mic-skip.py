"""Exercise a microphone still being released after an in-game skip on mobile."""
import os
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('FLOOR_BASE_URL', 'http://127.0.0.1:3000')
MOCK = """
window.skipMicInstances=[];
window.testVisibility='visible';
Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.testVisibility});
window.setTestHidden=hidden=>{window.testVisibility=hidden?'hidden':'visible';document.dispatchEvent(new Event('visibilitychange'))};
window.skipMicBusyUntil=0;
window.skipMicDeny=false;
window.skipClockOffset=0;
const realSkipNow=performance.now.bind(performance);
Object.defineProperty(performance,'now',{value:()=>realSkipNow()+skipClockOffset});
class CaptureLockRecognizer {
  constructor(){ window.skipMicInstances.push(this); this.captured=false; }
  start(){
    if(skipMicDeny){queueMicrotask(()=>this.onerror?.({error:'not-allowed'}));return}
    if(performance.now()<skipMicBusyUntil){
      window.skipMicBusyStarts=(window.skipMicBusyStarts||0)+1;
      queueMicrotask(()=>this.onerror?.({error:'audio-capture'}));
      return;
    }
    this.captured=true;
    queueMicrotask(()=>{this.onstart?.();this.onaudiostart?.()});
  }
  abort(){if(this.captured){this.captured=false;window.skipMicBusyUntil=performance.now()+330}}
}
window.SpeechRecognition=window.webkitSpeechRecognition=CaptureLockRecognizer;
window.skipMicSay=text=>{
  const result=Object.assign([{transcript:text}],{isFinal:true});
  window.skipMicInstances.at(-1).onresult?.({resultIndex:0,results:[result]});
};
"""
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('FLOOR_CHROMIUM') or None)
    page = browser.new_page(viewport={'width': 375, 'height': 667}, is_mobile=True, has_touch=True)
    page.add_init_script(MOCK)
    page.goto(URL)
    page.locator('#practice').click()
    page.locator('#practiceDuration').select_option('60')
    page.get_by_role('button', name='خضار', exact=True).click()
    mic = page.locator('#mic')
    count = page.locator('#practiceCount')
    expect(mic).to_have_attribute('data-state', 'listening')
    page.locator('#ps').click()
    expect(count).to_have_text('صورة 2 من 40')
    assert page.evaluate('skipMicBusyStarts >= 1')
    page.evaluate('setTestHidden(true)')
    attempts=page.evaluate('skipMicInstances.length')
    assert page.evaluate('skipMicInstances.every(x=>!x.captured)')
    page.wait_for_timeout(750)
    assert page.evaluate('skipMicInstances.length')==attempts
    page.evaluate('setTestHidden(false)')
    expect(mic, 'manual skip should recover without a microphone tap').to_have_attribute('data-state', 'listening', timeout=2500)
    page.evaluate("skipMicSay('تخطي')")
    expect(count).to_have_text('صورة 3 من 40')
    expect(mic, 'voice skip should also reopen the microphone').to_have_attribute('data-state', 'listening', timeout=2500)
    page.locator('#ps').click()
    expect(mic).to_have_attribute('data-state', 'starting')
    mic.click()
    attempts = page.evaluate('skipMicInstances.length')
    page.wait_for_timeout(950)
    expect(mic).to_have_attribute('data-state', 'off')
    assert page.evaluate('skipMicInstances.length') == attempts
    page.evaluate('setTestHidden(true);setTestHidden(false)')
    expect(mic).to_have_attribute('data-state', 'off')
    assert page.evaluate('skipMicInstances.length') == attempts
    page.locator('#ps').click()
    expect(mic).to_have_attribute('data-state', 'off')
    assert page.evaluate('skipMicInstances.length') == attempts
    mic.click()
    expect(mic).to_have_attribute('data-state', 'listening')
    page.locator('#ps').click()
    expect(mic).to_have_attribute('data-state', 'starting')
    page.locator('#endPractice').click()
    attempts = page.evaluate('skipMicInstances.length')
    page.wait_for_timeout(950)
    assert page.evaluate('skipMicInstances.length') == attempts
    page.locator('#practiceReplay').click()
    expect(mic).to_have_attribute('data-state', 'listening')
    page.locator('#ps').click()
    expect(mic).to_have_attribute('data-state', 'starting')
    page.evaluate('window.skipClockOffset += 61000')
    expect(page.get_by_text('انتهى الوقت', exact=False)).to_be_visible()
    attempts = page.evaluate('skipMicInstances.length')
    page.wait_for_timeout(950)
    assert page.evaluate('skipMicInstances.length') == attempts
    page.locator('#practiceReplay').click()
    expect(mic).to_have_attribute('data-state', 'listening')
    page.evaluate('window.skipMicDeny=true')
    page.locator('#ps').click()
    expect(page.locator('#micStatus')).to_have_text('إذن المايك مرفوض')
    attempts = page.evaluate('skipMicInstances.length')
    page.wait_for_timeout(950)
    assert page.evaluate('skipMicInstances.length') == attempts
    browser.close()
print('Practice mobile: busy microphone recovers after both skips; manual off, early end, timer expiry, and permission denial stop recovery.')
