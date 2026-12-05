// boat3d/env.js — cielo, sole, luna, ora del giorno e mappa d'ambiente.
// Modello solare ILLUSTRATIVO: latitudine di Porto Cervo (41°08′ N), declinazione di metà luglio.
// Nessuna allocazione dopo l'avvio: tutto scrive in oggetti già creati.
import * as THREE from 'three';

const D2R = Math.PI / 180;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const LAT = 41.13 * D2R, DECL = 20.6 * D2R;
const SL = Math.sin(LAT), CL = Math.cos(LAT), SD = Math.sin(DECL), CD = Math.cos(DECL);

// Ore utili (0..1 = ora solare / 24)
export const TIMES = Object.freeze({
  dawn: 0.205, morning: 0.34, noon: 0.5, afternoon: 0.66,
  golden: 0.765, sunset: 0.797, dusk: 0.825, night: 0.93,
});

let _el = 0, _az = 0;
function solar(t) {
  const h = (t - 0.5) * Math.PI * 2;
  const up = SL * SD + CL * CD * Math.cos(h);
  const south = CD * Math.cos(h) * SL - SD * CL;
  const west = CD * Math.sin(h);
  _el = Math.asin(clamp(up, -1, 1));
  _az = Math.atan2(-west, -south); // azimut bussola (da nord verso est)
}
solar(TIMES.golden);
const AZ_GOLDEN = _az;
// Direzione del sole all'ora dorata nel sistema della scena (barca con prua a +X):
// a poppa, un poco a sinistra, così la vista «hero» lo ha in quadro dietro la barca.
const THETA_GOLDEN = 199 * D2R;

const L = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

// Chiavi per altezza del sole (gradi). Colori lineari HDR.
const KEYS = [
  { el: -18, zen: L(0x010309), hor: L(0x060c1b), sunHor: L(0x060c1b), band: 0.0, glow: L(0x000000), disc: L(0x000000), light: L(0x000000), night: 1.0, venus: 0.0, hexp: 2.0, exposure: 1.5, cloudLit: L(0x0d1526), cloudDark: L(0x03050b) },
  { el: -10, zen: L(0x030817), hor: L(0x0e1a36), sunHor: L(0x23284c), band: 0.55, glow: L(0x3a3050, 0.05), disc: L(0x000000), light: L(0x000000), night: 0.9, venus: 0.0, hexp: 2.1, exposure: 1.42, cloudLit: L(0x1b2440), cloudDark: L(0x050810) },
  { el: -5, zen: L(0x0a1738), hor: L(0x283a68), sunHor: L(0xc65a36, 0.9), band: 0.85, glow: L(0xff7438, 0.22), disc: L(0x000000), light: L(0x000000), night: 0.4, venus: 0.55, hexp: 2.3, exposure: 1.26, cloudLit: L(0xb45f6c, 0.9), cloudDark: L(0x171d3a) },
  { el: -1.5, zen: L(0x18305f), hor: L(0x66688f), sunHor: L(0xff7636, 1.5), band: 0.95, glow: L(0xff7e3c, 0.55), disc: L(0xff4a14, 6), light: L(0xff6a30, 0.25), night: 0.06, venus: 0.95, hexp: 2.5, exposure: 1.1, cloudLit: L(0xff8566, 1.3), cloudDark: L(0x35355a) },
  { el: 1.5, zen: L(0x234682), hor: L(0x9c88a0), sunHor: L(0xff9c4c, 2.1), band: 0.95, glow: L(0xff9644, 1.0), disc: L(0xff5a1c, 34), light: L(0xff7a38, 1.7), night: 0.0, venus: 0.8, hexp: 2.6, exposure: 1.0, cloudLit: L(0xffae6c, 1.9), cloudDark: L(0x56465f) },
  { el: 6, zen: L(0x2c5ea2), hor: L(0xc8ab96), sunHor: L(0xffc078, 2.1), band: 0.85, glow: L(0xffb463, 1.15), disc: L(0xffa040, 64), light: L(0xffa55a, 2.7), night: 0.0, venus: 0.3, hexp: 2.9, exposure: 0.95, cloudLit: L(0xffd6a4, 1.7), cloudDark: L(0x776d84) },
  { el: 12, zen: L(0x2e6cb8), hor: L(0xd2c9b4), sunHor: L(0xffdea8, 1.6), band: 0.6, glow: L(0xffd69c, 0.95), disc: L(0xffd08a, 96), light: L(0xffc88e, 3.4), night: 0.0, venus: 0.05, hexp: 3.1, exposure: 0.9, cloudLit: L(0xfff0d6, 1.5), cloudDark: L(0x8d8c9c) },
  { el: 25, zen: L(0x2769c2), hor: L(0xb8d3e8), sunHor: L(0xfff0d4, 1.15), band: 0.35, glow: L(0xfff0d8, 0.7), disc: L(0xfff2d8, 130), light: L(0xffe8c8, 4.0), night: 0.0, venus: 0.0, hexp: 3.3, exposure: 0.86, cloudLit: L(0xffffff, 1.35), cloudDark: L(0x9eaaba) },
  { el: 62, zen: L(0x1d5cc0), hor: L(0xa6cbec), sunHor: L(0xffffff, 1.0), band: 0.2, glow: L(0xffffff, 0.55), disc: L(0xfffaf0, 160), light: L(0xfff6e6, 4.4), night: 0.0, venus: 0.0, hexp: 3.5, exposure: 0.82, cloudLit: L(0xffffff, 1.3), cloudDark: L(0xa8b6c8) },
];
const COLS = ['zen', 'hor', 'sunHor', 'glow', 'disc', 'light', 'cloudLit', 'cloudDark'];
const NUMS = ['band', 'night', 'venus', 'hexp', 'exposure'];

