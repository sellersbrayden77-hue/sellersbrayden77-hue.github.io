/* EVERYBODY ELSE: real players on public servers and in private rooms. There are no computer monkeys.
   One player of a server runs the monsters and pets, the others see the same game. When that player leaves, the next one takes over.
   Players are connected straight to each other with PeerJS (MIT). Its free matchmaker is only used to find each other. */
/* HOW OLD IS THE PLAYER? The app from the Meta store opens the game with ?app=meta and asks Meta every time it starts.
   Children (and players Meta knows no age of) get no public servers and no voice chat. Alone and rooms with a code still work.
   The answer is only kept while the game runs. In a normal browser nobody can be asked, so nothing changes there. */
window.AGE = (() => {
  const app = new URLSearchParams(location.search).get('app') === 'meta', age = { app, kind: app ? 'wait' : 'web', open: () => age.kind === 'web' || age.kind === 'teen' || age.kind === 'adult' };
  // Meta answers 0 = unknown, 1 = child, 2 = teen, 3 = adult. Everything else counts as unknown
  const read = (r) => { if (r && typeof r === 'object') r = r.ageCategory !== undefined ? r.ageCategory : r.userAgeCategory; const s = String(r).toUpperCase(); return { 1: 'child', 2: 'teen', 3: 'adult', CH: 'child', CHILD: 'child', TN: 'teen', TEEN: 'teen', AD: 'adult', ADULT: 'adult' }[s] || 'unknown'; };
  const ask = async () => { const s = await window.getDigitalGoodsService('https://quest.meta.com/billing'); return read(await s.getUserAccountAgeCategory()); };
  age.ready = !app ? Promise.resolve() : Promise.race([ask(), new Promise((ok) => setTimeout(() => ok('unknown'), 10000))]).catch((e) => { console.warn('age check:', e); return 'unknown'; }).then((k) => { age.kind = k; });
  return age;
})();
(function () {
  'use strict';
  const V = (x, y, z) => new THREE.Vector3(x || 0, y || 0, z || 0), any = (a) => a[Math.floor(Math.random() * a.length)], rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r2 = (v) => Math.round(v * 100) / 100, num = (v, a, b) => (v = +v, isFinite(v) ? clamp(v, a, b) : (a + b) / 2);
  // SLOTS = players on one server, LOOK = how many public servers are asked at the same time, LONELY = how often somebody who is alone looks for a fuller server (seconds)
  const SLOTS = 6, VERSION = 6, ROOM = 'monkey-mines-v6-', LOOK = 6, MOST = 10, LONELY = 28, LETTERS = 'BCDFGHJKLMNPQRSTVWXZ23456789', STATES = ['idle', 'run', 'air', 'climb', 'dance', 'hit'], CLIP = { idle: 'Idle', run: 'Run', air: 'Fall', climb: 'Climb', dance: 'ChestBeat', hit: 'Tag' };
  const FURS = ['#a86c3e', '#5b78c8', '#c85a6e', '#4f9e6a', '#c99a2e', '#8a5fc0'];
  // names with these in them turn into "Monkey" (written backwards by 13 letters, so nobody has to read them here)
  const RUDE = 'shpx fuvg ovgpu phag qvpx pbpx chffl avttre avttn snttbg shpu encr encvfg cbea anmv uvgyre fyhg juber chffv ergneq nffubyr'.split(' ').map(s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97)));

  window.createCrew = function (K) {
    const { scene, W, board, words, card, hub } = K, list = [], me = { cash: 0, pets: 0, bonks: 0, hits: 0, hitAt: -99, safe: 0 }, net = { on: false, host: false, client: false, pub: false, n: -1, code: '', id: 0, status: '', busy: false }, conns = new Map(); let peer = null, gen = 0, sendT = 0, nextId = 1, faces = [], homeSent = '', aloneT = 0, wall = performance.now(), again = 0;
    const face = (i) => faces[i] || (faces[i] = new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => ok(null); im.src = (MONKEY_FACES[i] || MONKEY_FACES[0]).src; })), inMine = (p) => p.z < K.MINE_Z - 1, poof = (p) => { K.puff(p, 14); K.at('poof', p, .8, 26); }, place = (p) => K.inLobby(p) ? 2 : inMine(p) ? 0 : 1, taken = (i) => i === K.slot || list.some(a => a.slot === i), freeSlot = (want) => { if (want >= 0 && want < SLOTS && !taken(want)) return want; for (let i = 0; i < SLOTS; i++) if (!taken(i)) return i; return SLOTS - 1; }, pack = (l) => l.map(h => h.kind + '.' + h.shine).join(), pet = (s) => { const q = String(s).split('.').map(Number); return CRITTERS[q[0]] ? { kind: q[0], shine: clamp(q[1] | 0, 0, 2) } : null; }, unpack = (s, n) => String(s || '').split(',').filter(Boolean).slice(0, n).map(pet).filter(Boolean), unpackHome = (s) => String(s || '').slice(0, 400).split(',').slice(0, K.stands).map(q => q ? pet(q) : null);

    /* ================= one other monkey. Everybody has the same size ================= */
    function add(o) {
      const slot = o.slot === undefined ? freeSlot() : o.slot, mk = createMonkeyTG(THREE, { fur: FURS[slot % 6] }); mk.setHat(true); scene.add(mk.group); mk.group.traverse(m => { if (m.isMesh) m.castShadow = false; });
      const a = { id: o.id, uid: '', slot, home: [], homeN: 0, name: o.name, face: -1, mk, tag: board(2.6, 1.02, 480), p: V().copy(o.p || K.START), to: null, vel: V(), yaw: 0, wantYaw: 0, nod: 0, state: 'idle', clip: '', held: [], pets_: [], key: '', limp: { t: 0 }, gone: 0, cash: 0, pets: 0, bonks: 0, hands: null, hit: null, noArm: '', knife: 0, fx: newFx(), doll: createRagdoll(THREE, W), hits: 0, hitAt: -99, safe: 0, skin: 0, bag: 0, sack: null, sackN: 0, vc: 0, stick: 0, toy: '', toyL: 0, tools: {} };
      a.hold = (skin) => { if (a.tools.stick && a.stick === skin) return; a.stick = skin; for (const k of ['stick', 'knife']) { if (a.tools[k]) { if (k === 'knife') continue; scene.remove(a.tools[k]); } const m = a.tools[k] = K.tool(k, skin); m.visible = false; scene.add(m); } }; a.hold(0);
      a.lose = (side, d) => { if (a.noArm === side) return; if (side && !a.noArm) K.armOff(a.p.clone().add(V(0, -.3, 0)), K.furOf(mk), d); else if (!side && a.noArm) { K.puff(a.p.clone(), 8); K.at('pick', a.p, .6, 20); } a.noArm = side; mk.setArm('L', side !== 'L'); mk.setArm('R', side !== 'R'); };
      a.tag.renderOrder = 5; scene.add(a.tag); a.look = (i) => { i = clamp(i | 0, 0, MONKEY_FACES.length - 1); if (i === a.face) return; a.face = i; face(i).then(im => { if (im && a.face === i) mk.setFace(im); }); }; a.look(o.face || 0); a.wear = (l) => { a.outfit = dressMonkey(mk, l); }; a.wear(o.outfit); list.push(a); return a;
    }
    function drop(a, quiet) { if (!quiet) poof(a.p.clone()); scene.remove(a.mk.group, a.tag, a.tools.stick, a.tools.knife); if (a.sack) scene.remove(a.sack); a.pets_.forEach(m => scene.remove(m)); a.tag.material.map.dispose(); a.tag.geometry.dispose(); a.mk.dispose && a.mk.dispose(); const i = list.indexOf(a); if (i >= 0) list.splice(i, 1); K.forget(a); }
    const setHeld = (a, s) => { if (s === a.key) return; a.key = s; a.pets_.forEach(m => scene.remove(m)); a.pets_ = a.held.slice(0, a.bag ? 4 : 2).map(h => { const m = makeCritter(h.kind, h.shine); m.scale.setScalar(.58); scene.add(m); return m; }); }, heldKey = (a) => pack(a.held), setHome = (a, s) => { a.home = unpackHome(s); a.homeKey = s; a.homeN++; };
    const by = V(), called = (a) => K.blocked(a.uid) ? 'Monkey' : a.name;
    function pose(a, dt) {
      const g = a.mk.group, d = a.p.distanceTo(K.eye), show = d < (inMine(a.p) ? 70 : 95) && place(a.p) === place(K.P) || d < 26, down = a.limp.t > 0; g.visible = a.tag.visible = show; a.pets_.forEach(m => { m.visible = show; }); { const n = a.held.length ? a.bag : 0; if (n !== a.sackN) { if (a.sack) scene.remove(a.sack); a.sackN = n; a.sack = n ? K.bagModel(n) : null; if (a.sack) scene.add(a.sack); a.key = ''; setHeld(a, heldKey(a)); } if (a.sack) a.sack.visible = show; } const arm = a.noArm !== 'R', tool = a.knife > 0 ? 'knife' : 'stick'; for (const k in a.tools) a.tools[k].visible = show && arm && k === tool && d < 45 && !(a.plug && k === 'stick');
      // friends on another computer flop here too: the ragdoll follows where they really are
      if (down && !a.flops) { a.doll.start(a.p, a.yaw, V(rand(-2, 2), 5, rand(-2, 2))); a.flops = 2; } if (a.flops === 2 && down) a.doll.step(dt, inMine(a.p) ? K.gravity : K.standG, a.to || a.p); if (!down) a.flops = 0; if (!show) return;
      const st = down ? 'air' : a.state; a.yaw += Math.atan2(Math.sin(a.wantYaw - a.yaw), Math.cos(a.wantYaw - a.yaw)) * (1 - Math.exp(-11 * dt));
      if (CLIP[st] !== a.clip) { a.clip = CLIP[st]; a.mk.play(a.clip, .14); }
      if (down) a.doll.pose(a.mk, dt);
      else {
        if (!inMine(a.p)) a.hits = 0; a.mk.mixer.timeScale = st === 'run' ? .8 : 1; a.mk.update(dt); if (a.hands) a.mk.nod(a.nod, 0, 0); const uf = K.flip < 0 && inMine(a.p) ? -1 : 1; g.position.set(a.p.x, a.p.y - uf, a.p.z); g.rotation.set(0, a.yaw, uf < 0 ? Math.PI : 0, 'YXZ'); g.updateMatrixWorld(true);
        if (a.hands) for (const [q, i] of [['L', 0], ['R', 3]]) a.mk.reach(q, V(a.hands[i], a.hands[i + 1], a.hands[i + 2]), { curl: .9 });
      }
      // everybody holds a stick (or the knife) in the right hand
      const T = a.tools[tool]; if (T.visible) { a.mk.bones.Hand_R.getWorldPosition(T.position); by.set(Math.sin(a.yaw), st === 'hit' ? .25 : down ? .2 : 1.1, Math.cos(a.yaw)).normalize(); T.quaternion.setFromUnitVectors(V(0, 1, 0), by); T.position.addScaledVector(by, .02).y -= .04; }
      const top = down ? a.doll.p[0] : a.p, back = a.yaw + Math.PI, bs = Math.sin(back), bc = Math.cos(back); if (a.sack) { a.sack.position.set(top.x + bs * .34, top.y - (down ? .3 : .52), top.z + bc * .34); a.sack.rotation.y = back; a.sack.scale.setScalar(.62); } a.pets_.forEach((m, i) => { const jig = Math.abs(Math.sin(K.t * 9 + i * 2)) * .05; if (a.sack) { const o = K.peek[i]; m.position.copy(a.sack.position).add(by.set(o[0] * bc + o[2] * bs, o[1] + jig, -o[0] * bs + o[2] * bc).multiplyScalar(.58)); m.scale.setScalar(.47); } else m.position.set(top.x, top.y + .30 + jig + i * .5, top.z); m.rotation.y = Math.atan2(K.eye.x - a.p.x, K.eye.z - a.p.z); });
      const many = a.held.length, h = a.held.slice().sort((q, r) => CRITTERS[r.kind].rare - CRITTERS[q.kind].rare)[0], talk = a.vc === 3 && !K.muted(a), n = called(a); a.tag.position.set(top.x, top.y + (h ? a.sack ? .95 + (many > 3 ? .3 : 0) : .78 + .58 * critterSize(h.kind) + (many > 1 ? .5 : 0) : .70), top.z); a.tag.scale.setScalar(clamp(d / 9, .7, 2.2)); K.turn(a.tag); a.tag.userData.draw(n + talk + a.key, (x, w, h_) => { words(x, n, w / 2, h_ * .76, 58, talk ? '#9dff8f' : '#fff', '#2b1a12', talk ? w - 150 : w - 20); if (talk) { x.font = K.font(58); const q = w / 2 - Math.min(w - 150, x.measureText(n).width) / 2 - 44, y = h_ * .76; x.strokeStyle = '#2b1a12'; x.lineWidth = 16; x.lineCap = 'round'; for (const [c, l] of [['#2b1a12', 17], ['#9dff8f', 8]]) { x.strokeStyle = c; x.lineWidth = l; for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(q - 14 + i * 14, y - [8, 20, 12][i]); x.lineTo(q - 14 + i * 14, y + [8, 20, 12][i]); x.stroke(); } } } if (h) { words(x, (many > 1 ? many + ' pets' : critterName(h)) + '  ' + a.held.reduce((s, q) => s + K.kg(q), 0) + ' kg', w / 2, h_ * .16, 38, '#cfe3ff', '#170d08', w - 14); words(x, many > 1 ? 'best: ' + critterName(h) : 'chance ' + K.oddsText(h), w / 2, h_ * .42, 34, '#ffb08a', '#170d08', w - 14); } });
    }
    // fall over like a rag doll for 3 seconds
    const flop = (a, push) => { if (a.limp.t > 0) a.doll.kick(push); else { a.doll.start(a.p, a.yaw, push); a.flops = 1; } a.limp.t = K.RAGDOLL; };

    /* ---- HITTING OTHER MONKEYS. The host counts. 1 hit: rag doll for 3 seconds. 2 hits: they also drop their pet. The knife also takes an arm ---- */
    const tally = (q) => { const n = K.t, H = K.HITS; if (n < q.safe || n - q.hitAt < H.gap) return 0; if (n - q.hitAt > H.forget) q.hits = 0; q.hitAt = n; if (++q.hits < H.drop) return 1; q.hits = 0; q.safe = n + K.RAGDOLL + H.safe; return 2; };
    function strike(to, from, cut) {
      const a = to ? list.find(o => o.id === to) : null, q = a || me; if (to && !a || a && a.gone > 0) return false; const at = a ? a.to || a.p : K.P; if (from.p.distanceTo(at) > 8) return false; if (!inMine(at) || !inMine(from.p)) { q.hits = 0; return false; }      /* the hub is safe: the street, the bases and the lobby */ const n = tally(q); if (!n) return false; const drop = n === 2 || !!cut;
      cast({ t: 'ow', id: to }); if (!a) K.slapped(from.name, from.p.clone(), drop, cut); else conn_(a.real, { t: 'slap', n: from.name, x: r2(from.p.x), z: r2(from.p.z), d: drop ? 1 : 0, c: cut ? 1 : 0 });
      if (!from.me) K.at('whack', at, 1); return true;
    }
    const spill = (a) => { while (a.held.length) K.dropAt(a.held.pop(), a.p); setHeld(a, heldKey(a)); };

    /* ================= talking to the others ================= */
    const conn_ = (c, m) => { if (c) try { c.conn.send(m); } catch (e) { } }, cast = (m, but) => { for (const c of conns.values()) if (c.a && c.id !== but && c.open) conn_(c, m); }, toHost = (m) => { const c = conns.get('host'); if (c && c.open) conn_(c, m); }, tell = (id, m) => { const a = list.find(o => o.id === id); if (a && a.real) conn_(a.real, m); };
    const clean = (s) => { const q = String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, '').trim().slice(0, 12), l = q.toLowerCase().replace(/[013457$@]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', $: 's', '@': 'a' })[c]).replace(/[^a-z]/g, ''); return RUDE.some(w => l.includes(w)) ? '' : q; }, tidy = (s) => clean(s) || 'Monkey', options = () => Object.assign({ debug: 0 }, window.MINES_PEER || {}), say = (t) => { net.status = t; net.busy = false; K.changed(); }, busy = (t) => { net.busy = true; net.status = t; K.changed(); };
    const trouble = (e) => ({ 'peer-unavailable': 'No room with that code. Check the letters, and ask if your friend is still in the game.', 'browser-incompatible': 'This browser can not do multiplayer.', 'network': 'Could not reach the matchmaker. Your internet might be off, or your school might block it.', 'server-error': 'The matchmaker is not answering. Try again in a minute.', 'socket-error': 'Could not reach the matchmaker. Your internet might be off, or your school might block it.', 'webrtc': 'The connection was blocked. Try a different Wi-Fi.' }[e && e.type] || 'That did not work. Try again.');
    // closes everything. Whatever still comes in from before is ignored (gen)
    function die() { gen++; clearTimeout(again); const was = net.client; for (const c of conns.values()) try { c.conn.close(); } catch (e) { } conns.clear(); if (peer) { const p = peer; peer = null; try { p.destroy(); } catch (e) { } } net.on = net.host = net.client = net.pub = net.busy = false; net.code = ''; net.id = 0; net.n = -1; homeSent = ''; aloneT = 0; K.netGone(); list.slice().forEach(a => drop(a, true)); if (was) K.alone(); return gen; }
    const stop = (text) => { net.want = ''; die(); say(text || ''); }, missing = () => { if (typeof Peer !== 'undefined') return false; say('Multiplayer is missing from this file.'); return true; };
    const newPeer = (id) => { const p = peer = id ? new Peer(id, options()) : new Peer(options()); p.on('call', (c) => K.ring(c)); return p; };

    /* ---- PUBLIC SERVERS. They are called pub-0, pub-1 and so on. You ask a few of them how full they are and join the fullest one with a free place. Nobody there? Then you open one and the next player finds you ---- */
    const pubId = (n) => ROOM + 'pub-' + n;
    function askRooms(p, my, from, done, skip) {      // done(list of { n, conn, players, free })
      const rooms = [], open = []; let over = false; const end = () => { if (over) return; over = true; clearTimeout(slow); if (my !== gen) return; done(rooms, (keep) => open.forEach(c => { if (c !== keep) try { c.close(); } catch (e) { } })); }; let slow = setTimeout(end, 3400), soon = 0;
      for (let n = from; n < from + LOOK; n++) { if (n === skip) continue; let c; try { c = p.connect(pubId(n), { reliable: true, serialization: 'json' }); } catch (e) { continue; } if (!c) continue; open.push(c); c.on('error', () => { }); c.on('open', () => conn_({ conn: c }, { t: 'look', v: VERSION, u: K.uid })); c.on('data', (m) => { if (over || !m || m.t !== 'room') return; rooms.push({ n, conn: c, players: num(m.n, 0, SLOTS) | 0, free: num(m.f, 0, SLOTS) | 0 }); if (!soon) soon = setTimeout(end, 650); }); }
    }
    const best = (l) => l.filter(r => r.free > 0).sort((a, b) => b.players - a.players || a.n - b.n)[0];
    // first = a server to try before the others, bad = servers whose name is taken but nobody answers
    function pub(first, bad) {
      if (missing()) return; if (!AGE.open()) { const g = die(); net.want = ''; if (AGE.kind !== 'wait') return say('Public servers are for players of 13 and older. You can play alone or with a code.'); busy('One moment...'); AGE.ready.then(() => { if (g === gen) pub(first, bad); }); return; }
      bad = bad || new Set(); const my = die(); net.want = 'pub'; busy('Looking for other monkeys...'); const p = newPeer(), off = (e) => { if (my !== gen || net.on) return; clearTimeout(slow); die(); net.want = 'pub'; say(trouble(e) + ' You play alone until it works.'); again = setTimeout(() => { if (net.want === 'pub' && !net.on) pub(); }, 45000); }, slow = setTimeout(() => off({ type: 'network' }), 15000);
      p.on('error', (e) => { if (e.type !== 'peer-unavailable') off(e); });
      p.on('open', () => {
        if (my !== gen) return; clearTimeout(slow); let at = first >= 0 ? Math.floor(first / LOOK) * LOOK : 0; const round = () => askRooms(p, my, at, (rooms, close) => {
          const r = (first >= 0 && rooms.find(q => q.n === first && q.free > 0)) || best(rooms); if (r) { close(r.conn); return enter(r.conn, my, r.n, () => { bad.add(r.n); pub(-1, bad); }); }
          close(); if (rooms.length >= LOOK - 1 && at < LOOK * (MOST - 1)) { at += LOOK; return round(); } let n = first >= 0 && !bad.has(first) && !rooms.some(q => q.n === first) ? first : at; while (rooms.some(q => q.n === n) || bad.has(n)) n++; openPub(n, bad);
        }); round();
      });
    }
    function openPub(n, bad) {
      const my = die(); net.want = 'pub'; busy('Opening a server...'); const p = newPeer(pubId(n)), slow = setTimeout(() => { if (my === gen && !net.on) pub(-1, bad); }, 12000);
      p.on('open', () => { if (my !== gen) return; clearTimeout(slow); opened(n, ''); say('You are first here. Others join by themselves.'); });
      p.on('error', (e) => { if (my !== gen || net.on) return; clearTimeout(slow); if (e.type === 'unavailable-id') { const m = bad || new Set(); if (m.once === n) m.add(n); m.once = n; const g = die(); net.want = 'pub'; busy('Looking for other monkeys...'); again = setTimeout(() => { if (g === gen) pub(m.has(n) ? -1 : n, m); }, 700 + Math.random() * 900); } else { die(); net.want = 'pub'; say(trouble(e) + ' You play alone until it works.'); again = setTimeout(() => { if (net.want === 'pub' && !net.on) pub(); }, 45000); } }); keepOpen(p, my);
    }
    const keepOpen = (p, my) => { p.on('disconnected', () => { if (my === gen && !p.destroyed) setTimeout(() => { try { my === gen && p.reconnect(); } catch (e) { } }, 3000); }); p.on('connection', (c) => { if (my === gen) welcome(c); }); };
    const opened = (n, code) => { net.on = net.host = true; net.pub = n >= 0; net.n = n; net.code = code; net.id = 0; net.busy = false; aloneT = 0; K.hosting(); };
    // the player who ran the server is gone: the one with the lowest number opens it again under the same name, the others come back to it
    function lost(text) { if (!net.pub) { stop(text); if (K.auto()) again = setTimeout(() => { if (!net.on && !net.busy) pub(); }, 5000); return; } const n = net.n, rank = list.filter(a => a.id !== 0 && a.id < net.id).length; const g = die(); net.want = 'pub'; busy('The server moves to another player...'); if (!rank) openPub(n); else again = setTimeout(() => { if (g === gen) pub(n); }, 1500 + rank * 300); }

    /* ---- PRIVATE ROOMS with a code ---- */
    function host(tries) {
      if (missing()) return; const my = die(); net.want = 'room'; busy('Making a code...'); const code = Array.from({ length: 5 }, () => any(LETTERS)).join(''), p = newPeer(ROOM + code), slow = setTimeout(() => { if (my === gen && !net.on) stop(trouble({ type: 'network' })); }, 15000);
      p.on('open', () => { if (my !== gen) return; clearTimeout(slow); opened(-1, code); say('Tell your friends this code.'); }); p.on('error', (e) => { if (my !== gen) return; if (e.type === 'unavailable-id' && (tries || 0) < 4) { clearTimeout(slow); return host((tries || 0) + 1); } if (!net.on) { clearTimeout(slow); stop(trouble(e)); } }); keepOpen(p, my);
    }
    function join(code) {
      if (missing()) return; code = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 5) return say('A code has 5 letters or numbers.'); const my = die(); net.want = 'room'; busy('Looking for the room...'); const p = newPeer(), slow = setTimeout(() => { if (my === gen && !net.on) stop('Could not connect. Your friend might be gone, or the Wi-Fi might be blocking it.'); }, 20000);
      p.on('error', (e) => { if (my === gen && (!net.on || e.type === 'peer-unavailable' && !net.pub && !net.on)) { clearTimeout(slow); stop(trouble(e)); } }); p.on('open', () => { if (my !== gen) return; const c = p.connect(ROOM + code, { reliable: true, serialization: 'json' }); c.on('open', () => { clearTimeout(slow); enter(c, my, -1, null, code); }); c.on('error', () => { if (my === gen && !net.on) stop('The connection broke.'); }); });
    }
    // knocks on the door of a server that is open
    function enter(conn, my, n, full, code) {
      const c = { conn, open: true }; conns.set('host', c); let end = false; const fail = (t) => { if (end || my !== gen) return; end = true; clearTimeout(slow); if (net.on) lost(t); else if (full) full(); else stop(t); }, slow = setTimeout(() => { if (!net.on) fail('Could not get in.'); }, 9000); c.fail = fail;
      conn.on('close', () => fail(net.on ? 'Your friend closed the room. You are playing alone now.' : 'Could not get in.')); conn.on('error', () => fail('The connection broke.')); conn.on('iceStateChanged', (s) => { if (s === 'failed') fail('The connection broke.'); });
      conn.on('data', (m) => { if (my !== gen || !m || typeof m !== 'object') return; c.seen = performance.now(); if (m.t === 'bye') return fail('Your friend closed the room. You are playing alone now.'); if (m.t === 'no') { if (full) return fail(); end = true; return stop(String(m.s).slice(0, 90)); } if (m.t === 'hey') { clearTimeout(slow); net.on = net.client = true; net.busy = false; net.code = code || ''; net.pub = n >= 0; net.n = n; net.id = m.id | 0; c.seen = performance.now(); K.moveIn(num(m.slot, 0, SLOTS - 1) | 0); K.named(tidy(m.n)); K.joined(net.pub); say('You are in!'); return; } if (net.client) fromHost(m); });
      conn_(c, { t: 'hi', v: VERSION, n: K.name(), f: K.face(), u: K.uid, sl: K.slot });
    }

    /* ---- the player who runs the server ---- */
    const count = () => 1 + list.length, roster = () => { const l = [[0, peer ? peer.id : '', K.uid]]; for (const c of conns.values()) if (c.a) l.push([c.id, c.conn.peer, c.a.uid]); return l; }, callRoll = () => { const l = roster(); cast({ t: 'who', l }); K.who(l); };
    function welcome(conn) {
      const key = conn.peer + Math.random(), c = { conn, open: false, id: 0, a: null, n: 0, msgs: 0, sec: 0 }; conns.set(key, c); const bye = () => { if (!conns.has(key)) return; conns.delete(key); if (c.a) { const name = called(c.a); spill(c.a); K.left(c.id); drop(c.a); K.say(name + ' left', 2.6); cast({ t: 'say', s: name + ' left' }); callRoll(); K.changed(); } }; c.bye = bye;
      conn.on('open', () => { c.open = true; }); conn.on('close', bye); conn.on('error', bye); conn.on('iceStateChanged', (s) => { if (s === 'failed' || s === 'closed') bye(); }); setTimeout(() => { if (!c.a) { try { conn.close(); } catch (e) { } bye(); } }, 15000);
      conn.on('data', (m) => {
        if (!net.host || !m || typeof m !== 'object') return; c.open = true; const now = c.seen = performance.now(); if (now - c.sec > 1000) { c.sec = now; c.msgs = 0; } if (++c.msgs > 70) return; if (m.t === 'bye') return bye(); if (c.a) return fromClient(c, m);
        const full = count() >= SLOTS || K.blocked(String(m.u || '')); if (m.t === 'look') return conn_(c, { t: 'room', n: count(), f: full || m.v !== VERSION ? 0 : SLOTS - count() }); if (m.t !== 'hi') return; const no = (s) => { conn_(c, { t: 'no', s }); setTimeout(() => { try { conn.close(); } catch (e) { } }, 500); }; if (m.v !== VERSION) return no('Your game is a different version. Close the page and open it again.'); if (full) return no('That room is full.');
        while (list.some(a => a.id === nextId)) nextId = nextId % 90 + 1; c.id = nextId; nextId = nextId % 90 + 1; let name = tidy(m.n); const names = [K.name(), ...list.map(a => a.name)]; for (let i = 2; names.includes(name); i++) name = tidy(m.n).slice(0, 10) + ' ' + i; c.a = add({ id: c.id, name, face: m.f, slot: freeSlot(m.sl === undefined ? -1 : num(m.sl, -1, SLOTS) | 0) }); c.a.uid = String(m.u || '').replace(/[^a-z0-9]/gi, '').slice(0, 24); c.a.real = c; c.a.hit = (d, push) => { c.a.gone = 1.5; conn_(c, { t: 'bonk', x: r2(d.x), z: r2(d.z), p: push }); };
        conn_(c, { t: 'hey', id: c.id, n: name, slot: c.a.slot }); conn_(c, { t: 'hm', id: 0, h: K.homeKey() }); for (const a of list) if (a !== c.a && a.homeKey) conn_(c, { t: 'hm', id: a.id, h: a.homeKey }); K.say(called(c.a) + ' joined!', 3, '#7dff9b'); K.sfx('yes', { vol: .8 }); cast({ t: 'say', s: called(c.a) + ' joined!' }, c.id); callRoll(); K.changed();
      });
    }
    function fromClient(c, m) {
      const a = c.a; if (m.t === 'p') { if (!Array.isArray(m.a) || m.a.length < 11) return; readPlayer(a, m.a); return; }
      if (m.t === 'take') { const w = K.map.critters.find(q => q.id === m.id), ok = !!w && w.model.position.distanceTo(a.to || a.p) < 9; conn_(c, { t: 'got', id: m.id, ok }); if (ok) K.grab(w); }
      else if (m.t === 'drop') { if (CRITTERS[m.k] && ++c.n < 400) K.dropAt({ kind: m.k | 0, shine: clamp(m.s | 0, 0, 2) }, a.p); }
      else if (m.t === 'stun') { const w = K.map.critters.find(q => q.id === m.id); if (w && w.model.position.distanceTo(a.to || a.p) < 9) K.stun(w); }
      else if (m.t === 'hm') { setHome(a, String(m.h || '').slice(0, 400)); cast({ t: 'hm', id: a.id, h: a.homeKey }, a.id); }
      else if (m.t === 'map') K.paidMap(a); else if (m.t === 'toy') { const q = toy(m); if (q) { q.id = a.id; K.toy(q, a); cast(q, a.id); } }
      else if (m.t === 'tr') K.trade(a.id, m);
      else if (m.t === 'call') K.call(a.p.clone(), a); else if (m.t === 'slap') { const cut = !!m.k && a.cuts > 0 && K.t < a.cutsT; if (strike(m.to | 0, { name: called(a), p: (a.to || a.p).clone(), who: a }, cut) && cut) a.cuts--; } else if (m.t === 'knife') { if (K.takeKnife(a.to || a.p)) { a.cuts = K.KNIFE.cuts; a.cutsT = K.t + K.KNIFE.holds + 3; conn_(c, { t: 'knife' }); } }
    }
    // a shot with a Christmas gadget: which one, how good, from where and which way
    const toy = (m) => { const n = (l, q) => Array.isArray(l) && l.length === 3 && l.every(v => typeof v === 'number' && isFinite(v) && Math.abs(v) < q); return n(m.p, 320) && n(m.d, 1.1) ? { t: 'toy', k: String(m.k).slice(0, 12), l: clamp(m.l | 0, 1, 3), p: m.p, d: m.d } : null; };
    function fromHost(m) {
      if (m.t === 's') return K.apply(m, seePlayers); const from = list.find(o => o.id === m.id); if (m.t === 'got') K.got(m.id, m.ok); else if (m.t === 'bonk') K.bonked(V(num(m.x, -1, 1), 0, num(m.z, -1, 1)), num(m.p, 4, 12)); else if (m.t === 'slap') K.slapped(tidy(m.n), V(num(m.x, -130, 130), 0, num(m.z, -300, 220)), !!m.d, !!m.c); else if (m.t === 'knife') K.gotKnife(); else if (m.t === 'tk') K.trick(m);
      else if (m.t === 'say') K.say(String(m.s).slice(0, 90), 3, m.c ? String(m.c).slice(0, 9) : '#7dff9b'); else if (m.t === 'ev') K.event(m); else if (m.t === 'ms') { const e = K.team()[m.i]; if (e) K.speak(e.m, String(m.s).slice(0, 60), 2.4, '#a83a44'); } else if (m.t === 'ow') { if (from) { K.at('whack', from.p, 1); K.puff(from.p, 10); } }
      else if (m.t === 'who') { if (Array.isArray(m.l)) { net.roll = m.l.slice(0, SLOTS).filter(q => Array.isArray(q)).map(q => [q[0] | 0, String(q[1]).slice(0, 80), String(q[2]).slice(0, 24)]); K.who(net.roll); } } else if (m.t === 'hm') { homes[m.id | 0] = String(m.h || '').slice(0, 400); if (from) setHome(from, homes[m.id | 0]); } else if (m.t === 'toy') { const q = toy(m); if (q && from) K.toy(q, from); } else if (m.t === 'tr') K.trade(0, m); else if (m.t === 'mapno') K.mapNo(String(m.s).slice(0, 60));
    }
    const homes = {};
    // what one player looks like on the wire
    const wire = (id, name, f, vc, p, yaw, nod, st, held, limp, cash, pets, bonks, hands, slot, outfit, arm, knife, skin, bag, stick, toy, toyL, plug) => [id, name, f, vc, r2(p.x), r2(p.y), r2(p.z), r2(yaw), STATES.indexOf(st), held, limp > 0 ? 1 : 0, Math.floor(cash), pets, bonks, hands || 0, slot, r2(nod), outfit, arm || 0, knife ? 1 : 0, skin || 0, bag || 0, stick || 0, toy || '', toyL || 0, plug || 0];
    function readPlayer(a, q) {
      const n = [q[4], q[5], q[6]]; if (n.some(v => !isFinite(v))) return; a.to = V(num(n[0], -130, 130), num(n[1], -90, 90), num(n[2], -300, 220)); if (a.to.distanceTo(a.p) > 9) a.p.copy(a.to); a.wantYaw = num(q[7], -9, 9); a.nod = num(q[16], -1.5, 1.5); a.state = STATES[q[8]] || 'idle'; a.look(q[2]); a.wear(q[17]); a.vc = clamp(q[3] | 0, 0, 3); if (net.client) { a.name = tidy(q[1]); a.slot = num(q[15], 0, SLOTS - 1) | 0; } a.held = unpack(q[9], 8); a.lose(['', 'L', 'R'][q[18] | 0] || ''); a.knife = q[19] ? 1 : 0; a.skin = num(q[20], 0, HOUSES.length - 1) | 0; a.bag = num(q[21], 0, K.bags - 1) | 0; a.hold(num(q[22], 0, 9) | 0); a.toy = String(q[23] || '').slice(0, 12); a.toyL = clamp(q[24] | 0, 0, 3); a.plug = q[25] ? 1 : 0; setHeld(a, heldKey(a)); const was = a.limp.t; a.limp.t = q[10] ? 1 : 0; if (!was && q[10] && net.host) { cast({ t: 'ow', id: a.id }, a.id); K.puff(a.p, 10); }
      a.cash = Math.max(0, num(q[11], 0, 1e15)); a.pets = num(q[12], 0, 1e6) | 0; a.bonks = num(q[13], 0, 1e6) | 0; a.hands = Array.isArray(q[14]) && q[14].length === 6 && q[14].every(isFinite) ? q[14].map(Number) : null;
    }
    function seePlayers(rows) { if (!Array.isArray(rows)) return; const seen = new Set(); for (const q of rows.slice(0, SLOTS)) { if (!Array.isArray(q) || q.length < 22 || q[0] === net.id) continue; seen.add(q[0]); let a = list.find(o => o.id === q[0]); if (!a) { a = add({ id: q[0] | 0, name: tidy(q[1]), face: q[2], p: V(num(q[4], -130, 130), num(q[5], -90, 90), num(q[6], -300, 220)), slot: num(q[15], 0, SLOTS - 1) | 0 }); if (homes[a.id]) setHome(a, homes[a.id]); const r = (net.roll || []).find(o => o[0] === a.id); if (r) a.uid = r[2]; K.changed(); } readPlayer(a, q); } list.filter(a => !seen.has(a.id)).forEach(a => { K.left(a.id); drop(a); K.changed(); }); }
    const mine = () => { const s = K.mine(); return wire(net.id, K.name(), K.face(), s.vc, s.p, s.yaw, s.nod, s.state, s.held, s.limp, me.cash, me.pets, me.bonks, s.hands, s.slot, s.look, s.arm, s.knife, s.skin, s.bag, s.stick, s.toy, s.toyL, s.plug); };
    function send(dt) {
      sendT -= dt; if (sendT > 0) return; sendT = .085; const h = K.homeKey(), moved = h !== homeSent; homeSent = h; if (net.client) { if (moved) toHost({ t: 'hm', h }); return toHost({ t: 'p', a: mine() }); } if (moved) cast({ t: 'hm', id: 0, h });
      const now = performance.now(); for (const c of [...conns.values()]) if (c.a && c.seen && now - c.seen > 12000) { try { c.conn.close(); } catch (e) { } c.bye(); }
      if (!list.length) return; const m = K.snapshot(); m.t = 's'; m.pl = [mine(), ...list.map(a => wire(a.id, a.name, a.face, a.vc, a.to || a.p, a.wantYaw, a.nod, a.state, heldKey(a), a.limp.t, a.cash, a.pets, a.bonks, a.hands, a.slot, a.outfit, ['', 'L', 'R'].indexOf(a.noArm), a.knife, a.skin, a.bag, a.stick, a.toy, a.toyL, a.plug))]; cast(m);
    }
    // alone on a server for a while? Look if there is a fuller one. Two lonely players meet on the one with the lower number
    function wander(dt) {
      if (!net.host || !net.pub || list.length) { aloneT = 0; return; } aloneT += dt; if (aloneT < LONELY || !K.canMove()) return; aloneT = 0; const my = gen, p = peer; if (!p || p.disconnected || p.destroyed) return; askRooms(p, my, Math.max(0, Math.floor(net.n / LOOK) * LOOK - LOOK), (rooms, close) => { close(); const r = best(rooms); if (r && !list.length && K.canMove() && (r.players > 1 || r.n < net.n)) pub(r.n); }, net.n);
    }

    /* ================= leaderboard ================= */
    const rows = () => [{ id: net.id, name: K.name(), me: true, cash: me.cash, pets: me.pets, bonks: me.bonks }, ...list.map(a => ({ id: a.id, name: called(a), me: false, cash: a.cash, pets: a.pets, bonks: a.bonks }))].sort((a, b) => b.cash - a.cash || b.pets - a.pets), where = () => net.pub ? 'PUBLIC SERVER ' + (net.n + 1) : net.code ? 'ROOM CODE:  ' + net.code : net.busy ? 'LOOKING FOR PLAYERS...' : 'YOU PLAY ALONE';
    function drawRanks() { const l = rows(), key = JSON.stringify(l.map(a => [a.name, K.fmt(a.cash), a.pets, a.bonks])) + where(); hub.ranks.userData.draw(key, (x, w, h) => { card(x, w, h, '#2f3a6b', 40); words(x, 'LEADERBOARD', w / 2, h * .10, 84, '#ffe14d'); words(x, 'MONEY MADE', w * .60, h * .205, 27, '#b8c4ff'); words(x, 'PETS', w * .80, h * .205, 27, '#b8c4ff'); words(x, 'BONKS', w * .91, h * .205, 27, '#b8c4ff'); for (let i = 0; i < SLOTS; i++) { const a = l[i], y = h * (.285 + i * .102); x.fillStyle = a ? a.me ? '#e8772f' : '#46549a' : '#28315a'; x.beginPath(); x.roundRect(34, y - h * .044, w - 68, h * .088, 18); x.fill(); if (!a) { words(x, 'FREE PLACE', w / 2, y, 40, '#7d89c4', null); continue; } words(x, String(i + 1), 74, y, 50, ['#ffe14d', '#e3e8f5', '#f0a55c'][i] || '#fff'); x.textAlign = 'left'; x.font = K.font(46); const n = a.name + (a.me ? '  (you)' : ''); x.lineWidth = 9; x.strokeStyle = '#2b1a12'; x.strokeText(n, 116, y, w * .38); x.fillStyle = '#fff'; x.fillText(n, 116, y, w * .38); words(x, K.fmt(a.cash), w * .60, y, 44, '#9dff8f'); words(x, String(a.pets), w * .80, y, 44, '#fff'); words(x, String(a.bonks), w * .91, y, 44, '#ff9a8a'); } words(x, where(), w / 2, h * .935, 52, net.on ? '#7dff9b' : '#ffe14d'); });
      if (K.inLobby(K.P)) hub.seats.forEach((s, i) => { const a = i === K.slot ? { name: K.name() } : list.find(o => o.slot === i), n = a ? a.uid !== undefined ? called(a) : a.name : ''; s.b.userData.draw(n, (x, w, h) => { card(x, w, h, a ? '#35b07f' : '#5a5368', 22); words(x, a ? n : 'FREE PLACE', w / 2, h / 2 + 3, 50, a ? '#fff' : '#c9c2d8', '#2b1a12', w - 36); }); K.turn(s.b); }); }

    addEventListener('pagehide', () => { if (net.on) { for (const c of conns.values()) try { c.conn.send({ t: 'bye' }); c.conn.close(); } catch (e) { } if (peer) try { peer.destroy(); } catch (e) { } } });
    let rankT = 0; return {
      list, me, net, host: () => host(0), join, stop, pub: () => pub(), rows, cast, toHost, tell, where, called, peer: () => peer, hit: (a, cut) => { if (net.client) toHost({ t: 'slap', to: a.id, k: cut ? 1 : 0 }); else strike(a.id, { name: K.name(), p: K.P, me: true, who: K.meV() }, cut); }, strike, flop, slots: SLOTS, version: VERSION, tidy, clean, ok: () => net.on,
      who: (l) => { for (const [id, , uid] of l) { const a = list.find(o => o.id === id); if (a) a.uid = uid; } }, mapChanged: () => { for (const a of list) a.cuts = 0; },
      // only for tests: a player without a computer behind it
      fake(o) { const a = add(Object.assign({ id: 50 + list.length, name: 'Tester', face: 2 }, o)); a.sent = []; a.real = { conn: { send: (m) => a.sent.push(m), close() { } } }; a.hit = (d, push) => { a.gone = 1.5; a.sent.push({ t: 'bonk', p: push }); }; if (o && o.p) a.to = o.p.clone(); return a; }, drop, read: readPlayer, home: setHome, from: (a, m) => fromClient(a.real.a ? a.real : Object.assign(a.real, { a, id: a.id, n: 0 }), m), think: () => aloneT,
      step(dt) {
        const now = performance.now(), gap = now - wall; wall = now;
        if (net.pub && net.host && gap > 9000 && net.want === 'pub') pub(net.n);      // this computer or headset slept: the others went on without you
        const h = conns.get('host'); if (net.client && h && h.seen && gap < 3000 && now - h.seen > 7000) h.fail('The connection broke.'); else if (gap >= 3000 && h) h.seen = now;
        for (const a of list.slice()) { if (a.gone > 0) a.gone -= dt; stepFx(a.fx, dt); if (a.to) { const d = a.p.distanceTo(a.to), was = a.p.clone(); a.p.lerp(a.to, 1 - Math.exp(-13 * dt)); if (d > 9) { a.p.copy(a.to); a.vel.set(0, 0, 0); } else a.vel.lerp(was.subVectors(a.p, was).divideScalar(Math.max(dt, .002)), 1 - Math.exp(-8 * dt)); } pose(a, dt); }
        if (net.on) send(dt); wander(dt); rankT -= dt; if (rankT <= 0) { rankT = .5; if (!inMine(K.P)) drawRanks(); K.ranked(rows()); }
      }
    };
  };
})();
