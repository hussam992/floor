// بدون مفتاح API: يجلب صوراً من Wikimedia Commons بتراخيص حرة (CC0 / Public Domain / CC BY / CC BY-SA)
// تشغيل:  node scripts/fetch-commons.js     (Node 18+)
const fs = require('fs'), path = require('path');
const UA = 'TheFloorGame/0.2 (غيّر هذا إلى بريدك: you@example.com)';
const seed = require('./seed.json');
const out = path.join(__dirname, '..', 'public');
fs.mkdirSync(path.join(out, 'img'), { recursive: true });
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const strip = h => (h || '').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
const FREE = /^(CC0|Public domain|PD|CC BY(-SA)?\b)/i;
const BAD = /\b(map|logo|diagram|drawing|painting|stamp|coat of arms|flag of|poster|cartoon|icon)\b/i;

async function search(q) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', generator: 'search', gsrsearch: q + ' filetype:bitmap', gsrnamespace: 6, gsrlimit: 15, prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: 900 })
    .forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await (await fetch(u, { headers: { 'User-Agent': UA } })).json();
  return Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
}

(async () => {
  const result = { categories: [] };
  for (const c of seed.categories) {
    const cat = { n: c.n, e: c.e, items: [] };
    for (const it of c.items) {
      const pages = await search(it.q);
      const p = pages.find(p => {
        const i = p.imageinfo?.[0]; if (!i) return false;
        const lic = i.extmetadata?.LicenseShortName?.value || '';
        return i.mime === 'image/jpeg' && i.width >= 800 && i.height >= 500 && i.width / i.height < 2 && FREE.test(lic) && !BAD.test(p.title);
      });
      if (!p) { console.warn('لا نتيجة مناسبة:', it.q); continue; }
      const i = p.imageinfo[0], m = i.extmetadata;
      const file = 'img/' + slug(it.q) + '.jpg';
      const r = await fetch(i.thumburl, { headers: { 'User-Agent': UA } });
      if (!r.ok) { console.warn('فشل التحميل:', it.q, r.status); continue; }
      fs.writeFileSync(path.join(out, file), Buffer.from(await r.arrayBuffer()));
      cat.items.push({ img: file, a: it.a, alt: p.title, credit: `${strip(m.Artist?.value) || 'Unknown'} — Wikimedia Commons — ${m.LicenseShortName.value}`, source: i.descriptionurl });
      console.log('✔', it.q, '→', p.title);
      await new Promise(r => setTimeout(r, 500));
    }
    result.categories.push(cat);
  }
  fs.writeFileSync(path.join(out, 'questions.json'), JSON.stringify(result, null, 1));
  console.log('تم. راجع الصور يدوياً (حقل alt فيه اسم الملف الأصلي) واحذف غير المناسب.');
})();
