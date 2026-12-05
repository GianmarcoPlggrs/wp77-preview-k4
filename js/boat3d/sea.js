// boat3d/sea.js — mare procedurale: onde di Gerstner (vertici), spettro animato su texture (dettaglio),
// riflesso del cielo e della barca, scia, schiuma, fondale chiaro alla fonda, foschia.
import * as THREE from 'three';
import { SKY_GLSL, clamp } from './env.js';

const TAU = Math.PI * 2;
const fl = (x) => { const s = Number(x).toFixed(6); return s.indexOf('.') < 0 ? s + '.0' : s; };

// Onde lunghe: [lunghezza m, ampiezza m, direzione gradi (da +X verso +Z)]
export const WAVES = [[38, 0.22, 150], [23, 0.13, 172], [14, 0.075, 128], [9.0, 0.045, 196], [5.6, 0.024, 110]].map(([lambda, amp, deg], i) => {
  const k = TAU / lambda, a = deg * Math.PI / 180;
  return { k, om: Math.sqrt(9.81 * k), amp, dx: Math.cos(a), dz: Math.sin(a), ph0: i * 1.7 + 0.4 };
});
const NW = WAVES.length;
export const WRAP = 200; // periodo comune (m) delle coordinate di texture

const WAVE_GLSL = WAVES.map((w, i) => `
  f = ${fl(w.k)} * (${fl(w.dx)} * p.x + ${fl(w.dz)} * p.z) + uWavePh[${i}];
  s = sin(f); c = cos(f);
  disp += vec3(${fl(w.dx * w.amp)} * c, ${fl(w.amp)} * s, ${fl(w.dz * w.amp)} * c);
  slope += vec2(${fl(w.dx * w.k * w.amp)}, ${fl(w.dz * w.k * w.amp)}) * c;`).join('');

const HULL_GLSL = /* glsl */`
uniform float uHullS[16];
uniform float uHullW[16];
uniform vec4 uHullX;   // x poppa, 1/lunghezza, x prua, altezza media dello scafo
uniform vec2 uWakeX;   // x d'ingresso in acqua (in planata), x dello specchio di poppa
float hullSheer(float x) {
  float u = clamp((x - uHullX.x) * uHullX.y, 0.0, 1.0) * 15.0;
  int i = int(min(floor(u), 14.0));
  return mix(uHullS[i], uHullS[i + 1], u - float(i));
}
float hullWl(float x) {
  float u = clamp((x - uHullX.x) * uHullX.y, 0.0, 1.0) * 15.0;
  int i = int(min(floor(u), 14.0));
  return mix(uHullW[i], uHullW[i + 1], u - float(i));
}
float hullMaskS(vec2 p, float soft) {
  float m = 1.0 - smoothstep(-soft, soft, abs(p.y) - hullSheer(p.x));
  return m * smoothstep(uHullX.x - soft, uHullX.x + soft, p.x) * (1.0 - smoothstep(uHullX.z - soft, uHullX.z + soft, p.x));
}
float hullMaskW(vec2 p, float soft) {
  float hb = hullWl(p.x);
  float m = 1.0 - smoothstep(-soft, soft, abs(p.y) - hb);
  return m * step(0.02, hb);
}
// Rilievo della scia (m): baffi divergenti di prua, onde di poppa, solco e rigonfiamento dietro lo specchio.
float wakeH(vec2 p) {
  float az = abs(p.y);
  float xi = uWakeX.x - p.x;
  float et = uWakeX.y - p.x;
  float on1 = smoothstep(-1.0, 2.5, xi);
  float w1 = 0.9 + xi * 0.055;
  float d1 = (az - (1.6 + xi * 0.33)) / w1;
  float k1 = on1 * exp(-xi / 150.0) / (1.0 + xi * 0.04);
  float h = (0.40 * exp(-d1 * d1) - 0.16 * exp(-(d1 + 1.7) * (d1 + 1.7))) * k1;
  float on2 = smoothstep(-1.0, 2.0, et);
  float w2 = 1.0 + et * 0.05;
  float d2 = (az - (2.2 + et * 0.2)) / w2;
  float k2 = on2 * exp(-et / 130.0) / (1.0 + et * 0.05);
  h += 0.24 * exp(-d2 * d2) * k2;
  float cw = az / (1.7 + et * 0.05);
  float e4 = (et - 10.0) / 5.5;
  h += exp(-cw * cw) * on2 * (-0.28 * exp(-et / 4.5) + 0.22 * exp(-e4 * e4));
  return h;
}
`;

