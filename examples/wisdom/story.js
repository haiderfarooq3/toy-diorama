// "The bird that kept coming home": Wisdom, the Laysan albatross banded on Midway Atoll in 1956.
// Facts and sources: facts.md next to this file.
const TD = window.TD;
const { scenes, split, THREE } = TD;

const SPOT = [0.6, 0.32, 1.5]; // Wisdom's nest on the island
const TOP = 0.32; // island grass height

// the island: sea, sand, grass, ironwood trees, naupaka bushes, the old barracks, a colony of albatrosses
function midway(S, o = {}) {
  S.ocean({ r0: o.r0 ?? 18, r1: o.r1 ?? 52, waves: o.waves ?? 0.8 });
  const isle = S.island({ r: 12, seed: 'sand-island', sx: 1.35, sz: 1 });
  const on = (k) => (x, z) => isle.inside(x, z, k);
  const near = (x, z) => o.close !== false && z > SPOT[2] + 0.5 && Math.abs(x - SPOT[0]) < 7; // keep the camera side clear
  const onPath = (x, z) => { const ax = -5.6, az = -4.2, bx = -10.5, bz = 6.5, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2))); return Math.hypot(x - (ax + t * (bx - ax)), z - (az + t * (bz - az))) < 1.0; };
  const clear = (x, z) => Math.hypot(x - SPOT[0], z - SPOT[2]) < (o.clear ?? 2.6) || near(x, z) || onPath(x, z) || Math.hypot(x - 5.2, z + 3.6) < 1.2 || (x > -3.2 && x < -1 && z < -4.4 && z > -5.8) || (o.avoid && o.avoid(x, z));
  if (o.clouds !== false) S.clouds({ n: 9, seed: o.cloudSeed ?? 'mid', from: -110, to: 110, dist: 200, y: 40 });
  S.trees({ kind: 'ironwood', n: o.trees ?? 6, area: [-15, -11, 15, -5], keep: on(0.84), y: TOP, seed: 'iron', scale: 0.85 });
  S.trees({ kind: 'bush', n: o.bushes ?? 12, area: [-15, -11, 15, 11], keep: (x, z) => isle.inside(x, z, 0.9) && !clear(x, z) && Math.hypot(x - SPOT[0], z - SPOT[2]) > 3.6 && (z < -0.5 || Math.abs(x) > 6), y: TOP, seed: 'naupaka', color: '#5cbf4a', flowers: '#ffffff' });
  if (o.barracks !== false) {
    S.house({ at: [-6.5, TOP, -6], w: 7.5, d: 3, h: 3.4, floors: 2, roofKind: 'flat', wall: '#f4efe6', roofColor: '#a9b3c2', windows: 6, base: '#c9c1b5' });
    S.prop('crate', { at: [-2.4, TOP, -5.0], face: 12 }); S.prop('crate', { at: [-2.45, TOP + 0.6, -5.05], face: -8, size: 0.45 }); S.prop('barrel', { at: [-1.7, TOP, -5.3] });
    S.path({ from: [-5.6, 0, -4.2], to: [-10.5, 0, 6.5], w: 1.1, y: TOP + 0.005, color: '#eedcb6', line: 0.5 });
    S.signpost('Sand Island', { at: [5.2, TOP, -3.6], face: -35, w: 1.3 });
    S.wires({ poles: [[-15, TOP, -9.5], [-5, TOP, -10.2], [5, TOP, -10.2], [15, TOP, -9]], h: 4.4, sag: 0.45 });
  }
  if (o.flock !== false) S.flock({ n: o.n ?? 46, area: o.area || [-15, -11, 15, 11], keep: (x, z) => isle.inside(x, z, 0.88) && !clear(x, z), y: TOP, seed: o.seed ?? 'colony', spacing: o.spacing ?? 0.95, sitting: 0.65 });
  S.tufts({ n: 160, area: [-15, -11, 15, 11], keep: (x, z) => isle.inside(x, z, 0.82) && Math.hypot(x - SPOT[0], z - SPOT[2]) > 4.5, y: TOP });
  return isle;
}
const robbins = (S, o = {}) => S.person({ name: o.old ? 'robbins-old' : 'robbins', outfit: 'field', hair: o.old ? 'white' : 'brown', age: o.old ? 'old' : undefined, glasses: true, hat: 'none', hairStyle: o.old ? 'side' : 'short', top: o.old ? '#b7a98a' : '#c9b48a', vest: o.old ? '#7d7650' : '#8f8a5a', binoculars: !!o.old, ...o });
const wisdom = (S, o = {}) => S.bird('albatross', { band: o.band ?? '#e2403a', bandText: o.bandText ?? 'Z333', ...o });
const hand = (A) => A.rig.J;

