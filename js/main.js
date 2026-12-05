// main.js — interazioni del sito dimostrativo (nessuna richiesta di rete esterna).
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const Q = new URLSearchParams(location.search);
const DEBUG = Q.has('debug');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---------- lingua ---------- */
let lang = Q.get('lang') || localStorage.getItem('w77-lang') || ((navigator.language || 'it').startsWith('it') ? 'it' : 'en');
function setLang(l) {
  lang = l; html.lang = l; localStorage.setItem('w77-lang', l);
  scene && scene.setLang(l);
  renderRoute(currentRoute); renderGallery(); renderCredits();
}
$('.lang').addEventListener('click', () => setLang(lang === 'it' ? 'en' : 'it'));
html.lang = lang;

/* ---------- menu mobile ---------- */
const menuBtn = $('.menu'), mnav = $('#mnav');
menuBtn.addEventListener('click', () => { const open = mnav.hidden; mnav.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); });
mnav.addEventListener('click', (e) => { if (e.target.closest('a')) { mnav.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); } });

/* ---------- ora del giorno: luce di tutto il sito ---------- */
let scene = null;
const todName = (t) => (t < 0.17 || t >= 0.87 ? 'night' : t < 0.3 ? 'dawn' : t < 0.7 ? 'noon' : 'golden');
let tod = Q.has('ora') ? Math.min(1, Math.max(0, +Q.get('ora'))) : 0.765;
function setTod(t) {
  tod = t; html.dataset.tod = todName(t);
  $$('.tod button').forEach((b) => b.setAttribute('aria-pressed', String(todName(+b.dataset.t) === todName(t))));
  scene && scene.setTimeOfDay(t);
  const meta = $('meta[name="theme-color"]'); meta && meta.setAttribute('content', todName(t) === 'night' ? '#0a1622' : '#0b1a2a');
}
$$('.tod button').forEach((b) => b.addEventListener('click', () => setTod(+b.dataset.t)));
setTod(tod);

/* ---------- barra ---------- */
const bar = $('.bar'), stage = $('.stage'), hero = $('#hero'), boatSec = $('#barca');
let ticking = false;
function onScroll() {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    const endBoat = boatSec.offsetTop + boatSec.offsetHeight;
    bar.classList.toggle('is-solid', y > endBoat - 80);
    const p = Math.min(1, Math.max(0, y / Math.max(1, endBoat - vh)));
    scene && scene.setProgress(p);
    const off = y > endBoat - vh * 0.2;
    stage.classList.toggle('is-off', off);
    if (scene) off ? scene.pause() : scene.resume();
    const inBoat = y > boatSec.offsetTop - vh * 0.3 && y < endBoat - vh;
    stage.classList.toggle('show-hs', inBoat);
  });
}
addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onScroll);

/* ---------- scena 3D (caricata dopo il primo disegno) ---------- */
async function start3D() {
  const canvas = $('#scene');
  if (Q.get('3d') === '0') return;
  try {
    const { createBoatScene } = await import('./boat3d.js');
    scene = createBoatScene(canvas, {
      mode: 'hero', quality: Q.get('q') || 'auto', timeOfDay: tod, lang, hotspotLayer: $('#hotspots'),
      onReady() { stage.classList.add('is-live'); if (reduce) setTimeout(() => scene.pause(), 600); },
      onFallback() { stage.classList.add('is-fallback'); },
    });
    onScroll();
  } catch (e) { console.warn('3D non disponibile', e); }
}
(window.requestIdleCallback || ((f) => setTimeout(f, 200)))(start3D, { timeout: 900 });