const WAKE_FOAM_GLSL = /* glsl */`
// x: maschera di schiuma, y: acqua aerata (turchese chiaro)
vec2 wakeFoam(vec2 p) {
  float az = abs(p.y);
  float xi = uWakeX.x - p.x;
  float et = uWakeX.y - p.x;
  float on1 = smoothstep(-0.5, 2.0, xi);
  float w1 = 0.9 + xi * 0.055;
  float d1 = (az - (1.6 + xi * 0.33)) / w1;
  float arm = exp(-(d1 + 0.2) * (d1 + 0.2) * 1.3) * on1 * exp(-xi / 24.0);
  float hb = hullWl(p.x);
  float sd = az - hb;
  float side = (1.0 - smoothstep(0.0, 0.7 + xi * 0.07, sd)) * step(-0.5, sd) * on1 * (1.0 - smoothstep(-1.0, 1.0, et)) * 0.9;
  float on2 = smoothstep(-0.6, 1.2, et);
  float coreW = 2.5 + et * 0.085;
  float core = (1.0 - smoothstep(0.45, 1.0, az / coreW)) * on2;
  float foamCore = core * exp(-et / 48.0);
  float w2 = 1.0 + et * 0.05;
  float d2 = (az - (2.2 + et * 0.2)) / w2;
  float arm2 = exp(-d2 * d2 * 1.4) * on2 * exp(-et / 28.0) * 0.75;
  float m = max(max(arm, side), max(foamCore, arm2));
  float aer = max(core * exp(-et / 95.0), side * 0.6);
  return vec2(m, aer);
}
`;

const SEA_VERT = /* glsl */`
uniform float uWavePh[${NW}];
uniform float uWaveAmp;
uniform float uSpeedK;
varying vec3 vWorld;
varying vec3 vWave;
varying float vRad;
${HULL_GLSL}
void main() {
  vec3 p = position;
  float r = length(p.xz);
  vRad = r;
  float fade = uWaveAmp * (1.0 - smoothstep(320.0, 950.0, r));
  vec3 disp = vec3(0.0);
  vec2 slope = vec2(0.0);
  float f; float s; float c;
  ${WAVE_GLSL}
  p += disp * fade;
  if (uSpeedK > 0.01 && r < 200.0) p.y += wakeH(p.xz) * uSpeedK;
  vWorld = p;
  vWave = vec3(slope * fade, disp.y * fade);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const SEA_FRAG = /* glsl */`
precision highp float;
#define PI 3.14159265
varying vec3 vWorld;
varying vec3 vWave;
varying float vRad;
${SKY_GLSL}
uniform vec3 uLight;
uniform vec3 uMoonLight;
uniform vec3 uAmbient;
uniform vec3 uLightDir;
uniform vec2 uTravelW;
uniform sampler2D tWaves;
uniform vec3 uSeaDeep;
uniform vec3 uSeaScatter;
uniform vec3 uAqua;
uniform vec4 uDetail;     // forza dei tre strati di dettaglio, varianza delle pendenze lontane
uniform float uSpeedK;
uniform float uShallow;
uniform float uDepth;
uniform vec3 uSand;
uniform vec3 uGrass;
uniform vec3 uAbsorb;
uniform vec3 uKeel;
uniform float uTech;
uniform float uUw;
uniform vec3 uUwColor;
uniform vec2 uFog;        // distanza di foschia, raggio del mare
#ifdef USE_PLANAR
uniform sampler2D tRefl;
uniform mat4 uReflMatrix;
uniform vec2 uReflK;      // intensità, deformazione
#endif
${HULL_GLSL}
${WAKE_FOAM_GLSL}

float glint(vec3 N, vec3 V, vec3 Ld, float s2) {
  vec3 H = normalize(V + Ld);
  float NdH = max(dot(N, H), 0.0);
  float c2 = NdH * NdH;
  float t2 = (1.0 - c2) / max(c2, 1e-4);
  float D = exp(-t2 / s2) / (PI * s2 * c2 * c2);
  float VdH = max(dot(V, H), 0.0);
  float x = 1.0 - VdH;
  float x2 = x * x;
  float F = 0.02 + 0.98 * x2 * x2 * x;
  return min(D * F / (4.0 * max(dot(N, V), 0.12)), 48.0);
}

