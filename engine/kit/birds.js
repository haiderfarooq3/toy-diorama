// toy-diorama birds: a seabird rig (albatross by default, or a gull) with folding two-part wings, a hooked bill,
// webbed feet and an optional coloured leg band; a fluffy chick; and an instanced flock for colonies.
// Actions: stand, sit (on a nest), walk, glide, flap, dance (courtship: bob, sky-point, clack), call, preen, look.
// Chick actions: idle, beg, sleep. Faces +z, metres (an albatross stands about 0.55 m tall).
import * as THREE from 'three';
import { RNG, clamp, lerp, smooth, shade, toon, geo, mesh, group, canvasTex, DEG } from './core.js';

// a leg band: coloured ring, optional text printed around it (e.g. 'Z333'); worn: dull grey metal
export function bandMesh(o = {}) {
  const r = o.r ?? 0.03, h = o.h ?? 0.045, col = o.color || '#e2403a';
  let m;
  if (o.text) { const tex = canvasTex(`band|${o.text}|${col}|${o.ink || ''}`, 512, 96, (x, w, hh) => { x.fillStyle = col; x.fillRect(0, 0, w, hh); x.fillStyle = o.ink || '#ffffff'; x.font = `700 ${Math.round(hh * 0.66)}px TDRound`; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 3; i++) x.fillText(o.text, w * (i + 0.5) / 3, hh * 0.55); }, { wrap: true }); m = toon({ color: '#ffffff', map: tex, rim: 0.4, side: THREE.DoubleSide }); }
  else m = toon({ color: o.worn ? '#9a958f' : col, rim: o.worn ? 0.1 : 0.6, rimColor: '#ffffff', side: THREE.DoubleSide });
  return mesh(geo.cyl(r, r, h, 40, true), m);
}

const KINDS = {
  albatross: { body: '#fbfaf6', back: '#4b4247', wing: '#463d42', under: '#f4f1ea', bill: '#f0b7a2', tip: '#5a5058', legs: '#c7a6b4', smudge: '#6b6168', tail: '#4b4247', len: 0.78 },
  gull: { body: '#ffffff', back: '#a9b4c2', wing: '#a9b4c2', under: '#f4f6f8', bill: '#ffd24a', tip: '#e2473a', legs: '#f0b24a', smudge: null, tail: '#ffffff', len: 0.55 },
  'black-footed': { body: '#5d5357', back: '#4a4145', wing: '#3e363a', under: '#5d5357', bill: '#3a3236', tip: '#2b2427', legs: '#2b2427', smudge: '#d9d2cf', tail: '#3e363a', len: 0.78 },
};