$$('.views button').forEach((b) => b.addEventListener('click', () => {
  $$('.views button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  scene && scene.setView(b.dataset.view);
}));

/* puntatore e giroscopio */
addEventListener('pointermove', (e) => { if (scene && e.pointerType === 'mouse') scene.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
const gyroBtn = $('.gyro');
if ('DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches && !reduce) {
  gyroBtn.hidden = false;
  gyroBtn.addEventListener('click', async () => {
    try { if (typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return; } } catch { return; }
    addEventListener('deviceorientation', (e) => { if (scene && e.gamma != null) scene.setPointer(Math.max(-1, Math.min(1, e.gamma / 30)), Math.max(-1, Math.min(1, (e.beta - 45) / 30))); });
    gyroBtn.hidden = true;
  });
}

/* ---------- cursore bussola ---------- */
if (fine && !reduce) {
  const c = $('.compass'), needle = $('.compass .needle');
  document.body.classList.add('has-compass');
  let lx = 0, ly = 0, ang = 0;
  addEventListener('pointermove', (e) => {
    const dx = e.clientX - lx, dy = e.clientY - ly;
    if (dx * dx + dy * dy > 16) { const target = Math.atan2(dx, -dy) * 180 / Math.PI; let d = ((target - ang + 540) % 360) - 180; ang += d; needle.style.transform = `rotate(${ang}deg)`; lx = e.clientX; ly = e.clientY; }
    document.body.classList.add('moved');
    c.style.transform = `translate(${e.clientX - c.offsetWidth / 2}px, ${e.clientY - c.offsetHeight / 2}px)`;
    c.classList.toggle('is-hover', !!e.target.closest('a, button, summary, input, select, textarea'));
  }, { passive: true });
}

/* ---------- rivelazioni ---------- */
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('.reveal, .exp__fig').forEach((el) => (DEBUG || reduce ? el.classList.add('is-in') : io.observe(el)));

/* contatori delle specifiche */
const fmt = (v, d) => v.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', { minimumFractionDigits: d, maximumFractionDigits: d });
const cio = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return; cio.unobserve(e.target);
  const el = e.target, to = +el.dataset.count, d = (el.dataset.count.split('.')[1] || '').length;
  if (reduce || DEBUG) { el.textContent = fmt(to, d); return; }
  const t0 = performance.now();
  const step = (now) => { const k = Math.min(1, (now - t0) / 1400), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = fmt(v, d); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}), { threshold: .6 });
$$('[data-count]').forEach((el) => cio.observe(el));

/* ---------- mappa e itinerari ---------- */
const NS = 'http://www.w3.org/2000/svg';
const ROUTES = {
  smeralda: {
    pts: [[590, 506], [598, 503], [608, 512], [607, 528], [603, 544], [612, 537], [624, 536], [642, 537], [643, 560], [640, 578], [634, 588], [631, 595], [628, 606], [618, 616], [606, 617], [598, 613], [596, 622], [586, 627], [601, 636], [601, 652], [596, 654], [590, 650]],
    view: [470, 430, 280, 300],
    it: { t: 'Costa Smeralda', s: 'Le spiagge più celebri, senza fretta, fino al pranzo a Cala Petra Ruja.' },
    en: { t: 'Costa Smeralda', s: 'The most celebrated beaches, unhurried, ending with lunch at Cala Petra Ruja.' },
    stops: [
      ['Porto Cervo', 41.13472, 9.53266, 'Partenza dalla marina', 'Departure from the marina'],
      ['Grande Pevero', 41.11247, 9.54603, 'Primo bagno tra scogli di granito', 'First swim among granite rocks'],
      ['Romazzino', 41.0985, 9.56547, 'Acqua bassa e chiara', 'Shallow, clear water'],
      ['Spiaggia del Principe', 41.08918, 9.56185, 'Sosta alla fonda', 'Anchored stop'],
      ['Capriccioli', 41.0794, 9.55211, 'Calette e isolotti', 'Coves and islets'],
      ['Cala di Volpe', 41.08802, 9.542, 'Il golfo più riparato', 'The most sheltered bay', 'l'],
      ['Cala Petra Ruja', 41.0603, 9.5323, 'Nikki Beach, su prenotazione', 'Nikki Beach, on reservation', 'l'],
    ],
  },
  arcipelago: {
    pts: [[590, 506], [598, 503], [597, 485], [591, 466], [583, 449], [552, 408], [533, 374], [530, 362], [530, 340], [518, 318], [500, 303], [470, 288], [445, 265], [420, 266], [395, 255], [378, 236], [371, 229], [368, 246], [356, 252], [362, 285], [360, 320], [352, 345], [338, 347], [332, 344], [345, 352], [363, 372], [368, 380], [392, 381], [411, 378], [430, 377], [447, 378], [452, 398], [447, 418], [446, 430], [458, 441], [470, 447], [490, 456], [510, 455], [560, 447], [584, 453], [592, 468], [598, 488], [598, 503]],
    view: [290, 190, 360, 360],
    it: { t: 'Arcipelago di La Maddalena', s: 'Granito rosa, acqua di cristallo e le regole del Parco Nazionale.' },
    en: { t: 'La Maddalena Archipelago', s: 'Pink granite, crystal water and the National Park’s rules.' },
    stops: [
      ['Porto Cervo', 41.13472, 9.53266, 'Partenza verso nord', 'Heading north'],
      ['Cala Coticcio · Caprera', 41.21885, 9.48446, 'Una delle cale più fotografate', 'One of the most photographed coves'],
      ['Budelli', 41.27932, 9.35677, 'La Spiaggia Rosa, solo da lontano', 'The Pink Beach, from a distance only', 'l'],
      ['Cala Santa Maria', 41.29379, 9.37191, 'Sosta secondo le regole del Parco', 'Stop under Park rules'],
      ['Cala Corsara · Spargi', 41.23058, 9.34483, 'Bagno nel pomeriggio', 'Afternoon swim', 'l'],
      ['Porto Cervo', 41.13472, 9.53266, 'Rientro a sud di Caprera', 'Return south of Caprera'],
    ],
  },
  tavolara: {
    pts: [[590, 506], [598, 503], [612, 509], [646, 513], [652, 545], [668, 582], [697, 600], [735, 680], [770, 748], [772, 790], [776, 900], [783, 934], [770, 940], [764, 947], [772, 957], [805, 966], [820, 984]],
    view: [540, 470, 380, 560],
    it: { t: 'Tavolara e Molara', s: 'Verso sud, fino al profilo inconfondibile di Tavolara.' },
    en: { t: 'Tavolara & Molara', s: 'South, to Tavolara’s unmistakable silhouette.' },
    stops: [
      ['Porto Cervo', 41.13472, 9.53266, 'Partenza lungo la costa', 'Departure along the coast'],
      ['Mortorio', 41.07673, 9.60351, 'Isolotto al largo della Costa Smeralda', 'Islet off the Costa Smeralda'],
      ['Capo Figari', 40.99814, 9.65461, 'Falesie sopra Golfo Aranci', 'Cliffs above Golfo Aranci'],
      ['Tavolara', 40.89151, 9.67442, 'Sosta nell’Area Marina Protetta, secondo le regole', 'Stop in the Marine Protected Area, under its rules'],
      ['Molara', 40.86796, 9.72669, 'Acque chiare verso sud', 'Clear water to the south'],
    ],
  },
};
let currentRoute = 'smeralda', mapReady = false;
const M = () => window.MAPDATA;
const proj = (lat, lon) => [(lon - M().lon0) * M().kx, (M().lat1 - lat) * M().ky];
function nm(pts) {
  let d = 0; const m = M();
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const lat = m.lat1 - (y0 + y1) / 2 / m.ky;
    const dx = (x1 - x0) / m.kx * 60 * Math.cos(lat * Math.PI / 180), dy = (y1 - y0) / m.ky * 60;
    d += Math.hypot(dx, dy);
  }
  return d;
}
function el(tag, attrs, parent) { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; }
let gRoute, gStops;
function buildMap() {
  if (mapReady || !M()) return;
  const svg = $('#mapsvg'), m = M();
  svg.setAttribute('viewBox', ROUTES.smeralda.view.join(' '));
  svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  el('path', { d: m.land, class: 'land-glow' }, svg);
  el('path', { d: m.land, class: 'land' }, svg);
  for (const k in m.isl) el('path', { d: m.isl[k], class: 'isl' }, svg);
  if (m.park) el('path', { d: m.park, class: 'park' }, svg);
  const labels = [['Caprera', 41.212, 9.47], ['La Maddalena', 41.225, 9.405], ['Tavolara', 40.912, 9.71], ['Costa Smeralda', 41.095, 9.505], ['Molara', 40.862, 9.735]];
  labels.forEach(([t, la, lo]) => { const [x, y] = proj(la, lo); const tx = el('text', { x, y, class: 'lbl', 'text-anchor': 'middle' }, svg); tx.textContent = t; });
  const [sx, sy] = proj(41.05, 9.75); const sea = el('text', { x: sx, y: sy, class: 'lbl lbl--sea' }, svg); sea.textContent = 'MAR TIRRENO';
  gRoute = el('g', {}, svg); gStops = el('g', {}, svg);
  mapReady = true;
}
let animRaf = 0;
function mapScale() { const svg = $('#mapsvg'), vb = svg.viewBox.baseVal, r = svg.getBoundingClientRect(); if (!vb || !r.width) return 1; return Math.max(vb.width / r.width, vb.height / r.height); }
function renderRoute(id) {
  currentRoute = id; buildMap();
  const r = ROUTES[id], L = r[lang], card = $('#routecard');
  const dist = nm(r.pts), hours = dist / 25;
  const nf = (v, d = 0) => v.toLocaleString(lang === 'it' ? 'it-IT' : 'en-GB', { maximumFractionDigits: d, minimumFractionDigits: d });
  card.innerHTML = `<p class="eyebrow">${lang === 'it' ? 'Giornata' : 'Day'} ${({ smeralda: 'I', arcipelago: 'II', tavolara: 'III' })[id]}</p>
    <h3>${L.t}</h3><p>${L.s}</p>
    <p class="meta"><span><b>≈ ${nf(dist)}</b>${lang === 'it' ? 'miglia sulla rotta disegnata' : 'nm along the drawn route'}</span><span><b>≈ ${nf(hours, 1)}</b>${lang === 'it' ? 'ore di moto a 25 nodi' : 'hours under way at 25 kn'}</span></p>
    <ol>${r.stops.map((s) => `<li><span>${s[0]}<small>${lang === 'it' ? s[3] : s[4]}</small></span></li>`).join('')}</ol>
    <p class="fine">${lang === 'it' ? 'Rotta indicativa, non nautica; distanze e tempi stimati, soste escluse.' : 'Indicative, non-nautical route; distances and times are estimates, stops excluded.'}</p>`;
  if (!mapReady) return;
  const svg = $('#mapsvg');
  // vista: adatta al formato del riquadro
  const [vx, vy, vw, vh] = r.view; svg.setAttribute('viewBox', `${vx} ${vy} ${vw} ${vh}`);
  gRoute.innerHTML = ''; gStops.innerHTML = '';
  const d = 'M' + r.pts.map((p) => p.join(',')).join(' L');
  el('path', { d, class: 'route-bg' }, gRoute);
  const path = el('path', { d, class: 'route' }, gRoute);
  const len = path.getTotalLength();
  const dot = el('circle', { r: 4 * mapScale(), class: 'boatdot' }, gRoute);
  path.style.strokeWidth = 2.6 * mapScale();
  $$('#mapsvg .lbl').forEach((t) => { t.style.fontSize = (t.classList.contains('lbl--sea') ? 12 : 15) * mapScale() + 'px'; t.style.strokeWidth = 3 * mapScale() + 'px'; });
  r.stops.forEach((s, i) => {
    const [x, y] = proj(s[1], s[2]);
    if (i === r.stops.length - 1 && s[0] === r.stops[0][0]) return;
    const g = el('g', { class: 'stop', style: 'opacity:0' }, gStops); g.dataset.i = i;
    const k = mapScale();
    el('circle', { cx: x, cy: y, r: 4.5 * k }, g);
    const left = s[5] === 'l';
    const t = el('text', { x: x + (left ? -9 : 9) * k, y: y + 4 * k, 'text-anchor': left ? 'end' : 'start', style: `font-size:${13 * k}px;stroke-width:${3 * k}px` }, g); t.textContent = s[0];
  });
  path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
  cancelAnimationFrame(animRaf);
  const stopsEls = $$('.stop', gStops);
  const dur = reduce || DEBUG ? 1 : 3200, t0 = performance.now();
  const step = (now) => {
    const k = Math.min(1, (now - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    path.style.strokeDashoffset = len * (1 - e);
    const pt = path.getPointAtLength(len * e); dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y);
    stopsEls.forEach((g, i) => { if (e >= i / Math.max(1, stopsEls.length - 1) - 0.02) g.style.opacity = 1; });
    if (k < 1) animRaf = requestAnimationFrame(step);
  };
  animRaf = requestAnimationFrame(step);
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => {
  $$('.tabs button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  renderRoute(b.dataset.route);
}));
const mio = new IntersectionObserver((es) => { if (es[0].isIntersecting) { mio.disconnect(); renderRoute(currentRoute); } }, { threshold: .25 });
addEventListener('DOMContentLoaded', () => { buildMap(); renderRoute(currentRoute); });
if (document.readyState !== 'loading') { buildMap(); }
mio.observe($('#map'));

/* ---------- galleria ---------- */
const GAL = [
  ['maddalena-arcipelago-graniti-dall-alto', 'Arcipelago di La Maddalena, graniti dall’alto', 'La Maddalena Archipelago, granite from above'],
  ['porto-cervo-marina', 'La marina di Porto Cervo', 'Porto Cervo marina'],
  ['caprera-cala-coticcio-dall-alto', 'Cala Coticcio, Caprera', 'Cala Coticcio, Caprera'],
  ['tavolara-acqua-trasparente', 'Acqua trasparente a Tavolara', 'Clear water at Tavolara'],
  ['grande-pevero-scogli-mare-turchese', 'Grande Pevero, scogli e turchese', 'Grande Pevero, rocks and turquoise'],
  ['cala-di-volpe-veduta-aerea', 'Cala di Volpe dall’alto', 'Cala di Volpe from above'],
  ['ostriche-e-bollicine', 'Ostriche e bollicine', 'Oysters and bubbles'],
  ['la-maddalena-barche-acqua-turchese', 'Barche alla fonda nell’Arcipelago', 'Boats at anchor in the Archipelago'],
  ['tavola-a-bordo-al-tramonto', 'Una tavola a bordo, al tramonto', 'A table aboard at sunset'],
  ['porto-cervo-architettura-bouganville', 'Porto Cervo, architetture e bouganville', 'Porto Cervo, architecture and bougainvillea'],
  ['maddalena-acqua-cristallina-graniti', 'Acqua cristallina tra i graniti', 'Crystal water among granite'],
  ['tramonto-porto-rotondo', 'Tramonto su Porto Rotondo', 'Sunset over Porto Rotondo'],
  ['yacht-veloce-acqua-cristallina', 'Velocità sull’acqua chiara (immagine d’atmosfera)', 'Speed over clear water (mood image)'],
  ['chiaro-di-luna-sul-mare', 'Chiaro di luna sul mare', 'Moonlight on the sea'],
];
function credFor(id) { const C = window.CREDITI || {}; return C[id] || null; }
function renderGallery() {
  const g = $('#gal');
  g.innerHTML = GAL.map(([id, it, en], i) => {
    const c = credFor(id) || {};
    const cap = (lang === 'it' ? c.alt_it : c.alt_en) || (lang === 'it' ? it : en);
    return `<figure class="reveal is-in"><img loading="lazy" decoding="async" src="img/${id}-1280.webp" srcset="img/${id}-640.webp 640w, img/${id}-1280.webp 1280w${i % 5 === 0 ? `, img/${id}-1920.webp 1920w` : ''}" sizes="${i % 5 === 0 ? '(max-width: 900px) 100vw, 50vw' : '(max-width: 900px) 50vw, 25vw'}" alt="${esc(cap)}">
    <figcaption><span>${esc(cap)}</span>${c.autore ? `<small>${esc(c.autore)} · ${esc(c.fonte || '')}</small>` : ''}</figcaption></figure>`;
  }).join('');
}
renderGallery();

/* ---------- crediti ---------- */
const USED = ['bollicine-versate-vista-mare', 'crudo-di-pesce-sul-mare', ...GAL.map((g) => g[0])];
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
function renderCredits() {
  const ol = $('#credits');
  ol.innerHTML = USED.map((id) => {
    const c = credFor(id);
    if (!c) return `<li>${id}: <mark class="ph">${lang === 'it' ? 'attribuzione da completare' : 'attribution to be completed'}</mark></li>`;
    const link = c.url && /^https:\/\//.test(c.url) ? ` — <a href="${esc(c.url)}" rel="noopener noreferrer" target="_blank">${lang === 'it' ? 'fonte' : 'source'}</a>` : '';
    return `<li>${esc(c.titolo || id)} — ${esc(c.autore || '?')} (${esc(c.fonte || '')}) — ${esc(c.licenza || '?')}${link}</li>`;
  }).join('');
}
renderCredits();

/* ---------- modulo dimostrativo ---------- */
const form = $('#form');
const MSG = {
  it: { req: 'Campo obbligatorio.', name: 'Inserisci almeno 2 caratteri.', mail: 'Inserisci un indirizzo e-mail valido.', date: 'Scegli una data da oggi in poi.', guests: 'Indica un numero di ospiti tra 1 e 12.', ok: 'Conferma di aver letto la nota.' },
  en: { req: 'Required field.', name: 'Enter at least 2 characters.', mail: 'Enter a valid e-mail address.', date: 'Choose a date from today onwards.', guests: 'Enter between 1 and 12 guests.', ok: 'Please confirm you have read the note.' },
};
const today = new Date(); today.setHours(0, 0, 0, 0);
$('#f-date').min = today.toISOString().slice(0, 10);
function check(input) {
  const m = MSG[lang]; let err = '';
  const v = input.type === 'checkbox' ? input.checked : input.value.trim();
  if (input.id === 'f-name' && (v.length < 2)) err = v ? m.name : m.req;
  if (input.id === 'f-mail' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) err = v ? m.mail : m.req;
  if (input.id === 'f-date' && (!v || new Date(v) < today)) err = v ? m.date : m.req;
  if (input.id === 'f-guests' && !(+v >= 1 && +v <= 12)) err = v ? m.guests : m.req;
  if (input.id === 'f-ok' && !v) err = m.ok;
  input.setAttribute('aria-invalid', err ? 'true' : 'false');
  const p = $(`.err[data-for="${input.id}"]`); if (p) { p.textContent = err; p.id = 'e-' + input.id; input.setAttribute('aria-describedby', p.id); }
  return !err;
}
const fields = ['f-name', 'f-mail', 'f-date', 'f-guests', 'f-ok'].map((id) => $('#' + id));
fields.forEach((f) => f.addEventListener('blur', () => f.value && check(f)));
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const ok = fields.map(check).every(Boolean);
  if (!ok) { fields.find((f) => f.getAttribute('aria-invalid') === 'true').focus(); return; }
  const box = $('#formok'); box.hidden = false; box.focus();
  form.querySelector('button[type="submit"]').disabled = true;
});

/* ---------- debug: salto a una sezione ---------- */
if (DEBUG && Q.get('sezione')) {
  const target = document.getElementById(Q.get('sezione'));
  html.style.scrollBehavior = 'auto';
  if (target) { const go = () => { scrollTo(0, target.offsetTop + (+Q.get('dy') || 0)); onScroll(); }; go(); addEventListener('load', go); setTimeout(go, 300); }
}
onScroll();
