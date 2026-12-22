/* MONKEY CAM: a camera to film yourself with, for photos and videos.
   In a headset: a real thing in your hand. Take it from a hook on the wall (or turn it on in the menu), hold it with the grip, let go and it floats,
   let go at your chest and it hangs there. It keeps filming on your chest. Trigger while you hold it: photo. Hold the trigger: video.
   On a computer: key C, or take it from a hook. Five ways to film: SELFIE, 1ST PERSON, 3RD PERSON, DRONE and TRIPOD.
   Every photo and video is saved to the device by itself (setting: auto) and also waits in the album until you close the game. */
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), UP = V(0, 1, 0), clamp = (v, a, b) => v < a ? a : v > b ? b : v, $ = (id) => document.getElementById(id);
  const MODES = [['selfie', 'SELFIE', 'You hold the camera'], ['eyes', '1ST PERSON', 'What you see, but smooth'], ['follow', '3RD PERSON', 'It flies behind you'], ['drone', 'DRONE', 'It flies around you'], ['tripod', 'TRIPOD', 'It stays where you put it']], TIMES = [0, 3, 5, 10];
  const PHOTO = [1920, 1080], FULL = 40, LONGEST = 180;      // size of a photo, how much fits in the album, longest video in seconds
  const num = (v, a, b, d) => isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, b) : d;
  window.camSettings = (q) => { q = q && typeof q === 'object' ? q : {}; return { m: MODES.some(o => o[0] === q.m) ? q.m : 'selfie', fov: Math.round(num(q.fov, 50, 100, 70)), smooth: Math.round(num(q.smooth, 0, 100, 40)), d: Math.round(num(q.d, 1, 5, 2) * 2) / 2, front: q.front === 0 ? 0 : 1, timer: TIMES.includes(+q.timer) ? +q.timer : 0, tall: q.tall ? 1 : 0, auto: q.auto === 0 ? 0 : 1 }; };

  window.createMonkeyCam = function (K) {
    const { R, scene, main, W, board, words, card, button, sfx } = K, cam = new THREE.PerspectiveCamera(70, 16 / 9, .05, 170), me = { on: false, big: false, rec: null, album: [], MODES, cam, count: 0 }, c = () => K.set();
    const pos = V(), quat = new THREE.Quaternion(), want = V(), wantQ = new THREE.Quaternion(), look = V(), spot = V(), spotD = V(0, 0, 1), tmp = V(), m4 = new THREE.Matrix4(), hq = new THREE.Quaternion(), HALF = new THREE.Quaternion().setFromAxisAngle(UP, Math.PI); let first = true, smallTall = 0, spin = 0, tick_ = 0, time = 0, flash = 0;

    // messages of the camera: on a strip above it in VR, so they never cover its screen. Otherwise where all messages are
    let noteT = 0, noteQ = ['', '']; const say = (t, s, col) => { if (K.vr() && me.on && (!stowed || K.look().y < -.45)) { noteT = s || 2; noteQ = [t, col || '#2b2140']; } else K.say(t, s, col); };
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
    const into = (t) => { const was = R.getRenderTarget(), xr = R.xr.enabled; R.xr.enabled = false; cam.aspect = t.width / t.height; if (cam.aspect < 1) cam.fov = Math.min(112, c().fov * 1.3); cam.updateProjectionMatrix(); staged(() => { R.setRenderTarget(t); R.render(scene, cam); }); R.setRenderTarget(was); R.xr.enabled = xr; };
    const upside = (from, t) => { const was = R.getRenderTarget(), xr = R.xr.enabled; R.xr.enabled = false; turned.material.uniforms.m.value = from.texture; R.setRenderTarget(t); R.render(sTurned, ortho); R.setRenderTarget(was); R.xr.enabled = xr; };

    /* ---- the camera in your hand (VR) and the little flying camera that you can see in the world. All sizes in meters, x and y from the middle ---- */
    const tab = new THREE.Group(), T = { w: .44, h: .33 }, SC = { x: -.030, y: .018, w: .312, h: .1755 };
    const bodyGeo = (() => { const M = new Mesher(), b = (col, x, y, z, w, h, d) => M.add('box', col, x, y, z, w, h, d); b('#2b1a12', 0, 0, -.012, T.w - .008, T.h - .008, .050); b('#ffd23f', 0, 0, -.008, T.w - .020, T.h - .020, .052); b('#2b2140', 0, 0, .012, T.w - .044, T.h - .040, .020);
      for (const s of [1, -1]) { M.add('round', '#3a2f55', s * .222, -.008, -.008, .026, .105, .030); for (let i = 0; i < 4; i++) b('#2b2140', s * .240, -.055 + i * .032, -.008, .016, .010, .044); }      // rubber grips
      M.add('tube', '#2b2140', 0, .010, -.056, .078, .050, .078, 1.5708); M.add('tube', '#c9ced8', 0, .010, -.074, .066, .022, .066, 1.5708); M.add('ball', '#3f7fc4', 0, .010, -.082, .048, .048, .018); M.add('pea', '#ffffff', .018, .030, -.097, .009);      // the big eye on the back
      M.add('tube', '#d8434a', -.140, .166, -.010, .026, .018, .026); M.add('tube', '#2b1a12', .060, .168, -.010, .050, .014, .022); M.add('ring', '#c9ced8', .165, .176, -.010, .018, .018, .010); return M.build(); })();
    tab.add(new THREE.Mesh(bodyGeo, K.MAT.solid)); const screen = new THREE.Mesh(new THREE.PlaneGeometry(SC.w, SC.h), quad(false)), black = new THREE.Mesh(new THREE.PlaneGeometry(SC.w, SC.h), new THREE.MeshBasicMaterial({ color: '#0c0912', fog: false })), faceB = board(T.w - .040, T.h - .036, 1000), setB = board(SC.w, SC.h, 780), clockB = board(.086, .026, 256), noteB = board(.42, .050, 760), bigB = board(.12, .12, 200), lampM = new THREE.MeshBasicMaterial({ color: '#4a1a1e', fog: false, toneMapped: false }), light = new THREE.Mesh(new THREE.SphereGeometry(.0085, 10, 8), lampM), FW = T.w - .040, FH = T.h - .036;
    screen.material.depthTest = screen.material.depthWrite = true; screen.material.vertexShader = 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'; black.position.set(SC.x, SC.y, .0232); screen.position.set(SC.x, SC.y, .0236); faceB.position.set(0, 0, .0242); setB.position.set(SC.x, SC.y, .0252); clockB.position.set(SC.x - SC.w / 2 + .050, SC.y + SC.h / 2 - .019, .0252); light.position.set(.186, .143, .024); faceB.renderOrder = 1; setB.renderOrder = clockB.renderOrder = 2; setB.visible = clockB.visible = noteB.visible = bigB.visible = false; noteB.position.set(0, T.h / 2 + .052, .006); noteB.rotation.x = -.12; bigB.position.set(SC.x, SC.y, .0256); bigB.renderOrder = 3; tab.add(black, screen, faceB, setB, clockB, noteB, bigB, light); tab.visible = false; scene.add(tab);
    const drone = new THREE.Group(), blades = new THREE.Group(); { const M = new Mesher(); M.add('box', '#ffd23f', 0, 0, 0, .20, .15, .17); M.add('tube', '#2b2140', 0, 0, .11, .10, .07, .10, 1.5708); M.add('ball', '#7fd0ff', 0, 0, .145, .036, .036, .014); M.add('ball', '#ff4a4a', .075, .055, .088, .012, .012, .010); M.add('stick', '#2b1a12', 0, .11, 0, .018, .09, .018); K.show(M, K.MAT.solid, drone, false); const N = new Mesher(); for (const s of [1, -1]) N.add('ball', '#fffdf5', s * .11, 0, 0, .12, .010, .030); K.show(N, K.MAT.solid, blades, false); blades.position.y = .155; drone.add(blades); } drone.visible = false; scene.add(drone);

    /* ---- where the camera wants to be ---- */
    const clear = (from, to, r) => { tmp.copy(to).sub(from); const l = tmp.length(); if (l < .01) return to; const h = W.sphereCast(from, tmp.divideScalar(l), l, r || .14); if (h) to.copy(from).addScaledVector(tmp, Math.max(.15, h.distance - .03)); return to; };
    const aimAt = (from, at) => wantQ.setFromRotationMatrix(m4.lookAt(from, at, UP));
    function plan(dt) {
      const q = c(), P = K.P, vr = K.vr(), f = K.facing(), side = V(-f.z, 0, f.x), head = V(P.x, P.y + .10 * K.flip(), P.z), uf = K.flip(); spin += dt * .32;
      if (q.m === 'selfie') {
        if (vr && stowed) { want.copy(chestP).addScaledVector(chestF, .16).y += .10; aimAt(want, look.copy(want).addScaledVector(chestF, 3)); return; }      // on your chest it films what is in front of you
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
    const saved = () => K.vr() ? 'Saved on your headset: Files, Downloads' : 'Saved in your Downloads';
    // put a file on the device. In the Quest it lands in Files, Downloads
    me.keep = (o) => { const a = document.createElement('a'); a.href = o.url; a.download = o.name; a.hidden = true; document.body.append(a); a.click(); a.remove(); o.kept = true; };
    const add = (o) => { me.album.push(o); me.count = me.album.length; paintAlbum(); if (me.onAlbum) me.onAlbum(me.count); if (c().auto) setTimeout(() => { if (me.album.includes(o)) me.keep(o); }, 40); };
    const full = () => { if (me.album.length < FULL) return false; say('The album is full. Save or delete some first', 2.6, '#ff8a5c'); sfx('no', { vol: .6 }); return true; };
    const stamp = () => { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '-' + z(d.getHours()) + z(d.getMinutes()) + z(d.getSeconds()); };
    const turnIt = (s) => c().tall ? [s[1], s[0]] : s;
    // the self timer: 3, 2, 1. Pressing again stops it
    let wait = 0, told = 0, then = null; const timed = (fn) => { if (wait > 0) { wait = 0; say('Timer stopped', 1.2); return; } if (!me.on) return; const n = c().timer; if (!n) return fn(); wait = n; told = 0; then = fn; }, countDown = (dt) => { if (wait <= 0) return; const s = Math.ceil(wait); if (s !== told) { told = s; if (!K.vr()) K.say(String(s), .9, '#d8434a'); sfx('click', { vol: .9 }); K.buzz(.3, 40); } if ((wait -= dt) <= 0) { wait = 0; then(); } };
    me.snap = () => timed(() => me.photo()); me.roll = () => me.rec ? me.video() : timed(() => me.video()); me.counting = () => wait;
    me.photo = () => {
      if (!me.on || full()) return null; const [w, h] = turnIt(me.photoSize || PHOTO), a = target(w, h), b = target(w, h, true), px = new Uint8Array(w * h * 4); if (first) move(.016); into(a); upside(a, b); R.readRenderTargetPixels(b, 0, 0, w, h, px); a.dispose(); b.dispose(); flash = 1; sfx('click', { vol: 1 }); K.buzz(.8, 90);
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.buffer), w, h), 0, 0); say(c().auto ? 'Photo!  ' + saved() : 'Photo! It is in your album', 1.8, '#35b07f'); return new Promise(done => cv.toBlob(q => { if (q) add({ kind: 'photo', blob: q, url: URL.createObjectURL(q), name: 'monkey-mines-' + stamp() + '.png', size: q.size }); done(q); }, 'image/png'));
    };

    /* ---- videos: read the picture back without waiting for the graphics card ---- */
    const TYPES = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'], canFilm = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream && R.getContext().fenceSync);
    function startVideo() {
      if (full()) return; if (!canFilm()) { say('This browser can not make videos. Photos work!', 2.8, '#ff8a5c'); return; } const vr = K.vr(), [w, h] = turnIt(me.filmSize || (vr ? [960, 540] : [1280, 720])), gl = R.getContext(), cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), img = x.createImageData(w, h); x.fillRect(0, 0, w, h);
      const stream = cv.captureStream(30), sound = K.A.stream(); if (sound) for (const t of sound.getAudioTracks()) stream.addTrack(t); const type = TYPES.find(t => MediaRecorder.isTypeSupported(t)); let rec; try { rec = new MediaRecorder(stream, Object.assign({ videoBitsPerSecond: vr ? 5e6 : 8e6 }, type ? { mimeType: type } : {})); } catch (e) { say('This browser can not make videos. Photos work!', 2.8, '#ff8a5c'); return; }
      const r = me.rec = { rec, cv, x, img, w, h, t: 0, next: 0, frames: 0, data: [], sync: null, pbo: gl.createBuffer(), buf: new Uint8Array(img.data.buffer) }; film = target(w, h); r.out = target(w, h, true); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, w * h * 4, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      rec.ondataavailable = (e) => { if (e.data && e.data.size) r.data.push(e.data); }; r.done = new Promise(ok => { rec.onstop = () => { stream.getVideoTracks().forEach(t => t.stop()); const mp4 = /mp4/.test(rec.mimeType || type || ''), q = new Blob(r.data, { type: mp4 ? 'video/mp4' : 'video/webm' }); if (q.size > 800) { add({ kind: 'video', blob: q, url: URL.createObjectURL(q), name: 'monkey-mines-' + stamp() + (mp4 ? '.mp4' : '.webm'), size: q.size, sec: Math.round(r.t) }); say(c().auto ? 'Video!  ' + saved() : 'The video is in your album', 2.6, '#35b07f'); } ok(q); }; });
      rec.start(1000); say('Filming! Press it again to stop', 1.8, '#d8434a'); sfx('yes', { vol: .5 }); K.buzz(.6, 200);
    }
    function stopVideo() { const r = me.rec; if (!r) return Promise.resolve(null); me.rec = null; const gl = R.getContext(); if (r.sync) gl.deleteSync(r.sync); gl.deleteBuffer(r.pbo); r.out.dispose(); if (film) film.dispose(); if (now === film) now = small; film = null; try { r.rec.stop(); } catch (e) { } sfx('click', { vol: .8 }); return r.done; }
    me.video = () => { if (me.rec) return stopVideo(); if (me.on) startVideo(); return Promise.resolve(null); };
    const pull = () => { const r = me.rec, gl = R.getContext(); if (!r || !r.sync) return; const s = gl.clientWaitSync(r.sync, 0, 0); if (s !== gl.ALREADY_SIGNALED && s !== gl.CONDITION_SATISFIED) return; gl.deleteSync(r.sync); r.sync = null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, r.buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); r.x.putImageData(r.img, 0, 0); r.frames++; };
    const push = () => { const r = me.rec, gl = R.getContext(); if (r.sync) return; upside(film, r.out); const was = R.getRenderTarget(); R.setRenderTarget(r.out); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, r.pbo); gl.readPixels(0, 0, r.w, r.h, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); r.sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); R.setRenderTarget(was); };

    /* ---- every frame, after the game moved and before it is drawn ---- */
    me.sees = () => me.on && c().m !== 'eyes';
    me.step = (dt, dry) => {      // dry = move, but draw nothing (for tests)
      if (!me.on) return; if (!K.playing()) { me.show(false); return; } const vr = K.vr(); time += dt; flash = Math.max(0, flash - dt * 3.5); tab.visible = vr; if (vr) { place(false, dt); if (me.big) setBig(false); } move(dt); countDown(dt); if (!me.on) return; { const on = !!me.rec && time % 1 < .6; lampM.color.set(on ? '#ff2a2a' : wait > 0 ? '#ffb020' : '#4a1a1e'); } if (me.rec) { me.rec.t += dt; pull(); if (me.rec && me.rec.t > LONGEST) stopVideo(); }
      if (dry) return; if (me.rec) { me.rec.next -= dt; if (me.rec.next <= 0) { me.rec.next = Math.max(0, me.rec.next + 1 / (vr ? 24 : 30)); into(film); now = film; push(); } } else if (!me.big && ++tick_ % (vr ? 3 : 2) === 0) { const tall = c().tall; if (small && tall !== smallTall) { small.dispose(); small = null; } smallTall = tall; if (!small) small = target(...turnIt(vr ? [512, 288] : [640, 360])); into(small); now = small; }
      if (now) { screen.scale.x = now.width < now.height ? (now.width / now.height) / (16 / 9) : 1; screen.material.uniforms.m.value = now.texture; screen.material.uniforms.f.value = flash; } if (vr) paintKeys(dt); else hud();
    };
    // on a screen: the little window, or the whole screen
    me.main = () => { if (!me.on || !me.big || K.vr()) return false; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); staged(() => K.draw(cam)); return true; };
    me.after = () => {
      if (!me.on || K.vr() || !now && !me.big) return; if (me.big) { if (flash > 0) $('flash').style.opacity = flash * .8; return; } if (document.body.classList.contains('menuon')) return; const r = $('mcv').getBoundingClientRect(), k = K.canvas.getBoundingClientRect(); if (r.width < 8) return; flat.material.uniforms.m.value = now.texture; flat.material.uniforms.f.value = flash; const auto = R.autoClear; R.autoClear = false; R.setRenderTarget(null); R.setViewport(r.left - k.left, k.height - (r.bottom - k.top), r.width, r.height); R.render(sFlat, ortho); R.setViewport(0, 0, k.width, k.height); R.autoClear = auto;
    };

    /* ---- buttons ---- */
    const next = (d) => { const q = c(), i = MODES.findIndex(o => o[0] === q.m); me.mode(MODES[(i + (d || 1) + MODES.length) % MODES.length][0]); };
    me.mode = (m) => { const q = c(); if (m === 'tripod') placeSpot(); q.m = m; first = m === 'eyes' || m === 'tripod'; K.save(); sfx('click'); const o = MODES.find(o => o[0] === m); if (me.on) say(o[1] + ': ' + o[2], 1.6, '#5b7fd0'); };
    me.flip = () => { const q = c(); q.front = q.front ? 0 : 1; if (q.m === 'tripod') spotD.copy(K.look()); K.save(); sfx('click'); };
    me.timer = () => { const q = c(); q.timer = TIMES[(TIMES.indexOf(q.timer) + 1) % TIMES.length]; K.save(); sfx('click'); }; me.shape = () => { if (me.rec) { say('Stop the video first', 1.6); return; } const q = c(); q.tall = q.tall ? 0 : 1; K.save(); sfx('click'); say(q.tall ? 'TALL: good for a phone' : 'WIDE: good for a TV', 1.6, '#5b7fd0'); }; me.autoSave = () => { const q = c(); q.auto = q.auto ? 0 : 1; K.save(); sfx('click'); say(q.auto ? 'Photos and videos are saved by themselves' : 'They stay in the album until you save them', 2.2, '#5b7fd0'); };
    me.change = (k, by) => { const q = c(), L = { fov: [50, 100], smooth: [0, 100], d: [1, 5] }[k]; q[k] = clamp(q[k] + by, L[0], L[1]); K.save(); };
    me.next = next; const setBig = me.setBig = (b) => { me.big = !!b; document.body.classList.toggle('cambig', me.big); };
    me.show = (on) => {
      on = !!on && K.playing(); if (on === me.on) return; me.on = on; first = true; now = null; if (on) { const q = c(); if (K.vr()) place(true); if (q.m === 'tripod') placeSpot(); say(K.vr() ? 'Trigger: photo.  Hold the trigger: video' : 'CAMERA ON.  P: photo  R: video  G: next mode', 3, '#5b7fd0'); }
      else { stopVideo(); setBig(false); wait = 0; tab.visible = drone.visible = false; hold = -1; stowed = opened = false; if (small) { small.dispose(); small = null; } } sfx('click'); const p = $('mc'); if (p) p.hidden = !on || K.vr(); if (me.onShow) me.onShow(on);
    };
    me.toggle = () => me.show(!me.on);
    me.key = (k) => { if (k === 'KeyC') { me.toggle(); return true; } if (!me.on) return false; if (k === 'KeyP') me.snap(); else if (k === 'KeyR') me.roll(); else if (k === 'KeyG') next(); else if (k === 'KeyB') setBig(!me.big); else if (k === 'KeyT') me.flip(); else return false; return true; };
    me.wheel = (d) => { if (!me.on) return; const m = c().m; if (m === 'eyes' || m === 'tripod') me.change('fov', d > 0 ? 5 : -5); else me.change('d', d > 0 ? .5 : -.5); };
    const clock = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), shown = {}; const put = (id, t) => { if (shown[id] !== t) { shown[id] = t; $(id).textContent = t; } };
    function hud() { const q = c(); put('mcm', MODES.find(o => o[0] === q.m)[1]); put('mcr', me.rec ? 'Stop ' + clock(me.rec.t) : 'Video'); if (shown.rec !== !!me.rec) { shown.rec = !!me.rec; $('mc').classList.toggle('rec', shown.rec); } if (shown.tall !== q.tall) { shown.tall = q.tall; $('mc').classList.toggle('tall', !!q.tall); } }
    if ($('mc')) for (const [id, fn] of [['mcm', () => next()], ['mcf', () => me.flip()], ['mcp', () => me.snap()], ['mcr', () => me.roll()], ['mcb', () => setBig(!me.big)], ['mca', () => me.showAlbum(true)], ['mcx', () => me.show(false)], ['mc1', () => me.wheel(-1)], ['mc2', () => me.wheel(1)]]) $(id).addEventListener('click', () => { fn(); if (id !== 'mca') K.canvas.focus(); });

    /* ---- the camera in VR: grab it with the grip, poke or point at its buttons, hang it on your chest or on a hook ---- */
    let hold = -1, over = '', trig = 0, stowed = false, opened = false, toldChest = false, was = [false, false], gripWas = [false, false], poked = [false, false], filmed = false, pressT = 0; const grab = new THREE.Matrix4(), hm = new THREE.Matrix4(), spot0 = V();
    // x, y = the middle of a button on the front of the camera
    const KEYS = () => {
      const q = c(), l = []; let x = -FW / 2 + .002; MODES.forEach(([id, t], i) => { const w = [.066, .088, .088, .066, .070][i]; l.push({ id, x: x + w / 2, y: .1265, w: w - .003, h: .031, t, size: 36, go: () => me.mode(id), col: q.m === id ? '#35a06a' : '#4a4068' }); x += w; });
      l.push({ id: 'rec', x: .166, y: .066, w: .070, h: .070, r: 1, t: me.rec ? 'STOP' : 'VIDEO', go: () => me.roll(), col: me.rec ? '#ff3a3a' : '#d8434a' }, { id: 'photo', x: .166, y: -.014, w: .070, h: .070, r: 1, t: 'PHOTO', go: () => me.snap(), col: '#fffdf5' }, { id: 'x', x: .166, y: -.076, w: .062, h: .036, t: 'OFF', size: 36, go: () => me.show(false), col: '#5a2630' });
      l.push({ id: 'flip', x: -.140, y: -.114, w: .112, h: .044, t: q.m === 'follow' ? q.front ? 'BEHIND ME' : 'IN FRONT' : q.front ? 'AT ME' : 'AWAY', size: 40, go: () => me.flip(), col: '#5b7fd0' }, { id: 'timer', x: -.024, y: -.114, w: .108, h: .044, t: q.timer ? 'TIMER ' + q.timer : 'NO TIMER', size: 40, go: () => me.timer(), col: q.timer ? '#c07a1e' : '#4a4068' }, { id: 'set', x: .100, y: -.114, w: .128, h: .044, t: opened ? 'BACK' : 'SETTINGS', size: 40, go: () => { opened = !opened; sfx('click'); }, col: opened ? '#35a06a' : '#4a4068' });
      if (opened) { const row = (i) => SC.y + .064 - i * .041; [['d', .5], ['fov', 5], ['smooth', 10]].forEach(([k, by], i) => { for (const s of [-1, 1]) l.push({ id: k + s, on: 1, x: SC.x + (s < 0 ? .030 : .132), y: row(i), w: .040, h: .035, t: s < 0 ? '-' : '+', size: 44, go: () => { me.change(k, s * by); sfx('click'); }, col: '#5b7fd0' }); }); l.push({ id: 'tall', on: 1, x: SC.x - .078, y: row(3) - .003, w: .144, h: .036, t: q.tall ? 'TALL VIDEO' : 'WIDE VIDEO', size: 36, go: () => me.shape(), col: '#c07a1e' }, { id: 'auto', on: 1, x: SC.x + .078, y: row(3) - .003, w: .144, h: .036, t: q.auto ? 'SAVES ITSELF' : 'ASKS TO SAVE', size: 36, go: () => me.autoSave(), col: q.auto ? '#35a06a' : '#4a4068' }); }
      return l;
    };
    const drawKey = (x, w, h, q, X, Y, W_, H_) => { const hot = over === q.id, px = (q.x - X) / W_ + .5, py = .5 - (q.y - Y) / H_, kw = q.w / W_, kh = q.h / H_; if (!q.r) return button(x, w, h, { x: px - kw / 2, y: py - kh / 2, w: kw, h: kh, text: q.t, hot, act: 1 }, q.col, q.size); const R_ = kw * w / 2; x.beginPath(); x.arc(px * w, py * h, R_, 0, 7); x.fillStyle = '#15101f'; x.fill(); x.beginPath(); x.arc(px * w, py * h, R_ * .88, 0, 7); x.lineWidth = R_ * .10; x.strokeStyle = hot ? '#ffe14d' : '#fffdf5'; x.stroke(); x.fillStyle = q.col; x.beginPath(); if (q.id === 'rec' && me.rec) x.roundRect(px * w - R_ * .40, py * h - R_ * .40, R_ * .80, R_ * .80, R_ * .14); else x.arc(px * w, py * h, R_ * .74, 0, 7); x.fill(); if (!(q.id === 'rec' && me.rec)) words(x, q.t, px * w, py * h + 2, 27, q.id === 'photo' ? '#2b2140' : '#fff', null, R_ * 1.36); };
    function paintKeys(dt) {
      noteT -= dt; noteB.visible = noteT > 0; if (noteB.visible) noteB.userData.draw(noteQ.join(), (x, w, h) => { x.fillStyle = noteQ[1]; x.beginPath(); x.roundRect(3, 3, w - 6, h - 6, 30); x.fill(); x.lineWidth = 6; x.strokeStyle = '#fffdf5'; x.stroke(); words(x, noteQ[0], w / 2, h / 2 + 2, 46, '#fff', null, w - 50); });
      bigB.visible = wait > 0; if (bigB.visible) bigB.userData.draw(String(Math.ceil(wait)), (x, w, h) => { x.fillStyle = '#d8434ae0'; x.beginPath(); x.arc(w / 2, h / 2, w * .47, 0, 7); x.fill(); words(x, String(Math.ceil(wait)), w / 2, h / 2 + 6, 150, '#fff', '#2b1a12', w * .8); });
      const l = KEYS(), q = c(); faceB.userData.draw(l.filter(k => !k.on).map(k => k.t + k.col).join() + (l.some(k => !k.on && k.id === over) ? over : ''), (x, w, h) => { x.clearRect(0, 0, w, h); for (const k of l) if (!k.on) drawKey(x, w, h, k, 0, 0, FW, FH); }); setB.visible = opened; clockB.visible = !!me.rec;
      if (opened) setB.userData.draw([q.d, q.fov, q.smooth, q.tall, q.auto].join() + (l.some(k => k.on && k.id === over) ? over : ''), (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#1a1328e8'; x.fillRect(0, 0, w, h); [['HOW FAR', q.d.toFixed(1)], ['WIDE VIEW', q.fov], ['SMOOTH', q.smooth]].forEach(([t, v], i) => { const y = h * (.5 - (.064 - i * .041) / SC.h); words(x, t, w * .245, y, 40, '#fff4dc', null, w * .40); words(x, String(v), w * (.5 + .081 / SC.w), y, 46, '#ffe14d', null); }); for (const k of l) if (k.on) drawKey(x, w, h, k, SC.x, SC.y, SC.w, SC.h); });
      if (clockB.visible) { const s = 'REC ' + clock(me.rec.t); clockB.userData.draw(s, (x, w, h) => { x.clearRect(0, 0, w, h); x.fillStyle = '#d8202a'; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 20); x.fill(); words(x, s, w / 2, h / 2 + 2, 48, '#fff', null, w - 20); }); }
    }
    // your chest: it turns with you, but it waits while you look down, so you can reach for the camera
    let chestYaw = null; const chestP = V(), chestF = V(0, 0, -1), chestQ = new THREE.Quaternion(), TILT = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), -.95);
    function chest(dt) { const l = K.look(), yaw = Math.atan2(-l.x, -l.z); if (chestYaw === null) chestYaw = yaw; if (l.y > -.55) { const d = Math.atan2(Math.sin(yaw - chestYaw), Math.cos(yaw - chestYaw)); chestYaw += d * (1 - Math.exp(-(dt || 1) * (Math.abs(d) > .6 ? 9 : 3))); } chestF.set(-Math.sin(chestYaw), 0, -Math.cos(chestYaw)); chestP.copy(K.P).addScaledVector(chestF, .21).y -= .40; chestQ.setFromAxisAngle(UP, chestYaw).multiply(TILT); }
    const toChest = (loud) => { stowed = true; opened = false; if (loud) { sfx('pat', { vol: .7 }); K.buzz(.5, 60); } if (!toldChest) { toldChest = true; say('The camera is on your chest. Look down and grab it', 2.6, '#5b7fd0'); } };
    function place(force, dt) {
      const P = K.P; chest(dt); if (hold >= 0) return; if (stowed) { tab.position.copy(chestP); tab.quaternion.copy(chestQ); tab.scale.setScalar(.72); return; } if (!force) { if (tab.position.distanceTo(P) > 2.6) toChest(false); return; }
      const f = V(K.look().x, 0, K.look().z).normalize(); tab.scale.setScalar(1); tab.position.copy(P).addScaledVector(f, .52).y -= .10; clear(P, tab.position, .10); tab.quaternion.setFromRotationMatrix(m4.lookAt(P, tab.position, UP)); if (c().m === 'selfie') first = true;
    }
    const handAt = (i) => hm.compose(K.hp[i], hq.setFromAxisAngle(UP, K.xr.yaw).multiply(K.xr.handQ[i]).clone(), V(1, 1, 1)), toHand = (i, d) => { tab.scale.setScalar(1); tab.position.copy(K.hp[i]).addScaledVector(d, .06); tab.quaternion.setFromRotationMatrix(m4.lookAt(K.P, tab.position, UP)); tab.position.add(tmp.set(i ? -.258 : .258, .03, -.02).applyQuaternion(tab.quaternion)); tab.updateMatrixWorld(true); };      // your hand is on the rubber grip at the side
    const grabIt = (i, far) => { hold = i; trig = 0; filmed = true; spot0.copy(spot); if (far || stowed) toHand(i, K.ray(i).d); stowed = false; grab.copy(handAt(i)).invert().multiply(tab.matrixWorld); gripWas[i] = true; K.buzz(.5, 60, i); sfx('click'); };

    /* ---- hooks on the wall with a camera on them ---- */
    const hooks = me.hooks = []; me.addHook = (into_, at, turn, post) => {
      const g = new THREE.Group(), M = new Mesher(); M.add('box', '#8a5a34', 0, .02, -.085, .78, .74, .05); M.add('box', '#5f3a1e', 0, .02, -.105, .86, .82, .03); for (const s of [1, -1]) { M.add('box', '#c9ced8', s * .13, -.215, -.020, .045, .030, .13); M.add('box', '#c9ced8', s * .13, -.190, .040, .045, .070, .018); } if (post) { M.add('tube', '#6e4526', 0, -post / 2 - .1, -.120, .075, post + .2, .075); M.add('tube', '#8a5a34', 0, -post + .05, -.120, .30, .10, .30); } g.add(new THREE.Mesh(M.build(), K.MAT.solid));
      const cam_ = new THREE.Group(), art = board(FW, FH, 400), sign = board(.70, .17, 420); cam_.add(new THREE.Mesh(bodyGeo, K.MAT.solid)); art.position.z = .0242; cam_.add(art); cam_.scale.setScalar(1.15); cam_.position.y = -.01; g.add(cam_, sign); sign.position.set(0, .295, -.050); g.position.copy(at); g.rotation.y = turn; into_.add(g);
      art.userData.draw('a', (x, w, h) => { x.fillStyle = '#2b2140'; x.fillRect(0, 0, w, h); x.fillStyle = '#5cbcff'; x.beginPath(); x.roundRect(w * .06, h * .12, w * .88, h * .76, 24); x.fill(); words(x, 'MONKEY', w / 2, h * .40, 66, '#ffe14d', '#2b1a12', w * .8); words(x, 'CAM', w / 2, h * .64, 66, '#fff', '#2b1a12', w * .8); }); sign.userData.draw('s', (x, w, h) => { card(x, w, h, '#2f6fb8', 22); words(x, 'CAMERA', w / 2, h * .36, 46, '#fff', '#12243a'); words(x, 'grab it and film yourself', w / 2, h * .76, 24, '#cfe6ff', null, w - 24); });
      const k = { g, cam: cam_, p: V() }; hooks.push(k); k.place = () => { g.updateMatrixWorld(true); g.getWorldPosition(k.p); }; k.place(); return k;
    };
    const hookNear = (p, r) => hooks.find(k => k.g.visible && k.p.distanceTo(p) < r);
    me.targets = () => { const l = []; for (const k of hooks) { k.cam.visible = !me.on; if (k.g.visible && k.p.distanceToSquared(K.P) < 30 && hold < 0 && !(me.on && K.vr() && !stowed)) l.push({ pos: k.p, r: .40, reach: 3.6, text: me.on ? 'Hang up the camera' : 'Take the camera', go: (i) => { if (me.on) { me.show(false); return; } me.show(true); if (me.on && K.vr() && K.xr.grip[i]) grabIt(i, true); } }); } return l; };
    function letGo() { const i = hold; hold = -1; trig = 0; if (hookNear(tab.position, .45)) { K.buzz(.6, 70, i); me.show(false); return; } chest(0); if (tab.position.distanceTo(chestP) < .27) { if (c().m === 'tripod') spot.copy(spot0); toChest(true); return; } if (c().m === 'tripod') placeSpot(); }

    // before the game looks at your buttons: the camera comes first. Returns nothing, but it takes the button away from the game
    me.hands = (dt) => {
      if (!me.on || !K.vr()) return; over = ''; pressT -= dt; const xr = K.xr; tab.updateMatrixWorld(true); const inv = m4.copy(tab.matrixWorld).invert().clone(), down = K.look().y < -.45;
      for (const i of [0, 1]) {
        if (!me.on || !xr.seen[i]) continue; const h = K.hp[i], a = h.clone().applyMatrix4(inv), eye = K.ray(i), o = eye.p.clone().applyMatrix4(inv), d = eye.d.clone().transformDirection(inv), grip = !!xr.grip[i], tr = !!xr.trig[i];
        if (hold === i) {
          if (!grip) { letGo(); gripWas[i] = false; was[i] = tr; continue; }
          tab.matrix.multiplyMatrices(handAt(i), grab); tab.matrix.decompose(tab.position, tab.quaternion, tab.scale); tab.scale.setScalar(1); if (c().m === 'tripod') spot.copy(tab.position); if (tr) { if (!filmed || trig > 0) trig += dt; if (trig > .6 && !filmed) { filmed = true; me.roll(); } } else { if (trig > 0 && !filmed) me.rec ? me.roll() : me.snap(); trig = 0; filmed = false; } xr.squeeze[i] = false; xr.was[i] = true; gripWas[i] = grip; was[i] = tr; continue;
        }
        const close = h.distanceTo(tab.position), idle = stowed && !down;      // on your chest the buttons only work while you look at them: your hands are busy running
        const near = !idle && Math.abs(a.x) < T.w / 2 + .03 && Math.abs(a.y) < T.h / 2 + .03 && a.z > -.06 && a.z < .10, t = d.z < -.05 ? -(o.z - .024) / d.z : -1, at = near ? a : !idle && t > 0 && t < 2.4 ? o.addScaledVector(d, t) : null, on = at && Math.abs(at.x) < T.w / 2 && Math.abs(at.y) < T.h / 2;
        const l = on ? KEYS() : [], key = on && (l.filter(k => k.on).find(k => Math.abs(at.x - k.x) < k.w / 2 && Math.abs(at.y - k.y) < k.h / 2) || l.find(k => !k.on && Math.abs(at.x - k.x) < k.w / 2 && Math.abs(at.y - k.y) < k.h / 2)) || null; if (key) over = key.id;
        if (key && pressT <= 0 && !grip && (tr && !was[i] || near && !stowed && a.z < .045 && !poked[i])) { pressT = .35; K.buzz(.6, 50, i); key.go(); if (!me.on) return; } poked[i] = !!(key && near && a.z < .07);
        const reach = stowed ? close < .24 : close < .34; if (grip && !gripWas[i] && hold < 0 && (reach || on)) { grabIt(i, !reach); filmed = tr; }
        if (on || (stowed ? close < .24 : close < .28)) { if (xr.squeeze[i]) { xr.was[i] = true; if (hold === i) xr.squeeze[i] = false; } } gripWas[i] = grip; was[i] = tr;
      }
    };
    me.stowed = () => stowed; me.keys = KEYS; me.opened = () => opened; me.chest = () => { chest(0); return chestP; };
    me.holding = () => hold; me.tab = tab;

    /* ---- the album: a window on the page with every photo and video of this visit ---- */
    const drop = (o) => { URL.revokeObjectURL(o.url); me.album.splice(me.album.indexOf(o), 1); me.count = me.album.length; paintAlbum(); if (me.onAlbum) me.onAlbum(me.count); };
    // sharing opens the share window of the device (if it has one): from there you can post it
    const canShare = (o) => { try { const f = new File([o.blob], o.name, { type: o.blob.type }); return navigator.canShare && navigator.canShare({ files: [f] }) ? f : null; } catch (e) { return null; } };
    function paintAlbum() {
      const box_ = $('shots'); if (!box_ || $('album').hidden) return; box_.textContent = ''; $('noshots').hidden = me.album.length > 0; for (const o of me.album.slice().reverse()) { const d = document.createElement('div'), pic = document.createElement(o.kind === 'video' ? 'video' : 'img'), a = document.createElement('a'), b = document.createElement('button'), row = document.createElement('div'); pic.src = o.url; if (o.kind === 'video') { pic.controls = true; pic.playsInline = true; pic.preload = 'metadata'; } else pic.alt = 'A photo from the game'; a.href = o.url; a.download = o.name; a.textContent = o.kept ? 'Save again' : 'Save ' + o.kind; b.textContent = 'Delete'; b.onclick = () => drop(o); row.append(a); const f = canShare(o); if (f) { const s = document.createElement('button'); s.className = 'share'; s.textContent = 'Share'; s.onclick = () => navigator.share({ files: [f], title: 'Monkey Mines' }).catch(() => { }); row.append(s); } row.append(b); d.append(pic, row); box_.append(d); }
    }
    me.showAlbum = (on) => { const d = $('album'); if (!d) return; d.hidden = !on; if (on) { try { document.exitPointerLock(); } catch (e) { } paintAlbum(); $('albumx').focus(); } else { $('shots').textContent = ''; if (K.playing()) K.canvas.focus(); } };
    if ($('albumx')) { $('albumx').onclick = () => me.showAlbum(false); $('album').addEventListener('keydown', (e) => { if (e.key === 'Escape') me.showAlbum(false); }); }
    me.busyAlbum = () => !!$('album') && !$('album').hidden;
    addEventListener('beforeunload', (e) => { if (me.rec || me.album.some(o => !o.kept)) { if (me.album.length) { e.preventDefault(); e.returnValue = ''; } } });
    if ($('shots')) $('shots').addEventListener('click', (e) => { const a = e.target.closest('a[download]'); if (a) { const o = me.album.find(o => o.url === a.href); if (o) o.kept = true; } });
    return me;
  };
})();
