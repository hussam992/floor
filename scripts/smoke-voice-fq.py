"""Exercise the two screenshots' speech transcripts through timed mobile practice."""
import os
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('FLOOR_BASE_URL','http://127.0.0.1:3000')
MOCK = """
Math.random=()=>.5;
class FakeSR{
 constructor(){window.fqMic=this}
 start(){queueMicrotask(()=>{this.onstart?.();this.onaudiostart?.()})}
 abort(){}
}
window.SpeechRecognition=window.webkitSpeechRecognition=FakeSR;
window.fqSay=(text,done=true)=>fqMic.onresult({resultIndex:0,results:[Object.assign([{transcript:text}],{isFinal:done})]});
"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('FLOOR_CHROMIUM') or None)
    pg=b.new_page(viewport={'width':375,'height':667},is_mobile=True,has_touch=True)
    pg.add_init_script(MOCK)
    pg.goto(URL)
    expect(pg.locator('#build')).to_have_text('MIC-BG-1')
    pg.locator('#practice').click()
    pg.locator('#practiceDuration').select_option('60')
    pg.evaluate("""()=>{
      const deck=CATS.find(x=>x.n==='خضار').i;
      const ids=['radish','watercress','spinach'];
      const front=ids.map(id=>deck.find(x=>x[0].endsWith('vegetable-'+id+'.webp')));
      deck.splice(0,deck.length,...front,...deck.filter(c=>!front.includes(c)));
    }""")
    pg.get_by_role('button',name='خضار',exact=True).click()
    pic=pg.locator('#pic img')
    say=lambda word,done=True:pg.evaluate('([w,d])=>fqSay(w,d)',[word,done])
    expect(pic).to_have_attribute('src','img/vegetable-radish.webp')
    say('أجل',False)
    expect(pic).to_have_attribute('src','img/vegetable-radish.webp')
    say('أجل')
    expect(pic).to_have_attribute('src','img/vegetable-watercress.webp')
    say('سبانخ')
    expect(pic).to_have_attribute('src','img/vegetable-watercress.webp')
    say('جرجير مائي')
    expect(pic).to_have_attribute('src','img/vegetable-spinach.webp')
    pg.locator('#endPractice').click()
    pg.locator('#practiceReplay').click()
    say('قجل')
    expect(pic).to_have_attribute('src','img/vegetable-watercress.webp')
    expect(pg.locator('#practiceScore')).to_have_text('1')
    b.close()
    print('Mobile voice test: radish recognition repaired; watercress and spinach remain separate.')
