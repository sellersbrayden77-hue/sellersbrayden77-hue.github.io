/* PETS, PART 3: five more IMPOSSIBLE pets and nine Christmas pets (they have xmas: true).
   They go behind the first 91, because save games remember a pet by its number in the list. Always add new ones at the END. */
(function () {
  'use strict';
  const limbs = critterLimbs, U = UNIT_SHAPES, S = Math.sin, C = Math.cos, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

  /* ================= MORE LITTLE SHAPES for m.add. All of them are 1 big, flat ones look at you (+z). They stay sharp, they never melt ================= */
  const hard = (g) => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; }, tris = (p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return hard(g); };
  // a star with n points and a raised middle
  const spiky = (n, deep) => { const p = [], at = (i) => { const r = i % 2 ? deep : 1; return [S(i * PI / n) * r, C(i * PI / n) * r, 0]; }; for (let i = 0; i < n * 2; i++) p.push(0, 0, .5, ...at(i + 1), ...at(i), 0, 0, -.5, ...at(i), ...at(i + 1)); return tris(p); };
  // cut out of paper: a drawing with a bit of thickness
  const cut = (pts, round) => { const s = new THREE.Shape(); if (round) s.setFromPoints(new THREE.SplineCurve([...pts, pts[0]].map(p => new THREE.Vector2(p[0], p[1]))).getPoints(round)); else s.setFromPoints(pts.map(p => new THREE.Vector2(p[0], p[1]))); return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -.5); };
  // turned on a potter's wheel: [how wide, how high]
  const turned = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), n || 12);
  const drop = (n, k) => turned(Array.from({ length: k + 1 }, (_, i) => { const a = -PI / 2 + i / k * PI; return [Math.max(0, .77 * (1 - S(a)) * C(a)), S(a)]; }), n);
  // cloth and paper money: thin, with a wave in it
  const flag = (w, h) => { const g = new THREE.BoxGeometry(w, h, .10, 7, 1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + S(p.getX(i) * 5.5) * .22); g.computeVertexNormals(); return g; };
  // a rock with flat sides
  const chunk = () => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = .93 + .13 * S(x * 7.1 + y * 3.3 + 1) * C(z * 5.7 - y * 4.1); p.setXYZ(i, x * k, y * k, z * k); } return hard(g); };
  Object.assign(U, {
    orb: U.round, disc: new THREE.CylinderGeometry(1, 1, 1, 36), rail: new THREE.TorusGeometry(1, .013, 5, 44), bean: U.soft, pill: new THREE.CapsuleGeometry(1, 2, 4, 10),
    star: spiky(5, .48), flake: spiky(6, .22), dome: new THREE.SphereGeometry(1, 16, 7, 0, PI * 2, 0, PI / 2), drop: drop(9, 9), tear: drop(6, 5), dash: new THREE.CylinderGeometry(1, 1, 1, 6),
    slice: new THREE.SphereGeometry(1, 4, 7, -PI / 6, PI / 3, 0, PI / 2), coin: hard(turned([[0, -.32], [.72, -.32], [.80, -.5], [1, -.4], [1, .4], [.80, .5], [.72, .32], [0, .32]], 14).rotateX(PI / 2)),
    flag: flag(1, .62), note: flag(1, .5), coal: chunk(),
    bolt: cut([[.10, 1], [-.52, -.12], [-.06, -.12], [-.30, -1], [.52, .22], [.08, .22], [.50, 1]]), bell: turned([[0, 1], [.34, .95], [.52, .70], [.60, .10], [.74, -.45], [1, -.72], [1, -.86], [.86, -.86], [0, -.60]], 14)
  });
  // a banana that lies on its back like a smile, and its two brown ends
  { const N = 10, K = 7, bend = (a) => [S(a) * 1.05, .62 - C(a) * 1.05], tube = (a, b, w) => { const g = new THREE.CylinderGeometry(1, 1, 1, K, N, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i) + .5, q = a + (b - a) * t, [x, y] = bend(q), r = w(t), u = p.getX(i) * r, v = p.getZ(i) * r; p.setXYZ(i, x + u * S(-q), y + u * C(q), v); } g.computeVertexNormals(); return g; };
    U.nana = tube(1.02, -1.02, (t) => .30 * Math.pow(S(PI * (t * .80 + .10)), .62)); const a = tube(1.20, .98, (t) => .105 + t * .10).toNonIndexed(), b = tube(-.98, -1.12, (t) => .20 - t * .10).toNonIndexed(), cat = (k) => new THREE.Float32BufferAttribute([...a.attributes[k].array, ...b.attributes[k].array], 3); U.tips = new THREE.BufferGeometry(); U.tips.setAttribute('position', cat('position')); U.tips.setAttribute('normal', cat('normal')); }
  const nana = (m, x, y, z, s, rx, ry, rz, col) => { m.add('nana', col || '#ffd92e', x, y, z, s, s, s, rx, ry, rz, 0); m.add('tips', '#6b4a22', x, y, z, s, s, s, rx, ry, rz, 0); };
  // a smooth line through some points: icing, string, crayon. o.loop = closed, o.n = how smooth, o.k = how round, o.thin = flat like a pen line
  const line = (m, col, pts, r, o) => {
    o = o || {}; const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), !!o.loop), o.n || pts.length * 4, r, o.k || 5, !!o.loop), q = pts[pts.length >> 1], w = m.mover && m.mover('line', col, q[0], q[1], q[2], r, r, r); m.pt = w ? w.part : 0; const own = m.pt; if (o.thin) g.translate(0, 0, -q[2]).scale(1, 1, o.thin).translate(0, 0, q[2]); m.geo(g, col, null, 0);
    if (!o.loop && !o.thin) for (const p of [pts[0], pts[pts.length - 1]]) { m.pt = own; m.geo(U.crumb, col, new THREE.Matrix4().makeScale(r, r, r).setPosition(p[0], p[1], p[2]), 0); }
  };
  // turns a flat shape so that it looks in the direction n
  const aim = (n) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n)); return [e.x, e.y, e.z]; };
  // a ribbon bow
  const bow = (m, col, dark, x, y, z, s) => { for (const k of [1, -1]) { m.add('round', col, x + k * s * .56, y + s * .16, z, s * .56, s * .36, s * .25, 0, -k * .25, k * .32); m.add('round', dark, x + k * s * .60, y + s * .17, z + s * .13, s * .34, s * .19, s * .18, 0, -k * .25, k * .32); m.add('box', col, x + k * s * .30, y - s * .34, z + s * .02, s * .24, s * .62, s * .07, .12, 0, k * .50, 0); } m.add('round', dark, x, y + s * .04, z + s * .10, s * .20, s * .22, s * .20); };

  /* ================= THREE THINGS THE OLD PETS DID NOT NEED =================
     own: a face of its own (a drawing), so it is not one of the nine monkey faces
     along: the same moves as the body, for a face on a body that moves
     glass(m): clear glass around it, built like a pet. It costs one more mesh, so only use it when you really need it */
  const made = makeCritter, faces = critterFaces, dim = petGlow, jobs = [], mats = [], more = {}; let glassy = null;
  const sticker = (svg) => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const t = new THREE.CanvasTexture(cv); t.colorSpace = 'srgb'; const im = new Image(); jobs.push(new Promise((ok) => { im.onload = () => { cv.getContext('2d').drawImage(im, 0, 0, 256, 256); t.needsUpdate = true; ok(); }; im.onerror = ok; })); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="212 290 600 560" width="600" height="560">' + svg + '</svg>'); const f = new THREE.MeshLambertMaterial({ map: t, alphaTest: .5, emissive: '#554a40', emissiveMap: t }); mats.push(f); return f; };
  const extra = (kind, face) => {
    const c = CRITTERS[kind], e = more[kind] || (more[kind] = {}); if (!e.mat) {
      e.mat = c.own ? sticker(c.own) : face.material;
      if (c.along) { if (!c.own) mats.push(e.mat = e.mat.clone()); petMotion(e.mat); const go = e.mat.onBeforeCompile; e.mat.onBeforeCompile = (Q) => { go(Q); edgeLight(Q); }; e.mat.customProgramCacheKey = () => 'petface'; face.updateMatrix(); const g = face.geometry.clone().applyMatrix4(face.matrix), n = g.attributes.position.count, id = newPart({ x: face.position.x, y: face.position.y, z: face.position.z, n: 0 }, ...c.along); g.setAttribute('part', new THREE.Float32BufferAttribute(new Float32Array(n).fill(id + .99), 1)); g.computeBoundingSphere(); g.boundingSphere.radius += .4; e.geo = g; }
      if (c.glass) { const m = new Mesher(); c.glass(m); e.glass = m.build(); }
    } return e;
  };
  window.makeCritter = (kind, shine) => {
    const g = made(kind, shine), c = CRITTERS[kind]; if (!c.own && !c.along && !c.glass) return g; const big = g.children[0], f = big.children[1], e = extra(kind, f); f.material = e.mat;
    if (e.geo) { f.geometry = e.geo; f.position.set(0, 0, 0); f.rotation.set(0, 0, 0); f.scale.set(1, 1, 1); }
    if (e.glass) big.add(new THREE.Mesh(e.glass, glassy || (glassy = new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, opacity: .16, shininess: 120, specular: '#ffffff', depthWrite: false })))); return g;
  };
  window.critterFaces = () => { CRITTERS.forEach((c, i) => { if (c.own) makeCritter(i, 0); }); return Promise.all([faces(), ...jobs]); };
  let was = -1; const lit = new THREE.Color('#8f9a80'); window.petGlow = (k) => { dim(k); k = Math.round(k * 20) / 20; if (k === was) return; was = k; for (const f of mats) f.emissive.set('#554a40').lerp(lit, k * .8); };

  // Flat Matt turns around like a sign in the wind, the genie sways on his smoke
  const TURN = [1, 1, [0, 0, 0], 1.1, 0, 1.25, 0], SWAY = [1, 2, [0, .20, 0], 1.4, 0, .045, 0], HOVER = [3, 1, [0, 0, 0], 2, 0, .018, 0];
  const SNOW = '#d5e0ee', RED = '#d8323c', GOLD = '#ffc93a';
  CRITTERS.push(
    /* ================= IMPOSSIBLE ================= */
    // nobody can see him. The dashes show where he is, and you can see what he had for lunch
    { name: 'Invisi-Bill', rare: 8, rate: 3300000, flat: true, face: [.695, .10, .42, 0], tall: .42, own: '<g stroke="#4a2a1c" stroke-width="13"><circle cx="392" cy="500" r="92" fill="#fff"/><circle cx="632" cy="500" r="92" fill="#fff"/></g><g fill="#23130f"><circle cx="404" cy="508" r="42"/><circle cx="620" cy="508" r="42"/></g><g fill="#fff"><circle cx="419" cy="491" r="15"/><circle cx="635" cy="491" r="15"/></g><path d="M396 664Q512 712 628 664Q612 800 512 800Q412 800 396 664Z" fill="#6d2430" stroke="#4a2a1c" stroke-width="14" stroke-linejoin="round"/><path d="M412 676Q512 716 612 676L606 716Q512 750 418 716Z" fill="#fff"/><ellipse cx="512" cy="776" rx="50" ry="20" fill="#ff7f93"/>', build(m) {
      const D = '#c9d4e8', G = '#e9ecf4', dash = (x, y, turn) => m.add('dash', D, x, y, 0, .011, .050, .011, 0, 0, turn, 0), round = (x, y, r, n, from, to) => { for (let i = 0; i < n; i++) { const a = from + (to - from) * i / (n - 1); dash(x + S(a) * r, y + C(a) * r, -a - PI / 2); } };
      for (const s of [1, -1]) { round(0, .70, .265, 3, s * .98, s * 1.18); round(0, .70, .265, 4, s * 1.98, s * 2.72); round(s * .345, .725, .100, 7, s * -.62, s * 3.55); round(0, .345, .175, 5, s * 1.02, s * 2.92); dash(s * .118, .165, 0); dash(s * .235, .395, s * .95); dash(s * .300, .355, s * 1.25); dash(s * .365, .355, s * 1.75); }
      // propeller hat
      for (let i = 0; i < 6; i++) m.add('slice', ['#e8323c', '#ffd23f', '#2f8fe8'][i % 3], 0, .865, 0, .205, .165, .205, 0, i * PI / 3, 0, 0); m.add('tube', '#1c1620', 0, .866, 0, .199, .008, .199, 0, 0, 0, 0); m.add('orb', '#e8323c', 0, .868, .20, .15, .018, .10, .12, 0, 0, 0); m.add('orb', '#ffd23f', 0, 1.035, 0, .030, .026, .030, 0, 0, 0, 0); m.add('tube', '#59607a', 0, 1.07, 0, .010, .06, .010); for (const s of [1, -1]) m.add('orb', s > 0 ? '#e8323c' : '#2f8fe8', s * .085, 1.10, 0, .085, .010, .034, s * .5, 0, 0, 0); m.add('orb', '#ffd23f', 0, 1.10, 0, .024, .022, .024, 0, 0, 0, 0);
      // bow tie and sneakers
      for (const s of [1, -1]) { m.add('cone', '#2f8fe8', s * .075, .487, .10, .070, .125, .045, 0, 0, s * PI / 2); for (const [a, b] of [[.10, .02], [.105, -.03], [.065, .0]]) m.add('speck', '#ffe14d', s * a, .487 + b, .142 - Math.abs(a - .06) * .1, .011); } m.add('round', '#1f6fc0', 0, .487, .115, .034);
      for (const s of [1, -1]) { m.add('round', '#f1ece0', s * .135, .030, .055, .088, .030, .150); m.add('round', RED, s * .135, .075, .035, .078, .066, .125); m.add('round', '#f1ece0', s * .135, .062, .150, .060, .040, .045); m.add('tube', '#1c1620', s * .135, .137, -.025, .050, .012, .055); m.add('ring', '#f1ece0', s * .135, .138, -.025, .050, .055, .040, PI / 2); for (let i = 0; i < 3; i++) m.add('box', '#fffdf5', s * .135, .134 - i * .017, .045 + i * .030, .062, .010, .012, .5, 0, 0, 0); }
      // two gloves: one waves, one holds the next banana
      const cuff = (x, y) => { m.add('orb', '#cfd6e6', x, y, .05, .062, .026, .058, 0, 0, 0, 0); m.add('tube', '#1c1620', x, y - .022, .05, .042, .012, .040, 0, 0, 0, 0); };
      cuff(.43, .395); m.add('orb', G, .43, .480, .05, .072, .076, .046, 0, 0, 0, 0); for (const [x, y, r] of [[-.052, .098, .30], [.004, .114, -.02], [.058, .094, -.34]]) m.add('pill', G, .43 + x, .480 + y, .05, .026, .022, .026, 0, 0, r, 0); m.add('pill', G, .43 - .092, .482, .06, .024, .020, .024, 0, 0, 1.10, 0); for (const x of [-.026, .026]) m.add('box', '#9fa8bf', .43 + x, .497, .096, .007, .040, .006, 0, 0, 0, 0);
      cuff(-.43, .375); m.add('orb', G, -.43, .445, .05, .066, .060, .052, 0, 0, 0, 0); for (let i = 0; i < 3; i++) m.add('pill', G, -.425, .415 + i * .036, .100, .021, .018, .021, 0, 0, PI / 2, 0); m.add('pill', G, -.395, .500, .085, .022, .016, .022, 0, 0, .5, 0); nana(m, -.40, .555, .055, .105, 0, 0, -1.75);
      // lunch
      nana(m, 0, .345, 0, .100, 0, 0, .30);
    } },
    // you know what grown-ups say when they mean never
    { name: 'When Pigs Fly', rare: 8, rate: 5500000, face: [.850, .172, .31, 0], tall: .50, along: [(o) => [3, 1, [0, 0, 0], 2.4, 0, .032, 0]], build(m) {
      const P = '#f093a9', D = '#d96f8b', B = '#8d5630', W = '#e4e9f4', H = '#c78a45';
      // the pig
      m.add('round', P, 0, .42, -.03, .245, .215, .29); m.add('round', P, 0, .47, .19, .185, .165, .15); m.add('tube', D, 0, .435, .345, .088, .070, .074, PI / 2); for (const s of [1, -1]) { m.add('bean', '#8f3a55', s * .034, .437, .378, .017, .026, .010, 0, 0, 0, 0); m.add('bean', '#23130f', s * .098, .520, .312, .026, .032, .016, -.2, s * .3, 0, 0); m.add('speck', '#ffffff', s * .098 + .008, .533, .328, .010); m.add('cone', P, s * .145, .635, .165, .062, .13, .040, .25, 0, -s * .45); for (const z of [.10, -.20]) { m.add('round', P, s * .125, .245, z, .062, .080, .062); m.add('tube', D, s * .125, .178, z, .050, .034, .050); } }
      line(m, D, [[0, .46, -.30], [.03, .49, -.34], [.045, .53, -.36], [0, .555, -.38], [-.045, .53, -.40], [-.03, .485, -.42], [.02, .48, -.44]], .014, { n: 18 });
      // wings
      for (const s of [1, -1]) { for (let i = 0; i < 6; i++) { const a = .55 + i * .27, l = .175 - Math.abs(i - 1.5) * .014; m.add('bean', i % 2 ? '#cfd8ea' : W, s * (.215 + S(a) * l * 1.05), .50 + C(a) * l * 1.05, -.06 - i * .006, .042, l, .014, 0, 0, -s * a, 0); } m.add('bean', W, s * .245, .525, -.045, .070, .060, .030, 0, 0, 0, 0); }
      // the pilot: a leather cap, goggles, a red scarf. He steers with the ears
      m.add('round', B, 0, .660, -.10, .125, .125, .110); m.add('round', B, 0, .860, -.02, .185, .165, .165); m.add('round', H, 0, .965, -.040, .196, .145, .178); for (const s of [1, -1]) { m.add('round', B, s * .205, .845, -.03, .080, .090, .050); m.add('bean', '#ffb39a', s * .210, .845, .018, .052, .060, .012, 0, 0, 0, 0); m.add('tube', B, s * .135, .690, .035, .037, .17, .037, 1.15, 0, s * .25); m.add('bean', '#e39a68', s * .150, .665, .120, .050, .048, .048, 0, 0, 0, 0); m.add('round', '#6b3f22', s * .235, .335, .015, .050, .042, .080); m.add('tube', B, s * .215, .430, -.040, .042, .17, .046, 0, 0, s * .3); m.add('ring', '#59607a', s * .078, 1.055, .118, .058, .054, .045, -.50); m.add('bean', '#8fe0f5', s * .078, 1.055, .120, .052, .048, .026, -.50, 0, 0, 0); }
      m.add('tube', '#4a2f22', 0, .985, -.036, .201, .036, .184, .20, 0, 0, 0);
      m.add('ring', RED, 0, .715, -.05, .100, .092, .085, PI / 2 - .15); m.add('flag', RED, -.235, .730, -.17, .29, .14, .10, 0, .45, -.06, 0);
      // the clouds stay down there
      for (const [x, z, r] of [[0, 0, .17], [-.27, .06, .15], [.27, .05, .15], [.02, .22, .15], [0, -.22, .16], [-.42, -.02, .085], [.42, -.03, .085], [.19, .20, .10], [-.18, .20, .11], [-.2, -.16, .13], [.2, -.16, .13]]) m.add('round', '#b2c0da', x, r * .25 + .018, z, r, r * .25 + .018, r * .9);
    } },
    // it does not grow on trees. This one did not get the message
    { name: 'Money Tree', rare: 8, rate: 12000000, face: [.385, .205, .36, 6], tall: .50, build(m) {
      const B = '#7d4c2b', L = ['#2b8a45', '#379c50', '#48b05c'], top = [[0, .80, 0, .235, 1], [.24, .75, .02, .175, 0], [-.24, .75, .02, .175, 0], [.13, .73, -.19, .170, 0], [-.13, .73, -.19, .170, 0], [.12, .96, -.02, .165, 2], [-.12, .95, .03, .165, 2], [0, .76, .17, .150, 1], [0, 1.04, -.02, .120, 2]];
      m.add('cup', B, 0, .33, 0, .175, .62, .165, PI); m.add('round', B, 0, .36, .01, .185, .20, .175); for (let i = 0; i < 5; i++) { const a = i * 1.257 + .63; m.add('round', B, S(a) * .19, .035, C(a) * .17, .085, .045, .085); }
      for (const [x, y, z, r, c] of top) m.add('round', L[c], x, y, z, r, r * .84, r * .92);
      // money sits on top of the leaves, wherever there is room
      const coin = (x, y, z, s, e) => { m.add('coin', '#ffbe2a', x, y, z, s, s, s * .34, ...e, 0); m.add('star', '#fff0a8', x, y, z, s * .52, s * .52, s * .62, ...e, 0); }, spots = [];
      for (let i = 0; i < 260 && spots.length < 20; i++) { const [cx, cy, cz, r] = top[i % 9], h = .80 - 1.10 * ((i * .618) % 1), a = i * 2.4, q = Math.sqrt(1 - h * h), n = V(S(a) * q, h, C(a) * q), t = V(cx + n.x * r, cy + n.y * r * .84, cz + n.z * r * .92); if (top.some(([x, y, z, R], k) => k !== i % 9 && Math.hypot((t.x - x) / R, (t.y - y) / R / .84, (t.z - z) / R / .92) < 1.12) || spots.some(o => o.distanceTo(t) < .135)) continue; spots.push(t); n.y /= .84; n.normalize(); t.addScaledVector(n, .012); if (spots.length % 3) coin(t.x, t.y, t.z, .052, aim(n)); else { n.y = .1; n.normalize(); t.addScaledVector(n, .02); m.add('note', '#9fd596', t.x, t.y, t.z, .15, .15, .08, ...aim(n), 0); m.add('coin', '#2f7d45', t.x, t.y, t.z, .026, .026, .050, ...aim(n), 0); } }
      // some fall down all by themselves
      for (const [x, z, a] of [[.34, .15, .5], [-.35, .13, -.4], [.29, -.20, 2.6], [-.28, -.21, -2.6]]) coin(x, .60, z, .050, [0, a, 0]);
      for (const [x, z, h, a] of [[.27, .16, 0, 0], [.30, .15, 1, .4], [.38, .06, 0, .3], [-.29, .15, 0, .2], [-.38, .04, 0, 0], [-.35, .05, 1, .5]]) m.add('coin', '#ffbe2a', x, .010 + h * .020, z, .055, .055, .020, PI / 2, 0, a, 0);
      limbs(m, { ear: .235, earY: .49, arm: .20, armY: .36, foot: .11, fur: B });
    } },
    // a drawing that got up and left. From the side he is on a diet
    { name: 'Flat Matt', rare: 8, rate: 2200000, flat: true, face: [.735, .022, .40, 0], tall: .30, along: [(o) => TURN], own: '<g stroke="#3a2418" stroke-width="15" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="M392 440Q352 438 350 500Q352 560 394 560Q436 556 434 498Q432 442 392 440Z" fill="#fff"/><path d="M634 430Q584 432 586 500Q590 566 636 564Q684 560 682 494Q678 432 634 430Z" fill="#fff"/><path d="M340 392Q382 352 430 384M590 376Q640 340 686 380"/><path d="M372 648Q430 700 512 702Q600 700 656 636Q650 804 512 806Q384 800 372 648Z" fill="#c8384a"/><path d="M400 676L624 670L618 718L412 724Z" fill="#fff" stroke-width="9"/><path d="M496 598Q512 618 530 598"/></g><circle cx="406" cy="506" r="25" fill="#23130f"/><circle cx="622" cy="506" r="25" fill="#23130f"/><g stroke="#f07f8c" stroke-width="13" stroke-linecap="round" fill="none"><path d="M262 612L300 582M276 640L322 602M298 658L340 624"/><path d="M702 612L740 582M712 640L758 602M734 658L770 628"/></g>', build(m) {
      const K = '#3a2418', B = '#a8683a', T = '#f0cfa0', paper = '#f3ecdc', flat = (col, pts, z, d) => m.geo(cut(pts, 44), col, new THREE.Matrix4().makeScale(1, 1, d || .008).setPosition(0, 0, z), 0), oval = (x, y, a, b, w, n) => Array.from({ length: n || 12 }, (_, i) => { const q = i / (n || 12) * PI * 2, k = 1 + (w || 0) * S(q * 3 + x * 9 + y); return [x + S(q) * a * k, y + C(q) * b * k]; }), ink = (pts, z) => line(m, K, pts.map(p => [p[0], p[1], z]), .012, { loop: true, n: 44, k: 6, thin: .35 });
      const on = () => { const w = m.mover('paper', K, 0, .5, 0, 1, 1, 1); m.pt = w.part; }, head = oval(0, .73, .235, .225, .025), body = oval(.005, .33, .150, .205, .04), belly = oval(.01, .31, .095, .130, .03), ear = (s) => oval(s * .275, .745, .085, .095, .04, 9), leg = (s) => [[s * .035, .20], [s * .045, .05], [s * .085, .022], [s * .20, .020], [s * .225, .055], [s * .19, .090], [s * .125, .095], [s * .120, .20]], armL = [[-.10, .45], [-.24, .42], [-.36, .52], [-.43, .60], [-.47, .565], [-.42, .47], [-.30, .345], [-.12, .35]], armR = [[.10, .45], [.24, .37], [.34, .27], [.40, .245], [.405, .19], [.34, .18], [.27, .23], [.11, .34]], big = (pts, k) => { const c = pts.reduce((q, p) => [q[0] + p[0] / pts.length, q[1] + p[1] / pts.length], [0, 0]); return pts.map(p => { const x = p[0] - c[0], y = p[1] - c[1], l = Math.hypot(x, y) || 1; return [p[0] + x / l * k, p[1] + y / l * k]; }); };
      // the paper he is cut out of, the color (a bit over the line, as it should be) and the pen on top
      for (const p of [head, body, ear(1), ear(-1), leg(1), leg(-1), armL, armR]) { on(); flat(paper, big(p, .034), 0, .010); }
      const paint = (col, p, z) => { on(); flat(col, p.map(q => [q[0] + .010, q[1] - .008]), z, .004); };
      for (const p of [leg(1), leg(-1), armL, armR, ear(1), ear(-1)]) { paint(B, p, .008); ink(p, .010); } for (const s of [1, -1]) paint('#f5a08c', oval(s * .285, .740, .045, .055, .05, 8), .0105);
      paint(B, body, .016); paint(T, belly, .019); ink(body, .018);
      paint(B, head, .024); paint(T, [[0, .84], [.10, .885], [.185, .81], [.165, .72], [.18, .63], [.10, .555], [0, .545], [-.10, .555], [-.18, .63], [-.165, .72], [-.185, .81], [-.10, .885]], .027); ink(head, .027);
      for (const [x, y, q] of [[-.05, 1.035, -.03], [.0, 1.055, 0], [.05, 1.03, .04]]) line(m, K, [[x * .6, .945, .012], [x, .995, .012], [x + q, y, .012]], .011, { n: 6, k: 5, thin: .35 });
      for (const [x, y, r] of [[-.02, .60, .5], [.03, .60, -.6]]) m.add('box', '#d9c27a', x, y, -.0065, .26, .055, .003, 0, 0, r, 0);
      // the crayon he was made with
      m.add('tube', '#e8453c', .47, .215, .10, .044, .42, .044, 0, 0, -.10); m.add('cone', '#e8453c', .496, .470, .10, .040, .10, .040, 0, 0, -.10); m.add('tin', '#2b1a12', .459, .100, .10, .049, .026, .049, 0, 0, -.10, 0); m.add('tin', '#2b1a12', .484, .350, .10, .049, .026, .049, 0, 0, -.10, 0);
    } },
    // the oldest trick: the first wish is for more wishes
    { name: 'Unlimited Wishes', rare: 8, rate: 7200000, face: [.820, .195, .34, 0], tall: .68, along: [(o) => SWAY, (o) => HOVER], build(m) {
      const A = '#f0b52e', B = '#7a45d8', M = '#b45aea', R = '#e0406e';
      // the lamp
      m.add('tube', A, 0, .025, 0, .15, .05, .13); m.add('cone', A, 0, .075, 0, .10, .11, .09); m.add('round', A, 0, .165, 0, .245, .085, .150); for (let i = 0; i < 6; i++) { const q = i / 5; m.add('round', A, .19 + q * .235, .165 + q * q * .115, 0, .072 - q * .026, .062 - q * .022, .062 - q * .022); } m.add('ring', A, -.295, .185, 0, .085, .075, .070); for (let i = 0; i < 5; i++) { const a = (i - 2) * .55; m.add('bean', ['#ff4a6a', '#62d8ff', '#7dff9b'][i % 3], S(a) * .240, .165, C(a) * .148, .026, .026, .012, 0, a, 0, 0); }
      // smoke that turns into a monkey
      for (let i = 0; i < 9; i++) { const q = i / 8, a = q * 4.4; m.add('round', i % 2 ? B : M, S(a) * .060 * (1 - q * .5), .235 + q * .28, C(a) * .045 * (1 - q * .5), .060 + q * .090, .052, .054 + q * .070); } for (const k of [0, PI]) line(m, '#d9a0ff', Array.from({ length: 11 }, (_, i) => { const q = i / 10, a = k + q * 4.6; return [S(a) * (.095 + q * .125), .255 + q * .185, C(a) * (.090 + q * .105)]; }), .014, { n: 30, k: 5 });
      m.add('round', B, 0, .585, 0, .185, .125, .145); m.add('ring', R, 0, .465, .005, .110, .092, .075, PI / 2); for (const s of [1, -1]) { m.add('round', B, s * .205, .600, .020, .066, .066, .066); }
      m.add('round', B, 0, .825, 0, .200, .185, .175); for (const s of [1, -1]) { m.add('round', B, s * .240, .830, 0, .090, .100, .052); m.add('bean', '#ffb39a', s * .246, .830, .046, .058, .066, .014, 0, 0, 0, 0); m.add('hoop', GOLD, s * .285, .725, .02, .036, .038, .16); }
      // crossed arms with gold cuffs
      m.add('tube', B, -.130, .535, .125, .044, .17, .044, .55, 0, 1.05); m.add('tube', B, .130, .535, .125, .044, .17, .044, .55, 0, -1.05); m.add('pill', B, -.005, .505, .200, .042, .055, .040, 0, 0, 1.42, 0); m.add('pill', B, .005, .560, .185, .042, .050, .040, 0, 0, 1.72, 0); for (const [x, y, z] of [[.125, .528, .185], [-.125, .572, .165]]) { m.add('tin', GOLD, x * .82, y, z + .010, .049, .034, .047, 0, 0, 1.57, 0); m.add('bean', '#e39a68', x * 1.22, y + .004, z + .006, .044, .042, .040, 0, 0, 0, 0); }
      // turban with a jewel and a feather
      for (let i = 0; i < 3; i++) m.add('ring', i % 2 ? '#e7c98e' : '#f3dfb4', 0, .985 + i * .058, -.012, .140 - i * .038, .130 - i * .036, .135, PI / 2 + (i % 2 ? .10 : -.10), i % 2 ? .12 : -.12); m.add('round', '#f3dfb4', 0, 1.10, -.012, .075, .060, .070); m.add('orb', GOLD, 0, 1.030, .172, .046, .048, .020, -.2, 0, 0, 0); m.add('orb', '#ff3d63', 0, 1.030, .184, .030, .033, .020, -.2, 0, 0, 0); m.add('drop', '#4fd0e0', .035, 1.150, .110, .042, .105, .012, 0, 0, -.30, 0); m.add('drop', R, .029, 1.125, .121, .022, .062, .010, 0, 0, -.30, 0);
      for (const [x, y, z, s] of [[.44, .42, .02, .050], [-.43, .50, .04, .042], [.40, .66, -.10, .034]]) m.add('star', '#ffe07a', x, y, z, s, s, s * .5, 0, 0, .2, 0);
    } },

    /* ================= CHRISTMAS ================= */
    // for naughty monkeys only
    { name: 'Lump of Cole', rare: 0, rate: 1, xmas: true, face: [.345, .268, .37, 7], build(m) {
      m.add('coal', '#3a3945', 0, .335, 0, .305, .290, .265, 0, .3, 0, .16); m.add('coal', '#33323d', .20, .170, -.05, .150, .150, .160, 1, 0, 0, .16); m.add('coal', '#42414e', -.20, .155, -.03, .140, .135, .150, 0, 1, 1, .16);
      bow(m, RED, '#a81e2a', 0, .640, .03, .165); limbs(m, { ear: .295, earY: .50, arm: .27, armY: .30, foot: .12, fur: '#5b4038' });
    } },
    // a cookie with buttons made of candy
    { name: 'Ginger Brad', rare: 0, rate: 3, xmas: true, face: [.610, .100, .37, 0], build(m) {
      const B = '#b96f30', I = '#f3e6d2', z = .072, ice = (pts) => line(m, I, pts.map(p => [p[0], p[1], z]), .013, { k: 6 }), wave = (x, y, l, t) => Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - .5) * l, b = (i % 2 ? .014 : -.014); return [x + a * C(t) - b * S(t), y + a * S(t) + b * C(t)]; });
      m.add('tube', B, 0, .610, 0, .245, .140, .225, PI / 2); m.add('box', B, 0, .310, 0, .290, .300, .140); for (const s of [1, -1]) { m.add('tube', B, s * .240, .630 + .085, 0, .090, .120, .095, PI / 2); m.add('bean', '#f5b7a0', s * .262, .725, .062, .050, .055, .012, 0, 0, 0, 0); m.add('box', B, s * .235, .375, 0, .240, .135, .135, 0, 0, s * -.42); m.add('tube', B, s * .345, .325, 0, .073, .135, .073, PI / 2); m.add('box', B, s * .100, .130, 0, .135, .210, .140, 0, 0, s * .16); m.add('tube', B, s * .125, .073, .012, .078, .150, .073, PI / 2); ice(wave(s * .318, .335, .125, s * -1.95 + (s < 0 ? PI : 0))); ice(wave(s * .113, .130, .125, s * .16)); }
      for (let i = 0; i < 3; i++) m.add('dome', ['#e8323c', '#3fae5a', '#ffc21f'][i], 0, .365 - i * .078, .068, .028, .024, .028, PI / 2, 0, 0, 0);
      for (const s of [1, -1]) m.add('cone', RED, s * .048, .425, .080, .040, .075, .028, 0, 0, s * PI / 2, 0); m.add('bean', '#a81e2a', 0, .425, .092, .020, .022, .018, 0, 0, 0, 0);
    } },
    // Grandma made it. He has to wear it until January
    { name: 'Itchy Mitch', rare: 1, rate: 14, xmas: true, face: [.625, .188, .36, 1], build(m) {
      const R = '#c42f3a', N = '#2f7d4a', I = '#efe3cc', ring = (y, n, f) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; f(a, i, S(a) * .238, C(a) * .218, y); } };
      m.add('round', '#8d5630', 0, .635, 0, .215, .190, .185); m.add('tube', R, 0, .290, 0, .235, .340, .215); m.add('tube', N, 0, .110, 0, .238, .075, .218); m.add('ring', N, 0, .470, 0, .135, .125, .125, PI / 2); for (const s of [1, -1]) { m.add('tube', R, s * .300, .300, .020, .066, .200, .066, 0, 0, s * .75); m.add('tube', N, s * .365, .230, .020, .068, .050, .068, 0, 0, s * .75); }
      ring(.395, 26, (a, i, x, z, y) => m.add('box', I, x, y, z, .078, .017, .012, 0, a, i % 2 ? .75 : -.75, 0)); ring(.178, 26, (a, i, x, z, y) => m.add('box', '#ffc93a', x, y, z, .078, .017, .012, 0, a, i % 2 ? .75 : -.75, 0));
      // a banana, knitted in big stitches
      ['.......bb', 'b......yy', 'yy....yyy', 'yyyyyyyy.', '.yyyyyy..', '...yy....'].forEach((l, r) => [...l].forEach((q, k) => { if (q === '.') return; const a = (k - 4) * .112; m.add('box', q === 'b' ? '#6b4a22' : '#ffd92e', S(a) * .236, .348 - r * .025, C(a) * .216, .0245, .0235, .010, 0, a, 0, 0); }));
      ring(.445, 10, (a, i, x, z, y) => m.add('bean', ['#ffd23f', '#5cbcff', '#ff6a5a', '#7de08a'][i % 4], x * .86, y, z * .88, .024, .030, .024, 0, 0, 0, 0));
      limbs(m, { ear: .255, earY: .680, arm: .27, armY: .30, foot: .12 });
    } },
    // he stays green all year
    { name: 'Everett Green', rare: 2, rate: 44, xmas: true, face: [.440, .262, .35, 0, -.36], tall: .15, build(m) {
      const G = ['#23783f', '#2c8a4a', '#379b56'], L = ['#ff5a4a', '#ffd23f', '#5cbcff', '#ff8ac0', '#ffa02e'];
      [[.125, .345, .37, 9], [.365, .275, .33, 8], [.590, .200, .32, 6]].forEach(([y, r, h, n], k) => { m.add('cone', G[k], 0, y + h / 2, 0, r * .98, h, r * .92); for (let i = 0; i < n; i++) { const a = (i + k * .5) / n * PI * 2, x = S(a) * r * .90, z = C(a) * r * .85 - (k === 1 && C(a) > .5 ? .05 : 0); m.add('round', G[k], x, y + .018, z, .070 - k * .008, .046, .066 - k * .008); const b = a + PI / n; if (C(b) > .55 && k === 1) continue; m.add('bean', L[(i + k * 2) % 5], S(b) * r * .93, y + .035, C(b) * r * .88, .031, .034, .031, 0, 0, 0, 0); } });
      m.add('round', G[1], 0, .605, 0, .185, .090, .170); m.add('round', G[0], 0, .385, 0, .260, .090, .235);
      m.add('star', '#ffcf3a', 0, .975, 0, .115, .115, .070, 0, 0, 0, 0); limbs(m, { ear: .245, earY: .655, arm: .26, armY: .32, foot: .12 });
    } },
    // a present that raps
    { name: 'Gift Rapper', rare: 3, rate: 215, xmas: true, face: [.340, .238, .37, 4], tall: .1, flat: true, build(m) {
      const T = '#1d9a98', Y = '#ffc93a';
      m.add('box', T, 0, .300, 0, .490, .420, .440); m.add('box', '#17807f', 0, .540, 0, .550, .105, .500); for (const s of [1, -1]) { m.add('box', Y, s * .247, .300, 0, .012, .420, .095, 0, 0, 0, 0); m.add('box', Y, s * .277, .540, 0, .012, .108, .100, 0, 0, 0, 0); } for (const z of [.252, -.252]) m.add('box', Y, 0, .540, z, .100, .108, .010, 0, 0, 0, 0); m.add('box', Y, 0, .595, 0, .100, .010, .506, 0, 0, 0, 0); m.add('box', Y, 0, .594, 0, .556, .010, .100, 0, 0, 0, 0); m.add('box', Y, 0, .300, -.222, .095, .420, .010, 0, 0, 0, 0);
      bow(m, '#ff8a2c', '#d9641a', 0, .665, 0, .185);
      // gold chain, gold microphone
      for (let i = 0; i < 17; i++) { const a = (i / 16 - .5) * 2.7; m.add('pea', i % 2 ? '#ffd65a' : '#f0b01e', S(a) * .205, .300 - C(a) * .185, .262 + C(a) * .018, .025, .025, .020, 0, 0, 0, 0); } m.add('coin', '#ffc02e', 0, .098, .292, .068, .068, .028, 0, 0, 0, 0); m.add('star', '#fff3b8', 0, .098, .302, .040, .040, .024, 0, 0, 0, 0);
      m.add('tube', '#8d5630', -.310, .330, .060, .038, .160, .038, .5, 0, 1.0); m.add('round', '#e39a68', -.375, .365, .120, .056); m.add('tin', '#2b2730', -.375, .400, .130, .022, .130, .022, .25, 0, -.35, 0); m.add('tin', Y, -.350, .468, .148, .032, .020, .032, .25, 0, -.35, 0); m.add('ball', '#c3ccd8', -.340, .505, .158, .046, .046, .046, 0, 0, 0, .25);
      m.add('tube', '#8d5630', .310, .280, .020, .038, .170, .038, 0, 0, .75); m.add('round', '#e39a68', .375, .215, .025, .056);
      for (const [x, y] of [[-.43, .62], [.40, .58], [.33, .80]]) { m.add('bean', '#ffe14d', x, y, .02, .036, .028, .020, 0, 0, .3, 0); m.add('dash', '#ffe14d', x + .031, y + .070, .02, .008, .140, .008, 0, 0, 0, 0); m.add('box', '#ffe14d', x + .056, y + .125, .02, .058, .026, .012, 0, 0, -.45, 0); }
      for (const s of [1, -1]) { m.add('round', '#f1ece0', s * .125, .028, .075, .095, .032, .150); m.add('round', RED, s * .125, .070, .055, .078, .050, .120); } limbs(m, { ear: .305, earY: .520, arm: .02, armY: .30, foot: .11 });
    } },
    // stuck since the 24th. And somebody lit the fire
    { name: 'Chimpney', rare: 4, rate: 1250, xmas: true, face: [.885, .188, .33, 3], tall: .3, build(m) {
      const Q = '#a5483a', B = '#8d5630', bricks = ['#b5503f', '#a24334', '#c05f4b'];
      for (const s of [1, -1]) m.add('box', Q, s * .215, .165, 0, .130, .330, .430); m.add('box', '#2a1a16', 0, .165, -.140, .420, .330, .150); m.add('box', Q, 0, .455, 0, .560, .270, .430);
      for (let r = 0; r < 8; r++) for (let k = 0; k < 5; k++) { const x = (k - 2 + (r % 2 ? .25 : -.25)) * .124, y = .040 + r * .072, w = Math.min(.114, .560 - Math.abs(x) * 2); if (w > .04) { if (y > .33 || Math.abs(x) - w / 2 > .145) m.add('box', bricks[(r * 3 + k) % 3], x, y, .216, w, .062, .014, 0, 0, 0, 0); m.add('box', bricks[(r + k) % 3], x, y, -.216, w, .062, .014, 0, 0, 0, 0); } if (k < 4) for (const s of [1, -1]) m.add('box', bricks[(r + k * 2) % 3], s * .281, y, (k - 1.5) * .108, .014, .062, .098, 0, 0, 0, 0); }
      // fire, and his feet right above it
      for (const s of [1, -1]) m.add('tube', '#5b3420', 0, .035, .110, .037, .240, .037, 0, s * .4, PI / 2); for (const [x, z, h, c] of [[-.075, .11, .085, '#ff6a1f'], [.075, .11, .080, '#ff6a1f'], [0, .10, .105, '#ff8a2c'], [-.035, .15, .058, '#ffd23f'], [.040, .15, .052, '#ffd23f']]) m.add('drop', c, x, .045 + h, z, h * .52, h, h * .45, 0, 0, 0, 0); for (const s of [1, -1]) { m.add('pill', B, s * .070, .290, .130, .036, .030, .036, 0, 0, 0, 0); m.add('orb', B, s * .070, .235, .155, .058, .034, .078, .2, 0, 0, 0); }
      // mantel with stockings
      m.add('box', '#7a5a48', 0, .355, .245, .600, .048, .095); for (const s of [1, -1]) { const c = s > 0 ? '#3f9a55' : RED; m.add('tin', c, s * .215, .255, .270, .034, .100, .026, 0, 0, 0, 0); m.add('orb', c, s * .215 + .016, .200, .272, .050, .031, .026, 0, 0, 0, 0); m.add('tin', '#efe6da', s * .215, .312, .270, .040, .032, .032, 0, 0, 0, 0); }
      m.add('box', '#8a7f7c', 0, .625, 0, .640, .080, .510); m.add('box', SNOW, 0, .675, 0, .610, .055, .480); for (const [x, z, r] of [[-.26, .20, .075], [.24, .21, .085], [.02, .23, .070], [-.27, -.14, .08], [.28, -.10, .075], [-.14, .22, .06]]) m.add('round', SNOW, x, .655, z, r, .055, r * .7);
      // the monkey
      m.add('round', B, 0, .725, 0, .170, .110, .150); m.add('round', B, 0, .885, 0, .195, .175, .170); for (const s of [1, -1]) { m.add('tube', B, s * .210, .750, .060, .040, .170, .040, .5, 0, s * 1.05); m.add('round', '#e39a68', s * .280, .720, .120, .058, .050, .058); m.add('round', B, s * .235, .880, 0, .085, .095, .052); m.add('bean', '#ffb39a', s * .240, .880, .046, .055, .062, .014, 0, 0, 0, 0); }
      m.add('cone', RED, .010, 1.105, -.020, .165, .220, .155, 0, 0, -.12); m.add('round', RED, .100, 1.170, -.020, .085, .055, .070, 0, 0, -.7); m.add('ring', '#e6e0dc', 0, 1.025, -.010, .140, .130, .095, PI / 2); m.add('round', '#e6e0dc', .185, 1.115, -.015, .052);
      for (const [x, y, z, r] of [[-.17, .78, -.17, .060], [-.21, .80, -.15, .050], [-.13, .80, -.20, .055], [.17, .78, -.18, .055]]) m.add('pea', '#8f93a3', x, y, z, r, r, r, 0, 0, 0, 0);
    } },
    // rain, dear
    { name: 'Rain Deer', rare: 5, rate: 9400, xmas: true, face: [.585, .216, .36, 5], tall: .35, build(m) {
      const Y = '#efb92a', A = '#8a5a34';
      m.add('cup', Y, 0, .260, 0, .235, .350, .215, PI); m.add('round', Y, 0, .400, 0, .190, .110, .180); m.add('round', Y, 0, .590, -.040, .245, .215, .195); m.add('round', '#a06a3c', 0, .585, .035, .205, .185, .165); m.add('tube', '#d99a1c', 0, .110, 0, .240, .030, .220); m.add('box', '#d99a1c', 0, .250, .196, .016, .260, .020, -.12, 0, 0, 0); for (let i = 0; i < 3; i++) m.add('bean', '#5b3420', .035, .345 - i * .085, .195 + i * .010, .018, .018, .012, 0, 0, 0, 0);
      for (const s of [1, -1]) { line(m, A, [[s * .110, .760, -.03], [s * .150, .850, -.03], [s * .250, .910, -.03], [s * .320, 1.000, -.02]], .025, { k: 7, n: 12 }); line(m, A, [[s * .165, .860, -.03], [s * .165, .930, -.02], [s * .150, .985, -.01]], .021, { k: 6, n: 6 }); line(m, A, [[s * .255, .912, -.03], [s * .335, .905, -.02], [s * .395, .940, -.01]], .020, { k: 6, n: 6 }); m.add('dash', '#8d99ae', s * .345, .870, -.02, .004, .050, .004); m.add('orb', s > 0 ? RED : '#3f9a55', s * .345, .815, -.02, .040, .040, .040, 0, 0, 0, 0); m.add('tin', GOLD, s * .345, .855, -.02, .014, .016, .014); m.add('orb', '#a06a3c', s * .285, .665, -.02, .095, .042, .030, 0, 0, s * .35, 0); m.add('bean', '#ffb39a', s * .290, .665, .006, .065, .025, .010, 0, 0, s * .35, 0);
        m.add('tube', Y, s * .280, .315, .020, .055, .170, .055, 0, 0, s * .75); m.add('round', '#e39a68', s * .358, .235, .020, .056); m.add('round', RED, s * .110, .045, .050, .085, .048, .125); m.add('tube', RED, s * .110, .095, .010, .066, .080, .066); }
      // his own little cloud
      for (const [x, y, z, r] of [[0, 1.125, 0, .150], [.17, 1.100, 0, .125], [-.17, 1.100, 0, .125], [.29, 1.085, 0, .085], [-.29, 1.085, 0, .085], [.08, 1.165, -.05, .115], [-.09, 1.160, .04, .115], [0, 1.09, .11, .10], [0, 1.09, -.11, .10]]) m.add('round', y > 1.12 ? '#8792ab' : '#6d7890', x, y, z, r, r * .72, r * .95);
      for (let i = 0; i < 14; i++) { const a = .75 + i / 13 * (PI * 2 - 1.5), r = .33 + (i % 3) * .035; m.add('tear', '#58b4ee', S(a) * r, 1.02, C(a) * r * .8, .015, .038, .015, 0, 0, 0, 0); }
      m.add('disc', '#4b97d0', 0, .006, .01, .440, .012, .330, 0, 0, 0, 0); for (const [x, z, r] of [[.32, .10, .055], [-.33, .03, .050], [.10, .26, .045]]) m.add('hoop', '#a9dcf7', x, .018, z, r, r, .05, PI / 2, 0, 0, 0);
    } },
    // abominable? No. Abdominal
    { name: 'Abdominal Snowman', rare: 6, rate: 110000, xmas: true, face: [.825, .188, .34, 8], tall: .47, build(m) {
      const F = '#b4cbe6', K = '#759fd6', R = '#cf3340';
      m.add('round', F, 0, .555, -.02, .270, .165, .165); m.add('round', F, 0, .390, -.01, .205, .170, .150); m.add('round', R, 0, .240, 0, .205, .095, .155); for (const s of [1, -1]) { m.add('tube', R, s * .110, .180, 0, .098, .110, .100); m.add('tube', '#e6e0dc', s * .110, .130, 0, .104, .040, .106); m.add('round', F, s * .125, .060, .045, .115, .062, .150); m.add('round', K, s * .092, .565, .110, .100, .070, .065); for (let i = 0; i < 3; i++) m.add('orb', '#7ba3d9', s * .053, .463 - i * .064, .138 - i * .003, .051, .034, .036, 0, s * .2, 0, 0); }
      m.add('tube', '#e6e0dc', 0, .305, 0, .206, .036, .156); m.add('box', GOLD, 0, .302, .156, .075, .050, .022, 0, 0, 0, 0);
      m.add('round', F, 0, .815, -.01, .205, .190, .170); m.add('cone', F, 0, 1.010, -.02, .070, .110, .060); for (const s of [1, -1]) { m.add('cone', F, s * .070, .985, -.02, .055, .100, .050, 0, 0, -s * .5); m.add('round', F, s * .215, .800, -.01, .070, .085, .050); m.add('bean', '#ffb39a', s * .220, .800, .036, .044, .055, .014, 0, 0, 0, 0); }
      // big arms, and Christmas balls for weights
      for (const s of [1, -1]) { m.add('round', F, s * .285, .620, -.02, .100, .095, .095); m.add('round', F, s * .345, .745, -.02, .072, .125, .074, 0, 0, -s * .35); m.add('round', F, s * .350, .930, -.02, .056, .130, .058, 0, 0, s * .12); m.add('round', '#e39a68', s * .335, 1.075, -.01, .062, .058, .066); m.add('tube', R, s * .342, .995, -.02, .063, .040, .064); m.add('orb', s > 0 ? '#c42f3a' : '#2f8a4a', s * .445, 1.080, -.01, .105, .105, .105, 0, 0, 0, 0); m.add('tin', GOLD, s * .445, 1.190, -.01, .032, .036, .032, 0, 0, 0, 0); m.add('hoop', GOLD, s * .445, 1.216, -.01, .020, .022, .06); m.add('hoop', '#f1ece0', s * .445, 1.080, -.01, .105, .105, .10, PI / 2, 0, 0, 0); }
      for (let i = 0; i < 9; i++) m.add('tin', i % 2 ? R : '#f1ece0', (i - 4) * .078, 1.080, -.01, .021, .080, .021, 0, 0, PI / 2, 0);
      for (const [x, y, z] of [[-.46, .52, .06], [.47, .44, .02], [.44, .80, -.12]]) m.add('flake', '#e2eefb', x, y, z, .055, .055, .020, 0, 0, 0, 0);
    } },
    // shake it and it is the 25th again
    { name: 'Christmas Every Day', rare: 8, rate: 9500000, xmas: true, face: [.700, .165, .31, 0], tall: .32, build(m) {
      const B = '#8d5630', W = '#7a3a26', y0 = .395;
      // the stand with 25 on it, forever
      m.add('disc', '#c3d0e3', 0, .022, 0, .490, .044, .490, 0, 0, 0, 0); m.add('tube', W, 0, .110, 0, .330, .160, .315); m.add('disc', GOLD, 0, .195, 0, .345, .030, .330, 0, 0, 0, 0); m.add('tube', W, 0, .235, 0, .300, .070, .285); m.add('disc', GOLD, 0, .275, 0, .310, .024, .295, 0, 0, 0, 0);
      m.add('box', '#f1ece0', 0, .135, .322, .180, .120, .020, 0, 0, 0, 0); m.add('box', RED, 0, .180, .324, .182, .034, .024, 0, 0, 0, 0); const n = (x, bars) => bars.forEach(([a, b, w, h]) => m.add('box', '#2b1a12', x + a * .018, .117 + b * .028, .334, w ? .046 : .012, h ? .034 : .011, .006, 0, 0, 0, 0)); n(-.036, [[0, 1, 1, 0], [1, .5, 0, 1], [0, 0, 1, 0], [-1, -.5, 0, 1], [0, -1, 1, 0]]); n(.036, [[0, 1, 1, 0], [-1, .5, 0, 1], [0, 0, 1, 0], [1, -.5, 0, 1], [0, -1, 1, 0]]);
      // the train goes round and round
      for (const r of [.385, .435]) m.add('rail', '#4a4458', 0, .046, 0, r, r, 1, PI / 2, 0, 0, 0);
      const cart = (a, f) => f((kind, col, x, y, z, sx, sy, sz, rx) => { const r = .410 + x; m.add(kind, col, S(a) * r + C(a) * z, .050 + y, C(a) * r - S(a) * z, sx, sy, sz, rx || 0, a, 0, 0); });
      cart(1.75, (c) => { c('box', RED, 0, .045, 0, .070, .045, .130); c('box', '#2f8a4a', 0, .085, -.038, .074, .060, .050); c('tin', '#2b2730', 0, .092, .035, .014, .045, .014); c('dome', GOLD, 0, .068, .010, .022, .022, .022); }); [[1.36, '#3f7fd0', '#ffd23f'], [.99, '#2f8a4a', '#ff8ac0']].forEach(([a, p, q]) => cart(a, (c) => { c('box', p, 0, .040, 0, .070, .036, .110); c('box', q, 0, .078, 0, .052, .044, .075); c('box', '#fff3d6', 0, .080, 0, .054, .046, .014); }));
      // inside: snow, a house, trees and a very happy monkey
      m.add('round', SNOW, 0, .325, 0, .300, .090, .290); m.add('box', '#96562f', -.205, .470, -.120, .150, .140, .130, 0, .35, 0); for (const s of [1, -1]) m.add('box', '#dbe5f1', -.205 + s * .044, .568, -.120 - s * .015, .125, .040, .170, 0, .35, -s * .75, 0); m.add('box', '#ffd65a', -.185, .470, -.048, .050, .050, .010, 0, .35, 0, 0); m.add('box', '#7a4326', -.265, .625, -.150, .034, .090, .034, 0, .35, 0, 0);
      [[.215, -.100, 1], [.105, -.215, .85]].forEach(([x, z, s]) => { for (let i = 0; i < 3; i++) m.add('cone', ['#23783f', '#2c8a4a', '#379b56'][i], x, y0 + (.075 + i * .085) * s, z, (.105 - i * .024) * s, .130 * s, (.105 - i * .024) * s, 0, 0, 0, 0); for (let i = 0; i < 5; i++) m.add('pea', ['#ff5a4a', '#ffd23f', '#5cbcff'][i % 3], x + S(i * 2.4) * (.085 - i * .010) * s, y0 + (.050 + i * .046) * s, z + Math.abs(C(i * 2.4)) * (.085 - i * .010) * s, .014, .014, .014, 0, 0, 0, 0); m.add('star', '#ffcf3a', x, y0 + .330 * s, z, .030, .030, .020, 0, 0, 0, 0); });
      m.add('round', B, 0, .480, .040, .105, .110, .090); m.add('round', B, 0, .695, .020, .170, .155, .140); m.add('ring', RED, 0, .565, .040, .078, .074, .070, PI / 2); for (const s of [1, -1]) { m.add('round', B, s * .195, .690, .010, .065, .075, .045); m.add('bean', '#ffb39a', s * .198, .690, .052, .042, .050, .012, 0, 0, 0, 0); m.add('tube', B, s * .125, .530, .050, .037, .110, .037, 0, 0, -s * 1.1); m.add('bean', '#3f9a55', s * .185, .565, .055, .042, .042, .042, 0, 0, 0, 0); m.add('round', B, s * .062, .400, .085, .050, .037, .072); }
      m.add('cone', RED, .010, .885, .010, .125, .165, .115, 0, 0, -.15); m.add('ring', '#e6e0dc', 0, .820, .015, .108, .098, .085, PI / 2); m.add('orb', '#e6e0dc', .030, .975, .010, .036, .036, .036, 0, 0, 0, 0);
      for (let i = 0; i < 30; i++) { const a = i * 2.4, r = .08 + (i % 5) * .038, x = S(a) * r, z = C(a) * r; if (z > .10 && Math.abs(x) < .20) continue; m.add('speck', '#eef4fc', x, .97 - (i % 4) * .03, z, .019, .019, .019, 0, 0, 0, 0); }
      for (const p of [[[-.255, .880, .205], [-.300, .800, .215], [-.325, .710, .220], [-.325, .630, .220]], [[-.185, .955, .205], [-.215, .925, .205]]]) line(m, '#e8f2fd', p, .010, { n: 8, k: 5 });
    }, glass(m) { m.geo(new THREE.SphereGeometry(.400, 30, 20, 0, PI * 2, 0, 2.30), '#cfe8ff', new THREE.Matrix4().makeTranslation(0, .660, 0), 0); } }
  );
  weighCritters();

  /* ================= WHAT MOVES (how it works: moves.js) ================= */
  const { swing, spin, bob, pulse, stretch, rise, fall, wave, flame, twinkle } = PETMOVE, sg = (o) => o.x < 0 ? -1 : 1, FLY = () => [3, 1, [0, 0, 0], 2.4, 0, .032, 0], NOTES = [[-.43, .62], [.40, .58], [.33, .80]];
  Object.assign(PETMOVES, {
    'Invisi-Bill': { r: [[(o) => o.y > 1.085, spin('y', 9)], [(o) => o.x > .33 && o.y > .36 && o.kind !== 'dash', swing('z', .30, 5, [.43, .37, .05], 0)], [(o) => Math.abs(o.x) < .01 && /^(nana|tips)$/.test(o.kind), swing('z', .35, 2, null, 0)]] },
    'When Pigs Fly': { r: [['#b2c0da', () => [0, 0, [0, 0, 0], 0, 0, 0, 0]], [(o) => /^#(e4e9f4|cfd8ea)$/.test(o.col), swing('z', .40, 8, (o) => [sg(o) * .20, .50, -.06], (o) => sg(o) * 1.57), FLY], [(o) => o.kind === 'line', spin('z', 9, [0, .50, 0]), FLY], [(o) => o.kind === 'flag', wave('z', .30, 6, [-.09, .73, -.12]), FLY], [() => true, FLY]] },
    'Money Tree': { r: [[(o) => o.y === .60, spin('y', 4, (o) => [o.x, 0, o.z]), fall(.56, .38, (o) => Math.floor(o.n / 2) * 1.57)], [(o) => o.kind === 'note' || o.col === '#2f7d45', swing('z', .22, 2.6, (o) => [o.x, o.y + .05, o.z], (o) => Math.floor(o.n / 2) * 1.7)]] },
    'Flat Matt': { r: [[(o) => o.z < .05, () => TURN]] },
    'Unlimited Wishes': { r: [['#ffe07a', spin('y', 1.1), bob('y', .04, 2.4, (o) => o.n * 2)], [(o) => o.kind === 'line', spin('y', 2.2), () => SWAY], [(o) => o.y > .23 && o.col !== '#f0b52e', () => SWAY, () => HOVER]] },
    'Itchy Mitch': { r: [[(o) => o.y === .445, pulse(.30, 5, (o) => o.n * 1.57)]] },
    'Everett Green': { r: [[(o) => o.kind === 'bean', twinkle(1.8, (o) => o.n % 3 * 1.05)], [(o) => o.kind === 'star', spin('y', 1.3)]] },
    'Gift Rapper': { r: [['#ffe14d', rise(.34, .4, (o) => Math.floor(o.n / 3) * 2.1, (o) => [...NOTES[Math.floor(o.n / 3)], .02])], [(o) => o.y < .11 && o.y > .09, swing('z', .14, 5, [0, .30, .29], 0)], [(o) => /^#(ff8a2c|d9641a)$/.test(o.col), bob('y', .014, 10, 0)]] },
    'Chimpney': { r: [[(o) => o.kind === 'drop', flame(.32, 9)], [(o) => o.y < .30 && o.y > .2 && o.z > .1 && o.col === '#8d5630', swing('x', .38, 9, (o) => [o.x, .34, .12], (o) => sg(o) * 1.57)], ['#8f93a3', rise(.42, .32, (o) => o.n * 1.57)]] },
    'Rain Deer': { r: [[(o) => o.kind === 'tear', fall(.98, .85, (o) => o.n * 2.4)], ['#a9dcf7', pulse(.55, 2.6)], [(o) => Math.abs(o.x) === .345, swing('z', .28, 2.4, (o) => [o.x, .90, -.02], (o) => sg(o))]] },
    'Abdominal Snowman': { r: [[(o) => o.kind === 'flake', twinkle(2.2), spin('z', .9, (o) => [o.x, o.y, o.z])], [(o) => o.y > 1.06, bob('y', .040, 3.2, 0)], [(o) => Math.abs(o.x) > .30 && o.y > .7, stretch(.088, 3.2, [0, .62, 0], 0)]] },
    'Christmas Every Day': { r: [[(o) => o.kind === 'speck', fall(.48, .20)], [(o) => o.y < .17 && Math.hypot(o.x, o.z) > .36, spin('y', .8)], [(o) => o.kind === 'pea', twinkle(1.8, (o) => o.n * 1.05)]] }
  });

  Object.assign(SAYINGS, {
    'Invisi-Bill': ['You can not see me. Stop it.', 'I won hide and seek. In 1994.', 'Does this hat make me look visible?'], 'When Pigs Fly': ['You said NEVER. Look up.', 'Oink oink, this is your captain', 'You owe me a pony now'], 'Money Tree': ['Your dad was wrong', 'Please do not shake me', 'I leaf you some cash'], 'Flat Matt': ['This is my good side. I have one.', 'I am on a paper diet', 'Please do not fold me'], 'Unlimited Wishes': ['Wish number one: more wishes', 'No refunds on wishes', 'It is very small in there'],
    'Lump of Cole': ['You know what you did', 'I am a diamond. In a million years.'], 'Ginger Brad': ['Do not dip me', 'I run fast. I have to.'], 'Itchy Mitch': ['Grandma made it. Help.', 'It has a banana on it. A BANANA.'], 'Everett Green': ['Who is under me? Presents?', 'I needle little hug'], 'Gift Rapper': ['Yo, I got wrapped', 'Check the bow, bro', 'You can not return me'], 'Chimpney': ['Who lit the FIRE?', 'I ate one cookie. ONE.', 'Warm feet. TOO warm.'], 'Rain Deer': ['Wet. Always wet.', 'Take an umbrella, dear'], 'Abdominal Snowman': ['Do you even lift, snow?', 'My abs are ice cold', 'Never skip sled day'], 'Christmas Every Day': ['It is the 25th. Again.', 'WHO KEEPS SHAKING ME', 'I have 9000 socks']
  });
})();
