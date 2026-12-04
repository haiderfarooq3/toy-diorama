// toy-diorama world kit: looks (sky dome, sun, fill, fog), ground, islands and toon water, hills, clouds,
// trees, bushes, rocks, grass tufts, flowers, houses, fences, signs, poles with wires, paths, piers.
// Everything is built from primitives in code, outlined by the crisp renderer. Units are metres.
import * as THREE from 'three';
import { RNG, clamp, lerp, smooth, v3, DEG, shade, css, toon, flat, glow, geo, mesh, group, lines, noLines, blotchTex, plankTex, tileTex, textTex, canvasTex } from './core.js';

// ---------- looks ----------
export const LOOKS = {
  day:    { top: '#4a78dc', mid: '#86b8f2', horizon: '#d8eeff', below: '#bcd6ef', sun: '#fff3df', sunI: 2.4, sunDir: [0.5, 0.95, 0.55], fillI: 0.4, hemiSky: '#d6e4ff', hemiGround: '#b9ab8f', hemiI: 1.55, fog: '#cfe6ff', fogNear: 70, fogFar: 340, exposure: 1.0, cloud: '#ffffff', glowSun: 0.25 },
  golden: { top: '#5560c8', mid: '#ab90d8', horizon: '#ffcaa6', below: '#f0b9a8', sun: '#ffd9ad', sunI: 2.3, sunDir: [0.85, 0.45, 0.35], fillI: 0.35, hemiSky: '#d2c8ff', hemiGround: '#c9a08c', hemiI: 1.5, fog: '#f4cdc4', fogNear: 60, fogFar: 300, exposure: 1.0, cloud: '#fff0ea', glowSun: 0.6 },
  sunset: { top: '#2b2c86', mid: '#7f56b6', horizon: '#ff9fb2', below: '#e08ea8', sun: '#ffc3a0', sunI: 2.3, sunDir: [-0.8, 0.32, -0.45], fillI: 0.35, hemiSky: '#b6a6ff', hemiGround: '#b47f8f', hemiI: 1.3, fog: '#e8a6c0', fogNear: 50, fogFar: 260, exposure: 1.02, cloud: '#ffd6e4', glowSun: 0.8 },
  dusk:   { top: '#1b2462', mid: '#4a3d92', horizon: '#c86fa3', below: '#7a4f8f', sun: '#ffb1a0', sunI: 1.4, sunDir: [-0.7, 0.25, -0.6], fillI: 0.3, hemiSky: '#8f8ae0', hemiGround: '#6e5070', hemiI: 1.3, fog: '#7d5a9e', fogNear: 45, fogFar: 230, exposure: 1.18, cloud: '#e6b8d8', glowSun: 0.5 },
  night:  { top: '#0d1640', mid: '#1c2c6a', horizon: '#3b4b92', below: '#283670', sun: '#b8c6ff', sunI: 1.0, sunDir: [-0.4, 0.8, 0.3], fillI: 0.25, hemiSky: '#5868b4', hemiGround: '#2b2747', hemiI: 1.0, fog: '#2c3a7a', fogNear: 40, fogFar: 220, exposure: 1.15, cloud: '#8c9ad6', glowSun: 0, stars: 0.9 },
  studio: { top: '#f9dccb', mid: '#f6cfc6', horizon: '#f2c6cf', below: '#efc2c9', sun: '#fff4e6', sunI: 2.4, sunDir: [0.5, 0.9, 0.7], fillI: 0.45, hemiSky: '#ffe8f0', hemiGround: '#d9b8b0', hemiI: 1.45, fog: null, exposure: 1.0, cloud: '#ffffff', glowSun: 0 },
  space:  { top: '#070b24', mid: '#0e1440', horizon: '#18205a', below: '#0b0f2c', sun: '#fff4e0', sunI: 2.9, sunDir: [0.8, 0.35, 0.5], fillI: 0.12, hemiSky: '#3a4a9a', hemiGround: '#0b0f24', hemiI: 0.55, fog: null, exposure: 1.0, cloud: '#ffffff', glowSun: 0, stars: 1.2 },
};
const SKY_VS = 'varying vec3 vDir; void main() { vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }';
const SKY_FS = `
uniform vec3 uTop, uMid, uHor, uBelow, uSun; uniform vec3 uSunDir; uniform float uGlow, uStars;
varying vec3 vDir;
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
void main() {
  vec3 d = normalize(vDir); float y = d.y;
  vec3 c = y > 0.0 ? mix(uHor, uMid, smoothstep(0.0, 0.28, y)) : mix(uHor, uBelow, smoothstep(0.0, -0.2, y));
  c = y > 0.18 ? mix(c, uTop, smoothstep(0.18, 0.85, y)) : c;
  float s = max(dot(d, normalize(uSunDir)), 0.0);
  c += uSun * (pow(s, 9.0) * 0.35 + pow(s, 300.0) * 2.5) * uGlow;
  if (uStars > 0.0 && y > 0.02) { vec3 q = floor(d * 420.0); float h = h13(q); float tw = step(0.9975, h) * smoothstep(0.02, 0.3, y); c += vec3(tw * uStars * (0.6 + 0.8 * h13(q + 7.0))); }
  gl_FragColor = vec4(c, 1.0);
}`;
export function setLook(S, name = 'day', o = {}) {
  const L = { ...(LOOKS[name] || LOOKS.day), ...o };
  S.lookName = name; S.lookSpec = L;
  const sc = S.scene;
  const lin = (c) => new THREE.Color(c);
  const skyMat = new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: lin(L.top) }, uMid: { value: lin(L.mid) }, uHor: { value: lin(L.horizon) }, uBelow: { value: lin(L.below || L.horizon) }, uSun: { value: lin(L.sun) }, uSunDir: { value: v3(L.sunDir) }, uGlow: { value: L.glowSun ?? 0.3 }, uStars: { value: L.stars ?? 0 } } });
  const sky = new THREE.Mesh(geo.sphere(1500, 48, 24), skyMat); sky.userData.noLines = true; sky.userData.follow = true; sky.renderOrder = -10; sky.frustumCulled = false;
  sc.add(sky); S.sky = sky;
  sc.background = lin(L.horizon);
  if (L.fog) sc.fog = new THREE.Fog(lin(L.fog), L.fogNear ?? 60, L.fogFar ?? 300);
  const sun = new THREE.DirectionalLight(lin(L.sun), L.sunI);
  const area = o.area ?? 22, at = v3(o.center || [0, 0, 0]);
  sun.position.copy(at).addScaledVector(v3(L.sunDir).normalize(), 80); sun.target.position.copy(at);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2;
  const cam = sun.shadow.camera; cam.left = -area; cam.right = area; cam.top = area; cam.bottom = -area; cam.near = 1; cam.far = 200; cam.updateProjectionMatrix();
  sc.add(sun); sc.add(sun.target); S.sun = sun;
  const fill = new THREE.DirectionalLight(lin(L.hemiSky), L.fillI ?? 0.3); fill.position.set(-L.sunDir[0] * 50, 30, -L.sunDir[2] * 50 + 20); sc.add(fill);
  const hemi = new THREE.HemisphereLight(lin(L.hemiSky), lin(L.hemiGround), L.hemiI); sc.add(hemi); S.hemi = hemi;
  S.post.exposure = L.exposure ?? 1;
  if (L.bloom) S.post.bloom = L.bloom;
  return L;
}
// move the shadow box to where the action is: S.shadowArea([x, y, z], radius)
function shadowArea(S, center, r = 20) {
  const sun = S.sun; if (!sun) return S;
  const at = v3(center), dir = sun.position.clone().sub(sun.target.position).normalize();
  sun.target.position.copy(at); sun.position.copy(at).addScaledVector(dir, 80);
  const cam = sun.shadow.camera; cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.updateProjectionMatrix();
  return S;
}

