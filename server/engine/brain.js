// The conversation brain. Takes what the person said (or what the camera saw)
// and decides what Dawai Bolo says back. It never invents medical facts: every
// sentence is built from the saved prescription and the dose log.
const store = require('../store');
const { detectLanguage } = require('./text');
const { detectIntent, detectOrdinal } = require('./intents');
const { identify, matchSpokenMedicine } = require('./matcher');
const schedule = require('./schedule');
const { say, SLOT, FOOD, replyLang } = require('./replies');

// Short-lived conversation state per profile (pending questions, last medicine).
const sessions = new Map();
function session(profileId) {
  if (!sessions.has(profileId)) sessions.set(profileId, { lastMedId: null, lastStripId: null, pending: null, misses: 0, lastReply: null });
  return sessions.get(profileId);
}
function resetSessions() { sessions.clear(); }

function displayName(p) {
  return p.honorific ? `${p.name} ${p.honorific}` : p.name;
}

function medName(med, lang) {
  return med.label[replyLang(lang)] || med.label.en;
}

function reply(ctx, key, params = {}, extra = {}) {
  const out = say(ctx.lang, key, params);
  const result = { say: out.text, lang: out.lang, key, profileId: ctx.profile.id, ...extra };
  const s = session(ctx.profile.id);
  s.lastReply = result;
  return result;
}

// Join several replies into one spoken answer.
function combine(first, second) {
  return { ...first, say: `${first.say} ${second.say}`, followUp: second.key, choices: second.choices || first.choices };
}

function makeCtx(profileId, text, langHint) {
  const db = store.db;
  const profile = db.profiles.find((p) => p.id === profileId) || db.profiles[0];
  const lang = text ? detectLanguage(text, langHint || profile.lang) : (langHint || profile.lang);
  return { db, profile, lang };
}

// ---------------------------------------------------------------- greeting
function greet(profileId, opts = {}) {
  const db = store.db;
  if (opts.askWho && db.profiles.length > 1) {
    const p = db.profiles[0];
    const names = db.profiles.map(displayName).join(', ');
    return reply({ db, profile: p, lang: p.lang }, 'who', { names }, { action: 'listen' });
  }
  const ctx = makeCtx(profileId, null, null);
  return reply(ctx, 'greet', { name: displayName(ctx.profile) }, { action: 'listen' });
}

// ---------------------------------------------------------------- speech in
function handleUtterance({ profileId, text, confidence, langHint }) {
  const trimmed = String(text || '').trim();
  let ctx = makeCtx(profileId, trimmed, langHint);
  const s = session(ctx.profile.id);

  // Low-confidence or empty speech: never guess. Ask again once, then help.
  if (!trimmed || (typeof confidence === 'number' && confidence < 0.45)) {
    s.misses += 1;
    return reply(ctx, 'notHeard', {}, { action: 'listen', misses: s.misses });
  }

  // Switching person by name ("Ramesh ji ki dawai", "main Arjun").
  const switched = detectProfileSwitch(ctx.db, trimmed, ctx.profile.id);
  if (switched) {
    ctx = makeCtx(switched.id, trimmed, switched.lang);
    s.pending = null;
    return reply({ ...ctx, lang: switched.lang }, 'switched', { name: displayName(switched) }, { action: 'listen', switchProfile: switched.id });
  }

  const intents = detectIntent(trimmed);
  const top = intents[0];

  // Emergencies interrupt anything else.
  if (top && top.intent === 'emergency') {
    s.pending = { type: 'emergency' };
    store.addAlert(ctx.profile.id, 'emergency', `Possible emergency: "${trimmed}"`);
    return reply(ctx, 'emergencyConfirm', { helper: ctx.profile.helper.name }, { action: 'emergencyCountdown', seconds: 10 });
  }

  // Answers to a question we asked.
  if (s.pending) {
    const answered = handlePending(ctx, s, trimmed, intents);
    if (answered) return answered;
  }

  if (!top) {
    // Maybe they just named a medicine: "BP wali goli abhi leni hai?"
    const spoken = matchSpokenMedicine(ctx.db, ctx.profile.id, trimmed);
    if (spoken) return answerForMedicine(ctx, spoken.med, null, null);
    s.misses += 1;
    if (s.misses >= 2) { s.misses = 0; return reply(ctx, 'help', {}, { action: 'listen' }); }
    return reply(ctx, 'notHeard', {}, { action: 'listen', misses: s.misses });
  }
  s.misses = 0;

  switch (top.intent) {
    case 'identify': {
      const spoken = matchSpokenMedicine(ctx.db, ctx.profile.id, trimmed);
      if (spoken) return answerForMedicine(ctx, spoken.med, null, null);
      return reply(ctx, 'holdStrip', {}, { action: 'openCamera' });
    }
    case 'taken': return logTaken(ctx, s, trimmed);
    case 'remaining': return remaining(ctx);
    case 'amount': return amount(ctx, s, trimmed);
    case 'fasting': {
      ctx.profile.fastingOn = schedule.now(ctx.db).date;
      store.persist();
      return reply(ctx, 'fasting', {}, { action: 'listen' });
    }
    case 'symptom': return symptom(ctx, top.symptom);
    case 'reorder': {
      const med = (matchSpokenMedicine(ctx.db, ctx.profile.id, trimmed) || {}).med || store.medicine(s.lastMedId);
      if (!med) return reply(ctx, 'nothingToLog', {}, { action: 'listen' });
      s.pending = { type: 'reorder', medId: med.id };
      return reply(ctx, 'lowStock', { med: medName(med, ctx.lang), days: schedule.daysLeft(med) }, { action: 'listen' });
    }
    case 'repeat':
      return { ...(s.lastReply || greet(ctx.profile.id)), repeat: true };
    case 'slower':
      return { ...(s.lastReply || greet(ctx.profile.id)), repeat: true, rate: 'slow' };
    case 'help':
      return reply(ctx, 'help', {}, { action: 'listen' });
    default:
      return reply(ctx, 'help', {}, { action: 'listen' });
  }
}

