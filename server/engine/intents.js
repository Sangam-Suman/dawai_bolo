// Works out what the person wants from what they said. Phrases cover Hindi
// (romanised and Devanagari), Tamil, English, and common words in Bengali,
// Marathi, Telugu, Kannada, Gujarati and Punjabi. Mixed speech works because
// every phrase is matched on its own, wherever it appears in the sentence.
const { containsFuzzy, includesAny, normalize } = require('./text');

// Order matters: emergency first, then confirmations, then everything else.
const LEXICON = [
  {
    intent: 'emergency',
    exact: ['सांस नहीं', 'साँस नहीं', 'सीने में दर्द', 'बेहोश', 'மூச்சு விட முடியவில்லை', 'நெஞ்சு வலி', 'শ্বাস নিতে পারছি না', 'বুকে ব্যথা'],
    fuzzy: ['saans nahi aa rahi', 'sans nahi', 'seene mein dard', 'chest pain', 'cant breathe', 'can not breathe', 'cannot breathe', 'help me', 'bachao', 'behosh', 'moochu vida mudiyala', 'nenju vali'],
    threshold: 0.8
  },
  {
    intent: 'yes',
    exact: ['हाँ', 'हां', 'ஆம்', 'ஆமாம்', 'சரி', 'হ্যাঁ', 'हो'],
    fuzzy: ['haan', 'han', 'ha ji', 'yes', 'okay', 'ok', 'theek hai', 'bhej do', 'kar do', 'aama', 'sari', 'hya'],
    threshold: 0.86,
    whole: true
  },
  {
    intent: 'no',
    exact: ['नहीं', 'ना', 'இல்லை', 'வேண்டாம்', 'না'],
    fuzzy: ['nahi', 'na', 'no', 'mat bhejo', 'rehne do', 'illai', 'vendam'],
    threshold: 0.86,
    whole: true
  },
  {
    intent: 'repeat',
    exact: ['फिर से', 'दोबारा बोलो', 'மீண்டும் சொல்', 'திரும்ப சொல்'],
    fuzzy: ['phir se bolo', 'fir se', 'dobara bolo', 'say again', 'repeat', 'again please', 'thirumba sollu', 'abar bolo'],
    threshold: 0.8
  },
  {
    intent: 'slower',
    exact: ['धीरे', 'மெதுவாக'],
    fuzzy: ['dheere bolo', 'dhire', 'slowly', 'slow down', 'speak slowly', 'methuva', 'aste bolo'],
    threshold: 0.8
  },
  {
    intent: 'taken',
    exact: ['ले ली', 'ले लिया', 'खा ली', 'खा लिया', 'எடுத்துவிட்டேன்', 'சாப்பிட்டேன்', 'খেয়েছি', 'घेतली'],
    fuzzy: ['le li', 'le liya', 'kha li', 'kha liya', 'taken', 'i took it', 'took it', 'done', 'eduthuten', 'saapten', 'kheyechi', 'ghetli'],
    threshold: 0.82
  },
  {
    intent: 'identify',
    exact: ['कौन सी दवाई', 'कौनसी दवाई', 'कौन सी गोली', 'अभी लेनी', 'இது என்ன மாத்திரை', 'என்ன மருந்து', 'এটা কি ওষুধ', 'ही कोणती गोळी'],
    fuzzy: ['kaunsi dawai', 'konsi dawai', 'kaun si davai', 'kaun si goli', 'yeh kya hai', 'abhi leni hai', 'which medicine', 'what is this', 'which tablet', 'should i take', 'idhu enna', 'enna maathirai', 'eta ki oshudh', 'scan', 'dekho'],
    threshold: 0.78
  },
  {
    intent: 'remaining',
    exact: ['क्या बाकी', 'कौन सी बाकी', 'இன்று என்ன மீதம்', 'மீதம்'],
    fuzzy: ['aaj kya baaki hai', 'kya baki hai', 'baaki dawai', 'what is left', 'whats left', 'remaining', 'innaikku enna', 'aaj ki dawai'],
    threshold: 0.78
  },
  {
    intent: 'amount',
    exact: ['कितना', 'कितनी', 'எவ்வளவு', 'কতটা'],
    fuzzy: ['kitna', 'kitni', 'how much', 'how many', 'evvalavu', 'kotota'],
    threshold: 0.85
  },
  {
    intent: 'fasting',
    exact: ['व्रत', 'रोज़ा', 'रोजा', 'उपवास', 'விரதம்', 'উপোস'],
    fuzzy: ['vrat', 'roza', 'upvas', 'fasting', 'fast today', 'viratham', 'uposh'],
    threshold: 0.85
  },
  {
    intent: 'reorder',
    exact: ['ऑर्डर', 'खत्म', 'ख़त्म', 'ஆர்டர்'],
    fuzzy: ['order', 'khatam', 'mangwa do', 'reorder', 'running out', 'refill'],
    threshold: 0.85
  },
  {
    intent: 'help',
    exact: ['मदद', 'क्या कर सकते', 'உதவி'],
    fuzzy: ['madad', 'help', 'what can you do', 'kya kar sakte', 'udhavi'],
    threshold: 0.85
  }
];

