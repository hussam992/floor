(() => {
'use strict';

function normalize(value, foldAlef = true, stripArticle = true) {
  if (typeof value !== 'string') return '';
  let text = value.normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g, '');
  if (foldAlef) text = text.replace(/[أإآٱ]/g, 'ا');
  text = text.replace(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) & 15)).replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  return stripArticle ? text.replace(/(^| )ال(?=\S)/g, '$1') : text;
}
const norm = value => normalize(value);
const words = value => value ? value.split(' ') : [];

// Dialect and loanword substitutions are scoped to known concepts. Applying
// sound-alike letter swaps globally can accept another real Arabic word.
const groups = [
  ['طماطم', 'بندورة', 'طماطة', 'قوطة'], ['بطاطا', 'بطاطس'],
  ['بوشار', 'فشار', 'بوب كورن'], ['ذرة', 'درة'], ['سيارة', 'عربية', 'موتر'],
  ['ديك', 'ديك ذكر'], ['دراجة', 'بسكليت', 'عجلة'],
  ['هاتف', 'جوال', 'موبايل', 'تلفون'], ['مطرقة', 'شاكوش', 'جاكوش'],
  ['فراولة', 'فريز'], ['طائرة', 'طيارة', 'تيارة'],
  ['برجر', 'برغر', 'همبرغر', 'هامبرغر', 'همبرجر', 'هامبرجر', 'burger'],
  ['دونات', 'دونت', 'دونوت', 'donut', 'doughnut'],
  ['كيك', 'كيكة', 'كعكة', 'تورتة', 'كيكة شوكولاتة', 'كيك شوكولاتة', 'كعكة شوكولاتة'],
  ['صاروخ', 'ساروخ'], ['ضبع', 'دبع'], ['ثعلب', 'سعلب', 'تعلب'],
  ['ذئب', 'زئب', 'دئب'], ['قطة', 'كطة', 'گطة'],
  ['حافلة', 'باص', 'اتوبيس', 'اوتوبيس'],
  ['غيتار', 'جيتار', 'كيتار', 'قيتار', 'گيتار', 'قيثار', 'غيتاره', 'جيتاره', 'كيتاره', 'guitar',
    'جيتار صوتي', 'غيتار صوتي', 'كيتار صوتي', 'جيتار أكوستيك', 'جيتار كلاسيكي', 'قيثارة إسبانية',
    'acoustic guitar', 'classical guitar'],
  ['جيتار كهربائي', 'غيتار كهربائي', 'كيتار كهربائي', 'گيتار كهربائي', 'جيتار كهربا', 'جيتار كهرباء',
    'جيتار إلكتروني', 'قيثار كهربائي', 'electric guitar'],
  ['تركيا', 'turkey', 'türkiye', 'turkiye', 'توركيا'],
  ['بيتزا', 'بتزا', 'بيتسا', 'بيزا', 'pizza'], ['تلفزيون', 'تلفاز', 'تليفزيون', 'tv'],
  ['فيديو', 'ڤيديو'], ['فولكس فاغن', 'فولكس واجن'],
  ['هليكوبتر', 'هيليكوبتر', 'هليكبتر', 'هيلكوبتر', 'مروحية', 'طائرة مروحية', 'طيارة مروحية', 'تيارة مروحية', 'helicopter'],
  ['سيارة ليموزين', 'ليموزين', 'لموزين', 'ليموزن', 'ليموزينه', 'limousine'],
  ['سيارة إسعاف', 'اسعاف', 'عربية اسعاف', 'ambulance'],
  ['سيارة إطفاء', 'اطفاء', 'شاحنة اطفاء', 'مطافي', 'fire truck'],
  ['فلسطين', 'دولة فلسطين', 'palestine'], ['سويسرا', 'سويسره', 'switzerland'],
  ['المكسيك', 'مكسيك', 'mexico'], ['حفارة', 'حفار', 'باجر', 'بوكلين', 'بوكلاين'],
  ['بلدوزر', 'بلدوزير', 'bulldozer'], ['عبد الله', 'عبدالله'],
];
const groupsByAlias = new Map();
for (const group of groups.map(group => [...new Set(group.map(norm))])) {
  for (const alias of group) {
    if (!groupsByAlias.has(alias)) groupsByAlias.set(alias, []);
    groupsByAlias.get(alias).push(group);
  }
}

