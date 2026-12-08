const fs = require('node:fs');
const path = require('node:path');

const catalogFile = path.join(__dirname, 'questions.json');

function loadCatalog() {
  const hasPhotos = fs.existsSync(catalogFile);
  const source = hasPhotos ? catalogFile : path.join(__dirname, 'fallback.json');
  const { categories } = JSON.parse(fs.readFileSync(source, 'utf8'));
  // The add-on belongs to landmarks only. The base question catalog is never rewritten.
  if (!hasPhotos) return { categories, hasPhotos };
  const worldLandmarks = require('./landmarks-extra.json');
  return {
    hasPhotos,
    categories: categories.map(category => category.n === 'معالم'
      ? { ...category, items: [...category.items, ...worldLandmarks] }
      : category),
  };
}

module.exports = { loadCatalog };
