/* MONKEY CAM: a camera to film yourself with, for photos and videos.
   In a headset: a tablet you grab (grip), hold like a phone or leave floating. Trigger while you hold it: photo. Hold the trigger: video.
   On a computer: key C. Five ways to film: SELFIE, FOLLOW, DRONE, TRIPOD and MY EYES. Photos and videos wait in the album until you save them. */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), UP = V(0, 1, 0), clamp = (v, a, b) => v < a ? a : v > b ? b : v, $ = (id) => document.getElementById(id);
  const MODES = [['selfie', 'SELFIE', 'You hold the camera'], ['follow', 'FOLLOW', 'It flies behind you'], ['drone', 'DRONE', 'It flies around you'], ['tripod', 'TRIPOD', 'It stays where you put it'], ['eyes', 'MY EYES', 'What you see, but smooth']];
  const PHOTO = [1920, 1080], FULL = 40, LONGEST = 180;      // size of a photo, how much fits in the album, longest video in seconds
  const num = (v, a, b, d) => isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, b) : d;
  window.camSettings = (q) => { q = q && typeof q === 'object' ? q : {}; return { m: MODES.some(o => o[0] === q.m) ? q.m : 'selfie', fov: Math.round(num(q.fov, 50, 100, 70)), smooth: Math.round(num(q.smooth, 0, 100, 40)), d: Math.round(num(q.d, 1, 5, 2) * 2) / 2, front: q.front === 0 ? 0 : 1 }; };

  window.createMonkeyCam = function (K) {
    const { R, scene, main, W, board, words, card, button, sfx, say } = K, cam = new THREE.PerspectiveCamera(70, 16 / 9, .05, 170), me = { on: false, big: false, rec: null, album: [], MODES, cam, count: 0 }, c = () => K.set();
    const pos = V(), quat = new THREE.Quaternion(), want = V(), wantQ = new THREE.Quaternion(), look = V(), spot = V(), spotD = V(0, 0, 1), tmp = V(), m4 = new THREE.Matrix4(), hq = new THREE.Quaternion(), HALF = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI); let first = true, spin = 0, tick_ = 0, time = 0, flash = 0;

    /* ---- pictures: the scene is drawn into a texture that looks exactly like the screen ---- */
    const target = (w, h, plain) => { const t = new THREE.WebGLRenderTarget(w, h, { samples: plain ? 0 : 4, depthBuffer: !plain, generateMipmaps: false, minFilter: THREE.LinearFilter }); t.texture.internalFormat = 'RGBA8'; if (!plain) { t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; } return t; };
    const quad = (flip) => new THREE.ShaderMaterial({ uniforms: { m: { value: null }, f: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u = uv; ' + (flip ? 'u.y = 1. - u.y; ' : '') + 'gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D m; uniform float f; varying vec2 u; void main(){ gl_FragColor = vec4(mix(texture2D(m, u).rgb, vec3(1.), f), 1.); }' });
    const flat = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), quad(false)), turned = new THREE.Mesh(flat.geometry, quad(true)), sFlat = new THREE.Scene(), sTurned = new THREE.Scene(), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); flat.frustumCulled = turned.frustumCulled = false; sFlat.add(flat); sTurned.add(turned);
    let small = null, film = null, now = null;                 // small = the preview, film = while a video is being made
    // draw the scene with this camera. Things only you should see are hidden for a moment, and your monkey is shown
    const staged = (fn) => {
      const eyes = c().m === 'eyes', hide = K.hide(eyes).concat(tab, drone).filter(o => o && o.visible), bodyWas = K.body.visible, shadow = R.shadowMap.needsUpdate, lamp = K.lamp, lp = lamp.position.clone(); R.shadowMap.needsUpdate = false;
      for (const o of hide) o.visible = false; K.body.visible = !eyes; if (!eyes && K.inside()) lamp.position.copy(K.P).lerp(cam.position, .45).y += .5; try { fn(); } finally { for (const o of hide) o.visible = true; K.body.visible = bodyWas; K.unhide(); lamp.position.copy(lp); R.shadowMap.needsUpdate = shadow; }
    };
    const into = (t) => { const was = R.getRenderTarget(), xr = R.xr.enabled; R.xr.enabled = false; cam.aspect = t.width / t.height; cam.updateProjectionMatrix(); staged(() => { R.setRenderTarget(t); R.render(scene, cam); }); R.setRenderTarget(was); R.xr.enabled = xr; };
    const upside = (from, t) => { const was = R.getRenderTarget(), xr = R.xr.enabled; R.xr.enabled = false; turned.material.uniforms.m.value = from.texture; R.setRenderTarget(t); R.render(sTurned, ortho); R.setRenderTarget(was); R.xr.enabled = xr; };

    /* ---- the tablet (VR) and the little flying camera that you can see in the world ---- */
    const box = (M, col, x, y, z, a, b, d) => M.add('box', col, x, y, z, a, b, d), tab = new THREE.Group(), T = { w: .34, h: .262 }; { const M = new Mesher(); box(M, '#2b1a12', 0, 0, -.004, T.w + .012, T.h + .012, .014); box(M, '#ffd23f', 0, 0, 0, T.w, T.h, .014); box(M, '#2b2140', 0, 0, .0045, T.w - .018, T.h - .018, .009); M.add('tube', '#2b1a12', 0, .117, .004, .012, .014, .012, 1.5708); K.show(M, K.MAT.solid, tab, false); }
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(.312, .1755), quad(false)), keysB = board(.312, .052, 900); screen.material.depthTest = screen.material.depthWrite = true; screen.position.set(0, .026, .0102); keysB.position.set(0, -.094, .0104); screen.material.vertexShader = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'; tab.add(screen, keysB); tab.visible = false; scene.add(tab);
    const drone = new THREE.Group(), blades = new THREE.Group(); { const M = new Mesher(); M.add('box', '#ffd23f', 0, 0, 0, .20, .15, .17); M.add('tube', '#2b2140', 0, 0, .11, .10, .07, .10, 1.5708); M.add('ball', '#7fd0ff', 0, 0, .145, .036, .036, .014); M.add('ball', '#ff4a4a', .075, .055, .088, .012, .012, .010); M.add('stick', '#2b1a12', 0, .11, 0, .018, .09, .018); K.show(M, K.MAT.solid, drone, false); const N = new Mesher(); for (const s of [1, -1]) N.add('ball', '#fffdf5', s * .11, 0, 0, .12, .010, .030); K.show(N, K.MAT.solid, blades, false); blades.position.y = .155; drone.add(blades); } drone.visible = false; scene.add(drone);

    /* ---- where the camera wants to be ---- */
    const clear = (from, to, r) => { tmp.copy(to).sub(from); const l = tmp.length(); if (l < .01) return to; const h = W.sphereCast(from, tmp.divideScalar(l), l, r || .14); if (h) to.copy(from).addScaledVector(tmp, Math.max(.15, h.distance - .03)); return to; };
    const aimAt = (from, at) => wantQ.setFromRotationMatrix(m4.lookAt(from, at, UP));
    function plan(dt) {
      const q = c(), P = K.P, vr = K.vr(), f = K.facing(), side = V(-f.z, 0, f.x), head = V(P.x, P.y + .10 * K.flip(), P.z), uf = K.flip(); spin += dt * .32;
      if (q.m === 'selfie') {
        if (vr) { tab.updateMatrixWorld(true); want.set(0, .117, q.front ? .02 : -.03).applyMatrix4(tab.matrixWorld); wantQ.copy(tab.quaternion); if (q.front) { wantQ.multiply(HALF); look.copy(head).sub(want); if (look.angleTo(tmp.set(0, 0, 1).applyQuaternion(tab.quaternion)) < .9) { head.y += .06; const out = look.normalize().negate().clone(); look.copy(want); want.addScaledVector(out, .15 + q.d * .30); clear(look, want, .10); aimAt(want, head); } } return; }      // like a selfie stick: a bit further away than your hand, and it finds your face      // a camera looks along -z, the screen of the tablet along +z
        const s = q.front ? 1 : -1; want.copy(head).addScaledVector(f, s * (.62 + q.d * .36)).addScaledVector(side, .30).y += .16; clear(head, want); look.copy(head).addScaledVector(side, .10).y += .02; aimAt(want, look);
      } else if (q.m === 'follow') { const s = q.front ? -1 : 1; want.copy(head).addScaledVector(f, s * (.9 + q.d * .8)).y += (.35 + q.d * .13) * uf; clear(head, want); look.copy(head).addScaledVector(f, -s * .8); aimAt(want, look); }
      else if (q.m === 'drone') { const r = 1.1 + q.d * .85; want.set(P.x + Math.cos(spin) * r, P.y + (.5 + q.d * .30) * uf, P.z + Math.sin(spin) * r); clear(head, want); aimAt(want, head); }
      else if (q.m === 'tripod') { want.copy(spot); q.front ? aimAt(want, head) : aimAt(want, look.copy(spot).add(spotD)); }
      else { want.copy(K.eye()); K.eyeTurn(wantQ); }
    }
    const placeSpot = () => { spot.copy(K.vr() ? tab.position : K.eye()); spotD.copy(K.look()); };
    function move(dt) {
      plan(dt); const q = c(), eyes = q.m === 'eyes', rate = 26 * Math.pow(.045, q.smooth / 100), k = 1 - Math.exp(-dt * rate); if (first || pos.distanceTo(want) > 9) { pos.copy(want); quat.copy(wantQ); first = false; } else { pos.lerp(want, eyes ? Math.max(k, 1 - Math.exp(-dt * 24)) : k); quat.slerp(wantQ, k); }
      cam.position.copy(pos); cam.quaternion.copy(quat); cam.fov = q.fov; cam.far = main.far; cam.updateMatrixWorld(true); drone.visible = (q.m === 'follow' || q.m === 'drone' || q.m === 'tripod') && !me.big; if (drone.visible) { drone.position.copy(pos); drone.quaternion.copy(quat).multiply(HALF); blades.rotation.y += dt * 38; blades.visible = q.m !== 'tripod'; }
    }

    /* ---- photos ---- */
    const add = (o) => { me.album.push(o); me.count = me.album.length; paintAlbum(); if (me.onAlbum) me.onAlbum(me.count); };
    const full = () => { if (me.album.length < FULL) return false; say('The album is full. Save or delete some first', 2.6, '#ff8a5c'); sfx('no', { vol: .6 }); return true; };
    const stamp = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); };
    me.photo = () => {
      if (!me.on || full()) return null; const [w, h] = me.photoSize || PHOTO, a = target(w, h), b = target(w, h, true), px = new Uint8Array(w * h * 4); if (first) move(.016); into(a); upside(a, b); R.readRenderTargetPixels(b, 0, 0, w, h, px); a.dispose(); b.dispose(); flash = 1; sfx('click', { vol: 1 }); K.buzz(.8, 90);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), 0, 0); say('Photo! It is in your album', 1.6, '#35b07f'); return new Promise(done => cv.toBlob(q => { if (q) add({ kind: 'photo', url: URL.createObjectURL(q), name: 'monkey-mines-' + stamp() + '.png', size: q.size }); done(q); }, 'image/png'));
    };

    /* ---- videos: read the picture back without waiting for the graphics card ---- */
    const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], canFilm = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && R.getContext().fenceSync);
    function startVideo() {
      if (full()) return; if (!canFilm()) { say('This browser can not make videos. Photos work!', 2.8, '#ff8a5c'); return; } const vr = K.vr(), [w, h] = me.filmSize || (vr ? [960, 540] : [1280, 720]), gl = R.getContext(), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), img = x.createImageData(w, h); x.fillRect(0, 0, w, h);
      const stream = cv.captureStream(30), sound = K.A.stream(); if (sound) for (const t of sound.getAudioTracks()) stream.addTrack(t); const type = TYPES.find(t => MediaRecorder.isTypeSupported(t)); let rec; try { rec = new MediaRecorder(stream, Object.assign({ videoBitsPerSecond: vr ? 5e6 : 8e6 }, type ? { mimeType: type } : {})); } catch (e) { say('This browser can not make videos. Photos work!', 2.8, '#ff8a5c'); return; }
      const r = me.rec = { rec, cv, x, img, w, h, t: 0, next: 0, frames: 0, data: [], sync: null, pbo: gl.createBuffer(), buf: new Uint8Array(img.data.buffer) }; film = target(w, h); r.out = target(w, h, true); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      rec.ondataavailable = (e) => { if (e.data && e.data.size) r.data.push(e.data); }; r.done = new Promise(ok => { rec.onstop = () => { stream.getVideoTracks().forEach(t => t.stop()); const mp4 = /mp4/.test(rec.mimeType || type || ''), q = new Blob(r.data, { type: mp4 ? 'video/mp4' : 'video/webm' }); if (q.size > 800) { add({ kind: 'video', url: URL.createObjectURL(q), name: 'monkey-mines-' + stamp() + (mp4 ? '.mp4' : '.webm'), size: q.size, sec: Math.round(r.t) }); say('The video is in your album', 2, '#35b07f'); } ok(q); }; });
      rec.start(1000); say('Filming! Press it again to stop', 1.8, '#d8434a'); sfx('yes', { vol: .5 }); K.buzz(.6, 200);
    }
    function stopVideo() { const r = me.rec; if (!r) return Promise.resolve(null); me.rec = null; const gl = R.getContext(); if (r.sync) gl.deleteSync(r.sync); gl.deleteBuffer(r.pbo); r.out.dispose(); if (film) film.dispose(); if (now === film) now = small; film = null; try { r.rec.stop(); } catch (e) { } sfx('click', { vol: .8 }); return r.done; }
    me.video = () => { if (me.rec) return stopVideo(); if (me.on) startVideo(); return Promise.resolve(null); };
    const pull = () => { const r = me.rec, gl = R.getContext(); if (!r || !r.sync) return; const s = gl.clientWaitSync(r.sync, 0, 0); if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return; gl.deleteSync(r.sync); r.sync = null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, r.buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); r.x.putImageData(r.img, 0, 0); r.frames++; };
    const push = () => { const r = me.rec, gl = R.getContext(); if (r.sync) return; upside(film, r.out); const was = R.getRenderTarget(); R.setRenderTarget(r.out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo); gl.readPixels(0, 0, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); r.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); R.setRenderTarget(was); };

    /* ---- every frame, after the game moved and before it is drawn ---- */
    me.sees = () => me.on && c().m !== 'eyes';
    me.step = (dt, dry) => {      // dry = move, but draw nothing (for tests)
      if (!me.on) return; if (!K.playing()) { me.show(false); return; } const vr = K.vr(); time += dt; flash = Math.max(0, flash - dt * 3.5); tab.visible = vr; if (vr) { place(); if (me.big) setBig(false); } move(dt); if (me.rec) { me.rec.t += dt; pull(); if (me.rec && me.rec.t > LONGEST) stopVideo(); }
      if (dry) return; if (me.rec) { me.rec.next -= dt; if (me.rec.next <= 0) { me.rec.next = Math.max(0, me.rec.next + 1 / (vr ? 24 : 30)); into(film); now = film; push(); } } else if (!me.big && ++tick_ % (vr ? 3 : 2) === 0) { if (!small) small = target(vr ? 512 : 640, vr ? 288 : 360); into(small); now = small; }
      if (now) { screen.material.uniforms.m.value = now.texture; screen.material.uniforms.f.value = flash; } if (vr) paintKeys(); else hud();
    };
    // on a screen: the little window, or the whole screen
    me.main = () => { if (!me.on || !me.big || K.vr()) return false; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); staged(() => K.draw(cam)); return true; };
    me.after = () => {
      if (!me.on || K.vr() || !now && !me.big) return; if (me.big) { if (flash > 0) $('flash').style.opacity = flash * .8; return; } const r = $('mcv').getBoundingClientRect(), k = K.canvas.getBoundingClientRect(); if (r.width < 8) return; flat.material.uniforms.m.value = now.texture; flat.material.uniforms.f.value = flash; const auto = R.autoClear; R.autoClear = false; R.setRenderTarget(null); R.setViewport(r.left - k.left, k.height - (r.bottom - k.top), r.width, r.height); R.render(sFlat, ortho); R.setViewport(0, 0, k.width, k.height); R.autoClear = auto;
    };

    /* ---- buttons ---- */
    const next = (d) => { const q = c(), i = MODES.findIndex(o => o[0] === q.m); me.mode(MODES[(i + (d || 1) + MODES.length) % MODES.length][0]); };
    me.mode = (m) => { const q = c(); if (m === 'tripod') placeSpot(); q.m = m; first = m === 'eyes' || m === 'tripod'; K.save(); sfx('click'); const o = MODES.find(o => o[0] === m); if (me.on) say(o[1] + ': ' + o[2], 1.6, '#5b7fd0'); };
    me.flip = () => { const q = c(); q.front = q.front ? 0 : 1; if (q.m === 'tripod') spotD.copy(K.look()); K.save(); sfx('click'); };
    me.change = (k, by) => { const q = c(), L = { fov: [50, 100], smooth: [0, 100], d: [1, 5] }[k]; q[k] = clamp(q[k] + by, L[0], L[1]); K.save(); };
    me.next = next; const setBig = me.setBig = (b) => { me.big = !!b; document.body.classList.toggle('cambig', me.big); };
    me.show = (on) => {
      on = !!on && K.playing(); if (on === me.on) return; me.on = on; first = true; now = null; if (on) { const q = c(); if (K.vr()) place(true); if (q.m === 'tripod') placeSpot(); say(K.vr() ? 'CAMERA: grab the tablet. Trigger: photo. Hold it: video' : 'CAMERA ON.  P: photo  R: video  G: next mode', 3, '#5b7fd0'); }
      else { stopVideo(); setBig(false); tab.visible = drone.visible = false; hold = -1; if (small) { small.dispose(); small = null; } } sfx('click'); const p = $('mc'); if (p) p.hidden = !on || K.vr(); if (me.onShow) me.onShow(on);
    };
    me.toggle = () => me.show(!me.on);
    me.key = (k) => { if (k === 'KeyC') { me.toggle(); return true; } if (!me.on) return false; if (k === 'KeyP') me.photo(); else if (k === 'KeyR') me.video(); else if (k === 'KeyG') next(); else if (k === 'KeyB') setBig(!me.big); else if (k === 'KeyT') me.flip(); else return false; return true; };
    me.wheel = (d) => { if (!me.on) return; const m = c().m; if (m === 'eyes' || m === 'tripod') me.change('fov', d > 0 ? 5 : -5); else me.change('d', d > 0 ? .5 : -.5); };
    const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), shown = {}; const put = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
    function hud() { const q = c(); put('mcm', MODES.find(o => o[0] === q.m)[1]); put('mcr', me.rec ? 'Stop ' + clock(me.rec.t) : 'Video'); if (shown.rec !== !!me.rec) { shown.rec = !!me.rec; $('mc').classList.toggle('rec', shown.rec); } }
    if ($('mc')) for (const [id, fn] of [['mcm', () => next()], ['mcf', () => me.flip()], ['mcp', () => me.photo()], ['mcr', () => me.video()], ['mcb', () => setBig(!me.big)], ['mca', () => me.showAlbum(true)], ['mcx', () => me.show(false)], ['mc1', () => me.wheel(-1)], ['mc2', () => me.wheel(1)]]) $(id).addEventListener('click', () => { fn(); if (id !== 'mca') K.canvas.focus(); });

    /* ---- the tablet in VR: grab it with the grip, poke or point at its buttons ---- */
    let hold = -1, over = '', trig = 0, was = [false, false], gripWas = [false, false], poked = [false, false], filmed = false, pressT = 0; const grab = new THREE.Matrix4(), hm = new THREE.Matrix4();
    const KEYS = () => { const q = c(); return [{ x: 0, w: .25, t: MODES.find(o => o[0] === q.m)[1], go: () => next(), col: '#5b7fd0' }, { x: .255, w: .15, t: q.m === 'follow' ? q.front ? 'BEHIND' : 'IN FRONT' : q.front ? 'AT ME' : 'AWAY', go: () => me.flip(), col: '#5c5274' }, { x: .41, w: .185, t: 'PHOTO', go: () => me.photo(), col: '#35a06a' }, { x: .60, w: .185, t: me.rec ? clock(me.rec.t) : 'VIDEO', go: () => me.video(), col: me.rec ? '#ff3a3a' : '#c0453a' }, { x: .79, w: .13, t: 'ZOOM', go: () => { const q = c(); q.fov = q.fov >= 100 ? 50 : Math.min(100, q.fov + 10); K.save(); sfx('click'); }, col: '#5c5274' }, { x: .925, w: .075, t: 'X', go: () => me.show(false), col: '#2b2140' }]; };
    function paintKeys() { const l = KEYS(); keysB.userData.draw(l.map(q => q.t).join() + over, (x, w, h) => { x.clearRect(0, 0, w, h); for (const q of l) button(x, w, h, { x: q.x + .003, y: .04, w: q.w - .006, h: .90, text: q.t, hot: over === q.t, act: 1 }, q.col, 48); }); }
    function place(force) { const P = K.P, far = tab.position.distanceTo(P); if (hold >= 0 || !force && far < 2.6) return; const f = V(K.look().x, 0, K.look().z).normalize(); tab.position.copy(P).addScaledVector(f, .52).y -= .10; clear(P, tab.position, .10); tab.quaternion.setFromRotationMatrix(m4.lookAt(P, tab.position, UP)); if (c().m === 'selfie') first = true; }
    // before the game looks at your buttons: the tablet comes first. Returns nothing, but it takes the button away from the game
    me.hands = (dt) => {
      if (!me.on || !K.vr()) return; over = ''; pressT -= dt; const xr = K.xr; tab.updateMatrixWorld(true); const inv = m4.copy(tab.matrixWorld).invert().clone();
      for (const i of [0, 1]) {
        if (!xr.seen[i]) continue; const h = K.hp[i], q = hq.setFromAxisAngle(UP, xr.yaw).multiply(xr.handQ[i]).clone(), a = h.clone().applyMatrix4(inv), eye = K.ray(i), o = eye.p.clone().applyMatrix4(inv), d = eye.d.clone().transformDirection(inv), grip = !!xr.grip[i], tr = !!xr.trig[i]; hm.compose(h, q, V(1, 1, 1));
        if (hold === i) {
          if (!grip) { hold = -1; if (c().m === 'tripod') placeSpot(); trig = 0; }
          else { tab.matrix.multiplyMatrices(hm, grab); tab.matrix.decompose(tab.position, tab.quaternion, tab.scale); tab.scale.setScalar(1); if (c().m === 'tripod') spot.copy(tab.position); if (tr) { trig += dt; if (trig > .6 && !filmed) { filmed = true; me.video(); } } else { if (trig > 0 && !filmed) me.rec ? me.video() : me.photo(); trig = 0; filmed = false; } xr.squeeze[i] = false; xr.was[i] = true; gripWas[i] = grip; was[i] = tr; continue; }
        }
        // where does this hand point? Close by it pokes
        const near = Math.abs(a.x) < T.w / 2 + .03 && Math.abs(a.y) < T.h / 2 + .03 && a.z > -.06 && a.z < .09, t = d.z < -.05 ? -(o.z - .012) / d.z : -1, at = near ? a : t > 0 && t < 2.4 ? o.addScaledVector(d, t) : null, on = at && Math.abs(at.x) < T.w / 2 && Math.abs(at.y) < T.h / 2;
        const u = on && at.y < -.066 && at.y > -.122 ? at.x / .312 + .5 : -1, key = u >= 0 ? KEYS().find(k => u >= k.x && u < k.x + k.w) : null; if (key) over = key.t;
        if (key && pressT <= 0 && (tr && !was[i] || near && a.z < .035 && !poked[i])) { pressT = .35; K.buzz(.6, 50, i); key.go(); } poked[i] = !!(key && near && a.z < .06);
        if (grip && !gripWas[i] && hold < 0 && (a.length() < .30 || on)) { hold = i; trig = 0; filmed = tr; if (a.length() > .34) { tab.position.copy(h).addScaledVector(eye.d, .16); tab.quaternion.setFromRotationMatrix(m4.lookAt(K.P, tab.position, UP)); tab.updateMatrixWorld(true); } grab.copy(hm).invert().multiply(tab.matrixWorld); K.buzz(.5, 60, i); sfx('click'); }
        if (on || a.length() < .24) { if (xr.squeeze[i]) { xr.was[i] = true; if (hold === i) xr.squeeze[i] = false; } } gripWas[i] = grip; was[i] = tr;
      }
    };
    me.holding = () => hold; me.tab = tab;

    /* ---- the album: a window on the page with every photo and video of this visit ---- */
    const drop = (o) => { URL.revokeObjectURL(o.url); me.album.splice(me.album.indexOf(o), 1); me.count = me.album.length; paintAlbum(); if (me.onAlbum) me.onAlbum(me.count); };
    function paintAlbum() {
      const box_ = $('shots'); if (!box_ || $('album').hidden) return; box_.textContent = ''; $('noshots').hidden = me.album.length > 0; for (const o of me.album.slice().reverse()) { const d = document.createElement('div'), pic = document.createElement(o.kind === 'video' ? 'video' : 'img'), a = document.createElement('a'), b = document.createElement('button'), row = document.createElement('div'); pic.src = o.url; if (o.kind === 'video') { pic.controls = true; pic.playsInline = true; pic.preload = 'metadata'; } else pic.alt = 'A photo from the game'; a.href = o.url; a.download = o.name; a.textContent = 'Save ' + o.kind; b.textContent = 'Delete'; b.onclick = () => drop(o); row.append(a, b); d.append(pic, row); box_.append(d); }
    }
    me.showAlbum = (on) => { const d = $('album'); if (!d) return; d.hidden = !on; if (on) { try { document.exitPointerLock(); } catch (e) { } paintAlbum(); $('albumx').focus(); } else { $('shots').textContent = ''; if (K.playing()) K.canvas.focus(); } };
    if ($('albumx')) { $('albumx').onclick = () => me.showAlbum(false); $('album').addEventListener('keydown', (e) => { if (e.key === 'Escape') me.showAlbum(false); }); }
    me.busyAlbum = () => !!$('album') && !$('album').hidden;
    addEventListener('beforeunload', (e) => { if (me.rec || me.album.some(o => !o.kept)) { if (me.album.length) { e.preventDefault(); e.returnValue = ''; } } });
    if ($('shots')) $('shots').addEventListener('click', (e) => { const a = e.target.closest('a[download]'); if (a) { const o = me.album.find(o => o.url === a.href); if (o) o.kept = true; } });
    return me;
  };
})();
