// Voice in and out, using the browser's built-in speech engines (no keys).
// Chrome on Android and desktop supports hi-IN, ta-IN and en-IN well.
(function () {
  const LOCALES = { hi: 'hi-IN', ta: 'ta-IN', en: 'en-IN', bn: 'bn-IN', mr: 'mr-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', gu: 'gu-IN', pa: 'pa-IN' };
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  const Voice = {
    supported: { listen: Boolean(Recognition), speak: 'speechSynthesis' in window },
    rate: 0.95,
    hearingMode: false,
    listening: false,
    _rec: null,

    locale(lang) { return LOCALES[lang] || 'hi-IN'; },

    // Listen once. Resolves { text, confidence } or { text: '', reason }.
    listen(lang, { timeoutMs = 7000 } = {}) {
      return new Promise((resolve) => {
        if (!Recognition) { resolve({ text: '', reason: 'unsupported' }); return; }
        this.stopSpeaking();
        const rec = new Recognition();
        this._rec = rec;
        rec.lang = this.locale(lang);
        rec.interimResults = true;
        rec.maxAlternatives = 3;
        rec.continuous = false;
        let finalText = '';
        let confidence = null;
        let done = false;
        const finish = (out) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          this.listening = false;
          try { rec.stop(); } catch (e) { /* already stopped */ }
          resolve(out);
        };
        // Silence: give up after the timeout so the app can re-prompt once.
        const timer = setTimeout(() => finish({ text: finalText, confidence, reason: finalText ? null : 'silence' }), timeoutMs);
        rec.onresult = (e) => {
          let interim = '';
          for (let i = e.resultIndex; i < e.results.length; i++) {
            const r = e.results[i];
            if (r.isFinal) {
              finalText += r[0].transcript;
              confidence = typeof r[0].confidence === 'number' && r[0].confidence > 0 ? r[0].confidence : confidence;
            } else {
              interim += r[0].transcript;
            }
          }
          if (Voice.onInterim) Voice.onInterim(finalText + interim);
        };
        rec.onerror = (e) => finish({ text: finalText, confidence, reason: e.error });
        rec.onend = () => finish({ text: finalText, confidence, reason: finalText ? null : 'silence' });
        try {
          rec.start();
          this.listening = true;
        } catch (e) {
          finish({ text: '', reason: 'busy' });
        }
      });
    },

    stopListening() {
      if (this._rec) { try { this._rec.abort(); } catch (e) { /* ignore */ } }
      this.listening = false;
    },

    pickVoice(locale) {
      const voices = window.speechSynthesis ? window.speechSynthesis.getVoices() : [];
      return voices.find((v) => v.lang === locale)
        || voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(locale.slice(0, 2)))
        || null;
    },

    // Speak and resolve when finished. Slower and with vibration in hearing mode.
    speak(text, lang, { slow = false } = {}) {
      return new Promise((resolve) => {
        if (!this.supported.speak || !text) { resolve(); return; }
        const u = new SpeechSynthesisUtterance(text);
        u.lang = this.locale(lang);
        const v = this.pickVoice(u.lang);
        if (v) u.voice = v;
        u.rate = slow || this.hearingMode ? 0.75 : this.rate;
        u.volume = 1;
        u.pitch = 1;
        u.onend = resolve;
        u.onerror = resolve;
        if (this.hearingMode && navigator.vibrate) navigator.vibrate([200, 100, 200]);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
        // Some browsers never fire onend: don't hang the conversation.
        setTimeout(resolve, Math.min(20000, 1500 + text.length * 90));
      });
    },

    stopSpeaking() {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    },

    // Short beep so blind users know the camera captured, or listening began.
    beep(freq = 880, ms = 120) {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = freq;
        o.connect(g);
        g.connect(ctx.destination);
        g.gain.value = 0.15;
        o.start();
        setTimeout(() => { o.stop(); ctx.close(); }, ms);
      } catch (e) { /* audio not available */ }
    }
  };

  if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => {};
  window.Voice = Voice;
})();