void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;
  vec2 q = vWorld.xz + uTravelW;

  // --- dettaglio: tre letture dello spettro animato a scale diverse
  vec4 t1 = texture2D(tWaves, q * 0.025);
  vec4 t2 = texture2D(tWaves, vec2(q.y, -q.x) * 0.08 + vec2(0.37, 0.11));
  vec2 sl = (t1.rg - 0.5) * uDetail.x + vec2(-(t2.g - 0.5), t2.r - 0.5) * uDetail.y;
  float hDet = (t1.b - 0.5) * 0.6 + (t2.b - 0.5) * 0.4;
  #if QUALITY > 0
    vec4 t3 = texture2D(tWaves, vec2(0.8 * q.x - 0.6 * q.y, 0.6 * q.x + 0.8 * q.y) * 0.25);
    vec2 s3 = t3.rg - 0.5;
    sl += vec2(0.8 * s3.x + 0.6 * s3.y, -0.6 * s3.x + 0.8 * s3.y) * (uDetail.z * exp(-dist / 60.0));
  #endif

  // --- scia
  float sp = uSpeedK;
  vec2 wkSlope = vec2(0.0);
  vec2 wf = vec2(0.0);
  if (sp > 0.01 && vRad < 200.0) {
    vec2 p = vWorld.xz;
    float h0 = wakeH(p);
    wkSlope = vec2(wakeH(p + vec2(0.4, 0.0)) - h0, wakeH(p + vec2(0.0, 0.4)) - h0) * (sp / 0.4);
    wf = wakeFoam(p) * sp;
  }

  vec2 slope = vWave.xy + sl + wkSlope;
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  float NdV = dot(N, V);
  if (NdV < 0.0) N = normalize(N - V * (NdV * 1.05));
  NdV = max(dot(N, V), 0.02);
  float fx = 1.0 - NdV;
  float fx2 = fx * fx;
  float fres = 0.02 + 0.98 * fx2 * fx2 * fx;

  // --- riflesso: cielo analitico, poi la barca (riflessione planare)
  vec3 R = reflect(-V, N);
  R.y = abs(R.y) + 0.012 + 0.05 * (1.0 - exp(-dist / 900.0));
  R = normalize(R);
  vec3 refl = skyReflect(R);
  #ifdef USE_PLANAR
    if (uReflK.x > 0.0 && vRad < 120.0) {
      vec4 rc = uReflMatrix * vec4(vWorld.x, 0.0, vWorld.z, 1.0);
      vec2 vd = normalize(V.xz + vec2(1e-4));
      float sa = dot(slope, vd);
      float sb = dot(slope, vec2(-vd.y, vd.x));
      vec2 ruv = rc.xy / rc.w + vec2(sb * 0.55, sa * 1.5) * (uReflK.y / max(dist, 4.0));
      vec4 br = texture2D(tRefl, ruv);
      refl = refl * (1.0 - br.a * uReflK.x) + br.rgb * uReflK.x;
    }
  #endif

  // --- scintillio del sole e della luna: lobo che si allarga con la distanza
  float s2 = 0.0011 + uDetail.w * (1.0 - exp(-dist / 240.0));
  vec3 spec = uLight * glint(N, V, uSunDir, s2) * step(-0.02, uSunDir.y);
  spec += uMoonLight * (glint(N, V, uMoonDir, s2 * 1.6) * 2.4);

  // --- corpo dell'acqua
  float up = max(uSunDir.y, 0.0);
  vec3 lightIn = uAmbient * 1.35 + uLight * (0.10 + 0.42 * up) + uMoonLight * 0.5;
  float crest = clamp(vWave.z * 1.5 + hDet * 0.9 + 0.5, 0.0, 1.0);
  float sss = max(dot(V, -uSunDir) * 0.5 + 0.5, 0.0);
  sss = sss * sss * sss * crest;
  vec3 body = (uSeaDeep + uSeaScatter * (0.08 + 0.5 * crest * crest)) * lightIn + uSeaScatter * uLight * (sss * 0.3);

  // ombra della barca sull'acqua
  float shadow = 0.0;
  if (vRad < 60.0) {
    vec2 lo = uLightDir.xz / max(uLightDir.y, 0.16);
    shadow = hullMaskS(vWorld.xz + lo * 1.1, 1.0) * 0.55 + hullMaskS(vec2(vWorld.x + lo.x * 2.6, (vWorld.z + lo.y * 2.6) * 1.35), 1.4) * 0.45;
  }

  // --- acqua bassa e chiara (alla fonda): fondale di sabbia e posidonia, caustiche, ombra sul fondo
  if (uShallow > 0.003) {
    vec3 Ns = normalize(vec3(-slope.x * 0.4, 1.0, -slope.y * 0.4));
    vec3 T = refract(-V, Ns, 0.75);
    float depth = uDepth * (0.82 + 0.36 * texture2D(tNoise, q * 0.005).r);
    float tHit = depth / max(-T.y, 0.14);
    vec2 bed = vWorld.xz + T.xz * tHit;
    vec2 bq = bed + uTravelW;
    float pat = texture2D(tNoise, bq * 0.01).g * 0.72 + texture2D(tNoise, bq * 0.045 + 0.3).r * 0.28;
    float grass = smoothstep(0.55, 0.67, pat);
    float ripple = 0.9 + 0.2 * texture2D(tNoise, bq * vec2(0.9, 0.225)).r;
    vec3 alb = mix(uSand * ripple, uGrass, grass);
    vec2 c1 = texture2D(tWaves, bq * 0.165).rg - 0.5;
    vec2 c2 = texture2D(tWaves, vec2(bq.y, -bq.x) * 0.31 + 0.5).rg - 0.5;
    float ca = 1.0 - smoothstep(0.0, 0.13, length(c1 + vec2(-c2.y, c2.x)));
    float caust = ca * ca * 1.5;
    vec2 lo2 = uLightDir.xz / max(uLightDir.y, 0.22);
    float bsh = hullMaskS(bed + lo2 * (depth + 0.8), 1.4);
    vec3 Lb = uLight * max(uLightDir.y, 0.0) * (0.5 + caust) * (1.0 - 0.8 * bsh) + uAmbient * 1.25 + uMoonLight * 0.7;
    float path = tHit + depth / max(uLightDir.y, 0.3) * 0.55;
    vec3 tr = exp(-uAbsorb * path);
    vec3 shallowCol = alb * Lb * tr * 0.95 + uSeaScatter * lightIn * (1.0 - tr.g) * 0.85;
    body = mix(body, shallowCol, uShallow);
  }
  body *= 1.0 - shadow * 0.42 * (1.0 - uShallow * 0.6);
  // carena immersa intravista sotto la superficie
  if (vRad < 16.0) {
    vec3 Tk = refract(-V, vec3(0.0, 1.0, 0.0), 0.75);
    float um = hullMaskW(vWorld.xz + Tk.xz * (0.45 / max(-Tk.y, 0.2)), 0.22);
    body = mix(body, uKeel * lightIn, um * (0.55 + 0.35 * uShallow));
  }

  // --- schiuma e acqua aerata della scia
  float foam = 0.0;
  if (wf.x > 0.002) {
    float fn = texture2D(tNoise, q * 0.21).r * 0.6 + texture2D(tNoise, q * 0.055 + 0.5).g * 0.4;
    float m = wf.x * 1.08;
    foam = smoothstep(1.0 - m, 1.0 - m + 0.36, fn + m * 0.2);
    body = mix(body, uAqua * lightIn, min(wf.y * 0.7, 0.8));
  }
  vec3 foamCol = (uAmbient * 1.5 + uLight * (0.22 + 0.6 * max(dot(N, uSunDir), 0.0)) + uMoonLight * 1.2) * 0.92;

  vec3 col = mix(body, refl, fres) + spec * (1.0 - foam) * (1.0 - shadow * 0.8);
  col = mix(col, foamCol, foam);

  // --- luci subacquee di poppa (notte)
  if (uUw > 0.002 && vRad < 40.0) {
    vec2 pw = vWorld.xz - vec2(uWakeX.y - 0.4, 0.0);
    float gz = max(abs(pw.y) - 1.9, 0.0);
    float aft = max(-pw.x, 0.0);
    float fwd = max(pw.x, 0.0);
    float g = exp(-(aft * aft * 0.035 + fwd * fwd * 0.9 + gz * gz * 0.55));
    col += uUwColor * (g * uUw * (0.7 + 1.2 * hDet + 0.5 * crest));
  }

  // --- foschia sottile verso l'orizzonte
  float cT; float sA;
  vec3 fogCol = skyBase(normalize(vec3(-V.x, 0.012, -V.z)), cT, sA);
  float fog = 1.0 - exp(-pow(dist / uFog.x, 1.25));
  fog = max(fog, smoothstep(uFog.y * 0.9, uFog.y * 0.995, vRad));
  col = mix(col, fogCol, fog);

  float alpha = 1.0 - uTech * 0.72 * (1.0 - smoothstep(15.0, 32.0, vRad));

  float dn = hash12(gl_FragCoord.xy + fract(uTime) * 37.0) - 0.5;
  #ifdef HDR_OUT
    col += dn * (0.0004 + 0.010 * pow(max(dot(col, vec3(0.3333)), 0.0), 0.6));
  #endif
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #ifndef HDR_OUT
    gl_FragColor.rgb += dn / 255.0;
  #endif
}
`;

// Griglia polare: fitta vicino alla barca, anelli sempre più larghi fino all'orizzonte.
function makeSeaGeometry(seg, ringsNear, rNear, ringsFar, rFar) {
  const radii = [0.02];
  for (let i = 1; i <= ringsNear; i++) radii.push(rNear * Math.pow(i / ringsNear, 1.25));
  const ratio = Math.pow(rFar / rNear, 1 / ringsFar);
  for (let i = 1; i <= ringsFar; i++) radii.push(rNear * Math.pow(ratio, i));
  const nr = radii.length;
  const pos = new Float32Array(nr * seg * 3);
  for (let r = 0; r < nr; r++) {
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU, o = (r * seg + j) * 3;
      pos[o] = Math.cos(a) * radii[r]; pos[o + 1] = 0; pos[o + 2] = Math.sin(a) * radii[r];
    }
  }
  const idx = new Uint32Array((nr - 1) * seg * 6);
  let n = 0;
  for (let r = 0; r < nr - 1; r++) {
    for (let j = 0; j < seg; j++) {
      const a = r * seg + j, b = r * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
      idx[n++] = a; idx[n++] = b; idx[n++] = c;
      idx[n++] = b; idx[n++] = d; idx[n++] = c;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(new THREE.BufferAttribute(nr * seg > 65535 ? idx : new Uint16Array(idx), 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), rFar);
  return geo;
}

// Spettro animato su texture: somma di onde con vettori d'onda interi (ripetibile), ricalcolata dalla GPU.
function createWaveTexture(renderer, size, ns, halfFloat) {
  const rt = new THREE.WebGLRenderTarget(size, size, {
    type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
    wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
    generateMipmaps: true, depthBuffer: false, stencilBuffer: false,
  });
  rt.texture.colorSpace = THREE.NoColorSpace;
  rt.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  let seed = 987654321;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const W = new Float32Array(ns * 4), P = new Float32Array(ns * 2), om = new Float32Array(ns), ph0 = new Float32Array(ns);
  const wind = 155 * Math.PI / 180;
  let sumS = 0, sumH = 0;
  const tmp = [];
  for (let i = 0; i < ns; i++) {
    const mag = 2 * Math.pow(13, (i + rnd() * 0.9) / ns);
    let dir = wind + (rnd() * 2 - 1) * 1.25;
    if (rnd() < 0.14) dir += Math.PI;
    let kx = Math.round(mag * Math.cos(dir)), kz = Math.round(mag * Math.sin(dir));
    if (kx === 0 && kz === 0) kx = 2;
    const km = Math.hypot(kx, kz);
    const sAmp = Math.pow(km, -0.22);
    const hAmp = sAmp / km;
    sumS += sAmp * sAmp * 0.5; sumH += hAmp * hAmp * 0.5;
    tmp.push({ kx, kz, km, sAmp, hAmp });
    om[i] = Math.sqrt(9.81 * TAU * km / 26) * 0.85;
    ph0[i] = rnd() * TAU;
  }
  const kS = 0.2 / Math.sqrt(sumS), kH = 0.2 / Math.sqrt(sumH);
  for (let i = 0; i < ns; i++) {
    const w = tmp[i];
    W[i * 4] = w.kx; W[i * 4 + 1] = w.kz;
    W[i * 4 + 2] = (w.kx / w.km) * w.sAmp * kS; W[i * 4 + 3] = (w.kz / w.km) * w.sAmp * kS;
    P[i * 2] = ph0[i]; P[i * 2 + 1] = w.hAmp * kH;
  }
  const mat = new THREE.ShaderMaterial({
    uniforms: { uW: { value: W }, uP: { value: P } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      precision highp float;
      #define NS ${ns}
      uniform vec4 uW[NS];
      uniform vec2 uP[NS];
      varying vec2 vUv;
      void main() {
        vec2 p = vUv * 6.28318530718;
        vec2 sl = vec2(0.0); float h = 0.0; float h2 = 0.0;
        for (int i = 0; i < NS; i++) {
          float f = dot(uW[i].xy, p) + uP[i].x;
          float s = sin(f); float c = cos(f);
          sl += uW[i].zw * c; h += uP[i].y * s; h2 += uP[i].y * c;
        }
        gl_FragColor = vec4(sl + 0.5, h + 0.5, h2 + 0.5);
      }`,
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
  quad.frustumCulled = false;
  scene.add(quad);
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  function render(time) {
    for (let i = 0; i < ns; i++) P[i * 2] = (ph0[i] - om[i] * time) % TAU;
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(scene, cam);
    renderer.setRenderTarget(prev);
  }
  function dispose() { rt.dispose(); mat.dispose(); quad.geometry.dispose(); }
  return { texture: rt.texture, render, dispose };
}

