// Everything Dawai Bolo says, per language. Short, warm sentences that always
// repeat the medicine name. Hindi uses the listener's gender for verb forms.
// Native speakers should review these before any real rollout.

const SLOT = {
  hi: { morning: 'सुबह', afternoon: 'दोपहर', night: 'रात' },
  en: { morning: 'morning', afternoon: 'afternoon', night: 'night' },
  ta: { morning: 'காலை', afternoon: 'மதியம்', night: 'இரவு' }
};

const FOOD = {
  hi: { after: 'खाने के बाद', before: 'खाने से पहले', empty: 'खाली पेट', any: 'कभी भी' },
  en: { after: 'after food', before: 'before food', empty: 'on an empty stomach', any: 'at any time' },
  ta: { after: 'சாப்பாட்டுக்குப் பின்', before: 'சாப்பாட்டுக்கு முன்', empty: 'வெறும் வயிற்றில்', any: 'எப்போது வேண்டுமானாலும்' }
};

// Hindi verb endings that change with the listener's gender.
function hiG(gender, f, m) { return gender === 'f' ? f : m; }

const T = {
  hi: {
    who: (p) => `नमस्ते! कौन बोल रहा है? ${p.names}?`,
    greet: (p) => `नमस्ते ${p.name}, कौन सी दवाई देखनी है?`,
    switched: (p) => `ठीक है, अब ${p.name} की दवाइयाँ।`,
    holdStrip: () => 'पत्ता कैमरे के सामने पकड़िए।',
    cameraHint: () => 'पत्ता थोड़ा सीधा कीजिए, रोशनी में।',
    due: (p) => `हाँ, यह आपकी ${p.med} है, ${p.slot} की। ${p.dose}, ${p.food}।`,
    dueFasting: (p) => `यह आपकी ${p.med} है, ${p.slot} की। आज व्रत है, इसलिए ${p.dose} खाना खाने के बाद ही लीजिए।`,
    alreadyTaken: (p) => `रुकिए, यह ${p.med} आज ${p.time} बजे ${hiG(p.gender, 'ले चुकी हैं', 'ले चुके हैं')}। दोबारा मत लीजिए।`,
    duplicate: (p) => `रुकिए, यह वही ${p.med} है जो आपने ${p.time} बजे ली थी, बस कंपनी अलग है। दोबारा मत लीजिए।`,
    notDue: (p) => `यह ${p.med} ${p.slot} की है, अभी नहीं।`,
    expired: (p) => `यह ${p.med} एक्सपायर हो चुकी है, इसे मत लीजिए। मैंने ${p.helper} को बता दिया है।`,
    openedTooLong: (p) => `यह ${p.med} ${p.days} दिन पहले खोली थी, अब इस्तेमाल मत कीजिए। नई मंगवानी होगी, मैंने ${p.helper} को बता दिया है।`,
    someoneElse: (p) => `यह ${p.owner} की दवाई है, आपकी नहीं।`,
    unknown: () => 'यह दवाई आपकी लिस्ट में नहीं है। केमिस्ट से पूछ लीजिए।',
    unsure: (p) => `पक्का नहीं पता। क्या यह ${p.a} है, या ${p.b}?`,
    unsureFinal: (p) => `पक्का नहीं पता। मैंने ${p.helper} को बता दिया है, वे देख लेंगे।`,
    logged: (p) => `ठीक है, ${p.med} लिख ली।`,
    nothingToLog: () => 'कौन सी दवाई ली? पत्ता दिखाइए या नाम बोलिए।',
    remaining: (p) => `आज अभी ${p.list} बाकी है।`,
    noneRemaining: () => 'आज की सारी दवाइयाँ हो गई हैं।',
    amount: (p) => `${p.med}: ${p.dose}, ${p.food}।`,
    fasting: () => 'ठीक है, आज व्रत है। खाने के बाद वाली दवाइयाँ खाना खाने के बाद ही याद दिलाऊँगी।',
    symptom: (p) => `मैंने लिख लिया: ${p.symptom}। डॉक्टर को अगली बार बताएँगे${p.shared ? `, और ${p.helper} को भी बता दिया है` : ''}।`,
    emergencyConfirm: (p) => `क्या आपको अभी मदद चाहिए? "हाँ" बोलिए, मैं ${p.helper} को फ़ोन करती हूँ।`,
    emergencyCall: (p) => `${p.helper} को फ़ोन कर रही हूँ। 108 भी तैयार है।`,
    emergencyCancel: () => 'ठीक है। ज़रूरत हो तो फिर बोलिए।',
    lowStock: (p) => `${p.med} सिर्फ़ ${p.days} दिन की बची है। केमिस्ट को ऑर्डर भेज दूँ?`,
    ordered: (p) => `ठीक है, ${p.med} का ऑर्डर भेज दिया।`,
    notOrdered: () => 'ठीक है, ऑर्डर नहीं भेजा।',
    notHeard: () => 'माफ़ कीजिए, ठीक से सुनाई नहीं दिया। थोड़ा पास आकर दोबारा बोलिए।',
    help: () => 'आप पूछ सकते हैं: यह कौन सी दवाई है, आज क्या बाकी है, या दवाई लेने के बाद "ले ली" बोलिए।',
    reminder: (p) => `${p.name}, ${p.slot} की दवाई का समय हो गया: ${p.list}।`,
    reminderAgain: (p) => `${p.name}, ${p.list} अभी बाकी है। ले ली हो तो "ले ली" बोलिए।`
  },
  en: {
    who: (p) => `Hello! Who is speaking? ${p.names}?`,
    greet: (p) => `Hello ${p.name}, which medicine do you want to check?`,
    switched: (p) => `Okay, now showing ${p.name}'s medicines.`,
    holdStrip: () => 'Hold the strip in front of the camera.',
    cameraHint: () => 'Hold the strip a little straighter, in the light.',
    due: (p) => `Yes, this is your ${p.slot} ${p.med}. ${cap(p.dose)}, ${p.food}.`,
    dueFasting: (p) => `This is your ${p.slot} ${p.med}. You are fasting today, so take ${p.dose} only after you eat.`,
    alreadyTaken: (p) => `Wait, you already took this ${p.med} today at ${p.time}. Don't take it again.`,
    duplicate: (p) => `Wait, this is the same ${p.med} you took at ${p.time}, just a different company. Don't take it again.`,
    notDue: (p) => `This ${p.med} is for the ${p.slot}, not now.`,
    expired: (p) => `This ${p.med} has expired. Don't take it. I have told ${p.helper}.`,
    openedTooLong: (p) => `This ${p.med} was opened ${p.days} days ago and should not be used now. I have told ${p.helper} to get a new one.`,
    someoneElse: (p) => `This is ${p.owner}'s medicine, not yours.`,
    unknown: () => 'This medicine is not on your list. Please ask the chemist.',
    unsure: (p) => `I'm not sure. Is it ${p.a}, or ${p.b}?`,
    unsureFinal: (p) => `I'm not sure. I have told ${p.helper}, who will check.`,
    logged: (p) => `Okay, noted your ${p.med}.`,
    nothingToLog: () => 'Which medicine did you take? Show the strip or say its name.',
    remaining: (p) => `Still left today: ${p.list}.`,
    noneRemaining: () => 'All of today\'s medicines are done.',
    amount: (p) => `${cap(p.med)}: ${p.dose}, ${p.food}.`,
    fasting: () => 'Okay, you are fasting today. I will remind you about after-food medicines only after you eat.',
    symptom: (p) => `Noted: ${p.symptom}. We will tell the doctor next time${p.shared ? `, and I have told ${p.helper}` : ''}.`,
    emergencyConfirm: (p) => `Do you need help right now? Say "yes" and I will call ${p.helper}.`,
    emergencyCall: (p) => `Calling ${p.helper} now. 108 is ready too.`,
    emergencyCancel: () => 'Okay. Tell me if you need help.',
    lowStock: (p) => `Only ${p.days} days of ${p.med} are left. Shall I send an order to the chemist?`,
    ordered: (p) => `Okay, I have sent an order for ${p.med}.`,
    notOrdered: () => 'Okay, no order sent.',
    notHeard: () => 'Sorry, I could not hear that clearly. Please come a little closer and say it again.',
    help: () => 'You can ask: which medicine is this, what is left today, or say "taken" after a dose.',
    reminder: (p) => `${p.name}, it is time for your ${p.slot} medicines: ${p.list}.`,
    reminderAgain: (p) => `${p.name}, ${p.list} is still left. Say "taken" if you have taken it.`
  },
  ta: {
    who: (p) => `வணக்கம்! யார் பேசுகிறீர்கள்? ${p.names}?`,
    greet: (p) => `வணக்கம் ${p.name}, எந்த மருந்தைப் பார்க்க வேண்டும்?`,
    switched: (p) => `சரி, இப்போது ${p.name} அவர்களின் மருந்துகள்.`,
    holdStrip: () => 'மருந்து அட்டையை கேமரா முன் பிடியுங்கள்.',
    cameraHint: () => 'அட்டையை வெளிச்சத்தில் கொஞ்சம் நேராகப் பிடியுங்கள்.',
    due: (p) => `ஆம், இது உங்கள் ${p.slot} ${p.med}. ${p.dose}, ${p.food}.`,
    dueFasting: (p) => `இது உங்கள் ${p.slot} ${p.med}. இன்று விரதம், அதனால் சாப்பிட்ட பிறகே ${p.dose} எடுங்கள்.`,
    alreadyTaken: (p) => `நில்லுங்கள், இந்த ${p.med} இன்று ${p.time} மணிக்கு ஏற்கனவே எடுத்துவிட்டீர்கள். மீண்டும் எடுக்க வேண்டாம்.`,
    duplicate: (p) => `நில்லுங்கள், இது நீங்கள் ${p.time} மணிக்கு எடுத்த அதே ${p.med}, கம்பெனி மட்டும் வேறு. மீண்டும் எடுக்க வேண்டாம்.`,
    notDue: (p) => `இந்த ${p.med} ${p.slot} நேரத்துக்கு, இப்போது இல்லை.`,
    expired: (p) => `இந்த ${p.med} காலாவதியாகிவிட்டது, எடுக்க வேண்டாம். ${p.helper}-க்கு தெரிவித்துவிட்டேன்.`,
    openedTooLong: (p) => `இந்த ${p.med} ${p.days} நாட்களுக்கு முன் திறக்கப்பட்டது, இனி பயன்படுத்த வேண்டாம். ${p.helper}-க்கு தெரிவித்துவிட்டேன்.`,
    someoneElse: (p) => `இது ${p.owner} அவர்களின் மருந்து, உங்களுடையது அல்ல.`,
    unknown: () => 'இந்த மருந்து உங்கள் பட்டியலில் இல்லை. மருந்துக் கடையில் கேளுங்கள்.',
    unsure: (p) => `உறுதியாகத் தெரியவில்லை. இது ${p.a}-ஆ, அல்லது ${p.b}-ஆ?`,
    unsureFinal: (p) => `உறுதியாகத் தெரியவில்லை. ${p.helper}-க்கு தெரிவித்துவிட்டேன், அவர் பார்த்துக்கொள்வார்.`,
    logged: (p) => `சரி, ${p.med} குறித்துக்கொண்டேன்.`,
    nothingToLog: () => 'எந்த மருந்து எடுத்தீர்கள்? அட்டையைக் காட்டுங்கள் அல்லது பெயரைச் சொல்லுங்கள்.',
    remaining: (p) => `இன்று இன்னும் மீதம்: ${p.list}.`,
    noneRemaining: () => 'இன்றைய எல்லா மருந்துகளும் முடிந்துவிட்டன.',
    amount: (p) => `${p.med}: ${p.dose}, ${p.food}.`,
    fasting: () => 'சரி, இன்று விரதம். சாப்பாட்டுக்குப் பின் எடுக்கும் மருந்துகளை சாப்பிட்ட பிறகே நினைவூட்டுவேன்.',
    symptom: (p) => `குறித்துக்கொண்டேன்: ${p.symptom}. அடுத்த முறை டாக்டரிடம் சொல்லலாம்${p.shared ? `, ${p.helper}-க்கும் தெரிவித்துவிட்டேன்` : ''}.`,
    emergencyConfirm: (p) => `உங்களுக்கு இப்போதே உதவி வேண்டுமா? "ஆம்" என்று சொல்லுங்கள், ${p.helper}-ஐ அழைக்கிறேன்.`,
    emergencyCall: (p) => `${p.helper}-ஐ அழைக்கிறேன். 108 தயாராக உள்ளது.`,
    emergencyCancel: () => 'சரி. உதவி வேண்டுமென்றால் சொல்லுங்கள்.',
    lowStock: (p) => `${p.med} இன்னும் ${p.days} நாளுக்கு மட்டுமே உள்ளது. ஆர்டர் அனுப்பட்டுமா?`,
    ordered: (p) => `சரி, ${p.med} ஆர்டர் அனுப்பிவிட்டேன்.`,
    notOrdered: () => 'சரி, ஆர்டர் அனுப்பவில்லை.',
    notHeard: () => 'மன்னிக்கவும், சரியாகக் கேட்கவில்லை. கொஞ்சம் அருகில் வந்து மீண்டும் சொல்லுங்கள்.',
    help: () => 'நீங்கள் கேட்கலாம்: இது என்ன மருந்து, இன்று என்ன மீதம், அல்லது மருந்து எடுத்த பின் "எடுத்துவிட்டேன்" என்று சொல்லுங்கள்.',
    reminder: (p) => `${p.name}, ${p.slot} மருந்து நேரம்: ${p.list}.`,
    reminderAgain: (p) => `${p.name}, ${p.list} இன்னும் மீதம் உள்ளது. எடுத்திருந்தால் "எடுத்துவிட்டேன்" என்று சொல்லுங்கள்.`
  }
};

function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

const SUPPORTED = Object.keys(T);

// Languages we can hear but not yet speak fully fall back to Hindi, then English.
function replyLang(lang) {
  if (SUPPORTED.includes(lang)) return lang;
  return ['bn', 'mr', 'gu', 'pa'].includes(lang) ? 'hi' : 'en';
}

function say(lang, key, params = {}) {
  const l = replyLang(lang);
  const fn = T[l][key] || T.en[key];
  return { text: fn(params), lang: l };
}

module.exports = { say, SLOT, FOOD, replyLang, SUPPORTED };