// When a more specific, conflicting concept is spoken, do not let its shorter
// alias accidentally match another image (e.g. an electric guitar as an acoustic one).
const fruitBerryPhrases = ['توت أبيض','توت أحمر','توت أزرق','توت أسود','توت بري','توت العليق','توت الشجر'].map(norm);
const berrySpoken = new Set(fruitBerryPhrases);
const protectedPhrases = [
  ...fruitBerryPhrases,
  'جيتار كهربائي', 'غيتار كهربائي', 'كيتار كهربائي', 'گيتار كهربائي', 'جيتار كهربا', 'جيتار كهرباء',
  'جيتار إلكتروني', 'قيثار كهربائي', 'electric guitar',
  'جيتار صوتي', 'غيتار صوتي', 'كيتار صوتي', 'جيتار أكوستيك', 'جيتار كلاسيكي', 'قيثارة إسبانية',
  'acoustic guitar', 'classical guitar', 'باس جيتار', 'غيتار باس', 'جيتار باس', 'bass guitar',
  'طائرة مروحية', 'طيارة مروحية', 'تيارة مروحية',
  'سيارة إسعاف', 'عربية إسعاف', 'سيارة إطفاء', 'سيارة ليموزين', 'سيارة لموزين', 'سيارة ليموزن', 'سيارة ليموزينه',
  'بان كيك', 'بان كايك', 'كيكة شوكولاتة', 'كيك شوكولاتة', 'كعكة شوكولاتة',
  'بصل أخضر', 'بصل ربيعي', 'بطاطا حلوة', 'بطاطس حلوة', 'ملفوف بروكسل', 'كرنب بروكسل',
].map(norm);
const protectedByFirstWord = new Map();
for (const phrase of protectedPhrases) {
  const tokens = words(phrase);
  if (!protectedByFirstWord.has(tokens[0])) protectedByFirstWord.set(tokens[0], []);
  protectedByFirstWord.get(tokens[0]).push({ phrase, tokens });
}
const negators = new Set(['لا', 'ولا', 'ما', 'ليس', 'ليست', 'مش', 'مو', 'مب', 'ماهو', 'ماهي', 'ماشي', 'بدون', 'غير', 'not', 'no'].map(norm));
const fillers = new Set(['هذا', 'هذه', 'هاد', 'هاي', 'هو', 'هي', 'انه', 'انها', 'a', 'an', 'the'].map(norm));
function negated(tokens, start) {
  let i = start - 1;
  while (i >= 0 && i >= start - 3 && fillers.has(tokens[i])) i--;
  return negators.has(tokens[i]);
}
function tokensAt(tokens, pattern, start) {
  return start + pattern.length <= tokens.length && pattern.every((token, i) => token === tokens[start + i]);
}
const skipWords = new Set(['تخطي', 'تخطى', 'تخط', 'تخطيه', 'تجاوز', 'skip', 'سكيب', 'التالي', 'next'].map(w => normalize(w, false, false)));
const prohibition = new Set(['ممنوع', 'منع', 'عدم'].map(norm));
const weakSkip = /^(pass|[بپ]ا+س+)$/;
// Skip is a command at the end of a hypothesis. It can follow earlier
// guesses, but it must not come from inside an answer (e.g. باس جيتار).
function passKind(value) {
  const tokens = words(normalize(value, false, false));
  let end = tokens.length - 1;
  if (end < 0) return null;
  const last = tokens[end];
  if (last === 'سؤال' || last === 'السؤال' || last === 'question') {
    end--;
    if (fillers.has(norm(tokens[end]))) end--;
  }
  if (end < 0 || negated(tokens.map(norm), end) || prohibition.has(norm(tokens[end - 1]))) return null;
  const word = tokens[end];
  if (skipWords.has(word) || /^تخط+ي+$/.test(word)) return 'strong';
  if (end === tokens.length - 1 && weakSkip.test(word)
      && !/^(جيتار|غيتار|كيتار|قيتار|گيتار)$/.test(norm(tokens[end - 1]))) return 'weak';
  return null;
}
const isPass = value => passKind(value) !== null;
const voicePass = alternatives => Array.isArray(alternatives) && alternatives.some(isPass);

