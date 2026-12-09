// Geographic sections are ordered for both decks. Arab League membership
// takes priority over continent so an Arab African country occurs only once.
const ARAB = 'sa jo ps eg ae iq sy lb kw qa om bh ye ma dz tn ly sd mr so dj km'.split(' ');
const EUROPE = 'fr gb it es de gr pt nl ch at be pl se no dk fi ie ua ru'.split(' ');
const AFRICA = new Set('dz ao bj bw bf bi cv cm cf td km cg cd dj eg gq er sz et ga gm gh gn gw ci ke ls lr ly mg mw ml mr mu ma mz na ne ng rw st sn sc sl so za ss sd tz tg tn ug zm zw'.split(' '));
const REGIONS = ['arab','europe','africa','world'];
const codeOfFlag = ({img}) => img.match(/-([a-z]{2})\.webp$/)?.[1];

function assignRegion(code, originalRegion) {
  if (ARAB.includes(code)) return 'arab';
  if (originalRegion === 'europe' || EUROPE.includes(code)) return 'europe';
  return AFRICA.has(code) ? 'africa' : 'world';
}

function group(category, items) {
  const ordered = items.sort((a,b)=>REGIONS.indexOf(a.region)-REGIONS.indexOf(b.region));
  const regions = REGIONS.map(key=>({key,count:ordered.filter(card=>card.region===key).length}));
  return {...category, ordered:true, regions, items:ordered};
}
function prepareFlags(category, additions) {
  return group(category, [...category.items, ...additions].map(card=>({...card,region:assignRegion(codeOfFlag(card))})));
}
function prepareMaps(category) {
  return group(category,category.items.map(card=>({...card,region:assignRegion(card.iso2.toLowerCase(),card.region)})));
}
function rotateDeck(items, offset=0) {
  if (!items.length) return [];
  const at=offset%items.length;
  return items.slice(at).concat(items.slice(0,at));
}

module.exports={ARAB, REGIONS, prepareFlags, prepareMaps, rotateDeck};
