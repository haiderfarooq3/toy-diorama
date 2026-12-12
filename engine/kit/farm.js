// toy-diorama 'what if' kit: farm and studio props for deadpan fact Shorts, plus two helpers.
//   S.prop names: haybale, bucket, coins, pedestal, scale, thermometer, sun, mudpool, chalkboard, chalk, equals, desk,
//                 tray, candle, fleece (a pile of wool for a scale)
//   S.fill({ shape: 'egg' | 'box', at, size, layers: [{ label, value, color, style }], from, dur, cutaway, labels, face })
//     a 3D infographic: a cutaway eggshell or a wire box fills from the bottom, one layer at a time, each layer
//     getting a label pill as it lands. Returns { group, level(t) }.
//   S.rain({ from: [x, y, z] | () => Vector3, r, at, until, n, color, ground }): a little cartoon shower under a cloud
import * as THREE from 'three';
import { RNG, clamp, smooth, shade, toon, glow, geo, mesh, group, textTex, v3, DEG } from './core.js';

const T = (c, x = {}) => toon({ color: c, rim: 0.3, rimColor: '#fff4dc', ...x });

export const FARM_MAKERS = {
  haybale(o) { const g = new THREE.Group(), w = o.w ?? 1.0, h = o.h ?? 0.55, d = o.d ?? 0.7, c = o.color || '#e9c75e'; g.add(mesh(geo.rbox(w, h, d, 0.08), T(c), { at: [0, h / 2, 0] })); for (const x of [-w * 0.28, w * 0.28]) g.add(mesh(geo.box(0.035, h + 0.012, d + 0.012), T(shade(c, -0.28)), { at: [x, h / 2, 0] })); const R = RNG('hay', w, d); for (let i = 0; i < 7; i++) { const s = mesh(geo.capsule(0.012, 0.12, 3, 6), T(shade(c, 0.06)), { at: [R.r(-w / 2, w / 2), h + 0.005, R.r(-d / 2, d / 2)] }); s.rotation.set(Math.PI / 2, R.r(0, 3), R.r(-0.3, 0.3)); g.add(s); } return g; },
  bucket(o) { const g = new THREE.Group(), c = o.color || '#9fb4c8'; g.add(mesh(geo.cyl(0.17, 0.13, 0.26, 28, true), T(c, { side: THREE.DoubleSide }), { at: [0, 0.13, 0] })); g.add(mesh(geo.cyl(0.13, 0.13, 0.01, 28), T(shade(c, -0.2)), { at: [0, 0.006, 0] })); g.add(mesh(geo.torus(0.17, 0.012, 8, 36), T(shade(c, -0.1)), { at: [0, 0.26, 0], rot: [Math.PI / 2, 0, 0] })); if (o.fill) g.add(mesh(geo.cyl(0.155, 0.155, 0.01, 28), T(o.fill), { at: [0, 0.2, 0] })); g.add(mesh(geo.torus(0.17, 0.008, 6, 30, Math.PI), T('#6c6f78'), { at: [0, 0.26, 0], rot: [0, 0, 0] })); return g; },
  coins(o) { const g = new THREE.Group(), n = o.n ?? 14, R = RNG('coins', n, o.seed ?? 0), gold = T(o.color || '#f6c544', { rim: 0.8, rimColor: '#fff1b8' }); const stacks = [[0, 0], [0.13, 0.05], [-0.12, 0.06], [0.04, -0.12], [-0.06, 0.15]]; for (let i = 0; i < n; i++) { const [x, z] = stacks[i % stacks.length], lvl = Math.floor(i / stacks.length); const c = mesh(geo.cyl(0.05, 0.05, 0.014, 26), gold, { at: [x + R.r(-0.01, 0.01), 0.008 + lvl * 0.015, z + R.r(-0.01, 0.01)] }); c.rotation.set(R.r(-0.08, 0.08), 0, R.r(-0.08, 0.08)); g.add(c); } return g; },
  pedestal(o) { const g = new THREE.Group(), r = o.r ?? 0.6, h = o.h ?? 0.5, c = o.color || '#fff7f0'; g.add(mesh(geo.cyl(r, r * 1.04, h, 48), T(c), { at: [0, h / 2, 0] })); g.add(mesh(geo.cyl(r * 1.08, r * 1.08, 0.05, 48), T(shade(c, -0.06)), { at: [0, h + 0.025, 0] })); g.add(mesh(geo.cyl(r * 1.1, r * 1.1, 0.05, 48), T(shade(c, -0.06)), { at: [0, 0.025, 0] })); return g; },
  // a farm scale: platform, a post and a round dial; userData.set(k) turns the needle (0..1 = one full sweep)
  scale(o) { const g = new THREE.Group(), c = o.color || '#e45f4f', w = o.w ?? 0.8; g.add(mesh(geo.rbox(w, 0.1, w * 0.85, 0.03), T('#7d8794'), { at: [0, 0.05, 0] })); g.add(mesh(geo.rbox(w * 0.96, 0.04, w * 0.8, 0.015), T('#c9d1da'), { at: [0, 0.12, 0] })); const ph = o.post ?? 0.75; g.add(mesh(geo.cyl(0.035, 0.035, ph, 12), T('#7d8794'), { at: [0, 0.1 + ph / 2, -w * 0.38] })); const dial = group(g, [0, 0.1 + ph + 0.07, -w * 0.38 + 0.03]); if (o.dialScale) dial.scale.setScalar(o.dialScale); dial.add(mesh(geo.cyl(0.19, 0.19, 0.07, 40), T(c), { rot: [Math.PI / 2, 0, 0] })); const face = textTex(`dial|${o.unit || 'kg'}`, (x, cw, ch) => { x.fillStyle = '#fffaf0'; x.beginPath(); x.arc(cw / 2, ch / 2, cw * 0.48, 0, 7); x.fill(); x.strokeStyle = '#33283a'; x.lineWidth = 6; for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; x.beginPath(); x.moveTo(cw / 2 + Math.sin(a) * cw * 0.36, ch / 2 - Math.cos(a) * ch * 0.36); x.lineTo(cw / 2 + Math.sin(a) * cw * (i % 5 ? 0.42 : 0.45), ch / 2 - Math.cos(a) * ch * (i % 5 ? 0.42 : 0.45)); x.stroke(); } x.fillStyle = '#33283a'; x.font = `700 ${cw * 0.16}px TDRound`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(o.unit || 'kg', cw / 2, ch * 0.7); }, 256, 256); dial.add(mesh(geo.circle(0.16, 40), toon({ color: '#ffffff', map: face }), { at: [0, 0, 0.037], cast: false })); const needle = group(dial, [0, 0, 0.045]); needle.add(mesh(geo.box(0.014, 0.14, 0.01), T('#2b2330'), { at: [0, 0.06, 0] })); needle.add(mesh(geo.sphere(0.02, 12, 8), T('#2b2330'))); g.userData.set = (k) => { needle.rotation.z = -k * Math.PI * 2; }; g.userData.set(o.k ?? 0); g.userData.needle = needle; return g; },
  // a pile of fleece (for a scale): size 1 ~ a 5 kg yearly fleece
  fleece(o) { const g = new THREE.Group(), s = o.size ?? 1, R = RNG('fleece', s, o.seed ?? 0), c = o.color || '#f6efe2'; const n = Math.round(10 + s * 10); for (let i = 0; i < n; i++) { const a = R.r(0, 6.28), rr = R.r(0, 0.22 * s), r = R.r(0.09, 0.14) * (0.8 + s * 0.35); g.add(mesh(geo.sphere(1, 18, 12), T(i % 3 ? c : shade(c, -0.04)), { at: [Math.cos(a) * rr, r * 0.7 + (1 - rr / (0.22 * s + 1e-3)) * 0.12 * s, Math.sin(a) * rr], scale: r })); } return g; },
  // thermometer: userData.set(k) moves the red column (0..1)
  thermometer(o) { const g = new THREE.Group(), h = o.h ?? 1.2; g.add(mesh(geo.capsule(0.07, h, 8, 24), T('#ffffff', { rim: 0.5, rimColor: '#dff2ff' }), { at: [0, h / 2 + 0.16, 0] })); g.add(mesh(geo.sphere(0.13, 24, 16), T('#ef4b3f'), { at: [0, 0.13, 0] })); const col = group(g, [0, 0.2, 0.0]); const bar = mesh(geo.cyl(0.04, 0.04, 1, 16), T('#ef4b3f'), { at: [0, 0.5, 0.02] }); col.add(bar); for (let i = 1; i <= 6; i++) g.add(mesh(geo.box(0.07, 0.012, 0.01), T('#33283a'), { at: [0.08, 0.2 + (h - 0.1) * i / 7, 0.05], cast: false })); g.userData.set = (k) => { col.scale.y = Math.max(0.02, (h - 0.12) * clamp(k)); }; g.userData.set(o.k ?? 0.5); return g; },
  sun(o) { const g = new THREE.Group(), r = o.r ?? 0.35; g.add(mesh(geo.sphere(r, 32, 24), glow(o.color || '#ffd34d', 1.6))); const rays = group(g); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, c = mesh(geo.cone(0.07 * r / 0.35, 0.24 * r / 0.35, 12), T('#ffc93a'), { at: [Math.cos(a) * r * 1.45, Math.sin(a) * r * 1.45, 0] }); c.rotation.z = a - Math.PI / 2; rays.add(c); } g.userData.update = (t) => { rays.rotation.z = t * 0.35; }; return g; },
  // a round mud wallow with a dark rim and slow bubbles
  mudpool(o) { const g = new THREE.Group(), r = o.r ?? 1.0, c = o.color || '#7b5433'; g.add(mesh(geo.cyl(r, r, 0.06, 48), T(c, { rim: 0.6, rimColor: '#c49a6c' }), { at: [0, 0.02, 0], scale: [1, 1, o.sz ?? 0.8] })); g.add(mesh(geo.torus(r, 0.07, 10, 48), T(shade(c, -0.15)), { at: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0], scale: [1, o.sz ?? 0.8, 1] })); const R = RNG('mud', r); const bub = []; for (let i = 0; i < (o.bubbles ?? 5); i++) { const b = mesh(geo.sphere(0.05, 12, 8), T(shade(c, 0.12)), { at: [R.r(-r * 0.6, r * 0.6), 0.05, R.r(-r * 0.45, r * 0.45)] }); b.userData.ph = R.r(0, 3); g.add(b); bub.push(b); } g.userData.update = (t) => { for (const b of bub) { const k = ((t * 0.6 + b.userData.ph) % 1.6) / 1.6; b.scale.setScalar(Math.max(0.001, Math.sin(k * Math.PI) * (k < 0.92 ? 1 : 0))); } }; return g; },
  // chalkboard on an easel; text appears letter by letter between write: [t0, t1] (absolute seconds)
  chalkboard(o) { const g = new THREE.Group(), w = o.w ?? 1.6, h = o.h ?? 1.0, y = o.y ?? 0.75, wood = '#9a6a42'; for (const s of [-1, 1]) { const leg = mesh(geo.box(0.06, y + h, 0.06), T(wood), { at: [s * w * 0.42, (y + h) / 2, -0.06] }); leg.rotation.x = 0.06; g.add(leg); } g.add(mesh(geo.rbox(w + 0.1, h + 0.1, 0.06, 0.02), T(wood), { at: [0, y + h / 2, 0] })); const text = String(o.text || ''); const mk = (n) => textTex(`board|${text}|${n}|${w}|${h}`, (x, cw, ch) => { x.fillStyle = '#2f5a48'; x.fillRect(0, 0, cw, ch); x.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 40; i++) x.fillRect((i * 97) % cw, (i * 53) % ch, 40, 8); x.fillStyle = '#f4f1e8'; x.font = `600 ${ch * (o.size ?? 0.3)}px TDRound`; x.textAlign = 'center'; x.textBaseline = 'middle'; const L = text.slice(0, n).split('\n'); L.forEach((l, i) => x.fillText(l, cw / 2, ch / 2 + (i - (text.split('\n').length - 1) / 2) * ch * (o.size ?? 0.3) * 1.15)); }, 512, Math.round(512 * h / w)); const board = mesh(geo.box(w, h, 0.02), toon({ color: '#ffffff', map: mk(o.write ? 0 : text.length) }), { at: [0, y + h / 2, 0.035], cast: false }); g.add(board); g.add(mesh(geo.box(w * 0.9, 0.04, 0.08), T(wood), { at: [0, y - 0.02, 0.06] })); if (o.write) { let last = -1; g.userData.update = (t) => { const n = Math.round(text.length * clamp((t - o.write[0]) / Math.max(0.01, o.write[1] - o.write[0]))); if (n !== last) { last = n; board.material = toon({ color: '#ffffff', map: mk(n) }); } }; } return g; },
  chalk(o) { const g = new THREE.Group(); g.add(mesh(geo.capsule(o.r ?? 0.035, o.len ?? 0.22, 6, 14), T(o.color || '#fbfaf5', { rim: 0.4 }), { rot: [0, 0, Math.PI / 2] })); return g; },
  equals(o) { const g = new THREE.Group(), c = o.color || '#33283a', w = o.w ?? 0.4; for (const y of [-0.07, 0.07]) g.add(mesh(geo.rbox(w, 0.07, 0.07, 0.03), T(c), { at: [0, y, 0] })); return g; },
  desk(o) { const g = new THREE.Group(), c = o.color || '#c28d5c'; g.add(mesh(geo.rbox(0.5, 0.04, 0.34, 0.015), T(c), { at: [0, 0.32, 0] })); for (const [x, z] of [[-0.21, -0.13], [0.21, -0.13], [-0.21, 0.13], [0.21, 0.13]]) g.add(mesh(geo.cyl(0.018, 0.018, 0.31, 8), T('#6d7480'), { at: [x, 0.155, z] })); return g; },
  tray(o) { const g = new THREE.Group(); g.add(mesh(geo.cyl(0.2, 0.2, 0.02, 32), T('#d8dde4'), { at: [0, 0.01, 0] })); g.add(mesh(geo.cyl(0.05, 0.04, 0.14, 20), T('#ffffff', { rim: 0.5, rimColor: '#e6f4ff' }), { at: [0, 0.09, 0] })); g.add(mesh(geo.cyl(0.044, 0.04, 0.1, 20), T(o.drink || '#ff9fb4'), { at: [0, 0.075, 0] })); g.add(mesh(geo.cyl(0.006, 0.006, 0.18, 8), T('#ff5a7a'), { at: [0.02, 0.15, 0], rot: [0, 0, -0.25] })); g.add(mesh(geo.sphere(0.025, 12, 8), T('#7cc85a'), { at: [-0.035, 0.165, 0] })); return g; },
  // a clawfoot bathtub with bubbles on top (o.bubbles: how many foam balls)
  bathtub(o) { const g = new THREE.Group(), c = o.color || '#ffffff'; g.add(mesh(geo.rbox(1.15, 0.42, 0.62, 0.16, 4), T(c, { rim: 0.5, rimColor: '#e8f4ff' }), { at: [0, 0.33, 0] })); g.add(mesh(geo.rbox(1.0, 0.06, 0.48, 0.05), T('#8fd0ff'), { at: [0, 0.52, 0], cast: false })); for (const [x, z] of [[-0.45, -0.22], [0.45, -0.22], [-0.45, 0.22], [0.45, 0.22]]) g.add(mesh(geo.sphere(0.06, 12, 8), T('#f2c14e'), { at: [x, 0.08, z], scale: [1, 1.4, 1] })); const R = RNG('tub', o.bubbles ?? 18); for (let i = 0; i < (o.bubbles ?? 18); i++) g.add(mesh(geo.sphere(1, 16, 12), T(i % 3 ? '#ffffff' : '#f3f8ff', { rim: 0.6, rimColor: '#dff2ff' }), { at: [R.r(-0.42, 0.42), 0.57 + R.r(0, 0.08), R.r(-0.16, 0.16)], scale: R.r(0.07, 0.12) })); g.add(mesh(geo.cyl(0.025, 0.025, 0.22, 10), T('#c9ced6'), { at: [-0.5, 0.62, 0] })); g.add(mesh(geo.torus(0.06, 0.02, 8, 20, Math.PI), T('#c9ced6'), { at: [-0.44, 0.73, 0], rot: [0, 0, 0] })); return g; },
  candle(o) { const g = new THREE.Group(); g.add(mesh(geo.cyl(0.04, 0.04, o.h ?? 0.14, 16), T(o.color || '#fff4e4'), { at: [0, (o.h ?? 0.14) / 2, 0] })); const f = mesh(geo.sphere(0.02, 10, 8), glow('#ffb347', 2.2), { at: [0, (o.h ?? 0.14) + 0.03, 0], scale: [0.7, 1.4, 0.7], cast: false }); g.add(f); g.userData.update = (t) => { f.scale.set(0.7, 1.3 + 0.15 * Math.sin(t * 13 + (o.ph ?? 0)), 0.7); }; return g; },
};

