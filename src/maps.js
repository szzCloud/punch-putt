// The eleven maps. Lanes are rectangles joined end to end (whole numbers only); everything else is placed on top.
// Everyone tees off at z=0 heading towards -z. Bots, hints and walls are all worked out from these lists.
const cars = ['car', 'taxi', 'van', 'icecream', 'bus'];
export const MAPS = [
  {
    id: 'marine', name: 'Marine Drive', blurb: 'Taxis, buses and a big spinner',
    sky: ['#4db8f0', '#d6f3ff'], ground: ['grass', '#8fd94f'], hedge: '#2fae5b', lane: ['#2cc08c', '#ff8fb4', '#5cb3ff', '#a6e34e'], wall: ['#ffd02e', '#ffffff'], rim: '#ffe6ae',
    lanes: [{ x0: -5, x1: 5, z0: -38, z1: 4 }, { x0: -5, x1: 26, z0: -48, z1: -38 }, { x0: 16, x1: 26, z0: -84, z1: -48 }, { x0: -2, x1: 26, z0: -98, z1: -84 }],
    cup: { x: 3, z: -91 }, bounds: { x0: -24, x1: 44, z0: -112, z1: 16 },
    roads: [{ axis: 'x', at: -27, half: 4, look: 'road', lanes: [{ off: -2, dir: 1, speed: 15, period: 4.6, kinds: ['taxi', 'rickshaw', 'taxi', 'bus'] }, { off: 2, dir: -1, speed: 12, period: 5.4, kinds: ['rickshaw', 'taxi', 'van', 'taxi'] }] }],
    ponds: [{ x: 8, z: -51, rx: 6.2, rz: 5.6 }], sand: [{ x: 13, z: -88, rx: 3.4, rz: 2.6 }, { x: 23, z: -45, rx: 2.4, rz: 2.2 }],
    humps: [{ z: -58, half: 3, h: 0.9, x0: 16, x1: 26 }],
    bumpers: [[-2.6, -13], [2.6, -13], [0, -18.5], [9, -94]], spinners: [{ x: 21, z: -71, len: 4.3, speed: 1.15, arms: 2 }],
    trees: [[-12, -4], [-17, -14], [13, -6], [19, -14], [30, -8], [36, -16], [-14, -38], [-19, -48], [-11, -56], [-3, -62], [3, -76], [-9, -74], [-17, -84], [-12, -98], [-4, -105], [12, -105], [24, -105], [34, -98], [33, -84], [38, -70], [32, -58], [37, -46], [31, -38], [10, -68]], treeKinds: ['palm', 'palm', 'round'],
    props: [{ kind: 'chai', x: 13, z: -34.6, yaw: 0, r: 1.9, h: 3.4 }], skyline: 'flats',
  },
  {
    id: 'suburb', name: 'Quiet Street', blurb: 'A windmill, lawnmowers and terrible drivers',
    sky: ['#58b7f5', '#e4f6ff'], ground: ['grass', '#7ccf4a'], hedge: '#e8f0f5', fence: true, lane: ['#35b56a', '#4cc27a', '#35b56a', '#57cc84'], wall: ['#e2574c', '#ffffff'], rim: '#d9dde2',
    lanes: [{ x0: -5, x1: 5, z0: -30, z1: 4 }, { x0: -22, x1: 5, z0: -40, z1: -30 }, { x0: -22, x1: -12, z0: -74, z1: -40 }, { x0: -22, x1: 14, z0: -84, z1: -74 }],
    cup: { x: 10, z: -79 }, bounds: { x0: -40, x1: 32, z0: -99, z1: 16 },
    roads: [{ axis: 'x', at: -11, half: 4, look: 'road', lanes: [{ off: -2, dir: 1, speed: 13, period: 4, kinds: cars }, { off: 2, dir: -1, speed: 16, period: 5, kinds: ['car', 'icecream', 'van', 'car', 'taxi'] }] }, { axis: 'x', at: -57, half: 4, look: 'road', lanes: [{ off: -2, dir: 1, speed: 19, period: 5, kinds: ['car', 'car', 'bus'] }, { off: 2, dir: -1, speed: 12, period: 4.4, kinds: cars }] }],
    ponds: [{ x: 1, z: -75.6, rx: 3, rz: 2.6 }], sand: [{ x: -17, z: -66, rx: 2.6, rz: 2 }],
    windmills: [{ x: 0, z: -22, speed: 0.95, x0: -5, x1: 5 }],
    sliders: [{ kind: 'mower', x: -6, z: -35, hx: 0.9, hz: 0.7, h: 1.1, axis: 'z', amp: 3.6, speed: 1.1 }, { kind: 'mower', x: -12, z: -35, hx: 0.9, hz: 0.7, h: 1.1, axis: 'z', amp: 3.6, speed: 1.4, phase: 2 }],
    bumpers: [[-15, -47], [-19, -50], [-7, -77], [-4, -81.5]], spinners: [{ x: -13, z: -79, len: 3.6, speed: -1.0, arms: 2 }],
    trees: [[-12, -3], [12, -4], [20, 4], [-24, 4], [9, -20], [17, -24], [-10, -22], [-30, -26], [-28, -44], [-30, -68], [-5, -48], [6, -66], [18, -46], [24, -70], [20, -90], [2, -92], [-16, -92], [-31, -88]], treeKinds: ['round', 'round', 'pine'],
    props: [{ kind: 'house', x: 14, z: -36, yaw: -1.57, r: 4.6, h: 8 }, { kind: 'house', x: -31, z: -14.5, yaw: 0, r: 0, h: 0, skip: true }, { kind: 'house', x: 2, z: -49, yaw: 0, r: 4.6, h: 8 }, { kind: 'house', x: 25, z: -32, yaw: -1.57, r: 4.6, h: 8 }, { kind: 'house', x: -31, z: -36, yaw: 1.57, r: 4.6, h: 8 }, { kind: 'hydrant', x: 8, z: -5.6, r: 0.5, h: 1.2 }], skyline: 'houses',
  },
  {
    id: 'beach', name: 'Goa Beach', blurb: 'Jump the lagoon, dodge the crabs',
    sky: ['#2fc3e8', '#fff0c9'], ground: ['sand', '#ffdf94'], hedge: '#ff9d5c', lane: ['#28c7bd', '#ffb259', '#28c7bd', '#ff8f7a', '#ffd75e'], wall: ['#ffffff', '#1fa3d8'], rim: '#c98f4e',
    lanes: [{ x0: -5, x1: 5, z0: -26, z1: 4 }, { x0: -5, x1: 22, z0: -36, z1: -26 }, { x0: 12, x1: 22, z0: -70, z1: -36 }, { x0: -8, x1: 22, z0: -80, z1: -70 }, { x0: -8, x1: 2, z0: -96, z1: -80 }],
    cup: { x: -3, z: -91.5 }, bounds: { x0: -26, x1: 40, z0: -110, z1: 16 },
    roads: [{ axis: 'x', at: -61, half: 4, look: 'boards', lanes: [{ off: -2, dir: 1, speed: 12, period: 3.6, kinds: ['scooter', 'scooter', 'icecream'] }, { off: 2, dir: -1, speed: 14, period: 4.4, kinds: ['scooter', 'rickshaw', 'scooter'] }] }],
    ponds: [{ x: 14, z: -50, rx: 5.6, rz: 2.7 }], ramps: [{ x0: 12, x1: 18, z0: -46.5, z1: -42, h: 1.2 }], sand: [{ x: 5, z: -29, rx: 2.8, rz: 2 }, { x: -6, z: -78, rx: 1.8, rz: 1.8 }],
    pipes: [{ x: -3.9, z: -34.9, tx: -5.5, tz: -72, dx: 0.45, dz: -0.9 }],
    walkers: [{ kind: 'crab', x: 14, z: -75, axis: 'z', amp: 3.9, speed: 1.5, r: 0.8 }, { kind: 'crab', x: 8, z: -75, axis: 'z', amp: 3.9, speed: 1.9, r: 0.8, phase: 1.5 }, { kind: 'crab', x: 2, z: -75, axis: 'z', amp: 3.9, speed: 1.3, r: 0.8, phase: 3 }],
    bumpers: [[-2.4, -20], [2.4, -20], [-5.6, -86], [-0.4, -86]], spinners: [{ x: 0, z: -11, len: 3.7, speed: 1.0, arms: 2 }],
    trees: [[-12, 2], [-10, -12], [-15, -24], [12, -6], [18, -14], [28, -20], [-12, -40], [4, -44], [-3, -52], [28, -46], [30, -74], [26, -88], [10, -90], [-14, -88], [-18, -72], [14, -102], [-10, -103]], treeKinds: ['palm'],
    props: [{ kind: 'umbrella', x: 10, z: -16, r: 0.3, h: 2.6 }, { kind: 'umbrella', x: -10, z: -32, r: 0.3, h: 2.6 }, { kind: 'umbrella', x: 7, z: -86, r: 0.3, h: 2.6 }, { kind: 'umbrella', x: 27, z: -31, r: 0.3, h: 2.6 }, { kind: 'chai', x: 4, z: -40.5, yaw: 0, r: 1.9, h: 3.4 }], skyline: 'sea',
  },
  {
    id: 'fort', name: 'Haunted Fort', blurb: 'Crushers, wrecking balls and ghosts', night: true,
    sky: ['#241a52', '#8a4fa8'], ground: ['grass', '#4c6a6e'], hedge: '#4a4468', lane: ['#8b6fd1', '#5f86c9', '#8b6fd1', '#4fa38f'], wall: ['#9a93b8', '#6d6690'], rim: '#3d375c',
    lanes: [{ x0: -5, x1: 5, z0: -34, z1: 4 }, { x0: -26, x1: 5, z0: -44, z1: -34 }, { x0: -26, x1: -16, z0: -78, z1: -44 }, { x0: -26, x1: 6, z0: -88, z1: -78 }],
    cup: { x: 2, z: -83 }, bounds: { x0: -42, x1: 24, z0: -102, z1: 16 },
    roads: [{ axis: 'x', at: -52, half: 3, look: 'rails', lanes: [{ off: 0, dir: 1, speed: 17, period: 4.2, kinds: ['minecart', 'minecart', 'hearse'] }] }],
    ponds: [{ x: -25, z: -62, rx: 5.4, rz: 3.2, kind: 'slime' }], sand: [],
    crushers: [{ x: -3.34, z: -13, hx: 1.6, hz: 1.2, period: 3.6, phase: 0 }, { x: 0, z: -13, hx: 1.6, hz: 1.2, period: 3.6, phase: 1.2 }, { x: 3.34, z: -13, hx: 1.6, hz: 1.2, period: 3.6, phase: 2.4 }],
    pendulums: [{ x: 0, z: -25, axis: 'x', amp: 4.4, speed: 1.7, r: 1.0 }, { x: -11, z: -39, axis: 'z', amp: 4.2, speed: 1.9, r: 1.0 }],
    walkers: [{ kind: 'ghost', x: -21, z: -71, axis: 'x', amp: 3.9, speed: 1.2, r: 0.8 }, { kind: 'ghost', x: -4, z: -83, axis: 'z', amp: 3.8, speed: 1.6, r: 0.8 }],
    bumpers: [[-18, -37], [-20.5, -40.5]], spinners: [{ x: -13, z: -83, len: 4.2, speed: 1.1, arms: 4 }],
    trees: [[-12, -2], [12, -5], [-14, -16], [13, -20], [17, -36], [10, -46], [-8, -58], [2, -66], [14, -72], [-34, -48], [-35, -68], [-33, -88], [-10, -95], [10, -94], [-32, -20], [-24, -8]], treeKinds: ['dead', 'dead', 'pine'],
    props: [{ kind: 'tower', x: 10, z: -31, r: 2.2, h: 11 }, { kind: 'tower', x: -31, z: -31, r: 2.2, h: 11 }, { kind: 'tower', x: 11, z: -78, r: 2.2, h: 11 }, { kind: 'grave', x: -9, z: -8, r: 0.6, h: 1.4 }, { kind: 'grave', x: -11, z: -26, r: 0.6, h: 1.4 }, { kind: 'grave', x: 9, z: -14, r: 0.6, h: 1.4 }, { kind: 'grave', x: -6, z: -70, r: 0.6, h: 1.4 }, { kind: 'grave', x: 0, z: -72, r: 0.6, h: 1.4 }], skyline: 'castle',
  },
  {
    id: 'moon', name: 'Moon Base', blurb: 'Low gravity, boosters and a warp pipe', night: true, gravity: 9,
    sky: ['#0d0a2b', '#3a2a7a'], ground: ['moon', '#a99bd6'], hedge: '#6fe0e8', lane: ['#ff7ad1', '#46d3e6', '#ff7ad1', '#ffd34a'], wall: ['#46e0e6', '#ffffff'], rim: '#6b5fa0',
    lanes: [{ x0: -5, x1: 5, z0: -40, z1: 4 }, { x0: -5, x1: 30, z0: -50, z1: -40 }, { x0: 20, x1: 30, z0: -40, z1: -14 }, { x0: 20, x1: 46, z0: -14, z1: -4 }],
    cup: { x: 42, z: -9 }, bounds: { x0: -22, x1: 58, z0: -66, z1: 16 },
    roads: [{ axis: 'x', at: -27, half: 4, look: 'moonroad', lanes: [{ off: -2, dir: 1, speed: 10, period: 5, kinds: ['rover', 'saucer'] }, { off: 2, dir: -1, speed: 14, period: 5.6, kinds: ['saucer', 'rover', 'rover'] }] }],
    ponds: [{ x: 33, z: -13, rx: 3, rz: 3.6, kind: 'void' }], sand: [{ x: 26, z: -46, rx: 2.4, rz: 2.4 }],
    boosts: [{ x0: -2, x1: 2, z0: -9, z1: -5, dx: 0, dz: -1 }, { x0: 2, x1: 6, z0: -47, z1: -43, dx: 1, dz: 0 }],
    pipes: [{ x: -3.6, z: -46.5, tx: 25, tz: -22, dx: 0, dz: 1 }],
    walkers: [{ kind: 'asteroid', x: 11, z: -45, axis: 'z', amp: 3.9, speed: 1.4, r: 1.0 }, { kind: 'asteroid', x: 17, z: -45, axis: 'z', amp: 3.9, speed: 1.8, r: 0.9, phase: 2 }],
    sliders: [{ kind: 'forcefield', x: 25, z: -35, hx: 2.2, hz: 0.35, h: 1.4, axis: 'x', amp: 2.7, speed: 1.2 }],
    bumpers: [[-2.6, -34.5], [2.6, -34.5], [38, -6.5], [38, -11.5]], spinners: [{ x: 0, z: -16, len: 3.9, speed: 0.8, arms: 4 }],
    trees: [[-11, -6], [-14, -20], [12, -4], [13, -16], [10, -34], [-13, -38], [-10, -56], [8, -58], [24, -58], [38, -48], [44, -34], [38, -22], [50, -18], [30, 8], [44, 6]], treeKinds: ['crystal'],
    props: [{ kind: 'dome', x: 12, z: 8, r: 3.6, h: 4 }, { kind: 'rocket', x: 40, z: -40, r: 1.8, h: 11 }, { kind: 'dome', x: -14, z: -47, r: 3.6, h: 4 }], skyline: 'space',
  },
  {
    id: 'local', name: 'Local Train', blurb: 'Mind the gap. And the train.',
    sky: ['#ff9b54', '#ffe7b8'], ground: ['gravel', '#c9b79c'], hedge: '#8d5a3b', lane: ['#d9a441', '#6f93b8', '#d9a441', '#64ab7c'], wall: ['#1d1d28', '#ffd02e'], rim: '#8f8a86',
    lanes: [{ x0: -5, x1: 5, z0: -44, z1: 4 }, { x0: -5, x1: 24, z0: -54, z1: -44 }, { x0: 14, x1: 24, z0: -92, z1: -54 }, { x0: -4, x1: 24, z0: -102, z1: -92 }],
    cup: { x: 0, z: -97 }, bounds: { x0: -26, x1: 44, z0: -116, z1: 16 },
    roads: [{ axis: 'x', at: -13, half: 3, look: 'rails', lanes: [{ off: 0, dir: 1, speed: 24, period: 7, kinds: ['train'] }] }, { axis: 'x', at: -31, half: 3, look: 'rails', lanes: [{ off: 0, dir: -1, speed: 28, period: 6, kinds: ['train'] }] }, { axis: 'x', at: -78, half: 3, look: 'rails', lanes: [{ off: 0, dir: 1, speed: 22, period: 6.5, kinds: ['train', 'minecart'] }] }],
    ponds: [], sand: [{ x: -2.5, z: -51, rx: 2, rz: 2 }],
    boosts: [{ x0: 3, x1: 6, z0: -54, z1: -44, dx: 0, dz: 1, belt: true }, { x0: 9, x1: 12, z0: -54, z1: -44, dx: 0, dz: -1, belt: true }],
    sliders: [{ kind: 'crate', x: 0, z: -22, hx: 1.3, hz: 0.7, h: 1.2, axis: 'x', amp: 3.3, speed: 1.3 }, { kind: 'crate', x: 16, z: -49, hx: 0.7, hz: 1.3, h: 1.2, axis: 'z', amp: 3.3, speed: 1.0 }],
    crushers: [{ x: 16.5, z: -66, hx: 2.3, hz: 1.2, period: 3.2, phase: 0 }, { x: 21.5, z: -66, hx: 2.3, hz: 1.2, period: 3.2, phase: 1.6 }],
    pendulums: [{ x: 10, z: -97, axis: 'z', amp: 4.2, speed: 1.6, r: 1.1 }],
    bumpers: [[17, -86], [21, -86], [5, -94.4], [5, -99.6]], spinners: [],
    trees: [[-12, -4], [12, -4], [-15, -22], [14, -22], [28, -40], [-12, -42], [-9, -62], [4, -66], [32, -66], [33, -90], [-14, -88], [-12, -106], [12, -110], [30, -108]], treeKinds: ['round', 'palm'],
    props: [{ kind: 'signal', x: 7, z: -8.6, r: 0.4, h: 4 }, { kind: 'signal', x: -7, z: -26.6, r: 0.4, h: 4 }, { kind: 'signal', x: 12, z: -73.6, r: 0.4, h: 4 }, { kind: 'chai', x: 14, z: -40.4, yaw: 0, r: 1.9, h: 3.4 }, { kind: 'crates', x: -9, z: -52, r: 1.6, h: 2.6 }, { kind: 'crates', x: 9, z: -60, r: 1.6, h: 2.6 }], skyline: 'flats',
  },
  {
    id: 'gateway', name: 'Gateway of India', blurb: 'Putt through the arch, mind the pigeons', edge: 'seawall', sea: true, bump: 'coconut', spin: 'selfie',
    sky: ['#45b4ea', '#ffeccb'], ground: ['paving', '#dccbb0'], hedge: '#c9a36a', lane: ['#28b79a', '#ffb23e', '#28b79a', '#f7768e', '#8fd84c'], wall: ['#f3e2bd', '#d08a3c'], rim: '#b98a55',
    lanes: [{ x0: -5, x1: 5, z0: -34, z1: 4 }, { x0: -5, x1: 20, z0: -44, z1: -34 }, { x0: 10, x1: 20, z0: -74, z1: -44 }, { x0: -22, x1: 20, z0: -84, z1: -74 }, { x0: -22, x1: -12, z0: -106, z1: -84 }],
    cup: { x: -17, z: -101 }, bounds: { x0: -38, x1: 36, z0: -120, z1: 16 },
    roads: [{ axis: 'x', at: -11, half: 4, look: 'road', lanes: [{ off: -2, dir: 1, speed: 9, period: 5, kinds: ['victoria', 'taxi', 'victoria', 'doubledecker'] }, { off: 2, dir: -1, speed: 14, period: 4.6, kinds: ['taxi', 'taxi', 'rickshaw'] }] }, { axis: 'x', at: -56, half: 4, look: 'road', lanes: [{ off: -2, dir: 1, speed: 16, period: 5, kinds: ['taxi', 'doubledecker', 'car'] }, { off: 2, dir: -1, speed: 12, period: 4.8, kinds: ['victoria', 'taxi', 'taxi'] }] }],
    arches: [{ x: 0, z: -24, x0: -5, x1: 5, style: 'gateway' }],
    ponds: [{ x: 1, z: -75.6, rx: 3.4, rz: 2.6 }], sand: [{ x: -14, z: -88, rx: 2, rz: 1.8 }], spinners: [{ x: 15, z: -67, len: 3.9, speed: 1.1, arms: 2 }],
    walkers: [{ kind: 'pigeon', x: 8, z: -39, axis: 'z', amp: 3.9, speed: 1.5, r: 0.8 }, { kind: 'pigeon', x: -6, z: -79, axis: 'z', amp: 3.9, speed: 1.3, r: 0.8, phase: 1 }, { kind: 'pigeon', x: -11, z: -79, axis: 'z', amp: 3.9, speed: 1.8, r: 0.8, phase: 3 }],
    bumpers: [[-19.4, -93], [-14.6, -93], [15, -47.5]],
    trees: [[-12, -20], [-18, -27], [12, -20], [22, -22], [-14, -44], [-20, -52], [28, -34], [30, -68], [2, -62], [-8, -64], [-30, -70], [-30, -90], [-4, -92], [8, -96], [20, -92]], treeKinds: ['palm', 'palm', 'round'],
    props: [{ kind: 'grandhotel', x: -30, z: -40, yaw: 1.57, r: 0, h: 0 }, { kind: 'chai', x: -10, z: -48.5, yaw: 0, r: 1.9, h: 3.4 }, { kind: 'balloons', x: 9, z: -5, r: 0.3, h: 2 }, { kind: 'balloons', x: 24, z: -48, r: 0.3, h: 2 }, { kind: 'boats', x: 50, z: -30, r: 0, h: 0 }, { kind: 'boats', x: 52, z: -80, r: 0, h: 0 }, { kind: 'boats', x: -8, z: -134, yaw: 1.4, r: 0, h: 0 }], skyline: 'none',
  },
  {
    id: 'csmt', name: 'CSMT Rush Hour', blurb: 'Six metres of traffic, dabbawalas and turnstiles', edge: 'railing', bump: 'drum',
    sky: ['#5cb8ec', '#ffe2b0'], ground: ['paving', '#d8d2c6'], hedge: '#5b6b80', lane: ['#e8564f', '#f2b33d', '#3aa7c9', '#5cc06a'], wall: ['#ffffff', '#c23b36'], rim: '#8f8a86',
    lanes: [{ x0: -5, x1: 5, z0: -40, z1: 4 }, { x0: -32, x1: 5, z0: -50, z1: -40 }, { x0: -32, x1: -22, z0: -78, z1: -50 }, { x0: -32, x1: 2, z0: -88, z1: -78 }],
    cup: { x: -3, z: -83 }, bounds: { x0: -48, x1: 22, z0: -102, z1: 16 },
    roads: [{ axis: 'x', at: -17, half: 6, look: 'road', lanes: [{ off: -4.4, dir: 1, speed: 11, period: 6, kinds: ['doubledecker', 'taxi', 'rickshaw'] }, { off: -1.5, dir: 1, speed: 16, period: 5.4, kinds: ['taxi', 'scooter', 'car'] }, { off: 1.5, dir: -1, speed: 15, period: 5, kinds: ['taxi', 'taxi', 'scooter'] }, { off: 4.4, dir: -1, speed: 10, period: 6.4, kinds: ['doubledecker', 'taxi', 'handcart'] }] }, { axis: 'x', at: -62, half: 3, look: 'rails', lanes: [{ off: 0, dir: 1, speed: 24, period: 7, kinds: ['train'] }] }],
    ponds: [], sand: [], spinners: [{ x: 0, z: -33, len: 4.1, speed: 0.8, arms: 4 }],
    walkers: [{ kind: 'dabbawala', x: -9, z: -45, axis: 'z', amp: 3.9, speed: 1.3, r: 0.7 }, { kind: 'dabbawala', x: -14, z: -45, axis: 'z', amp: 3.9, speed: 1.7, r: 0.7, phase: 2 }, { kind: 'dabbawala', x: -19, z: -45, axis: 'z', amp: 3.9, speed: 1.4, r: 0.7, phase: 4 }],
    sliders: [{ kind: 'trolley', x: -27, z: -71, hx: 1.3, hz: 0.7, h: 1.2, axis: 'x', amp: 3.3, speed: 1.2 }], pendulums: [{ x: -15, z: -83, axis: 'z', amp: 4.2, speed: 1.6, r: 1.1, kind: 'clock' }],
    bumpers: [[-24.4, -55], [-29.6, -55], [-8, -80.4], [-8, -85.6]],
    trees: [[-12, -4], [12, -4], [-14, -30], [13, -30], [12, -48], [-10, -58], [-14, -70], [8, -72], [-42, -44], [-42, -80], [10, -92], [-20, -96]], treeKinds: ['round', 'palm'],
    props: [{ kind: 'csmt', x: -14, z: -122, yaw: 0, r: 0, h: 0 }, { kind: 'grandhotel', x: 44, z: -50, yaw: -1.57, r: 0, h: 0 }, { kind: 'chai', x: -12, z: -34.5, yaw: 0, r: 1.9, h: 3.4 }, { kind: 'signal', x: 8, z: -9.6, r: 0.4, h: 4 }, { kind: 'signal', x: -18, z: -57.6, r: 0.4, h: 4 }, { kind: 'lamp', x: 8, z: -25.6, r: 0.3, h: 5 }, { kind: 'lamp', x: -8, z: -9.6, r: 0.3, h: 5 }, { kind: 'lamp', x: -8, z: -73, r: 0.3, h: 5 }], skyline: 'flats',
  },
  {
    id: 'dhobi', name: 'Dhobi Ghat', blurb: 'Soapy tanks and laundry in your face', edge: 'wall', bump: 'drum',
    sky: ['#5fc0ef', '#eaf8ff'], ground: ['stone', '#cfc8bb'], hedge: '#b9b2a4', lane: ['#58b8d8', '#f0a34a', '#58b8d8', '#e2748f', '#79c95b'], wall: ['#e9e4da', '#4f8fb3'], rim: '#a39c8f',
    lanes: [{ x0: -5, x1: 5, z0: -30, z1: 4 }, { x0: -5, x1: 26, z0: -40, z1: -30 }, { x0: 16, x1: 26, z0: -62, z1: -40 }, { x0: -10, x1: 26, z0: -72, z1: -62 }, { x0: -10, x1: 0, z0: -98, z1: -72 }],
    cup: { x: -5, z: -93.5 }, bounds: { x0: -26, x1: 42, z0: -112, z1: 16 },
    roads: [{ axis: 'x', at: -80, half: 3, look: 'rails', lanes: [{ off: 0, dir: -1, speed: 25, period: 7, kinds: ['train'] }] }],
    ponds: [{ x: 9, z: -31.6, rx: 3, rz: 2.6, kind: 'soap' }, { x: 18, z: -51, rx: 5.4, rz: 2.7, kind: 'soap' }], ramps: [{ x0: 16, x1: 22, z0: -47.5, z1: -43, h: 1.2 }], sand: [],
    sliders: [{ kind: 'sheet', x: 0, z: -11, hx: 1.9, hz: 0.25, h: 2.3, axis: 'x', amp: 2.9, speed: 1.1 }, { kind: 'sheet', x: 0, z: -24, hx: 1.9, hz: 0.25, h: 2.3, axis: 'x', amp: 2.9, speed: 1.4, phase: 2 }, { kind: 'sheet', x: 12, z: -67, hx: 0.25, hz: 1.9, h: 2.3, axis: 'z', amp: 2.9, speed: 1.2 }, { kind: 'sheet', x: 7, z: -67, hx: 0.25, hz: 1.9, h: 2.3, axis: 'z', amp: 2.9, speed: 1.5, phase: 3 }],
    bumpers: [[-7.4, -87], [-2.6, -87], [16, -38]], spinners: [{ x: -4, z: -67, len: 3.8, speed: -1.0, arms: 2 }],
    trees: [[-13, -3], [-15, -22], [32, -26], [34, -58], [-18, -58], [12, -92], [-18, -96], [22, -100]], treeKinds: ['round'],
    props: [...[[-10, -8], [-10, -16], [11, -8], [11, -18], [6, -48], [6, -54], [-14, -40], [33, -44], [10, -80.6 - 6], [-16, -78 - 8]].map(([x, z], i) => ({ kind: 'laundry', x, z, yaw: i % 2 ? 0.12 : -0.08, r: 0, h: 0 })), { kind: 'tank', x: -11, z: -30, r: 1.9, h: 1.1 }, { kind: 'tank', x: 9, z: -58, r: 1.9, h: 1.1 }, { kind: 'tank', x: 31, z: -34, r: 1.9, h: 1.1 }, { kind: 'chawl', x: -36, z: -30, yaw: 1.57, r: 0, h: 0 }, { kind: 'chawl', x: 52, z: -44, yaw: -1.57, r: 0, h: 0 }, { kind: 'chawl', x: 8, z: -124, yaw: 0, r: 0, h: 0 }], skyline: 'flats',
  },
  {
    id: 'sealink', name: 'Sea Link', blurb: 'No railings. Punch them into the sea', edge: 'none', sea: true, deep: true,
    sky: ['#ff8f6b', '#ffe3a8'], ground: ['plain', '#c8ccd4'], hedge: '#c8ccd4', lane: ['#3f8fd6', '#ffb24d', '#3fc0a0'], wall: ['#ffffff', '#ff5a4f'], rim: '#9aa2b0',
    lanes: [{ x0: -5, x1: 5, z0: -58, z1: 4 }, { x0: -5, x1: 30, z0: -68, z1: -58 }, { x0: 20, x1: 30, z0: -112, z1: -68 }],
    cup: { x: 25, z: -107 }, bounds: { x0: -24, x1: 50, z0: -130, z1: 20 },
    roads: [{ axis: 'x', at: -33, half: 4, look: 'road', lanes: [{ off: -2, dir: 1, speed: 20, period: 4.6, kinds: ['car', 'taxi', 'bus', 'car'] }, { off: 2, dir: -1, speed: 23, period: 5, kinds: ['car', 'car', 'van'] }] }, { axis: 'x', at: -86, half: 4, look: 'road', lanes: [{ off: -2, dir: 1, speed: 22, period: 5, kinds: ['car', 'scooter', 'taxi'] }, { off: 2, dir: -1, speed: 17, period: 4.6, kinds: ['bus', 'car', 'mixer'] }] }],
    humps: [{ z: -13, half: 5, h: 0.7, x0: -5, x1: 5 }], ponds: [], sand: [], boosts: [{ x0: 9, x1: 13, z0: -65, z1: -61, dx: 1, dz: 0 }],
    walkers: [{ kind: 'gull', x: 5.5, z: -63, axis: 'z', amp: 3.9, speed: 1.4, r: 0.8 }, { kind: 'gull', x: 17, z: -63, axis: 'z', amp: 3.9, speed: 1.8, r: 0.8, phase: 2 }],
    pendulums: [{ x: 25, z: -98, axis: 'x', amp: 4.3, speed: 1.7, r: 1.1 }], bumpers: [[22.6, -75], [27.4, -75], [-2.4, -51.5], [2.4, -51.5]], spinners: [{ x: 0, z: -45, len: 3.9, speed: 1.1, arms: 2 }],
    trees: [], treeKinds: ['palm'],
    props: [{ kind: 'pylon', x: 0, z: -24, yaw: 0, r: 0, h: 0 }, { kind: 'pylon', x: 25, z: -92, yaw: 0, r: 0, h: 0 }, { kind: 'boats', x: -40, z: -20, r: 0, h: 0 }, { kind: 'boats', x: -34, z: -84, yaw: 1, r: 0, h: 0 }, { kind: 'boats', x: 62, z: -40, yaw: 2, r: 0, h: 0 }], skyline: 'coast',
  },
  {
    id: 'gully', name: 'Monsoon Gully', blurb: 'Rain, puddles, cricket and a cow', edge: 'barricade', bump: 'drum', spin: 'bat', rain: true,
    sky: ['#6f8fae', '#c9d6dd'], ground: ['paving', '#a9a7a3'], hedge: '#f2b632', lane: ['#38a889', '#d98a3a', '#4a94c4', '#c2607f', '#7cbf4f'], wall: ['#ffd02e', '#3b7fc4'], rim: '#7d7a76',
    lanes: [{ x0: -5, x1: 5, z0: -36, z1: 4 }, { x0: -28, x1: 5, z0: -46, z1: -36 }, { x0: -28, x1: -18, z0: -70, z1: -46 }, { x0: -28, x1: 12, z0: -80, z1: -70 }, { x0: 2, x1: 12, z0: -102, z1: -80 }],
    cup: { x: 7, z: -97.5 }, bounds: { x0: -44, x1: 28, z0: -116, z1: 16 },
    roads: [{ axis: 'x', at: -13, half: 3, look: 'wetroad', lanes: [{ off: -1.4, dir: 1, speed: 12, period: 3.4, kinds: ['scooter', 'rickshaw', 'scooter'] }, { off: 1.4, dir: -1, speed: 10, period: 4, kinds: ['rickshaw', 'scooter', 'handcart'] }] }, { axis: 'x', at: -59, half: 4, look: 'wetroad', lanes: [{ off: -2, dir: 1, speed: 11, period: 5.4, kinds: ['mixer', 'rickshaw', 'taxi'] }, { off: 2, dir: -1, speed: 4, period: 9, kinds: ['cow', 'cow', 'handcart'] }] }],
    ponds: [{ x: -3.6, z: -27, rx: 3, rz: 2.4, kind: 'mud' }, { x: -8, z: -78.6, rx: 3.2, rz: 2.6, kind: 'mud' }], sand: [], spinners: [{ x: -10, z: -41, len: 4.1, speed: 1.2, arms: 2 }],
    crushers: [{ x: -25.5, z: -51, hx: 2.3, hz: 1.2, period: 3.4, phase: 0 }, { x: -20.5, z: -51, hx: 2.3, hz: 1.2, period: 3.4, phase: 1.7 }],
    walkers: [{ kind: 'cow', x: -17, z: -75, axis: 'z', amp: 3.4, speed: 0.8, r: 1.1 }, { kind: 'cow', x: 0, z: -75, axis: 'z', amp: 3.4, speed: 0.9, r: 1.1, phase: 2 }],
    sliders: [{ kind: 'barricade', x: 7, z: -89, hx: 1.6, hz: 0.35, h: 1.4, axis: 'x', amp: 3, speed: 1.3 }], bumpers: [[4.6, -93.4], [9.4, -93.4], [-23, -40]],
    trees: [[-11, -5], [12, -24], [-12, -30], [14, -44], [-10, -58], [-36, -62], [-2, -90], [20, -74], [18, -104]], treeKinds: ['round'],
    props: [{ kind: 'chawl', x: 26, z: -24, yaw: -1.57, r: 0, h: 0 }, { kind: 'chawl', x: -32, z: -24, yaw: 1.57, r: 0, h: 0 }, { kind: 'chawl', x: 2, z: -60, yaw: 0, r: 0, h: 0, s: 0.62 }, { kind: 'chawl', x: -54, z: -66, yaw: 1.57, r: 0, h: 0 }, { kind: 'chawl', x: 40, z: -86, yaw: -1.57, r: 0, h: 0 }, { kind: 'chawl', x: -20, z: -128, yaw: 0, r: 0, h: 0 }, { kind: 'laundry', x: -11, z: -20, yaw: 0, r: 0, h: 0 }, { kind: 'laundry', x: -12, z: -88, yaw: 0.1, r: 0, h: 0 }, { kind: 'stumps', x: -9.5, z: -5, r: 0.4, h: 1.2 }, { kind: 'chai', x: 12, z: -31, yaw: 0, r: 1.9, h: 3.4 }], skyline: 'flats',
  },
];
MAPS.forEach(m => { m.props = m.props.filter(p => !p.skip); });

