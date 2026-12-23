/* TRADING AND GIFTS between real players, only in the hub.
   The player who runs the server is the referee: both see the same two piles, every change takes both READYs away again,
   and at the end both games check that everything is still there before anything moves. */
(function () {
  'use strict';
  const MOST = 4, WAIT = 25, num = (v, a, b) => (v = Math.floor(+v), isFinite(v) ? Math.max(a, Math.min(b, v)) : a);
  // one pile: up to 4 pets [stand, kind, shine] and money
  const pile = (m) => { const seen = new Set(), p = []; for (const q of Array.isArray(m && m.p) ? m.p.slice(0, MOST) : []) { if (!Array.isArray(q) || !CRITTERS[q[1]] || seen.has(q[0])) continue; seen.add(q[0]); p.push([num(q[0], 0, 99), num(q[1], 0, CRITTERS.length - 1), num(q[2], 0, 2)]); } return { p, c: num(m && m.c, 0, 1e15) }; }, none = () => ({ p: [], c: 0 }), empty = (o) => !o.p.length && !o.c;

  window.createTrade = function (K) {
    const T = { now: null, asks: [], sent: 0, MOST }, deals = [], calls = new Map(); let t = 0;
    const tell = (id, m) => { m.t = 'tr'; if (id === K.id()) fromHost(m); else K.tell(id, m); }, up = (m) => { m.t = 'tr'; if (K.client()) K.toHost(m); else toHost(K.id(), m); };

    /* ================= the referee ================= */
    const dealOf = (id) => deals.find(d => d.a === id || d.b === id), other = (d, id) => d.a === id ? d.b : d.a, over = (d, text) => { const i = deals.indexOf(d); if (i < 0) return; deals.splice(i, 1); for (const id of [d.a, d.b]) tell(id, { o: 'end', s: text }); }, show = (d) => { for (const id of [d.a, d.b]) { const o = other(d, id); tell(id, { o: 'st', m: d.off[id], h: d.off[o], a: d.ok[id] ? 1 : 0, b: d.ok[o] ? 1 : 0 }); } };
    function toHost(from, m) {
      const d = dealOf(from), o = m.o;
      if (o === 'ask') { const to = m.to | 0, g = m.g ? 1 : 0; if (to === from || d) return; if (dealOf(to)) return tell(from, { o: 'no', s: 'They are trading with somebody else' }); if (!K.inHub(from) || !K.inHub(to)) return tell(from, { o: 'no', s: 'You both have to be outside of the mine' }); const k = from + '>' + to, was = calls.get(k); if (was && t - was.at < 8) return tell(from, { o: 'no', s: 'You just asked. Wait a bit' }); calls.set(k, { at: t, g }); tell(to, { o: 'ask', id: from, g }); return; }
      if (o === 'yes' || o === 'no') { const id = m.id | 0, k = id + '>' + from, c = calls.get(k); if (!c || t - c.at > WAIT + 3) return; if (o === 'no') { c.at = Math.max(c.at, t - 2); c.g = -1; return tell(id, { o: 'no', s: K.name(from) + ' said no' }); } if (c.g < 0) return; calls.delete(k); if (d || dealOf(id) || !K.inHub(from) || !K.inHub(id)) return tell(from, { o: 'no', s: 'That does not work right now' }); const n = { a: id, b: from, g: c.g, off: { [id]: none(), [from]: none() }, ok: {}, lock: null, at: t }; deals.push(n); tell(id, { o: 'on', id: from, g: n.g ? 1 : 0 }); tell(from, { o: 'on', id, g: n.g ? 2 : 0 }); show(n); return; }
      if (!d) return; if (o === 'end') { if (d.lock) return; return over(d, K.name(from) + ' stopped the trade'); }
      if (o === 'put') { if (d.lock || d.g && from === d.b) return; d.off[from] = pile(m); d.ok = {}; d.at = t; show(d); }
      else if (o === 'ok') { if (d.lock || empty(d.off[d.a]) && empty(d.off[d.b])) return; d.ok[from] = !!m.v; if (m.v) d.last = t; show(d); }
      else if (o === 'locked') { if (!d.lock) return; if (!m.v) return over(d, m.r ? K.name(from) + ' has not enough free stands' : 'Something was gone. Nobody lost anything'); d.lock[from] = 1; if (!d.lock[d.a] || !d.lock[d.b]) return; deals.splice(deals.indexOf(d), 1); for (const id of [d.a, d.b]) tell(id, { o: 'go', m: d.off[id], h: d.off[other(d, id)] }); }
    }
    // both are ready: a second to change your mind, then both games look if everything is still there
    function referee() { for (const d of deals.slice()) { if (!K.here(d.a) || !K.here(d.b)) { over(d, 'The other monkey left'); continue; } if (!d.lock && (!K.inHub(d.a) || !K.inHub(d.b))) { over(d, 'Somebody went into the mine'); continue; } if (!d.lock && d.ok[d.a] && d.ok[d.b] && t - Math.max(d.last || 0, d.at) > 1.2) { d.lock = { at: t }; for (const id of [d.a, d.b]) tell(id, { o: 'lock', m: d.off[id], h: d.off[other(d, id)] }); } else if (d.lock && t - d.lock.at > 6) over(d, 'The connection is too slow. Nobody lost anything'); else if (!d.lock && t - d.at > 240) over(d, 'That took too long'); } }

    /* ================= my side ================= */
    const has = (o) => o.p.every(([i, k, s]) => { const h = K.home()[i]; return h && h.kind === k && h.shine === s; }) && K.money() >= o.c, room = (m, h) => h.p.length - m.p.length <= K.free();
    function fromHost(m) {
      const o = m.o, n = T.now;
      if (o === 'ask') { const id = m.id | 0; if (n || !K.here(id) || K.shut(id)) return up({ o: 'no', id }); T.asks = T.asks.filter(a => a.id !== id); T.asks.push({ id, g: !!m.g, t: WAIT }); K.asked(K.name(id), !!m.g); K.changed(); }
      else if (o === 'no') { T.sent = 0; K.say(String(m.s).slice(0, 70), 3, '#ff8a5c'); K.sfx('no'); K.changed(); }
      else if (o === 'on') { T.sent = 0; T.asks = T.asks.filter(a => a.id !== m.id); T.now = { id: m.id | 0, name: K.name(m.id | 0), g: m.g | 0, m: none(), h: none(), a: 0, b: 0, lock: false }; K.sfx('yes'); K.opened(); K.changed(); }
      else if (!n) { if (o === 'lock') up({ o: 'locked', v: 0 }); return; }
      else if (o === 'st') { const h = pile(m.h), moved = JSON.stringify(h) !== JSON.stringify(n.h); n.m = pile(m.m); n.h = h; n.a = m.a ? 1 : 0; n.b = m.b ? 1 : 0; if (moved) K.sfx('pick'); K.changed(); }
      else if (o === 'lock') { const a = pile(m.m), h = pile(m.h), same = JSON.stringify([a, h]) === JSON.stringify([n.m, n.h]), fits = room(a, h); n.lock = true; up({ o: 'locked', v: same && has(a) && fits ? 1 : 0, r: fits ? 0 : 1 }); K.changed(); }
      else if (o === 'go') { T.now = null; const a = pile(m.m), h = pile(m.h); if (n.lock && has(a)) K.swap(a, h, n); K.closed(); K.changed(); }
      else if (o === 'end') { T.now = null; K.say(String(m.s).slice(0, 70), 3, '#ff8a5c'); K.sfx('no'); K.closed(); K.changed(); }
    }
    T.host = toHost; T.mail = fromHost; T.empty = empty;
    T.ask = (id, gift) => { if (T.now) return; T.sent = WAIT; K.say('Asked ' + K.name(id) + (gift ? ' to take a gift' : ' to trade'), 2.4, '#5b7fd0'); up({ o: 'ask', to: id, g: gift ? 1 : 0 }); K.changed(); };
    T.answer = (id, yes) => { T.asks = T.asks.filter(a => a.id !== id); up({ o: yes ? 'yes' : 'no', id }); K.changed(); };
    // put a pet from a stand on your pile, or take it back
    T.pet = (i) => { const n = T.now, h = K.home()[i]; if (!n || n.lock || n.g === 2) return; const p = n.m.p.filter(q => q[0] !== i); if (p.length === n.m.p.length) { if (!h) return; if (p.length >= MOST) { K.say('Up to ' + MOST + ' pets at a time', 2); K.sfx('no'); return; } p.push([i, h.kind, h.shine]); } n.m = { p, c: n.m.c }; n.a = n.b = 0; up({ o: 'put', p, c: n.m.c }); K.changed(); };
    T.cash = (c) => { const n = T.now; if (!n || n.lock || n.g === 2) return; n.m = { p: n.m.p, c: Math.max(0, Math.min(Math.floor(K.money()), Math.floor(c))) }; n.a = n.b = 0; up({ o: 'put', p: n.m.p, c: n.m.c }); K.changed(); };
    T.ready = (v) => { const n = T.now; if (!n || n.lock) return; if (v && !room(n.m, n.h)) { K.say('You need ' + (n.h.p.length - n.m.p.length - K.free()) + ' more free stand' + (n.h.p.length - n.m.p.length - K.free() > 1 ? 's' : ''), 3, '#d8434a'); K.sfx('no'); return; } up({ o: 'ok', v: v ? 1 : 0 }); };
    T.end = () => { if (T.now && !T.now.lock) up({ o: 'end' }); }; T.uses = (i) => !!T.now && T.now.m.p.some(q => q[0] === i);
    // a player left, or the whole server is gone
    T.left = (id) => { T.asks = T.asks.filter(a => a.id !== id); const d = dealOf(id); if (d) { deals.splice(deals.indexOf(d), 1); const o = other(d, id); tell(o, { o: 'end', s: 'The other monkey left' }); } }; T.gone = () => { deals.length = 0; calls.clear(); T.asks = []; T.sent = 0; if (T.now) { T.now = null; K.say('The trade stopped. You lost nothing', 3, '#ff8a5c'); K.closed(); } };
    T.step = (dt) => { t += dt; if (T.sent > 0 && (T.sent -= dt) <= 0) { T.sent = 0; K.changed(); } if (T.asks.length) { for (const a of T.asks) a.t -= dt; const l = T.asks.length; T.asks = T.asks.filter(a => a.t > 0); if (l !== T.asks.length) K.changed(); } if (!K.client()) referee(); };
    return T;
  };
})();