// 1. 1956: a scientist bands a seabird
scenes.hook = (S) => {
  S.look('golden', { area: 18 });
  midway(S);
  const man = robbins(S, { at: [-0.05, TOP, 1.95], face: 62 }); man.act('reach', {}, 0.3);
  const bird = wisdom(S, { at: SPOT, face: -95, band: false, metal: true }); bird.act('stand');
  S.prop('nest', { at: SPOT }); S.prop('egg', { at: [SPOT[0], TOP + 0.02, SPOT[2]] });
  S.prop('clipboard', { at: [-0.9, TOP + 0.02, 2.2], tilt: -88, face: 20 });
  S.cam.path({ pos: [[14, 12, 20], [5.0, 3.6, 8.8], [1.25, 1.0, 4.45]], look: [[0, 0, 0], [0.2, 0.5, 1.6], [0.3, 0.48, 1.75]], fov: 32, t0: 0, t1: S.dur + 0.3, ease: 'out' });
  S.dof(8, { focus: [0.2, 0.6, 1.6] });
  S.place('Midway Atoll'); S.date('1956', { row: 1, at: 'scientist' });
  S.sfx('waves', { at: 0, dur: 5, gain: 0.5 }); S.sfx('seabird', { at: 1.2, gain: 0.5, pitch: 1.1 });
};
split('hook', 'band', 1, 'hookBand');
scenes.hookBand = (S) => {
  S.look('golden', { area: 6, center: SPOT });
  midway(S, { trees: 4, n: 30 });
  const bird = wisdom(S, { at: SPOT, face: -25, band: false, metal: true }); bird.act('stand', { wander: 0.3 });
  S.prop('egg', { at: [SPOT[0] + 0.35, TOP, SPOT[2] - 0.2] });
  const leg = () => bird.rig.J.metal.getWorldPosition(new THREE.Vector3());
  S.every((t) => { const k = TD.core.EASE.back(TD.core.clamp((t - 0.35) / 0.35)); bird.rig.J.metal.scale.setScalar(Math.max(0.001, k)); bird.rig.J.metal.position.y = -0.11 + (1 - TD.core.clamp((t - 0.35) / 0.35)) * 0.08; });
  S.cam.frame({ center: () => leg().add(new THREE.Vector3(0, 0.1, 0)), radius: 0.3, dir: [0.6, 0.18, 1], dirTo: [0.4, 0.22, 1], fill: 0.72, fov: 28 });
  S.dof(12, { focus: leg, band: 0.15 });
  S.label('Metal band', { on: leg, style: 'cream', at: 0.5, dy: 0.02, dx: -0.24 });
  S.sfx('ding', { at: 0.5, gain: 0.8 });
};

// 2. almost 70 years later: still flying home (the years roll)
scenes.hook2 = (S) => {
  S.look('sunset', { area: 30 });
  S.ocean({ r0: 40, r1: 160, waves: 0.9 });
  const isle = S.island({ r: 12, seed: 'sand-island', sx: 1.35, sz: 1, at: [0, 0, -70] });
  S.trees({ kind: 'ironwood', n: 5, area: [-14, -80, 14, -66], keep: (x, z) => isle.inside(x, z + 70, 0.84), y: TOP, seed: 'iron2', scale: 0.85 });
  S.clouds({ n: 10, seed: 'h2', from: -120, to: 120, dist: 180, y: 30 });
  const b = wisdom(S, { at: [0, 5, 0], face: 180, scale: 1.0 }); b.act('glide', { bank: 0.08 });
  b.move({ from: [-1.2, 5.2, 8], to: [0.8, 4.4, -6], ease: 'linear' });
  S.cam.track(b, { offset: [3.2, 0.9, 3.6], to: [2.6, 0.7, 3.0], look: [-0.2, -0.15, -0.9], fov: 34 });
  S.dof(7, { focus: b });
  S.counter({ from: 1956, to: 2025, format: 'raw', style: 'dark', y: 0.118, size: 0.055, at: 'later', dur: 1.6 });
  S.sfx('wind', { at: 0, dur: 3.6, gain: 0.6 });
};

