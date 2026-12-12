// "What if a sheep never got a haircut?": a 'what if' piece. The question on a toy farm, a deadpan fact in a studio
// (wool keeps growing; Chris the runaway Merino and his 41.1 kg record fleece), then the twist: it becomes a cloud.
// Facts and sources: facts.md next to this file.
const TD = window.TD;
const { scenes, split, THREE } = TD;
const { mesh, geo, toon, smooth } = TD.core;

const SKY = { top: '#7cc7ff', mid: '#b9e5ff', horizon: '#ffe9d6' };

// the farm: grass, a red barn, a fence, trees, hay
function farm(S) {
  S.ground({ size: 70, kind: 'grass' });
  S.bloom(0.16, 0.5, 0.96);
  S.clouds({ n: 10, seed: 'wool', from: -90, to: 90, dist: 150, y: 30 });
  S.house({ at: [-3.8, 0, -6.6], w: 3.4, d: 2.8, h: 2.3, wall: '#e0604f', roofColor: '#fff2e2', planks: 'v', windows: 2, face: 18 });
  S.fence({ from: [-7, 0, -3.4], to: [7, 0, -3.4], color: '#fff3e3' });
  S.trees({ kind: 'round', n: 6, area: [-14, -14, 14, -7.8], seed: 'farm-t', fruit: true });
  S.trees({ kind: 'bush', n: 7, area: [-12, -7.5, 12, -4], seed: 'farm-b', flowers: true });
  S.prop('haybale', { at: [2.3, 0, -1.8], face: -25 });
  S.prop('haybale', { at: [2.55, 0.55, -1.95], face: -10, scale: 0.85 });
  S.prop('bucket', { at: [-1.6, 0, -1.0] });
}

// a warm, empty studio with a round floor and a pedestal: the 'infographic' set
function studio(S, o = {}) {
  S.look('studio', { area: 5, center: [0, 0.6, 0], top: '#4b86b8', mid: '#76aee0', horizon: '#a8d2ef', below: '#a8d2ef', hemiSky: '#eaf4ff', hemiGround: '#9fb8cc', hemiI: 1.05, sunI: 2.7, exposure: 0.93 });
  S.add(mesh(geo.cyl(40, 40, 0.1, 96), toon({ color: '#cfe5f3' }), { at: [0, -0.05, 0], cast: false }));
  S.bloom(0.1, 0.4, 0.98); S.grade({ contrast: 1.08, sat: 1.06 });
  if (o.pedestal !== false) S.prop('pedestal', { at: [0, 0, 0], r: 0.75, h: 0.35, color: '#fffaf3' });
}

scenes.hook = (S) => {
  S.look('day', { area: 7, ...SKY });
  farm(S);
  const sheep = S.animal('sheep', { at: [0, 0, 0], face: 25, wool: 1.1 });
  sheep.act('graze').act('look', { yaw: -0.35, up: 0.15, tilt: 0.12 }, 'how');
  const g0 = S.at('haircut');
  S.every((t) => sheep.rig.setWool(1.1 + 0.3 * smooth((t - g0) / 1.4)));
  S.cam.frame({ center: [0, 0.5, 0], radius: 0.95, dir: [0.55, 0.3, 1], dirTo: [0.2, 0.22, 1], fill: 0.95, fov: 30 });
  S.dof(8, { focus: [0, 0.5, 0] });
  S.place('What if?', { icon: 'q' });
  S.sfx('bleat', { at: 'big', gain: 0.55 });
};

scenes.fact = (S) => {
  studio(S);
  const sheep = S.animal('sheep', { at: [0, 0.4, 0], face: 20, wool: 1.0 });
  sheep.act('idle').act('look', { yaw: 0.45, up: 0.05, tilt: 0.1 }, 'shed');
  // the wool grows in four little pumps while the line says so
  const g0 = S.at('keeps'), steps = 4;
  S.every((t) => { let k = 0; for (let i = 0; i < steps; i++) k += smooth((t - g0 - i * 0.4) / 0.2); sheep.rig.setWool(1.0 + 0.32 * k); });
  for (let i = 0; i < steps; i++) S.sfx('pop', { at: g0 + i * 0.4, gain: 0.45, pitch: 0.8 + i * 0.12 });
  S.cam.frame({ center: [0, 0.85, 0], radius: 0.85, dir: [-0.45, 0.22, 1], dirTo: [0.25, 0.18, 1], fill: 0.92, fov: 30 });
  S.dof(6);
  S.place('Real fact', { icon: 'i' });
  S.label("Doesn't shed", { on: () => sheep.head().add(new THREE.Vector3(0, 0.3, 0)), style: 'cream', at: 'shed', until: 'Their' });
  S.label('Keeps growing', { on: () => sheep.head().add(new THREE.Vector3(0, 0.42, 0)), style: 'yellow', at: 'growing' });
};