const speedForms = new Map([
  ['40', ['اربعين', 'اربعون']],
  ['60', ['ستين', 'ستون']],
  ['80', ['ثمانين', 'ثمانون', 'تمانين', 'تمانون']],
  ['100', ['مئه', 'مائه', 'ميه', 'ميا']],
]);
const speedNumbers = new Map([...speedForms].flatMap(([number, forms]) => forms.map(form => [form, number])));
const cache = new WeakMap();
function compileAnswers(aliases) {
  if (!Array.isArray(aliases)) return { valid: new Set(), patterns: [], speed: new Set() };
  const signature = aliases.join('\u0000');
  const cached = cache.get(aliases);
  if (cached?.signature === signature) return cached.value;
  const valid = new Set(aliases.map(norm).filter(Boolean));
  for (const alias of valid) {
    for (const group of groupsByAlias.get(alias) ?? []) {
      for (const member of group) valid.add(member);
    }
  }
  const speed = new Set([...valid].filter(a => a.includes('سرع')).flatMap(a => words(a).filter(w => /^\d+$/.test(w))));
  for (const number of speed) {
    valid.add(number);
    for (const form of speedForms.get(number) ?? []) valid.add(form);
  }
  const patterns = [...valid].map(alias => ({ tokens: words(alias), joined: alias.includes(' ') ? alias.replaceAll(' ', '') : null }));
  const value = { valid, patterns, speed };
  cache.set(aliases, { signature, value });
  return value;
}
function matchUtterance(transcript, { valid, patterns, speed }) {
  if (isPass(transcript)) return false;
  const tokens = words(norm(transcript));
  if (!tokens.length) return false;
  if (speed.size) {
    const spoken = tokens.flatMap((token, i) => {
      const value = speedNumbers.get(token) ?? (/^\d+$/.test(token) ? token : null);
      return value && !negated(tokens, i) ? [value] : [];
    });
    if (spoken.length && !spoken.some(value => speed.has(value))) return false;
  }
  const blocked = new Set();
  let conflictingBerry = false;
  for (let i = 0; i < tokens.length; i++) {
    if (negated(tokens, i)) {
      for (const { tokens: pattern } of patterns) {
        if (pattern.length > 1 && tokensAt(tokens, pattern, i)) {
          for (let j = 0; j < pattern.length; j++) blocked.add(i + j);
        }
      }
    }
    for (const { phrase, tokens: special } of protectedByFirstWord.get(tokens[i]) ?? []) {
      if ((!valid.has(phrase) || negated(tokens, i)) && tokensAt(tokens, special, i)) {
        if (berrySpoken.has(phrase)) conflictingBerry = true;
        for (let j = 0; j < special.length; j++) blocked.add(i + j);
      }
    }
  }
  for (let i = 0; i < tokens.length; i++) {
    if (blocked.has(i) || negated(tokens, i)) continue;
    for (const { tokens: pattern, joined } of patterns) {
      if (conflictingBerry && pattern.length === 1 && pattern[0] === 'توت') continue;
      if ((joined && tokens[i] === joined)
          || (tokensAt(tokens, pattern, i) && pattern.every((_, j) => !blocked.has(i + j)))) return true;
    }
  }
  return false;
}
function matches(alternatives, aliases) {
  if (!Array.isArray(alternatives)) return false;
  const compiled = compileAnswers(aliases);
  return alternatives.some(transcript => matchUtterance(transcript, compiled));
}
// Optional accessibility paths run after the normal matcher and use only
// the top hypothesis. Child substitutions still use two explicit pairs.
const childPairs = new Set(['سث', 'ثس', 'زذ', 'ذز']);
const categoryIndexes = new WeakMap();
const phoneticKey = value => value.replace(/ث/g, 'س').replace(/ذ/g, 'ز');
const arabicWord = /^[ء-ي]{3,}$/;
const arabicEnding = /^[ء-ي]{2}$/;
const genericTokens = new Set(['صوره','لون','دوله','بلد','مدينه','برج','جسر','نهر','بحر','جبل','قلعه',
  'مدرسه','بيت','بناء','مبنى','سياره','شاحنه','طياره','طائره','عجله','دراجه','حيوان','طير','طائر','فاكهه',
  'اكل','طعام','اله','اداه','ممنوع','اشاره','علامه','لوحه','بدايه','نهايه','طريق','سرعه','يمين','يسار',
  'كره','ملعب','كبير','صغير','جديد','قديم','كهربائي','موسيقي'].map(norm));
