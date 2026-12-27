// Lit les chiffres d'une course sur une capture d'écran (Santé ou Forme). Tout se passe sur le téléphone.
const Capture = (() => {
  const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'], MOIS = ['janv', 'fevr', 'mars', 'avr', 'mai', 'juin', 'juil', 'aou', 'sept', 'oct', 'nov', 'dec'];
  const sans = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), f = x => parseFloat(String(x).replace(',', '.'));
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const plausible = (km, min) => km >= 0.3 && km <= 200 && min / km >= 2.3 && min / km <= 25;
  function lire(txt, now = new Date()) {
    const t = sans(txt).replace(/[’´`]/g, "'").replace(/[|]/g, ' '), L = t.split('\n').map(x => x.trim()).filter(Boolean), o = { km: 0, min: 0, dplus: 0, fc: 0, fcmax: 0, date: '', autres: [] }, R = [];
    for (const l of L) { // « 45 min 836 kcal 8 km »
      const m = l.match(/(?:(\d{1,2})\s*h\s*)?(?:(\d{1,3})\s*min)?.*?(\d+(?:[.,]\d+)?)\s*km(?!\s*\/|\/)/), d = l.match(/(?:(\d{1,2})\s*h\b\s*)?(?:(\d{1,3})\s*min)?/g)?.map(x => x.match(/(?:(\d{1,2})\s*h\b\s*)?(?:(\d{1,3})\s*min)?/)).find(x => x[1] || x[2]);
      if (m && d) { const km = f(m[3]), min = (+d[1] || 0) * 60 + (+d[2] || 0); if (plausible(km, min)) R.push({ km, min }); }
    }
    if (R.length) { Object.assign(o, R[0]); o.autres = R.slice(1).filter(x => Math.abs(x.km - o.km) > o.km * 0.12 || Math.abs(x.min - o.min) > o.min * 0.15); o.double = R.length - 1 - o.autres.length; }
    else { // page de détails de Forme
      const h = t.match(/\b(\d{1,2}):(\d{2}):(\d{2})\b/), k = t.match(/(\d+(?:[.,]\d+)?)\s*km\b(?!\s*\/)/); if (k) o.km = f(k[1]);
      if (h) o.min = +h[1] * 60 + +h[2] + +h[3] / 60;
      else { const c = [...t.matchAll(/\b(\d{1,3}):(\d{2})\b/g)].map(x => +x[1] + +x[2] / 60).find(x => o.km && plausible(o.km, x) && x > 5); if (c) o.min = c; }
      const a = t.match(/\b(\d{1,2})\s*['°"*]\s*(\d{2})\b/), al = a ? +a[1] + +a[2] / 60 : 0; // le rythme affiché sert de contrôle
      if (al && o.min) { const c = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*km\b(?!\s*\/)/g)].map(x => f(x[1])).filter(x => x > 0).sort((x, y) => Math.abs(o.min / x - al) - Math.abs(o.min / y - al))[0]; if (c) o.km = c; o.doute = Math.abs(o.min / o.km - al) > al * 0.03; }
      if (!plausible(o.km, o.min)) { o.km = 0; o.min = 0; }
    }
    const i = t.search(/nivel/); if (i >= 0) { const m = t.slice(i, i + 160).match(/(\d{1,4})\s*m\b/); if (m) o.dplus = +m[1]; }
    const b = t.match(/moy[^\d]{0,60}(\d{2,3})\s*bpm/) || (/batt|bpm/.test(t) && !/entre/.test(t) ? t.match(/(\d{2,3})\s*bpm/) : null); if (b && +b[1] >= 60 && +b[1] <= 220) o.fc = +b[1];
    const e = t.match(/entre\s+(\d{2,3})\s+et\s+(\d{2,3})\s+batt/); if (e) o.fcmax = +e[2];
    const d = t.match(/\b(\d{1,2})(?:er)?\s+(janv|fevr|mars|avr|mai|juin|juil|aou|sept|oct|nov|dec)/), j = JOURS.findIndex(x => t.includes(x)), D = new Date(now);
    if (d) { D.setMonth(MOIS.indexOf(d[2]), +d[1]); if (D > now) D.setFullYear(D.getFullYear() - 1); o.date = iso(D); }
    else if (/aujourd/.test(t)) o.date = iso(D); else if (/\bhier\b/.test(t)) { D.setDate(D.getDate() - 1); o.date = iso(D); }
    else if (j >= 0) { D.setDate(D.getDate() - ((D.getDay() - j + 7) % 7)); o.date = iso(D); }
    return o.km ? o : null;
  }
  async function prepare(file) { // gris, texte sombre sur fond clair
    const u = URL.createObjectURL(file), im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; }), k = Math.min(1.4, 1000 / im.naturalWidth), c = document.createElement('canvas');
    c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); if (c.height > 6000) { URL.revokeObjectURL(u); throw new Error('taille'); }
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data; let s = 0, n = 0; for (let i = 0; i < p.length; i += 400) { s += p[i] + p[i + 1] + p[i + 2]; n += 3; } const inv = s / n < 128;
    for (let i = 0; i < p.length; i += 4) { let v = Math.max(p[i], p[i + 1], p[i + 2]); if (inv) v = 255 - Math.min(255, Math.max(0, (v - 70) * 3)); else v = (p[i] + p[i + 1] + p[i + 2]) / 3; p[i] = p[i + 1] = p[i + 2] = v; p[i + 3] = 255; }
    g.putImageData(d, 0, 0); return c;
  }
  // Relit seulement la case sous « Dénivelé », à plusieurs tailles, et garde la valeur la plus fréquente.
  async function denivele(w, c, blocs) {
    const mots = (blocs || []).flatMap(b => b.paragraphs.flatMap(p => p.lines.flatMap(l => l.words))), m = mots.find(x => /nivel/.test(sans(x.text))); if (!m) return null;
    const W = c.width, x = Math.max(0, m.bbox.x0 - W * 0.012), y = m.bbox.y1 + W * 0.004, l = W * 0.4, h = W * 0.085, V = {};
    await w.setParameters({ tessedit_pageseg_mode: '7', tessedit_char_whitelist: '0123456789M ' });
    for (const k of [0.55, 0.7, 0.85, 1, 1.3]) {
      const q = document.createElement('canvas'), B = 24; q.width = Math.round(l * k) + 2 * B; q.height = Math.round(h * k) + 2 * B; const g = q.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, q.width, q.height); g.imageSmoothingQuality = 'high'; g.drawImage(c, x, y, l, h, B, B, l * k, h * k);
      const t = (await w.recognize(q)).data.text.trim(), n = t.match(/^(\d{1,4})\s*M/); if (n) V[+n[1]] = (V[+n[1]] || 0) + 1;
    }
    const s = Object.entries(V).sort((a, b) => b[1] - a[1]); return s.length && s[0][1] >= 2 && s[0][1] > (s[1]?.[1] || 0) ? +s[0][0] : null;
  }
  const script = () => window.Tesseract ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'ocr/tesseract.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
  async function image(file, avance = () => {}) {
    const c = await prepare(file); await script(); const B = new URL('ocr/', document.baseURI).href;
    const w = await Tesseract.createWorker('fra', 1, { workerPath: B + 'worker.min.js', corePath: B.slice(0, -1), langPath: B.slice(0, -1), workerBlobURL: false, logger: m => m.status === 'recognizing text' && avance(Math.round(m.progress * 100)) });
    try { await w.setParameters({ tessedit_pageseg_mode: '6' }); const r = await w.recognize(c, {}, { text: true, blocks: true }), o = lire(r.data.text) || { km: 0 };
      if (o.km) { const d = await denivele(w, c, r.data.blocks); if (d !== null) o.dplus = d; }
      return { texte: r.data.text, ...o }; } finally { w.terminate(); }
  }
  return { lire, image };
})();
if (typeof module !== 'undefined') module.exports = Capture;