// 3. the atoll from above
scenes.place = (S) => {
  S.look('day', { area: 40, fogNear: 120, fogFar: 520 });
  S.ocean({ r0: 30, r1: 42, waves: 0.6, shallow: '#5ad6e6', deep: '#2f74d8' });
  S.reef({ r: 36, w: 4, sz: 0.8 });
  const sand = S.island({ r: 9, seed: 'sand-island', sx: 1.4, sz: 0.9, at: [-11, 0, 7] });
  const east = S.island({ r: 5.5, seed: 'eastern', sx: 1.2, sz: 0.9, at: [12, 0, 1] });
  S.island({ r: 1.6, seed: 'spit', at: [3, 0, 10], grass: false });
  S.trees({ kind: 'ironwood', n: 6, area: [-22, -2, 0, 14], keep: (x, z) => sand.inside(x + 11, z - 7, 0.8), y: TOP, seed: 'iron3' });
  S.flock({ n: 70, area: [-24, -2, 2, 15], keep: (x, z) => sand.inside(x + 11, z - 7, 0.85), y: TOP, seed: 'p1', scale: 1.2, spacing: 0.9 });
  S.flock({ n: 40, area: [4, -5, 20, 7], keep: (x, z) => east.inside(x - 12, z - 1, 0.85), y: TOP, seed: 'p2', scale: 1.2, spacing: 0.9 });
  S.clouds({ n: 6, seed: 'pl', from: -60, to: 60, dist: 40, y: 26, scale: 0.8 });
  S.cam.orbit({ center: [0, 0, 0], radius: 70, radiusTo: 84, height: 60, heightTo: 68, from: 18, to: 4, look: [0, 0, 2], fov: 34 });
  S.dof(4, { focus: [0, 0, 0], band: 0.3 });
  S.place('North Pacific', { at: 0.2 });
  S.label('Midway Atoll', { on: [0, 2, 3], style: 'cream', at: 'Midway', dy: 0.02 });
  S.sfx('waves', { at: 0, dur: 4.5, gain: 0.4 });
};

// 4. about 7 in 10 of the world's Laysan albatrosses nest there
scenes.colony = (S) => {
  S.look('golden', { area: 10, center: [0, 0, 2] });
  midway(S, { n: 110, spacing: 0.72, clear: 1.2 });
  const pairs = [[0.9, 2.3, 1], [-0.5, 3.3, 2]];
  for (const [x, z, k] of pairs) {
    const a = wisdom(S, { at: [x - 0.32, TOP, z], face: 80, band: false, name: `pa${k}` }); a.act('dance', { phase: k * 0.7 });
    const b = wisdom(S, { at: [x + 0.32, TOP, z], face: -80, band: false, name: `pb${k}` }); b.act('dance', { phase: k * 0.7 + 1.6 });
  }
  S.cam.move({ from: { pos: [-2.2, 1.05, 7.9], look: [0.3, 0.75, 2.6], fov: 30 }, to: { pos: [-0.9, 1.1, 7.6], look: [0.5, 0.78, 2.6], fov: 30 } });
  S.dof(10, { focus: [0.3, 0.4, 2.4] });
  S.chart({ title: 'Laysan albatrosses', bars: [{ label: 'Midway', value: 70, color: '#ffc94d' }, { label: 'Everywhere else', value: 30, color: '#8fd6ff' }], suffix: '%', max: 80, at: '7', y: 0.3 });
  S.sfx('clack', { at: 0.4, gain: 0.6 }); S.sfx('seabird', { at: 2.0, gain: 0.45, n: 3 });
};

// 5. December 10th: Chandler Robbins bands one as she sits on her egg
scenes.band = (S) => {
  S.look('golden', { area: 8, center: SPOT });
  midway(S);
  const man = robbins(S, { at: [-0.12, TOP, 2.05], face: 48 }); man.act('write');
  man.rig.hold(TD.props.make('clipboard'), 'L', [0.02, -0.08, 0.08]);
  const bird = wisdom(S, { at: SPOT, face: -110, band: false, metal: true }); bird.act('sit');
  S.prop('nest', { at: SPOT });
  S.cam.frame({ center: [0.25, 0.92, 1.8], radius: 0.8, dir: [0.2, 0.1, 1], dirTo: [0.06, 0.09, 1], fill: 0.9, fov: 30 });
  S.dof(10);
  S.date('Dec 10, 1956', { at: 0.1 });
  S.label('Chandler Robbins', { on: man, style: 'cream', at: 'Chandler', dy: TD.wide ? -0.01 : 0.015, dx: TD.wide ? 0.02 : 0.06 });
};
split('band', 'egg', 1, 'bandEgg');
scenes.bandEgg = (S) => {
  S.look('golden', { area: 6, center: SPOT });
  midway(S, { n: 30 });
  const bird = wisdom(S, { at: SPOT, face: -30, band: false, metal: true }); bird.act('sit').act('stand', { wander: 0.2, blend: 0.45 }, 0.1);
  bird.move({ from: SPOT, to: [SPOT[0] - 0.36, TOP, SPOT[2] - 0.12], t0: 0.12, t1: 0.75, ease: 'out', face: false });
  S.prop('nest', { at: SPOT }); S.prop('egg', { at: [SPOT[0], TOP + 0.02, SPOT[2]] });
  S.cam.frame({ center: [SPOT[0], 0.5, SPOT[2]], radius: 0.42, dir: [0.25, 0.5, 1], fill: 0.62, fov: 28 });
  S.dof(12, { focus: [SPOT[0], 0.42, SPOT[2]] });
  S.sfx('pop', { at: 0.4, gain: 0.5 });
};

