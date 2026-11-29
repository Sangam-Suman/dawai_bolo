from reportlab.lib.pagesizes import landscape, A4
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, Frame
from reportlab.lib.styles import ParagraphStyle

W, H = landscape(A4)
NAVY = HexColor("#1f3a5f"); ORANGE = HexColor("#e0662f"); INK = HexColor("#1b2430")
MUTED = HexColor("#5b6675"); BG = HexColor("#f6f4ef"); LINE = HexColor("#e3ded4")

body = ParagraphStyle("b", fontName="Helvetica", fontSize=15, leading=21, textColor=INK, spaceAfter=7)
small = ParagraphStyle("s", parent=body, fontSize=12.5, leading=17, textColor=INK, spaceAfter=5)
bul = ParagraphStyle("bl", parent=body, leftIndent=16, bulletIndent=2)
sbul = ParagraphStyle("sbl", parent=small, leftIndent=14, bulletIndent=2)
note = ParagraphStyle("n", parent=body, fontSize=9.5, leading=12, textColor=MUTED)

c = canvas.Canvas("pitch-deck.pdf", pagesize=(W, H))
c.setTitle("Dawai Bolo: Pitch Deck")
c.setAuthor("Team Xeno")
page = [0]

def slide(kicker, title):
    page[0] += 1
    c.setFillColor(BG); c.rect(0, 0, W, H, stroke=0, fill=1)
    c.setFillColor(NAVY); c.rect(0, H - 8, W, 8, stroke=0, fill=1)
    c.setFillColor(ORANGE); c.setFont("Helvetica-Bold", 11); c.drawString(48, H - 46, kicker.upper())
    c.setFillColor(NAVY); c.setFont("Helvetica-Bold", 26); c.drawString(48, H - 80, title)
    c.setFillColor(MUTED); c.setFont("Helvetica", 9.5)
    c.drawString(48, 24, "Dawai Bolo · Team Xeno · India Runs on Voice, Round 2")
    c.drawRightString(W - 48, 24, str(page[0]))

