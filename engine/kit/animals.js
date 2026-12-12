// toy-diorama farm animals for 'what if' Shorts: a sheep whose wool is a cloud of puffs (it can grow and float away),
// a hen (comb, wattle, wings, optional glasses) and a pig (snout, curly tail, optional mud coat, spa cucumbers + towel).
// Toy proportions, faces +z, metres (sheep ~0.8 m tall, hen ~0.45 m, pig ~0.65 m). Built from primitives, no models.
// Actions  sheep: idle, graze, walk, look, bleat, float
//          hen:   idle, peck, walk, look, cluck, flap, teach
//          pig:   idle, walk, sniff, roll, lie, happy, relax
// Options  sheep: wool (1 = normal, 3 = very overgrown), color, skin; rig.setWool(k) changes it per frame
//          hen:   color, glasses; pig: color, mud (0..1), spa (cucumbers + towel); rig.setMud(k)
import * as THREE from 'three';
import { RNG, clamp, lerp, smooth, shade, toon, geo, mesh, group } from './core.js';

const ink = () => toon({ color: '#151015' });
const glint = () => toon({ color: '#ffffff', line: 0 });
// bead eye with a glint: dark sphere, small white highlight up-front
function bead(parent, at, r = 0.022, white = false) {
  if (white) parent.add(mesh(geo.sphere(r * 1.55, 16, 12), toon({ color: '#ffffff', rim: 0.2 }), { at: [at[0], at[1], at[2] - r * 0.6], cast: false }));
  parent.add(mesh(geo.sphere(r, 14, 10), ink(), { at, cast: false }));
  parent.add(mesh(geo.sphere(r * 0.34, 8, 6), glint(), { at: [at[0] + r * 0.25 * Math.sign(at[0] || 1), at[1] + r * 0.4, at[2] + r * 0.75], cast: false }));
}
const wave = (t, f, ph = 0) => Math.sin(t * f + ph);