const SYMPTOMS = [
  { key: 'dizzy', exact: ['चक्कर', 'தலைசுற்றல்', 'தலை சுத்துது', 'মাথা ঘুরছে'], fuzzy: ['chakkar', 'dizzy', 'thalai suthuthu', 'matha ghurche'], label: { hi: 'चक्कर आ रहा है', en: 'feeling dizzy', ta: 'தலைசுற்றல்' } },
  { key: 'vomit', exact: ['उल्टी', 'வாந்தி'], fuzzy: ['ulti', 'vomit', 'vomiting', 'nausea', 'ji machal', 'vaanthi'], label: { hi: 'उल्टी जैसा लग रहा है', en: 'nausea or vomiting', ta: 'வாந்தி' } },
  { key: 'weak', exact: ['कमज़ोरी', 'कमजोरी', 'சோர்வு'], fuzzy: ['kamzori', 'weak', 'weakness', 'tired', 'sorvu'], label: { hi: 'कमज़ोरी लग रही है', en: 'feeling weak', ta: 'சோர்வு' } },
  { key: 'pain', exact: ['दर्द', 'வலி'], fuzzy: ['dard', 'pain', 'ache', 'dukh raha'], label: { hi: 'दर्द हो रहा है', en: 'pain', ta: 'வலி' } },
  { key: 'rash', exact: ['खुजली', 'दाने', 'அரிப்பு'], fuzzy: ['khujli', 'rash', 'itching', 'arippu'], label: { hi: 'खुजली या दाने', en: 'rash or itching', ta: 'அரிப்பு' } }
];

const ORDINALS = [
  { index: 0, words: ['pehli', 'pahli', 'पहली', 'पहला', 'first', 'one', 'முதல்', 'ஒன்று', 'mudhal', 'প্রথম'] },
  { index: 1, words: ['doosri', 'dusri', 'दूसरी', 'दूसरा', 'second', 'two', 'இரண்டாவது', 'இரண்டு', 'irandavathu', 'দ্বিতীয়'] }
];

function wordsOf(text) {
  return String(text || '').toLowerCase().split(/[\s,.!?।]+/).filter(Boolean);
}

function scoreEntry(text, entry) {
  if (entry.whole) {
    // Short answers like "हाँ" or "ना" must be the whole reply, not part of a word.
    const words = wordsOf(text);
    if (words.length <= 3 && entry.exact.some((w) => words.includes(w.toLowerCase()))) return 1;
  } else if (includesAny(text, entry.exact)) {
    return 1;
  }
  const norm = normalize(text);
  let best = 0;
  for (const phrase of entry.fuzzy) {
    const s = entry.whole
      ? (norm === normalize(phrase) ? 1 : (norm.split(' ').length <= 3 ? containsFuzzy(norm, phrase) : 0))
      : containsFuzzy(norm, phrase);
    best = Math.max(best, s);
  }
  return best;
}

function detectIntent(text) {
  const results = [];
  for (const entry of LEXICON) {
    const score = scoreEntry(text, entry);
    if (score >= entry.threshold) results.push({ intent: entry.intent, score });
  }
  const symptom = detectSymptom(text);
  if (symptom && !results.some((r) => r.intent === 'emergency')) {
    results.push({ intent: 'symptom', score: 0.9, symptom });
  }
  results.sort((a, b) => b.score - a.score || order(a.intent) - order(b.intent));
  return results;
}

function order(intent) {
  const idx = LEXICON.findIndex((e) => e.intent === intent);
  return idx === -1 ? 99 : idx;
}

function detectSymptom(text) {
  for (const s of SYMPTOMS) {
    if (scoreEntry(text, { exact: s.exact, fuzzy: s.fuzzy }) >= 0.85) return s;
  }
  return null;
}

function detectOrdinal(text) {
  const raw = String(text || '').toLowerCase();
  const words = normalize(text).split(' ');
  for (const o of ORDINALS) {
    if (o.words.some((w) => raw.includes(w.toLowerCase()) || words.includes(normalize(w)))) return o.index;
  }
  return null;
}

module.exports = { detectIntent, detectSymptom, detectOrdinal, LEXICON };
