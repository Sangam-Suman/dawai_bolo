// Tests for the conversation engine. Run with: npm test
const { test, beforeEach } = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'dawai-'));
const store = require('../server/store');
const brain = require('../server/engine/brain');
const { detectLanguage, similarity } = require('../server/engine/text');
const { detectIntent } = require('../server/engine/intents');
const { parseExpiry } = require('../server/engine/matcher');

function setClock(t) { store.db.demoClock = t; }

beforeEach(() => { store.reset(); brain.resetSessions(); });

test('detects language from script and mixed speech', () => {
  assert.strictEqual(detectLanguage('यह कौन सी दवाई है?'), 'hi');
  assert.strictEqual(detectLanguage('இது என்ன மாத்திரை?'), 'ta');
  assert.strictEqual(detectLanguage('BP wali tablet raat ko?'), 'hi');
  assert.strictEqual(detectLanguage('which medicine is this'), 'en');
});

test('matches Devanagari and romanised names', () => {
  assert.ok(similarity('बीपी वाली गोली', 'bp wali goli') > 0.9);
});

test('understands intents across languages', () => {
  assert.strictEqual(detectIntent('ले ली')[0].intent, 'taken');
  assert.strictEqual(detectIntent('aaj kya baaki hai')[0].intent, 'remaining');
  assert.strictEqual(detectIntent('saans nahi aa rahi')[0].intent, 'emergency');
  assert.strictEqual(detectIntent('இது என்ன மாத்திரை')[0].intent, 'identify');
});

test('reads expiry dates from strip text', () => {
  assert.strictEqual(parseExpiry('EXP 08/2027'), '2027-08-31');
  assert.strictEqual(parseExpiry('Exp. Date: 02-26'), '2026-02-28');
  assert.strictEqual(parseExpiry('EXP AUG 2027'), '2027-08-31');
});

test('due dose, then already taken, then same drug other brand', () => {
  setClock('20:30');
  let r = brain.handleScan({ profileId: 'kamla', stripId: 's-amlocare', ocrText: 'Amlocare 5 Amlodipine EXP 12/2030' });
  assert.strictEqual(r.key, 'due');
  r = brain.handleUtterance({ profileId: 'kamla', text: 'ले ली' });
  assert.strictEqual(r.key, 'logged');
  r = brain.handleScan({ profileId: 'kamla', stripId: 's-amlocare', ocrText: 'Amlocare 5 Amlodipine' });
  assert.strictEqual(r.key, 'alreadyTaken');
  r = brain.handleScan({ profileId: 'kamla', stripId: 's-amlodac', ocrText: 'Amlodac 5 Amlodipine' });
  assert.strictEqual(r.key, 'duplicate');
});

test('expired strip is refused and the helper is alerted', () => {
  setClock('13:30');
  const before = store.db.alerts.length;
  const r = brain.handleScan({ profileId: 'kamla', stripId: 's-calcivit', ocrText: 'Calcivit D3 Calcium Vitamin' });
  assert.strictEqual(r.key, 'expired');
  assert.ok(store.db.alerts.length > before);
});

test('eye drops opened too long ago are refused', () => {
  setClock('08:00');
  const r = brain.handleScan({ profileId: 'ramesh', stripId: 's-lubrieye', ocrText: 'Lubrieye Drops Carboxymethylcellulose' });
  assert.strictEqual(r.key, 'openedTooLong');
});

test("someone else's medicine and unknown medicine", () => {
  setClock('08:00');
  let r = brain.handleScan({ profileId: 'kamla', stripId: 's-telmicor', ocrText: 'Telmicor 40 Telmisartan' });
  assert.strictEqual(r.key, 'someoneElse');
  r = brain.handleScan({ profileId: 'kamla', stripId: 's-painfree', ocrText: 'Painfree-X Diclofenac' });
  assert.strictEqual(r.key, 'unknown');
});

test('never confirms on a single signal: text and look disagree', () => {
  setClock('20:30');
  const r = brain.handleScan({ profileId: 'kamla', stripId: 's-glucotrim', ocrText: 'Amlocare 5 Amlodipine' });
  assert.strictEqual(r.key, 'unsure');
  assert.strictEqual(r.choices.length, 2);
  const pick = brain.handleUtterance({ profileId: 'kamla', text: 'pehli wali' });
  assert.ok(['due', 'notDue', 'alreadyTaken', 'duplicate'].includes(pick.key));
});

test('unreadable strip asks to retry, then hands over to the helper', () => {
  let r = brain.handleScan({ profileId: 'kamla', ocrText: '', attempt: 1 });
  assert.strictEqual(r.key, 'cameraHint');
  r = brain.handleScan({ profileId: 'kamla', ocrText: '', attempt: 2 });
  assert.strictEqual(r.key, 'unsureFinal');
});

test('emergency asks once, then escalates', () => {
  let r = brain.handleUtterance({ profileId: 'kamla', text: 'सांस नहीं आ रही' });
  assert.strictEqual(r.action, 'emergencyCountdown');
  r = brain.handleUtterance({ profileId: 'kamla', text: 'हाँ' });
  assert.strictEqual(r.action, 'call');
});

test('low stock offers a reorder', () => {
  setClock('20:30');
  const r = brain.handleScan({ profileId: 'kamla', stripId: 's-glucotrim', ocrText: 'Glucotrim 500 Metformin' });
  assert.strictEqual(r.followUp, 'lowStock');
  const ok = brain.handleUtterance({ profileId: 'kamla', text: 'haan' });
  assert.strictEqual(ok.key, 'ordered');
});

test('Tamil user gets Tamil replies', () => {
  setClock('07:00');
  const r = brain.handleScan({ profileId: 'arjun', stripId: 's-rifacom', ocrText: 'Rifacom Rifampicin Isoniazid' });
  assert.strictEqual(r.key, 'due');
  assert.strictEqual(r.lang, 'ta');
});

test('asking by name without the camera', () => {
  setClock('20:30');
  const r = brain.handleUtterance({ profileId: 'kamla', text: 'बीपी वाली गोली अभी लेनी है?' });
  assert.strictEqual(r.key, 'due');
});

test('low-confidence speech is never guessed', () => {
  const r = brain.handleUtterance({ profileId: 'kamla', text: 'kuch', confidence: 0.2 });
  assert.strictEqual(r.key, 'notHeard');
});

test('a general question is not mistaken for a medicine name', () => {
  setClock('07:00');
  const r = brain.handleUtterance({ profileId: 'arjun', text: 'இது என்ன மாத்திரை?' });
  assert.strictEqual(r.action, 'openCamera');
  const h = brain.handleUtterance({ profileId: 'kamla', text: 'यह कौन सी दवाई है? अभी लेनी है?' });
  assert.strictEqual(h.action, 'openCamera');
});
