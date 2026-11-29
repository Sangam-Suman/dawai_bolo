// Text helpers: normalising speech, transliterating Devanagari to Latin so
// "बीपी वाली गोली" and "bp wali goli" match, detecting the script/language,
// and fuzzy similarity for accents and imperfect speech recognition.

const DEV_VOWELS = {
  'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ee', 'उ': 'u', 'ऊ': 'oo', 'ऋ': 'ri',
  'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o'
};
const DEV_MATRAS = {
  'ा': 'aa', 'ि': 'i', 'ी': 'ee', 'ु': 'u', 'ू': 'oo', 'ृ': 'ri',
  'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o'
};
const DEV_CONS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j',
  'झ': 'jh', 'ञ': 'n', 'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't',
  'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n', 'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh',
  'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v', 'श': 'sh', 'ष': 'sh', 'स': 's',
  'ह': 'h', 'ड़': 'r', 'ढ़': 'rh', 'क़': 'k', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'फ़': 'f'
};
const VIRAMA = '्';
const NASAL = { 'ं': 'n', 'ँ': 'n', 'ः': 'h' };
const NUKTA = '़';

// English words that Hindi speech recognisers write in Devanagari.
const LOANWORDS = [
  ['बीपी', 'bp'], ['बी पी', 'bp'], ['शुगर', 'sugar'], ['टीबी', 'tb'], ['सिरप', 'syrup'],
  ['थायराइड', 'thyroid'], ['कैल्शियम', 'calcium'], ['टैबलेट', 'tablet'], ['प्रेशर', 'pressure'],
  ['एक्सपायर', 'expire'], ['ऑर्डर', 'order'], ['डॉक्टर', 'doctor'], ['केमिस्ट', 'chemist']
];

function devanagariToLatin(input) {
  let out = '';
  let src = input;
  for (const [dev, lat] of LOANWORDS) src = src.split(dev).join(` ${lat} `);
  const chars = Array.from(src);
  for (let i = 0; i < chars.length; i++) {
    let ch = chars[i];
    if (chars[i + 1] === NUKTA && DEV_CONS[ch + NUKTA]) { ch = ch + NUKTA; i++; }
    if (DEV_CONS[ch]) {
      out += DEV_CONS[ch];
      const next = chars[i + 1];
      if (next === VIRAMA) { i++; continue; }
      if (next && DEV_MATRAS[next]) continue; // the matra adds the vowel
      // Inherent "a" between letters; dropped at the end of a word (schwa deletion).
      if (next && (NASAL[next] || DEV_CONS[next] || DEV_VOWELS[next])) out += 'a';
    } else if (DEV_MATRAS[ch]) {
      out += DEV_MATRAS[ch];
    } else if (DEV_VOWELS[ch]) {
      out += DEV_VOWELS[ch];
    } else if (NASAL[ch]) {
      out += NASAL[ch];
    } else if (ch === '।') {
      out += '.';
    } else {
      out += ch;
    }
  }
  return out;
}

// Common spelling variants people (and speech engines) produce for the same word.
const ROMAN_FOLDS = [
  [/aa/g, 'a'], [/ee/g, 'i'], [/oo/g, 'u'], [/w/g, 'v'], [/z/g, 'j'],
  [/ph/g, 'f'], [/(.)\1+/g, '$1'], [/sh/g, 's'], [/th/g, 't'], [/dh/g, 'd']
];

function foldRoman(s) {
  let out = s;
  for (const [re, rep] of ROMAN_FOLDS) out = out.replace(re, rep);
  return out;
}

function hasScript(text, re) { return re.test(text); }
const SCRIPTS = {
  hi: /[ऀ-ॿ]/,
  bn: /[ঀ-৿]/,
  pa: /[਀-੿]/,
  gu: /[઀-૿]/,
  ta: /[஀-௿]/,
  te: /[ఀ-౿]/,
  kn: /[ಀ-೿]/,
  ml: /[ഀ-ൿ]/
};

