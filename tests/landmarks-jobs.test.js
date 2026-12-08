const test = require('node:test');
const assert = require('node:assert/strict');
const { categories } = require('../server/questions.json');
const { matches, decideVoice } = require('../server/answers');

const cards = (name) => categories.find(category => category.n === name).items;
const card = (name, aliases) => cards(name).find(item => item.a.some(value => aliases.includes(value)));

test('expanded professions and landmarks retain distinct canonical spoken answers', () => {
  assert.ok(cards('مهن').length >= 24);
  assert.equal(cards('معالم').length, 11);
  assert.ok(cards('معالم').every(item=>item.img.startsWith('img/landmark-clear-')));
  for (const category of ['مهن', 'معالم']) {
    const deck = cards(category);
    for (const item of deck) {
      assert.equal(decideVoice([item.a[0]], item.a), 'answer', item.a[0]);
      for (const different of deck.filter(other => other !== item)) {
        assert.equal(matches([different.a[0]], item.a), false, `${different.a[0]} → ${item.a[0]}`);
      }
    }
  }
  assert.equal(cards('أكلات').length,40);
  assert.equal(cards('اختراعات').length,50);
});

test('familiar landmark names work without accepting a generic building or a city', () => {
  const examples=[
    [['برج إيفل','برج ايفل'],['إيفل','برج ايفل','برج إفيل'],['برج','باريس']],
    [['تمثال الحرية'],['تمثال الحريه'],['تمثال','نيويورك']],
    [['بيغ بن','بيج بن','ساعة بيغ بن'],['بيج بن','ساعة لندن'],['ساعة','لندن']],
    [['الكولوسيوم'],['كولوزيوم روما','الكوليسيوم','مدرج روما القديم'],['روما','مدرج']],
    [['برج خليفة','برج خليفه'],['برج خليفه'],['برج','دبي']],
    [['برج بيزا المائل','برج بيزا'],['برج بيزا','البرج المائل'],['برج']],
  ];
  for (const [label, yes, no] of examples) {
    const item=card('معالم',label);
    assert.ok(item, label.join(' | '));
    for(const text of yes)assert.equal(matches([text],item.a),true,`${item.a[0]}: ${text}`);
    for(const text of no)assert.equal(matches([text],item.a),false,`${item.a[0]}: ${text}`);
  }
});
