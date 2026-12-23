/* EVERY MONSTER HAS ITS OWN TRICK. You can not hit a monster, so learn the trick and dodge it.
   THE QUEEN eggs that hatch and grab your legs    AUNT EATER a sticky tongue that pulls you in
   THE BIG CHEESE a beat ring, jump over it or dance    GRATER GATOR rolls up like a wheel, then he is tired
   MOPTOPUS wet floors    BAD WHEEL BILL always curves to his left (in mines.js)
   GARY drops briefcases on the red spot    SOCK NESS puts a sock on your head, jump to shake it off
   VACUUM STEVE sucks you in (wind)    DUST BUNNY sends two fake bunnies made of dust
   The host starts a trick and tells everybody. Every player checks for themselves if it got them. */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), UP = V(0, 1, 0), rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  // what can be wrong with a monkey. Every monkey has one of these
  window.newFx = () => ({ slow: 0, slip: 0, dance: 0, sock: 0, pullT: 0, pull: V() });
  window.stepFx = (f, dt) => { for (const k of ['slow', 'slip', 'dance', 'sock', 'pullT']) f[k] = Math.max(0, f[k] - dt); };
  window.fxSpeed = (f) => (f.slow > 0 ? .58 : 1) * (f.dance > 0 ? .08 : 1);
  window.clearFx = (f) => { f.slow = f.slip = f.dance = f.sock = f.pullT = 0; };

  window.createTricks = function (K) {
    const { scene, W, MAT } = K, list = [], tmp = V(), mesh = (fn, glow, clay) => { const M = new Mesher(clay || null); fn(M); const m = new THREE.Mesh(M.build(), glow ? MAT.glow : MAT.solid); return m; }, made = {}, once = (k, fn) => made[k] || (made[k] = fn());
    const geo = {
      egg: () => once('egg', () => mesh(M => { M.add('round', '#f6e3dc', 0, .42, 0, .32, .42, .32); for (let i = 0; i < 7; i++) M.add('round', '#ff9aa8', Math.sin(i * 2.4) * .27, .18 + i * .08, Math.cos(i * 2.4) * .27, .06); })),
      baby: () => once('baby', () => mesh(M => { M.add('round', '#8a3a48', 0, .24, .22, .19, .18, .20); M.add('round', '#6a2836', 0, .20, -.16, .20, .18, .26); for (const s of [1, -1]) { M.add('round', '#ffffff', s * .08, .30, .37, .07); M.add('round', '#120b0b', s * .085, .30, .43, .035); M.add('tube', '#6a2836', s * .07, .46, .30, .014, .22, .014, .4, 0, -s * .3); for (let k = -1; k <= 1; k++) M.add('tube', '#4a1c28', s * .22, .10, k * .14, .022, .26, .022, 0, 0, s * .9); } M.add('tube', '#ffc93a', 0, .43, .20, .08, .06, .08); }, false, { cell: .04, k: .05, ao: .1 })),
      puddle: () => once('puddle', () => { const s = new THREE.Shape(); for (let i = 0; i <= 28; i++) { const a = i / 28 * 6.2832, r = 1.25 + Math.sin(a * 3) * .16 + Math.sin(a * 5 + 1) * .10; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#6fc4d8', transparent: true, opacity: .55, shininess: 160, specular: '#ffffff', depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); }),
      sign: () => once('sign', () => mesh(M => { for (const s of [1, -1]) M.add('box', '#ffc21f', 0, .42, s * .13, .46, .86, .04, s * .28); M.add('box', '#2b1a12', 0, .52, .20, .10, .26, .03, .28); M.add('box', '#2b1a12', 0, .28, .27, .10, .08, .03, .28); })),
      ring: () => once('ring', () => new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .62, 56, 1, true), new THREE.MeshBasicMaterial({ color: '#ff5fc0', transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }))),
      mark: () => once('mark', () => new THREE.Mesh(new THREE.RingGeometry(.80, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }))),
      shade: () => once('shade', () => new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1a0f14', transparent: true, opacity: .45, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))),
      case: () => once('case', () => mesh(M => { M.add('box', '#7a4a28', 0, .62, 0, 1.7, 1.2, .55); M.add('box', '#5b3318', 0, .90, 0, 1.74, .10, .59); M.add('box', '#ffc93a', 0, .86, .30, .26, .22, .06); M.add('hoop', '#5b3318', 0, 1.26, 0, .32, .24, .5); }, false, { cell: .09, k: .04, ao: .2 })),
      sock: () => once('sock', () => mesh(M => { M.add('round', '#4fb7a5', 0, .30, 0, .20, .36, .20); M.add('round', '#4fb7a5', 0, .02, .16, .18, .17, .30); M.add('round', '#ff6f61', 0, .02, .38, .15, .14, .13); M.add('tube', '#fff3d6', 0, .58, 0, .22, .10, .22); M.add('tube', '#ff6f61', 0, .46, 0, .215, .06, .215); }, false, { cell: .05, k: .06, ao: .12 })),
      tongue: () => once('tongue', () => { const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1).translate(0, .5, 0); return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: '#ff7a9a' })); }),
      blob: () => once('blob', () => new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshLambertMaterial({ color: '#ff8fab' })))
    };
    const put = (k, ownMat) => { const m = geo[k]().clone(); if (ownMat) m.material = m.material.clone(); scene.add(m); return m; }, floor = (p, h, d) => K.F.floor(tmp.copy(p).setY(p.y + (h === undefined ? .8 : h)), d || 6);
    const victims = () => K.everyone().filter(v => v.limp.t <= 0 && v.gone <= 0 && v.p.z < K.MINE_Z - 1), feet = (v) => v.p.y - (v.me && K.vr ? .75 : 1), closest = (p, max) => { let b = null, s = max || 99; for (const v of victims()) { const d = v.p.distanceTo(p); if (d < s) { s = d; b = v; } } return b; };
    // who may a trick touch on this screen? Always you. The host also looks after the AI monkeys
    const mine = (v) => v.me || v.bot && !K.client(), tell = (v, text, col) => { if (v.me) K.say(text, 1.8, col || '#ff9ad0'); };

    const KIND = {
      // p = where, life = seconds
      egg: { life: 11, start(h) { h.m = put('egg'); const f = floor(h.p); if (f) h.p.copy(f); K.at('squish', h.p, .8, 24); }, step(h, dt) {
        if (h.t < 1.5) { const k = Math.min(1, h.t * 3); h.m.position.copy(h.p); h.m.scale.setScalar(k); h.m.rotation.z = Math.sin(h.t * 26) * .10 * h.t; return; }
        if (!h.born) { h.born = true; scene.remove(h.m); h.m = put('baby'); K.puff(tmp.copy(h.p).setY(h.p.y + .4), 7); K.at('bug', h.p, .8, 22); } const v = closest(h.p, 22); h.m.position.copy(h.p); h.m.position.y += Math.abs(Math.sin(h.t * 16)) * .10;
        if (v) { const a = Math.atan2(v.p.x - h.p.x, v.p.z - h.p.z), x = h.p.x + Math.sin(a) * 4.0 * dt, z = h.p.z + Math.cos(a) * 4.0 * dt, f = floor(V(x, h.p.y, z), .9, 3); if (f && Math.abs(f.y - h.p.y) < .8) h.p.copy(f); h.m.rotation.y = a; if (mine(v) && flat(v.p, h.p) < .85 && Math.abs(feet(v) - h.p.y) < 1.2) { v.fx.slow = 4; tell(v, 'A baby ant is hugging your leg!'); K.at('squish', h.p, .8); K.puff(h.p, 6); h.life = 0; } }
      } },
      tongue: { life: 1.75, start(h) { h.m = put('tongue'); h.b = put('blob'); h.g = put('mark', true); h.d.normalize(); h.hit = new Set(); const e = W.sphereCast(h.p, h.d, 12, .2); h.max = e ? Math.max(2, e.distance) : 12; K.at('slideup', h.p, .7, 30, .8); }, step(h) {
        // she takes aim first: the red circle shows where it goes
        const wind = .85, k = h.t < wind ? .06 : h.t < wind + .20 ? (h.t - wind) / .20 : h.t < wind + .38 ? 1 : Math.max(0, 1 - (h.t - wind - .38) / .5), l = Math.max(.3, h.max * k), aim = V().copy(h.p).addScaledVector(h.d, Math.min(h.max, h.n || 8)), f = floor(aim, .5, 6); h.g.visible = h.t < wind && !!f; if (f) { h.g.position.copy(f).y += .06; h.g.scale.setScalar(1.3 - h.t * .5); h.g.material.opacity = .4 + Math.abs(Math.sin(h.t * 14)) * .5; }
        h.m.position.copy(h.p); h.m.quaternion.setFromUnitVectors(UP, h.d); h.m.scale.set(.11, l, .11); h.b.position.copy(h.p).addScaledVector(h.d, l); h.b.scale.setScalar(.26); if (h.t > wind && !h.shot) { h.shot = true; K.at('swing', h.p, 1, 30, .7); } if (h.t < wind || h.t > wind + .45) return;
        for (const v of victims()) { if (!mine(v) || h.hit.has(v)) continue; const o = V().copy(v.p).setY(v.p.y - .35).sub(h.p), a = o.dot(h.d); if (a < 1 || a > l + .4 || o.addScaledVector(h.d, -a).length() > 1.0) continue; h.hit.add(v); v.fx.pullT = .55; v.fx.pull.copy(h.p).sub(v.p).setY(0).normalize().multiplyScalar(Math.min(15, a * 1.7)); K.at('squish', v.p, 1); tell(v, 'Got licked! She is pulling you in!'); }
      } },
      beat: { life: 1.9, start(h) { h.m = put('ring', true); const f = floor(h.p, 1, 8); if (f) h.p.copy(f); h.hit = new Set(); K.at('stomp', h.p, 1, 40, .6); }, step(h, dt) {
        const r = 1 + h.t * 7.2; h.m.position.copy(h.p).y += .34; h.m.scale.set(r, 1, r); h.m.material.color.setHSL(h.t * .9 % 1, .85, .62); h.m.material.opacity = .62 * (1 - h.t / 1.9);
        for (const v of victims()) { if (!mine(v) || h.hit.has(v) || Math.abs(flat(v.p, h.p) - r) > .55) continue; const y = feet(v), f = floor(v.p, 0, 4); if (Math.abs(y - h.p.y) > 2.4 || f && y - f.y > .45) { if (v.me && f && y - f.y > .45) tell(v, 'Nice jump!', '#7dff9b'); h.hit.add(v); continue; } h.hit.add(v); v.fx.dance = 1.6; tell(v, 'YOU HAVE TO DANCE!'); K.at('boing', v.p, .7); }
      } },
      puddle: { life: 13, start(h) { h.m = put('puddle', true); if (h.n) { h.b = put('sign'); h.b.rotation.y = rand(0, 6); } const f = floor(h.p, 1, 5); if (f) h.p.copy(f); h.m.rotation.y = rand(0, 6); K.at('squish', h.p, .5, 18); }, step(h) {
        const k = Math.min(1, h.t * 2.5) * Math.min(1, (h.life - h.t) * 1.2); h.m.position.copy(h.p).y += .035; h.m.scale.set(k, 1, k); if (h.b) { h.b.position.copy(h.p).add(tmp.set(.9, 0, .5)); h.b.scale.setScalar(k); }
        for (const v of victims()) if (mine(v) && flat(v.p, h.p) < 1.2 * k && Math.abs(feet(v) - h.p.y) < .5) { if (v.fx.slip <= 0) { tell(v, 'WET FLOOR! You are sliding!', '#8fe3ff'); K.at('slidedown', v.p, .5); } v.fx.slip = .9; }
      } },
      case: { life: 2.4, start(h) { h.g = put('mark', true); h.b = put('shade', true); h.m = put('case'); const f = floor(h.p, .5, 30); if (f) h.p.copy(f); h.m.rotation.y = rand(0, 6); }, step(h) {
        const fall = 1.35, k = Math.min(1, h.t / fall), y = 15 * (1 - k * k); h.g.position.copy(h.p).y += .07; h.g.scale.setScalar(1.9); h.g.material.opacity = h.t < fall ? .35 + Math.abs(Math.sin(h.t * 12)) * .5 : 0; h.b.position.copy(h.p).y += .05; h.b.scale.setScalar(.3 + 1.4 * k); h.b.material.opacity = .45 * k; h.m.position.copy(h.p).y += y; h.m.rotation.z = (1 - k) * 2; if (h.t > fall) { const q = h.t - fall; h.m.position.y += Math.abs(Math.sin(q * 9)) * .5 * Math.max(0, 1 - q * 1.6); h.m.scale.setScalar(clamp((h.life - h.t) * 3, .01, 1)); }
        if (h.t < fall || h.done) return; h.done = true; K.at('stomp', h.p, 1, 40); K.at('punch', h.p, .7, 30); K.puff(tmp.copy(h.p).setY(h.p.y + .5), 14, '#fffdf5'); for (const v of victims()) { const d = flat(v.p, h.p); if (!mine(v) || d > 2.1 || Math.abs(feet(v) - h.p.y) > 2) continue; const o = V().copy(v.p).sub(h.p).setY(0); if (o.length() < .1) o.set(1, 0, 0); v.shove(o.normalize().multiplyScalar(8).setY(6)); tell(v, 'BUSINESS! Watch out for the red spots'); }
      } },
      sock: { life: 2.6, start(h) { h.m = put('sock'); h.d.normalize().multiplyScalar(10.5); K.at('swing', h.p, .8, 34, .8); }, step(h, dt) {
        const v = closest(h.p, 14); if (v) h.d.lerp(V().copy(v.p).sub(h.p).normalize().multiplyScalar(10.5), 1 - Math.exp(-1.5 * dt)); h.p.addScaledVector(h.d, dt); h.m.position.copy(h.p); h.m.rotation.x += dt * 7; h.m.rotation.y += dt * 4; h.m.scale.setScalar(1.6); if (h.t > .3 && W.closest(h.p, .2)) { h.life = 0; K.puff(h.p, 5); return; }
        if (v && mine(v) && v.p.distanceTo(h.p) < 1.05) { v.fx.sock = 5; if (v.bot) v.fx.slow = 3; h.life = 0; tell(v, K.vr ? 'A SOCK! Shake your head or press A!' : 'A SOCK! Jump to shake it off!'); K.at('squish', v.p, .9); }
      } },
      fake: { life: 9, start(h) { const pool = fakes(); h.o = pool.find(q => !q.g.visible) || pool[0]; h.o.g.visible = true; const f = floor(h.p, 1.5, 6); if (f) h.p.copy(f); h.a = 0; K.at('poof', h.p, .8, 28); K.puff(tmp.copy(h.p).setY(h.p.y + 1), 10, '#c7c0cf'); }, step(h, dt) {
        const v = closest(h.p, 30); if (v) { const a = Math.atan2(v.p.x - h.p.x, v.p.z - h.p.z); h.a += Math.atan2(Math.sin(a - h.a), Math.cos(a - h.a)) * Math.min(1, dt * 5); const x = h.p.x + Math.sin(h.a) * 4.8 * dt, z = h.p.z + Math.cos(h.a) * 4.8 * dt, f = floor(V(x, h.p.y, z), 1.4, 5); if (f && !W.closest(tmp.set(x, f.y + 1.35, z), .8)) h.p.copy(f); if (v.p.distanceTo(tmp.copy(h.p).setY(h.p.y + 1)) < 1.8) { h.life = 0; tell(v, 'Only dust! That one was fake', '#d8d0e4'); } }
        h.o.g.position.copy(h.p); h.o.g.rotation.y = h.a; h.o.pose(K.t + h.id, dt, 4.8, 'hunt', false, 0);
      }, end(h) { h.o.g.visible = false; K.at('poof', h.p, .8, 30); K.puff(tmp.copy(h.p).setY(h.p.y + 1.1), 14, '#c7c0cf'); } }
    };
    if (window.MORE_TRICKS) Object.assign(KIND, MORE_TRICKS({ K, geo, once, put, mesh, floor, victims, feet, closest, mine, tell })); let pool = null; const fakes = () => { if (!pool) pool = [0, 1].map(() => { const o = MONSTERS2.bedroom.make(MAT); o.g.visible = false; scene.add(o.g); return o; }); return pool; };
    let nextId = 1; const gone = (h) => { const k = KIND[h.k]; if (k.end) k.end(h); for (const m of [h.m, h.b, h.g]) if (m) scene.remove(m); };
    function add(k, p, d, n, quiet) { if (!KIND[k]) return; const same = list.filter(h => h.k === k); if (same.length >= 9) { gone(same[0]); list.splice(list.indexOf(same[0]), 1); } const h = { id: nextId++, k, p: p.clone(), d: d ? d.clone() : V(0, 0, 1), n: n || 0, t: 0, life: KIND[k].life }; list.push(h); KIND[k].start(h); if (!quiet) K.cast({ t: 'tk', k, p: p.toArray().map(v => Math.round(v * 100) / 100), d: d ? d.toArray().map(v => Math.round(v * 100) / 100) : 0, n: n || 0 }); return h; }

    /* ---- wind that shows where Vacuum Steve sucks ---- */
    const N = 26, wind = new THREE.InstancedMesh(new THREE.BoxGeometry(.03, .03, .7), new THREE.MeshBasicMaterial({ color: '#e6ecff', transparent: true, opacity: .42, depthWrite: false }), N), o = new THREE.Object3D(), seeds = Array.from({ length: N }, () => [Math.random(), rand(-1, 1), rand(0, 1)]); wind.frustumCulled = false; wind.visible = false; scene.add(wind);
    /* ---- the sock on your head: dark wool with a hole to peek through ---- */
    const sockT = window.paintTexture ? paintTexture(256, 256, (x) => { x.fillStyle = '#3f9384'; x.fillRect(0, 0, 256, 256); for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) { x.fillStyle = j % 8 < 2 ? '#e8dcc0' : (i + j) % 2 ? '#378375' : '#48a192'; x.beginPath(); x.ellipse(i * 8 + 4 + (j % 2) * 4, j * 8 + 4, 3.4, 4.4, .5, 0, 7); x.fill(); } }) : null; if (sockT) { sockT.wrapS = sockT.wrapT = THREE.RepeatWrapping; sockT.repeat.set(5, 3); }
    const hood = new THREE.Mesh(new THREE.SphereGeometry(.30, 24, 14, 0, 6.2832, .42, 2.72), new THREE.MeshBasicMaterial({ map: sockT, color: '#8a8a8a', side: THREE.BackSide, depthTest: false, fog: false })); hood.rotation.x = -Math.PI / 2; hood.renderOrder = 18; hood.visible = false; K.cam.add(hood);

    return {
      list, add, remote: (m) => { if (!m || !KIND[m.k] || !Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(isFinite)) return; const d = Array.isArray(m.d) && m.d.length === 3 && m.d.every(isFinite) ? V(...m.d) : null; add(m.k, V(...m.p), d, +m.n || 0, true); },
      clear() { while (list.length) gone(list.pop()); wind.visible = false; },
      step(dt, steve) {
        for (let i = list.length - 1; i >= 0; i--) { const h = list[i]; h.t += dt; if (h.t < h.life) KIND[h.k].step(h, dt); if (h.t >= h.life || h.life <= 0) { gone(h); list.splice(i, 1); } }
        wind.visible = !!steve; if (steve) { const f = steve.f, r = V(f.z, 0, -f.x); seeds.forEach((s, i) => { const u = 1 - (K.t * 1.1 + s[0]) % 1, l = 1.6 + u * 11, w = .3 + u * 3.2; o.position.copy(steve.p).addScaledVector(f, l).addScaledVector(r, s[1] * w).y += .5 + s[2] * w * .6; o.lookAt(steve.p.x, steve.p.y + .6, steve.p.z); o.scale.set(1, 1, 1 + (1 - u) * 1.6); o.updateMatrix(); wind.setMatrixAt(i, o.matrix); }); wind.instanceMatrix.needsUpdate = true; }
        const s = K.fx.sock; hood.visible = s > 0; if (s > 0) { hood.scale.setScalar(1 + Math.max(0, .5 - s) * 2.5); hood.position.y = Math.max(0, .5 - s) * .6; hood.rotation.z = Math.sin(K.t * 3) * .10; }
      }
    };
  };
})();
