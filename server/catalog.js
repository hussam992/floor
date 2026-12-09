const fs = require('node:fs');
const path = require('node:path');

const catalogFile = path.join(__dirname, 'questions.json');

function loadCatalog() {
  const hasPhotos = fs.existsSync(catalogFile);
  const source = hasPhotos ? catalogFile : path.join(__dirname, 'fallback.json');
  const { categories } = JSON.parse(fs.readFileSync(source, 'utf8'));
  if (!hasPhotos) return { categories, hasPhotos };
  // Keep original cards and credits intact in the source catalog; select an
  // easier active landmark deck and add vegetables as a separate category.
  const worldLandmarks = require('./landmarks-extra.json');
  const { removed, items } = require('./landmarks-easy.json');
  const excluded = new Set(removed);
  return {
    hasPhotos,
    categories: [
      ...categories.map(category => category.n === 'معالم'
        ? { ...category, items: [...category.items, ...worldLandmarks].filter(item => !excluded.has(item.img)).concat(items) }
        : category.n === 'آلات موسيقية'
          ? require('./instruments-easy.json')
          : category),
      require('./vegetables.json'),
      require('./hero-fighters.json'),
    ],
  };
}

module.exports = { loadCatalog };