// ---------- sheep ----------
const SHEEP_BASE = { bob: 0, pitch: 0, roll: 0, neck: 0, headYaw: 0, headRoll: 0, ear: 0, step: 0, stride: 0, lift: 0, dangle: 0, chew: 0 };
export const SHEEP_ACTIONS = {
  idle(t, o = {}) { const ph = o.phase || 0; return { ...SHEEP_BASE, bob: 0.008 * wave(t, 2.1, ph), headYaw: 0.25 * wave(t, 0.55, ph), headRoll: 0.06 * wave(t, 0.8, ph), ear: 0.25 * Math.max(0, wave(t, 1.7, ph)) ** 8, neck: -0.05 }; },
  graze(t, o = {}) { const ph = o.phase || 0; return { ...SHEEP_BASE, bob: 0.004 * wave(t, 2, ph), neck: 0.95, headYaw: 0.12 * wave(t, 0.7, ph), chew: wave(t, 9, ph), ear: 0.2 }; },
  walk(t, o = {}) { const sp = o.speed ?? 1, ph = t * 6.2 * sp + (o.phase || 0); return { ...SHEEP_BASE, step: ph, stride: 0.45, bob: 0.018 * Math.abs(Math.sin(ph)), roll: 0.03 * Math.sin(ph), neck: 0.1, headYaw: 0.08 * Math.sin(ph * 0.5) }; },
  look(t, o = {}) { const ph = o.phase || 0; return { ...SHEEP_BASE, bob: 0.006 * wave(t, 2, ph), neck: -(o.up ?? 0.25), headYaw: o.yaw ?? 0.5, headRoll: o.tilt ?? 0.12, ear: 0.15 }; },
  bleat(t, o = {}) { const k = Math.max(0, Math.sin(Math.min(t, 1.2) / 1.2 * Math.PI)); return { ...SHEEP_BASE, neck: -0.45 * k, headRoll: 0.08 * wave(t, 18) * k, ear: 0.3 * k, bob: 0.01 * k }; },
  // float: wool lifts the sheep, legs dangle and paddle slowly (o.height, o.rise seconds)
  float(t, o = {}) { const since = o.since ?? t, k = smooth(since / (o.rise ?? 2.5)); return { ...SHEEP_BASE, lift: (o.height ?? 2.5) * k + 0.05 * wave(t, 1.4), dangle: k, roll: 0.08 * wave(t, 1.1) * k, pitch: 0.06 * wave(t, 0.9) * k, step: t * 2.2, stride: 0.25 * k, neck: -0.3 * k, headYaw: 0.4 * wave(t, 0.6) }; },
};
export function makeSheep(o = {}) {
  const T = (c, x = {}) => toon({ color: c, rim: 0.35, rimColor: '#fff6e8', ...x });
  const C = { root: new THREE.Group(), J: {}, actions: SHEEP_ACTIONS, defaultAction: 'idle', kind: 'sheep' };
  const J = C.J, woolCol = o.color || '#f8f3ea', skin = o.skin || '#3d3337';
  J.lift = group(C.root);
  J.body = group(J.lift, [0, 0.5, 0]);
  J.core = mesh(geo.sphere(0.3, 32, 24), T(woolCol), { scale: [1, 0.9, 1.3] }); J.body.add(J.core);
  J.wool = group(J.body);
  const R = RNG('sheep', o.seed ?? 0), puffs = [];
  const N = 30;
  for (let i = 0; i < N; i++) {
    const k = (i + 0.5) / N, th = Math.acos(1 - 2 * k), ph = i * 2.39996 + R.r(-0.2, 0.2);
    const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph);
    if (y < -0.6) continue;
    const base = new THREE.Vector3(x * 0.3, y * 0.26 + 0.02, z * 0.4), r = R.r(0.12, 0.16);
    const p = mesh(geo.sphere(1, 22, 16), T(i % 4 ? woolCol : shade(woolCol, -0.035)), { at: base.toArray(), scale: r });
    p.userData.base = base; p.userData.r = r; J.wool.add(p); puffs.push(p);
  }
  J.neck = group(J.body, [0, 0.1, 0.4]);
  J.head = group(J.neck, [0, 0.05, 0.12]);
  J.head.add(mesh(geo.sphere(0.12, 28, 20), T(skin), { scale: [0.85, 0.95, 1.22] }));
  J.head.add(mesh(geo.sphere(0.07, 18, 12), T(shade(skin, 0.06)), { at: [0, -0.045, 0.1], scale: [1.05, 0.7, 0.8] }));
  for (const s of [-1, 1]) {
    bead(J.head, [s * 0.062, 0.035, 0.083], 0.02, true);
    const ear = group(J.head, [s * 0.1, 0.04, -0.01]); ear.add(mesh(geo.sphere(0.055, 16, 10), T(skin), { at: [s * 0.05, 0, 0], scale: [1.5, 0.42, 0.8] }));
    J[s < 0 ? 'earL' : 'earR'] = ear;
  }
  for (let i = 0; i < 5; i++) J.head.add(mesh(geo.sphere(0.048, 14, 10), T(woolCol), { at: [(i - 2) * 0.032, 0.105 + (i % 2) * 0.012, -0.03 + (i % 2) * 0.03] }));
  J.legs = {};
  for (const [x, z, n] of [[-0.16, 0.22, 'FL'], [0.16, 0.22, 'FR'], [-0.16, -0.24, 'BL'], [0.16, -0.24, 'BR']]) {
    const hip = group(J.body, [x, -0.12, z]); hip.add(mesh(geo.capsule(0.042, 0.28, 6, 12), T(skin), { at: [0, -0.2, 0] })); J.legs[n] = hip;
  }
  let woolK = o.wool ?? 1;
  // more wool: the fleece swells (mostly up and out), the body rides higher on longer legs and the face peeks out in front
  const lift0 = 0.38;
  C.setWool = (k) => {
    woolK = k; const grow = Math.max(0, k - 1);
    for (const p of puffs) { const b = p.userData.base, up = b.y > -0.05; p.position.set(b.x * (1 + grow * 0.62), b.y * (1 + grow * (up ? 0.75 : 0.25)) + grow * 0.06, b.z * (1 + grow * 0.5)); p.scale.setScalar(p.userData.r * (1 + grow * (up ? 0.78 : 0.45))); }
    J.core.scale.set(1 + grow * 0.6, 0.9 + grow * 0.5, 1.3 + grow * 0.6);
    J.body.position.y = 0.5 + grow * 0.14;
    J.neck.position.set(0, 0.1 + grow * 0.12, 0.4 + grow * 0.42);
    J.head.scale.setScalar(1 + grow * 0.12);
    for (const n in J.legs) J.legs[n].scale.y = (lift0 + grow * 0.14) / lift0;
  };
  C.setWool(woolK);
  C.apply = (p) => {
    J.lift.position.y = p.lift;
    J.body.rotation.set(p.pitch, 0, p.roll);
    J.body.position.y = 0.5 + Math.max(0, woolK - 1) * 0.14 + p.bob;
    J.neck.rotation.set(p.neck, p.headYaw, 0); J.head.rotation.set(0.04 * p.chew, 0, p.headRoll);
    J.earL.rotation.z = -0.5 - p.ear; J.earR.rotation.z = 0.5 + p.ear;
    const sw = (ph) => p.stride * Math.sin(ph);
    J.legs.FL.rotation.x = sw(p.step) + p.dangle * 0.25; J.legs.BR.rotation.x = sw(p.step) - p.dangle * 0.2;
    J.legs.FR.rotation.x = sw(p.step + Math.PI) + p.dangle * 0.25; J.legs.BL.rotation.x = sw(p.step + Math.PI) - p.dangle * 0.2;
  };
  C.apply({ ...SHEEP_BASE });
  return C;
}

