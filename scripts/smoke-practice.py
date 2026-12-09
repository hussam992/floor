"""Start npm start first. FLOOR_BASE_URL and FLOOR_CHROMIUM optionally override defaults."""
import os
from playwright.sync_api import sync_playwright, expect

URL = os.getenv('FLOOR_BASE_URL', 'http://127.0.0.1:3000')
MOCK = """
window.practiceRecognizers = [];
class FakeSR {
  constructor(){ practiceRecognizers.push(this); }
  start(){ queueMicrotask(()=>{ this.onstart?.(); this.onaudiostart?.(); }); }
  abort(){ this.aborted=true; }
}
window.SpeechRecognition=window.webkitSpeechRecognition=FakeSR;
window.practiceSay = (text, target=practiceRecognizers.at(-1)) => {
  const result=Object.assign([{transcript:text}],{isFinal:true});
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
    names = page.evaluate("async () => (await (await fetch('/api/solo-categories')).json()).map(c=>c.n)")
    for name in names:
        expect(page.get_by_role('button', name=name, exact=True)).to_be_visible()
    page.get_by_role('button', name='خضار', exact=True).click()
    page.evaluate("""async () => {
      const deck=(await (await fetch('/api/solo-categories')).json()).find(c=>c.n==='خضار');
      window.answers=Object.fromEntries(deck.i.map(([asset, answer])=>[asset,answer]));
    }""")
    expect(page.locator('#practiceCount')).to_have_text('صورة 1 من 10')
    expect(page.locator('#mic')).to_have_attribute('data-state', 'listening')
    expect(page.locator('.arena,.clock')).to_have_count(0)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    say = lambda text: page.evaluate('text => practiceSay(text)', text)
    src = lambda: page.locator('#pic img').get_attribute('src')
    answer = lambda: page.evaluate("() => answers[document.querySelector('#pic img').getAttribute('src')]")
    first = src()
    say('كلام بعيد عن الإجابة')
    expect(page.locator('#fl')).to_contain_text('جرّب مرة ثانية')
    assert src() == first
    page.evaluate("window.latePractice = practiceRecognizers.at(-1).onresult")
    say(answer())
    expect(page.locator('#fl')).to_contain_text('إجابة صحيحة')
    expect(page.locator('#practiceScore')).to_have_text('صح: 1')
    expect(page.locator('#practiceCount')).to_have_text('صورة 2 من 10')
    expect(page.locator('#heardSolo')).to_have_text('')
    assert src() != first
    page.evaluate("latePractice({resultIndex:0,results:[Object.assign([{transcript:'تخطي'}],{isFinal:true})]})")
    expect(page.locator('#practiceCount')).to_have_text('صورة 2 من 10')
    skipped = answer()
    say('تخطي')
    expect(page.locator('#fl')).to_contain_text(skipped)
    expect(page.locator('#practiceCount')).to_have_text('صورة 3 من 10')
    page.locator('#mic').click()
    expect(page.locator('#mic')).to_have_attribute('data-state', 'off')
    page.locator('#mic').click()
    expect(page.locator('#mic')).to_have_attribute('data-state', 'listening')
    seen = {first}
    for index in range(3, 11):
        assert src() in page.evaluate('Object.keys(answers)')
        assert src() not in seen
        seen.add(src())
        page.locator('#ps').click()
    expect(page.locator('#practiceResult')).to_have_text('1 / 10')
    expect(page.get_by_text('تخطّيت: 9', exact=True)).to_be_visible()
    assert page.evaluate('practiceRecognizers.every(r=>r.aborted)')
    page.locator('#practiceReplay').click()
    expect(page.locator('#practiceCount')).to_have_text('صورة 1 من 10')
    page.locator('#endPractice').click()
    expect(page.locator('#practiceResult')).to_have_text('0 / 10')
    page.locator('#practiceChange').click()
    page.get_by_role('button', name='معالم', exact=True).click()
    expect(page.locator('#practiceCount')).to_have_text('صورة 1 من 10')
    page.locator('#endPractice').click()
    page.locator('#practiceMenu').click()
    expect(page.get_by_role('button', name='مغامرة فردية')).to_be_visible()
    expect(page.get_by_role('button', name='العب مع الأصدقاء')).to_be_visible()
    assert not errors, errors
    browser.close()
print('Practice Chromium mobile: all categories, un-timed single-category cards, wrong/correct answers, voice/button skip, stale-event guard, mic toggle, score, replay, change category, main menu.')
