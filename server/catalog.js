const fs = require('node:fs');
const path = require('node:path');
const { prepareFlags, prepareMaps } = require('./geography');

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
      ...categories.map(category => {
        if (category.n === 'معالم')
          return { ...category, items: [...category.items, ...worldLandmarks].filter(item => !excluded.has(item.img)).concat(items) };
        if (category.n === 'فواكه') return { ...category, items: category.items.map(card => {
          if (card.img === 'img/library-a37185be855c6af63a50017c.webp') return { ...card, a: [...card.a,'توت','توت ابيض','توت الشجر'] };
          if (['img/fruit-01.webp','img/fruit-22.webp'].includes(card.img)) return { ...card, a: card.a.filter(name=>name!=='توت') };
          return card;
        }) };
        if (category.n === 'لوحات مرورية') return require('./traffic-easy.json');
        if (category.n === 'آلات موسيقية') return require('./instruments-easy.json');
        if (category.n === 'أعلام') return prepareFlags(category, require('./arab-flags-extra.json'));
        return category;
      }),
      require('./vegetables.json'),
      require('./toys-games.json'),
      prepareMaps(require('./country-maps.json')),
    ],
  };
}

module.exports = { loadCatalog };
