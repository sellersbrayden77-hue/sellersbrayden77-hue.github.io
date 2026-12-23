/* SOUND. Soft on purpose: nothing talks, nothing screams, and the same sound can not machine-gun you.
   sounds.js has the recordings. The chimes, bells and splashes are made right here out of sine waves. */
(function () {
  'use strict';
  // how loud every sound really is (1 = as recorded) and the shortest time between two of them
  const LOUD = { roar: .50, growl: .45, whack: .62, punch: .50, boing: .42, stomp: .50, land: .55, swing: .45, dizzy: .40, wobble: .30, bug: .35, squish: .50, poof: .55, flap: .45, slideup: .40, slidedown: .40, boot: .70, snore: .45, vac: .45, disco: .50, gong: .55, coin: .50, yes: .55, no: .45, siren: .55, dirt: .70, grass: .70, wood: .60, pat: .60, jump: .55, pick: .70, click: .55, splash: .6, slice: .6, tada: .6 };
  const GAP = { coin: .35, boing: .25, growl: 1.2, roar: 1.6, bug: .8, poof: .25, stomp: .16, flap: .2, squish: .14, pat: .09, wobble: 2, dizzy: 1.2, slidedown: .8, slideup: .8, whack: .12, punch: .12, gong: 2, yes: .3, no: .5 };
  /* ---- made of sine waves: [start, seconds, from Hz, to Hz, loudness] ---- */
  const MADE = {
    coin: [[0, .16, 880, 880, .5], [.07, .30, 1318, 1318, .42]], yes: [[0, .20, 523, 523, .5], [.09, .22, 659, 659, .5], [.18, .40, 784, 784, .5]], no: [[0, .14, 294, 262, .6], [.12, .24, 220, 196, .6]],
    gong: [[0, 1.8, 196, 194, .5], [0, 1.4, 294, 293, .25], [0, 1.0, 392, 391, .16]], tada: [[0, .22, 523, 523, .4], [.10, .22, 659, 659, .4], [.20, .22, 784, 784, .4], [.30, .80, 1046, 1046, .45], [.30, .80, 659, 659, .25]], pan: [[0, .5, 311, 305, .5], [0, .35, 466, 460, .22]]
  };
  window.createAudio = function () {
    let ac = null, out = null, tune = null, live = 0; const buf = {}, last = {}, lastT = {}, wait = [], loops = new Set(), going = new Set(), me = { muted: false, vol: .7, mus: .5, ear: { x: 0, y: 0, z: 0 }, right: { x: 1, y: 0, z: 0 } };
    const make = (len, fn) => { const r = ac.sampleRate, b = ac.createBuffer(1, Math.ceil(len * r), r), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = fn(i / r, i); return b; };
    function cook() {
      for (const k in MADE) { const l = MADE[k]; buf[k] = [make(Math.max(...l.map(n => n[0] + n[1])), (t) => { let s = 0; for (const [t0, d, f0, f1, v] of l) { const u = t - t0; if (u < 0 || u > d) continue; const f = f0 + (f1 - f0) * u / d * .5, e = Math.min(1, u / .012) * Math.pow(1 - u / d, 2.2); s += Math.sin(6.2832 * f * u) * e * v + Math.sin(12.566 * f * u) * e * v * .12; } return s; })]; }
      // the ant bell: two low, round notes that swap slowly
      buf.siren = [make(1.6, (t) => { const f = t < .8 ? 392 : 330, u = t % .8, e = Math.min(1, u / .05, (.8 - u) / .10); return Math.sin(6.2832 * f * u) * e * .42 + Math.sin(6.2832 * f / 2 * u) * e * .20; })];
      let y = 0; buf.splash = [make(.7, (t) => { y += (Math.random() * 2 - 1 - y) * (.10 + .25 * Math.exp(-t * 6)); return y * Math.min(1, t / .02) * Math.pow(1 - t / .7, 2) * 1.6; })]; let q = 0; buf.slice = [make(.22, (t) => { q += (Math.random() * 2 - 1 - q) * (.15 + t * 2.2); return q * Math.sin(Math.min(1, t / .22) * 3.1416) * .7; })];
    }
    const level = () => { if (!out) return; out.gain.setTargetAtTime(me.muted ? 0 : me.vol, ac.currentTime, .03); tune.gain.setTargetAtTime(me.mus, ac.currentTime, .05); };
    me.start = () => {
      if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; try { ac = new A(); } catch (e) { return; } out = ac.createGain(); tune = ac.createGain(); const soft = ac.createBiquadFilter(), c = ac.createDynamicsCompressor(); soft.type = 'lowpass'; soft.frequency.value = 6800; soft.Q.value = .3; c.threshold.value = -20; c.ratio.value = 6; c.knee.value = 18; tune.connect(out); out.connect(soft).connect(c).connect(ac.destination); out.gain.value = me.muted ? 0 : me.vol; tune.gain.value = me.mus; cook();
        for (const k of ['boot'].concat(Object.keys(SOUNDS).filter(k => k !== 'boot'))) { buf[k] = []; SOUNDS[k].forEach((b, i) => { const raw = atob(b), u = new Uint8Array(raw.length); for (let n = 0; n < raw.length; n++) u[n] = raw.charCodeAt(n); ac.decodeAudioData(u.buffer, (r) => { buf[k][i] = r; for (let n = wait.length - 1; n >= 0; n--) if (wait[n][0] === k) { const w = wait.splice(n, 1)[0]; if (performance.now() - w[2] < 900) me.play(k, w[1]); } }, () => { }); }); } }
      if (ac.state === 'suspended' && !me.asleep) ac.resume();
    };
    const spot = (p, reach) => { const dx = p.x - me.ear.x, dy = p.y - me.ear.y, dz = p.z - me.ear.z, d = Math.hypot(dx, dy, dz) || .001; return [Math.pow(Math.max(0, 1 - d / reach), 1.7), Math.max(-1, Math.min(1, (dx * me.right.x + dz * me.right.z) / d)) * Math.min(1, d / 2.5) * .7]; };
    const wire = (name, src, o) => { const g = ac.createGain(), k = LOUD[name] === undefined ? .6 : LOUD[name]; let end = g, pan = null; if (ac.createStereoPanner) { pan = ac.createStereoPanner(); g.connect(pan); end = pan; } src.connect(g); end.connect(o.music ? tune : out); let first = true; const set = (pos, vol) => { const [a, b] = pos ? spot(pos, o.reach || 26) : [1, 0]; if (first) { first = false; g.gain.value = a * vol * k; if (pan) pan.pan.value = b; } else { g.gain.setTargetAtTime(a * vol * k, ac.currentTime, .06); if (pan) pan.pan.setTargetAtTime(b, ac.currentTime, .06); } }; set(o.pos, o.vol === undefined ? .7 : o.vol); return { set, g }; };
    me.play = (name, o) => {
      o = o || {}; if (!ac || me.muted || me.vol <= 0) return; const L = buf[name]; if (!L) return; const n = L.length; if (!n) { if (name === 'boot') wait.push([name, o, performance.now()]); return; } let i = o.pick === undefined ? Math.floor(Math.random() * n) : o.pick % n; if (n > 1 && o.pick === undefined && i === last[name]) i = (i + 1) % n; last[name] = i;
      if (!L[i]) { if (name === 'boot') wait.push([name, o, performance.now()]); return; } const now = ac.currentTime + (o.wait || 0); if (lastT[name] !== undefined && now - lastT[name] < (GAP[name] || .05) && now >= lastT[name]) return; if (o.pos && spot(o.pos, o.reach || 26)[0] < .02) return; if (live > 12) return;
      lastT[name] = now; const s = ac.createBufferSource(); s.buffer = L[i]; s.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - .5) * (o.vary === undefined ? .10 : o.vary)); wire(name, s, o); live++; going.add(s); s.onended = () => { live--; going.delete(s); }; s.start(now); return s;
    };
    // a sound that keeps going. set(place, loudness) moves it, stop() fades it out
    me.loop = (name, o) => { o = o || {}; let s = null, w = null; const h = { t0: 0, set: (pos, vol) => { if (!s && ac && buf[name] && buf[name][0] && !me.muted) { s = ac.createBufferSource(); s.buffer = buf[name][0]; s.loop = true; s.loopStart = o.trim || 0; s.loopEnd = s.buffer.duration - (o.tail || 0); s.playbackRate.value = o.rate || 1; w = wire(name, s, o); w.g.gain.value = 0; s.start(); h.t0 = ac.currentTime; } if (w) w.set(pos, vol); }, stop: () => { if (s) { const q = s; w.g.gain.setTargetAtTime(0, ac.currentTime, .06); try { q.stop(ac.currentTime + .3); } catch (e) { } s = w = null; } }, time: () => s ? ac.currentTime - h.t0 : null }; loops.add(h); return h; };
    // MUTE ALL: silent right now, and everything that was still ringing stops for good. Loops start again by themselves when the sound comes back
    me.mute = (on) => { me.muted = !!on; if (ac) { const g = out.gain, n = ac.currentTime; g.cancelScheduledValues(n); g.setValueAtTime(me.muted ? 0 : me.vol, n); } if (me.muted) { wait.length = 0; loops.forEach(h => h.stop()); going.forEach(s => { try { s.stop(); } catch (e) { } }); going.clear(); } };
    // the voice of another player (voice.js): goes to your ears, not into your videos. set(loudness, place)
    me.voice = (stream) => { if (!ac) me.start(); if (!ac) return null; const el = new Audio(); el.muted = true; el.srcObject = stream; el.play().catch(() => { }); const s = ac.createMediaStreamSource(stream), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; g.gain.value = 0; s.connect(g); (p ? g.connect(p) : g).connect(ac.destination); return { set: (v, pos) => { g.gain.setTargetAtTime(Math.max(0, Math.min(1, v)) * 1.25, ac.currentTime, .08); if (p && pos) p.pan.setTargetAtTime(spot(pos, 40)[1], ac.currentTime, .08); }, stop: () => { try { s.disconnect(); g.disconnect(); } catch (e) { } el.srcObject = null; } }; };
    me.listen = (stream) => { if (!ac) me.start(); if (!ac) return null; const a = ac.createAnalyser(); a.fftSize = 512; ac.createMediaStreamSource(stream).connect(a); return a; };
    // the sound as a stream, for videos. Muted means the video is silent too
    me.stream = () => { if (!ac) return null; if (!me.tap) { me.tap = ac.createMediaStreamDestination(); out.connect(me.tap); } return me.tap.stream; };
    me.busy = () => going.size + [...loops].filter(h => h.time() !== null).length;
    me.volume = (v) => { me.vol = Math.max(0, Math.min(1, v)); level(); }; me.music = (v) => { me.mus = Math.max(0, Math.min(1, v)); level(); };
    me.sleep = (on) => { me.asleep = !!on; if (ac) try { on ? ac.suspend() : ac.resume(); } catch (e) { } };
    return me;
  };
})();
