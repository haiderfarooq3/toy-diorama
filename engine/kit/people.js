// toy-diorama people: chunky toy figures (big round head, short body) with faces drawn as crisp 2D decals
// (dot-and-ring eyes, brows, glasses, blush, mouth shapes), hair and hats as simple shells, posed per frame by
// actions (idle, walk, run, sit, kneel, crouch, point, wave, cheer, hold, write, binoculars, reach, clap, talk,
// look, nod, salute, carry). Moods change the face: smile, happy, surprised, calm, sad, talk, wow. Faces +z.
// The joint/pose idea comes from cel-story's human.js (MIT, Haider Farooq); proportions and faces are new.
import * as THREE from 'three';
import { RNG, clamp, lerp, smooth, shade, css, toon, geo, mesh, group, canvasTex, hashStr, DEG } from './core.js';

export const SKIN = { light: '#f6d2b5', fair: '#fbe0c8', tan: '#e2ad84', brown: '#b77a4e', dark: '#7a4c31' };
export const HAIR = { black: '#2a2326', brown: '#6a4630', blond: '#e2bd63', red: '#b2532e', gray: '#b8b4b4', white: '#f2efe9', auburn: '#8a3f2a' };
export const OUTFITS = {
  casual: { top: '#f08a4b', bottom: '#3f5d9e', shoes: '#f4f1ea' },
  hoodie: { top: '#5aa9e6', bottom: '#e9e2cf', shoes: '#f4f1ea', hood: true },
  field: { top: '#c9b48a', bottom: '#7d6b52', shoes: '#5a4636', vest: '#8f8a5a', hat: 'field', hatColor: '#d9c9a0' },
  ranger: { top: '#7c8f5a', bottom: '#5b4c3c', shoes: '#4a3a2c', hat: 'cap', hatColor: '#5f704a' },
  lab: { top: '#ffffff', bottom: '#3c4a6b', shoes: '#2e2a30', coat: true },
  uniform: { top: '#2d3556', bottom: '#2d3556', shoes: '#1f1c24', buttons: '#f2c94c', hat: 'peak', hatColor: '#2d3556' },
  sailor: { top: '#f7f4ee', bottom: '#2c3e6b', shoes: '#1f1c24', hat: 'sailor', hatColor: '#ffffff' },
  dress: { top: '#e86f8c', bottom: '#e86f8c', shoes: '#7a3b4f', skirt: true },
  granny: { top: '#7b5a9e', bottom: '#4a3d63', shoes: '#3a2f45', apron: '#f4ead6', skirt: true, hairStyle: 'bun' },
  kid: { top: '#ffcf3f', bottom: '#4f8be0', shoes: '#f4f1ea', scale: 0.72 },
  suit: { top: '#3a3f4f', bottom: '#3a3f4f', shoes: '#1f1c24', shirt: '#f7f4ee', tie: '#c0413a' },
  volunteer: { top: '#ffb84a', bottom: '#5c6e8a', shoes: '#f0ebe0', hat: 'bucket', hatColor: '#f2e3bd' },
};

