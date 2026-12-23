/* CHRISTMAS GADGETS. Toys that you buy with candy canes. They only look and sound nice: nobody gets hurt, slowed, pushed or rich.
   GADGETS is the shop list, gadgetModel makes the thing you hold (or the thing that floats), createGadgets makes it all fly around. */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x, y, z), S = Math.sin, C = Math.cos, PI = Math.PI, R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, UP = V(0, 1, 0), FRONT = V(0, 0, 1), WHITE = '#dfe7f3';
  // cost in candy canes. wait = seconds between two shots, light = the one small light for the lantern
  window.GADGETS = [
    { id: 'snowball', name: 'Snowball Blaster', about: 'Splat! Snow on walls, floors and friends.', hand: true, wait: [.35, .55, 1.1], levels: [{ cost: 15, text: 'One round snowball' }, { cost: 50, text: 'Three at once, in three colors' }, { cost: 160, text: 'One GIANT ball that bursts into small ones' }] },
    { id: 'popper', name: 'Party Popper', about: 'Pop! There is always something to celebrate.', hand: true, wait: [.6, .8, 1.5], levels: [{ cost: 10, text: 'A bang and a lot of confetti' }, { cost: 40, text: 'Confetti with curly streamers' }, { cost: 140, text: 'Confetti, streamers and a real firework' }] },
    { id: 'lantern', name: 'Elf Lantern', about: 'The elves want it back. Do not tell them.', hand: true, light: [{ color: '#ffb84d', power: .8, reach: 6 }, { color: '#d8f070', power: 1, reach: 7 }, { color: '#6ff0c8', power: 1.2, reach: 8 }], levels: [{ cost: 20, text: 'A warm little light' }, { cost: 60, text: 'Fireflies follow you around' }, { cost: 200, text: 'Your own northern lights' }] },
    { id: 'globe', name: 'Snow Cloud', about: 'It snows. But only on you.', levels: [{ cost: 25, text: 'A small cloud that snows on you' }, { cost: 70, text: 'Now with a tiny rainbow' }, { cost: 220, text: 'A toy sleigh flies round and round' }] },
    { id: 'buddy', name: 'Gingerbread Buddy', about: 'He is your friend. Do not eat him.', levels: [{ cost: 30, text: 'He floats next to you and waves' }, { cost: 80, text: 'Now with a scarf and a hat' }, { cost: 250, text: 'He got a paper plane!' }] }
  ];
  const known = (id) => GADGETS.find(g => g.id === id), lev = (n) => clamp(Math.floor(+n) || 1, 1, 3);

  /* ---- the things themselves: grip at 0, forward is +z ---- */
  let MATS = null; const mats = () => MATS || (MATS = { solid: (window.paintedLook || (m => m))(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })), glow: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  const clay = () => new Mesher({ cell: .0112, k: .012, ao: .04 }), made = {}, RED = '#d8323c', GOLD = '#ffc93a', RAIN = ['#ff5a4a', '#ffa02e', '#ffe14d', '#5fd07a', '#5cb0ff', '#a884ff'];
  const star = (() => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2, r = i % 2 ? .45 : 1; s[i ? 'lineTo' : 'moveTo'](S(a) * r, C(a) * r); } const g = new THREE.ExtrudeGeometry(s, { depth: .5, bevelEnabled: false }); g.translate(0, 0, -.25); return g; })(), put = (m, g, col, x, y, z, s, ry) => m.geo(g, col, new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry || 0, 0)), typeof s === 'number' ? V(s, s, s) : s), 0);
  // every maker fills a list of parts: [name, mesher, glows?]
  const MAKE = {
    snowball(n, part) {
      const m = part('body', clay()), a = ['#d8323c', '#3f8fe0', '#7a45d8'][n - 1], b = ['#f1ece0', '#dff0ff', GOLD][n - 1], r = [.034, .024, .058][n - 1], tubes = n === 2 ? [[0, .062], [-.032, .018], [.032, .018]] : [[0, .036]];
      m.add('box', '#59607a', 0, -.030, -.006, .036, .095, .048, .25); m.add('round', a, 0, .036, .010, .048, .046, .070); m.add('round', b, 0, .036, -.050, .030, .030, .026);
      for (const [x, y] of tubes) { m.add('tube', a, x, y, .130, r, .180, r, PI / 2); for (let i = 0; i < 3; i++) m.add('tube', b, x, y, .073 + i * .069, r * 1.13, .017, r * 1.13, PI / 2, 0, 0, 0); m.add('tube', '#1c2230', x, y, .2215, r * .74, .004, r * .74, PI / 2, 0, 0, 0); }
      m.add('cup', b, 0, .098, .008, .052, .050, .052); for (const [x, z, q] of [[-.020, .006, .026], [.022, .016, .026], [.002, -.014, .024], [.002, .010, .030]]) m.add('round', WHITE, x, .128 + (q > .028 ? .020 : 0), z + .004, q);
      if (n === 3) { m.add('round', '#cfe4f6', 0, .036, .232, .049); for (const s of [1, -1]) put(m, star, GOLD, s * .062, .036, .130, .022, PI / 2); }
    },
    popper(n, part) {
      const m = part('body', clay()), k = [['#ff5a8a', '#ffe14d'], ['#2fa89a', '#ff8a2c'], ['#5a48c8', '#ffc93a']][n - 1], big = 1 + (n - 1) * .14, at = (q) => (.026 + q * .046) * big;
      for (let i = 0; i < 6; i++) { const q = i / 5, r = at(q); m.add('tube', k[i % 2], 0, .012, -.045 + i * .046, r, .052, r, PI / 2); } m.add('tube', k[1], 0, .012, .206, at(1) * 1.13, .026, at(1) * 1.13, PI / 2, 0, 0, 0); m.add('tube', '#2a2038', 0, .012, .2175, at(1) * .98, .004, at(1) * .9, PI / 2, 0, 0, 0);
      m.add('stick', '#f1ece0', 0, -.004, -.095, .004, .070, .004, 1.25); m.add('round', RED, 0, -.018, -.132, .017);
      for (let i = 0; i < 9 + n * 3; i++) { const a = i * 2.4, r = at(1) * .78 * Math.sqrt((i + .5) / (9 + n * 3)); m.add('box', RAIN[i % 6], S(a) * r, .012 + C(a) * r, .222 + (i % 3) * .007, .024, .016, .004, a, a * 2, a, 0); }
      if (n === 2) for (let i = 0; i < 3; i++) m.add('hoop', RAIN[i * 2], (i - 1) * .034, .012 + (i % 2) * .020, .236, .020, .020, .10, .5, i, 0, 0);
      if (n === 3) { m.add('tube', RED, 0, .020, .245, .024, .090, .024, PI / 2); m.add('cone', GOLD, 0, .020, .312, .030, .050, .030, PI / 2); m.add('tube', '#f1ece0', 0, .020, .250, .0245, .018, .0245, PI / 2, 0, 0, 0); }
    },
    lantern(n, part) {
      const m = part('body', clay()), g = part('glow', new Mesher(), 1), a = ['#8a3a2c', '#3f7a45', '#4a4f8f'][n - 1], b = ['#c9a24a', GOLD, '#cfdcf0'][n - 1], l = [['#ffb84d', '#ffe9a8'], ['#c8e858', '#f6ffc0'], ['#4fe0b8', '#c8fff0']][n - 1], z = .215, y = -.115;
      m.add('tube', '#8a5a34', 0, .004, .055, .0125, .230, .0125, PI / 2 - .10); m.add('round', b, 0, -.008, -.062, .017); m.add('round', b, 0, .016, .172, .015); m.add('ring', b, 0, .000, z - .020, .024, .024, .016, 0, PI / 2);
      m.add('cone', a, 0, y + .080, z, .062, .050, .062); m.add('round', b, 0, y + .104, z, .012); m.add('tube', a, 0, y + .053, z, .060, .014, .060); m.add('tube', a, 0, y - .060, z, .056, .020, .056); m.add('tube', b, 0, y - .075, z, .042, .012, .042);
      for (let i = 0; i < 4; i++) { const q = i * PI / 2 + PI / 4; m.add('stick', b, S(q) * .047, y - .004, z + C(q) * .047, .005, .105, .005, 0, 0, 0, 0); } if (n > 1) for (let i = 0; i < 6; i++) { const q = i * PI / 3; put(m, star, b, S(q) * .060, y + .053, z + C(q) * .060, .012, q); }
      if (n < 3) { g.add('ball', l[0], 0, y - .012, z, .034, .042, .034, 0, 0, 0, 0); g.add('ball', l[1], 0, y - .016, z, .026, .034, .036, 0, 0, 0, 0); } else { g.geo(star, l[0], new THREE.Matrix4().makeScale(.040, .040, .050).setPosition(0, y - .006, z), 0); g.geo(star, l[1], new THREE.Matrix4().makeRotationY(PI / 2).scale(V(.036, .036, .046)).setPosition(0, y - .006, z), 0); }
    },
    globe(n, part) {
      const m = part('body', new Mesher({ cell: .021, k: .03, ao: .05 })); for (const [x, y, z, r, c] of [[0, .025, 0, .105, 1], [.105, .005, 0, .082, 0], [-.105, .005, 0, .082, 0], [.045, .065, -.020, .078, 1], [-.050, .055, .010, .075, 1], [.175, -.012, 0, .052, 0], [-.175, -.012, 0, .052, 0], [0, 0, .060, .070, 1], [0, 0, -.065, .070, 0]]) m.add('round', c ? '#cfdaea' : '#b7c6dd', x, y, z, r, r * .74, r * .95);
      // a sleepy little face
      for (const s of [1, -1]) { m.add('soft', '#2b2140', s * .036, .014, .120, .009, .013, .006, 0, s * .2, 0, 0); m.add('soft', '#f2a0b0', s * .062, -.004, .111, .014, .008, .005, 0, s * .4, 0, 0); } m.add('soft', '#2b2140', 0, -.004, .127, .010, .005, .004, 0, 0, 0, 0);
      if (n > 1) { const g = part('bow', new Mesher()); RAIN.forEach((c, i) => { const t = new THREE.TorusGeometry(.215 - i * .0145, .0076, 6, 26, PI); g.geo(t, c, new THREE.Matrix4().makeTranslation(0, .010, -.030), 0); }); }
      if (n > 2) { const s = part('sleigh', new Mesher({ cell: .0095, k: .008, ao: .04 })), B = '#a8683a'; s.at = [.30, .05, -.02]; s.add('box', RED, 0, .026, -.040, .056, .034, .090); s.add('round', RED, 0, .046, -.082, .030, .028, .014); s.add('round', RED, 0, .030, .010, .028, .024, .014); for (const q of [1, -1]) { s.add('box', GOLD, q * .022, .002, -.036, .006, .006, .125, 0, 0, 0, 0); s.add('box', GOLD, q * .022, .009, .028, .006, .020, .006, -.5, 0, 0, 0); } s.add('round', '#3f9a55', 0, .056, -.052, .024, .026, .022); s.add('soft', '#ffe14d', .012, .062, -.026, .011); s.add('soft', '#5cb0ff', -.013, .058, -.024, .011);
        for (const z of [.085, .150]) { s.add('round', B, 0, .038, z, .014, .015, .024); s.add('round', B, 0, .064, z + .022, .012, .013, .016); s.add('soft', RED, 0, .063, z + .038, .005); for (const q of [1, -1]) { s.add('stick', B, q * .008, .014, z + .012, .0035, .034, .0035, .5, 0, 0, 0); s.add('stick', B, q * .008, .014, z - .014, .0035, .034, .0035, -.5, 0, 0, 0); s.add('stick', '#6b4226', q * .010, .086, z + .018, .0026, .026, .0026, 0, 0, -q * .5, 0); s.add('stick', '#c9a24a', q * .012, .036, z - .036, .0016, .050, .0016, PI / 2, 0, 0, 0); } } }
    },
    buddy(n, part) {
      const m = part('body', clay()), w = part('arm', clay()), B = '#b96f30', I = '#f3e6d2', y = n === 3 ? .052 : 0;
      m.add('tube', B, 0, .062 + y, 0, .062, .036, .058, PI / 2); m.add('tube', B, 0, -.030 + y, 0, .043, .036, .054, PI / 2); m.add('tube', B, -.058, -.018 + y, 0, .017, .068, .017, 0, 0, -1.0); m.add('round', B, -.086, -.034 + y, 0, .019, .019, .018);
      for (const s of [1, -1]) { m.add('tube', B, s * .024, -.082 + y, n === 3 ? .022 : 0, .021, .058, .019, n === 3 ? -.9 : 0, 0, s * .16); m.add('round', B, s * .029, -.110 + y + (n === 3 ? .018 : 0), n === 3 ? .044 : .003, .023, .018, .021); m.add('soft', '#2b1a12', s * .023, .072 + y, .0175, .0085, .011, .005, 0, 0, 0, 0); m.add('speck', '#ffffff', s * .023 + .003, .076 + y, .0225, .003); m.add('soft', '#f08a80', s * .040, .052 + y, .0175, .009, .006, .003, 0, 0, 0, 0); m.add('soft', I, s * .029, -.094 + y + (n === 3 ? .010 : 0), n === 3 ? .046 : .021, .018, .0045, .004, 0, 0, 0, 0); }
      const grin = new THREE.TorusGeometry(.020, .0032, 5, 12, 2.2); grin.rotateZ(PI + (PI - 2.2) / 2); m.geo(grin, '#5b2a1c', new THREE.Matrix4().makeTranslation(0, .056 + y, .019), 0); for (let i = 0; i < 2; i++) m.add('soft', [RED, '#3fae5a'][i], 0, -.018 - i * .024 + y, .0195, .0075, .0075, .006, 0, 0, 0, 0);
      // the waving arm turns around its shoulder
      w.add('tube', B, .026, .014, 0, .017, .060, .017, 0, 0, -1.05); w.add('round', B, .052, .030, 0, .020, .020, .018); w.add('soft', I, .040, .023, .0165, .0045, .015, .004, 0, 0, .5, 0); w.at = [.036, -.010 + y, 0];
      if (n > 1) { m.add('ring', '#3f9a55', 0, .010 + y, 0, .036, .026, .030, PI / 2); m.add('box', '#3f9a55', -.024, -.018 + y, .026, .020, .050, .008, 0, 0, -.2, 0); m.add('box', '#f1ece0', -.026, -.032 + y, .0265, .021, .008, .0085, 0, 0, -.2, 0); m.add('ring', '#e6e0dc', 0, .108 + y, 0, .040, .032, .034, PI / 2); m.add('cone', RED, .004, .140 + y, 0, .043, .066, .034, 0, 0, -.18); m.add('round', '#e6e0dc', .014, .172 + y, 0, .014); }
      if (n > 2) { const t = [[0, -.052, .185], [.125, -.052, -.110], [.018, -.052, -.095], [0, -.100, -.100], [-.018, -.052, -.095], [-.125, -.052, -.110]].map(p => V(p[0], p[1] + .008, p[2])), j = part('plane', new Mesher()), P = '#e4ebf5', D = '#b9c8de'; j.tri(t[0], t[2], t[1], P, 0); j.tri(t[0], t[5], t[4], P, 0); j.tri(t[0], t[3], t[2], D, 0); j.tri(t[0], t[4], t[3], D, 0); for (const s of [1, -1]) j.tri(V(s * .040, -.0425, .050), V(s * .075, -.0425, -.080), V(s * .062, -.0425, -.084), RED, 0); }
    }
  };
  window.gadgetModel = function (id, level) {
    const g = new THREE.Group(), n = lev(level), k = id + n; if (!known(id)) return g;
    if (!made[k]) { const l = []; MAKE[id](n, (name, m, glow) => { l.push([name, m, glow]); return m; }); made[k] = l.map(([name, m, glow]) => { const geo = m.build(); geo.computeBoundingSphere(); return { name, glow, geo, at: m.at }; }); }
    for (const p of made[k]) { const o = new THREE.Mesh(p.geo, p.glow ? mats().glow : mats().solid); o.name = p.name; if (p.at) o.position.set(...p.at); g.add(o); g.userData[p.name] = o; }
    return g;
  };

  /* ---- everything that flies. All of it is made once and used again and again ---- */
  // white paint, so that every piece can have its own color
  const plain = (g) => { if (g.index) g = g.toNonIndexed(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
  // flat pieces with a front and a back
  const bent = (list) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); return plain(g); };
  const SHAPE = {
    ball: () => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i), p.getY(i), p.getZ(i)); return plain(g); },
    crumb: () => plain(new THREE.IcosahedronGeometry(1, 0)),
    splat: () => { const l = [], r = [1, .84, .96, .78, 1.06, .86, .92, .78, 1.10, .84, .94, .78, 1.02, .80], N = r.length * 2, at = (i, k) => { const a = i / N * PI * 2, q = i % 2 ? (r[(i - 1) / 2] + r[((i + 1) / 2) % r.length]) / 2 : r[i / 2]; return [S(a) * q * k, C(a) * q * k]; }; for (let i = 0; i < N; i++) { const [a, b] = at(i, 1), [c, d] = at((i + 1) % N, 1), [e, f] = at(i, .62), [g, h] = at((i + 1) % N, .62); l.push(0, 0, .30, g, h, .22, e, f, .22, e, f, .22, g, h, .22, c, d, 0, e, f, .22, c, d, 0, a, b, 0); } for (const [x, y, q] of [[1.22, .35, .13], [-.95, .92, .16], [-.55, -1.18, .12], [.85, -.98, .09]]) for (let i = 0; i < 8; i++) l.push(x, y, .10, x + S((i + 1) * PI / 4) * q, y + C((i + 1) * PI / 4) * q, 0, x + S(i * PI / 4) * q, y + C(i * PI / 4) * q, 0); const g = bent(l), p = g.attributes.position, n = g.attributes.normal, v = V(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i) * .55, p.getY(i) * .55, 1 - Math.hypot(p.getX(i), p.getY(i)) * .45).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; },
    // one piece of confetti is really three little papers
    paper: () => { const l = [], sq = (x, y, z, w, h, q) => { const a = [x - w, y - h, z - q], b = [x + w, y - h, z + q], c = [x + w, y + h, z + q], d = [x - w, y + h, z - q]; l.push(...a, ...b, ...c, ...a, ...c, ...d); }; sq(0, 0, 0, .030, .019, .005); sq(.105, .070, -.045, .020, .027, -.009); sq(-.085, -.090, .065, .025, .020, .010); return bent(l); },
    curl: () => { const l = [], N = 34, at = (i, w) => { const a = i / N * PI * 7; return [S(a) * .040, C(a) * .040, i / N * .55 + w]; }; for (let i = 0; i < N; i++) { const a = at(i, 0), b = at(i + 1, 0), c = at(i + 1, .036), d = at(i, .036); l.push(...a, ...b, ...c, ...a, ...c, ...d); } return bent(l); },
    spark: () => plain(new THREE.OctahedronGeometry(1, 0))
  };
  const NORTH = { v: 'uniform float time; attribute float row; varying vec2 u; void main() { u = uv; float a = uv.x * 6.2832, r = .82 - row * .24 + .07 * sin(a * 3. + time * .7 + row * 2.) + uv.y * .10; vec3 p = vec3(sin(a) * r, .66 + row * .13 + uv.y * (.30 + .08 * sin(a * 5. - time * .9)) + .04 * sin(a * 4. + time), cos(a) * r); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
    f: 'uniform float time; varying vec2 u; void main() { float a = u.x * 6.2832, rays = .62 + .38 * sin(a * 23. + sin(a * 6. + time) * 2.), part = smoothstep(-.9, .35, sin(a * 3. + time * .25)), k = smoothstep(0., .16, u.y) * pow(1. - u.y, 1.1) * rays * part; vec3 c = mix(vec3(.0, 1.25, .34), vec3(.42, .03, 1.7), smoothstep(.15, .8, u.y + .15 * sin(a * 2. + time * .4))); gl_FragColor = vec4(c, min(1., k * 1.15));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' };

  window.createGadgets = function (K) {
    K = K || {}; const scene = K.scene || new THREE.Scene(), W = K.W, at = (name, pos, vol, reach) => { if (K.at) K.at(name, pos, vol, reach); else if (K.sfx) K.sfx(name, { vol, pos }); }, puff = (p, n, c) => { if (K.puff) K.puff(p, n, c); }, crowd = () => (K.monkeys && K.monkeys()) || NOBODY, NOBODY = [];
    if (K.MAT && K.MAT.solid && K.MAT.glow) MATS = { solid: K.MAT.solid, glow: K.MAT.glow };
    const paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), shiny = new THREE.MeshBasicMaterial({ vertexColors: true }), root = new THREE.Group(); root.name = 'gadgets'; scene.add(root);
    const D = new THREE.Object3D(), dir = V(), side = V(), a = V(), b = V(), hp = V(), hn = V(), QZ = new THREE.Quaternion(), col = {}, tone = (c) => col[c] || (col[c] = new THREE.Color(c));
    // max pieces of one kind. When all are busy the oldest one starts again
    const pool = (shape, mat, max) => {
      const m = new THREE.InstancedMesh(SHAPE[shape](), mat, max), l = []; m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.raycast = () => {}; root.add(m);
      for (let i = 0; i < max; i++) l.push({ on: false, p: V(), v: V(), n: V(), t: 0, life: 1, s: 1, a: 0, spin: 0, w: 0, floor: -1e9, kind: 0, color: '#ffffff', mine: null, who: undefined, on_: null });
      let i = 0, n = 0; return { l, m, take() { let o = l[i]; for (let k = 0; k < max && o.on; k++) { i = (i + 1) % max; o = l[i]; } i = (i + 1) % max; o.on = true; o.t = 0; o.w = 0; o.kind = 0; o.spin = 0; o.mine = null; o.who = undefined; o.on_ = null; o.floor = -1e9; o.a = R() * 6.28; return o; },
        begin() { n = 0; }, draw(o) { if (n >= max) return; D.updateMatrix(); m.setMatrixAt(n, D.matrix); m.setColorAt(n, tone(o.color)); n++; }, end() { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }, clear() { for (const o of l) { o.on = false; o.mine = o.on_ = null; } n = 0; m.count = 0; m.visible = false; } };
    };
    const balls = pool('ball', paint, 40), splats = pool('splat', paint, 40), crumbs = pool('crumb', paint, 40), paper = pool('paper', paint, 40), curls = pool('curl', paint, 24), sparks = pool('spark', shiny, 40), flakes = pool('crumb', paint, 160), flies = pool('spark', shiny, 100), all = [balls, splats, crumbs, paper, curls, sparks, flakes, flies];
    const cast = (p, d, far, r) => { if (!W || !W.sphereCast) return null; const h = W.sphereCast(p, d, far, r); return h && h.point && h.distance <= far ? h : null; }, good = (v) => v && isFinite(v.x) && isFinite(v.y) && isFinite(v.z);

    /* ---- shooting ---- */
    const ball = (p, d, speed, r, color, kind, who, mine) => { const o = balls.take(); o.p.copy(p); o.v.copy(d).multiplyScalar(speed); o.v.y += kind === 2 ? 1.6 : 1.3; o.s = r; o.color = color; o.kind = kind; o.who = who; o.mine = mine; o.life = 4; },
      crumb = (p, v, s, color) => { const o = crumbs.take(); o.p.copy(p); o.v.copy(v); o.s = s; o.color = color; o.life = .5 + R() * .35; };
    const nearest = (p) => { let k = null, best = 1.2; for (const m of crowd()) { if (!m || !m.p) continue; const d = m.p.distanceTo(p); if (d < best) { best = d; k = m.p; } } return k; };
    function hit(o, p, n, body) {   // splat!
      const q = splats.take(); q.n.copy(n); q.s = o.s * (o.kind === 2 ? 2.1 : 2.5) * (body ? .62 : 1); q.color = o.color; q.life = body ? 1.6 : 9; q.on_ = body; if (body) q.p.copy(p).sub(body); else q.p.copy(p).addScaledVector(n, .006);
      for (let i = 0; i < (o.kind === 2 ? 10 : 4); i++) { a.set(R() - .5, R() - .5, R() - .5).multiplyScalar(2.4).addScaledVector(n, 1.4 + R()); a.y += .8; crumb(p, a, o.s * (.14 + R() * .14), o.color); }
      puff(p, o.kind === 2 ? 8 : 3, o.color); at(o.kind === 2 ? 'poof' : 'pat', p, o.kind === 2 ? .55 : .45, 16); o.on = false;
      if (o.kind === 2) for (let i = 0; i < 9; i++) { const g = i / 9 * PI * 2; side.set(S(g), .25, C(g)).addScaledVector(n, .9).normalize(); b.copy(p).addScaledVector(n, .14); ball(b, side, 3.4 + R() * 1.4, .055, SMALL[i % 4], 0, o.who, body); }
    }
    const SMALL = [WHITE, '#ffc4d8', '#b4dcff', '#c8f0d0'];
    const SHOOT = {
      snowball(n, p, who) {
        const mine = nearest(p); a.copy(p).addScaledVector(dir, .12); side.crossVectors(dir, UP); if (side.lengthSq() < .001) side.set(1, 0, 0); side.normalize();
        if (n === 3) ball(a, dir, 10, .19, '#cfe2f5', 2, who, mine); else if (n === 1) ball(a, dir, 13, .070, WHITE, 1, who, mine); else for (let i = -1; i < 2; i++) { b.copy(dir).addScaledVector(side, i * .13).normalize(); ball(a, b, 13, .066, ['#b4dcff', WHITE, '#ffc4d8'][i + 1], 1, who, mine); }
        at('swing', p, n === 3 ? .5 : .32, 14);
      },
      popper(n, p) {
        // one look forward, one look down: that is where the paper stops and lands
        const wall = cast(p, dir, 3.2, .06), far = wall ? clamp(wall.distance / 3.2, .10, 1) : 1; a.copy(p).addScaledVector(dir, 1.2 * far); b.set(0, -1, 0); const low = cast(a, b, 9, .05), floor = low ? low.point.y + .02 : -1e9;
        side.crossVectors(dir, UP); if (side.lengthSq() < .001) side.set(1, 0, 0); side.normalize(); b.crossVectors(side, dir);
        const throwIt = (o, i, speed, wide) => { const g = i * 2.4, q = Math.sqrt(R()) * wide; o.v.copy(dir).addScaledVector(side, S(g) * q).addScaledVector(b, C(g) * q).multiplyScalar(speed * far * (.55 + R() * .75)); o.p.copy(p).addScaledVector(dir, .10); o.floor = floor; };
        for (let i = 0; i < [16, 20, 24][n - 1]; i++) { const o = paper.take(); throwIt(o, i, 7.5, .42); o.color = RAIN[i % 6]; o.s = .9 + R() * .6; o.spin = 5 + R() * 7; o.life = 2.6 + R() * 1.4; }
        if (n > 1) for (let i = 0; i < 6; i++) { const o = curls.take(); throwIt(o, i + .5, 8, .36); o.color = RAIN[(i * 2 + (i > 2 ? 1 : 0)) % 6]; o.s = .8 + R() * .5; o.spin = 1 + R() * 2; o.life = 2.8 + R(); }
        if (n > 2) { a.set(dir.x * .25, 1, dir.z * .25).normalize(); const top = cast(p, a, 4.5, .1), h = top ? Math.max(.5, top.distance - .7) : 3.8, o = sparks.take(); o.kind = 1; o.color = '#ffe9a8'; o.p.copy(p).addScaledVector(dir, .15); o.life = .75; o.v.copy(a).multiplyScalar(h / o.life); o.s = .042; }
        at('poof', p, .5, 18);
      }
    };
    const FIRE = [['#ffd65a', '#ff6a8a'], ['#7de0ff', '#c79aff'], ['#8ff0a0', '#ffe14d']]; let which = 0;
    function burst(p) { const c = FIRE[which++ % 3]; for (let i = 0; i < 36; i++) { const o = sparks.take(), h = 1 - 2 * (i + .5) / 36, q = Math.sqrt(1 - h * h), g = i * 2.4; o.p.copy(p); o.v.set(S(g) * q, h, C(g) * q).multiplyScalar(i % 2 ? 3.4 : 2.1); o.color = c[i % 2]; o.s = i % 2 ? .040 : .032; o.life = .95 + R() * .45; } at('tada', p, .22, 24); at('poof', p, .4, 24); }
    function fire(id, level, from, to, who) {
      if (!SHOOT[id] || !good(from) || !good(to) || to.x * to.x + to.y * to.y + to.z * to.z < 1e-8) return false;
      dir.copy(to).normalize(); SHOOT[id](lev(level), from, who); return true;
    }

    /* ---- things that float around somebody ---- */
    const list = [], spare = {}, time = { value: 0 }; let north = null, now = 0, looks = 0;
    const lights = () => {   // two curtains of light, painted by the graphics card
      if (!north) { const p = [], u = [], r = [], N = 64, M = 4; for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(0, 0, 0); u.push((i + x) / N, (j + y) / M); r.push(k); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('row', new THREE.Float32BufferAttribute(r, 1)); g.boundingSphere = new THREE.Sphere(V(0, .8, 0), 1.3); north = { g, m: new THREE.ShaderMaterial({ uniforms: { time }, vertexShader: NORTH.v, fragmentShader: NORTH.f, transparent: true, depthWrite: false, side: THREE.DoubleSide }) }; }
      const g = new THREE.Group(); g.add(new THREE.Mesh(north.g, north.m)); return g;
    };
    const drop = (i) => { const o = list[i]; if (o.g) { root.remove(o.g); (spare[o.key] = spare[o.key] || []).push(o.g); } list[i] = list[list.length - 1]; list.pop(); };
    function aura(who, id, level, pos, yaw) {
      let i = 0; while (i < list.length && list[i].who !== who) i++; const o = list[i], floats = (id === 'globe' || id === 'buddy' || id === 'lantern') && good(pos), n = lev(level);
      if (!floats || (o && (o.id !== id || o.n !== n))) { if (o) drop(i); if (!floats) return; aura(who, id, level, pos, yaw); return; }
      let q = o; if (!q) { const key = id + n; q = { who, id, n, key, g: null, p: V().copy(pos), to: V(), yaw: 0, face: 0, a: R() * 6, seen: 0, turn: 0 }; if (id !== 'lantern' || n === 3) { q.g = (spare[key] && spare[key].pop()) || (id === 'lantern' ? lights() : gadgetModel(id, n)); root.add(q.g); } q.yaw = +yaw || 0; list.push(q); }
      q.to.copy(pos); q.face = isFinite(yaw) ? +yaw : q.face; q.seen = looks;
    }
    const FLOAT = {
      globe(o, dt, t) {
        const g = o.g, u = g.userData; g.position.set(o.p.x, o.p.y + .60 + S(t * 1.3 + o.a) * .020, o.p.z); g.rotation.y = o.yaw + PI + S(t * .5 + o.a) * .15; g.scale.setScalar(1.15);
        if (u.sleigh) { const q = t * 1.5 + o.a; u.sleigh.position.set(S(q) * .34, .03 + S(q * 2) * .035, C(q) * .34); u.sleigh.rotation.set(-C(q * 2) * .15, q + PI / 2, -.25, 'YXZ'); }
        for (let i = 0; i < 18; i++) { const q = (t * .30 + i * .3819 + o.a) % 1, h = i * 2.4 + Math.floor(t * .30 + i * .3819 + o.a) * 1.7, r = .10 + .13 * Math.sqrt((i + .5) / 18) + q * .20, s = .0125 * Math.min(1, q * 8, (1 - q) * 6) * (i % 3 ? 1 : 1.35); D.position.set(o.p.x + S(h + q) * r, o.p.y + .56 - q * 1.45, o.p.z + C(h + q) * r); D.rotation.set(q * 5 + i, q * 3, 0); D.scale.setScalar(Math.max(.0001, s)); flakes.draw(SNOWY); }
      },
      buddy(o, dt, t) {
        const g = o.g, k = (t + o.a * 3) % 7, hello = k < 2.2, u = g.userData;
        if (o.n === 3) { const q = -(t * .75 + o.a), r = .78; g.position.set(o.p.x + S(q) * r, o.p.y + .34 + S(t * 1.7 + o.a) * .06, o.p.z + C(q) * r); g.rotation.set(S(t * 1.7 + o.a + 1.4) * -.12, q - PI / 2, .30 + S(t * 2.1) * .06, 'YXZ'); }
        else { const f = o.yaw, x = C(f) * .46 - S(f) * .30, z = -S(f) * .46 - C(f) * .30; g.position.set(o.p.x + x, o.p.y + .10 + S(t * 2 + o.a) * .035, o.p.z + z); o.turn += ((hello ? .65 : PI + S(t * .9 + o.a) * .9) - o.turn) * Math.min(1, dt * 4); g.rotation.set(0, f + o.turn, S(t * 1.6 + o.a) * .07, 'YXZ'); }
        g.scale.setScalar(1.15); if (u.arm) u.arm.rotation.z = hello || o.n === 3 && k > 3.5 && k < 5.5 ? .45 + S(t * 11) * .45 : -.75 + S(t * 2 + o.a) * .12;
      },
      lantern(o, dt, t) {
        if (o.g) { o.g.position.copy(o.p); o.g.rotation.y = o.a; }
        if (o.n > 1) for (let i = 0; i < 9; i++) { const q = t * (.35 + i % 4 * .07) * (i % 2 ? 1 : -1) + i * .7 + o.a, r = .52 + .16 * S(t * .6 + i * 2.1), b_ = .45 + .55 * S(t * 2.2 + i * 1.9); D.position.set(o.p.x + S(q) * r, o.p.y - .12 + .42 * S(t * .5 + i * 1.3), o.p.z + C(q) * r); D.rotation.set(0, q, 0); D.scale.setScalar(.009 + .014 * Math.max(0, b_)); flies.draw(o.n === 3 && i % 2 ? MINT : HONEY); }
      }
    };
    const SNOWY = { color: '#e2eaf5' }, HONEY = { color: '#ffe46a' }, MINT = { color: '#7dffcf' };

    function step(dt, t) {
      dt = clamp(+dt || 0, 0, .05); now = isFinite(t) ? +t : now + dt; time.value = now % 1000; looks++; let busy = false; for (const p of all) p.begin();
      for (const o of balls.l) if (o.on) { busy = true; break; } const folk = busy ? crowd() : NOBODY;
      for (let i = 0; i < balls.l.length; i++) {
        const o = balls.l[i]; if (!o.on) continue; o.t += dt; o.v.y -= 9 * dt; const len = o.v.length() * dt; let gone = o.t > o.life;
        if (!gone && len > 1e-6) {
          a.copy(o.v).normalize(); const h = cast(o.p, a, len, o.s * .6);
          if (h) { hp.copy(h.point); hn.copy(h.normal); hit(o, hp, hn, null); continue; }
          o.p.addScaledVector(o.v, dt);
          for (const m of folk) { if (!m || !m.p || m.p === o.mine || (o.who !== undefined && m.who === o.who)) continue; if (o.t < .08 && m.p.distanceTo(o.p) < .5) continue; let low = 0, r = o.s + .24; b.copy(o.p).sub(m.p); if (b.lengthSq() > r * r) { low = .42; b.y += low; } if (b.lengthSq() > r * r) continue; b.normalize(); hp.copy(m.p).addScaledVector(b, .235); hp.y -= low; hn.copy(b); hit(o, hp, hn, m.p); break; }
          if (!o.on) continue;
        }
        if (gone) { o.on = false; continue; }
        o.w += dt; if (o.w > .06 && o.kind) { o.w = 0; a.set(0, .2, 0); crumb(o.p, a, o.s * .16, o.color); }
        D.position.copy(o.p); D.rotation.set(o.a + o.t * 6, o.t * 4, 0); D.scale.setScalar(o.s); balls.draw(o);
      }
      for (const o of splats.l) { if (!o.on) continue; o.t += dt; if (o.t > o.life) { o.on = false; o.on_ = null; continue; } const s = o.s * Math.min(1, o.t * 14 + .3) * Math.min(1, (o.life - o.t) * 1.6 + .02); D.position.copy(o.p); if (o.on_) D.position.add(o.on_); D.quaternion.setFromUnitVectors(FRONT, o.n).multiply(QZ.setFromAxisAngle(FRONT, o.a)); D.scale.set(s, s, s * .30); splats.draw(o); }
      for (const o of crumbs.l) { if (!o.on) continue; o.t += dt; if (o.t > o.life) { o.on = false; continue; } o.v.y -= 7 * dt; o.p.addScaledVector(o.v, dt); D.position.copy(o.p); D.rotation.set(o.a + o.t * 9, o.t * 7, 0); D.scale.setScalar(o.s * Math.min(1, (o.life - o.t) * 5)); crumbs.draw(o); }
      for (const l of [paper, curls]) for (const o of l.l) {
        if (!o.on) continue; o.t += dt; if (o.t > o.life) { o.on = false; continue; } const lies = o.p.y <= o.floor, k = l === paper; if (!lies) { const q = Math.exp(-dt * 3.4); o.v.x *= q; o.v.z *= q; o.v.y = o.v.y * q - 3.6 * dt; o.p.addScaledVector(o.v, dt); if (k) { o.p.x += S(o.a + o.t * 6) * .22 * dt; o.p.z += C(o.a + o.t * 5) * .22 * dt; } o.w += dt; if (o.p.y < o.floor) o.p.y = o.floor; }
        D.position.copy(o.p); if (k) { if (lies) D.rotation.set(PI / 2, 0, o.a); else D.rotation.set(o.a + o.w * o.spin, o.a * 2, o.w * o.spin * .7); } else D.rotation.set(lies ? 0 : S(o.a + o.w * 2) * .6, o.a + o.w * o.spin, 0); const s = o.s * Math.min(1, (o.life - o.t) * 3); D.scale.set(s, s, k ? s : s * Math.min(1, .15 + o.t * 3)); l.draw(o);
      }
      for (const o of sparks.l) {
        if (!o.on) continue; o.t += dt; if (o.t > o.life) { o.on = false; if (o.kind === 1) { a.copy(o.p); burst(a); } continue; }
        if (!o.kind) { o.v.multiplyScalar(Math.exp(-dt * 2.2)); o.v.y -= 1.3 * dt; } o.p.addScaledVector(o.v, dt); const s = o.s * Math.min(1, (o.life - o.t) * 2.4 + (o.kind ? 1 : 0)), v = o.v.length(); D.position.copy(o.p); if (v > .01) D.quaternion.setFromUnitVectors(FRONT, a.copy(o.v).divideScalar(v)); D.scale.set(s, s, s * (1 + Math.min(3, v * 1.1))); sparks.draw(o);
      }
      for (let i = list.length - 1; i >= 0; i--) {
        const o = list[i]; if (looks - o.seen > 90) { drop(i); continue; }   // nobody asks for it any more
        const k = 1 - Math.exp(-dt * 9), far = o.p.distanceToSquared(o.to) > 9; if (far) o.p.copy(o.to); else o.p.lerp(o.to, k); let d = (o.face - o.yaw) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; o.yaw += far ? d : d * k; FLOAT[o.id](o, dt, now);
      }
      for (const p of all) p.end();
    }
    const clear = () => { for (const p of all) p.clear(); while (list.length) drop(list.length - 1); };
    return { fire, aura, step, clear, root, get size() { return { floating: list.length, flying: all.reduce((n, p) => n + p.m.count, 0) }; } };
  };
})();
