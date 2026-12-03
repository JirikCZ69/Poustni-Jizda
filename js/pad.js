// pad.js – volant s pedály a gamepad (Gamepad API)
// • analogové řízení / plyn / brzda (volant = přímé natočení kol, gamepad = páčka)
// • průvodce kalibrací (osa volantu, plyn, brzda, pádla a tlačítka) – funguje pro každý volant (Logitech, Thrustmaster, Fanatec, Moza…)
// • tlačítka → akce hry (posílají se jako stisk klávesy z Nastavení, takže fungují ve všech režimech)
// • vibrace při nárazu (gamepady, které to umí)
// • volant: úhel 1:1 ve stupních (rozsah v ovladači → otočení na plný rejd), bez mrtvé zóny a bez zpoždění (čte se přímo v herním snímku)
// • force feedback přes WebHID pro Logitech G29 / G27 / G25 / DFGT / G923 PS (centrovací pružina podle rychlosti, lehčí volant ve smyku, drncání povrchu, rány)
const PAD_LOGI_FFB = [0xc24f, 0xc29b, 0xc299, 0xc29a, 0xc266, 0xc267];   // „klasický“ protokol Logitech (G920 / G923 Xbox mluví HID++ a ten tu není)
const PAD_WHEEL_RE = /wheel|g29|g920|g923|g27|g25|driving force|thrustmaster|t300|t150|t248|t128|t500|tmx|t-gt|fanatec|moza|simagic|simucube|steering|racing|ferrari|volant/i;
// standardní gamepad (Xbox / PlayStation): A, B, X, Y, LB, RB, LT, RT, Back, Start, LS, RS, ↑, ↓, ←, →
const PAD_STD_BTN = { 0: 'interact', 1: 'handbrake', 2: 'reload', 3: 'engine', 4: 'shiftDown', 5: 'shiftUp', 8: 'camera', 9: '#pause', 10: 'run', 11: 'horn', 12: 'lights', 13: 'drop', 14: 'radioNext', 15: 'radio' };
const PAD_WHEEL_BTN = { 4: 'shiftUp', 5: 'shiftDown', 0: 'interact', 1: 'handbrake', 2: 'engine', 3: 'lights', 9: '#pause' };
const PAD_EXTRA = [['#pause', 'Pauza / menu']];
const PAD_CAL_STEPS = [
  { id: 'center', txt: 'Dej volant <b>rovně</b> a pusť všechny pedály.<br>Pak klikni na <b>Další</b>.', manual: true },
  { id: 'steer', txt: 'Otoč volantem kousek <b>doprava</b> (stačí čtvrt otáčky) a <b>drž</b>.<br><span>Rejd se pak nastavuje ve stupních níž v Nastavení – volant ve hře se točí přesně jako ten tvůj.<br>Gamepad: dej levou páčku úplně doprava.</span>' },
  { id: 'thr', txt: 'Sešlápni <b>plyn</b> úplně dolů a drž…<br><span>Gamepad: zmáčkni pravou spoušť (RT/R2).</span>', rel: 'Teď plyn <b>pusť</b>…' },
  { id: 'brk', txt: 'Sešlápni <b>brzdu</b> úplně dolů a drž…<br><span>Gamepad: levá spoušť (LT/L2).</span>', rel: 'Teď brzdu <b>pusť</b>…' },
  { id: 'b:shiftUp', txt: 'Zmáčkni pádlo / tlačítko pro <b>řazení nahoru</b>' },
  { id: 'b:shiftDown', txt: 'Zmáčkni pádlo / tlačítko pro <b>řazení dolů</b>' },
  { id: 'b:handbrake', txt: 'Zmáčkni tlačítko pro <b>ruční brzdu</b> (taky skok a start v dragu)' },
  { id: 'b:interact', txt: 'Zmáčkni tlačítko pro <b>nastoupit / vzít / použít</b>' },
  { id: 'b:engine', txt: 'Zmáčkni tlačítko pro <b>nastartování motoru</b>' },
  { id: 'b:#pause', txt: 'Zmáčkni tlačítko pro <b>pauzu / menu</b>' },
];

