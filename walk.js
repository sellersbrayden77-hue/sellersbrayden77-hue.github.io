/* SMOOTH MOVEMENT for keyboard, mouse and touch. Walks, runs, climbs anything steep and jumps off walls.
   position is his head. world is the collision world from loco.js. */
(function () {
  'use strict';
  window.createWalker = function (THREE, W, options) {
    const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), DOWN = V(0, -1, 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k, dt) => 1 - Math.exp(-k * dt);
    const me = Object.assign({ speed: 7.2, sprint: 9.4, climb: 4.8, jump: 7.6, gravity: 18, stand: 1.0, airJumps: 0 }, options, {
      position: V(), velocity: V(), grounded: false, state: 'idle', f: 1, lid: null, bounce: 0, facing: V(0, 0, -1), normal: V(0, 1, 0), wall: V(0, 0, 1), surface: null, events: [], moved: 0, pace: 0, side: 0, climbT: 0, wallLock: 0, coyote: 0, want: 0, left: 0, stun: 0, fall: 0, ice: 0, pull: V(),
      hands: [0, 1].map(i => ({ at: V(), from: V(), to: V(), n: V(0, 1, 0), k: 1, side: i ? 1 : -1 }))
    });
    // f = 1: normal. f = -1: gravity is flipped, the ceiling is the floor now. UP is always where his head points
    let f = 1; const UP = V(0, 1, 0), LID = { distance: 0, normal: V(0, -1, 0), surface: null };
    const steep = (h) => h && h.normal.y * f < .5 && h.normal.y * f > -.55 && !(h.surface && h.surface.noClimb && !me.plunger), say = (e) => me.events.push(e), p0 = V(), probe = V(), goal = V(), flat = V(), side = V();
    me.teleport = (p) => { me.position.copy(p); me.velocity.set(0, 0, 0); me.climbT = 0; me.hands.forEach(h => { h.at.copy(p); h.k = 1; }); };

    // put a hand on whatever is in reach
    function plant(h, from, dir, reach, off) { const g = W.sphereCast(from, dir, reach, .05); if (!g) return false; h.from.copy(h.at); h.to.copy(g.point).addScaledVector(g.normal, off); h.n.copy(g.normal); h.k = 0; return true; }

    function squeeze() {                       // push the body out of anything it is touching
      let hit = false; for (let k = 0; k < 4; k++) { let any = false; for (const [y, r] of [[-.02, .24], [-.40, .28]]) { probe.copy(me.position).y += y * f; const e = W.closest(probe, r); if (!e) continue; const push = r - e.distance; if (push <= 0) continue; me.position.addScaledVector(e.normal, push + .0004); const vn = me.velocity.dot(e.normal); if (vn < 0) me.velocity.addScaledVector(e.normal, -vn); any = hit = true; } if (!any) break; } return hit;
    }

    me.step = (dt, wish, jump, fast) => {
      f = me.f = me.gravity < 0 ? -1 : 1; UP.y = f; DOWN.y = -f; const p = me.position, v = me.velocity, power = Math.min(1, wish.length()), dir = power > .08 ? flat.copy(wish).setY(0).normalize() : flat.copy(me.facing); if (power > .08) me.facing.copy(dir);
      me.wallLock -= dt; me.coyote -= dt; me.want -= dt; me.climbT -= dt; me.stun -= dt; me.ice -= dt; if (jump) me.want = .16; p0.copy(p);

      /* ---- what is under you, and what is in front ---- */
      let g = v.y * f < 2.5 ? W.sphereCast(p, DOWN, me.stand - .2 + (me.grounded ? .42 : .06), .2) : null; if (!g && f < 0 && me.lid !== null && v.y > -2.5 && me.lid - p.y < me.stand + .06) { LID.distance = me.lid - p.y - .2; g = LID; }      // no ceiling here: an invisible one
      const top = g ? p.y + f * (me.stand - g.distance - .2) : 0; if (g && g.normal.y * f < (me.grounded ? .46 : .58)) g = null;
      const climbing = me.climbT > 0; let hit = null;
      if (me.wallLock <= 0 && (power > .08 || climbing)) { const d = climbing ? goal.copy(me.wall).negate().setY(0).normalize() : dir; for (const y of [-.22, -.62]) { probe.copy(p).y += y * f; const h = W.sphereCast(probe, d, climbing ? .95 : .52, .12); if (steep(h)) { hit = h; break; } } }
      if (hit) { const n = side.copy(hit.normal).setY(0).normalize(), into = -dir.dot(n) * power; if (climbing ? !(into < -.45 && power > .08) : into > .42) { if (!climbing) { me.wall.copy(hit.normal); say('grab'); me.pace = .5; } if (!(climbing && g && g.normal.y * f > .7 && into < .2)) me.climbT = .16; else me.climbT = 0; } else if (climbing) me.climbT = 0; }

      /* ---- jump ---- */
      if (me.want > 0) {
        if (me.climbT > 0) { const n = side.copy(me.wall).setY(0).normalize(); v.copy(n).multiplyScalar(5.6).addScaledVector(dir, power * 1.5).addScaledVector(UP, me.jump * .9); me.facing.copy(n); me.climbT = 0; me.wallLock = .32; me.want = 0; me.coyote = 0; me.grounded = false; g = null; say('jump'); }
        else if (g || me.coyote > 0) { v.y = me.jump * f; me.want = 0; me.coyote = 0; me.grounded = false; g = null; me.wallLock = .06; say('jump'); }
        else if (me.left > 0) { me.left--; v.y = me.jump * 1.12 * f; v.addScaledVector(dir, power * 2.4); me.want = 0; me.fall = 0; say('boost'); }
      }

      const speed = (fast ? me.sprint : me.speed) * power * (me.stun > 0 ? .25 : 1);
      if (me.climbT > 0) {
        /* ---- climbing: follow the wall, whatever its slope ---- */
        if (hit) me.wall.lerp(hit.normal, ease(11, dt)).normalize(); const n = me.wall, up = goal.copy(UP).addScaledVector(n, -UP.dot(n)).normalize(), h = side.copy(n).setY(0).normalize(), into = clamp(-dir.dot(h), 0, 1) * power, gap = hit ? hit.distance + .12 : .5;
        const t = V().addScaledVector(up, me.climb * into * (n.y * f < -.3 ? Math.max(0, (.52 + n.y * f) * 4.5) : 1)).addScaledVector(dir, 2.6 * power).addScaledVector(h, 2.6 * power * -Math.min(0, dir.dot(h))); if (hit) t.addScaledVector(n, clamp((.56 - gap) * 7, -2.5, 2.5)); else t.addScaledVector(h, -3).addScaledVector(UP, 1.4);
        v.lerp(t, ease(13, dt)); p.addScaledVector(v, dt); me.grounded = false; me.coyote = .1; me.left = me.airJumps; me.fall = 0; me.normal.lerp(UP, ease(8, dt));
      } else if (g) {
        /* ---- on the floor: glide along it instead of bouncing ---- */
        const hard = -v.y * f; if (!me.grounded) { if (me.fall > .28) say('land'); me.normal.copy(g.normal); } me.grounded = true; me.surface = g.surface; me.normal.lerp(g.normal, ease(14, dt)).normalize(); me.coyote = .12; me.left = me.airJumps; me.fall = 0;
        if (power <= .08 && !(me.ice > 0) && Math.hypot(v.x, v.z) < .25) v.x = v.z = 0; goal.copy(dir).multiplyScalar(speed); const k = ease((me.ice > 0 || g.surface && g.surface.ice) ? power > .08 ? 3.4 : 1.3 : power > .08 ? 15 : 24, dt); v.x += (goal.x - v.x) * k; v.z += (goal.z - v.z) * k; v.y = 0; p.x += v.x * dt; p.z += v.z * dt;
        const slope = clamp(-(v.x * me.normal.x + v.z * me.normal.z) / Math.max(.45, me.normal.y * f) * f, -9, 9); p.y += slope * dt + (top - p.y) * ease(15, dt);
        if (g.surface && g.surface.bounce) { v.y = g.surface.bounce * f; me.grounded = false; p.y += .05 * f; say('boing'); } else if (me.bounce && hard > 4.2) { v.y = Math.min(10.5, hard * .72) * f; me.grounded = false; me.coyote = 0; p.y += .05 * f; say('boing'); }
      } else {
        /* ---- in the air ---- */
        me.grounded = false; me.fall += dt; if (power > .08) { const h = Math.hypot(v.x, v.z), k = ease(h > speed + .5 ? 1.6 : 4.2, dt), m = Math.max(speed, Math.min(h, me.sprint * 1.9)); goal.copy(dir).multiplyScalar(m); v.x += (goal.x - v.x) * k; v.z += (goal.z - v.z) * k; } else if (me.stun <= 0 && me.wallLock <= 0) { const k = Math.exp(-2.6 * dt); v.x *= k; v.z *= k; } v.y = clamp(v.y - me.gravity * (v.y * f < 0 ? 1.2 : 1) * dt, -20, 20); const l = v.length() * dt, n = Math.max(1, Math.ceil(l / .16)); for (let i = 0; i < n; i++) { p.addScaledVector(v, dt / n); if (n > 1) squeeze(); } me.normal.lerp(UP, ease(6, dt));
      }
      if (me.pull.lengthSq() > 0) p.addScaledVector(me.pull, dt);
      squeeze();

      /* ---- hands and footsteps ---- */
      const far = p.distanceTo(p0), still = far < .0015; me.moved = far / dt; me.state = me.climbT > 0 ? 'climb' : !me.grounded && me.fall > .16 ? 'air' : still || power <= .08 ? 'idle' : 'run';
      if (me.state === 'climb' || me.state === 'run') me.pace += far / (me.state === 'climb' ? .80 : 1.15 + me.moved * .07); if (me.pace >= 1) { me.pace -= 1; me.side = 1 - me.side; say(me.state === 'climb' ? 'grab' : 'step');
        const h = me.hands[me.side]; if (me.state === 'climb') { const n = side.copy(me.wall).setY(0).normalize(), across = V().crossVectors(UP, n); plant(h, probe.copy(p).addScaledVector(across, h.side * .27).addScaledVector(UP, .30 + Math.max(0, me.velocity.y * f) * .13).addScaledVector(n, .2), goal.copy(n).negate(), 1.5, .07); } else { const r = V(-dir.z, 0, dir.x); plant(h, probe.copy(p).addScaledVector(r, h.side * .30).addScaledVector(dir, .42 + me.moved * .035), DOWN, 1.9, .06); } }
      for (const h of me.hands) { h.k = Math.min(1, h.k + dt * 7); const e = h.k * h.k * (3 - 2 * h.k); if (h.k < 1) h.at.lerpVectors(h.from, h.to, e).addScaledVector(h.n, Math.sin(e * Math.PI) * .16); else if (h.at.distanceTo(p) > 1.7 || me.state === 'air' || me.state === 'idle') { const r = side.set(-me.facing.z, 0, me.facing.x); goal.copy(p).addScaledVector(r, h.side * .36).addScaledVector(me.facing, .34).addScaledVector(UP, me.state === 'air' ? -.1 : -.93); h.at.lerp(goal, ease(16, dt)); h.n.lerp(UP, ease(10, dt)); } }
    };
    // jump at a wall and hold on to it
    me.cling = (n) => { me.wall.copy(n); me.climbT = .5; me.wallLock = 0; me.grounded = false; me.coyote = 0; me.position.y += .14 * f; me.velocity.copy(n).multiplyScalar(-4); me.velocity.y += 2 * f; say('grab'); };
    me.shove = (vel, stun) => { me.velocity.copy(vel); me.grounded = false; me.climbT = 0; me.wallLock = .5; me.coyote = 0; me.stun = stun || 0; me.position.y += .08 * f; };
    return me;
  };
})();
