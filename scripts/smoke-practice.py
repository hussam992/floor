"""Run with the game server started. FLOOR_BASE_URL and FLOOR_CHROMIUM override defaults."""
import os
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('FLOOR_BASE_URL', 'http://127.0.0.1:3000')
MOCK = """
window.practiceRecognizers = [];
window.practiceOffset = 0;
const realNow=performance.now.bind(performance);
Object.defineProperty(performance,'now',{value:()=>realNow()+practiceOffset});
class FakeSR {
  constructor(){ practiceRecognizers.push(this); }
  start(){ queueMicrotask(()=>{ this.onstart?.(); this.onaudiostart?.(); }); }
  abort(){ this.aborted=true; }
}
window.SpeechRecognition=window.webkitSpeechRecognition=FakeSR;
window.practiceSay = (text, final=true, target=practiceRecognizers.at(-1)) => {
  const result=Object.assign([{transcript:text}],{isFinal:final});
  target.onresult?.({resultIndex:0,results:[result]});
};
"""
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv('FLOOR_CHROMIUM') or None)
    page = browser.new_page(viewport={'width': 375, 'height': 667}, is_mobile=True, has_touch=True)
    page.add_init_script(MOCK)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.goto(URL)
    page.get_by_role('button', name='اختبر نفسك').click()
    expect(page.locator('#daily')).to_have_count(0)
    expect(page.locator('#practiceDuration')).to_have_value('25')
    names = page.evaluate("""async () => {
      const all=await(await fetch('/api/solo-categories')).json();
      window.testRegions=Object.fromEntries(all.map(c=>[c.n,c.regions]));
      window.testDecks=Object.fromEntries(all.map(c=>[c.n,c.i]));
      return Object.keys(testDecks);
    }""")
    for name in names:
        expect(page.get_by_role('button', name=name, exact=True)).to_be_visible()
    page.get_by_role('button', name='خضار', exact=True).click()
    count = page.locator('#practiceCount')
    expect(count).to_have_text('صورة 1 من 40')
    expect(page.locator('#practiceClock')).to_have_text('25')
    expect(page.locator('#mic')).to_have_attribute('data-state', 'listening')
    expect(page.locator('.arena,.clock')).to_have_count(0)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    say = lambda text, final=True: page.evaluate('([text,final]) => practiceSay(text,final)', [text,final])
    src = lambda: page.locator('#pic img').get_attribute('src')
    answer = lambda: page.evaluate("""() => testDecks['خضار'].find(card=>card[0]===document.querySelector('#pic img').getAttribute('src'))[1]""")
    first = src()
    page.evaluate("window.latePractice = practiceRecognizers.at(-1).onresult")
    say(answer())
    expect(page.locator('#fl')).to_contain_text('إجابة صحيحة')
    expect(page.locator('#practiceScore')).to_have_text('1')
    expect(page.locator('#practiceStreak')).to_have_text('1')
    expect(count).to_have_text('صورة 2 من 40')
    expect(page.locator('#heardSolo')).to_have_text('')
    second = src()
    assert second != first
    page.evaluate("latePractice({resultIndex:0,results:[Object.assign([{transcript:'تخطي'}],{isFinal:true})]})")
    expect(count).to_have_text('صورة 2 من 40')
    say('كلام بعيد عن الإجابة', False)
    expect(page.locator('#practiceStreak')).to_have_text('1')
    say(answer())
    expect(page.locator('#practiceStreak')).to_have_text('2')
    expect(page.locator('#practiceBest')).to_have_text('2')
    third = src()
    assert third not in (first, second)
    say('كلام بعيد عن الإجابة')
    say('كلام بعيد عن الإجابة')  # duplicate final result should not score or advance
    expect(page.locator('#practiceStreak')).to_have_text('0')
    expect(page.locator('#practiceBest')).to_have_text('2')
    expect(page.locator('#fl')).to_contain_text('جرّب مرة ثانية')
    assert src() == third
    say(answer())
    expect(page.locator('#practiceStreak')).to_have_text('1')
    skipped = answer()
    say('تخطي')
    expect(page.locator('#fl')).to_contain_text(skipped)
    expect(page.locator('#practiceStreak')).to_have_text('0')
    expect(count).to_have_text('صورة 5 من 40')
    page.locator('#mic').click()
    expect(page.locator('#mic')).to_have_attribute('data-state', 'off')
    page.locator('#mic').click()
    expect(page.locator('#mic')).to_have_attribute('data-state', 'listening')
    page.evaluate('practiceOffset += 21000')
    expect(page.locator('.practice-clock')).to_have_class('practice-clock low')
    page.evaluate("practiceOffset += 5000; practiceSay(testDecks['خضار'].find(card=>card[0]===document.querySelector('#pic img').getAttribute('src'))[1])")
    expect(page.get_by_text('انتهى الوقت', exact=False)).to_be_visible()
    expect(page.locator('#practiceResult')).to_have_text('3')
    expect(page.locator('#practiceResultBest')).to_have_text('2')
    assert page.evaluate('practiceRecognizers.every(r=>r.aborted)')
    page.locator('#practiceReplay').click()
    expect(count).to_have_text('صورة 1 من 40')
    expect(page.locator('#practiceClock')).to_have_text('25')
    page.locator('#endPractice').click()
    expect(page.locator('#practiceResult')).to_have_text('0')
    page.locator('#practiceChange').click()
    page.locator('#practiceDuration').select_option('40')
    for name in [x for x in ('أعلام', 'خرائط البلدان') if x in names]:
        page.get_by_role('button', name=name, exact=True).click()
        expect(page.locator('#practiceClock')).to_have_text('40')
        rounds = page.evaluate('''name => {
          const all=testDecks[name], regions=testRegions[name], sequence=()=>all.map(()=>{
            const src=document.querySelector('#pic img').getAttribute('src');
            document.querySelector('#ps').click();
            return src;
          });
          const plans=[sequence()];
          document.querySelector('#practiceReplay').click();
          plans.push(sequence());
          const received=plans.map(plan=>new Set(plan).size);
          let start=0;
          const valid=regions.every(({count})=>{
            const originals=new Set(all.slice(start,start+count).map(c=>c[0]));
            const [a,b]=plans.map(r=>r.slice(start,start+count));
            start+=count;
            return a.every(x=>originals.has(x)) && b.every(x=>originals.has(x))
              && a.some((x,i)=>x!==b[i]);
          });
          return [all.length, ...received, valid];
        }''', name)
        assert rounds[0] == rounds[1] == rounds[2] == 70 and rounds[3], rounds
        expect(page.locator('#practiceResult')).to_have_text('0')
        expect(page.get_by_text('أجبت أو تخطّيت كل الصور', exact=False)).to_be_visible()
        page.locator('#practiceChange').click()
    page.reload()
    page.get_by_role('button', name='اختبر نفسك').click()
    expect(page.locator('#practiceDuration')).to_have_value('40')
    page.locator('#bk').click()
    expect(page.get_by_role('button', name='مغامرة فردية')).to_be_visible()
    expect(page.get_by_role('button', name='العب مع الأصدقاء')).to_be_visible()
    assert not errors, errors
    browser.close()
print('Practice mobile Chromium: 25s default, duration persistence, geography shuffled within fixed regions, answer/skip/streak, stale voice, expiry, no repeats, exhaustion and navigation.')
