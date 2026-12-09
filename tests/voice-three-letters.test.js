const test = require('node:test');
const assert = require('node:assert/strict');
const { decideVoice, matches } = require('../public/answers');

function set(...aliases) {
  return aliases.map(a => ({ a: Array.isArray(a) ? a : [a] }));
}
function hear(spoken, current, cards, final = true) {
  return decideVoice(Array.isArray(spoken) ? spoken : [spoken], current.a,
    { childPronunciation: true, final, current, cards, getAliases: card => card.a });
}

test('finished unique clips allow three-letter starts and two-letter ends, but not two-letter starts', () => {
  const [orange, apple, kiwi] = set('برتقال', 'تفاح', 'كيوي');
  const cards = [orange, apple, kiwi];
  for (const [spoken, card] of [['برت', orange], ['قال', orange], ['فاح', apple], ['اح', apple], ['يوي', kiwi], ['وي', kiwi]]) {
    assert.equal(hear(spoken, card, cards), 'answer', spoken);
    assert.equal(hear(spoken, card, cards, false), null, spoken);
  }
  assert.equal(hear('بر', orange, cards), null);
  assert.equal(hear('ال', orange, cards), null);
  assert.equal(hear('تف', apple, cards), null);
  assert.equal(hear('ح', apple, cards), null);
});

test('real road cards accept a unique two-letter ending, not a rival/common ending or an incomplete start', () => {
  const { items: cards } = require('../server/traffic-easy.json');
  const find = name => cards.find(card => card.a[0] === name);
  const curve = find('متعرج'), tunnel = find('نفق'), roundabout = find('دوار');
  assert.equal(hear('متع', curve, cards), 'answer');
  assert.equal(hear('رج', curve, cards), 'answer');
  assert.equal(hear('رج', curve, cards, false), null);
  assert.equal(hear(['كلام بعيد', 'رج'], curve, cards), null);
  assert.equal(hear('مت', curve, cards), null);
  assert.equal(hear('فق', tunnel, cards), 'answer');
  assert.equal(hear('ار', roundabout, cards), null, 'other traffic words end in ار');
  assert.equal(hear('طب', find('مطب'), cards), null, 'generic spoken word, not enough to score');
  assert.equal(hear('قف', find('قف'), cards, false), 'answer', 'exact short word works immediately');
  assert.equal(hear('قف', find('مواقف'), cards), null, 'belongs to the stop card');
  assert.equal(hear('مش رج', curve, cards), null);
  assert.equal(hear('رج سريع', curve, cards), null);
});

test('new short endings cannot bypass protected qualifiers or numeric speed',()=>{
  const cards = set('بصل أخضر', 'بطاطا حلوة', 'ممنوع الوقوف', ['سرعة 60', 'ستون']);
  for (const [fragment, card] of [['ضر',cards[0]],['وه',cards[1]],['وف',cards[2]],['ون',cards[3]]]) {
    assert.equal(hear(fragment,card,cards),null,fragment);
  }
});

test('first or last three anchored letters tolerate a small misrecognition, only for the top final result', () => {
  const cards = set('برتقال', 'المستكشفات', 'شلالات نياغارا', 'نيكولوديون');
  for (const [heard, answer] of [
    ['برتقاله', cards[0]], ['برتقل', cards[0]], ['برشقال', cards[0]],
    ['مستكشفت', cards[1]], ['شلالات نياغاتا', cards[2]], ['نيكولوذيان', cards[3]],
    ['هذا برتقاله', cards[0]],
  ]) {
    assert.equal(hear(heard, answer, cards), 'answer', heard);
    assert.equal(hear(heard, answer, cards, false), null, heard);
    assert.equal(hear(['الكلام بعيد', heard], answer, cards), null, heard);
  }
  assert.equal(matches(['برتقاله'], cards[0].a), false, 'plain exact matcher must not broaden');
  assert.equal(hear('برتقال', cards[0], cards, false), 'answer', 'exact remains immediate');
});

test('the rest must be similar; the three letters alone do not unlock unrelated whole words', () => {
  const cards = set('برتقال', 'شلالات نياغارا', 'برج إيفل');
  for (const [heard, answer] of [
    ['برتسورك', cards[0]], ['قصفقال', cards[0]], ['برتقالسرعة', cards[0]],
    ['نياغاو', cards[1]], ['كلمات نياغارا', cards[1]], ['شلالت نياغاتا', cards[1]],
    ['نياغاتا كلام', cards[1]], ['مش برتقاله', cards[0]], ['برج', cards[2]],
    ['شلالات زائره', cards[1]],
  ]) assert.equal(hear(heard, answer, cards), null, heard);
});

test('known other answers or similarly close rivals prevent approximate selection', () => {
  const [a,b] = set('ريتارا','ريتاما');
  assert.equal(hear('ريتاتا', a, [a,b]), null);
  assert.equal(hear('ريتاتا', b, [a,b]), null);
  assert.equal(hear('ريتارا', b, [a,b]), null);
  assert.equal(hear('ريتارا', a, [a,b]), 'answer');
  const [storm, lake] = set('ريتارات', 'ريتاتاوي');
  assert.equal(hear('ريتاتا', storm, [storm,lake]), null, 'existing fragment of a rival card blocks a close match');
});

test('protected modifiers, negations, and speed controls retain their established meanings', () => {
  const speed = set(['سرعة 60', 'ستون'], ['سرعة 80', 'ثمانون']);
  for (const heard of ['سرعة 80', 'سرعه ثمانون', 'ستوني', 'تين', 'ستو', 'مش ستون']) {
    assert.equal(hear(heard, speed[0], speed), null, heard);
  }
  const [base,electric] = set('جيتار','جيتار كهربائي');
  assert.equal(hear('جيتار كهرباني', electric, [base,electric]), null);
  assert.equal(hear('جيتار كهربائي', base, [base,electric]), null);
  assert.equal(hear('جيتار كهربائي', electric, [base,electric]), 'answer');
  const traffic = set('قف', 'ممنوع الوقوف', 'مواقف سيارات');
  assert.equal(hear('ممنوع الوقوفي', traffic[0], traffic), null);
  assert.equal(hear('ممنوع الوقوفي', traffic[1], traffic), null);
  assert.equal(hear('ممنوع الوقوف', traffic[1], traffic), 'answer');
  assert.equal(hear('تخطي', traffic[1], traffic), 'pass');
});
