// Lecture de l'export de l'app Santé (zip ou xml), sur le téléphone, au fil de l'eau : le fichier peut être très gros.
const ImportSante = (() => {
  const attr = (t, n) => { const m = t.match(new RegExp('\\s' + n + '="([^"]*)"')); return m ? m[1] : ''; };
  const num = x => { const n = parseFloat(String(x).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const km = (v, u) => num(v) * ({ km: 1, m: 0.001, mi: 1.609344, ft: 0.0003048, yd: 0.0009144 }[u] ?? 1);
  const minutes = (v, u) => num(v) * ({ min: 1, s: 1 / 60, sec: 1 / 60, h: 60, hr: 60 }[u] ?? 1);
  async function zip(file) {
    const dv = async (a, b) => new DataView(await file.slice(a, b).arrayBuffer());
    const from = Math.max(0, file.size - 65600), t = await dv(from, file.size); let e = -1;
    for (let i = t.byteLength - 22; i >= 0; i--) if (t.getUint32(i, true) === 0x06054b50) { e = i; break; }
    if (e < 0) throw new Error('zip');
    let size = t.getUint32(e + 12, true), off = t.getUint32(e + 16, true);
    if (off === 0xffffffff || size === 0xffffffff) { // zip64
      const l = e - 20; if (l < 0 || t.getUint32(l, true) !== 0x07064b50) throw new Error('zip');
      const z = Number(t.getBigUint64(l + 8, true)), r = await dv(z, z + 56); size = Number(r.getBigUint64(40, true)); off = Number(r.getBigUint64(48, true));
    }
    const c = await dv(off, off + size), out = [], td = new TextDecoder();
    for (let p = 0; p + 46 <= c.byteLength && c.getUint32(p, true) === 0x02014b50;) {
      const n = c.getUint16(p + 28, true), x = c.getUint16(p + 30, true), k = c.getUint16(p + 32, true); let cs = c.getUint32(p + 20, true), us = c.getUint32(p + 24, true), lo = c.getUint32(p + 42, true);
      for (let q = p + 46 + n; q < p + 46 + n + x;) { const id = c.getUint16(q, true), len = c.getUint16(q + 2, true); if (id === 1) { let w = q + 4; if (us === 0xffffffff) { us = Number(c.getBigUint64(w, true)); w += 8; } if (cs === 0xffffffff) { cs = Number(c.getBigUint64(w, true)); w += 8; } if (lo === 0xffffffff) lo = Number(c.getBigUint64(w, true)); } q += 4 + len; }
      out.push({ nom: td.decode(new Uint8Array(c.buffer, p + 46, n)), cs, us, lo, m: c.getUint16(p + 10, true) }); p += 46 + n + x + k;
    }
    return { out, flux: async f => { const h = await dv(f.lo, f.lo + 30), a = f.lo + 30 + h.getUint16(26, true) + h.getUint16(28, true), s = file.slice(a, a + f.cs).stream(); if (f.m === 0) return s; if (f.m !== 8) throw new Error('zip'); if (!window.DecompressionStream) throw new Error('ios'); return s.pipeThrough(new DecompressionStream('deflate-raw')); } };
  }
  const RENFO = /(StrengthTraining|CoreTraining)$/;
  function course(b, min) {
    const t = b.slice(0, b.indexOf('>') + 1), type = attr(t, 'workoutActivityType'); const force = RENFO.test(type); if (!force && !/Running$/.test(type)) return null;
    const debut = attr(t, 'startDate'); if (debut.slice(0, 10) < min) return null;
    if (force) return { force: true, date: debut.slice(0, 10), min: minutes(attr(t, 'duration'), attr(t, 'durationUnit')) };
    let d = km(attr(t, 'totalDistance'), attr(t, 'totalDistanceUnit')), fc = 0, fcmax = 0, dp = 0;
    for (const s of b.match(/<WorkoutStatistics [^>]*>/g) || []) { const y = attr(s, 'type'); if (/DistanceWalkingRunning$/.test(y)) d = km(attr(s, 'sum'), attr(s, 'unit')); if (/IdentifierHeartRate$/.test(y)) { fc = Math.round(num(attr(s, 'average'))); fcmax = Math.round(num(attr(s, 'maximum'))); } }
    const el = b.match(/key="HKElevationAscended" value="([\d.,]+) ?(\w+)"/); if (el) dp = Math.round(km(el[1], el[2] === 'cm' ? 'm' : el[2]) * 1000 / (el[2] === 'cm' ? 100 : 1));
    const r = b.match(/<FileReference path="([^"]+)"/);
    return { debut, date: debut.slice(0, 10), km: Math.round(d * 100) / 100, min: minutes(attr(t, 'duration'), attr(t, 'durationUnit')), fc, fcmax, dplus: dp, route: r ? r[1].split('/').pop() : '' };
  }
  async function xml(flux, total, min, avance) {
    const rd = flux.getReader(), td = new TextDecoder(), W = [], F = [], M = { RestingHeartRate: [], HeartRateVariabilitySDNN: [], VO2Max: [] }, re = /<Record type="HKQuantityTypeIdentifier(RestingHeartRate|HeartRateVariabilitySDNN|VO2Max)"[^>]*>/g; let buf = '', lu = 0, vu = 0, ok = false;
    const mes = t => { for (const m of t.matchAll(re)) { const d = attr(m[0], 'startDate'); if (d.slice(0, 10) >= min) M[m[1]].push([d, num(attr(m[0], 'value'))]); } };
    for (;;) {
      const { done, value } = await rd.read(); if (value) { lu += value.length; buf += td.decode(value, { stream: true }); }
      if (!ok && (buf.length > 20000 || done)) { if (!buf.includes('HealthData')) throw new Error('format'); ok = true; }
      let p = 0;
      for (;;) {
        const i = buf.indexOf('<Workout ', p), cut = i < 0 ? (done ? buf.length : Math.max(p, buf.lastIndexOf('<'))) : i; mes(buf.slice(p, cut)); p = cut; if (i < 0) break;
        const g = buf.indexOf('>', i); if (g < 0) break; let e; if (buf[g - 1] === '/') e = g + 1; else { e = buf.indexOf('</Workout>', g); if (e < 0) break; e += 10; }
        const c = course(buf.slice(i, e), min); if (c?.force) { if (c.min >= 8) F.push(c.date); } else if (c && c.km >= 0.3 && c.min >= 1) W.push(c); p = e;
      }
      buf = buf.slice(p); if (done) break;
      if (Date.now() - vu > 300) { vu = Date.now(); avance(total ? Math.min(99, Math.round(lu / total * 100)) : 0); }
    }
    const rec = k => M[k].sort((a, b) => a[0] < b[0] ? 1 : -1).map(x => Math.round(x[1] * 10) / 10);
    return { force: F, courses: W.sort((a, b) => a.debut < b.debut ? -1 : 1), sante: { repos: rec('RestingHeartRate').slice(0, 14), vfc: rec('HeartRateVariabilitySDNN').slice(0, 30), vo2: rec('VO2Max').slice(0, 1), poids: [] } };
  }
  async function lire(file, min, avance) {
    const sig = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    if (sig[0] !== 0x50 || sig[1] !== 0x4b) { const r = await xml(file.stream(), file.size, min, avance); return { ...r, route: async () => null }; }
    const z = await zip(file), x = z.out.filter(f => /\.xml$/i.test(f.nom) && !/cda/i.test(f.nom)).sort((a, b) => b.us - a.us)[0]; if (!x) throw new Error('format');
    const r = await xml(await z.flux(x), x.us, min, avance);
    return { ...r, route: async n => { const f = n && z.out.find(y => y.nom.split('/').pop() === n); return f ? new Response(await z.flux(f)).text() : null; } };
  }
  return { lire };
})();
