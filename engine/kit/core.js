// toy-diorama core: seeded randomness, easing, toon materials with a soft two-tone ramp and a rim light,
// glow and flat materials, canvas textures, geometry helpers. Deterministic: no Math.random(), no clocks.
// Based on event-reel / maker-bench core.js (MIT, Haider Farooq).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------- seeded randomness ----------
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function RNG(...seed) {
  let a = hashStr(seed.join('|')) || 1;
  const f = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { f, r: (lo, hi) => lo + (hi - lo) * f(), i: (lo, hi) => Math.floor(lo + (hi - lo + 1) * f()), pick: (arr) => arr[Math.floor(f() * arr.length)], sign: () => (f() < 0.5 ? -1 : 1) };
}

// ---------- easing / time ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const EASE = {
  linear: (k) => clamp(k),
  in: (k) => { k = clamp(k); return k * k * k; },
  out: (k) => { k = clamp(k); return 1 - Math.pow(1 - k, 3); },
  out5: (k) => { k = clamp(k); return 1 - Math.pow(1 - k, 5); },
  inOut: (k) => { k = clamp(k); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; },
  sine: (k) => { k = clamp(k); return 0.5 - 0.5 * Math.cos(Math.PI * k); },
  smooth,
  back: (k) => { k = clamp(k); const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); },
  // a soft spring that settles (pop-ins)
  spring: (k) => { k = clamp(k); return 1 - Math.exp(-6 * k) * Math.cos(9 * k); },
};
export const ev = (t, t0, d) => clamp((t - t0) / Math.max(1e-6, d));
export const v3 = (a) => (a instanceof THREE.Vector3 ? a.clone() : new THREE.Vector3(a[0] || 0, a[1] || 0, a[2] || 0));
export const DEG = Math.PI / 180;

// ---------- colour helpers ----------
export function shade(hex, k) { // k < 0 darker, k > 0 lighter (in sRGB space)
  const c = new THREE.Color(hex); const hsl = {}; c.getHSL(hsl, THREE.SRGBColorSpace);
  return new THREE.Color().setHSL(hsl.h, hsl.s, clamp(hsl.l + k), THREE.SRGBColorSpace);
}
export const css = (c) => '#' + new THREE.Color(c).getHexString(THREE.SRGBColorSpace);
export const col = (hex) => new THREE.Color(hex);
export const mixCol = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(k));