function handlePending(ctx, s, text, intents) {
  const top = intents[0] && intents[0].intent;
  const p = s.pending;
  if (p.type === 'emergency') {
    s.pending = null;
    if (top === 'no') return reply(ctx, 'emergencyCancel', {}, { action: 'listen' });
    if (top === 'yes') return escalateEmergency(ctx.profile.id, ctx.lang);
    return null;
  }
  if (p.type === 'reorder') {
    if (top === 'yes') {
      s.pending = null;
      const med = store.medicine(p.medId);
      ctx.db.orders.unshift({ id: store.newId('ord'), profileId: ctx.profile.id, medicineId: med.id, at: new Date().toISOString(), status: 'sent to chemist (mock)' });
      store.addAlert(ctx.profile.id, 'order', `Reorder sent for ${med.label.en} (${med.generic}).`);
      return reply(ctx, 'ordered', { med: medName(med, ctx.lang) }, { action: 'listen' });
    }
    if (top === 'no') { s.pending = null; return reply(ctx, 'notOrdered', {}, { action: 'listen' }); }
    return null;
  }
  if (p.type === 'choose') {
    let pick = detectOrdinal(text);
    if (pick === null) {
      // Or they said the name of one of the two options.
      const spoken = matchSpokenMedicine(ctx.db, ctx.profile.id, text);
      if (spoken) pick = p.stripIds.findIndex((id) => (store.strip(id) || {}).medicineId === spoken.med.id);
    }
    if (pick !== null && pick >= 0 && p.stripIds[pick]) {
      s.pending = null;
      return handleChoice({ profileId: ctx.profile.id, stripId: p.stripIds[pick], lang: ctx.lang });
    }
    return null;
  }
  return null;
}

function detectProfileSwitch(db, text, currentId) {
  const { containsFuzzy } = require('./text');
  const wantsSwitch = /\b(main|mai|i am|this is|naan|ami|ki dawai|ki davai|ka phone)\b|मैं|की दवाई|நான்/i.test(text);
  for (const p of db.profiles) {
    if (p.id === currentId) continue;
    const said = containsFuzzy(text, p.name) > 0.85 || text.includes(p.name);
    if (said && (wantsSwitch || text.trim().split(/\s+/).length <= 3)) return p;
  }
  return null;
}

