// الطريقة اليدوية (الأضمن): ضع صورك بنفسك ثم شغّل:  node scripts/build-from-folder.js
// الهيكل:   public/raw/<🦁 حيوانات>/<فيل>.jpg      ← اسم الملف = الإجابة
//           public/raw/<🦁 حيوانات>/<جمل_ناقة>.jpg ← "_" تفصل بين الإجابات المقبولة
// اسم المجلد: إيموجي ثم مسافة ثم اسم الفئة (الإيموجي اختياري)
const fs = require('fs'), path = require('path');
const raw = path.join(__dirname, '..', 'public', 'raw'), out = path.join(__dirname, '..', 'public');
fs.mkdirSync(path.join(out, 'img'), { recursive: true });
const result = { categories: [] };
fs.readdirSync(raw, { withFileTypes: true }).filter(d => d.isDirectory()).forEach((d, ci) => {
  const m = d.name.match(/^(\p{Extended_Pictographic}\S*)\s+(.+)$/u);
  const cat = { n: m ? m[2] : d.name, e: m ? m[1] : '❓', items: [] };
  fs.readdirSync(path.join(raw, d.name)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).forEach((f, n) => {
    const ext = path.extname(f), dest = `img/c${ci}-${n}${ext}`;
    fs.copyFileSync(path.join(raw, d.name, f), path.join(out, dest));
    cat.items.push({ img: dest, a: path.basename(f, ext).split('_').map(s => s.trim()), credit: 'صورة خاصة بالمطوّر' });
  });
  result.categories.push(cat);
  console.log(cat.e, cat.n, cat.items.length, 'صورة');
});
fs.writeFileSync(path.join(out, 'questions.json'), JSON.stringify(result, null, 1));
