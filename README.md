# Dawai Bolo · दवाई बोलो

**A voice-first medicine companion for India.** Hold up a strip or bottle and ask, in your own language, *"Yeh kaunsi dawai hai? Abhi leni hai?"* ("Which medicine is this? Should I take it now?"). Dawai Bolo answers from your own prescription and dose log: what it is, whether it's due, whether you already took it, and whether it has expired.

Built for the **India Runs on Voice** hackathon (Scaler × Wispr Flow), Round 2, theme **Everyday access for all**.

## Run it (one command)

```bash
docker compose up --build
```

Open **http://localhost:3000**. No API keys and no `.env` file are needed.

- Voice screen: `http://localhost:3000/`
- Helper dashboard: `http://localhost:3000/helper`

Without Docker: `npm install && npm start` (Node 18+). Tests: `npm test`.

> **Use Chrome** (desktop or Android) for voice. Voice uses the browser's built-in speech recognition and speech engines for Hindi, Tamil and English. On a browser without speech recognition, type in the box under the mic instead.

## Who it is for

People of any age who depend on getting their medicines right but cannot fully manage it alone:

- people with weak eyesight or blindness
- people who can't read English labels
- patients on long, strict courses (BP, diabetes, thyroid, TB, epilepsy, heart)
- people just discharged from hospital, or with tremors or memory problems
- caregivers who give medicine to someone else (a parent, domestic helper or son)

## What the prototype does

| Spoken in | What Dawai Bolo does |
|---|---|
| "यह कौन सी दवाई है? अभी लेनी है?" / "இது என்ன மாத்திரை?" / "Which medicine is this?" | Opens the camera, guides by voice ("hold still"), captures with a beep, reads the strip |
| *(strip shown)* | Answers: **due now** (dose and food rule), **already taken** (with time), **same medicine, other brand** (double-dose stop), **not now**, **expired**, **opened too long** (drops, syrups), **someone else's medicine**, **not on your list** |
| "ले ली" / "taken" / "எடுத்துவிட்டேன்" | Logs the dose and reduces stock |
| "आज क्या बाकी है?" / "What's left today?" | Lists the doses still left today |
| "खांसी का सिरप कितना?" | Gives the amount: "two spoons, that's 10 ml" |
| "आज व्रत है" ("I'm fasting today") | Shifts after-food reminders until after a meal |
| "चक्कर आ रहा है" ("I feel dizzy") | Saves a symptom note for the doctor and tells the helper, if the person allows |
| "सांस नहीं आ रही" ("I can't breathe") | Confirms once; if there's no answer in 10 s, calls the helper and offers 108 |
| "फिर से बोलो" / "धीरे बोलो" ("say again" / "speak slowly") | Repeats the last answer, slower if asked |
| "Ramesh ji ki dawai" | Switches to another person on the same phone |
| *(low stock)* | "Only 2 days left. Shall I send an order to the chemist?" |
| *(dose time passes)* | Speaks a reminder; if still missed, alerts the helper |

### Safety rules built into the engine

- **Two signals or no answer.** A medicine is confirmed only when the printed text (OCR) **and** the strip's look (its colour, or its saved photo) agree. Otherwise the app asks "this one or that one?" with two large pictures. If it is still unsure it says "पक्का नहीं पता" ("I'm not sure") and alerts the helper.
- **Never generates medical advice.** Every spoken sentence is built from the saved prescription and dose log. The app never suggests, changes or stops a medicine.
- **Consent.** The person controls whether helpers see the dose log, symptoms and alerts.

### Noise, accents and mixed languages

- The language is detected for every sentence: by script (Devanagari, Tamil, Bengali and others) or by romanised hint words. Mixed speech like "BP wali tablet raat ko?" works.
- Devanagari is transliterated, so "बीपी वाली गोली" matches "bp wali goli". English words that speech engines write in Devanagari (बीपी, शुगर, सिरप) are mapped back.
- Each person's own words for each medicine are matched first, with fuzzy matching (character bigrams and spelling folding), to handle accents, dialects and slurred speech.
- Low-confidence speech is never guessed: the app asks once, then shows choices or hands over to the helper. After 7 s of silence it re-prompts once.
- **Hearing mode:** slower voice, vibration, and bigger, higher-contrast text.
- **No small buttons:** tap anywhere on the big panel, or press Space, to talk.

## Demo data

Three people share one phone (all brand names are fictional):

- **Kamla ji**, 68, Hindi: BP, sugar (running low), thyroid, an **expired** calcium strip, cough syrup, and a chemist-substitute BP brand (shows the duplicate check)
- **Ramesh ji**, 72, Hindi, hearing mode: BP tablet, and eye drops **opened 40 days ago** (use within 28)
- **Arjun**, 34, Tamil, low vision: TB course

Use **Helper dashboard → Demo controls** to set the clock to morning, afternoon or night, or to reset the data. With no camera available, tap a **demo strip** in the camera panel; it acts as holding that strip up.

## Architecture

```
public/           PWA (no build step)
  index.html      voice screen: tap anywhere, camera, choices, emergency
  helper.html     helper dashboard: setup, alerts, dose log, consent, demo clock
  js/voice.js     Web Speech API: listen (hi-IN, ta-IN, en-IN) and speak
  js/camera.js    camera, brightness check, strip colour, Tesseract.js OCR (lazy-loaded)
  sw.js           offline app shell
server/
  index.js        Express API + live-drawn demo strip images
  store.js        JSON file store (swap for Postgres later)
  seed.js         demo people, medicines, strips, dose log
  engine/
    text.js       transliteration, language detection, fuzzy matching
    intents.js    multilingual intent lexicon (hi, ta, en, plus bn/mr/te/kn/gu/pa words)
    matcher.js    two-signal strip identification, expiry parsing, spoken-name matching
    schedule.js   routine-based dose timing, reminders, stock, expiry checks
    replies.js    everything it says, in Hindi, Tamil and English (gender-aware Hindi)
    brain.js      the conversation: pending questions, emergencies, reorders
test/             node:test suite for the engine
```

## Optional keys (`.env.example`)

| Variable | Used for | Without it |
|---|---|---|
| `SARVAM_API_KEY` / `BHASHINI_API_KEY` | Cloud Indian-language speech (planned engine swap) | Browser speech is used; the app shows "key not set" |
| `WHATSAPP_TOKEN` | Real WhatsApp alerts to helpers | Alerts appear on the helper dashboard |

## What's next

Cloud speech for 22 languages through BHASHINI or Sarvam, an IVR line for keypad phones, a native Android app with on-device speech for offline use, photo-embedding strip matching, and pharmacy onboarding.

## Team

Team **Xeno**: Tanisha Gupta (lead) and Sangam Suman.

MIT License.
