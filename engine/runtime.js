// toy-diorama runtime: loads the piece (piece.json, voice.json, story.js), cuts it into shots on the voice lines,
// builds each shot's little 3D world from its scene function and renders any frame on demand: window.renderFrame(t).
// The crisp renderer (kit/post.js) supersamples, outlines, blurs depth, blooms and dithers; then a 2D pass draws the
// place/date pills, label pills, chart cards and word-by-word captions on top so text stays sharp.
// Deterministic: a frame depends only on t. Based on event-reel's runtime (MIT, Haider Farooq).
import * as THREE from 'three';
import * as core from './kit/core.js';
import { makeCrisp } from './kit/post.js';
import * as world from './kit/world.js';
import * as people from './kit/people.js';
import * as birds from './kit/birds.js';
import * as animals from './kit/animals.js';
import * as farm from './kit/farm.js';
import * as props from './kit/props.js';
import { buildChunks, makeOverlay, srtFromVoice, norm } from './kit/overlay.js';
import { renderScore } from './kit/audio.js';

const { RNG, EASE, clamp, lerp, v3, DEG } = core;
const QS = new URLSearchParams(location.search);
const get = async (u) => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); };
const PIECE = await get('/piece/piece.json');
let VOICE = null; try { VOICE = await get('/piece/voice.json'); } catch { VOICE = null; }
const FORMAT = QS.get('format') || (PIECE.formats || ['9:16'])[0];
const BASE = FORMAT === '16:9' ? [1920, 1080] : FORMAT === '1:1' ? [1080, 1080] : [1080, 1920];
const OUT = Number(QS.get('scale') || 1); // 2 = 4K master (2160x3840)
const [W, H] = BASE.map((v) => Math.round(v * OUT));
const WIDE = W > H, FPS = PIECE.fps || 30;
const SS = Number(QS.get('ss') || PIECE.ss || (OUT > 1 ? 1.5 : 2));

