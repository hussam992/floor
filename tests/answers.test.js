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

test('opt-in child mode accepts the two letter pairs in both directions and whole phrases', () => {
  const mode={childPronunciation:true};
  for(const [heard, answer] of [
    ['أثد','أسد'], ['مسلس','مثلث'], ['زهب','ذهب'], ['هذا زهب','ذهب'],
    ['كأث العالم','كأس العالم'], ['الذرافة','الزرافة'],
  ]) {
    assert.equal(decideVoice([heard],[answer]),null,heard);
    assert.equal(decideVoice([heard],[answer],mode),'answer',heard);
  }
});
test('child matching never accepts partial, negated, extra words or lower hypotheses', () => {
  const mode={childPronunciation:true};
  for(const [batch,answer] of [
    [['أثد'],'أسد البحر'], [['مش أثد'],'أسد'], [['أثد البحر'],'أسد'],
    [['غلط','أثد'],'أسد'], [['ثن'],'سن'], [['سراسه'],'ذراعة'],
    [['سروس'],'ثروثث'],
  ]) assert.equal(decideVoice(batch,[answer],mode),null,batch.join('|'));
  assert.equal(decideVoice(['أثد تخطي'],['أسد'],mode),'pass');
  assert.equal(decideVoice(['باص'],['أسد'],mode),null);
});
test('a known answer from another image takes precedence over a child sound-alike', () => {
  const target={a:['ذهب']}, other={a:['زهب']};
  assert.equal(decideVoice(['زهب'],target.a,{childPronunciation:true,cards:[target,other],
    current:target,getAliases:card=>card.a}),null);
  assert.equal(decideVoice(['زهب'],other.a,{childPronunciation:true,cards:[target,other],
    current:other,getAliases:card=>card.a}),'answer');
});

function onCard(phrases,current,final=true){
  return {childPronunciation:true,final,cards:phrases,current,getAliases:card=>card.a};
}
test('complete snippets start at three letters, after final recognition only',()=>{
  const apple={a:['تفاح']},orange={a:['برتقال']},razor={a:['ماكينة حلاقة']};
  const cards=[apple,orange,razor];
  assert.equal(decideVoice(['برت'],orange.a,onCard(cards,orange)),'answer');
  assert.equal(decideVoice(['قال'],orange.a,onCard(cards,orange)),'answer');
  assert.equal(decideVoice(['حلاقة'],razor.a,onCard(cards,razor)),'answer');
  assert.equal(decideVoice(['بر'],orange.a,onCard(cards,orange)),null);
  assert.equal(decideVoice(['برت'],orange.a,onCard(cards,orange,false)),null);
  assert.equal(decideVoice(['برتقال'],orange.a,onCard(cards,orange,false)),'answer');
});
test('shortcuts cannot pick between rival cards, skip, or admit generic and negative fragments',()=>{
  const eiffel={a:['برج إيفل']},pisa={a:['برج بيزا']},car={a:['سيارة إسعاف']},fire={a:['سيارة إطفاء']};
  const sea={a:['بحر قزوين']},anotherSea={a:['بحر الشمال']};
  const cards=[eiffel,pisa,car,fire,sea,anotherSea];
  for(const [spoken,target] of [['برج',eiffel],['سيار',car],['بحر',sea],['مش إيف',eiffel],['باص',car],['شيء إيف',eiffel]]) {
    assert.equal(decideVoice([spoken],target.a,onCard(cards,target)),null,spoken);
  }
  const b={a:['برتقالي']}, a={a:['برتقال']}, pair=[a,b];
  assert.equal(decideVoice(['برت'],a.a,onCard(pair,a)),null);
  assert.equal(decideVoice(['برتقال'],b.a,onCard(pair,b)),null);
  assert.equal(decideVoice(['باس'],eiffel.a,onCard(cards,eiffel)),'pass');
});