def flow(items, x=48, y=None, w=None, h=None):
    y = y if y is not None else 48
    w = w or (W - 96)
    h = h or (H - 150)
    f = Frame(x, y, w, h, showBoundary=0, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
    f.addFromList(items, c)

def P(t, s=body): return Paragraph(t, s)
def B(t, s=bul): return Paragraph(t, s, bulletText="•")

def box(x, y, w, h, title, lines, accent=NAVY):
    c.setFillColor(HexColor("#ffffff")); c.setStrokeColor(LINE); c.roundRect(x, y, w, h, 12, stroke=1, fill=1)
    c.setFillColor(accent); c.rect(x, y + h - 6, w, 6, stroke=0, fill=1)
    c.setFillColor(accent); c.setFont("Helvetica-Bold", 14); c.drawString(x + 14, y + h - 30, title)
    f = Frame(x + 14, y + 10, w - 28, h - 50, showBoundary=0, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
    f.addFromList([P(l, small) for l in lines], c)

# 1 · Title
page[0] += 1
c.setFillColor(NAVY); c.rect(0, 0, W, H, stroke=0, fill=1)
c.setFillColor(HexColor("#ffffff")); c.setFont("Helvetica-Bold", 46); c.drawString(48, H - 220, "Dawai Bolo")
c.setFont("Helvetica", 22); c.drawString(48, H - 258, "Ask about your medicine. In your own language.")
flow([
    P('<font color="#ffffff" size="16">A voice-first medicine companion for India. Hold up a strip and ask '
      '"Yeh kaunsi dawai hai? Abhi leni hai?" ("Which medicine is this? Should I take it now?"). '
      'Dawai Bolo answers from your own prescription: what it is, whether it is due, '
      'whether you already took it, and whether it has expired.</font>', ParagraphStyle("t", parent=body, leading=24)),
    P('<font color="#c9d6e6" size="13">Theme: Everyday access for all · Team Xeno (Tanisha Gupta, lead; Sangam Suman) · '
      'Code: github.com/Sangam-Suman/dawai_bolo</font>', ParagraphStyle("t2", parent=body, leading=19)),
], x=48, y=60, w=W - 140, h=H - 340)
c.showPage()

# 2 · Problem
slide("1 · The problem", "Medicine labels fail the people who need them most")
flow([
    P("Crores of Indians take medicines every day but cannot reliably read the strip in their hand. "
      "The print is tiny and in English, strips look alike, the box with big print is thrown away, "
      "and cut strips lose the name and expiry date."),
    P("<b>What goes wrong today</b>"),
    B("The wrong tablet is taken, or the same tablet twice, because nobody remembers whether the evening dose was taken."),
    B("A chemist substitutes another brand of the same drug, and the person takes both: a double dose."),
    B("Expired strips and syrups opened months ago are still used."),
    B("Doses are skipped, so BP and sugar stay uncontrolled and TB courses are left unfinished."),
    B("Family members in another city learn about it only after a hospital visit."),
    P("<b>Today people cope by</b> the colour of the strip, memory, or calling out to whoever is nearby. When nobody is home, they guess."),
])
c.showPage()

# 3 · Solution
slide("1 · The solution", "Hold it up, ask out loud, get a safe answer")
box(48, 250, 380, 250, "What you say", [
    '"Yeh kaunsi dawai hai? Abhi leni hai?" (Which medicine is this? Take it now?)',
    '"Le li" (Taken) · "Aaj kya baaki hai?" (What\'s left today?)',
    '"Khansi ka syrup kitna?" (How much cough syrup?) · "Aaj vrat hai" (Fasting today)',
    '"Chakkar aa raha hai" (I feel dizzy) · "Saans nahi aa rahi" (Can\'t breathe)',
    'Works in Hindi, Tamil and English today, with mixed speech like "BP wali tablet raat ko?"',
])
box(W / 2 + 6, 250, 370, 250, "What Dawai Bolo answers", [
    "<b>Due now:</b> \"Yes, your night BP tablet. One tablet, after food.\"",
    "<b>Already taken:</b> \"You took this at 8. Don't take it again.\"",
    "<b>Same drug, other brand:</b> stops the double dose.",
    "<b>Expired / opened too long:</b> \"Don't take it\", and the helper is told.",
    "<b>Someone else's / not on your list:</b> says so, asks the chemist.",
], accent=ORANGE)
flow([
    P("<b>Safety by design:</b> a medicine is confirmed only when two signals agree, the printed text (OCR) and the strip's look. "
      "If unsure, it asks \"this one or that one?\", then hands over to a helper. "
      "It never suggests, changes or stops a medicine: every sentence comes from the saved prescription.", small),
    P("<b>Also:</b> dose reminders tied to meals and routine, a reorder offer when stock is low, symptom notes for the doctor, "
      "an emergency call to the helper (with 108) if there's no answer in 10 seconds, several people on one phone, "
      "hearing mode, and a helper dashboard with consent controls.", small),
], y=48, h=190)
c.showPage()

# 4 · Users
slide("2 · Who it is for", "People 40+ first, but useful at any age")
flow([
    P("<b>Core group: people aged 40 and above.</b> This is when BP, diabetes, thyroid and heart medicines usually begin and eyesight starts to fail. "
      "India has about <b>48 crore people aged 40+</b> (about 33% of 146 crore)."),
    B("Diabetes affects about <b>10.1 crore</b> Indians and high BP about <b>31.5 crore</b> (ICMR-INDIAB, Lancet Diabetes &amp; Endocrinology, 2023)."),
    B("If a third of people 40+ take regular medicines, that is ~15 crore; those who struggle with labels or doses come to roughly <b>5 to 10 crore</b> (our estimate)."),
    P("<b>Also for, at any age:</b>"),
    B("blind and low-vision people, and adults who can't read English labels"),
    B("patients on strict courses (TB, epilepsy, transplant), or just out of hospital"),
    B("people with tremors or memory problems"),
    B("caregivers: a parent measuring syrup, a domestic helper, a son managing a parent's ten tablets"),
    P("<b>First reachable market:</b> a few lakh users through chemists and ASHA workers in 2 to 3 states.", body),
    P("Population: UN World Population Prospects 2025 / UNFPA. Disease figures: ICMR-INDIAB 2023.", note),
])
c.showPage()

# 5 · How it works
slide("How it works", "One voice loop, built to fail safely")
steps = [
    ("1 · Listen", "Tap anywhere or press Space. Browser speech recognition in hi-IN, ta-IN, en-IN. Language detected per sentence."),
    ("2 · Understand", "Multilingual phrase matching, Devanagari transliteration, fuzzy matching on each person's own words for each medicine."),
    ("3 · See", "Camera with spoken guidance and auto-capture. OCR reads the brand and expiry; colour gives the second signal."),
    ("4 · Decide", "Rules over the prescription and dose log: due, taken, duplicate, expired, opened, not theirs, unknown."),
    ("5 · Speak", "Short, warm replies in the same language, with gender-aware Hindi. Hearing mode: slower, louder, vibration."),
]
bw = (W - 96 - 4 * 12) / 5
for i, (t, d) in enumerate(steps):
    box(48 + i * (bw + 12), 250, bw, 230, t, [d], accent=NAVY if i % 2 == 0 else ORANGE)
flow([
    P("<b>When things go wrong:</b> silence, re-prompt once · low confidence, never guess, ask again · "
      "unreadable strip, \"hold it straighter, in the light\", then the helper · text and look disagree, two big pictures to pick from · "
      "emergency words, confirm once, call after 10 s.", small),
    P("<b>Stack:</b> Node.js + Express, a PWA with no build step, Web Speech API, Tesseract.js, JSON store, Docker. "
      "Starts with no API keys: <font face='Courier'>docker compose up</font> then port 3000.", small),
], y=48, h=180)
c.showPage()

# 6 · Dependencies
slide("3 · What it depends on", "Every dependency has a free fallback")
rows = [
    ("Speech to text", "Browser Web Speech API (Chrome, free)", "Swap to BHASHINI (government language platform) or self-hosted AI4Bharat open models (IndicConformer) on our server."),
    ("Text to speech", "Browser voices for hi-IN, ta-IN, en-IN", "BHASHINI TTS or open AI4Bharat Indic-TTS models; pre-recorded phrases for the most common replies."),
    ("Reading strips", "Tesseract.js OCR in the browser (open source)", "Runs on the device, no per-call cost. Colour and saved-photo matching work even if OCR fails."),
    ("Understanding", "Our own rule and phrase engine (no paid LLM)", "No per-request AI cost. An LLM can be added later only to interpret intent, never to give medical facts."),
    ("Helper alerts", "Dashboard (prototype); WhatsApp Business API later", "SMS or IVR call if WhatsApp gets costly; alerts always visible on the dashboard."),
    ("Hosting", "One small Docker container", "Runs on any VPS or a state data centre; data can stay on the phone for offline use."),
]
y0 = H - 120
c.setFont("Helvetica-Bold", 12.5); c.setFillColor(MUTED)
c.drawString(48, y0, "Need"); c.drawString(200, y0, "Today"); c.drawString(470, y0, "If it gets costly or stops working")
y = y0 - 12
for need, today, fb in rows:
    c.setStrokeColor(LINE); c.line(48, y, W - 48, y)
    cells = [(48, 145, P(f"<b>{need}</b>", small)), (200, 262, P(today, small)), (470, W - 518, P(fb, small))]
    hgt = max(p.wrap(w - 8, 500)[1] for _, w, p in cells) + 14
    for x, w, para in cells:
        para.wrapOn(c, w - 8, 500)
        para.drawOn(c, x, y - 6 - para.height)
    y -= hgt
flow([P("<b>Biggest risk:</b> a confident wrong answer on lookalike strips. Mitigation: the two-signal rule, \"I'm not sure\" plus a helper hand-off, and per-strip photos saved at setup.", small)], y=40, h=50)
c.showPage()

# 7 · Launch
slide("4 · Launch plan", "Reach users through the people they already trust")
box(48, 200, 250, 300, "Months 0-3: pilot", [
    "300 users in one urban and one rural district (Uttar Pradesh first, then Tamil Nadu).",
    "Setup done by local chemists and ASHA workers in 5 minutes per person.",
    "Free for users. Measure correct answers, missed doses and continued daily use.",
])
box(314, 200, 250, 300, "Months 3-12: grow", [
    "Partner with pharmacy chains and Jan Aushadhi stores: setup at the counter when a prescription is filled.",
    "NGOs for blind and elderly people; TB programmes for course completion.",
    "Families share it on WhatsApp: the helper link brings the next user.",
], accent=ORANGE)
box(580, 200, W - 628, 300, "Year 2: scale", [
    "22 languages via BHASHINI; IVR line for keypad phones; native Android app with offline speech.",
    "Revenue: pharmacies (refill orders), insurers and hospitals (adherence), and state health programmes. Free for users.",
])
flow([
    P("<b>Pilot targets (3 months):</b> 95%+ of medicines identified correctly with every unsure case handed to a person · "
      "missed doses down 30% · every expired strip and repeat dose caught · 60% of users still using it daily after 8 weeks.", small),
], y=48, h=130)
c.showPage()

# 8 · Status
slide("Where we are", "A working prototype you can run in one command")
flow([
    B("Voice screen: tap anywhere, listen, understand, speak back in Hindi, Tamil or English."),
    B("Camera: spoken guidance, auto-capture, OCR and colour matching; demo strips for testing without a camera."),
    B("All answer types: due, already taken, duplicate brand, not now, expired, opened too long, someone else's, unknown, not sure."),
    B("Logging by voice, what's left today, syrup amounts, fasting days, symptom notes, emergency flow, reorder offer, reminders."),
    B("Three people on one phone, hearing mode, helper dashboard with consent, demo clock and medicine setup."),
    B("15 automated tests for the engine. Docker Compose on port 3000; no keys needed."),
    P("<b>Next for the finale:</b> cloud Indian-language speech, an IVR line, offline on-device speech, photo-embedding strip match, and testing with real users in the pilot districts."),
    P("Code: github.com/Sangam-Suman/dawai_bolo", body),
])
c.showPage()
c.save()
print("pages", page[0])