// ---------- faces ----------
function drawFace(x, w, h, f, mood, blink) {
  x.clearRect(0, 0, w, h);
  const ink = '#2a2026', cx = w / 2, ey = h * 0.47, ex = w * 0.14, er = w * (f.eyeSize ?? 0.068);
  const look = f.look ?? 0;
  // blush
  if (f.blush !== false) { x.fillStyle = 'rgba(255,120,120,0.28)'; for (const s of [-1, 1]) { x.beginPath(); x.ellipse(cx + s * w * 0.2, h * 0.6, w * 0.055, h * 0.032, 0, 0, Math.PI * 2); x.fill(); } }
  // eyes
  for (const s of [-1, 1]) {
    const X = cx + s * ex;
    if (blink || mood === 'calm-closed') { x.strokeStyle = ink; x.lineWidth = w * 0.014; x.lineCap = 'round'; x.beginPath(); x.arc(X, ey - er * 0.2, er * 0.85, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke(); continue; }
    const r = mood === 'surprised' || mood === 'wow' ? er * 1.12 : er;
    x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(X, ey, r, r * 1.08, 0, 0, Math.PI * 2); x.fill();
    x.strokeStyle = ink; x.lineWidth = w * 0.012; x.stroke();
    const pr = r * (mood === 'surprised' ? 0.42 : 0.52);
    x.fillStyle = ink; x.beginPath(); x.ellipse(X + look * r * 0.38, ey + r * 0.08, pr, pr * 1.1, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#ffffff'; x.beginPath(); x.arc(X + look * r * 0.38 - pr * 0.35, ey - pr * 0.3, pr * 0.32, 0, Math.PI * 2); x.fill();
    if (mood === 'happy' || mood === 'smile') { x.strokeStyle = ink; x.lineWidth = w * 0.009; x.beginPath(); x.arc(X, ey + r * 1.75, r * 0.9, 1.25 * Math.PI, 1.75 * Math.PI); x.stroke(); }
  }
  // brows
  const bc = f.browColor || ink; x.strokeStyle = bc; x.lineCap = 'round'; x.lineWidth = w * (f.browW ?? 0.016);
  const lift = mood === 'surprised' || mood === 'wow' ? -h * 0.03 : mood === 'sad' ? h * 0.005 : 0;
  for (const s of [-1, 1]) { const X = cx + s * ex, Y = ey - er * 1.55 + lift; const tilt = mood === 'sad' ? -s * h * 0.015 : mood === 'determined' ? s * h * 0.018 : 0; x.beginPath(); x.moveTo(X - s * er * 0.85, Y + tilt); x.quadraticCurveTo(X, Y - h * 0.012, X + s * er * 0.85, Y - tilt); x.stroke(); }
  // glasses
  if (f.glasses) { x.strokeStyle = f.glassesColor || ink; x.lineWidth = w * 0.013; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * ex, ey, er * 1.55, 0, Math.PI * 2); x.stroke(); } x.beginPath(); x.moveTo(cx - ex + er * 1.55, ey); x.quadraticCurveTo(cx, ey - er * 0.5, cx + ex - er * 1.55, ey); x.stroke(); }
  // nose
  x.strokeStyle = shade(f.skin, -0.28).getStyle(); x.lineWidth = w * 0.01; x.lineCap = 'round'; x.beginPath(); x.arc(cx + w * 0.004, h * 0.575, w * 0.018, -0.2 * Math.PI, 0.55 * Math.PI); x.stroke();
  // wrinkles (older faces)
  if (f.age === 'old') { x.strokeStyle = shade(f.skin, -0.22).getStyle(); x.lineWidth = w * 0.007; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx + s * (ex + er * 1.9), ey + er * 0.1, er * 0.5, s > 0 ? -0.35 * Math.PI : 0.65 * Math.PI, s > 0 ? 0.35 * Math.PI : 1.35 * Math.PI); x.stroke(); } x.beginPath(); x.moveTo(cx - w * 0.06, h * 0.335); x.lineTo(cx + w * 0.06, h * 0.335); x.stroke(); }
  // mustache / beard shading
  if (f.mustache) { x.fillStyle = f.hair; x.beginPath(); x.ellipse(cx - w * 0.04, h * 0.64, w * 0.05, h * 0.018, 0.2, 0, Math.PI * 2); x.ellipse(cx + w * 0.04, h * 0.64, w * 0.05, h * 0.018, -0.2, 0, Math.PI * 2); x.fill(); }
  // mouth
  x.strokeStyle = ink; x.fillStyle = '#7a2e3a'; x.lineWidth = w * 0.013; x.lineCap = 'round';
  const my = h * 0.685;
  if (mood === 'happy' || mood === 'wow' || mood === 'talk-open') { x.beginPath(); x.moveTo(cx - w * 0.06, my - h * 0.01); x.quadraticCurveTo(cx, my + h * 0.075, cx + w * 0.06, my - h * 0.01); x.closePath(); x.fill(); x.stroke(); x.fillStyle = '#ff8f9c'; x.beginPath(); x.ellipse(cx, my + h * 0.028, w * 0.026, h * 0.012, 0, 0, Math.PI * 2); x.fill(); }
  else if (mood === 'surprised') { x.beginPath(); x.ellipse(cx, my + h * 0.01, w * 0.026, h * 0.03, 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
  else if (mood === 'sad') { x.beginPath(); x.arc(cx, my + h * 0.04, w * 0.045, 1.2 * Math.PI, 1.8 * Math.PI); x.stroke(); }
  else if (mood === 'talk') { x.beginPath(); x.ellipse(cx, my + h * 0.008, w * 0.035, h * 0.02, 0, 0, Math.PI * 2); x.fill(); x.stroke(); }
  else { x.beginPath(); x.arc(cx, my - h * 0.03, w * 0.05, 0.22 * Math.PI, 0.78 * Math.PI); x.stroke(); }
}
function faceTex(f, mood, blink) {
  const key = `face|${f.key}|${mood}|${blink ? 1 : 0}`;
  return canvasTex(key, 512, 512, (x, w, h) => drawFace(x, w, h, f, mood, blink), { wrap: false, aniso: 16 });
}

// ---------- the figure ----------
export function makePerson(spec = {}) {
  spec = Object.fromEntries(Object.entries(spec).filter(([, v]) => v !== undefined));
  const o = { ...(OUTFITS[spec.outfit || 'casual'] || OUTFITS.casual), ...spec };
  const skinC = SKIN[o.skin] || o.skin || SKIN.light, hairC = HAIR[o.hair] || o.hair || HAIR.brown;
  const rim = o.rim ?? 0.45, rimColor = o.rimColor || '#fff3d6';
  const T = (c, extra = {}) => toon({ color: c, rim, rimColor, ...extra });
  const mTop = T(o.top), mBot = T(o.bottom), mSkin = T(skinC), mShoe = T(o.shoes), mHair = T(hairC);
  const H = { root: new THREE.Group(), J: {}, spec: o, actions: ACTIONS, defaultAction: 'idle' };
  const J = H.J, sc = o.scale || 1;
  const thigh = 0.17, shin = 0.16, hipY = thigh + shin + 0.11;
  H.hipY = hipY;
  J.scaler = group(H.root); J.scaler.scale.setScalar(sc);
  J.pelvis = group(J.scaler, [0, hipY, 0]);
  J.pelvis.add(mesh(geo.rbox(0.31, 0.15, 0.22, 0.06), mBot, { at: [0, 0.0, 0] }));
  J.spine = group(J.pelvis, [0, 0.05, 0]);
  const torso = mesh(geo.capsule(0.15, 0.16, 8, 20), mTop, { at: [0, 0.17, 0] }); torso.scale.set(1.08, 1, 0.82); J.spine.add(torso);
  if (o.skirt) { const sk = mesh(geo.cyl(0.17, 0.25, 0.32, 24), T(o.bottom), { at: [0, -0.06, 0] }); sk.scale.z = 0.85; J.spine.add(sk); }
  if (o.apron) J.spine.add(mesh(geo.rbox(0.24, 0.34, 0.03, 0.012), T(o.apron), { at: [0, -0.02, 0.17] }));
  if (o.coat) { const c = mesh(geo.cyl(0.17, 0.21, 0.52, 22, true), T('#fbfaf6', { side: THREE.DoubleSide }), { at: [0, 0.05, 0] }); c.scale.z = 0.86; J.spine.add(c); }
  if (o.vest) { const v = mesh(geo.capsule(0.158, 0.12, 6, 18), T(o.vest), { at: [0, 0.16, 0] }); v.scale.set(1.12, 0.95, 0.86); J.spine.add(v); for (const s of [-1, 1]) J.spine.add(mesh(geo.rbox(0.08, 0.07, 0.03, 0.01), T(shade(o.vest, -0.08)), { at: [s * 0.075, 0.12, 0.14] })); }
  if (o.shirt) J.spine.add(mesh(geo.rbox(0.08, 0.16, 0.02, 0.008), T(o.shirt), { at: [0, 0.24, 0.125] }));
  if (o.tie) J.spine.add(mesh(geo.rbox(0.035, 0.15, 0.02, 0.008), T(o.tie), { at: [0, 0.22, 0.135] }));
  if (o.buttons) for (const y of [0.08, 0.16, 0.24]) J.spine.add(mesh(geo.sphere(0.014, 8, 6), T(o.buttons), { at: [0, y, 0.13], cast: false }));
  if (o.hood) J.spine.add(mesh(geo.torus(0.13, 0.045, 10, 24), T(o.top), { at: [0, 0.33, -0.04], rot: [Math.PI / 2 + 0.3, 0, 0] }));
  if (o.backpack) J.spine.add(mesh(geo.rbox(0.24, 0.28, 0.12, 0.04), T(o.backpack), { at: [0, 0.18, -0.16] }));
  if (o.binoculars) { J.spine.add(mesh(geo.torus(0.12, 0.008, 6, 24), T('#3a3238'), { at: [0, 0.25, 0.03], rot: [Math.PI / 2 - 0.5, 0, 0] })); const bn = group(J.spine, [0, 0.13, 0.16]); for (const s of [-1, 1]) bn.add(mesh(geo.cyl(0.03, 0.03, 0.1, 12), T('#3a3238'), { at: [s * 0.035, 0, 0] })); J.bino = bn; }
  // neck + head
  J.neck = group(J.spine, [0, 0.34, 0]);
  J.neck.add(mesh(geo.cyl(0.05, 0.055, 0.07, 12), mSkin, { at: [0, 0.01, 0] }));
  J.head = group(J.neck, [0, 0.245, 0.0]);
  const HR = o.headSize ?? 0.235;
  const skull = mesh(geo.sphere(HR, 40, 30), mSkin, { receive: false }); skull.scale.set(1.0, 0.97, 0.96); J.head.add(skull); // faces stay clean: no cast shadows on the head
  for (const s of [-1, 1]) J.head.add(mesh(geo.sphere(0.042, 14, 10), mSkin, { at: [s * HR * 0.97, -0.01, 0], scale: [0.55, 1, 0.8] }));
  // face decal: a cap over the front of the skull with the face drawn on it
  const F = { key: `${o.name || ''}|${skinC}|${hairC}|${o.glasses ? 1 : 0}|${o.age || ''}|${o.mustache ? 1 : 0}|${o.eyeSize ?? ''}|${o.look ?? 0}`, skin: new THREE.Color(skinC), hair: css(hairC), glasses: o.glasses, age: o.age, mustache: o.mustache, eyeSize: o.eyeSize, browColor: o.age === 'old' ? css(shade(hairC, -0.25)) : null, look: o.look ?? 0 };
  const faceMat = new THREE.MeshToonMaterial({ map: faceTex(F, 'smile', false), transparent: true, gradientMap: mSkin.gradientMap, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const face = mesh(geo.cap(HR * 1.004, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.9, 1.75, 48, 40), faceMat, { cast: false, receive: false }); face.scale.copy(skull.scale); face.userData.noLines = true; face.renderOrder = 2; J.head.add(face);
  H.face = face; H.faceSpec = F;
  let curMood = null, curBlink = null;
  const blinkSeed = (hashStr(o.name || o.outfit || 'p') % 1000) / 1000;
  H.setMood = (mood, t) => { const ph = (t + blinkSeed * 3.1) % 3.4; const blink = ph < 0.11 && mood !== 'calm-closed'; let m = mood; if (mood === 'talk') m = Math.sin(t * 13) * Math.sin(t * 3.3) > 0.15 ? 'talk' : 'smile'; if (m !== curMood || blink !== curBlink) { faceMat.map = faceTex(F, m, blink); faceMat.needsUpdate = true; curMood = m; curBlink = blink; } };
  // hair
  const style = o.hairStyle || (o.hat && o.hat !== 'none' ? 'short' : 'short');
  if (style !== 'bald' && style !== 'none') {
    const cap = mesh(geo.capS(HR * 1.05, style === 'buzz' ? 1.05 : 1.25, 40, 20), mHair, { at: [0, 0.012, -0.012] }); cap.rotation.x = -0.42; cap.scale.set(1.0, 1.0, 1.0); J.head.add(cap);
    if (style === 'bun') J.head.add(mesh(geo.sphere(0.085, 20, 14), mHair, { at: [0, HR * 1.0, -0.06] }));
    if (style === 'long') { const l = mesh(geo.capsule(0.15, 0.12, 6, 18), mHair, { at: [0, -0.07, -0.08] }); l.scale.set(1.25, 1, 0.6); J.head.add(l); }
    if (style === 'fringe') J.head.add(mesh(geo.capsule(0.035, 0.22, 6, 12), mHair, { at: [0, HR * 0.72, HR * 0.6], rot: [0, 0, Math.PI / 2] }));
    if (style === 'side') for (const s of [-1, 1]) J.head.add(mesh(geo.sphere(0.07, 14, 10), mHair, { at: [s * HR * 0.86, -0.01, -0.03], scale: [0.6, 1.1, 1.1] }));
  }
  if (o.beard) { const bd = mesh(geo.sphere(HR * 0.82, 24, 16), mHair, { at: [0, -0.08, 0.05] }); bd.scale.set(1.0, 0.62, 0.86); J.head.add(bd); }
  const hatC = o.hatColor || '#6b5a3a', mHat = T(hatC);
  if (o.hat === 'cap') { const h = mesh(geo.capS(HR * 1.08, 1.35, 36, 16), mHat, { at: [0, 0.03, 0] }); h.rotation.x = -0.18; J.head.add(h); J.head.add(mesh(geo.cyl(0.13, 0.13, 0.018, 28), mHat, { at: [0, HR * 0.5, HR * 0.78], scale: [1, 1, 0.75] })); }
  if (o.hat === 'field' || o.hat === 'bucket') { J.head.add(mesh(geo.cyl(HR * (o.hat === 'field' ? 1.32 : 1.25), HR * (o.hat === 'field' ? 1.32 : 1.25), 0.02, 36), mHat, { at: [0, HR * 0.5, 0] })); J.head.add(mesh(geo.cyl(HR * 0.86, HR * 1.0, HR * 0.55, 32), mHat, { at: [0, HR * 0.76, 0] })); if (o.hat === 'field') J.head.add(mesh(geo.cyl(HR * 1.005, HR * 1.005, 0.035, 32), T(shade(hatC, -0.3)), { at: [0, HR * 0.6, 0] })); }
  if (o.hat === 'peak') { J.head.add(mesh(geo.cyl(HR * 1.02, HR * 0.98, HR * 0.5, 32), mHat, { at: [0, HR * 0.72, 0] })); J.head.add(mesh(geo.cyl(HR * 1.1, HR * 1.1, 0.05, 32), mHat, { at: [0, HR * 0.98, 0] })); J.head.add(mesh(geo.cyl(0.12, 0.12, 0.016, 24), T('#1d1a22'), { at: [0, HR * 0.5, HR * 0.8], scale: [1, 1, 0.7] })); J.head.add(mesh(geo.sphere(0.03, 12, 8), T('#f2c94c'), { at: [0, HR * 0.78, HR * 0.97] })); }
  if (o.hat === 'beanie') { J.head.add(mesh(geo.capS(HR * 1.07, 1.45, 32, 16), mHat, { at: [0, 0.02, 0] })); J.head.add(mesh(geo.sphere(0.05, 12, 10), T('#ffffff'), { at: [0, HR * 1.07, 0] })); }
  if (o.hat === 'sailor') { J.head.add(mesh(geo.cyl(HR * 1.2, HR * 0.95, HR * 0.42, 32), mHat, { at: [0, HR * 0.72, 0] })); }
  // arms
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    const sh = group(J.spine, [s * 0.165, 0.27, 0]); J['sh' + k] = sh;
    sh.add(mesh(geo.sphere(0.055, 16, 12), mTop));
    sh.add(mesh(geo.capsule(0.048, 0.1, 6, 14), mTop, { at: [0, -0.08, 0] }));
    const el = group(sh, [0, -0.16, 0]); J['el' + k] = el;
    el.add(mesh(geo.capsule(0.044, 0.09, 6, 14), o.sleeves === 'short' ? mSkin : mTop, { at: [0, -0.065, 0] }));
    const wr = group(el, [0, -0.15, 0]); J['wr' + k] = wr;
    wr.add(mesh(geo.sphere(0.052, 16, 12), o.gloves ? T(o.gloves) : mSkin, { at: [0, -0.025, 0.005], scale: [0.9, 1.05, 0.85] }));
  }
  // legs
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
    const hp = group(J.pelvis, [s * 0.082, -0.04, 0]); J['hip' + k] = hp;
    hp.add(mesh(geo.capsule(0.062, thigh - 0.06, 6, 14), o.skirt ? mSkin : mBot, { at: [0, -thigh / 2, 0] }));
    const kn = group(hp, [0, -thigh, 0]); J['kn' + k] = kn;
    kn.add(mesh(geo.capsule(0.055, shin - 0.05, 6, 14), o.skirt || o.shorts ? mSkin : mBot, { at: [0, -shin / 2, 0] }));
    const an = group(kn, [0, -shin, 0]); J['an' + k] = an;
    an.add(mesh(geo.rbox(0.11, 0.08, 0.19, 0.035), mShoe, { at: [0, -0.04, 0.035] }));
  }
  // props held in the right or left hand: H.hold(obj, 'R')
  H.hold = (obj, side = 'R', at = [0, -0.06, 0.04]) => { J['wr' + side].add(obj); obj.position.set(...at); return obj; };
  H.pose = blankPose(); H.apply = (p) => applyPose(H, p); H.apply(H.pose);
  H.root.traverse((m) => { if (m.isMesh && m !== face) m.castShadow = true; });
  const lg = `person-${o.name || hashStr(JSON.stringify(spec))}`;
  // each body part keeps its own id so arms crossing the body get a line, like a drawn figure
  H.height = (hipY + 0.34 + 0.245 + HR) * sc;
  H.root.userData.person = lg;
  return H;
}

// ---------- poses ----------
export function blankPose() {
  return { drop: 0, bob: 0, pitch: 0, twist: 0, roll: 0, lean: 0, spineTwist: 0, side: 0, nod: 0, look: 0, tilt: 0,
    legL: 0, legR: 0, legLz: 0.02, legRz: 0.02, kneeL: 0, kneeR: 0, ankleL: 0, ankleR: 0,
    armL: 0.05, armR: 0.05, armLz: 0.16, armRz: 0.16, armLy: 0, armRy: 0, elbowL: 0.2, elbowR: 0.2, wristL: 0, wristR: 0 };
}
function applyPose(H, p) {
  const J = H.J;
  J.pelvis.position.y = H.hipY + p.bob - p.drop;
  J.pelvis.rotation.set(p.pitch, p.twist, p.roll);
  J.spine.rotation.set(p.lean, p.spineTwist, p.side);
  J.neck.rotation.set(p.nod * 0.4, p.look * 0.4, p.tilt * 0.4);
  J.head.rotation.set(p.nod * 0.6, p.look * 0.6, p.tilt * 0.6);
  J.hipL.rotation.set(-p.legL, 0, p.legLz); J.knL.rotation.x = p.kneeL; J.anL.rotation.x = p.ankleL - (p.legL - p.kneeL) * 0.15;
  J.hipR.rotation.set(-p.legR, 0, -p.legRz); J.knR.rotation.x = p.kneeR; J.anR.rotation.x = p.ankleR - (p.legR - p.kneeR) * 0.15;
  J.shL.rotation.set(-p.armL, p.armLy, p.armLz); J.elL.rotation.x = -p.elbowL; J.wrL.rotation.x = p.wristL;
  J.shR.rotation.set(-p.armR, -p.armRy, -p.armRz); J.elR.rotation.x = -p.elbowR; J.wrR.rotation.x = p.wristR;
}
const ease = (k) => smooth(k);
export const ACTIONS = {
  idle(t, o = {}) { const p = blankPose(); const b = Math.sin(t * 1.7 + (o.phase || 0)); p.bob = 0.004 * b; p.lean = 0.015 * b; p.armL = 0.05 + 0.025 * b; p.armR = 0.05 - 0.025 * b; p.look = o.look ?? 0; p.nod = o.nod ?? 0; p.tilt = o.tilt ?? 0.04 * Math.sin(t * 0.9); return p; },
  stand(t, o) { return ACTIONS.idle(t, o); },
  walk(t, o = {}) {
    const sp = o.speed ?? 1.0, f = o.cadence ?? 1.5 + sp * 0.4, ph = 2 * Math.PI * f * t + (o.phase || 0), s = Math.sin(ph), c = Math.cos(ph), A = 0.5 * (o.stride ?? 1);
    const p = blankPose();
    p.legL = A * s; p.legR = -A * s; p.kneeL = 0.1 + 0.8 * Math.max(0, c) ** 1.3; p.kneeR = 0.1 + 0.8 * Math.max(0, -c) ** 1.3;
    p.armL = -0.55 * s; p.armR = 0.55 * s; p.elbowL = 0.35; p.elbowR = 0.35;
    p.bob = 0.018 * Math.abs(Math.cos(ph)); p.twist = 0.08 * s; p.spineTwist = -0.12 * s; p.lean = 0.04; p.look = o.look || 0; p.tilt = 0.05 * s;
    return p;
  },
  run(t, o = {}) {
    const f = o.cadence ?? 2.6, ph = 2 * Math.PI * f * t + (o.phase || 0), s = Math.sin(ph), c = Math.cos(ph);
    const p = blankPose();
    p.legL = 0.85 * s + 0.15; p.legR = -0.85 * s + 0.15; p.kneeL = 0.4 + 1.3 * Math.max(0, c); p.kneeR = 0.4 + 1.3 * Math.max(0, -c);
    p.armL = -0.95 * s; p.armR = 0.95 * s; p.elbowL = p.elbowR = 1.4; p.bob = 0.05 * Math.abs(Math.cos(ph)) - 0.02; p.lean = 0.22; p.twist = 0.12 * s;
    return p;
  },
  sit(t, o = {}) { const p = ACTIONS.idle(t, o); p.drop = 0.2; p.legL = p.legR = 1.5; p.kneeL = p.kneeR = 1.45; p.armL = p.armR = 0.4; p.elbowL = p.elbowR = 0.7; return p; },
  kneel(t, o = {}) { const p = ACTIONS.idle(t, o); p.drop = 0.16; p.legL = 1.45; p.kneeL = 1.5; p.legR = -0.05; p.kneeR = 1.6; p.ankleR = -0.5; p.lean = 0.15; p.armL = 0.6; p.armR = 0.7; p.elbowL = 0.9; p.elbowR = 0.8; p.nod = 0.25; return p; },
  crouch(t, o = {}) { const p = ACTIONS.idle(t, o); p.drop = 0.14; p.legL = p.legR = 1.1; p.kneeL = p.kneeR = 1.8; p.lean = 0.45; p.armL = p.armR = 0.85; p.elbowL = p.elbowR = 0.45; p.nod = 0.15; return p; },
  // reach forward and down (putting a band on a bird's leg)
  reach(t, o = {}) { const p = ACTIONS.crouch(t, o); const k = ease((t - (o.at ?? 0)) / 0.5); const wig = Math.sin(t * 7) * 0.05 * k; p.armR = lerp(0.85, 1.25, k) + wig; p.elbowR = lerp(0.45, 0.25, k); p.armL = lerp(0.85, 1.15, k) - wig; p.elbowL = 0.3; p.lean = lerp(0.45, 0.62, k); p.nod = 0.35; return p; },
  point(t, o = {}) { const p = ACTIONS.idle(t, o); const k = ease((t - (o.at ?? 0)) / 0.35); p.armR = lerp(0.05, 1.4 + (o.up ?? 0), k); p.elbowR = lerp(0.2, 0.05, k); p.armRz = lerp(0.16, 0.25, k); p.look = o.look ?? -0.1; return p; },
  wave(t, o = {}) { const p = ACTIONS.idle(t, o); const k = ease((t - (o.at ?? 0)) / 0.3); p.armR = lerp(0.05, 0.4, k); p.armRz = lerp(0.16, 2.5, k); p.elbowR = lerp(0.2, 0.5 + 0.45 * Math.sin(t * 10), k); return p; },
  cheer(t, o = {}) { const p = ACTIONS.idle(t, o); const j = Math.abs(Math.sin(t * 5.5)); p.armL = p.armR = 0.3; p.armLz = p.armRz = 2.7; p.elbowL = p.elbowR = 0.25; p.bob = 0.07 * j; p.kneeL = p.kneeR = 0.3 * (1 - j); p.legL = p.legR = 0.15 * (1 - j); return p; },
  hold(t, o = {}) { const p = ACTIONS.idle(t, o); p.armL = p.armR = o.reach ?? 0.95; p.elbowL = p.elbowR = o.bend ?? 0.8; p.armLz = p.armRz = 0.05; return p; },
  // clipboard in the left hand, pen moving in the right
  write(t, o = {}) { const p = ACTIONS.idle(t, o); p.armL = 0.9; p.elbowL = 1.3; p.armLz = 0.1; p.armR = 0.75; p.elbowR = 1.35 + 0.08 * Math.sin(t * 9); p.armRz = 0.02 + 0.05 * Math.sin(t * 4.3); p.nod = 0.35; return p; },
  binoculars(t, o = {}) { const p = ACTIONS.idle(t, o); const k = ease((t - (o.at ?? 0)) / 0.4); p.armL = p.armR = lerp(0.05, 1.1, k); p.elbowL = p.elbowR = lerp(0.2, 2.1, k); p.armLz = p.armRz = lerp(0.16, -0.1, k); p.look = o.look ?? 0.05 * Math.sin(t * 0.7); p.nod = -0.08; return p; },
  clap(t, o = {}) { const p = ACTIONS.idle(t, o); const c = Math.abs(Math.sin(t * 7)); p.armL = p.armR = 0.95; p.elbowL = p.elbowR = 1.2; p.armLz = p.armRz = -0.1 + 0.25 * c; return p; },
  talk(t, o = {}) { const p = ACTIONS.idle(t, o); p.armR = 0.3 + 0.12 * Math.sin(t * 2.1); p.elbowR = 1.0 + 0.2 * Math.sin(t * 3.3); p.armRz = 0.25; p.nod = 0.06 * Math.sin(t * 4.2); return p; },
  look(t, o = {}) { const p = ACTIONS.idle(t, o); p.look = o.look ?? 0.6; p.nod = o.nod ?? -0.1; return p; },
  nod(t, o = {}) { const p = ACTIONS.idle(t, o); p.nod = 0.18 * Math.max(0, Math.sin(t * 6)); return p; },
  salute(t, o = {}) { const p = ACTIONS.idle(t, o); const k = ease((t - (o.at ?? 0)) / 0.3); p.armR = lerp(0.05, 1.2, k); p.armRz = lerp(0.16, 1.2, k); p.elbowR = lerp(0.2, 2.3, k); return p; },
  carry(t, o = {}) { const p = ACTIONS.walk(t, { ...o, speed: o.speed ?? 0.8 }); p.armL = p.armR = 0.8; p.elbowL = p.elbowR = 1.0; return p; },
  surprised(t, o = {}) { const p = ACTIONS.idle(t, o); const k = ease((t - (o.at ?? 0)) / 0.2); p.armL = p.armR = lerp(0.05, 0.5, k); p.armLz = p.armRz = lerp(0.16, 0.9, k); p.elbowL = p.elbowR = lerp(0.2, 1.6, k); p.lean = -0.08 * k; p.bob = 0.03 * k * Math.max(0, Math.sin((t - (o.at ?? 0)) * 10)); return p; },
};

// a small crowd: crowd({ n, area: [x0, z0, x1, z1], lookAt: [x, z], act, seed, outfits })
export function crowd(S, o = {}, make) {
  const R = RNG('crowd', o.seed ?? 'c'), out = [], outfits = o.outfits || ['casual', 'hoodie', 'volunteer', 'dress', 'field', 'kid'];
  const skins = Object.keys(SKIN), hairs = ['black', 'brown', 'blond', 'red', 'gray', 'auburn'];
  for (let i = 0; i < (o.n ?? 8); i++) {
    const [x0, z0, x1, z1] = o.area || [-3, -3, 3, 3]; const x = R.r(x0, x1), z = R.r(z0, z1);
    const face = o.lookAt ? Math.atan2(o.lookAt[0] - x, o.lookAt[1] - z) / DEG : R.r(-30, 30);
    const a = make({ name: `crowd${o.seed ?? ''}${i}`, outfit: R.pick(outfits), skin: R.pick(skins), hair: R.pick(hairs), hairStyle: R.pick(['short', 'short', 'bun', 'long', 'side']), glasses: R.f() < 0.25, at: [x, o.y ?? 0, z], face, top: R.f() < 0.5 ? R.pick(['#f08a4b', '#5aa9e6', '#7bc96f', '#e86f8c', '#ffcf3f', '#9b7be0']) : undefined });
    a.act(o.act || 'idle', { phase: R.r(0, 6) });
    out.push(a);
  }
  return out;
}