// Riflessione planare della sola barca (strato 1) sul piano y = 0.
export class PlanarReflection {
  constructor(renderer, halfFloat) {
    this.renderer = renderer;
    this.rt = new THREE.WebGLRenderTarget(8, 8, {
      type: halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, stencilBuffer: false,
    });
    this.camera = new THREE.PerspectiveCamera();
    this.camera.layers.set(1);
    this.matrix = new THREE.Matrix4();
    this._n = new THREE.Vector3(0, 1, 0);
    this._v = new THREE.Vector3(); this._t = new THREE.Vector3(); this._l = new THREE.Vector3();
    this._rot = new THREE.Matrix4(); this._plane = new THREE.Plane(); this._clip = new THREE.Vector4(); this._q = new THREE.Vector4();
    this._cc = new THREE.Color();
  }
  setSize(w, h) {
    w = Math.max(8, Math.floor(w)); h = Math.max(8, Math.floor(h));
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
  }
  render(scene, camera) {
    const n = this._n, vc = this.camera, view = this._v, target = this._t, look = this._l;
    view.copy(camera.position);
    if (view.y <= 0.02) return false;
    view.y = -view.y; // posizione specchiata
    this._rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(this._rot).add(camera.position);
    target.copy(look); target.y = -target.y;
    vc.position.copy(view);
    vc.up.set(0, 1, 0).applyMatrix4(this._rot).reflect(n);
    vc.lookAt(target);
    vc.near = camera.near; vc.far = camera.far;
    vc.updateMatrixWorld();
    vc.projectionMatrix.copy(camera.projectionMatrix);
    this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.matrix.multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    // piano di taglio obliquo: niente carena sommersa nel riflesso
    const plane = this._plane.setFromNormalAndCoplanarPoint(n, target.set(0, 0.03, 0)).applyMatrix4(vc.matrixWorldInverse);
    const clip = this._clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const pm = vc.projectionMatrix, q = this._q;
    q.x = (Math.sign(clip.x) + pm.elements[8]) / pm.elements[0];
    q.y = (Math.sign(clip.y) + pm.elements[9]) / pm.elements[5];
    q.z = -1.0;
    q.w = (1.0 + pm.elements[10]) / pm.elements[14];
    clip.multiplyScalar(2.0 / clip.dot(q));
    pm.elements[2] = clip.x; pm.elements[6] = clip.y; pm.elements[10] = clip.z + 1.0 - 0.003; pm.elements[14] = clip.w;
    vc.projectionMatrixInverse.copy(pm).invert();

    const r = this.renderer;
    const prev = r.getRenderTarget();
    r.getClearColor(this._cc); const ca = r.getClearAlpha();
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.rt);
    r.render(scene, vc);
    r.setRenderTarget(prev);
    r.setClearColor(this._cc, ca);
    return true;
  }
  dispose() { this.rt.dispose(); }
}

