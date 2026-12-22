/* =====================================================================
   MONKEYTG  -  simple goofy monkey on a spring, player model for three.js
   Works with the plain <script> three.js builds (r128 up to r159) and
   with modules too. No files to load, so it runs from a local .html.

   QUICK START
     const monkey = createMonkeyTG(THREE);
     scene.add(monkey.group);          // he faces +Z, feet at y = 0
     monkey.play('Run');               // Idle Walk Run Jump Fall Climb Tag ChestBeat
     monkey.update(dt);                // every frame, dt in seconds

   PLAYER STUFF
     monkey.setFur('#e2574c');         // change fur color
     monkey.setTrim('#39c46b');        // change spring-foot color
     monkey.setFirstPerson(true);      // hides his head so the camera can sit there
     monkey.eyePosition(vec3);         // world spot for a first-person camera
     monkey.reach('L', point);         // after update(): puts a hand on a world point
     monkey.setBase(point);           // after update(): puts his spring foot on a world point
     monkey.setFace(picture);         // image, canvas or video, already loaded: sticks it on his face
     monkey.setHat(false);            // banana hat on or off
     monkey.setArm('L', false);       // that arm is gone. true = it grew back
     monkey.speed.Walk / .Run          // metres per second the feet match
     monkey.radius / .height           // capsule collider size
   ===================================================================== */
