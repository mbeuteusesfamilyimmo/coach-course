// Statistiques, zones, records et outils : fonctions pures.
const Plus = ((E) => {
  const lundi = d => E.addD(d, -E.dow(d));
  const flat = l => l.km + (l.dplus || 0) / 100;
  function records(logs) {
    const L = logs.filter(l => l.km > 0 && l.min > 0), o = []; if (!L.length) return o;
    const max = (f, ok = () => true) => L.filter(ok).reduce((a, l) => !a || f(l) > f(a) ? l : a, null), add = (n, v, l) => l && o.push({ n, v, id: l.id, date: l.date });
    let l = max(x => x.km); add('Plus longue distance', E.num(l.km) + ' km', l);
    l = max(x => x.min); add('Plus longue durée', E.fmtTime(l.min * 60), l);
    l = max(x => x.dplus || 0, x => x.dplus > 0); if (l) add('Plus gros dénivelé', l.dplus + ' m', l);
    for (const [k, n] of [[5, '5 km'], [10, '10 km'], [21.1, 'un semi']]) { l = max(x => x.km / x.min, x => x.km >= k); if (l) add('Meilleure allure sur ' + n + ' ou plus', E.fmtPace(l.min * 60 / l.km) + ' /km', l); }
    let bk = null, b5 = null; for (const x of L) (x.splits || []).forEach((s, i, a) => { if (s > 120 && (!bk || s < bk.s)) bk = { s, l: x }; if (i + 5 <= a.length) { const t = a.slice(i, i + 5).reduce((m, y) => m + y, 0); if (t > 600 && (!b5 || t < b5.s)) b5 = { s: t, l: x }; } });
    if (bk) add('Kilomètre le plus rapide', E.fmtPace(bk.s), bk.l); if (b5) add('5 km les plus rapides', E.fmtPace(b5.s), b5.l);
    const W = {}; for (const x of L) W[lundi(x.date)] = (W[lundi(x.date)] || 0) + x.km; const w = Object.entries(W).sort((a, b) => b[1] - a[1])[0]; o.push({ n: 'Plus grosse semaine', v: E.num(w[1]) + ' km', date: w[0], sem: true });
    return o;
  }
  function serie(logs, today) { const S = new Set(logs.map(l => lundi(l.date))); let m = lundi(today), n = 0; if (!S.has(m)) m = E.addD(m, -7); while (S.has(m)) { n++; m = E.addD(m, -7); } return n; }
  function badges(logs, renfo, today) {
    const km = logs.reduce((t, l) => t + l.km, 0), dp = logs.reduce((t, l) => t + (l.dplus || 0), 0), lg = Math.max(0, ...logs.map(l => l.km)), s = serie(logs, today), n = logs.length, f = renfo.length;
    return [['Première sortie', n, 1], ['10 sorties', n, 10], ['50 sorties', n, 50], ['100 sorties', n, 100], ['100 km', km, 100], ['500 km', km, 500], ['1 000 km', km, 1000], ['Sortie de 10 km', lg, 10], ['Sortie de 20 km', lg, 20], ['Sortie de 30 km', lg, 30], ['1 000 m de D+', dp, 1000], ['4 809 m : le Mont-Blanc', dp, 4809], ['4 semaines de suite', s, 4], ['12 semaines de suite', s, 12], ['10 renforcements', f, 10]].map(([t, v, o]) => ({ t, v: Math.min(v, o), o, ok: v >= o }));
  }
  // Forme (moyenne 42 jours) et fatigue (moyenne 7 jours) à partir de durée × effort.
  function charge(p, logs, today) {
    const L = logs.filter(l => l.min > 0); if (!L.length) return null; const first = L.reduce((m, l) => l.date < m ? l.date : m, today), n = E.diff(first, today); if (n < 21) return { trop: true, reste: 21 - n };
    const D = {}; for (const l of L) D[l.date] = (D[l.date] || 0) + l.min * (E.effort(p, l, logs) || 4) / 10;
    let c = 0, a = 0; const k = Math.min(28, n + 1); for (let i = 0; i < k; i++) c += (D[E.addD(first, i)] || 0) / k; a = c; const out = [];
    for (let i = 0; i <= n; i++) { const d = E.addD(first, i), x = D[d] || 0; c += (x - c) / 42; a += (x - a) / 7; out.push({ d, c, a }); }
    const z = out[out.length - 1], r = z.c ? z.a / z.c : 1; return { pts: out.slice(-84), c: z.c, a: z.a, avis: r > 1.5 ? ['Fatigue élevée', 'Lève le pied quelques jours.'] : r > 1.15 ? ['En charge', 'Tu progresses, à condition de bien récupérer.'] : r > 0.8 ? ['Équilibre', 'Charge et récupération sont équilibrées.'] : ['Très frais', "Idéal avant une course. Sinon, tu peux reprendre progressivement."] };
  }
  function zones(p, logs) {
    if (p.sante.coeur) return null; const vus = logs.map(l => l.fcmax).filter(x => x > 120 && x < 215), th = Math.round(208 - 0.7 * p.age), max = Math.max(th, ...vus);
    return { max, vu: max > th, z: [['Récupération', 0.5, 0.6], ['Facile', 0.6, 0.75], ['Soutenu', 0.75, 0.85], ['Seuil', 0.85, 0.92], ['Très dur', 0.92, 1]].map(([n, a, b]) => ({ n, a: Math.round(max * a), b: Math.round(max * b) })) };
  }
  const vma = ref => ref && ref.sec > 0 ? ref.km * Math.pow(360 / ref.sec, 1 / 1.06) * 10 : 0;
  // Meilleure performance récente, si elle dépasse le chrono du profil.
  function chrono(p, logs, today) {
    const eq = (km, sec) => sec * Math.pow(10 / km, 1.06), b = logs.filter(l => l.km >= 3 && l.min > 0 && E.diff(l.date, today) <= 90 && (l.dplus || 0) / l.km <= 20 && (E.effort(p, l, logs) >= 7 || /race$/.test(l.sid || ''))).map(l => ({ l, km: Math.round(flat(l) * 100) / 100, sec: Math.round(l.min * 60) })).filter(x => x.sec / x.km > 150).sort((x, y) => eq(x.km, x.sec) - eq(y.km, y.sec))[0];
    return b && (!p.ref || eq(b.km, b.sec) < eq(p.ref.km, p.ref.sec) * 0.99) ? b : null;
  }
  function passage(km, sec, pas) { // départ prudent : premier dixième 2 % plus lent
    const tot = [], k0 = km * 0.1, base = sec / (km + k0 * 0.02), t = x => x <= k0 ? x * base * 1.02 : k0 * base * 1.02 + (x - k0) * base;
    for (let x = pas; x < km - 0.05; x += pas) tot.push([x, t(x)]); tot.push([km, sec]); return tot;
  }
  const ravito = sec => { const o = []; if (sec < 4500) return o; for (let t = 1800; t < sec - 600; t += 1800) o.push(t); return o; };
  const gpx = (l, nom) => '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Coach de course" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>' + nom.replace(/[<>&"]/g, ' ') + '</name><trkseg>' + l.trace.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}"></trkpt>`).join('') + '</trkseg></trk></gpx>';
  // Tuiles de carte couvrant un tracé dans un cadre l × h
  function tuiles(t, l, h) {
    const X = lo => (lo + 180) / 360, Y = la => { const r = la * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; }, xs = t.map(p => X(p[1])), ys = t.map(p => Y(p[0])), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    let z = 17; while (z > 2 && ((x1 - x0) * 256 * 2 ** z > l - 30 || (y1 - y0) * 256 * 2 ** z > h - 30)) z--;
    const n = 256 * 2 ** z, ox = (x0 + x1) / 2 * n - l / 2, oy = (y0 + y1) / 2 * n - h / 2, T = [];
    for (let i = Math.floor(ox / 256); i * 256 < ox + l; i++) for (let j = Math.floor(oy / 256); j * 256 < oy + h; j++) if (j >= 0 && j < 2 ** z) T.push({ x: i * 256 - ox, y: j * 256 - oy, u: `https://tile.openstreetmap.org/${z}/${((i % 2 ** z) + 2 ** z) % 2 ** z}/${j}.png` });
    return { T, P: xs.map((x, i) => [x * n - ox, ys[i] * n - oy]) };
  }
  const air = v => v == null ? null : v <= 20 ? [0, 'bon'] : v <= 40 ? [0, 'correct'] : v <= 60 ? [1, 'moyen'] : v <= 80 ? [2, 'mauvais'] : v <= 100 ? [3, 'très mauvais'] : [3, 'extrêmement mauvais'];
  return { lundi, records, serie, badges, charge, zones, vma, chrono, passage, ravito, gpx, tuiles, air };
})(typeof Engine !== 'undefined' ? Engine : require('./engine.js'));
if (typeof module !== 'undefined') module.exports = Plus;
