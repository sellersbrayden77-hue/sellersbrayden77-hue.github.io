/* PETS THAT MOVE. The pets that already have something cool around them (bats, flames, rings, rain, planets) have it moving. All others stay as they are. All of it happens on the graphics card, so a moving pet costs as much as a statue.
   A pet is still ONE mesh. Every moving bit of it has a number, and a small table (a texture) says how that number moves.
   HOW TO ANIMATE A PET: put its name in PETMOVES. r = rules for the shapes it is made of: [which ones, first move, second move].
   Which ones: a color, a list of colors, or a function (o) => true with o = { kind, col, x, y, z, sx, sy, sz, i }. The first rule that fits wins. */
(function () {
  'use strict';
  const S = Math.sin, C = Math.cos, AX = { x: 0, y: 1, z: 2 }, WIDE = 256, HIGH = 64, data = new Float32Array(WIDE * HIGH * 4), tex = new THREE.DataTexture(data, WIDE, HIGH, THREE.RGBAFormat, THREE.FloatType); let next = 1; tex.needsUpdate = true;
  // one row of the table = two moves, each one is [kind * 4 + axis, where it turns around, speed, start, how much, extra]
  const put = (o, m, at) => { if (!m) return; const [kind, ax, piv, speed, phase, amount, extra] = m(o), p = piv || [o.x, o.y, o.z]; data.set([p[0], p[1], p[2], kind * 4 + ax, speed, phase, amount, extra || 0], at); };
  const known = {}; window.newPart = (o, a, b) => { if (next >= WIDE * HIGH / 4) return 0; const at = next * 16; data.fill(0, at, at + 16); put(o, a, at); put(o, b, at + 8); const key = data.slice(at, at + 16).join(); if (known[key]) return known[key]; tex.needsUpdate = true; return known[key] = next++; }; window.petParts = () => next;

  /* ---- the moves. piv = the point it turns around (nothing = its own middle), ph = where in the move it starts ---- */
  const val = (v, o, d) => typeof v === 'function' ? v(o) : v === undefined || v === null ? d : v, mv = (kind, ax, amount, speed, piv, ph, extra) => (o) => [kind, AX[ax] || 0, val(piv, o, null), val(speed, o, 1), val(ph, o, o.n * 1.7), val(amount, o, 0), val(extra, o, 0)];
  const M = window.PETMOVE = {
    swing: (ax, much, speed, piv, ph) => mv(1, ax, much, speed, piv, ph),
    spin: (ax, speed, piv, tilt) => mv(2, ax, 0, speed, piv || [0, 0, 0], 0, tilt), bob: (ax, much, speed, ph) => mv(3, ax, much, speed, null, ph), pulse: (much, speed, ph, piv) => mv(4, 'x', much, speed, piv, ph), stretch: (much, speed, piv, ph) => mv(4, 'y', much, speed, piv, ph),
    rise: (high, speed, ph, piv) => mv(5, 'y', high, speed, piv, ph), fall: (deep, speed, ph) => mv(5, 'y', (o) => -val(deep, o), speed, null, ph), wave: (ax, much, speed, piv, ph) => mv(6, ax, much, speed, piv, ph === undefined ? 0 : ph), flame: (much, speed, piv) => mv(7, 'y', much, speed, piv || ((o) => [o.x, o.y - o.sy / 2, o.z])),
    twinkle: (speed, ph) => mv(8, 'y', 1, speed, null, ph), hop: (high, speed, ph) => mv(9, 'y', high, speed, null, ph)
  };
  const HARD = [2, 5, 8, 9];                                 // these fly around on their own, so they are never melted into the body

  /* ---- the shader part ---- */
  const time = { value: 0 }, CODE = `
    attribute float part; uniform highp sampler2D moveTex; uniform float mT; vec3 mvP, mvN;
    vec3 mvR(vec3 v, vec3 a, float g){ float c = cos(g), s = sin(g); return v * c + cross(a, v) * s + a * dot(a, v) * (1. - c); }
    void mvOne(vec4 a, vec4 b, float w){
      if (a.w < 3.5) return; float kind = floor(a.w / 4.), ax = a.w - kind * 4., amt = b.z, sp = b.x; vec3 A = ax < .5 ? vec3(1., 0., 0.) : ax < 1.5 ? vec3(0., 1., 0.) : vec3(0., 0., 1.), o = mvP - a.xyz;
      float th = mT * sp + b.y, s = sin(th);
      if (kind < 1.5) { float g = s * amt * w; mvP = a.xyz + mvR(o, A, g); mvN = mvR(mvN, A, g); }
      else if (kind < 2.5) { if (b.w > .001 || b.w < -.001) A = vec3(0., cos(b.w), sin(b.w)); float g = th * w; mvP = a.xyz + mvR(o, A, g); mvN = mvR(mvN, A, g); }
      else if (kind < 3.5) mvP += A * s * amt * w;
      else if (kind < 4.5) { float k = 1. + s * amt * w; mvP = a.xyz + (ax > .5 ? vec3(o.x, o.y * k, o.z) : o * k); }
      else if (kind < 5.5) { float k = fract(mT * sp + b.y * .1592); mvP = a.xyz + o * pow(sin(k * 3.1416), .7) + vec3(sin(k * 6. + b.y) * .03, amt * k, 0.); }
      else if (kind < 6.5) { float d = length(o); mvP += A * amt * d * sin(th - d * 8.) * w; }
      else if (kind < 7.5) { float k = 1. + amt * (.6 * s + .4 * sin(th * 2.3 + 1.)); mvP = a.xyz + vec3(o.x + sin(th * 1.4) * amt * .22 * max(o.y, 0.) * w, o.y * mix(1., k, w), o.z); }
      else if (kind < 8.5) { float k = s * s; mvP = a.xyz + o * (.12 + 1.15 * k); }
      else mvP += A * abs(s) * amt;
    }
    void mvGo(){
      if (part > .5) { float id = floor(part), w = min(1., (part - id) * 1.02); int n = int(id) * 4; ivec2 q = ivec2(n % ${WIDE}, n / ${WIDE}); mvOne(texelFetch(moveTex, q, 0), texelFetch(moveTex, q + ivec2(1, 0), 0), w); mvOne(texelFetch(moveTex, q + ivec2(2, 0), 0), texelFetch(moveTex, q + ivec2(3, 0), 0), w); }
    }`;
  // give a material the moves
  window.petMotion = (m) => { m.onBeforeCompile = (Q) => { Object.assign(Q.uniforms, { mT: time, moveTex: { value: tex } }); Q.vertexShader = Q.vertexShader.replace('#include <common>', '#include <common>\n' + CODE).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nmvP = position; mvN = objectNormal; mvGo(); objectNormal = mvN;').replace('#include <begin_vertex>', 'vec3 transformed = mvP;'); }; m.customProgramCacheKey = () => 'pet'; return m; };
  window.petTime = (t) => { time.value = t; };

  /* ---- every shape of a pet comes through here and gets its number ---- */
  window.petMover = (m, name) => {
    const def = PETMOVES[name]; if (!def) return; let i = 0;
    const rules = def.r.map(([w, a, b]) => ({ f: typeof w === 'function' ? w : Array.isArray(w) ? (o) => w.includes(o.col) : (o) => o.col === w, a, b, n: 0 }));
    m.mover = (kind, col, x, y, z, sx, sy, sz) => {
      if (m.limb) return null;                               // arms, legs and ears stay on the body
      const o = { kind, col, x, y, z, sx, sy: sy === undefined ? sx : sy, sz: sz === undefined ? sx : sz, i: i++, n: 0 };
      for (const r of rules) if (r.f(o)) { o.n = r.n++; const k = r.a(o)[0], k2 = r.b ? r.b(o)[0] : 0; return { part: newPart(o, r.a, r.b) + .99, hard: HARD.includes(k) || HARD.includes(k2) }; }
      return null;
    };
  };

  /* ================= WHO DOES WHAT ================= */
  const { swing, spin, bob, pulse, stretch, rise, fall, wave, flame, twinkle, hop } = M, sg = (o) => o.x < 0 ? -1 : 1, up = (y) => (o) => o.y > y, hat = (y, lo, ...cols) => [(o) => o.y > y && (!cols.length || cols.includes(o.col)), swing('z', .13, 3, [.12, lo === undefined ? y : lo, 0], 0)];
  const wingR = (o) => [sg(o) * .20, .46, -.08];

  const PETMOVES = window.PETMOVES = {
    'Chimpfire': { r: [[(o) => o.kind === 'cone', flame(.30, 11)]] },
    'Volcanana': { r: [['#ffd92e', hop(.10, 5)], ['#ff7a2c', stretch(.35, 3)]] },
    'Rocketto': { r: [[(o) => o.y < .01 && o.kind === 'cone', flame(.45, 18, [0, .08, 0])]] },
    'Moonkey': { r: [[(o) => o.kind === 'hoop', swing('z', .10, 1.6, [0, .40, 0], 0)], [(o) => o.kind === 'gem', twinkle(2.6), spin('y', .8)]] },
    'Washy McSpin': { r: [[(o) => o.col === '#ffffff', rise(.30, .5)]] },
    'UFOoh': { r: [[(o) => o.y > .42 && o.y < .44 && o.sx < .05, spin('y', 2.6)], ['#d9ffb0', pulse(.10, 5)]] },
    'Tornado Tim': { r: [[(o) => o.kind === 'ring' || o.kind === 'tube' && o.y < .8 && o.sz > .04, spin('y', (o) => 9 - o.y * 6)], [(o) => o.kind === 'box', bob('y', .06, 4), spin('y', 3.6)]] },
    'Error 404': { r: [[(o) => o.kind === 'box' && o.sx < .3, bob('x', .07, (o) => 11 + o.n % 5 * 4)]] },
    'The Big Banana': { r: [[(o) => o.kind === 'gem', twinkle(3), spin('y', .8)]] },
    'Teapot Todd': { r: [['#ffffff', rise(.30, .55)], [(o) => o.y > .60 && o.y < .72, hop(.045, 10, 0)]] },
    'Popcornelius': { r: [[(o) => o.kind === 'ball', hop(.045, (o) => 5 + o.n % 4)]] },
    'Cloudia': { r: [['#5cbcff', fall(.26, 1.1)], [(o) => o.col === '#ffe14d', twinkle(5, 0)]] },
    'Jelly Kelly': { r: [[(o) => o.kind === 'pea', wave('x', .30, 4, [0, .46, 0])], ['#c46cf0', pulse(.18, 4, 0)]] },
    'Balloonatic': { r: [[(o) => o.kind === 'stick', wave('x', .55, 5, [0, .33, 0])], [(o) => o.y > .94, hop(.03, 4, 0)]] },
    'Prince Plop': { r: [['#fff6c0', twinkle(3)], [(o) => o.y > .62 && o.y < .72 && o.col !== '#99673e', hop(.03, 4, 0)]] },
    'Crystal Chris': { r: [['#ffffff', twinkle(3.4)]] },
    'Sun Bun': { r: [[(o) => o.kind === 'cone', spin('z', .9, [0, .50, 0])], [(o) => o.y > .99, swing('z', .16, 4, (o) => [o.x, .82, 0], (o) => sg(o))]] },
    'Black Hole Joel': { r: [[(o) => o.kind === 'pea', spin('y', (o) => o.sx > .03 ? 2.6 : o.sx > .025 ? 1.9 : 1.4, [0, .46, 0], .29)], ['#ffffff', twinkle(3), spin('y', -.7)]] },
    'The Tiny Universe': { r: [[(o) => o.kind === 'round' && o.sx > .045 && o.sx < .1, spin('y', (o) => 1.9 - Math.hypot(o.x, o.z) * 2.2 + (o.sx > .07 ? .1 : 0))], ['#ffd98a', spin('y', 1.9 - .5 * 2.2 + .1)], [(o) => o.kind === 'gem', twinkle(2)]] },
    'Soapy Sue': { r: [[(o) => o.col === '#dff4ff' || o.col === '#ffffff', rise(.34, .35, (o) => Math.floor(o.n / 2) * .63)]] },
    'Battery Barry': { r: [['#ffe14d', twinkle(8)]] },
    'Alarm Clark': { r: [[(o) => o.col === '#ffc93a', swing('z', .30, 30, (o) => [o.x * .8, .62, 0], (o) => sg(o))], [(o) => o.kind === 'stick' || o.y > .77 && o.kind === 'round', swing('z', .5, 30, [0, .66, 0], 0)]] },
    'Cuckoo Kit': { r: [[(o) => o.z > .18 && o.y > .58 && o.y < .63, bob('z', .09, 4, 0)], [(o) => Math.abs(o.x) > .28 && o.y < .30 && o.sx < .04, swing('z', .28, 4, (o) => [o.x, .42, .06], 0)]] },
    'Vinyl Vince': { r: [[['#6b6478'], spin('z', 4, [0, .46, 0])], [(o) => Math.abs(o.x) > .33 && o.col === '#ffe14d', rise(.36, .4, (o) => Math.floor(o.n / 2) * 2.1)]] },
    'Wizard Wally': { r: [['#62f0ff', pulse(.22, 5)], [(o) => o.kind === 'gem4', twinkle(3)], [(o) => o.y > 1.1, swing('z', .3, 3, [-.02, 1.08, 0], 0)]] },
    'Sub Marina': { r: [[(o) => o.z < -.44 && o.col === '#c9d2dc', spin('z', 12, [0, .35, 0])], [(o) => o.y > .85 && o.y < .89 && Math.abs(o.x) < .1, spin('y', 1.4, [0, 0, -.04])], ['#dff6ff', rise(.35, .5)]] },
    'Octo Otto': { r: [[(o) => /^#(e8557a|d8446a|ffb3c6)$/.test(o.col) && o.y < .42 && o.sx < .09, wave('y', .34, 4, [0, .32, 0], (o) => Math.round(Math.atan2(o.x, o.z) * 1.3))]] },
    'Springy Jack': { r: [[(o) => o.kind === 'hoop', stretch(.16, 6, [0, .35, 0], 0)], [(o) => o.x > .26, spin('x', 5, [.27, .20, .02])], [(o) => o.y > .9, swing('z', .22, 5, (o) => [o.x * .6, .84, 0])]] },
    'Treasure Chester': { r: [[(o) => o.kind === 'gem', twinkle(2.6)]] },
    'Thunder Chunk': { r: [[(o) => /^#(ffe14d|fff0a0)$/.test(o.col), twinkle(6, (o) => Math.floor(o.n / 3) * 1.4)], ['#62cdf5', fall(.24, 1.3)]] },
    'Carousel Carol': { r: [[(o) => Math.hypot(o.x, o.z) > .24 && Math.hypot(o.x, o.z) < .40 && o.y > .2 && o.y < .6, bob('y', .045, 3.5, (o) => o.kind === 'stick' ? 0 : Math.atan2(o.x, o.z)), spin('y', 1.3)], [(o) => o.kind === 'pea' && o.y < .2, twinkle(5)], [(o) => o.y > 1.0, swing('y', .7, 4, [0, 1.09, 0], 0)]] },
    'Kraken Jack': { r: [[(o) => o.x > .30 && o.y > .55, swing('z', .20, 2.6, [.47, .66, .10], 0), bob('y', .04, 2.6, 1)], [(o) => o.kind === 'round' && o.y < .52 && o.sx < .09, wave('y', .34, 3.4, [0, .34, 0], (o) => Math.round(Math.atan2(o.x, o.z) * 1.3))]] },
    'Phil the Phoenix': { r: [[(o) => Math.abs(o.x) > .23 && o.z > -.13 && o.kind === 'round', swing('z', .42, 6, wingR, (o) => sg(o) * 1.57)], [(o) => o.kind === 'cone', flame(.26, 9)], [(o) => o.z < -.2, wave('x', .30, 4, [0, .25, -.1])], [(o) => o.kind === 'gem', rise(.4, .5)], ['#ffe9a0', bob('y', .03, 3)]] },
    'Grandfather Tock': { r: [[(o) => o.z > .13 && o.z < .15 && o.y < .4, swing('z', .24, 3.14, [0, .49, .14], 0)], [(o) => Math.abs(o.x) > .30 && o.y > .55, spin('z', (o) => sg(o) * 1.4, (o) => [sg(o) * .43, .74 - sg(o) * .08, 0])]] },
    'His Royal Flush': { r: [['#fff6c0', twinkle(3)], [(o) => o.x < -.35, swing('z', .20, 4, [-.41, .22, .10], 0)], [(o) => o.y > .87, hop(.03, 4, 0)], ['#c9262f', wave('z', .16, 3, [0, .70, -.2])]] },
    'Unicornelius': { r: [[(o) => Math.abs(o.x) > .24 && /^#(e6ecff|f6f8ff)$/.test(o.col), swing('z', .55, 6, wingR, (o) => sg(o) * 1.57)], [(o) => o.z < -.25, wave('x', .55, 4, [0, .36, -.2])], [(o) => o.z < -.05 && o.y > .3 && o.y < .82 && Math.abs(o.x) < .06, wave('x', .20, 3, [0, .82, -.06])], ['#ffe98a', twinkle(3), spin('y', 1.0)]] },
    'Count Banacula': { r: [[(o) => Math.abs(o.x) > .30 && o.y > .70 && o.kind === 'gem4', swing('z', .95, 17, (o) => { const c = [[-.46, .86, 0], [.48, .74, -.04], [.36, 1.0, -.06]].sort((a, b) => Math.hypot(a[0] - o.x, a[1] - o.y) - Math.hypot(b[0] - o.x, b[1] - o.y))[0]; o.s = o.x > c[0] ? 1 : -1; return [c[0] + o.s * .02, c[1], c[2]]; }, (o) => o.s > 0 ? 0 : 3.1416), spin('y', 1.7)], [(o) => Math.abs(o.x) > .30 && o.y > .70, spin('y', 1.7)], [['#241a30', '#c9262f'], swing('y', .20, 2.2, (o) => [sg(o) * .04, .4, -.10], (o) => sg(o) * 1.57)]] },
    'Nebula Nana': { r: [[(o) => o.kind === 'pea', spin('y', 1.5, [0, .34, 0], .28)], [(o) => o.kind === 'gem' && Math.abs(o.x) > .3, twinkle(3), spin('y', .8)], [(o) => o.kind === 'gem', twinkle(2)]] },
    'Milky Wayne': { r: [[(o) => o.z < -.055 && (o.kind === 'pea' || o.kind === 'gem' && Math.hypot(o.x, o.y - .52) > .29), spin('z', -.9, [0, .52, 0])], [(o) => o.kind === 'gem', twinkle(2)], [(o) => o.y > .78, hop(.03, 3, 0)]] },
    'Eclipse Clyde': { r: [[(o) => o.kind === 'cone', spin('z', .55, [0, .52, 0])], [(o) => /^#(d8d4e4|a8a2b8)$/.test(o.col), spin('y', 1.3)], [(o) => /^#(3f8fe8|5fe07f)$/.test(o.col), spin('y', 1.3)], [(o) => Math.abs(o.x - .215) < .07 && o.y > .64 && o.z > 0, pulse(.30, 3, 0, [.215, .725, .03])]] },
    'Finished Homework': { r: [[(o) => Math.abs(o.x) > .33 && o.z < -.05, swing('z', .45, 5, (o) => [sg(o) * .30, .50, -.08], (o) => sg(o) * 1.57)], ['#ffe07a', bob('y', .04, 3, 0)], ['#fff6c0', twinkle(3), spin('z', .5, [0, .52, 0])], [(o) => o.x > .35, swing('z', .22, 7, [.36, .40, .12], 0)], ['#e8202c', pulse(.16, 4, 0, [.13, .675, .036])]] },
    'The Infinite Monkey': { r: [[(o) => o.kind === 'tube' && o.sx < .03, bob('y', .016, (o) => 9 + o.n * 7 % 11)], [(o) => /^#(ffd92e|6b4a22)$/.test(o.col), spin('z', .8, [0, .52, 0])], [(o) => o.kind === 'gem', twinkle(3)], [(o) => (o.col === '#fffdf5' && o.y > .5) || o.col === '#59607a', bob('x', .03, 5, 0)], [(o) => o.kind === 'hoop', swing('y', .35, 1.6, [0, .99, -.08], 0)]] },
    'The First Banana': { r: [[(o) => o.kind === 'cone' && o.z < -.1, spin('z', .45, [0, .56, 0])], [(o) => o.kind === 'gem', bob('y', .05, 2.4, (o) => Math.floor(o.n / 2)), spin('y', 1.1)], [(o) => o.kind === 'hoop', swing('x', .16, 1.8, [0, .37, 0])]] }
  };
})();
