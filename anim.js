// Démonstrations animées : un squelette à longueurs fixes, dont les genoux et les coudes sont calculés.
const Anim = (() => {
  const S = 190, D = { hip: [120, 96.5], n: null, hd: null, c: 0, fa: [120, 184, 135, 190], fb: [120, 184, 135, 190], ha: [128, 98], hb: [112, 98] }; // sol à y = 190
  // k : poses, chacune [durée vers la pose en s, changements] ; m : zones qui travaillent ; o : décor ; f : vue de face
  const deb = (o = {}) => ({ ...D, ...o }), mur = x => `<path d="M${x} -10V190" stroke="#5B6B80" stroke-width="5"/>`;
  const E = {
    mollets: { o: mur(170), m: ['ja'], b: { ha: [166, 66], fb: [98, 158, 90, 170] }, k: [[1.8, {}], [1, { hip: [124, 84], fa: [125, 171, 135, 190], ha: [166, 56], fb: [102, 146, 94, 158] }], [0.5, { hip: [124, 84], fa: [125, 171, 135, 190], ha: [166, 56], fb: [102, 146, 94, 158] }]] },
    mollets2: { o: mur(170), m: ['ja', 'jb'], b: { ha: [166, 66], hb: [166, 70] }, k: [[1.6, {}], [0.9, { hip: [124, 84], fa: [125, 171, 135, 190], fb: [125, 171, 135, 190], ha: [166, 56], hb: [166, 60] }], [0.4, { hip: [124, 84], fa: [125, 171, 135, 190], fb: [125, 171, 135, 190], ha: [166, 56], hb: [166, 60] }]] },
    fente: { m: ['ca', 'cb'], b: { hip: [140, 96.5], fa: [140, 184, 155, 190], fb: [140, 184, 155, 190], ha: [144, 92], hb: [134, 92] }, k: [[0.9, {}], [0.6, {}], [1.3, { hip: [112, 131], fb: [60, 176, 71, 190], ha: [118, 126], hb: [104, 126] }], [0.4, { hip: [112, 131], fb: [60, 176, 71, 190], ha: [118, 126], hb: [104, 126] }]] },
    marche: { o: '<rect x="66" y="162" width="66" height="28" rx="4" fill="#3A4A62"/>', m: ['ca'], b: { hip: [110, 72], n: [110, 20], fa: [108, 156, 123, 162], fb: [124, 152, 139, 157], ha: [118, 72], hb: [102, 72] }, k: [[1.2, {}], [0.4, {}], [3, { hip: [112, 100], n: [124, 49], fb: [144, 180, 158, 176], ha: [154, 82], hb: [146, 84] }], [0.3, { hip: [112, 100], n: [124, 49], fb: [144, 180, 158, 176], ha: [154, 82], hb: [146, 84] }]] },
    pont: { m: ['ca', 't'], b: { n: [58, 180], hip: [110, 181], hd: [38, 178], fa: [156, 184, 171, 190], fb: [178, 134, 186, 122], ha: [112, 187], hb: [112, 187] }, k: [[1.2, {}], [0.9, { hip: [104, 156], fb: [172, 104, 181, 92] }], [0.9, { hip: [104, 156], fb: [172, 104, 181, 92] }]] },
    pont2: { m: ['ca', 'cb', 't'], b: { n: [58, 180], hip: [110, 181], hd: [38, 178], fa: [156, 184, 171, 190], fb: [151, 184, 166, 190], ha: [112, 187], hb: [112, 187] }, k: [[1.2, {}], [0.9, { hip: [104, 156] }], [2, { hip: [104, 156] }]] },
    cote: { m: ['t'], b: { n: [64, 158], hip: [114, 180], hd: [45, 146], fa: [201, 184, 206, 172], fb: [201, 178, 206, 166], ha: [88, 187], hb: [70, 108] }, k: [[0.8, {}], [0.9, { hip: [115, 167] }], [2.2, { hip: [115, 169] }], [2.2, { hip: [115, 167] }]] },
    planche: { m: ['t'], b: { n: [176, 158], hip: [125, 163], hd: [196, 152], fa: [39, 176, 43, 190], fb: [35, 176, 39, 190], ha: [202, 187], hb: [198, 187] }, k: [[1.8, {}], [1.8, { hip: [125, 160] }]] },
    equilibre: { m: ['ja'], b: { fb: [128, 144, 142, 151], ha: [166, 60], hb: [74, 60] }, k: [[1.6, {}], [1.6, { hip: [122, 97], ha: [160, 34], hb: [84, 82] }], [1.6, { hip: [118, 97], ha: [158, 84], hb: [80, 34] }]] },
    lateral: { f: 1, m: ['ca', 'cb'], b: { hip: [98, 110], fa: [84, 184, 79, 190], fb: [112, 184, 117, 190], ha: [94, 78], hb: [102, 78], eb: 1 }, k: [[0.5, {}], [0.55, { hip: [112, 113], fb: [148, 184, 153, 190], ha: [108, 81], hb: [116, 81] }], [0.55, { hip: [134, 110], fa: [120, 184, 115, 190], fb: [148, 184, 153, 190], ha: [130, 78], hb: [138, 78] }], [0.55, { hip: [120, 113], fb: [148, 184, 153, 190], ha: [116, 81], hb: [124, 81] }]] },
    surplace: { m: [], b: {}, k: [[0.45, { fa: [132, 164, 146, 172], ha: [104, 92], hb: [142, 78] }], [0.45, { fb: [132, 164, 146, 172], ha: [142, 78], hb: [104, 92] }]] },
    genoux: { m: ['ca', 'cb'], b: {}, k: [[0.32, { hip: [120, 96], fa: [140, 142, 153, 151], ha: [102, 88], hb: [148, 66] }], [0.32, { hip: [120, 96], fb: [140, 142, 153, 151], ha: [148, 66], hb: [102, 88] }]] },
    talons: { m: ['ca', 'cb'], b: {}, k: [[0.32, { hip: [120, 97], fa: [80, 126, 74, 141], ha: [148, 68], hb: [104, 88] }], [0.32, { hip: [120, 97], fb: [80, 126, 74, 141], ha: [104, 88], hb: [148, 68] }]] },
    balance: { o: mur(68), m: ['ca'], b: { hb: [72, 66] }, k: [[0.9, { fa: [177, 160, 191, 155], ha: [104, 92] }], [0.9, { fa: [71, 166, 80, 178], ha: [148, 76] }]] },
    hanches: { f: 1, m: ['t'], b: { fa: [98, 184, 93, 190], fb: [142, 184, 147, 190], n: [120, 48], eb: 1, ha: [105, 92], hb: [135, 92] }, k: [[0.6, { hip: [110, 101], ha: [95, 95], hb: [125, 95] }], [0.6, { hip: [120, 97], ha: [105, 91], hb: [135, 91] }], [0.6, { hip: [130, 101], ha: [115, 95], hb: [145, 95] }], [0.6, { hip: [120, 106], ha: [105, 100], hb: [135, 100] }]] },
    bonds: { m: ['ja', 'jb'], b: { ha: [134, 84], hb: [128, 84] }, k: [[0.22, { hip: [120, 103] }], [0.24, { hip: [120, 82], fa: [120, 168, 130, 181], fb: [120, 168, 130, 181], ha: [136, 66], hb: [130, 66] }]] },
    chat: { m: ['t'], b: { hip: [84, 142], n: [134, 140], hd: [154, 134], fa: [45, 183, 34, 188], fb: [41, 183, 30, 188], ha: [134, 188], hb: [130, 188], c: 0 }, k: [[2, { c: -20, hd: [152, 158], n: [132, 141] }], [2, { c: 15, hd: [157, 124] }]] },
    psoas: { m: ['cb'], b: { hip: [110, 142], fa: [156, 184, 171, 190], fb: [44, 184, 33, 189], ha: [148, 140], hb: [142, 140] }, k: [[2, {}], [2, { hip: [124, 145], ha: [160, 142], hb: [154, 142] }], [1.4, { hip: [124, 145], ha: [160, 142], hb: [154, 142] }]] },
    cheville: { o: mur(190), m: ['ja'], b: { hip: [110, 142], fa: [148, 184, 163, 190], fb: [46, 184, 35, 189], ha: [184, 92], hb: [184, 96], n: [134, 96] }, k: [[1.6, {}], [1.6, { hip: [124, 146], n: [146, 99] }]] },
    rotation: { m: ['t'], b: { n: [72, 172], hip: [122, 176], hd: [52, 170], fa: [128, 184, 116, 188], fb: [134, 186, 122, 190], ha: [118, 160], hb: [120, 184], ea: -1 }, k: [[0.6, {}], [1.3, { ha: [82, 121] }], [1.1, { ha: [28, 148] }], [1.4, { ha: [28, 148] }], [1.3, { ha: [82, 121] }]] },
    squat: { m: ['ca', 'cb'], b: { hip: [98, 157], n: [122, 111], ha: [166, 128], hb: [162, 130] }, k: [[2, {}], [2, { hip: [98, 160], n: [122, 114], ha: [166, 131], hb: [162, 133] }]] },
    murmollet: { o: mur(196), m: ['jb'], b: { hip: [112, 109], n: [136, 63], fa: [140, 184, 155, 190], fb: [74, 184, 89, 190], ha: [192, 66], hb: [192, 72] }, k: [[2.2, {}], [2.2, { hip: [118, 111], n: [143, 65] }]] },
    quadri: { o: mur(172), m: ['ca'], b: { fa: [92, 101, 80, 95], ha: [94, 97], hb: [168, 66], ea: 1 }, k: [[2.2, {}], [2.2, { hip: [122, 97], fa: [92, 98, 80, 91], ha: [94, 94] }]] },
    ischios: { m: ['ca'], b: { hip: [112, 111], n: [138, 66], fa: [164, 181, 172, 169], fb: [106, 184, 121, 190], ha: [148, 118], hb: [140, 118] }, k: [[2.2, {}], [2.2, { hip: [110, 112], n: [150, 79], ha: [160, 130], hb: [152, 130] }]] },
    fessier: { o: '<path d="M66 144H128M72 144V190M122 144V190M70 144V88" stroke="#5B6B80" stroke-width="7" fill="none"/>', m: ['ca'], b: { hip: [100, 132], n: [104, 80], fb: [146, 184, 161, 190], fa: [146, 132, 158, 125], qa: 0.62, ha: [126, 112], hb: [140, 128] }, k: [[2.2, {}], [2.2, { n: [126, 87], ha: [138, 118], hb: [146, 128] }]] },
    souffle: { m: ['t'], b: { n: [60, 181], hip: [112, 181], hd: [40, 178], fa: [156, 184, 171, 190], fb: [151, 184, 166, 190], ha: [90, 168], hb: [84, 169], ea: 1, eb: 1 }, k: [[3, { c: -2 }], [3, { c: -14, ha: [90, 161], hb: [84, 162] }]] }
  };
  const NOM = { 'Montées sur mollets': 'mollets', 'Fentes arrière': 'fente', 'Descente de marche': 'marche', 'Pont fessier': 'pont', 'Planche latérale': 'cote', 'Planche': 'planche', 'Équilibre': 'equilibre', 'Pas latéraux': 'lateral', 'Échauffement': 'surplace', 'Marche rapide sur place': 'surplace', 'Cercles de hanches': 'hanches', 'Balancés de jambe': 'balance', 'Montées de genoux': 'genoux', 'Talons-fesses': 'talons', 'Petits bonds': 'bonds', 'Dos rond, dos creux': 'chat', 'Ouverture de hanche': 'psoas', 'Genou au mur': 'cheville', 'Rotation du dos': 'rotation', 'Accroupi tenu': 'squat', 'Mollets contre un mur': 'murmollet', 'Avant de la cuisse': 'quadri', 'Arrière de la cuisse': 'ischios', 'Fessiers': 'fessier', 'Respiration': 'souffle' };
  const cle = (nom, consigne = '') => { const k = NOM[nom.replace(/ \((droite|gauche)\)$/, '')]; return /^(Sur deux|Deux)/.test(consigne) && E[k + '2'] ? k + '2' : k; };
  const mix = (a, b, t) => typeof a === 'number' ? a + (b - a) * t : a.map((x, i) => x + (b[i] - x) * t);
  // Articulation intermédiaire (genou, coude) à partir des deux extrémités
  function ik(p, q, l1, l2, s) { let x = q[0] - p[0], y = q[1] - p[1], d = Math.hypot(x, y) || 1e-6; const M = l1 + l2 - 0.2; if (d > M) { q = [p[0] + x / d * M, p[1] + y / d * M]; x = q[0] - p[0]; y = q[1] - p[1]; d = M; } const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * s; return { m: [p[0] + x / d * a + y / d * h, p[1] + y / d * a - x / d * h], q }; }
  function pose(e, t) { // t en secondes dans la boucle
    const T = e.k.reduce((s, x) => s + x[0], 0); t = ((t % T) + T) % T; let i = 0; while (t > e.k[i][0]) t -= e.k[i++][0];
    const B = deb(e.b), P = x => { const o = { ...B, ...x }; o.n = x.n || e.b.n || [o.hip[0], o.hip[1] - 52]; return o; }, b = P(e.k[i][1]), a = P(e.k[(i + e.k.length - 1) % e.k.length][1]), u = t / e.k[i][0], w = u * u * (3 - 2 * u), o = {};
    for (const k of ['hip', 'n', 'c', 'fa', 'fb', 'ha', 'hb']) o[k] = mix(a[k], b[k], w);
    const dir = q => { const x = q.n[0] - q.hip[0], y = q.n[1] - q.hip[1], d = Math.hypot(x, y); return [q.n[0] + x / d * 19, q.n[1] + y / d * 19]; }; o.hd = mix(a.hd || dir(a), b.hd || dir(b), w); o.ea = B.ea || -1; o.eb = B.eb || -1; o.qa = B.qa || 1;
    const hw = e.f ? 8 : 0, sw = e.f ? 15 : 0, g = {};
    g.ga = ik([o.hip[0] - hw, o.hip[1]], o.fa, 44 * o.qa, 44 * o.qa, e.f ? -1 : 1); g.gb = ik([o.hip[0] + hw, o.hip[1]], o.fb, 44, 44, 1);
    g.oa = ik([o.n[0] - sw, o.n[1] + 4], o.ha, 26, 26, o.ea); g.ob = ik([o.n[0] + sw, o.n[1] + 4], o.hb, 26, 26, o.eb); return { ...o, ...g, hw, sw };
  }
  const P = p => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
  function corps(e, t) {
    const o = pose(e, t), M = e.m, L = (d, c, w) => `<path d="${d}" stroke="${c}" stroke-width="${w}"/>`, pr = '#EEF2F7', lo = '#8796AB', hot = '#FF8A45', col = (z, x) => M.includes(z) ? hot : x;
    const pied = (g, f) => { const x = f[2] - f[0], y = f[3] - f[1]; return `M${P(g.q)}L${P([g.q[0] + x, g.q[1] + y])}`; };
    const jambe = (g, f, h, a, z) => L(pied(g, f), a ? '#9DB6FA' : '#5C74B8', 9) + L(`M${P(g.m)}L${P(g.q)}`, col('j' + z, a ? pr : lo), 12) + L(`M${P(h)}L${P(g.m)}`, col('c' + z, a ? pr : lo), 16);
    const bras = (g, s, a) => L(`M${P(s)}L${P(g.m)}L${P(g.q)}`, a ? pr : lo, 9), c = [(o.hip[0] + o.n[0]) / 2 + 0, (o.hip[1] + o.n[1]) / 2 + o.c * 1.6];
    const dos = L(`M${P(o.hip)}Q${P(c)} ${P(o.n)}`, M.includes('t') ? hot : '#4F7BF7', e.f ? 30 : 22), tete = `<circle cx="${o.hd[0].toFixed(1)}" cy="${o.hd[1].toFixed(1)}" r="12" fill="${pr}" stroke="none"/>`, H = o.hip, N = [o.n[0], o.n[1] + 4];
    return jambe(o.gb, o.fb, [H[0] + o.hw, H[1]], !!e.f, 'b') + (e.f ? '' : bras(o.ob, N, false)) + jambe(o.ga, o.fa, [H[0] - o.hw, H[1]], true, 'a') + dos + tete + (e.f ? bras(o.ob, [N[0] + o.sw, N[1]], true) + bras(o.oa, [N[0] - o.sw, N[1]], true) : bras(o.oa, N, true));
  }
  const cadre = (e, x, g, l) => `<svg viewBox="0 -14 240 214" role="img" aria-label="Démonstration : ${l}" style="display:block;width:100%;height:100%"><g ${g ? 'transform="translate(240 0) scale(-1 1)"' : ''} fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10 193H230" stroke="#3A4A62" stroke-width="4"/>${e.o || ''}<g class="corps">${x}</g></g></svg>`;
  // Image fixe, prise au milieu du mouvement
  const image = (k, l = '') => { const e = E[k]; if (!e) return ''; const n = e.k.length > 2 ? 2 : 1, t = e.k.slice(0, n + 1).reduce((s, x) => s + x[0], 0) - 0.02; return cadre(e, corps(e, t), false, l); };
  let id = 0;
  function joue(el, k, gauche, l = '') { cancelAnimationFrame(id); const e = E[k]; if (!e) { el.innerHTML = ''; return; } el.innerHTML = cadre(e, corps(e, 0), gauche, l); const g = el.querySelector('.corps'), t0 = performance.now(), doux = matchMedia('(prefers-reduced-motion: reduce)').matches; let v = -1; const f = n => { if (!g.isConnected) return; let t = (n - t0) / 1000; if (doux) { const i = Math.floor(t / 1.6) % e.k.length; if (i === v) { id = requestAnimationFrame(f); return; } v = i; t = e.k.slice(0, i + 1).reduce((s, x) => s + x[0], 0) - 0.001; } g.innerHTML = corps(e, t); id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); }
  return { joue, image, cle, stop: () => cancelAnimationFrame(id), E, NOM, pose, cadre, corps };
})();
if (typeof module !== 'undefined') module.exports = Anim;