(function (root) {
  'use strict';

  function createMonkeyTG(THREE, options) {
    options = options || {};
    const REV = parseInt(THREE.REVISION, 10);
    const LINEAR = REV >= 152;           // newer three.js wants linear vertex colors
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const srgb = (h) => {
      const n = typeof h === 'string' ? parseInt(h.replace('#', ''), 16) : h;
      const c = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
      return LINEAR ? c.map(v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)) : c;
    };
    const mul = (c, k) => c.map(v => Math.min(1, v * k));
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

    /* ---------- colors ---------- */
    const C = {
      face: srgb('#ffdcb0'), lip: srgb('#ffb39a'), hand: srgb('#e39a68'), handDk: srgb('#c97f52'),
      white: srgb('#fffdf4'), black: srgb('#1c1620'), brow: srgb('#3a2430'), mouth: srgb('#5a1626'), tongue: srgb('#ff6f91'),
      tooth: srgb('#fff6dc'), gold: srgb('#ffc21f'), peel: srgb('#ffd92e'), peelIn: srgb('#fff3b8'), stem: srgb('#6b4a22'),
      steel: srgb('#c9d2dc'), steelDk: srgb('#8d9aa8'), sole: srgb('#2b2a33')
    };
    // Fur is stored as light/dark steps so one color change recolors all of him.
    const F = LINEAR
      ? { main: .52, dark: .33, deep: .22, saddle: 1, mid: .70 }
      : { main: .74, dark: .60, deep: .50, saddle: 1, mid: .86 };

    /* ---------- skeleton (bind pose, metres, L = +X) ---------- */
    const BONES = [
      ['Hips', null, 0, .60, -.08], ['Spine', 'Hips', 0, .74, -.07], ['Chest', 'Spine', 0, .94, -.03],
      ['Neck', 'Chest', 0, 1.20, .04], ['Head', 'Neck', 0, 1.28, .08],
      ['Base', 'Hips', 0, 0, -.08]                       // the spring's foot
    ];
    const SIDE = [
      ['UpperArm', 'Chest', .325, 1.08, -.01], ['LowerArm', 'UpperArm', .590, .765, -.03],
      ['Hand', 'LowerArm', .840, .455, .0], ['Fingers', 'Hand', .928, .346, .0],
      ['FingerTips', 'Fingers', .978, .284, .0], ['Thumb', 'Hand', .862, .410, .062]
    ];
    const shared = { Chest: 1 };
    for (const [S, s] of [['L', 1], ['R', -1]])
      for (const [n, p, x, y, z] of SIDE) BONES.push([n + '_' + S, shared[p] ? p : p + '_' + S, x * s, y, z]);

    const bones = {}, bind = {}, boneList = [], boneIx = {};
    for (const [n, p, x, y, z] of BONES) {
      const b = new THREE.Bone();
      b.name = n; bind[n] = V(x, y, z);
      b.position.copy(bind[n]); if (p) { b.position.sub(bind[p]); bones[p].add(b); }
      boneIx[n] = boneList.length; bones[n] = b; boneList.push(b);
    }

    /* ---------- mesh builder ---------- */
    const KIT = root.MONKEY_KIT;           // everything that is the same for every monkey is built once and then shared
    const bufs = {}; for (const n of ['Fur', 'Details', 'Hat']) bufs[n] = { p: [], c: [], i: [], w: [] };
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // vertex = { v:[x,y,z], w:{Bone:weight} }   inside = point the face must look away from
    function tri(mat, a, b, c, inside, col) {
      if (KIT) return;
      const A = V(...a.v), B = V(...b.v), D = V(...c.v);
      const n = V().subVectors(B, A).cross(V().subVectors(D, A));
      if (n.lengthSq() < 1e-14) return;
      const mid = V().add(A).add(B).add(D).multiplyScalar(1 / 3);
      if (inside && n.dot(mid.clone().sub(V(...inside))) < 0) { const t = b; b = c; c = t; n.negate(); }
      n.normalize();
      let k = typeof col === 'function' ? col(mid, n) : col;
      if (k.mat) { mat = k.mat; k = k.col; }
      if (typeof k === 'number') k = [k, k, k];
      const j = 1 + (rnd() - .5) * (mat === 'Fur' ? .16 : .05); k = mul(k, j);
      const out = bufs[mat];
      for (const q of [a, b, c]) {
        out.p.push(...q.v); out.c.push(...k);
        const e = Object.entries(q.w).filter(x => x[1] > .001).sort((x, y) => y[1] - x[1]).slice(0, 4);
        const sum = e.reduce((s, x) => s + x[1], 0);
        for (let i = 0; i < 4; i++) { out.i.push(e[i] ? boneIx[e[i][0]] : 0); out.w.push(e[i] ? e[i][1] / sum : 0); }
      }
    }

    const wOf = (w) => typeof w === 'string' ? { [w]: 1 } : w;

    // Tube through rings. ring: {p, a, b, bb (back depth), e (boxiness), w, roll}
    function loft(mat, rings, o) {
      o = Object.assign({ n: 8, f: [0, 0, 1], cap0: .0, cap1: .0, col: 1, s: 1, phase: 0 }, o);
      const P = rings.map(r => V(...r.p)), N = rings.length;
      const R = rings.map((r, i) => {
        const t = r.t ? V(...r.t).normalize() : V().subVectors(P[Math.min(N - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
        const f = V(...(r.f || o.f)), v = f.clone().addScaledVector(t, -f.dot(t)).normalize(), u = V().crossVectors(t, v);
        const e = r.e || o.e || 2, pts = [];
        for (let k = 0; k < o.n; k++) {
          const th = (k + o.phase + (r.roll || 0)) / o.n * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
          const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * r.a;
          const y = Math.sign(s) * Math.pow(Math.abs(s), 2 / e) * (s < 0 ? (r.bb || r.b) : r.b);
          const q = P[i].clone().addScaledVector(u, x).addScaledVector(v, y); if (o.fn) o.fn(q);
          pts.push({ v: [q.x * o.s, q.y, q.z], w: wOf(r.w) });
        }
        return { pts, t };
      });
      const flip = (p) => [p.x * o.s, p.y, p.z];
      for (let i = 0; i < N - 1; i++) {
        const mid = flip(V().addVectors(P[i], P[i + 1]).multiplyScalar(.5));
        for (let k = 0; k < o.n; k++) {
          const a = R[i].pts[k], b = R[i].pts[(k + 1) % o.n], c = R[i + 1].pts[k], d = R[i + 1].pts[(k + 1) % o.n];
          const col = typeof o.col === 'function' ? (m, n) => o.col(m, n, i, k) : o.col;
          if ((i + k) % 2) { tri(mat, a, b, c, mid, col); tri(mat, b, d, c, mid, col); }
          else { tri(mat, a, b, d, mid, col); tri(mat, a, d, c, mid, col); }
        }
      }
      for (const [i, cap, sg] of [[0, o.cap0, -1], [N - 1, o.cap1, 1]]) {
        if (cap === null) continue;
        const tip = P[i].clone().addScaledVector(R[i].t, cap * sg), ins = flip(P[i].clone().addScaledVector(R[i].t, -.2 * sg)); if (o.fn) o.fn(tip);
        const T = { v: flip(tip), w: wOf(rings[i].w) };
        const col = typeof o.col === 'function' ? (m, n) => o.col(m, n, sg < 0 ? -1 : N, 0) : o.col;
        for (let k = 0; k < o.n; k++) tri(mat, R[i].pts[k], R[i].pts[(k + 1) % o.n], T, ins, col);
      }
    }

    // Faceted ball
    function ball(mat, p, r, w, o) {
      o = Object.assign({ d: 1, col: 1, s: 1, fn: null }, o);
      const g = new THREE.IcosahedronGeometry(1, o.d), q = (g.index ? g.toNonIndexed() : g).attributes.position;
      const at = (i) => {
        let v = V(q.getX(i), q.getY(i), q.getZ(i)); if (o.fn) v = o.fn(v) || v;
        return { v: [(p[0] + v.x * r[0]) * o.s, p[1] + v.y * r[1], p[2] + v.z * r[2]], w: wOf(w) };
      };
      for (let i = 0; i < q.count; i += 3) tri(mat, at(i), at(i + 1), at(i + 2), [p[0] * o.s, p[1], p[2]], o.col);
    }

    // Fur tuft
    function tuft(p, dir, r, len, w, o) {
      o = Object.assign({ n: 4, col: F.main, s: 1, bend: [0, 0, 0], flat: .6, f: [0, 0, 1] }, o);
      const d = V(...dir).normalize(), P = V(...p), m = P.clone().addScaledVector(d, len * .5).addScaledVector(V(...o.bend), len * .3),
        e = P.clone().addScaledVector(d, len).addScaledVector(V(...o.bend), len);
      loft('Fur', [{ p: P.toArray(), a: r, b: r * o.flat, w }, { p: m.toArray(), a: r * .72, b: r * .72 * o.flat, w }, { p: e.toArray(), a: .002, b: .002, w }],
        { n: o.n, col: o.col, s: o.s, f: o.f });
    }

    // Box with its own axes
    function box(mat, p, x, y, z, w, col, s) {
      s = s || 1; const P = V(...p), X = V(...x), Y = V(...y), Z = V(...z);
      const c = (i, j, k) => { const q = P.clone().addScaledVector(X, i).addScaledVector(Y, j).addScaledVector(Z, k); return { v: [q.x * s, q.y, q.z], w: wOf(w) }; };
      const I = [P.x * s, P.y, P.z];
      const quad = (a, b, d, e) => { tri(mat, a, b, d, I, col); tri(mat, a, d, e, I, col); };
      for (const g of [-1, 1]) {
        quad(c(g, -1, -1), c(g, 1, -1), c(g, 1, 1), c(g, -1, 1));
        quad(c(-1, g, -1), c(1, g, -1), c(1, g, 1), c(-1, g, 1));
        quad(c(-1, -1, g), c(1, -1, g), c(1, 1, g), c(-1, 1, g));
      }
    }

    /* ================= THE MONKEY ================= */
    const H = 'Head', TRIM = [1, 1, 1], trimAt = [];
    const trimmed = (fn) => { const from = bufs.Details.c.length; fn(); trimAt.push([from, bufs.Details.c.length]); };

    /* ---- body: one simple egg with a belly ---- */
    // (sculpted below, together with the head, the arms and the big hands: one smooth skin, no pieces)
    const FUR = [], SKIN = [], blob = (l, p, r, w, col, s, soft) => l.push({ kind: 'round', col, s: r, w: wOf(w), soft, m: new THREE.Matrix4().makeTranslation(p[0] * (s || 1), p[1], p[2]) }), limb_ = (l, a, b, r, q, w, col, s, soft) => l.push({ kind: 'limb', a: [a[0] * s, a[1], a[2]], b: [b[0] * s, b[1], b[2]], r, q, col, soft, w: wOf(w) });
    const GREY = new THREE.Color(F.main, F.main, F.main), DEEP = new THREE.Color(F.dark, F.dark, F.dark), tone = (c) => new THREE.Color(...c);
    blob(FUR, [0, .70, -.06], [.300, .27, .245], { Hips: .5, Spine: .5 }, GREY); blob(FUR, [0, .88, -.04], [.325, .27, .240], { Spine: .5, Chest: .5 }, GREY); blob(FUR, [0, 1.06, -.01], [.310, .20, .205], 'Chest', GREY); limb_(FUR, [0, 1.17, .02], [0, 1.30, .05], .15, .13, { Chest: .5, Neck: .5 }, GREY, 1); blob(FUR, [0, .50, -.08], [.19, .10, .17], 'Hips', DEEP);
    blob(SKIN, [0, .80, .055], [.225, .27, .165], { Spine: .7, Chest: .3 }, tone(C.face));

    /* ---- robot spring ---- */
    trimmed(() => loft('Details', [{ p: [0, .425, -.08], a: .165, b: .165, w: 'Hips' }, { p: [0, .455, -.08], a: .185, b: .185, w: 'Hips' }, { p: [0, .500, -.08], a: .185, b: .180, w: 'Hips' }], { n: 12, phase: .5, col: TRIM }));
    {
      const turns = 3.5, K = 36, R = .118, y0 = .075, y1 = .435, at = (i) => { const t = i / K, a = t * turns * Math.PI * 2; return { p: [Math.cos(a) * R, y0 + (y1 - y0) * t, -.08 + Math.sin(a) * R], a: .023, b: .023, w: { Hips: t, Base: 1 - t } }; };
      loft('Details', Array.from({ length: K + 1 }, (_, i) => at(i)), { n: 5, f: [0, 1, 0], col: (m, n) => n.y < -.2 ? C.steelDk : C.steel });
    }
    trimmed(() => loft('Details', [{ p: [0, .028, -.08], a: .185, b: .185, w: 'Base' }, { p: [0, .060, -.08], a: .185, b: .185, w: 'Base' }, { p: [0, .092, -.08], a: .135, b: .135, w: 'Base' }], { n: 12, phase: .5, col: TRIM }));
    loft('Details', [{ p: [0, 0, -.08], a: .165, b: .165, w: 'Base' }, { p: [0, .030, -.08], a: .180, b: .180, w: 'Base' }], { n: 12, phase: .5, col: C.sole });
    // TG on the front of the collar
    {
      const by = .500, bz = .135, px = .0085, L = { T: ['111', '010', '010', '010', '010'], G: ['111', '100', '101', '101', '111'] };
      loft('Details', [{ p: [0, by, bz - .05], a: .078, b: .078, w: 'Hips' }, { p: [0, by, bz], a: .078, b: .078, w: 'Hips' }, { p: [0, by, bz + .012], a: .066, b: .066, w: 'Hips' }], { n: 8, f: [0, 1, 0], phase: .5, col: (m, n) => n.z > .8 ? C.gold : mul(C.gold, .8) });
      [['T', -.031], ['G', .031]].forEach(([ch, ox]) => L[ch].forEach((row, r) => [...row].forEach((b, c) => {
        if (b === '1') box('Details', [ox + (c - 1) * px * 2, by + (2 - r) * px * 2, bz + .013], [px, 0, 0], [0, px, 0], [0, 0, .005], 'Hips', C.black);
      })));
    }

    /* ---- head ---- */
    blob(FUR, [0, 1.45, .045], [.246, .250, .190], H, GREY);
    for (const s of [1, -1]) {                             // big round ears
      blob(FUR, [.262, 1.47, .035], [.060, .108, .092], H, GREY, s, .03);
      blob(SKIN, [.300, 1.47, .070], [.036, .070, .058], H, tone(C.lip), s);
    }
    /* ---- banana peel hat ---- */
    loft('Hat', [{ p: [0, 1.655, .03], a: .052, b: .052, w: H }, { p: [0, 1.705, .03], a: .036, b: .036, w: H }, { p: [.004, 1.760, .022], a: .021, b: .021, w: H }, { p: [.014, 1.805, .006], a: .017, b: .017, w: H }],
      { n: 7, col: (m, n, i) => i >= 2 ? C.stem : C.peel });
    for (const [deg, len] of [[68, 1], [142, 1.05], [214, .95], [291, 1.08]]) {
      const a = deg * Math.PI / 180, q = (r, y) => [Math.sin(a) * r * 1.12, y, .03 + Math.cos(a) * r], nrm = (o, u) => [Math.sin(a) * o, u, Math.cos(a) * o];
      loft('Hat', [
        { p: q(.010, 1.695), a: .036, b: .011, w: H, f: nrm(.1, 1) }, { p: q(.095, 1.702), a: .074, b: .011, w: H, f: nrm(.25, 1) }, { p: q(.185, 1.655), a: .088, b: .010, w: H, f: nrm(.8, .7) },
        { p: q(.235, 1.655 - .085 * len), a: .072, b: .009, w: H, f: nrm(1, .3) }, { p: q(.262, 1.655 - .165 * len), a: .036, b: .007, w: H, f: nrm(1, .35) }, { p: q(.285, 1.655 - .195 * len), a: .006, b: .004, w: H, f: nrm(.8, .8) }
      ], { n: 6, col: (m, n) => n.x * Math.sin(a) + n.z * Math.cos(a) + n.y > -.1 ? C.peel : C.peelIn });
    }

    /* ---- arms and three-finger hands ---- */
    const lerp3 = (A, B, k) => V().lerpVectors(A, B, k).toArray();
    for (const [S, s] of [['L', 1], ['R', -1]]) {
      const B = (n) => n + '_' + S, sh = bind.UpperArm_L, el = bind.LowerArm_L, wr = bind.Hand_L, fg = bind.Fingers_L;
      blob(FUR, [.300, 1.070, -.01], [.135, .135, .135], { [B('UpperArm')]: .6, Chest: .4 }, GREY, s, .09);
      limb_(FUR, lerp3(sh, el, .05), lerp3(sh, el, .95), .112, .100, B('UpperArm'), GREY, s, .05); limb_(FUR, lerp3(el, wr, .06), lerp3(el, wr, .84), .116, .090, B('LowerArm'), GREY, s, .05);
      const hd = V().subVectors(fg, wr).normalize(), hp = V(hd.y, -hd.x, 0), ht = V(0, 0, 1);
      const at = (a, b, c) => wr.clone().addScaledVector(hd, a).addScaledVector(hp, b).addScaledVector(ht, c).toArray(), hc = tone(C.hand);
      // one big hand
      limb_(SKIN, at(-.075, 0, 0), at(.01, 0, 0), .070, .072, { [B('LowerArm')]: .6, [B('Hand')]: .4 }, hc, s, .05); for (const z of [-.045, .045]) limb_(SKIN, at(.02, 0, z * .7), at(.125, 0, z), .062, .060, B('Hand'), hc, s, .06);
      for (let i = 0; i < 4; i++) { const z = .084 - i * .056, L = [.92, 1.04, 1.02, .90][i]; limb_(SKIN, at(.125, .002, z), at(.125 + .070 * L, .002, z * 1.08), .037, .036, { [B('Hand')]: .3, [B('Fingers')]: .7 }, hc, s, .035); limb_(SKIN, at(.125 + .070 * L, .002, z * 1.08), at(.125 + .150 * L, .010, z * 1.12), .036, .031, B('FingerTips'), hc, s, .02); }
      limb_(SKIN, at(.020, .010, .050), at(.072, .024, .112), .044, .038, { [B('Hand')]: .4, [B('Thumb')]: .6 }, hc, s, .05); limb_(SKIN, at(.072, .024, .112), at(.128, .032, .146), .037, .032, B('Thumb'), hc, s, .02);
    }

    /* ---------- skinned meshes ---------- */
    const group = new THREE.Group(); group.name = 'MonkeyTG';
    group.add(bones.Hips); group.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(boneList), meshes = {}, mats = {};
    let tris = 0;
    const skins = root.MONKEY_SKINS || (root.MONKEY_SKINS = { Fur: sculpt(FUR, { cell: .034, k: .10, ao: .14, bones: boneIx, bend: .045 }), Details: sculpt(SKIN, { cell: .0205, k: .03, ao: .07, bones: boneIx, bend: .022 }) });
    const share = (o, own) => { const g = new THREE.BufferGeometry(); for (const k in o.attributes) g.setAttribute(k, k === own ? new THREE.BufferAttribute(KIT.color.slice(), 3) : o.attributes[k]); g.setIndex(o.index); return g; }, made = {};
    for (const name of ['Fur', 'Details', 'Hat']) {
      const b = bufs[name], g = KIT ? share(KIT[name], name === 'Details' && 'color') : new THREE.BufferGeometry();
      if (!KIT) {
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.computeVertexNormals(); b.n = Array.from(b.p.length ? g.attributes.normal.array : []);
      // the hard parts (spring, hat) come first, the sculpted skin is added after them
      const k = skins[name], glue = (hard, soft, size, T) => { const o = new T(hard.length + (soft ? soft.array.length : 0)); o.set(hard); if (soft) o.set(soft.array, hard.length); return new THREE.BufferAttribute(o, size); }, q = k ? k.attributes : {}, n0 = b.p.length / 3, ix = Array.from({ length: n0 }, (_, i) => i); if (k) for (const i of k.index.array) ix.push(n0 + i);
      g.setAttribute('position', glue(b.p, q.position, 3, Float32Array)); g.setAttribute('normal', glue(b.n, q.normal, 3, Float32Array)); g.setAttribute('color', glue(b.c, q.color, 3, Float32Array)); g.setAttribute('skinIndex', glue(b.i, q.skinIndex, 4, Uint16Array)); g.setAttribute('skinWeight', glue(b.w, q.skinWeight, 4, Float32Array)); g.setIndex(ix); made[name] = g;
      }
      const opt = { vertexColors: true, roughness: name === 'Fur' ? .95 : .7, metalness: 0 };
      if (REV < 129) opt.skinning = true;
      const m = mats[name] = new THREE.MeshStandardMaterial(opt); m.name = 'MonkeyTG_' + name;
      const mesh = meshes[name] = new THREE.SkinnedMesh(g, m);
      mesh.name = 'MonkeyTG_' + name; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      mesh.bind(skeleton, new THREE.Matrix4()); group.add(mesh); tris += g.index.count / 3;
    }
    // the face is a curved sheet wrapped on the front of his head, with a picture on it
    const faceCanvas = document.createElement('canvas'); faceCanvas.width = faceCanvas.height = 512;
    const faceTex = new THREE.CanvasTexture(faceCanvas); if (LINEAR) faceTex.colorSpace = 'srgb';
    {
      const N = 14, W = .205, HH = .192, cy = 1.440, pos = [], uv = [], si = [], sw = [], ix = [], skin = skins.Fur.userData.field, depth = root.MONKEY_FACE_DEPTH || (root.MONKEY_FACE_DEPTH = {});
      const front = (x, y) => { const key = x.toFixed(4) + y.toFixed(4); if (key in depth) return depth[key]; let z = .5; for (let i = 0; i < 40; i++) { const d = skin(x, y, z); if (d < .001) break; z -= d * .9; if (z < 0) { z = -9; break; } } return depth[key] = z; };
      if (!KIT) for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
        const u = i / N, v = j / N; let x = (u - .5) * 2 * W, y = cy + (v - .5) * 2 * HH, z = -9, k = 1;
        while (z < 0 && k > .5) { z = front(x * k, cy + (y - cy) * k); k -= .03; }          // near the edge, borrow the depth just inside
        pos.push(x, y, z + .012); uv.push(u, v); si.push(boneIx.Head, 0, 0, 0); sw.push(1, 0, 0, 0);
        if (i < N && j < N) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
      }
      const g = KIT ? share(KIT.Face) : made.Face = new THREE.BufferGeometry(); if (!KIT) g.setIndex(ix);
      if (!KIT) g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (!KIT) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (!KIT) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); g.computeVertexNormals(); }
      const opt = { map: faceTex, alphaTest: .5, roughness: .8, metalness: 0 }; if (REV < 129) opt.skinning = true;
      const m = mats.Face = new THREE.MeshStandardMaterial(opt); m.name = 'MonkeyTG_Face';
      const mesh = meshes.Face = new THREE.SkinnedMesh(g, m); mesh.name = 'MonkeyTG_Face'; mesh.frustumCulled = false; mesh.receiveShadow = true;
      mesh.bind(skeleton, new THREE.Matrix4()); group.add(mesh); tris += ix.length / 3;
    }
    function setFace(pic) {
      const c = faceCanvas.getContext('2d'); c.clearRect(0, 0, 512, 512); c.drawImage(pic, 0, 0, 512, 512); faceTex.needsUpdate = true; return api;
    }
    const baseTrim = KIT ? KIT.trim : new Float32Array(bufs.Details.c), trims = KIT ? KIT.trimAt : trimAt;

    function setFur(hex) {
      const k = F.main, c = srgb(hex); mats.Fur.color.setRGB(...c.map(v => Math.min(1, v / k)));
      return api;
    }
    function setTrim(hex) {
      const c = srgb(hex), a = meshes.Details.geometry.attributes.color;
      for (const [p, q] of trims) for (let i = p; i < q; i++) a.array[i] = baseTrim[i] * c[i % 3];
      a.needsUpdate = true; return api;
    }

    /* ---------- posing + two-bone IK ---------- */
    const qI = new THREE.Quaternion(), M0 = new THREE.Matrix4(), M1 = new THREE.Matrix4();
    const basis = (m, d, p) => { const x = d.clone().normalize(), y = p.clone().addScaledVector(x, -p.dot(x)).normalize(); return m.makeBasis(x, y, V().crossVectors(x, y)); };
    const turn = (d0, p0, d1, p1) => {     // rotation taking frame (d0,p0) to (d1,p1)
      const a = new THREE.Quaternion().setFromRotationMatrix(basis(M0, d0, p0)), b = new THREE.Quaternion().setFromRotationMatrix(basis(M1, d1, p1));
      return b.multiply(a.invert ? a.invert() : a.inverse());
    };
    const wq = (b) => { const q = new THREE.Quaternion(); b.updateWorldMatrix(true, false); b.matrixWorld.decompose(V(), q, V()); return q; };
    const wp = (b) => { b.updateWorldMatrix(true, false); return V().setFromMatrixPosition(b.matrixWorld); };
    const setWorldQ = (b, q) => { const p = wq(b.parent); b.quaternion.copy((p.invert ? p.invert() : p.inverse()).multiply(q)); b.updateWorldMatrix(false, true); };
    const limb = {};
    for (const [S, s] of [['L', 1], ['R', -1]]) {
      const mk = (A, B2, E, pole) => {
        const a = bind[A + '_' + S], b = bind[B2 + '_' + S], c = bind[E + '_' + S];
        return { A: bones[A + '_' + S], B: bones[B2 + '_' + S], E: bones[E + '_' + S], la: a.distanceTo(b), lb: b.distanceTo(c), da: V().subVectors(b, a).normalize(), db: V().subVectors(c, b).normalize(), pole };
      };
      limb['arm' + S] = mk('UpperArm', 'LowerArm', 'Hand', V(0, 0, -1));
      const hd = V().subVectors(bind['Fingers_' + S], bind['Hand_' + S]).normalize();
      limb['hand' + S] = { d: hd, p: s > 0 ? V(hd.y, -hd.x, 0) : V(-hd.y, hd.x, 0) };
    }
    // G = group rotation, so poles given in his own space work wherever he is
    function ik(l, target, pole) {
      const G = wq(group), sc = V(); group.matrixWorld.decompose(V(), new THREE.Quaternion(), sc);
      const la = l.la * sc.x, lb = l.lb * sc.x, S = wp(l.A), D = target.clone().sub(S), len = Math.max(Math.abs(la - lb) + .01, Math.min(D.length(), (la + lb) * .998));
      D.normalize(); const P = pole.clone().applyQuaternion(G); P.addScaledVector(D, -P.dot(D)).normalize();
      const ca = (la * la + len * len - lb * lb) / (2 * la * len), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
      const elbow = S.clone().addScaledVector(D, la * ca).addScaledVector(P, la * sa), end = S.clone().addScaledVector(D, len);
      const d1 = V().subVectors(elbow, S).normalize(), d2 = V().subVectors(end, elbow).normalize();
      const flat = (d) => V().crossVectors(V().crossVectors(d, P), d);
      setWorldQ(l.A, turn(l.da, l.pole, d1, flat(d1))); setWorldQ(l.B, turn(l.db, l.pole, d2, flat(d2)));
    }
    const setHand = (S, d, p) => { const h = limb['hand' + S], G = wq(group); setWorldQ(bones['Hand_' + S], turn(h.d, h.p, V(...d).applyQuaternion(G), V(...p).applyQuaternion(G))); };
    const E = new THREE.Euler();
    const rot = (n, x, y, z) => bones[n].quaternion.setFromEuler(E.set(x || 0, y || 0, z || 0, 'YXZ'));
    // curl fingers toward the palm by an angle
    const curl = (S, a, b, th) => {
      const h = limb['hand' + S], ax = V().crossVectors(h.d, h.p).normalize();
      bones['Fingers_' + S].quaternion.setFromAxisAngle(ax, a); bones['FingerTips_' + S].quaternion.setFromAxisAngle(ax, b);
      bones['Thumb_' + S].quaternion.setFromAxisAngle(ax, th === undefined ? a * .35 : th);
    };

    // moves the spring's foot to a world point; the coils stretch or squash to follow
    function placeBase(point, pitch) {
      bones.Hips.updateWorldMatrix(true, false);
      bones.Base.position.copy(bones.Hips.worldToLocal(point.clone()));
      setWorldQ(bones.Base, wq(group).multiply(new THREE.Quaternion().setFromEuler(E.set(pitch || 0, 0, 0))));
    }

    // P = whole-body pose in his own space (metres)
    function pose(P) {
      for (const n in bones) { bones[n].quaternion.copy(qI); bones[n].scale.set(1, 1, 1); }
      bones.Hips.position.set(P.hx || 0, P.hy, P.hz || 0);
      rot('Hips', P.hip || 0, P.hipY || 0, P.hipZ || 0); rot('Spine', P.spine || 0, P.spineY || 0, P.spineZ || 0); rot('Chest', P.chest || 0, P.chestY || 0, P.chestZ || 0);
      rot('Neck', P.neck || 0, (P.look || 0) * .4, 0); rot('Head', P.head || 0, (P.look || 0) * .6, P.tilt || 0);
      group.updateMatrixWorld(true);
      for (const [S, s] of [['L', 1], ['R', -1]]) {
        const h = P['hand' + S];
        ik(limb['arm' + S], V(h.p[0] * s, h.p[1], h.p[2]), V(...(h.pole || [.35 * s, .1, -1])));
        const d = h.d || [0, -1, .05], p = h.palm || [0, -.05, -1];
        setHand(S, [d[0] * s, d[1], d[2]], [p[0] * s, p[1], p[2]]); curl(S, h.c === undefined ? 1.35 : h.c, h.c2 === undefined ? 1.45 : h.c2, h.th);
      }
      placeBase(group.localToWorld(V(...(P.base || [0, 0, -.18]))), P.basePitch || 0);
    }

    /* ---------- animation clips ---------- */
    const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
    const ease = (k) => k * k * (3 - 2 * k);
    const kf = (t, ...k) => {              // eased keyframes: kf(t, t0,v0, t1,v1, ...)
      if (t <= k[0]) return k[1];
      for (let i = 0; i < k.length - 2; i += 2) if (t <= k[i + 2]) return k[i + 1] + (k[i + 3] - k[i + 1]) * ease((t - k[i]) / (k[i + 2] - k[i]));
      return k[k.length - 1];
    };
    const step = (ph, duty, zf, zb, lift) => {   // one hand going round a step cycle
      ph = ((ph % 1) + 1) % 1;
      if (ph < duty) return { z: zf + (zb - zf) * ph / duty, y: 0, k: 0 };
      const k = (ph - duty) / (1 - duty); return { z: zb + (zf - zb) * ease(k), y: lift * sin(Math.PI * k), k };
    };
    const hop = (ph, h) => h * Math.max(0, sin(ph * TAU));
    const KN = .182;                       // wrist height when he stands on his knuckles
    const UPOUT = { c: .35, c2: .35 };
    const POSES = {
      Idle: [2.4, (t) => {                 // boings gently on the spring
        const b = sin(t * TAU * 2);
        return {
          hy: .505 + b * .022, hz: -.17, hip: .24, spine: .12, chest: .08 + b * .02, neck: -.16, head: -.24 - b * .03, look: kf(t, .05, 0, .18, .32, .42, .32, .55, -.28, .78, -.28, .95, 0), tilt: .05 * sin(t * TAU),
          handL: { p: [.40, KN, .36] }, handR: { p: [.38, KN, .30] }, base: [0, 0, -.20]
        };
      }],
      Walk: [1.0, (t) => {
        const hL = step(t, .6, .56, .10, .10), hR = step(t + .5, .6, .56, .10, .10), b = cos(t * TAU * 2);
        return {
          hx: -sin(t * TAU) * .02, hy: .52 + b * .025, hz: -.17, hip: .28, hipZ: sin(t * TAU) * .05, spine: .14, spineY: cos(t * TAU) * -.10, chest: .08, chestY: cos(t * TAU) * -.10, neck: -.18, head: -.26 + b * .04, tilt: .06 * sin(t * TAU),
          handL: { p: [.36, KN + hL.y, hL.z], d: [0, -1, .05 - .5 * sin(Math.PI * hL.k)] }, handR: { p: [.36, KN + hR.y, hR.z], d: [0, -1, .05 - .5 * sin(Math.PI * hR.k)] },
          base: [0, hop(t * 2 + .1, .07), -.22 + .06 * cos(t * TAU * 2)]
        };
      }],
      Run: [.56, (t) => {                  // both arms pull, then the spring kicks
        const hL = step(t + .04, .36, .74, .0, .26), hR = step(t - .06, .36, .74, .0, .26), a = t * TAU, g = sin(a - .6);
        const H2 = (h) => ({ p: [.34, KN + h.y, h.z], d: [0, -1, .15 - .95 * sin(Math.PI * h.k) * (h.k < .75 ? 1 : .6)], c: 1.35 - .5 * sin(Math.PI * h.k), c2: 1.4 - .6 * sin(Math.PI * h.k) });
        return {
          hy: .545 + .06 * sin(a + 2.4), hz: -.18 + .04 * cos(a), hip: .46 + .20 * g, spine: .14 - .14 * g, chest: .08 - .10 * g, neck: -.26, head: -.36 - .06 * g,
          handL: H2(hL), handR: H2(hR), base: [0, hop(t + .02, .16), -.34 - .14 * cos(a)], basePitch: .45 * Math.max(0, sin(a))
        };
      }],
      Jump: [.62, (t) => {                 // squash the spring, shove the ground, boing
        const c = kf(t, 0, 0, .28, 1, .48, 0), u = kf(t, .30, 0, .62, 1), up = kf(t, .52, 0, 1, 1);
        const h = (s, y, z) => ({ p: [.38 + .18 * up, KN + .02 * u + y * up, z - .32 * u * (1 - up) + .06 * up], d: [.25 * up, -1 + 1.9 * up, .05 + .35 * up], palm: [-.2 * up, -.05, -1 + 1.9 * up], c: 1.35 - up, c2: 1.45 - 1.1 * up, pole: [(.35 + .55 * up) * s, .1 - .8 * up, -1 + .7 * up] });
        return {
          hy: .505 - .13 * c + .16 * u, hz: -.17 - .03 * c + .08 * u, hip: .24 + .18 * c - .16 * u, spine: .12 - .08 * u, chest: .08 - .18 * u, neck: -.16, head: -.24 - .10 * c,
          handL: h(1, 1.02, .36), handR: h(-1, .94, .32), base: [0, .02 * u, -.20 - .06 * u], basePitch: .25 * u
        };
      }],
      Fall: [.8, (t) => {
        const a = t * TAU, w = sin(a), v = cos(a);
        return {
          hy: .665 + .01 * v, hz: -.09, hip: .08 + .03 * w, spine: .04, chest: -.10 + .03 * v, neck: -.14, head: -.20, tilt: .08 * w,
          handL: { p: [.56 + .05 * w, 1.24 + .07 * v, .40 + .06 * w], d: [.25, .9, .4], palm: [-.2, -.05, .9], ...UPOUT, pole: [.9, -.7, -.3] },
          handR: { p: [.56 - .05 * w, 1.16 - .07 * v, .44 - .06 * w], d: [.25, .9, .4], palm: [-.2, -.05, .9], ...UPOUT, pole: [-.9, -.7, -.3] },
          base: [.03 * w, .02 + .03 * v, -.22 + .05 * w], basePitch: .3 + .1 * w
        };
      }],
      Climb: [1.1, (t) => {                // wall is at z = +0.52
        const g = (ph, hi, lo, back) => { ph = ((ph % 1) + 1) % 1; if (ph < .6) return { y: hi + (lo - hi) * ph / .6, k: 0, o: 0 }; const k = (ph - .6) / .4; return { y: lo + (hi - lo) * ease(k), k, o: back * sin(Math.PI * k) }; };
        const L = g(t, 1.62, 1.06, .16), R = g(t + .5, 1.62, 1.06, .16), a = cos(t * TAU);
        const H2 = (h) => ({ p: [.34, h.y, .43 - h.o], d: [0, 1, .22], palm: [0, -.22, 1], c: .55 + .2 * sin(Math.PI * h.k), c2: .75, th: .2 });
        return {
          hx: .03 * a, hy: .66 + .015 * cos(t * TAU * 2), hz: -.14, hip: .10, hipZ: .06 * a, spine: .04, chest: -.02, chestZ: -.10 * a, chestY: -.12 * a, neck: -.18, head: -.28, look: .12 * a,
          handL: { ...H2(L), pole: [.55, -1, -.35] }, handR: { ...H2(R), pole: [-.55, -1, -.35] }, base: [-.05 * a, .10 + .03 * a, -.08], basePitch: -.25
        };
      }],
      Tag: [.55, (t) => {                  // lunges and slaps with his right hand
        const w = kf(t, 0, 0, .25, 1, .45, 0), h = kf(t, .22, 0, .46, 1, .62, 1, 1, 0), m = Math.max(w, h);
        return {
          hy: .505 - .03 * w + .02 * h, hz: -.17 + .14 * h - .04 * w, hip: .24 + .14 * h - .06 * w, spine: .12, spineY: .22 * h - .18 * w, chest: .08, chestY: .30 * h - .30 * w, neck: -.16, head: -.24, look: -.35 * h + .3 * w,
          handL: { p: [.40, KN, .40] },
          handR: { p: [.38 + .22 * w - .22 * h, KN + .62 * w + .78 * h, .30 - .20 * w + .84 * h], d: [.1 * w, -1 + .9 * w + 1.25 * h, .05 + .55 * w + .95 * h], palm: [-.3 * w - .1 * h, -.05 - .7 * h, -1 + w + 1.4 * h], c: 1.35 - 1.2 * m, c2: 1.45 - 1.3 * m, th: .1, pole: [-.35 - .65 * m, .1 - .7 * m, -1 + .75 * m] },
          base: [0, 0, -.18]
        };
      }],
      ChestBeat: [1.9, (t) => {
        const u = kf(t, 0, 0, .18, 1, .84, 1, 1, 0), b = u > .98 ? 1 : 0, ph = (t - .2) * 1.9 * 5.2 * TAU / 2, l = b * Math.max(0, sin(ph)), r = b * Math.max(0, -sin(ph));
        const H2 = (k, z, s) => ({ p: [.38 + (.27 - .38) * u + .20 * k * u, KN + (.93 - KN) * u + .05 * k, z + (.34 - z) * u + .13 * k * u], d: [-.75 * u, -1 + 1.15 * u, .05 + .10 * u], palm: [.12 * u, -.05, -1 + .02 * u], c: 1.35, c2: 1.45, pole: [(.35 + .65 * u) * s, .1 - .5 * u, -1 + .7 * u] });
        return {
          hy: .505 + .11 * u + .015 * (l + r), hz: -.17 + .08 * u, hip: .24 - .24 * u, spine: .12 - .14 * u, spineY: .08 * (l - r), chest: .08 - .16 * u, chestY: .10 * (l - r), neck: -.16 + .06 * u, head: -.24 + .06 * u, tilt: .08 * (l - r),
          handL: H2(l, .36, 1), handR: H2(r, .30, -1), base: [0, 0, -.16]
        };
      }]
    };
    const LOOP = { Idle: 1, Walk: 1, Run: 1, Fall: 1, Climb: 1 };
    const clips = KIT ? KIT.clips : {}, names = Object.keys(POSES);
    if (!KIT) for (const n of names) {
      const [dur, fn] = POSES[n], K = Math.max(12, Math.round(dur * (n === 'ChestBeat' ? 30 : 24))), times = [], q = {}, hp = [], bp = [];
      for (const b in bones) q[b] = [];
      for (let i = 0; i <= K; i++) {
        pose(fn(i / K)); times.push(i / K * dur); hp.push(...bones.Hips.position.toArray()); bp.push(...bones.Base.position.toArray());
        for (const b in q) {
          const a = bones[b].quaternion.toArray(), o = q[b], m = o.length;       // keep neighbours on the short way round
          if (m && a[0] * o[m - 4] + a[1] * o[m - 3] + a[2] * o[m - 2] + a[3] * o[m - 1] < 0) for (let k = 0; k < 4; k++) a[k] = -a[k];
          o.push(...a);
        }
      }
      const tr = [new THREE.VectorKeyframeTrack('Hips.position', times, hp), new THREE.VectorKeyframeTrack('Base.position', times, bp)];
      for (const b in q) tr.push(new THREE.QuaternionKeyframeTrack(b + '.quaternion', times, q[b]));
      clips[n] = new THREE.AnimationClip(n, dur, tr);
    }
    // back to the bind pose
    for (const [n, p] of BONES) { bones[n].quaternion.copy(qI); bones[n].scale.set(1, 1, 1); bones[n].position.copy(bind[n]); if (p) bones[n].position.sub(bind[p]); }
    group.updateMatrixWorld(true);

    if (!KIT) root.MONKEY_KIT = Object.assign(made, { color: made.Details.attributes.color.array.slice(), trim: baseTrim, trimAt, clips });

    /* ---------- playback ---------- */
    const mixer = new THREE.AnimationMixer(group), actions = {};
    for (const n of names) {
      const a = actions[n] = mixer.clipAction(clips[n]);
      if (!LOOP[n]) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    }
    let current = null, fp = false;
    function play(n, fade) {
      if (!actions[n]) throw new Error('MonkeyTG has no animation called ' + n);
      if (current === n && LOOP[n]) return api;
      const a = actions[n], o = current && actions[current]; fade = fade === undefined ? .16 : fade;
      a.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
      if (o && o !== a) o.crossFadeTo(a, fade, false);
      current = n; return api;
    }
    mixer.addEventListener('finished', (e) => { if (api.onFinished) api.onFinished(e.action.getClip().name); });

    // one arm can come off: the bone shrinks away and soft white stuffing shows at the shoulder
    const lost = { L: false, R: false }, stuff = {};
    function setArm(side, on) {
      if (lost[side] === !on) return api; lost[side] = !on; const k = on ? 1 : .001; bones['UpperArm_' + side].scale.set(k, k, k);
      if (!stuff[side]) { const m = new Mesher(); for (let i = 0; i < 9; i++) { const a = i * 2.4; m.add('pea', i % 3 ? '#fffdf5' : '#ece6f2', Math.cos(a) * .05 * (i > 0) + .02, Math.sin(a) * .05 * (i > 0), (i % 3 - 1) * .035, .045); } const g = stuff[side] = new THREE.Mesh(m.build(), new THREE.MeshLambertMaterial({ vertexColors: true })); g.position.set((side === 'L' ? 1 : -1) * .30, .13, .02); bones.Chest.add(g); }
      stuff[side].visible = !on; return api;
    }

    const api = {
      setArm, lost,
      group, bones, skeleton, meshes, materials: mats, clips, mixer, actions, names, triangles: tris,
      height: 1.35, radius: .42, speed: { Walk: .46 / .6, Run: .74 / (.36 * .56), Climb: .56 / (.6 * 1.1) },
      get current() { return current; }, onFinished: null,
      play, setFur, setTrim, setFace,
      setHat(on) { meshes.Hat.visible = !!on; return api; },
      setFirstPerson(on) { fp = !!on; if (!fp) bones.Head.scale.set(1, 1, 1); return api; },
      eyePosition(out) { bones.Head.updateWorldMatrix(true, false); return (out || V()).set(0, .19, .20).applyMatrix4(bones.Head.matrixWorld); },
      reach(side, point, opt) {
        if (lost[side]) return api; opt = opt || {}; const s = side === 'L' ? 1 : -1; group.updateMatrixWorld(true);
        ik(limb['arm' + side], point.clone ? point.clone() : V(...point), V(...(opt.pole || [.6 * s, -.4, -.8])));
        if (opt.dir) setHand(side, opt.dir, opt.palm || [0, -.05, -1]);
        if (opt.curl !== undefined) curl(side, opt.curl, opt.curl);
        return api;
      },
      setBase(point, pitch) { group.updateMatrixWorld(true); placeBase(point.clone ? point : V(...point), pitch); return api; },
      update(dt) {
        mixer.update(dt);
        if (fp) bones.Head.scale.set(.001, .001, .001);
        return api;
      },
      bindPose() { mixer.stopAllAction(); current = null; skeleton.pose(); return api; },
      dispose() { mixer.stopAllAction(); for (const k in meshes) { const g = meshes[k].geometry; g.index = null; g.attributes = k === 'Details' ? { color: g.attributes.color } : {}; g.dispose(); mats[k].dispose(); } faceTex.dispose(); skeleton.dispose(); for (const k in stuff) stuff[k].geometry.dispose(); }      // the other monkeys still use the shared parts
    };
    setFur(options.fur || '#a86c3e'); setTrim(options.trim || '#f0453a');
    if (options.face) setFace(options.face);
    if (options.play !== null) play(options.play || 'Idle', 0);
    return api;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = createMonkeyTG;
  root.createMonkeyTG = createMonkeyTG;
})(typeof window !== 'undefined' ? window : globalThis);