// ---------- hen ----------
const HEN_BASE = { bob: 0, pitch: 0, roll: 0, neck: 0, headPitch: 0, headYaw: 0, headRoll: 0, wingL: 0, wingR: 0, step: 0, stride: 0, tail: 0 };
export const HEN_ACTIONS = {
  idle(t, o = {}) { const ph = o.phase || 0, jerk = Math.floor(t * 1.4 + ph); const R = RNG('hen-idle', jerk); return { ...HEN_BASE, bob: 0.004 * wave(t, 3, ph), headYaw: R.r(-0.7, 0.7), headRoll: R.r(-0.25, 0.25), headPitch: R.r(-0.1, 0.1), tail: 0.05 * wave(t, 2) }; },
  peck(t, o = {}) { const f = o.rate ?? 2.6, k = Math.max(0, Math.sin(t * f * Math.PI)) ** 3; return { ...HEN_BASE, pitch: 0.55 * k, neck: 0.5 * k, headPitch: 0.4 * k, headYaw: 0.15 * Math.sin(t * 1.3), tail: -0.1 * k }; },
  walk(t, o = {}) { const sp = o.speed ?? 1, ph = t * 7.5 * sp; return { ...HEN_BASE, step: ph, stride: 0.55, bob: 0.01 * Math.abs(Math.sin(ph)), neck: 0.18 * Math.sin(ph * 2), headPitch: -0.1, tail: 0.05 * Math.sin(ph) }; },
  look(t, o = {}) { return { ...HEN_BASE, bob: 0.003 * wave(t, 3), headYaw: o.yaw ?? 0.6, headRoll: o.tilt ?? 0.3, headPitch: -(o.up ?? 0.1) }; },
  cluck(t) { const k = Math.max(0, Math.sin(t * 9)) ** 2; return { ...HEN_BASE, bob: 0.01 * k, neck: -0.15 * k, headPitch: -0.2 * k, wingL: 0.15 * k, wingR: 0.15 * k, tail: 0.1 * k }; },
  flap(t) { const k = Math.sin(t * 22); return { ...HEN_BASE, bob: 0.02 + 0.01 * k, pitch: -0.15, wingL: 0.9 + 0.5 * k, wingR: 0.9 + 0.5 * k, headPitch: -0.2, tail: 0.2 }; },
  // teach: stand tall, one wing raised like a pointer, head turns between board and class (o.yaw)
  teach(t, o = {}) { const nod = 0.12 * Math.max(0, Math.sin(t * 4)) ** 4; return { ...HEN_BASE, pitch: -0.12, neck: -0.12, headYaw: (o.yaw ?? 0) + 0.15 * Math.sin(t * 0.9), headPitch: -0.05 + nod, wingR: 1.1 + 0.08 * Math.sin(t * 3), wingL: 0.05, tail: 0.08 }; },
};
export function makeHen(o = {}) {
  const T = (c, x = {}) => toon({ color: c, rim: 0.35, rimColor: '#fff2df', ...x });
  const C = { root: new THREE.Group(), J: {}, actions: HEN_ACTIONS, defaultAction: 'idle', kind: 'hen' };
  const J = C.J, col = o.color || '#c96a36', dark = shade(col, -0.12), red = '#e2402f', beakCol = '#f2b134', legCol = '#f0b13a';
  J.body = group(C.root, [0, 0.25, 0]);
  J.body.add(mesh(geo.sphere(0.16, 30, 22), T(col), { scale: [0.92, 0.86, 1.1] }));
  J.body.add(mesh(geo.sphere(0.1, 20, 14), T(shade(col, 0.05)), { at: [0, -0.02, 0.1], scale: [1, 1.05, 0.9] }));
  J.tail = group(J.body, [0, 0.07, -0.15]);
  for (const [a, y] of [[-0.45, 0.02], [0, 0.05], [0.45, 0.02]]) { const f = mesh(geo.sphere(0.06, 16, 10), T(dark), { at: [Math.sin(a) * 0.05, y + 0.04, -0.03], scale: [0.45, 1.35, 0.8] }); f.rotation.set(-0.5, 0, a); J.tail.add(f); }
  for (const s of [-1, 1]) {
    const w = group(J.body, [s * 0.13, 0.03, -0.01]); w.add(mesh(geo.sphere(0.1, 20, 14), T(dark), { at: [s * 0.012, -0.02, -0.02], scale: [0.32, 0.7, 1.05] }));
    J[s < 0 ? 'wingL' : 'wingR'] = w;
  }
  J.neck = group(J.body, [0, 0.12, 0.08]);
  J.head = group(J.neck, [0, 0.07, 0.03]);
  J.head.add(mesh(geo.sphere(0.075, 24, 18), T(col)));
  for (const [z, y, r] of [[-0.03, 0.075, 0.024], [0.0, 0.088, 0.028], [0.03, 0.078, 0.024]]) J.head.add(mesh(geo.sphere(r, 12, 10), T(red), { at: [0, y, z] }));
  const beak = mesh(geo.cone(0.024, 0.06, 16), T(beakCol), { at: [0, -0.005, 0.088] }); beak.rotation.x = Math.PI / 2; J.head.add(beak);
  J.head.add(mesh(geo.sphere(0.022, 12, 10), T(red), { at: [0, -0.05, 0.06], scale: [0.7, 1.2, 0.7] }));
  for (const s of [-1, 1]) bead(J.head, [s * 0.045, 0.018, 0.052], 0.014, true);
  if (o.glasses) {
    const gl = group(J.head, [0, 0.018, 0.074]); const fr = toon({ color: o.glassesColor || '#2a2430' });
    for (const s of [-1, 1]) { const r = mesh(geo.torus(0.026, 0.0045, 8, 28), fr, { at: [s * 0.035, 0, 0] }); gl.add(r); }
    gl.add(mesh(geo.cyl(0.004, 0.004, 0.022, 8), fr, { rot: [0, 0, Math.PI / 2] }));
    J.glasses = gl;
  }
  J.legs = {};
  for (const s of [-1, 1]) {
    const hip = group(J.body, [s * 0.055, -0.1, 0.0]);
    hip.add(mesh(geo.cyl(0.012, 0.012, 0.15, 10), T(legCol), { at: [0, -0.075, 0] }));
    for (const a of [-0.5, 0, 0.5]) { const toe = mesh(geo.capsule(0.007, 0.045, 4, 8), T(legCol), { at: [Math.sin(a) * 0.025, -0.148, Math.cos(a) * 0.025] }); toe.rotation.set(Math.PI / 2, 0, -a); hip.add(toe); }
    J.legs[s < 0 ? 'L' : 'R'] = hip;
  }
  C.apply = (p) => {
    J.body.position.y = 0.25 + p.bob; J.body.rotation.set(p.pitch, 0, p.roll);
    J.neck.rotation.set(p.neck, 0, 0); J.head.rotation.set(p.headPitch, p.headYaw, p.headRoll);
    J.wingL.rotation.z = -p.wingL; J.wingR.rotation.z = p.wingR; J.tail.rotation.x = -p.tail;
    J.legs.L.rotation.x = p.stride * Math.sin(p.step) - p.pitch; J.legs.R.rotation.x = p.stride * Math.sin(p.step + Math.PI) - p.pitch;
  };
  C.apply({ ...HEN_BASE });
  return C;
}