// ---------- ground ----------
export const PAL = {
  grass: '#9ed26a', grassDark: '#88c35a', grassLight: '#b4df80', sand: '#f3dfae', sandDark: '#e3c27f', path: '#e9d7b9', paving: '#e7dccb', dirt: '#c99a66',
  wood: '#9b6a43', woodDark: '#6d4a2f', roofBlue: '#3f4f86', roofRed: '#c4513f', white: '#f6f2ea', cream: '#fbf1dc', water: '#47b9e0', deep: '#2f6fd0', foam: '#ffffff', leaf: '#6cc04a', leafDark: '#3f9a3a', trunk: '#8a5a3a',
};
function ground(S, o = {}) {
  const size = o.size ?? 80, kind = o.kind || 'grass';
  const base = o.color || { grass: PAL.grass, sand: PAL.sand, paving: PAL.paving, dirt: PAL.dirt, snow: '#f4f7fb' }[kind] || PAL.grass;
  const map = kind === 'paving' ? tileTex(`pave${size}`, shade(base, 0.02), shade(base, -0.02), { n: 8, repeat: [size / 6, size / 6], grout: 'rgba(120,100,90,0.28)', groutW: 4 })
    : blotchTex(`g2-${kind}-${css(base)}`, base, [shade(base, 0.05), shade(base, -0.05), shade(base, 0.08)], { n: 46, rMin: 40, rMax: 110, alpha: 0.16, repeat: [size / 18, size / 18], dots: 40, dotCol: shade(base, -0.08) });
  const m = mesh(geo.circle(size, 96), toon({ color: '#ffffff', map }), { rot: [-Math.PI / 2, 0, 0], cast: false });
  m.position.y = o.y ?? 0; m.userData.lineGroup = 'ground'; m.userData.line = o.line ?? 1;
  S.scene.add(m); return m;
}
// an irregular blob outline (closed), radius r, wobble k, seeded
function blob(seed, r, k = 0.18, n = 64, sx = 1, sz = 1) {
  const R = RNG('blob', seed), ph = [R.r(0, 6), R.r(0, 6), R.r(0, 6)], pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const w = 1 + k * (0.55 * Math.sin(2 * a + ph[0]) + 0.3 * Math.sin(3 * a + ph[1]) + 0.15 * Math.sin(5 * a + ph[2])); pts.push([Math.cos(a) * r * w * sx, Math.sin(a) * r * w * sz]); }
  return pts;
}
function slab(key, pts, h, color, map, bevel = 0.12) {
  const gm = geo.shape(key, pts, h, bevel); const m = mesh(gm, toon({ color, map }), { rot: [-Math.PI / 2, 0, 0], cast: false });
  return m;
}
// island({ r, seed, sand, grass, sx, sz, at }) -> { group, top (grass height), edge(t) }
function island(S, o = {}) {
  const r = o.r ?? 12, seed = o.seed ?? 'isle', sx = o.sx ?? 1, sz = o.sz ?? 1, root = group(S.scene, o.at || [0, 0, 0]);
  const sandPts = blob(seed, r, o.wobble ?? 0.16, 72, sx, sz), grassPts = blob(seed, r * (o.grassK ?? 0.78), (o.wobble ?? 0.16) * 1.1, 72, sx, sz);
  const sandMap = blotchTex('sand2', PAL.sand, [PAL.sandDark, '#fff0c2', '#ecd09a'], { n: 40, rMin: 30, rMax: 90, alpha: 0.18, repeat: [r / 8, r / 8], dots: 50, dotCol: '#dcbd84' });
  const grassMap = blotchTex('isle-grass2', o.grass || PAL.grass, [PAL.grassDark, PAL.grassLight, '#86cc4a'], { n: 46, rMin: 40, rMax: 110, alpha: 0.16, repeat: [r / 9, r / 9], dots: 40, dotCol: '#74bb40' });
  const sand = slab(`sand-${seed}-${r}-${sx}-${sz}`, sandPts, 0.5, '#ffffff', sandMap, 0.2); sand.position.y = -0.35; root.add(sand); sand.userData.lineGroup = `isle-sand-${seed}`;
  if (o.grass !== false) { const gr = slab(`grass-${seed}-${r}-${sx}-${sz}`, grassPts, 0.3, '#ffffff', grassMap, 0.1); gr.position.y = 0.02; root.add(gr); gr.userData.lineGroup = `isle-grass-${seed}`; }
  // foam ring on the water line
  const foamShape = new THREE.Shape(); sandPts.forEach(([x, y], i) => { const f = 1.06; (i ? foamShape.lineTo(x * f + Math.sign(x) * 0.25, y * f + Math.sign(y) * 0.25) : foamShape.moveTo(x * f + Math.sign(x) * 0.25, y * f + Math.sign(y) * 0.25)); });
  const hole = new THREE.Path(); sandPts.slice().reverse().forEach(([x, y], i) => (i ? hole.lineTo(x * 0.98, y * 0.98) : hole.moveTo(x * 0.98, y * 0.98))); foamShape.holes.push(hole);
  const foam = new THREE.Mesh(new THREE.ShapeGeometry(foamShape, 4), flat('#ffffff', { opacity: 0.92, line: 0 })); foam.rotation.x = -Math.PI / 2; foam.position.y = 0.03; foam.userData.noLines = true; root.add(foam);
  foam.userData.update = (t) => { const k = 1 + 0.012 * Math.sin(t * 1.6); foam.scale.set(k, k, 1); foam.material.opacity = 0.75 + 0.2 * Math.sin(t * 1.6 + 1); };
  S.every((t) => foam.userData.update(t + S.t0));
  return { group: root, top: 0.32, sandPts, grassPts, inside: (x, z, k = 0.7) => { const a = Math.atan2(z / sz, x / sx); const i = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * 72) % 72; const [px, pz] = grassPts[i]; return Math.hypot(x, z) < Math.hypot(px, pz) * k; } };
}
// ocean({ size, shallow, deep, at, waves }): flat toon water with drifting wave strokes and sparkles
const OCEAN_FS = `
uniform vec3 uDeep, uShallow, uLine, uFog; uniform float uTime, uFogNear, uFogFar, uWaves, uR0, uR1;
varying vec3 vW; varying float vDist;
float h12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  float r = length(vW.xz);
  vec3 c = mix(uShallow, uDeep, smoothstep(uR0, uR1, r));
  // wave strokes: short curved dashes in rows, drifting
  vec2 p = vW.xz * vec2(0.55, 1.35) + vec2(uTime * 0.25, 0.0);
  vec2 cell = floor(p); vec2 f = fract(p);
  float rnd = h12(cell);
  float dash = smoothstep(0.08, 0.0, abs(f.y - 0.5 - 0.12 * sin(f.x * 6.2832 + rnd * 6.0))) * step(0.55, rnd) * smoothstep(0.0, 0.2, f.x) * smoothstep(1.0, 0.7, f.x);
  float tw = 0.5 + 0.5 * sin(uTime * 2.0 + rnd * 20.0);
  c = mix(c, uLine, dash * uWaves * (0.55 + 0.45 * tw));
  float fogK = smoothstep(uFogNear, uFogFar, vDist);
  c = mix(c, uFog, fogK);
  gl_FragColor = vec4(c, 1.0);
}`;
function ocean(S, o = {}) {
  const L = S.lookSpec || LOOKS.day, size = o.size ?? 3000;
  const m = new THREE.Mesh(geo.plane(size, size, 1, 1), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vW; varying float vDist; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vDist = -mv.z; gl_Position = projectionMatrix * mv; }',
    fragmentShader: OCEAN_FS, uniforms: { uDeep: { value: new THREE.Color(o.deep || '#3a7fe0') }, uShallow: { value: new THREE.Color(o.shallow || '#55d0e8') }, uLine: { value: new THREE.Color(o.line || '#d8f6ff') }, uFog: { value: new THREE.Color(L.fog || L.horizon) }, uTime: { value: 0 }, uFogNear: { value: L.fogNear ?? 80 }, uFogFar: { value: (L.fogFar ?? 320) * 1.2 }, uWaves: { value: o.waves ?? 0.8 }, uR0: { value: o.r0 ?? 16 }, uR1: { value: o.r1 ?? 40 } } }));
  m.rotation.x = -Math.PI / 2; m.position.y = o.y ?? -0.05; m.userData.line = 0; m.userData.lineGroup = 'ocean'; m.receiveShadow = false;
  if (o.at) { m.position.x = o.at[0]; m.position.z = o.at[2]; }
  S.every((t) => { m.material.uniforms.uTime.value = t + S.t0; });
  S.scene.add(m); return m;
}
// distant hills (pastel silhouettes that pick up the fog)
function hills(S, o = {}) {
  const R = RNG('hills', o.seed ?? 'h'), root = group(S.scene), n = o.n ?? 9, dist = o.dist ?? 140, col = o.color || '#86b86a';
  for (let i = 0; i < n; i++) {
    const a = (o.from ?? -70) * DEG + ((o.to ?? 70) - (o.from ?? -70)) * DEG * (i / Math.max(1, n - 1)) + R.r(-0.05, 0.05);
    const r = R.r(18, 34) * (o.scale ?? 1), d = dist + R.r(-15, 25);
    const h = mesh(geo.sphere(1, 40, 20), toon({ color: shade(col, R.r(-0.05, 0.05)), rim: 0 }), { at: [Math.sin(a) * d, -r * 0.35, -Math.cos(a) * d], scale: [r * 1.4, r * (o.height ?? 0.55), r], cast: false });
    h.userData.line = o.line ?? 0.6; root.add(h);
  }
  return root;
}
// cartoon clouds: clusters of puffs, outlined
function clouds(S, o = {}) {
  const L = S.lookSpec || LOOKS.day, R = RNG('clouds', o.seed ?? 'c'), root = group(S.scene), n = o.n ?? 7;
  for (let i = 0; i < n; i++) {
    const a = (o.from ?? -80) * DEG + ((o.to ?? 80) - (o.from ?? -80)) * DEG * R.f(), d = (o.dist ?? 220) + R.r(-40, 60), y = (o.y ?? 45) + R.r(-12, 18);
    const cl = cloud(`${o.seed ?? 'c'}${i}`, o.color || L.cloud, R.r(6, 11) * (o.scale ?? 1));
    cl.position.set(Math.sin(a) * d, y, -Math.cos(a) * d); cl.lookAt(0, y, 0); root.add(cl);
    const drift = R.r(0.3, 0.8) * (o.drift ?? 1), x0 = Math.sin(a) * d; S.every((t) => { cl.position.x = x0 + drift * (t + S.t0); });
  }
  return root;
}
export function cloud(seed, color = '#ffffff', s = 8) {
  const R = RNG('cloud', seed), gr = new THREE.Group(), m = toon({ color, rim: 0.4, rimColor: '#ffffff', dark: 0.78 });
  const k = R.i(4, 7);
  for (let i = 0; i < k; i++) { const x = (i - (k - 1) / 2) * s * 0.42 + R.r(-0.3, 0.3) * s * 0.2, r = s * R.r(0.32, 0.52) * (1 - Math.abs(i - (k - 1) / 2) / k * 0.6); const p = mesh(geo.sphere(1, 28, 16), m, { at: [x, r * 0.35, R.r(-0.2, 0.2) * s], scale: [r, r * 0.82, r * 0.7], cast: false }); gr.add(p); }
  const base = mesh(geo.sphere(1, 28, 12), m, { at: [0, 0, 0], scale: [s * 1.25, s * 0.22, s * 0.45], cast: false }); gr.add(base);
  gr.userData.lineGroup = `cloud-${seed}`; lines(gr, { group: `cloud-${seed}`, weight: 0.75 });
  return gr;
}