// 6. 2002: Robbins comes back and catches a bird with a worn old band
scenes.back = (S) => {
  S.look('day', { area: 10, center: [0, 0, 2] });
  midway(S);
  const man = robbins(S, { old: true, at: [-3.2, TOP, 2.6], face: 90 });
  man.act('walk', { speed: 0.6 }).move({ from: [-3.4, TOP, 2.7], to: [-0.6, TOP, 2.2], t0: 0, t1: S.dur * 0.85, ease: 'out' }).act('idle', {}, S.dur * 0.85);
  const bird = wisdom(S, { at: SPOT, face: -120, band: false, metal: 'worn' }); bird.act('stand');
  S.prop('nest', { at: SPOT });
  S.cam.frame({ center: () => new THREE.Vector3().lerpVectors(man.pos(), new THREE.Vector3(...SPOT), 0.5).add(new THREE.Vector3(0, 0.6, 0)), radius: 1.15, dir: [0.12, 0.14, 1], fill: 0.88, fov: 32 });
  S.dof(9);
  S.date('2002', { at: 0.1 });
  S.label('Chandler Robbins', { on: man, style: 'cream', at: 2.7, until: 'caught', dy: 0.015, dx: 0.04 });
};
split('back', 'caught', 1, 'backBand');
scenes.backBand = (S) => {
  S.look('day', { area: 6, center: SPOT });
  midway(S, { n: 30 });
  const bird = wisdom(S, { at: SPOT, face: 30, band: false, metal: 'worn' }); bird.act('stand', { wander: 0.3 });
  const leg = () => bird.rig.J.metal.getWorldPosition(new THREE.Vector3());
  S.cam.frame({ center: () => leg().add(new THREE.Vector3(0, 0.1, 0)), radius: 0.3, dir: [-0.4, 0.18, 1], dirTo: [-0.2, 0.22, 1], fill: 0.72, fov: 28 });
  S.dof(12, { focus: leg, band: 0.15 });
  S.label('Worn old band', { on: leg, style: 'cream', at: 'worn', dy: 0.02, dx: 0.24 });
  S.sfx('clack', { at: 0.2, gain: 0.5, n: 3 });
};

// 7. his records: he had banded her himself, 46 years before
scenes.records = (S) => {
  S.look('day', { area: 6, center: SPOT });
  midway(S, { n: 34 });
  const man = robbins(S, { old: true, at: [-0.2, TOP, 1.95], face: 38 }); man.act('write').act('surprised', {}, 'himself').mood('wow', 'himself');
  man.rig.hold(TD.props.make('notebook', { color: '#c0583c', scale: 1.7 }), 'L', [0.02, -0.1, 0.1]);
  const bird = wisdom(S, { at: SPOT, face: -110, band: false, metal: true }); bird.act('stand').act('look', { look: -0.7 }, 'himself');
  S.prop('nest', { at: SPOT });
  S.cam.frame({ center: [0.2, 0.62, 1.75], radius: 0.7, dir: [-0.1, 0.1, 1], dirTo: [0.05, 0.09, 1], fill: 0.9, fov: 30 });
  S.dof(10);
  S.counter({ from: 0, to: 46, suffix: ' years', format: 'raw', at: '46', dur: 0.9, y: TD.wide ? 0.22 : 0.12, x: TD.wide ? 0.27 : 0.5 });
  S.label('Same bird!', { on: bird, style: 'yellow', at: 'himself', dy: 0.015 });
  S.sfx('ding', { at: 'himself', gain: 0.6 });
};

