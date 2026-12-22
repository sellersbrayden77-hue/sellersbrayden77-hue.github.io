/* =====================================================================
   ARM MOVEMENT

   Part 1 is a JavaScript version of GorillaLocomotion, the movement script
   that Another Axiom released for everyone to use:
   https://github.com/Another-Axiom/GorillaLocomotion

   MIT License
   Copyright (c) 2021 Another-Axiom

   Permission is hereby granted, free of charge, to any person obtaining a copy
   of this software and associated documentation files (the "Software"), to deal
   in the Software without restriction, including without limitation the rights
   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
   copies of the Software, and to permit persons to whom the Software is
   furnished to do so, subject to the following conditions:

   The above copyright notice and this permission notice shall be included in all
   copies or substantial portions of the Software.

   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
   SOFTWARE.

   Changes from the original: the throw speed is measured over time instead of
   over a number of frames, your speed fades out when a hand lands instead of
   stopping dead, running is flatter, Unity physics replaced by the small collision
   world below, a hand can be switched off while it swings (hand.active), and
   simple body physics were added.

   Part 2 (createCollisionWorld) and part 3 (createKeyboardArms) are new code
   for MonkeyTG. Part 3 swings the hands for players without VR controllers.
   In VR you would skip part 3 and set left.local / right.local yourself.
   ===================================================================== */