const ROMAN_HINTS = {
  hi: ['hai', 'kya', 'kaunsi', 'konsi', 'dawai', 'davai', 'goli', 'nahi', 'abhi', 'leni', 'le li', 'kitna', 'baaki', 'aaj', 'mujhe', 'wali', 'ki', 'ka', 'haan'],
  ta: ['enna', 'maathirai', 'mathirai', 'idhu', 'ithu', 'saapidanum', 'sapten', 'irukku', 'illai', 'aama', 'marunthu', 'innaikku', 'eppo'],
  bn: ['ki', 'oshudh', 'osudh', 'eta', 'ekhon', 'khabo', 'kheyechi', 'hya', 'na'],
  en: ['what', 'which', 'is', 'this', 'medicine', 'tablet', 'take', 'now', 'took', 'how', 'much', 'left', 'today', 'yes', 'no']
};

// Returns the most likely language of an utterance. Mixed speech ("BP wali
// tablet raat ko?") resolves to the language that carries the grammar.
function detectLanguage(text, fallback = 'hi') {
  if (!text) return fallback;
  for (const [lang, re] of Object.entries(SCRIPTS)) {
    if (hasScript(text, re)) return lang;
  }
  const words = text.toLowerCase().split(/[^a-z]+/).filter(Boolean);
  const scores = {};
  for (const [lang, hints] of Object.entries(ROMAN_HINTS)) {
    scores[lang] = 0;
    for (const h of hints) {
      if (h.includes(' ') ? text.toLowerCase().includes(h) : words.includes(h)) scores[lang] += 1;
    }
  }
  // English words appear inside Hindi and Tamil speech all the time, so English
  // only wins when nothing else matched.
  const best = Object.entries(scores).filter(([l]) => l !== 'en').sort((a, b) => b[1] - a[1])[0];
  if (best && best[1] > 0) return best[0];
  if (scores.en > 0) return 'en';
  return fallback;
}

// Lower-case, transliterate Devanagari, strip punctuation and fold spellings.
function normalize(text) {
  if (!text) return '';
  let t = String(text).normalize('NFC');
  if (SCRIPTS.hi.test(t)) t = devanagariToLatin(t);
  t = t.toLowerCase()
    .replace(/[?!.,।|"'`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return t;
}

function folded(text) {
  return normalize(text).split(' ').map(foldRoman).join(' ');
}

function bigrams(s) {
  const t = ` ${s} `;
  const grams = new Map();
  for (let i = 0; i < t.length - 1; i++) {
    const g = t.slice(i, i + 2);
    grams.set(g, (grams.get(g) || 0) + 1);
  }
  return grams;
}

// Dice coefficient on character bigrams: tolerant to accents, missing letters
// and speech-recognition spelling differences.
function similarity(a, b) {
  const x = folded(a);
  const y = folded(b);
  if (!x || !y) return 0;
  if (x === y) return 1;
  const A = bigrams(x);
  const B = bigrams(y);
  let overlap = 0;
  let total = 0;
  for (const [g, n] of A) { total += n; if (B.has(g)) overlap += Math.min(n, B.get(g)); }
  for (const n of B.values()) total += n;
  return (2 * overlap) / total;
}

// Best similarity of a phrase against any same-length window of a longer text,
// so "abhi bp wali goli leni hai kya" still finds "bp wali goli".
function containsFuzzy(text, phrase) {
  const words = folded(text).split(' ').filter(Boolean);
  const target = folded(phrase);
  const n = target.split(' ').length;
  let best = 0;
  for (let size = Math.max(1, n - 1); size <= n + 1; size++) {
    for (let i = 0; i + size <= words.length; i++) {
      best = Math.max(best, similarity(words.slice(i, i + size).join(' '), target));
    }
  }
  if (words.length < n) best = Math.max(best, similarity(words.join(' '), target));
  return best;
}

// Raw (non-transliterated) inclusion check, used for Tamil and other scripts.
function includesAny(text, list) {
  const raw = String(text || '').toLowerCase();
  const norm = normalize(text);
  return list.some((w) => raw.includes(w.toLowerCase()) || norm.includes(normalize(w)));
}

module.exports = {
  devanagariToLatin, detectLanguage, normalize, folded, similarity, containsFuzzy, includesAny
};
