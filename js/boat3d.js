// boat3d.js — illustrazione 3D procedurale di un motoryacht di ~23 m (NON un modello ufficiale Wajer).
// Usa cielo (env.js) e mare (sea.js) procedurali; barca costruita qui da sezioni trasversali.
import * as THREE from 'three';
import { createEnvironment, TIMES, clamp, lerp, smoothstep } from './boat3d/env.js';
import { createSea } from './boat3d/sea.js';

const L = 23.45, B = 5.8;            // dati Wajer 77 (LOA, baglio) da wajer.com
const X0 = -L / 2, X1 = L / 2;
const NS = 16;

// profilo in pianta: semilarghezza al bordo (sheer) e al galleggiamento, u=0 poppa, u=1 prua
function halfW(u) { return u < 0.62 ? B / 2 * (0.93 + 0.07 * Math.sin(u / 0.62 * Math.PI / 2)) : B / 2 * Math.pow(Math.max(0, 1 - (u - 0.62) / 0.38), 0.62) + 0.02; }
function sheerH(u) { return 1.25 + 0.55 * Math.pow(u, 2.2); }          // altezza del bordo sopra l'acqua
function keelD(u) { return -0.95 + 0.5 * Math.pow(u, 3) + (u < 0.06 ? (0.06 - u) * 2 : 0); }

function hullData() {
  const sheer = new Float32Array(NS), wl = new Float32Array(NS);
  for (let i = 0; i < NS; i++) { const u = i / (NS - 1); sheer[i] = halfW(u); wl[i] = halfW(u) * 0.86; }
  return { x0: X0, x1: X1, sheer, wl, entryX: X0 + L * 0.62, sternX: X0 };
}

function buildHull() {
  const N = 48, prof = [[0, 0], [0.18, 0.06], [0.62, 0.35], [0.88, 0.72], [0.9, 0.78], [0.98, 0.9], [1, 1]];
  const P = prof.length, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = X0 + u * L, w = halfW(u), top = sheerH(u), kd = keelD(u);
    for (let s = -1; s <= 1; s += 2) for (let j = 0; j < P; j++) {
      const [a, b] = prof[j];
      pos.push(x, kd + (top - kd) * b, s * w * a);
    }
  }
  const row = P * 2;
  for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) for (let j = 0; j < P - 1; j++) {
    const a = i * row + s * P + j, b = a + 1, c = a + row, d = c + 1;
    if (s === 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  // specchio di poppa
  const base = pos.length / 3;
  for (let s = -1; s <= 1; s += 2) for (let j = 0; j < P; j++) { const [a, b] = prof[j]; pos.push(X0, keelD(0) + (sheerH(0) - keelD(0)) * b, s * halfW(0) * a); }
  for (let j = 0; j < P - 1; j++) idx.push(base + j, base + P + j, base + j + 1, base + j + 1, base + P + j, base + P + j + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function deckShape(inset, u0 = 0, u1 = 1) {
  const sh = new THREE.Shape(), n = 40;
  for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n; const p = [X0 + u * L, Math.max(0.01, halfW(u) - inset)]; i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]); }
  for (let i = n; i >= 0; i--) { const u = u0 + (u1 - u0) * i / n; sh.lineTo(X0 + u * L, -Math.max(0.01, halfW(u) - inset)); }
  return sh;
}