(function (root) {
  'use strict';

  /* ================= 1. GorillaLocomotion ================= */
  function createGorillaLocomotion(THREE, world, options) {
    const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), DOWN = V(0, -1, 0);
    const p = Object.assign({
      throwWindow: .1, fade: 32, flat: .7, easy: .14, maxArmLength: 1.5, unStickDistance: 1, velocityLimit: .4, maxJumpSpeed: 7.6, jumpMultiplier: 1.1,
      minimumRaycastDistance: .05, defaultSlideFactor: .03, defaultPrecision: .995, headRadius: .2, gravity: 9.8,
      body: [[-.02, .22], [-.42, .27], [-.80, .20]]          // spheres: [height from the head, radius]
    }, options);
    const hand = () => ({ local: V(), last: V(), touching: false, active: true, was: null, push: [], off: 9 });
    const me = Object.assign(p, {
      position: V(), velocity: V(), left: hand(), right: hand(), lastHeadPosition: V(), grounded: false, groundSurface: null, disableMovement: false,
      velocityHistory: [], sinceTouch: 9, noFloor: false, onFloor: false, entry: 0, carry: V(), hitNormal: V(0, 1, 0), denormalizedVelocityAverage: V(), lastPosition: V()
    });

    me.teleport = (pos) => {
      me.position.copy(pos); me.velocity.set(0, 0, 0); me.lastHeadPosition.copy(pos); me.lastPosition.copy(pos); me.denormalizedVelocityAverage.set(0, 0, 0);
      me.velocityHistory = []; me.sinceTouch = 9; me.carry.set(0, 0, 0);
      for (const h of [me.left, me.right]) { h.last.copy(pos).add(h.local); h.touching = false; h.was = null; h.push = []; h.off = 9; }
    };

    const current = (h) => { const o = h.local.clone(); if (o.length() > p.maxArmLength) o.setLength(p.maxArmLength); return o.add(me.position); };

    // CollisionsSphereCast: a sphere cast that also checks the spot it ends up in
    function collisionsSphereCast(start, radius, move, precision) {
      const len = move.length(); if (len < 1e-7) return null;
      const hit = world.sphereCast(start, move, len + radius * (1 - precision), radius * precision);
      if (hit) {
        let end = hit.point.clone().addScaledVector(hit.normal, radius), d = end.clone().sub(start), l = d.length();
        const inner = l > 1e-7 && world.sphereCast(start, d, l + radius * (1 - precision * precision), radius * precision * precision);
        if (inner) { end = start.clone().addScaledVector(d.normalize(), Math.max(0, hit.distance - radius * (1 - precision * precision))); return { end, hit: inner }; }
        return { end, hit };
      }
      const ray = world.sphereCast(start, move, len + radius * precision * .999, .001);
      return ray ? { end: start.clone(), hit: ray } : null;
    }
    // IterativeCollisionSphereCast: hit a surface, slide a little along it, stop there
    function iterative(start, radius, move, precision, singleHand) {
      const a = collisionsSphereCast(start, radius * precision, move, precision);
      if (a) {
        me.hitNormal.copy(a.hit.normal); const first = a.end, s = a.hit.surface, slip = me.ice > 0 ? .85 : s && s.slip !== undefined ? s.slip : (singleHand ? .001 : p.defaultSlideFactor);
        const goal = start.clone().add(move), slide = goal.clone().sub(first).projectOnPlane(a.hit.normal).multiplyScalar(slip);
        const b = collisionsSphereCast(first, radius, slide, precision * precision); if (b) return b.end;
        const from = slide.add(first), c = collisionsSphereCast(from, radius, goal.sub(from), precision * precision * precision); if (c) return c.end;
        return first;
      }
      const len = move.length(); if (len < 1e-7) return null; const b = collisionsSphereCast(start, radius * precision * .66, move.clone().setLength(len + radius * precision * .34), precision * .66);
      if (b) me.hitNormal.copy(b.hit.normal); return b ? start.clone() : null;
    }

    // what a hand touches. While you walk with the thumbstick your hands go past the floor, but they still hold on to walls
    const reachFor = (...a) => { const end = iterative(...a); return end && me.noFloor && me.hitNormal.y * (me.gravity < 0 ? -1 : 1) > .6 ? null : end; };
    me.update = (dt) => {
      const L = me.left, R = me.right, first = new Map(), hitNow = new Map(), r = p.minimumRaycastDistance, was = L.touching || R.touching, up = me.gravity < 0 ? -1 : 1; let floor = false; const lost = [L, R].some(h => h.active && h.was && h.was.distanceTo(h.local) > Math.max(.05, dt * 11));
      for (const h of [L, R]) {
        first.set(h, V()); hitNow.set(h, false); if (!h.active) { h.touching = false; continue; }
        const cur = current(h), travelled = cur.clone().sub(h.last).addScaledVector(DOWN, 2 * 9.8 * dt * dt), end = reachFor(h.last, r, travelled, p.defaultPrecision, true);
        if (end) {
          // the hand sticks to the spot it touched for as long as it keeps touching
          if (me.hitNormal.y * up > .6) floor = true; if (!was && me.sinceTouch > 0) { me.carry.copy(me.velocity).setY(0); me.entry = me.carry.length(); me.sinceTouch = 0; }
          first.set(h, (h.touching ? h.last.clone() : end).sub(cur)); me.velocity.set(0, 0, 0); hitNow.set(h, true);
        }
      }
      const both = (hitNow.get(L) || L.touching) && (hitNow.get(R) || R.touching), move = first.get(L).clone().add(first.get(R));
      if (both) move.multiplyScalar(.5);                      // two hands share the work
      // your speed from before the hand landed fades out fast, and the hands glide along with it
      if (floor && me.carry.lengthSq() > .01) { const glide = me.carry.clone().multiplyScalar(dt); move.add(glide); for (const h of [L, R]) if (hitNow.get(h)) h.last.add(glide); me.carry.multiplyScalar(Math.exp(-(me.ice > 0 ? 1 : p.fade) * dt)); } else me.carry.set(0, 0, 0);
      const want = me.position.clone().add(move).sub(me.lastHeadPosition), head = iterative(me.lastHeadPosition, p.headRadius, want, p.defaultPrecision, false);
      if (head) move.copy(head).sub(me.position);
      me.position.add(move); me.lastHeadPosition.copy(me.position);

      for (const h of [L, R]) {
        const cur = current(h); if (!h.active) { h.last.copy(cur); continue; }
        const end = reachFor(h.last, r, cur.clone().sub(h.last), p.defaultPrecision, !both);
        if (end) { h.last.copy(end); hitNow.set(h, true); } else h.last.copy(cur);
      }
      me.onFloor = floor;
      // StoreVelocities
      if (lost) { me.velocityHistory = []; me.lastPosition.copy(me.position); }      // a hand that was lost and comes back somewhere else is not a push
      const past = me.velocityHistory; past.push({ d: me.position.clone().sub(me.lastPosition), t: dt }); me.lastPosition.copy(me.position); let span = 0; for (const q of past) span += q.t;
      while (past.length > 2 && span - past[0].t >= p.throwWindow) span -= past.shift().t;
      me.denormalizedVelocityAverage.set(0, 0, 0); for (const q of past) me.denormalizedVelocityAverage.add(q.d); me.denormalizedVelocityAverage.divideScalar(Math.max(span, p.throwWindow * .6));
      // how fast each hand really pushes, from the moment it touches until a moment after it lets go. Without this the same push
      // threw you far or not far at all, depending on the picture in which the hand let go
      const strong = V(); let n = 0;
      for (const h of [L, R]) {
        const d = h.was ? h.was.clone().sub(h.local) : null; h.was = (h.was || V()).copy(h.local); if (hitNow.get(h)) { if (h.off > .08) h.push = []; h.off = 0; h.floor = floor; } else h.off += dt;
        if (!h.active || h.off > .08 || !d || d.length() > Math.max(.05, dt * 11)) { h.push = []; continue; }      // nobody is faster than that: the headset lost the hand for a moment
         h.push.push({ d, t: dt }); let l = 0; for (const q of h.push) l += q.t; while (h.push.length > 2 && l - h.push[0].t >= .05) l -= h.push.shift().t;
        if (l >= .03) { for (const q of h.push) strong.addScaledVector(q.d, 1 / l); n++; }
      }
      if (n) strong.divideScalar(n); if (me.entry > 1.8 || n === 1 && (L.off < R.off ? L : R).floor) n = 0;      // while you run the body speed counts, or every step would throw you up into the air
      // pushing off: the speed your hands gave you becomes your throw
      const launch = (q, low) => {
        // run = 0: pushed straight up or off a wall (a full jump), 1: pushed forward along the floor. Running stays low over the ground and even
        const s = q.length(), run = low ? Math.max(0, Math.min(1, (Math.hypot(q.x, q.z) / (Math.max(0, q.y * up) + .5) - .5) / 1.2)) : 0; if (s <= p.velocityLimit) return null;
        const v = q.clone().setLength(Math.min(s * p.jumpMultiplier, p.maxJumpSpeed) * (1 - p.easy * run)); if (v.y * up > 0) v.y = Math.min(v.y * up * (1 - p.flat * run), p.maxJumpSpeed * .82) * up; return v;
      };
      if (!me.disableMovement) {
        const now = hitNow.get(L) || hitNow.get(R), avg = me.denormalizedVelocityAverage;
        if (now) { const v = launch(n && strong.length() > avg.length() && strong.dot(avg) > 0 ? strong : avg, floor); if (v) me.velocity.copy(v); }
        else if (n) { const v = launch(strong, L.off < R.off ? L.floor : R.floor); if (v && v.length() > me.velocity.length() && v.dot(me.velocity) > 0) me.velocity.copy(v); }
      }
      // let go if the hand is stuck too far away
      for (const h of [L, R]) {
        if (hitNow.get(h)) {
          const cur = current(h), to = cur.clone().sub(me.position);
          if (cur.distanceTo(h.last) > p.unStickDistance && !world.sphereCast(me.position, to, to.length() - r, r * p.defaultPrecision)) { h.last.copy(cur); hitNow.set(h, false); }
        }
        h.touching = hitNow.get(h);
      }
      me.sinceTouch = L.touching || R.touching ? 0 : me.sinceTouch + dt;
    };

    // Turn: spin the player round the head, and the remembered throw speed with him
    me.turn = (radians) => { const up = V(0, 1, 0); me.denormalizedVelocityAverage.applyAxisAngle(up, radians); me.velocityHistory.forEach(v => v.d.applyAxisAngle(up, radians)); me.velocity.applyAxisAngle(up, radians); me.left.was = me.right.was = null; };

    /* body physics (Unity did this part in the original) */
    me.depenetrate = () => {
      me.grounded = false; me.touch = null;
      for (let k = 0; k < 4; k++) {
        let any = false;
        for (const [y, r] of p.body) {
          const c = V(me.position.x, me.position.y + y, me.position.z), e = world.closest(c, r + .02); if (!e) continue;
          if (e.normal.y * (me.gravity < 0 ? -1 : 1) > .55) { me.grounded = true; me.groundSurface = e.surface; }
          if (e.surface && e.surface.bounce) me.touch = e.surface;
          const push = r - e.distance; if (push <= 0) continue;
          me.position.addScaledVector(e.normal, push + .0005); any = true;
          const vn = me.velocity.dot(e.normal); if (vn < 0) me.velocity.addScaledVector(e.normal, -vn);
        }
        if (!any) break;
      }
    };
    me.physics = (dt) => {
      me.velocity.y -= p.gravity * dt; const sp = me.velocity.length(); if (sp > 22) me.velocity.multiplyScalar(22 / sp);
      me.position.addScaledVector(me.velocity, dt); me.depenetrate();
    };
    me.teleport(V());
    return me;
  }

  /* ================= 2. collision world ================= */
  function createCollisionWorld(THREE) {
    const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), list = [], q = V(), n = V();
    const add = (o) => { list.push(o); return o; };
    const W = {
      list,
      ground: (y, surface) => add({ kind: 'plane', y, surface, c: V(), R: 1e9 }),
      // half = half sizes, rotation = THREE.Euler or nothing
      box: (center, half, rotation, surface) => { const Q = new THREE.Quaternion(); if (rotation) Q.setFromEuler(rotation); return add({ kind: 'box', c: center.clone(), h: half.clone(), Q, I: Q.clone().conjugate(), turned: !!rotation, surface, R: half.length() }); },
      // field = any shape given as a function: (point, normal to fill in) => distance
      field: (fn, surface) => add({ kind: 'field', fn, c: V(), R: 1e9, surface }),
      cylinder: (center, radius, halfHeight, surface) => add({ kind: 'cyl', c: center.clone(), r: radius, hh: halfHeight, surface, R: Math.hypot(radius, halfHeight) })
    };
    // signed distance from a point to a shape, with the direction away from it in n
    function dist(o, p) {
      if (o.kind === 'plane') { n.set(0, 1, 0); return p.y - o.y; }
      if (o.kind === 'field') return o.fn(p, n);
      q.copy(p).sub(o.c);
      if (o.kind === 'cyl') {
        const l = Math.hypot(q.x, q.z), a = l - o.r, b = Math.abs(q.y) - o.hh, sy = Math.sign(q.y) || 1, ux = l > 1e-6 ? q.x / l : 1, uz = l > 1e-6 ? q.z / l : 0;
        if (a > 0 && b > 0) { const d = Math.hypot(a, b); n.set(ux * a / d, sy * b / d, uz * a / d); return d; }
        if (a > b) { n.set(ux, 0, uz); return a; } n.set(0, sy, 0); return b;
      }
      if (o.turned) q.applyQuaternion(o.I);
      const x = Math.abs(q.x) - o.h.x, y = Math.abs(q.y) - o.h.y, z = Math.abs(q.z) - o.h.z, sx = Math.sign(q.x) || 1, sy = Math.sign(q.y) || 1, sz = Math.sign(q.z) || 1; let d;
      if (x > 0 || y > 0 || z > 0) { const X = Math.max(x, 0), Y = Math.max(y, 0), Z = Math.max(z, 0); d = Math.hypot(X, Y, Z); n.set(sx * X / d, sy * Y / d, sz * Z / d); }
      else { d = Math.max(x, y, z); d === x ? n.set(sx, 0, 0) : d === y ? n.set(0, sy, 0) : n.set(0, 0, sz); }
      if (o.turned) n.applyQuaternion(o.Q); return d;
    }
    W.closest = (p, max) => {
      let best = max, e = null;
      for (const o of list) { if (o.kind !== 'plane' && p.distanceToSquared(o.c) > (o.R + max) * (o.R + max)) continue; const d = dist(o, p); if (d < best) { best = d; e = e || { normal: V() }; e.normal.copy(n); e.distance = d; e.surface = o.surface; } }
      return e;
    };
    W.sphereCast = (start, dir, length, radius) => {
      const u = dir.clone(), l = u.length(); if (l < 1e-9 || length <= 0) return null; u.divideScalar(l);
      const mid = start.clone().addScaledVector(u, length / 2), reach = length / 2 + radius + .02, near = list.filter(o => o.kind === 'plane' || mid.distanceToSquared(o.c) < (o.R + reach) * (o.R + reach));
      const p = V(), N = V(); let t = 0;
      for (let k = 0; k < 90 && t <= length; k++) {
        p.copy(start).addScaledVector(u, t); let best = 1e9, s = null;
        for (const o of near) { const d = dist(o, p); if (d < best) { best = d; N.copy(n); s = o.surface; } }
        const gap = best - radius;
        if (gap < 1e-4) { if (u.dot(N) < -1e-4) return { distance: t, normal: N, point: p.clone().addScaledVector(N, -best), center: p.clone(), surface: s }; t += .004; }
        else t += Math.max(gap, 5e-4);
      }
      return null;
    };
    return W;
  }

  /* ================= 3. arms for keyboard and touch players ================= */
  function createKeyboardArms(THREE, world, loco, options) {
    const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), UP = V(0, 1, 0), DOWN = V(0, -1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const o = Object.assign({ speed: 5.4, fast: 7.2, climb: 3.4, stand: 1.0, jumpUp: 6.3, jumpForward: 4.6, wallUp: 5.8, wallOut: 4.6, press: .0015 }, options);
    const hands = [{ h: loco.left, side: 1 }, { h: loco.right, side: -1 }].map(a => Object.assign(a, { mode: 'free', kind: 'ground', n: V(0, 1, 0), t: 0, swing: 0 }));
    const me = Object.assign(o, { hands, state: 'idle', wallNormal: V(), facing: V(0, 0, 1), events: [], next: 0, wallLock: 0, jumpLock: 0, buffer: 0, coyote: 0, shove: null, wallTime: 9 });
    const wall = (hit) => hit && hit.normal.y < .68 && hit.normal.y > -.55 && !(hit.surface && hit.surface.noClimb);

    function grab(a, hit, kind) { a.mode = 'pull'; a.kind = kind; a.n.copy(hit.normal); a.t = 0; a.h.active = true; a.h.last.copy(hit.center); a.h.touching = false; me.events.push(kind === 'climb' ? 'grab' : 'slap'); }
    function release(a) { a.mode = 'free'; a.h.active = false; a.h.touching = false; }
    me.reset = () => { hands.forEach(release); me.shove = null; me.state = 'idle'; };

    // look for something this hand can hold: a wall in front first, then the floor ahead
    function findGrip(a, dir, right) {
      const pos = loco.position, chest = pos.clone().addScaledVector(UP, -.25);
      if (me.wallLock <= 0) {
        const w = world.sphereCast(chest, dir, .72, .05), low = !wall(w) && world.sphereCast(pos.clone().addScaledVector(UP, -.62), dir, .5, .05);
        if (!wall(w) && low && wall(low) && low.normal.y > .3) return [low, 'climb'];                       // steep slope at knee height
        if (wall(w)) {
          const into = w.normal.clone().negate(); into.y = 0; into.normalize(); const across = V().crossVectors(into, UP).negate();
          for (const y of [.55, .30, .05]) { const g = world.sphereCast(pos.clone().addScaledVector(UP, y).addScaledVector(across, a.side * .2), into, .95, .05); if (wall(g)) return [g, 'climb']; }
          return [w, 'climb'];
        }
      }
      for (const f of [.5, .25]) {
        const from = pos.clone().addScaledVector(right, a.side * .3).addScaledVector(dir, f).addScaledVector(UP, .15), g = world.sphereCast(from, DOWN, 1.4, .05);
        if (g && g.normal.y > .5 && g.distance > .02) return [g, 'ground'];
      }
      return null;
    }

    me.step = (dt, wish, jump, fast) => {
      const pos = loco.position, power = Math.min(1, wish.length()), dir = power > .1 ? wish.clone().setY(0).normalize() : me.facing.clone(), right = V().crossVectors(UP, dir), prev = loco.lastHeadPosition;
      me.wallLock -= dt; me.jumpLock -= dt; me.buffer -= dt; me.wallTime += dt; me.coyote = loco.grounded ? .12 : me.coyote - dt; if (jump) me.buffer = .16;
      if (power > .1) me.facing.copy(dir);

      /* ---- jump: both hands shove off whatever is close ---- */
      if (me.buffer > 0 && !me.shove && me.jumpLock <= 0) {
        let n = null; const down = world.sphereCast(pos, DOWN, 1.22, .05);
        if (me.wallTime < .22) n = me.wallNormal.clone(); else if (!(down && down.normal.y > .5) && me.coyote <= 0) {
          for (let i = 0; i < 8 && !n; i++) { const w = world.sphereCast(pos.clone().addScaledVector(UP, -.25), V(Math.sin(i * .785), 0, Math.cos(i * .785)), .75, .05); if (wall(w)) n = w.normal.clone(); }
        }
        if (n) {
          n.y = 0; n.normalize(); const along = wish.clone().setY(0); along.addScaledVector(n, -along.dot(n));
          me.shove = { t: .1, v: n.clone().multiplyScalar(o.wallOut).addScaledVector(UP, o.wallUp).addScaledVector(along, 2.5), wall: true };
          hands.forEach(a => { release(a); const across = V().crossVectors(UP, n), g = world.sphereCast(pos.clone().addScaledVector(across, a.side * .22).addScaledVector(UP, -.1), n.clone().negate(), 1.1, .05); if (g) { grab(a, g, 'climb'); } });
          me.facing.copy(n); me.wallLock = .34;
        } else if ((down && down.normal.y > .5) || me.coyote > 0) {
          me.shove = { t: .1, v: UP.clone().multiplyScalar(o.jumpUp).addScaledVector(dir, power * o.jumpForward) };
          hands.forEach(a => { release(a); const g = world.sphereCast(pos.clone().addScaledVector(right, a.side * .3).addScaledVector(dir, .12), DOWN, 1.4, .05); if (g) grab(a, g, 'ground'); });
          me.wallLock = .10;
        }
        if (me.shove) { me.buffer = 0; me.events.push('jump'); if (!hands.some(a => a.mode === 'pull')) loco.velocity.copy(me.shove.v); }
      }

      /* ---- start a new pull ---- */
      const pulling = hands.filter(a => a.mode === 'pull');
      if (!me.shove && power > .1 && me.jumpLock <= 0) {
        const p0 = pulling[0], rel = p0 && p0.h.last.clone().sub(pos), ready = !p0 || (pulling.length < 2 && p0.kind === 'climb' && rel.y < .22);
        if (ready) {
          const a = hands[me.next].mode === 'free' ? hands[me.next] : hands[1 - me.next], g = a.mode === 'free' && findGrip(a, dir, right);
          if (g && (g[1] === 'climb' || (loco.velocity.y < 1.2 && pos.y - g[0].point.y < o.stand + .10))) { grab(a, g[0], g[1]); me.next = 1 - hands.indexOf(a); }
        }
      }

      /* ---- what speed should the arms give the body? ---- */
      const pulls = hands.filter(a => a.mode === 'pull'), vb = V(); let lead = pulls[0], N = null;
      if (me.shove) { vb.copy(me.shove.v); me.shove.t -= dt; }
      else if (lead) {
        if (lead.kind === 'climb') {
          const front = world.sphereCast(pos.clone().addScaledVector(UP, -.25), dir, .95, .05) || world.sphereCast(pos.clone().addScaledVector(UP, -.25), me.wallNormal.clone().negate(), .95, .05);
          // climb along the slope of whatever this is, so slanted dirt works as well as straight walls
          const real = (wall(front) ? front.normal : lead.n).clone(), upHill = UP.clone().addScaledVector(real, -real.y).normalize(); N = real.clone().setY(0).normalize(); me.wallNormal.copy(N); me.wallTime = 0;
          const into = clamp(-dir.dot(N), 0, 1) * power, along = dir.clone().addScaledVector(N, -dir.dot(N)), w = world.sphereCast(pos.clone().addScaledVector(UP, -.25), real.clone().negate(), 1.1, .05), gap = w ? w.distance + .05 : .34;
          vb.addScaledVector(upHill, o.climb * into).addScaledVector(along, 2.6 * power).addScaledVector(real, -clamp((gap - .36) * 7, -1, 3)); N.copy(lead.n);
        } else {
          N = lead.n; const rel = lead.h.last.clone().sub(pos), lift = lead.h.last.y - .05 + o.stand - pos.y, go = (fast ? o.fast : o.speed) * power * clamp(1.15 - lift * 1.4, .28, 1);
          vb.addScaledVector(dir, go).addScaledVector(UP, clamp(lift * 9, -3, 5) + (rel.dot(dir) < 0 ? 1.0 : 0));
        }
      }

      /* ---- move the hands; the ported code turns that into body movement ---- */
      const moved = pos.clone().sub(prev);
      for (const a of hands) {
        a.t += dt;
        if (a.mode === 'pull') {
          const push = moved.clone().addScaledVector(vb, -dt), c = push.dot(a.n); if (c > -o.press) push.addScaledVector(a.n, -c - o.press);
          a.h.local.copy(a.h.last).add(push).sub(pos);
        } else {
          a.h.active = false; const air = !loco.grounded && me.wallTime > .2 && pulls.length === 0 && me.air > .22;
          const goal = air ? V().addScaledVector(dir, .42).addScaledVector(right, a.side * .46).addScaledVector(UP, .08) : me.wallTime < .2 ? V().addScaledVector(me.wallNormal, -.12).addScaledVector(V().crossVectors(UP, me.wallNormal), -a.side * .26).addScaledVector(UP, .52) : V().addScaledVector(dir, .46).addScaledVector(right, a.side * .34).addScaledVector(UP, -.55); if (me.showHands && me.wallTime > .2) goal.addScaledVector(dir, .16).addScaledVector(UP, air ? -.12 : .20);
          a.h.local.lerp(goal, 1 - Math.exp(-15 * dt));
        }
      }
      const prev0 = prev.clone(); loco.update(dt);
      if (N && !me.shove) { const e = loco.velocity.dot(N) - vb.dot(N); if (e > 0) loco.velocity.addScaledVector(N, -e); }      // keeps him hugging the wall or floor while he pulls

      /* ---- let go ---- */
      if (me.shove && me.shove.t <= 0) {
        loco.velocity.copy(me.shove.v).multiplyScalar(loco.jumpMultiplier).clampLength(0, loco.maxJumpSpeed); hands.forEach(release); me.shove = null; me.jumpLock = .12;
      } else if (!me.shove) { loco.depenetrate(); for (const a of pulls) {
        const rel = a.h.last.clone().sub(loco.position);
        // pulling but going nowhere means something is in the way: let go and grab that instead
        a.stuck = a.kind === 'ground' && loco.position.clone().sub(prev0).dot(dir) < vb.dot(dir) * dt * .35 ? (a.stuck || 0) + dt : 0;
        if (a.stuck > .035 || power <= .1 || rel.length() > 1.42 || (a.kind === 'climb' ? rel.y < -.16 || a.t > .7 : rel.dot(dir) < -.42 || a.t > .5) || (!a.h.touching && a.t > .05)) { release(a); a.stuck = 0; }
      } }

      /* ---- body ---- */
      loco.depenetrate(); loco.lastHeadPosition.copy(loco.position);
      const holding = hands.some(a => a.mode === 'pull'), v = loco.velocity, slip = loco.groundSurface && loco.groundSurface.slip > .5;
      if (!holding) {
        if (loco.grounded && power <= .1 && !slip) { const k = Math.exp(-9 * dt); v.x *= k; v.z *= k; }
        else if (!loco.grounded && power > .1) { const h = Math.hypot(v.x, v.z), t = v.x * dir.x + v.z * dir.z; if (t < o.speed) v.addScaledVector(dir, 9 * power * dt); const h2 = Math.hypot(v.x, v.z), m = Math.max(h, o.speed); if (h2 > m) { v.x *= m / h2; v.z *= m / h2; } }
      }
      if (loco.touch && loco.touch.bounce && v.y < 3) { v.y = loco.touch.bounce; hands.forEach(release); me.jumpLock = .3; me.wallLock = .3; me.events.push('boing'); }
      me.air = loco.grounded || holding ? 0 : (me.air || 0) + dt;
      me.state = me.wallTime < .15 ? 'climb' : me.air > .2 ? 'air' : power > .1 ? 'run' : 'idle';
      loco.physics(dt);
    };
    me.air = 0;
    return me;
  }

  const all = { createGorillaLocomotion, createCollisionWorld, createKeyboardArms };
  if (typeof module !== 'undefined' && module.exports) module.exports = all;
  Object.assign(root, all);
})(typeof window !== 'undefined' ? window : globalThis);
