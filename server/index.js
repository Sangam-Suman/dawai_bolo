// Dawai Bolo server: serves the app and a small JSON API.
// Starts with no secret keys. Optional keys only switch on extra engines.
const path = require('path');
const express = require('express');
const store = require('./store');
const brain = require('./engine/brain');
const schedule = require('./engine/schedule');

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.use(express.json({ limit: '1mb' }));

// Optional integrations. None are needed to run the app.
const integrations = {
  sarvam: Boolean(process.env.SARVAM_API_KEY),
  bhashini: Boolean(process.env.BHASHINI_API_KEY),
  whatsapp: Boolean(process.env.WHATSAPP_TOKEN)
};

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.get('/api/config', (req, res) => {
  res.json({
    integrations,
    messages: {
      speech: integrations.sarvam || integrations.bhashini
        ? 'Cloud Indian-language speech key set.'
        : 'Cloud speech key not set: using the browser\'s built-in speech (works best in Chrome).',
      alerts: integrations.whatsapp
        ? 'WhatsApp key set.'
        : 'WhatsApp key not set: helper alerts are shown on the dashboard (mock).'
    },
    clock: schedule.now(store.db),
    demoClock: store.db.demoClock
  });
});

app.get('/api/profiles', (req, res) => {
  res.json(store.db.profiles.map((p) => ({
    id: p.id, name: p.name, honorific: p.honorific, age: p.age, gender: p.gender,
    lang: p.lang, notes: p.notes, hearingMode: p.hearingMode, helper: p.helper
  })));
});

app.patch('/api/profiles/:id', (req, res) => {
  const p = store.profile(req.params.id);
  if (!p) return res.status(404).json({ error: 'Profile not found' });
  const { lang, hearingMode, consent, routine } = req.body || {};
  if (lang) p.lang = lang;
  if (typeof hearingMode === 'boolean') p.hearingMode = hearingMode;
  if (consent) p.consent = { ...p.consent, ...consent };
  if (routine) p.routine = { ...p.routine, ...routine };
  store.persist();
  res.json(p);
});

app.get('/api/greet', (req, res) => {
  res.json(brain.greet(req.query.profileId, { askWho: req.query.askWho === '1' }));
});

app.post('/api/ask', (req, res) => {
  const { profileId, text, confidence, lang } = req.body || {};
  res.json(brain.handleUtterance({ profileId, text, confidence, langHint: lang }));
});

app.post('/api/scan', (req, res) => {
  const { profileId, ocrText, colour, stripId, attempt, lang } = req.body || {};
  res.json(brain.handleScan({ profileId, ocrText, colour, stripId, attempt, langHint: lang }));
});

app.post('/api/choose', (req, res) => {
  const { profileId, stripId, lang } = req.body || {};
  res.json(brain.handleChoice({ profileId, stripId, lang }));
});

app.post('/api/emergency/escalate', (req, res) => {
  const { profileId, lang } = req.body || {};
  res.json(brain.escalateEmergency(profileId, lang));
});

app.get('/api/reminders', (req, res) => {
  res.json(brain.reminders(req.query.profileId, req.query.lang));
});

// Strips shown in the demo tray (photos the helper saved at setup).
app.get('/api/strips', (req, res) => {
  const db = store.db;
  res.json(db.strips.map((s) => {
    const med = s.medicineId ? db.medicines.find((m) => m.id === s.medicineId) : null;
    return {
      id: s.id, brand: s.brand, color: s.color, expiry: s.expiry, openedOn: s.openedOn || null,
      generic: s.generic || (med && med.generic), owner: med ? med.profileId : null,
      img: `/strips/${s.id}.svg`, ocrText: demoOcrText(s, med)
    };
  }));
});

// What a phone camera would read off each demo strip.
function demoOcrText(strip, med) {
  const generic = strip.generic || (med ? med.generic : '');
  const [y, m] = strip.expiry.split('-');
  return `${strip.brand} ${generic} Tablets IP MFG BY DEMO PHARMA EXP ${m}/${y}`;
}

// ---------------------------------------------------------------- helper side
app.get('/api/dashboard', (req, res) => {
  const db = store.db;
  const clock = schedule.now(db);
  const profiles = db.profiles.map((p) => {
    const meds = db.medicines.filter((m) => m.profileId === p.id).map((m) => {
      const strips = db.strips.filter((s) => s.medicineId === m.id).map((s) => ({
        id: s.id, brand: s.brand, color: s.color, expiry: s.expiry,
        problem: schedule.expiryCheck(s, clock, null)
      }));
      return { ...m, strips, daysLeft: schedule.daysLeft(m) };
    });
    const doses = p.consent.doses === false ? [] : db.doseLog.filter((d) => d.profileId === p.id).slice(-30).reverse();
    const symptoms = p.consent.symptoms === false ? [] : db.symptoms.filter((s) => s.profileId === p.id).slice(0, 20);
    const remaining = schedule.remainingToday(db, p).map((r) => ({ medicineId: r.med.id, label: r.med.label.en, slot: r.slot, missed: r.missed }));
    return { ...p, medicines: meds, doses, symptoms, remaining };
  });
  res.json({ clock, demoClock: db.demoClock, profiles, alerts: db.alerts.slice(0, 50), orders: db.orders.slice(0, 20), integrations });
});

