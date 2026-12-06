// تشغيل:  PEXELS_KEY=xxxx node scripts/fetch-images.js
// يتطلب Node 18+. المفتاح مجاني من https://www.pexels.com/api/
const fs = require('fs'), path = require('path');
const KEY = process.env.PEXELS_KEY;
if (!KEY) { console.error('ضع PEXELS_KEY'); process.exit(1); }
const seed = require('./seed.json');
const out = path.join(__dirname, '..', 'public');
fs.mkdirSync(path.join(out, 'img'), { recursive: true });
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

(async () => {
  const result = { categories: [] };
  for (const c of seed.categories) {
    const cat = { n: c.n, e: c.e, items: [] };
    for (const it of c.items) {
      const r = await fetch('https://api.pexels.com/v1/search?per_page=3&orientation=landscape&query=' + encodeURIComponent(it.q), { headers: { Authorization: KEY } });
      if (!r.ok) { console.warn('فشل البحث:', it.q, r.status); continue; }
      const photo = (await r.json()).photos?.[0];
      if (!photo) { console.warn('لا نتيجة:', it.q); continue; }
      const file = 'img/' + slug(it.q) + '.jpg';
      const buf = Buffer.from(await (await fetch(photo.src.large)).arrayBuffer());
      fs.writeFileSync(path.join(out, file), buf);
      cat.items.push({ img: file, a: it.a, alt: photo.alt, credit: `Photo by ${photo.photographer} on Pexels`, source: photo.url });
      console.log('✔', it.q, '→', file);
      await new Promise(r => setTimeout(r, 400)); // احترام حدود الطلبات
    }
    result.categories.push(cat);
  }
  fs.writeFileSync(path.join(out, 'questions.json'), JSON.stringify(result, null, 1));
  console.log('تم. راجع الصور يدوياً (احذف أي صورة غامضة أو فيها نص يكشف الإجابة) ثم شغّل: npm start');
})();
