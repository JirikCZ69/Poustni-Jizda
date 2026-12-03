// coop.js – koop v Pouštní odysei (2–4 hráči):
//  • JEDNO SPOLEČNÉ AUTO (volba v lobby). Stav auta – díly v motoru, kola, kosmetika, lak, nádrž, kapota a kufr – drží HOSTITEL.
//    Proč hostitel a ne řidič: hostitel je pevný po celou hru (řidič se střídá, nebo nikdo neřídí), všechny zprávy stejně
//    tečou přes něj (hvězda) a umí poslat přesný stav hráči, který se znovu připojí. Každá úprava je žádost → hostitel ji
//    ověří, provede a rozešle celý stav auta (jen když se něco změnilo) → dva hráči nikdy nevezmou stejný díl ani věc z kufru.
//    Fyziku jízdy počítá ten, kdo řídí (řízení bez zpoždění); když nikdo neřídí, hostitel. Ostatní auto jen kopírují
//    (poloha, otáčky, rychlost, kapaliny, opotřebení) – budíky, rádio i kontrolky tak vidí stejně jako řidič.
//  • KAŽDÝ SVÉ AUTO: telemetrie auta kámoše (budíky, rádio, volant, kapota, kufr, píchlá kola, díly v motoru, radlice).
//  • sedící postavy (Avatar.sit), kouř a oheň z motoru, efekty zásahu, bandité řízení hostitelem.
const COOP_SEATS = [[0.38, 0.62, -0.35, 0.74], [-0.38, 0.62, -0.35, 0.74], [0.42, 1.0, -1.5, 1], [-0.42, 1.0, -1.5, 1]];   // x, výška boků (kamera), z, měřítko sedící postavy (vpředu menší, ať hlava i s kloboukem nevyleze střechou – strop je zevnitř ve 1,465 m)