app.post('/api/medicines', (req, res) => {
  const b = req.body || {};
  if (!b.profileId || !b.generic || !b.brand) return res.status(400).json({ error: 'profileId, generic and brand are required' });
  const aliases = String(b.aliases || '').split(',').map((a) => a.trim()).filter(Boolean);
  const own = aliases[0] || b.generic;
  const med = {
    id: store.newId('m'), profileId: b.profileId, generic: b.generic, form: b.form || 'tablet',
    aliases: aliases.length ? aliases : [b.generic],
    label: { hi: own, en: own, ta: own },
    dose: { hi: b.dose || 'एक गोली', en: b.dose || 'one tablet', ta: b.dose || 'ஒரு மாத்திரை' },
    slots: Array.isArray(b.slots) && b.slots.length ? b.slots : ['morning'],
    food: b.food || 'after', stock: Number(b.stock) || 30
  };
  const strip = {
    id: store.newId('s'), brand: b.brand, medicineId: med.id,
    color: b.color || '#cccccc', expiry: b.expiry || '2099-12-31'
  };
  store.db.medicines.push(med);
  store.db.strips.push(strip);
  store.persist();
  res.status(201).json({ medicine: med, strip });
});

app.delete('/api/medicines/:id', (req, res) => {
  const db = store.db;
  db.medicines = db.medicines.filter((m) => m.id !== req.params.id);
  db.strips = db.strips.filter((s) => s.medicineId !== req.params.id);
  store.persist();
  res.json({ ok: true });
});

app.post('/api/alerts/read', (req, res) => {
  store.db.alerts.forEach((a) => { a.read = true; });
  store.persist();
  res.json({ ok: true });
});

// Demo controls: set the clock to any time, or reset all data.
app.post('/api/demo/clock', (req, res) => {
  const t = req.body && req.body.time;
  store.db.demoClock = t && /^\d{2}:\d{2}$/.test(t) ? t : null;
  store.persist();
  res.json({ demoClock: store.db.demoClock, clock: schedule.now(store.db) });
});

app.post('/api/demo/reset', (req, res) => {
  store.reset();
  brain.resetSessions();
  res.json({ ok: true });
});


// Demo strip pictures, drawn from live data so the printed expiry always matches.
app.get('/strips/:id.svg', (req, res) => {
  const s = store.strip(req.params.id);
  if (!s) return res.status(404).end();
  const med = s.medicineId ? store.medicine(s.medicineId) : null;
  res.type('image/svg+xml').send(stripSvg(s, med));
});

function esc(x) { return String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function stripSvg(s, med) {
  const generic = s.generic || (med ? med.generic : '');
  const [y, m] = s.expiry.split('-');
  const bottle = med && ['syrup', 'drops'].includes(med.form);
  if (bottle) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="${esc(s.brand)}">
<rect width="320" height="200" rx="16" fill="#f7f7f5"/>
<rect x="120" y="14" width="80" height="26" rx="6" fill="#555"/>
<rect x="88" y="40" width="144" height="150" rx="20" fill="${s.color}"/>
<rect x="100" y="70" width="120" height="96" rx="8" fill="#fff" opacity="0.92"/>
<text x="160" y="98" text-anchor="middle" font-family="Arial" font-weight="700" font-size="17" fill="#222">${esc(s.brand)}</text>
<text x="160" y="120" text-anchor="middle" font-family="Arial" font-size="10" fill="#333">${esc(generic)}</text>
<text x="160" y="152" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#222">EXP ${m}/${y}</text>
${s.openedOn ? `<text x="160" y="186" text-anchor="middle" font-family="Arial" font-size="10" fill="#222">Opened ${esc(s.openedOn)}</text>` : ''}
</svg>`;
  }
  const pills = [0, 1, 2, 3, 4].map((i) => `<ellipse cx="${46 + i * 57}" cy="58" rx="18" ry="12" fill="#ffffff" opacity="0.85" stroke="#00000022"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="${esc(s.brand)}">
<rect width="320" height="200" rx="16" fill="#f7f7f5"/>
<rect x="12" y="20" width="296" height="164" rx="12" fill="${s.color}" stroke="#00000022"/>
${pills}
<rect x="24" y="92" width="272" height="80" rx="8" fill="#fff" opacity="0.92"/>
<text x="160" y="120" text-anchor="middle" font-family="Arial" font-weight="700" font-size="20" fill="#222">${esc(s.brand)}</text>
<text x="160" y="140" text-anchor="middle" font-family="Arial" font-size="11" fill="#333">${esc(generic)} Tablets IP</text>
<text x="160" y="162" text-anchor="middle" font-family="Arial" font-size="12" font-weight="700" fill="#222">EXP ${m}/${y}</text>
</svg>`;
}

// OCR engine and English data served locally, so reading strips works offline.
const nm = (...p) => path.join(__dirname, '..', 'node_modules', ...p);
app.use('/vendor/tesseract', express.static(nm('tesseract.js', 'dist'), { maxAge: '7d' }));
app.use('/vendor/tesseract-core', express.static(nm('tesseract.js-core'), { maxAge: '7d' }));
app.use('/vendor/tessdata', express.static(nm('@tesseract.js-data', 'eng', '4.0.0_best_int'), { maxAge: '7d' }));

app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
app.get('/helper', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'helper.html')));

if (require.main === module) {
  store.db; // load or seed the demo data before the first request
  app.listen(PORT, () => {
    console.log(`Dawai Bolo running on http://localhost:${PORT}`);
    if (!integrations.sarvam && !integrations.bhashini) console.log('Cloud speech key not set: using browser speech.');
  });
}

module.exports = app;
