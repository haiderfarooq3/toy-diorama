// starter: three shots. Run `toy-diorama voice <piece>` first, then `still`, `check` and `render`.
const TD = window.TD;
const { scenes } = TD;
const TOP = 0.32; // island grass height

function island(S) {
  S.ocean({ r0: 14, r1: 40 });
  const isle = S.island({ r: 9, seed: 'starter', sx: 1.3 });
  S.clouds({ n: 8, seed: 'starter' });
  S.trees({ kind: 'round', n: 4, area: [-10, -7, 10, -3], keep: (x, z) => isle.inside(x, z, 0.8), y: TOP, fruit: true });
  S.trees({ kind: 'bush', n: 6, area: [-10, -7, 10, 0], keep: (x, z) => isle.inside(x, z, 0.85), y: TOP, flowers: true });
  S.house({ at: [-3.5, TOP, -4.2], w: 3.6, d: 2.4, h: 2.0, planks: 'v', wall: '#c98a5a', roofColor: '#3f4f86', sign: 'Ranger hut' });
  S.flock({ n: 24, area: [-10, -6, 10, 6], keep: (x, z) => isle.inside(x, z, 0.85) && z < 1.2, y: TOP, seed: 'starter' });
  return isle;
}

scenes.a = (S) => {
  S.look('golden', { area: 14 });
  island(S);
  S.cam.orbit({ center: [0, 0, 0], radius: 18, height: 10, from: -20, to: 10, look: [0, 0.6, 0], fov: 32 });
  S.dof(7, { focus: [0, 0.5, 0] });
  S.place('Somewhere nice');
};

scenes.b = (S) => {
  S.look('day', { area: 8, center: [0, 0, 2] });
  island(S);
  const ranger = S.person({ name: 'ranger', outfit: 'ranger', hair: 'brown', at: [-0.4, TOP, 2.2], face: 30, binoculars: true });
  ranger.act('binoculars', { at: 0.4 }).mood('happy', 1.2);
  const bird = S.bird('albatross', { at: [0.6, TOP, 1.8], face: -100 });
  bird.act('stand').act('call', {}, 1.4);
  S.prop('nest', { at: [0.6, TOP, 1.8] });
  S.cam.frame({ center: [0.1, 0.6, 2.0], radius: 0.75, dir: [0.2, 0.1, 1], dirTo: [0.05, 0.1, 1], fill: 0.9, fov: 30 });
  S.dof(10);
  S.label('The ranger', { on: ranger, style: 'cream', at: 'ranger' });
};

scenes.c = (S) => {
  S.look('golden', { area: 8, center: [0, 0, 2] });
  island(S);
  S.cam.move({ from: { pos: [-2, 1.4, 7], look: [0.4, 0.6, 2] }, to: { pos: [-0.8, 1.3, 6.6], look: [0.5, 0.6, 2] } });
  S.chart({ title: 'Nests counted', bars: [{ label: 'Last year', value: 96 }, { label: 'This year', value: 120, color: '#ff8a4c' }], format: 'raw', at: '120', y: 0.3 });
};
