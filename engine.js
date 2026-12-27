// Moteur d'entraînement : fonctions pures, sans écran ni réseau.
const Engine = (() => {
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const dow = s => (new Date(s + 'T12:00:00Z').getUTCDay() + 6) % 7; // 0 = lundi
  const diff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const circ = (a, b) => { const d = Math.abs(a - b) % 7; return Math.min(d, 7 - d); };
  const half = x => Math.round(x * 2) / 2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const LV = { deb: 0, reg: 1, conf: 2 };

  // ---------- Allures (formule de Riegel, exposant 1,06) ----------
  const riegel = (ref, km) => ref.sec * Math.pow(km / ref.km, 1.06);
  function paces(p) {
    const r = p.ref;
    if (!r || !(r.km > 0) || !(r.sec > 0)) return null;
    const atMin = m => { const d = r.km * Math.pow(m * 60 / r.sec, 1 / 1.06); return m * 60 / d; };
    const s = atMin(60);
    return { seuil: s, dix: riegel(r, 10) / 10, court: atMin(12), semi: riegel(r, 21.1) / 21.1, mara: riegel(r, 42.2) / 42.2, facile: [s * 1.18, s * 1.34] };
  }
  const easySec = p => { const a = paces(p); return a ? (a.facile[0] + a.facile[1]) / 2 : [450, 375, 320][LV[p.niveau]]; };
  function predict(p, race) {
    if (!p.ref || !(p.ref.sec > 0) || !race) return null;
    const trail = race.type === 'trail';
    const t = riegel(p.ref, race.km + (trail ? race.dplus / 100 : 0));
    return trail ? [t * 1.02, t * 1.2] : [t * 0.99, t * 1.05];
  }

  // ---------- Sécurité ----------
  const imc = p => p.poids / Math.pow(p.taille / 100, 2);
  function gate(p) {
    if (p.age < 18) return { k: 'age', t: 'Cette application est réservée aux adultes. Un entraîneur de club saura adapter la charge à ton âge.' };
    if (p.sante.grossesse) return { k: 'grossesse', t: "Pendant une grossesse ou juste après, ton programme se décide avec ta sage-femme ou ton médecin. L'application ne propose pas de plan dans ce cas." };
    if ((p.sante.coeur || p.sante.diabete) && !p.avis) return { k: 'avis', t: "Avec un problème de cœur, de tension ou un diabète, demande l'accord de ton médecin avant de commencer. Coche ensuite « J'ai un avis médical favorable » dans ton profil." };
    return null;
  }

  // ---------- Séances clés ----------
  const st = (n, min, z, t) => ({ n, s: Math.round(min * 60), z, t });
  function quality(kind, p, maxMin = 999, k = 1) {
    const f = [0.6, 1, 1.25][LV[p.niveau]] * k, a = paces(p), R = n => Math.max(3, Math.round(n * f));
    const mk = (titre, desc, wu, n, on, off, cd, cible, nomOn, nomOff) => {
      // Réduit la séance jusqu'à tenir dans la durée permise par le volume de la semaine.
      const n0 = n, low = on >= 8 ? 1 : 3, tot = () => wu + n * (on + off) + cd;
      while (tot() > maxMin && n > low) n--;
      while (tot() > maxMin && wu > 10) wu -= 5;
      if (tot() > maxMin && cd > 5) cd = 5;
      titre = titre.replace(n0 + ' ×', n + ' ×');
      const steps = [st('Échauffement', wu, 1, 'Très facile')];
      for (let i = 1; i <= n; i++) { steps.push(st(nomOn + ' ' + i + ' sur ' + n, on, 3, cible)); steps.push(st(nomOff, off, 1, 'Récupération')); }
      steps.push(st('Retour au calme', cd, 1, 'Très facile'));
      return { titre, desc, steps };
    };
    const at = k => a ? fmtPace(a[k]) + ' /km' : null;
    switch (kind) {
      case 'cotes': { const n = R(8); return mk('Côtes ' + n + ' × 1 min', 'Montée soutenue, descente en trottinant.', 20, n, 1, 2, 10, 'Soutenu, 8 sur 10', 'Montée', 'Descente trottée'); }
      case 'montees': { const n = R(5); return mk('Montées ' + n + ' × 3 min', "À l'effort de course. Alterne course et marche rapide.", 20, n, 3, 3, 10, 'Effort de course, 7 sur 10', 'Montée', 'Descente souple'); }
      case 'vma': { const n = R(10); return mk('Vitesse ' + n + ' × 1 min', 'Vite mais relâché.', 20, n, 1, 1.5, 10, at('court') || 'Vite, 8 sur 10', 'Rapide', 'Trot'); }
      case 'trois': { const n = R(5); return mk('Fractionné ' + n + ' × 3 min', 'Allure 10 km, régulière du début à la fin.', 15, n, 3, 2, 10, at('dix') || 'Soutenu, 8 sur 10', 'Effort', 'Trot'); }
      case 'semi': { const n = Math.max(2, R(3)); return mk('Allure semi ' + n + ' × 10 min', "Pour mémoriser l'allure de course.", 15, n, 10, 3, 10, at('semi') || 'Allure semi, 7 sur 10', 'Bloc', 'Trot'); }
      case 'mara': { const n = Math.max(2, R(3)); return mk('Allure marathon ' + n + ' × 12 min', 'Aisance contrôlée, sans accélérer.', 15, n, 12, 3, 10, at('mara') || 'Allure marathon, 6 sur 10', 'Bloc', 'Trot'); }
      default: { const n = Math.max(2, R(3)); return mk('Seuil ' + n + ' × 8 min', 'Effort confortablement difficile.', 15, n, 8, 2, 10, at('seuil') || 'Soutenu, 7 sur 10', 'Bloc', 'Trot'); }
    }
  }
  const ROT = { trail: ['seuil', 'montees', 'cotes'], court: ['seuil', 'trois', 'vma'], semi: ['seuil', 'semi', 'trois'], mara: ['trois', 'mara', 'seuil'] };
  const kindOf = race => race.type === 'trail' ? 'trail' : race.km <= 13 ? 'court' : race.km <= 25 ? 'semi' : 'mara';

  // ---------- Répartition dans la semaine ----------
  function layout(p) {
    const lv = LV[p.niveau], av = [...p.jours].sort((a, b) => a - b), max = [3, 4, 5][lv];
    const long = av.includes(6) ? 6 : av.includes(5) ? 5 : av[av.length - 1];
    const need = p.age >= 50 || lv === 0 ? 3 : 2;
    const far = (used, min) => av.filter(d => !used.includes(d)).map(d => ({ d, g: Math.min(...used.map(u => circ(u, d))) })).filter(x => x.g >= min).sort((a, b) => b.g - a.g || a.d - b.d)[0]?.d;
    const n = Math.min(max, av.length), used = [long];
    let q = n >= 2 ? far([long], need) : undefined, q2;
    if (q !== undefined) used.push(q);
    if (lv === 2 && n >= 5 && q !== undefined) { q2 = far([long, q], 2); if (p.age >= 50) q2 = undefined; if (q2 !== undefined) used.push(q2); }
    const easy = [];
    while (used.length < n) { const d = far(used, 1); if (d === undefined) break; used.push(d); easy.push(d); }
    const hard = [long, q, q2].filter(d => d !== undefined), before = hard.map(d => (d + 6) % 7);
    const force = [];
    for (const pool of [d => !used.includes(d), d => easy.includes(d)])
      for (let d = 0; d < 7; d++) if (force.length < 2 && pool(d) && !before.includes(d) && !hard.includes(d) && force.every(x => circ(x, d) >= 2)) force.push(d);
    return { long, q, q2, easy, force, n, need };
  }

  // ---------- Plan ----------
  function plan(p, race, today) {
    if (race.type !== 'forme') return planCourse(p, race, today);
    // Sans course : neuf semaines d'entretien, prolongées automatiquement.
    const r = planCourse(p, { type: 'route', km: 12, dplus: 0, date: addD(today, 91) }, today), fin = addD(today, 63);
    return { ...r, warn: r.warn.filter(w => !/délai|ambitieuse/.test(w)), sessions: r.sessions.filter(s => s.type !== 'race' && s.date < fin), weeks: r.weeks.filter(w => w.mon < fin) };
  }
  function planCourse(p, race, today) {
    const warn = [], g = gate(p);
    if (g) return { sessions: [], weeks: [], warn: [g.t], gate: g };
    const days = diff(today, race.date);
    if (!(days >= 1)) return { sessions: [], weeks: [], warn: ['Choisis une date de course à venir.'] };
    const lv = LV[p.niveau], L = layout(p), kind = kindOf(race), trail = kind === 'trail';
    const effort = race.km + (trail ? race.dplus / 100 : 0), ratio = trail ? race.dplus / race.km : 0;
    const raceMon = addD(race.date, -dow(race.date));
    let mon = addD(today, -dow(today));
    const late = dow(today) > 2 && mon !== raceMon;
    const start0 = late ? addD(mon, 7) : mon;
    const n = Math.max(1, diff(start0, raceMon) / 7 + 1);
    let T = effort <= 12 ? 1 : effort <= 35 ? 2 : 3; T = Math.min(T, Math.max(1, n - 1));
    const v0 = Math.max(p.km || 0, [8, 15, 30][lv]);
    const i3 = effort <= 12 ? 0 : effort <= 24 ? 1 : 2;
    const cap = Math.max(v0 * 1.08, [[20, 38, 55], [28, 42, 62], [35, 52, 75]][i3][lv]);
    const grow = p.sante.blessure ? 0.03 : p.age >= 60 || lv === 0 ? 0.05 : 0.07;
    const capLong = trail ? Math.min(race.km * 0.8, 28) : race.km <= 13 ? [9, 14, 16][lv] : race.km <= 25 ? [16, 19, 21][lv] : [26, 30, 32][lv];
    const ep = easySec(p), kmOf = steps => steps.reduce((t, x) => t + x.s / (x.z === 3 ? ep * 0.84 : ep), 0);
    const out = [], weeks = [];
    const push = (date, type, o) => { if (date >= today && date < race.date) out.push({ id: date + '-' + type, date, type, ...o }); };
    const a = paces(p), ez = a ? fmtPace(a.facile[0]) + ' à ' + fmtPace(a.facile[1]) + ' /km' : 'Tu peux parler sans effort';
    const walk = v0 < 12 && lv === 0;
    const easyS = (km, titre) => {
      const min = Math.round(km * ep / 60 / 5) * 5, steps = [];
      if (walk) { for (let i = 0; i < Math.max(4, Math.round(min / 4)); i++) steps.push(st('Course facile', 3, 1, 'Tu peux parler'), st('Marche', 1, 0, 'Récupération')); }
      else steps.push(st('Course facile', min, 1, ez));
      return { titre: titre || (walk ? 'Course et marche' : 'Footing facile'), desc: walk ? '3 min de course facile, 1 min de marche.' : trail ? 'En terrain souple si possible.' : 'Reste vraiment facile.', km, min, steps };
    };
    if (late) {
      const d = p.jours.map(x => addD(mon, x)).filter(x => x >= today).pop();
      if (d) push(d, 'easy', easyS(clamp(half(v0 * 0.25), 3, 12), 'Footing de mise en route'));
    }
    let base = v0 * (p.sante.blessure ? 0.8 : 1.05), lastLong = Math.max(Math.min(p.longest || 0, v0 * 0.6), v0 * 0.35), idx = 0;
    for (let i = 0; i < n; i++) {
      const m = addD(start0, i * 7), left = n - 1 - i;
      let v, phase, longKm;
      if (left === 0) { v = Math.max(v0, base) * 0.38; phase = 'Course'; }
      else if (left < T) { v = base * (T === 3 ? (left === 2 ? 0.8 : 0.6) : 0.72); phase = 'Affûtage'; longKm = Math.min(lastLong * (left === 2 ? 0.75 : 0.65), v * 0.5); }
      else {
        const cut = idx % 4 === 3;
        if (idx > 0 && !cut) base = Math.min(cap, base * (1 + grow));
        v = cut ? base * 0.75 : base;
        const share = [0.5, 0.5, 0.45, 0.42, 0.4, 0.34][Math.min(5, L.n)] + (trail ? 0.05 : 0);
        longKm = Math.min(v * share, capLong, Math.max(5, lastLong * 1.12));
        if (cut) longKm = Math.min(longKm, lastLong * 0.8); else lastLong = Math.max(lastLong * 0.95, longKm);
        phase = cut ? 'Allègement' : left > n * 0.6 ? 'Base' : left > n * 0.3 ? 'Développement' : 'Spécifique';
        idx++;
      }
      if (left === 0) {
        const at = k => addD(race.date, k);
        const rp = easyS(clamp(half(v * 0.42), 3, 8), 'Footing et 4 × 30 s vifs');
        rp.desc = 'Garder du rythme, sans fatigue.';
        rp.steps = [st('Course facile', Math.max(10, rp.min - 8), 1, ez)];
        for (let k = 1; k <= 4; k++) rp.steps.push(st('Vif ' + k + ' sur 4', 0.5, 3, 'Rapide et relâché'), st('Trot', 1.5, 1, 'Récupération'));
        push(at(-5), 'rappel', { ...rp, rw: true });
        push(at(-3), 'easy', { ...easyS(clamp(half(v * 0.35), 3, 7), 'Footing court'), rw: true });
        if (L.n >= 4) push(at(-1), 'shake', { rw: true, ...easyS(3, 'Réveil musculaire'), desc: 'Ou repos, selon tes habitudes.' });
      } else {
        const noQ = (lv === 0 && i < 3) || (p.sante.blessure && i < 3);
        let used = 0;
        const doQ = (d, k, light) => {
          if (d === undefined) return;
          if (noQ) { const km = clamp(half(v * 0.25), 3, 10); used += km; push(addD(m, d), 'easy', easyS(km)); return; }
          const q = quality(k, light ? { ...p, niveau: 'deb' } : p, Math.max(28, v * (light ? 0.2 : 0.3) * ep / 60), left < T ? 0.75 : 1), km = half(kmOf(q.steps)); used += km;
          push(addD(m, d), 'q', { ...q, km, min: Math.round(q.steps.reduce((t, x) => t + x.s, 0) / 60) });
        };
        doQ(L.q, ROT[kind][left % 3]);
        doQ(L.q2, 'seuil', true);
        longKm = Math.max(3, half(longKm)); used += longKm;
        const ld = trail ? Math.round(longKm * ratio * (left < T ? 0.75 : 0.95) / 10) * 10 : 0;
        const lmin = Math.round((longKm + ld / 100) * ep / 60 / 5) * 5;
        push(addD(m, L.long), 'long', { titre: trail ? 'Sortie longue trail' : 'Sortie longue', desc: left === 1 ? 'Répétition générale : tenue, sac, ravitaillement.' : trail ? 'Marche dans les montées raides, relâche en descente.' : 'Facile du début à la fin.', km: longKm, dplus: ld, min: lmin, steps: walk ? easyS(longKm).steps : [st('Sortie longue', lmin, 1, ez)] });
        const rest = L.easy.length ? (v - used) / L.easy.length : 0;
        for (const d of L.easy) push(addD(m, d), 'easy', easyS(clamp(half(rest), 3, Math.max(5, Math.min(14, longKm * 0.75))), circ(d, L.long) === 1 ? 'Footing de récupération' : ''));
        L.force.forEach((d, k) => push(addD(m, d), 'force', { titre: left < T || k ? 'Renforcement léger' : 'Renforcement', desc: k ? 'Gainage et équilibre.' : trail ? 'Mollets, cuisses, descente.' : 'Mollets, cuisses, hanches.', min: k || left < T ? 25 : 35, bloc: k ? 'B' : 'A', km: 0 }));
      }
      weeks.push({ mon: m, phase });
    }
    // Rien de dur dans les quatre jours avant la course, pas de renforcement dans les six jours.
    const ses = [];
    for (const s of out) {
      const d = diff(s.date, race.date);
      if (s.type === 'force' && d <= 6) continue;
      if (!s.rw && s.type !== 'force' && d <= 5) continue; // les 5 derniers jours suivent le programme de la semaine de course
      ses.push(s);
    }
    ses.push({ id: race.date + '-race', date: race.date, type: 'race', titre: race.nom || 'Course', desc: 'Le grand jour.', km: race.km, dplus: trail ? race.dplus : 0, min: 0, steps: [] });
    // Une seule course par jour : la plus légère l'emporte (la course elle-même reste).
    const byDay = {};
    for (const x of ses) if (x.type !== 'force') { const c = byDay[x.date]; if (!c || x.type === 'race' || (c.type !== 'race' && x.km < c.km)) byDay[x.date] = x; }
    const seen = new Set(), fin = ses.filter(s => (s.type === 'force' || byDay[s.date] === s) && !seen.has(s.id) && seen.add(s.id)).sort((x, y) => x.date < y.date ? -1 : x.date > y.date ? 1 : (x.type === 'force') - (y.type === 'force'));
    // Avertissements
    const peak = Math.max(0, ...fin.filter(s => s.type === 'long').map(s => s.km));
    if (lv === 0 && effort > 22) warn.push("Cette course est ambitieuse pour débuter. Un 10 km d'abord te donnera une base plus solide.");
    else if (race.km > 12 && Math.max(peak, p.longest || 0) < race.km * 0.55) warn.push('Le délai est court pour cette distance : ta plus longue sortie restera loin de la course. Prévois de marcher, ou choisis une distance plus courte.');
    if (L.q === undefined) warn.push("Tes jours disponibles sont trop rapprochés pour placer une séance rapide sans risque. Ajoute un jour éloigné de ta sortie longue.");
    if (p.sante.blessure) warn.push("Reprise douce : pas de séance rapide pendant 3 semaines. Arrête si la douleur revient.");
    if (p.sante.asthme) warn.push('Asthme : garde ton traitement sur toi, allonge ton échauffement et évite le froid sec et les pics de pollution.');
    if (imc(p) < 18.5) warn.push("Ton poids est bas pour ta taille. Parles-en à un médecin ou à un diététicien avant d'augmenter ton volume.");
    return { sessions: fin, weeks: weeks, warn, layout: L };
  }

  // ---------- Analyse et adaptation ----------
  const RUN = ['easy', 'long', 'q', 'rappel', 'shake', 'race'];
  function load(logs, end, n) { const a = addD(end, -n + 1); return logs.filter(l => l.date >= a && l.date <= end).reduce((t, l) => t + l.km + (l.dplus || 0) / 100, 0); }
  // Effort estimé d'après le cœur quand le ressenti manque. Ignoré si le cœur est traité : la mesure tromperait.
  function effort(p, l, logs) {
    if (l.rpe) return l.rpe;
    if (!l.fc || p.sante.coeur) return 0;
    const max = Math.max(208 - 0.7 * p.age, ...logs.map(x => x.fcmax && x.fcmax < 215 ? x.fcmax : 0)), r = l.fc / max;
    return r < 0.75 ? 3 : r < 0.82 ? 5 : r < 0.88 ? 7 : 8;
  }
  // Conseils tirés de l'historique, du plus important au moins important.
  function conseils(p, sessions, logs, today) {
    const o = [], run = [...logs].sort((a, b) => a.date < b.date ? 1 : -1), race = sessions.find(x => x.type === 'race'), j = race ? diff(today, race.date) : -1;
    if (j >= 0 && j <= 14) o.push(['Garde ta fraîcheur', "À " + j + (j > 1 ? ' jours' : ' jour') + " de la course, le repos t'apporte plus que des kilomètres en plus."]);
    if (!run.length) return o;
    const pts = run.filter(l => l.fc && l.km >= 3 && l.min > 0).map(l => ({ d: diff(l.date, today), v: (l.km + (l.dplus || 0) / 100) / l.min * 1000 / l.fc })), A = pts.filter(x => x.d <= 21), B = pts.filter(x => x.d > 21 && x.d <= 84);
    if (A.length >= 3 && B.length >= 3 && !p.sante.coeur) {
      const m = L => L.reduce((t, x) => t + x.v, 0) / L.length, g = Math.round((m(A) / m(B) - 1) * 100);
      if (g >= 3) o.push(['Tu progresses', 'À fréquence cardiaque égale, tu cours environ ' + g + ' % plus vite que les semaines précédentes.']);
      else if (g <= -5) o.push(['Signe de fatigue possible', 'À fréquence cardiaque égale, tu cours plus lentement que d\'habitude. Chaleur, terrain et sommeil comptent aussi : reste facile quelques jours.']);
      else o.push(['Forme stable', 'Ton allure à fréquence cardiaque égale ne bouge pas beaucoup. La régularité paiera.']);
    }
    const ez = run.filter(l => sessions.some(s => s.id === l.sid && s.type === 'easy')).slice(0, 5);
    if (ez.length >= 3 && ez.filter(l => effort(p, l, logs) >= 7).length >= 2) o.push(['Ralentis tes footings', 'Plusieurs sorties faciles étaient trop intenses. Tu dois pouvoir parler sans effort.']);
    const w = load(logs, today, 7), first = run[run.length - 1].date, av = diff(first, today) >= 28 ? load(logs, today, 28) / 4 : 0;
    if (av > 8 && w > av * 1.45) o.push(['Charge en forte hausse', 'Tes 7 derniers jours dépassent nettement ta moyenne du mois. Prends un jour de repos de plus.']);
    const rate = sessions.filter(s => s.type !== 'force' && s.date < today && diff(s.date, today) <= 10 && !logs.some(l => l.sid === s.id));
    if (rate.length >= 3) o.push(['Reprends en douceur', rate.length + ' séances manquées en 10 jours. Ne les rattrape pas : reprends par un footing facile.']);
    if (race && j > 14) { const lg = Math.max(...run.filter(l => diff(l.date, today) <= 42).map(l => l.km), 0), nx = sessions.find(s => s.type === 'long' && s.date >= today); if (lg && lg < race.km * 0.6 && nx) o.push(['Priorité à la sortie longue', 'Ta plus longue sortie récente fait ' + num(lg) + ' km. La prochaine, prévue à ' + num(nx.km) + ' km, est la séance à ne pas manquer.']); }
    return o.slice(0, 4).map(([t, d]) => ({ t, d }));
  }
  function adapt(p, sessions, logs, log) {
    const estime = !log.rpe; log = { ...log, rpe: effort(p, log, logs) };
    const s = sessions.find(x => x.id === log.sid), props = [], notes = [];
    if (log.alerte) return { stop: true, titre: 'Arrête-toi et demande un avis médical', notes: [], props: [] };
    const pace = log.km > 0 ? log.min * 60 / (log.km + (log.dplus || 0) / 100) : 0;
    const a = paces(p);
    let titre = 'Séance enregistrée';
    if (s && s.km) {
      const r = log.km / s.km;
      titre = r < 0.75 ? 'Plus court que prévu' : r > 1.25 ? 'Plus long que prévu' : 'Distance conforme au plan';
      if (r > 1.25) notes.push('Tu as couru ' + num(log.km - s.km) + ' km de plus que prévu. La régularité compte plus que les bonus.');
      if (s.type === 'easy' || s.type === 'long') {
        if (a && pace && pace < a.facile[0] * 0.96) { titre = 'Trop rapide pour une séance facile'; notes.push('Allure équivalente sur plat : ' + fmtPace(pace) + ' /km. Vise ' + fmtPace(a.facile[0]) + ' à ' + fmtPace(a.facile[1]) + '.'); }
        else if (log.rpe >= 7) { titre = 'Effort trop élevé pour une séance facile'; notes.push('Une sortie facile se situe entre 2 et 4 sur 10.'); }
      }
      if (s.type === 'q' && log.rpe > 0 && log.rpe <= 8 && r >= 0.85) titre = 'Séance clé réussie';
    }
    const next = sessions.filter(x => x.date > log.date && x.id !== log.sid && !logs.some(l => l.sid && l.sid === x.id)), soon = next.filter(x => diff(log.date, x.date) <= 7);
    const raceIn = next.find(x => x.type === 'race');
    const cutKm = (x, f) => { const km = Math.max(3, half(x.km * f)), k = km / x.km; return { id: x.id, km, min: Math.round(x.min * k), dplus: x.dplus ? Math.round(x.dplus * k / 10) * 10 : 0, steps: (x.steps || []).length === 1 ? [{ ...x.steps[0], s: Math.round(x.steps[0].s * k) }] : x.steps }; };
    const toEasy = x => { const km = Math.min(x.km, 6), min = Math.round(km * easySec(p) / 60); return { id: x.id, type: 'easy', titre: 'Footing très facile', desc: 'Seulement sans douleur.', km, min, dplus: 0, steps: [st('Course facile', min, 1, 'Tu peux parler')] }; };
    if (log.douleur >= 4) {
      const hard = soon.filter(x => x.type === 'q' || x.type === 'long' || (x.type === 'force' && x.bloc === 'A'));
      const grave = log.douleur >= 7;
      if (hard.length || grave) props.push({ titre: grave ? 'Repos de course pendant 7 jours' : 'Retirer les séances dures pendant 7 jours', pourquoi: 'Douleur notée ' + log.douleur + ' sur 10. ' + (grave ? 'Consulte avant de reprendre.' : "Consulte si elle persiste plus de quelques jours ou modifie ta foulée."),
        ch: grave ? soon.filter(x => x.type !== 'race').map(x => ({ id: x.id, off: true })) : hard.map(x => x.type === 'force' ? { id: x.id, off: true } : toEasy(x)) });
      if (raceIn && diff(log.date, raceIn.date) <= 7) notes.push('Ta course est dans moins de 7 jours. Ne la prends pas avec une douleur qui change ta foulée.');
      return { titre: 'Douleur signalée', notes, props };
    }
    const e = next.find(x => x.type === 'easy' && x.km > 3), court = log.sommeil && log.sommeil < 6;
    if (e && (log.rpe >= 9 || (log.rpe >= 8 && court) || (s && (s.type === 'easy') && log.rpe >= 7)))
      props.push({ titre: 'Alléger ton prochain footing', pourquoi: (estime ? "D'après ton cœur, effort d'environ " : 'Effort ') + log.rpe + ' sur 10' + (court ? ' et nuit courte' : '') + ' : ton corps a besoin de récupérer.', avant: e.km, apres: cutKm(e, 0.75).km, date: e.date, ch: [cutKm(e, 0.75)] });
    const first = logs.reduce((m, l) => l.date < m ? l.date : m, log.date), old = diff(first, log.date) >= 21;
    const w7 = load(logs, log.date, 7), av = old ? load(logs, log.date, 28) / 4 : (p.km || 0);
    if (av > 8 && w7 > av * 1.45) {
      const l = next.find(x => x.type === 'long');
      if (l) props.push({ titre: 'Raccourcir ta prochaine sortie longue', pourquoi: 'Ta charge des 7 derniers jours (' + num(w7) + ' km-effort) dépasse nettement ton habitude (' + num(av) + ').', avant: l.km, apres: cutKm(l, 0.85).km, date: l.date, ch: [cutKm(l, 0.85)] });
    }
    const qs = logs.filter(l => sessions.find(x => x.id === l.sid && x.type === 'q')).sort((x, y) => x.date < y.date ? 1 : -1).slice(0, 3);
    if (!props.length && qs.length === 3 && qs[0].id === log.id && qs.every(l => l.rpe > 0 && l.rpe <= 7 && !(l.douleur >= 3)) && raceIn && diff(log.date, raceIn.date) > 21 && e) {
      const km = half(e.km * 1.1); if (km > e.km) props.push({ titre: 'Allonger légèrement ton prochain footing', pourquoi: 'Trois séances clés réussies de suite, sans douleur.', avant: e.km, apres: km, date: e.date, ch: [cutKm(e, 1.1)] });
    }
    if (!notes.length && !props.length) notes.push('Rien à changer : garde la suite du plan.');
    return { titre, notes, props };
  }
  const apply = (sessions, ch) => sessions.map(s => { const c = ch.find(x => x.id === s.id); return c ? { ...s, ...c, modif: true } : s; }).filter(s => !s.off);
  // Déplacer une séance : refuse si deux séances dures se rapprochent trop.
  function move(p, sessions, id, date) {
    const s = sessions.find(x => x.id === id), hard = x => x.type === 'q' || x.type === 'long' || x.type === 'race';
    if (!s) return 'Séance introuvable.';
    const race = sessions.find(x => x.type === 'race');
    if (race && date >= race.date) return 'Choisis une date avant la course.';
    const need = p.age >= 50 || p.niveau === 'deb' ? 3 : 2;
    if (hard(s) && race && diff(date, race.date) <= 4) return "Pas de séance dure dans les 4 jours avant la course.";
    if (s.type === 'force' && race && diff(date, race.date) <= 6) return 'Pas de renforcement dans les 6 jours avant la course.';
    if (hard(s) && sessions.some(x => x.id !== id && hard(x) && Math.abs(diff(x.date, date)) < need)) return 'Trop proche d\'une autre séance dure : laisse au moins ' + need * 24 + ' h.';
    if (s.type !== 'force' && sessions.some(x => x.id !== id && x.type !== 'force' && x.date === date)) return 'Il y a déjà une course ce jour-là.';
    return null;
  }

  // Réorganise la semaine quand la prochaine course tombe un autre jour. Rien n'est rattrapé.
  function reporter(p, sessions, faits, today, date) {
    const race = sessions.find(x => x.type === 'race'), hard = x => x.type === 'q' || x.type === 'long' || x.type === 'race', j = s => new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(s + 'T12:00:00Z'));
    if (date <= today) return { err: 'Choisis une date à venir.' };
    if (diff(today, date) > 7) return { err: "Au-delà de 7 jours d'arrêt, mets à jour ton profil pour recalculer ton plan." };
    if (race && diff(date, race.date) < 3) return { err: 'Ta course est trop proche : garde le programme prévu.' };
    const libre = x => !faits.includes(x.id) && x.type !== 'race', txt = []; let S = [...sessions];
    const out = S.filter(x => x.type !== 'force' && libre(x) && x.date >= today && x.date < date);
    S = S.filter(x => !out.includes(x));
    if (!S.some(x => x.type !== 'force' && x.date === date)) {
      const next = S.filter(x => x.type === 'easy' && x.date > date && diff(date, x.date) <= 4)[0], src = out.find(x => !hard(x)) || out[0] || next;
      if (src) {
        const near = S.some(x => hard(x) && Math.abs(diff(date, x.date)) === 1), max = near ? 5 : 14;
        S = S.filter(x => x !== src);
        const km = Math.min(max, src.type === 'easy' ? src.km : Math.min(src.km, 8)), min = Math.max(15, Math.round(km * easySec(p) / 60 / 5) * 5);
        const same = src.type === 'easy' && km === src.km;
        S.push(same ? { ...src, id: date + '-easy', date, titre: 'Footing facile', modif: true } : { id: date + '-easy', date, type: 'easy', titre: 'Footing facile', desc: 'Reste vraiment facile.', km, min, dplus: 0, steps: [st('Course facile', min, 1, 'Tu peux parler sans effort')], modif: true });
        txt.push('Footing facile de ' + num(km) + ' km ' + j(date) + '.');
        const lend = S.find(x => x.type === 'easy' && libre(x) && x.date === addD(date, 1));
        if (lend) { S = S.filter(x => x !== lend); txt.push('Footing du ' + j(lend.date) + ' retiré, pour ne pas enchaîner deux courses.'); }
      }
    } else txt.push('Ta course prévue ' + j(date) + ' ne change pas.');
    for (const x of out.filter(hard)) txt.push('« ' + x.titre + ' » du ' + j(x.date) + ' : annulée, sans rattrapage.');
    const f = S.find(x => x.type === 'force' && libre(x) && x.date === date);
    if (f) {
      const d = addD(date, 1), ok = !S.some(x => x.date === d) && !S.some(x => hard(x) && x.date === addD(d, 1)) && !(race && diff(d, race.date) <= 6);
      S = S.filter(x => x !== f);
      if (ok) { S.push({ ...f, id: d + '-force', date: d, modif: true }); txt.push('Renforcement déplacé au ' + j(d) + '.'); } else txt.push('Renforcement du ' + j(date) + ' retiré.');
    }
    S.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
    return { sessions: S, txt };
  }

  // ---------- Trace GPS ----------
  const hav = (a, b) => { const R = 6371000, r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lon - a.lon) * r / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
  function track(pts) {
    let m = 0, mov = 0, up = 0, ref = null, hs = 0, hn = 0, hmax = 0; const splits = []; let k = 1, t0 = 0;
    for (let i = 0; i < pts.length; i++) {
      const b = pts[i];
      if (b.hr) { hs += b.hr; hn++; hmax = Math.max(hmax, b.hr); }
      if (Number.isFinite(b.ele)) { if (ref === null) ref = b.ele; else if (b.ele - ref >= 4) { up += b.ele - ref; ref = b.ele; } else if (b.ele < ref) ref = b.ele; }
      if (!i || b.brk) continue;
      const a = pts[i - 1], d = hav(a, b), dt = (b.t - a.t) / 1000;
      if (dt > 0 && d / dt > 9) continue; // saut GPS
      const m0 = m, mv0 = mov; m += d;
      if (dt > 0 && (dt <= 30 || d / dt > 0.5) && d / dt > 0.3) mov += dt;
      while (m >= k * 1000) { const f = d ? (k * 1000 - m0) / d : 1, t = mv0 + (mov - mv0) * f; splits.push(Math.round(t - t0)); t0 = t; k++; }
    }
    const tot = pts.length > 1 ? (pts[pts.length - 1].t - pts[0].t) / 1000 : 0;
    return { km: m / 1000, sec: mov || tot, total: tot, dplus: Math.round(up), fc: hn ? Math.round(hs / hn) : 0, fcmax: hmax, splits };
  }

  // ---------- Santé (texte copié par un raccourci iPhone, du plus récent au plus ancien) ----------
  function lireSante(txt) {
    const o = { repos: [], vfc: [], vo2: [], poids: [] }, lim = { repos: [28, 120], vfc: [5, 250], vo2: [10, 90], poids: [30, 250] }; let k = null;
    for (const l of String(txt).split(/\r?\n/)) {
      const t = l.toLowerCase(), n = t.match(/^\s*(\d+(?:[.,]\d+)?)/);
      if (!n) { k = /repos/.test(t) ? 'repos' : /vfc|variabilit/.test(t) ? 'vfc' : /vo2|cardio/.test(t) ? 'vo2' : /poids|masse/.test(t) ? 'poids' : t.trim() ? null : k; continue; }
      if (!k) continue;
      const v = parseFloat(n[1].replace(',', '.'));
      if (v >= lim[k][0] && v <= lim[k][1] && o[k].length < 60) o[k].push(Math.round(v * 10) / 10);
    }
    return o.repos.length + o.vfc.length + o.vo2.length + o.poids.length ? o : null;
  }
  const med = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  function forme(d) {
    const r = { repos: d.repos[0], base: null, signes: [], assez: false };
    if (d.repos.length >= 6) { r.assez = true; r.base = Math.round(med(d.repos.slice(1))); if (d.repos[0] - r.base >= 7) r.signes.push('Cœur au repos à ' + num(d.repos[0]) + ' bpm, contre ' + r.base + " d'habitude."); }
    if (d.vfc.length >= 10) { r.assez = true; const rec = med(d.vfc.slice(0, 3)), b = med(d.vfc.slice(3)); r.vfc = Math.round(rec); r.vfcBase = Math.round(b); if (rec < b * 0.7) r.signes.push('Variabilité cardiaque nettement plus basse que ton habitude.'); }
    r.titre = !r.assez ? 'Pas encore assez de mesures' : r.signes.length ? 'Récupération incomplète' : 'Rien d\'inhabituel';
    return r;
  }
  function alleger(p, sessions, today) { // prochaine séance dure dans les 2 jours
    const s = sessions.find(x => (x.type === 'q' || x.type === 'long') && x.date >= today && diff(today, x.date) <= 2);
    if (!s) return null; const km = Math.min(half(s.km * 0.7), 8), min = Math.round(km * easySec(p) / 60);
    return { s, km, ch: [{ id: s.id, type: 'easy', titre: 'Footing très facile', desc: 'Allégé pour récupérer.', km, min, dplus: 0, steps: [st('Course facile', min, 1, 'Tu peux parler')] }] };
  }

  // ---------- Météo ----------
  function advise(w) { // {t, at, vent, pluie, code, gel}
    const r = [];
    if (w.code >= 95) r.push([3, 'Orage annoncé', "Ne cours pas dehors. Déplace la séance ou choisis un tapis."]);
    if (w.gel || [56, 57, 66, 67].includes(w.code)) r.push([3, 'Risque de verglas', 'Attends que le sol dégèle, ou cours en intérieur.']);
    if (w.at >= 34) r.push([3, 'Chaleur dangereuse', 'Reporte la séance, ou fais-la très tôt et en intérieur.']);
    else if (w.at >= 25) r.push([2, 'Il fait chaud', "Oublie l'allure et cours à l'effort. Ralentis, bois, cherche l'ombre."]);
    if (w.at <= -10) r.push([2, 'Froid intense', "Couvre mains, tête et bouche. Raccourcis si l'air te gêne."]);
    if (w.vent >= 60) r.push([3, 'Vent violent', 'Évite la forêt et les crêtes. Reporte si possible.']);
    else if (w.vent >= 30) r.push([1, 'Vent soutenu', "Cours à l'effort, pas à l'allure. Pars face au vent."]);
    if (w.pluie >= 2) r.push([1, 'Pluie marquée', "Veste légère et appuis prudents. L'allure compte moins."]);
    if ([71, 73, 75, 77, 85, 86].includes(w.code)) r.push([2, 'Neige', "Petits pas, chaussures crantées, allure très facile."]);
    r.sort((a, b) => b[0] - a[0]);
    return r[0] ? { n: r[0][0], titre: r[0][1], txt: r[0][2] } : { n: 0, titre: 'Bonnes conditions', txt: 'Rien à modifier.' };
  }
  function bestHour(h, date, fromHour, jour) { // réponse horaire Open-Meteo
    const c = [];
    h.time.forEach((t, i) => {
      if (t.slice(0, 10) !== date) return; const hr = +t.slice(11, 13); if (hr < Math.max(7, fromHour || 0) || hr > 20) return;
      let wet = 0; for (let j = Math.max(0, i - 12); j <= i; j++) wet += h.precipitation[j] || 0;
      const w = { h: hr, t: h.temperature_2m[i], at: h.apparent_temperature[i], vent: h.wind_speed_10m[i], pluie: h.precipitation[i], code: h.weather_code[i], gel: h.temperature_2m[i] <= 0.5 && wet > 0.1 };
      const a = advise(w); c.push({ ...w, a, score: a.n * 100 + Math.abs(w.at - 11) + (w.pluie || 0) * 8 + w.vent / 4 + (hr < 8 || hr > 18 ? 4 : 0) + (jour && (hr < jour[0] - 0.3 || hr + 1 > jour[1] + 0.3) ? 12 : 0) });
    });
    return c.sort((x, y) => x.score - y.score)[0] || null;
  }

  const fmtPace = s => { s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const fmtTime = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return h ? h + ' h ' + String(m).padStart(2, '0') : m + ' min'; };
  const num = x => String(Math.round(x * 10) / 10).replace('.', ',');
  return { addD, dow, diff, plan, paces, predict, gate, layout, adapt, conseils, effort, apply, move, reporter, lireSante, forme, alleger, track, advise, bestHour, fmtPace, fmtTime, num, imc, load, RUN, hav };
})();
if (typeof module !== 'undefined') module.exports = Engine;
