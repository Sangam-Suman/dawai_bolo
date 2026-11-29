// Dawai Bolo, elder screen. One loop: listen -> server decides -> speak -> act.
(function () {
  const $ = (id) => document.getElementById(id);
  const state = {
    profiles: [],
    profileId: localStorage.getItem('dawai.profile') || null,
    langOverride: localStorage.getItem('dawai.lang') || 'auto',
    lastLang: null,
    busy: false,
    silenceRetries: 0,
    scanAttempt: 1,
    emergencyTimer: null,
    remindedFor: null
  };

  const PHRASES = {
    hi: ['यह कौन सी दवाई है? अभी लेनी है?', 'ले ली', 'आज क्या बाकी है?', 'खांसी का सिरप कितना?', 'आज व्रत है', 'चक्कर आ रहा है', 'फिर से बोलो', 'धीरे बोलो', 'सांस नहीं आ रही', 'Ramesh ji ki dawai'],
    ta: ['இது என்ன மாத்திரை?', 'எடுத்துவிட்டேன்', 'இன்று என்ன மீதம்?', 'தலை சுத்துது', 'மீண்டும் சொல்லுங்கள்'],
    en: ['Which medicine is this? Should I take it now?', 'Taken', "What's left today?", 'How much cough syrup?', 'I feel dizzy', 'Say again']
  };

  // ------------------------------------------------------------ helpers
  async function api(path, body) {
    const opts = body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
    const res = await fetch(path, opts);
    if (!res.ok) throw new Error(`${path} ${res.status}`);
    return res.json();
  }

  function profile() { return state.profiles.find((p) => p.id === state.profileId) || state.profiles[0]; }
  function lang() { return state.langOverride !== 'auto' ? state.langOverride : (state.lastLang || profile().lang); }

  function setStatus(text, mode) {
    $('status').textContent = text;
    $('talk').dataset.mode = mode || '';
  }

  function showCaption(text) { $('caption').textContent = text; }

  function showWarning(kind) {
    const w = $('warning');
    const labels = {
      expired: 'EXPIRED: do not take', opened: 'OPENED TOO LONG: do not use',
      taken: 'ALREADY TAKEN TODAY', duplicate: 'SAME MEDICINE, OTHER BRAND: already taken'
    };
    if (!kind) { w.hidden = true; return; }
    w.textContent = labels[kind] || kind;
    w.hidden = false;
  }

  // ------------------------------------------------------------ the loop
  async function respond(r, { autoListen = true } = {}) {
    if (!r) return;
    if (r.switchProfile) selectProfile(r.switchProfile, { silent: true });
    state.lastLang = r.lang || state.lastLang;
    showCaption(r.say);
    showWarning(r.warning || null);
    $('choices').hidden = true;
    setStatus('Speaking…', 'speaking');
    await Voice.speak(r.say, r.lang, { slow: r.rate === 'slow' });
    setStatus('Tap anywhere to talk', '');

    switch (r.action) {
      case 'openCamera':
        state.scanAttempt = r.attempt || 1;
        openCamera();
        return;
      case 'showChoices':
        renderChoices(r.choices || []);
        if (autoListen) listenOnce();
        return;
      case 'emergencyCountdown':
        startEmergency(r.seconds || 10);
        listenOnce({ quiet: true });
        return;
      case 'call':
        showCall(r.call);
        return;
      default:
        // Questions we asked (reorder, which profile) expect an answer.
        if (autoListen && (r.followUp === 'lowStock' || r.key === 'who' || r.key === 'unsure' || r.key === 'lowStock')) listenOnce();
    }
  }

  async function listenOnce({ quiet = false } = {}) {
    if (state.busy) return;
    if (window.__demoMode) { setStatus('Listening… speak now', 'listening'); return; } // recording mode: speech comes from __dawai.say
    if (!Voice.supported.listen) {
      setStatus('Voice input needs Chrome. You can type below.', '');
      $('typeInput').focus();
      return;
    }
    state.busy = true;
    Voice.beep(660, 90);
    setStatus(quiet ? 'Listening…' : 'Listening… speak now', 'listening');
    $('heard').textContent = '';
    const out = await Voice.listen(lang());
    state.busy = false;
    if (!out.text) {
      // Silence or noise: re-prompt once, then wait for a tap.
      if (out.reason === 'not-allowed' || out.reason === 'service-not-allowed') {
        setStatus('Microphone blocked. Allow it in the browser, or type below.', '');
        return;
      }
      if (state.silenceRetries < 1 && !quiet) {
        state.silenceRetries += 1;
        const r = await api('/api/ask', { profileId: profile().id, text: '', lang: lang() });
        await respond(r, { autoListen: false });
        return listenOnce();
      }
      state.silenceRetries = 0;
      setStatus('Tap anywhere to talk', '');
      return;
    }
    state.silenceRetries = 0;
    await send(out.text, out.confidence);
  }

  async function send(text, confidence) {
    $('heard').textContent = `“${text}”`;
    setStatus('Thinking…', 'thinking');
    const r = await api('/api/ask', { profileId: profile().id, text, confidence, lang: state.langOverride !== 'auto' ? state.langOverride : undefined });
    await respond(r);
  }

  // ------------------------------------------------------------ camera
  async function openCamera() {
    $('cameraPanel').hidden = false;
    $('cameraPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    await loadTray();
    const ok = await Camera.open($('video'));
    $('camStatus').textContent = ok ? 'Hold the strip inside the box. I will read it in 3 seconds.' : 'Camera not available: tap a strip below or upload a photo.';
    if (ok) guideAndCapture();
  }

  function closeCamera() {
    Camera.close($('video'));
    $('cameraPanel').hidden = true;
  }

  // Spoken guidance, then auto-capture with a beep.
  async function guideAndCapture() {
    const video = $('video');
    await new Promise((r) => setTimeout(r, 1200));
    if ($('cameraPanel').hidden || !video.videoWidth) return;
    const probe = Camera.frame(video);
    if (Camera.brightness(probe) < 60) {
      const hint = { hi: 'थोड़ा रोशनी में लाइए।', ta: 'வெளிச்சத்துக்குக் கொண்டு வாருங்கள்.', en: 'Bring it into the light.' }[lang()] || 'Bring it into the light.';
      $('camStatus').textContent = hint;
      await Voice.speak(hint, lang());
    } else {
      const still = { hi: 'हाँ, ऐसे ही रुकिए।', ta: 'சரி, அப்படியே பிடியுங்கள்.', en: 'Good, hold still.' }[lang()] || 'Hold still.';
      $('camStatus').textContent = still;
      await Voice.speak(still, lang());
    }
    await new Promise((r) => setTimeout(r, 1500));
    if ($('cameraPanel').hidden) return;
    capture();
  }

  async function capture() {
    const video = $('video');
    if (!video.videoWidth) return;
    Voice.beep(1046, 150);
    $('camStatus').textContent = 'Reading the strip…';
    const canvas = Camera.frame(video);
    await scanCanvas(canvas);
  }

  async function scanCanvas(canvas) {
    const colour = Camera.colour(canvas);
    const ocrText = await Camera.ocr(canvas);
    closeCamera();
    const r = await api('/api/scan', { profileId: profile().id, ocrText, colour, attempt: state.scanAttempt, lang: lang() });
    await respond(r);
  }

  // Demo tray: the saved strip photos. Tapping one = holding it to the camera.
  async function loadTray() {
    const tray = $('tray');
    if (tray.childElementCount) return;
    const strips = await api('/api/strips');
    for (const s of strips) {
      const b = document.createElement('button');
      b.className = 'strip';
      b.innerHTML = `<img src="${s.img}" alt="${s.brand}"><span>${s.brand}</span>`;
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        Voice.beep(1046, 150);
        closeCamera();
        const r = await api('/api/scan', { profileId: profile().id, stripId: s.id, ocrText: s.ocrText, lang: lang() });
        await respond(r);
      });
      tray.appendChild(b);
    }
  }

  function renderChoices(choices) {
    const box = $('choices');
    box.innerHTML = '<h2>Which one? / कौन सी?</h2>';
    choices.forEach((c, i) => {
      const b = document.createElement('button');
      b.className = 'choice';
      b.innerHTML = `<span class="num">${i + 1}</span><img src="${c.img}" alt=""><strong>${c.label}</strong><small>${c.brand}</small>`;
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        Voice.stopListening();
        state.busy = false;
        const r = await api('/api/choose', { profileId: profile().id, stripId: c.stripId, lang: lang() });
        await respond(r);
      });
      box.appendChild(b);
    });
    box.hidden = false;
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ------------------------------------------------------------ emergency
  function startEmergency(seconds) {
    const el = $('emergency');
    el.hidden = false;
    $('emCall').hidden = true;
    let left = seconds;
    $('emCount').textContent = left;
    clearInterval(state.emergencyTimer);
    state.emergencyTimer = setInterval(async () => {
      left -= 1;
      $('emCount').textContent = left;
      if (left <= 0) {
        clearInterval(state.emergencyTimer);
        Voice.stopListening();
        state.busy = false;
        const r = await api('/api/emergency/escalate', { profileId: profile().id, lang: lang() });
        await respond(r);
      }
    }, 1000);
  }

  function showCall(call) {
    clearInterval(state.emergencyTimer);
    $('emergency').hidden = false;
    $('emCall').hidden = false;
    $('emCount').parentElement.textContent = `Calling ${profile().helper.name} now. 108 is ready too.`;
    $('emHelper').href = `tel:${(call && call.helper) || ''}`;
    $('emHelper').textContent = `Call ${profile().helper.name}`;
  }

  // ------------------------------------------------------------ profiles
  function renderProfiles() {
    const box = $('profiles');
    box.innerHTML = '';
    for (const p of state.profiles) {
      const b = document.createElement('button');
      b.className = 'person' + (p.id === profile().id ? ' active' : '');
      b.innerHTML = `<strong>${p.name}${p.honorific ? ' ' + p.honorific : ''}</strong><small>${p.age} · ${p.notes}</small>`;
      b.addEventListener('click', () => selectProfile(p.id));
      box.appendChild(b);
    }
    $('hearingBtn').setAttribute('aria-pressed', String(Voice.hearingMode));
    document.body.classList.toggle('hearing', Voice.hearingMode);
    renderPhrases();
  }

  async function selectProfile(id, { silent = false } = {}) {
    state.profileId = id;
    state.lastLang = null;
    localStorage.setItem('dawai.profile', id);
    Voice.hearingMode = Boolean(profile().hearingMode);
    renderProfiles();
    showWarning(null);
    if (!silent) {
      const r = await api(`/api/greet?profileId=${id}`);
      await respond(r, { autoListen: false });
    }
  }

  function renderPhrases() {
    const box = $('phrases');
    box.innerHTML = '';
    const list = PHRASES[state.langOverride !== 'auto' ? state.langOverride : profile().lang] || PHRASES.hi;
    for (const text of list) {
      const b = document.createElement('button');
      b.className = 'phrase';
      b.textContent = text;
      b.addEventListener('click', (e) => { e.stopPropagation(); send(text, 0.95); });
      box.appendChild(b);
    }
  }

  // ------------------------------------------------------------ reminders
  async function pollReminders() {
    try {
      const r = await api(`/api/reminders?profileId=${profile().id}&lang=${lang()}`);
      if (!r.due) return;
      const key = `${profile().id}:${r.say}`;
      if (state.remindedFor === key || state.busy) return;
      state.remindedFor = key;
      await respond(r, { autoListen: false });
    } catch (e) { /* offline: try again next minute */ }
  }

  // ------------------------------------------------------------ wiring
  function wire() {
    // Tap anywhere on the big panel to talk. Space or Enter works too.
    $('talk').addEventListener('click', async () => {
      if (Voice.listening) { Voice.stopListening(); return; }
      // First tap: speak the greeting (browsers only allow speech after a tap), then listen.
      if (state.greeting) {
        const g = state.greeting;
        state.greeting = null;
        await respond(g, { autoListen: false });
      }
      listenOnce();
    });
    document.addEventListener('keydown', (e) => {
      const typing = ['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement.tagName);
      if (!typing && (e.code === 'Space' || e.key === 'AudioVolumeUp')) { e.preventDefault(); listenOnce(); }
    });
    $('typeForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const t = $('typeInput').value.trim();
      if (!t) return;
      $('typeInput').value = '';
      send(t, 0.95);
    });
    $('captureBtn').addEventListener('click', capture);
    $('closeCam').addEventListener('click', closeCamera);
    $('photoInput').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      $('camStatus').textContent = 'Reading the photo…';
      const canvas = await Camera.readImageFile(f);
      e.target.value = '';
      await scanCanvas(canvas);
    });
    $('emYes').addEventListener('click', async () => {
      Voice.stopListening(); state.busy = false;
      const r = await api('/api/emergency/escalate', { profileId: profile().id, lang: lang() });
      await respond(r);
    });
    $('emNo').addEventListener('click', async () => {
      clearInterval(state.emergencyTimer);
      Voice.stopListening(); state.busy = false;
      $('emergency').hidden = true;
      const r = await api('/api/ask', { profileId: profile().id, text: 'nahi', lang: lang() });
      await respond(r, { autoListen: false });
    });
    $('emergency').addEventListener('click', (e) => {
      if (e.target.id === 'emergency' && !$('emCall').hidden) $('emergency').hidden = true;
    });
    $('hearingBtn').addEventListener('click', async () => {
      Voice.hearingMode = !Voice.hearingMode;
      await fetch(`/api/profiles/${profile().id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ hearingMode: Voice.hearingMode }) });
      profile().hearingMode = Voice.hearingMode;
      renderProfiles();
    });
    $('langSelect').value = state.langOverride;
    $('langSelect').addEventListener('change', (e) => {
      state.langOverride = e.target.value;
      localStorage.setItem('dawai.lang', state.langOverride);
      renderPhrases();
    });
    Voice.onInterim = (t) => { $('heard').textContent = t ? `“${t}”` : ''; };
  }

  async function init() {
    wire();
    state.profiles = await api('/api/profiles');
    if (!state.profiles.find((p) => p.id === state.profileId)) state.profileId = state.profiles[0].id;
    Voice.hearingMode = Boolean(profile().hearingMode);
    renderProfiles();
    const cfg = await api('/api/config');
    $('config').textContent = `${cfg.messages.speech} ${cfg.messages.alerts}${cfg.demoClock ? ` Demo clock: ${cfg.demoClock}.` : ''}`;
    // Greeting needs one tap first: browsers only allow speech after a user gesture.
    const g = await api(`/api/greet?profileId=${profile().id}&askWho=1`);
    showCaption(g.say);
    setStatus('Tap anywhere to start', '');
    state.greeting = g;
    setInterval(pollReminders, 60000);
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }


  // Demo hook, used to record the demo video in a browser without a microphone:
  // shows the same listening screen, types the words out as speech would, then sends.
  window.__dawai = {
    async say(text, ms = 1800) {
      setStatus('Listening… speak now', 'listening');
      $('heard').textContent = '';
      const words = text.split(' ');
      for (let i = 1; i <= words.length; i++) {
        $('heard').textContent = `“${words.slice(0, i).join(' ')}”`;
        await new Promise((r) => setTimeout(r, ms / words.length));
      }
      await send(text, 0.93);
    },
    async scan(body) {
      closeCamera();
      $('heard').textContent = '';
      const r = await api('/api/scan', { profileId: profile().id, lang: lang(), ...body });
      await respond(r);
    },
    selectProfile: (id) => selectProfile(id, { silent: true })
  };

  init().catch((e) => {
    console.error(e);
    setStatus('Could not reach the server. Check your connection.', '');
  });
})();