// 8. she was over 50 years old
scenes.age = (S) => {
  S.look('day', { area: 5, center: SPOT });
  midway(S, { n: 24 });
  const bird = wisdom(S, { at: SPOT, face: 15, band: false, metal: true }); bird.act('stand', { wander: 0.6 });
  S.prop('nest', { at: SPOT });
  S.cam.frame({ center: [SPOT[0], 0.5, SPOT[2]], radius: 0.4, dir: [0.25, 0.12, 1], dirTo: [0.1, 0.16, 1], fill: 0.62, fov: 28 });
  S.dof(12);
  S.label('Over 50 years old', { on: [SPOT[0], 0.82, SPOT[2]], style: 'yellow', at: 0.25, dy: 0.04 });
};

// 9. 2006: a refuge biologist finds her by the old barracks and names her Wisdom
scenes.name = (S) => {
  S.look('day', { area: 12, center: [-3, 0, -2] });
  midway(S, { clear: 1.5, avoid: (x, z) => x < -0.5 && x > -7.5 && z > -4.2 && z < 3 });
  const nest = [-4.0, TOP, -3.3];
  const bird = wisdom(S, { at: nest, face: 70, metal: true }); bird.act('sit');
  const tb = S.at('named'); S.every((t) => { const k = TD.core.EASE.back(TD.core.clamp((t - tb) / 0.35)); if (bird.rig.J.band) bird.rig.J.band.scale.setScalar(Math.max(0.001, k)); });
  S.prop('nest', { at: nest });
  const bio = S.person({ name: 'biologist', outfit: 'ranger', hair: 'brown', at: [-2.95, TOP, -3.0], face: -70, binoculars: true }); bio.act('binoculars', { at: 0.3 }).act('point', { at: 0 }, 'named').mood('happy', 'named'); bio.turn({ to: -40, at: 'named', dur: 0.5 });
  S.cam.frame({ center: [-3.45, 0.66, -3.15], radius: 0.95, dir: [0.3, 0.22, 1], dirTo: [0.12, 0.14, 1], fill: 0.88, fov: 30 });
  S.dof(9, { focus: [-3.5, 0.6, -3.2] });
  S.date('2006', { at: 0.1 });
  S.label('Wisdom', { on: [nest[0], 0.95, nest[2]], style: 'yellow', at: 'Wisdom', dy: 0.03, size: 0.06 });
  S.sfx('sparkle', { at: 'Wisdom', gain: 0.7 });
};

// 10. an albatross can fly 50,000 miles in a year
scenes.miles = (S) => {
  S.look('day', { area: 30, fogNear: 90, fogFar: 420 });
  S.ocean({ r0: 1000, r1: 2000, waves: 1.0, shallow: '#3fa8e8', deep: '#3fa8e8' });
  S.clouds({ n: 14, seed: 'mi', from: -140, to: 140, dist: 120, y: 14, scale: 1.1 });
  const b = wisdom(S, { at: [0, 6, 0], face: -90 }); b.act('glide', { bank: -0.12 });
  b.move({ from: [3, 6, 0], to: [-3, 6.3, 0], ease: 'linear' });
  S.cam.track(b, { offset: [-5.6, 1.3, 1.6], to: [-4.8, 1.0, 1.0], look: [0.0, 0.25, 0], fov: 34 });
  S.dof(6, { focus: b });
  S.counter({ from: 0, to: 50000, suffix: ' miles a year', at: '50,000', dur: 1.1, y: 0.29 });
  S.sfx('wind', { at: 0, dur: 3.4, gain: 0.6 });
};

// 11. more than 3 million miles (chart)
scenes.total = (S) => {
  S.look('golden', { area: 30, fogNear: 90, fogFar: 420 });
  S.ocean({ r0: 1000, r1: 2000, waves: 1.0, shallow: '#4aa6e0', deep: '#4aa6e0' });
  S.clouds({ n: 14, seed: 'to', from: -140, to: 140, dist: 120, y: 10, scale: 1.1 });
  const b = wisdom(S, { at: [0, 6, 0], face: 0 }); b.act('glide', { bank: 0.1 });
  b.move({ from: [0, 6, -2], to: [0, 6.2, 2], ease: 'linear' });
  S.cam.track(b, { offset: [0.4, 5.2, -1.6], to: [-0.4, 5.0, -1.2], look: [0, 0, 1.9], fov: 36 });
  S.dof(6, { focus: b });
  S.chart({ title: 'Miles flown', bars: [{ label: 'One year', value: 50000 }, { label: 'Moon and back', value: 477000, color: '#8fd6ff' }, { label: 'Wisdom', value: 3000000, color: '#ff8a4c', text: '3M+' }], format: 'short', at: 0.15, y: 0.31, note: 'Estimates' });
};

