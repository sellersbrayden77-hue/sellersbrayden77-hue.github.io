/* GOLDEN BANANAS: rare shiny money that ONLY buys looks (skins for your base). It never makes you faster, richer or stronger.
   You earn them very slowly by playing, or somebody buys a pack with real money.
   REAL MONEY IS OFF (buy: false). It only works inside the app from the Meta store, after you made the packs there with the same ids. STORE.md tells you how */
(function () {
  'use strict';
  const GOLD = window.GOLD = {
    buy: false, where: 'https://quest.meta.com/billing',
    packs: [{ id: 'bananas_20', n: 20 }, { id: 'bananas_60', n: 60 }, { id: 'bananas_150', n: 150 }, { id: 'bananas_400', n: 400 }, { id: 'bananas_1000', n: 1000 }],
    // how many you get the first time you bring home a NEW kind of pet. One number for every rarity, Common first
    first: [0, 0, 0, 0, 1, 3, 10, 40, 150],
    shiny: [0, 2, 5], shinyFrom: 3,                          // the first gold one and the first rainbow one of a pet, from Epic up
    index: [[25, 2], [50, 5], [75, 15], [CRITTERS.length, 100]],   // [different pets in your index, how many you get]
    job: 1,                                                  // for finishing the job of the day
    hidden: { chance: .06, first: [30, 110], stays: 100 }     // sometimes ONE is hidden deep in the mine: how often, after how many seconds, for how long
  };
  // a new job every day
  const JOBS = [
    { text: 'Bring home 15 pets', need: 15, pet: () => 1 }, { text: 'Bring home 8 pets that are Rare or better', need: 8, pet: (c, r) => r >= 2 ? 1 : 0 }, { text: 'Make 12 pets or monkeys dizzy', need: 12, hit: 1 },
    { text: 'Carry home 500 kg of pets', need: 500, unit: ' kg', pet: (c, r, kg) => kg }, { text: 'Bring home 10 pets that are Uncommon or better', need: 10, pet: (c, r) => r >= 1 ? 1 : 0 }, { text: 'Bring home 10 different kinds of pets', need: 10, kinds: 1 }
  ];

  window.createGold = function (K) {
    const { S } = K, today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); }, job = () => { const d = today(); if (!S.job || S.job.d !== d) S.job = { d, n: 0, ok: 0, k: [] }; return JOBS[d % JOBS.length]; };
    let bag = 0; const why = [], add = (n, text) => { if (!(n > 0)) return; S.gb += n; bag += n; if (!why.includes(text)) why.push(text); };
    // tell the player once, after the other messages
    const tell = (wait) => { if (!bag) return; const n = bag, t = why.join(' and '); bag = 0; why.length = 0; K.save(); const show = () => { K.sfx('tada', { vol: .8 }); K.say('+' + n + ' GOLDEN BANANA' + (n > 1 ? 'S' : '') + '!  ' + t, 4.5, '#e0a010'); }; wait ? K.later(wait, show) : show(); };
    const once = (key) => S.goals[key] ? false : (S.goals[key] = 1, true), work = (n) => { const j = job(); if (S.job.ok || !(n > 0)) return; S.job.n = Math.min(j.need, S.job.n + n); if (S.job.n >= j.need) { S.job.ok = 1; add(GOLD.job, 'Job of the day done'); } };

    /* ---- buying with real money ---- */
    const shop = { ready: false, busy: false, note: '', price: {} }; let svc = null;
    const hand = async (k, token) => { if (!token) return; if (!S.tokens.includes(token)) { S.tokens.push(token); if (S.tokens.length > 80) S.tokens.shift(); add(k.n, 'Thank you!'); tell(); } if (!K.save()) return; try { await svc.consume(token); } catch (e) { } };      // only used up when it is really saved
    // packs that were paid but not handed out yet, for example because the game closed too early
    const finish = async () => { let l = []; try { l = await svc.listPurchases() || []; } catch (e) { return false; } let n = 0; for (const q of l) { const k = GOLD.packs.find(o => o.id === q.itemId); if (k) { await hand(k, q.purchaseToken); n++; } } return n > 0; };
    async function open() { if (!GOLD.buy || typeof window.getDigitalGoodsService !== 'function' || typeof window.PaymentRequest !== 'function') return; try { svc = await window.getDigitalGoodsService(GOLD.where); } catch (e) { return; } shop.ready = true; try { for (const d of await svc.getDetails(GOLD.packs.map(k => k.id))) shop.price[d.itemId] = new Intl.NumberFormat(undefined, { style: 'currency', currency: d.price.currency }).format(d.price.value); } catch (e) { } await finish(); }
    async function pay(k) {
      if (shop.busy || !shop.ready) return; shop.busy = true; shop.note = 'Opening the store...'; let a = null;
      try { a = await new PaymentRequest([{ supportedMethods: GOLD.where, data: { sku: k.id } }], { total: { label: k.n + ' Golden Bananas', amount: { currency: 'USD', value: '0' } } }).show(); } catch (e) { shop.busy = false; shop.note = e && e.name === 'AbortError' ? 'Nothing was bought.' : 'The store did not answer. Nothing was bought.'; return; }
      const token = a.details && a.details.purchaseToken; let ok = !!token; if (token) await hand(k, token); else ok = await finish(); try { await a.complete(ok ? 'success' : 'unknown'); } catch (e) { } shop.busy = false; shop.note = ok ? 'Thank you! They are yours.' : 'Paid. They will be here the next time you open the game.';
    }
    open();

    /* ---- the hidden one ---- */
    const model = new THREE.Group(), hid = { on: false, wait: -1, left: 0, p: new THREE.Vector3() }; { const m = new Mesher({ cell: .05, k: .09, ao: .05 }); for (let i = 0; i < 9; i++) { const a = -1.05 + i * .2625; m.add('soft', '#ffd23f', Math.sin(a) * .5, .5 - Math.cos(a) * .5, 0, .17 - Math.abs(i - 4) * .018); } for (const s of [1, -1]) m.add('pea', '#8a5a1f', s * .47, .33, 0, .06); const b = new THREE.Mesh(m.build(), K.MAT.solid); b.position.y = .25; model.add(b); const g = new Mesher(); g.lite = true; for (let i = 0; i < 6; i++) g.add('gem', '#fff6c8', Math.sin(i * 1.047) * .62, .5 + Math.cos(i * 2.1) * .3, Math.cos(i * 1.047) * .62, .03, .08, .03); model.add(new THREE.Mesh(g.build(), K.MAT.glow)); model.visible = false; K.scene.add(model); }
    const hide = (p) => { hid.on = !!p; model.visible = hid.on; if (p) { hid.p.copy(p); model.position.copy(p); hid.left = GOLD.hidden.stays; } };

    return {
      shop, pay, tell, hid, hide, job: () => { const j = job(); return { text: j.text, n: Math.floor(S.job.n), need: j.need, unit: j.unit || '', done: !!S.job.ok }; },
      // a pet came home. Call tell() after the last one
      brought(c) {
        const r = CRITTERS[c.kind].rare; if (once('k' + c.kind)) add(GOLD.first[r] || 0, 'New ' + RARITY[r].name + ' pet'); if (c.shine && r >= GOLD.shinyFrom && once('s' + c.kind + '.' + c.shine)) add(GOLD.shiny[c.shine], c.shine === 2 ? 'First rainbow one' : 'First gold one');
        const j = job(); if (j.kinds) { if (!S.job.k.includes(c.kind)) { S.job.k.push(c.kind); work(1); } } else if (j.pet) work(j.pet(c, r, critterKg(c)));
      },
      index(n) { for (const [need, k] of GOLD.index) if (n >= need && once('i' + need)) add(k, need + ' pets in your index'); }, hitOne() { if (job().hit) { work(1); tell(); } },
      newMap() { hide(null); hid.wait = Math.random() < GOLD.hidden.chance ? GOLD.hidden.first[0] + Math.random() * (GOLD.hidden.first[1] - GOLD.hidden.first[0]) : -1; },
      step(dt, t, P) {
        if (hid.wait > 0 && (hid.wait -= dt) <= 0) { const p = K.deep(); if (p) { hide(p); K.sfx('gong', { vol: .7 }); K.say('A GOLDEN BANANA IS HIDDEN DEEP IN THE MINE! It is gone in ' + GOLD.hidden.stays + ' seconds', 6, '#e0a010'); } }
        if (!hid.on) return; if ((hid.left -= dt) <= 0) { hide(null); K.say('The golden banana is gone', 2.4); return; } model.position.y = hid.p.y + .15 + Math.sin(t * 2.4) * .08; model.rotation.y = t * 1.6; if (hid.p.distanceTo(P) < 1.7) { hide(null); K.puff(hid.p.clone().setY(hid.p.y + .5), 16); add(1, 'You found it'); tell(); }
      }
    };
  };
})();
