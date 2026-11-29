// Identifies a medicine from what the camera saw, and matches spoken names.
//
// Safety rule: we only confirm a medicine when TWO independent signals agree:
//   1. the text read from the strip (brand / generic name), and
//   2. the strip's look (its saved photo, approximated here by its colour).
// One signal alone is never enough. If they disagree or are weak, we ask.
const { similarity, containsFuzzy, normalize } = require('./text');

const TEXT_STRONG = 0.62;
const COLOUR_AGREE = 70; // max RGB distance for "looks like the saved strip"

function hexToRgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (h.length !== 6) return null;
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}

function colourDistance(a, b) {
  const x = Array.isArray(a) ? a : hexToRgb(a);
  const y = Array.isArray(b) ? b : hexToRgb(b);
  if (!x || !y) return Infinity;
  return Math.sqrt(x.reduce((sum, v, i) => sum + (v - y[i]) ** 2, 0));
}

function stripGeneric(db, strip) {
  if (strip.generic) return strip.generic;
  const med = db.medicines.find((m) => m.id === strip.medicineId);
  return med ? med.generic : '';
}

// How well the OCR text matches a strip's printed names (0..1).
function textScore(db, strip, ocrText) {
  if (!ocrText) return 0;
  const text = normalize(ocrText);
  const brand = containsFuzzy(text, strip.brand);
  const generic = stripGeneric(db, strip).split(/[+\s]+/).filter((w) => w.length > 3);
  const genericHits = generic.length
    ? generic.filter((w) => containsFuzzy(text, w) > 0.75).length / generic.length
    : 0;
  return Math.min(1, brand * 0.75 + genericHits * 0.35);
}

// Reads "EXP 08/2027", "Exp. Date: 08-27", "EXP AUG 2027" and similar.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function parseExpiry(ocrText) {
  if (!ocrText) return null;
  const t = String(ocrText).toLowerCase();
  let m = t.match(/exp[a-z.]*\s*(?:date)?\s*[:.]?\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})/);
  if (m) {
    const month = Number(m[1]);
    let year = Number(m[2]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12) return lastDayOfMonth(year, month);
  }
  m = t.match(/exp[a-z.]*\s*(?:date)?\s*[:.]?\s*([a-z]{3})[a-z]*[\s.\-/]*(\d{2,4})/);
  if (m && MONTHS.includes(m[1])) {
    let year = Number(m[2]);
    if (year < 100) year += 2000;
    return lastDayOfMonth(year, MONTHS.indexOf(m[1]) + 1);
  }
  return null;
}

function lastDayOfMonth(year, month) {
  const d = new Date(Date.UTC(year, month, 0));
  return d.toISOString().slice(0, 10);
}

// scan = { ocrText, colour: [r,g,b] | '#hex', stripId (a saved-photo match) }
function identify(db, scan) {
  const candidates = db.strips.map((strip) => {
    const t = textScore(db, strip, scan.ocrText);
    let lookAgrees = false;
    let lookScore = 0;
    if (scan.stripId) {
      lookAgrees = scan.stripId === strip.id;
      lookScore = lookAgrees ? 1 : 0;
    } else if (scan.colour) {
      const d = colourDistance(scan.colour, strip.color);
      lookAgrees = d <= COLOUR_AGREE;
      lookScore = Math.max(0, 1 - d / 200);
    }
    return { strip, text: t, lookAgrees, lookScore, combined: t * 0.6 + lookScore * 0.4 };
  }).sort((a, b) => b.combined - a.combined);

  const best = candidates[0];
  const second = candidates[1];
  const ocrExpiry = parseExpiry(scan.ocrText);

  if (!best || best.combined < 0.25) {
    return { verdict: 'unreadable', candidates: [] };
  }
  const bothAgree = best.text >= TEXT_STRONG && best.lookAgrees;
  const clearLead = !second || best.combined - second.combined > 0.15;
  if (bothAgree && clearLead) {
    return { verdict: 'confirmed', strip: best.strip, confidence: best.combined, ocrExpiry };
  }
  return {
    verdict: 'unsure',
    candidates: candidates.slice(0, 2).map((c) => c.strip),
    confidence: best.combined,
    ocrExpiry
  };
}

// Words that appear in almost every medicine name ("tablet", "goli", "மாத்திரை")
// must not decide which medicine was meant.
const GENERIC_WORDS = new Set(['goli', 'golee', 'gol', 'tablet', 'tablets', 'maathirai', 'mathirai', 'மாத்திரை', 'davai', 'dawai',
  'davaee', 'medicine', 'syrup', 'drops', 'ki', 'ka', 'kee', 'kaa', 'vali', 'wali', 'vaali', 'vaalee', 'mg', 'mcg', 'yah', 'yeh', 'hai', 'abhi', 'leni',
  'lenee', 'abhee', 'kaun', 'kaunsi', 'si', 'see', 'is', 'this', 'which', 'what', 'idhu', 'இது', 'என்ன', 'enna', 'मருந்து', 'மருந்து']);

function distinctive(text) {
  return normalize(text).split(' ').filter((w) => w && !GENERIC_WORDS.has(w)).join(' ');
}

// Spoken name -> one of this person's medicines (their own words first).
function matchSpokenMedicine(db, profileId, utterance) {
  const said = distinctive(utterance);
  if (!said) return null;
  let best = null;
  for (const med of db.medicines.filter((m) => m.profileId === profileId)) {
    const names = [...med.aliases, med.generic, ...Object.values(med.label)];
    for (const strip of db.strips.filter((s) => s.medicineId === med.id)) names.push(strip.brand);
    for (const name of names) {
      const key = distinctive(name);
      if (!key) continue;
      const s = containsFuzzy(said, key);
      if (!best || s > best.score) best = { med, score: s, name };
    }
  }
  return best && best.score >= 0.72 ? best : null;
}

module.exports = { identify, matchSpokenMedicine, parseExpiry, colourDistance, textScore, similarity };