// The lists above were drawn for a course 10 metres wide. Everything is spread out by GROW, so six people fit side by side.
// Lane edges are rounded the same way everywhere, which keeps neighbouring lanes joined.
export const GROW = 1.3;
// Par: what a steady round takes, measured from many AI rounds.
const PAR = { marine: 10, suburb: 9, beach: 9, fort: 9, moon: 12, local: 10, gateway: 12, csmt: 7, dhobi: 10, sealink: 8, gully: 12 };
MAPS.forEach(m => { m.par = PAR[m.id]; });
{
  const R = v => Math.sign(v) * Math.round(Math.abs(v) * GROW + 1e-6), G = (o, ...ks) => { for (const k of ks) if (o[k] !== undefined) o[k] *= GROW; }, L = o => { for (const k of ['x0', 'x1', 'z0', 'z1']) if (o[k] !== undefined) o[k] = R(o[k]); };
  for (const m of MAPS) {
    m.lanes.forEach(L); L(m.bounds); G(m.cup, 'x', 'z'); (m.roads || []).forEach(r => { r.at = R(r.at); });
    for (const k of ['ponds', 'sand']) (m[k] || []).forEach(o => G(o, 'x', 'z', 'rx', 'rz'));
    for (const k of ['windmills', 'arches']) (m[k] || []).forEach(o => { G(o, 'x', 'z'); L(o); });
    (m.humps || []).forEach(o => { G(o, 'z', 'half', 'h'); L(o); }); (m.ramps || []).forEach(o => G(o, 'x0', 'x1', 'z0', 'z1', 'h')); (m.boosts || []).forEach(o => G(o, 'x0', 'x1', 'z0', 'z1'));
    (m.pipes || []).forEach(o => G(o, 'x', 'z', 'tx', 'tz')); (m.spinners || []).forEach(o => G(o, 'x', 'z', 'len')); (m.props || []).forEach(o => G(o, 'x', 'z'));
    for (const k of ['walkers', 'pendulums', 'sliders', 'crushers']) (m[k] || []).forEach(o => G(o, 'x', 'z', 'amp', ...(k === 'crushers' || o.kind === 'sheet' || o.kind === 'barricade' || o.kind === 'forcefield' ? ['hx', 'hz'] : [])));
    for (const k of ['trees', 'bumpers']) m[k] = (m[k] || []).map(([x, z]) => [x * GROW, z * GROW]);
  }
}
