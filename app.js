{
const E = Engine, $ = s => document.querySelector(s), KEY = 'coach-course-v1';
const h = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fd = (s, o) => new Intl.DateTimeFormat('fr-FR', o || { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(s + 'T12:00:00'));
const cap = s => s[0].toUpperCase() + s.slice(1), J = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const vide = () => ({ v: 1, p: null, race: null, sessions: [], weeks: [], warn: [], logs: [], renfo: [], lieu: null, meteoMan: null, voix: true, stop: false, sauve: null, sante: null, auto: true, shoes: [], but: 0, check: {}, fond: false });
let majPrete = false;
let S = vide(), ui = { v: 'home', sem: 0 }, meteo = null, run = null, tmpTrace = null, storeOK = true;
// Deux copies sur le téléphone : localStorage (rapide) et IndexedDB (écrite sur le disque aussitôt). La plus récente gagne au démarrage.
const base = new Promise(ok => { try { const r = indexedDB.open(KEY, 1); r.onupgradeneeded = () => r.result.createObjectStore('etat'); r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => ok(null); } catch { ok(null); } });
const dbLit = async () => { const d = await base; if (!d) return null; return new Promise(ok => { try { const q = d.transaction('etat').objectStore('etat').get('S'); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch { ok(null); } }); };
const dbEcrit = async v => { const d = await base; if (!d) return false; return new Promise(ok => { try { const t = d.transaction('etat', 'readwrite', { durability: 'strict' }); v ? t.objectStore('etat').put(v, 'S') : t.objectStore('etat').clear(); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch { ok(false); } }); };
const lsLit = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
// Cartes de parcours : images réduites, gardées à part dans IndexedDB.
const IMG = {}, imgOK = x => typeof x === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x);
const imgEcrit = async (id, v) => { if (v) IMG[id] = v; else delete IMG[id]; const d = await base; if (!d) return false; return new Promise(ok => { try { const t = d.transaction('etat', 'readwrite', { durability: 'strict' }), o = t.objectStore('etat'); v ? o.put(v, 'carte-' + id) : o.delete('carte-' + id); t.oncomplete = () => ok(true); t.onerror = t.onabort = () => ok(false); } catch { ok(false); } }); };
const imgLit = async () => { const d = await base; if (!d) return; await new Promise(ok => { try { const q = d.transaction('etat').objectStore('etat').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return ok(); if (String(c.key).startsWith('carte-') && imgOK(c.value)) IMG[String(c.key).slice(6)] = c.value; c.continue(); }; q.onerror = () => ok(); } catch { ok(); } }); };
async function imgReduit(file) {
  const u = URL.createObjectURL(file);
  try { const i = await new Promise((ok, no) => { const x = new Image(); x.onload = () => ok(x); x.onerror = no; x.src = u; }), k = Math.min(1, 800 / i.naturalWidth), tel = i.naturalHeight / i.naturalWidth > 1.9, y = tel ? i.naturalHeight * 0.05 : 0, hh = i.naturalHeight - y, c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(Math.min(hh * k, 2400)); c.getContext('2d').drawImage(i, 0, y, i.naturalWidth, c.height / k, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72); } finally { URL.revokeObjectURL(u); }
}
let garde = null;
const save = () => {
  S.t = Date.now(); const txt = JSON.stringify(S); let a = false; try { localStorage.setItem(KEY, txt); a = localStorage.getItem(KEY) === txt; } catch {}
  storeOK = a; garde = dbEcrit(JSON.parse(txt)).then(b => { storeOK = a || b; if (!storeOK) toast("Impossible d'enregistrer sur cet appareil."); return b; }); return garde;
};
const valide = x => x && x.v === 1 && x.p;
const enIcone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches, surIphone = /iPhone|iPad/.test(navigator.userAgent);
let tt; const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3500); };
const formeMode = () => S.race?.type === 'forme';
const go = (v, o = {}) => { if (majPrete && !run && !gd && v !== 'noter') return location.reload(); ui = { ...ui, ...o, v }; draw(); scrollTo(0, 0); };
const isRun = s => s.type !== 'force', done = s => s.type === 'force' ? S.renfo.includes(s.id) : S.logs.find(l => l.sid === s.id);
const kmT = s => s.type === 'force' ? s.min + ' min' : E.num(s.km) + ' km';
const steps = s => { const out = []; for (const x of s.steps || []) out.push(x); return out; };
const prof = s => { const t = steps(s).reduce((a, x) => a + x.s, 0); return t && steps(s).length > 1 ? `<div class="prof" role="img" aria-label="Profil de la séance : ${steps(s).filter(x => x.z === 3).length} efforts">${steps(s).map(x => `<i class="z${x.z}" style="flex:${x.s} 0 2px"></i>`).join('')}</div>` : ''; };
const rebuild = garde => { const r = E.plan(S.p, S.race, today()); if (formeMode() && S.reprise) r.sessions = r.sessions.filter(s => s.date >= S.reprise && !(s.type === 'q' && s.date < E.addD(S.reprise, 7)) && !(s.type === 'long' && s.date < E.addD(S.reprise, 3))); const past = S.sessions.filter(s => s.date < today() || (s.date === today() && done(s))); const ids = new Set(past.filter(isRun).map(s => s.date)); const lim = E.addD(today(), 7), pro = garde ? S.sessions.filter(s => s.type !== 'race' && s.date <= lim && !past.includes(s)).map(s => s.modif ? s : r.sessions.find(x => x.id === s.id) || s) : [];
  const neuf = r.sessions.filter(s => !(garde && s.date <= lim && s.type !== 'race') && !(isRun(s) && ids.has(s.date)) && !past.some(x => x.id === s.id));
  S.sessions = [...past.filter(s => s.type !== 'race'), ...pro, ...neuf].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
  const d1 = r.weeks[0]?.mon || '9'; S.weeks = [...S.weeks.filter(w => w.mon < d1), ...r.weeks]; S.warn = r.warn; ui.sem = 0; save(); };
const weeksOf = () => { const m = {}; for (const s of S.sessions) { const k = E.addD(s.date, -E.dow(s.date)); (m[k] ||= []).push(s); } return Object.keys(m).sort().map(k => ({ mon: k, s: m[k], phase: (S.weeks.find(w => w.mon === k) || {}).phase || 'Mise en route' })); };

