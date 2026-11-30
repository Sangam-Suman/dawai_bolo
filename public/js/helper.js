// Helper dashboard: doses, alerts, expiry warnings, consent, setup.
(function () {
  const $ = (id) => document.getElementById(id);
  const SLOT_LABEL = { morning: 'Morning', afternoon: 'Afternoon', night: 'Night' };
  const FOOD_LABEL = { after: 'after food', before: 'before food', empty: 'empty stomach', any: 'any time' };

  async function api(path, method = 'GET', body) {
    const res = await fetch(path, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined
    });
    return res.json();
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  function when(iso) {
    try { return new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }); } catch (e) { return iso; }
  }

  function stripBadge(problem) {
    if (!problem) return '<span class="badge good">OK</span>';
    if (problem.kind === 'expired') return `<span class="badge bad">Expired ${esc(problem.date)}</span>`;
    return `<span class="badge bad">Opened ${esc(problem.days)} days ago</span>`;
  }

  function render(data) {
    $('clockNow').textContent = `Now: ${data.clock.date} ${data.clock.time}${data.demoClock ? ' (demo clock)' : ''}`;
    const i = data.integrations;
    $('integrations').textContent = [
      i.sarvam || i.bhashini ? 'Indian-language cloud speech: key set.' : 'Cloud speech key not set: the app uses the browser\'s speech engine.',
      i.whatsapp ? 'WhatsApp alerts: key set.' : 'WhatsApp key not set: alerts appear on this page.'
    ].join(' ');

    $('alerts').innerHTML = data.alerts.length
      ? data.alerts.map((a) => `<div class="alert kind-${a.kind}"><strong>${esc(a.kind.toUpperCase())}</strong> · to ${esc(a.to)}: ${esc(a.message)}<time>${when(a.at)}</time></div>`).join('')
      : '<p class="muted">No alerts yet.</p>';

    if (!$('addProfile').options.length) $('addProfile').innerHTML = data.profiles.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('');

    $('people').innerHTML = data.profiles.map((p) => `
      <section class="card">
        <h2>${esc(p.name)} ${esc(p.honorific)} <small class="muted">· ${p.age} · ${esc(p.notes)} · speaks ${esc(p.lang)} · helper ${esc(p.helper.name)} (${esc(p.helper.relation)})</small></h2>
        <div class="controls">
          <label class="toggle"><input type="checkbox" data-consent="doses" data-pid="${p.id}" ${p.consent.doses !== false ? 'checked' : ''}> Share dose log</label>
          <label class="toggle"><input type="checkbox" data-consent="symptoms" data-pid="${p.id}" ${p.consent.symptoms !== false ? 'checked' : ''}> Share symptoms</label>
          <label class="toggle"><input type="checkbox" data-consent="alerts" data-pid="${p.id}" ${p.consent.alerts !== false ? 'checked' : ''}> Send alerts</label>
          <span class="muted">Routine: morning ${p.routine.morning}, afternoon ${p.routine.afternoon}, night ${p.routine.night}</span>
        </div>
        <h3>Medicines</h3>
        <table>
          <thead><tr><th>Their words</th><th>Medicine</th><th>When</th><th>Dose</th><th>Strips</th><th>Stock</th><th></th></tr></thead>
          <tbody>
            ${p.medicines.map((m) => `
              <tr>
                <td>${esc(m.aliases.slice(0, 2).join(' / '))}</td>
                <td>${esc(m.generic)}<br><small class="muted">${esc(m.form)}</small></td>
                <td>${m.slots.map((s) => SLOT_LABEL[s]).join(', ')}<br><small class="muted">${FOOD_LABEL[m.food] || ''}</small></td>
                <td>${esc(m.dose.en)}</td>
                <td>${m.strips.map((s) => `<div><span class="swatch" style="background:${esc(s.color)}"></span>${esc(s.brand)} ${stripBadge(s.problem)}</div>`).join('')}</td>
                <td>${m.daysLeft < 3 ? `<span class="badge mid">${m.daysLeft} days</span>` : `${m.daysLeft} days`}</td>
                <td><button class="secondary" data-delete="${m.id}">Remove</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
        <h3>Still to take today</h3>
        <p>${p.remaining.length ? p.remaining.map((r) => `${esc(r.label)} (${SLOT_LABEL[r.slot]})${r.missed ? ' <span class="badge bad">missed</span>' : ''}`).join(', ') : 'All done for today.'}</p>
        <h3>Dose log</h3>
        ${p.consent.doses === false ? '<p class="muted">Not shared by the person.</p>' : (p.doses.length ? `<table><tbody>${p.doses.map((d) => `<tr><td>${esc(d.date)} ${esc(d.time)}</td><td>${esc(SLOT_LABEL[d.slot] || d.slot)}</td><td>${esc((p.medicines.find((m) => m.id === d.medicineId) || {}).generic || d.medicineId)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No doses logged yet.</p>')}
        <h3>Symptoms noted for the doctor</h3>
        ${p.consent.symptoms === false ? '<p class="muted">Not shared by the person.</p>' : (p.symptoms.length ? p.symptoms.map((s) => `<div>${esc(s.label)} <small class="muted">${when(s.at)}</small></div>`).join('') : '<p class="muted">None.</p>')}
      </section>`).join('');

    document.querySelectorAll('[data-consent]').forEach((el) => el.addEventListener('change', async () => {
      await api(`/api/profiles/${el.dataset.pid}`, 'PATCH', { consent: { [el.dataset.consent]: el.checked } });
      load();
    }));
    document.querySelectorAll('[data-delete]').forEach((el) => el.addEventListener('click', async () => {
      await api(`/api/medicines/${el.dataset.delete}`, 'DELETE');
      load();
    }));
  }

  async function load() { render(await api('/api/dashboard')); }

  async function setClock(time) {
    await api('/api/demo/clock', 'POST', { time });
    load();
  }

  document.querySelectorAll('[data-time]').forEach((b) => b.addEventListener('click', () => setClock(b.dataset.time)));
  $('clockSet').addEventListener('click', () => setClock($('clockInput').value));
  $('clockReal').addEventListener('click', () => setClock(null));
  $('resetDemo').addEventListener('click', async () => { await api('/api/demo/reset', 'POST', {}); load(); });

  // A photo of the strip pre-fills the brand, expiry and colour; the helper checks them.
  $('setupPhoto').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const form = $('addForm');
    const preview = $('photoPreview');
    preview.src = URL.createObjectURL(f);
    preview.hidden = false;
    $('ocrNote').textContent = 'Reading the photo…';
    const canvas = await window.Camera.readImageFile(f);
    const rgb = window.Camera.colour(canvas);
    if (rgb) form.color.value = '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');
    const text = await window.Camera.ocr(canvas);
    if (text) {
      // Brand = the biggest-looking name line; generic = the line with a strength (mg/mcg).
      const lines = text.split('\n').map((l) => l.trim()).filter((l) => /[a-z]{3}/i.test(l));
      const strength = lines.find((l) => /\d\s*(mg|mcg|ml|iu)\b/i.test(l));
      const brand = lines.find((l) => l !== strength && !/exp|mfg|batch|tablets? ip/i.test(l));
      if (brand && !form.brand.value) form.brand.value = brand.replace(/[^\w\s-]/g, '').trim().slice(0, 40);
      if (strength && !form.generic.value) form.generic.value = strength.replace(/tablets?\s*(ip)?/i, '').replace(/\s+/g, ' ').trim().slice(0, 60);
      const m = text.match(/exp[a-z.]*\s*[:.]?\s*(\d{1,2})\s*[/\-.]\s*(\d{2,4})/i);
      if (m) {
        const year = m[2].length === 2 ? `20${m[2]}` : m[2];
        form.expiry.value = `${year}-${String(m[1]).padStart(2, '0')}-28`;
      }
      $('ocrNote').textContent = 'Read from the photo. Please check every field before saving.';
    }
  });

  $('addForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const body = Object.fromEntries(new FormData(f).entries());
    body.slots = Array.from(f.slots.selectedOptions).map((o) => o.value);
    const out = await api('/api/medicines', 'POST', body);
    if (out.error) { alertBox(out.error); return; }
    f.reset();
    load();
  });

  function alertBox(msg) { $('alerts').insertAdjacentHTML('afterbegin', `<div class="alert kind-emergency">${esc(msg)}</div>`); }

  load();
  setInterval(load, 15000);
})();