scenes.chris = (S) => {
  studio(S, { pedestal: false });
  const scale = S.prop('scale', { at: [0, 0, 0], w: 1.3, post: 2.2, dialScale: 1.7, unit: 'kg' });
  const sheep = S.animal('sheep', { at: [0, 0.14, 0.08], face: 15, wool: 3.0 });
  sheep.act('idle', { phase: 1 }).act('bleat', {}, '41');
  const t41 = S.at('41');
  S.every((t) => scale.userData.set(0.822 * smooth((t - t41 + 0.1) / 1.2)));
  S.counter({ from: 0, to: 41.1, dec: 1, suffix: ' kg', at: t41 - 0.1, dur: 1.2, style: 'yellow', y: 0.19 });
  S.place('World record', { icon: 'star', at: 'Chris' });
  S.label('Chris, 2015', { on: () => sheep.head().add(new THREE.Vector3(0, 0.5, 0.1)), style: 'cream', at: 'named', until: t41 - 0.15 });
  S.cam.frame({ center: [0, 1.35, 0], radius: 1.5, dir: [0.4, 0.2, 1], dirTo: [0.12, 0.16, 1], fill: 0.95, fov: 30 });
  S.dof(6, { focus: [0, 0.9, 0] });
  S.sfx('ding', { at: t41 + 1.15, gain: 0.5 });
};

// the twist: cut on 'becomes' to a low wide shot, and the sheep lifts off as a rain cloud
split('twist', 'becomes', 1, 'gag');

function bigSheepScene(S) {
  S.look('day', { area: 8, center: [0.4, 0, 0.3], ...SKY });
  farm(S);
  const sheep = S.animal('sheep', { at: [0, 0, 0], face: 12, wool: 3.1 });
  const farmer = S.person({ outfit: 'field', hair: 'brown', at: [1.2, 0, 0.95], face: -62, mood: 'calm' });
  return { sheep, farmer };
}

scenes.twist = (S) => {
  const { sheep, farmer } = bigSheepScene(S);
  sheep.act('graze');
  farmer.act('look', { look: 0.2, nod: 0.05 }).act('look', { look: 0.9, nod: 0.0 }, 'shear');
  S.cam.frame({ center: [0.55, 0.8, 0.35], radius: 1.55, dir: [-0.35, 0.22, 1], dirTo: [-0.15, 0.18, 1], fill: 0.95, fov: 30 });
  S.dof(7, { focus: [0.5, 0.8, 0.3] });
};

scenes.gag = (S) => {
  const { sheep, farmer } = bigSheepScene(S);
  S.cut();
  sheep.act('float', { height: 2.3, rise: 2.2 }, 0.05);
  S.every((t) => sheep.rig.setWool(3.1 + 0.7 * smooth(t / 1.6)));
  for (const [x, y, z, s, seed] of [[-2.4, 4.4, -3.5, 1.1, 'a'], [3.4, 5.2, -4.5, 1.3, 'b'], [-0.6, 6.4, -6, 1.0, 'c']]) S.add(TD.world.cloud('sky-' + seed, '#ffffff', s), { at: [x, y, z] });
  farmer.act('look', { look: 0.4, nod: -0.35 }, 0).act('surprised', {}, 'cloud').mood('surprised', 'cloud');
  const body = () => { const p = new THREE.Vector3(); sheep.rig.J.body.getWorldPosition(p); return p; };
  S.rain({ from: (t) => body(), r: 0.75, at: S.at('cloud') + 0.2, until: S.dur + 1, n: 90, ground: 0, gain: 0.5 });
  S.cam.keys([
    { at: 0, pos: [3.0, 0.6, 6.6], look: [0.5, 1.3, 0.3], fov: 36 },
    { at: S.dur, pos: [2.7, 0.4, 7.2], look: [0.4, 2.3, 0.2], fov: 40 },
  ]);
  S.dof(4, { focus: () => body() });
  S.sfx('boing', { at: 0.06, gain: 0.7 });
  S.sfx('poof', { at: 0.1, gain: 0.4 });
  S.sfx('thunder', { at: 'cloud', gain: 0.45 });
  S.sfx('rimshot', { at: S.end('cloud') + 0.25, gain: 0.75 });
};