// ---------- plants ----------
// tree(kind, { at, h, color, fruit, seed, scale }): round, pine, palm, ironwood, bush, birch
export function tree(kind = 'round', o = {}) {
  const R = RNG('tree', kind, o.seed ?? 0, ...(o.at || [0, 0, 0])), gr = new THREE.Group(), s = (o.scale ?? 1) * R.r(0.88, 1.12);
  const leaf = o.color || (kind === 'pine' || kind === 'ironwood' ? '#3f9b55' : PAL.leaf);
  const lm = toon({ color: leaf, rim: 0.25, rimColor: '#e8ffb8', dark: 0.6 }), tm = toon({ color: o.trunk || PAL.trunk });
  if (kind === 'round' || kind === 'fruit') {
    const h = 1.6 * s; gr.add(mesh(geo.cyl(0.12 * s, 0.17 * s, h, 12), tm, { at: [0, h / 2, 0] }));
    const blobs = [[0, h + 0.75 * s, 0, 1.0], [0.62 * s, h + 0.45 * s, 0.1, 0.72], [-0.6 * s, h + 0.5 * s, -0.12, 0.75], [0.1, h + 1.25 * s, -0.2, 0.7], [0, h + 0.35 * s, 0.55 * s, 0.6]];
    for (const [x, y, z, r] of blobs) gr.add(mesh(geo.sphere(1, 28, 20), lm, { at: [x, y, z], scale: r * s * R.r(0.92, 1.08) }));
    if (o.fruit) { const fm = toon({ color: o.fruit === true ? '#ff8a2a' : o.fruit, rim: 0.2 }); for (let i = 0; i < 10; i++) { const [x, y, z, r] = R.pick(blobs); const a = R.r(0, 6.28), b = R.r(-0.6, 0.9); const rr = r * s * 0.98; gr.add(mesh(geo.sphere(0.09 * s, 12, 10), fm, { at: [x + Math.cos(a) * Math.cos(b) * rr, y + Math.sin(b) * rr, z + Math.sin(a) * Math.cos(b) * rr], cast: false })); } }
  } else if (kind === 'pine' || kind === 'ironwood') {
    const h = (kind === 'ironwood' ? 1.4 : 0.9) * s; gr.add(mesh(geo.cyl(0.1 * s, 0.15 * s, h + 0.4, 10), tm, { at: [0, h / 2, 0] }));
    const tiers = kind === 'ironwood' ? 4 : 3;
    for (let i = 0; i < tiers; i++) { const r = (1.25 - i * 0.26) * s, hh = (1.5 - i * 0.18) * s; gr.add(mesh(geo.cone(r, hh, 24), lm, { at: [0, h + i * 0.62 * s + hh / 2, 0] })); }
  } else if (kind === 'palm') {
    const h = 3.2 * s, bend = R.r(0.3, 0.7) * s, pts = []; for (let i = 0; i <= 8; i++) { const k = i / 8; pts.push([Math.sin(k * 1.3) * bend, k * h, 0]); }
    gr.add(mesh(geo.tube(`palm${bend.toFixed(2)}${h.toFixed(2)}`, pts, 0.13 * s, 24, 10), toon({ color: '#b07a4a' })));
    const top = pts[pts.length - 1];
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2 + R.r(-0.2, 0.2); const fr = mesh(geo.sphere(1, 16, 10), lm, { at: [top[0] + Math.cos(a) * 0.75 * s, top[1] - 0.15 * s, Math.sin(a) * 0.75 * s], scale: [1.0 * s, 0.12 * s, 0.32 * s] }); fr.rotation.y = -a; fr.rotation.z = -0.35; gr.add(fr); }
    gr.add(mesh(geo.sphere(0.22 * s, 14, 10), toon('#7a5a2a'), { at: [top[0], top[1] - 0.1 * s, 0] }));
  } else if (kind === 'bush') {
    const k = R.i(3, 5); for (let i = 0; i < k; i++) gr.add(mesh(geo.sphere(1, 24, 16), lm, { at: [R.r(-0.45, 0.45) * s, 0.35 * s + R.r(0, 0.15) * s, R.r(-0.3, 0.3) * s], scale: R.r(0.38, 0.55) * s }));
    if (o.flowers) { const fm = toon({ color: o.flowers === true ? '#ffffff' : o.flowers }); for (let i = 0; i < 8; i++) gr.add(mesh(geo.sphere(0.06 * s, 8, 6), fm, { at: [R.r(-0.5, 0.5) * s, R.r(0.45, 0.8) * s, R.r(-0.35, 0.45) * s], cast: false })); }
  }
  gr.userData.lineGroup = `tree-${kind}-${(o.at || [0, 0, 0]).join(',')}-${o.seed ?? 0}`; lines(gr, { group: gr.userData.lineGroup });
  if (o.at) gr.position.set(...o.at);
  gr.rotation.y = R.r(0, 6.28);
  return gr;
}
function addTree(S, kind, o = {}) { const t = tree(kind, o); S.scene.add(t); if (o.sway !== false) { const ph = (o.at ? o.at[0] * 0.7 + o.at[2] * 0.3 : 0); S.every((tt) => { t.rotation.z = 0.012 * Math.sin((tt + S.t0) * 1.3 + ph); }); } return t; }
// scatter({ kind, n, area: [x0, z0, x1, z1] | r, avoid: (x, z) => bool, seed, scale, fruit, y })
function scatter(S, o = {}) {
  const R = RNG('scatter', o.seed ?? o.kind ?? 'x'), out = [];
  for (let i = 0, tries = 0; i < (o.n ?? 10) && tries < 400; tries++) {
    let x, z; if (o.r) { const a = R.r(0, 6.283), rr = Math.sqrt(R.f()) * o.r; x = (o.center?.[0] ?? 0) + Math.cos(a) * rr; z = (o.center?.[2] ?? 0) + Math.sin(a) * rr; } else { const [x0, z0, x1, z1] = o.area || [-10, -10, 10, 10]; x = R.r(x0, x1); z = R.r(z0, z1); }
    if (o.avoid && o.avoid(x, z)) continue; if (o.keep && !o.keep(x, z)) continue;
    const kind = Array.isArray(o.kind) ? R.pick(o.kind) : o.kind || 'round';
    out.push(addTree(S, kind, { ...o, at: [x, o.y ?? 0, z], seed: `${o.seed ?? ''}${i}`, scale: (o.scale ?? 1) * R.r(0.85, 1.15) })); i++;
  }
  return out;
}
function rock(S, o = {}) { const R = RNG('rock', ...(o.at || [0, 0, 0])), s = o.s ?? 0.6; const m = mesh(geo.dodeca(1), toon({ color: o.color || '#a9a3a8', flatShading: true }), { at: o.at || [0, 0, 0], scale: [s * R.r(0.9, 1.4), s * R.r(0.5, 0.8), s * R.r(0.8, 1.2)] }); m.rotation.set(R.r(0, 1), R.r(0, 6), R.r(0, 1)); S.scene.add(m); return m; }
// grass tufts + small flowers as instanced meshes (cheap), placed on a predicate
function tufts(S, o = {}) {
  const R = RNG('tufts', o.seed ?? 't'), n = o.n ?? 300, root = group(S.scene);
  const blade = new THREE.ConeGeometry(0.035, 0.17, 5); blade.translate(0, 0.085, 0);
  const im = new THREE.InstancedMesh(blade, toon({ color: o.color || '#93cd60', dark: 0.74 }), n * 3); im.castShadow = false; im.receiveShadow = true;
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let k = 0;
  for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) {
    const [x0, z0, x1, z1] = o.area || [-12, -12, 12, 12]; const x = R.r(x0, x1), z = R.r(z0, z1); if (o.keep && !o.keep(x, z)) continue; i++;
    for (let b = 0; b < 3; b++) { e.set(R.r(-0.35, 0.35), R.r(0, 6), R.r(-0.35, 0.35)); q.setFromEuler(e); const s = R.r(0.7, 1.25) * (o.scale ?? 1); M.compose(new THREE.Vector3(x + R.r(-0.06, 0.06), o.y ?? 0.32, z + R.r(-0.06, 0.06)), q, new THREE.Vector3(s, s, s)); im.setMatrixAt(k++, M); }
  }
  im.count = k; im.frustumCulled = false; im.userData.line = o.line ?? 0.35; root.add(im);
  return root;
}
function flowers(S, o = {}) {
  const R = RNG('flowers', o.seed ?? 'f'), n = o.n ?? 60, cols = o.colors || ['#ffffff', '#ffd23f', '#ff8fb1'];
  const root = group(S.scene);
  for (const [ci, c] of cols.entries()) {
    const im = new THREE.InstancedMesh(geo.sphere(0.07, 10, 8), toon({ color: c }), n); im.castShadow = false; let k = 0; const M = new THREE.Matrix4();
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) { const [x0, z0, x1, z1] = o.area || [-12, -12, 12, 12]; const x = R.r(x0, x1), z = R.r(z0, z1); if (o.keep && !o.keep(x, z)) continue; i++; M.makeTranslation(x, (o.y ?? 0.32) + 0.12, z); im.setMatrixAt(k++, M); }
    im.count = k; im.frustumCulled = false; im.userData.line = 0.5; root.add(im);
  }
  return root;
}

