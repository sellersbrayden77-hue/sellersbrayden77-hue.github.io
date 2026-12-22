/* THE COLONY - a giant ant nest carved out of solid dirt.
   Tunnels and chambers are smooth shapes blended into one 3D grid. The same grid makes
   the dirt you see and the dirt you bump into, so your hands always touch what you see. */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), UP = V(0, 1, 0);

  /* ================= the layouts: change these to change the maps ================= */
  // rooms: name: [x, y, z, radius, height, color group]     tunnels: [from, to, radius, bend x y z, color group]
  // columns: [room, x and z from the middle, radius]        shelves: [room, angle, height above the floor]
  // colors: [wall, wall 2, floor, light, air] for each color group
  window.MAPS = {
    colony: {
      name: 'The Ant Colony', step: 'dirt', holes: 0,
      colors: [['#a9764c', '#8f6340', '#c39768', '#ffdca0', '#3a2a20'], ['#b9775a', '#9c6046', '#d29c74', '#ffc896', '#40281f'], ['#5f8f6a', '#4d7758', '#7fab7a', '#b8ffd0', '#1f3a2e'], ['#b97c86', '#9c6670', '#d3a0a2', '#ffc0c8', '#40262c'], ['#7d68aa', '#65528c', '#a68fcc', '#e0c8ff', '#2c2342']],
      rooms: { gate: [0, 2.0, -7, 3.1, 2.9, 0], hall: [0, -4, -25, 8, 4.6, 0], west: [-17, -7, -31, 7, 4.2, 0], east: [16, -8, -33, 7.5, 4.4, 0], pantry: [-2, -14, -46, 11, 6.4, 1], cellar: [-23, -16, -50, 7.5, 4.6, 1], fungus: [19, -21, -56, 11.5, 7.4, 2], sprout: [27, -14, -41, 6.5, 4.5, 2], nursery: [-6, -28, -68, 11, 6.6, 3], cradle: [-25, -25, -70, 8, 5, 3], throne: [13, -38, -79, 13.5, 9, 4], lookout: [-31, -5, -45, 6.2, 4.2, 0], loft: [3, -8, -64, 8, 4.8, 1], honey: [31, -28, -74, 8, 5.4, 4] },
      tunnels: [['gate', 'hall', 3.1, [0, 1, 0], 0], ['hall', 'west', 3.0, [-2, 2, 3], 0], ['hall', 'east', 3.0, [3, 2, 3], 0], ['west', 'east', 2.7, [0, -3.5, -5], 0], ['west', 'pantry', 3.0, [6, -2.6, 2], 1], ['pantry', 'cellar', 2.9, [0, 0, 6], 1], ['cellar', 'pantry', 2.6, [2, -1, -6], 1], ['pantry', 'fungus', 3.0, [0, 2, -4], 2], ['fungus', 'sprout', 2.9, [5, -1, -2], 2], ['sprout', 'east', 2.9, [1, -1, 4], 2], ['sprout', 'fungus', 2.7, [-5, -1, 3], 2], ['cellar', 'cradle', 2.9, [-5, 0, 0], 3], ['fungus', 'nursery', 3.0, [2, 0, -4], 3], ['nursery', 'cradle', 2.8, [0, 0, -7], 3], ['cradle', 'nursery', 2.7, [0, -1, 7], 3], ['nursery', 'throne', 3.1, [-3, 0, -6], 4], ['fungus', 'throne', 3.1, [8, -3.4, 0], 4], ['west', 'lookout', 2.9, [-2, 1, 0], 0], ['lookout', 'cellar', 2.9, [-4, 0, 2], 1], ['east', 'loft', 2.9, [2, 1.5, 0], 1], ['loft', 'cradle', 2.9, [-2, 1, -3], 3], ['fungus', 'honey', 2.9, [3, 1, 2], 4], ['honey', 'throne', 3.0, [2, -1, -5], 4]],
      columns: [['pantry', 3.5, 2, 1.2], ['pantry', -4.4, -3.8, 1.0], ['fungus', -4.8, 1.2, 1.1], ['nursery', 4.2, -2.6, 1.2], ['nursery', -3.8, 3.8, 1], ['throne', 7, -4, 1.5], ['throne', -6, -2, 1.3], ['hall', 3.6, -1.7, .8]],
      shelves: [['hall', 2.2, 2.0], ['west', 3.6, 1.7], ['east', 1.2, 2.2], ['pantry', 1.9, 2.6], ['pantry', 4.6, 3.6], ['cellar', 3.4, 2.0], ['fungus', .6, 3.0], ['fungus', 2.6, 4.4], ['sprout', 1.4, 2.2], ['nursery', 2.4, 3.0], ['nursery', 5.3, 3.8], ['cradle', 3.7, 2.3], ['throne', .9, 3.4], ['throne', 2.9, 5.2], ['throne', 4.7, 4.2], ['lookout', 3.9, 2.0], ['loft', 3.2, 2.4], ['loft', .4, 2.0], ['honey', 1.5, 2.8]]
    },
    cheese: {
      name: 'Big Cheese Disco', step: 'squish', holes: 260,
      colors: [['#e6c164', '#ddb152', '#edd081', '#ede2b8', '#4a3a24'], ['#df9f58', '#d28e49', '#edb574', '#edd0a6', '#453020'], ['#a4c199', '#8cae8b', '#bed3ab', '#d0edd6', '#2a4038'], ['#e2c77f', '#d8b868', '#e4d19a', '#c3a3ed', '#342145', .55], ['#e17a64', '#ce6856', '#ed9a7e', '#edbeac', '#402422']],
      rooms: { gate: [0, 2.0, -7, 3.1, 2.9, 0], disco: [0, -11, -43, 15.5, 9.5, 3], crust: [-23, -6, -27, 7.5, 4.6, 1], mold: [23, -9, -29, 8, 5, 2], attic: [1, -7, -75, 9, 5.4, 0], dip: [-21, -25, -62, 10.5, 6.6, 4], cracker: [22, -23, -62, 10, 6.4, 1], cellar: [0, -36, -78, 12.5, 7.6, 0], rind: [-32, -13, -46, 6.8, 4.4, 1], blue: [32, -15, -48, 7, 4.6, 2], fridge: [0, -31, -50, 8, 4.8, 3] },
      tunnels: [['gate', 'disco', 3.3, [0, 0, 0], 0], ['gate', 'crust', 3.0, [-2, 0, 1], 0], ['gate', 'mold', 3.0, [2, 0, 1], 0], ['crust', 'disco', 3.0, [0, 0, -3], 0], ['mold', 'disco', 3.0, [0, 0, -3], 0], ['disco', 'dip', 3.1, [-2, 0, 2], 1], ['disco', 'cracker', 3.1, [2, 0, 2], 1], ['disco', 'attic', 3.0, [6, 0, 0], 0], ['crust', 'dip', 2.9, [-4, 0, 0], 1], ['mold', 'cracker', 2.9, [4, 0, 0], 2], ['dip', 'cellar', 3.1, [-2, 0, -3], 4], ['cracker', 'cellar', 3.1, [2, 0, -3], 1], ['attic', 'cracker', 2.9, [13, 0, -2], 0], ['attic', 'dip', 2.9, [-10, 0, -4], 0], ['crust', 'rind', 2.9, [-3, 0, 2], 1], ['rind', 'dip', 2.9, [-4, 0, 0], 4], ['mold', 'blue', 2.9, [3, 0, 2], 2], ['blue', 'cracker', 2.9, [4, 0, 0], 2], ['fridge', 'cellar', 3.0, [0, 0, 0], 3], ['dip', 'fridge', 2.9, [0, -1, -7], 4], ['cracker', 'fridge', 2.9, [0, -1, -7], 1]],
      columns: [['disco', 10, -5.5, 1.3], ['disco', -10, -5.5, 1.3], ['cellar', 5, 2, 1.3], ['cellar', -5, -2.5, 1.3], ['cracker', -3, 3, 1]],
      shelves: [['disco', .75, 3.4], ['disco', 5.5, 3.4], ['disco', 1.75, 5.4], ['disco', 4.5, 5.4], ['crust', 4.4, 2], ['mold', 1.2, 2.4], ['attic', 2.6, 2.4], ['attic', 3.9, 3.0], ['dip', 4.3, 3], ['dip', 5.4, 4], ['cracker', 1.2, 3], ['cracker', 2.2, 4], ['cellar', 2.5, 3.6], ['cellar', 4.0, 4.6], ['rind', 4.6, 2.2], ['blue', 1.6, 2.2], ['fridge', 0, 2.6]]
    }
  };
  // the lists above are a small sketch. This makes the real, giant caves out of them
  const GROW = { wide: 1.9, deep: 1.3, room: 1.45, tube: 1.16 }, far = (x, z) => [x * GROW.wide, -7 + (z + 7) * GROW.wide];
  for (const k of ['colony', 'cheese']) { const m = MAPS[k];
    for (const n in m.rooms) { if (n === 'gate') continue; const r = m.rooms[n], [x, z] = far(r[0], r[2]); m.rooms[n] = [x, 2 + (r[1] - 2) * GROW.deep, z, r[3] * GROW.room, r[4] * GROW.deep, r[5]]; }
    m.tunnels.forEach(t => { if (t[0] !== 'gate') t[2] *= GROW.tube; t[3] = [t[3][0] * GROW.wide, t[3][1] * GROW.deep, t[3][2] * GROW.wide]; });
    m.columns.forEach(c => { c[1] *= GROW.room; c[2] *= GROW.room; c[3] *= 1.4; }); m.shelves.forEach(s => { s[2] *= GROW.deep; }); m.holes = Math.round(m.holes * 2.2);
  }
  const floorOf = (r) => r[1] - r[4] * .62;

  // the same as Math.hypot, but many times faster
  const hypot = (a, b, c) => c === undefined ? Math.sqrt(a * a + b * b) : Math.sqrt(a * a + b * b + c * c), breathe = () => new Promise(r => setTimeout(r));
  /* ================= carving ================= */
  const H = .7, OX = -74, OY = -68, OZ = -170, NX = 212, NY = 114, NZ = 234, idx = (i, j, k) => i + NX * (j + NY * k);
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
  async function carve(map) {
    const ROOMS = map.rooms, TUNNELS = map.tunnels, COLUMNS = map.columns, SHELVES = map.shelves;
    const air = new Float32Array(NX * NY * NZ).fill(7), zone = new Uint8Array(NX * NY * NZ), paths = [];
    const splat = (x0, y0, z0, x1, y1, z1, fn) => { for (let k = Math.max(0, Math.floor((z0 - OZ) / H)); k <= Math.min(NZ - 1, Math.ceil((z1 - OZ) / H)); k++) for (let j = Math.max(0, Math.floor((y0 - OY) / H)); j <= Math.min(NY - 1, Math.ceil((y1 - OY) / H)); j++) for (let i = Math.max(0, Math.floor((x0 - OX) / H)); i <= Math.min(NX - 1, Math.ceil((x1 - OX) / H)); i++) fn(idx(i, j, k), OX + i * H, OY + j * H, OZ + k * H); };
    const near = new Float32Array(air.length).fill(99);
    for (const key in ROOMS) {
      const r = ROOMS[key], [cx, cy, cz, R, h, zn] = r, fl = floorOf(r), m = 3.5; if (key === 'gate') continue;
      splat(cx - R - m, cy - h - m, cz - R - m, cx + R + m, cy + h + m, cz + R + m, (n, x, y, z) => { const a = (x - cx) / R, b = (y - cy) / h, c = (z - cz) / R, k0 = hypot(a, b, c), k1 = hypot(a / R, b / h, c / R), d = smax(k0 < 1e-4 ? -h : k0 * (k0 - 1) / k1, fl - y, .9); if (d < near[n]) { near[n] = d; zone[n] = zn; } air[n] = smin(air[n], d, 1.6); });
    }
    await breathe(); TUNNELS.forEach(([from, to, R, bend, zn], e) => {
      const A = ROOMS[from], B = ROOMS[to], gate = from === 'gate', a = gate ? V(0, .9, -14) : V(A[0], floorOf(A) + 2.1, A[2]), b = V(B[0], floorOf(B) + 2.1, B[2]), mid = a.clone().add(b).multiplyScalar(.5).add(V(...bend).multiplyScalar(1.6)), pts = [], N = Math.max(gate ? 12 : 14, Math.ceil((a.distanceTo(mid) + mid.distanceTo(b)) / 2.5));
      for (let i = 0; i <= N; i++) { const t = i / N; pts.push(a.clone().multiplyScalar((1 - t) * (1 - t)).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(b, t * t)); } if (gate) pts.unshift(V(0, 2, -3), V(0, 2, -7), V(0, 1.7, -10.5)); paths.push({ e, from, to, zone: zn, lock: 0, pts, R });
    });
    // dirt ramps up to the tunnels that start high on a wall
    for (const q of paths) for (const key of [q.from, q.to]) { const r = ROOMS[key], fl = floorOf(r); if (key === 'gate') continue; const pts = key === q.from ? q.pts : q.pts.slice().reverse();
      for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], n = pts[i + 1], dx = n.x - p.x, dy = n.y - p.y, dz = n.z - p.z, l2 = dx * dx + dz * dz || 1e-6, low = Math.min(p.y, n.y) - q.R * .74; if (Math.max(p.y, n.y) - q.R * .74 < fl + .35) continue; if (hypot(p.x - r[0], p.z - r[2]) > r[3] + 1) break; const w = 2.0, m = w + (low - fl) * .45 + 2.5;
        splat(Math.min(p.x, n.x) - m, fl - 1.5, Math.min(p.z, n.z) - m, Math.max(p.x, n.x) + m, Math.max(p.y, n.y) + 1, Math.max(p.z, n.z) + m, (c, x, y, z) => { const t = clamp(((x - p.x) * dx + (z - p.z) * dz) / l2, 0, 1), top = p.y + dy * t - q.R * .74, s = smax(hypot(x - p.x - dx * t, z - p.z - dz * t) - w - Math.max(0, top - y) * .45, y - top, .6); air[c] = smax(air[c], -s, .6); }); } }
    for (const { e, zone: zn, pts, R } of paths) { await breathe(); const lo = V(), hi = V();
      for (let i = 0; i + 1 < pts.length; i++) { const p = pts[i], q = pts[i + 1], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l2 = dx * dx + dy * dy + dz * dz, m = R + 2.6; lo.copy(p).min(q); hi.copy(p).max(q); const rad = R * (1 + .10 * Math.sin(i * 1.7 + e)); splat(lo.x - m, lo.y - m, lo.z - m, hi.x + m, hi.y + m, hi.z + m, (n, x, y, z) => { const t = clamp(((x - p.x) * dx + (y - p.y) * dy + (z - p.z) * dz) / l2, 0, 1), ay = p.y + dy * t, d = smax(hypot(x - p.x - dx * t, y - ay, z - p.z - dz * t) - rad, ay - rad * .74 - y, .8); if (d < near[n]) { near[n] = d; zone[n] = zn; } air[n] = smin(air[n], d, .9); }); }
    }
    // pillars and shelves stay out of the walkways
    await breathe();
    const lane = (x, y, z, gap, tall) => paths.some(q => q.pts.some((p, i) => { const n = q.pts[i + 1] || p; for (const t of [0, .5]) { const a = p.x + (n.x - p.x) * t - x, b = p.y + (n.y - p.y) * t - y, c = p.z + (n.z - p.z) * t - z; if (hypot(a, c) < gap && Math.abs(b) < tall) return true; } return false; }));
    for (const [key, x, z, R] of COLUMNS) { const r = ROOMS[key], cx = r[0] + x, cz = r[2] + z, m = R * 2.2 + 2; if (lane(cx, floorOf(r) + 2, cz, R + 2, 4)) continue; splat(cx - m, r[1] - r[4] - 1, cz - m, cx + m, r[1] + r[4] + 1, cz + m, (n, px, y, pz) => { const u = (y - r[1]) / r[4]; air[n] = smax(air[n], R * (1 + u * u * .85) - hypot(px - cx, pz - cz), 1.1); }); }
    const shelves = SHELVES.map(([key, a0, up]) => { let a = a0; for (let k = 0; k < 24; k++) { const r = ROOMS[key], q = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .26; if (!lane(r[0] + Math.sin(q) * r[3] * .8, floorOf(r) + up, r[2] + Math.cos(q) * r[3] * .8, r[3] * .30 + 2.9, 4.5)) { a = q; break; } } const r = ROOMS[key], y = floorOf(r) + up, k = Math.sqrt(Math.max(.2, 1 - Math.pow((y - r[1]) / r[4], 2))), d = r[3] * k - .5, c = V(r[0] + Math.sin(a) * d, y - .55, r[2] + Math.cos(a) * d), R = r[3] * .30 + .7, m = R + 2; splat(c.x - m, c.y - 2.4, c.z - m, c.x + m, c.y + 2.4, c.z + m, (n, x, py, z) => { const s = smax(hypot(x - c.x, (py - c.y) * 1.5, z - c.z) - R, py - y, .35); air[n] = smax(air[n], -s, .5); }); return { key, zone: r[5], top: V(r[0] + Math.sin(a) * (d - R * .35), y, r[2] + Math.cos(a) * (d - R * .35)) }; });
    // round holes in the walls, for cheese
    let seed = 9; const rn = () => (seed = seed * 16807 % 2147483647) / 2147483647, lanes = [].concat(...paths.map(q => q.pts.map(p => [p, q.R]))).concat(...Object.keys(ROOMS).filter(k => k !== 'gate').map(k => Array.from({ length: 5 }, () => [V(ROOMS[k][0], ROOMS[k][1], ROOMS[k][2]), ROOMS[k][3]])));
    const bites = []; for (let i = 0; i < map.holes; i++) { const [p, R] = lanes[Math.floor(rn() * lanes.length)], a = rn() * 6.283, up = rn() * 1.5 - .15, d = V(Math.cos(a) * Math.cos(up), Math.sin(up), Math.sin(a) * Math.cos(up)); if (p.z > -12) continue; const q = p.clone(); let ok = false; for (let k = 0; k < 40; k++) { q.addScaledVector(d, .5); const i3 = [(q.x - OX) / H, (q.y - OY) / H, (q.z - OZ) / H].map(Math.round); if (i3[0] < 4 || i3[1] < 4 || i3[2] < 4 || i3[0] > NX - 5 || i3[1] > NY - 5 || i3[2] > NZ - 5) break; if (air[idx(...i3)] > .1) { ok = true; break; } } if (ok) bites.push([q, .7 + rn() * rn() * 1.7]); }
    for (const [c, R] of bites) splat(c.x - R - 1.5, c.y - R - 1.5, c.z - R - 1.5, c.x + R + 1.5, c.y + R + 1.5, c.z + R + 1.5, (n, x, y, z) => { air[n] = smin(air[n], hypot(x - c.x, y - c.y, z - c.z) - R, .25); });
    // bumps so nothing is perfectly smooth
    await breathe();
    const rough = map.holes ? .4 : 1;
    const h3 = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }, noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (t) => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), L = (p, q, t) => p + (q - p) * t; return L(L(L(h3(i, j, k), h3(i + 1, j, k), a), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), a), b), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), a), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), a), b), c); };
    for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const n = idx(i, j, k), a = air[n]; if (a > -2.2 && a < 3) { const x = OX + i * H, y = OY + j * H, z = OZ + k * H; air[n] = a + ((noise(x * .42, y * .42, z * .42) - .5) * .75 + (noise(x * 1.1, y * 1.1, z * 1.1) - .5) * .26) * rough; } }
    return { air, zone, paths, shelves };
  }

  /* ================= turning the grid into triangles ================= */
  async function skin(C, map, scene, sample, mat) {
    const { air, zone } = C, S = (i, j, k) => Math.max(OZ + k * H + 10, -air[idx(i, j, k)]), vert = new Int32Array(air.length).fill(-1), P = [], chunks = {}, rnd = (() => { let s = 5; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
    const E = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
    // first a quick yes or no for every spot (is this dirt?), because almost all of them have nothing to draw
    const J1 = NX, K1 = NX * NY, dirt = new Uint8Array(air.length); for (let k = 0, o = 0; k < NZ; k++) { const front = OZ + k * H + 10 < 0; if (!front) { o += K1; continue; } for (const e = o + K1; o < e; o++) dirt[o] = air[o] > 0 ? 1 : 0; } await breathe();
    for (let k = 0; k < NZ - 1; k++) for (let j = 0; j < NY - 1; j++) for (let i = 0, o = idx(0, j, k); i < NX - 1; i++, o++) {
      const m8 = dirt[o] + dirt[o + 1] + dirt[o + J1] + dirt[o + J1 + 1] + dirt[o + K1] + dirt[o + K1 + 1] + dirt[o + K1 + J1] + dirt[o + K1 + J1 + 1]; if (m8 === 0 || m8 === 8) continue;
      let x = 0, y = 0, z = 0, n = 0; for (const e of E) { const a = S(i + e[0], j + e[1], k + e[2]), q = S(i + e[3], j + e[4], k + e[5]); if (a < 0 === q < 0) continue; const t = a / (a - q); x += e[0] + (e[3] - e[0]) * t; y += e[1] + (e[4] - e[1]) * t; z += e[2] + (e[5] - e[2]) * t; n++; }
      vert[idx(i, j, k)] = P.length / 3; P.push(OX + (i + x / n) * H, OY + (j + y / n) * H, OZ + (k + z / n) * H);
    }
    // every point gets a smooth direction, a blended color and a little shade where the walls close in
    await breathe(); const N = 18, total = P.length / 3, nor = new Float32Array(P.length), col = new Float32Array(P.length), pal = map.colors.map(c => c.slice(0, 3).map(h => new THREE.Color(h))), p = V(), n = V(), q = V(), A = new THREE.Color();
    for (let v = 0; v < total; v++) {
      p.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); sample(p, n); nor[v * 3] = n.x; nor[v * 3 + 1] = n.y; nor[v * 3 + 2] = n.z;
      const zi = clamp(Math.round((p.x + (rnd() - .5) * 3.4 - OX) / H), 0, NX - 1), zj = clamp(Math.round((p.y + (rnd() - .5) * 3.4 - OY) / H), 0, NY - 1), zk = clamp(Math.round((p.z + (rnd() - .5) * 3.4 - OZ) / H), 0, NZ - 1), c = pal[zone[idx(zi, zj, zk)]];
      q.copy(p).addScaledVector(n, .9); const near = clamp(sample(q, null) / .9, 0, 1); q.copy(p).addScaledVector(n, 2.4); const far = clamp(sample(q, null) / 2.4, 0, 1), shade = .52 + .26 * near + .26 * far;
      A.copy(c[0]).lerp(c[1], rnd()).lerp(c[2], clamp((n.y - .45) * 2.4, 0, 1)).multiplyScalar(shade); col[v * 3] = A.r; col[v * 3 + 1] = A.g; col[v * 3 + 2] = A.b;
    }
    const quad = (a, b, c, d, flip, i, j, k) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) { const t = b; b = d; d = t; } const key = Math.floor(i / N) + '_' + Math.floor(j / N) + '_' + Math.floor(k / N), G = chunks[key] || (chunks[key] = { m: new Map(), ix: [] }), at = (v) => { let o = G.m.get(v); if (o === undefined) { o = G.m.size; G.m.set(v, o); } return o; }; const w = [at(a), at(b), at(c), at(d)]; G.ix.push(w[0], w[2], w[1], w[0], w[3], w[2]); };
    await breathe(); for (let k = 1; k < NZ - 1; k++) for (let j = 1; j < NY - 1; j++) for (let i = 1, o = idx(1, j, k); i < NX - 1; i++, o++) { const s = dirt[o] === 1, X = dirt[o + 1] !== dirt[o], Y = dirt[o + J1] !== dirt[o], Z = dirt[o + K1] !== dirt[o]; if (!X && !Y && !Z) continue; const v = (a, b, c) => vert[idx(a, b, c)]; if (X) quad(v(i, j, k), v(i, j - 1, k), v(i, j - 1, k - 1), v(i, j, k - 1), s, i, j, k); if (Y) quad(v(i, j, k), v(i, j, k - 1), v(i - 1, j, k - 1), v(i - 1, j, k), s, i, j, k); if (Z) quad(v(i, j, k), v(i - 1, j, k), v(i - 1, j - 1, k), v(i, j - 1, k), s, i, j, k); }
    await breathe(); let tris = 0, good = 0, bad = 0; const pieces = []; const e1 = V(), e2 = V();
    for (const key in chunks) { const G = chunks[key], m = G.m.size, a = new Float32Array(m * 3), b = new Float32Array(m * 3), c = new Float32Array(m * 3); for (const [v, o] of G.m) for (let x = 0; x < 3; x++) { a[o * 3 + x] = P[v * 3 + x]; b[o * 3 + x] = nor[v * 3 + x]; c[o * 3 + x] = col[v * 3 + x]; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('normal', new THREE.BufferAttribute(b, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(G.ix); g.computeBoundingSphere(); const mid = g.boundingSphere.center.clone(), piece = new THREE.Mesh(g, mat); piece.userData = { mid, R: g.boundingSphere.radius }; pieces.push(piece); scene.add(piece); tris += G.ix.length / 3;
      const [i0, i1, i2] = G.ix; e1.set(a[i1 * 3] - a[i0 * 3], a[i1 * 3 + 1] - a[i0 * 3 + 1], a[i1 * 3 + 2] - a[i0 * 3 + 2]); e2.set(a[i2 * 3] - a[i0 * 3], a[i2 * 3 + 1] - a[i0 * 3 + 1], a[i2 * 3 + 2] - a[i0 * 3 + 2]); e1.cross(e2).dot(V(b[i0 * 3], b[i0 * 3 + 1], b[i0 * 3 + 2])) > 0 ? good++ : bad++; }
    for (const m of pieces) { m.geometry.translate(-m.userData.mid.x, -m.userData.mid.y, -m.userData.mid.z); m.position.copy(m.userData.mid); m.updateMatrix(); m.matrixAutoUpdate = false; } return { tris, good, bad, pieces };
  }

  /* ================= a dirt picture and a cheese picture, wrapped on from three sides ================= */
  function skinMaterial(kind) {
    const c = document.createElement('canvas'), Z = 512; c.width = c.height = Z; const x = c.getContext('2d'); let s = kind === 'cheese' ? 77 : 31; const R = () => (s = s * 16807 % 2147483647) / 2147483647, wrap = (px, py, r, fn) => { for (const a of [-Z, 0, Z]) for (const b of [-Z, 0, Z]) if (px + a > -r && px + a < Z + r && py + b > -r && py + b < Z + r) fn(px + a, py + b); };
    const blob = (px, py, r, col, a) => wrap(px, py, r, (u, v) => { const g = x.createRadialGradient(u, v, 0, u, v, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(u - r, v - r, r * 2, r * 2); });
    x.fillStyle = '#bcbcbc'; x.fillRect(0, 0, Z, Z); const cheese = kind === 'cheese';
    for (let i = 0; i < 90; i++) blob(R() * Z, R() * Z, 40 + R() * 90, R() < .5 ? '255,255,255' : '90,90,90', cheese ? .07 : .15);
    if (cheese) { for (let i = 0; i < 70; i++) { const px = R() * Z, py = R() * Z, r = 2 + R() * R() * 15; wrap(px, py, r + 4, (u, v) => { x.fillStyle = 'rgba(110,96,80,.42)'; x.beginPath(); x.arc(u, v, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 1.6; x.beginPath(); x.arc(u, v, r + .8, .2, 2.4); x.stroke(); }); } for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${R() * .16})`; x.fillRect(R() * Z, R() * Z, 1 + R() * 3, 1); } }
    else { for (let i = 0; i < 5200; i++) { const g = R() < .5 ? 60 : 235; x.fillStyle = `rgba(${g},${g},${g},${.05 + R() * .16})`; x.fillRect(R() * Z, R() * Z, 1 + R() * 3, 1 + R() * 3); } for (let i = 0; i < 210; i++) { const px = R() * Z, py = R() * Z, r = 2.5 + R() * R() * 15, k = .7 + R() * .5, a = R() * 3, g = 150 + R() * 80; wrap(px, py, r * 1.6, (u, v) => { x.fillStyle = 'rgba(40,40,40,.40)'; x.beginPath(); x.ellipse(u + r * .16, v + r * .24, r * 1.04, r * k * 1.04, a, 0, 7); x.fill(); x.fillStyle = `rgb(${g},${g},${g})`; x.beginPath(); x.ellipse(u, v, r, r * k, a, 0, 7); x.fill(); x.fillStyle = 'rgba(255,255,255,.33)'; x.beginPath(); x.ellipse(u - r * .22, v - r * .25, r * .5, r * k * .42, a, 0, 7); x.fill(); }); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; const m = new THREE.MeshLambertMaterial({ vertexColors: true });
    m.onBeforeCompile = (S) => { window.edgeLight && window.edgeLight(S); S.uniforms.skinMap = { value: t }; S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(position, 1.)).xyz; vWN = normal;'); S.fragmentShader = S.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D skinMap; varying vec3 vWP; varying vec3 vWN;').replace('#include <color_fragment>', '#include <color_fragment>\nvec3 bl = pow(abs(normalize(vWN)), vec3(4.)); bl /= bl.x + bl.y + bl.z; vec3 sk = texture2D(skinMap, vWP.zy * .21).rgb * bl.x + texture2D(skinMap, vWP.xz * .21).rgb * bl.y + texture2D(skinMap, vWP.xy * .21).rgb * bl.z; diffuseColor.rgb *= sk * 1.42;'); }; return m;
  }

  /* ================= everything the game needs to know about the nest ================= */
  window.makeColony = async function (scene, W, id) {
    const t0 = performance.now(), map = MAPS[id], ROOMS = map.rooms, C = await carve(map), { air, zone } = C, g = V();
    // distance to the dirt. Positive in open air. n points away from the dirt.
    const sample = (p, n) => {
      const x = clamp((p.x - OX) / H, 0, NX - 1.001), y = clamp((p.y - OY) / H, 0, NY - 1.001), z = clamp((p.z - OZ) / H, 0, NZ - 1.001), i = x | 0, j = y | 0, k = z | 0, a = x - i, b = y - j, c = z - k, q = idx(i, j, k), J = NX, K = NX * NY;
      const v0 = air[q], v1 = air[q + 1], v2 = air[q + J], v3 = air[q + J + 1], v4 = air[q + K], v5 = air[q + K + 1], v6 = air[q + K + J], v7 = air[q + K + J + 1], A = 1 - a, B = 1 - b, D = 1 - c;
      const x0 = v0 * A + v1 * a, x1 = v2 * A + v3 * a, x2 = v4 * A + v5 * a, x3 = v6 * A + v7 * a, val = (x0 * B + x1 * b) * D + (x2 * B + x3 * b) * c;
      const gx = ((v1 - v0) * B + (v3 - v2) * b) * D + ((v5 - v4) * B + (v7 - v6) * b) * c, gy = (x1 - x0) * D + (x3 - x2) * c, gz = (x2 * B + x3 * b) - (x0 * B + x1 * b), l = hypot(gx, gy, gz);
      let d = -val / clamp(l / H, .75, 1.5); if (n) l > 1e-5 ? n.set(-gx / l, -gy / l, -gz / l) : n.set(0, 1, 0); const front = p.z + 10; if (front > d) { d = front; if (n) n.set(0, 0, 1); } return d;
    };
    W.field(sample, { step: map.step });
    const F = { sample, d: (p) => sample(p, null), zoneAt: (p) => p.z > -9.6 ? -1 : zone[idx(clamp(Math.round((p.x - OX) / H), 0, NX - 1), clamp(Math.round((p.y - OY) / H), 0, NY - 1), clamp(Math.round((p.z - OZ) / H), 0, NZ - 1))], rooms: ROOMS, floorOf, shelves: C.shelves, paths: C.paths };
    // drop straight down to the floor
    F.floor = (p, max) => { const q = V(p.x, p.y, p.z); let y0 = q.y; for (let i = 0; i < 40; i++) { const d = sample(q, null); if (d < .04) break; q.y -= Math.max(.04, d * .92); if (y0 - q.y > (max || 14)) return null; } return q; };
    // slide a point onto the nearest dirt
    F.stick = (p, n, off) => { for (let i = 0; i < 3; i++) { const d = sample(p, n); p.addScaledVector(n, (off || 0) - d); } return p; };

    /* ---- the web of paths: used by the Queen, the workers and your scent trail ---- */
    const spots = [], link = []; const add = (p, lock, room) => { spots.push({ p, lock, room }); link.push([]); return spots.length - 1; }, tie = (a, b) => { const d = spots[a].p.distanceTo(spots[b].p); link[a].push([b, d]); link[b].push([a, d]); }, mid = {};
    for (const k in ROOMS) { const r = ROOMS[k]; mid[k] = add(V(r[0], k === 'gate' ? 1.6 : floorOf(r) + 1.6, k === 'gate' ? -10.5 : r[2]), 0, k); }
    for (const t of C.paths) { let last = mid[t.from]; const pts = t.from === 'gate' ? t.pts.slice(3) : t.pts.slice(1); pts.slice(0, -1).forEach(p => { const n = add(p.clone(), t.lock); tie(last, n); last = n; }); tie(last, mid[t.to]); }
    const nearest = (p) => { let b = -1, s = 1e9; spots.forEach((q, i) => { const d = q.p.distanceToSquared(p); if (d < s) { s = d; b = i; } }); return b; };
    let keep = [-1, null, null]; const spread = (b) => { if (keep[0] === b) return keep; const D = spots.map(() => 1e9), next = spots.map(() => -1), open = new Set([b]); D[b] = 0; while (open.size) { let u = -1, m = 1e9; for (const i of open) if (D[i] < m) { m = D[i]; u = i; } open.delete(u); for (const [v, w] of link[u]) { const d = D[u] + w; if (d < D[v]) { D[v] = d; next[v] = u; open.add(v); } } } return keep = [b, D, next]; };
const ray = V(); F.clear = (a, b) => { const l = a.distanceTo(b); let t = .3; while (t < l) { ray.copy(a).lerp(b, t / l); const d = sample(ray, null); if (d < .12) return false; t += Math.max(.25, d * .8); } return true; };
    F.path = (from, to) => { const [, D, next] = spread(nearest(to)), c = []; spots.forEach((q, i) => { const l = q.p.distanceTo(from); if (l < 21) c.push([l * 1.6 + D[i] + Math.max(0, Math.abs(q.p.y - from.y) - 3.5) * 4, i]); }); c.sort((x, y) => x[0] - y[0]); let a = -1; for (let k = 0; k < Math.min(16, c.length) && a < 0; k++) if (F.clear(from, spots[c[k][1]].p)) a = c[k][1]; if (a < 0) a = nearest(from); const out = []; for (let i = a; i >= 0; i = next[i]) out.push(spots[i].p); return out; };
    const low = Math.min(...Object.values(ROOMS).map(floorOf)); F.deep = (p) => clamp((-3 - p.y) / ((-3 - low) * .94), 0, 1);
    F.mid = (k) => spots[mid[k]].p; F.map = map; F.id = id; Object.assign(F, { skin: await skin(C, map, scene, sample, skinMaterial(id)) }); F.tris = F.skin.tris; F.ms = Math.round(performance.now() - t0); return F;
  };
})();