// ---------- S.fill: a container that fills layer by layer ----------
const eggR = (y) => Math.sqrt(Math.max(0, 1 - y * y)) * (1 - 0.13 * y) * 0.74; // y in [-1, 1], wider at the bottom
function eggLayerGeo(f0, f1, k = 0.94) {
  const ya = -1 + 2 * f0, yb = -1 + 2 * f1, pts = [new THREE.Vector2(0.0001, ya)], n = Math.max(3, Math.round((yb - ya) * 28));
  for (let i = 0; i <= n; i++) { const y = ya + (yb - ya) * (i / n); pts.push(new THREE.Vector2(Math.max(0.0001, eggR(y) * k), y)); }
  pts.push(new THREE.Vector2(0.0001, yb));
  const g = new THREE.LatheGeometry(pts, 56); g.computeVertexNormals(); return g;
}
function fill(S, o = {}) {
  const size = o.size ?? 1, shape = o.shape || 'box', gr = group(S.scene, o.at || [0, 0, 0]); if (o.face != null) gr.rotation.y = o.face * DEG;
  const inner = group(gr); const layers = o.layers || [], total = layers.reduce((a, L) => a + L.value, 0) || 100;
  const T0 = typeof o.from === 'string' ? S.at(o.from) : (o.from ?? 0.3), DUR = o.dur ?? 2.4;
  const each = layers.map((L) => DUR * (0.35 + 0.65 * L.value / total) / (0.35 * layers.length + 0.65));
  const starts = []; let acc = T0; for (const d of each) { starts.push(acc); acc += d; }
  const fr = []; let cum = 0; for (const L of layers) { fr.push([cum / total, (cum + L.value) / total]); cum += L.value; }
  const level = (t) => layers.map((L, i) => smooth((t - starts[i]) / each[i]));
  const H = shape === 'egg' ? size : size, W = o.w ?? size * 0.8, D = o.d ?? size * 0.8;
  const mats = layers.map((L) => toon({ color: L.color || '#ffffff', rim: 0.3, rimColor: '#ffffff' }));
  if (shape === 'egg') {
    inner.scale.setScalar(size / 2); inner.position.y = size / 2;
    if (o.shell !== false) {
      const gap = o.cutaway ?? Math.PI * 0.5, pts = []; for (let i = 0; i <= 40; i++) { const y = -1 + 2 * (i / 40); pts.push(new THREE.Vector2(Math.max(0.0001, eggR(y)), y)); }
      const shell = new THREE.Mesh(new THREE.LatheGeometry(pts, 64, gap / 2 + (o.cutFace ?? 0), Math.PI * 2 - gap), toon({ color: o.shellColor || '#fbf3e4', rim: 0.45, rimColor: '#ffffff', side: THREE.DoubleSide }));
      shell.castShadow = true; shell.receiveShadow = true; inner.add(shell);
    }
    const meshes = layers.map((L, i) => { const m = new THREE.Mesh(eggLayerGeo(fr[i][0], fr[i][0] + 0.002), mats[i]); m.castShadow = true; m.receiveShadow = true; inner.add(m); m.visible = false; return m; });
    let lastKey = '';
    S.every((t) => { const lv = level(t), key = lv.map((v) => v.toFixed(3)).join('|'); if (key === lastKey) return; lastKey = key; lv.forEach((v, i) => { const m = meshes[i]; m.visible = v > 0.001; if (!m.visible) return; const f1 = fr[i][0] + (fr[i][1] - fr[i][0]) * v; m.geometry.dispose(); m.geometry = eggLayerGeo(fr[i][0], Math.max(fr[i][0] + 0.002, f1)); }); });
  } else {
    // wire box: 12 edges as thin bars; layers are slabs that grow up from the floor
    const bar = toon({ color: o.wire || '#ffffff', rim: 0.4 }), e = 0.025 * size;
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) gr.add(mesh(geo.box(e, H, e), bar, { at: [x * W / 2, H / 2, z * D / 2] }));
    for (const y of [0, H]) { for (const z of [-1, 1]) gr.add(mesh(geo.box(W + e, e, e), bar, { at: [0, y, z * D / 2] })); for (const x of [-1, 1]) gr.add(mesh(geo.box(e, e, D + e), bar, { at: [x * W / 2, y, 0] })); }
    const meshes = layers.map((L, i) => { const m = mesh(geo.rbox(W * 0.96, 1, D * 0.96, 0.02), mats[i]); m.visible = false; gr.add(m); return m; });
    S.every((t) => { level(t).forEach((v, i) => { const m = meshes[i], h0 = fr[i][0] * H, h = (fr[i][1] - fr[i][0]) * H * v; m.visible = v > 0.001; m.scale.y = Math.max(0.001, h); m.position.y = h0 + h / 2; }); });
  }
  // label pills: next to each layer when it lands
  if (o.labels !== false) layers.forEach((L, i) => {
    if (!L.label) return; const mid = (fr[i][0] + fr[i][1]) / 2, side = L.side ?? (i % 2 ? -1 : 1);
    const pt = () => { const y = shape === 'egg' ? (mid * size) : mid * H, x = shape === 'egg' ? eggR(-1 + 2 * mid) * size / 2 * 1.05 : W / 2 * 1.05; return gr.localToWorld(new THREE.Vector3(side * x, y, 0)); };
    S.label(L.label, { on: pt, style: L.style || (i ? 'cream' : 'yellow'), at: starts[i] + each[i] * 0.55, dx: side * (L.dx ?? 0.12), dy: L.dy ?? 0 });
  });
  layers.forEach((L, i) => { if (o.sound !== false) S.sfx('pop', { at: starts[i] + 0.02, gain: 0.5, pitch: 0.9 + i * 0.12 }); });
  return { group: gr, level, starts };
}