// ---------- buildings and street things ----------
// house({ at, w, d, h, wall, roof, roofColor, roofKind: 'gable'|'flat', planks, windows, door, trim, sign, face, lit })
export function house(o = {}) {
  const w = o.w ?? 4, d = o.d ?? 3, h = o.h ?? 2.4, gr = new THREE.Group();
  const wallCol = o.wall || PAL.white, trim = o.trim || shade(wallCol, -0.25);
  const wallMap = o.planks ? plankTex(`hw${css(wallCol)}`, wallCol, { n: 7, vertical: o.planks === 'v', repeat: [w / 2, h / 2] }) : null;
  gr.add(mesh(geo.box(w, h, d), toon({ color: wallMap ? '#ffffff' : wallCol, map: wallMap }), { at: [0, h / 2, 0] }));
  gr.add(mesh(geo.box(w + 0.12, 0.22, d + 0.12), toon({ color: o.base || shade(wallCol, -0.35) }), { at: [0, 0.11, 0] }));
  const rc = o.roofColor || PAL.roofBlue;
  if ((o.roofKind || 'gable') === 'gable') {
    const rh = o.roofH ?? h * 0.45, ov = 0.35;
    const tri = geo.shape(`roof${w}|${rh}|${ov}`, [[-(w / 2 + ov), 0], [w / 2 + ov, 0], [0, rh + 0.08]], d + ov * 2, 0.04);
    gr.add(mesh(tri, toon({ color: rc, rim: 0.15 }), { at: [0, h, 0] }));
    gr.add(mesh(geo.box(0.12, 0.12, d + ov * 2 + 0.05), toon(shade(rc, -0.15)), { at: [0, h + rh + 0.03, 0] }));
  } else {
    gr.add(mesh(geo.box(w + 0.4, 0.22, d + 0.4), toon({ color: rc }), { at: [0, h + 0.11, 0] }));
    gr.add(mesh(geo.box(w + 0.1, 0.35, d + 0.1), toon({ color: shade(wallCol, -0.06) }), { at: [0, h + 0.38, 0] }));
  }
  const glass = o.lit ? glow(o.litColor || '#ffd99a', 1.8, { line: 1 }) : toon({ color: '#5e8fd0', rim: 0.2, rimColor: '#dff2ff' });
  const nwin = o.windows ?? Math.max(1, Math.floor(w / 1.6)), floors = o.floors ?? 1;
  const frame = toon({ color: trim });
  for (let f = 0; f < floors; f++) for (let i = 0; i < nwin; i++) {
    const x = -w / 2 + (i + 0.5) * (w / nwin); if (f === 0 && o.door !== false && Math.abs(x - (o.doorX ?? 0)) < 0.7 && nwin > 1) continue;
    const y = floors > 1 ? (h / floors) * (f + 0.55) : h * 0.58;
    for (const side of o.back ? [1, -1] : [1]) {
      gr.add(mesh(geo.box(0.78, 0.68, 0.06), frame, { at: [x, y, side * (d / 2 + 0.02)] }));
      gr.add(mesh(geo.box(0.62, 0.52, 0.06), glass, { at: [x, y, side * (d / 2 + 0.05)] }));
      gr.add(mesh(geo.box(0.06, 0.52, 0.07), frame, { at: [x, y, side * (d / 2 + 0.06)] }));
    }
  }
  if (o.door !== false) {
    const dx = o.doorX ?? 0;
    gr.add(mesh(geo.box(0.9, 1.6, 0.07), toon({ color: o.doorColor || shade(trim, -0.1) }), { at: [dx, 0.8 + 0.1, d / 2 + 0.03] }));
    gr.add(mesh(geo.sphere(0.05, 10, 8), toon('#f2c94c'), { at: [dx + 0.3, 0.95, d / 2 + 0.09], cast: false }));
  }
  if (o.sign) { const sg = signBoard(o.sign, { w: Math.min(w * 0.7, 2.6), h: 0.42, bg: o.signBg || '#fffaf0', fg: o.signFg || '#33283a' }); sg.position.set(0, h * 0.9, d / 2 + 0.08); gr.add(sg); }
  gr.userData.lineGroup = null;
  if (o.at) gr.position.set(...o.at); if (o.face != null) gr.rotation.y = o.face * DEG;
  return gr;
}
export function signBoard(text, o = {}) {
  const w = o.w ?? 1.6, h = o.h ?? 0.45, px = 512, ph = Math.round(px * h / w);
  const tex = textTex(`sign|${text}|${o.bg}|${o.fg}|${w}|${h}`, (x, cw, ch) => { x.fillStyle = o.bg || '#fffaf0'; x.fillRect(0, 0, cw, ch); x.strokeStyle = o.fg || '#33283a'; x.lineWidth = ch * 0.08; x.strokeRect(ch * 0.06, ch * 0.06, cw - ch * 0.12, ch - ch * 0.12); x.fillStyle = o.fg || '#33283a'; let s = ch * 0.56; x.font = `700 ${s}px TDRound`; while (x.measureText(text).width > cw * 0.86 && s > 8) { s -= 2; x.font = `700 ${s}px TDRound`; } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, cw / 2, ch * 0.54); }, px, ph);
  const gr = new THREE.Group();
  gr.add(mesh(geo.box(w, h, 0.06), toon({ color: '#ffffff', map: tex }), { cast: false }));
  return gr;
}
function addHouse(S, o) { const h = house(o); S.scene.add(h); return h; }
// signpost(text, { at, face, h, bg, fg })
function signpost(S, text, o = {}) {
  const gr = group(S.scene, o.at || [0, 0, 0]); const h = o.h ?? 1.6;
  for (const s of [-1, 1]) gr.add(mesh(geo.cyl(0.04, 0.04, h, 8), toon(o.post || '#5a4a40'), { at: [s * 0.55, h / 2, 0] }));
  const b = signBoard(text, { w: o.w ?? 1.4, h: o.hh ?? 0.5, bg: o.bg, fg: o.fg }); b.position.y = h - 0.15; gr.add(b);
  if (o.face != null) gr.rotation.y = o.face * DEG; return gr;
}
function fence(S, o = {}) {
  const gr = group(S.scene), a = v3(o.from || [-4, 0, 0]), b = v3(o.to || [4, 0, 0]), n = Math.max(2, Math.round(a.distanceTo(b) / (o.step ?? 0.8))), m = toon(o.color || '#f2ead8');
  for (let i = 0; i <= n; i++) { const p = a.clone().lerp(b, i / n); gr.add(mesh(geo.box(0.1, o.h ?? 0.8, 0.1), m, { at: [p.x, (o.h ?? 0.8) / 2, p.z] })); }
  for (const y of [0.28, 0.6]) { const mid = a.clone().lerp(b, 0.5), len = a.distanceTo(b); const rail = mesh(geo.box(len, 0.07, 0.05), m, { at: [mid.x, y * (o.h ?? 0.8) / 0.8, mid.z] }); rail.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); gr.add(rail); }
  return gr;
}
// poles with sagging wires (the reference's overhead lines)
function wires(S, o = {}) {
  const gr = group(S.scene), pts = (o.poles || [[-10, 0, -6], [0, 0, -6], [10, 0, -6]]).map(v3), h = o.h ?? 5;
  for (const p of pts) { gr.add(mesh(geo.cyl(0.08, 0.1, h, 10), toon(o.color || '#6b5a52'), { at: [p.x, h / 2, p.z] })); gr.add(mesh(geo.box(1.1, 0.08, 0.08), toon(o.color || '#6b5a52'), { at: [p.x, h - 0.4, p.z] })); }
  const wm = toon({ color: '#2a2230', line: 0 });
  for (let i = 0; i + 1 < pts.length; i++) for (const off of [-0.45, 0.45]) {
    const a = pts[i].clone().add(new THREE.Vector3(off, h - 0.35, 0)), b = pts[i + 1].clone().add(new THREE.Vector3(off, h - 0.35, 0)), P = [];
    for (let k = 0; k <= 12; k++) { const p = a.clone().lerp(b, k / 12); p.y -= Math.sin((k / 12) * Math.PI) * (o.sag ?? 0.5); P.push(p.toArray()); }
    gr.add(mesh(geo.tube(`wire${a.toArray().join()}${b.toArray().join()}`, P, 0.022, 24, 5), wm, { cast: false }));
  }
  return gr;
}
function path(S, o = {}) { const a = v3(o.from || [0, 0, -5]), b = v3(o.to || [0, 0, 5]), len = a.distanceTo(b), w = o.w ?? 1.4, mid = a.clone().lerp(b, 0.5); const m = mesh(geo.box(w, 0.05, len), toon({ color: o.color || PAL.path }), { at: [mid.x, o.y ?? 0.34, mid.z], cast: false }); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); m.userData.line = o.line ?? 0.6; S.scene.add(m); return m; }
function pier(S, o = {}) {
  const gr = group(S.scene, o.at || [0, 0, 0]), len = o.len ?? 8, w = o.w ?? 1.6, map = plankTex('pier', PAL.wood, { n: 8, vertical: true, repeat: [1, len / 2] });
  gr.add(mesh(geo.box(w, 0.14, len), toon({ color: '#ffffff', map }), { at: [0, 0.5, len / 2] }));
  for (let i = 0; i <= Math.floor(len / 2); i++) for (const s of [-1, 1]) gr.add(mesh(geo.cyl(0.08, 0.08, 1.4, 8), toon(PAL.woodDark), { at: [s * (w / 2 - 0.08), -0.1, i * 2 + 0.1] }));
  if (o.face != null) gr.rotation.y = o.face * DEG; return gr;
}
function lamp(S, o = {}) {
  const gr = group(S.scene, o.at || [0, 0, 0]), h = o.h ?? 2.4;
  gr.add(mesh(geo.cyl(0.05, 0.07, h, 10), toon(o.color || '#3d3946'), { at: [0, h / 2, 0] }));
  const head = mesh(geo.sphere(0.18, 16, 12), o.on ? glow('#ffe1a0', 2.4, { line: 1 }) : toon('#fff6dc'), { at: [0, h + 0.1, 0] }); gr.add(head);
  if (o.on) { const pl = new THREE.PointLight('#ffd59a', o.power ?? 6, 6, 1.8); pl.position.set(0, h, 0); gr.add(pl); }
  return gr;
}