// ---------------------------------------------------------------- camera in
function handleScan({ profileId, ocrText, colour, stripId, attempt = 1, langHint }) {
  const ctx = makeCtx(profileId, null, langHint);
  const s = session(ctx.profile.id);
  const result = identify(ctx.db, { ocrText, colour, stripId });

  if (result.verdict === 'unreadable') {
    if (attempt < 2) return reply(ctx, 'cameraHint', {}, { action: 'openCamera', attempt: attempt + 1 });
    return unsureFinal(ctx, 'Strip could not be read after two tries.');
  }
  if (result.verdict === 'unsure') {
    const [a, b] = result.candidates;
    if (!a || !b) return unsureFinal(ctx, 'Only one weak match for a scanned strip.');
    s.pending = { type: 'choose', stripIds: [a.id, b.id], ocrExpiry: result.ocrExpiry };
    const label = (strip) => {
      const med = strip.medicineId && store.medicine(strip.medicineId);
      return med ? medName(med, ctx.lang) : strip.brand;
    };
    // Two brands of the same medicine: name the brands so the choice is clear.
    const same = label(a) === label(b);
    return reply(ctx, 'unsure', { a: same ? `${label(a)} (${a.brand})` : label(a), b: same ? `${label(b)} (${b.brand})` : label(b) }, {
      action: 'showChoices',
      choices: [a, b].map((st) => ({ stripId: st.id, label: label(st), brand: st.brand, color: st.color, img: `/strips/${st.id}.svg` }))
    });
  }
  const strip = result.strip;
  return answerForStrip(ctx, strip, result.ocrExpiry);
}

function handleChoice({ profileId, stripId, lang }) {
  const ctx = makeCtx(profileId, null, lang);
  session(ctx.profile.id).pending = null;
  const strip = store.strip(stripId);
  if (!strip) return unsureFinal(ctx, 'Chosen strip not found.');
  return answerForStrip(ctx, strip, null);
}

function unsureFinal(ctx, why) {
  store.addAlert(ctx.profile.id, 'unsure', `Could not identify a medicine safely. ${why} Please check with ${ctx.profile.name}.`);
  return reply(ctx, 'unsureFinal', { helper: ctx.profile.helper.name }, { action: 'listen' });
}

function answerForStrip(ctx, strip, ocrExpiry) {
  const s = session(ctx.profile.id);
  if (!strip.medicineId) {
    s.lastMedId = null;
    return reply(ctx, 'unknown', {}, { action: 'listen', strip: strip.id });
  }
  const med = store.medicine(strip.medicineId);
  if (med.profileId !== ctx.profile.id) {
    const owner = store.profile(med.profileId);
    return reply(ctx, 'someoneElse', { owner: displayName(owner) }, { action: 'listen', strip: strip.id });
  }
  return answerForMedicine(ctx, med, strip, ocrExpiry);
}

// The core decision for one of this person's medicines.
function answerForMedicine(ctx, med, strip, ocrExpiry) {
  const s = session(ctx.profile.id);
  const lang = replyLang(ctx.lang);
  const name = medName(med, lang);
  s.lastMedId = med.id;
  s.lastStripId = strip ? strip.id : null;
  const clock = schedule.now(ctx.db);

  // 1. Expired, or opened too long ago: stop here, whatever the time.
  const physical = strip || ctx.db.strips.find((st) => st.medicineId === med.id);
  if (physical) {
    const exp = schedule.expiryCheck(physical, clock, ocrExpiry);
    if (exp && exp.kind === 'expired') {
      store.addAlert(ctx.profile.id, 'expired', `${physical.brand} (${med.generic}) expired on ${exp.date}. ${ctx.profile.name} was told not to take it.`);
      return reply(ctx, 'expired', { med: name, helper: ctx.profile.helper.name }, { action: 'listen', medicineId: med.id, strip: physical.id, warning: 'expired' });
    }
    if (exp && exp.kind === 'openedTooLong') {
      store.addAlert(ctx.profile.id, 'expired', `${physical.brand} was opened ${exp.days} days ago (use within ${physical.useWithinDays}). A new one is needed.`);
      return reply(ctx, 'openedTooLong', { med: name, days: exp.days, helper: ctx.profile.helper.name }, { action: 'listen', medicineId: med.id, strip: physical.id, warning: 'opened' });
    }
  }

  // 2. Timing: due, already taken, same drug other brand, or not now.
  const st = schedule.doseStatus(ctx.db, ctx.profile, med, strip ? strip.id : null);
  const slot = SLOT[lang][st.slot];
  const base = { action: 'listen', medicineId: med.id, strip: strip ? strip.id : null, status: st.status };
  if (st.status === 'taken') return reply(ctx, 'alreadyTaken', { med: name, time: st.time, gender: ctx.profile.gender }, { ...base, warning: 'taken' });
  if (st.status === 'duplicate') return reply(ctx, 'duplicate', { med: name, time: st.time }, { ...base, warning: 'duplicate' });
  if (st.status === 'notDue') return reply(ctx, 'notDue', { med: name, slot }, base);

  const fasting = ctx.profile.fastingOn === clock.date && med.food === 'after';
  const due = reply(ctx, fasting ? 'dueFasting' : 'due', {
    med: name, slot, dose: med.dose[lang], food: FOOD[lang][med.food]
  }, { ...base, ok: true });

  // 3. Running low? Offer to reorder in the same breath.
  const days = schedule.daysLeft(med);
  if (days < 3) {
    s.pending = { type: 'reorder', medId: med.id };
    const low = say(ctx.lang, 'lowStock', { med: name, days });
    return { ...due, say: `${due.say} ${low.text}`, followUp: 'lowStock' };
  }
  return due;
}