// fonts (OFL, bundled)
for (const [fam, file, weight] of [['TDRound', 'Fredoka-Variable.ttf', '300 700']]) {
  try { const f = new FontFace(fam, `url(/engine/fonts/${file})`, { weight }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font', fam, e.message); }
}

// timeline: one shot per voice line (cut a hair before the line starts), plus optional word splits
if (!VOICE) {
  let t = 0.3; const lines = [];
  const sc = await get('/piece/voice/script.json').catch(() => ({ lines: [] }));
  for (const L of sc.lines) { const words = L.text.split(/\s+/).filter(Boolean), d = words.length / 2.9; lines.push({ id: L.id, text: L.text, t0: t, t1: t + d, words: words.map((w, i) => ({ w, t0: t + (i * d) / words.length, t1: t + ((i + 1) * d) / words.length })) }); t += d + (L.after ?? 0.3); }
  VOICE = { duration: t + 0.8, lines, estimated: true };
}
const DURATION = PIECE.duration || VOICE.duration;
const FRAMES = Math.ceil(DURATION * FPS);
const TD = { THREE, scenes: {}, splits: [], core, world, people, birds, animals, farm, props, piece: PIECE, voice: VOICE, format: FORMAT, W, H, wide: WIDE, scale: OUT };
TD.split = (line, word, n = 1, key) => TD.splits.push({ line, word, n, key });
window.TD = TD;
await import('/piece/story.js');

const LEAD = PIECE.cutLead ?? 0.06;
const cuts = VOICE.lines.map((L, i) => ({ key: L.id, t: i === 0 ? 0 : Math.max(0, L.t0 - LEAD), line: L }));
for (const sp of TD.splits) {
  const L = VOICE.lines.find((l) => l.id === sp.line); if (!L) { console.warn('split: no line', sp.line); continue; }
  let seen = 0; const w = L.words.find((x) => norm(x.w) === norm(sp.word) && ++seen === sp.n);
  if (!w) { console.warn('split: word not found', sp.line, sp.word); continue; }
  cuts.push({ key: sp.key, t: Math.max(0, w.t0 - 0.05), line: L, split: true });
}
cuts.sort((a, b) => a.t - b.t);
const SHOTS = cuts.map((c, i) => ({ ...c, t0: c.t, t1: i + 1 < cuts.length ? cuts[i + 1].t : DURATION, index: i }));
const CHUNKS = buildChunks(VOICE, PIECE.captions || {});

// renderer: the crisp pipeline draws into glCanvas, then the 2D pass composes text on top
const glCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance', alpha: false });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;
renderer.localClippingEnabled = true;
const CRISP = makeCrisp(renderer, W, H, { ss: SS, msaa: Number(QS.get('msaa') || 0) });
const camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 4000);
const out = document.getElementById('c'); out.width = W; out.height = H; out.style.width = `${Math.min(W, 540 * W / H)}px`;
const ctx = out.getContext('2d');
const OVER = makeOverlay(W, H, PIECE);

// ---------- actors (people, birds, anything with a rig: { root, apply(pose), actions, blank(), J }) ----------
class Actor {
  constructor(S, rig, o = {}) {
    this.S = S; this.rig = rig; this.root = rig.root; this.acts = []; this.moves = []; this.o = o; this.looks = [];
    this.base = v3(o.at || [0, 0, 0]); this.yaw = (o.face ?? 0) * DEG; this.root.position.copy(this.base); this.root.rotation.y = this.yaw;
    if (o.scale) this.root.scale.setScalar(o.scale);
    (o.parent || S.scene).add(this.root); S.actors.push(this);
  }
  // act(name, opts, from): switch to an action at local time `from` (seconds into the shot, or a word)
  act(name, opts = {}, from = 0) { this.acts.push({ name, opts, from: typeof from === 'string' ? this.S.at(from) : from }); this.acts.sort((a, b) => a.from - b.from); return this; }
  // move({ to, from, path, t0, t1, ease, face })
  move(o) { const m = { ...o, t0: typeof o.t0 === 'string' ? this.S.at(o.t0) : o.t0 ?? 0, t1: typeof o.t1 === 'string' ? this.S.at(o.t1) : o.t1 ?? this.S.dur }; m.pts = (o.path || [o.from || this.base.toArray(), o.to]).map(v3); this.moves.push(m); return this; }
  face(deg) { this.yaw = deg * DEG; return this; }
  // turn({ to: deg, at, dur }): turn on the spot
  turn(o) { this.looks.push({ to: o.to * DEG, at: typeof o.at === 'string' ? this.S.at(o.at) : o.at ?? 0, dur: o.dur ?? 0.5 }); return this; }
  // expression changes for people: mood('smile', at)
  mood(name, at = 0) { if (this.rig.setMood) { this.acts.push({ mood: name, from: typeof at === 'string' ? this.S.at(at) : at }); this.acts.sort((a, b) => a.from - b.from); } return this; }
  pos() { return this.root.position.clone(); }
  head() { const p = new THREE.Vector3(); (this.rig.J && this.rig.J.head || this.rig.root).getWorldPosition(p); return p; }
  part(name) { return this.rig.J && this.rig.J[name]; }
  poseAt(t) {
    const A = this.acts.filter((a) => !a.mood); const lib = this.rig.actions;
    if (!A.length) A.push({ name: this.rig.defaultAction || 'idle', opts: {}, from: 0 });
    let i = A.length - 1; while (i > 0 && A[i].from > t) i--;
    const f = (a) => (lib[a.name] || lib[this.rig.defaultAction || 'idle'])(t - (a.opts.local ? a.from : 0), { ...a.opts, since: t - a.from, A: this.rig });
    let p = f(A[i]);
    const blend = A[i].opts.blend ?? 0.28;
    if (i > 0 && t - A[i].from < blend) p = mixPose(f(A[i - 1]), p, core.smooth((t - A[i].from) / blend));
    return p;
  }
  update(t) {
    if (this.o.still) t = 0;
    const p = this.poseAt(t);
    if (this.rig.setMood) { const M = this.acts.filter((a) => a.mood && a.from <= t); this.rig.setMood(M.length ? M[M.length - 1].mood : (this.o.mood || 'smile'), t + this.S.t0); }
    this.rig.apply(p, t + this.S.t0);
    let pos = this.base.clone(), yaw = this.yaw;
    for (const m of this.moves) {
      if (t < m.t0) { if (m === this.moves[0]) pos = m.pts[0].clone(); continue; }
      const k = (m.ease ? EASE[m.ease] : EASE.linear)((t - m.t0) / Math.max(1e-3, m.t1 - m.t0));
      pos = along(m.pts, k);
      if (m.face !== false) { const ahead = along(m.pts, Math.min(1, k + 0.01)), back = along(m.pts, Math.max(0, k - 0.01)); const d = ahead.sub(back); d.y = 0; if (d.lengthSq() > 1e-8) yaw = Math.atan2(d.x, d.z); }
    }
    for (const L of this.looks) if (t >= L.at) { const k = EASE.inOut((t - L.at) / L.dur); yaw = lerpAngle(yaw, L.to, k); }
    this.root.position.copy(pos); this.root.rotation.y = yaw;
  }
}
const lerpAngle = (a, b, k) => { let d = ((b - a + Math.PI) % (2 * Math.PI)) - Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d * k; };
function mixPose(a, b, k) { const o = { ...b }; for (const key in a) if (typeof a[key] === 'number' && typeof b[key] === 'number') o[key] = lerp(a[key], b[key], k); return o; }
function along(pts, k) { if (pts.length === 1) return pts[0].clone(); const seg = (pts.length - 1) * clamp(k), i = Math.min(pts.length - 2, Math.floor(seg)); return pts[i].clone().lerp(pts[i + 1], seg - i); }

// ---------- camera ----------
function makeCam(S) {
  let fn = () => ({ pos: v3([0, 3, 12]), look: v3([0, 0, 0]), fov: 35 });
  let shake = 0, roll = 0, rollFn = null, drift = 0;
  const tt = (x, d) => (typeof x === 'string' ? S.at(x) : x ?? d);
  const span = (o, t, def = 'inOut') => { const t0 = tt(o.t0, 0), t1 = tt(o.t1, S.dur); return (EASE[o.ease || def] || EASE.inOut)((t - t0) / Math.max(1e-3, t1 - t0)); };
  const P = (p) => (typeof p === 'function' ? p : p && p.pos ? () => p.pos() : p && p.isObject3D ? () => p.getWorldPosition(new THREE.Vector3()) : () => v3(p));
  const C = {
    set(o) { const p = v3(o.pos), l = v3(o.look || [0, 0, 0]), f = o.fov ?? 35; fn = () => ({ pos: p.clone(), look: l.clone(), fov: f }); return C; },
    move(o) { const a = o.from, b = o.to; fn = (t) => { const k = span(o, t); return { pos: v3(a.pos).lerp(v3(b.pos), k), look: v3(a.look || [0, 0, 0]).lerp(v3(b.look || a.look || [0, 0, 0]), k), fov: lerp(a.fov ?? 35, b.fov ?? a.fov ?? 35, k) }; }; return C; },
    keys(list, o = {}) {
      const K = list.map((k) => ({ ...k, at: tt(k.at, 0) })).sort((a, b) => a.at - b.at), e = EASE[o.ease || 'inOut'];
      fn = (t) => { let i = 0; while (i < K.length - 1 && t > K[i + 1].at) i++; const a = K[i], b = K[Math.min(K.length - 1, i + 1)], k = a === b ? 0 : e((t - a.at) / Math.max(1e-3, b.at - a.at)); return { pos: v3(a.pos).lerp(v3(b.pos ?? a.pos), k), look: v3(a.look || [0, 0, 0]).lerp(v3(b.look || a.look || [0, 0, 0]), k), fov: lerp(a.fov ?? 35, b.fov ?? a.fov ?? 35, k) }; };
      return C;
    },
    orbit(o) { const cf = P(o.center || [0, 0, 0]); fn = (t) => { const c = cf(t), k = span({ ease: 'inOut', ...o }, t), a = lerp(o.from ?? 0, o.to ?? 30, k) * DEG, r = lerp(o.radius ?? 10, o.radiusTo ?? o.radius ?? 10, k), h = lerp(o.height ?? 2, o.heightTo ?? o.height ?? 2, k); return { pos: c.clone().add(new THREE.Vector3(Math.sin(a) * r, h, Math.cos(a) * r)), look: c.clone().add(v3(o.look || [0, 0, 0])), fov: lerp(o.fov ?? 35, o.fovTo ?? o.fov ?? 35, k) }; }; return C; },
    track(thing, o = {}) {
      const where = P(thing);
      fn = (t) => {
        const p = where(t), off = v3(o.offset || [0, 3, 14]), lk = v3(o.look || [0, 0, 0]);
        if (o.to) off.lerp(v3(o.to), span(o, t)); if (o.lookTo) lk.lerp(v3(o.lookTo), span(o, t));
        if (o.local) { const obj = thing.root || thing.group || thing; const q = new THREE.Quaternion(); if (obj.getWorldQuaternion) obj.getWorldQuaternion(q); off.applyQuaternion(q); lk.applyQuaternion(q); }
        return { pos: p.clone().add(off), look: p.clone().add(lk), fov: lerp(o.fov ?? 35, o.fovTo ?? o.fov ?? 35, o.fovTo ? span(o, t) : 0) };
      };
      return C;
    },
    push(o) { const look = v3(o.look || [0, 0, 0]), dir = v3(o.dir || [0, 0.3, 1]).normalize(); fn = (t) => { const k = span({ ease: 'out', ...o }, t), d = lerp(o.from ?? 14, o.to ?? 10, k); return { pos: look.clone().addScaledVector(dir, d), look: look.clone(), fov: o.fov ?? 35 }; }; return C; },
    pan(thing, o = {}) { const pos = v3(o.pos || [0, 2, 20]), w = P(thing); fn = (t) => ({ pos: pos.clone(), look: w(t).add(v3(o.look || [0, 0, 0])), fov: o.fov ?? 35 }); return C; },
    path(o) { const cp = new THREE.CatmullRomCurve3(o.pos.map(v3)), cl = Array.isArray(o.look[0]) ? new THREE.CatmullRomCurve3(o.look.map(v3)) : null, l0 = cl ? null : v3(o.look); fn = (t) => { const k = span({ ease: 'inOut', ...o }, t); return { pos: cp.getPoint(k), look: cl ? cl.getPoint(k) : l0.clone(), fov: lerp(o.fov ?? 35, o.fovTo ?? o.fov ?? 35, k) }; }; return C; },
    // frame({ center, radius, dir, dirTo, fill, fillTo, fov, look, lift, t0, t1, ease }): a subject of `radius` fills `fill` of the
    // narrow side of the frame (width in 9:16, height in 16:9), seen from `dir` (eased to `dirTo`). One call frames both formats.
    frame(o) {
      const cf = P(o.center || [0, 0, 0]);
      fn = (t) => {
        const k = span({ ease: 'inOut', ...o }, t), c = cf(t);
        const d = v3(o.dir || [0.6, 0.35, 1]).normalize(); if (o.dirTo) d.lerp(v3(o.dirTo).normalize(), k).normalize();
        const fov = lerp(o.fov ?? 35, o.fovTo ?? o.fov ?? 35, k), half = Math.min(fov / 2, Math.atan(Math.tan((fov * DEG) / 2) * (W / H)) / DEG) * DEG;
        const fill = lerp(o.fill ?? 0.75, o.fillTo ?? o.fill ?? 0.75, k), dist = (o.radius ?? 3) / Math.tan(half) / fill;
        const look = c.clone().add(v3(o.look || [0, 0, 0]));
        return { pos: c.clone().addScaledVector(d, dist).add(v3(o.lift || [0, 0, 0])), look, fov };
      };
      return C;
    },
    fn(f) { fn = f; return C; },
    shake(a = 0.02) { shake = a; return C; },
    // a slow handheld drift that keeps static shots alive
    drift(a = 1) { drift = a; return C; },
    roll(r = 0) { if (typeof r === 'function') rollFn = r; else roll = r * DEG; return C; },
    get: (t) => {
      const c = fn(t);
      const d = c.pos.distanceTo(c.look);
      if (shake) { const R = (k) => Math.sin(t * (17.3 + k)) * 0.5 + Math.sin(t * (9.1 + k * 2)) * 0.35 + Math.sin(t * (31.7 + k)) * 0.15; c.pos.add(new THREE.Vector3(R(0), R(1), R(2)).multiplyScalar(shake * d * 0.05)); }
      if (drift) { const R = (k) => Math.sin(t * (0.53 + k * 0.11) + k) * 0.6 + Math.sin(t * (0.91 + k * 0.07) + k * 2.1) * 0.4; c.pos.add(new THREE.Vector3(R(1), R(2) * 0.6, R(3)).multiplyScalar(drift * d * 0.006)); }
      c.roll = rollFn ? rollFn(t) * DEG : roll; return c;
    },
  };
  return C;
}

// ---------- the per-shot API handed to the scene functions ----------
function makeS(scene, shot) {
  const S = { THREE, scene, camera, key: shot.key, t0: shot.t0, t1: shot.t1, dur: shot.t1 - shot.t0, line: shot.line, index: shot.index, format: FORMAT, wide: WIDE, W, H,
    actors: [], updaters: [], lateUpdaters: [], tags: [], pills: [], charts: [], counters: [], flashes: [], sfxList: [], rng: RNG('shot', shot.key, shot.index), core, TD,
    post: { lineWidth: 3.2, lineK: 1, aperture: 9, band: 0.22, maxCoc: 22, bloom: [0.42, 0.62, 0.8], exposure: 1, sat: 1.0, contrast: 1.0, vig: 0.12, lift: 0.025, warm: 0.25, inkMix: 0.3, ink: '#1c1522' } };
  S.every = (fn) => { S.updaters.push(fn); return S; };
  S.late = (fn) => { S.lateUpdaters.push(fn); return S; };
  S.at = (word, n = 1) => { let seen = 0; const w = shot.line.words.find((x) => norm(x.w) === norm(word) && ++seen === n); if (!w) { console.warn(`S.at: "${word}" not in line ${shot.line.id}`); return 0; } return Math.max(0, w.t0 - shot.t0); };
  S.word = S.at;
  S.end = (word, n = 1) => { let seen = 0; const w = shot.line.words.find((x) => norm(x.w) === norm(word) && ++seen === n); return w ? Math.max(0, w.t1 - shot.t0) : S.dur; };
  const T = (x, d) => (typeof x === 'string' ? S.at(x) : x ?? d);
  S.T = T;
  // look, lenses, grade
  S.look = (name, o) => { S.lookSet = true; return world.setLook(S, name, o); };
  S.dof = (aperture, o = {}) => { S.post.aperture = aperture; if (o.focus != null) S.focusOn = o.focus; if (o.max != null) S.post.maxCoc = o.max; if (o.band != null) S.post.band = o.band; return S; };
  S.focus = (thing) => { S.focusOn = thing; return S; };
  S.lines = (o = {}) => { if (typeof o === 'number') S.post.lineWidth = o; else Object.assign(S.post, o.width != null ? { lineWidth: o.width } : {}, o.k != null ? { lineK: o.k } : {}, o.ink ? { ink: o.ink } : {}, o.inkMix != null ? { inkMix: o.inkMix } : {}); return S; };
  S.bloom = (strength, radius, threshold) => { S.post.bloom = [strength ?? 0.32, radius ?? 0.55, threshold ?? 0.9]; return S; };
  S.exposure = (e) => { S.post.exposure = e; return S; };
  S.grade = (o = {}) => { Object.assign(S.post, o); return S; };
  S.cut = () => { S.noWhip = true; return S; };
  S.add = (obj, o = {}) => { if (o.at) obj.position.set(...o.at); if (o.face != null) obj.rotation.y = o.face * DEG; if (o.tilt) obj.rotation.x = o.tilt * DEG; if (o.scale != null) { if (Array.isArray(o.scale)) obj.scale.set(...o.scale); else obj.scale.setScalar(o.scale); } if (o.line != null) core.lines(obj, o.line); (o.parent || scene).add(obj); if (obj.userData.update) S.every((t) => obj.userData.update(t)); return obj; };
  // kits
  for (const [k, f] of Object.entries(world.API)) S[k] = (...a) => f(S, ...a);
  for (const [k, f] of Object.entries(props.API)) S[k] = (...a) => f(S, ...a);
  S.person = (o = {}) => { const A = new Actor(S, people.makePerson(o), o); return A; };
  S.crowd = (o = {}) => people.crowd(S, o, (oo) => new Actor(S, people.makePerson(oo), oo));
  S.bird = (kind = 'albatross', o = {}) => new Actor(S, birds.makeBird(kind, o), o);
  S.flock = (o = {}) => birds.flock(S, o);
  // farm animals for 'what if' pieces: S.animal('sheep' | 'hen' | 'pig', { at, face, scale, wool, glasses, mud, spa })
  S.animal = (kind = 'sheep', o = {}) => new Actor(S, animals.makeAnimal(kind, o), o);
  for (const [k, f] of Object.entries(farm.API)) S[k] = (...a) => f(S, ...a);
  S.cam = makeCam(S);
  // overlays (2D)
  S.place = (text, o = {}) => { const a = T(o.at, 0.05), b = T(o.until, S.dur); S.pills.push({ icon: 'pin', ...o, text, t0: S.t0 + a, t1: S.t0 + b }); return S; };
  S.date = (text, o = {}) => { const a = T(o.at, 0.05), b = T(o.until, S.dur); S.pills.push({ icon: 'clock', ...o, text, t0: S.t0 + a, t1: S.t0 + b }); return S; };
  // label(text, { on: obj | [x,y,z] | () => v3, style: 'yellow'|'cream'|'coral'|'dark'|'sky'|'mint', at, until, x, y, dy, size })
  S.label = (text, o = {}) => { const a = T(o.at, 0.15), b = T(o.until, S.dur); S.tags.push({ ...o, text, t0: S.t0 + a, t1: S.t0 + b }); return S; };
  // chart({ title, kind: 'bars'|'line', bars: [{ label, value, color, text }], at, until, y, unit, max, note })
  S.chart = (o = {}) => { const a = T(o.at, 0.1), b = T(o.until, S.dur); S.charts.push({ ...o, t0: S.t0 + a, t1: S.t0 + b, grow: o.grow != null ? T(o.grow, a + 0.35) + S.t0 : S.t0 + a + 0.35 }); return S; };
  // counter({ from, to, at, dur, prefix, suffix, style, y, dec })
  S.counter = (o = {}) => { const a = T(o.at, 0.1), b = T(o.until, S.dur); S.counters.push({ ...o, t0: S.t0 + a, t1: S.t0 + b }); return S; };
  S.flash = (o = {}) => { const a = T(o.at, 0); S.flashes.push({ color: '#ffffff', dur: 0.35, peak: 0.85, ...o, t0: S.t0 + a }); return S; };
  S.fade = (o = {}) => { const a = T(o.at, S.dur - 0.8), b = T(o.until, S.dur); S.fadeTo = { color: o.color || '#000000', t0: a, t1: b, peak: o.peak ?? 1 }; return S; };
  S.fadeIn = (o = {}) => { S.fadeFrom = { color: o.color || '#000000', dur: o.dur ?? 0.6 }; return S; };
  // sound effects: S.sfx('pop', { at: 'word', gain })
  S.sfx = (name, o = {}) => { S.sfxList.push({ name, ...o, t: S.t0 + T(o.at, 0), dur: o.dur != null ? o.dur : null }); return S; };
  return S;
}
function defaultScene(S) { S.look('day'); S.ground({ size: 30 }); S.cam.set({ pos: [0, 4, 12], look: [0, 0.6, 0] }); }

let CUR = null;
function shotAt(t) { let i = SHOTS.length - 1; while (i > 0 && SHOTS[i].t0 > t) i--; return SHOTS[i]; }
function disposeScene(scene) { scene.traverse((o) => { if (o.material) { for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (m.userData && m.userData.keep) continue; m.dispose(); } } if (o.geometry && !o.geometry.userData.cached) o.geometry.dispose(); }); }
function build(shot) {
  if (CUR && CUR.shot === shot) return CUR;
  if (CUR) disposeScene(CUR.scene);
  core.resetMaterials(); CRISP.resetIds();
  const scene = new THREE.Scene(), S = makeS(scene, shot);
  const fn = TD.scenes[shot.key];
  if (!fn) console.warn(`no scene for "${shot.key}", using a default`);
  (fn || defaultScene)(S);
  if (!S.lookSet) world.setLook(S, 'day');
  CUR = { shot, scene, S };
  return CUR;
}
const tmpV = new THREE.Vector3();
function projectTags(S) {
  for (const g of S.tags) {
    const on = g.on;
    if (!on) { g.sx = (g.x ?? 0.5) * W; g.sy = (g.y ?? 0.3) * H; g.fixed = true; continue; }
    if (Array.isArray(on)) tmpV.set(...on); else if (on.isVector3) tmpV.copy(on); else if (typeof on === 'function') tmpV.copy(on()); else if (on.head && g.head !== false) { tmpV.copy(on.head()); tmpV.y += (on.rig && on.rig.kind ? 0.16 : 0.34) * (on.o && on.o.scale ? on.o.scale : 1); } else if (on.root) on.root.getWorldPosition(tmpV); else on.getWorldPosition(tmpV);
    if (g.offset) tmpV.add(v3(g.offset));
    const p = tmpV.clone().project(camera); g.behind = p.z > 1; g.sx = (p.x + 1) / 2 * W; g.sy = (1 - p.y) / 2 * H;
  }
}
function focusDist(S, c) {
  const f = S.focusOn;
  if (f == null) return c.pos.distanceTo(c.look);
  if (typeof f === 'number') return f;
  if (Array.isArray(f)) return c.pos.distanceTo(tmpV.set(...f));
  if (typeof f === 'function') return c.pos.distanceTo(f());
  if (f.head) return c.pos.distanceTo(f.head());
  if (f.pos) return c.pos.distanceTo(f.pos());
  if (f.isObject3D) return c.pos.distanceTo(f.getWorldPosition(tmpV));
  return c.pos.distanceTo(c.look);
}
function render3D(S, lt, frame) {
  for (const a of S.actors) a.update(lt);
  for (const f of S.updaters) f(lt, lt / S.dur);
  const c = S.cam.get(lt);
  camera.fov = c.fov; camera.aspect = W / H; camera.near = S.near ?? 0.05; camera.far = S.far ?? 4000; camera.updateProjectionMatrix();
  camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.look); if (c.roll) camera.rotateZ(c.roll);
  camera.updateMatrixWorld();
  for (const f of S.lateUpdaters) f(lt, lt / S.dur);
  if (S.sky && S.sky.userData.follow) S.sky.position.copy(camera.position);
  const P = { ...S.post, frame, focus: focusDist(S, c), formatScale: 1, debug: QS.get('debug') };
  P.lineWidth = (S.post.lineWidth) * OUT; P.refDist = c.pos.distanceTo(c.look);
  // whip transition: a fast directional blur into each new shot (and out of the old one)
  const whipOn = PIECE.transitions !== 'cut' && !S.noWhip;
  const dirA = (S.index * 2.399) % (Math.PI * 2), wd = [Math.cos(dirA) * (H / W) * 0.9 + 0.35, Math.sin(dirA) * 0.5];
  let whip = 0, zoom = 0;
  if (whipOn && S.index > 0 && lt < 0.22) { const k = 1 - lt / 0.22; whip = 0.085 * k * k; zoom = 0.035 * k * k; }
  const nxt = SHOTS[S.index + 1];
  if (whipOn && nxt && S.dur - lt < 0.1) { const k = 1 - (S.dur - lt) / 0.1; whip = Math.max(whip, 0.05 * k * k); zoom = Math.max(zoom, 0.02 * k * k); }
  P.whip = whip; P.whipDir = wd; P.zoom = zoom;
  if (S.fadeTo && lt >= S.fadeTo.t0) { P.fade = S.fadeTo.peak * EASE.inOut((lt - S.fadeTo.t0) / Math.max(0.01, S.fadeTo.t1 - S.fadeTo.t0)); P.fadeCol = S.fadeTo.color; }
  if (S.fadeFrom && lt < S.fadeFrom.dur) { P.fade = Math.max(P.fade || 0, 1 - EASE.inOut(lt / S.fadeFrom.dur)); P.fadeCol = S.fadeFrom.color; }
  CRISP.render(CUR.scene, camera, P);
}
function renderFrame(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const { shot, S } = build(shotAt(t));
  const lt = t - shot.t0, frame = Math.round(t * FPS);
  render3D(S, lt, frame);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  projectTags(S);
  OVER.frame(ctx, t, { S, frame, chunks: CHUNKS });
  return true;
}
window.renderFrame = renderFrame;
window.renderAudioWav = async () => {
  if (PIECE.music === false && PIECE.sfx === false) return null;
  const events = [];
  for (const sh of SHOTS) { const { S } = build(sh); for (const e of S.sfxList) events.push(e); for (const p of S.pills) if (p.pop !== false && !p.cont) events.push({ name: 'pop', t: p.t0, gain: 0.35 }); for (const g of S.tags) if (g.pop !== false) events.push({ name: 'pop', t: g.t0, gain: 0.3, pitch: 1.25 }); for (const c of S.charts) events.push({ name: 'swish', t: c.t0, gain: 0.35 }); }
  const cutsT = SHOTS.slice(1).map((s) => ({ t: s.t0, key: s.key }));
  return renderScore(DURATION, { ...(PIECE.music || {}), off: PIECE.music === false }, { events: PIECE.sfx === false ? [] : events, cuts: PIECE.cutWhoosh === false || PIECE.transitions === 'cut' ? [] : cutsT, voice: VOICE, lineAt: (id) => { const L = VOICE.lines.find((l) => l.id === id); return L ? L.t0 : null; } });
};
window.captionsSrt = () => srtFromVoice(VOICE);
window.TIMELINE = { fps: FPS, frames: FRAMES, width: W, height: H, ss: SS, duration: DURATION, shots: SHOTS.map((s) => ({ key: s.key, t0: +s.t0.toFixed(3), t1: +s.t1.toFixed(3), hasScene: !!TD.scenes[s.key] })), estimated: !!VOICE.estimated, chunks: CHUNKS.length };
window.textBoxes = (t) => { renderFrame(t); const { S } = build(shotAt(t)); return OVER.boxes(ctx, t, { S, chunks: CHUNKS }); };
if (!QS.has('export')) {
  if (QS.has('t')) renderFrame(parseFloat(QS.get('t')));
  else { const start = performance.now(); const tick = () => { renderFrame(((performance.now() - start) / 1000) % DURATION); requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
}
window.READY = true;
