// Guaranteed sequence for the two geography decks. Keep the starting region
// consistent; moving to a different room or starting a fresh game resets it.
const ARAB = 'sa jo ps eg ae iq sy lb kw qa om bh ye ma dz tn ly sd mr so dj km'.split(' ');
const EUROPE = 'fr gb it es de gr pt nl ch at be pl se no dk fi ie ua ru'.split(' ');
const GEO = new Set(['أعلام', 'خرائط البلدان']);

function prepareFlags(category, additions) {
  const codeOf = ({img}) => img.match(/-([a-z]{2})\.webp$/)?.[1];
  const rank = (code, group) => {
    const i = group.indexOf(code);
    return i < 0 ? 100 : i;
  };
  const items = [...category.items, ...additions].map(card => {
    const code = codeOf(card);
    return {...card, region:ARAB.includes(code) ? 'arab' : EUROPE.includes(code) ? 'europe' : 'world'};
  });
  items.sort((a,b)=>(rank(codeOf(a),ARAB)-rank(codeOf(b),ARAB))||(rank(codeOf(a),EUROPE)-rank(codeOf(b),EUROPE)));
  return {...category, ordered:true, items};
}

function prepareMaps(category) {
  const group = {arab:0, europe:1, world:2};
  return {...category, ordered:true, items:[...category.items].sort((a,b)=>group[a.region]-group[b.region])};
}

function rotateDeck(items, offset=0) {
  if (!items.length) return [];
  const at=offset%items.length;
  return items.slice(at).concat(items.slice(0,at));
}

module.exports={ARAB, GEO, prepareFlags, prepareMaps, rotateDeck};