function buildBoat(palette) {
  const g = new THREE.Group();
  const M = (c, r, m, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...extra });
  const mats = {
    hull: M(palette.hull, 0.22, 0.35, { side: THREE.DoubleSide }), boot: M(0xf3efe6, 0.4, 0.05), deck: M(palette.deck, 0.75, 0),
    white: M(0xf4f1ea, 0.35, 0.05), glass: M(0x0a1520, 0.05, 0.9, { envMapIntensity: 1.6 }), glow: M(0x0a1520, 0.1, 0.6, { emissive: 0xffc27a, emissiveIntensity: 0.2 }),
    cushion: M(palette.cushion, 0.9, 0), boot: null, brass: M(palette.brass, 0.25, 1), metal: M(0xc8ccd0, 0.2, 1),
  };
  const hull = new THREE.Mesh(buildHull(), mats.hull); g.add(hull);
  // linea di bordo chiara
  // coperta in teak
  const sheerAvg = (u) => sheerH(u);
  const deckG = new THREE.ExtrudeGeometry(deckShape(0.05), { depth: 0.06, bevelEnabled: false, curveSegments: 4 });
  deckG.rotateX(-Math.PI / 2);
  const deck = new THREE.Mesh(deckG, mats.deck);
  // deformiamo la coperta secondo il cavallino
  const p = deckG.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = (p.getX(i) - X0) / L; p.setY(i, p.getY(i) + sheerAvg(clamp(u, 0, 1)) - 0.02); }
  deckG.computeVertexNormals(); g.add(deck);
  // tuga e parabrezza
  const cab = (u0, u1, inset, h, y0, mat, bevel = 0.18) => {
    const geo = new THREE.ExtrudeGeometry(deckShape(inset, u0, u1), { depth: h, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 4 });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.y = y0; return m;
  };
  const yMid = sheerH(0.5);
  g.add(cab(0.40, 0.70, 0.55, 0.55, yMid, mats.white));
  const glass = cab(0.43, 0.68, 0.62, 0.55, yMid + 0.55, mats.glow, 0.12); g.add(glass);
  const roof = cab(0.30, 0.66, 0.35, 0.08, yMid + 1.15, mats.white, 0.1); g.add(roof);
  // montanti dell'hardtop
  for (const z of [-1, 1]) for (const u of [0.31, 0.37]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), mats.metal);
    post.position.set(X0 + u * L, yMid + 0.6, z * (halfW(u) - 0.45)); g.add(post);
  }
  // prendisole a prua e divani a poppa
  const pad = (u0, u1, inset, y, h = 0.18) => cab(u0, u1, inset, h, y, mats.cushion, 0.08);
  g.add(pad(0.74, 0.88, 0.6, sheerH(0.8) + 0.02));
  g.add(pad(0.10, 0.28, 0.5, sheerH(0.2) + 0.02, 0.32));
  // tavolo e corrimano in ottone (stilizzati)
  const rail = (u0, u1, side) => {
    const pts = []; for (let i = 0; i <= 20; i++) { const u = u0 + (u1 - u0) * i / 20; pts.push(new THREE.Vector3(X0 + u * L, sheerH(u) + 0.45, side * (halfW(u) - 0.08))); }
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.025, 6), mats.brass); g.add(m);
  };
  rail(0.72, 0.99, 1); rail(0.72, 0.99, -1);
  // oblò sullo scafo
  for (const z of [-1, 1]) for (let k = 0; k < 3; k++) {
    const u = 0.5 + k * 0.07, port = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.9, 4, 8), mats.glow);
    port.rotation.z = Math.PI / 2; port.position.set(X0 + u * L, 0.62 + u * 0.25, z * (halfW(u) * 0.97 + 0.01)); g.add(port);
  }
  g.traverse((o) => { if (o.isMesh) { o.layers.enable(1); o.castShadow = false; } });
  return { group: g, mats };
}

// Viste: posizione camera relativa alla barca e punto guardato
const VIEWS = {
  hero: { pos: [31, 5.6, 23], look: [-1, 1.4, 0], fov: 38 },
  threeQuarter: { pos: [-22, 6.5, 20], look: [1, 1.5, 0], fov: 36 },
  profile: { pos: [0, 2.4, 34], look: [0, 1.2, 0], fov: 34 },
  stern: { pos: [-30, 4.5, -6], look: [0, 1.5, 0], fov: 36 },
  deck: { pos: [2, 40, 0.01], look: [0, 0, 0], fov: 40 },
  tech: { pos: [0, 2.0, 30], look: [0, 1.2, 0], fov: 36 },
};
const PATH = ['hero', 'threeQuarter', 'profile', 'stern', 'deck'];

const HOTSPOTS = {
  it: [
    { id: 'loa', u: 0.98, y: 2.1, t: 'Lunghezza fuori tutto 23,45 m' },
    { id: 'beam', u: 0.5, y: 2.6, t: 'Baglio 5,80 m' },
    { id: 'helm', u: 0.42, y: 3.2, t: 'Plancia coperta dall’hardtop' },
    { id: 'aft', u: 0.15, y: 2.0, t: 'Pozzetto e area relax a poppa' },
  ],
  en: [
    { id: 'loa', u: 0.98, y: 2.1, t: 'Length overall 23.45 m' },
    { id: 'beam', u: 0.5, y: 2.6, t: 'Beam 5.80 m' },
    { id: 'helm', u: 0.42, y: 3.2, t: 'Helm under the hardtop' },
    { id: 'aft', u: 0.15, y: 2.0, t: 'Aft cockpit and lounge' },
  ],
};

function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

