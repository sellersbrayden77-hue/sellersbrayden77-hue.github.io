/* CRAZY ROUNDS: every 3rd round something big happens in the whole mine.
   Add your own: put it in CRAZY. What it can change is in the list "knobs" below. The one who hosts picks, friends see the same thing at the same moment. */
(function () {
  'use strict';
  const EVERY = 3;                                           // 3 = every 3rd round
  const CRAZY = [
    { id: 'flip', name: 'UPSIDE DOWN', about: 'Gravity flips again and again. Run on the ceiling!', col: '#b98bff', every: 26, quiet: 12, bits: ['#d9c2ff', 2.0, .55] },
    { id: 'ice', name: 'SLIPPERY GROUND', about: 'All floors are ice. Good luck stopping!', col: '#8fe3ff', knobs: { ice: 1 }, tint: ['#bfe8ff', .55], bits: ['#ffffff', 4.2, .9] },
    { id: 'bouncy', name: 'BOUNCY FLOOR', about: 'The whole floor is a trampoline. Boing!', col: '#ff8ae0', knobs: { bounce: 1 }, tint: ['#ffb3e6', .30], bits: ['#ffd23f', 2.2, .6] },
    { id: 'dark', name: 'LIGHTS OUT', about: 'Somebody forgot to pay the power bill. The pets glow!', col: '#7dff9b', knobs: { dark: 1 }, tint: ['#020306', .94], bits: ['#b8ff8a', 1.6, .8] },
    { id: 'storm', name: 'BIG STORM', about: 'The wind pushes everybody around. Hold on!', col: '#9fd8b0', every: 11, quiet: 5, tint: ['#8fa89a', .45], bits: ['#a8c46a', 3.2, .9] },
    { id: 'turbo', name: 'TURBO', about: 'Everybody is super fast. The monsters too!', col: '#ffb02e', knobs: { you: 1.42, pets: 1.26, monsters: 1.24 }, tint: ['#ff9a4a', .22], bits: ['#ffb45a', 2.0, .7] }
  ];
  window.CRAZY_ROUNDS = CRAZY;
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), KNOBS = { ice: 0, bounce: 0, dark: 0, you: 1, pets: 1, monsters: 1 };

  window.createRounds = function (K) {
    const me = Object.assign({ now: null, t: 0, flip: 1, on: 0, gust: V(), tint: new THREE.Color('#000'), tintK: 0, EVERY, CRAZY }, KNOBS); let was = 1, blew = false;
    /* ---- little things in the air: snow, leaves, sparks ---- */
    const N = 460, BOX = 24, at = new Float32Array(N * 3), rnd = new Float32Array(N); for (let i = 0; i < N * 3; i++) at[i] = Math.random() * BOX; for (let i = 0; i < N; i++) rnd[i] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('r', new THREE.BufferAttribute(rnd, 1));
    const u = { go: { value: V() }, eye: { value: V() }, col: { value: new THREE.Color('#fff') }, size: { value: 2 }, a: { value: 0 }, t: { value: 0 }, px: { value: 600 } }, air = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, vertexShader: `uniform float t, size, px, a; uniform vec3 go, eye; attribute float r; varying float k; void main(){ vec3 p = position + go * (.7 + .6 * r) + vec3(sin(t * 1.3 + r * 40.) * .4, 0., cos(t * 1.1 + r * 70.) * .4); p = eye + mod(p - eye, ${BOX}.) - ${BOX / 2}.; vec4 q = viewMatrix * vec4(p, 1.); float l = -q.z; k = a * smoothstep(12., 8., length(p - eye)) * smoothstep(.4, 1.4, l); gl_PointSize = clamp(size * (.5 + r) * px * .020 / max(l, .1), 1., 22.); gl_Position = projectionMatrix * q; }`, fragmentShader: 'uniform vec3 col; varying float k; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(col, k * smoothstep(1., .55, d)); \n#include <colorspace_fragment>\n}' }));
    air.frustumCulled = false; air.visible = false; air.renderOrder = 5; K.scene.add(air);

    me.pick = (round) => round > 0 && round % EVERY === 0 ? CRAZY[(round / EVERY - 1) % CRAZY.length] : null;
    me.left = (round) => EVERY - round % EVERY;              // how many rounds until the next crazy one
    me.start = (c, t) => { c = typeof c === 'string' ? CRAZY.find(q => q.id === c) : typeof c === 'number' ? CRAZY[c] : c; me.now = c || null; me.t = t || 0; was = 1; blew = false; };
    me.stop = () => me.start(null);
    // for friends: which one it is and how long it has been going
    me.wire = () => me.now ? [CRAZY.indexOf(me.now), Math.round(me.t * 100) / 100] : 0;
    me.sync = (q) => { const c = Array.isArray(q) ? CRAZY[q[0] | 0] : null, t = Array.isArray(q) && isFinite(q[1]) ? +q[1] : 0; if (c !== me.now) me.start(c, t); else if (c && Math.abs(me.t - t) > .5) me.t = t; };

    me.step = (dt, inside, eye, px) => {
      const c = me.now; if (c) me.t += dt; const live = c && inside; me.on += ((live ? 1 : 0) - me.on) * Math.min(1, dt * 2.5); const k = c && c.knobs || KNOBS;
      me.ice = live && k.ice ? 1 : 0; me.bounce = live && k.bounce ? 1 : 0; me.dark += ((live && k.dark ? 1 : 0) - me.dark) * Math.min(1, dt * 1.6); me.you = live && k.you || 1; me.pets = c && k.pets || 1; me.monsters = c && k.monsters || 1;
      const part = c && c.every ? me.t % c.every : 0, wild = !!(c && c.every) && part > c.quiet;
      /* ---- gravity ---- */
      me.world = c && c.id === 'flip' && wild ? -1 : 1; me.flip = inside ? me.world : 1;      // world = in the mine, flip = for you
      if (c && c.id === 'flip') { const n = Math.floor(me.t / c.every) * 2 + (wild ? 1 : 0); if (!wild && part > c.quiet - 3 && me.warned !== n) { me.warned = n; if (inside) K.warn('GRAVITY FLIPS IN 3 SECONDS!'); } if (me.world !== was) { was = me.world; K.flipped(me.world, c.every - c.quiet, inside); } }
      /* ---- wind ---- */
      if (c && c.id === 'storm') { const n = Math.floor(me.t / c.every), a = n * 2.4 + .7, s = wild ? Math.sin((part - c.quiet) / (c.every - c.quiet) * Math.PI) : 0; me.gust.set(Math.sin(a), 0, Math.cos(a)).multiplyScalar(s * 3.1); if (wild && !blew) K.blow(me.gust.clone().normalize(), inside); blew = wild; } else me.gust.set(0, 0, 0);
      /* ---- colors and things in the air ---- */
      if (c && c.tint) { me.tint.set(c.tint[0]); me.tintK += ((live ? c.tint[1] : 0) - me.tintK) * Math.min(1, dt * 2); } else me.tintK *= Math.exp(-3 * dt);
      air.visible = me.on > .02; if (!air.visible) return; if (c) { u.col.value.set(c.bits[0]); u.size.value = c.bits[1]; u.a.value = c.bits[2] * me.on; } else u.a.value *= Math.exp(-4 * dt); u.eye.value.copy(eye); u.px.value = px; u.t.value += dt;
      const go = u.go.value; if (c) { if (c.id === 'flip') go.y += (me.world < 0 ? 5 : -.5) * dt; else if (c.id === 'storm') { go.addScaledVector(me.gust, 3.4 * dt); go.x += .6 * dt; go.y -= .5 * dt; } else if (c.id === 'turbo') go.y += 1.6 * dt; else if (c.id === 'dark') go.y += .12 * dt; else go.y -= 1.5 * dt; } for (const q of ['x', 'y', 'z']) if (Math.abs(go[q]) > 4800) go[q] = 0;
    };
    return me;
  };
})();
