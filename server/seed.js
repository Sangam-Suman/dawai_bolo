// Demo data for the prototype. Brand names are fictional, created for this demo.
// Dates are generated relative to "today" so the demo always shows one expired
// strip, one opened-too-long bottle and one medicine running low.

function isoDate(d) {
  return d.toISOString().slice(0, 10);
}

function addDays(base, days) {
  const d = new Date(base);
  d.setDate(d.getDate() + days);
  return d;
}

function buildSeed(now = new Date()) {
  const today = isoDate(now);

  const profiles = [
    {
      id: 'kamla',
      name: 'Kamla',
      honorific: 'ji',
      age: 68,
      gender: 'f',
      lang: 'hi',
      notes: 'BP and sugar, weak eyesight',
      hearingMode: false,
      routine: { morning: '08:00', afternoon: '13:30', night: '20:30' },
      helper: { name: 'Sunil', relation: 'son', phone: '+91-90000-00001' },
      consent: { doses: true, symptoms: true, alerts: true },
      fastingOn: null
    },
    {
      id: 'ramesh',
      name: 'Ramesh',
      honorific: 'ji',
      age: 72,
      gender: 'm',
      lang: 'hi',
      notes: 'BP, dry eyes, shares the phone with Kamla',
      hearingMode: true,
      routine: { morning: '07:30', afternoon: '13:00', night: '21:00' },
      helper: { name: 'Sunil', relation: 'son', phone: '+91-90000-00001' },
      consent: { doses: true, symptoms: false, alerts: true },
      fastingOn: null
    },
    {
      id: 'arjun',
      name: 'Arjun',
      honorific: '',
      age: 34,
      gender: 'm',
      lang: 'ta',
      notes: 'Low vision, on a six-month TB course',
      hearingMode: false,
      routine: { morning: '07:00', afternoon: '13:00', night: '21:00' },
      helper: { name: 'Priya', relation: 'sister', phone: '+91-90000-00002' },
      consent: { doses: true, symptoms: true, alerts: true },
      fastingOn: null
    }
  ];

  // One entry per medicine on a person's prescription.
  const medicines = [
    {
      id: 'm-amlodipine', profileId: 'kamla', generic: 'Amlodipine 5 mg', form: 'tablet',
      aliases: ['bp wali goli', 'बीपी वाली गोली', 'pressure ki goli', 'प्रेशर की गोली', 'bp tablet'],
      label: { hi: 'बीपी वाली गोली', en: 'BP tablet', ta: 'பிபி மாத்திரை' },
      dose: { hi: 'एक गोली', en: 'one tablet', ta: 'ஒரு மாத்திரை' },
      slots: ['night'], food: 'after', stock: 20
    },
    {
      id: 'm-metformin', profileId: 'kamla', generic: 'Metformin 500 mg', form: 'tablet',
      aliases: ['sugar wali goli', 'शुगर वाली गोली', 'sugar ki goli', 'शुगर की गोली', 'sugar tablet'],
      label: { hi: 'शुगर वाली गोली', en: 'sugar tablet', ta: 'சர்க்கரை மாத்திரை' },
      dose: { hi: 'एक गोली', en: 'one tablet', ta: 'ஒரு மாத்திரை' },
      slots: ['morning', 'night'], food: 'after', stock: 4
    },
    {
      id: 'm-levothyroxine', profileId: 'kamla', generic: 'Levothyroxine 50 mcg', form: 'tablet',
      aliases: ['thyroid wali goli', 'थायराइड वाली गोली', 'subah ki chhoti goli', 'सुबह की छोटी गोली', 'thyroid tablet'],
      label: { hi: 'थायराइड वाली गोली', en: 'thyroid tablet', ta: 'தைராய்டு மாத்திரை' },
      dose: { hi: 'एक गोली', en: 'one tablet', ta: 'ஒரு மாத்திரை' },
      slots: ['morning'], food: 'empty', stock: 30
    },
    {
      id: 'm-calcium', profileId: 'kamla', generic: 'Calcium + Vitamin D3', form: 'tablet',
      aliases: ['calcium', 'कैल्शियम', 'haddi wali goli', 'हड्डी वाली गोली', 'calcium tablet'],
      label: { hi: 'कैल्शियम की गोली', en: 'calcium tablet', ta: 'கால்சியம் மாத்திரை' },
      dose: { hi: 'एक गोली', en: 'one tablet', ta: 'ஒரு மாத்திரை' },
      slots: ['afternoon'], food: 'after', stock: 25
    },
    {
      id: 'm-cough', profileId: 'kamla', generic: 'Dextromethorphan syrup', form: 'syrup',
      aliases: ['khansi ka syrup', 'खांसी का सिरप', 'syrup', 'सिरप', 'cough syrup'],
      label: { hi: 'खांसी का सिरप', en: 'cough syrup', ta: 'இருமல் மருந்து' },
      dose: { hi: 'दो चम्मच, यानी दस एमएल', en: 'two spoons, that is 10 ml', ta: 'இரண்டு ஸ்பூன், அதாவது 10 மில்லி' },
      slots: ['night'], food: 'after', stock: 12
    },
    {
      id: 'r-telmisartan', profileId: 'ramesh', generic: 'Telmisartan 40 mg', form: 'tablet',
      aliases: ['bp ki goli', 'बीपी की गोली', 'subah wali goli', 'सुबह वाली गोली', 'bp tablet'],
      label: { hi: 'बीपी की गोली', en: 'BP tablet', ta: 'பிபி மாத்திரை' },
      dose: { hi: 'एक गोली', en: 'one tablet', ta: 'ஒரு மாத்திரை' },
      slots: ['morning'], food: 'after', stock: 18
    },
    {
      id: 'r-eyedrops', profileId: 'ramesh', generic: 'Carboxymethylcellulose eye drops', form: 'drops',
      aliases: ['aankh ki dawai', 'आंख की दवाई', 'aankh ki boond', 'आंख की बूंद', 'eye drops'],
      label: { hi: 'आंख की दवाई', en: 'eye drops', ta: 'கண் சொட்டு மருந்து' },
      dose: { hi: 'दोनों आंखों में एक-एक बूंद', en: 'one drop in each eye', ta: 'ஒவ்வொரு கண்ணிலும் ஒரு சொட்டு' },
      slots: ['morning', 'afternoon', 'night'], food: 'any', stock: 30
    },
    {
      id: 'a-rifampicin', profileId: 'arjun', generic: 'Rifampicin + Isoniazid', form: 'tablet',
      aliases: ['tb maathirai', 'டிபி மாத்திரை', 'காச நோய் மாத்திரை', 'kaalai maathirai', 'tb tablet'],
      label: { hi: 'टीबी की गोली', en: 'TB tablet', ta: 'டிபி மாத்திரை' },
      dose: { hi: 'दो गोली', en: 'two tablets', ta: 'இரண்டு மாத்திரை' },
      slots: ['morning'], food: 'empty', stock: 60
    },
    {
      id: 'a-pyrazinamide', profileId: 'arjun', generic: 'Pyrazinamide 750 mg', form: 'tablet',
      aliases: ['vellai maathirai', 'வெள்ளை மாத்திரை', 'periya maathirai', 'பெரிய மாத்திரை', 'white tablet'],
      label: { hi: 'सफ़ेद गोली', en: 'white tablet', ta: 'வெள்ளை மாத்திரை' },
      dose: { hi: 'एक गोली', en: 'one tablet', ta: 'ஒரு மாத்திரை' },
      slots: ['morning'], food: 'empty', stock: 2
    }
  ];

  // Physical strips or bottles in the house. Each links to a medicine above,
  // except the unknown strip, which is on nobody's list.
  const strips = [
    { id: 's-amlocare', brand: 'Amlocare 5', medicineId: 'm-amlodipine', color: '#e89aa6', expiry: isoDate(addDays(now, 400)) },
    { id: 's-amlodac', brand: 'Amlodac 5', medicineId: 'm-amlodipine', color: '#f0b27a', expiry: isoDate(addDays(now, 300)), note: 'Chemist substitute, same medicine' },
    { id: 's-glucotrim', brand: 'Glucotrim 500', medicineId: 'm-metformin', color: '#8fb8e6', expiry: isoDate(addDays(now, 250)) },
    { id: 's-thyrosafe', brand: 'Thyrosafe 50', medicineId: 'm-levothyroxine', color: '#efe08a', expiry: isoDate(addDays(now, 500)) },
    { id: 's-calcivit', brand: 'Calcivit D3', medicineId: 'm-calcium', color: '#a8d8a0', expiry: isoDate(addDays(now, -35)) },
    { id: 's-koffease', brand: 'Koff-Ease Syrup', medicineId: 'm-cough', color: '#b9a2e0', expiry: isoDate(addDays(now, 200)), openedOn: isoDate(addDays(now, -6)), useWithinDays: 30 },
    { id: 's-telmicor', brand: 'Telmicor 40', medicineId: 'r-telmisartan', color: '#e07b4f', expiry: isoDate(addDays(now, 330)) },
    { id: 's-lubrieye', brand: 'Lubrieye Drops', medicineId: 'r-eyedrops', color: '#7fd0d6', expiry: isoDate(addDays(now, 420)), openedOn: isoDate(addDays(now, -40)), useWithinDays: 28 },
    { id: 's-rifacom', brand: 'Rifacom', medicineId: 'a-rifampicin', color: '#c0504d', expiry: isoDate(addDays(now, 280)) },
    { id: 's-pyrazee', brand: 'Pyrazee 750', medicineId: 'a-pyrazinamide', color: '#d9d9d9', expiry: isoDate(addDays(now, 260)) },
    { id: 's-painfree', brand: 'Painfree-X', medicineId: null, generic: 'Diclofenac 50 mg', color: '#6f7d8c', expiry: isoDate(addDays(now, 150)) }
  ];

  // Kamla took her morning sugar tablet; Ramesh took his BP tablet.
  const doseLog = [
    { id: 'd1', profileId: 'kamla', medicineId: 'm-metformin', stripId: 's-glucotrim', slot: 'morning', date: today, time: '08:10' },
    { id: 'd2', profileId: 'ramesh', medicineId: 'r-telmisartan', stripId: 's-telmicor', slot: 'morning', date: today, time: '07:45' }
  ];

  return {
    version: 1,
    seededOn: today,
    demoClock: null,
    profiles,
    medicines,
    strips,
    doseLog,
    symptoms: [],
    alerts: [],
    orders: []
  };
}

module.exports = { buildSeed, isoDate, addDays };