export function createBoatScene(canvas, opts = {}) {
  const noop = () => {};
  const api = { supported: false, TIMES, views: Object.keys(VIEWS), setTimeOfDay: noop, setProgress: noop, setPointer: noop, setView: noop, resize: noop, pause: noop, resume: noop, dispose: noop, setQuality: noop, setMode: noop, setPalette: noop, setLang: noop, getInfo: () => ({}) };
  const fallback = (why) => { canvas.classList.add('is-fallback'); opts.onFallback && opts.onFallback(why); return api; };
  if (!webglOK()) return fallback('no-webgl');

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (e) { return fallback('context'); }

  const mobile = matchMedia('(max-width: 760px)').matches || navigator.maxTouchPoints > 1;
  let quality = opts.quality === 'auto' || !opts.quality ? (mobile ? 'low' : 'high') : opts.quality;
  const dprCap = () => (quality === 'high' ? 1.75 : quality === 'medium' ? 1.4 : 1.15);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, dprCap()));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const palette = Object.assign({ hull: 0x14243a, deck: 0xb08a5c, cushion: 0xe9e1d0, brass: 0xc79a4b }, opts.palette || {});
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 9000);
  camera.layers.enable(1);

  let env, sea;
  try {
    env = createEnvironment(renderer, { hdr: false, noiseSize: quality === 'low' ? 128 : 256, envSize: quality === 'low' ? 64 : 128, clouds: 0.8 });
    sea = createSea(renderer, env, {
      tier: quality === 'low' ? 0 : quality === 'medium' ? 1 : 2, hdr: false,
      seg: quality === 'low' ? 96 : 192, ringsNear: quality === 'low' ? 48 : 90, ringsFar: quality === 'low' ? 24 : 40,
      waveSize: quality === 'low' ? 128 : 256, waveCount: quality === 'low' ? 24 : 48, planar: false, radius: 7000,
    }, hullData());
  } catch (e) { console.warn('boat3d: ambiente non disponibile', e); renderer.dispose(); return fallback('env'); }
  scene.add(env.dome); scene.add(sea.mesh); scene.add(env.dirLight); scene.add(env.dirLight.target);
  const amb = new THREE.HemisphereLight(0xbfd4ff, 0x0b2a3a, 0.5); scene.add(amb);
  scene.environment = env.envTexture;

  const boat = buildBoat(palette);
  const holder = new THREE.Group(); holder.add(boat.group); scene.add(holder);

  let mode = opts.mode || 'hero', tod = opts.timeOfDay ?? TIMES.golden, todShown = -1;
  let progress = 0, progS = 0, px = 0, py = 0, pxs = 0, pys = 0, lang = opts.lang || 'it';
  let viewName = opts.view || null, viewBlend = 0;
  let running = true, visible = true, raf = 0, last = performance.now(), t0 = last, travel = 0, frames = 0, fpsAcc = 0, fps = 60;
  let speed = mode === 'hero' ? 1 : 0, speedS = speed;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpL = new THREE.Vector3(), tmpL2 = new THREE.Vector3();

  // punti caldi
  const layer = opts.hotspotLayer; let hsEls = [];
  function buildHotspots() {
    if (!layer) return;
    layer.innerHTML = ''; hsEls = HOTSPOTS[lang].map((h) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'hotspot'; b.dataset.id = h.id;
      b.innerHTML = `<span class="hotspot__dot" aria-hidden="true"></span><span class="hotspot__label">${h.t}</span>`;
      b.addEventListener('click', () => { layer.querySelectorAll('.hotspot').forEach((x) => x.classList.toggle('is-open', x === b && !x.classList.contains('is-open'))); opts.onHotspot && opts.onHotspot(h.id, h); });
      layer.appendChild(b); return { el: b, h };
    });
  }
  buildHotspots();

  function size() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  size();
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; if (visible && running) loop(); }); io.observe(canvas);
  const onVis = () => { if (!document.hidden && running && visible) loop(); };
  document.addEventListener('visibilitychange', onVis);

  function camFor(name, out, look) { const v = VIEWS[name]; out.set(...v.pos); look.set(...v.look); return v.fov; }

  function frame(now) {
    raf = 0;
    if (!running || !visible || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const time = (now - t0) / 1000;
    frames++; fpsAcc += dt; if (fpsAcc > 1) { fps = frames / fpsAcc; frames = 0; fpsAcc = 0; if (opts.quality === 'auto' && fps < 28 && quality !== 'low') { quality = 'low'; renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap())); size(); } }

    progS += (progress - progS) * Math.min(1, dt * 4);
    pxs += (px - pxs) * Math.min(1, dt * 3); pys += (py - pys) * Math.min(1, dt * 3);
    speedS += (speed - speedS) * Math.min(1, dt * 1.5);
    travel += speedS * 12 * dt;              // ~23 nodi illustrativi

    if (Math.abs(todShown - tod) > 0.0005) { todShown += (tod - todShown) * (todShown < 0 ? 1 : Math.min(1, dt * 3)); env.update(todShown); renderer.toneMappingExposure = env.state.exposure; if (frames % 4 === 0) env.renderEnvMap(); }
    env.uniforms.uTime.value = time;
    const night = clamp(env.state.night || 0, 0, 1);
    boat.mats.glow.emissiveIntensity = 0.15 + night * 2.2;
    sea.uniforms.uSpeedK.value = speedS;
    sea.update(time, travel, 0);
    sea.renderWaves();

    // assetto della barca sulle onde
    const hb = sea.height(X1 * 0.7, 0), hs = sea.height(X0 * 0.7, 0), hp = sea.height(0, 2.4), hst = sea.height(0, -2.4);
    const lift = speedS * 0.35;
    holder.position.y = (hb + hs + hp + hst) / 4 * 0.6 + lift;
    holder.rotation.z = Math.atan2(hb - hs, L * 0.7) * 0.6 + speedS * 0.045;
    holder.rotation.x = Math.atan2(hst - hp, 4.8) * 0.5;

    // camera lungo il percorso dello scroll
    const seg = clamp(progS, 0, 1) * (PATH.length - 1), i = Math.min(PATH.length - 2, Math.floor(seg)), f = smoothstep(0, 1, seg - i);
    const fa = camFor(PATH[i], tmpA, tmpL), fb = camFor(PATH[i + 1], tmpB, tmpL2);
    tmpA.lerp(tmpB, f); tmpL.lerp(tmpL2, f); let fov = lerp(fa, fb, f);
    if (viewName) { viewBlend = Math.min(1, viewBlend + dt * 1.2); const fv = camFor(viewName, tmpB, tmpL2); const k = smoothstep(0, 1, viewBlend); tmpA.lerp(tmpB, k); tmpL.lerp(tmpL2, k); fov = lerp(fov, fv, k); }
    // deriva lenta e parallasse
    const orbit = Math.sin(time * 0.07) * 0.06 + pxs * 0.18;
    const ca = Math.cos(orbit), sa = Math.sin(orbit), x = tmpA.x * ca - tmpA.z * sa, z = tmpA.x * sa + tmpA.z * ca;
    camera.position.set(x, Math.max(1.2, tmpA.y - pys * 1.5 + Math.sin(time * 0.5) * 0.12), z);
    camera.lookAt(tmpL); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (camera.aspect < 1.2) { const k = clamp(1.2 / camera.aspect, 1, 1.75); camera.position.sub(tmpL).multiplyScalar(k).add(tmpL); camera.lookAt(tmpL); }

    const cw = canvas.clientWidth || 1, ch = canvas.clientHeight || 1;
    const shift = camera.aspect > 1.1 ? 0.2 * (1 - smoothstep(0.02, 0.3, progS)) * (viewName ? 1 - smoothstep(0, 1, viewBlend) : 1) : 0;
    const vshift = camera.aspect < 1 ? 0.3 * (1 - smoothstep(0.02, 0.3, progS)) * (viewName ? 1 - smoothstep(0, 1, viewBlend) : 1) : 0;
    if (shift > 0.001 || vshift > 0.001) camera.setViewOffset(cw, ch, -shift * cw, vshift * ch, cw, ch); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
    renderer.render(scene, camera);

    if (hsEls.length) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      for (const { el, h: hh } of hsEls) {
        tmpB.set(X0 + hh.u * L, hh.y, 0); holder.localToWorld(tmpB); tmpB.project(camera);
        el.style.transform = `translate(${(tmpB.x * 0.5 + 0.5) * w}px, ${(-tmpB.y * 0.5 + 0.5) * h}px)`;
        el.style.opacity = tmpB.z < 1 ? '' : '0';
      }
    }
    if (!api._ready) { api._ready = true; opts.onReady && opts.onReady(api); }
    loop();
  }
  function loop() { if (!raf) raf = requestAnimationFrame(frame); }

  Object.assign(api, {
    supported: true,
    setTimeOfDay(t) { tod = clamp(+t, 0, 1); },
    setProgress(p) { progress = clamp(+p, 0, 1); },
    setPointer(x, y) { px = clamp(x, -1, 1); py = clamp(y, -1, 1); },
    setView(n) { if (n === null || n === 'scroll') { viewName = null; viewBlend = 0; return; } if (VIEWS[n]) { viewName = n; viewBlend = 0; } },
    resize: size,
    pause() { running = false; },
    resume() { if (!running) { running = true; last = performance.now(); loop(); } },
    setQuality(q) { quality = q; renderer.setPixelRatio(Math.min(devicePixelRatio, dprCap())); size(); },
    setMode(m) { mode = m; speed = m === 'hero' ? 1 : 0; },
    setPalette(p) { if (p.hull) boat.mats.hull.color.set(p.hull); if (p.deck) boat.mats.deck.color.set(p.deck); if (p.brass) boat.mats.brass.color.set(p.brass); },
    setLang(l) { lang = l === 'en' ? 'en' : 'it'; buildHotspots(); },
    getInfo() { return { fps: Math.round(fps), quality, pixelRatio: renderer.getPixelRatio() }; },
    dispose() { running = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); sea.dispose(); env.dispose(); renderer.dispose(); },
  });
  env.update(tod); todShown = tod; renderer.toneMappingExposure = env.state.exposure; env.renderEnvMap();
  loop();
  return api;
}
