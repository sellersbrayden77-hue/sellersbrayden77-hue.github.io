/* VOICE CHAT with the real players around you. It is off until you switch it on, and it goes straight from player to player (nothing is recorded).
   Somebody far away is quieter. You can mute or block every single player. */
(function () {
  'use strict';
  window.createVoice = function (K) {
    const out = new Map(), inn = new Map(), v = { on: false, open: true, talking: false, why: '', waiting: false }; let mic = null, ear = null, buf = null, loud = 0, look = 0, roll = [];
    const pidOf = (id) => (roll.find(q => q[0] === id) || [])[1], who = (pid) => { const q = roll.find(o => o[1] === pid); return q ? K.list.find(a => a.id === q[0]) : null; }, hang = (map, k) => { const o = map.get(k); if (!o) return; map.delete(k); if (o.sound) o.sound.stop(); try { o.call.close(); } catch (e) { } };
    const quiet = () => { for (const k of [...out.keys()]) hang(out, k); for (const k of [...inn.keys()]) hang(inn, k); };
    // 0 = off, 1 = listens (his microphone is muted), 2 = on, 3 = is talking right now. The others see this
    v.flag = () => !v.on ? 0 : !mic || !v.open || K.muted() ? 1 : v.talking ? 3 : 2;
    v.turn = async (on) => {
      if (!on) { v.on = false; quiet(); if (mic) mic.getTracks().forEach(t => t.stop()); mic = ear = null; v.talking = false; K.changed(); return true; } if (v.waiting) return false; if (!AGE.open()) { v.waiting = true; K.changed(); await AGE.ready; v.waiting = false; if (!AGE.open()) { v.why = 'Voice chat is for players of 13 and older.'; K.changed(); return false; } } K.start();
      if (!mic) { const G = navigator.mediaDevices && navigator.mediaDevices.getUserMedia; if (!G) { v.why = 'This browser has no voice chat.'; K.changed(); return false; } v.waiting = true; K.changed(); try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }); v.why = ''; } catch (e) { v.why = e.name === 'NotFoundError' ? 'No microphone found. You can hear the others.' : 'The microphone is not allowed. You can hear the others.'; } v.waiting = false; if (mic) { ear = K.listen(mic); buf = ear && new Float32Array(ear.fftSize); } }
      v.on = true; v.open = true; if (mic) mic.getAudioTracks().forEach(t => { t.enabled = true; }); K.changed(); return true;
    };
    // the microphone alone: you still hear the others
    v.mic = (open) => { v.open = !!open; if (mic) mic.getAudioTracks().forEach(t => { t.enabled = v.open; }); K.changed(); }; v.hasMic = () => !!mic;
    v.roll = (l) => { roll = l || []; }; v.gone = quiet;
    // somebody calls: only players of this server, only while your voice chat is on
    v.ring = (call) => { const a = who(call.peer); if (!v.on || !a || K.blocked(a.uid)) { try { call.close(); } catch (e) { } return; } hang(inn, call.peer); const o = { call, sound: null }; inn.set(call.peer, o); call.on('stream', (s) => { if (inn.get(call.peer) === o && !o.sound) o.sound = K.voice(s); }); const end = () => { if (inn.get(call.peer) === o) hang(inn, call.peer); }; call.on('close', end); call.on('error', end); call.answer(); };
    v.step = (dt) => {
      if (mic) { const yes = v.open && !K.muted(); for (const q of mic.getAudioTracks()) if (q.enabled !== yes) q.enabled = yes; }      // MUTE ALL also closes your own microphone
      if (ear && v.open && (loud -= dt) <= 0) { loud = .08; ear.getFloatTimeDomainData(buf); let s = 0; for (let i = 0; i < buf.length; i++) s += buf[i] * buf[i]; const now = Math.sqrt(s / buf.length) > .018; if (now) v.till = performance.now() + 450; v.talking = performance.now() < (v.till || 0); }
      for (const [pid, o] of inn) { const a = who(pid); if (!a) { hang(inn, pid); continue; } if (o.sound) { const d = a.p.distanceTo(K.eye()), near = K.sameRoom(a.p); o.sound.set(K.hush(a) || !near ? 0 : Math.pow(Math.max(0, 1 - Math.max(0, d - 3) / 36), 1.6), a.p); } }
      if ((look -= dt) > 0) return; look = .7; const p = K.peer(); if (!v.on || !p || p.destroyed) return;
      for (const a of K.list) { const pid = pidOf(a.id), want = mic && pid && a.vc > 0 && !K.blocked(a.uid), have = out.get(pid); if (want && !have) { let call = null; try { call = p.call(pid, mic); } catch (e) { } if (!call) continue; const o = { call, at: performance.now() }; out.set(pid, o); const end = () => { if (out.get(pid) === o) setTimeout(() => { if (out.get(pid) === o) out.delete(pid); }, 3000); }; call.on('close', end); call.on('error', end); } else if (!want && have) hang(out, pid); }
      for (const pid of [...out.keys()]) if (!who(pid)) hang(out, pid);
    };
    v.lines = () => ({ out: out.size, inn: inn.size, heard: [...inn.values()].filter(o => o.sound).length }); return v;
  };
})();