const MOON_DIR = new THREE.Vector3(
  Math.cos(27 * D2R) * Math.cos(226 * D2R), Math.sin(27 * D2R), Math.cos(27 * D2R) * Math.sin(226 * D2R),
).normalize();
const MOON_LIGHT = L(0x9cb4ea, 0.34);
const MOON_DISC = L(0xe8eeff, 3.2);
const DAWN_TINT = L(0xff86a2, 1.0); // l'alba è un poco più rosa del tramonto

// ------------------------------------------------------------------ GLSL condiviso
export const SKY_GLSL = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uMoonDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunHorizon;
uniform vec3 uGlow;
uniform vec3 uDisc;
uniform vec3 uMoonDisc;
uniform vec4 uSkyA;      // x banda al tramonto, y notte, z cintura di Venere, w esponente orizzonte
uniform vec3 uCloudLit;
uniform vec3 uCloudDark;
uniform vec4 uCloud;     // x copertura, y quantità, z tempo
uniform sampler2D tNoise;
uniform float uTime;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}

// Gradiente del cielo con alone del sole, arco del crepuscolo e cintura di Venere (senza disco).
vec3 skyBase(vec3 d, out float cosT, out float sunAz) {
  float h = clamp(d.y, 0.0, 1.0);
  float k = 1.0 - h;
  vec3 col = mix(uZenith, uHorizon, pow(k, uSkyA.w));
  cosT = dot(d, uSunDir);
  vec2 dz = d.xz / max(length(d.xz), 1e-4);
  vec2 sz = uSunDir.xz / max(length(uSunDir.xz), 1e-4);
  sunAz = dot(dz, sz) * 0.5 + 0.5;
  float a2 = sunAz * sunAz;
  float k2 = k * k;
  float k6 = k2 * k2 * k2;
  float band = k6 * mix(0.12, 1.0, a2 * sunAz);
  col = mix(col, uSunHorizon, clamp(band * uSkyA.x, 0.0, 1.0));
  col += uGlow * (k2 * a2 * a2 * 0.2);
  float c = max(cosT, 0.0);
  float c2 = c * c;
  float c8 = c2 * c2; c8 *= c8;
  float c64 = c8 * c8; c64 *= c64; c64 *= c64;
  col += uGlow * (c8 * 0.15 + c64 * 0.5);
  float anti = (1.0 - sunAz) * (1.0 - sunAz);
  float bv = uSkyA.z * anti;
  float lum = dot(uHorizon, vec3(0.3333));
  float e = (h - 0.15) / 0.09;
  col = mix(col, vec3(1.22, 0.64, 0.74) * lum, bv * 0.5 * exp(-e * e));
  col = mix(col, uZenith * 1.2 + vec3(0.0, 0.003, 0.010), bv * 0.5 * (1.0 - smoothstep(0.0, 0.085, h)));
  return col;
}

