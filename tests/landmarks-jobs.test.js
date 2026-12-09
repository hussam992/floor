const test = require('node:test');
const assert = require('node:assert/strict');
const { categories } = require('../server/catalog').loadCatalog();
const { matches, decideVoice } = require('../server/answers');

const cards = (name) => categories.find(category => category.n === name).items;
const card = (name, aliases) => cards(name).find(item => item.a.some(value => aliases.includes(value)));

test('expanded professions and landmarks retain distinct canonical spoken answers', () => {
  assert.ok(cards('مهن').length >= 24);
  assert.equal(cards('معالم').length, 30);
  assert.equal(cards('معالم').filter(item=>item.img.startsWith('img/landmark-easy-') && item.license && item.licenseUrl).length,8);
  assert.ok(cards('معالم').every(item=>/^img\/landmark-(clear|world|easy)-/.test(item.img)));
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
    [['أهرامات الجيزة'],['الأهرامات','أهرامات مصر'],['مصر','هرم','أبو الهول']],
    [['أبو الهول'],['تمثال أبو الهول','أبو هول'],['تمثال','أهرامات الجيزة']],
    [['سور الصين العظيم'],['سور الصين','جدار الصين العظيم'],['الصين','سور']],
    [['تاج محل'],['تاج المحل','ضريح تاج محل'],['الهند','تاج']],
    [['المسجد النبوي'],['الحرم النبوي','القبة الخضراء'],['مسجد','المدينة']],
    [['قبة الصخرة'],['قبه الصخره','القبة الذهبية بالقدس'],['مسجد','القدس','المسجد النبوي']],
    [['ساعة مكة'],['برج الساعة بمكة','ساعة مكه'],['ساعة','مكة','بيغ بن']],
    [['جسر البرج'],['تاور بريدج','جسر برج لندن'],['لندن','جسر البوابة الذهبية']],
    [['شلالات نياغارا'],['نيغارا','نياجارا','شلالا نياجارا','شلالا نيغارا','شلالات نيغارا','شلال نياجارا'],['شلال','شلالات','كندا','نيويورك','شلالات فيكتوريا']],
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

test('the targeted deck changes leave all other categories intact', () => {
  const base = require('../server/questions.json').categories;
  assert.deepEqual(categories.filter(c=>!['معالم','خضار','أبطال ومقاتلون','آلات موسيقية','أعلام','خرائط البلدان','لوحات مرورية','ألعاب وتسلية','فواكه'].includes(c.n)), base.filter(c=>!['معالم','آلات موسيقية','أعلام','لوحات مرورية','فواكه'].includes(c.n)));
  const {removed}=require('../server/landmarks-easy.json');
  assert.equal(removed.length,8);
  assert.ok(removed.every(p=>!cards('معالم').some(x=>x.img===p)));
  assert.deepEqual(cards('معالم').slice(0, 11), base.find(c=>c.n === 'معالم').items);
  for (const item of cards('معالم')) {
    for (const alias of item.a) assert.equal(decideVoice([alias],item.a),'answer',alias);
  }
});