const genericKey = new Set([...genericTokens].map(phoneticKey));
const protectedNearPhrases = new Set(protectedPhrases);
// Two letters are only useful as an isolated, distinctive ending. Block
// everyday short utterances rather than scoring natural chatter as an answer.
const shortGeneric = new Set([
  'ال', 'من', 'في', 'عن', 'مع', 'ان', 'لو', 'لي', 'له', 'لك', 'يا', 'هل', 'كل', 'قد',
  'لا', 'ما', 'هو', 'هي', 'هم', 'هن', 'ثم', 'تم', 'بس', 'طب', 'شو', 'اي',
  'ده', 'دي', 'شي', 'كي', 'كم', 'صح', 'عم', 'لم', 'لن', 'اب', 'ام', 'اخ', 'يد', 'دم', 'فم', 'زر', 'سن',
].map(value => phoneticKey(norm(value))));
const nearWord = /^[ء-ي]{5,32}$/;
// Look up just the candidates with the same surrounding words and the same
// three-letter start or end. Keep the end tags separate to avoid cross-matches.
function nearAnchor(tokens, position, side) {
  const token = tokens[position];
  const edge = side === 'start' ? token.slice(0, 3) : token.slice(-3);
  return [side, ...tokens.slice(0, position), '#' + edge, ...tokens.slice(position + 1)].join(' ');
}
function safeNearWord(token) {
  return nearWord.test(token) && !genericKey.has(phoneticKey(token))
    && !negators.has(token) && !speedNumbers.has(token) && !skipWords.has(token);
}
function categoryIndex(options = {}) {
  const { cards, getAliases } = options;
  if (!Array.isArray(cards) || typeof getAliases !== 'function') return null;
  let index = categoryIndexes.get(cards);
  if (index) return index;
  const exact = new Map(), fragments = new Map(), near = new Map();
  const shortEnds = new Map(), shortEndOwners = new Map();
  const add = (map, key, card) => {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(card);
  };
  for (const card of cards) {
    for (const alias of compileAnswers(getAliases(card)).valid) {
      add(exact, alias, card);
      const addFragment = segment => {
        const key = phoneticKey(segment);
        if (arabicWord.test(segment) && !genericKey.has(key)) add(fragments, key, card);
      };
      const tokens = words(alias);
      // Specific protected modifiers and numerical answers still require the
      // existing exact/explicit alias matcher. Do not generalize those rules.
      if (tokens.length <= 4 && tokens.every(token => /^[ء-ي]+$/.test(token))
          && !protectedNearPhrases.has(alias) && !tokens.some(token => token === 'سرعه' || speedNumbers.has(token) || prohibition.has(token))) {
        for (let position = 0; position < tokens.length; position++) {
          if (!safeNearWord(tokens[position])) continue;
          const candidate = { token: tokens[position], card };
          for (const side of ['start', 'end']) add(near, nearAnchor(tokens, position, side), candidate);
        }
      }
      const allowShortEnd = !protectedNearPhrases.has(alias) && tokens.every(token =>
        /^[ء-ي]+$/.test(token) && token !== 'سرعه' && !negators.has(token)
        && !prohibition.has(token) && !speedNumbers.has(token));
      for (const token of tokens) {
        if (arabicWord.test(token) || arabicEnding.test(token)) {
          const ending = phoneticKey(token.slice(-2));
          add(shortEndOwners, ending, card);
          if (arabicWord.test(token) && allowShortEnd && !genericKey.has(phoneticKey(token)) && !shortGeneric.has(ending)) {
            add(shortEnds, ending, card);
          }
        }
        if (!arabicWord.test(token) || genericTokens.has(token) || speedNumbers.has(token)) continue;
        addFragment(token); // A distinctive word from a compound, first or later.
        for (let n = 3; n < token.length; n++) {
          addFragment(token.slice(0, n));
          addFragment(token.slice(-n));
        }
      }
    }
  }
  index = { exact, fragments, near, shortEnds, shortEndOwners };
  categoryIndexes.set(cards, index);
  return index;
}
function heardPhrase(transcript) {
  const tokens = words(norm(transcript));
  while (tokens.length > 1 && fillers.has(tokens[0])) tokens.shift();
  return tokens;
}
function knownOtherAnswer(value, options) {
  return [...(categoryIndex(options)?.exact.get(value) ?? [])].some(card => card !== options.current);
}
function partialMatches(transcript, options) {
  if (!options.current || isPass(transcript)) return false;
  const tokens = heardPhrase(transcript);
  if (tokens.length !== 1 || negators.has(tokens[0]) || knownOtherAnswer(tokens[0], options)) return false;
  const token = tokens[0], key = phoneticKey(token), index = categoryIndex(options);
  if (!index || genericKey.has(key)) return false;
  if (arabicEnding.test(token)) {
    const owners = index.shortEndOwners.get(key);
    return !shortGeneric.has(key) && owners?.size === 1 && index.shortEnds.get(key)?.has(options.current) === true;
  }
  if (!arabicWord.test(token)) return false;
  const owners = index.fragments.get(key);
  return owners?.size === 1 && owners.has(options.current);
}
// Bounded edit distance applied to the part beyond the fixed three-letter
// edge, not a wildcard on all the remaining letters.
function withinNearEdits(a, b, limit) {
  if (Math.abs(a.length - b.length) > limit) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + Number(a[i - 1] !== b[j - 1]));
      low = Math.min(low, row[j]);
    }
    if (low > limit) return false;
    prev = row;
  }
  return prev[b.length] <= limit;
}
function nearMatches(transcript, options) {
  if (!options.current || isPass(transcript)) return false;
  const tokens = heardPhrase(transcript);
  const heard = tokens.join(' ');
  if (!tokens.length || tokens.length > 4 || protectedNearPhrases.has(heard)
      || tokens.some(token => !/^[ء-ي]+$/.test(token) || negators.has(token)
        || speedNumbers.has(token) || prohibition.has(token) || token === 'سرعه')
      || knownOtherAnswer(heard, options)) return false;
  const index = categoryIndex(options);
  if (!index) return false;
  if (tokens.length === 1
      && [...(index.fragments.get(phoneticKey(tokens[0])) ?? [])].some(card => card !== options.current)) return false;
  const owners = new Set();
  for (let position = 0; position < tokens.length; position++) {
    const spoken = tokens[position];
    if (!safeNearWord(spoken)) continue;
    // Don't override a standalone name that belongs to another card inside
    // the multi-word hypothesis, even if the rest of the phrase sounds close.
    if (knownOtherAnswer(spoken, options)) return false;
    for (const side of ['start', 'end']) {
      const strip = value => side === 'start' ? value.slice(3) : value.slice(0, -3);
      for (const { token, card } of index.near.get(nearAnchor(tokens, position, side)) ?? []) {
        if (spoken === token) continue;
        const minLength = Math.min(spoken.length, token.length);
        if (withinNearEdits(strip(spoken), strip(token), minLength >= 9 ? 2 : 1)) owners.add(card);
      }
    }
  }
  return owners.size === 1 && owners.has(options.current);
}
// One observed recognizer substitution at a time. Do not fold ف/ق or
// س/ص into the general phonetic key: doing so would merge distinct cards.
const observedSwaps = { ف:'ق',ق:'ف',س:'ص',ص:'س' };
function oneObservedSwap(value) {
  const candidates = [];
  for (let i = 0; i < value.length; i++) {
    const letter = value[i];
    if (observedSwaps[letter]) candidates.push(value.slice(0, i) + observedSwaps[letter] + value.slice(i + 1));
  }
  return candidates;
}
function recognitionRepair(transcript, options) {
  if (!options.current) return false;
  const index = categoryIndex(options);
  if (!index) return false;
  const tokens = heardPhrase(transcript);
  const heard = tokens.join(' ');
  if (!tokens.length || tokens.length > 5 || knownOtherAnswer(heard, options)
      || tokens.some(token => !/^[ء-ي]+$/.test(token) || negators.has(token)
        || prohibition.has(token) || speedNumbers.has(token) || token === 'سرعه')) return false;

  // The phone sometimes turns the isolated "جل" into "أجل". Apply that
  // repair only for the radish answer, with the normal unique-ending check.
  if (norm(transcript) === 'اجل' && index.exact.get('فجل')?.has(options.current)) {
    return partialMatches('جل', options);
  }
  const alternatives = oneObservedSwap(heard);
  if (!alternatives.length) return false;
  const key = phoneticKey(heard), owners = new Set(), eligible = new Set();
  const addOwners = (collection, cards) => {for (const card of cards ?? []) collection.add(card);};

  if (tokens.length === 1 && arabicEnding.test(heard)) {
    if (shortGeneric.has(key)) return false;
    addOwners(owners,index.shortEndOwners.get(key));
    for (const alternate of alternatives) {
      const edge = phoneticKey(alternate);
      addOwners(owners,index.shortEndOwners.get(edge));
      if (!shortGeneric.has(edge)) addOwners(eligible,index.shortEnds.get(edge));
    }
  } else {
    if (tokens.length === 1) {
      if (genericKey.has(key)) return false;
      addOwners(owners,index.fragments.get(key));
    }
    for (const alternate of alternatives) {
      if (protectedNearPhrases.has(alternate) || genericKey.has(phoneticKey(alternate))) continue;
      addOwners(owners,index.exact.get(alternate));
      addOwners(eligible,index.exact.get(alternate));
    }
  }
  return owners.size === 1 && owners.has(options.current) && eligible.has(options.current);
}
function childMatches(transcript, aliases, options) {
  const tokens = heardPhrase(transcript);
  const heard = tokens.join(' ');
  if (!/^[ء-ي][ء-ي 0-9]*$/.test(heard) || [...heard.replace(/[^ء-ي]/g, '')].length < 3
      || tokens.some(token => negators.has(token)) || knownOtherAnswer(heard, options)) return false;
  for (const alias of compileAnswers(aliases).valid) {
    if (alias.length !== heard.length) continue;
    let swaps = 0;
    for (let i = 0; i < heard.length; i++) {
      if (heard[i] === alias[i]) continue;
      if (!childPairs.has(heard[i] + alias[i]) || ++swaps > 2) { swaps = 0; break; }
    }
    if (swaps) return true;
  }
  return false;
}
function decideVoice(alternatives, aliases, options = {}) {
  if (!Array.isArray(alternatives) || !alternatives.length) return null;
  // An explicit skip in the top hypothesis is intentional. For باس vs باص,
  // prefer an actual matching answer in the batch; otherwise allow the skip.
  const best = passKind(alternatives[0]);
  if (best === 'strong') return 'pass';
  const top=heardPhrase(alternatives[0]).join(' ');
  if (berrySpoken.has(top) && knownOtherAnswer(top,options) && !compileAnswers(aliases).valid.has(top)) return null;
  if (matches(alternatives, aliases)) return 'answer';
  if (options.childPronunciation === true && childMatches(alternatives[0], aliases, options)) return 'answer';
  if (best === null && options.final === true
      && (partialMatches(alternatives[0], options) || recognitionRepair(alternatives[0], options) || nearMatches(alternatives[0], options))) return 'answer';
  if (best === 'weak' || alternatives.some(t => passKind(t) === 'strong')) return 'pass';
  // When the top transcription explicitly says bus, an alternate باس alone
  // should not cost the player time on an unrelated question.
  if (words(norm(alternatives[0])).some(word => ['باص', 'حافله', 'اوتوبيس', 'اتوبيس'].includes(word))) return null;
  return voicePass(alternatives) ? 'pass' : null;
}
const api = { norm, matches, isPass, voicePass, decideVoice };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else window.FloorAnswers = api;
})();