// Velature alte illuminate dal sole. taps: 1 (riflesso) oppure 3 (cielo).
vec4 skyClouds(vec3 d, float cosT, float sunAz, const int taps) {
  float h = d.y;
  if (uCloud.y < 0.002 || h < 0.004) return vec4(0.0);
  vec2 uv = d.xz / (h + 0.11);
  uv = vec2(uv.x * 0.92 + uv.y * 0.34, uv.y * 0.44 - uv.x * 0.13);
  vec2 w = vec2(uCloud.z * 0.0042, uCloud.z * 0.0016);
  float n = texture2D(tNoise, uv * 0.105 + w).r;
  if (taps > 1) {
    n = n * 0.62 + texture2D(tNoise, uv * 0.27 - w * 1.7).g * 0.27 + texture2D(tNoise, uv * 0.81 + w * 3.1).r * 0.11;
  }
  float cov = 1.0 - uCloud.x;
  float cl = smoothstep(cov, cov + 0.26, n);
  cl *= smoothstep(0.008, 0.11, h) * (1.0 - smoothstep(0.5, 0.92, h)) * uCloud.y;
  float thick = smoothstep(cov + 0.05, cov + 0.5, n);
  float lit = clamp(0.22 + 0.78 * sunAz * sqrt(sunAz), 0.0, 1.0);
  vec3 col = mix(uCloudLit, uCloudDark, clamp(thick * 0.75 + (1.0 - lit) * 0.55, 0.0, 1.0));
  float c = max(cosT, 0.0);
  float c4 = c * c; c4 *= c4;
  col += uGlow * (c4 * c4 * 0.7 * (1.0 - thick));
  return vec4(col, cl);
}

// Cielo per i riflessi sull'acqua: niente disco, niente stelle.
vec3 skyReflect(vec3 d) {
  float cosT; float sunAz;
  vec3 col = skyBase(d, cosT, sunAz);
  #ifdef SKY_REFLECT_CLOUDS
  vec4 cl = skyClouds(d, cosT, sunAz, 1);
  col = mix(col, cl.rgb, cl.a);
  #endif
  float cm = max(dot(d, uMoonDir), 0.0);
  float cm8 = cm * cm; cm8 *= cm8; cm8 *= cm8;
  col += uMoonDisc * (cm8 * cm8 * 0.012);
  return col;
}

float skyStars(vec3 d) {
  vec3 p = d * 170.0;
  vec3 ip = floor(p);
  vec3 fp = fract(p) - 0.5;
  float rnd = hash13(ip);
  float on = step(0.9905, rnd);
  float size = 0.16 + 0.26 * fract(rnd * 91.7);
  float m = 1.0 - smoothstep(0.0, size, length(fp));
  float tw = 0.72 + 0.28 * sin(uTime * (1.6 + 4.0 * fract(rnd * 53.1)) + rnd * 400.0);
  return on * m * m * (0.35 + 0.65 * fract(rnd * 37.3)) * tw;
}

// Cielo completo (cupola).
vec3 skyDome(vec3 d) {
  float cosT; float sunAz;
  vec3 col = skyBase(d, cosT, sunAz);
  float h = max(d.y, 0.0);
  if (uSkyA.y > 0.01) {
    float st = skyStars(d) * uSkyA.y * smoothstep(0.02, 0.22, h);
    col += vec3(0.9, 0.95, 1.0) * st * 1.6;
  }
  // luna
  float cm = dot(d, uMoonDir);
  float am = acos(clamp(cm, -1.0, 1.0));
  float mr = 0.021;
  float md = 1.0 - smoothstep(mr * 0.9, mr, am);
  float mare = 0.8 + 0.2 * texture2D(tNoise, d.xz * 7.0 + 0.3).g;
  col = mix(col, uMoonDisc * mare, md * step(0.0001, uMoonDisc.b));
  col += uMoonDisc * (exp(-am * am / (mr * mr * 9.0)) * 0.05 + exp(-am * am / (mr * mr * 160.0)) * 0.012);
  // nuvole
  vec4 cl = skyClouds(d, cosT, sunAz, 3);
  col = mix(col, cl.rgb, cl.a);
  // disco del sole
  float as = acos(clamp(cosT, -1.0, 1.0));
  float sr = 0.0125;
  float sd = 1.0 - smoothstep(sr * 0.88, sr, as);
  float vis = smoothstep(-0.014, 0.004, d.y) * (1.0 - cl.a * 0.85);
  col += uDisc * (sd + exp(-as * as / (sr * sr * 6.0)) * 0.05) * vis;
  return col;
}
`;

const DOME_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = position;
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
  gl_Position = p.xyww;
}
`;

