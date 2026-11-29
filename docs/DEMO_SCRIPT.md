# Demo video script (under 3 minutes)

Record in **Chrome** on a laptop (screen + your voice) or on an Android phone. Allow the microphone (and camera, if you use it). Before recording:

1. Run `docker compose up --build`, open `http://localhost:3000/helper` and click **Reset demo data**.
2. Click **Night 20:30** under Demo controls.
3. Open `http://localhost:3000/`, pick **Kamla ji**, and turn the volume up so the spoken replies are recorded.

| Time | Show | Say (into the mic) | Dawai Bolo answers |
|---|---|---|---|
| 0:00–0:15 | Title, or your face | "Kamla ji, 68, takes five medicines and can't read the strips. Dawai Bolo lets her just ask." | — |
| 0:15–0:35 | Tap the big panel | "यह कौन सी दवाई है? अभी लेनी है?" ("Which medicine is this? Should I take it now?") | Opens the camera: "पत्ता कैमरे के सामने पकड़िए" ("Hold the strip in front of the camera"). Tap the **Amlocare 5** demo strip, or hold a printed strip. Answer: "हाँ, यह आपकी बीपी वाली गोली है, रात की। एक गोली, खाने के बाद।" ("Yes, this is your BP tablet, the night one. One tablet, after food.") |
| 0:35–0:45 | Tap | "ले ली" ("Taken") | "ठीक है, बीपी वाली गोली लिख ली।" ("Okay, I've noted the BP tablet.") |
| 0:45–1:05 | Tap, ask again, show **Amlodac 5** | "यह कौन सी दवाई है?" ("Which medicine is this?") | "रुकिए, यह वही बीपी वाली गोली है… बस कंपनी अलग है। दोबारा मत लीजिए।" ("Wait, this is the same BP tablet… only the company is different. Don't take it again.") |
| 1:05–1:20 | Ask, show **Calcivit D3** | "यह कौन सी दवाई है?" ("Which medicine is this?") | Red **EXPIRED** banner: "एक्सपायर हो चुकी है, इसे मत लीजिए।" ("It has expired, don't take it.") |
| 1:20–1:35 | Ask, show **Glucotrim 500** | "अभी लेनी है?" ("Should I take it now?") | Due, plus "सिर्फ़ 2 दिन की बची है। ऑर्डर भेज दूँ?" ("Only 2 days left. Shall I send an order?") → say "हाँ" ("Yes") → order sent |
| 1:35–1:50 | Tap | "आज क्या बाकी है?" ("What's left today?") then "खांसी का सिरप कितना?" ("How much cough syrup?") | Lists what's left; "दो चम्मच, यानी दस एमएल" ("two spoons, that's 10 ml") |
| 1:50–2:05 | Tap **Arjun** | "இது என்ன மாத்திரை?" ("Which tablet is this?") and show **Rifacom** (set clock to Morning 08:00 first) | Answers in Tamil |
| 2:05–2:20 | Kamla, tap | "सांस नहीं आ रही" ("I can't breathe") | Emergency screen with a 10-second countdown, then calls the helper and offers 108 |
| 2:20–2:45 | Open `/helper` | "The helper sees alerts, the dose log and expiry warnings, only with the patient's consent." | Alerts list, red expired badges, consent toggles |
| 2:45–3:00 | Back to the voice screen | "Two signals before any answer, never a guess, Hindi, Tamil and English. Dawai Bolo." | — |

**Tips**

- If speech recognition mishears, that's fine to show: it says "ठीक से सुनाई नहीं दिया…" ("I couldn't hear that clearly…") and asks again. That is the safety behaviour.
- To show the "not sure" screen, upload a blurry photo, or hold up a strip whose text and colour don't match.
- Upload to YouTube as **Unlisted**, keep it under 3:00, and paste the link into the submission form.