// atoll reef: a flat turquoise ring with a white surf line on its outer edge
function reef(S, o = {}) {
  const r = o.r ?? 34, w = o.w ?? 5, gr = group(S.scene, o.at || [0, 0, 0]);
  const ring = mesh(geo.ring(r - w / 2, r + w / 2, 128), flat(o.color || '#8fe6e0', { line: 0 }), { rot: [-Math.PI / 2, 0, 0], cast: false }); ring.position.y = -0.02; ring.userData.line = 0; ring.scale.set(o.sx ?? 1, o.sz ?? 1, 1); gr.add(ring);
  const surf = mesh(geo.ring(r + w / 2 - 0.4, r + w / 2 + 0.5, 128), flat('#ffffff', { line: 0 }), { rot: [-Math.PI / 2, 0, 0], cast: false }); surf.position.y = -0.01; surf.userData.noLines = true; surf.scale.set(o.sx ?? 1, o.sz ?? 1, 1); gr.add(surf);
  S.every((t) => { const k = 1 + 0.004 * Math.sin((t + S.t0) * 1.4); surf.scale.set((o.sx ?? 1) * k, (o.sz ?? 1) * k, 1); });
  return gr;
}
// a dotted path through points (routes, orbits, flight loops): S.dots({ pts, r, gap, color, grow: [t0, t1] })
function dots(S, o = {}) {
  const curve = new THREE.CatmullRomCurve3((o.pts || [[0, 0, 0], [1, 0, 0]]).map((p) => new THREE.Vector3(...p)), !!o.closed);
  const len = curve.getLength(), n = Math.max(2, Math.floor(len / (o.gap ?? 0.5))), im = new THREE.InstancedMesh(geo.sphere(o.r ?? 0.08, 12, 8), o.glow ? glow(o.color || '#ffffff', 1.4, { line: 0 }) : toon({ color: o.color || '#ffffff', line: 0.6 }), n);
  im.frustumCulled = false; im.castShadow = false; const M = new THREE.Matrix4();
  const place = (t) => { const k = o.grow ? clamp((t - o.grow[0]) / Math.max(0.01, o.grow[1] - o.grow[0])) : 1; for (let i = 0; i < n; i++) { const p = curve.getPointAt(i / (n - (o.closed ? 0 : 1))); const s = i / n <= k ? 1 : 0; M.makeScale(s, s, s); M.setPosition(p); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; };
  place(0); S.every((t) => place(t)); S.scene.add(im); im.userData.curve = curve; return im;
}
export const API = {
  shadowArea, ground, island, ocean, hills, clouds,
  tree: (S, kind, o) => addTree(S, kind, o), trees: scatter, rock, tufts, flowers,
  house: addHouse, signpost, fence, wires, path, pier, lamp, reef, dots,
};