// ---------- Vues ----------
const V = {};
V.accueil = () => `<div class="hero" style="padding:28px 20px"><h1 style="font-size:40px">Ton plan, ta course, ton rythme.</h1><p class="mut" style="font-size:17px">Un plan qui s'adapte à toi, à tes séances et à la météo. Gratuit, sans compte.</p>
<div class="prof" aria-hidden="true">${[8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 5].map((f, i) => `<i class="${i && i < 13 && i % 2 ? 'z3' : ''}" style="flex:${f}"></i>`).join('')}</div>
<button class="btn" data-a="debut">Créer mon plan</button></div>
<div class="card"><h2>Avant de commencer</h2><ul><li>Tes données restent sur ce téléphone.</li><li>L'application donne des repères d'entraînement. Elle ne remplace pas un médecin.</li><li>Tu gardes toujours le dernier mot sur ton plan.</li></ul></div>
${surIphone && !enIcone() ? `<div class="warn">Tu es dans le navigateur, pas dans l'application installée. Les deux ne partagent pas leurs données. Si tu as déjà créé ton plan, ouvre l'icône Coach de ton écran d'accueil.</div>` : ''}<button class="lien" data-a="restaurer">J'ai déjà une sauvegarde</button>`;

const BK = KEY + '-brouillon', oubliBrouillon = () => { try { localStorage.removeItem(BK); } catch {} };
function brouillon() { // remet ce qui était déjà saisi si l'application a été fermée
  const f = $('form[data-f=profil]'); if (!f || S.p) return; let d; try { d = JSON.parse(localStorage.getItem(BK)); } catch {} if (!d || Date.now() - d.at > 864e5) return;
  for (const e of f.elements) if (e.name) { if (/radio|checkbox/.test(e.type)) e.checked = d.v.some(([k, v]) => k === e.name && v === e.value); else { const x = d.v.find(([k]) => k === e.name); if (x) e.value = x[1]; } }
}
document.addEventListener('input', e => { const f = e.target.closest?.('form[data-f=profil]'); if (f && !S.p) try { localStorage.setItem(BK, JSON.stringify({ at: Date.now(), v: [...new FormData(f)] })); } catch {} });
const F = (n, l, v, a = '') => `<label class="f">${l}<input name="${n}" id="f-${n}" value="${h(v ?? '')}" ${a}></label>`;
const pick = (n, type, list, on) => `<div class="pick">${list.map(([v, l]) => `<label><input type="${type}" name="${n}" value="${v}" ${on(v) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`;
V.profil = () => {
  const p = S.p || { niveau: 'reg', jours: [1, 3, 5, 6], sante: {}, regime: [] }, r = S.race || { type: 'route' }, s = p.sante, ref = p.ref || {};
  const t = ref.sec || 0;
  return `<h1>${S.p ? 'Ton profil' : 'Faisons connaissance'}</h1>
<form data-f="profil">
<div class="card"><h2>Ta course</h2>
${pick('type', 'radio', [['route', 'Route'], ['trail', 'Trail'], ['forme', 'Sans course']], v => v === r.type)}
<p class="mut">« Sans course » : un plan pour garder la forme. Laisse alors la date et la distance vides.</p>
${F('nom', 'Nom de la course (facultatif)', r.nom, 'maxlength="60" autocomplete="off"')}
<div class="g2">${F('date', 'Date', r.type === 'forme' ? '' : r.date, `type="date" min="${E.addD(today(), 1)}"`)}${F('rkm', 'Distance (km)', r.type === 'forme' ? '' : r.km, 'type="number" inputmode="decimal" step="0.1" min="3" max="100"')}</div>
${F('dplus', 'Dénivelé positif en mètres (trail)', r.dplus || '', 'type="number" inputmode="numeric" min="0" max="8000"')}</div>
<div class="card"><h2>Toi</h2>
<div class="g3">${F('age', 'Âge', p.age, 'type="number" inputmode="numeric" min="10" max="99" required')}${F('poids', 'Poids (kg)', p.poids, 'type="number" inputmode="decimal" step="0.1" min="30" max="250" required')}${F('taille', 'Taille (cm)', p.taille, 'type="number" inputmode="numeric" min="120" max="230" required')}</div>
<fieldset><legend>Niveau de pratique</legend>${pick('niveau', 'radio', [['deb', 'Débutant'], ['reg', 'Régulier'], ['conf', 'Confirmé']], v => v === p.niveau)}</fieldset>
<div class="g2">${F('km', 'Km par semaine en ce moment', p.km, 'type="number" inputmode="decimal" min="0" max="200" required')}${F('longest', 'Plus longue sortie récente (km)', p.longest, 'type="number" inputmode="decimal" step="0.1" min="0" max="100" required')}</div>
<fieldset><legend>Jours où tu peux courir</legend>${pick('jours', 'checkbox', J.map((l, i) => [i, l]), v => p.jours.includes(+v))}</fieldset></div>
<div class="card"><h2>Un chrono récent</h2><p class="mut">Facultatif. Il sert à calculer tes allures et ton temps probable.</p>
<div class="g2">${F('refkm', 'Distance (km)', ref.km, 'type="number" inputmode="decimal" step="0.1" min="1" max="100"')}${F('refh', 'Heures', t ? Math.floor(t / 3600) : '', 'type="number" inputmode="numeric" min="0" max="20"')}${F('refm', 'Minutes', t ? Math.floor(t % 3600 / 60) : '', 'type="number" inputmode="numeric" min="0" max="59"')}${F('refs', 'Secondes', t ? Math.round(t % 60) : '', 'type="number" inputmode="numeric" min="0" max="59"')}</div></div>
<div class="card"><h2>Santé</h2><p class="mut">Coche ce qui te concerne.</p>
${pick('sante', 'checkbox', [['coeur', 'Cœur ou tension'], ['diabete', 'Diabète'], ['asthme', 'Asthme'], ['blessure', 'Blessure récente'], ['grossesse', 'Grossesse']], v => s[v])}
<label class="check"><input type="checkbox" name="avis" ${p.avis ? 'checked' : ''}><span>J'ai un avis médical favorable pour courir (demandé pour le cœur, la tension et le diabète).</span></label></div>
<div class="card"><h2>Alimentation</h2>${pick('regime', 'checkbox', [['v', 'Végétarien'], ['g', 'Sans gluten'], ['l', 'Sans lactose']], v => (p.regime || []).includes(v))}</div>
<label class="check"><input type="checkbox" name="accord" required ${S.p ? 'checked' : ''}><span>J'accepte que ces informations, dont mes données de santé, soient enregistrées sur ce téléphone. Je peux les effacer à tout moment.</span></label>
<button class="btn">${S.p ? 'Mettre à jour mon plan' : 'Créer mon plan'}</button></form>
${S.p ? `<div class="card"><h2>Réglages et sauvegarde</h2><label class="check"><input type="checkbox" data-c="voix" ${S.voix ? 'checked' : ''}><span>Consignes vocales pendant les séances</span></label>
<label class="check"><input type="checkbox" data-c="auto" ${S.auto ? 'checked' : ''}><span>Adapter mon plan automatiquement, sans me demander</span></label>
<p class="mut">${S.t ? 'Enregistré sur ce téléphone le ' + new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(S.t)) + '. ' : ''}${S.sauve ? 'Dernière sauvegarde : ' + fd(S.sauve) + '.' : 'Aucune sauvegarde pour le moment.'} Si tu perds ton téléphone sans sauvegarde, ton historique est perdu.</p>
<p class="mut" id="hl">${TXTHL()}</p>
<div class="g2"><button class="btn alt" data-a="sauver">Sauvegarder</button><button class="btn alt" data-a="restaurer">Restaurer</button></div>
<button class="btn alt" data-a="agenda">Ajouter le plan à mon calendrier, avec rappels</button>
<button class="lien" data-a="effacer" style="color:light-dark(#B3261E,#FFB4AB)">${ui.eff ? 'Appuie encore pour tout effacer' : 'Effacer toutes mes données'}</button></div>` : ''}`;
};

function extraMeteo(date, hr) {
  const o = [], D = meteo.d.daily, i = D?.time?.indexOf(date) ?? -1, H = x => +x.slice(11, 13) + +x.slice(14, 16) / 60;
  if (i >= 0) { const l = H(D.sunrise[i]), c = H(D.sunset[i]); o.push((hr < l - 0.3 || hr + 1 > c + 0.3) ? 'Il fera sombre : frontale et vêtements clairs.' : `Jour de ${D.sunrise[i].slice(11, 16)} à ${D.sunset[i].slice(11, 16)}.`); }
  const A = meteo.air, k = A ? A.time.indexOf(date + 'T' + String(hr).padStart(2, '0') + ':00') : -1;
  if (k >= 0) { const a = Plus.air(A.european_aqi[k]); if (a) o.push(`Air ${a[1]}.` + (a[0] >= 2 ? ' Déplace la séance rapide, ou cours en intérieur.' : a[0] === 1 && S.p.sante.asthme ? ' Avec ton asthme, reste facile et garde ton traitement.' : '')); if (Math.max(A.grass_pollen?.[k] || 0, A.birch_pollen?.[k] || 0) >= 30) o.push('Pollens élevés.'); }
  return o.length ? `<p>${o.join(' ')}</p>` : '';
}
function carteMeteo(date) {
  const j = E.diff(today(), date), man = S.meteoMan && S.meteoMan.d === date ? S.meteoMan : null;
  if (j < 0 || j > 6) return '';
  let c = '';
  if (man) { const a = E.advise(man); c = `<h2>${a.titre}</h2><p>${a.txt}</p><button class="lien" data-a="meteoRaz">Changer</button>`; }
  else if (meteo && meteo.d) { const dj = meteo.d.daily, ij = dj?.time?.indexOf(date) ?? -1, hj = x => +x.slice(11, 13) + +x.slice(14, 16) / 60, b = E.bestHour(meteo.d.hourly, date, j === 0 ? new Date().getHours() : 0, ij >= 0 ? [hj(dj.sunrise[ij]), hj(dj.sunset[ij])] : null); c = b ? `<div class="row" style="align-items:flex-start;justify-content:flex-start;gap:16px"><div class="num" style="font-size:38px;white-space:nowrap">${Math.round(b.t)} °C</div><div><h2>${b.a.n >= 3 ? b.a.titre : 'Meilleur créneau : ' + b.h + ' h'}</h2><p class="mut">${b.a.n && b.a.n < 3 ? b.a.titre + '. ' : ''}${b.a.txt} Ressenti ${Math.round(b.at)} °C, vent ${Math.round(b.vent)} km/h.</p></div></div>` : '<p class="mut">Il est tard : regarde plutôt la météo de demain.</p>'; if (b) c += extraMeteo(date, b.h); c += `<p class="mut" style="font-size:13px">${h(S.lieu?.nom || 'Ta position')}. ${meteo.vieux && Date.now() - meteo.at > 18e5 ? 'Prévision du ' + new Intl.DateTimeFormat('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(meteo.at)) + ' (pas de réseau depuis). ' : ''}Données <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>${meteo.air ? ' et CAMS (air)' : ''}. <button class="lien" style="font-size:13px;min-height:32px" data-a="lieuX">Changer de lieu</button></p>`; }
  else if (S.lieu && !meteo?.err) c = `<h2>Météo</h2><p class="mut">Chargement pour ${h(S.lieu.nom)}…</p>`;
  else c = `<h2>Météo</h2>${meteo?.err ? `<p class="mut">${h(meteo.err)}</p>${S.lieu ? '<button class="btn alt" data-a="meteoRe">Réessayer</button>' : ''}` : ''}<button class="btn alt" data-a="geo">Utiliser ma position approximative</button><form data-f="ville" class="row" style="flex-direction:row"><input name="ville" id="f-ville" placeholder="Ou une ville" aria-label="Ville" required><button class="btn alt">OK</button></form><p class="mut">Ou indique ce que tu vois dehors :</p><div class="pick">${[['ok', 'Rien de spécial'], ['chaud', 'Chaleur'], ['gel', 'Verglas'], ['vent', 'Vent fort'], ['orage', 'Orage'], ['pluie', 'Pluie']].map(([k, l]) => `<button class="btn alt" style="flex:1 1 auto" data-a="meteoMan" data-v="${k}|${date}">${l}</button>`).join('')}</div>`;
  return `<div class="card">${c}</div>`;
}
const reduit = pts => { const k = Math.max(1, Math.ceil(pts.length / 300)); return pts.filter((_, i) => i % k === 0 || i === pts.length - 1).map(p => [+p.lat.toFixed(5), +p.lon.toFixed(5)]); };
function carte(t) {
  const c = Math.cos(t[0][0] * Math.PI / 180), X = t.map(p => p[1] * c), Y = t.map(p => -p[0]), x0 = Math.min(...X), y0 = Math.min(...Y), w = Math.max(...X) - x0, g = Math.max(...Y) - y0, k = 1 / Math.max(w / 300, g / 200, 1e-9), ox = 10 + (300 - w * k) / 2, oy = 10 + (200 - g * k) / 2;
  const P = t.map((_, i) => [(ox + (X[i] - x0) * k).toFixed(1), (oy + (Y[i] - y0) * k).toFixed(1)]), z = P[P.length - 1];
  return `<svg viewBox="0 0 320 220" width="100%" role="img" aria-label="Tracé GPS de la sortie"><polyline points="${P.map(p => p.join(',')).join(' ')}" fill="none" style="stroke:light-dark(#1B4DD8,#7F9EF8)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${P[0][0]}" cy="${P[0][1]}" r="7" fill="#2E8B6B"/><circle cx="${z[0]}" cy="${z[1]}" r="7" fill="#FF7A2F"/></svg>`;
}
function carteFond(t) {
  const m = Plus.tuiles(t, 320, 260), p = m.P.map(x => x.map(y => y.toFixed(1))), z = p[p.length - 1];
  return `<svg viewBox="0 0 320 260" width="100%" style="border-radius:14px;background:#E8E4DC" role="img" aria-label="Tracé GPS sur la carte">${m.T.map(x => `<image href="${x.u}" x="${x.x.toFixed(1)}" y="${x.y.toFixed(1)}" width="256.5" height="256.5"/>`).join('')}<polyline points="${p.map(x => x.join(',')).join(' ')}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><polyline points="${p.map(x => x.join(',')).join(' ')}" fill="none" stroke="#1B4DD8" stroke-width="4" stroke-linejoin="round"/><circle cx="${p[0][0]}" cy="${p[0][1]}" r="7" fill="#2E8B6B"/><circle cx="${z[0]}" cy="${z[1]}" r="7" fill="#FF7A2F"/></svg>`;
}
async function imagePartage(l) {
  await document.fonts?.ready; const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), T = (t, x, y, f, k = '#fff') => { g.font = f; g.fillStyle = k; g.fillText(t, x, y); };
  g.fillStyle = '#1B4DD8'; g.fillRect(0, 0, W, H); T(cap(fd(l.date)), 80, 130, '600 44px Barlow'); T(String(Math.round(l.km * 100) / 100).replace('.', ',') + ' km', 74, 330, '700 210px BC');
  [[duree(l.min * 60), 'durée'], [E.fmtPace(l.min * 60 / l.km), 'par km'], ...(l.dplus ? [[l.dplus + ' m', 'dénivelé']] : [])].forEach(([v, n], i) => { T(v, 80 + i * 320, 470, '700 92px BC'); T(n, 80 + i * 320, 520, '600 36px Barlow', '#DCE5FF'); });
  if (l.trace?.length > 1) { const P = carte(l.trace).match(/points="([^"]+)"/)[1].split(' ').map(p => p.split(',').map(Number)), k = 2.85; g.strokeStyle = '#FF8A45'; g.lineWidth = 14; g.lineJoin = g.lineCap = 'round'; g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](84 + x * k, 590 + y * k)); g.stroke(); }
  else for (let i = 0; i < 9; i++) { const o = i % 2; g.fillStyle = o ? '#FF8A45' : '#9DB6FA'; g.beginPath(); g.roundRect(80 + i * 103, o ? 640 : 960, 88, o ? 540 : 220, 18); g.fill(); }
  T('Coach de course', 80, 1285, '700 44px Barlow'); return new Promise(ok => c.toBlob(ok, 'image/png'));
}
const mini = l => { if (l.trace?.length > 1) { const m = carte(l.trace).match(/points="([^"]+)"/)[1]; return `<svg viewBox="0 0 320 220" width="58" height="44" style="flex:none;background:var(--bg);border-radius:10px" aria-hidden="true"><polyline points="${m}" fill="none" style="stroke:light-dark(#1B4DD8,#7F9EF8)" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/></svg>`; } return IMG[l.id] ? `<img src="${IMG[l.id]}" alt="" width="58" height="44" style="flex:none;object-fit:cover;border-radius:10px">` : ''; };
function parcours(l) {
  if (l.trace?.length > 1) return `<div class="card"><h2>Ton parcours</h2>${S.fond && navigator.onLine ? carteFond(l.trace) : carte(l.trace)}<p class="mut">Vert : départ. Orange : arrivée. ${S.fond ? 'Fond de carte © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">contributeurs OpenStreetMap</a>.' : 'Le tracé reste sur ton téléphone.'}</p><button class="lien" data-a="fond">${S.fond ? 'Masquer le fond de carte' : 'Afficher les rues'}</button>${S.fond ? '' : '<p class="mut">La zone de ton parcours sera alors demandée au serveur d\'OpenStreetMap.</p>'}</div>`;
  if (IMG[l.id]) return `<div class="card"><h2>Ton parcours</h2><img src="${IMG[l.id]}" alt="Carte du parcours" style="width:100%;border-radius:14px;display:block"><button class="lien" data-a="carte" data-v="${l.id}">Changer la carte</button></div>`;
  return `<div class="card"><h2>Ton parcours</h2><p class="mut">Dans Forme, ouvre la course, touche l'icône de carte en haut et fais une capture.</p><button class="btn alt" data-a="carte" data-v="${l.id}">Ajouter la carte</button></div>`;
}
function carteForme(plein) {
  const d = S.sante; if (!d) return `<div class="card"><h2>Ta forme avec Santé</h2><p class="mut">Suis ton cœur au repos et ta récupération avec les mesures de ton iPhone et de ta montre.</p><button class="btn alt" data-a="nav" data-v="sante">Connecter Santé</button></div>`;
  const f = E.forme(d), vieux = E.diff(d.date, today()), al = f.signes.length && !d.modif && vieux <= 1 && d.refus !== today() ? E.alleger(S.p, S.sessions.filter(s => !done(s)), today()) : null, c = d.repos.slice(0, 14).reverse(), mn = Math.min(...c) - 4, mx = Math.max(...c);
  const n = (v, l) => v ? `<div><div class="num" style="font-size:30px">${E.num(v)}</div><span class="mut">${l}</span></div>` : '';
  return `<div class="card"><h2>${f.titre}</h2>${f.signes.map(x => `<p>${h(x)}</p>`).join('')}<div class="g3">${n(d.repos[0], 'bpm au repos')}${n(d.vfc[0], 'ms, variabilité')}${n(d.vo2[0], 'VO2 max')}</div>
${c.length > 2 ? `<div class="bars" style="height:76px" role="img" aria-label="Fréquence cardiaque au repos, ${c.length} dernières mesures">${c.map((v, i) => `<div><s style="height:${(v - mn) / (mx - mn) * 100}%;${i === c.length - 1 ? 'background:var(--or)' : ''}"></s></div>`).join('')}</div><p class="mut">Cœur au repos, dernières mesures. Orange : la plus récente.</p>` : ''}
${!f.assez ? '<p class="mut">Il faut au moins 6 mesures de cœur au repos pour connaître ton habitude.</p>' : ''}<p class="mut">Importé ${vieux ? 'il y a ' + vieux + (vieux > 1 ? ' jours' : ' jour') : "aujourd'hui"}. Repère de forme, pas un avis médical.</p><button class="btn alt" data-a="nav" data-v="sante">Mettre à jour</button></div>
${d.modif?.rep === 'auto' ? `<div class="deep"><h2>Séance allégée automatiquement</h2><p>${h(d.modif.nom)} est devenue un footing très facile de ${E.num(d.modif.km)} km. En cas de fièvre ou de maladie, repose-toi.</p><button class="btn" style="background:#3A4A62" data-a="annule" data-v="forme">Annuler ce changement</button></div>` : ''}${al ? `<div class="deep"><h2>Alléger ta séance ${al.s.date === today() ? "d'aujourd'hui" : 'de ' + fd(al.s.date, { weekday: 'long' })}</h2><p>${h(al.s.titre)} deviendrait un footing très facile de ${E.num(al.km)} km. En cas de fièvre ou de maladie, repose-toi.</p><div class="g2"><button class="btn or" data-a="formeOui">Accepter</button><button class="btn" style="background:#3A4A62" data-a="formeNon">Garder mon plan</button></div></div>` : ''}`;
}
const ligne = s => { const d = done(s); return `<button class="li ${d ? 'fait' : ''}" data-a="seance" data-v="${s.id}"><span class="j">${J[E.dow(s.date)]} ${+s.date.slice(8)}</span><span class="dot ${s.type}"></span><span class="m"><b>${h(s.titre)}</b><span class="mut">${d ? '<span class="tag">Fait</span>' : s.date < today() ? 'Non fait' : h(s.desc) + (s.modif ? ' Modifié.' : '')}</span></span><span class="num">${s.type === 'race' ? E.num(s.km) + ' km' : kmT(s)}</span></button>`; };

V.home = () => {
  const t = today(), tod = S.sessions.filter(s => s.date === t), next = S.sessions.filter(s => s.date > t && !done(s)), main = tod.find(s => isRun(s) && !done(s)) || tod.find(s => !done(s)) || next[0], j = S.race && !formeMode() ? E.diff(t, S.race.date) : 99;
  const older = S.sessions.filter(s => isRun(s) && s.type !== 'race' && s.date < t && !done(s) && E.diff(s.date, t) <= 2);
  let o = `<div class="row" style="align-items:flex-end"><div><p class="mut">${cap(fd(t))}</p><h1>Aujourd'hui</h1></div>${S.race && !formeMode() && j >= 0 ? `<button class="lien" data-a="jour" style="text-align:right">${j === 0 ? "C'est le jour J" : (S.race.type === 'trail' ? 'Trail' : 'Course') + ' dans ' + j + (j > 1 ? ' jours' : ' jour')}</button>` : ''}</div>`;
  const cc = !run && lireCourse(); if (cc) o += `<div class="deep"><h2>Course interrompue</h2><p>${mmss(cc.acc / 1000)}${cc.pts.length > 1 ? ' et ' + E.num(E.track(cc.pts).km) + ' km' : ''} enregistrés avant la fermeture.</p><div class="g2"><button class="btn or" data-a="repriseCourse">Reprendre</button><button class="btn" style="background:#3A4A62" data-a="finirCourse">Terminer</button></div><button class="lien" style="color:#D5DDE7" data-a="oublieCourse">Effacer cette course</button></div>`;
  if (S.stop) return o + `<div class="deep"><h2>Plan en pause</h2><p>Tu as signalé une douleur dans la poitrine, un malaise ou un essoufflement anormal. Ne cours pas avant d'avoir vu un médecin. En cas de symptôme maintenant, appelle le 15 ou le 112.</p><button class="btn alt" data-a="reprise">J'ai un avis médical favorable</button></div>`;
  const g = S.p && E.gate(S.p); if (g) return o + `<div class="warn">${g.t}</div><button class="btn" data-a="nav" data-v="profil">Ouvrir mon profil</button>`;
  if (!main) return o + `<div class="card"><h2>${j < 0 ? 'Course passée, bravo !' : 'Rien au programme'}</h2><p class="mut">Récupère une à deux semaines, puis choisis une nouvelle course, ou garde la forme sans objectif.</p><button class="btn" data-a="nav" data-v="profil">Choisir une course</button><button class="btn alt" data-a="modeForme">Garder la forme sans course</button></div>`;
  if (main.date !== t) o += `<p class="mut">${tod.length ? 'Séance du jour faite. ' : 'Repos aujourd\'hui. '}Prochaine séance ${E.diff(t, main.date) === 1 ? 'demain' : fd(main.date, { weekday: 'long' })} :</p>`;
  o += `<div class="hero"><div class="row" style="align-items:flex-start"><div><p style="font-weight:600">${h(main.desc)}</p><div class="num" style="font-size:${main.titre.length > 16 ? 38 : 48}px;margin-top:6px">${h(main.titre)}</div></div></div>${prof(main)}<p style="font-weight:600">${[main.min ? E.fmtTime(main.min * 60) : '', main.km ? E.num(main.km) + ' km' : '', main.dplus ? main.dplus + ' m D+' : ''].filter(Boolean).join(', ')}</p><button class="btn" data-a="seance" data-v="${main.id}">Voir la séance</button></div>`;
  if (j > 3) o += `<button class="btn alt" data-a="nav" data-v="report">Changer le jour de ma prochaine course</button>`;
  o += `<button class="btn alt" data-a="capture">J'ai couru : ajouter ma capture</button>`;
  if (isRun(main)) o += carteMeteo(main.date);
  for (const s of older) o += `<div class="card"><h3>${cap(fd(s.date, { weekday: 'long' }))} : ${h(s.titre)}</h3><p class="mut">As-tu fait cette séance ? Si tu l'as manquée, ne la rattrape pas.</p><button class="btn alt" data-a="noter" data-v="${s.id}">Je l'ai faite</button></div>`;
  o += bilan() + carteConseils();
  const autres = [...tod.filter(s => s !== main), ...next.filter(s => s !== main)].slice(0, 3);
  if (autres.length) o += `<div class="card" style="gap:0"><h2 style="margin-bottom:4px">Ensuite</h2>${autres.map(ligne).join('')}</div>`;
  if (!storeOK) o += `<div class="warn">Ce navigateur n'enregistre pas tes données. Utilise la version installée.</div>`;
  else if (S.logs.length >= 4 && (!S.sauve || E.diff(S.sauve, t) > 21)) o += `<div class="card"><h3>Pense à sauvegarder</h3><button class="btn alt" data-a="sauver">Sauvegarder maintenant</button></div>`;
  return o;
};
function bilan() {
  const t = today(), d = E.dow(t), h1 = new Date().getHours(); if (!(d === 0 || (d === 6 && h1 >= 18))) return '';
  const m = E.addD(Plus.lundi(t), d === 0 ? -7 : 0), f = E.addD(m, 6), L = S.logs.filter(l => l.date >= m && l.date <= f), P = S.sessions.filter(s => s.date >= m && s.date <= f && s.type !== 'race'); if (!L.length) return '';
  const km = L.reduce((a, l) => a + l.km, 0), nx = S.sessions.filter(s => s.date > f && s.date <= E.addD(f, 7)), cl = nx.filter(s => ['q', 'long', 'race'].includes(s.type));
  return `<div class="card"><h2>Bilan de la semaine</h2><div class="g3"><div><div class="num" style="font-size:30px">${E.num(km)}</div><span class="mut">km</span></div><div><div class="num" style="font-size:30px">${L.length}</div><span class="mut">${L.length > 1 ? 'sorties' : 'sortie'}</span></div><div><div class="num" style="font-size:30px">${P.length ? P.filter(done).length + '/' + P.length : '–'}</div><span class="mut">du plan</span></div></div>${cl.length ? `<p><b>À venir :</b> ${cl.map(s => h(s.titre) + ' ' + fd(s.date, { weekday: 'long' })).join(', ')}.</p>` : ''}</div>`;
}
V.plan = () => {
  const W = weeksOf(); if (!W.length) return `<h1>Plan</h1>${S.warn.map(w => `<div class="warn">${h(w)}</div>`).join('')}<button class="btn" data-a="nav" data-v="profil">Ouvrir mon profil</button>`;
  const cur = Math.max(0, W.findIndex(w => today() < E.addD(w.mon, 7))), i = Math.min(W.length - 1, Math.max(0, cur + ui.sem)), w = W[i], km = w.s.filter(s => s.type !== 'race').reduce((a, s) => a + (s.km || 0), 0), dp = w.s.filter(s => s.type !== 'race').reduce((a, s) => a + (s.dplus || 0), 0);
  const mx = Math.max(...W.map(x => x.s.reduce((a, s) => a + (s.km || 0), 0)), 1);
  return `<div><p class="mut">${formeMode() ? 'Garder la forme, sans course' : `${h(S.race.nom || 'Ta course')}, ${E.num(S.race.km)} km${S.race.type === 'trail' ? ' et ' + S.race.dplus + ' m D+' : ''}, ${fd(S.race.date, { day: 'numeric', month: 'long' })}`}</p><h1>Semaine ${i + 1} sur ${W.length}</h1></div>
${S.warn.map(x => `<div class="warn">${h(x)}</div>`).join('')}
<div class="card"><div class="row"><div><div class="num" style="font-size:42px">${E.num(km)} km</div><p class="mut">${dp ? dp + ' m D+, ' : ''}${w.phase.toLowerCase()}</p></div><div class="row"><button class="btn alt" data-a="sem" data-v="-1" aria-label="Semaine précédente" ${i ? '' : 'disabled'}>‹</button><button class="btn alt" data-a="sem" data-v="1" aria-label="Semaine suivante" ${i < W.length - 1 ? '' : 'disabled'}>›</button></div></div>
${W.length > 2 ? `<div class="bars" style="height:54px" role="img" aria-label="Volume de chaque semaine">${W.map((x, k) => `<div><s style="height:${Math.max(6, x.s.reduce((a, s) => a + (s.km || 0), 0) / mx * 100)}%;${k === i ? 'background:var(--blue)' : ''}"></s></div>`).join('')}</div>` : ''}</div>
<div class="card" style="gap:0">${w.s.map(ligne).join('')}</div>
<p class="mut">Orange : séance clé. Bleu : facile. Foncé : renforcement. Les jours absents sont des jours de repos.</p>`;
};
V.seance = () => {
  const s = S.sessions.find(x => x.id === ui.id); if (!s) return V.plan(); if (s.type === 'race') return V.jour(); if (s.type === 'force') return V.renfo(s);
  const d = done(s), st = steps(s), rep = st.filter(x => x.z === 3);
  const grp = st.length > 3 && rep.length > 1 ? [`${E.fmtTime(st[0].s)} : ${h(st[0].n.toLowerCase())}`, `${rep.length} fois : ${rep[0].s >= 60 ? E.num(rep[0].s / 60) + ' min' : rep[0].s + ' s'} d'effort (${h(rep[0].t)}), puis ${st[2].s >= 60 ? E.num(st[2].s / 60) + ' min' : st[2].s + ' s'} de récupération`, ...(st[st.length - 1].n === 'Retour au calme' ? [`${E.fmtTime(st[st.length - 1].s)} : retour au calme`] : [])] : st.length > 3 ? [`${st.length / 2} fois : 3 min de course facile, 1 min de marche`] : [`${E.fmtTime(st[0]?.s || s.min * 60)} : ${h((st[0]?.t || '').toLowerCase())}`];
  return `<button class="lien" data-a="nav" data-v="plan">‹ Plan</button><div><p class="mut">${cap(fd(s.date))}</p><h1>${h(s.titre)}</h1></div>
<div class="hero"><div class="g3"><div><div class="num" style="font-size:34px">${E.num(s.km)}</div>km</div><div><div class="num" style="font-size:34px">${E.fmtTime(s.min * 60)}</div>environ</div>${s.dplus ? `<div><div class="num" style="font-size:34px">${s.dplus}</div>m D+</div>` : ''}</div>${prof(s)}<p>${h(s.desc)}</p>
${d ? `<button class="btn" data-a="analyse" data-v="${d.id}">Voir l'analyse</button>` : `<button class="btn" data-a="courir" data-v="${s.id}">Démarrer la séance guidée</button><button class="btn alt" data-a="noter" data-v="${s.id}">J'ai couru avec ma montre</button>`}</div>
<div class="card"><h2>Déroulé</h2><ol>${grp.map(x => `<li>${x}</li>`).join('')}</ol>${s.type === 'long' && s.min >= 90 ? '<p>Emporte de quoi boire et manger : 30 à 60 g de glucides par heure.</p>' : ''}</div>
${carteMeteo(s.date)}
<div class="card"><h2>Avec ton Apple Watch</h2><p>Dans l'app Exercice de la montre, choisis Course à pied et touche les trois points, puis crée un exercice personnalisé avec le déroulé ci-dessus. Tu peux aussi lancer une course libre.</p><p class="mut">Les libellés varient selon la version. Après la course, touche « J'ai couru avec ma montre ».</p></div>
${d ? '' : `<div class="card"><h2>Déplacer</h2><form data-f="move"><input type="hidden" name="id" value="${s.id}">${F('nd', 'Nouvelle date', s.date, `type="date" min="${today()}" required`)}<button class="btn alt">Déplacer la séance</button></form></div>`}`;
};
V.renfo = s => `<button class="lien" data-a="nav" data-v="plan">‹ Plan</button><div><p class="mut">${cap(fd(s.date))}, ${s.min} min</p><h1>${h(s.titre)}</h1></div>
<p>Touche un exercice pour voir le mouvement. Aucune répétition ne doit faire mal.</p>
<div class="card" style="gap:0">${RENFO[s.bloc].slice(0, s.min < 35 && s.bloc === 'A' ? 4 : 5).map(e => `<button class="li" data-a="demo" data-v="${e[0]}|${e[1]}|${e[2]}" aria-label="Voir le mouvement : ${e[0]}"><span class="vig">${Anim.image(Anim.cle(e[0], e[1]), e[0])}</span><span class="m"><b>${e[0]}</b><span class="mut">${e[1]} Plus facile : ${e[2].toLowerCase()}.</span></span><span class="num" style="white-space:normal;width:70px;text-align:right;font-size:20px;line-height:1.1">${s.min < 35 && s.bloc === 'A' ? e[3].replace('3 ×', '2 ×') : e[3]}</span></button>`).join('')}</div>
<button class="btn" data-a="guideRenfo" data-v="${s.id}">Démarrer la séance guidée</button><button class="btn ${done(s) ? 'alt' : 'or'}" data-a="renfoOk" data-v="${s.id}">${done(s) ? 'Marquer comme non faite' : 'Séance terminée'}</button>`;
V.noter = () => {
  const s = S.sessions.find(x => x.id === ui.id), t = tmpTrace;
  return `<button class="lien" data-a="nav" data-v="home">‹ Annuler</button><div><p class="mut">${s ? h(s.titre) : 'Sortie libre'}</p><h1>Raconte ta séance</h1></div>
${t?.capture ? `<div class="deep"><h2>Capture lue</h2><p>${String(t.km).replace('.', ',')} km en ${duree(t.sec)}${t.double ? '. La même course apparaît deux fois : elle est comptée une seule fois' : ''}. ${t.doute ? '<b>La lecture est incertaine : contrôle bien chaque chiffre</b>, puis choisis ton effort.' : 'Vérifie les chiffres, puis choisis ton effort.'}${t.img ? ' Ta carte est jointe.' : ''}</p></div>` : `<div class="card"><h2>Remplir sans rien taper</h2><button class="btn" data-a="capture">Choisir une capture d'écran</button><p class="mut">Résumé de ta course dans Forme. Choisis aussi la capture de la carte pour garder ton parcours. Les images restent sur ton téléphone.</p><button class="lien" data-a="trace">Ou un fichier GPX ou TCX</button></div>`}
<form data-f="log" class="card"><input type="hidden" name="sid" value="${s ? s.id : ''}"><input type="hidden" name="lid" value="${t?.lid || ''}">
<div class="g2">${F('ld', 'Date', t?.date || (s && s.date <= today() ? s.date : today()), `type="date" max="${today()}" required`)}${F('lkm', 'Distance (km)', t ? Math.round(t.km * 100) / 100 : '', 'type="number" inputmode="decimal" step="0.01" min="0.1" max="250" required')}</div>
<div class="g3">${F('lh', 'Heures', t ? Math.floor(Math.round(t.sec) / 3600) : 0, 'type="number" inputmode="numeric" min="0" max="48"')}${F('lm', 'Minutes', t ? Math.floor(Math.round(t.sec) % 3600 / 60) : '', 'type="number" inputmode="numeric" min="0" max="59" required')}${F('lse', 'Secondes', t ? Math.round(t.sec) % 60 : 0, 'type="number" inputmode="numeric" min="0" max="59"')}</div>
<div class="g2">${F('ldp', 'Dénivelé + (m)', t?.dplus || '', 'type="number" inputmode="numeric" min="0" max="9000"')}
${F('lfc', 'Cœur moyen (bpm)', t?.fc || '', 'type="number" inputmode="numeric" min="40" max="230"')}</div>
<fieldset><legend>Effort ressenti, de 1 (très facile) à 10 (maximal)</legend>${pick('rpe', 'radio', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(x => [x, x]), v => v === t?.rpe).replace('type="radio"', 'type="radio" required')}</fieldset>
<fieldset><legend>Ta nuit précédente</legend>${pick('sommeil', 'radio', [[5, 'Moins de 6 h'], [6.5, '6 à 7 h'], [8, 'Plus de 7 h']], v => v === (t?.sommeil || 8))}</fieldset>
<fieldset><legend>Douleur</legend>${pick('douleur', 'radio', [[0, 'Aucune'], [2, 'Légère gêne'], [5, 'Gênante'], [8, 'Forte']], v => v === (t?.douleur || 0))}</fieldset>
<label class="check"><input type="checkbox" name="alerte" ${t?.alerte ? 'checked' : ''}><span>J'ai eu une douleur dans la poitrine, un malaise ou un essoufflement anormal.</span></label>
<button class="btn">Analyser ma séance</button></form>`;
};
V.analyse = () => {
  const l = S.logs.find(x => x.id === ui.id); if (!l) return V.suivi(); const a = l.a, tr = S.p && S.race?.type === 'trail', alt = l.km + (l.dplus || 0) / 100;
  const sp = l.splits || [], mn = Math.min(...sp), mxs = Math.max(...sp);
  return `<button class="lien" data-a="nav" data-v="suivi">‹ Suivi</button><div><p class="mut">${cap(fd(l.date))}</p><h1>${h(a.titre)}</h1></div>
<div class="card"><div class="g3"><div><div class="num" style="font-size:32px">${String(Math.round(l.km * 100) / 100).replace('.', ',')}</div><span class="mut">km</span></div><div><div class="num" style="font-size:32px">${duree(l.min * 60)}</div><span class="mut">durée</span></div><div><div class="num" style="font-size:32px">${E.fmtPace(l.min * 60 / l.km)}</div><span class="mut">par km</span></div>${l.dplus ? `<div><div class="num" style="font-size:32px">${l.dplus}</div><span class="mut">m D+</span></div><div><div class="num" style="font-size:32px">${E.fmtPace(l.min * 60 / alt)}</div><span class="mut">équivalent plat</span></div>` : ''}${l.fc ? `<div><div class="num" style="font-size:32px">${l.fc}</div><span class="mut">bpm</span></div>` : ''}<div><div class="num" style="font-size:32px">${l.rpe ? l.rpe + '/10' : '–'}</div><span class="mut">effort</span></div></div></div>
${sp.length > 1 ? `<div class="card"><h2>Allure par kilomètre</h2>${sp.map((x, i) => `<div class="row" style="gap:10px"><span class="mut" style="width:26px">${i + 1}</span><span style="flex:1"><i style="display:block;height:14px;border-radius:7px;background:light-dark(#1B4DD8,#7F9EF8);width:${mxs === mn ? 80 : 100 - (x - mn) / (mxs - mn) * 55}%"></i></span><span class="num" style="font-size:19px;width:44px;text-align:right">${E.fmtPace(x)}</span></div>`).join('')}<p class="mut">Plus la barre est longue, plus tu étais rapide.</p></div>` : ''}
${l.src && !l.rpe ? `<div class="card"><h2>Comment c'était ?</h2><p class="mut">Facultatif. Un toucher aide à ajuster ton plan.</p><div class="g3">${[[3, 'Facile'], [6, 'Correct'], [8, 'Dur']].map(([n, t]) => `<button class="btn alt" data-a="ressenti" data-v="${l.id}|${n}">${t}</button>`).join('')}</div><button class="lien" data-a="modifier" data-v="${l.id}">J'ai eu une douleur ou un malaise</button></div>` : ''}
${parcours(l)}
${a.notes.map(n => `<div class="card"><p>${h(n)}</p></div>`).join('')}
${a.props.map((x, i) => `<div class="deep"><h2>${h(x.titre)}</h2>${x.avant ? `<div class="num" style="font-size:36px"><span style="opacity:.6;text-decoration:line-through">${E.num(x.avant)} km</span> → ${E.num(x.apres)} km</div>` : ''}<p>${h(x.pourquoi)}</p>${x.rep ? `<p class="mut">${x.rep === 'auto' ? `Ton plan a été modifié automatiquement.</p><button class="btn" style="background:#3A4A62" data-a="annule" data-v="${l.id}|${i}">Annuler ce changement</button><p>` : x.rep === 'oui' ? 'Plan modifié.' : 'Plan inchangé. Écoute tes sensations.'}</p>` : `<div class="g2"><button class="btn or" data-a="prop" data-v="${l.id}|${i}|oui">Accepter</button><button class="btn" style="background:#3A4A62" data-a="prop" data-v="${l.id}|${i}|non">Garder mon plan</button></div>`}</div>`).join('')}
<div class="card"><h2>Mes notes</h2><form data-f="note"><input type="hidden" name="id" value="${l.id}"><textarea name="n" rows="3" maxlength="500" aria-label="Notes sur la sortie" style="font:16px Barlow,sans-serif" placeholder="Sensations, terrain, ravitaillement">${h(l.note || '')}</textarea><button class="btn alt">Enregistrer la note</button></form></div>
<button class="btn" data-a="image" data-v="${l.id}">Partager en image</button>${l.trace?.length > 1 ? `<button class="btn alt" data-a="gpx" data-v="${l.id}">Exporter le tracé (GPX)</button>` : ''}
<div class="g2"><button class="btn alt" data-a="partager" data-v="${l.id}">Copier le résumé</button><button class="btn alt" data-a="modifier" data-v="${l.id}">Modifier</button><button class="btn alt" data-a="suppr" data-v="${l.id}">${ui.sup === l.id ? 'Confirmer' : 'Supprimer'}</button></div>`;
};
V.suivi = () => {
  const t = today(), m0 = E.addD(t, -E.dow(t)), wk = [...Array(8)].map((_, i) => { const m = E.addD(m0, (i - 6) * 7), e = E.addD(m, 6), inn = x => x.date >= m && x.date <= e; return { m, f: S.logs.filter(inn).reduce((a, l) => a + l.km, 0), p: S.sessions.filter(s => inn(s)).reduce((a, s) => a + (s.km || 0), 0) }; }), mx = Math.max(10, ...wk.map(w => Math.max(w.f, w.p)));
  const tot = S.logs.reduce((a, l) => a + l.km, 0), pr = E.predict(S.p, formeMode() ? { type: 'route', km: 10, dplus: 0 } : S.race), prevu = S.sessions.filter(s => s.date < t && s.type !== 'race'), ok = prevu.filter(done).length, logs = [...S.logs].sort((a, b) => a.date < b.date ? 1 : -1);
  return `<h1>Suivi</h1>${onglets('suivi')}
<button class="btn" data-a="capture">Ajouter ma course avec une capture</button><button class="lien" data-a="nav" data-v="importer">Importer tout mon historique depuis Santé</button>${S.imp ? `<p class="mut">Dernier import : ${fd(S.imp)}.</p>` : ''}
<div class="hero"><p style="font-weight:600">Temps probable, ${formeMode() ? '10 km' : h(S.race?.nom || 'ta course')}</p>${pr ? `<div class="num" style="font-size:40px">${E.fmtTime(pr[0])} à ${E.fmtTime(pr[1])}</div><p class="mut">Estimation à partir de ton chrono${S.race.type === 'trail' ? ' et du dénivelé. Un terrain technique peut allonger ce temps.' : ', si tu es bien entraîné pour la distance.'}</p>` : `<p>Ajoute un chrono récent dans ton profil pour l'estimer.</p><button class="btn" data-a="nav" data-v="profil">Ajouter un chrono</button>`}</div>
<div class="card"><h2>Kilomètres par semaine</h2><div class="bars" role="img" aria-label="Kilomètres courus et prévus par semaine">${wk.map(w => `<div><span>${w.f ? Math.round(w.f) : ''}</span><s style="height:${Math.max(w.p, w.f) / mx * 78}%"><u style="height:${w.f ? w.f / Math.max(w.p, w.f) * 100 : 0}%"></u></s><span>${+w.m.slice(8)}/${+w.m.slice(5, 7)}</span></div>`).join('')}</div><p class="mut">Orange : couru. Clair : prévu.</p></div>
<div class="card g3" style="display:grid"><div><div class="num" style="font-size:30px">${E.num(tot)}</div><span class="mut">km au total</span></div><div><div class="num" style="font-size:30px">${S.logs.length}</div><span class="mut">${S.logs.length > 1 ? 'sorties' : 'sortie'}</span></div><div><div class="num" style="font-size:30px">${prevu.length ? Math.round(ok / prevu.length * 100) + ' %' : '–'}</div><span class="mut">du plan suivi</span></div></div>
${carteConseils()}
${carteForme()}
<div class="g2"><button class="btn alt" data-a="libre">Courir avec l'iPhone</button><button class="btn alt" data-a="noter" data-v="">Saisir une sortie</button></div>

<div class="card" style="gap:0"><h2 style="margin-bottom:4px">Historique</h2>${logs.length ? logs.slice(0, 60).map(l => `<button class="li" data-a="analyse" data-v="${l.id}">${mini(l)}<span class="m"><b>${cap(fd(l.date, { weekday: 'short', day: 'numeric', month: 'short' }))}</b><span class="mut">${h(l.a.titre)}</span></span><span class="num">${E.num(l.km)} km</span></button>`).join('') : '<p class="mut">Tes sorties apparaîtront ici.</p>'}</div>`;
};
const onglets = c => `<div class="seg">${[['suivi', 'Courses'], ['progres', 'Progrès'], ['outils', 'Outils']].map(([k, l]) => `<button data-a="nav" data-v="${k}" aria-pressed="${k === c}">${l}</button>`).join('')}</div>`;
V.progres = () => {
  const t = today(), c = Plus.charge(S.p, S.logs, t), rec = Plus.records(S.logs), B = Plus.badges(S.logs, S.renfo, t), se = Plus.serie(S.logs, t), mois = t.slice(0, 7), km = S.logs.filter(l => l.date.startsWith(mois)).reduce((a, l) => a + l.km, 0), an = S.logs.filter(l => l.date.startsWith(t.slice(0, 4))), ch = Plus.chrono(S.p, S.logs, t);
  const m0 = Plus.lundi(t), J2 = {}; for (const l of S.logs) J2[l.date] = (J2[l.date] || 0) + l.km;
  let g = ''; if (c && !c.trop) { const mx = Math.max(...c.pts.flatMap(x => [x.c, x.a]), 1), P = k => c.pts.map((x, i) => (i / Math.max(1, c.pts.length - 1) * 320).toFixed(1) + ',' + (112 - x[k] / mx * 104).toFixed(1)).join(' '); g = `<svg viewBox="0 0 320 116" width="100%" role="img" aria-label="Forme et fatigue au fil des semaines"><polyline points="${P('a')}" fill="none" stroke="#FF8A45" stroke-width="2.5"/><polyline points="${P('c')}" fill="none" style="stroke:light-dark(#1B4DD8,#7F9EF8)" stroke-width="3.5"/></svg>`; }
  return `<h1>Suivi</h1>${onglets('progres')}
${ch ? `<div class="deep"><h2>Nouveau chrono détecté</h2><p>Ta sortie du ${fd(ch.l.date, { day: 'numeric', month: 'long' })} vaut ${E.num(ch.km)} km à plat en ${duree(ch.sec)}. ${S.p.ref ? "C'est mieux que le chrono de ton profil." : 'Elle peut servir à calculer tes allures.'}</p><button class="btn or" data-a="chrono">Mettre à jour mes allures</button></div>` : ''}
<div class="card"><h2>Objectif du mois</h2>${S.but ? `<div class="row"><div class="num" style="font-size:36px">${E.num(km)} / ${S.but} km</div><b>${Math.round(km / S.but * 100)} %</b></div><div class="jauge"><i style="width:${Math.min(100, km / S.but * 100)}%"></i></div>` : `<p class="mut">Tu as couru ${E.num(km)} km ce mois-ci. Fixe-toi un repère.</p>`}<form data-f="but" class="row" style="flex-direction:row"><input name="but" id="f-but" type="number" inputmode="numeric" min="0" max="1000" value="${S.but || ''}" placeholder="Kilomètres par mois" aria-label="Objectif en kilomètres par mois"><button class="btn alt">OK</button></form><p class="mut">Ton plan reste prioritaire : n'ajoute pas de sorties pour atteindre ce chiffre.</p></div>
<div class="card"><h2>${c && !c.trop ? c.avis[0] : 'Forme et fatigue'}</h2>${c && !c.trop ? `<p>${c.avis[1]}</p>${g}<p class="mut">Bleu : forme (6 semaines). Orange : fatigue (7 jours). Repère calculé avec la durée et l'effort.</p>` : `<p class="mut">Il faut au moins 3 semaines de courses enregistrées${c ? '. Encore ' + c.reste + (c.reste > 1 ? ' jours' : ' jour') : ''}.</p>`}</div>
<div class="card"><h2>${se > 1 ? se + ' semaines de suite' : 'Régularité'}</h2><div class="cal" role="img" aria-label="Jours courus sur 12 semaines">${[...Array(12)].map((_, i) => `<div>${[...Array(7)].map((_, j) => { const d = E.addD(m0, (i - 11) * 7 + j), k = J2[d]; return `<i style="${d > t ? 'opacity:.35' : k ? `background:${k >= 12 ? 'var(--or)' : 'light-dark(#1B4DD8,#7F9EF8)'};opacity:${k >= 12 ? 1 : Math.min(1, 0.45 + k / 18)}` : ''}"></i>`; }).join('')}</div>`).join('')}</div><p class="mut">Une colonne par semaine, du lundi au dimanche. Orange : 12 km ou plus.</p></div>
<div class="card g3" style="display:grid"><div><div class="num" style="font-size:30px">${E.num(an.reduce((a, l) => a + l.km, 0))}</div><span class="mut">km en ${t.slice(0, 4)}</span></div><div><div class="num" style="font-size:30px">${an.reduce((a, l) => a + (l.dplus || 0), 0)}</div><span class="mut">m D+</span></div><div><div class="num" style="font-size:30px">${E.fmtTime(an.reduce((a, l) => a + l.min, 0) * 60)}</div><span class="mut">de course</span></div></div>
<div class="card" style="gap:0"><h2 style="margin-bottom:4px">Mes records</h2>${rec.length ? rec.map(x => `<button class="li" ${x.id ? `data-a="analyse" data-v="${x.id}"` : 'disabled'}><span class="m"><b>${x.n}</b><span class="mut">${x.sem ? 'Semaine du ' : ''}${fd(x.date, { day: 'numeric', month: 'long', year: 'numeric' })}</span></span><span class="num">${x.v}</span></button>`).join('') : '<p class="mut">Enregistre une course pour ouvrir ton palmarès.</p>'}</div>
<div class="card"><h2>Badges : ${B.filter(b => b.ok).length} sur ${B.length}</h2><div class="g2">${[...B].sort((a, b) => b.ok - a.ok || b.v / b.o - a.v / a.o).map(b => `<div class="badge ${b.ok ? 'ok' : ''}"><b>${b.t}</b>${b.ok ? 'Obtenu' : E.num(Math.floor(b.v)) + ' sur ' + b.o + `<div class="jauge" style="margin-top:6px"><i style="width:${b.v / b.o * 100}%"></i></div>`}</div>`).join('')}</div></div>`;
};
V.outils = () => {
  const z = Plus.zones(S.p, S.logs), a = E.paces(S.p), v = Plus.vma(S.p.ref), c = ui.calc || { km: 10, h: 0, m: 50, s: 0 }, sec = c.h * 3600 + c.m * 60 + c.s;
  return `<h1>Suivi</h1>${onglets('outils')}
<div class="card" style="gap:0"><h2 style="margin-bottom:4px">Routines guidées</h2>${Object.entries(ROUTINES).map(([k, x]) => `<button class="li" data-a="routine" data-v="${k}"><span class="m"><b>${x.t}</b><span class="mut">${x.d}</span></span><span class="num">${Math.round(x.l.reduce((t, e) => t + (e[2] + 5) * (e[3] ? 2 : 1), 0) / 60)} min</span></button>`).join('')}</div>
<div class="card"><h2>Calculateur d'allure</h2><form data-f="calc"><div class="g2">${F('ck', 'Distance (km)', c.km, 'type="number" inputmode="decimal" step="0.001" min="0.1" max="300" required')}${F('ch', 'Heures', c.h, 'type="number" inputmode="numeric" min="0" max="60"')}${F('cm', 'Minutes', c.m, 'type="number" inputmode="numeric" min="0" max="59"')}${F('cs', 'Secondes', c.s, 'type="number" inputmode="numeric" min="0" max="59"')}</div><button class="btn alt">Calculer</button></form>${sec ? `<div class="g2"><div><div class="num" style="font-size:32px">${E.fmtPace(sec / c.km)}</div><span class="mut">par km</span></div><div><div class="num" style="font-size:32px">${E.num(c.km / sec * 3600)}</div><span class="mut">km/h</span></div></div><table><tr><th>À effort équivalent</th><th>Temps</th></tr>${[['5 km', 5], ['10 km', 10], ['Semi', 21.0975], ['Marathon', 42.195]].map(([n, k]) => `<tr><td>${n}</td><td><b>${duree(sec * Math.pow(k / c.km, 1.06))}</b></td></tr>`).join('')}</table><p class="mut">Estimation sur route plate, avec l'entraînement adapté à la distance.</p>` : ''}</div>
<div class="card"><h2>Mes allures</h2>${a ? `<table>${[['Facile', E.fmtPace(a.facile[0]) + ' à ' + E.fmtPace(a.facile[1])], ['Marathon', E.fmtPace(a.mara)], ['Semi', E.fmtPace(a.semi)], ['Seuil', E.fmtPace(a.seuil)], ['10 km', E.fmtPace(a.dix)], ['Vite', E.fmtPace(a.court)]].map(([n, x]) => `<tr><td>${n}</td><td><b>${x}</b> /km</td></tr>`).join('')}</table><p class="mut">VMA estimée : ${E.num(v)} km/h.</p>` : '<p class="mut">Ajoute un chrono récent dans ton profil pour les calculer.</p><button class="btn alt" data-a="nav" data-v="profil">Ajouter un chrono</button>'}</div>
<div class="card"><h2>Mes zones cardiaques</h2>${z ? `<table>${z.z.map(x => `<tr><td>${x.n}</td><td><b>${x.a} à ${x.b}</b> bpm</td></tr>`).join('')}</table><p class="mut">Cœur maximal ${z.vu ? 'mesuré pendant tes courses' : "estimé d'après ton âge"} : ${z.max} bpm. L'écart réel peut dépasser 10 bpm : fie-toi d'abord à ta respiration.</p>` : '<p class="mut">Avec un problème de cœur ou de tension, tes zones se fixent avec ton médecin.</p>'}</div>
<div class="card"><h2>Mes chaussures</h2>${S.shoes.map(x => { const k = x.km0 + S.logs.filter(l => l.sh === x.id).reduce((t, l) => t + l.km, 0); return `<div><div class="row"><b>${h(x.nom)}</b><span>${Math.round(k)} / ${x.max} km</span></div><div class="jauge"><i style="width:${Math.min(100, k / x.max * 100)}%"></i></div><div class="row"><button class="lien" data-a="shoe" data-v="${x.id}">${x.on ? 'Paire utilisée' : 'Utiliser cette paire'}</button><button class="lien" data-a="shoeX" data-v="${x.id}">Retirer</button></div>${k >= x.max * 0.9 ? '<p class="mut">Bientôt en fin de vie. Regarde l\'usure de la semelle et ne change pas de paire juste avant une course.</p>' : ''}</div>`; }).join('')}<form data-f="shoe"><div class="g2">${F('sn', 'Modèle', '', 'maxlength="40" required autocomplete="off"')}${F('sk', 'Km déjà faits', 0, 'type="number" inputmode="numeric" min="0" max="3000"')}</div><button class="btn alt">Ajouter une paire</button></form><p class="mut">La paire utilisée est comptée dans chaque nouvelle course. Repère d'usure : 700 km.</p></div>`;
};
V.importer = () => `<button class="lien" data-a="nav" data-v="suivi">‹ Suivi</button><h1>Importer mes courses</h1>
${ui.imp != null ? `<div class="deep" role="status"><h2>Lecture en cours</h2><div class="num" id="imp-p" style="font-size:44px">${ui.imp} %</div><p>Garde l'application ouverte. Cela peut prendre quelques minutes.</p></div>` : `<p>Tes courses de l'app Exercice sont enregistrées dans Santé. L'application y reprend la distance, la durée, le dénivelé, le cœur et le parcours. Tu n'as rien à saisir.</p>
<div class="card"><h2>1. Exporter depuis Santé</h2><ol><li>Ouvre l'app <b>Santé</b> et touche ta photo ou tes initiales, en haut à droite.</li><li>Tout en bas, touche <b>Exporter toutes les données de santé</b>, puis <b>Exporter</b>.</li><li>Attends quelques minutes, puis choisis <b>Enregistrer dans Fichiers</b>.</li></ol></div>
<div class="card"><h2>2. Choisir le fichier ici</h2><button class="btn" data-a="fexport">Choisir l'export</button><p class="mut">Le fichier est lu sur ton iPhone, sans être envoyé ailleurs. Seules tes courses des 4 derniers mois et tes mesures de forme sont gardées. Les courses déjà importées ne sont pas doublées. Tu peux supprimer le fichier ensuite.</p></div>`}`;
V.sante = () => `<button class="lien" data-a="nav" data-v="suivi">‹ Suivi</button><h1>Connecter Santé</h1>
<p>Apple ne laisse pas une application web lire Santé directement. Un raccourci gratuit, à créer une seule fois, copie tes mesures. Tu les colles ensuite ici.</p>
<div class="card"><h2>1. Importer</h2><p class="mut">Lance ton raccourci, puis reviens ici.</p><button class="btn" data-a="coller">Coller mes mesures</button><details><summary>Coller à la main</summary><form data-f="sante"><textarea name="tx" rows="6" required aria-label="Texte copié par le raccourci" placeholder="FC repos&#10;52&#10;54"></textarea><button class="btn alt">Importer ce texte</button></form></details></div>
<div class="card"><h2>2. Créer le raccourci (une fois)</h2><ol><li>Ouvre l'app Raccourcis et touche +.</li><li>Ajoute l'action « Rechercher des échantillons de santé ». Choisis « Fréquence cardiaque au repos », triée par date de début, la plus récente d'abord, limitée à 14.</li><li>Ajoute la même action pour « Variabilité de la fréquence cardiaque », limitée à 30.</li><li>Si tu veux, fais de même pour « VO2 max » et « Poids », limités à 1.</li><li>Ajoute l'action « Texte ». Écris chaque titre ci-dessous sur sa ligne, et insère juste après le résultat de la recherche correspondante.</li></ol>
<textarea id="cop" rows="8" readonly aria-label="Modèle du texte">FC repos
[résultat 1]
VFC
[résultat 2]
VO2 max
[résultat 3]
Poids
[résultat 4]</textarea>
<ol start="6"><li>Ajoute l'action « Copier dans le presse-papiers ».</li><li>Nomme le raccourci « Coach Santé ». Au premier lancement, autorise l'accès à Santé.</li></ol><p class="mut">Les noms exacts varient selon la version d'iOS.</p></div>
<div class="card"><h2>Ce qui se passe ensuite</h2><p>Tes mesures restent sur ce téléphone. Si ton cœur au repos monte nettement, l'application propose d'alléger ta prochaine séance dure. Tu décides.</p>${S.sante ? '<button class="btn alt" data-a="santeRaz">Effacer mes mesures Santé</button>' : ''}</div>`;
V.report = () => {
  const d = ui.rd || E.addD(today(), 1), r = E.reporter(S.p, S.sessions, [...S.renfo, ...S.logs.map(l => l.sid)], today(), d), couru = S.logs.some(l => l.date === today());
  return `<button class="lien" data-a="nav" data-v="home">‹ Aujourd'hui</button><h1>Ma prochaine course</h1><p>Choisis le jour : l'application réorganise ta semaine.</p>
<div class="g2">${[1, 2, 3, 4, 5, 6].map(n => { const x = E.addD(today(), n); return `<button class="btn ${x === d ? '' : 'alt'}" aria-pressed="${x === d}" data-a="rd" data-v="${x}">${cap(fd(x, { weekday: 'long', day: 'numeric' }))}</button>`; }).join('')}</div>
${r.err ? `<div class="warn">${h(r.err)}</div>` : `<div class="deep"><h2>Ce qui va changer</h2><ul>${(r.txt.length ? r.txt : ['Rien à modifier.']).map(x => `<li>${h(x)}</li>`).join('')}</ul><button class="btn or" data-a="rdOui">Appliquer</button></div>`}
${couru ? '' : `<div class="card"><h2>Tu as couru aujourd'hui ?</h2><p class="mut">Enregistre ta sortie pour que ton suivi soit juste.</p><button class="btn alt" data-a="noter" data-v="">Enregistrer ma sortie</button></div>`}`;
};
V.menus = () => {
  const s = S.sessions.filter(x => x.date === today()), dur = s.some(x => ['q', 'long', 'race'].includes(x.type)), run = s.some(isRun), seance = ui.repas ? ui.repas === 's' : run, reg = S.p.regime || [], pro = S.p.sante.diabete || E.imc(S.p) < 18.5;
  const ch = (k, off) => { const L = MENUS[k].filter(m => reg.every(r => m[1].includes(r))); return L[(E.diff('2026-01-01', today()) + off + (ui['m' + k + off] || 0)) % L.length][0]; };
  const li = (t, k, off) => `<div class="li"><span class="m"><span class="mut">${t}</span><b>${ch(k, off)}</b></span><button class="lien" data-a="menu" data-v="m${k}${off}" aria-label="Changer : ${t}">Changer</button></div>`;
  const c = seance ? ['#FF8A45', '#2E8B6B'] : ['#2E8B6B', '#FF8A45'], leg = (co, l, q) => `<div class="row"><span class="row" style="gap:8px"><span class="dot" style="background:${co}"></span>${l}</span><span class="num" style="font-size:20px">${q}</span></div>`;
  return `<div><p class="mut">${cap(fd(today()))}</p><h1>Menus</h1></div>
<div class="seg"><button data-a="repas" data-v="s" aria-pressed="${seance}">Jour de course</button><button data-a="repas" data-v="r" aria-pressed="${!seance}">Jour de repos</button></div>
<div class="card" style="flex-direction:row;align-items:center;gap:18px"><div class="plate" role="img" aria-label="Répartition de l'assiette" style="background:conic-gradient(${c[0]} 50%,${c[1]} 0 75%,#1B4DD8 0)"></div><div style="flex:1;display:grid;gap:8px">${seance ? leg('#FF8A45', 'Féculents', '1/2') + leg('#2E8B6B', 'Légumes', '1/4') : leg('#2E8B6B', 'Légumes', '1/2') + leg('#FF8A45', 'Féculents', '1/4')}${leg('#1B4DD8', 'Protéines', '1/4')}</div></div>
<div class="card" style="gap:0">${li('Petit déjeuner', 'matin', 0)}${seance ? li('1 à 2 h avant de courir', 'collation', 0) : ''}${li('Déjeuner', seance ? 'seance' : 'repos', 0)}${li('Dîner', seance ? 'seance' : 'repos', 3)}</div>
${pro ? '<div class="card"><p>Dans ta situation, les quantités se décident avec un médecin ou un diététicien.</p></div>' : `<div class="card"><h2>Repères</h2><ul><li>Protéines : environ ${Math.round(S.p.poids * 1.4 / 5) * 5} à ${Math.round(S.p.poids * 1.8 / 5) * 5} g par jour, réparties sur les repas.</li>${dur ? '<li>Après la séance : un repas complet dans les 2 heures.</li>' : ''}<li>Bois à ta soif, un peu plus quand il fait chaud.</li></ul></div>`}
<p class="mut">Ce sont des repères, pas des interdits. Mange davantage si tu as faim. En cas d'allergie, vérifie chaque ingrédient.</p>
${S.race && !formeMode() ? '<button class="btn alt" data-a="jour">Manger et boire le jour de la course</button>' : ''}`;
};
V.jour = () => {
  const r = S.race, tr = r.type === 'trail', pr = E.predict(S.p, r), lg = pr ? pr[1] / 3600 : (r.km + (tr ? r.dplus / 100 : 0)) * 0.11, k = Math.max(1, Math.round(r.km * 0.25)), k2 = Math.round(r.km * 0.77), a = E.paces(S.p);
  const it = (x, t, d) => `<div class="li" style="align-items:flex-start"><span class="num" style="width:86px;white-space:normal;font-size:21px">${x}</span><span class="m"><b>${t}</b><span class="mut">${d}</span></span></div>`;
  const fuel = lg < 1.25 ? ['Pas indispensable', 'Sur moins de 1 h 15, un bon petit déjeuner suffit.'] : lg < 2.5 ? ['30 à 60 g de glucides', 'Une prise toutes les 20 à 30 min, déjà testée.'] : ['40 à 60 g de glucides', 'Jusqu\'à 90 g si tu t\'es entraîné à le digérer.'];
  const but = ui.obj || (pr ? Math.round((pr[0] + pr[1]) / 120) * 60 : 0), LC = ['Dossard et papiers', 'Règlement et horaires vérifiés', 'Tenue et chaussures déjà portées', 'Montre et téléphone chargés', ...(tr ? ['Eau et gobelet', 'Couverture de survie', 'Coupe-vent, gants, bonnet', 'Matériel obligatoire'] : ['Crème anti-frottements']), 'Ravitaillement déjà testé', 'Petit déjeuner prévu'];
  return `<button class="lien" data-a="nav" data-v="home">‹ Aujourd'hui</button><div><p class="mut">${cap(fd(r.date))}</p><h1>${h(r.nom || 'Jour de course')}</h1></div>
<div class="hero"><div class="row"><div class="num">${E.num(r.km)} km</div>${tr ? `<div class="num" style="font-size:32px">${r.dplus} m D+</div>` : ''}</div>${pr ? `<p style="font-weight:600">Temps probable : ${E.fmtTime(pr[0])} à ${E.fmtTime(pr[1])}</p>` : ''}</div>
<div class="card" style="gap:0">${it('Km 0 à ' + k, 'Pars en retenue', a && !tr ? 'Quelques secondes par km plus lent que ton objectif.' : 'Reste capable de parler.')}${tr ? it('Montées', 'Marche dès que ça pique', 'Petits pas, buste droit.') + it('Descentes', 'Relâche, sans freiner', 'Pas courts, regard loin devant.') : it('Milieu', 'Trouve ton rythme', 'Régulier, épaules relâchées.')}${it('Km ' + k2 + ' à ' + Math.round(r.km), "Donne ce qu'il reste", 'Accélère un peu si tu te sens bien.')}</div>
<div class="card" style="gap:0">${it('3 h avant', 'Petit déjeuner habituel', "Rien de nouveau ce jour-là.")}${S.p.sante.diabete ? it('En course', 'Selon ton suivi médical', 'Ton ravitaillement se décide avec ton médecin.') : it('Par heure', fuel[0], fuel[1])}${it('À boire', 'Petites gorgées, à la soif', 'Même par temps froid, sans te forcer.')}</div>
<div class="card"><h2>Mon objectif de temps</h2><form data-f="obj" class="g3" style="display:grid;align-items:end">${F('oh', 'Heures', but ? Math.floor(but / 3600) : '', 'type="number" inputmode="numeric" min="0" max="40"')}${F('om', 'Minutes', but ? Math.round(but % 3600 / 60) : '', 'type="number" inputmode="numeric" min="0" max="59"')}<button class="btn alt">OK</button></form>
${but && !tr ? `<table><tr><th>Passage</th><th>Temps</th></tr>${Plus.passage(r.km, but, r.km <= 12 ? 1 : 5).map(([k, t]) => `<tr><td>${E.num(k)} km</td><td><b>${duree(t)}</b></td></tr>`).join('')}</table><p class="mut">Allure moyenne ${E.fmtPace(but / r.km)} /km, avec un départ un peu plus lent.</p>` : but ? `<p>Soit environ ${E.fmtPace(but / (r.km + r.dplus / 100))} par km-effort (100 m de montée comptent pour 1 km).</p><p class="mut">En trail, les temps de passage dépendent du profil. Fie-toi à l'effort et aux barrières horaires.</p>` : ''}
${!S.p.sante.diabete && Plus.ravito(but).length ? `<p><b>Manger à :</b> ${Plus.ravito(but).map(t => E.fmtTime(t)).join(', ')}.</p>` : ''}</div>
<div class="card"><h2>À préparer : ${LC.filter(x => S.check[r.date + x]).length} sur ${LC.length}</h2>${LC.map(x => `<label class="check"><input type="checkbox" data-k="${h(r.date + x)}" ${S.check[r.date + x] ? 'checked' : ''}><span>${x}</span></label>`).join('')}<p class="mut">En cas de douleur dans la poitrine ou de malaise, arrête-toi et préviens les secours (112).</p></div>
${r.date <= today() && !S.logs.some(l => l.sid === r.date + '-race') ? `<button class="btn or" data-a="noter" data-v="${r.date}-race">Enregistrer ma course</button>` : ''}`;
};
V.restaure = () => `<button class="lien" data-a="nav" data-v="${S.p ? 'profil' : 'accueil'}">‹ Retour</button><h1>Restaurer</h1><p>La sauvegarde remplace les données présentes sur ce téléphone.</p><button class="btn" data-a="fsauve">Choisir le fichier de sauvegarde</button><form data-f="colle" class="card"><label class="f">Ou colle le texte de ta sauvegarde<textarea name="tx" rows="8" required></textarea></label><button class="btn alt">Restaurer ce texte</button></form>`;
V.copie = () => `<button class="lien" data-a="nav" data-v="profil">‹ Profil</button><h1>${h(ui.ct)}</h1><p>Copie ce texte et garde-le dans tes notes.</p><textarea id="cop" rows="12" readonly>${h(ui.cx)}</textarea><button class="btn" data-a="copier">Copier</button>`;

function draw() {
  const v = !S.p && !['profil', 'accueil', 'restaure'].includes(ui.v) ? 'accueil' : ui.v;
  $('#vue').innerHTML = (V[v] || V.home)();
  if (v === 'profil') brouillon();
  const n = $('#nav'); n.hidden = !S.p;
  const cur = { seance: 'plan', analyse: 'suivi', noter: 'suivi', jour: 'home', copie: 'profil', restaure: 'profil', sante: 'suivi', report: 'home', importer: 'suivi', progres: 'suivi', outils: 'suivi' }[v] || v;
  n.innerHTML = [['home', "Aujourd'hui"], ['plan', 'Plan'], ['suivi', 'Suivi'], ['menus', 'Menus'], ['profil', 'Profil']].map(([k, l]) => `<button data-a="nav" data-v="${k}" ${k === cur ? 'aria-current="page"' : ''}>${l}</button>`).join('');
}

// ---------- Météo en ligne ----------
const MK = KEY + '-meteo', gardeMeteo = () => { try { localStorage.setItem(MK, JSON.stringify({ l: S.lieu, d: meteo.d, air: meteo.air, at: meteo.at })); } catch {} };
const vieilleMeteo = () => { try { const x = JSON.parse(localStorage.getItem(MK)); return x?.d?.hourly && S.lieu && x.l.lat === S.lieu.lat && x.l.lon === S.lieu.lon && Date.now() - x.at < 5 * 864e5 ? { d: x.d, air: x.air, at: x.at, vieux: true } : null; } catch { return null; } };
async function chargeMeteo(force, essai = 0) {
  if (!S.lieu || (!force && meteo?.d && Date.now() - meteo.at < 18e5)) return;
  if (!meteo?.d) { const x = vieilleMeteo(); if (x) { meteo = x; if (['home', 'seance'].includes(ui.v)) draw(); if (!force && Date.now() - x.at < 18e5) return; } }
  try {
    const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${S.lieu.lat}&longitude=${S.lieu.lon}&hourly=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=sunrise,sunset&past_days=1&forecast_days=7&timezone=auto`);
    if (!r.ok) throw 0; meteo = { d: await r.json(), at: Date.now() }; gardeMeteo();
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${S.lieu.lat}&longitude=${S.lieu.lon}&hourly=european_aqi,grass_pollen,birch_pollen&forecast_days=5&timezone=auto`).then(x => x.ok ? x.json() : null).then(x => { if (x?.hourly && meteo.d) { meteo.air = x.hourly; gardeMeteo(); if (['home', 'seance'].includes(ui.v)) draw(); } }).catch(() => {});
  } catch { if (essai < 2) { setTimeout(() => chargeMeteo(true, essai + 1), 2500 * (essai + 1)); return; } if (!meteo?.d) meteo = vieilleMeteo() || { err: 'Météo indisponible pour le moment. Ta séance reste valable.' }; }
  if (['home', 'seance'].includes(ui.v)) draw();
}

// ---------- Séance guidée ----------
let lock = null, tick = null, watch = null, actx = null;
const say = t => { if (!S.voix || !window.speechSynthesis) return; try { const u = new SpeechSynthesisUtterance(t); u.lang = 'fr-FR'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} };
const bip = (f = 880) => { try { actx ||= new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; g.gain.value = 0.25; o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + 0.25); } catch {} };
const veille = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (S.p && (lsLit()?.t || 0) <= S.t) save(); return; } if (document.visibilityState === 'visible') { if (run) veille(); else if (S.p) { chargeMeteo(); if (ui.jour !== today()) { ui.jour = today(); if (['home', 'plan', 'menus', 'suivi'].includes(ui.v)) draw(); } } } });
const ecoule = () => (run.acc + (run.t0 ? Date.now() - run.t0 : 0)) / 1000;
function demarre(s, x) {
  run = { s, st: x ? x.st : s ? steps(s) : [], t0: Date.now(), acc: x ? x.acc : 0, i: -1, pts: x ? x.pts : [], brk: !!x, gps: 'Recherche du GPS…', fin: false, suite: x?.suite || null };
  veille(); bip(); $('#plein').hidden = false; document.body.style.overflow = 'hidden';
  $('#plein').innerHTML = `<div class="etape" id="r-n">Course libre</div><div class="num chr" id="r-t">0:00</div><p id="r-c" style="font-size:19px"></p><div class="g3"><div><div class="num" id="r-km">0,00</div><span class="mut">km</span></div><div><div class="num" id="r-al">–</div><span class="mut">par km</span></div><div><div class="num" id="r-tot">0:00</div><span class="mut">total</span></div></div><p class="mut" id="r-g"></p><p class="mut" id="r-s"></p><div id="r-fin" role="alert" hidden></div><div style="flex:1"></div><div class="g2"><button class="btn or" data-a="pause" id="r-p" ${s && !run.suite ? '' : 'style="grid-column:1/-1"'}>Pause</button><button class="btn" style="background:#26303D" data-a="passer" id="r-e" ${s && !run.suite ? '' : 'hidden'}>Étape suivante</button></div><button class="btn red" data-a="finir" id="r-x">Terminer</button><p class="mut" id="r-a">Garde cet écran allumé : l'iPhone coupe le GPS d'une application web quand il se verrouille. Avec une montre, laisse le téléphone et note ta séance ensuite.</p>`;
  if (navigator.geolocation) watch = navigator.geolocation.watchPosition(p => {
    const c = p.coords; run.gps = 'GPS : précision ' + Math.round(c.accuracy) + ' m'; if (!run.t0 || c.accuracy > 35) return;
    const b = { lat: c.latitude, lon: c.longitude, ele: c.altitudeAccuracy && c.altitudeAccuracy < 15 ? c.altitude : NaN, t: Date.now(), brk: run.brk }, a = run.pts[run.pts.length - 1];
    if (a && !b.brk && E.hav(a, b) < Math.max(4, c.accuracy / 4)) return; run.brk = false; run.pts.push(b);
  }, e => { run && (run.gps = e.code === 1 ? "GPS refusé. Autorise la localisation dans les réglages d'iOS, ou saisis ta distance à la fin." : 'GPS indisponible pour le moment.'); }, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
  tick = setInterval(maj, 500); maj(); gardeCourse();
}
const duree = s => mmss(Math.round(s));
const mmss = s => { s = Math.max(0, Math.floor(s)); const hh = Math.floor(s / 3600); return (hh ? hh + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0') : Math.floor(s / 60)) + ':' + String(s % 60).padStart(2, '0'); };
function maj() {
  if (!run) return; const e = ecoule(), set = (i, t) => { const x = $(i); if (x && x.textContent !== t) x.textContent = t; };
  if (run.repos) { const r = 60 - e; set('#r-t', mmss(Math.ceil(r))); if (r <= 0 && !run.fin) { run.fin = true; bip(1200); say("C'est reparti"); ferme(); } return; }
  let a = 0, i = 0; while (i < run.st.length && e >= a + run.st[i].s) a += run.st[i++].s;
  if (run.suite) i = run.st.length;
  const x = run.st[i];
  if (x) { set('#r-n', x.n); set('#r-c', x.t); const r = a + x.s - e; set('#r-t', mmss(Math.ceil(r))); set('#r-s', run.st[i + 1] ? 'Ensuite : ' + run.st[i + 1].n + ', ' + (run.st[i + 1].s >= 60 ? E.num(run.st[i + 1].s / 60) + ' min' : run.st[i + 1].s + ' s') : ''); if (r <= 3.2 && r > 0.2 && run.b !== Math.ceil(r) && run.t0) { run.b = Math.ceil(r); bip(660); } }
  else if (run.suite) { set('#r-n', 'Au-delà du prévu'); set('#r-t', '+' + mmss(e - run.suite.e)); const k = (run.km || 0) - run.suite.km; set('#r-c', k >= 0.01 ? '+' + k.toFixed(2).replace('.', ',') + ' km de plus. Termine quand tu veux.' : 'Termine quand tu veux.'); set('#r-s', ''); }
  else { set('#r-n', !run.s ? 'Course libre' : run.s.type === 'race' ? 'Course en cours' : 'Séance prévue terminée'); set('#r-t', mmss(e)); set('#r-c', ''); set('#r-s', ''); }
  if (i !== run.i) { run.i = i; if (run.s && x) { bip(1100); say(x.n + '. ' + (x.s >= 60 ? E.num(x.s / 60) + ' minutes' : x.s + ' secondes') + '. ' + x.t.replace('/km', 'par kilomètre')); } }
  set('#r-tot', mmss(e)); set('#r-g', run.gps);
  if (Date.now() - (run.sv || 0) > 10000) { run.sv = Date.now(); gardeCourse(); }
  if (run.pts.length > 1 && Date.now() - (run.calc || 0) > 2500) { run.calc = Date.now(); const T = E.track(run.pts), rec = E.track(run.pts.filter(q => q.t > Date.now() - 45000)); run.km = T.km; set('#r-km', T.km.toFixed(2).replace('.', ',')); set('#r-al', rec.km > 0.03 ? E.fmtPace(rec.sec / rec.km) : '–'); alerteAllure(x, rec); if (Math.floor(T.km) > (run.kmDit || 0)) { run.kmDit = Math.floor(T.km); say('Kilomètre ' + run.kmDit + ', en ' + E.fmtPace(T.splits[run.kmDit - 1]).replace(':', ' minutes ')); } }
  propose(e, i >= run.st.length && run.st.length > 0);
}
// Durée ou distance prévue atteinte : l'application conseille d'arrêter, mais l'enregistrement continue jusqu'au choix du coureur.
function propose(e, fini) {
  const s = run.s; if (!s || s.type === 'race' || run.fin || run.suite) return;
  const km = s.km && (run.km || 0) >= s.km; if (!fini && !(km && s.type !== 'q')) return; // en fractionné, on attend la fin des étapes
  run.fin = true; const reste = s.km && run.km ? s.km - run.km : 0;
  const t = km ? 'Distance prévue atteinte : ' + E.num(s.km) + ' km' : s.min && e >= s.min * 58 ? 'Durée prévue atteinte : ' + E.fmtTime(s.min * 60) : 'Séance prévue terminée';
  const c = 'Je te conseille de t\'arrêter ici.' + (!km && reste >= 0.3 ? ' Il restait ' + E.num(reste) + ' km sur la distance prévue.' : '');
  $('#r-fin').innerHTML = `<b>${t}</b><p>${c} Si tu veux aller plus loin, tout reste enregistré.</p><div class="g2"><button class="btn or" data-a="poursuivre">Poursuivre</button><button class="btn red" data-a="finir">Terminer</button></div>`;
  for (const k of ['#r-x', '#r-a', '#r-g', '#r-s']) $(k).hidden = true; $('#r-e').hidden = true; $('#r-p').style.gridColumn = '1 / -1'; $('#r-fin').hidden = false; $('#r-fin').scrollIntoView({ block: 'nearest' });
  bip(1200); setTimeout(() => bip(1200), 400); say(t.replace(' km', ' kilomètres') + '. Je te conseille de t\'arrêter. Tu peux aussi poursuivre.');
}
// Alerte vocale d'allure, sur le plat seulement : trop vite en facile, hors cible en effort.
function alerteAllure(x, rec) {
  const a = E.paces(S.p); if (!x || !run.t0 || !a || rec.km < 0.06 || S.race?.type === 'trail' && x.z === 3 || Date.now() - (run.al || run.dbt || (run.dbt = Date.now())) < 75000) return;
  const v = rec.sec / rec.km, m = x.z === 3 && x.t.match(/(\d+):(\d\d) \/km/), c = m ? +m[1] * 60 + +m[2] : 0; let t = '';
  if (x.z === 1 && x.s >= 600 && v < a.facile[0] * 0.92) t = 'Ralentis un peu. Cette partie doit rester facile.'; else if (c && v < c * 0.94) t = 'Tu es trop rapide. Relâche légèrement.'; else if (c && v > c * 1.07) t = 'Tu es sous l\'allure prévue. Accélère si tu te sens bien.';
  if (t) { run.al = Date.now(); say(t); const e = $('#r-c'); if (e) e.textContent = t; }
}
function ferme() { clearInterval(tick); if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; try { lock?.release(); } catch {} lock = null; run = null; $('#plein').hidden = true; document.body.style.overflow = ''; }

// ---------- Exercices guidés ----------
let gd = null;
function guide(L, fin) { gd = { L, i: -1, cb: fin, p: 0 }; veille(); document.body.style.overflow = 'hidden'; const e = $('#plein'); e.hidden = false; e.innerHTML = `<div class="etape" id="g-n"></div><div id="g-a" class="demo"></div><div class="num chr" id="g-t" style="font-size:88px"></div><p id="g-c" style="font-size:20px"></p><p class="mut" id="g-s"></p><div style="flex:1"></div><button class="btn or" data-a="gSuite" id="g-b"></button><div class="g2"><button class="btn" style="background:#26303D" data-a="gPause" id="g-p">Pause</button><button class="btn red" data-a="gStop">Arrêter</button></div>`; tick = setInterval(() => { if (!gd || gd.p || !gd.L[gd.i]?.s) return; const r = Math.ceil((gd.fin - Date.now()) / 1000); $('#g-t').textContent = mmss(Math.max(0, r)); if (r <= 3 && r > 0 && gd.b !== r) { gd.b = r; bip(660); } if (r <= 0) suivant(); }, 200); suivant(); }
function suivant() { const x = gd.L[++gd.i]; if (!x) return finGuide(true); gd.b = 0; gd.p = 0; gd.fin = Date.now() + x.s * 1000; $('#g-n').textContent = x.n; $('#g-c').textContent = x.t; $('#g-t').textContent = x.s ? mmss(x.s) : x.t.match(/(\d+) répétitions/)?.[1] || ''; $('#g-b').textContent = x.s ? 'Passer' : 'Série terminée'; $('#g-p').hidden = !x.s; const n = gd.L.slice(gd.i + 1).find(y => !y.r); const v = x.a ? x : n; if (v?.a) Anim.joue($('#g-a'), v.a, /gauche/.test(v.n), v.n); else { Anim.stop(); $('#g-a').innerHTML = ''; } $('#g-s').textContent = n ? 'Ensuite : ' + n.n : 'Dernier exercice'; bip(1100); say(x.n + '. ' + (x.s ? '' : x.t)); }
function finGuide(ok) { const f = gd?.cb; Anim.stop(); clearInterval(tick); gd = null; $('#plein').hidden = true; document.body.style.overflow = ''; try { lock?.release(); } catch {} lock = null; if (ok) { say('Terminé. Bravo !'); f?.(); } }
// Course en cours : gardée toutes les 10 secondes pour survivre à une fermeture.
const RK = KEY + '-course', oublie = () => { try { localStorage.removeItem(RK); } catch {} }, gardeCourse = () => { if (run && !run.repos) try { localStorage.setItem(RK, JSON.stringify({ sid: run.s?.id || '', st: run.st, suite: run.suite, acc: run.acc + (run.t0 ? Date.now() - run.t0 : 0), pts: run.pts, at: Date.now() })); } catch {} };
const lireCourse = () => { try { const x = JSON.parse(localStorage.getItem(RK)); return x && x.acc > 6e4 && Date.now() - x.at < 432e5 ? { ...x, pts: x.pts.map(p => ({ ...p, ele: p.ele ?? NaN })) } : null; } catch { return null; } };
// ---------- Fichiers ----------
function lireTrace(txt) {
  const d = new DOMParser().parseFromString(txt, 'text/xml'); if (d.querySelector('parsererror')) throw 0;
  const tag = (e, n) => { const x = e.getElementsByTagNameNS('*', n)[0]; return x ? x.textContent.trim() : ''; }, f = x => x === '' ? NaN : parseFloat(x);
  let pts = [...d.getElementsByTagNameNS('*', 'trkpt')].map(e => ({ lat: f(e.getAttribute('lat')), lon: f(e.getAttribute('lon')), ele: f(tag(e, 'ele')), t: Date.parse(tag(e, 'time')), hr: f(tag(e, 'hr')) || 0 }));
  if (!pts.length) pts = [...d.getElementsByTagNameNS('*', 'Trackpoint')].map(e => ({ lat: f(tag(e, 'LatitudeDegrees')), lon: f(tag(e, 'LongitudeDegrees')), ele: f(tag(e, 'AltitudeMeters')), t: Date.parse(tag(e, 'Time')), hr: parseFloat((e.getElementsByTagNameNS('*', 'HeartRateBpm')[0] || {}).textContent) || 0 }));
  pts = pts.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Number.isFinite(p.t)); if (pts.length < 2) throw 0;
  const T = E.track(pts), dt = new Date(pts[0].t); return { ...T, trace: reduit(pts), date: dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0') };
}
async function donne(nom, txt, type, titre) {
  const f = new File([txt], nom, { type });
  { try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = nom; document.body.append(a); a.click(); a.remove(); return true; } catch {} }
  go('copie', { ct: titre, cx: txt }); return true;
}
const ics = () => { const z = s => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n'), d8 = s => s.replaceAll('-', ''), now = new Date().toISOString().replace(/[-:]|\.\d+/g, ''); return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Coach de course//FR', ...S.sessions.filter(s => s.date >= today()).flatMap(s => ['BEGIN:VEVENT', 'UID:' + s.id + '@coach-course', 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + d8(s.date), 'DTEND;VALUE=DATE:' + d8(E.addD(s.date, 1)), 'SUMMARY:' + z(s.titre + ', ' + (s.type === 'race' ? E.num(s.km) + ' km' : kmT(s))), 'DESCRIPTION:' + z(s.desc), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + z(s.titre), 'TRIGGER:PT7H', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n'); };

// ---------- Actions ----------
const A = {
  debut: () => go('profil'), nav: v => { if (v === 'plan') ui.sem = 0; tmpTrace = null; go(v, { eff: 0, sup: 0 }); }, seance: v => go('seance', { id: v }), jour: () => go('jour'), analyse: v => go('analyse', { id: v, sup: 0 }),
  sem: v => { const W = weeksOf(), cur = Math.max(0, W.findIndex(w => today() < E.addD(w.mon, 7))); ui.sem = Math.min(W.length - 1 - cur, Math.max(-cur, ui.sem + +v)); draw(); },
  noter: v => { tmpTrace = null; go('noter', { id: v }); }, trace: () => $('#ftrace').click(), restaurer: () => go('restaure'), fsauve: () => $('#fsauve').click(),
  renfoOk: v => { S.renfo = S.renfo.includes(v) ? S.renfo.filter(x => x !== v) : [...S.renfo, v]; save(); S.renfo.includes(v) ? (toast('Bravo, séance enregistrée.'), go('home')) : draw(); },
  guideRenfo: v => { const s = S.sessions.find(x => x.id === v), L = []; L.push({ n: 'Échauffement', t: 'Marche rapide sur place.', s: 60, a: 'surplace' }, { n: 'Échauffement', t: 'Cercles de hanches.', s: 60, a: 'hanches' }, { n: 'Échauffement', t: 'Montées de genoux.', s: 60, a: 'genoux' }); for (const e of RENFO[s.bloc].slice(0, s.min < 35 && s.bloc === 'A' ? 4 : 5)) { const m = e[3].match(/(\d+) × (\d+)( s)?/), k = s.min < 35 && s.bloc === 'A' ? 2 : +m[1], c = /jambe|côté/.test(e[3]) || (/une jambe|Une jambe/.test(e[1]) && !m[3]); for (let i = 1; i <= k; i++) { for (const z of m[3] && c ? [' (droite)', ' (gauche)'] : ['']) L.push({ n: e[0] + z, t: `Série ${i} sur ${k}. ${m[3] ? '' : m[2] + ' répétitions' + (c ? ' de chaque côté' : '') + '. '}${e[1]}`, s: m[3] ? +m[2] : 0, a: Anim.cle(e[0], e[1]) }); L.push({ n: 'Repos', t: 'Respire et relâche les épaules.', s: 45, r: 1 }); } } L.pop(); guide(L, () => { if (!S.renfo.includes(v)) S.renfo.push(v); save(); go('home'); toast('Bravo, renforcement enregistré.'); }); },
  routine: v => guide(ROUTINES[v].l.flatMap(e => (e[3] ? [' (droite)', ' (gauche)'] : ['']).flatMap(z => [{ n: 'Prépare-toi', t: 'Ensuite : ' + e[0].toLowerCase() + z, s: 5, r: 1 }, { n: e[0] + z, t: e[1], s: e[2], a: Anim.cle(e[0], e[1]) }])), () => { draw(); toast('Routine terminée.'); }),
  demo: v => { const [n, t, f] = v.split('|'), e = $('#plein'); e.hidden = false; document.body.style.overflow = 'hidden'; e.innerHTML = `<div class="etape">${n}</div><div class="demo" id="g-a"></div><p style="font-size:20px">${t}</p><p class="mut">Plus facile : ${f.toLowerCase()}. En orange : la zone qui travaille.</p><div style="flex:1"></div><a class="btn" style="background:#26303D;text-decoration:none" href="https://www.youtube.com/results?search_query=${encodeURIComponent(n + ' exercice renforcement course à pied')}" target="_blank" rel="noopener">Chercher un exemple filmé</a><button class="btn or" data-a="demoX">Fermer</button>`; Anim.joue($('#g-a'), Anim.cle(n, t), false, n); },
  demoX: () => { Anim.stop(); $('#plein').hidden = true; document.body.style.overflow = ''; },
  gSuite: () => gd && suivant(), gPause: () => { if (!gd) return; if (gd.p) { gd.fin = Date.now() + gd.p; gd.p = 0; } else gd.p = Math.max(1, gd.fin - Date.now()); $('#g-p').textContent = gd.p ? 'Reprendre' : 'Pause'; }, gStop: () => finGuide(false),
  repriseCourse: () => { const x = lireCourse(); if (x) demarre(S.sessions.find(s => s.id === x.sid) || null, x); }, finirCourse: () => { const x = lireCourse(); if (!x) return; run = { s: S.sessions.find(s => s.id === x.sid) || null, st: x.st, acc: x.acc, t0: 0, pts: x.pts }; A.finir(); }, oublieCourse: () => { oublie(); draw(); },
  repos1: () => { run = { repos: true, st: [], t0: Date.now(), acc: 0, pts: [] }; bip(); $('#plein').hidden = false; $('#plein').innerHTML = '<div class="etape">Repos</div><div class="num chr" id="r-t">1:00</div><div style="flex:1"></div><button class="btn" data-a="fermer">Passer</button>'; tick = setInterval(maj, 250); },
  fermer: ferme, courir: v => demarre(S.sessions.find(s => s.id === v)), libre: () => demarre(null),
  pause: () => { if (run.t0) { run.acc += Date.now() - run.t0; run.t0 = 0; run.brk = true; $('#r-p').textContent = 'Reprendre'; say('Pause'); } else { run.t0 = Date.now(); $('#r-p').textContent = 'Pause'; say('Reprise'); } },
  poursuivre: () => { if (!run) return; run.suite = { e: ecoule(), km: run.km || 0 }; $('#r-fin').hidden = true; for (const k of ['#r-x', '#r-a', '#r-g', '#r-s']) $(k).hidden = false; say('On continue. Termine quand tu veux.'); maj(); gardeCourse(); },
  passer: () => { let a = 0; for (let i = 0; i <= run.i && i < run.st.length; i++) a += i < run.i ? run.st[i].s : 0; const x = run.st[run.i]; if (x) { const e = ecoule(); run.st = run.st.map((y, k) => k === run.i ? { ...y, s: Math.max(0.01, e - a) } : y); run.i = -2; maj(); } },
  finir: () => { oublie(); const sec = ecoule(), pts = run.pts, T = pts.length > 1 ? E.track(pts) : null, s = run.s; ferme(); say('Séance terminée'); tmpTrace = { km: T ? T.km : 0, sec, dplus: T?.dplus || 0, fc: 0, splits: T?.splits || [], trace: T ? reduit(pts) : null, date: today() }; go('noter', { id: s ? s.id : '' }); if (!T) { const k = $('#f-lkm'); if (k) k.value = ''; } },
  prop: v => { const [id, i, r] = v.split('|'), l = S.logs.find(x => x.id === id), p = l.a.props[i]; p.rep = r; if (r === 'oui') S.sessions = E.apply(S.sessions, p.ch.filter(c => !done(S.sessions.find(s => s.id === c.id) || {}))); save(); draw(); toast(r === 'oui' ? 'Ton plan est modifié.' : 'Ton plan ne change pas.'); },
  suppr: v => { if (ui.sup !== v) { ui.sup = v; draw(); return; } annuleAuto(S.logs.find(l => l.id === v)); S.logs = S.logs.filter(l => l.id !== v); imgEcrit(v, null); save(); go('suivi', { sup: 0 }); },
  partager: async v => { const l = S.logs.find(x => x.id === v), t = `${E.num(l.km)} km en ${duree(l.min * 60)}${l.dplus ? ', ' + l.dplus + ' m D+' : ''}. Allure ${E.fmtPace(l.min * 60 / l.km)} /km.`; try { await navigator.clipboard.writeText(t); toast('Résumé copié. Colle-le dans ton groupe.'); } catch { go('copie', { ct: 'Résumé', cx: t }); } },
  copier: async () => { const t = $('#cop'); try { await navigator.clipboard.writeText(t.value); toast('Copié.'); } catch { t.select(); toast('Texte sélectionné : copie-le.'); } },
  sauver: async () => { S.sauve = today(); const ok = await donne('coach-sauvegarde.json', JSON.stringify({ ...S, images: IMG }), 'application/json', 'Ta sauvegarde'); if (ok) { save(); if (ui.v !== 'copie') draw(); } },
  agenda: () => donne('plan-course.ics', ics(), 'text/calendar', 'Ton plan au format calendrier'),
  effacer: () => { if (!ui.eff) { ui.eff = 1; draw(); return; } S = vide(); meteo = null; for (const k in IMG) delete IMG[k]; for (const k of [KEY, RK, BK, MK]) try { localStorage.removeItem(k); } catch {} dbEcrit(null); go('accueil', { eff: 0 }); },
  reprise: () => { S.stop = false; S.p.avis = true; save(); draw(); },
  repas: v => { ui.repas = v; draw(); }, menu: v => { ui[v] = (ui[v] || 0) + 1; draw(); },
  geo: () => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => { S.lieu = { lat: +p.coords.latitude.toFixed(1), lon: +p.coords.longitude.toFixed(1), nom: 'Ta position' }; save(); chargeMeteo(true); }, () => { meteo = { err: 'Position refusée. Indique plutôt une ville.' }; draw(); }, { timeout: 15000 }) : 0,
  meteoMan: v => { const [k, d] = v.split('|'), b = { d, t: 12, at: 12, vent: 5, pluie: 0, code: 0, gel: false }; S.meteoMan = { ...b, ...({ chaud: { at: 28 }, gel: { gel: true, at: 0 }, vent: { vent: 65 }, orage: { code: 95 }, pluie: { pluie: 3 } }[k] || {}) }; save(); draw(); },
  meteoRe: () => { meteo = null; draw(); chargeMeteo(true); },
  lieuX: () => { S.lieu = null; meteo = null; save(); draw(); },
  meteoRaz: () => { S.meteoMan = null; save(); draw(); }
};
A.coller = async () => { try { importe(await navigator.clipboard.readText()); } catch { const d = $('#vue details'); if (d) d.open = true; toast("Colle le texte dans la zone « Coller à la main »."); } };
A.rd = v => { ui.rd = v; draw(); };
A.rdOui = () => { const r = E.reporter(S.p, S.sessions, [...S.renfo, ...S.logs.map(l => l.sid)], today(), ui.rd || E.addD(today(), 1)); if (r.err) return; S.sessions = r.sessions; save(); toast('Ta semaine est réorganisée.'); go('home', { rd: '' }); };
A.formeOui = () => { const al = E.alleger(S.p, S.sessions.filter(s => !done(s)), today()); if (al) S.sessions = E.apply(S.sessions, al.ch); save(); draw(); toast('Ta séance est allégée.'); };
A.formeNon = () => { S.sante.refus = today(); save(); draw(); toast('Ton plan ne change pas.'); };
A.santeRaz = () => { S.sante = null; save(); go('suivi'); toast('Mesures effacées.'); };
function importe(txt) { const d = E.lireSante(txt); if (!d) return toast("Aucune mesure reconnue. Vérifie les titres du raccourci."); S.sante = { ...d, date: today() }; if (d.poids[0]) S.p.poids = d.poids[0]; autoForme(); save(); go('suivi'); toast('Mesures importées.'); }
A.modeForme = () => { S.reprise = S.race?.date && E.diff(S.race.date, today()) <= 14 && E.diff(S.race.date, today()) >= 0 ? E.addD(S.race.date, 8) : ''; S.race = { type: 'forme', nom: 'Garder la forme', date: '', km: 0, dplus: 0 }; rebuild(); go('plan', { sem: 0 }); toast('Ton plan sans course est prêt.'); };
A.chrono = () => { const c = Plus.chrono(S.p, S.logs, today()); if (!c) return; S.p.ref = { km: c.km, sec: c.sec }; rebuild(true); draw(); toast('Allures et plan mis à jour.'); };
A.shoe = v => { for (const x of S.shoes) x.on = x.id === v; save(); draw(); }; A.shoeX = v => { S.shoes = S.shoes.filter(x => x.id !== v); if (S.shoes.length && !S.shoes.some(x => x.on)) S.shoes[0].on = true; save(); draw(); };
A.fond = () => { S.fond = !S.fond; save(); draw(); };
A.gpx = v => { const l = S.logs.find(x => x.id === v); donne('course-' + l.date + '.gpx', Plus.gpx(l, 'Course du ' + l.date), 'application/gpx+xml', 'Ton tracé GPX'); };
A.image = async v => { const l = S.logs.find(x => x.id === v), b = await imagePartage(l), f = new File([b], 'course-' + l.date + '.png', { type: 'image/png' }); try { if (navigator.canShare?.({ files: [f] })) return await navigator.share({ files: [f] }); } catch (e) { if (e.name === 'AbortError') return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; document.body.append(a); a.click(); a.remove(); };
A.check = v => { S.check[v] = !S.check[v]; save(); draw(); };
A.capture = () => $('#fcapture').click();
async function lireCapture(files) {
  const pl = $('#plein'); pl.hidden = false; pl.innerHTML = '<div class="etape">Lecture de ta capture</div><div class="num chr" id="cap-p">0 %</div><p>La première lecture télécharge le lecteur de texte, environ 5 Mo.</p>';
  try {
    let r = { km: 0 }, plan = null;
    for (const f of files.slice(0, 3)) { const x = await Capture.image(f, n => { const e = $('#cap-p'); if (e) e.textContent = n + ' %'; }); if (x.km && !r.km) r = x; else if (!x.km && !plan) plan = f; }
    pl.hidden = true;
    const img = r.km && plan ? await imgReduit(plan).catch(() => null) : null;
    if (!r.km) return toast("Je n'ai pas trouvé la distance et la durée. Essaie une capture du résumé de la course.");
    const d = r.date && r.date <= today() ? r.date : today(), deja = S.logs.find(l => l.date === d && Math.abs(l.km - r.km) <= Math.max(0.3, r.km * 0.06));
    if (deja) { // une seconde capture complète la première
      const plus = (!deja.dplus && r.dplus) || (!deja.fc && r.fc) || (!deja.src && r.min % 1 > 0 && Math.abs(deja.min - r.min) > 0.01 && Math.abs(deja.min - r.min) < 2);
      if (plus) { for (const x of deja.a?.props || []) if (x.rep === 'auto') remet(x); Object.assign(deja, { km: deja.src ? deja.km : r.km, min: deja.src ? deja.min : Math.round(r.min * 100) / 100, dplus: deja.dplus || r.dplus, fc: deja.fc || r.fc, fcmax: deja.fcmax || r.fcmax }); deja.a = E.adapt(S.p, S.sessions, S.logs.filter(x => x.date <= deja.date), deja); if (E.diff(deja.date, today()) <= 2) autoAdapte(deja); else deja.a.props = []; save(); }
      if (img) await imgEcrit(deja.id, img);
      go('analyse', { id: deja.id, sup: 0 }); return toast(plus || img ? 'Course complétée avec ta capture.' : 'Cette course est déjà enregistrée.');
    }
    const s = S.sessions.find(x => isRun(x) && x.date === d && !done(x));
    tmpTrace = { km: r.km, sec: r.min * 60, dplus: r.dplus, fc: r.fc, fcmax: r.fcmax, date: d, capture: true, double: r.double, doute: r.doute, img }; go('noter', { id: s ? s.id : '' });
  } catch { pl.hidden = true; toast(navigator.onLine ? "Lecture impossible. Essaie une autre capture." : 'Connecte-toi à internet pour la première lecture.'); }
}
$('#fcapture').addEventListener('change', e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) lireCapture(f); });
A.carte = v => { ui.carteDe = v; $('#fcarte').click(); };
$('#fcarte').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f || !ui.carteDe) return; try { const ok = await imgEcrit(ui.carteDe, await imgReduit(f)); draw(); toast(ok ? 'Parcours ajouté.' : "La carte n'a pas pu être enregistrée."); } catch { toast('Image illisible.'); } });
A.fexport = () => $('#fexport').click();
A.ressenti = v => { const [id, n] = v.split('|'), l = S.logs.find(x => x.id === id); for (const x of l.a.props) if (x.rep === 'auto') remet(x); l.rpe = +n; l.a = E.adapt(S.p, S.sessions, S.logs, l); autoAdapte(l); save(); draw(); };
A.modifier = v => { const l = S.logs.find(x => x.id === v); tmpTrace = { ...l, sec: l.min * 60, lid: l.id }; go('noter', { id: l.sid || '' }); };
async function importeCourses(file) {
  ui.imp = 0; go('importer');
  try {
    const r = await ImportSante.lire(file, E.addD(today(), -120), n => { ui.imp = n; const e = $('#imp-p'); if (e) e.textContent = n + ' %'; });
    let neuf = 0; const limite = E.addD(today(), -45); let dernier = null;
    for (const c of r.courses) {
      if (S.logs.some(l => l.src === c.debut)) continue;
      const jumeau = S.logs.find(l => !l.src && l.date === c.date && Math.abs(l.km - c.km) <= Math.max(0.5, c.km * 0.08));
      let T = null; if (c.route && c.date >= limite) try { const g = await r.route(c.route); if (g) T = lireTrace(g); } catch {}
      const plus = { src: c.debut, km: c.km, min: Math.round(c.min * 100) / 100, dplus: c.dplus || T?.dplus || 0, fc: c.fc, fcmax: c.fcmax, splits: T?.splits || [], trace: T?.trace || null };
      let l = jumeau; if (l) Object.assign(l, plus);
      else { const s = S.sessions.find(x => isRun(x) && x.date === c.date && !done(x)); l = { id: 'e' + c.debut.replace(/\D/g, ''), sid: s ? s.id : '', date: c.date, rpe: 0, sommeil: 0, douleur: 0, alerte: false, sh: c.date === today() ? (S.shoes.find(x => x.on) || {}).id || '' : '', ...plus }; S.logs.push(l); }
      neuf++; dernier = l;
    }
    for (const l of S.logs) if (l.src && (!l.a || l === dernier)) { l.a = E.adapt(S.p, S.sessions, S.logs.filter(x => x.date <= l.date), l); if (E.diff(l.date, today()) > 2) { l.a.props = []; l.a.notes = l.a.notes.filter(n => !/Rien à changer/.test(n)); } }
    if (r.sante.repos.length || r.sante.vfc.length) S.sante = { ...r.sante, date: today() };
    for (const d of r.force) for (const s of S.sessions) if (s.type === 'force' && s.date === d && !S.renfo.includes(s.id)) S.renfo.push(s.id);
    const mod = (dernier && E.diff(dernier.date, today()) <= 2 ? autoAdapte(dernier) : 0) + autoForme();
    S.imp = today(); save(); ui.imp = null; go('suivi'); toast((mod ? 'Plan adapté. ' : '') + (neuf ? neuf + (neuf > 1 ? ' courses importées.' : ' course importée.') : r.courses.length ? 'Tes courses étaient déjà importées.' : 'Aucune course trouvée ces 4 derniers mois.'));
  } catch (e) { ui.imp = null; go('importer'); toast(e.message === 'ios' ? "Ton iPhone doit être à jour (iOS 16.4 ou plus) pour lire ce fichier." : "Ce fichier n'est pas un export de l'app Santé."); }
}
$('#fexport').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) importeCourses(f); });
// Applique seule les changements proposés ; chaque changement garde de quoi l'annuler.
function applique(x) { const ids = x.ch.map(c => c.id); x.old = S.sessions.filter(s => ids.includes(s.id)); S.sessions = E.apply(S.sessions, x.ch); x.rep = 'auto'; }
function autoAdapte(l) { if (!S.auto || !l?.a?.props) return 0; let n = 0; for (const x of l.a.props) if (!x.rep) { const ids = x.ch.map(c => c.id); if (l.a.props.some(y => y !== x && y.rep === 'auto' && y.ch.some(c => ids.includes(c.id)))) continue; applique(x); n++; } return n; }
function autoForme() { if (!S.auto || !S.sante || S.sante.modif || !E.forme(S.sante).signes.length) return 0; const al = E.alleger(S.p, S.sessions.filter(s => !done(s)), today()); if (!al) return 0; const x = { ch: al.ch, nom: al.s.titre, km: al.km }; applique(x); S.sante.modif = x; return 1; }
const remet = x => { x.old = x.old.filter(s => s.date >= today() && !done(s) && (S.sessions.some(y => y.id === s.id) || x.ch.find(c => c.id === s.id)?.off)); const ids = x.old.map(s => s.id); S.sessions = [...S.sessions.filter(s => !ids.includes(s.id)), ...x.old].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); x.rep = 'non'; };
const annuleAuto = l => { for (const x of l?.a?.props || []) if (x.rep === 'auto') remet(x); };
A.annule = v => { if (v === 'forme') { remet(S.sante.modif); S.sante.refus = today(); } else { const [id, i] = v.split('|'); remet(S.logs.find(l => l.id === id).a.props[i]); } save(); draw(); toast('Changement annulé.'); };
const carteConseils = () => { const c = E.conseils(S.p, S.sessions, S.logs, today()); return c.length ? `<div class="card"><h2>Mes conseils</h2>${c.map(x => `<div><h3>${h(x.t)}</h3><p class="mut">${h(x.d)}</p></div>`).join('')}</div>` : ''; };
const nf = x => { const n = parseFloat(String(x).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
function restaure(txt) {
  const avant = S;
  try {
    const x = JSON.parse(txt, (k, v) => k === '__proto__' ? undefined : typeof v === 'string' ? v.replace(/[<>"&`]/g, '') : v);
    if (x.v !== 1 || !x.p || !x.race || !Array.isArray(x.logs) || !Array.isArray(x.sessions)) throw 0;
    const im = x.images || {}; delete x.images; S = { ...vide(), ...x }; for (const k of ['home', 'plan', 'suivi', 'progres', 'menus', 'profil']) V[k](); for (const l of S.logs) if (imgOK(im[l.id])) imgEcrit(l.id, im[l.id]); save(); toast('Sauvegarde restaurée.'); go('home'); chargeMeteo(true);
  } catch { S = avant; toast("Ce n'est pas une sauvegarde valide."); }
}
const Fm = {
  obj: f => { ui.obj = nf(f.get('oh')) * 3600 + nf(f.get('om')) * 60; draw(); },
  but: f => { S.but = Math.round(nf(f.get('but'))); save(); draw(); }, note: f => { const l = S.logs.find(x => x.id === f.get('id')); l.note = f.get('n').trim(); save(); toast('Note enregistrée.'); },
  calc: f => { ui.calc = { km: nf(f.get('ck')) || 10, h: nf(f.get('ch')), m: nf(f.get('cm')), s: nf(f.get('cs')) }; draw(); },
  shoe: f => { for (const x of S.shoes) x.on = false; S.shoes.push({ id: 's' + Date.now(), nom: f.get('sn').trim(), km0: nf(f.get('sk')), max: 700, on: true }); save(); draw(); toast('Paire ajoutée et utilisée pour tes prochaines courses.'); },
  sante: f => importe(f.get('tx')),
  colle: f => restaure(f.get('tx')),
  profil: f => {
    const g = k => f.get(k), type = g('type'), jours = f.getAll('jours').map(Number); if (jours.length < 2) return toast('Choisis au moins deux jours pour courir.');
    if (type !== 'forme' && (!g('date') || !nf(g('rkm')))) return toast('Indique la date et la distance de ta course.');
    if (type === 'trail' && g('dplus') === '') return toast('Indique le dénivelé de ton trail.');
    const rs = nf(g('refh')) * 3600 + nf(g('refm')) * 60 + nf(g('refs')), rk = nf(g('refkm')), pace = rk ? rs / rk : 0;
    if (rk && rs && (pace < 150 || pace > 900)) return toast('Vérifie ton chrono : cette allure semble impossible.');
    const av = S.p && JSON.stringify([S.p.age, S.p.niveau, S.p.km, S.p.jours, S.p.sante, S.p.avis, S.race]), avRef = S.p && JSON.stringify([S.p.ref, S.p.longest]);
    S.p = { age: nf(g('age')), poids: nf(g('poids')), taille: nf(g('taille')), niveau: g('niveau'), km: nf(g('km')), longest: nf(g('longest')), jours, sante: Object.fromEntries(f.getAll('sante').map(k => [k, true])), avis: !!g('avis'), regime: f.getAll('regime'), ref: rk && rs ? { km: rk, sec: rs } : null };
    S.race = type === 'forme' ? { type, nom: 'Garder la forme', date: '', km: 0, dplus: 0 } : { type, nom: g('nom').trim(), date: g('date'), km: nf(g('rkm')), dplus: type === 'trail' ? nf(g('dplus')) : 0 };
    try { navigator.storage?.persist?.(); } catch {}
    oubliBrouillon();
    if (av === JSON.stringify([S.p.age, S.p.niveau, S.p.km, S.p.jours, S.p.sante, S.p.avis, S.race])) { if (avRef === JSON.stringify([S.p.ref, S.p.longest])) save(); else rebuild(true); toast('Profil mis à jour.'); return go('plan'); }
    S.reprise = ''; rebuild(); toast('Ton plan est prêt.'); go(E.gate(S.p) ? 'home' : 'plan');
  },
  log: f => {
    const km = nf(f.get('lkm')), min = nf(f.get('lh')) * 60 + nf(f.get('lm')) + nf(f.get('lse')) / 60; if (!km || !min) return toast('Indique la distance et la durée.');
    if (min / km < 2.3) return toast('Vérifie la durée : cette allure semble impossible.');
    const l = { id: 'l' + Date.now(), sid: f.get('sid'), date: f.get('ld'), km, min, dplus: nf(f.get('ldp')), fc: nf(f.get('lfc')), rpe: nf(f.get('rpe')), sommeil: nf(f.get('sommeil')), douleur: nf(f.get('douleur')), alerte: !!f.get('alerte'), splits: tmpTrace?.splits || [], sh: (S.shoes.find(x => x.on) || {}).id || '', trace: tmpTrace?.trace || null, fcmax: tmpTrace?.fcmax || 0 };
    if (!l.sid) { const m = S.sessions.find(s => isRun(s) && s.date === l.date && !done(s)); if (m) l.sid = m.id; }
    if (l.sid) { const m = S.sessions.find(s => s.id === l.sid); if (m && Math.abs(E.diff(m.date, l.date)) > 3) l.sid = ''; }
    const old = S.logs.find(x => x.id === f.get('lid')); if (old) { annuleAuto(old); l.src = old.src; l.id = old.id; l.sh = old.sh || l.sh; l.note = old.note; }
    S.logs = S.logs.filter(x => x !== old && (!l.sid || x.sid !== l.sid)); S.logs.push(l); l.a = E.adapt(S.p, S.sessions, S.logs.filter(x => x.date <= l.date), l); if (E.diff(l.date, today()) > 2) l.a.props = []; autoAdapte(l); if (tmpTrace?.img) imgEcrit(l.id, tmpTrace.img); tmpTrace = null;
    if (l.a.stop) { S.stop = true; save(); return go('home'); } save(); go('analyse', { id: l.id, sup: 0 });
  },
  move: f => { const id = f.get('id'), d = f.get('nd'), e = E.move(S.p, S.sessions, id, d); if (e) return toast(e); const s = S.sessions.find(x => x.id === id), nid = d + '-' + s.type; if (d !== s.date && S.sessions.some(x => x.id === nid)) return toast('Une séance du même type existe déjà ce jour-là.'); S.sessions = S.sessions.map(x => x.id === id ? { ...x, date: d, id: nid, modif: true } : x).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0); save(); toast('Séance déplacée.'); go('seance', { id: nid }); },
  ville: async f => { try { const r = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=fr&name=' + encodeURIComponent(f.get('ville'))), d = await r.json(), x = d.results?.[0]; if (!x) return toast('Ville introuvable.'); S.lieu = { lat: +x.latitude.toFixed(1), lon: +x.longitude.toFixed(1), nom: x.name }; save(); chargeMeteo(true); } catch { toast('Recherche impossible sans réseau.'); } }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a]?.(b.dataset.v); });
document.addEventListener('submit', e => { e.preventDefault(); Fm[e.target.dataset.f]?.(new FormData(e.target)); });
document.addEventListener('change', e => { if (e.target.dataset.c === 'voix') { S.voix = e.target.checked; save(); } if (e.target.dataset.k) { S.check[e.target.dataset.k] = e.target.checked; save(); draw(); } if (e.target.dataset.c === 'auto') { S.auto = e.target.checked; save(); } });
$('#ftrace').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { tmpTrace = lireTrace(await f.text()); draw(); toast('Fichier lu : ' + E.num(tmpTrace.km) + ' km.'); } catch { toast('Fichier illisible. Choisis un fichier GPX ou TCX avec horaires.'); } });
$('#fsauve').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) restaure(await f.text()); });
(async () => {
  const a = lsLit(), b = await Promise.race([dbLit(), new Promise(r => setTimeout(r, 2500, null))]);
  const x = [a, b].filter(valide).sort((m, n) => (n.t || 0) - (m.t || 0))[0];
  if (x) { S = { ...vide(), ...x }; save(); }
  if (S.p && formeMode() && !S.sessions.some(x => x.date > E.addD(today(), 14))) rebuild();
  ui.jour = today(); draw(); chargeMeteo();
  imgLit().then(() => { if (['suivi', 'analyse'].includes(ui.v)) draw(); });
  try { if (S.p) navigator.storage?.persist?.(); } catch {}
})();
addEventListener('pagehide', () => { if (S.p && (lsLit()?.t || 0) <= S.t) save(); });
// Télécharge une fois le lecteur de captures (5 Mo), pour qu'il marche sans réseau.
let ocrPret = false;
async function prepareHorsLigne() {
  if (!window.caches || !window.WebAssembly) return;
  const v = a => { try { return WebAssembly.validate(new Uint8Array(a)); } catch { return false; } }, T = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10];
  const m = v([...T, 15, 1, 13, 0, 65, 1, 253, 15, 65, 2, 253, 15, 253, 128, 2, 11]) ? '-relaxedsimd' : v([...T, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11]) ? '-simd' : '';
  try {
    const c = await caches.open('ocr-1');
    for (const f of ['tesseract.min.js', 'worker.min.js', `tesseract-core${m}-lstm.wasm.js`, 'fra.traineddata.gz']) if (!await c.match('ocr/' + f)) await c.add('ocr/' + f);
    ocrPret = !!navigator.serviceWorker?.controller; if (ocrPret && ui.v === 'profil') { const e = $('#hl'); if (e) e.textContent = TXTHL(); }
  } catch {}
}
const TXTHL = () => ocrPret ? 'Prêt sans réseau : tout est sur ton téléphone, lecture des captures comprise.' : 'Préparation du mode sans réseau. Garde une connexion quelques instants.';
setTimeout(prepareHorsLigne, 3000); addEventListener('online', () => { prepareHorsLigne(); if (S.p) chargeMeteo(true); });
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const deja = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(r => { const v = () => r.update().catch(() => {}); document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && v()); setInterval(v, 36e5); }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!deja || majPrete) return; majPrete = true; if (!run && !gd && $('#plein').hidden && ['home', 'plan', 'suivi', 'progres', 'menus', 'accueil'].includes(ui.v)) location.reload(); else toast('Mise à jour prête : elle s\'appliquera au prochain écran.'); });
}
}