function wingShape(len) { // a long narrow wing panel, root at x=0, tip at x=len
  return [[0, -0.1], [len * 0.35, -0.12], [len * 0.7, -0.1], [len * 0.93, -0.05], [len, 0.0], [len * 0.94, 0.045], [len * 0.62, 0.085], [len * 0.25, 0.11], [0, 0.1]];
}
export function makeBird(kind = 'albatross', o = {}) {
  if (kind === 'chick') return makeChick(o);
  const K = { ...(KINDS[kind] || KINDS.albatross), ...(o.colors || {}) };
  const rim = o.rim ?? 0.5, T = (c, x = {}) => toon({ color: c, rim, rimColor: '#fff6e2', ...x });
  const B = { root: new THREE.Group(), J: {}, actions: BIRD_ACTIONS, defaultAction: 'stand', kind };
  const J = B.J, L = K.len;
  J.scaler = group(B.root); J.scaler.scale.setScalar(o.scale ?? 1);
  J.hips = group(J.scaler, [0, 0.27, 0]);
  J.body = group(J.hips, [0, 0, 0]);
  const body = mesh(geo.sphere(1, 40, 28), T(K.body), { scale: [0.17, 0.165, L * 0.42] }); J.body.add(body);
  const back = mesh(geo.sphere(1, 36, 24), T(K.back), { at: [0, 0.045, -0.04], scale: [0.15, 0.115, L * 0.34] }); J.body.add(back);
  J.tail = group(J.body, [0, 0.02, -L * 0.4]);
  J.tail.add(mesh(geo.rbox(0.13, 0.03, 0.14, 0.012), T(K.tail), { at: [0, 0, -0.04] }));
  // neck + head
  J.neck = group(J.body, [0, 0.07, L * 0.3]);
  J.neck.add(mesh(geo.capsule(0.07, 0.08, 6, 16), T(K.body), { at: [0, 0.05, 0.02], rot: [0.5, 0, 0] }));
  J.head = group(J.neck, [0, 0.13, 0.06]);
  J.head.add(mesh(geo.sphere(0.092, 32, 24), T(K.body), { scale: [0.92, 0.95, 1.08] }));
  if (K.smudge) for (const s of [-1, 1]) J.head.add(mesh(geo.sphere(0.03, 14, 10), T(K.smudge), { at: [s * 0.072, 0.012, 0.035], scale: [0.45, 0.7, 1.25], cast: false }));
  for (const s of [-1, 1]) { J.head.add(mesh(geo.sphere(0.016, 12, 10), T('#1e171b', { rim: 0.0 }), { at: [s * 0.078, 0.018, 0.045], cast: false })); J.head.add(mesh(geo.sphere(0.005, 8, 6), toon({ color: '#ffffff', line: 0 }), { at: [s * 0.088, 0.026, 0.052], cast: false })); }
  // bill: upper + lower mandible, hooked dark tip
  J.bill = group(J.head, [0, -0.012, 0.075]);
  const up = mesh(geo.cyl(0.012, 0.03, 0.15, 16), T(K.bill), { at: [0, 0.006, 0.07], rot: [Math.PI / 2, 0, 0] }); up.scale.set(1, 1, 0.8); J.bill.add(up);
  J.bill.add(mesh(geo.sphere(0.017, 14, 10), T(K.tip), { at: [0, 0.0, 0.145], scale: [0.9, 1.1, 1.2] }));
  J.jaw = group(J.bill, [0, -0.012, 0.0]);
  const lo = mesh(geo.cyl(0.009, 0.022, 0.13, 14), T(shade(K.bill, -0.06)), { at: [0, -0.004, 0.065], rot: [Math.PI / 2, 0, 0] }); lo.scale.set(1, 1, 0.7); J.jaw.add(lo);
  // wings for flight: one long tapered panel per side (dark top, white underside), pivot at the shoulder
  const span = L * (o.span ?? 1.2);
  const wingPts = [[0, -0.12], [span * 0.3, -0.135], [span * 0.6, -0.115], [span * 0.84, -0.075], [span, -0.012], [span * 0.97, 0.028], [span * 0.72, 0.06], [span * 0.42, 0.088], [0, 0.11]];
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    const sh = group(J.body, [s * 0.11, 0.07, 0.08]); J['sh' + k] = sh;
    const inner = group(sh); J['wi' + k] = inner;
    const top = mesh(geo.shape(`wing-${span.toFixed(3)}`, wingPts, 0.028, 0.012), T(K.wing), { rot: [Math.PI / 2, 0, 0] }); top.scale.set(s, 1, 1); inner.add(top);
    const und = mesh(geo.shape(`wing-${span.toFixed(3)}`, wingPts, 0.028, 0.012), T(K.under), { at: [s * span * 0.05, -0.016, 0.0], rot: [Math.PI / 2, 0, 0] }); und.scale.set(s * 0.82, 0.72, 0.6); inner.add(und);
    J['wo' + k] = group(inner, [s * span, 0, 0]);
  }  // folded wings as soft ellipsoids hugging the back and sides (shown when folded; the flat panels show when spread)
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) { const fw = mesh(geo.sphere(1, 32, 20), T(K.wing), { at: [s * 0.085, 0.06, -0.1], scale: [0.095, 0.105, L * 0.47] }); fw.rotation.y = s * 0.06; J.body.add(fw); J['fw' + k] = fw; }
  // legs + webbed feet + optional band
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    const hp = group(J.hips, [s * 0.065, -0.07, 0.04]); J['leg' + k] = hp;
    hp.add(mesh(geo.capsule(0.022, 0.12, 6, 10), T(K.legs), { at: [0, -0.09, 0] }));
    if (o.band && (o.bandSide || 'R') === k) { const bm = bandMesh({ color: o.band === true ? '#e2403a' : o.band, text: o.bandText }); bm.position.set(0, -0.1, 0); hp.add(bm); J.band = bm; }
    if (o.metal && (o.bandSide || 'R') !== k) { const mm = bandMesh({ color: '#cfd6de', worn: o.metal === 'worn', r: 0.028, h: 0.04 }); mm.position.set(0, -0.11, 0); hp.add(mm); J.metal = mm; }
    const ft = group(hp, [0, -0.19, 0.02]); J['ft' + k] = ft;
    ft.add(mesh(geo.shape('foot', [[-0.05, 0], [0.05, 0], [0.06, 0.1], [0.02, 0.085], [0, 0.11], [-0.02, 0.085], [-0.06, 0.1]], 0.012, 0.005), T(shade(K.legs, -0.05)), { rot: [Math.PI / 2, 0, 0], at: [0, 0, -0.01] }));
  }
  B.pose = blankBird(); B.apply = (p) => applyBird(B, p); B.apply(B.pose);
  return B;
}
export function blankBird() { return { drop: 0, pitch: 0, roll: 0, yaw: 0, neck: 0, neckUp: 0, head: 0, headYaw: 0, headRoll: 0, bill: 0, spread: 0, flap: 0, fold: 1, tuck: 0, stepL: 0, stepR: 0, tail: 0, bob: 0, lift: 0 }; }
function applyBird(B, p) {
  const J = B.J;
  J.hips.position.y = 0.27 - p.drop + p.bob + p.lift; J.hips.rotation.set(p.pitch, p.yaw, p.roll);
  J.neck.rotation.set(-0.35 - p.neckUp + p.neck, p.headYaw * 0.4, 0); J.head.rotation.set(0.35 + p.head, p.headYaw * 0.6, p.headRoll);
  J.jaw.rotation.x = p.bill * 0.45;
  J.tail.rotation.x = p.tail;
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    // folded: wing swept back along the body; spread: straight out; flap rotates around the body axis
    // folded: both panels swept back along the body, tilted down over its side, tips crossing over the tail
    const f = clamp(p.fold) * (1 - clamp(p.spread));
    J['sh' + k].rotation.set(0, s * lerp(0, 1.45, f), s * (p.flap + 0.07) * (1 - f));
    J['wi' + k].rotation.set(lerp(0.0, 0.95, f), 0, 0);
    J['wo' + k].rotation.set(0, s * lerp(0, 0.1, f), s * p.flap * 0.6 * (1 - f));
    J['sh' + k].visible = f < 0.5; J['fw' + k].visible = f >= 0.5;
    J['leg' + k].rotation.x = (k === 'L' ? p.stepL : p.stepR) + p.tuck * 1.2;
    J['ft' + k].rotation.x = p.tuck * 0.8;
    J['leg' + k].visible = p.drop < 0.16;
  }
}
const sm = smooth;
export const BIRD_ACTIONS = {
  stand(t, o = {}) { const p = blankBird(); const b = Math.sin(t * 1.9 + (o.phase || 0)); p.bob = 0.004 * b; p.headYaw = (o.look ?? 0) + 0.25 * Math.sin(t * 0.7 + (o.phase || 0)) * (o.wander ?? 1); p.head = 0.05 * Math.sin(t * 1.1); return p; },
  look(t, o = {}) { const p = BIRD_ACTIONS.stand(t, { ...o, wander: 0.2 }); p.headYaw = o.look ?? 0.6; return p; },
  sit(t, o = {}) { const p = BIRD_ACTIONS.stand(t, o); p.drop = 0.17; p.pitch = -0.04; p.neckUp = -0.1; return p; },
  preen(t, o = {}) { const p = BIRD_ACTIONS.sit(t, o); p.neck = 0.7 + 0.15 * Math.sin(t * 3); p.head = 0.4; p.headYaw = 0.9 * Math.sin(t * 0.8); return p; },
  walk(t, o = {}) { const p = blankBird(); const f = o.cadence ?? 2.2, ph = 2 * Math.PI * f * t; p.stepL = 0.45 * Math.sin(ph); p.stepR = -0.45 * Math.sin(ph); p.roll = 0.09 * Math.sin(ph); p.bob = 0.01 * Math.abs(Math.cos(ph)); p.headYaw = 0.1 * Math.sin(ph * 0.5); p.neck = 0.05 * Math.sin(ph * 2); return p; },
  glide(t, o = {}) { const p = blankBird(); p.fold = 0; p.spread = 1; p.tuck = 1; p.lift = 0.02; p.roll = (o.bank ?? 0) + 0.06 * Math.sin(t * 0.9 + (o.phase || 0)); p.flap = 0.05 * Math.sin(t * 1.4); p.pitch = 0.04; p.neckUp = 0.15; p.head = -0.15; return p; },
  flap(t, o = {}) { const p = BIRD_ACTIONS.glide(t, o); const f = o.rate ?? 2.6; p.flap = 0.7 * Math.sin(t * f * 2 * Math.PI); p.bob = -0.02 * Math.sin(t * f * 2 * Math.PI); return p; },
  // landing / take-off: wings up, legs down
  land(t, o = {}) { const p = BIRD_ACTIONS.glide(t, o); const k = sm(t / (o.dur ?? 0.8)); p.tuck = 1 - k; p.flap = 0.5 * Math.sin(t * 14) * (1 - k * 0.6) + 0.35; p.pitch = -0.3 * k; return p; },
  // courtship dance: bobbing, bill clacks, sky-pointing with wings lifted, then a bow
  dance(t, o = {}) {
    const p = BIRD_ACTIONS.stand(t, { ...o, wander: 0 }); const ph = ((t + (o.phase || 0)) % 3.2) / 3.2;
    if (ph < 0.35) { const k = ph / 0.35; p.bob = 0.025 * Math.abs(Math.sin(k * Math.PI * 4)); p.head = -0.1 + 0.2 * Math.sin(k * Math.PI * 4); p.bill = Math.max(0, Math.sin(k * Math.PI * 8)) * 0.8; p.stepL = 0.2 * Math.sin(k * 12); p.stepR = -p.stepL; }
    else if (ph < 0.7) { const k = sm((ph - 0.35) / 0.12) * (1 - sm((ph - 0.6) / 0.1)); p.neckUp = 0.9 * k; p.head = -1.0 * k; p.spread = 0; p.fold = 1 - 0.35 * k; p.drop = -0.03 * k; p.bill = 0.3 * k; }
    else { const k = Math.sin(((ph - 0.7) / 0.3) * Math.PI); p.neck = 0.6 * k; p.head = 0.5 * k; p.headYaw = 0.5 * k; }
    return p;
  },
  call(t, o = {}) { const p = BIRD_ACTIONS.stand(t, o); p.neckUp = 0.4; p.head = -0.5; p.bill = 0.5 + 0.5 * Math.max(0, Math.sin(t * 9)); return p; },
};

