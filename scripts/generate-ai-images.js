// توليد صور أسئلة بالذكاء الاصطناعي (OpenAI Images API) ودمجها في public/questions.json
// تشغيل:  OPENAI_API_KEY=sk-... npm run ai          (Node 18+)
// اختياري: AI_MODEL=gpt-image-1  AI_QUALITY=low|medium|high  AI_SIZE=1536x1024
// ملاحظة: الاستدعاء يُحاسَب على حسابك في OpenAI. راجع الأسعار الحالية قبل توليد أعداد كبيرة.
const fs = require('fs'), path = require('path');
const KEY = process.env.OPENAI_API_KEY;
if (!KEY) { console.error('ضع OPENAI_API_KEY'); process.exit(1); }
const MODEL = process.env.AI_MODEL || 'gpt-image-1', QUALITY = process.env.AI_QUALITY || 'low', SIZE = process.env.AI_SIZE || '1536x1024';
const seed = require('./ai-seed.json');
const pub = path.join(__dirname, '..', 'public'), qFile = path.join(pub, 'questions.json');
fs.mkdirSync(path.join(pub, 'img'), { recursive: true });
const data = fs.existsSync(qFile) ? JSON.parse(fs.readFileSync(qFile, 'utf8')) : { categories: [] };
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

(async () => {
  for (const c of seed.categories) {
    let cat = data.categories.find(x => x.n === c.n);
    if (!cat) data.categories.push(cat = { n: c.n, e: c.e, items: [] });
    for (const it of c.items) {
      const rel = `img/ai-${slug(c.n === 'أكلات' ? 'food' : c.n)}-${slug(it.q)}.jpg`, file = path.join(pub, rel);
      if (!fs.existsSync(file)) {
        const r = await fetch('https://api.openai.com/v1/images/generations', {
          method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: MODEL, prompt: `${it.q}. ${seed.style}`, size: SIZE, quality: QUALITY, output_format: 'jpeg', output_compression: 82, n: 1 })
        });
        const j = await r.json();
        if (!r.ok || !j.data || !j.data[0].b64_json) { console.warn('فشل:', it.q, JSON.stringify(j.error || j).slice(0, 200)); continue; }
        fs.writeFileSync(file, Buffer.from(j.data[0].b64_json, 'base64'));
        console.log('✔', it.q);
      }
      if (!cat.items.some(x => x.img === rel)) cat.items.push({ img: rel, a: it.a, credit: 'صورة مولّدة بالذكاء الاصطناعي', source: 'ai:' + it.q });
    }
  }
  fs.writeFileSync(qFile, JSON.stringify(data, null, 1));
  console.log('تم. راجع الصور يدوياً: احذف أي صورة خاطئة أو فيها كتابة من public/questions.json');
})();