const Pad = {
  gp: null, id: '', kind: '', a: { steer: 0, sx: 0, deg: 0, thr: 0, brk: 0, mx: 0, my: 0, rx: 0, ry: 0 }, _lt: 0,
  ffb: { dev: null, ok: false, busy: false, q: [], kk: 0, len: 7, rid: 0, k: -1, cf: 0x80, t: 0, ph: 1, kick: 0, kt: 0, feel: null, ft: 0, name: '' }, heldA: {}, prev: [], cal: null, wait: null, lastBtn: -1, synth: false, _t: 0,

  init() {
    addEventListener('gamepadconnected', (e) => {
      const kind = PAD_WHEEL_RE.test(e.gamepad.id) ? 'volant' : 'gamepad';
      this.note(`${Ic('gamepad')} Připojen ${kind}: ${this.short(e.gamepad.id)}${kind === 'volant' && !this.cfgFor(e.gamepad).cal ? ' – zkalibruj ho v Nastavení (průvodce)' : ''}`, 'good');
    });
    addEventListener('gamepaddisconnected', () => { this.release(); this.note(Ic('gamepad') + ' Ovladač odpojen', 'bad'); });
    const loop = () => { this.tick(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    this.ffbAuto();
    addEventListener('pagehide', () => this.ffbClose(false));
  },
  // čtení ovladače: vlastní smyčka + těsně před použitím v herním snímku (o snímek menší zpoždění řízení)
  tick() {
    const t = performance.now(); if (t - this._lt < 2) return;
    const dt = Math.min(0.1, this._lt ? (t - this._lt) / 1000 : 0.016); this._lt = t;
    try { this.poll(dt); this.ffbUpdate(dt); } catch (e) { /* ovladač nesmí shodit hru */ }
  },
  note(t, c) { if (typeof Game !== 'undefined' && Game.msg) Game.msg(t, c); },
  short(id) { return String(id || '').replace(/\s*\(.*?Vendor.*?\)/i, '').replace(/[<>&"]/g, '').slice(0, 48); },

  // ---------- konfigurace (uložená zvlášť pro každé zařízení) ----------
  defaults(gp) {
    const wheel = PAD_WHEEL_RE.test(gp.id) || gp.mapping !== 'standard' && gp.axes.length >= 3 && gp.buttons.length >= 10 && !/xbox|playstation|dualshock|dualsense|gamepad|controller/i.test(gp.id);
    if (wheel) return { kind: 'wheel', v: 2, cal: false, steer: { i: 0, c: 0, r: 1 }, thr: null, brk: null, btn: Object.assign({}, PAD_WHEEL_BTN), hw: 900, rot: 540, sens: 1, lin: 1, dz: 0, ss: 0, pg: 1, bg: 1, ffb: 0.6, rumble: true };
    return { kind: 'pad', cal: true, steer: { i: 0, c: 0, r: 1 }, thr: { t: 'b', i: 7, rest: 0, full: 1 }, brk: { t: 'b', i: 6, rest: 0, full: 1 }, btn: Object.assign({}, PAD_STD_BTN), sens: 1, lin: 1.6, dz: 0.12, ss: 1, rumble: true };
  },
  key(gp) { return String(gp.id).slice(0, 100); },
  cfgFor(gp) {
    const all = Settings.s.pads || (Settings.s.pads = {}), k = this.key(gp);
    if (!all[k] || typeof all[k] !== 'object') all[k] = this.defaults(gp);
    const c = all[k];
    if (c.kind === 'wheel' && !c.v) {   // starý volant (plný rejd = kam se otočil při kalibraci) → úhel ve stupních 1:1
      if (c.steer) c.steer.r = c.steer.c + (Math.sign(c.steer.r - c.steer.c) || 1);
      Object.assign(c, { v: 2, hw: 900, rot: 540, sens: 1, lin: 1, dz: 0, ss: 0, pg: 1, bg: 1, ffb: 0.6 });
    }
    return c;
  },
  cfg() { return this.gp ? this.cfgFor(this.gp) : null; },
  save() { Settings.save(); },
  resetCfg() { if (!this.gp) return; Settings.s.pads[this.key(this.gp)] = this.defaults(this.gp); this.save(); },
  ok() { const c = this.cfg(); return !!(c && c.cal); },

  // ---------- čtení ----------
  pick() {
    const list = navigator.getGamepads ? [...navigator.getGamepads()].filter(g => g && g.connected !== false) : [];
    if (!list.length) return null;
    const same = list.find(g => this.gp && g.index === this.gp.index && g.id === this.gp.id);
    return same || list.find(g => PAD_WHEEL_RE.test(g.id)) || list[0];
  },
  ax(gp, i) { const v = gp.axes[i]; return typeof v === 'number' && isFinite(v) ? v : 0; },
  bv(gp, i) { const b = gp.buttons[i]; return b ? (typeof b === 'object' ? (b.value || (b.pressed ? 1 : 0)) : +b) : 0; },
  pedal(gp, p, g) {
    if (!p) return 0;
    const v = p.t === 'b' ? this.bv(gp, p.i) : this.ax(gp, p.i), span = p.full - p.rest;
    if (Math.abs(span) < 0.05) return 0;
    const x = (v - p.rest) / span;
    const y = x < 0.03 ? 0 : x > 0.97 ? 1 : (x - 0.03) / 0.94;
    return g && g !== 1 ? Math.pow(y, g) : y;   // křivka pedálu (>1 = jemnější začátek, víc citu pro brzdu)
  },
  // volant: kolik stupňů znamená celý rozsah osy (s force feedbackem nastavíme rozsah volantu rovnou na plný rejd = tvrdý doraz)
  hwDeg(c) { return this.ffb.ok ? c.rot || 540 : c.hw || 900; },
  steerOf(gp, c) {
    const s = c.steer; if (!s) return 0;
    const span = s.r - s.c; if (Math.abs(span) < 0.02) return 0;
    let x = U.clamp((this.ax(gp, s.i) - s.c) / span, -1.5, 1.5);
    if (c.kind === 'wheel' && c.v) {   // úhel volantu ve stupních → podíl plného rejdu (lineárně, jako v autě)
      const deg = U.clamp(x, -1, 1) * this.hwDeg(c) / 2, half = (c.rot || 540) / 2, dz = (c.dz || 0) * half;
      this.a.deg = U.clamp(deg, -half, half);
      const a = Math.abs(deg);
      return U.clamp(a <= dz ? 0 : Math.sign(deg) * (a - dz) / (half - dz), -1, 1);
    }
    const dz = c.dz || 0, a = Math.abs(x);
    x = a < dz ? 0 : Math.sign(x) * (a - dz) / (1 - dz);
    x = Math.sign(x) * Math.pow(Math.abs(x), c.lin || 1) * (c.sens || 1);
    return U.clamp(x, -1, 1);
  },
  pedalBtns(c) { return new Set([c.thr, c.brk].filter(p => p && p.t === 'b').map(p => p.i)); },

  poll(dt) {
    const gp = this.pick();
    if (!gp) { if (this.gp) this.release(); this.gp = null; this.liveUI(); return; }
    if (!this.gp || this.gp.id !== gp.id) this.prev = [];
    this.gp = gp;
    const c = this.cfgFor(gp), A = this.a;
    if (this.cal) { this.calStep(gp, dt); this.liveUI(); return; }
    A.sx = this.steerOf(gp, c); A.steer = -A.sx;          // hra: + = doleva
    A.thr = c.thr ? this.pedal(gp, c.thr, c.pg) : 0; A.brk = c.brk ? this.pedal(gp, c.brk, c.bg) : 0;
    if (c.kind === 'pad') {
      const d = (v) => Math.abs(v) < 0.18 ? 0 : (v - Math.sign(v) * 0.18) / 0.82;
      A.mx = d(this.ax(gp, 0)); A.my = d(this.ax(gp, 1)); A.rx = d(this.ax(gp, 2)); A.ry = d(this.ax(gp, 3));
    } else A.mx = A.my = A.rx = A.ry = 0;
    if (!c.cal) A.steer = A.sx = A.deg = A.thr = A.brk = 0;     // nezkalibrovaný volant: radši nic (pedály by mohly „jet samy“)
    // tlačítka
    const pb = this.pedalBtns(c);
    for (let i = 0; i < gp.buttons.length; i++) {
      const on = this.bv(gp, i) > 0.5, was = !!this.prev[i];
      this.prev[i] = on;
      if (on === was || pb.has(i) && !this.wait) continue;
      if (on) this.lastBtn = i;
      if (this.wait) { if (on) this.bindBtn(i, this.wait); continue; }
      const act = c.btn && c.btn[i]; if (!act) continue;
      if (act === '#pause') { if (on) this.pause(); continue; }
      this.heldA[act] = on;
      this.fire(on ? 'keydown' : 'keyup', Settings.key(act));
    }
    this.onFoot(dt, c);
    this.liveUI();
  },
  fire(type, code) {
    if (!code) return;
    this.synth = true;
    try { dispatchEvent(new KeyboardEvent(type, { code, key: '', bubbles: true, cancelable: true })); } finally { this.synth = false; }
  },
  release() {
    for (const act of Object.keys(this.heldA)) if (this.heldA[act]) this.fire('keyup', Settings.key(act));
    this.heldA = {}; this.prev = []; Object.assign(this.a, { steer: 0, sx: 0, deg: 0, thr: 0, brk: 0, mx: 0, my: 0, rx: 0, ry: 0 });
  },
  // je akce držená ovladačem? (tlačítko nebo páčka/pedál jako „klávesa“)
  held(action) {
    if (!this.gp) return false;
    if (this.heldA[action]) return true;
    const A = this.a;
    switch (action) {
      case 'forward': return A.thr > 0.5 || A.my < -0.5;
      case 'back': return A.brk > 0.5 || A.my > 0.5;
      case 'left': return A.sx < -0.5 || A.mx < -0.5;
      case 'right': return A.sx > 0.5 || A.mx > 0.5;
    }
    return false;
  },
  thr() { this.tick(); return this.gp && this.ok() ? this.a.thr : 0; },
  // natočení volantu v kokpitu (rad) – přesně jako fyzický volant; null = počítá si ho auto samo
  visRot() { const c = this.cfg(); return c && c.kind === 'wheel' && c.v && c.cal ? this.a.deg * Math.PI / 180 : null; },
  // spojení klávesnice a ovladače pro řízení auta (klávesnice má přednost, když se drží)
  mix(kThr, kBrk, kSteer) {
    this.tick();
    const c = this.cfg();
    if (!this.gp || !c || !c.cal) return { thr: kThr, brk: kBrk, steer: kSteer, direct: false, ss: 1 };
    const A = this.a, useKb = kSteer !== 0;
    return { thr: Math.max(kThr, A.thr), brk: Math.max(kBrk, A.brk), steer: useKb ? kSteer : A.steer, direct: !useKb && c.kind === 'wheel', ss: c.ss === undefined ? 1 : c.ss };
  },
  // pěšky s gamepadem: pravá páčka = rozhlížení, RT = střelba, LT = míření
  onFoot(dt, c) {
    if (c.kind !== 'pad' || typeof Game === 'undefined' || !Game.playing || Game.paused || Game.uiOpen || typeof Player === 'undefined' || !Player.alive) return;
    if ((typeof Rally !== 'undefined' && Rally.active) || (typeof Drag !== 'undefined' && Drag.active) || (typeof Drift !== 'undefined' && Drift.active) || (typeof Derby !== 'undefined' && Derby.active)) return;
    const A = this.a;
    if (A.rx || A.ry) { const k = (typeof Weapons !== 'undefined' && Weapons.zoom ? 0.3 : 1) * 1100 * dt; Player.look(A.rx * Math.abs(A.rx) * k, A.ry * Math.abs(A.ry) * k * 0.75); }
    if (Game.inCar) return;
    const fire = this.bv(this.gp, 7) > 0.5, aim = this.bv(this.gp, 6) > 0.5;
    if (fire !== !!this._fire) { this._fire = fire; Game.mouseDown = fire; if (fire) Game.clickQueued = true; }
    if (aim !== !!this._aim) { this._aim = aim; Game.aim = aim; }
  },
  pause() {
    if ($('settings').style.display === 'flex') { if (!this.cal && !this.wait) Settings.close(); return; }
    if (typeof Game === 'undefined' || !Game.playing || (typeof Rally !== 'undefined' && Rally.active) || (typeof Drag !== 'undefined' && Drag.active)) { Settings.open('menu'); return; }
    if (!Player.alive) return;
    if (Game.paused) { Game.paused = false; $('pause').style.display = 'none'; }
    else { Game.paused = true; $('pause').style.display = 'flex'; if (document.exitPointerLock) document.exitPointerLock(); }
  },
  rumble(v) {
    const gp = this.gp, c = this.cfg();
    if (this.ffb.ok && v > 0.05) { this.ffb.kick = 0.1 + 0.25 * U.clamp(v, 0, 1); this.ffb.kk = 0.25 + 0.6 * U.clamp(v, 0, 1); }   // ráz do volantu
    if (!gp || !c || !c.rumble || !gp.vibrationActuator || !gp.vibrationActuator.playEffect) return;
    v = U.clamp(v, 0, 1);
    try { const p = gp.vibrationActuator.playEffect('dual-rumble', { duration: 120 + v * 280, strongMagnitude: v, weakMagnitude: Math.min(1, v * 0.7 + 0.2) }); if (p && p.catch) p.catch(() => {}); } catch (e) { /* nic */ }
  },

  // ---------- force feedback (WebHID, Logitech) ----------
  // Prohlížeč přes Gamepad API motor volantu neovládá – bez toho volant „plave“ a nedrží střed.
  // Logitech G29 / G27 / G25 / DFGT / G923 PS umí jednoduché příkazy (stejné jako ovladač v Linuxu):
  // rozsah otáčení, centrovací pružina a konstantní síla.
  ffbHas() { return !!(navigator.hid && window.isSecureContext); },
  async ffbConnect() {
    if (!this.ffbHas()) { this.note(Ic('warn') + ' Force feedback potřebuje Chrome nebo Edge (WebHID)', 'bad'); return; }
    try {
      const list = await navigator.hid.requestDevice({ filters: PAD_LOGI_FFB.map(productId => ({ vendorId: 0x046d, productId })) });
      if (list && list[0]) await this.ffbOpen(list[0], true);
    } catch (e) { this.note(Ic('warn') + ' Force feedback se nepodařilo zapnout', 'bad'); }
  },
  async ffbAuto() {   // volant, který už jsi jednou povolil, se připojí sám
    if (!this.ffbHas()) return;
    try {
      const pick = async () => { if (this.ffb.ok) return; const d = (await navigator.hid.getDevices()).find(d => d.vendorId === 0x046d && PAD_LOGI_FFB.includes(d.productId)); if (d) await this.ffbOpen(d, false); };
      await pick();
      navigator.hid.addEventListener('connect', () => setTimeout(pick, 600));
      navigator.hid.addEventListener('disconnect', (e) => { if (e.device === this.ffb.dev) { this.ffb.ok = false; this.ffb.dev = null; this.ffbRender(); } });
    } catch (e) { /* nic */ }
  },
  async ffbOpen(dev, loud) {
    const F = this.ffb;
    if (!dev.opened) await dev.open();
    // délka výstupní zprávy (Windows 7 bajtů, macOS ukazuje 16)
    let rep = null;
    for (const col of dev.collections || []) for (const r of col.outputReports || []) if (!rep) rep = r;
    F.rid = rep ? rep.reportId || 0 : 0;
    F.len = rep && rep.items ? Math.max(7, Math.round(rep.items.reduce((a, it) => a + it.reportSize * it.reportCount, 0) / 8)) : 7;
    F.dev = dev; F.ok = true; F.k = -1; F.cf = 0x80; F.q = []; F.busy = false; F.name = dev.productName || 'Logitech';
    this.ffbApply(true);
    if (loud) this.note(Ic('wheel') + ' Force feedback zapnutý: ' + this.short(F.name), 'good');
    this.ffbRender();
  },
  ffbClose(forget) {
    const F = this.ffb; if (!F.dev) return;
    const dev = F.dev, c = this.cfg();
    // vrať volant do běžného stavu (plný rozsah z ovladače, výchozí pružina)
    try { this.ffbRaw([0x13, 0, 0, 0, 0, 0, 0]); this.ffbRaw(this.ffbRangeCmd(c && c.hw || 900)); this.ffbSpring(0.35, true); } catch (e) { /* nic */ }
    F.ok = false;
    setTimeout(() => { if (F.dev === dev && !F.ok) F.dev = null; if (forget) { try { dev.close().catch(() => {}); if (dev.forget) dev.forget().catch(() => {}); } catch (e) { /* nic */ } } this.ffbRender(); }, 250);
  },
  ffbRender() { if ($('settings') && $('settings').style.display === 'flex' && !this.cal) Settings.render(); },
  ffbRangeCmd(deg) { deg = Math.round(U.clamp(deg, 40, 900)); return [0xf8, 0x81, deg & 0xff, deg >> 8, 0, 0, 0]; },
  ffbRaw(bytes) {   // zprávy jdou po jedné; čekající stejného druhu se přepíše nejnovější (žádné hromadění zpoždění)
    const F = this.ffb, dev = F.dev; if (!dev) return;
    const d = new Uint8Array(F.len); d.set(bytes.slice(0, F.len));
    const q = F.q || (F.q = []), last = q[q.length - 1];
    if (last && last[0] === d[0]) q[q.length - 1] = d; else if (q.length < 8) q.push(d);
    if (F.busy) return;
    const next = () => {
      const buf = F.q.shift(); if (!buf || !dev.opened) { F.busy = false; return; }
      F.busy = true;
      dev.sendReport(F.rid, buf).catch(() => {}).then(next);
    };
    next();
  },
  ffbSpring(m, force) {   // centrovací pružina 0..1 (vestavěný „autocenter“)
    const F = this.ffb; m = U.clamp(m, 0, 1);
    if (!force && Math.abs(m - F.k) < 0.025) return;
    F.k = m;
    if (m <= 0.01) { this.ffbRaw([0xf5, 0, 0, 0, 0, 0, 0]); return; }
    const mag = Math.round(m * 0xffff);
    let ea = mag <= 0xaaaa ? 0x0c * mag : 0x0c * 0xaaaa + 0x06 * (mag - 0xaaaa), eb = mag <= 0xaaaa ? 0x80 * mag : 0x80 * 0xaaaa + 0xff * (mag - 0xaaaa);
    ea = Math.floor(ea / 2);
    const A = Math.min(15, Math.floor(ea / 0xaaaa)), B = Math.min(255, Math.floor(eb / 0xaaaa));
    this.ffbRaw([0xfe, 0x0d, A, A, B, 0, 0]); this.ffbRaw([0x14, 0, 0, 0, 0, 0, 0]);
  },
  ffbForce(f) {   // konstantní síla −1..1 (0 = vypnout)
    const F = this.ffb, x = Math.round(0x80 + U.clamp(f, -1, 1) * 127);
    if (x === F.cf) return; F.cf = x;
    this.ffbRaw(x === 0x80 ? [0x13, 0, 0, 0, 0, 0, 0] : [0x11, 0x08, x, 0x80, 0, 0, 0]);
  },
  ffbApply(force) { const c = this.cfg(), F = this.ffb; if (!F.ok) return; this.ffbRaw(this.ffbRangeCmd(c && c.kind === 'wheel' ? c.rot || 540 : 900)); F.k = -1; this.ffbSpring(0.3 * (c && c.ffb !== undefined ? c.ffb : 0.6) + 0.1, force); },
  // auto hlásí, co se děje pod koly: rychlost (m/s), úhel smyku (rad), drsnost povrchu 0..1
  feel(v, slip, rough) { this.ffb.feel = { v, slip, rough }; this.ffb.ft = performance.now(); },
  ffbUpdate(dt) {
    const F = this.ffb; if (!F.ok) return;
    const c = this.cfg(), gain = c && c.ffb !== undefined ? c.ffb : 0.6;
    F.t += dt; if (F.t < 1 / 60) return; const st = F.t; F.t = 0;
    const live = F.feel && performance.now() - F.ft < 300 && !(typeof Game !== 'undefined' && Game.paused);
    let k, f = 0;
    if (!live) k = 0.25 + 0.15 * gain;   // menu / pěšky: volant jen mírně drží střed
    else {
      const e = F.feel, sp = U.smooth(0, 22, e.v), sl = U.smooth(0.08, 0.5, Math.abs(e.slip || 0));
      // pružina sílí s rychlostí (jako posilovač řízení), ve smyku zlehčí – přední kola ztrácí boční sílu a volant jde snadno do kontry
      k = gain * (0.18 + 0.62 * sp) * (1 - 0.65 * sl) + 0.05;
      // drncání povrchu (štěrk, písek, mimo cestu) – střídavá síla, sílí s rychlostí
      const r = (e.rough || 0) * U.smooth(1, 15, e.v) * gain;
      if (r > 0.01) { F.ph = -F.ph; f += F.ph * r * (0.4 + 0.2 * Math.random()); }
    }
    if (F.kick > 0) { F.kick = Math.max(0, F.kick - st); F.kt = -F.kt || 1; f += F.kt * F.kk * Math.min(1, F.kick / 0.15) * gain; }
    this.ffbSpring(k, false); this.ffbForce(f);
  },

  // ---------- přiřazení tlačítka ----------
  bindBtn(i, action) {
    const c = this.cfg(); if (!c) return;
    c.btn = c.btn || {};
    for (const k of Object.keys(c.btn)) if (c.btn[k] === action) delete c.btn[k];
    c.btn[i] = action;
    this.wait = null; this.save(); Sfx.click && Sfx.click(); Settings.render();
  },
  btnOf(action) { const c = this.cfg(); if (!c || !c.btn) return null; const k = Object.keys(c.btn).find(k => c.btn[k] === action); return k === undefined ? null : +k; },

  // ---------- průvodce kalibrací ----------
  calStart() {
    if (!this.gp) return;
    this.release();
    const c = this.cfg();
    this.cal = { k: 0, phase: 0, st: 0, cand: null, last: 0, pend: null, nc: JSON.parse(JSON.stringify(c)), needRel: true };
    this.cal.nc.btn = Object.assign({}, c.btn || {});
    Settings.render();
  },
  calCancel() { this.cal = null; this.prev = []; Settings.render(); },
  calNext(skip) {
    const C = this.cal, step = PAD_CAL_STEPS[C.k], gp = this.gp;
    if (!C || !gp) return;
    if (step.id === 'center') { C.rest = gp.axes.map((v, i) => this.ax(gp, i)); C.restB = gp.buttons.map((b, i) => this.bv(gp, i)); }
    else if (!skip && step.id === 'steer' && C.cand) {
      const c0 = C.rest[C.cand.i], v = this.ax(gp, C.cand.i);
      C.nc.steer = { i: C.cand.i, c: c0, r: C.nc.kind === 'wheel' ? c0 + (Math.sign(v - c0) || 1) : v };   // volant: celý rozsah osy = rozsah v ovladači
    }
    C.k++; C.phase = 0; C.st = 0; C.cand = null; C.pend = null; C.needRel = true;
    if (C.k >= PAD_CAL_STEPS.length) return this.calDone();
    Settings.render();
  },
  calDone() {
    const nc = this.cal.nc;
    nc.cal = !!(nc.steer && nc.thr && nc.brk);
    if (nc.kind === 'wheel') Object.assign(nc, { v: 2, sens: 1, lin: 1, hw: nc.hw || 900, rot: nc.rot || 540, dz: nc.dz || 0, ss: nc.ss || 0, pg: nc.pg || 1, bg: nc.bg || 1, ffb: nc.ffb === undefined ? 0.6 : nc.ffb });
    Settings.s.pads[this.key(this.gp)] = nc;
    this.cal = null; this.prev = []; this.save();
    this.note(nc.cal ? Ic('gamepad') + ' Kalibrace hotová – můžeš jet!' : Ic('gamepad') + ' Kalibrace nedokončená – chybí plyn nebo brzda', nc.cal ? 'good' : 'bad');
    Settings.render();
  },
  // najde osu / analogové tlačítko s největší změnou proti klidu
  calCand(gp, exA, exB) {
    const C = this.cal; let best = null;
    gp.axes.forEach((_, i) => { if (exA.has(i)) return; const v = this.ax(gp, i), d = v - (C.rest[i] || 0); if (!best || Math.abs(d) > Math.abs(best.d)) best = { t: 'a', i, v, d }; });
    gp.buttons.forEach((_, i) => { if (exB.has(i)) return; const v = this.bv(gp, i), d = v - (C.restB[i] || 0); if (!best || Math.abs(d) > Math.abs(best.d)) best = { t: 'b', i, v, d }; });
    return best;
  },
  calStep(gp, dt) {
    const C = this.cal, step = PAD_CAL_STEPS[C.k], nc = C.nc;
    let prog = 0, info = '';
    const stable = (cand, need) => {
      if (C.cand && cand && C.cand.t === cand.t && C.cand.i === cand.i && Math.abs(cand.v - C.last) < 0.03) C.st += dt; else C.st = 0;
      C.cand = cand; C.last = cand ? cand.v : 0;
      return Math.min(1, C.st / need);
    };
    if (step.id === 'steer') {
      const cand = this.calCand(gp, new Set(), new Set(gp.buttons.map((_, i) => i)));
      if (cand && Math.abs(cand.d) > 0.1) { prog = stable(cand, 0.8); info = `osa ${cand.i}: ${cand.v.toFixed(2)}`; if (prog >= 1) return this.calNext(); }
      else { C.st = 0; C.cand = null; }
    } else if (step.id === 'thr' || step.id === 'brk') {
      const exA = new Set([nc.steer ? nc.steer.i : -1]), exB = new Set();
      const other = step.id === 'brk' ? nc.thr : null;
      if (other) (other.t === 'a' ? exA : exB).add(other.i);
      if (C.phase === 0) {
        const cand = this.calCand(gp, exA, exB);
        if (cand && Math.abs(cand.d) > 0.35) { prog = stable(cand, 0.7); info = `${cand.t === 'a' ? 'osa' : 'tlačítko'} ${cand.i}: ${cand.v.toFixed(2)}`; if (prog >= 1) { C.pend = { t: cand.t, i: cand.i, full: cand.v }; C.phase = 1; C.st = 0; C.last = cand.v; Settings.render(); } }
        else { C.st = 0; C.cand = null; }
      } else {
        // puštěný pedál: hodnota se vrátí a ustálí → to je klid (některé volanty hlásí do prvního pohybu 0)
        const p = C.pend, v = p.t === 'a' ? this.ax(gp, p.i) : this.bv(gp, p.i);
        if (Math.abs(v - p.full) > 0.5) { if (Math.abs(v - C.last) < 0.02) C.st += dt; else C.st = 0; C.last = v; prog = Math.min(1, C.st / 0.5); info = `klid ${v.toFixed(2)}`; }
        else { C.st = 0; C.last = v; }
        if (prog >= 1) { nc[step.id] = { t: p.t, i: p.i, rest: v, full: p.full }; return this.calNext(); }
      }
    } else if (step.id.startsWith('b:')) {
      const pb = this.pedalBtns(nc), pressed = [];
      gp.buttons.forEach((_, i) => { if (!pb.has(i) && this.bv(gp, i) > 0.5) pressed.push(i); });
      if (C.needRel) { if (!pressed.length) C.needRel = false; info = pressed.length ? 'pusť tlačítka…' : ''; }
      else if (pressed.length) {
        const act = step.id.slice(2);
        for (const k of Object.keys(nc.btn)) if (nc.btn[k] === act) delete nc.btn[k];
        nc.btn[pressed[0]] = act;
        return this.calNext();
      }
    }
    const el = $('padCalProg'); if (el) el.style.width = Math.round(prog * 100) + '%';
    const ei = $('padCalInfo'); if (ei) ei.textContent = info;
  },
  calHTML() {
    const C = this.cal, step = PAD_CAL_STEPS[C.k];
    const txt = C.phase === 1 && step.rel ? step.rel : step.txt;
    const btnStep = step.id.startsWith('b:');
    return `<h2>${Ic('gamepad')} Kalibrace ovladače</h2><div style="opacity:.7;font-size:13px">${this.short(this.gp && this.gp.id)} · krok ${C.k + 1} / ${PAD_CAL_STEPS.length}</div>
      <div class="padCal"><div class="padCalTxt">${txt}</div><div class="padBar"><i id="padCalProg"></i></div><div id="padCalInfo" class="padCalInfo"></div></div>
      <div style="margin-top:12px">${step.manual || step.id === 'steer' ? '<button class="close" data-padnext="1">Další ▶</button> ' : ''}${btnStep ? '<button class="close" data-padskip="1">Přeskočit</button> ' : ''}<button class="close" data-padcancel="1">Zrušit</button></div>`;
  },

  // ---------- živé ukazatele v Nastavení ----------
  liveUI() {
    if ((this._t = (this._t + 1) % 3) || $('settings').style.display !== 'flex') return;
    const el = $('padLive');
    if (!el) return;
    if (!this.gp) { if (el.dataset.on !== '0') { el.dataset.on = '0'; Settings.render(); } return; }
    if (el.dataset.on !== '1') { Settings.render(); return; }
    const A = this.a, set = (id, w, l) => { const e = $(id); if (e) { e.style.width = w + '%'; if (l !== undefined) e.style.left = l + '%'; } };
    const s = U.clamp(A.sx, -1, 1);
    set('padSt', Math.abs(s) * 50, s < 0 ? 50 + s * 50 : 50); set('padTh', A.thr * 100); set('padBr', A.brk * 100);
    const lb = $('padLb'); if (lb) lb.textContent = this.lastBtn >= 0 ? 'Tl. ' + this.lastBtn : '—';
  },
  settingsHTML() {
    const gp = this.gp, c = this.cfg();
    let h = '<h3>Volant a gamepad</h3>';
    if (!gp) return h + '<div id="padLive" data-on="0" class="padNone">Nic není připojené. Připoj volant nebo gamepad a <b>zmáčkni na něm libovolné tlačítko</b> (prohlížeč ho ukáže až potom).</div>';
    const range = (id, label, min, max, step, val, unit) => `<div class="srow"><span>${label}</span><input type="range" data-pset="${id}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${val}"><b>${unit === ' %' ? Math.round(val * 100) : val}${unit}</b></div>`;
    h += `<div id="padLive" data-on="1"><div class="padDev">${c.kind === 'wheel' ? Ic('wheel') + ' Volant' : Ic('gamepad') + ' Gamepad'}: <b>${this.short(gp.id)}</b>${c.cal ? ' <span class="gOk">' + Ic('check') + ' připraven</span>' : ' <span style="color:#ff8a6a">' + Ic('warn') + ' nezkalibrováno – spusť průvodce</span>'}</div>
      <div class="padRow"><span>Řízení</span><div class="padBar mid"><i id="padSt"></i></div></div>
      <div class="padRow"><span>Plyn</span><div class="padBar"><i id="padTh"></i></div></div>
      <div class="padRow"><span>Brzda</span><div class="padBar br"><i id="padBr"></i></div></div>
      <div class="padRow"><span>Poslední tlačítko</span><b id="padLb">—</b></div></div>
      <div style="margin:6px 0"><button class="kb" data-padcal="1">${Ic('target')} Kalibrovat (průvodce)</button> <button class="kb" data-padreset="1">Výchozí pro tohle zařízení</button></div>`;
    if (c.kind === 'wheel' && c.v) {
      const F = this.ffb;
      h += range('rot', 'Otočení volantu na plný rejd (doraz ve hře)', 180, 900, 10, c.rot || 540, '°')
        + (F.ok ? '' : range('hw', 'Rozsah volantu v jeho ovladači (G HUB / Thrustmaster / Fanatec)', 180, 1080, 10, c.hw || 900, '°'))
        + range('dz', 'Mrtvá zóna uprostřed (volant ji nepotřebuje)', 0, 0.1, 0.005, c.dz || 0, ' %')
        + range('ss', 'Menší rejd ve vysoké rychlosti (0 = jako skutečné auto)', 0, 1, 0.05, c.ss || 0, ' %')
        + range('pg', 'Křivka plynu (1 = lineární, víc = jemnější začátek)', 0.5, 3, 0.05, c.pg || 1, '')
        + range('bg', 'Křivka brzdy (1 = lineární, víc = jemnější začátek)', 0.5, 3, 0.05, c.bg || 1, '');
      h += '<h3 style="margin-top:12px">' + Ic('wheel') + ' Force feedback</h3>';
      if (F.ok) h += `<div class="padDev"><span class="gOk">${Ic('check')} zapnutý</span> – ${this.short(F.name)}. Volant má tvrdý doraz na plném rejdu, drží střed podle rychlosti, ve smyku zlehčí a cítíš povrch i nárazy.</div>`
        + range('ffb', 'Síla force feedbacku', 0, 1, 0.05, c.ffb === undefined ? 0.6 : c.ffb, ' %') + '<div style="margin:6px 0"><button class="kb" data-padffboff="1">Vypnout force feedback</button></div>';
      else h += (this.ffbHas() ? '<div style="margin:6px 0"><button class="kb" data-padffb="1">' + Ic('wheel') + ' Zapnout force feedback (Logitech G29 / G27 / G25 / DFGT / G923 PS)</button></div>' : '<div style="font-size:13px;opacity:.75">Force feedback jde zapnout jen v Chrome nebo Edge.</div>')
        + `<div class="padTip">${Ic('warn')} <b>Bez force feedbacku volant nedrží střed</b> a jezdí se s ním nepohodlně. Zapni v ovladači volantu centrovací pružinu:<br>• <b>Logitech G HUB</b>: volant → <i>Centering Spring in Non Force Feedback Games</i> zapnout, síla ~30–50 %, rozsah otáčení 900°.<br>• <b>Thrustmaster Control Panel</b>: <i>Auto-Center by the wheel</i> zapnout, rozsah 900°.<br>• <b>Fanatec / Moza</b>: v ovladači nastav <i>Spring</i> / <i>Centering</i> a rozsah 900°.<br>Rozsah, který tam nastavíš, napiš i sem do „Rozsah volantu v jeho ovladači“.</div>`;
    } else h += range('sens', 'Citlivost řízení', 0.3, 4, 0.05, c.sens, '×') + range('lin', 'Křivka řízení (1 = lineární, víc = jemnější střed)', 0.5, 3, 0.05, c.lin, '')
      + range('dz', 'Mrtvá zóna uprostřed', 0, 0.3, 0.01, c.dz, ' %') + range('ss', 'Menší rejd ve vysoké rychlosti', 0, 1, 0.05, c.ss, ' %');
    h += `<div class="srow"><span>Vibrace při nárazu (gamepad)</span><input type="checkbox" data-pset="rumble" ${c.rumble ? 'checked' : ''}></div>`;
    h += '<div style="font-size:13px;opacity:.75;margin:6px 0 4px">Tlačítka ovladače – klikni a zmáčkni tlačítko na volantu / gamepadu (Esc = zrušit, Delete = smazat).</div>';
    h += ACTIONS.concat(PAD_EXTRA).map(([id, label]) => { const b = this.btnOf(id); return `<div class="srow"><span>${label}</span><button class="kb${this.wait === id ? ' wait' : ''}" data-padbind="${id}">${this.wait === id ? 'zmáčkni tlačítko…' : b === null ? '—' : 'Tl. ' + b}</button></div>`; }).join('');
    return h;
  },
};
Pad.init();