// ---------- chick ----------
export function makeChick(o = {}) {
  const T = (c) => toon({ color: c, rim: 0.4, rimColor: '#fff4e0', dark: 0.62 });
  const C = { root: new THREE.Group(), J: {}, actions: CHICK_ACTIONS, defaultAction: 'idle', kind: 'chick' };
  const J = C.J; J.scaler = group(C.root); J.scaler.scale.setScalar(o.scale ?? 1);
  J.body = group(J.scaler, [0, 0.15, 0]);
  const fluff = o.color || '#8a807c';
  J.body.add(mesh(geo.sphere(0.16, 32, 24), T(fluff), { scale: [1, 0.92, 1.05] }));
  const R = RNG('chick', o.seed ?? 0); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 + R.r(-0.3, 0.3); J.body.add(mesh(geo.sphere(0.05, 16, 12), T(shade(fluff, 0.02)), { at: [Math.cos(a) * 0.035, 0.13, Math.sin(a) * 0.035 - 0.03], scale: [0.8, 1.3, 0.8] })); }
  J.head = group(J.body, [0, 0.13, 0.06]);
  J.head.add(mesh(geo.sphere(0.085, 28, 20), T(shade(fluff, 0.05))));
  for (const s of [-1, 1]) { J.head.add(mesh(geo.sphere(0.019, 12, 10), toon({ color: '#1b1518' }), { at: [s * 0.045, 0.02, 0.068], cast: false })); J.head.add(mesh(geo.sphere(0.006, 8, 6), toon({ color: '#ffffff', line: 0 }), { at: [s * 0.045 + 0.005, 0.028, 0.084], cast: false })); }
  J.bill = group(J.head, [0, -0.01, 0.075]);
  J.bill.add(mesh(geo.cyl(0.008, 0.022, 0.09, 12), T('#3a3438'), { at: [0, 0, 0.04], rot: [Math.PI / 2, 0, 0] }));
  C.apply = (p) => { J.body.position.y = 0.15 + p.bob; J.body.rotation.set(p.pitch, 0, p.roll); J.head.rotation.set(p.head, p.headYaw, 0); J.bill.rotation.x = p.bill; };
  C.apply({ bob: 0, pitch: 0, roll: 0, head: 0, headYaw: 0, bill: 0 });
  return C;
}
export const CHICK_ACTIONS = {
  idle(t, o = {}) { return { bob: 0.006 * Math.sin(t * 2.2 + (o.phase || 0)), pitch: 0, roll: 0.05 * Math.sin(t * 1.3 + (o.phase || 0)), head: 0.1 * Math.sin(t * 0.9), headYaw: 0.4 * Math.sin(t * 0.6 + (o.phase || 0)), bill: 0 }; },
  beg(t, o = {}) { const k = Math.max(0, Math.sin(t * 7)); return { bob: 0.02 * k, pitch: -0.15, roll: 0, head: -0.6, headYaw: 0, bill: -0.1 * k }; },
  sleep(t) { return { bob: 0.004 * Math.sin(t * 1.2), pitch: 0.2, roll: 0, head: 0.6, headYaw: 0.3, bill: 0 }; },
};