const DOME_FRAG = /* glsl */`
precision highp float;
varying vec3 vDir;
${SKY_GLSL}
#ifdef ENV_MODE
uniform vec3 uSeaBody;
uniform vec3 uLight;
#endif
void main() {
  vec3 d = normalize(vDir);
  vec3 col;
  #ifdef ENV_MODE
    if (d.y < 0.0) {
      // metà inferiore della mappa d'ambiente: mare approssimato (corpo + riflesso del cielo + scia del sole)
      vec3 r = normalize(vec3(d.x, -d.y + 0.02, d.z));
      float cT; float sA;
      vec3 s = skyBase(r, cT, sA);
      float f = 0.03 + 0.97 * pow(1.0 - r.y, 5.0);
      col = mix(uSeaBody, s, f * 0.8);
      float g = max(dot(r, uSunDir), 0.0);
      float g16 = g * g; g16 *= g16; g16 *= g16; g16 *= g16;
      col += uLight * (g16 * g16 * 0.35);
    } else {
      col = min(skyDome(d), vec3(14.0));
    }
  #else
    col = skyDome(d);
  #endif
  float dn = hash12(gl_FragCoord.xy + fract(uTime) * 37.0) - 0.5;
  #ifdef HDR_OUT
    col += dn * (0.0004 + 0.010 * pow(max(dot(col, vec3(0.3333)), 0.0), 0.6));
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifndef HDR_OUT
    gl_FragColor.rgb += dn / 255.0;
  #endif
}
`;