// ---------- S.rain: a little cartoon shower ----------
function rain(S, o = {}) {
  const n = o.n ?? 70, R = RNG('rain', n, o.seed ?? 0), r = o.r ?? 0.8, gr = group(S.scene), m = toon({ color: o.color || '#8fd0ff', rim: 0.5, rimColor: '#ffffff' });
  const a = typeof o.at === 'string' ? S.at(o.at) : (o.at ?? 0), b = typeof o.until === 'string' ? S.at(o.until) : (o.until ?? S.dur + 1), ground = o.ground ?? 0, sp = o.speed ?? 4.5;
  const drops = []; for (let i = 0; i < n; i++) { const d = mesh(geo.capsule(0.012, 0.09, 3, 6), m, { cast: false }); d.userData.o = [R.r(-1, 1), R.r(-1, 1), R.r(0, 1)]; gr.add(d); drops.push(d); }
  S.every((t) => { const src = typeof o.from === 'function' ? o.from(t) : v3(o.from || [0, 3, 0]); const on = t >= a && t <= b, fall = Math.max(0.2, src.y - ground); drops.forEach((d) => { const [u, w, ph] = d.userData.o; const e = (t - a) * sp / fall - ph, k = ((e % 1) + 1) % 1; d.visible = on && e >= 0; d.position.set(src.x + u * r * Math.sqrt(Math.abs(w)), src.y - 0.1 - k * (fall - 0.1), src.z + w * r * 0.7); }); });
  if (o.sound !== false) S.sfx('rain', { at: a, dur: Math.max(0.5, Math.min(b, S.dur + 0.5) - a), gain: o.gain ?? 0.55 });
  return gr;
}

export const API = { fill, rain };