// 12. like going to the Moon and back six times
scenes.moon = (S) => {
  S.look('space', { area: 12 });
  const earth = S.prop('earth', { r: 2.2, at: [-2.2, -2.6, 0] });
  const moon = S.prop('moon', { r: 0.75, at: [2.4, 3.4, -1] });
  S.every((t) => { earth.rotation.y = (t + S.t0) * 0.25; });
  const pts = [[-1.0, -0.6, 0.8], [0.6, 1.2, 0.9], [2.0, 3.0, 0.6], [3.3, 4.3, -0.6], [3.7, 2.7, -1.5], [2.1, 1.7, -1.2], [0.3, -0.1, -0.8], [-1.2, -1.2, 0.2]];
  const path = S.dots({ pts, closed: true, r: 0.05, gap: 0.22, glow: true, color: '#ffe9a8', grow: [0, 1.4] });
  const b = wisdom(S, { at: [0, 0, 0], scale: 0.9 }); b.act('glide', { bank: 0.2 });
  S.every((t) => { const k = (t / 2.2) % 1, c = path.userData.curve, p = c.getPointAt(k), q = c.getPointAt((k + 0.01) % 1); b.root.position.copy(p); b.root.lookAt(q); });
  S.cam.set({ pos: [0.6, 0.6, 12], look: [0.4, 0.6, 0], fov: 38 });
  S.cam.drift(1.2);
  S.dof(3, { focus: 12, band: 0.4 });
  S.bloom(0.5, 0.6, 0.8);
  S.counter({ from: 1, to: 6, prefix: '×', format: 'raw', at: 'six', dur: 0.5, y: 0.2, size: 0.08 });
  S.sfx('sparkle', { at: 'Moon', gain: 0.5 });
};

// 13. 50 to 60 eggs; as many as 30 chicks flew off on their own
scenes.chicks = (S) => {
  S.look('golden', { area: 6, center: SPOT });
  midway(S, { n: 30 });
  const bird = wisdom(S, { at: [SPOT[0] - 0.55, TOP, SPOT[2] - 0.2], face: 60 }); bird.act('stand');
  S.prop('nest', { at: SPOT });
  const eggs = [[0, 0], [0.62, 0.3], [-0.9, 0.7], [0.9, -0.55]];
  eggs.forEach(([dx, dz], i) => { if (i) S.prop('nest', { at: [SPOT[0] + dx, TOP, SPOT[2] + dz] }); const ch = S.bird('chick', { at: [SPOT[0] + dx, TOP + 0.02, SPOT[2] + dz], face: -20 + i * 30, seed: i, color: '#a89f99' }); ch.act(i % 2 ? 'beg' : 'idle', { phase: i }); ch.root.scale.setScalar(0.001); const t0 = 0.3 + i * 0.35; S.every((t) => { ch.root.scale.setScalar(Math.max(0.001, TD.core.EASE.back(TD.core.clamp((t - t0) / 0.4)))); }); });
  S.cam.frame({ center: [SPOT[0], 0.35, SPOT[2] + 0.1], radius: 0.95, dir: [0.2, 0.42, 1], dirTo: [0.05, 0.36, 1], fill: 0.76, fov: 30 });
  S.dof(10);
  S.label('50 to 60 eggs', { x: 0.5, y: 0.25, style: 'yellow', at: 'eggs' });
  [0.3, 0.65, 1.0, 1.35].forEach((t) => S.sfx('pop', { at: t, gain: 0.4, pitch: 1.3 }));
};
split('chicks', 'as', 1, 'chicksFly');
scenes.chicksFly = (S) => {
  S.look('golden', { area: 14, center: [4, 0, 6] });
  midway(S, { n: 40 });
  const y1 = wisdom(S, { at: [8, TOP, 8], face: 130, band: false, name: 'young1' }); y1.act('flap', { rate: 2.4 });
  y1.move({ from: [9.6, TOP + 0.2, 9.2], to: [15, 5, 16], ease: 'in' });
  const y2 = wisdom(S, { at: [10, TOP, 7], face: 120, band: false, name: 'young2' }); y2.act('glide', { bank: 0.2 });
  y2.move({ from: [11, 3.2, 10.6], to: [18, 6.5, 17], ease: 'linear' });
  S.cam.set({ pos: [4.4, 1.7, 5.6], look: [11, 2.2, 11], fov: 34 });
  S.cam.drift(1);
  S.dof(6, { focus: [12, 2.5, 12] });
  S.label('Up to 30 chicks', { x: 0.5, y: 0.25, style: 'yellow', at: 0.2 });
  S.sfx('flap', { at: 0.2, gain: 0.6, n: 5 });
};