// Rumore frattale ripetibile (R e G indipendenti) per nuvole, schiuma e caustiche.
function makeNoiseTexture(size) {
  const data = new Uint8Array(size * size * 4);
  const rand = (() => { let s = 1234567; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const layers = [];
  for (let ch = 0; ch < 2; ch++) {
    const octs = [];
    for (let o = 0; o < 5; o++) {
      const n = 4 << o; // celle per lato
      const g = new Float32Array(n * n);
      for (let i = 0; i < g.length; i++) g[i] = rand();
      octs.push({ n, g });
    }
    layers.push(octs);
  }
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      for (let ch = 0; ch < 2; ch++) {
        let v = 0, amp = 0.5, norm = 0;
        const octs = layers[ch];
        for (let o = 0; o < octs.length; o++) {
          const { n, g } = octs[o];
          const fx = (x / size) * n, fy = (y / size) * n;
          const x0 = Math.floor(fx), y0 = Math.floor(fy);
          const tx = fade(fx - x0), ty = fade(fy - y0);
          const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
          const a = g[y0 * n + x0], b = g[y0 * n + x1], c = g[y1 * n + x0], d = g[y1 * n + x1];
          v += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
          norm += amp; amp *= 0.52;
        }
        v /= norm;
        v = clamp((v - 0.5) * 1.9 + 0.5, 0, 1); // più contrasto
        data[i + ch] = Math.round(v * 255);
      }
      data[i + 2] = Math.round(rand() * 255); // rumore bianco
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crea cielo, luci e mappa d'ambiente.
 * @param {THREE.WebGLRenderer} renderer
 * @param {{hdr:boolean, noiseSize:number, envSize:number, clouds:number}} cfg
 */
export function createEnvironment(renderer, cfg) {
  const tNoise = makeNoiseTexture(cfg.noiseSize || 256);
  const C = () => new THREE.Color(0, 0, 0);
  const uniforms = {
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonDir: { value: MOON_DIR.clone() },
    uZenith: { value: C() }, uHorizon: { value: C() }, uSunHorizon: { value: C() },
    uGlow: { value: C() }, uDisc: { value: C() }, uMoonDisc: { value: C() },
    uSkyA: { value: new THREE.Vector4(0, 0, 0, 3) },
    uCloudLit: { value: C() }, uCloudDark: { value: C() },
    uCloud: { value: new THREE.Vector4(0.46, cfg.clouds ?? 0.85, 0, 0) },
    tNoise: { value: tNoise },
    uTime: { value: 0 },
    // condivisi con il mare
    uLight: { value: C() }, uMoonLight: { value: C() }, uAmbient: { value: C() },
    uSeaBody: { value: C() },
  };
  const defines = {};
  if (cfg.hdr) defines.HDR_OUT = 1;

  const geo = new THREE.SphereGeometry(1, 40, 20);
  const material = new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  });
  const dome = new THREE.Mesh(geo, material);
  dome.frustumCulled = false;
  dome.renderOrder = -1000;
  dome.matrixAutoUpdate = false;

  // scena separata per la mappa d'ambiente (cielo sopra, mare approssimato sotto)
  const envMaterial = new THREE.ShaderMaterial({
    uniforms, defines: { ...defines, ENV_MODE: 1 }, vertexShader: DOME_VERT, fragmentShader: DOME_FRAG,
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
  });
  const envScene = new THREE.Scene();
  const envDome = new THREE.Mesh(geo, envMaterial);
  envDome.frustumCulled = false;
  envScene.add(envDome);
  const halfFloat = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const cubeRT = new THREE.WebGLCubeRenderTarget(cfg.envSize || 128, {
    type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  const cubeCam = new THREE.CubeCamera(0.1, 10, cubeRT);

  // luce diretta (sole o luna) per la barca
  const dirLight = new THREE.DirectionalLight(0xffffff, 1);
  dirLight.layers.enable(1);
  dirLight.target.layers.enable(1);

  const state = {
    t: -1, sunEl: 0, night: 0, exposure: 1, lightIsMoon: false,
    sunDir: uniforms.uSunDir.value, moonDir: uniforms.uMoonDir.value,
    lightDir: new THREE.Vector3(0, 1, 0),
    seaDeep: new THREE.Color(0x03182b), // corpo dell'acqua (impostato dal mare)
  };
  const tmp = { zen: [0, 0, 0], hor: [0, 0, 0], sunHor: [0, 0, 0], glow: [0, 0, 0], disc: [0, 0, 0], light: [0, 0, 0], cloudLit: [0, 0, 0], cloudDark: [0, 0, 0], band: 0, night: 0, venus: 0, hexp: 3, exposure: 1 };

  function update(t) {
    state.t = t;
    solar(t);
    const el = _el, theta = THETA_GOLDEN + (_az - AZ_GOLDEN);
    const ce = Math.cos(el);
    state.sunDir.set(ce * Math.cos(theta), Math.sin(el), ce * Math.sin(theta));
    const elDeg = el / D2R;
    state.sunEl = elDeg;

    let i = 0;
    while (i < KEYS.length - 2 && elDeg > KEYS[i + 1].el) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const f = smoothstep(a.el, b.el, elDeg);
    for (let c = 0; c < COLS.length; c++) {
      const n = COLS[c], va = a[n], vb = b[n], o = tmp[n];
      o[0] = lerp(va[0], vb[0], f); o[1] = lerp(va[1], vb[1], f); o[2] = lerp(va[2], vb[2], f);
    }
    for (let c = 0; c < NUMS.length; c++) { const n = NUMS[c]; tmp[n] = lerp(a[n], b[n], f); }

    // alba: tinta più rosa sull'orizzonte del sole
    const am = t < 0.5 ? smoothstep(14, 3, elDeg) * smoothstep(-9, -2, elDeg) * 0.4 : 0;
    if (am > 0) {
      const lum = (tmp.sunHor[0] + tmp.sunHor[1] + tmp.sunHor[2]) / 3 * 1.5;
      for (let c = 0; c < 3; c++) tmp.sunHor[c] = lerp(tmp.sunHor[c], DAWN_TINT[c] * lum, am);
    }

    uniforms.uZenith.value.setRGB(tmp.zen[0], tmp.zen[1], tmp.zen[2]);
    uniforms.uHorizon.value.setRGB(tmp.hor[0], tmp.hor[1], tmp.hor[2]);
    uniforms.uSunHorizon.value.setRGB(tmp.sunHor[0], tmp.sunHor[1], tmp.sunHor[2]);
    uniforms.uGlow.value.setRGB(tmp.glow[0], tmp.glow[1], tmp.glow[2]);
    uniforms.uDisc.value.setRGB(tmp.disc[0], tmp.disc[1], tmp.disc[2]);
    uniforms.uCloudLit.value.setRGB(tmp.cloudLit[0], tmp.cloudLit[1], tmp.cloudLit[2]);
    uniforms.uCloudDark.value.setRGB(tmp.cloudDark[0], tmp.cloudDark[1], tmp.cloudDark[2]);
    uniforms.uSkyA.value.set(tmp.band, tmp.night, tmp.venus, tmp.hexp);

    const night = tmp.night;
    state.night = night;
    state.exposure = tmp.exposure;
    const cut = smoothstep(-1.8, 2.5, elDeg);
    uniforms.uLight.value.setRGB(tmp.light[0] * cut, tmp.light[1] * cut, tmp.light[2] * cut);
    const mk = smoothstep(0.25, 0.95, night);
    uniforms.uMoonLight.value.setRGB(MOON_LIGHT[0] * mk, MOON_LIGHT[1] * mk, MOON_LIGHT[2] * mk);
    uniforms.uMoonDisc.value.setRGB(MOON_DISC[0] * mk, MOON_DISC[1] * mk, MOON_DISC[2] * mk);
    uniforms.uAmbient.value.setRGB(
      tmp.zen[0] * 0.5 + tmp.hor[0] * 0.5, tmp.zen[1] * 0.5 + tmp.hor[1] * 0.5, tmp.zen[2] * 0.5 + tmp.hor[2] * 0.5,
    );
    // corpo del mare visto nella mappa d'ambiente
    const amb = uniforms.uAmbient.value, lg = uniforms.uLight.value, sd = state.seaDeep;
    const up = Math.max(state.sunDir.y, 0);
    uniforms.uSeaBody.value.setRGB(
      sd.r * (amb.r * 1.6 + lg.r * (0.1 + 0.35 * up)) * 1.4,
      sd.g * (amb.g * 1.6 + lg.g * (0.1 + 0.35 * up)) * 1.4,
      sd.b * (amb.b * 1.6 + lg.b * (0.1 + 0.35 * up)) * 1.4,
    );

    // luce diretta: il più forte tra sole e luna
    const sunL = lg.r + lg.g + lg.b, moonL = uniforms.uMoonLight.value;
    const moonS = moonL.r + moonL.g + moonL.b;
    if (sunL >= moonS) {
      state.lightIsMoon = false;
      state.lightDir.copy(state.sunDir);
      if (state.lightDir.y < 0.035) { state.lightDir.y = 0.035; state.lightDir.normalize(); }
      dirLight.color.copy(lg); dirLight.intensity = 1;
    } else {
      state.lightIsMoon = true;
      state.lightDir.copy(state.moonDir);
      dirLight.color.copy(moonL); dirLight.intensity = 1;
    }
    dirLight.position.copy(state.lightDir).multiplyScalar(60);
    dirLight.target.position.set(0, 0, 0);
    dirLight.updateMatrixWorld();
    dirLight.target.updateMatrixWorld();
  }

  function renderEnvMap() {
    const rt = renderer.getRenderTarget();
    cubeCam.update(renderer, envScene);
    cubeRT.texture.needsPMREMUpdate = true;
    renderer.setRenderTarget(rt);
  }

  function dispose() {
    geo.dispose(); material.dispose(); envMaterial.dispose(); tNoise.dispose(); cubeRT.dispose();
  }

  return { uniforms, dome, dirLight, state, update, renderEnvMap, envTexture: cubeRT.texture, tNoise, dispose };
}