// ---------- colony: many simple sitting/standing birds as instanced parts ----------
// flock({ n, area: [x0, z0, x1, z1], keep: (x, z) => bool, y, seed, kind, sitting: 0..1, scale, avoid })
export function flock(S, o = {}) {
  const K = KINDS[o.kind || 'albatross'], R = RNG('flock', o.seed ?? 'f'), n = o.n ?? 40;
  const items = [];
  for (let i = 0, tries = 0; i < n && tries < n * 20; tries++) {
    const [x0, z0, x1, z1] = o.area || [-10, -10, 10, 10]; const x = R.r(x0, x1), z = R.r(z0, z1);
    if (o.keep && !o.keep(x, z)) continue; if (o.avoid && o.avoid(x, z)) continue;
    if (items.some((it) => Math.hypot(it.x - x, it.z - z) < (o.spacing ?? 0.9))) continue;
    items.push({ x, z, yaw: R.r(0, 6.28), sit: R.f() < (o.sitting ?? 0.6), s: (o.scale ?? 1) * R.r(0.92, 1.08), ph: R.r(0, 6.28), black: o.mix ? R.f() < o.mix : false }); i++;
  }
  const parts = [
    { g: geo.sphere(1, 24, 16), c: K.body, m: (it) => [[0, 0.27 - (it.sit ? 0.15 : 0), 0], [0.17, 0.16, 0.34]] },
    { g: geo.sphere(1, 24, 16), c: K.back, m: (it) => [[0.08, 0.31 - (it.sit ? 0.15 : 0), -0.12], [0.09, 0.1, 0.34]] },
    { g: geo.sphere(1, 24, 16), c: K.back, m: (it) => [[-0.08, 0.31 - (it.sit ? 0.15 : 0), -0.12], [0.09, 0.1, 0.34]] },
    { g: geo.sphere(1, 20, 14), c: K.body, head: true, m: (it) => [[0, 0.46 - (it.sit ? 0.15 : 0), 0.3], [0.085, 0.088, 0.1]] },
    { g: geo.cone(1, 1, 12), c: K.bill, head: true, bill: true, m: (it) => [[0, 0.445 - (it.sit ? 0.15 : 0), 0.43], [0.022, 0.15, 0.022]] },
    { g: geo.capsule(1, 1, 4, 8), c: K.legs, legs: true, m: (it) => [[0.06, 0.1, 0.03], [0.02, 0.1, 0.02]] },
    { g: geo.capsule(1, 1, 4, 8), c: K.legs, legs: true, m: (it) => [[-0.06, 0.1, 0.03], [0.02, 0.1, 0.02]] },
  ];
  const root = group(S.scene), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const meshes = parts.map((pt) => { const im = new THREE.InstancedMesh(pt.g, toon({ color: pt.c, rim: 0.45, rimColor: '#fff6e2' }), items.length); im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; root.add(im); return im; });
  const place = (t) => {
    items.forEach((it, i) => {
      const bob = Math.sin(t * 1.7 + it.ph), turn = 0.35 * Math.sin(t * 0.5 + it.ph);
      parts.forEach((pt, j) => {
        const [pos, sc] = pt.m(it);
        if (pt.legs && it.sit) { M.makeScale(0, 0, 0); meshes[j].setMatrixAt(i, M); return; }
        P.set(...pos);
        if (pt.head) { P.z += 0.0; P.applyAxisAngle(Y, turn * 0.0); }
        e.set(pt.bill ? Math.PI / 2 + 0.15 : 0, 0, 0); q.setFromEuler(e);
        if (pt.head) { const hq = new THREE.Quaternion().setFromAxisAngle(Y, turn); const pivot = new THREE.Vector3(0, P.y, 0.2); P.sub(pivot).applyQuaternion(hq).add(pivot); q.premultiply(hq); P.y += 0.004 * bob; }
        P.multiplyScalar(it.s); Sc.set(...sc).multiplyScalar(it.s);
        const wq = new THREE.Quaternion().setFromAxisAngle(Y, it.yaw); P.applyQuaternion(wq); q.premultiply(wq);
        P.x += it.x; P.z += it.z; P.y += o.y ?? 0;
        M.compose(P, q, Sc); meshes[j].setMatrixAt(i, M);
      });
    });
    meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  };
  place(S.t0);
  S.every((t) => place(t + S.t0));
  return { root, items };
}