const Coop = {
  shared: false, seats: {}, pax: 0, seq: 0, rid: 0, cbs: {}, busy: 0, uid: 1, bid: 1, gunT: 0, mir: {}, fx: [], hostPerks: {}, look: null,
  r2(v) { return Math.round((+v || 0) * 100) / 100; },
  r1(v) { return Math.round((+v || 0) * 10) / 10; },

  // ---------- start hry ----------
  // hostitel přibalí ke startu vzhled svého auta (autosalon, polep) a vylepšení auta → společné auto vypadá všude stejně
  startInfo(o) { o.cb = Dealer.sel(); o.csk = Dealer.skinSel(); o.cp = ['radlice', 'pancir'].filter(k => Perks.has(k)); },
  setup(d) {
    this.shared = d.mode === 'coop' && d.carMode !== 'own';
    this.look = this.shared && !Net.isHost && typeof d.cb === 'string' ? { bd: d.cb, sk: d.csk } : null;
    this.hostPerks = {}; (Array.isArray(d.cp) ? d.cp : []).forEach(k => { this.hostPerks[k] = 1; });
    this.seats = {}; this.pax = 0; this.seq = 0; this.cbs = {}; this.busy = 0; this.mir = {};
    this.late = !!d.late; this._lateDone = false; this._giftDone = false; this.snapT = 1.2; this.exT = 0;
  },
  attach(scene, car) {
    if (!Net.active || Net.mode !== 'coop') { this.shared = false; this.look = null; }
    this.scene = scene; this.fx = []; this.mir = {}; this.ymir = {}; this._lfx = {};
    if (this.carHas('radlice')) this.addPlow(car.parts);
  },
  // vzhled společného auta u hráčů (Car ho bere při stavbě)
  carLook() {
    const l = this.look; if (!l) return null;
    return { bd: DEALER_CARS.some(c => c.id === l.bd) ? l.bd : Dealer.sel(), sk: typeof l.sk === 'string' && SKINS.some(s => s.id === l.sk) ? l.sk : null };
  },

  // ---------- kdo co řídí ----------
  driver() { for (const k in this.seats) if (this.seats[k] === 0) return +k; return -1; },
  simSlot() { const d = this.driver(); return d >= 0 ? d : 0; },
  isSim() { return !this.shared || this.simSlot() === Net.slot; },
  mySeat() { const s = this.seats[Net.slot]; return s === undefined ? -1 : s; },
  follows() { return this.shared && !this.isSim() && !!Net.players[this.simSlot()]; },
  teamSize() { return Net.active && typeof Odysea !== 'undefined' && Odysea.coop ? Object.keys(Net.players).length : 1; },
  carHas(id) { return this.shared && !Net.isHost ? !!this.hostPerks[id] : Perks.has(id); },

  // nesimulující hráč: auto přesně podle toho, kdo ho simuluje (poloha vyhlazená, otáčky, světla, brzdy, volant)
  follow(car, dt) {
    const p = Net.players[this.simSlot()], t = p && p.target, cu = p && p.r && p.r.cur;
    if (t && t.ex && !car.exploded) { car.explode(); Sfx.crash(1); }
    if (car.exploded) { if (t && !t.ex && cu) car.reassemble(); else { car.updateDebris(dt); return; } }
    if (cu) {
      car.x = cu.cx; car.z = cu.cz; car.yaw = cu.cyaw; car.vf = cu.vf || 0; car.steer = cu.st || 0;
      car.vx = Math.sin(car.yaw) * car.vf; car.vz = Math.cos(car.yaw) * car.vf; car.w = 0;
    }
    if (t) {
      car.lights = !!t.lt; car.handbrake = !!t.hb; car._brakeVis = !!t.bk; car.throttle = +t.th || 0;
      if (typeof t.rpm === 'number') car.rpm = t.rpm;
      if (typeof t.g === 'number') car.gear = t.g;
    }
    car.updateVisual(dt);
  },

  // ---------- paket 's': stav auta (jen ten, kdo auto simuluje) a sedadlo / pohled ----------
  pack(o, big) {
    const c = Game.car;
    o.se = this.shared ? this.mySeat() : -1;
    if (this.shared && o.se >= 0) o.in = 1;
    if (Game.inCar || Odysea.riding()) { o.ly = this.r2(Player.lookYaw); o.lp = this.r2(Player.lookPitch); }
    if (Game.uiOpen && Game.panelMode === 'trunk') o.tko = 1;
    if (!this.isSim() || !c) return;
    o.rpm = Math.round(c.rpm); o.g = c.gear; o.hb = c.handbrake ? 1 : 0; o.bk = c._brakeVis ? 1 : 0; o.th = this.r2(c.throttle);
    if (!this.shared) o.ho = c.hoodOpen ? 1 : 0;
    // pomalé hodnoty (kapaliny, teploty, opotřebení): jen když se změní, a jednou za 3 s pro jistotu
    this._slowN = (this._slowN || 0) - 1; this._forceT = (this._forceT || 0) - 1;
    if (this._slowN <= 0) {
      this._slowN = 10;
      const bat = c.slots.battery, sc = {};
      for (const k of BAY_SLOTS) if (c.slots[k]) sc[k] = this.r1(c.slots[k].cond);
      const s = { tl: [c.fuel, c.oil, c.coolant, c.engineTemp, c.oilTemp, c.body, bat ? bat.charge : 0, c.odo, c.boost || 0].map(v => this.r1(v)),
        tc: c.tires.map(t => this.r1(t.cond)), sc, ru: c.running ? 1 : 0, au: c.auto ? 1 : 0, wr: c.wrecked ? 1 : 0, ei: c.espec ? c.espec.ind || 0 : 0, tk: c.tankTier };
      const js = JSON.stringify(s);
      if (js !== this._slowJs || this._forceT <= 0) { this._slowJs = js; this._forceT = 90; Object.assign(o, s); }
    }
    if (big) {
      this._bigN = (this._bigN || 0) - 1;
      const r = Radio.info(), ra = [r.on ? 1 : 0, r.st, r.vol, r.freq, r.name, r.title, r.artist, r.genre], rs = JSON.stringify(ra);
      if (rs !== this._raJs || this._bigN <= 0) { this._raJs = rs; o.ra = ra; }
      if (!this.shared) {
        const pd = {}; for (const k of BAY_SLOTS) pd[k] = c.slots[k] ? c.slots[k] : 0;
        const ps = JSON.stringify([pd, c.tires.map(t => t.tier)]);
        if (ps !== this._pdJs || this._bigN <= 0) { this._pdJs = ps; o.pd = pd; o.tt = c.tires.map(t => t.tier); o.rl = Perks.has('radlice') ? 1 : 0; }
      }
      if (this._bigN <= 0) this._bigN = 5;
    }
  },
  onS(p, d) {
    if (!Odysea.coop) return;
    const T = p.tel || (p.tel = {});
    for (const k of ['tl', 'tc', 'sc', 'ru', 'au', 'wr', 'ei', 'tk', 'ra', 'pd', 'tt', 'rl']) if (d[k] !== undefined) T[k] = d[k];
    if (this.shared && d.from === this.simSlot() && !this.isSim() && Array.isArray(d.tl)) this.applyTel(Game.car, d);
  },
  applyTel(c, d) {
    if (!c) return;
    const L = d.tl.map(Number), n = (i, v) => Number.isFinite(L[i]) ? L[i] : v;
    c.fuel = n(0, c.fuel); c.oil = n(1, c.oil); c.coolant = n(2, c.coolant); c.engineTemp = n(3, c.engineTemp); c.oilTemp = n(4, c.oilTemp); c.body = n(5, c.body);
    if (c.slots.battery) c.slots.battery.charge = n(6, c.slots.battery.charge);
    c.odo = n(7, c.odo); c.boost = n(8, c.boost);
    if (Array.isArray(d.tc)) d.tc.forEach((v, i) => { if (c.tires[i] && Number.isFinite(v)) c.tires[i].cond = v; });
    if (d.sc && typeof d.sc === 'object') for (const k of BAY_SLOTS) if (c.slots[k] && Number.isFinite(d.sc[k])) c.slots[k].cond = d.sc[k];
    c.running = !!d.ru; c.auto = !!d.au; c.wrecked = !!d.wr;
  },
  radioInfo(ra) {
    return { on: !!ra[0], st: ra[1] | 0, vol: U.clamp(+ra[2] || 0, 0, 100), freq: String(ra[3] || ''), name: String(ra[4] || ''), title: String(ra[5] || ''), artist: String(ra[6] || ''), genre: String(ra[7] || '') };
  },

  // ---------- auto kámoše (režim „každý své“) – vypadá a ukazuje stejně jako u něj ----------
  remoteCar(pl, dt) {
    const r = pl.r, p = r.parts, t = pl.target, cu = r.cur;
    if (this.shared) { p.root.visible = false; r.col.z = -99999; return; }   // společné auto je u každého jeho vlastní Game.car
    if (!Odysea.coop) return;
    const T = pl.tel || {};
    r._ho = U.lerp(r._ho || 0, t.ho ? -1.15 : 0, Math.min(1, dt * 6)); p.hood.rotation.x = r._ho; p.hoodProp.visible = !!t.ho;
    p.wheelGrp.rotation.z = -(cu.st || 0) * 2.6;
    const g = t.g | 0; p.gearStick.rotation.set(g === -1 ? 0.3 : g === 0 ? 0 : (g % 2 ? -0.3 : 0.3), 0, g >= 3 ? -0.25 : g >= 1 ? 0.15 : 0.35);
    p.hbLever.rotation.x = t.hb ? -0.5 : 0;
    p.tailMat.emissive.setHex(t.bk ? 0xff2010 : t.lt ? 0x601008 : 0);
    if (Array.isArray(T.tc)) p.wheels.forEach((w, i) => { const fl = T.tc[i] <= 0; w.spin.scale.set(1, fl ? 0.75 : 1, fl ? 0.75 : 1); });
    // díly v motorovém prostoru (vidět při otevřené kapotě)
    if (T.pd && T.pd !== r._pdObj) {
      r._pdObj = T.pd; r._pd = r._pd || {};
      for (const k of BAY_SLOTS) {
        const d = T.pd[k] && typeof T.pd[k] === 'object' && Number.isInteger(T.pd[k].tier) ? T.pd[k] : null, key = this.partKey(d);
        if (key === r._pd[k]) continue;
        r._pd[k] = key; const gS = p.slots[k]; if (!gS) continue;
        while (gS.children.length) gS.remove(gS.children[0]);
        if (d) try { const m = Items.makeMesh(k, d, true); m.traverse(o => { o.castShadow = false; }); gS.add(m); } catch (e) { /* nic */ }
      }
    }
    for (const k of BAY_SLOTS) if (p.ghosts[k]) p.ghosts[k].visible = !!(t.ho && T.pd && !T.pd[k]);
    if (Array.isArray(T.tt) && !(T.pd && r._rims === JSON.stringify(pl.co))) {
      r._rims = JSON.stringify(pl.co);
      const rimC = (pl.co || []).find(c => c[0] === 'rims');
      if (!rimC) p.wheels.forEach((w, i) => { const tr = T.tt[i] | 0; if (TIERS[tr]) w.rimMat.color.setHex(tr === 0 ? 0x6a5a48 : TIERS[tr].hex); });
    }
    this.lid(p, r, t.tko, dt);
    if (T.rl && !p.plow) this.addPlow(p);
    // budíky a displej rádia – když v tom autě sedím, nebo stojím u něj
    const near = Game.camera.parent === p.root || Math.hypot(cu.cx - Player.x, cu.cz - Player.z) < 12;
    if (near && (r._dT = (r._dT || 0) - dt) <= 0) {
      r._dT = 1 / 12; const P = this.proxy(pl);
      CarModel.drawDash(P, p);
      if (T.ra) CarModel.drawRadio(p, this.radioInfo(T.ra), P.lit, false);
    }
    if (Array.isArray(T.tl)) this.engineFx(p, T.tl[3], T.tl[5], t.ex, dt, r);
  },
  partKey(d) { return d ? JSON.stringify(Object.assign({}, d, { cond: 0, charge: 0 })) : ''; },
  // objekt „jako auto“ z telemetrie kámoše → CarModel.drawDash nakreslí stejné budíky jako u něj
  proxy(pl) {
    const t = pl.target, T = pl.tel || {}, L = Array.isArray(T.tl) ? T.tl : [];
    const P = pl.r.prox || (pl.r.prox = { slots: {}, tires: [0, 1, 2, 3].map(() => ({ tier: 0, cond: 100 })) });
    P.vf = pl.r.cur.vf || 0; P.rpm = t.rpm || 0; P.gear = t.g | 0; P.auto = !!T.au; P.odo = L[7] || 0; P.boost = L[8] || 0; P.espec = T.ei ? { ind: T.ei } : null;
    P.tankCap = PARTS.tank.stat[T.tk | 0] || PARTS.tank.stat[0]; P.fuel = L[0] || 0; P.oil = L[1] || 0; P.coolant = L[2] || 0;
    P.engineTemp = L[3] === undefined ? 30 : L[3]; P.oilTemp = L[4] === undefined ? 30 : L[4]; P.body = L[5] === undefined ? 100 : L[5];
    P.handbrake = !!t.hb; P.lights = !!t.lt; P.running = !!T.ru;
    for (const k of BAY_SLOTS) { const c = T.sc && T.sc[k]; P.slots[k] = typeof c === 'number' ? { cond: c, tier: 0, charge: k === 'battery' ? L[6] || 0 : 100 } : null; }
    if (Array.isArray(T.tc)) T.tc.forEach((c, i) => { if (P.tires[i]) P.tires[i].cond = +c || 0; });
    P.lit = !!(P.slots.battery && P.slots.battery.charge > 0);
    return P;
  },
  // víko kufru: otevírá se kolem přední hrany
  lid(parts, st, open, dt) {
    const m = parts.trunkLid; if (!m) return;
    st._lid = U.lerp(st._lid || 0, open ? 1.15 : 0, Math.min(1, dt * 5));
    const a = st._lid; m.rotation.x = a; m.position.set(0, 0.94 + 0.45 * Math.sin(a), -1.22 - 0.45 * Math.cos(a));
  },
  // radlice na předku (vylepšení z dílny)
  addPlow(parts) {
    if (parts.plow) return;
    const g = new THREE.Group(), steel = U.mat(0x5a5c60), yel = U.mat(0xe0b020);
    const b = (w, h, d, x, y, z, m, rx, ry) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); o.castShadow = true; g.add(o); return o; };
    for (const sd of [-1, 1]) b(1.05, 0.5, 0.07, sd * 0.47, 0.52, 2.5 - 0.12, steel, -0.3, sd * -0.22);
    for (let i = -3; i <= 3; i++) b(0.12, 0.08, 0.075, i * 0.27, 0.68, 2.44 - Math.abs(i) * 0.06, yel, -0.3, 0);
    for (const sx of [-0.45, 0.45]) b(0.08, 0.08, 0.4, sx, 0.46, 2.27, steel);
    g.traverse(o => { o.userData.zone = 'bay'; });
    parts.root.add(g); parts.plow = g;
  },

  // ---------- sedadla (přiděluje hostitel) ----------
  seatOf(pl, t) {
    if (this.shared) {
      const s = t.se, c = Game.car;
      return Number.isInteger(s) && s >= 0 && s < 4 && c && !c.exploded ? { root: c.parts.root, i: s, steer: c.steer } : null;
    }
    if (t.rd >= 0) {
      const mine = t.rd === Net.slot, hp = mine ? null : Net.players[t.rd];
      const root = mine ? (Game.inCar && Game.car && !Game.car.exploded ? Game.car.parts.root : null) : (hp && hp.r && hp.target && hp.target.in && !hp.target.ex ? hp.r.parts.root : null);
      return root ? { root, i: 1, steer: mine ? Game.car.steer : hp.r.cur.st } : null;
    }
    if (t.in && !t.ex && pl.r) return { root: pl.r.parts.root, i: 0, steer: pl.r.cur.st };
    return null;
  },
  wantSeat() {
    if (Game.car.exploded) return;
    if (Player.held) Player.dropHeld();
    if (Net.isHost) this.hostSeat(Net.slot, 1); else Net.send({ t: 'kseat', on: 1 });
  },
  release() {
    if (this.mySeat() < 0) return;
    if (Net.isHost) this.hostSeat(Net.slot, 0);
    else { const s = Object.assign({}, this.seats); delete s[Net.slot]; this.seats = s; Net.send({ t: 'kseat', on: 0 }); }
  },
  hostSeat(slot, on) {
    const s = Object.assign({}, this.seats);
    if (!on) delete s[slot];
    else if (s[slot] === undefined) {
      if (Game.car.exploded) return;
      const used = new Set(Object.values(s)); let k = -1;
      for (let i = 0; i < 4; i++) if (!used.has(i)) { k = i; break; }
      if (k < 0) return;
      s[slot] = k;
    }
    Net.send({ t: 'kseats', s }); this.applySeats(s);
  },
  applySeats(s) {
    const old = this.mySeat(), n = {};
    for (const k in s) { const v = s[k]; if (Number.isInteger(v) && v >= 0 && v < 4 && Net.players[k]) n[+k] = v; }
    this.seats = n;
    const now = this.mySeat();
    if (old === now || old >= 0) return;
    if (now === 0) Game.enterCar(true);
    else if (now > 0) this.sitPax(now);
  },
  onLeft(slot) { if (Net.isHost && this.shared && this.seats[slot] !== undefined) this.hostSeat(slot, 0); },
  sitPax(seat) {
    if (Player.held) Player.dropHeld();
    this.pax = seat; Player.inCar = true; Player.lookYaw = 0; Player.lookPitch = 0;
    Game.car.parts.root.add(Game.camera); this.paxCam();
    Sfx.click && Sfx.click();
    Game.msg(seat >= 2 ? Ic('car') + ' Sedíš na korbě společného auta · E = vystoupit · střílet můžeš všemi zbraněmi' : Ic('car') + ' Sedíš jako spolujezdec · E = vystoupit · střílet můžeš z okna', 'good');
  },
  paxCam() { const S = COOP_SEATS[this.pax] || COOP_SEATS[1]; Game.camera.position.set(S[0], S[1] + 0.63, S[2]); Game.camera.rotation.set(Player.lookPitch, Math.PI + Player.lookYaw, 0); },
  paxUpdate() {
    const c = Game.car;
    if (c.exploded || !Player.alive) { const boom = c.exploded; this.paxOut(true); if (boom) Player.damage(35, 'Auto vybuchlo'); return; }
    Player.x = c.x; Player.z = c.z; Player.y = c.y; this.paxCam();
  },
  paxOut(force) {
    const c = Game.car;
    if (!force && c.speed > 4) return Game.msg('Řidič musí zpomalit, než vystoupíš', 'warn');
    const S = COOP_SEATS[this.pax] || COOP_SEATS[1]; this.pax = 0; Player.inCar = false;
    Game.scene.add(Game.camera);
    const lx = (S[0] > 0 ? 1 : -1) * 1.7, lz = S[2] < -1 ? S[2] - 1.1 : S[2];
    Player.x = c.x + Math.cos(c.yaw) * lx + Math.sin(c.yaw) * lz; Player.z = c.z - Math.sin(c.yaw) * lx + Math.cos(c.yaw) * lz;
    Player.y = World.groundAt(Player.x, Player.z); Player.vy = 0;
    Player.yaw = c.yaw + Math.PI + Player.lookYaw; Player.pitch = Player.lookPitch;
    this.release();
  },

  // ---------- úpravy společného auta: žádost → hostitel ověří a provede → rozešle stav ----------
  req(op, a, cb, internal) {
    if (!internal && this.busy && performance.now() - this.busy < 3000) { Game.msg(Ic('hourglass') + ' Čeká se na potvrzení od hostitele…', 'warn'); return; }
    const q = Object.assign({ t: 'kreq', op, rid: ++this.rid }, a);
    if (cb) this.cbs[q.rid] = cb;
    if (Net.isHost) { this.hostOp(Net.slot, q); return; }
    if (!internal) this.busy = performance.now();
    Net.send(q);
  },
  hostOp(slot, q) {
    let r;
    try { r = this.applyOp(q); } catch (e) { console.error(e); r = { ok: false, msg: 'Nepovedlo se' }; }
    if (r.ok) this.seq++;
    const o = { t: 'kst', seq: this.seq, by: slot, rid: q.rid, ok: r.ok ? 1 : 0, msg: r.msg || '', res: r.res || null, st: r.ok ? this.snap() : null };
    if (r.ok) Net.send(o);
    else if (slot !== Net.slot) { const c = Net.conns.find(x => x.slot === slot); if (c) Net.sendTo(c, o); }
    if (slot === Net.slot) this.onKst(o, true);
    else if (r.ok && Game.uiOpen) Game.renderPanel();
  },
  applyOp(q) {
    const c = Game.car, T = Game.trunk;
    const mk = (o) => o && typeof o.type === 'string' && ITEM_DEFS[o.type] ? Items.make(o.type, o.data && typeof o.data === 'object' ? o.data : {}) : null;
    const withRm = (rm, fn) => { const o = Odysea.repairMul, k = U.clamp(+rm || 1, 0.3, 4); Odysea.repairMul = () => k; try { return fn(); } finally { Odysea.repairMul = o; } };
    if (c.exploded && q.op !== 'ttake' && q.op !== 'tstore') return { ok: false, msg: 'Auto je na kusy' };
    switch (q.op) {
      case 'hood': c.hoodOpen = !c.hoodOpen; return { ok: true };
      case 'use': {
        const it = mk(q.it); if (!it) return { ok: false, msg: 'Neznámá věc' };
        const res = withRm(q.rm, () => c.useItem(it, typeof q.zone === 'string' ? q.zone : null));
        return { ok: res.ok, msg: res.msg, res: { consumed: res.consumed ? 1 : 0, left: it.data ? it.data.amount : undefined, drop: res.drop || null } };
      }
      case 'remove': {
        if (!BAY_SLOTS.includes(q.slot)) return { ok: false };
        const res = c.removePart(q.slot);
        return { ok: res.ok, msg: res.msg || (res.ok ? '' : 'Tenhle díl už vyndal někdo jiný'), res: { item: res.item } };
      }
      case 'fix': {
        const i = q.i | 0, t = c.tires[i], cond = U.clamp(+q.cond || 0, 0, 80); if (!t) return { ok: false };
        if (t.cond >= cond) return { ok: false, msg: 'Tohle kolo je v pořádku' };
        if (c.speed > 0.5) return { ok: false, msg: 'Auto musí stát' };
        t.cond = cond; return { ok: true, msg: `${String(q.why || 'Opraveno')}: kolo ${TIRE_NAMES[i]} zase drží (${cond} %)` };
      }
      case 'tstore': {
        const it = mk(q.it); if (!it) return { ok: false };
        if (T.length >= Game.trunkCap()) return { ok: false, msg: 'Kufr je plný' };
        it.uid = this.uid++; T.push(it);
        return { ok: true, msg: `Do kufru: ${Items.name(it)} (${T.length}/${Game.trunkCap()})` };
      }
      case 'ttake': {
        const i = T.findIndex(x => x.uid === q.u); if (i < 0) return { ok: false, msg: 'Tuhle věc z kufru už vzal někdo jiný' };
        const it = T.splice(i, 1)[0]; return { ok: true, res: { type: it.type, data: it.data } };
      }
      case 'tuse': {
        const it = T.find(x => x.uid === q.u); if (!it) return { ok: false, msg: 'Tuhle věc z kufru už vzal někdo jiný' };
        if (it.type === 'tirekit') {
          const i = Odysea.worstTire(c), t = c.tires[i];
          if (t.cond >= 70) return { ok: false, msg: 'Kola jsou v pořádku' };
          if (c.speed > 0.5) return { ok: false, msg: 'Auto musí stát' };
          t.cond = 70; T.splice(T.indexOf(it), 1); return { ok: true, msg: `Zalepeno: kolo ${TIRE_NAMES[i]} zase drží (70 %)` };
        }
        const res = withRm(q.rm, () => c.useItem(it, null));
        if (res.ok && res.consumed) T.splice(T.indexOf(it), 1);
        if (res.ok && res.drop) { const d = Items.make(res.drop[0], res.drop[1]); d.uid = this.uid++; T.push(d); }
        return { ok: res.ok, msg: res.msg };
      }
    }
    return { ok: false };
  },
  // celý stav společného auta (posílá se jen po změně a při připojení hráče)
  snap() {
    const c = Game.car, sl = {};
    for (const k of BAY_SLOTS) sl[k] = c.slots[k] ? Object.assign({}, c.slots[k]) : 0;
    Game.trunk.forEach(it => { if (!it.uid) it.uid = this.uid++; });
    return { sl, ti: c.tires.map(t => [t.tier, this.r1(t.cond)]), cs: Object.keys(c.cosm).filter(k => c.cosm[k]).map(k => [k, c.cosm[k].kind, c.cosm[k].data]),
      pa: c.paint, tk: c.tankTier, ho: c.hoodOpen ? 1 : 0, wr: c.wrecked ? 1 : 0, fl: [c.fuel, c.oil, c.coolant, c.body].map(v => this.r2(v)),
      tr: Game.trunk.map(it => [it.uid, it.type, it.data]) };
  },
  applySnap(st) {
    const c = Game.car; if (!c || !st) return;
    if (st.sl && typeof st.sl === 'object') for (const k of BAY_SLOTS) {
      const d = st.sl[k] && typeof st.sl[k] === 'object' && Number.isInteger(st.sl[k].tier) && TIERS[st.sl[k].tier] ? st.sl[k] : null, cur = c.slots[k];
      if (this.partKey(d) !== this.partKey(cur)) { try { c.setPart(k, d); } catch (e) { c.setPart(k, null); } }
      else if (d && cur) Object.assign(cur, d);
    }
    if (Array.isArray(st.ti)) st.ti.forEach((q, i) => {
      const t = c.tires[i]; if (!t || !Array.isArray(q) || !TIERS[q[0]]) return;
      if (t.tier !== q[0]) c.setTire(i, { tier: q[0], cond: +q[1] || 0 }); else t.cond = +q[1] || 0;
    });
    if (Array.isArray(st.cs)) {
      const want = {};
      for (const q of st.cs) if (Array.isArray(q) && COSM[q[1]] && COSM[q[1]].slot === q[0]) want[q[0]] = [q[1], q[2] && typeof q[2] === 'object' ? q[2] : {}];
      for (const s of Object.keys(Object.assign({}, c.cosm, want))) {
        const cur = c.cosm[s], w = want[s], a = cur ? JSON.stringify([cur.kind, cur.data]) : '', b = w ? JSON.stringify(w) : '';
        if (a !== b) c.setCosm(s, w ? w[0] : null, w ? w[1] : null);
      }
    }
    if (typeof st.pa === 'number' && st.pa !== c.paint) c.setPaint(st.pa);
    if (Number.isInteger(st.tk) && PARTS.tank.stat[st.tk] !== undefined) c.tankTier = st.tk;
    c.hoodOpen = !!st.ho; c.wrecked = !!st.wr;
    if (Array.isArray(st.fl)) { const f = st.fl.map(Number); if (f.every(Number.isFinite)) [c.fuel, c.oil, c.coolant, c.body] = f; }
    if (Array.isArray(st.tr)) Game.trunk = st.tr.filter(x => Array.isArray(x) && typeof x[1] === 'string' && ITEM_DEFS[x[1]]).map(([u, type, data]) => { const it = Items.make(type, data && typeof data === 'object' ? data : {}); it.uid = u; return it; });
  },
  onKst(d, local) {
    if (!local && d.st) this.applySnap(d.st);
    if (d.by === Net.slot) {
      this.busy = 0;
      const cb = this.cbs[d.rid]; delete this.cbs[d.rid];
      if (cb) cb(!!d.ok, String(d.msg || ''), d.res && typeof d.res === 'object' ? d.res : {});
      else if (!d.ok && d.msg) Game.msg(d.msg, 'warn');
    }
    if (Game.uiOpen) Game.renderPanel();
  },
  onJoin(c) {
    if (!this.shared) return;
    Net.sendTo(c, { t: 'kseats', s: Object.assign({}, this.seats) });
    Net.sendTo(c, { t: 'kst', seq: this.seq, by: -1, st: this.snap() });
  },

  // ---------- akce hráče na společném autě ----------
  useHeld(zone) {
    const it = Player.held; if (!it) return;
    this.req('use', { it: { type: it.type, data: it.data }, zone, rm: Odysea.repairMul() }, (ok, msg, res) => {
      Game.msg(msg || (ok ? 'Hotovo' : 'Nejde to'), ok ? 'good' : 'warn'); if (!ok) return;
      Sfx.install(); if (PARTS[it.type] && it.data && it.data.tier >= 2) Career.ev('part');
      if (Player.held === it) { if (res.consumed) Player.consumeHeld(); else if (typeof res.left === 'number' && it.data) it.data.amount = res.left; }
      if (Array.isArray(res.drop) && ITEM_DEFS[res.drop[0]]) { const d = Game.dropAtFeet(res.drop[0], res.drop[1] || {}); Game.msg(`Starý díl leží u tebe: ${Items.label(d)}`); }
    });
  },
  removePart(slot) {
    this.req('remove', { slot }, (ok, msg, res) => {
      if (!ok) { if (msg) Game.msg(msg, 'warn'); return; }
      const q = Array.isArray(res.item) ? res.item : []; if (!ITEM_DEFS[q[0]]) return;
      if (Player.held) Player.dropHeld();
      const it = Game.dropAtFeet(q[0], q[1] || {}); Player.hold(it); Sfx.ratchet();
    });
  },
  fixTire(i, cond, why) {
    const held = Player.held, kit = why === 'Zalepeno' && held && held.type === 'tirekit' ? held : null;
    this.req('fix', { i, cond, why }, (ok, msg) => {
      Game.msg(msg, ok ? 'good' : 'warn'); if (!ok) return;
      Sfx.ratchet && Sfx.ratchet(); if (kit && Player.held === kit) Player.consumeHeld();
    });
  },
  store(it) {
    this.req('tstore', { it: { type: it.type, data: it.data } }, (ok, msg) => {
      Game.msg(msg || 'Nejde to', ok ? 'good' : 'warn');
      if (ok && Player.held === it) { Player.consumeHeld(); Sfx.click(); }
    });
  },
  storeGift(it) {
    this.req('tstore', { it: { type: it.type, data: it.data } }, (ok) => { if (!ok) { const [x, z] = Game.feet(); Items.putDown(it, x, World.groundAt(x, z), z); Game.msg('Kufr je plný – věc leží u tebe', 'warn'); } }, true);
  },
  panelAct(act, i) {
    const it = Game.trunk[i], held = Player.held;
    if (act === 'store') { if (held) this.store(held); return true; }
    if (!['take', 'scrap', 'sellTrunk'].includes(act)) return false;
    if (!it || (act === 'take' && held)) return true;
    this.req('ttake', { u: it.uid }, (ok, msg, res) => {
      if (!ok) { Game.msg(msg || 'Nejde to', 'warn'); return; }
      if (!ITEM_DEFS[res.type]) return;
      const got = Items.make(res.type, res.data && typeof res.data === 'object' ? res.data : {});
      if (act === 'take') { if (Player.held) this.storeGift(got); else { Player.hold(got); Sfx.pickup(); } }
      else if (act === 'scrap') { Game.scrap += Game.scrapVal(got); Sfx.coin(); }
      else { Game.scrap += Game.sellVal(got); Sfx.coin(); }
      if (Game.uiOpen) Game.renderPanel();
    });
    return true;
  },
  trunkUse(it) {
    const own = { medkit: 1, energy: 1, food: 1, headlamp: 1, map: 1 };
    if (own[it.type]) {
      // osobní věci: z kufru je vydá hostitel, použije je hráč (předem zkontrolovat, ať se nevezmou zbytečně)
      if (it.type === 'medkit' && Player.health >= Player.maxHealth) return Game.msg('Jsi zdravý', 'warn');
      if (it.type === 'food' && Player.health >= Player.maxHealth) return Game.msg('Nemáš hlad', 'warn');
      if (it.type === 'headlamp' && Odysea.lamp) return Game.msg('Čelovku už máš', 'warn');
      return this.req('ttake', { u: it.uid }, (ok, msg) => {
        if (!ok) return Game.msg(msg, 'warn');
        if (it.type === 'medkit') { Player.health = Math.min(Player.maxHealth, Player.health + Odysea.healAmt()); Game.msg(`Ošetřeno (+${Odysea.healAmt()} zdraví)`, 'good'); }
        else if (it.type === 'energy') Odysea.useEnergy();
        else if (it.type === 'food') Odysea.eatFood();
        else if (it.type === 'headlamp') Odysea.equipLamp();
        else if (!Odysea.useMap()) this.storeGift(it);
        Sfx.install();
      });
    }
    this.req('tuse', { u: it.uid, rm: Odysea.repairMul() }, (ok, msg) => { Game.msg(msg || 'Nejde to', ok ? 'good' : 'warn'); if (ok) Sfx.install(); });
  },

  // ---------- zprávy ----------
  onNet(d) {
    switch (d.t) {
      case 'kreq': if (Net.isHost && this.shared) this.hostOp(d.from, d); break;
      case 'kseat': if (Net.isHost && this.shared) this.hostSeat(d.from, !!d.on); break;
      case 'kseats': if (d.from === 0 && d.s && typeof d.s === 'object') this.applySeats(d.s); break;
      case 'kst': if (d.from === 0) { if (typeof d.seq === 'number') this.seq = d.seq; this.onKst(d, false); } break;
      case 'bnd': if (d.from === 0 && !Net.isHost) this.onBnd(d); break;
      case 'bdie': if (d.from === 0 && !Net.isHost) this.onBdie(d); break;
      case 'bhit': if (Net.isHost) { const b = this.bFind(d.id); if (b && d.dmg > 0) { Hazards.hurtBandit(b, Math.min(+d.dmg || 0, 150), d.from); } } break;
      case 'bram': if (Net.isHost) { const b = this.bFind(d.id); if (b) { b.cd = 2.5; b.sp *= 0.6; if (d.dmg > 0) Hazards.hurtBandit(b, Math.min(+d.dmg || 0, 120), d.from); } } break;
      case 'bspawn': if (Net.isHost) Explore.banditsAt(+d.x || 0, +d.z || 0, U.clamp(d.n | 0, 1, 3), +d.ry || 0); break;
      // kojoti (řídí hostitel)
      case 'ynd': if (d.from === 0 && !Net.isHost) this.onYnd(d); break;
      case 'yspawn': if (d.from === 0 && !Net.isHost) Hazards.coyoteAlert(+d.x || 0, +d.z || 0, !!d.n, Player); break;
      case 'ybite': if (d.from === 0 && d.to === Net.slot && Player.alive && !Game.inCar) { Player.damage(9, 'Roztrhali tě kojoti'); Sfx.bite(); } break;
      case 'ydie': if (d.from === 0 && d.by === Net.slot) { Game.msg('Kojot je mrtvý', 'good'); Career.ev('coyote'); } break;
      case 'yhit': if (Net.isHost) { const c = Hazards.coyotes.find(q => q.id === d.id && !q.dead); if (c) Hazards.hurtCoyote(c, U.clamp(+d.dmg || 0, 0, 10), U.clamp(+d.nx || 0, -1, 1), U.clamp(+d.nz || 0, -1, 1), U.clamp(+d.k || 0, 0, 2), d.from); } break;
    }
  },

  // ---------- bandité v koopu: řídí je hostitel ----------
  banditsRemote() { return Net.active && typeof Odysea !== 'undefined' && Odysea.coop && !Net.isHost; },
  // spawn: kdokoli z týmu jede autem rychleji než 8 m/s
  spawnRef(car, inCar) {
    if (car && !car.exploded && car.speed > 8 && (inCar || (this.shared && this.driver() >= 0))) return { x: car.x, z: car.z, sp: car.speed };
    if (Net.active && Odysea.coop && !this.shared) for (const p of Net.others()) { const t = p.target; if (t && t.in && !t.ex && Math.abs(t.vf || 0) > 8) return { x: t.cx, z: t.cz, sp: Math.abs(t.vf) }; }
    return null;
  },
  // cíl bandity: nejbližší živý hráč (sedí-li v autě, tak to auto)
  banditTarget(b, player, car, inCar) {
    const L = [], carT = (c) => ({ x: c.x, z: c.z, vx: c.vx, vz: c.vz, sp: c.speed, car: 1 });
    if (player.alive) L.push(inCar ? carT(car) : { x: player.x, z: player.z, vx: 0, vz: 0, sp: 0 });
    if (Net.active && Odysea.coop) for (const p of Net.others()) {
      const t = p.target, cu = p.r && p.r.cur; if (!t || t.dd || t.dn) continue;
      if (this.shared && t.se >= 0) { if (!car.exploded) L.push(carT(car)); continue; }
      if (t.rd >= 0) continue;   // sedí u kámoše v autě → cílem je to auto
      if (t.in && !t.ex) { const vf = t.vf || 0, y = cu ? cu.cyaw : t.cyaw || 0; L.push({ x: cu ? cu.cx : t.cx, z: cu ? cu.cz : t.cz, vx: Math.sin(y) * vf, vz: Math.cos(y) * vf, sp: Math.abs(vf), car: 1 }); }
      else L.push({ x: cu ? cu.px : t.px, z: cu ? cu.pz : t.pz, vx: 0, vz: 0, sp: 0 });
    }
    let best = null, bd = 1e9;
    for (const q of L) { const d = Math.hypot(q.x - b.x, q.z - b.z); if (d < bd) { bd = d; best = q; } }
    return best;
  },
  bFind(id) { return Hazards.bandits.find(b => b.id === id && !b.mirror); },
  banditDied(b, sh) { if (Net.active && Odysea.coop && Net.isHost && b.id) Net.send({ t: 'bdie', id: b.id, x: this.r1(b.x), z: this.r1(b.z), sh, why: 'kill' }); },
  banditGone(b, why) { if (Net.active && Odysea.coop && Net.isHost && b.id) Net.send({ t: 'bdie', id: b.id, why }); },
  // hráč: kopie banditů podle hostitele (plynule mezi zprávami)
  onBnd(d) {
    const seen = {};
    for (const a of (Array.isArray(d.b) ? d.b : [])) {
      if (!Array.isArray(a)) continue;
      const [id, x, z, yaw, sp, hp, max] = a.map(Number); if (!Number.isFinite(id)) continue;
      seen[id] = 1;
      let m = this.mir[id];
      if (!m) {
        m = this.mir[id] = { id, mirror: true, mesh: Hazards.makeBandit(), x, z, yaw, sp, hp, max, cd: 0, tx: x, tz: z, tyaw: yaw };
        this.scene.add(m.mesh);
        if (performance.now() - (this._bMsgT || 0) > 8000) { this._bMsgT = performance.now(); Game.msg('Za vámi jsou bandité! Ujeďte, střílejte z oken, nebo je rozbijte beraněním!', 'bad'); Sfx.horn(); }
      }
      m.tx = x; m.tz = z; m.tyaw = yaw; m.sp = sp; m.hp = hp; m.max = max || hp; m.age = 0;
      Hazards.banditBar(m);
    }
    for (const id in this.mir) if (!seen[id]) this.dropMirror(id);
    Hazards.bandits = Object.values(this.mir);
  },
  onBdie(d) {
    const had = !!this.mir[d.id]; this.dropMirror(d.id);
    if (d.why === 'kill') {
      const sh = Array.isArray(d.sh) ? d.sh.filter(q => Array.isArray(q)) : [], mine = sh.find(q => q[0] === Net.slot);
      Hazards.banditReward(+d.x || 0, +d.z || 0, mine ? +mine[1] || 0 : 0, sh.length);
    } else if (had) Game.msg(d.why === 'wreck' ? 'Bandité se rozsekali o překážku!' : 'Bandité to vzdali', 'good');
  },
  dropMirror(id) { const m = this.mir[id]; if (!m) return; this.scene.remove(m.mesh); delete this.mir[id]; Hazards.bandits = Object.values(this.mir); },
  mirrorBandits(dt, player, car, inCar) {
    for (const id of Object.keys(this.mir)) {
      const m = this.mir[id]; m.cd -= dt; m.age = (m.age || 0) + dt;
      if (m.age > 2.5) { this.dropMirror(id); continue; }   // od hostitele nic nepřišlo → pryč
      m.tx += Math.sin(m.tyaw) * m.sp * dt; m.tz += Math.cos(m.tyaw) * m.sp * dt;
      const k = Math.min(1, dt * 10); m.x += (m.tx - m.x) * k; m.z += (m.tz - m.z) * k; m.yaw += U.wrapAngle(m.tyaw - m.yaw) * k;
      // auto, které simuluju já, se o banditu tluče u mě; ránu z beranění rozhodne hostitel
      if (!car.exploded && this.isSim()) { const ram = Hazards.carVsBandit(m, car); if (m._hit) { m._hit = false; Net.send({ t: 'bram', id: m.id, dmg: this.r1(ram) }); } }
      if (!inCar && player.alive && Math.hypot(player.x - m.x, player.z - m.z) < 1.8 && m.sp > 4 && m.cd <= 0) { player.damage(m.sp * 4, 'Přejeli tě bandité'); m.cd = 2; }
      m.mesh.position.set(m.x, World.height(m.x, m.z), m.z); m.mesh.rotation.y = m.yaw;
    }
  },
  // hráč: kopie kojotů podle hostitele
  onYnd(d) {
    const seen = {}, Y = this.ymir || (this.ymir = {});
    for (const a of (Array.isArray(d.y) ? d.y : [])) {
      if (!Array.isArray(a)) continue;
      const [id, x, z, yaw, sp, dead, atk] = a.map(Number); if (!Number.isFinite(id)) continue;
      seen[id] = 1;
      let c = Y[id];
      if (!c) { c = Y[id] = { id, mirror: true, mesh: Hazards.makeCoyote(), x, z, yaw, sp, tx: x, tz: z, tyaw: yaw, hp: 3, stun: 0, dead: 0, atk: 0, phase: Math.random() * 6 }; this.scene.add(c.mesh); }
      c.tx = x; c.tz = z; c.tyaw = yaw; c.sp = sp; c.age = 0;
      if (dead && !c.dead) c.dead = 0.01;
      if (atk && !(c.atk > 0)) { c.atk = 0.35; if (Math.hypot(Player.x - x, Player.z - z) < 30) Sfx.bite(); }
    }
    for (const id in Y) if (!seen[id]) { this.scene.remove(Y[id].mesh); delete Y[id]; }
    Hazards.coyotes = Object.values(Y);
  },
  mirrorCoyotes(dt) {
    const Y = this.ymir || {};
    for (const id of Object.keys(Y)) {
      const c = Y[id]; c.age = (c.age || 0) + dt;
      if (c.age > 2.5) { this.scene.remove(c.mesh); delete Y[id]; continue; }
      if (c.dead > 0) { c.dead += dt; c.mesh.rotation.z = Math.min(Math.PI / 2, c.dead * 4); continue; }
      c.tx += Math.sin(c.tyaw) * c.sp * dt; c.tz += Math.cos(c.tyaw) * c.sp * dt;
      const k = Math.min(1, dt * 10); c.x += (c.tx - c.x) * k; c.z += (c.tz - c.z) * k; c.yaw += U.wrapAngle(c.tyaw - c.yaw) * k;
      c.stun = Math.max(0, c.stun - dt);
      Hazards.coyoteAnim(c, dt);
    }
    Hazards.coyotes = Object.values(Y);
  },
  banditHit(m, dmg) { if (dmg > 0) Net.send({ t: 'bhit', id: m.id, dmg: this.r2(dmg) }); },

  // ---------- efekty: kouř a oheň z motoru, zásah, výbuch ----------
  tex() {
    if (this._tex) return this._tex;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64;
    const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (this._tex = new THREE.CanvasTexture(cv));
  },
  puff(pos, kind, dark) {
    if (!this.scene || this.fx.length > 220) return;
    const add = kind !== 'smoke', col = kind === 'fire' ? 0xff7a1a : kind === 'spark' ? 0xffe08a : new THREE.Color().setScalar(0.62 - (dark || 0) * 0.45);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex(), color: col, transparent: true, depthWrite: false, opacity: kind === 'smoke' ? 0.55 : 0.95, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.position.copy(pos); const sz = kind === 'spark' ? 0.7 : kind === 'fire' ? 0.55 : 0.6; s.scale.setScalar(sz); this.scene.add(s);
    this.fx.push({ s, kind, t: 0, sz, life: kind === 'fire' ? 0.55 : kind === 'spark' ? 0.12 : 1.7, op: s.material.opacity,
      vx: (Math.random() - 0.5) * 0.5, vy: kind === 'fire' ? 1.8 : kind === 'spark' ? 0 : 1.0 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.5 });
  },
  fxUpdate(dt) {
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i]; f.t += dt; const k = f.t / f.life;
      if (k >= 1) { this.scene.remove(f.s); f.s.material.dispose(); this.fx.splice(i, 1); continue; }
      f.s.position.x += f.vx * dt; f.s.position.y += f.vy * dt; f.s.position.z += f.vz * dt;
      f.s.scale.setScalar(f.sz * (f.kind === 'smoke' ? 1 + k * 2.6 : f.kind === 'fire' ? 1 - k * 0.5 : 1 + k));
      f.s.material.opacity = f.op * (1 - k);
    }
  },
  // přehřátý / rozbitý motor kouří, skoro zničené auto hoří
  engineFx(parts, temp, body, ex, dt, st) {
    if (ex || !parts.root.visible) return;
    const fire = body < 12 || temp > 135, smoke = fire || temp > 112 || body < 30;
    if (!smoke) return;
    st._fxT = (st._fxT || 0) - dt; if (st._fxT > 0) return;
    st._fxT = fire ? 0.045 : 0.08 + Math.max(0, Math.min(body, 30) - 12) / 300;
    const v = new THREE.Vector3((Math.random() - 0.5) * 0.7, 1.02, 1.25 + Math.random() * 0.6); parts.root.localToWorld(v);
    this.puff(v, fire && Math.random() < 0.55 ? 'fire' : 'smoke', U.clamp((30 - body) / 30, 0, 1));
  },
  hitFx(p, kill) {
    if (!p) return;
    this.puff(p, 'spark'); this.puff(p, 'smoke', 0.3);
    const hm = document.getElementById('hitMark'); if (!hm) return;
    hm.className = kill ? 'kill' : ''; hm.style.display = 'block'; clearTimeout(this._hmT);
    this._hmT = setTimeout(() => { hm.style.display = 'none'; }, kill ? 420 : 170);
  },
  boomFx(x, y, z) {
    const v = new THREE.Vector3();
    for (let i = 0; i < 14; i++) { v.set(x + (Math.random() - 0.5) * 2.4, y + 0.6 + Math.random(), z + (Math.random() - 0.5) * 2.4); this.puff(v, i % 3 ? 'smoke' : 'fire', 0.8); }
  },

  // ---------- každý snímek ----------
  update(dt) {
    const c = Game.car; if (!c) return;
    if (Weapons.fired !== this._wf) { if (this._wf !== undefined) this.gunT = 3; this._wf = Weapons.fired; }   // řidič po výstřelu chvíli drží zbraň
    this.gunT = Math.max(0, this.gunT - dt);
    this.fxUpdate(dt);
    this.engineFx(c.parts, c.engineTemp, c.body, c.exploded, dt, this._lfx);
    const coop = Net.active && Odysea.coop;
    const tk = (Game.uiOpen && Game.panelMode === 'trunk') || (coop && this.shared && Net.others().some(p => p.target && p.target.tko));
    this.lid(c.parts, this._lfx, tk, dt);
    if (!coop) return;
    if (this.busy && performance.now() - this.busy > 3000) { this.busy = 0; Game.msg('Hostitel neodpověděl – zkus to znovu', 'warn'); }
    if (this.shared) {
      // vlastní věci z kufru na začátku (Výbava na cestu) patří do společného kufru
      if (!this._giftDone) { this._giftDone = true; if (!Net.isHost) Game.trunk.splice(0).forEach(it => this.storeGift(it)); }
      if (this.mySeat() >= 0 && !Player.alive) { if (this.pax) this.paxOut(true); else if (Game.inCar) Game.exitCar(); else this.release(); }
      if (Net.isHost) {
        if (this.snapT > 0 && (this.snapT -= dt) <= 0) { this.seq++; Net.send({ t: 'kst', seq: this.seq, by: -1, st: this.snap() }); }
        // vybouchlé společné auto se po chvíli slepí (jinak by výprava skončila)
        if (c.exploded && this.isSim()) { this.exT += dt; if (this.exT > 10) { this.exT = 0; c.reassemble(); const bx = c.x + Math.cos(c.yaw) * 2.6, bz = c.z - Math.sin(c.yaw) * 2.6; Items.spawn('repairkit', bx, World.groundAt(bx, bz), bz); Net.send({ t: 'kst', seq: ++this.seq, by: -1, st: this.snap() }); Game.msg('Společné auto je slepené dohromady – je na tom bledě', 'warn'); } } else this.exT = 0;
      }
      // displej rádia ukazuje rádio toho, kdo řídí
      if (!this.isSim() && (this._radT = (this._radT || 0) - dt) <= 0) {
        this._radT = 0.1;
        const p = Net.players[this.simSlot()], T = p && p.tel;
        if (T && T.ra && (this.pax || Math.hypot(c.x - Player.x, c.z - Player.z) < 12)) CarModel.drawRadio(c.parts, this.radioInfo(T.ra), !!(c.slots.battery && c.slots.battery.charge > 0), false);
      }
    }
    // znovupřipojený hráč se objeví u hostitele
    if (this.late && !this._lateDone) {
      const h = Net.players[0];
      if (h && h.target) {
        this._lateDone = true; const q = Odysea.matePos(h);
        Player.x = q.x + 3; Player.z = q.z + 3; Player.y = World.groundAt(Player.x, Player.z); Player.vy = 0;
        Game.msg(Ic('handshake') + ' Připojil ses k rozjeté výpravě – jsi u hostitele', 'good');
      }
    }
    // hostitel: polohy banditů všem (10× za s, jen dokud nějací jsou)
    if (Net.isHost && Net.others().length && (this.bT = (this.bT || 0) - dt) <= 0) {
      this.bT = 0.1;
      const list = Hazards.bandits.map(b => { if (!b.id) b.id = this.bid++; return [b.id, this.r1(b.x), this.r1(b.z), this.r2(b.yaw), this.r1(b.sp), this.r1(b.hp), this.r1(b.max || b.hp)]; });
      if (list.length || this._bLast) Net.send({ t: 'bnd', b: list });
      this._bLast = list.length;
      const yl = Hazards.coyotes.map(c => [c.id, this.r1(c.x), this.r1(c.z), this.r2(c.yaw), this.r1(c.sp || 0), c.dead > 0 ? 1 : 0, c.atk > 0.2 ? 1 : 0]);
      if (yl.length || this._yLast) Net.send({ t: 'ynd', y: yl });
      this._yLast = yl.length;
    }
  },
};
window.Coop = Coop;
