const { test } = require('node:test');
const assert = require('node:assert/strict');
const browser = require('../public/answers');
const server = require('../server/answers');
const { matches, decideVoice, isPass } = browser;

test('server and browser have the same matching implementation', () => {
  assert.equal(server, browser);
});

test('scoped Arabic dialect, child pronunciation and loanword aliases', () => {
  for (const [heard, answer] of [
    ['البندورة', 'طماطم'], ['أَسَد', 'أسد'], ['جيتار', 'غيتار'], ['كيتار', 'غيتار'],
    ['هذه كطة', 'قطة'], ['تيارة', 'طائرة'], ['ساروخ', 'صاروخ'], ['سعلب', 'ثعلب'],
    ['بوكلين', 'حفارة'], ['لموزين', 'سيارة ليموزين'], ['كيتار الكهربائي', 'جيتار كهربائي'],
  ]) assert.ok(matches([heard], [answer]), heard);
});

test('reject partial, negative, and known conflicting answers', () => {
  for (const [heard, answer] of [
    ['قطار', 'قط'], ['ليس أسدا', 'أسد'], ['مش هذا أسد', 'أسد'], ['مش سيارة إسعاف', 'سيارة إسعاف'], ['هذا ليس أسد', 'أسد'],
    ['ما هو أسد', 'أسد'], ['كلب', 'قط'], ['القيثارة', 'جيتار'], ['قيثارة إسبانية', 'قيثارة'],
    ['جيتار كهربائي', 'جيتار'], ['electric guitar', 'guitar'], ['باس جيتار', 'جيتار'],
    ['طائرة مروحية', 'طائرة'], ['سيارة ليموزين', 'سيارة'], ['عربية إسعاف', 'سيارة'],
  ]) assert.equal(matches([heard], [answer]), false, heard);
});

test('multiword and joined answers work without accepting incomplete phrases', () => {
  assert.ok(matches(['كرةُ السلةِ'], ['كرة سلة']));
  assert.ok(matches(['هذه كرة السلة'], ['كرة سلة']));
  assert.ok(matches(['عبدالله'], ['عبد الله']));
  assert.ok(matches(['هليكوبتر ثم برج ايفل'], ['برج إيفل']));
  assert.ok(matches(['مش قط، هذا نمر'], ['نمر']));
  assert.equal(matches(['برج'], ['برج إيفل']), false);
  assert.equal(matches(['برج خليفة'], ['برج إيفل']), false);
});

test('choose pass after prior guesses without confusing بَاص, بَأس and traffic signs', () => {
  for (const text of ['باس', 'پاس', 'تفاح موز باسس', 'تفاح تخطي', 'تخطي هذا السؤال', 'skip the question']) {
    assert.ok(isPass(text), text);
  }
  for (const text of ['باص', 'الباص', 'بأس', 'لا بأس', 'لا تخطي', 'باس جيتار',
    'جيتار باس', 'الغيتار باس', 'ممنوع التجاوز', 'ممنوع التخطي', 'نهاية منع التجاوز']) {
    assert.equal(isPass(text), false, text);
  }
  assert.equal(decideVoice(['تفاح موز باسس'], ['عنب']), 'pass');
  assert.equal(decideVoice(['باس', 'باص'], ['حافلة']), 'answer');
  assert.equal(decideVoice(['باص', 'باس'], ['عنب']), null);
  assert.equal(decideVoice(['باص', 'باس'], ['حافلة']), 'answer');
  assert.equal(decideVoice(['باس'], ['حافلة']), 'pass');
  assert.equal(decideVoice(['تخطي', 'قرد'], ['قرد']), 'pass');
  assert.equal(decideVoice(['ممنوع التجاوز'], ['ممنوع التجاوز']), 'answer');
  assert.equal(decideVoice([null, 'مرحبا'], ['قرد']), null);
});

test('number qualifiers on speed signs retain meaning across numerals and pronunciation', () => {
  assert.ok(matches(['سرعة ٨٠'], ['سرعة 80']));
  assert.ok(matches(['سرعة ۴۰'], ['سرعة دنيا 40']));
  assert.ok(matches(['سرعة ستين'], ['سرعة 60']));
  assert.ok(matches(['تمانين'], ['سرعة 80']));
  assert.ok(matches(['سرعة مية'], ['سرعة 100']));
  assert.equal(matches(['حد السرعة 60'], ['سرعة 80', 'حد السرعة']), false);
  assert.equal(matches(['حد السرعة ستين'], ['سرعة 80', 'حد السرعة']), false);
  assert.equal(matches(['حد السرعة ۶۰'], ['سرعة 80', 'حد السرعة']), false);
});

for (const path of ['../server/questions.json', '../public/questions.json']) {
  for (const { n, items } of require(path).categories) {
    test(`every registered answer and unrelated negative checks: ${path} – ${n}`, () => {
      assert.ok(items.length > 0);
      for (const { a } of items) {
        assert.ok(a.length > 0);
        for (const alias of a) assert.equal(decideVoice([alias], a), 'answer', `registered alias: ${alias}`);
        assert.equal(decideVoice(['مرحبا كيف حالك', 'ضباب وردي على المريخ', 'عسدفغح'], a), null, a[0]);
      }
    });
  }
}