// ---------------------------------------------------------------- the rest
function logTaken(ctx, s, text) {
  const spoken = matchSpokenMedicine(ctx.db, ctx.profile.id, text);
  const med = spoken ? spoken.med : store.medicine(s.lastMedId);
  if (!med || med.profileId !== ctx.profile.id) return reply(ctx, 'nothingToLog', {}, { action: 'listen' });
  const clock = schedule.now(ctx.db);
  const slot = schedule.currentSlot(ctx.profile, clock) || med.slots[0];
  ctx.db.doseLog.push({
    id: store.newId('d'), profileId: ctx.profile.id, medicineId: med.id,
    stripId: s.lastStripId, slot, date: clock.date, time: clock.time
  });
  med.stock = Math.max(0, (med.stock || 0) - 1);
  store.persist();
  return reply(ctx, 'logged', { med: medName(med, ctx.lang) }, { action: 'listen', logged: med.id });
}

function remaining(ctx) {
  const lang = replyLang(ctx.lang);
  const left = schedule.remainingToday(ctx.db, ctx.profile).filter((r) => !r.missed);
  if (!left.length) return reply(ctx, 'noneRemaining', {}, { action: 'listen' });
  const list = left.map((r) => `${medName(r.med, lang)} (${SLOT[lang][r.slot]})`).join(', ');
  return reply(ctx, 'remaining', { list }, { action: 'listen' });
}

function amount(ctx, s, text) {
  const lang = replyLang(ctx.lang);
  const spoken = matchSpokenMedicine(ctx.db, ctx.profile.id, text);
  const med = spoken ? spoken.med : (store.medicine(s.lastMedId)
    || ctx.db.medicines.find((m) => m.profileId === ctx.profile.id && m.form === 'syrup'));
  if (!med) return reply(ctx, 'nothingToLog', {}, { action: 'listen' });
  s.lastMedId = med.id;
  return reply(ctx, 'amount', { med: medName(med, lang), dose: med.dose[lang], food: FOOD[lang][med.food] }, { action: 'listen' });
}

function symptom(ctx, sym) {
  const lang = replyLang(ctx.lang);
  const label = sym.label[lang] || sym.label.en;
  ctx.db.symptoms.unshift({ id: store.newId('sy'), profileId: ctx.profile.id, key: sym.key, label: sym.label.en, at: new Date().toISOString() });
  store.persist();
  const shared = ctx.profile.consent.symptoms !== false;
  if (shared) store.addAlert(ctx.profile.id, 'symptom', `${ctx.profile.name} reported: ${sym.label.en}.`);
  return reply(ctx, 'symptom', { symptom: label, helper: ctx.profile.helper.name, shared }, { action: 'listen' });
}

function escalateEmergency(profileId, lang) {
  const ctx = makeCtx(profileId, null, lang);
  session(ctx.profile.id).pending = null;
  store.addAlert(ctx.profile.id, 'emergency', `EMERGENCY: calling ${ctx.profile.helper.name} (${ctx.profile.helper.phone}). 108 offered.`);
  return reply(ctx, 'emergencyCall', { helper: ctx.profile.helper.name }, {
    action: 'call', call: { helper: ctx.profile.helper.phone, ambulance: '108' }
  });
}

// Proactive reminders, polled by the app every minute.
function reminders(profileId, lang) {
  const ctx = makeCtx(profileId, null, lang);
  const r = schedule.dueReminders(ctx.db, ctx.profile);
  if (!r.items.length) return { due: false };
  const l = replyLang(ctx.lang);
  const list = r.items.map((m) => medName(m, l)).join(', ');
  if (r.overdue) {
    store.addAlert(ctx.profile.id, 'missed', `${ctx.profile.name} has not taken: ${r.items.map((m) => m.label.en).join(', ')} (${r.slot}).`);
    return { due: true, overdue: true, ...reply(ctx, 'reminderAgain', { name: displayName(ctx.profile), list }) };
  }
  return { due: true, overdue: false, ...reply(ctx, 'reminder', { name: displayName(ctx.profile), slot: SLOT[l][r.slot], list }) };
}

module.exports = { greet, handleUtterance, handleScan, handleChoice, escalateEmergency, reminders, resetSessions };
