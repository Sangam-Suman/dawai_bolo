// A tiny JSON-file store. Good enough for a prototype; swap for Postgres or
// Supabase later without touching the engine, which only sees plain objects.
const fs = require('fs');
const path = require('path');
const { buildSeed } = require('./seed');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

let db = null;
let saveTimer = null;

function load() {
  if (db) return db;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(DB_FILE)) {
      db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      return db;
    }
  } catch (err) {
    console.warn('[store] could not read db, reseeding:', err.message);
  }
  db = buildSeed();
  persist();
  return db;
}

function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    } catch (err) {
      // A read-only disk must never stop the app from working in memory.
      console.warn('[store] could not save db:', err.message);
    }
  }, 50);
}

function reset() {
  db = buildSeed();
  persist();
  return db;
}

function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

const store = {
  get db() { return load(); },
  persist,
  reset,
  newId,
  profile: (id) => load().profiles.find((p) => p.id === id),
  medicine: (id) => load().medicines.find((m) => m.id === id),
  strip: (id) => load().strips.find((s) => s.id === id),
  medicinesFor: (profileId) => load().medicines.filter((m) => m.profileId === profileId),
  addAlert(profileId, kind, message) {
    const p = store.profile(profileId);
    if (p && p.consent && p.consent.alerts === false && kind !== 'emergency') return null;
    const alert = {
      id: newId('al'), profileId, kind, message,
      channel: 'WhatsApp (mock)', to: p ? p.helper.name : 'helper',
      at: new Date().toISOString(), read: false
    };
    load().alerts.unshift(alert);
    persist();
    return alert;
  }
};

module.exports = store;
