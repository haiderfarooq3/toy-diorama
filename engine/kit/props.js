// toy-diorama props, all built from primitives: crate, barrel, bench, clipboard, notebook, pen, binoculars, band (leg ring),
// nest, egg, flag, bunting, potted plant, mailbox, buoy, boat, plane, globe/earth, moon, star, lantern, sign card, photo frame.
// S.prop(name, { at, face, scale, ... }) adds one to the scene; props.make(name, o) returns the group (e.g. to put in a hand).
import * as THREE from 'three';
import { RNG, shade, css, toon, glow, flat, geo, mesh, group, lines, textTex, canvasTex, blotchTex, DEG } from './core.js';
import { FARM_MAKERS } from './farm.js';

const T = (c, x = {}) => toon({ color: c, rim: 0.3, rimColor: '#fff4dc', ...x });
const MAKERS = {
  crate(o) { const g = new THREE.Group(), s = o.size ?? 0.6, c = o.color || '#c08a55'; g.add(mesh(geo.rbox(s, s, s, 0.03), T(c), { at: [0, s / 2, 0] })); for (const y of [0.12, 0.88]) g.add(mesh(geo.box(s * 1.02, s * 0.1, s * 1.02), T(shade(c, -0.12)), { at: [0, s * y, 0] })); return g; },
  barrel(o) { const g = new THREE.Group(), c = o.color || '#a8693f'; g.add(mesh(geo.cyl(0.3, 0.3, 0.8, 24), T(c), { at: [0, 0.4, 0] })); for (const y of [0.15, 0.65]) g.add(mesh(geo.torus(0.305, 0.025, 8, 28), T('#5c5560'), { at: [0, y, 0], rot: [Math.PI / 2, 0, 0] })); return g; },
  bench(o) { const g = new THREE.Group(), c = o.color || '#b07a4a'; g.add(mesh(geo.rbox(1.6, 0.08, 0.45, 0.02), T(c), { at: [0, 0.45, 0] })); g.add(mesh(geo.rbox(1.6, 0.35, 0.06, 0.02), T(c), { at: [0, 0.68, -0.2] })); for (const s of [-1, 1]) g.add(mesh(geo.box(0.07, 0.45, 0.4), T('#4a4250'), { at: [s * 0.7, 0.22, 0] })); return g; },
  clipboard(o) { const g = new THREE.Group(); g.add(mesh(geo.rbox(0.2, 0.27, 0.012, 0.01), T('#b98a55'))); const paper = textTex('clip-paper', (x, w, h) => { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#9aa7c7'; x.lineWidth = 3; for (let i = 1; i < 9; i++) { x.beginPath(); x.moveTo(w * 0.1, h * (0.12 + i * 0.09)); x.lineTo(w * (0.6 + 0.3 * ((i * 37) % 5) / 5), h * (0.12 + i * 0.09)); x.stroke(); } }, 128, 170); g.add(mesh(geo.box(0.17, 0.22, 0.004), toon({ color: '#ffffff', map: paper }), { at: [0, -0.015, 0.009], cast: false })); g.add(mesh(geo.rbox(0.07, 0.03, 0.02, 0.006), T('#8d97a8'), { at: [0, 0.125, 0.012] })); return g; },
  notebook(o) { const g = new THREE.Group(); g.add(mesh(geo.rbox(0.16, 0.22, 0.03, 0.008), T(o.color || '#2f6b5a'))); g.add(mesh(geo.box(0.15, 0.21, 0.032), T('#fbf6ea'), { at: [0.006, 0, 0] })); return g; },
  pen(o) { const g = new THREE.Group(); g.add(mesh(geo.cyl(0.008, 0.008, 0.14, 10), T(o.color || '#2c4f9e'), { rot: [0.3, 0, 0] })); return g; },
  binoculars(o) { const g = new THREE.Group(), c = o.color || '#3a3238'; for (const s of [-1, 1]) { g.add(mesh(geo.cyl(0.032, 0.036, 0.12, 14), T(c), { at: [s * 0.04, 0, 0], rot: [Math.PI / 2, 0, 0] })); g.add(mesh(geo.cyl(0.026, 0.026, 0.01, 14), toon({ color: '#9fc3e8', rim: 0.6 }), { at: [s * 0.04, 0, -0.062], rot: [Math.PI / 2, 0, 0], cast: false })); } g.add(mesh(geo.box(0.05, 0.025, 0.05), T(shade(c, 0.1)))); return g; },
  // band({ color, text }): a leg ring
  band(o) { const g = new THREE.Group(); g.add(mesh(geo.cyl(o.r ?? 0.05, o.r ?? 0.05, o.h ?? 0.06, 28, true), T(o.color || '#c9cfd8', { side: THREE.DoubleSide, rim: 0.7, rimColor: '#ffffff' }))); return g; },
  nest(o) { const g = new THREE.Group(), r = o.r ?? 0.42; g.add(mesh(geo.torus(r, r * 0.32, 12, 36), T(o.color || '#d7bd86', { dark: 0.6 }), { at: [0, 0.04, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1, 0.55] })); g.add(mesh(geo.circle(r, 36), T(shade(o.color || '#d7bd86', -0.08)), { at: [0, 0.035, 0], rot: [-Math.PI / 2, 0, 0], cast: false })); lines(g, { group: `nest${r}` }); return g; },
  egg(o) { const g = new THREE.Group(); g.add(mesh(geo.sphere(o.r ?? 0.07, 24, 18), T(o.color || '#fbf8f0', { rim: 0.5 }), { at: [0, (o.r ?? 0.07) * 1.2, 0], scale: [1, 1.3, 1] })); return g; },
  flag(o) { const g = new THREE.Group(), h = o.h ?? 2.2; g.add(mesh(geo.cyl(0.03, 0.03, h, 10), T('#d8d4cc'), { at: [0, h / 2, 0] })); const cl = mesh(geo.plane(0.7, 0.45, 12, 1), T(o.color || '#e24b4b', { side: THREE.DoubleSide }), { at: [0.36, h - 0.28, 0] }); g.add(cl); g.userData.update = (t) => { const p = cl.geometry.attributes.position; }; return g; },
  bunting(o) { const g = new THREE.Group(), a = new THREE.Vector3(...(o.from || [-2, 2.5, 0])), b = new THREE.Vector3(...(o.to || [2, 2.5, 0])), n = o.n ?? 10, cols = o.colors || ['#ff6b5b', '#ffd23f', '#5ec2ff', '#7bd389', '#ffffff']; const tri = geo.shape('bunt', [[-0.14, 0], [0.14, 0], [0, -0.3]], 0.01, 0.004); for (let i = 0; i < n; i++) { const p = a.clone().lerp(b, (i + 0.5) / n); p.y -= Math.sin(((i + 0.5) / n) * Math.PI) * 0.25; g.add(mesh(tri, T(cols[i % cols.length], { side: THREE.DoubleSide }), { at: p.toArray(), rot: [0, Math.atan2(b.x - a.x, b.z - a.z) - Math.PI / 2, 0] })); } return g; },
  plant(o) { const g = new THREE.Group(); g.add(mesh(geo.cyl(0.14, 0.11, 0.24, 18), T(o.pot || '#d9653b'), { at: [0, 0.12, 0] })); const R = RNG('plant', o.seed ?? 0); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.28; const l = mesh(geo.sphere(1, 12, 8), T(o.color || '#4caf50'), { at: [Math.cos(a) * 0.06, 0.38, Math.sin(a) * 0.06], scale: [0.04, 0.2, 0.08] }); l.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); g.add(l); } return g; },
  mailbox(o) { const g = new THREE.Group(); g.add(mesh(geo.cyl(0.04, 0.04, 1.0, 8), T('#5a4a40'), { at: [0, 0.5, 0] })); g.add(mesh(geo.rbox(0.25, 0.25, 0.45, 0.1), T(o.color || '#e2473a'), { at: [0, 1.1, 0] })); return g; },
  buoy(o) { const g = new THREE.Group(); g.add(mesh(geo.sphere(0.35, 24, 16), T(o.color || '#ff6b3d'), { scale: [1, 0.8, 1] })); g.add(mesh(geo.cyl(0.36, 0.36, 0.1, 24), T('#ffffff'), { at: [0, 0.05, 0] })); return g; },
  boat(o) { const g = new THREE.Group(), c = o.color || '#ffffff'; const hull = mesh(geo.rbox(1.0, 0.45, 2.6, 0.18), T(c), { at: [0, 0.2, 0] }); hull.scale.x = 1; g.add(hull); g.add(mesh(geo.rbox(0.95, 0.08, 2.55, 0.03), T(o.stripe || '#e2473a'), { at: [0, 0.32, 0] })); g.add(mesh(geo.rbox(0.7, 0.5, 0.8, 0.06), T('#f4f1ea'), { at: [0, 0.65, -0.3] })); g.add(mesh(geo.box(0.55, 0.22, 0.05), toon({ color: '#5e8fd0', rim: 0.4 }), { at: [0, 0.72, 0.11] })); return g; },
  // a small propeller plane (generic, no markings)
  plane(o) {
    const g = new THREE.Group(), c = o.color || '#e8e4dc', s = o.size ?? 1;
    g.add(mesh(geo.capsule(0.32 * s, 2.6 * s, 8, 20), T(c), { rot: [Math.PI / 2, 0, 0] }));
    g.add(mesh(geo.rbox(4.6 * s, 0.1 * s, 0.75 * s, 0.04), T(c), { at: [0, 0.05 * s, 0.25 * s] }));
    g.add(mesh(geo.rbox(1.6 * s, 0.08 * s, 0.45 * s, 0.03), T(c), { at: [0, 0.1 * s, -1.55 * s] }));
    g.add(mesh(geo.rbox(0.08 * s, 0.6 * s, 0.5 * s, 0.03), T(c), { at: [0, 0.4 * s, -1.6 * s] }));
    g.add(mesh(geo.rbox(4.62 * s, 0.11 * s, 0.12 * s, 0.03), T(o.stripe || '#3d6fd6'), { at: [0, 0.05 * s, 0.55 * s] }));
    g.add(mesh(geo.sphere(0.25 * s, 16, 12), toon({ color: '#9fc3e8', rim: 0.6 }), { at: [0, 0.22 * s, 0.55 * s], scale: [1, 0.7, 1.5] }));
    const prop = group(g, [0, 0, 1.68 * s]); prop.add(mesh(geo.sphere(0.12 * s, 12, 8), T('#3a3238'))); for (const a of [0, Math.PI / 2]) prop.add(mesh(geo.rbox(0.08 * s, 1.1 * s, 0.03 * s, 0.015), T('#3a3238'), { rot: [0, 0, a] }));
    g.userData.update = (t) => { prop.rotation.z = t * 40; };
    return g;
  },
  // earth/moon toys for space shots
  earth(o) {
    const r = o.r ?? 2, tex = canvasTex('toy-earth', 1024, 512, (x, w, h) => { x.fillStyle = '#3f8ee6'; x.fillRect(0, 0, w, h); const R = RNG('earth'); x.fillStyle = '#7fd06a'; for (let i = 0; i < 9; i++) { const cx = R.r(0, w), cy = R.r(h * 0.2, h * 0.8), rx = R.r(40, 150), ry = R.r(30, 90); x.beginPath(); for (let k = 0; k < 24; k++) { const a = (k / 24) * 6.283, rr = 1 + 0.25 * Math.sin(a * 3 + i); x.lineTo(cx + Math.cos(a) * rx * rr, cy + Math.sin(a) * ry * rr); } x.closePath(); x.fill(); } x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h * 0.07); x.fillRect(0, h * 0.93, w, h * 0.07); }, { repeat: [1, 1] });
    const g = new THREE.Group(); g.add(mesh(geo.sphere(r, 64, 40), toon({ color: '#ffffff', map: tex, rim: 0.6, rimColor: '#bfe6ff' }))); return g;
  },
  moon(o) { const r = o.r ?? 1, g = new THREE.Group(); g.add(mesh(geo.sphere(r, 56, 36), T(o.color || '#e9e4da', { rim: 0.5 }))); const R = RNG('moon'); for (let i = 0; i < 14; i++) { const a = R.r(0, 6.28), b = R.r(-1.1, 1.1), cr = r * R.r(0.07, 0.18); const p = new THREE.Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(r * 0.985); const c = mesh(geo.cyl(cr, cr * 0.8, r * 0.04, 20), T('#cfc8bd'), { at: p.toArray(), cast: false }); c.lookAt(p.clone().multiplyScalar(2)); c.rotateX(Math.PI / 2); g.add(c); } return g; },
  star(o) { const g = new THREE.Group(), pts = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.4 : 1; pts.push([Math.cos(a) * r * (o.r ?? 0.3), Math.sin(a) * r * (o.r ?? 0.3)]); } g.add(mesh(geo.shape(`star${o.r ?? 0.3}`, pts, 0.08, 0.03), o.glow ? glow(o.color || '#ffd84a', 1.6, { line: 1 }) : T(o.color || '#ffd84a'))); return g; },
  lantern(o) { const g = new THREE.Group(); g.add(mesh(geo.sphere(0.22, 20, 14), o.on === false ? T(o.color || '#ff9a5a') : glow(o.color || '#ffb36b', 1.7, { line: 1 }), { scale: [1, 1.2, 1] })); for (const y of [-0.26, 0.26]) g.add(mesh(geo.cyl(0.1, 0.1, 0.06, 14), T('#3a3238'), { at: [0, y, 0] })); return g; },
  // a printed card on a stand (title cards, plaques)
  card(o) { const w = o.w ?? 1.2, h = o.h ?? 0.8, tex = textTex(`card|${o.text}|${o.bg}|${o.fg}|${w}|${h}`, (x, cw, ch) => { x.fillStyle = o.bg || '#fffaf0'; x.fillRect(0, 0, cw, ch); x.fillStyle = o.fg || '#33283a'; x.textAlign = 'center'; x.textBaseline = 'middle'; const L = String(o.text || '').split('\n'); let s = ch * 0.3 / Math.max(1, L.length * 0.7); x.font = `700 ${s}px TDRound`; while (L.some((l) => x.measureText(l).width > cw * 0.86) && s > 8) { s -= 2; x.font = `700 ${s}px TDRound`; } L.forEach((l, i) => x.fillText(l, cw / 2, ch / 2 + (i - (L.length - 1) / 2) * s * 1.15)); }, 512, Math.round(512 * h / w)); const g = new THREE.Group(); g.add(mesh(geo.rbox(w, h, 0.04, 0.02), toon({ color: '#ffffff', map: tex }))); return g; },
  frame(o) { const g = new THREE.Group(), w = o.w ?? 0.5, h = o.h ?? 0.4; g.add(mesh(geo.rbox(w, h, 0.04, 0.015), T(o.color || '#8a5a3a'))); g.add(mesh(geo.box(w * 0.82, h * 0.8, 0.045), T(o.inner || '#f4ecd8'), { cast: false })); return g; },
};
Object.assign(MAKERS, FARM_MAKERS); // haybale, bucket, coins, pedestal, scale, fleece, thermometer, sun, mudpool, chalkboard, chalk, equals, desk, tray, candle
export function make(name, o = {}) { const f = MAKERS[name]; if (!f) { console.warn('prop: unknown', name); return new THREE.Group(); } const g = f(o); if (o.scale != null) g.scale.setScalar(o.scale); return g; }
function prop(S, name, o = {}) {
  const g = make(name, o); if (o.at) g.position.set(...o.at); if (o.face != null) g.rotation.y = o.face * DEG; if (o.tilt) g.rotation.x = o.tilt * DEG; if (o.roll) g.rotation.z = o.roll * DEG;
  (o.parent || S.scene).add(g); if (g.userData.update) S.every((t) => g.userData.update(t + S.t0)); return g;
}
export const API = { prop };
export const NAMES = Object.keys(MAKERS);