// 14. at 97, Robbins joked that he and Wisdom were racing to see who kept coming back
scenes.race = (S) => {
  S.look('sunset', { area: 8, center: SPOT });
  midway(S, { n: 30, cloudSeed: 'race' });
  S.prop('bench', { at: [-0.5, TOP, 2.0], face: 50, scale: 0.68 });
  const man = robbins(S, { old: true, at: [-0.5, TOP, 2.07], face: 50 }); man.act('sit').mood('happy', 0.4);
  const bird = wisdom(S, { at: SPOT, face: -110 }); bird.act('sit').act('call', {}, 'Wisdom');
  S.prop('nest', { at: SPOT });
  S.cam.frame({ center: [0.08, 0.55, 1.8], radius: 0.8, dir: [0.35, 0.12, 1], dirTo: [0.15, 0.1, 1], fill: 0.9, fov: 30 });
  S.dof(9);
  S.label('Age 97', { on: man, style: 'cream', at: '97', dy: 0.015 });
  S.label('At least 65', { on: [SPOT[0], 0.75, SPOT[2]], style: 'yellow', at: 'Wisdom', dy: 0.05 });
  S.sfx('seabird', { at: 'Wisdom', gain: 0.4 });
};

// 15. he died in 2017, at 98
scenes.died = (S) => {
  S.look('dusk', { area: 8, center: SPOT });
  midway(S, { n: 28, cloudSeed: 'dusk' });
  const bench = S.prop('bench', { at: [-0.5, TOP, 2.0], face: 50, scale: 0.68 });
  const bino = S.prop('binoculars', { at: [-0.45, TOP + 0.36, 2.0], face: 20 });
  S.prop('lantern', { at: [-1.4, TOP + 0.25, 1.35], scale: 0.7 });
  const bird = wisdom(S, { at: SPOT, face: -110 }); bird.act('sit');
  S.prop('nest', { at: SPOT });
  S.cam.move({ from: { pos: [2.9, 1.35, 7.2], look: [0.0, 0.5, 1.8], fov: 30 }, to: { pos: [2.5, 1.25, 6.6], look: [-0.05, 0.48, 1.85], fov: 30 } });
  S.dof(9, { focus: [-0.8, 0.6, 2.2] });
  S.date('2017', { at: 0.2 });
};

// 16. late 2024: at about 74 she laid another egg; it hatched
scenes.egg = (S) => {
  S.look('day', { area: 6, center: SPOT });
  midway(S, { n: 32 });
  const bird = wisdom(S, { at: [SPOT[0] - 0.2, TOP, SPOT[2]], face: 70 }); bird.act('stand').act('dance', {}, 1.4);
  const mate = wisdom(S, { at: [SPOT[0] + 0.55, TOP, SPOT[2] + 0.05], face: -80, band: '#3a7be0', bandText: 'EX25', name: 'mate' }); mate.act('stand').act('dance', { phase: 1.6 }, 1.5);
  S.prop('nest', { at: SPOT }); S.prop('egg', { at: [SPOT[0] + 0.15, TOP + 0.02, SPOT[2] + 0.12] });
  S.cam.frame({ center: [SPOT[0] + 0.15, 0.5, SPOT[2]], radius: 0.62, dir: [0.05, 0.12, 1], dirTo: [0.15, 0.1, 1], fill: 0.88, fov: 30 });
  S.dof(10);
  S.date('2024', { at: 0.1 });
  S.label('About 74', { on: [SPOT[0] - 0.2, 0.86, SPOT[2]], style: 'yellow', at: '74', dy: 0.04 });
  S.label('New mate', { on: [SPOT[0] + 0.55, 0.86, SPOT[2] + 0.05], style: 'cream', at: 'laid', dy: 0.04 });
};
split('egg', 'It', 1, 'hatch');
scenes.hatch = (S) => {
  S.look('day', { area: 5, center: SPOT });
  midway(S, { n: 24 });
  S.prop('nest', { at: SPOT });
  const c = [SPOT[0], TOP + 0.02, SPOT[2]];
  const top = S.prop('egg', { at: c }); const bottom = S.prop('egg', { at: c });
  const ch = S.bird('chick', { at: c, face: 10, scale: 0.7 }); ch.act('beg');
  S.every((t) => { const k = TD.core.clamp((t - 0.55) / 0.35); const shake = t < 0.55 ? Math.sin(t * 40) * 0.08 * TD.core.clamp(t / 0.4) : 0;
    top.rotation.z = shake; bottom.rotation.z = shake; top.position.y = c[1] + k * 0.22; top.rotation.x = -k * 1.2; top.scale.setScalar(1 - k * 0.2);
    bottom.scale.set(1, t < 0.55 ? 1 : 0.55, 1); ch.root.scale.setScalar(0.7 * Math.max(0.001, TD.core.EASE.back(TD.core.clamp((t - 0.55) / 0.4)))); });
  S.cam.frame({ center: [c[0], 0.42, c[2]], radius: 0.32, dir: [0.1, 0.35, 1], fill: 0.62, fov: 28 });
  S.dof(12);
  S.sfx('click', { at: 0.2, gain: 0.5 }); S.sfx('click', { at: 0.4, gain: 0.5 }); S.sfx('pop', { at: 0.58, gain: 0.7, pitch: 1.2 }); S.sfx('sparkle', { at: 0.62, gain: 0.5 });
};

