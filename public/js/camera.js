// Camera + reading the strip. Two signals are collected for every scan:
//   - text, read with Tesseract.js OCR (loaded on demand, no key needed)
//   - the strip's colour, from the centre of the frame
// The server only confirms a medicine when both point to the same strip.
(function () {
  const TESSERACT_URL = '/vendor/tesseract/tesseract.min.js'; // served by our own server, works offline
  let stream = null;
  let worker = null;
  let ocrState = 'idle'; // idle | loading | ready | failed

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }

  async function getWorker() {
    if (worker) return worker;
    if (ocrState === 'failed') return null;
    try {
      ocrState = 'loading';
      if (!window.Tesseract) await loadScript(TESSERACT_URL);
      const base = window.location.origin;
      worker = await window.Tesseract.createWorker('eng', 1, {
        workerPath: `${base}/vendor/tesseract/worker.min.js`,
        corePath: `${base}/vendor/tesseract-core`,
        langPath: `${base}/vendor/tessdata`,
        gzip: true
      });
      ocrState = 'ready';
      return worker;
    } catch (e) {
      ocrState = 'failed';
      console.warn('[camera] OCR could not start; colour match and demo strips still work.', e);
      return null;
    }
  }

  const Camera = {
    get ocrState() { return ocrState; },

    async open(video) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        video.srcObject = stream;
        await video.play();
        getWorker(); // warm up OCR in the background
        return true;
      } catch (e) {
        console.warn('[camera] no camera:', e.message);
        return false;
      }
    },

    close(video) {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = null;
      if (video) video.srcObject = null;
    },

    // Grab the current frame into a canvas.
    frame(source) {
      const w = source.videoWidth || source.naturalWidth || source.width;
      const h = source.videoHeight || source.naturalHeight || source.height;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(source, 0, 0, w, h);
      return canvas;
    },

    // Brightness of the centre, so we can say "bring it into the light".
    brightness(canvas) {
      const { data } = this._centre(canvas);
      let sum = 0;
      for (let i = 0; i < data.length; i += 4) sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
      return sum / (data.length / 4);
    },

    // Average colour of the centre region, ignoring near-white (the label)
    // and near-black (shadows), which leaves the strip's own colour.
    colour(canvas) {
      const { data } = this._centre(canvas);
      let r = 0; let g = 0; let b = 0; let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        const lum = (data[i] + data[i + 1] + data[i + 2]) / 3;
        if (lum > 235 || lum < 25) continue;
        r += data[i]; g += data[i + 1]; b += data[i + 2]; n++;
      }
      if (!n) return null;
      return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
    },

    _centre(canvas) {
      const ctx = canvas.getContext('2d');
      const w = Math.floor(canvas.width * 0.6);
      const h = Math.floor(canvas.height * 0.5);
      return ctx.getImageData(Math.floor((canvas.width - w) / 2), Math.floor((canvas.height - h) / 2), w, h);
    },

    async ocr(canvas) {
      const w = await getWorker();
      if (!w) return '';
      try {
        const { data } = await w.recognize(canvas);
        return (data && data.text) || '';
      } catch (e) {
        return '';
      }
    },

    async readImageFile(file) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = this.frame(img);
      URL.revokeObjectURL(url);
      return canvas;
    }
  };

  window.Camera = Camera;
})();
