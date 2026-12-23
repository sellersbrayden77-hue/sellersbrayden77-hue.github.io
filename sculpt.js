/* SCULPTING: melts simple shapes together into ONE smooth skin, like soft clay.
   Used for the big hands, every pet and every monster, so nothing looks like it is glued from little pieces.
   sculpt(list, { cell, k }) -> geometry.  cell = how fine, k = how softly the shapes melt together.
   A shape is { kind, col, m (Matrix4), s: [x, y, z] } like Mesher.add makes them, or { kind: 'limb', a, b, r, q, col } for a rounded arm from a to b. */
(function () {
  'use strict';
  const SOLID = { round: 1, soft: 1, pea: 1, ball: 1, rock: 1, box: 1, tube: 1, cup: 1, cone: 1, wedge: 1, ring: 1, hoop: 1 };
  const hyp = Math.sqrt, abs = Math.abs, max = Math.max, min = Math.min;
  // distance from a point (already turned into the shape's own space) to every kind of shape
  const DIST = {
    round(x, y, z, a, b, c) { const X = x / a, Y = y / b, Z = z / c, k = hyp(X * X + Y * Y + Z * Z), X2 = X / a, Y2 = Y / b, Z2 = Z / c, g = hyp(X2 * X2 + Y2 * Y2 + Z2 * Z2); return g < 1e-9 ? -min(a, b, c) : k * (k - 1) / g; },
    box(x, y, z, a, b, c, r) { const X = abs(x) - a / 2 + r, Y = abs(y) - b / 2 + r, Z = abs(z) - c / 2 + r, u = max(X, 0), v = max(Y, 0), w = max(Z, 0); return hyp(u * u + v * v + w * w) + min(max(X, Y, Z), 0) - r; },
    tube(x, y, z, a, b, c, r) { const X = x / a, Z = z / c, q = hyp(X * X + Z * Z), m = q < 1e-6 ? min(a, c) : hyp(x * x + z * z) / q, R = (q - 1) * m + r, Y = abs(y) - b / 2 + r, u = max(R, 0), v = max(Y, 0); return hyp(u * u + v * v) + min(max(R, Y), 0) - r; },
    cup(x, y, z, a, b, c, r) { const f = .9 + .1 * max(-1, min(1, y / b * 2)); return DIST.tube(x, y, z, a * f, b, c * f, r); },
    cone(x, y, z, a, b, c, r) { const X = x / a, Z = z / c, q = hyp(X * X + Z * Z), m = q < 1e-6 ? min(a, c) : hyp(x * x + z * z) / q, t = (.5 - y / b), cs = b / hyp(b * b + m * m), R = (q - t) * m * cs + r * .7, Y = -y - b / 2 + r, u = max(R, 0), v = max(Y, 0); return hyp(u * u + v * v) + min(max(R, Y), 0) - r; },
    wedge(x, y, z, a, b, c, r) { let q = -1e9; for (let i = 0; i < 3; i++) { const t = i * 2.0943951 + 1.0471976, nx = Math.sin(t) / a, nz = Math.cos(t) / c, l = hyp(nx * nx + nz * nz); q = max(q, (x * nx + z * nz - .5) / l); } const R = q + r, Y = abs(y) - b / 2 + r, u = max(R, 0), v = max(Y, 0); return hyp(u * u + v * v) + min(max(R, Y), 0) - r; },
    ring(x, y, z, a, b, c) { return torus(x, y, z, a, b, c, .42); }, hoop(x, y, z, a, b, c) { return torus(x, y, z, a, b, c, .12); }
  };
  function torus(x, y, z, a, b, c, t) { const X = x / a, Y = y / b, l = hyp(X * X + Y * Y), m = l < 1e-6 ? a : hyp(x * x + y * y) / l, u = (l - 1) * m, ru = t * min(a, b), rz = t * c, U = u / ru, Z = z / rz, k = hyp(U * U + Z * Z), g = hyp(U * U / ru / ru + Z * Z / rz / rz); return g < 1e-9 ? -min(ru, rz) : k * (k - 1) / g; }
  DIST.soft = DIST.pea = DIST.ball = DIST.rock = DIST.round;
  // the thinnest half of a shape. Tiny things stay sharp little details and are not melted
  const thin = (o) => { const [a, b, c] = o.s; return o.kind === 'box' ? min(a, b, c) / 2 : o.kind === 'tube' || o.kind === 'cup' || o.kind === 'cone' ? min(a, b / 2, c) : o.kind === 'wedge' ? min(a * .5, b / 2, c * .5) : o.kind === 'ring' ? .42 * min(a, b, c) : o.kind === 'hoop' ? .12 * min(a, b, c) : min(a, b, c); };
  window.canSculpt = (o, cell) => !!SOLID[o.kind] && thin(o) >= cell * 1.35;

  /* Melting takes a while, so it is done once before the game goes online and the finished shapes come along in shapes.bin.
     A shape that is not in there (or a browser that cannot read the file) is simply melted on the spot. */
  const DETAIL = 1.2; let ready = null;
  const partsOf = (list) => [0, ...new Set(list.map(o => o.part || 0).filter(Boolean))];
  const keyOf = (list, opt) => { const own = partsOf(list); let h = 2166136261, g = 5381; const s = JSON.stringify([list, opt], (k, v) => k === 'part' ? own.indexOf(v || 0) : typeof v === 'number' ? Math.round(v * 1e4) / 1e4 + 0 : v && v.isMatrix4 ? v.elements : v) + DETAIL; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h = Math.imul(h ^ c, 16777619); g = Math.imul(g, 33) + c | 0; } return (h >>> 0).toString(36) + '-' + (g >>> 0).toString(36); };
  window.loadShapes = async function (url) { try { const r = await fetch(url); if (!r.ok) return false; const b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(b).getUint32(0, true); ready = { b, at: 4 + n, list: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))) }; return true; } catch (e) { ready = null; return false; } };
  window.shapesInfo = () => ready ? ready.list._ || {} : {};
  // small whole numbers -> the numbers the picture chip wants
  function unpack(key, own) {
    const e = ready && ready.list[key]; if (!e) return null; let at = ready.at + e.at; const n = e.n, take = (T, c) => { const a = new T(ready.b.slice(at, at + c * T.BYTES_PER_ELEMENT)); at += c * T.BYTES_PER_ELEMENT; return a; };
    const G = new THREE.BufferGeometry(), plane = (T, c, fn, F) => { const q = take(T, n * c), o = new (F || Float32Array)(n * c); for (let a = 0; a < c; a++) { let v = 0; for (let i = 0; i < n; i++) { v = T === Uint16Array ? v + q[a * n + i] & 65535 : T === Int8Array ? v + q[a * n + i] << 24 >> 24 : v + q[a * n + i] & 255; o[i * c + a] = fn(v, a); } } return o; }, put = (k, a, c) => G.setAttribute(k, new THREE.BufferAttribute(a, c));
    put('position', plane(Uint16Array, 3, (v, a) => e.lo[a] + v / 65535 * e.size[a]), 3); const N = plane(Int8Array, 3, (v) => v / 127); for (let i = 0; i < n * 3; i += 3) { const l = 1 / (hyp(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1); N[i] *= l; N[i + 1] *= l; N[i + 2] *= l; } put('normal', N, 3);
    put('color', plane(Uint8Array, 3, (v) => { v /= 255; return v * v; }), 3); if (e.part) put('part', plane(Uint16Array, 1, (v) => own[v >> 9] + (v & 511) / 512), 1);
    if (e.bone) { put('skinIndex', plane(Uint8Array, 4, (v) => v, Uint16Array), 4); const w = plane(Uint8Array, 4, (v) => v / 255); for (let i = 0; i < n * 4; i += 4) { const s = w[i] + w[i + 1] + w[i + 2] + w[i + 3] || 1; for (let k = 0; k < 4; k++) w[i + k] /= s; } put('skinWeight', w, 4); }
    const q = take(Uint16Array, e.i), ix = n > 65535 ? new Uint32Array(e.i) : new Uint16Array(e.i); for (let k = 0; k < 3; k++) { let v = 0; for (let i = k; i < e.i; i += 3) { const z = q[k * (e.i / 3) + (i - k) / 3]; v += z & 1 ? -(z + 1 >> 1) : z >> 1; ix[i] = v; } } G.setIndex(new THREE.BufferAttribute(ix, 1)); return G;
  }
  // the other way round, only used to make shapes.bin
  window.packShape = function (G) {
    const n = G.attributes.position.count, out = [], put = (T, a) => out.push(new Uint8Array(new T(a).buffer)), plane = (T, A, c, fn) => { const o = []; for (let a = 0; a < c; a++) { let was = 0; for (let i = 0; i < n; i++) { const v = fn(A[i * c + a], a); o.push(T === Int8Array ? v - was << 24 >> 24 : v - was & (T === Uint16Array ? 65535 : 255)); was = v; } } put(T, o); }, A = (k) => G.attributes[k].array;
    G.computeBoundingBox(); const b = G.boundingBox, lo = b.min.toArray(), size = b.max.clone().sub(b.min).toArray().map(v => v || 1), e = { n, i: G.index.count, lo, size }; plane(Uint16Array, A('position'), 3, (v, a) => Math.round((v - lo[a]) / size[a] * 65535)); plane(Int8Array, A('normal'), 3, (v) => Math.round(v * 127)); plane(Uint8Array, A('color'), 3, (v) => Math.round(hyp(max(0, min(1, v))) * 255));
    if (G.attributes.part) { e.part = 1; const own = G.userData.parts; plane(Uint16Array, A('part'), 1, (v) => own.indexOf(Math.floor(v)) * 512 + Math.min(511, Math.floor(v % 1 * 512))); } if (G.attributes.skinIndex) { e.bone = 1; plane(Uint8Array, A('skinIndex'), 4, (v) => v); plane(Uint8Array, A('skinWeight'), 4, (v) => Math.round(v * 255)); }
    const I = G.index.array, z = []; for (let k = 0; k < 3; k++) { let was = 0; for (let i = k; i < I.length; i += 3) { const d = I[i] - was; if (abs(d) > 32000) return null; z.push(d < 0 ? -d * 2 - 1 : d * 2); was = I[i]; } } put(Uint16Array, z); return { e, out };
  };

  window.sculpt = function (list, opt) {
    const key = keyOf(list, opt), cell = opt.cell * DETAIL, K = opt.k, shapes = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], col = new THREE.Color();
    for (const o of list) {
      const s = { w: o.w, part: o.part || 0, limb: o.kind === 'limb', soft: o.soft === undefined ? K : o.soft }; col.set(o.col); s.r = col.r; s.g = col.g; s.b = col.b;
      if (s.limb) { const [ax, ay, az] = o.a, [bx, by, bz] = o.b; Object.assign(s, { ax, ay, az, dx: bx - ax, dy: by - ay, dz: bz - az, r1: o.r, r2: o.q === undefined ? o.r : o.q }); s.l2 = s.dx * s.dx + s.dy * s.dy + s.dz * s.dz || 1e-9; s.cx = (ax + bx) / 2; s.cy = (ay + by) / 2; s.cz = (az + bz) / 2; s.R = hyp(s.l2) / 2 + max(s.r1, s.r2); }
      else { const e = new THREE.Matrix4().copy(o.m).invert().elements, w = o.m.elements, [a, b, c] = o.s; s.f = DIST[o.kind]; s.e = e; s.a = a; s.b_ = b; s.c = c; s.cx = w[12]; s.cy = w[13]; s.cz = w[14]; const h = o.kind === 'box' ? hyp(a * a + b * b + c * c) / 2 : /tube|cup|cone|wedge/.test(o.kind) ? hyp(max(a, c) ** 2 + b * b / 4) : o.kind === 'ring' ? 1.42 * max(a, b) : o.kind === 'hoop' ? 1.12 * max(a, b) : max(a, b, c); s.R = h; s.rd = min(thin(o) * .5, opt.round === undefined ? opt.cell * 2.2 : opt.round); }
      const q = [s.cx, s.cy, s.cz]; for (let i = 0; i < 3; i++) { lo[i] = min(lo[i], q[i] - s.R); hi[i] = max(hi[i], q[i] + s.R); } shapes.push(s);
    }
    const one = (s, x, y, z) => { if (s.limb) { const X = x - s.ax, Y = y - s.ay, Z = z - s.az, t = max(0, min(1, (X * s.dx + Y * s.dy + Z * s.dz) / s.l2)), u = X - s.dx * t, v = Y - s.dy * t, w = Z - s.dz * t; return hyp(u * u + v * v + w * w) - s.r1 - (s.r2 - s.r1) * t; } const e = s.e; return s.f(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], s.a, s.b_, s.c, s.rd); };
    let near = shapes; const field = (x, y, z) => { let d = 1e3; for (let i = 0; i < near.length; i++) { const s = near[i], q = one(s, x, y, z), k = s.soft, h = max(k - abs(d - q), 0) / (k || 1); d = min(d, q) - h * h * k * .25; } return d; };
    const done = unpack(key, partsOf(list)); if (done) { done.userData.field = field; return done; }
    const pad = cell * 2 + K * .3, nx = Math.ceil((hi[0] - lo[0] + pad * 2) / cell) + 1, ny = Math.ceil((hi[1] - lo[1] + pad * 2) / cell) + 1, nz = Math.ceil((hi[2] - lo[2] + pad * 2) / cell) + 1, x0 = lo[0] - pad, y0 = lo[1] - pad, z0 = lo[2] - pad, F = new Float32Array(nx * ny * nz).fill(1), B = 6, half = cell * B * .5, reach = half * 1.7321 + K + cell * 2;
    const at = (i, j, k) => i + nx * (j + ny * k), blocks = new Map(), bx = Math.ceil(nx / B), by = Math.ceil(ny / B);
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
      const X = x0 + i * cell + half, Y = y0 + j * cell + half, Z = z0 + k * cell + half; near = shapes.filter(s => { const a = X - s.cx, b = Y - s.cy, c = Z - s.cz, r = s.R + reach; return a * a + b * b + c * c < r * r; }); if (!near.length) continue; blocks.set(i / B + bx * (j / B + by * (k / B)), near);
      for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++) F[at(a, b, c)] = field(x0 + a * cell, y0 + b * cell, z0 + c * cell);
    }
    const P = [], C = [], N = [], I = [], BI = [], BW = [], Q = [], id = new Int32Array(nx * ny * nz).fill(-1), step = [1, nx, nx * ny]; let n = 0;
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = at(i, j, k); let mask = 0; for (let c = 0; c < 8; c++) if (F[o + (c & 1) + (c >> 1 & 1) * step[1] + (c >> 2) * step[2]] < 0) mask |= 1 << c; if (!mask || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, m = 0; for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) { if (c >> ax & 1) continue; const c2 = c | 1 << ax, u = F[o + (c & 1) + (c >> 1 & 1) * step[1] + (c >> 2) * step[2]], v = F[o + (c2 & 1) + (c2 >> 1 & 1) * step[1] + (c2 >> 2) * step[2]]; if (u < 0 === v < 0) continue; const t = u / (u - v), p = [c & 1, c >> 1 & 1, c >> 2]; p[ax] += t; sx += p[0]; sy += p[1]; sz += p[2]; m++; }
      let x = x0 + (i + sx / m) * cell, y = y0 + (j + sy / m) * cell, z = z0 + (k + sz / m) * cell; near = blocks.get(Math.floor(i / B) + bx * (Math.floor(j / B) + by * Math.floor(k / B))) || shapes;
      const e = cell * .5; let gx, gy, gz; for (let r = 0; r < 2; r++) { gx = field(x + e, y, z) - field(x - e, y, z); gy = field(x, y + e, z) - field(x, y - e, z); gz = field(x, y, z + e) - field(x, y, z - e); const l = hyp(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l; if (r) break; const d = max(-cell * .6, min(cell * .6, field(x, y, z))); x -= gx * d; y -= gy * d; z -= gz * d; }
      // color of whatever is closest, and soft shade in the creases
      let best = 1e9; for (const s of near) { s.d = one(s, x, y, z); if (s.d < best) best = s.d; } let r = 0, g = 0, b = 0, w = 0; for (const s of near) { const q = Math.exp(-(s.d - best) / (cell * .22)); if (q < .01) continue; r += s.r * q; g += s.g * q; b += s.b * q; w += q; }
      const h = opt.ao || opt.cell * 5, ao = .58 + .42 * max(0, min(1, field(x + gx * h, y + gy * h, z + gz * h) / h)); id[o] = n++; P.push(x, y, z); N.push(gx, gy, gz); C.push(r / w * ao, g / w * ao, b / w * ao);
      if (opt.parts) { const W = {}; let sum = 0, top = 0; for (const s of near) { const q = Math.exp(-max(0, s.d - best) / (cell * .9)); if (q < .02) continue; sum += q; if (s.part) { const k = Math.floor(s.part); W[k] = (W[k] || 0) + q; if (!top || W[k] > W[top]) top = k; } } Q.push(top ? top + .99 * W[top] / sum : 0); }
      if (opt.bones) { const W = {}; for (const s of near) { const q = Math.exp(-max(0, s.d - best) / (opt.bend || cell)); if (q < .02) continue; for (const k in s.w) W[k] = (W[k] || 0) + s.w[k] * q; } const e = Object.entries(W).sort((x, y) => y[1] - x[1]).slice(0, 4), sum = e.reduce((s, x) => s + x[1], 0); for (let q = 0; q < 4; q++) { BI.push(e[q] ? opt.bones[e[q][0]] : 0); BW.push(e[q] ? e[q][1] / sum : 0); } }
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = at(i, j, k), s = F[o] < 0; for (let ax = 0; ax < 3; ax++) { if (F[o + step[ax]] < 0 === s) continue; const u = step[(ax + 1) % 3], v = step[(ax + 2) % 3], a = id[o], b = id[o - u], c = id[o - u - v], d = id[o - v]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; if (s) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); if (opt.parts) G.setAttribute('part', new THREE.Float32BufferAttribute(Q, 1)); if (opt.bones) { G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(BI, 4)); G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(BW, 4)); } G.userData.field = (x, y, z) => { near = shapes; return field(x, y, z); }; G.userData.key = key; G.userData.parts = partsOf(list); return G;
  };
  // glue a sculpted skin and a plain colored mesh together
  window.joinGeo = function (skin, m) {
    const g = new THREE.BufferGeometry(), n = skin.attributes.position.count, d = m.p.length / 3, ix = Array.from(skin.index.array); for (let i = 0; i < d; i++) ix.push(n + i);
    for (const [k, l] of [['position', m.p], ['normal', m.n], ['color', m.c]]) { const A = skin.attributes[k].array, o = new Float32Array(A.length + l.length); o.set(A); o.set(l, A.length); g.setAttribute(k, new THREE.BufferAttribute(o, 3)); } if (skin.attributes.part) { const A = skin.attributes.part.array, o = new Float32Array(n + d); o.set(A); o.set(m.q, n); g.setAttribute('part', new THREE.BufferAttribute(o, 1)); } g.setIndex(ix); return g;
  };

  /* ================= ONE BIG HAND. The plain one is the RIGHT hand: fingers +z, back of the hand +y, thumb +x ================= */
  const hands = {};
  window.sculptHand = function (skin, fur, fist) {
    const key = skin + fur + fist; if (hands[key]) return hands[key]; const l = [], limb = (a, b, r, q, soft, col) => l.push({ kind: 'limb', a, b, r, q, soft, col: col || skin });
    // a slim palm that runs straight into the arm (bendyArm), without a step at the wrist
    // the palm is flat like a real one: four thin rolls next to each other that melt into one piece
    for (const [x, w, z, r] of [[-.031, -.014, .040, .0182], [-.011, -.005, .046, .0190], [.010, .005, .046, .0190], [.030, .013, .040, .0186]]) limb([w, .001, -.040], [x, .003, z], .0215, r, .022);
    limb([0, .001, -.112], [0, .001, -.060], .0268, .0262, .016, fur);
    // three slim fingers and a thumb, with a clean gap between them
    const F = [[-.0350, .92], [-.0005, 1.06], [.0340, .95]];
    if (fist) { for (const [x, k] of F) { limb([x, .006, .040], [x, .002, .072 * k], .0172, .0172, .010); limb([x, .000, .073 * k], [x * .97, -.031, .062], .0168, .0160, .004); limb([x * .97, -.033, .058], [x * .94, -.035, .032], .0152, .0142, .004); } limb([.030, -.006, -.002], [.051, -.020, .030], .0172, .0166, .018); limb([.051, -.022, .032], [.024, -.046, .056], .0160, .0148, .005); }
    else { for (const [x, k] of F) { limb([x, .004, .040], [x * 1.22, .007, .048 + .048 * k], .0170, .0160, .010); limb([x * 1.22, .007, .048 + .048 * k], [x * 1.36, -.005, .048 + .102 * k], .0160, .0140, .004); } limb([.026, -.004, -.010], [.060, -.010, .020], .0178, .0162, .020); limb([.060, -.010, .020], [.080, -.012, .058], .0160, .0140, .005); }
    return hands[key] = sculpt(l, { cell: .0040, k: .009, ao: .016 });
  };
  /* ================= ONE SMOOTH ARM from the shoulder to the wrist: a straight upper arm, an elbow and a straight strong forearm. No noodle =================
     arm.userData.bend(shoulder, wrist, handDirection, elbowSide, scale, howLong) every frame, in world space */
  window.bendyArm = function (mat, fur) {
    const N = 30, S = 18, n = (N + 1) * S, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), ix = [], g = new THREE.BufferGeometry(), V = () => new THREE.Vector3(); for (let i = 0; i < N; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S; ix.push(a, b, a + S, b, b + S, a + S); }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(ix); const m = new THREE.Mesh(g, mat); m.frustumCulled = false;
    const P = Array.from({ length: N + 1 }, V), E = V(), D = V(), Q = V(), T = V(), X = V(), Y = V(), tmp = V(), R = [], AT = [], bump = (t, at, w) => Math.exp(-(((t - at) / w) ** 2));
    // where the rings sit (more of them round the elbow) and how thick the arm is there: round shoulder, muscle, slim elbow, big forearm, slim wrist that fits the hand
    for (let i = 0; i <= N; i++) { const u = i / N, t = AT[i] = u + .055 * Math.sin(u * 6.2832), cap = t < .10 ? Math.sqrt(Math.max(0, 1 - (1 - t / .10) ** 2)) : 1; R.push(cap * (t < .5 ? .0400 + .0075 * bump(t, .24, .17) : .0400 - .0135 * Math.max(0, (t - .72) / .28) ** 1.15 + .0095 * bump(t, .665, .115))); }
    m.userData.fur = (c) => { const q = new THREE.Color(c); for (let i = 0; i <= N; i++) for (let j = 0; j < S; j++) { const k = .80 + .20 * Math.min(1, i / N * 1.6), o = (i * S + j) * 3; col[o] = q.r * k; col[o + 1] = q.g * k; col[o + 2] = q.b * k; } g.attributes.color.needsUpdate = true; }; m.userData.fur(fur);
    m.userData.bend = (a, b, dir, side, scale, long) => {
      // two bones of the same length. Only when you reach further than your arm is long they get a little longer
      D.copy(b).sub(a); const d = Math.max(.02, D.length()), h2 = Math.max(long, d * 1.004) / 2; D.divideScalar(d); Q.copy(side).addScaledVector(D, -side.dot(D)); if (Q.lengthSq() < 1e-5) Q.set(0, -1, 0).addScaledVector(D, D.y); Q.normalize(); E.copy(a).addScaledVector(D, d / 2).addScaledVector(Q, Math.sqrt(Math.max(0, h2 * h2 - d * d / 4))); const w = .17;      // w = how round the elbow is
      for (let i = 0; i <= N; i++) { const t = AT[i]; if (Math.abs(t - .5) >= w) { if (t < .5) P[i].copy(a).lerp(E, t * 2); else P[i].copy(E).lerp(b, t * 2 - 1); } else { const u = (t - .5 + w) / (2 * w), v = 1 - u; P[i].copy(a).lerp(E, 1 - w * 2).multiplyScalar(v * v).addScaledVector(E, 2 * u * v).addScaledVector(tmp.copy(E).lerp(b, w * 2), u * u); } }
      X.set(.31, .17, .93); for (let i = 0; i <= N; i++) { T.copy(P[Math.min(N, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); X.addScaledVector(T, -X.dot(T)).normalize(); Y.crossVectors(T, X); const r = R[i] * scale * (1 - (m.userData.slim || 0) * (1 - i / N) ** 1.5), sl = (R[Math.min(N, i + 1)] - R[Math.max(0, i - 1)]) * scale / Math.max(1e-4, P[Math.min(N, i + 1)].distanceTo(P[Math.max(0, i - 1)]));
        for (let j = 0; j < S; j++) { const q = j / S * 6.2831853, x = Math.cos(q), y = Math.sin(q), o = (i * S + j) * 3; tmp.set(X.x * x + Y.x * y, X.y * x + Y.y * y, X.z * x + Y.z * y); pos[o] = P[i].x + tmp.x * r; pos[o + 1] = P[i].y + tmp.y * r; pos[o + 2] = P[i].z + tmp.z * r; tmp.addScaledVector(T, -Math.min(3, sl)).normalize(); nor[o] = tmp.x; nor[o + 1] = tmp.y; nor[o + 2] = tmp.z; } }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
    };
    return m;
  };
})();