// 17. November 2025, at about 75, she flew home again
scenes.again = (S) => {
  S.look('sunset', { area: 14, center: [0, 0, 2] });
  midway(S, { n: 40, cloudSeed: 'again' });
  const b = wisdom(S, { at: [0, 4, 14], face: 180 });
  b.act('glide', { bank: 0.1 }).act('land', { dur: 1.0 }, S.dur * 0.55).act('stand', { blend: 0.4 }, S.dur * 0.8);
  b.move({ path: [[2.6, 4.6, 16], [1.6, 2.4, 8], [0.8, 0.9, 3.6], [SPOT[0], TOP, SPOT[2]]], t0: 0, t1: S.dur * 0.8, ease: 'out', face: true });
  S.cam.track(b, { offset: [-2.6, 0.9, 3.4], to: [-2.0, 0.7, 3.0], look: [0, 0.15, -0.6], fov: 32 });
  S.dof(8, { focus: b });
  S.date('Nov 2025', { at: 0.1 });
  S.label('About 75', { on: b, style: 'yellow', at: '75', dy: 0.015 });
  S.sfx('wind', { at: 0, dur: 3, gain: 0.5 }); S.sfx('flap', { at: S.dur * 0.6, gain: 0.5, n: 4 }); S.sfx('thud', { at: S.dur * 0.8, gain: 0.3 });
};

// 18. every November, people on Midway look for one band: Z333
scenes.end = (S) => {
  S.look('golden', { area: 14, center: SPOT });
  midway(S, { cloudSeed: 'end' });
  const bird = wisdom(S, { at: SPOT, face: 90 }); bird.act('stand', { wander: 0.4 });
  const p1 = S.person({ name: 'watcher1', outfit: 'volunteer', hair: 'black', at: [-1.3, TOP, 3.3], face: 150, binoculars: true }); p1.act('binoculars', { at: 0.2 });
  const p2 = S.person({ name: 'watcher2', outfit: 'ranger', hair: 'red', hairStyle: 'bun', at: [-0.1, TOP, 3.6], face: 175, glasses: true }); p2.act('point', { at: 'band' });
  const band = () => bird.rig.J.band.getWorldPosition(new THREE.Vector3());
  const tPull = S.at('band') + 0.5;
  S.cam.fn((t) => {
    const b = band(), k = TD.core.EASE.inOut(TD.core.clamp((t - tPull) / Math.max(0.5, S.dur - tPull - 0.2)));
    const nPos = b.clone().add(new THREE.Vector3(0.1, 0.07 + 0.02 * TD.core.clamp(t / tPull), 0.42 - 0.06 * TD.core.clamp(t / tPull))), nLook = b.clone().add(new THREE.Vector3(0, 0.02, 0));
    return { pos: nPos.lerp(new THREE.Vector3(9, 11, 22), k), look: nLook.lerp(new THREE.Vector3(0, 0.5, 1), k), fov: 28 + 4 * k };
  });
  S.dof(11, { focus: band, band: 0.2 });
  S.label('Z333', { on: band, style: 'coral', at: 'Z333', until: tPull + 0.8, dy: 0.12, size: 0.06 });
  S.place('Midway Atoll', { at: S.dur - 2.2 });
  S.sfx('chime', { at: 'Z333', gain: 0.6 }); S.sfx('waves', { at: 1.5, dur: 5, gain: 0.45 });
};
