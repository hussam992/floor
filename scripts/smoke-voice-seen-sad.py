"""Replays the reported Niagara-to-Great-Wall practice sequence on a mobile viewport."""
import os
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('FLOOR_BASE_URL','http://127.0.0.1:3000')
MOCK = """
Math.random=()=>.5;
class FakeSR{
 constructor(){window.sadMic=this}
 start(){queueMicrotask(()=>{this.onstart?.();this.onaudiostart?.()})}
 abort(){}
}
window.SpeechRecognition=window.webkitSpeechRecognition=FakeSR;
window.sadSay=(text,done=true)=>sadMic.onresult({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:done})]});
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('FLOOR_CHROMIUM') or None)
    pg=b.new_page(viewport={'width':375,'height':667},is_mobile=True,has_touch=True)
    pg.add_init_script(MOCK)
    pg.goto(URL)
    expect(pg.locator('#build')).to_have_text('MIC-BG-1')
    pg.locator('#practice').click()
    pg.locator('#practiceDuration').select_option('60')
    [niagara,wall]=pg.evaluate("""()=>{
      const deck=CATS.find(x=>x.n==='معالم').i;
      const front=[deck.find(x=>x[0].includes('niagara')),deck.find(x=>x[1]==='سور الصين العظيم')];
      deck.splice(0,deck.length,...front,...deck.filter(c=>!front.includes(c)));
      return front.map(c=>c[0]);
    }""")
    pg.get_by_role('button',name='معالم',exact=True).click()
    pic=pg.locator('#pic img')
    say=lambda word,done=True:pg.evaluate('([w,d])=>sadSay(w,d)',[word,done])
    expect(pic).to_have_attribute('src',niagara)
    say('نياجرا')
    expect(pic).to_have_attribute('src',wall)
    expect(pg.locator('#fl')).to_contain_text('للصورة السابقة')
    expect(pg.locator('#practiceScore')).to_have_text('1')
    say('نياجرا')
    expect(pg.locator('#heardSolo')).to_be_empty()
    expect(pg.locator('#practiceStreak')).to_have_text('1')
    say('نياجرا سور السين العظيم',False)
    expect(pg.locator('#heardSolo')).to_have_text('سمعت: سور السين العظيم')
    expect(pg.locator('#practiceScore')).to_have_text('1')
    say('نياجرا سور السين العظيم')
    expect(pg.locator('#practiceScore')).to_have_text('2')
    expect(pg.locator('#practiceStreak')).to_have_text('2')
    b.close()
    print('Practice: previous caption trimmed, previous score labeled, final sad/seen variant accepted.')