/**
 * @param {THREE.WebGLRenderer} renderer
 * @param {object} env  risultato di createEnvironment
 * @param {object} cfg  { tier, hdr, seg, ringsNear, ringsFar, waveSize, waveCount, planar, radius }
 * @param {object} hull { x0, x1, sheer:Float32Array(16), wl:Float32Array(16), entryX, sternX }
 */
export function createSea(renderer, env, cfg, hull) {
  const halfFloat = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const waveTex = createWaveTexture(renderer, cfg.waveSize, cfg.waveCount, halfFloat);
  const radius = cfg.radius || 7000;
  const geo = makeSeaGeometry(cfg.seg, cfg.ringsNear, 90, cfg.ringsFar, radius);
  const C = (hex) => new THREE.Color(hex);
  const uniforms = {
    ...env.uniforms,
    uWavePh: { value: new Float32Array(NW) },
    uWaveAmp: { value: 1 },
    uSpeedK: { value: 0 },
    uLightDir: { value: env.state.lightDir },
    uTravelW: { value: new THREE.Vector2() },
    tWaves: { value: waveTex.texture },
    uSeaDeep: { value: C(0x02182c) },
    uSeaScatter: { value: C(0x0a6f86) },
    uAqua: { value: C(0x4fd0c8) },
    uDetail: { value: new THREE.Vector4(0.34, 0.36, 0.3, 0.02) },
    uShallow: { value: 0 },
    uDepth: { value: 5.5 },
    uSand: { value: C(0xf0e4c8) },
    uGrass: { value: C(0x16352f) },
    uAbsorb: { value: new THREE.Vector3(0.40, 0.07, 0.045) },
    uKeel: { value: C(0x04121c) },
    uTech: { value: 0 },
    uUw: { value: 0 },
    uUwColor: { value: new THREE.Color().setRGB(0.05, 0.75, 1.9) },
    uFog: { value: new THREE.Vector2(5200, radius) },
    uHullS: { value: hull.sheer }, uHullW: { value: hull.wl },
    uHullX: { value: new THREE.Vector4(hull.x0, 1 / (hull.x1 - hull.x0), hull.x1, 2) },
    uWakeX: { value: new THREE.Vector2(hull.entryX, hull.sternX) },
    tRefl: { value: null },
    uReflMatrix: { value: new THREE.Matrix4() },
    uReflK: { value: new THREE.Vector2(0, 6) },
  };
  const defines = { QUALITY: cfg.tier };
  if (cfg.hdr) defines.HDR_OUT = 1;
  if (cfg.planar) defines.USE_PLANAR = 1;
  if (cfg.tier > 0) defines.SKY_REFLECT_CLOUDS = 1;
  const material = new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: SEA_VERT, fragmentShader: SEA_FRAG, fog: false, transparent: false,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;

  let reflection = null;
  if (cfg.planar) {
    reflection = new PlanarReflection(renderer, halfFloat);
    uniforms.tRefl.value = reflection.rt.texture;
    uniforms.uReflMatrix.value = reflection.matrix;
  }

  const state = { time: 0, travelX: 0, travelZ: 0, amp: 1 };
  const ph = uniforms.uWavePh.value;

  function update(time, travelX, travelZ) {
    state.time = time; state.travelX = travelX; state.travelZ = travelZ;
    for (let i = 0; i < NW; i++) {
      const w = WAVES[i];
      ph[i] = (w.k * (w.dx * travelX + w.dz * travelZ) - w.om * time + w.ph0) % TAU;
    }
    uniforms.uTravelW.value.set(((travelX % WRAP) + WRAP) % WRAP, ((travelZ % WRAP) + WRAP) % WRAP);
  }
  function renderWaves() { waveTex.render(state.time); }

  // Gemello CPU delle onde lunghe: altezza della superficie nel punto (x, z) della scena.
  function height(x, z) {
    let h = 0;
    for (let i = 0; i < NW; i++) {
      const w = WAVES[i];
      h += w.amp * Math.sin(w.k * (w.dx * x + w.dz * z) + ph[i]);
    }
    return h * uniforms.uWaveAmp.value;
  }

  function setTech(v) {
    uniforms.uTech.value = v;
    const tr = v > 0.004;
    if (material.transparent !== tr) { material.transparent = tr; material.depthWrite = !tr; material.needsUpdate = true; }
  }

  function dispose() { geo.dispose(); material.dispose(); waveTex.dispose(); if (reflection) reflection.dispose(); }

  return { mesh, material, uniforms, update, renderWaves, height, reflection, setTech, dispose, clamp };
}