// ---------- pig ----------
const PIG_BASE = { bob: 0, pitch: 0, roll: 0, side: 0, headPitch: 0, headYaw: 0, snout: 0, ear: 0, step: 0, stride: 0, tail: 0, tuck: 0, drop: 0 };
export const PIG_ACTIONS = {
  idle(t, o = {}) { const ph = o.phase || 0; return { ...PIG_BASE, bob: 0.006 * wave(t, 2, ph), headYaw: 0.2 * wave(t, 0.6, ph), headPitch: 0.05 * wave(t, 0.9, ph), ear: 0.1 * wave(t, 1.5, ph), tail: t * 3 }; },
  walk(t, o = {}) { const sp = o.speed ?? 1, ph = t * 6.5 * sp; return { ...PIG_BASE, step: ph, stride: 0.5, bob: 0.014 * Math.abs(Math.sin(ph)), roll: 0.03 * Math.sin(ph), headYaw: 0.06 * Math.sin(ph * 0.5), tail: t * 5 }; },
  sniff(t) { return { ...PIG_BASE, headPitch: 0.35, snout: Math.sin(t * 16), ear: 0.1, tail: t * 4 }; },
  // roll: flop onto one side in the mud and wriggle (o.dir 1 or -1)
  roll(t, o = {}) { const since = o.since ?? t, d = o.dir ?? 1, k = smooth(since / 0.6), w = Math.sin(t * 7) * k; return { ...PIG_BASE, side: d * (1.35 * k + 0.25 * w), drop: 0.12 * k, tuck: k, headYaw: 0.2 * w, ear: 0.3 * k, tail: t * 6 }; },
  lie(t) { return { ...PIG_BASE, drop: 0.16, tuck: 1, bob: 0.004 * wave(t, 1.3), headPitch: 0.05, ear: 0.2, tail: t * 0.8 }; },
  happy(t) { const k = Math.abs(Math.sin(t * 6)); return { ...PIG_BASE, bob: 0.03 * k, headPitch: -0.15 * k, ear: 0.35 * k, tail: t * 12, roll: 0.05 * Math.sin(t * 6) }; },
  // relax: lying on its back in a mud bath, head on the rim (spa pose)
  relax(t) { return { ...PIG_BASE, side: 0, pitch: -0.35, drop: 0.2, tuck: 1, bob: 0.004 * wave(t, 1.1), headPitch: -0.25, ear: 0.35, tail: t * 0.5 }; },
};
export function makePig(o = {}) {
  const T = (c, x = {}) => toon({ color: c, rim: 0.35, rimColor: '#ffeef2', ...x });
  const C = { root: new THREE.Group(), J: {}, actions: PIG_ACTIONS, defaultAction: 'idle', kind: 'pig' };
  const J = C.J, pink = o.color || '#f4a9b6', deep = shade(pink, -0.1), mudCol = o.mudColor || '#7b5433';
  J.pose = group(C.root);
  J.body = group(J.pose, [0, 0.34, 0]);
  J.body.add(mesh(geo.sphere(0.28, 32, 24), T(pink), { scale: [0.95, 0.86, 1.3] }));
  J.head = group(J.body, [0, 0.07, 0.33]);
  J.head.add(mesh(geo.sphere(0.19, 30, 22), T(pink), { scale: [1, 0.95, 0.92] }));
  J.snout = group(J.head, [0, -0.03, 0.17]);
  J.snout.add(mesh(geo.cyl(0.075, 0.08, 0.07, 26), T(deep), { rot: [Math.PI / 2, 0, 0] }));
  for (const s of [-1, 1]) J.snout.add(mesh(geo.sphere(0.017, 10, 8), toon({ color: '#5a2a35' }), { at: [s * 0.03, 0, 0.034], scale: [0.8, 1.3, 0.4], cast: false }));
  for (const s of [-1, 1]) {
    bead(J.head, [s * 0.075, 0.06, 0.14], 0.019, true);
    const ear = group(J.head, [s * 0.11, 0.14, 0.0]); const e = mesh(geo.cone(0.06, 0.11, 18), T(pink), { at: [0, 0.04, 0.02] }); e.rotation.set(0.6, 0, s * -0.45); ear.add(e); J[s < 0 ? 'earL' : 'earR'] = ear;
  }
  J.legs = {};
  for (const [x, z, n] of [[-0.14, 0.2, 'FL'], [0.14, 0.2, 'FR'], [-0.14, -0.22, 'BL'], [0.14, -0.22, 'BR']]) {
    const hip = group(J.body, [x, -0.16, z]); hip.add(mesh(geo.capsule(0.05, 0.1, 6, 12), T(pink), { at: [0, -0.1, 0] }));
    hip.add(mesh(geo.cyl(0.05, 0.052, 0.035, 14), T(shade(pink, -0.3)), { at: [0, -0.165, 0] })); J.legs[n] = hip;
  }
  const curl = []; for (let i = 0; i <= 14; i++) { const a = i * 0.75, r = 0.035 * (1 - i / 22); curl.push([Math.cos(a) * r, 0.02 + Math.sin(a) * r + i * 0.002, -i * 0.006]); }
  J.tail = group(J.body, [0, 0.06, -0.36]); J.tail.add(mesh(geo.tube('pigtail', curl, 0.011, 48, 8), T(pink)));
  // mud coat: flat brown splotches that grow over the body
  J.mud = group(J.body); const R = RNG('mud', o.seed ?? 0), splats = [];
  for (let i = 0; i < 22; i++) { const k = (i + 0.5) / 22, th = Math.acos(1 - 2 * k), ph = i * 2.39996; const x = Math.sin(th) * Math.cos(ph), y = Math.cos(th), z = Math.sin(th) * Math.sin(ph); if (y > 0.75) continue; const m = mesh(geo.sphere(1, 16, 12), T(i % 3 ? mudCol : shade(mudCol, -0.08)), { at: [x * 0.262, y * 0.23, z * 0.36] }); m.userData.r = R.r(0.08, 0.13); m.lookAt(0, 0, 0); m.scale.set(0.001, 0.001, 0.001); J.mud.add(m); splats.push(m); }
  C.setMud = (k) => { splats.forEach((m, i) => { const kk = clamp(k * 1.4 - (i / splats.length) * 0.4); const r = m.userData.r * smooth(kk); m.scale.set(Math.max(0.001, r), Math.max(0.001, r), Math.max(0.001, r * 0.28)); }); };
  C.setMud(o.mud ?? 0);
  if (o.spa) {
    const cu = toon({ color: '#7cc85a', rim: 0.3 }), cuIn = toon({ color: '#d9f2a6' });
    for (const s of [-1, 1]) { const c = group(J.head, [s * 0.075, 0.062, 0.158]); c.rotation.set(-0.35, s * 0.35, 0); c.add(mesh(geo.cyl(0.042, 0.042, 0.012, 24), cu, { rot: [Math.PI / 2, 0, 0] })); c.add(mesh(geo.cyl(0.033, 0.033, 0.014, 24), cuIn, { rot: [Math.PI / 2, 0, 0], at: [0, 0, 0.001] })); }
    const tw = toon({ color: '#ffffff', rim: 0.25 }), tw2 = toon({ color: '#eef3f6' });
    const tur = group(J.head, [0, 0.14, -0.02]); tur.add(mesh(geo.torus(0.12, 0.05, 14, 32), tw, { rot: [Math.PI / 2, 0, 0] })); tur.add(mesh(geo.sphere(0.1, 20, 14), tw2, { at: [0, 0.06, -0.01], scale: [1, 0.8, 1] })); J.towel = tur;
  }
  C.apply = (p) => {
    J.pose.rotation.set(0, 0, p.side); J.pose.position.y = -p.drop;
    J.body.position.y = 0.34 + p.bob; J.body.rotation.set(p.pitch, 0, p.roll);
    J.head.rotation.set(p.headPitch, p.headYaw, 0); J.snout.position.y = -0.03 + 0.006 * p.snout;
    J.earL.rotation.z = -p.ear; J.earR.rotation.z = p.ear; J.tail.rotation.z = p.tail;
    const sw = (ph) => p.stride * Math.sin(ph), tk = p.tuck * 1.2;
    J.legs.FL.rotation.x = sw(p.step) - tk; J.legs.BR.rotation.x = sw(p.step) + tk;
    J.legs.FR.rotation.x = sw(p.step + Math.PI) - tk; J.legs.BL.rotation.x = sw(p.step + Math.PI) + tk;
  };
  C.apply({ ...PIG_BASE });
  return C;
}

export function makeAnimal(kind = 'sheep', o = {}) {
  if (kind === 'sheep') return makeSheep(o);
  if (kind === 'hen') return makeHen(o);
  if (kind === 'pig') return makePig(o);
  console.warn('animal: unknown', kind); return makeSheep(o);
}
export const KINDS = ['sheep', 'hen', 'pig'];
