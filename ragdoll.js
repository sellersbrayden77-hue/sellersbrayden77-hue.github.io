/* RAGDOLL: 8 points tied together that fall, bounce and flop. Used by you, the AI monkeys and your friends.
   const doll = createRagdoll(THREE, W);  doll.start(headPosition, yaw, push);  every frame: doll.step(dt, gravity);  doll.pose(monkey, dt);
   points: 0 head, 1 chest, 2 belly, 3 spring foot, 4 + 5 left arm, 6 + 7 right arm */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), UP = V(0, 1, 0), rand = (a, b) => a + Math.random() * (b - a);
  const SIZE = [.20, .24, .22, .14, .10, .12, .10, .12], LINK = [[0, 1, .34], [1, 2, .30], [2, 3, .30], [0, 2, .62], [1, 3, .58], [1, 4, .34], [4, 5, .32], [1, 6, .34], [6, 7, .32], [4, 6, .52]], AT = [[0, 0], [0, -.34], [0, -.64], [0, -.94], [.32, -.36], [.50, -.62], [-.32, -.36], [-.50, -.62]], STEP = 1 / 120, tmp = V();
  window.createRagdoll = function (T, W) {
    const p = Array.from({ length: 8 }, () => V()), o = Array.from({ length: 8 }, () => V()), me = { p, o, acc: 0, next: 0, clock: 0, bump: null };
    // yaw = where he looks. His own left side is +x when he looks along +z
    me.start = (head, yaw, push) => { const l = V(Math.cos(yaw), 0, -Math.sin(yaw)); p.forEach((q, i) => { q.copy(head).addScaledVector(l, AT[i][0]).addScaledVector(UP, AT[i][1] + .1); const k = i < 2 ? 1.25 : i === 3 ? .55 : .9; o[i].copy(q).addScaledVector(push, -k * STEP).add(tmp.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(.012)); }); me.acc = me.next = me.clock = 0; };
    me.kick = (push) => { o.forEach((q, i) => { const k = i < 2 ? 1.2 : .8; q.addScaledVector(push, -k * STEP); }); };
    me.step = (dt, gravity, to) => {
      me.clock += dt; me.acc += dt; let n = 0; while (me.acc >= STEP && n++ < 8) {
        me.acc -= STEP; for (let i = 0; i < 8; i++) { const q = p[i], u = o[i]; tmp.copy(q).sub(u).multiplyScalar(.997); if (tmp.length() > .2) tmp.setLength(.2); u.copy(q); q.add(tmp); q.y -= gravity * STEP * STEP; }
        if (to) { tmp.copy(to).sub(p[1]); const l = tmp.length(); if (l > 5) { for (let i = 0; i < 8; i++) { p[i].add(tmp); o[i].add(tmp); } } else if (l > .05) { tmp.multiplyScalar(.045); for (let i = 0; i < 4; i++) p[i].add(tmp); } }     // on a friend's screen: stay close to the real place
        for (let k = 0; k < 5; k++) for (const [a, b, l] of LINK) { tmp.copy(p[b]).sub(p[a]); const len = tmp.length() || 1e-4, e = (len - l) / len * .5; p[a].addScaledVector(tmp, e); p[b].addScaledVector(tmp, -e); }
        for (let i = 0; i < 8; i++) { const q = p[i], r = SIZE[i], e = W.closest(q, r); if (!e) continue; q.addScaledVector(e.normal, r - e.distance); const u = o[i]; tmp.copy(q).sub(u); const vn = tmp.dot(e.normal), hard = -vn / STEP; tmp.addScaledVector(e.normal, -vn); u.copy(q).addScaledVector(tmp, -.90).addScaledVector(e.normal, vn < 0 ? vn * .35 : 0); if (hard > 3 && me.clock > me.next) { me.next = me.clock + .22; if (me.bump) me.bump(q, i); } if (e.surface && e.surface.bounce) u.y = q.y - e.surface.bounce * STEP * .7; }
      }
      if (n >= 8) me.acc = 0;
    };
    // hang a monkey on the points
    const mtx = new T.Matrix4(), up = V(), x = V(), z = V();
    me.pose = (mk, dt) => { const g = mk.group; up.copy(p[0]).sub(p[2]).normalize(); x.copy(p[4]).sub(p[6]); x.addScaledVector(up, -x.dot(up)).normalize(); z.crossVectors(x, up); mk.mixer.timeScale = .3; mk.update(dt); g.quaternion.setFromRotationMatrix(mtx.makeBasis(x, up, z)); g.position.copy(p[0]).addScaledVector(up, -1.0); g.updateMatrixWorld(true); mk.reach('L', p[5], { curl: .5 }); mk.reach('R', p[7], { curl: .5 }); mk.setBase(p[3], 0); };
    return me;
  };
})();