// ---------- toon materials ----------
// A soft two-tone ramp: shadow side at `dark`, lit side at 1, with a narrow smooth step between them (no aliased band edge).
const RAMPS = new Map();
export function ramp(dark = 0.5, soft = 0.07, mid = 0.5) {
  const key = `${dark}|${soft}|${mid}`; if (RAMPS.has(key)) return RAMPS.get(key);
  const n = 256, data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1); const k = smooth((x - (mid - soft)) / (2 * soft));
    const v = Math.round(255 * lerp(dark, 1, k)); data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = v; data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
  t.userData.keep = true; RAMPS.set(key, t); return t;
}
const MATS = new Map();
// three.js sorts opaque draws by material id, so materials are created fresh per shot (in the same order every time):
// coplanar surfaces then z-fight the same way on every render. runtime.js calls this on every shot build.
export function resetMaterials() { for (const m of MATS.values()) m.dispose(); MATS.clear(); }
// toon(colour | { color, map, vertexColors, rim, rimColor, dark, soft, emissive, emissiveIntensity, opacity, side, line, flatShading })
//   rim: fresnel rim light strength (0..1), the cream edge that makes figures pop off the background
//   line: outline weight for the edge pass (0 = no outline, 1 = full); stored on the mesh by mesh()/S.add()
export function toon(spec) {
  const o = typeof spec === 'object' && !(spec instanceof THREE.Color) ? spec : { color: spec };
  const key = o.map || o.vertexColors || o.opacity != null || o.side || o.alphaMap || o.alphaTest ? null
    : `${css(o.color ?? '#ffffff')}|${o.rim ?? 0}|${o.rimColor ? css(o.rimColor) : ''}|${o.dark ?? ''}|${o.soft ?? ''}|${o.emissive ? css(o.emissive) : ''}|${o.emissiveIntensity ?? 1}|${o.flatShading ? 1 : 0}|${o.line ?? 1}`;
  if (key && MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(o.color ?? '#ffffff'), gradientMap: ramp(o.dark ?? 0.52, o.soft ?? 0.06), map: o.map || null, vertexColors: !!o.vertexColors });
  if (o.emissive) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.emissiveIntensity ?? 1; m.emissiveMap = o.emissiveMap || null; }
  if (o.opacity != null) { m.transparent = true; m.opacity = o.opacity; m.depthWrite = o.depthWrite ?? o.opacity > 0.95; }
  if (o.alphaMap) m.alphaMap = o.alphaMap;
  if (o.alphaTest) m.alphaTest = o.alphaTest;
  if (o.side) m.side = o.side;
  const rim = o.rim ?? 0;
  m.userData.line = o.line ?? 1;
  if (rim > 0) {
    const rc = new THREE.Color(o.rimColor || '#fff4d8');
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uRim = { value: rim }; sh.uniforms.uRimColor = { value: rc };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRim; uniform vec3 uRimColor;')
        .replace('#include <opaque_fragment>', `{ vec3 vd = normalize(vViewPosition); float fr = 1.0 - clamp(dot(normal, vd), 0.0, 1.0);
          float rimK = smoothstep(0.62, 0.86, fr) * uRim; outgoingLight = mix(outgoingLight, uRimColor * max(0.65, dot(outgoingLight, vec3(0.3333)) + 0.35), rimK * 0.55); }
          #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => `rim${rim}`;
  }
  if (key) MATS.set(key, m);
  return m;
}
export const mat = toon;
// glow(colour, strength, { opacity, additive, side, map }): unlit and brighter than white, so the bloom pass makes it shine
export function glow(color, k = 2.2, opts = {}) {
  const c = new THREE.Color(color).multiplyScalar(k);
  const m = new THREE.MeshBasicMaterial({ color: c, map: opts.map || null, transparent: opts.opacity != null || !!opts.additive || !!opts.map, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? !(opts.opacity != null || opts.additive), blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: opts.side || THREE.FrontSide, fog: opts.fog ?? false });
  m.userData.line = opts.line ?? 0; return m;
}
// flat(colour, { map, opacity, side, fog, line }): unlit (backdrops, decals, screens, signs)
export function flat(color, opts = {}) {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), map: opts.map || null, transparent: opts.opacity != null || !!opts.transparent, opacity: opts.opacity ?? 1, depthWrite: opts.depthWrite ?? true, side: opts.side || THREE.FrontSide, fog: opts.fog ?? true, alphaTest: opts.alphaTest ?? 0 });
  m.userData.line = opts.line ?? 1; return m;
}

// ---------- geometry helpers (cached) ----------
const GEO = new Map();
const g = (key, make) => { if (!GEO.has(key)) { const gm = make(); gm.userData.cached = true; GEO.set(key, gm); } return GEO.get(key); };
export const geo = {
  sphere: (r = 1, ws = 32, hs = 22) => g(`s${r}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  // part of a sphere (phi around y starting at -x, theta from the top), with uv 0..1 over the part (face decals)
  cap: (r, phi0, phiLen, th0, thLen, ws = 40, hs = 30) => g(`cap${r}|${phi0}|${phiLen}|${th0}|${thLen}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs, phi0, phiLen, th0, thLen)),
  capS: (r, thetaLen, ws = 32, hs = 16) => g(`cs${r}|${thetaLen}|${ws}|${hs}`, () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, thetaLen)),
  capsule: (r, len, cs = 8, rs = 20) => g(`c${r}|${len}|${cs}|${rs}`, () => new THREE.CapsuleGeometry(r, len, cs, rs)),
  box: (w, h, d) => g(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d)),
  rbox: (w, h, d, r = 0.02, seg = 3) => g(`rb${w}|${h}|${d}|${r}|${seg}`, () => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01))),
  cyl: (rt, rb, h, rs = 24, open = false) => g(`cy${rt}|${rb}|${h}|${rs}|${open}`, () => new THREE.CylinderGeometry(rt, rb, h, rs, 1, open)),
  cone: (r, h, rs = 24) => g(`co${r}|${h}|${rs}`, () => new THREE.ConeGeometry(r, h, rs)),
  torus: (r, tube, rs = 12, ts = 32, arc = Math.PI * 2) => g(`to${r}|${tube}|${rs}|${ts}|${arc}`, () => new THREE.TorusGeometry(r, tube, rs, ts, arc)),
  plane: (w, h, sx = 1, sy = 1) => g(`pl${w}|${h}|${sx}|${sy}`, () => new THREE.PlaneGeometry(w, h, sx, sy)),
  circle: (r, seg = 48) => g(`ci${r}|${seg}`, () => new THREE.CircleGeometry(r, seg)),
  ring: (r0, r1, seg = 64) => g(`ri${r0}|${r1}|${seg}`, () => new THREE.RingGeometry(r0, r1, seg)),
  ico: (r, d = 1) => g(`ic${r}|${d}`, () => new THREE.IcosahedronGeometry(r, d)),
  dodeca: (r) => g(`do${r}`, () => new THREE.DodecahedronGeometry(r, 0)),
  // a flat extruded 2D shape (pts [[x,y]...]) with rounded bevel, e.g. wings, signs, leaves
  shape: (key, pts, depth = 0.05, bevel = 0.015) => g(`sh${key}|${depth}|${bevel}`, () => {
    const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath();
    const gm = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 12 });
    gm.translate(0, 0, -depth / 2); gm.computeVertexNormals(); return gm;
  }),
  lathe: (key, pts, seg = 32) => g(`la${key}|${seg}`, () => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg)),
  tube: (key, pts, r = 0.02, seg = 48, rs = 8) => g(`tu${key}|${r}|${seg}|${rs}`, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs, false)),
};
// mesh(geometry, material, { at, rot, scale, cast, receive, line, lineGroup })
export function mesh(geometry, material, opts = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = opts.cast ?? true; m.receiveShadow = opts.receive ?? true;
  if (opts.at) m.position.set(...opts.at);
  if (opts.rot) m.rotation.set(...opts.rot);
  if (opts.scale != null) { if (Array.isArray(opts.scale)) m.scale.set(...opts.scale); else m.scale.setScalar(opts.scale); }
  if (opts.line != null) m.userData.line = opts.line;
  if (opts.lineGroup != null) m.userData.lineGroup = opts.lineGroup;
  if (opts.noLines) m.userData.noLines = true;
  return m;
}
export function group(parent, at) { const gr = new THREE.Group(); if (at) gr.position.set(...at); if (parent) parent.add(gr); return gr; }
// outline control on a whole subtree: lines(obj, 0.5) or lines(obj, 0) or lines(obj, { group: 'hedge' })
export function lines(obj, w) { obj.traverse((o) => { if (typeof w === 'object') { if (w.group != null) o.userData.lineGroup = w.group; if (w.weight != null) o.userData.line = w.weight; } else o.userData.line = w; }); return obj; }
export function noLines(obj) { obj.traverse((o) => { o.userData.noLines = true; }); return obj; }
// paint vertex colours by a function of local position (geometry is cloned)
export function painted(geometry, fn) {
  const gm = geometry.clone(); const p = gm.attributes.position, cols = new Float32Array(p.count * 3), c = new THREE.Color(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); c.copy(fn(v)); cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b; }
  gm.setAttribute('color', new THREE.BufferAttribute(cols, 3)); return gm;
}

// ---------- canvas textures (seeded) ----------
const TEX = new Map();
export function canvasTex(key, w, h, draw, { repeat = [1, 1], srgb = true, aniso = 16, wrap = true, mipmaps = true } = {}) {
  const k = `${key}|${repeat}|${w}x${h}`;
  if (TEX.has(k)) return TEX.get(k);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = aniso; t.generateMipmaps = mipmaps; if (!mipmaps) t.minFilter = THREE.LinearFilter;
  t.userData.keep = true; TEX.set(k, t); return t;
}
// soft blotches over a base colour (grass, sand, paving)
export function blotchTex(key, base, colours, { n = 120, rMin = 10, rMax = 60, alpha = 0.18, size = 512, repeat = [1, 1], dots = 0, dotCol = null } = {}) {
  return canvasTex(`blotch|${key}`, size, size, (x, w, h) => {
    x.fillStyle = css(base); x.fillRect(0, 0, w, h);
    const R = RNG('blotch', key);
    for (let i = 0; i < n; i++) {
      const cx = R.f() * w, cy = R.f() * h, r = R.r(rMin, rMax), c = new THREE.Color(R.pick(colours));
      for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
        const gr = x.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r);
        gr.addColorStop(0, `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},${alpha})`);
        gr.addColorStop(1, `rgba(${(c.r * 255) | 0},${(c.g * 255) | 0},${(c.b * 255) | 0},0)`);
        x.fillStyle = gr; x.beginPath(); x.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); x.fill();
      }
    }
    if (dots) { x.fillStyle = css(dotCol || shade(base, -0.12)); for (let i = 0; i < dots; i++) { const cx = R.f() * w, cy = R.f() * h, r = R.r(1.5, 3.5); x.globalAlpha = R.r(0.25, 0.6); x.beginPath(); x.ellipse(cx, cy, r, r * 0.7, R.r(0, 3), 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1; }
  }, { repeat });
}
export function plankTex(key, base, { n = 6, size = 512, repeat = [1, 1], vertical = false, line = 0.3 } = {}) {
  return canvasTex(`plank|${key}|${css(base)}|${n}|${vertical}|${line}`, size, size, (x, w, h) => {
    const R = RNG('plank', key); const s = (vertical ? w : h) / n;
    for (let i = 0; i < n; i++) { x.fillStyle = css(shade(base, R.r(-0.04, 0.035))); if (vertical) x.fillRect(i * s, 0, s, h); else x.fillRect(0, i * s, w, s); }
    x.strokeStyle = css(shade(base, -line)); x.lineWidth = size / 110;
    for (let i = 0; i <= n; i++) { x.beginPath(); if (vertical) { x.moveTo(i * s, 0); x.lineTo(i * s, h); } else { x.moveTo(0, i * s); x.lineTo(w, i * s); } x.stroke(); }
    x.globalAlpha = 0.22; x.lineWidth = size / 300; for (let i = 0; i < 30; i++) { const y0 = R.f() * h, x0 = R.f() * w; x.beginPath(); if (vertical) { x.moveTo(x0, y0); x.lineTo(x0 + R.r(-2, 2), y0 + R.r(30, 90)); } else { x.moveTo(x0, y0); x.lineTo(x0 + R.r(30, 90), y0 + R.r(-2, 2)); } x.stroke(); }
    x.globalAlpha = 1;
  }, { repeat });
}
export function tileTex(key, a, b, { n = 8, grout = 'rgba(40,30,40,0.35)', size = 512, repeat = [1, 1], groutW = 3 } = {}) {
  return canvasTex(`tile|${key}`, size, size, (x, w, h) => {
    const s = w / n, R = RNG('tile', key); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = css(shade((i + j) % 2 ? a : b, R.r(-0.02, 0.02))); x.fillRect(i * s, j * s, s, s); }
    x.strokeStyle = grout; x.lineWidth = groutW; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, h); x.stroke(); x.beginPath(); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke(); }
  }, { repeat });
}
// text drawn onto a texture (signs, posters, labels)
export function textTex(key, draw, w = 512, h = 256) { return canvasTex(`text|${key}`, w, h, draw, { wrap: false }); }
export { THREE };
