/* CYBORG: everything for the new shop. An outfit that turns a monkey half into a robot, a bat, a base, plungers and the shop stand itself.
   His RIGHT side (-x) is the robot side, the other half stays a normal cute monkey.
   Shapes are built around the monkey's own size, like in drip.js: head middle 0,1.45,.05, face at z .23, back at z -.18 */
(function () {
  'use strict';
  const { sin, cos, abs, min, max, hypot, sqrt, ceil, PI } = Math, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const STEEL = '#9fabbd', LIGHT = '#ccd5e2', DARK = '#4f596c', COAL = '#22232b', CYAN = '#35e6ff', RED = '#ff3434', YELLOW = '#ffc21f';

  /* ================= two paints: shiny steel, and light that breathes ================= */
  const T = { value: 0 }, clock = () => { T.value = performance.now() * .001 % 1000; };
  // a pretend bright room is mirrored in the steel: light above, a dark line at the horizon, two tall windows. The game has no real mirror pictures and plain "metal" only turns black
  const mirror = (w) => `{ vec3 eS = normalize(vViewPosition), rS = (vec4(reflect(-eS, normal), 0.) * viewMatrix).xyz; float hS = rS.y, aS = atan(rS.x, rS.z), upS = smoothstep(-${w}, ${w}, hS);
      float kS = mix(mix(.36, .80, smoothstep(0., -.9, hS)), mix(1.50, .78, smoothstep(.06, .95, hS)), upS) + .80 * smoothstep(.45, .95, cos(aS * 2. + .7)) * smoothstep(.02, .30, hS) * (1. - smoothstep(.50, .85, hS));
      outgoingLight *= kS * mix(vec3(1.05, .98, .93), vec3(.95, .99, 1.06), upS); }`;
  const steelPaint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), glowPaint = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
  const shiny = (m, w, spec) => { m.onBeforeCompile = (S) => { edgeLight(S); S.uniforms.edgeSpec = { value: spec }; S.fragmentShader = S.fragmentShader.replace('#include <envmap_fragment>', mirror(w)); }; m.customProgramCacheKey = () => 'steel' + w; return m; }, wallPaint = shiny(steelPaint.clone(), '.75', .16), plainPaint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); shiny(steelPaint, '.09', .30);
  // red lights blink, all other lights breathe slowly
  glowPaint.onBeforeCompile = (S) => { S.uniforms.T = T; S.fragmentShader = S.fragmentShader.replace('#include <common>', '#include <common>\nuniform float T;').replace('#include <color_fragment>', '#include <color_fragment>\n{ float red = step(.5, vColor.r - vColor.g); diffuseColor.rgb *= mix(.86 + .14 * sin(T * 2.6), .30 + .70 * smoothstep(-.1, .3, sin(T * 4.2)), red); }'); }; glowPaint.customProgramCacheKey = () => 'breathe';
  const isGlow = (o) => { o.onBeforeRender = clock; return o; };

  /* ================= carving: like sculpt, but the shape is one little function, so things can also be CUT OUT of it =================
     f(x, y, z) = how far it is to the skin (minus = inside), paint(x, y, z) = color, hide(x, y, z) = nobody can see this part, leave it out */
  const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k), egg = (x, y, z, a, b, c) => { const X = x / a, Y = y / b, Z = z / c, k = sqrt(X * X + Y * Y + Z * Z), g = hypot(X / a, Y / b, Z / c); return g < 1e-9 ? -min(a, b, c) : k * (k - 1) / g; };
  const block = (x, y, z, a, b, c, r) => { const X = abs(x) - a + r, Y = abs(y) - b + r, Z = abs(z) - c + r; return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r; }, rod = (x, y, z, ax, ay, az, bx, by, bz, r) => { const X = x - ax, Y = y - ay, Z = z - az, u = bx - ax, v = by - ay, w = bz - az, t = clamp((X * u + Y * v + Z * w) / (u * u + v * v + w * w), 0, 1); return hypot(X - u * t, Y - v * t, Z - w * t) - r; };
  const tints = {}, tint = (c) => tints[c] || (tints[c] = new THREE.Color(c));
  function carve(f, lo, hi, cell, paint, hide) {
    const nx = ceil((hi[0] - lo[0]) / cell) + 1, ny = ceil((hi[1] - lo[1]) / cell) + 1, nz = ceil((hi[2] - lo[2]) / cell) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k), step = [1, nx, nx * ny], B = 4, far = cell * B * 1.15, P = [], N = [], C = [], I = [], e = cell * .4; let n = 0;
    for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const m = f(lo[0] + (i + 1.5) * cell, lo[1] + (j + 1.5) * cell, lo[2] + (k + 1.5) * cell), all = abs(m) > far; for (let c = k; c < min(k + B, nz); c++) for (let b = j; b < min(j + B, ny); b++) for (let a = i; a < min(i + B, nx); a++) F[at(a, b, c)] = all ? m : f(lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell); }
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const o = at(i, j, k); let mask = 0; for (let c = 0; c < 8; c++) if (F[o + (c & 1) + (c >> 1 & 1) * step[1] + (c >> 2) * step[2]] < 0) mask |= 1 << c; if (!mask || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, m = 0; for (let c = 0; c < 8; c++) for (let ax = 0; ax < 3; ax++) { if (c >> ax & 1) continue; const c2 = c | 1 << ax, u = F[o + (c & 1) + (c >> 1 & 1) * step[1] + (c >> 2) * step[2]], v = F[o + (c2 & 1) + (c2 >> 1 & 1) * step[1] + (c2 >> 2) * step[2]]; if (u < 0 === v < 0) continue; const t = u / (u - v), p = [c & 1, c >> 1 & 1, c >> 2]; p[ax] += t; sx += p[0]; sy += p[1]; sz += p[2]; m++; }
      let x = lo[0] + (i + sx / m) * cell, y = lo[1] + (j + sy / m) * cell, z = lo[2] + (k + sz / m) * cell, gx, gy, gz; for (let r = 0; r < 2; r++) { gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); const l = hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (r) break; const d = clamp(f(x, y, z), -cell * .6, cell * .6); x -= gx * d; y -= gy * d; z -= gz * d; }
      const h = cell * 3, ao = .62 + .38 * clamp(f(x + gx * h, y + gy * h, z + gz * h) / h, 0, 1), c = tint(paint(x, y, z, gx, gy, gz)); id[o] = n++; P.push(x, y, z); N.push(gx, gy, gz); C.push(c.r * ao, c.g * ao, c.b * ao);
    }
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = at(i, j, k), s = F[o] < 0; for (let ax = 0; ax < 3; ax++) { if (F[o + step[ax]] < 0 === s) continue; const u = step[(ax + 1) % 3], v = step[(ax + 2) % 3], a = id[o], b = id[o - u], c = id[o - u - v], d = id[o - v]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; if (hide && [a, b, c, d].every(q => hide(P[q * 3], P[q * 3 + 1], P[q * 3 + 2]))) continue; if (s) I.push(a, b, c, a, c, d); else I.push(a, c, b, a, d, c); } }
    return { P, N, C, I };
  }
  // puts a carved piece into a Mesher, with its own colors
  const glue = (m, g) => { for (const i of g.I) { const k = i * 3; m.p.push(g.P[k], g.P[k + 1], g.P[k + 2]); m.n.push(g.N[k], g.N[k + 1], g.N[k + 2]); m.c.push(g.C[k], g.C[k + 1], g.C[k + 2]); m.q.push(m.pt); } };
  // something round, turned on a lathe. line = [radius, height, color] from the bottom to the top. The same spot twice gives a sharp edge
  function lathe(m, line, seg, matrix, squash) {
    const L = line.length, nr = line.map(([r, y], i) => { const a = i && hypot(line[i - 1][0] - r, line[i - 1][1] - y) > 1e-6 ? line[i - 1] : null, b = i < L - 1 && hypot(line[i + 1][0] - r, line[i + 1][1] - y) > 1e-6 ? line[i + 1] : null, n = [0, 0]; for (const [p, q] of [[a, [r, y]], [[r, y], b]]) if (p && q) { const u = q[0] - p[0], v = q[1] - p[1], l = hypot(u, v) || 1; n[0] += v / l; n[1] -= u / l; } const l = hypot(...n) || 1; return [n[0] / l, n[1] / l]; });
    const M = matrix || new THREE.Matrix4(), NM = new THREE.Matrix3().getNormalMatrix(M), at = (i, a) => V(sin(a) * line[i][0], line[i][1], cos(a) * line[i][0]).applyMatrix4(M), nn = (i, a) => V(sin(a) * nr[i][0], nr[i][1], cos(a) * nr[i][0]).applyMatrix3(NM).normalize(); let col = STEEL;
    for (let i = 0; i < L - 1; i++) { col = line[i][2] || col; if (hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]) < 1e-6) continue; const c0 = tint(col), c1 = tint(line[i + 1][3] || col); for (let k = 0; k < seg; k++) { const a = k / seg * TAU, b = (k + 1) / seg * TAU, q = [[i, a, c0], [i, b, c0], [i + 1, b, c1], [i + 1, a, c1]]; for (const t of line[i][0] < 1e-6 ? [[0, 2, 3]] : line[i + 1][0] < 1e-6 ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]]) for (const e of t) { const [j, w, c] = q[e], p = at(j, w), n = nn(j, w); m.p.push(p.x, p.y, p.z); m.n.push(n.x, n.y, n.z); m.c.push(c.r, c.g, c.b); m.q.push(m.pt); } } }
    return m;
  }
  const place = (x, y, z, dir, s) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), V(s || 1, s || 1, s || 1));       // stands a lathe piece on a spot, pointing in a direction
  // a smooth hose or cable through some points
  function hose(m, pts, r, col, seg, round) { const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p))); m.geo(new THREE.TubeGeometry(curve, seg || 12, r, round || 7, false), col, null, 0); return m; }

  // a thin line drawn on a carved piece: every point is pulled onto the skin first. lift = how high above it
  function draw(m, f, pts, w, col, lift, closed) {
    const e = .003, on = (q) => { const p = V(...q), g = V(); for (let i = 0; i < 9; i++) { g.set(f(p.x + e, p.y, p.z) - f(p.x - e, p.y, p.z), f(p.x, p.y + e, p.z) - f(p.x, p.y - e, p.z), f(p.x, p.y, p.z + e) - f(p.x, p.y, p.z - e)).normalize(); if (i < 8) p.addScaledVector(g, (lift || .0016) - f(p.x, p.y, p.z)); } return [p, g]; }, L = pts.map(on), n = L.length;
    const side = L.map(([p, g], i) => { const a = L[closed ? (i + n - 1) % n : max(0, i - 1)][0], b = L[closed ? (i + 1) % n : min(n - 1, i + 1)][0]; return V().subVectors(b, a).cross(g).normalize().multiplyScalar(w / 2); });
    for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, [p, g] = L[i], [q, h] = L[j], a = p.clone().add(side[i]), b = p.clone().sub(side[i]), c = q.clone().sub(side[j]), d = q.clone().add(side[j]); m.tri(a, d, c, col, 0, g, h, h); m.tri(a, c, b, col, 0, g, h, g); }
  }
  const way = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));

  /* ================= 1. THE OUTFIT ================= */
  // how far a spot is from the skin of his head (the chin sticks out a bit more than a plain egg)
  const head = (x, y, z) => egg(x, y - 1.45, z - .045, .246, .250, .190) - clamp((1.39 - y) * .2, 0, .04), bump = (d, w) => Math.exp(-(d / w) * (d / w)), under = (x, y, z) => head(x, y, z) < -.002;
  // a spot on his face: x and y as you see him from the front, off = how far in front of the skin
  const onFace = (x, y, off) => { let z = .30; for (let i = 0; i < 30; i++) { const d = head(x, y, z) - off; if (d < .0004) break; z -= d * .8; } return V(x, y, z); }, outOf = (p) => V(p.x / .246 / .246, (p.y - 1.45) / .25 / .25, (p.z - .045) / .19 / .19).normalize();
  const EYE = onFace(-.088, 1.478, .030), EYE_N = outOf(EYE).lerp(V(0, 0, 1), .45).normalize();
  const lip = (t) => 1.327 + .034 * t * t;
  const seam = (y) => -.002 - .038 * soft(.082, .016, abs(y - 1.413));         // the metal goes around his nose
  function mask(x, y, z) {
    const h = head(x, y, z), brow = hypot(max(0, abs(x + .098) - .070), y - 1.562 + (x + .098) * .16), off = .0225 + .012 * bump(brow, .019) + .006 * bump(hypot(x + .155, y - 1.405), .05);
    let d = smax(h - off, -.008 - h, .010); d = smax(d, x - seam(y), .012); d = smax(d, y - 1.655, .012); d = smax(d, (1.262 + .50 * max(0, -x - .08) - y) * .9, .014); return smax(d, .070 - z + .25 * max(0, 1.42 - y), .012);
  }
  // the plate on his skull: over the top and down the back of his head
  const low = (z) => z > .15 ? 1.630 : z > .05 ? mix(1.53, 1.630, (z - .05) / .10) : z > -.05 ? mix(1.40, 1.53, (z + .05) / .10) : mix(1.355, 1.40, clamp((z + .15) / .10, 0, 1));
  const skull = (x, y, z) => { const h = head(x, y, z); let d = smax(h - .0285 - .005 * bump(x + .016, .013), -.008 - h, .010); d = smax(d, x + .001, .008); return smax(d, (low(z) - y) * .75, .012); };
  const EAR = V(-.262, 1.468, .037);
  // the box on his back leans with his back. packZ = the middle of the box at every height
  const packZ = (y) => -.318 + (y - .97) * .22, pack = (x, y, z) => block(x, y - .97, z - packZ(y), .175 - .02 * soft(.95, .80, y), .200, .080, .055), CORE = place(0, 1.0, packZ(1.0) - .081, V(0, .22, -1));
  const outfit = {
    hat: { id: 'cyhat', name: 'Steel Skull', set: 'cyborg', cost: 0,
      build(m) {
        glue(m, carve(skull, [-.29, 1.28, -.18], [.02, 1.75, .24], .0165, () => STEEL, under)); lathe(m, [[.100, -.13, DARK], [.108, -.02], [.116, .030], [.118, .080], [.113, .110], [.102, .128], [.088, .134], [.070, .134]], 26, place(-.218, EAR.y, EAR.z, V(-1, 0, 0)));
        hose(m, way(9, t => { const x = -.004 - t * .205; let y = 1.63, p; for (let i = 0; i < 6; i++) { p = onFace(x, y, .0250); y = mix(y, low(p.z) + .012, .7); } return [p.x, p.y, p.z]; }), .0095, DARK, 18, 7);      // a clean edge at the front
        draw(m, skull, way(14, t => { const a = -.75 + t * 2.75; return [-.13, 1.45 + cos(a) * .24, .045 - sin(a) * .19]; }), .0045, COAL); draw(m, skull, way(10, t => [-.03 - t * .22, 1.60 - t * .03, -.10 - .05 * cos(t * 1.4)]), .0045, COAL);
        lathe(m, [[.092, -.02, STEEL], [.090, .003], [.082, .006], [.080, .001, COAL], [.034, .001], [.034, .001, LIGHT], [.032, .012], [.020, .018], [0, .019]], 22, place(-.352, EAR.y, EAR.z, V(-1, 0, 0)));
        lathe(m, [[.026, -.02, STEEL], [.026, .012], [.018, .022], [.0085, .028], [.0065, .26], [.013, .262, COAL], [.013, .276], [0, .276]], 10, place(-.285, 1.572, .02, V(-.20, 1, -.12)));
      },
      glow(m) {
        lathe(m, [[.050, .001, CYAN], [.055, .006], [.062, .006], [.067, .001]], 24, place(-.352, EAR.y, EAR.z, V(-1, 0, 0))); draw(m, skull, way(22, t => { const a = -.62 + t * 2.75; return [-.0165, 1.45 + cos(a) * .29, .045 - sin(a) * .23]; }), .0070, CYAN, .0015);
        const p = V(-.285, 1.572, .02).addScaledVector(V(-.20, 1, -.12).normalize(), .292); m.add('soft', RED, p.x, p.y, p.z, .024);
      } },
    face: { id: 'cyface', name: 'Half Robot', set: 'cyborg', cost: 0,
      build(m) {
        glue(m, carve(mask, [-.29, 1.23, .02], [.03, 1.68, .29], .0105, () => STEEL, under));
        lathe(m, [[.069, -.022, LIGHT], [.067, .001], [.059, .007], [.054, .005], [.052, .000, COAL], [.051, .006], [.047, .011], [.042, .011], [.041, .004]], 26, place(EYE.x, EYE.y, EYE.z, EYE_N));
        draw(m, mask, way(10, t => [-.010 - .110 * t, lip(t), .285 - .035 * t]), .040, COAL, .002); { const p = onFace(-.120, lip(1), .026), n = outOf(p); lathe(m, [[.020, 0, COAL], [0, 0]], 14, place(p.x, p.y, p.z, n)); }
        draw(m, mask, [[-.152, 1.470, .2], [-.18, 1.462, .17], [-.215, 1.46, .13], [-.25, 1.462, .09]], .0045, COAL); draw(m, mask, [[-.150, 1.345, .20], [-.175, 1.350, .17], [-.205, 1.365, .13], [-.225, 1.380, .10]], .0045, COAL);
        for (const [x, y] of [[-.185, 1.420], [-.185, 1.510]]) { const p = onFace(x, y, .024), n = outOf(p); lathe(m, [[.0125, -.004, DARK], [.0125, .002], [.009, .005], [0, .0055]], 10, place(p.x, p.y, p.z, n)); }
      },
      glow(m) {
        hose(m, way(12, t => { const y = 1.262 + t * .385, p = onFace(seam(y) - .003, y, .0205); return [p.x, p.y, p.z]; }), .0058, CYAN, 34, 5);
        lathe(m, [[.0415, .004, '#0a6f96', '#1fb9e0'], [.034, .0095, '#1fb9e0', CYAN], [.024, .014, CYAN, CYAN], [.0165, .016, '#c9fbff', '#c9fbff'], [0, .0175, '#ffffff', '#ffffff']], 24, place(EYE.x, EYE.y, EYE.z, EYE_N));
        for (let i = 0; i < 5; i++) draw(m, mask, way(2, t => { const q = (i + .16 + t * .66) / 5; return [-.010 - .110 * q, lip(q), .285 - .035 * q]; }), .017, CYAN, .0035);      // a smile made of little lamps
      } },
    back: { id: 'cyback', name: 'Power Core', set: 'cyborg', cost: 0,
      build(m) {
        glue(m, carve(pack, [-.21, .74, -.46], [.21, 1.20, -.16], .0205, () => STEEL, (x, y, z) => z > packZ(y) + .045));
        lathe(m, [[0, .001, COAL], [.084, .001], [.084, .001, LIGHT], [.088, .016], [.096, .020], [.104, .014], [.108, -.02]], 28, CORE); for (const s of [1, -1]) { m.add('box', COAL, s * .128, .97, packZ(.97) - .0795, .048, .27, .006, .2165, 0, 0, 0); for (const y of [.848, 1.092]) lathe(m, [[.012, -.020, LIGHT], [.028, -.018], [.031, -.010], [.031, .010], [.028, .018], [.012, .020]], 12, place(s * .128, y, packZ(y) - .092, V(0, 1, .22))); hose(m, [[s * .13, 1.13, -.26], [s * .165, 1.215, -.16], [s * .175, 1.235, -.02], [s * .165, 1.16, .12], [s * .15, 1.02, .175]], .021, COAL, 12, 7); lathe(m, [[.030, -.012, LIGHT], [.034, 0], [.028, .012], [0, .016]], 12, place(s * .15, 1.02, .180, V(0, .1, 1))); lathe(m, [[.022, .03, DARK], [.034, -.02], [.042, -.05], [.030, -.05], [.020, -.01]], 14, place(s * .085, .775, packZ(.775) - .01, V(0, 1, .22))); }
      },
      glow(m) {
        lathe(m, [[.080, .002, '#0a5f86', '#17a5cf'], [.060, .008, '#17a5cf', CYAN], [.034, .012, CYAN, '#c9fbff'], [0, .016, '#ffffff', '#ffffff']], 28, CORE); for (const s of [1, -1]) { lathe(m, [[.0165, .86, CYAN], [.0165, 1.08]], 10, new THREE.Matrix4().set(1, 0, 0, s * .128, 0, 1, 0, 0, 0, .22, 1, packZ(0) - .092, 0, 0, 0, 1)); lathe(m, [[.030, 0, RED], [0, .004]], 12, place(s * .085, .775 - .045, packZ(.775) - .02, V(0, -1, -.22))); }
      },
      // the star in front of the light turns
      turn(m) { for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; m.add('box', DARK, sin(a) * .045, cos(a) * .045, 0, .020, .072, .010, 0, 0, -a, 0); } m.add('tube', LIGHT, 0, 0, 0, .020, .018, .020, 1.5708, 0, 0, 0); }, axle: [0, 1.0, -.0] },
    fur: { id: 'cyfur', name: 'Half Steel', set: 'cyborg', cost: 0, col: '#a86c3e', steel: 1 }
  };
  for (const k in outfit) DRIP[k].push(outfit[k]);
  // the same way of building as all other things to wear, only with the shiny paints
  const kept = {}, once = (key, make) => kept[key] || (kept[key] = make()), meshOf = (key, paint, f) => { const g = once(key, () => { const m = new Mesher(); f(m); return m.build(); }), o = new THREE.Mesh(g, paint); return paint === glowPaint ? isGlow(o) : o; };
  const plain = window.dripModel; window.dripModel = (kind, i) => {
    const g = plain(kind, i), it = DRIP[kind][i]; if (it.set !== 'cyborg') return g; g.children.forEach(o => { if (o.material.isMeshBasicMaterial) isGlow(o).material = glowPaint; else o.material = steelPaint; });
    if (it.turn) { const o = meshOf(it.id + 'turn', steelPaint, it.turn), q = new THREE.Group(); q.position.set(0, 1.0 - .94, packZ(1.0) - .100 + .03); q.rotation.x = .216; o.onBeforeRender = () => { clock(); o.rotation.z = T.value * 1.1; }; q.add(o); g.add(q); } return g;
  };

  /* ---- his fur: the robot half is steel with thin lines, the other half stays fur ---- */
  const LAMP = '#include <tonemapping_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.036, .79, 1.) * (.86 + .14 * sin(T * 2.6)), lampS);';
  const HALF = `float bodyLine(float d, float w) { float q = fwidth(d) * 1.2 + 1e-5; return (1. - smoothstep(w, w + q, abs(d))) * clamp(w * 2. / q, 0., 1.); }`;
  const halfSteel = (skin) => (S) => { S.uniforms.T = T; S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvBP = position;');
    S.fragmentShader = S.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vBP; uniform float T; float robS, lampS;\n' + HALF).replace('#include <color_fragment>', `#include <color_fragment>
      { float q = fwidth(vBP.x) + 1e-5; robS = 1. - smoothstep(-q, q, vBP.x + .003); lampS = 0.; float ao = clamp(vColor.r / ${skin ? '.80' : '.521'}, 0., 1.); vec2 a = vBP.xy - vec2(-.325, 1.08); float s = dot(a, vec2(-.644, -.765)), w = abs(dot(a, vec2(-.765, .644))), arm = step(w, .16) * step(vBP.x, -.30); vec3 c = ${skin ? 'vec3(.50, .56, .66)' : 'vec3(.165, .19, .245)'};
        ${skin ? '' : `float cut = max(bodyLine(vBP.y - .86 - .25 * vBP.x, .0035), bodyLine(vBP.y - .66 - .2 * vBP.x, .0035)) * (1. - arm); cut = max(cut, arm * bodyLine(s - .10, .004)); c = mix(c, c * .28, max(cut, arm * smoothstep(.335, .345, s))); lampS = max(bodyLine(vBP.x + .010, .0045), arm * bodyLine(s - .30, .0060));`}
        diffuseColor.rgb = mix(diffuseColor.rgb, c * ao, robS); lampS *= robS; }`).replace('#include <opaque_fragment>', `{ vec3 fur_ = outgoingLight; ${mirror('.32')} outgoingLight = mix(fur_, outgoingLight, robS); }\n#include <opaque_fragment>`).replace('#include <tonemapping_fragment>', LAMP); };
  const furPaint = { Fur: halfSteel(false), Details: halfSteel(true) }, NONE = THREE.Material.prototype.onBeforeCompile, NOKEY = THREE.Material.prototype.customProgramCacheKey;
  // a shoulder plate and a big steel sleeve on his right arm. They hang on the bones, so they move with the arm and are gone when the arm is gone
  const ARM = V(-.25, -.31, .03).normalize(), armGear = () => {
    const up = new THREE.Group(), down = new THREE.Group();
    up.add(meshOf('pad', steelPaint, m => lathe(m, [[.150, -.055, STEEL], [.166, -.045], [.168, -.020], [.150, -.012, DARK], [.152, .000, STEEL], [.140, .050], [.105, .092], [.055, .114], [0, .120]], 24, place(-.050, .025, 0, V(-.80, .60, 0)))));
    down.add(meshOf('sleeve', steelPaint, m => lathe(m, [[.105, .060, COAL], [.128, .066, STEEL], [.137, .080], [.137, .110], [.130, .120], [.124, .122, COAL], [.124, .142, LIGHT], [.130, .144], [.131, .160], [.118, .285], [.112, .290, COAL], [.112, .308, STEEL], [.119, .310], [.124, .325], [.124, .352], [.116, .364], [.090, .366, COAL], [.070, .350]], 26, place(0, 0, 0, ARM))));
    down.add(meshOf('sleevelight', glowPaint, m => { lathe(m, [[.1255, .126, CYAN], [.1255, .138]], 26, place(0, 0, 0, ARM)); lathe(m, [[.1135, .294, CYAN], [.1135, .304]], 26, place(0, 0, 0, ARM)); })); return [up, down];
  };
  const steelFur = (mk, on, shadow) => {
    for (const k in furPaint) { const m = mk.materials[k]; m.onBeforeCompile = on ? furPaint[k] : NONE; m.customProgramCacheKey = on ? () => 'half' + k : NOKEY; m.needsUpdate = true; } mk.meshes.Fur.onBeforeRender = on ? clock : () => { };
    if (on) { const [up, down] = mk.gear = mk.gear || armGear(); mk.bones.UpperArm_R.add(up); mk.bones.LowerArm_R.add(down); for (const g of mk.gear) g.traverse(o => { if (o.isMesh) o.castShadow = !!shadow && o.material !== glowPaint; }); } else if (mk.gear) mk.gear.forEach(g => g.parent && g.parent.remove(g));
  };
  const dress = window.dressMonkey; window.dressMonkey = (mk, look, shadow) => { look = dress(mk, look, shadow); const on = !!DRIP.fur[look[3]].steel; if (!!mk.steel !== on) { mk.steel = on; steelFur(mk, on, shadow); } return look; };

  /* ================= 2. YOUR OWN HANDS AND ARMS: the same smooth shapes, but made of steel. Call it after userData.fur(color) ================= */
  const KNUCKLES = 'min(distance(p.xz, vec2(-.031, .040)), min(distance(p.xz, vec2(-.0005, .046)), distance(p.xz, vec2(.034, .040))))';
  const steelHand = (S) => {
    edgeLight(S); S.uniforms.edgeSpec = { value: .22 }; S.uniforms.T = T; S.vertexShader = S.vertexShader.replace('#include <common>', '#include <common>\nattribute float ring; varying float vRing; varying vec3 vBP, vBN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRing = ring; vBP = position; vBN = normal;');
    S.fragmentShader = S.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRing; varying vec3 vBP, vBN; uniform float T; float lampS;\n' + HALF).replace('#include <color_fragment>', `#include <color_fragment>
      { vec3 p = vBP, dark = vec3(.075, .09, .12), light = vec3(.33, .38, .46); float t = vRing, ao = vColor.r; vec3 c;
        if (t > -.5) { float plate = smoothstep(.590, .592, t) - smoothstep(.930, .932, t); c = mix(mix(dark, dark * .22, smoothstep(.445, .449, t) - smoothstep(.551, .555, t)), light, plate); c *= 1. - .8 * max(bodyLine(t - .598, .004), bodyLine(t - .922, .004)); lampS = max(bodyLine(t - .578, .0055), max(bodyLine(t - .945, .0055), bodyLine(t - .30, .0055))); }
        else { c = mix(dark, light, smoothstep(-.0735, -.0725, p.z)); c *= 1. - .8 * bodyLine(p.z + .066, .0011); lampS = vBN.y > .35 ? bodyLine(${KNUCKLES}, .0052) : 0.; c *= vBN.y > .35 ? 1. - .85 * bodyLine(${KNUCKLES} - .0075, .0014) : 1.; }
        diffuseColor.rgb *= c / max(vColor.rgb, vec3(.001)) * ao; }`).replace('#include <envmap_fragment>', mirror('.14')).replace('#include <tonemapping_fragment>', LAMP); };
  const greys = new WeakMap(), greyOf = (g) => { if (greys.has(g)) return greys.get(g); const a = g.attributes, n = a.position.count, c = new Float32Array(n * 3), r = new Float32Array(n).fill(-1), top = [0, 0], z = (i) => a.position.getZ(i) < -.066 ? 1 : 0; for (let i = 0; i < n; i++) top[z(i)] = max(top[z(i)], a.color.getX(i)); for (let i = 0; i < n; i++) c.fill(abs(a.position.getZ(i) + .066) < .012 ? 1 : a.color.getX(i) / top[z(i)], i * 3, i * 3 + 3); const o = new THREE.BufferGeometry(); o.setAttribute('position', a.position); o.setAttribute('normal', a.normal); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setAttribute('ring', new THREE.BufferAttribute(r, 1)); o.setIndex(g.index); greys.set(g, o); return o; };
  window.cyborgHand = (hand, on, sleeve) => {
    const mat = hand.userData.mat, u = hand.userData; if (!u.skinPaint) u.skinPaint = [mat.onBeforeCompile, mat.customProgramCacheKey]; if (!!u.steel !== !!on) { u.steel = !!on; mat.onBeforeCompile = on ? steelHand : u.skinPaint[0]; mat.customProgramCacheKey = on ? () => 'steelhand' : u.skinPaint[1]; mat.needsUpdate = true; } if (!on) return hand;
    hand.traverse(o => { if (o.isMesh && o.material === mat && o.geometry.attributes.color) { if (!o.geometry.attributes.ring) o.geometry = greyOf(o.geometry); o.onBeforeRender = clock; } });
    if (sleeve) { const g = sleeve.geometry, n = g.attributes.position.count; if (!g.attributes.ring) { const r = new Float32Array(n), S = 18, N = n / S - 1; for (let i = 0; i < n; i++) { const q = Math.floor(i / S) / N; r[i] = q + .055 * sin(q * TAU); } g.setAttribute('ring', new THREE.BufferAttribute(r, 1)); } sleeve.userData.fur('#ffffff'); sleeve.onBeforeRender = clock; }
    return hand;
  };

  /* ================= 3. THE BAT. Exactly as long as the stick and as thick where you hold it ================= */
  window.TOOL_SKINS = { cyborg: { name: 'Cyborg Bat', set: 'cyborg', cost: 0, spin: [0, .455, 0],
    build(m) {
      lathe(m, [[0, -.120, STEEL], [.030, -.120], [.042, -.112], [.044, -.100], [.038, -.090], [.033, -.086, COAL], [.033, -.060], [.0355, -.056], [.0355, -.020], [.033, -.016], [.033, -.010], [.0355, -.006], [.0355, .030], [.033, .034], [.033, .040], [.0355, .044], [.0355, .080], [.033, .084], [.033, .090], [.0355, .094], [.0355, .130], [.033, .134], [.033, .165, LIGHT], [.043, .168], [.046, .180], [.043, .192], [.036, .196, DARK], [.040, .235], [.052, .300], [.058, .335], [.058, .352, LIGHT], [.0635, .354], [.0635, .372], [.054, .378, COAL], [.030, .378], [.022, .384]], 20);
      lathe(m, [[.022, .528, COAL], [.030, .534], [.054, .534, LIGHT], [.0635, .540], [.0635, .558], [.059, .560, DARK], [.063, .600], [.064, .640], [.063, .690, LIGHT], [.0655, .692], [.0655, .712], [.060, .742], [.044, .766], [.022, .777], [0, .779]], 20);
      for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; m.add('box', STEEL, sin(a) * .055, .456, cos(a) * .055, .021, .170, .013, 0, a, 0, 0); }
    },
    glow(m) { lathe(m, [[.0590, .343, CYAN], [.0615, .3475], [.0590, .352]], 20); lathe(m, [[.0615, .570, RED], [.0640, .578], [.0630, .586]], 20); lathe(m, [[.0650, .668, CYAN], [.0670, .675], [.0645, .682]], 20); lathe(m, [[.012, .384, '#1fb9e0', CYAN], [.021, .400, CYAN], [.024, .456, '#c9fbff'], [.021, .512, CYAN, '#1fb9e0'], [.012, .528]], 12); },
    moving(m) { for (let i = 0; i < 3; i++) m.add('box', LIGHT, sin(i / 3 * TAU) * .030, 0, cos(i / 3 * TAU) * .030, .010, .110, .007, 0, i / 3 * TAU, .35, 0); m.geo(new THREE.TorusGeometry(.033, .0045, 6, 18).rotateX(PI / 2), LIGHT, null, 0); } } };
  // puts a skin on any weapon model (your own, or the one another monkey holds) and takes it off again with dressTool(o, '')
  window.dressTool = (o, id) => {
    const u = o.userData, s = TOOL_SKINS[id]; id = s ? id : ''; if ((u.skin || '') === id) return o; u.plain = u.plain || [o.geometry, o.material]; (u.extra || []).forEach(q => o.remove(q)); u.extra = []; u.skin = id; if (!s) { [o.geometry, o.material] = u.plain; return o; }
    o.geometry = meshOf('tool' + id, steelPaint, s.build).geometry; o.material = steelPaint; if (s.glow) u.extra.push(meshOf('toolglow' + id, glowPaint, s.glow)); if (s.moving) { const q = meshOf('toolspin' + id, steelPaint, s.moving); q.position.set(...s.spin); q.onBeforeRender = () => { clock(); q.rotation.y = T.value * 2.4 % TAU; }; u.extra.push(q); } u.extra.forEach(q => { q.castShadow = false; o.add(q); }); return o;
  };
  window.makeTool = (id) => dressTool(new THREE.Mesh(new THREE.BufferGeometry(), steelPaint), id);

  /* ================= 4. THE PLUNGER. You hold it at 0, the cup points up (+y), the rim that touches the wall is at .24 =================
     userData.squish(k): 0 = normal, 1 = pressed flat on the wall. Then the rim is at userData.rim (.24 -> .17) */
  const rubber = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }); rubber.onBeforeCompile = (S) => { edgeLight(S); S.uniforms.edgeSpec = { value: .45 }; }; rubber.customProgramCacheKey = () => 'rubber';
  const CUP = [['#c81e2b', .019, .070, .019, .066], [0, .030, .074, .031, .069], [0, .034, .090, .038, .082], [0, .032, .104, .046, .094], [0, .046, .114, .066, .101], [0, .064, .134, .086, .112], [0, .073, .164, .100, .128], [0, .076, .196, .107, .146], ['#ff5a5a', .0775, .204, .109, .151], [0, .0835, .212, .114, .157], [0, .0850, .226, .115, .164], [0, .0815, .238, .112, .169], ['#8e1420', .0760, .240, .106, .170], [0, .0700, .228, .098, .166], [0, .0640, .180, .080, .150], [0, .040, .140, .050, .125], [0, 0, .130, 0, .120]];
  const cupGeo = (k) => once('cup' + k, () => { const m = new Mesher(); lathe(m, CUP.map(q => [q[1 + k * 2], q[2 + k * 2], q[0]]), 22); return m.build(); });
  window.makePlunger = (MAT) => {
    const g = new THREE.Group(), a = cupGeo(0), b = cupGeo(1), G = a.clone(), cup = new THREE.Mesh(G, rubber), stick = new THREE.Mesh(once('grip', () => { const m = new Mesher(); lathe(m, [[0, -.150, YELLOW], [.014, -.149], [.0225, -.140], [.0225, -.126], [.0170, -.120, '#e0b070'], [.0175, .066], [.0225, .068, '#8d99ae'], [.0225, .080], [.0175, .083]], 14); return m.build(); }), MAT ? MAT.solid : plainPaint); let was = 0; g.add(stick, cup);
    g.userData.rim = .24; g.userData.squish = (k) => { k = clamp(k, 0, 1); if (abs(k - was) < .004 && (k > 0 || !was)) return; was = k; for (const n of ['position', 'normal']) { const o = G.attributes[n].array, p = a.attributes[n].array, q = b.attributes[n].array; for (let i = 0; i < o.length; i++) o[i] = p[i] + (q[i] - p[i]) * k; G.attributes[n].needsUpdate = true; } g.userData.rim = mix(.24, .17, k); }; return g;
  };
  // puts a plunger into one of the big hands: out of the thumb side, exactly where the stick sits. The hand has to be a fist
  window.holdPlunger = (hand, p) => { p.rotation.z = -PI / 2; p.position.set(-.02, -.020, .047); hand.userData.grip.add(p); return p; };

  /* ================= 5. THE BASE: Cyborg Lab. Same walls as every other base (HOUSE_KIT in house.js), x = front ================= */
  // a big half monkey, half robot head that looks out over the street. M = where it stands. His right side is the robot
  function bigHead(m, g, M) {
    const E = new THREE.Euler(), put = (to, geo, col, x, y, z, a, b, c, rx, ry, rz) => to.geo(geo, col, M.clone().multiply(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(E.set(rx || 0, ry || 0, rz || 0)), V(a, b, c))), 0), U = UNIT_SHAPES, half = (from) => once('half' + from, () => new THREE.SphereGeometry(1, 12, 14, from, PI)), disc = (r, y) => [[r, 0], [r * .96, y], [0, y]];
    const FUR = '#7d5230', SKIN = '#e2bd8c', on = (x, y, o) => { const k = 1 - (x / 2) ** 2 - (y / 1.85) ** 2; return sqrt(max(.02, k)) * 1.55 + (o || 0); }, turned = (x, y, z, nx, ny, s) => M.clone().multiply(place(x, y, z, V(nx, ny, 1), s));
    put(m, half(PI / 2), FUR, 0, 0, 0, 2.0, 1.85, 1.55); put(m, half(-PI / 2), STEEL, 0, .02, 0, 2.08, 1.93, 1.63); put(m, U.tube, DARK, -.04, 0, 0, 1.93, .08, 1.63, 0, 0, PI / 2);
    // the monkey half: ear, pale face, eye, brow, half a grin
    put(m, U.round, FUR, 2.05, .1, -.05, .60, .72, .34, 0, .25, 0); put(m, U.round, '#e89a86', 2.12, .1, .14, .38, .48, .24, 0, .25, 0); put(m, U.round, SKIN, .76, .32, .93, .76, .86, .62, 0, .22, 0); put(m, U.round, SKIN, .66, -.72, .98, .74, .66, .60, .2, .2, 0);
    put(m, U.round, '#1c1014', .74, .32, 1.49, .30, .40, .10, 0, .22, 0); put(m, U.round, '#ffffff', .84, .50, 1.56, .11, .13, .05); put(m, U.round, '#ffffff', .62, .16, 1.58, .05, .06, .03); put(m, U.round, '#4a2c18', .76, .92, 1.40, .32, .07, .08, 0, .22, -.10); put(m, U.round, '#4a2416', .10, -.30, 1.66, .24, .17, .14);
    for (let i = 0; i < 6; i++) { const x = .16 + i * .15; put(m, U.round, '#3a1016', x, -.86 + (x - .1) ** 2 * .42, 1.60 - x * x * .22, .10, .055, .05); }
    // the robot half: ear with antenna, brow, eye like a lamp, a mouth of little lamps, bolts
    lathe(m, [[.75, 0, DARK], [.80, .20], [.70, .42], [.56, .44, COAL], [.52, .36], [.20, .38, STEEL], [.16, .52], [0, .54]], 18, M.clone().multiply(place(-1.86, .08, 0, V(-1, 0, 0)))); lathe(g, [[.40, .385, CYAN], [.50, .385]], 18, M.clone().multiply(place(-1.86, .08, 0, V(-1, 0, 0)))); put(m, U.tin, LIGHT, -2.32, 1.55, -.1, .05, 1.9, .05, 0, 0, .14); put(g, U.soft, RED, -2.46, 2.6, -.1, .20, .20, .20);
    { const x = -.80, y = .34, L = turned(x, y, on(x, y, .06), x * .28, y * .2); lathe(m, [[.66, -.12, LIGHT], [.64, .10], [.56, .16], [.50, .12, COAL], [.46, .02]], 22, L); lathe(g, [[.47, .05, '#0a6f96', '#1fb9e0'], [.38, .10, '#1fb9e0', CYAN], [.24, .15, CYAN, CYAN], [.16, .17, '#c9fbff', '#ffffff'], [0, .18]], 22, L); }
    put(m, U.box, DARK, -.86, 1.10, 1.30, 1.15, .20, .34, -.5, -.36, .16); for (const [x, y] of [[-1.55, .55], [-1.5, -.35], [-.35, 1.42]]) lathe(m, [[.10, -.04, DARK], [.10, .05], [0, .09]], 8, turned(x, y, on(x, y, .08), x * .5, y * .4));
    for (let i = 0; i < 6; i++) { const x = -.16 - i * .20, y = -.88 + (x + .1) ** 2 * .22; put(m, U.box, COAL, x, y, on(x, y, .06), .21, .40, .12, -.35, x * .55, 0); put(g, U.box, CYAN, x, y + .02, on(x, y, .13), .13, .24, .05, -.35, x * .55, 0); }
    put(g, once('seam', () => new THREE.TorusGeometry(1, .02, 5, 26, PI)), CYAN, -.0, .02, 0, 1.68, 1.98, 1.6, PI / 2 * 0, PI / 2 * -1, -PI / 2 * 0);
  }
  HOUSES.push({ id: 'cyborg', name: 'Cyborg Lab', set: 'cyborg', cost: 0, build(m, g) {
    const { walls, inside, cosy, flatRoof, sideWindows, blocks, banana, rod, X, Z, H, DH } = HOUSE_KIT, W1 = '#5f6b83', W2 = '#4d586e', INK = '#1b1e27', o = { wall: W1, inside: '#76829a', trim: INK, ceil: W2, rug: ['#262b36', '#2fd0ee'], lamp: INK }, line = (x, y, z, w, h, d, c) => g.add('box', c || CYAN, x, y, z, w, h, d, 0, 0, 0, 0);
    walls(m, o); inside(m, g, o); cosy(m, g, o); blocks(m, [W2, '#738099', '#56627a'], 1.95, 1.12, .62, .06); flatRoof(m, INK, '#59647a'); sideWindows(m, g, '#2aa8c8', INK);
    // lines of light, and yellow and black stripes that say: careful
    for (const s of [1, -1]) { line(0, 3.72, s * (Z + .20), 11.7, .09, .05); line(0, .42, s * (Z + .20), 11.7, .06, .05, RED); line(X + .22, 1.8, s * 2.06, .05, 3.3, .09); line(X + .20, .42, s * 3.5, .05, .06, 2.5, RED); for (const z of [2.42, 4.08]) line(X + .22, 2, s * z, .05, 1.7, .05); }
    line(X + .22, DH + .16, 0, .05, .09, 4.2); line(-X - .20, 3.72, 0, .05, .09, 9.5); for (let i = -13; i < 13; i++) { const z = (i + .5) * .37, P = (y, q) => V(6.245, y, clamp(z + q, -4.95, 4.95)); for (const [a, c] of [[0, YELLOW], [.185, INK]]) { const A = P(H + .30, a - .09), B = P(H + .30, a + .095), C = P(H + .56, a + .205), D = P(H + .56, a + .02); m.tri(A, C, B, c, 0); m.tri(A, D, C, c, 0); } }
    bigHead(m, g, new THREE.Matrix4().compose(V(4.0, H + 2.15, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, PI / 2, 0)), V(1, 1, 1))); m.add('box', INK, 3.9, H + .52, 0, 2.2, .40, 3.4);
    // behind him: a dish, a lightning coil and a fan box
    m.add('tin', '#7b879c', -2.6, H + 1.3, 2.9, .14, 2.0, .14); m.geo(once('dish', () => new THREE.SphereGeometry(1, 16, 6, 0, TAU, 0, 1.05)), LIGHT, new THREE.Matrix4().compose(V(-3.05, H + 1.75, 2.9), new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), V(.62, .72, .3).normalize()), V(1.45, 1.45, 1.45)), 0); rod(m, INK, V(-2.6, H + 2.3, 2.9), V(-1.75, H + 3.25, 3.3), .05); g.add('pea', RED, -1.72, H + 3.3, 3.32, .15);
    m.add('tube', INK, -3.2, H + .6, -2.7, .95, .5, .95); m.add('tin', W2, -3.2, H + 1.9, -2.7, .22, 2.4, .22); for (let i = 0; i < 5; i++) m.add('hoop', i % 2 ? '#b9733a' : '#d08a48', -3.2, H + 1.15 + i * .36, -2.7, .62 - i * .07, .62 - i * .07, 1.1, 1.5708); g.add('soft', '#8ff6ff', -3.2, H + 3.35, -2.7, .46);
    for (const s of [1, -1]) {
      // fat pipes on the long sides
      rod(m, '#7b879c', V(-5.0, .2, s * 4.98), V(-5.0, 5.2, s * 4.98), .15); rod(m, '#7b879c', V(5.0, 4.35, s * 4.98), V(5.0, 5.9, s * 4.98), .15); rod(m, '#7b879c', V(-5.0, 5.2, s * 4.98), V(5.0, 5.2, s * 4.98), .15); for (const x of [-5.0, -1.7, 1.7, 5.0]) m.add('soft', INK, x, 5.2, s * 4.98, .23);
      // a banana in a big glass tank on each side of the door. Nobody knows why
      const x = 6.75, z = s * 3.55; m.add('tube', INK, x, .28, z, .66, .56, .66); m.add('tube', '#7b879c', x, .60, z, .58, .10, .58); g.add('tube', '#1c9fc0', x - .10, 1.42, z, .44, 1.6, .44); m.add('tube', '#7b879c', x, 2.27, z, .58, .12, .58); m.add('tube', INK, x, 2.45, z, .46, .26, .46); for (let i = 0; i < 4; i++) { const a = i * 1.571 + .785; m.add('tin', '#9fabbd', x + sin(a) * .50, 1.42, z + cos(a) * .50, .035, 1.64, .035); } for (let i = 0; i < 5; i++) { const a = (i - 2) * .42; m.add('pea', i % 4 ? '#ffd92e' : '#6b4a22', x + .33 - abs(i - 2) * .02, 1.40 + sin(a) * .42, z + (cos(a) - .8) * .42 * s, i % 4 ? .15 : .09, i % 4 ? .16 : .09, i % 4 ? .14 : .09); } g.add('pea', '#c9fbff', x + .34, 1.95, z + .12, .05); g.add('pea', '#c9fbff', x + .33, .95, z - .16, .07); g.add('tube', RED, x, 2.62, z, .16, .08, .16);
    }
  } });
  const make = window.makeHouse; window.makeHouse = (id, MAT) => { const o = make(id, MAT); if (id === 'cyborg') { o.children[0].material = wallPaint; isGlow(o.children[1]).material = glowPaint; } return o; };

  /* ================= 6. THE SHOP STAND. K = { at, turn, W, board, words, card, MAT }. at = middle of the back wall on the floor, turn = which way it looks (0 = +z) ================= */
  const shopFrame = (m, g) => {
    // carpet, wall, and the flat empty board in the middle: 3.4 x 2.4, its front is at z = .22
    m.add('box', '#3d4559', 0, .02, 1.75, 7.7, .04, 3.4, 0, 0, 0, 0); for (const s of [1, -1]) g.add('box', CYAN, s * 3.82, .045, 1.75, .05, .02, 3.4, 0, 0, 0, 0); g.add('box', CYAN, 0, .045, 3.43, 7.69, .02, .05, 0, 0, 0, 0);
    m.add('box', '#76839b', 0, 1.65, .06, 7.7, 3.3, .12, 0, 0, 0, 0); m.add('box', DARK, 0, 3.33, .10, 7.86, .14, .30, 0, 0, 0, 0); for (const x of [-3.86, -1.98, 1.98, 3.86]) m.add('box', DARK, x, 1.65, .12, .16, 3.3, .26, 0, 0, 0, 0);
    m.add('box', COAL, 0, 1.80, .16, 3.4, 2.4, .12, 0, 0, 0, 0); for (const s of [1, -1]) { m.add('box', LIGHT, 0, 1.80 + s * 1.245, .18, 3.58, .09, .16, 0, 0, 0, 0); m.add('box', LIGHT, s * 1.745, 1.80, .18, .09, 2.58, .16, 0, 0, 0, 0); g.add('box', CYAN, s * 1.86, 1.80, .135, .04, 2.6, .04, 0, 0, 0, 0); }
    for (let i = 0; i < 30; i++) { const x = -3.78 + i * .252, q = (a, y) => V(min(3.78, x + a), y, .125); m.tri(q(0, .12), q(.126, .12), q(.226, .40), i % 2 ? YELLOW : YELLOW, 0); m.tri(q(0, .12), q(.226, .40), q(.10, .40), YELLOW, 0); }
    // the piece of wall where the plungers stick
    m.add('box', '#c9d2de', -2.92, 1.98, .15, 1.50, 1.90, .10, 0, 0, 0, 0); for (const x of [-3.58, -2.26]) for (const y of [1.12, 2.84]) m.add('tube', DARK, x, y, .21, .045, .03, .045, 1.5708, 0, 0, 0);
    // under the statue, under the bat
    lathe(m, [[1.05, 0, COAL], [1.05, .10], [.98, .14, DARK], [.95, .24], [0, .24]], 36, place(2.92, 0, 1.55, V(0, 1, 0))); lathe(g, [[.985, .150, CYAN], [.978, .190]], 36, place(2.92, 0, 1.55, V(0, 1, 0)));
    lathe(m, [[.44, 0, COAL], [.44, .08], [.34, .14, DARK], [.28, .50, LIGHT], [.38, .58], [.38, .66], [.30, .67, COAL], [0, .64]], 26, place(-2.92, 0, 1.75, V(0, 1, 0))); lathe(g, [[.12, .652, '#1fb9e0', CYAN], [.26, .672, CYAN], [.29, .674]], 26, place(-2.92, 0, 1.75, V(0, 1, 0)));
    // two lamps that hold the sign
    for (const s of [1, -1]) { m.add('tin', DARK, s * 1.35, 3.55, .16, .05, .5, .05); m.add('tin', LIGHT, s * 3.86, 3.62, .12, .035, .5, .035); g.add('soft', RED, s * 3.86, 3.92, .12, .09); }
  };
  window.makeShop = (K) => {
    const at = K.at || V(), turn = K.turn || 0, up = V(0, 1, 0), spot = (x, y, z) => V(x, y, z).applyAxisAngle(up, turn).add(at), root = new THREE.Group(), m = new THREE.Mesh(once('shop', () => { const a = new Mesher(), b = new Mesher(); shopFrame(a, b); once('shoplight', () => b.build()); return a.build(); }), wallPaint), l = isGlow(new THREE.Mesh(kept.shoplight, glowPaint)); m.receiveShadow = m.castShadow = true; root.add(m, l); root.position.copy(at); root.rotation.y = turn;
    if (K.board) {
      const s = K.board(3.5, 1.0, 768); s.position.set(0, 3.92, .20); s.userData.draw('shop', (x, w, h) => { K.card(x, w, h, '#12202e', 46); x.shadowColor = CYAN; x.shadowBlur = 30; K.words(x, 'SHOP', w / 2, h * .53, 168, '#dffcff', '#0b8fb4'); x.shadowBlur = 0; }); root.add(s);
      const n = K.board(1.5, .30, 512); n.position.set(2.92, .125, 2.625); n.rotation.x = -.12; n.userData.draw('n', (x, w, h) => { K.card(x, w, h, '#ffc21f', 22); K.words(x, 'half monkey, half robot', w / 2, h / 2 + 3, 44, '#22232b', null, w - 40); }); root.add(n);
    }
    const p = [[-3.24, 1.62, .30], [-2.60, 2.38, -.35]].map(([x, y, tip]) => { const q = makePlunger(K.MAT); q.userData.squish(.55); q.scale.setScalar(2.1); const d = V(tip * .25, .16, 1).normalize(); q.quaternion.setFromUnitVectors(up, d.clone().negate()); q.position.set(x, y, .205).addScaledVector(d, q.userData.rim * 2.1 - .012); root.add(q); return q; });
    const table = new THREE.Group(), bat = new THREE.Group(); table.position.set(2.92, .24, 1.55); bat.position.set(-2.92, 1.30, 1.75); bat.rotation.z = -.30; root.add(table, bat); let statue = null;
    // the statue is a real monkey with all four things on. It is only made when somebody comes to look (first step)
    const wake = () => { statue = createMonkeyTG(THREE); dressMonkey(statue, cyborgLook(), true); statue.play('Idle', 0); statue.group.scale.setScalar(1.12); table.add(statue.group); const im = new Image(); im.onload = () => statue.setFace(im); im.src = MONKEY_FACES[K.face || 0].src; const b = makeTool('cyborg'); b.position.y = -.40; b.scale.setScalar(1.2); bat.add(b); };
    const solids = []; if (K.W) { const W = K.W, e = new THREE.Euler(0, turn, 0), s = { step: 'wood' }; solids.push(W.box(spot(0, 1.7, .08), V(3.93, 1.7, .16), e, s), W.cylinder(spot(2.92, .12, 1.55), 1.02, .12, s), W.cylinder(spot(2.92, .85, 1.55), .42, .62, s), W.cylinder(spot(-2.92, .34, 1.75), .38, .34, s)); }
    return { g: root, solids, panel: { at: spot(0, 1.80, .225), n: V(0, 0, 1).applyAxisAngle(up, turn), turn, w: 3.4, h: 2.4 }, front: spot(0, 0, 2.6), get statue() { return statue; },
      step(dt, t) { if (!statue) wake(); clock(); table.rotation.y = -.35 + t * .35 % TAU; statue.update(dt); bat.rotation.y = t * .8 % TAU; bat.position.y = 1.30 + sin(t * 1.7) * .05; p.forEach((q, i) => q.userData.squish(.55 + .10 * sin(t * 2.2 + i * 2))); } };
  };
  // the four numbers of the whole outfit, like S.look
  window.cyborgLook = () => DRIP_KINDS.map(k => DRIP[k].findIndex(o => o.set === 'cyborg'));

  /* ================= 7. MODELS FOR THE MENU PICTURES. Made for snap() in mines.js ================= */
  window.shopModels = {
    set() { const g = new THREE.Group(), k = createMonkeyTG(THREE); dressMonkey(k, cyborgLook()); const im = new Image(); im.onload = () => k.setFace(im); im.src = MONKEY_FACES[0].src; g.userData.ready = im.decode().then(() => k.setFace(im)).catch(() => { }); k.play('Idle', 0); k.update(.2); k.group.rotation.y = .62; g.add(k.group); g.userData.monkey = k; return g; },
    bat() { const g = new THREE.Group(), b = makeTool('cyborg'); b.position.y = -.33; const q = new THREE.Group(); q.add(b); q.rotation.z = -.62; g.add(q); return g; },
    plungers() { const g = new THREE.Group(); for (const s of [1, -1]) { const p = makePlunger(); p.rotation.set(.35, 0, s * .55); p.position.set(s * -.045, 0, s * .03); p.userData.squish(s > 0 ? 0 : .35); g.add(p); } return g; },
    house() { const g = new THREE.Group(), o = makeHouse('cyborg', {}); o.rotation.y = -1.12; g.add(o); return g; }
  };
})();
