// Dose timing. Doses follow the person's own routine (when they eat and sleep),
// not fixed clock times, and a demo clock lets us show any time of day.

const SLOTS = ['morning', 'afternoon', 'night'];
const WINDOW_BEFORE_MIN = 90; // a dose counts as "due" 90 minutes early...
const WINDOW_AFTER_MIN = 240; // ...until 4 hours after its routine time.

function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + (m || 0);
}

function fromMinutes(min) {
  const h = Math.floor(min / 60) % 24;
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function pad(n) { return String(n).padStart(2, '0'); }

// "Now" in local time, honouring the demo clock if one is set.
function now(db) {
  const real = new Date();
  const date = `${real.getFullYear()}-${pad(real.getMonth() + 1)}-${pad(real.getDate())}`;
  const time = db && db.demoClock ? db.demoClock : `${pad(real.getHours())}:${pad(real.getMinutes())}`;
  return { date, time, minutes: toMinutes(time) };
}

// Which routine slot (if any) we are in right now for this person.
function currentSlot(profile, clock) {
  for (const slot of SLOTS) {
    const t = toMinutes(profile.routine[slot]);
    if (clock.minutes >= t - WINDOW_BEFORE_MIN && clock.minutes <= t + WINDOW_AFTER_MIN) return slot;
  }
  return null;
}

function nextSlotFor(med, profile, clock) {
  const upcoming = med.slots
    .map((s) => ({ s, t: toMinutes(profile.routine[s]) }))
    .sort((a, b) => a.t - b.t);
  const later = upcoming.find((u) => u.t - WINDOW_BEFORE_MIN > clock.minutes);
  return (later || upcoming[0]).s;
}

function takenEntries(db, profileId, medicineId, slot, date) {
  return db.doseLog.filter((d) => d.profileId === profileId && d.medicineId === medicineId && d.slot === slot && d.date === date);
}

// The dose decision for one medicine at this moment.
//   due        -> take it now
//   taken      -> already taken in this slot (same strip/brand)
//   duplicate  -> already taken in this slot under a different brand
//   notDue     -> belongs to another time of day
function doseStatus(db, profile, med, stripId) {
  const clock = now(db);
  const slot = currentSlot(profile, clock);
  if (!slot || !med.slots.includes(slot)) {
    return { status: 'notDue', slot: nextSlotFor(med, profile, clock), clock };
  }
  const entries = takenEntries(db, profile.id, med.id, slot, clock.date);
  if (entries.length) {
    const last = entries[entries.length - 1];
    const sameBrand = !stripId || !last.stripId || last.stripId === stripId;
    return { status: sameBrand ? 'taken' : 'duplicate', slot, time: last.time, clock };
  }
  return { status: 'due', slot, clock };
}

// Everything not yet taken today, in routine order.
function remainingToday(db, profile) {
  const clock = now(db);
  const out = [];
  const meds = db.medicines.filter((m) => m.profileId === profile.id);
  for (const slot of SLOTS) {
    for (const med of meds) {
      if (!med.slots.includes(slot)) continue;
      if (takenEntries(db, profile.id, med.id, slot, clock.date).length) continue;
      const slotEnd = toMinutes(profile.routine[slot]) + WINDOW_AFTER_MIN;
      out.push({ med, slot, missed: clock.minutes > slotEnd });
    }
  }
  return out;
}

// Doses whose time has come and which are still not taken. "overdue" means
// more than 30 minutes past the routine time: time to tell the helper.
function dueReminders(db, profile) {
  const clock = now(db);
  const slot = currentSlot(profile, clock);
  if (!slot) return { slot: null, items: [], overdue: false };
  const meds = db.medicines.filter((m) => m.profileId === profile.id && m.slots.includes(slot));
  const items = meds.filter((m) => !takenEntries(db, profile.id, m.id, slot, clock.date).length);
  const overdue = clock.minutes > toMinutes(profile.routine[slot]) + 30;
  const started = clock.minutes >= toMinutes(profile.routine[slot]);
  return { slot, items: started ? items : [], overdue };
}

function daysLeft(med) {
  const perDay = Math.max(1, med.slots.length);
  return Math.floor((med.stock || 0) / perDay);
}

// Expiry checks: the printed date, and "use within N days of opening".
function expiryCheck(strip, clock, ocrExpiry) {
  const printed = ocrExpiry || strip.expiry;
  if (printed && printed < clock.date) return { kind: 'expired', date: printed };
  if (strip.openedOn && strip.useWithinDays) {
    const opened = new Date(strip.openedOn);
    const today = new Date(clock.date);
    const days = Math.round((today - opened) / 86400000);
    if (days > strip.useWithinDays) return { kind: 'openedTooLong', days };
  }
  return null;
}

module.exports = {
  SLOTS, now, currentSlot, doseStatus, remainingToday, dueReminders, daysLeft, expiryCheck,
  toMinutes, fromMinutes
};
