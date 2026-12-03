// career.js – kariéra Pouštní odysey: hodnosti 1–30 s odměnami, zakázky, mistrovství tříd, statistiky.
// Postup je v pj_ody (synchronizuje se k účtu). XP z kariéry jdou zároveň do dílny (pj_xp) jako body na vylepšení.
const CAREER_TITLES = ['Tulák', 'Pouštní krysa', 'Sběrač plechu', 'Řidič z donucení', 'Kutil', 'Kurýr', 'Lovec šrotu', 'Nomád', 'Stopař dun', 'Karavaník',
  'Postrach banditů', 'Pouštní mechanik', 'Vůdce konvoje', 'Pán silnic', 'Strážce oáz', 'Duna-veterán', 'Pouštní vlk', 'Nájezdník', 'Kapitán karavany', 'Legenda pouště',
  'Pán písku', 'Bouřlivák', 'Rezavý baron', 'Král vraků', 'Neohrožený', 'Mýtus silnice', 'Slunečný démon', 'Nesmrtelný', 'Velký nomád', 'Bůh pouště'];
const CAREER_MAX = CAREER_TITLES.length;
// odměny za hodnosti (platí od další výpravy)
const CAREER_REWARDS = {
  2: { d: Ic('can') + ' Konzerva v kufru na startu', start: ['food'] },
  3: { d: Ic('flashlight') + ' Čelovka na startu každé výpravy', lamp: true },
  4: { d: Ic('backpack') + ' +1 místo v kufru', trunk: 1 },
  5: { d: Ic('medkit') + ' Lékárnička v kufru na startu', start: ['medkit'] },
  7: { d: Ic('heart') + ' +10 max. zdraví', hp: 10 },
  8: { d: Ic('gun') + ' Pistole a 12 nábojů na startu', gun: 1 },
  10: { d: Ic('backpack') + ' +2 místa v kufru', trunk: 2 },
  12: { d: Ic('map') + ' Mapa pokladu na startu', start: ['map'] },
  14: { d: Ic('heart') + ' +10 max. zdraví', hp: 10 },
  16: { d: Ic('bolt') + ' Defibrilátor na startu', start: ['defib'] },
  18: { d: Ic('box') + ' Zásobovací bedny mají věc navíc', drop: 1 },
  20: { d: Ic('crown') + ' Titul Legenda pouště + 3 místa v kufru', trunk: 3 },
  23: { d: Ic('heart') + ' +15 max. zdraví', hp: 15 },
  26: { d: Ic('wrench') + ' Opravná sada a lepení na startu', start: ['repairkit', 'tirekit'] },
  30: { d: Ic('star') + ' Bůh pouště: zlatá jmenovka, +20 max. zdraví', hp: 20 },
};
// talentový strom: za každou hodnost 1 bod, úroveň větve stojí 1 / 2 / 3 body (musí jít popořadě)
const CAREER_TAL = {
  jezdec: { n: 'Jezdec', ic: Ic('gauge'), col: '#ff9a3c', t: [
    ['nitro', Ic('rocket') + ' Nitro', 'Z v autě: 4 s výkon ×1,7 (nabití 45 s)'],
    ['armor', Ic('shield') + ' Pancéřování', 'auto bere o 20 % menší poškození'],
    ['turbo', Ic('flame') + ' Turbo nitro', 'nitro ×2,1 na 5 s, nabití jen 25 s']] },
  prezivsi: { n: 'Přeživší', ic: Ic('heart'), col: '#ff6a6a', t: [
    ['tough', Ic('dumbbell') + ' Tvrďák', '+15 max. zdraví'],
    ['regen', Ic('bandage') + ' Rychlé hojení', 'hojíš se 2× rychleji'],
    ['wind', Ic('pulse') + ' Druhý dech', 'jednou za výpravu tě místo smrti vrátí s 30 % zdraví']] },
  bojovnik: { n: 'Bojovník', ic: Ic('target'), col: '#ffd84a', t: [
    ['sharp', Ic('target') + ' Ostrostřelec', '+15 % poškození zbraní'],
    ['bounty', Ic('coins') + ' Lovec odměn', 'bandité dají 2× šrot a +50 % XP'],
    ['flare', Ic('flare') + ' Světlice', 'Z pěšky: přivolá zásobovací bednu (jednou za 3 km)']] },
  kutil: { n: 'Kutil', ic: Ic('wrench'), col: '#7fd3ff', t: [
    ['eco', Ic('fuel') + ' Úsporná jízda', 'spotřeba −10 %'],
    ['recycle', Ic('recycle') + ' Recyklace', 'šrot z vraků ×1,3'],
    ['golden', Ic('hand') + ' Zlaté ruce', 'opravy ×1,3, opotřebení dílů −20 %']] },
};
// mistrovství tříd: XP hraním za třídu → úroveň 1–5
const MASTERY_XP = [0, 250, 700, 1500, 3000];
const MASTERY_START = {
  mechanik: [['repairkit'], ['tirekit']], medik: [['medkit'], ['medkit']], strelec: [['ammo_pistol'], ['w_shotgun', 'ammo_shotgun']],
  kaskader: [['energy'], ['energy']], mrchozrout: [['map'], ['watch']], zved: [['map'], ['energy']],
};
// zakázky: ev = událost, set = počítá se nejlepší hodnota v jedné výpravě, g = [min, max] cíl, r = XP za jednotku cíle
const CONTRACTS = [
  { id: 'kmrun', ev: 'kmrun', set: 1, g: [3, 12], r: 22, t: (g) => `Dojeď ${g} km v jedné výpravě` },
  { id: 'stage', ev: 'stage', set: 1, g: [2, 5], r: 60, t: (g) => `Dosáhni ${g}. etapy v jedné výpravě` },
  { id: 'bandit', ev: 'bandit', g: [4, 14], r: 14, t: (g) => `Zneškodni ${g} banditů` },
  { id: 'poi', ev: 'poi', g: [2, 5], r: 35, t: (g) => `Objev ${g} zajímavá místa mimo silnici (kouř na obzoru)` },
  { id: 'event', ev: 'event', g: [2, 5], r: 25, t: (g) => `Zažij ${g} události na cestě (přepadení, stopař, karavana…)` },
  { id: 'coyote', ev: 'coyote', g: [4, 12], r: 7, t: (g) => `Zabij ${g} kojotů` },
  { id: 'drop', ev: 'drop', g: [2, 5], r: 40, t: (g) => `Otevři ${g} zásobovací bedny` },
  { id: 'wreck', ev: 'wreck', g: [8, 22], r: 5, t: (g) => `Rozeber ${g} vraků` },
  { id: 'night', ev: 'night', g: [1, 2], r: 90, t: (g) => g > 1 ? `Přežij ${g} noci` : 'Přežij celou noc' },
  { id: 'nightkm', ev: 'nightkm', g: [2, 6], r: 25, t: (g) => `Ujeď ${g} km v noci` },
  { id: 'part', ev: 'part', g: [2, 5], r: 25, t: (g) => `Namontuj ${g} sportovní nebo lepší díly` },
  { id: 'scrap', ev: 'scrap', g: [80, 260], r: 0.6, t: (g) => `Vydělej ${g} kg šrotu` },
  { id: 'pick', ev: 'pick', g: [25, 60], r: 2.5, t: (g) => `Seber ${g} věcí` },
  { id: 'treasure', ev: 'treasure', g: [1, 2], r: 70, t: (g) => g > 1 ? `Najdi ${g} poklady podle mapy` : 'Najdi poklad podle mapy' },
  { id: 'gold', ev: 'gold', g: [1, 1], r: 120, t: () => 'Najdi zlatou cihlu' },
  { id: 'valuable', ev: 'valuable', g: [2, 5], r: 30, t: (g) => `Najdi ${g} cennosti (hodinky, zlato)` },
  { id: 'heal', ev: 'heal', g: [150, 400], r: 0.4, t: (g) => `Vyléč se celkem o ${g} zdraví` },
  { id: 'convoy', ev: 'convoykm', g: [2, 6], r: 35, t: (g) => `Ujeď ${g} km s kámošem v konvoji (koop)` },
  { id: 'revive', ev: 'revive', g: [1, 2], r: 80, t: (g) => g > 1 ? `Oživ kámoše ${g}×` : 'Oživ kámoše (koop)' },
  { id: 'cls', ev: 'clsrun', g: [1, 1], r: 90, t: (g, c) => `Dojeď aspoň 2 km za třídu ${CLASSES[c] ? CLASSES[c].ic + ' ' + CLASSES[c].n : ''}` },
];
// XP za události během jízdy
const CAREER_EV_XP = { bandit: 8, coyote: 3, drop: 15, treasure: 20, wreck: 3, part: 6, night: 30, revive: 25, gold: 25, valuable: 5, poi: 40, event: 15 };

const Career = {
  sv() {
    if (!this._sv) {
      const d = U.store.get('pj_ody', null) || {};
      this._sv = Object.assign({ xp: 0, cls: {}, st: {}, con: [], done: 0, rolls: 0 }, d);
    }
    return this._sv;
  },
  store() { U.store.set('pj_ody', this._sv); },
  // hodnost z celkových XP: na další hodnost potřebuješ 120 + 70·(r−1)
  need(r) { return 120 + 70 * (r - 1); },
  rankOf(xp) { let r = 1; while (r < CAREER_MAX && xp >= this.need(r)) { xp -= this.need(r); r++; } return { r, cur: xp, next: r < CAREER_MAX ? this.need(r) : 0 }; },
  rank() { return this.rankOf(this.sv().xp).r; },
  title(r) { return CAREER_TITLES[(r || this.rank()) - 1]; },
  perk(key) { let s = 0; const r = this.rank(); for (const k in CAREER_REWARDS) if (+k <= r && CAREER_REWARDS[k][key]) s += typeof CAREER_REWARDS[k][key] === 'number' ? CAREER_REWARDS[k][key] : 1; return s; },
  tal(k) { return !!(this.sv().tal || {})[k]; },
  talSpent() { const t = this.sv().tal || {}; let s = 0; for (const b of Object.values(CAREER_TAL)) b.t.forEach(([k], i) => { if (t[k]) s += i + 1; }); return s; },
  talPts() { return Math.max(0, this.rank() - 1 - this.talSpent()); },
  talBuy(k) {
    const sv = this.sv(); sv.tal = sv.tal || {};
    for (const b of Object.values(CAREER_TAL)) {
      const i = b.t.findIndex(x => x[0] === k); if (i < 0) continue;
      if (sv.tal[k] || (i > 0 && !sv.tal[b.t[i - 1][0]]) || this.talPts() < i + 1) return false;
      sv.tal[k] = 1; this.store(); return true;
    }
    return false;
  },
  talReset() { this.sv().tal = {}; this.store(); },
  // schopnost na Z: nitro v autě / světlice pěšky
  ability() {
    if (!this.run || !Game.playing || !Player.alive) return;
    const A = this.ab;
    if (Game.inCar && !Game.car.exploded && this.tal('nitro')) {
      if (A.cd > 0) { Game.msg(`${Ic('rocket')} Nitro se nabíjí – ještě ${Math.ceil(A.cd)} s`, 'warn'); return; }
      const tb = this.tal('turbo'); A.t = tb ? 5 : 4; A.cd = tb ? 25 : 45; A.mul = tb ? 2.1 : 1.7;
      Game.flash && Game.flash(0.15); Sfx.tone && Sfx.tone(180, 0.6, 0.3, 'sawtooth'); Sfx.tone && setTimeout(() => Sfx.tone(320, 0.5, 0.2, 'sawtooth'), 120);
      Game.msg(tb ? Ic('flame') + ' TURBO NITRO!' : Ic('rocket') + ' NITRO!', 'good');
    } else if (!Game.inCar && this.tal('flare')) {
      const left = A.flareKm === null ? 0 : 3 - (A.km - A.flareKm);
      if (left > 0) { Game.msg(`${Ic('flare')} Další světlice za ${left.toFixed(1)} km`, 'warn'); return; }
      A.flareKm = A.km;
      const a = Player.yaw, x = Player.x - Math.sin(a) * 25, z = Player.z - Math.cos(a) * 25;
      Odysea.spawnDrop(x, z, 2000 + Math.floor(Math.random() * 1e6), true);
      Sfx.tone && Sfx.tone(900, 0.3, 0.2, 'square');
      Game.msg(Ic('flare') + ' Světlice odpálena – bedna padá 25 m před tebou!', 'good');
    } else if (Game.inCar) Game.msg(Ic('rocket') + ' Nitro se odemyká v kariéře (talent Jezdec)', 'warn');
    else Game.msg(Ic('flare') + ' Světlice se odemyká v kariéře (talent Bojovník)', 'warn');
  },
  abHud() {
    if (!this.run) return '';
    const A = this.ab, key = Settings.keyName(Settings.key('ability'));
    if (Game.inCar && this.tal('nitro')) return A.t > 0 ? `<br><b style="color:#ff9a3c">${Ic('rocket')} NITRO ${A.t.toFixed(1)} s</b>` : `<br><span style="font-size:12px;opacity:.85">${Ic('rocket')} Nitro (${key}): ${A.cd > 0 ? Math.ceil(A.cd) + ' s' : '<b style="color:#8fe38a">připraveno</b>'}</span>`;
    if (!Game.inCar && this.tal('flare')) { const l = A.flareKm === null ? 0 : 3 - (A.km - A.flareKm); return `<br><span style="font-size:12px;opacity:.85">${Ic('flare')} Světlice (${key}): ${l > 0 ? l.toFixed(1) + ' km' : '<b style="color:#8fe38a">připravena</b>'}</span>`; }
    return '';
  },
  mastery(c) { const x = this.sv().cls[c || Odysea.cls] || 0; let l = 1; for (let i = 1; i < MASTERY_XP.length; i++) if (x >= MASTERY_XP[i]) l = i + 1; return l; },
  // hlavní schopnost třídy roste s mistrovstvím (úroveň 3: +10 %, úroveň 5: +20 %)
  mf() { return [1, 1, 1.1, 1.1, 1.2][this.mastery() - 1]; },

  // ---------- zakázky ----------
  roll(exclude) {
    const sv = this.sv(), r = this.rank(), have = new Set(sv.con.map(c => c.id).concat(exclude || []));
    const pool = CONTRACTS.filter(c => !have.has(c.id));
    const c = pool[Math.floor(Math.random() * pool.length)] || CONTRACTS[0];
    const k = Math.min(1, (r - 1) / 15 + Math.random() * 0.35);
    let g = Math.round(c.g[0] + (c.g[1] - c.g[0]) * k);
    if (c.g[1] >= 50) g = Math.round(g / 5) * 5;
    const cls = c.id === 'cls' ? Object.keys(CLASSES)[Math.floor(Math.random() * Object.keys(CLASSES).length)] : undefined;
    return { id: c.id, g, p: 0, cls, xp: Math.round(Math.max(40, g * c.r) * (1 + r * 0.03)) };
  },
  fill() { const sv = this.sv(); let ch = false; while (sv.con.length < 3) { sv.con.push(this.roll()); ch = true; } if (ch) this.store(); },
  def(c) { return CONTRACTS.find(q => q.id === c.id); },
  text(c) { const d = this.def(c); return d ? d.t(c.g, c.cls) : '?'; },
  reroll(i) {
    const sv = this.sv(), cost = 15;
    if (Perks.xp() < cost || !sv.con[i]) return false;
    U.store.set('pj_xp', Perks.xp() - cost);
    sv.con[i] = this.roll([sv.con[i].id]); this.store(); return true;
  },

  // ---------- průběh výpravy ----------
  startRun() {
    this.fill();
    const sv = this.sv();
    this.run = { xp: 0, lines: {}, best: {}, cls: Odysea.cls, nightWas: false, nightKm: 0, lastKm: 0, scrap: Game.scrap, hp: Player.health, wind: false };
    this.ab = { cd: 0, t: 0, mul: 1, km: 0, flareKm: null };
    sv.st.runs = (sv.st.runs || 0) + 1;
    for (const c of sv.con) if (this.def(c) && this.def(c).set) c.p = 0;   // „v jedné výpravě“ se počítá znovu
    this.store();
  },
  // výbava na start podle hodnosti a mistrovství třídy (volá Odysea.begin)
  loadout() {
    const add = (t, d) => { if (Game.trunk.length < Game.trunkCap()) Game.trunk.push(Items.make(t, d)); };
    const r = this.rank();
    for (const k in CAREER_REWARDS) if (+k <= r && CAREER_REWARDS[k].start) CAREER_REWARDS[k].start.forEach(t => add(t));
    if (this.perk('gun')) { Weapons.add('pistol'); Weapons.ammo.ammo_pistol = (Weapons.ammo.ammo_pistol || 0) + 12; }
    if (this.perk('lamp')) Odysea.lamp = true;
    const hp = this.perk('hp') + (this.tal('tough') ? 15 : 0); if (hp) { Player.maxHealth += hp; Player.health = Player.maxHealth; }
    const m = this.mastery(), ms = MASTERY_START[Odysea.cls] || [];
    for (let l = 2; l <= m && l - 2 < 3; l += 2) for (const t of ms[(l - 2) / 2] || []) {
      if (t.startsWith('w_')) Weapons.add(t.slice(2)); else if (t.startsWith('ammo_')) Weapons.ammo[t] = (Weapons.ammo[t] || 0) + 12; else add(t);
    }
  },
  gain(n, why, silent) {
    n = Math.round(n); if (n <= 0) return;
    const sv = this.sv(), r0 = this.rank(), m0 = this.mastery();
    sv.xp += n; sv.cls[Odysea.cls] = (sv.cls[Odysea.cls] || 0) + n;
    Perks.addXp(n);
    if (this.run) { this.run.xp += n; if (why) this.run.lines[why] = (this.run.lines[why] || 0) + n; }
    this.store();
    if (!silent) this.pop(`+${n} XP${why ? ' · ' + why : ''}`);
    const r1 = this.rank();
    if (r1 > r0) {
      Game.bigText(`${Ic('medal')} HODNOST ${r1}: ${this.title(r1).toUpperCase()}`); Sfx.coin && Sfx.coin(); Sfx.tone && Sfx.tone(660, 0.5, 0.2, 'triangle');
      const rw = CAREER_REWARDS[r1]; Game.msg(`${Ic('medal')} Povýšení na hodnost ${r1} – ${this.title(r1)}${rw ? '! Odměna: ' + rw.d : ''}`, 'good');
    }
    const m1 = this.mastery();
    if (m1 > m0) Game.msg(`${Ic('star')} Mistrovství ${CLASSES[Odysea.cls].n}: úroveň ${m1}! ${this.masteryText(Odysea.cls, m1)}`, 'good');
  },
  pop(t) {
    let el = $('xpPop');
    if (!el) { el = document.createElement('div'); el.id = 'xpPop'; el.style.cssText = 'position:absolute;right:18px;top:42%;text-align:right;pointer-events:none;font:bold 16px Arial;color:#ffe14a;text-shadow:0 2px 4px #000'; $('hud').appendChild(el); }
    const d = document.createElement('div'); Ic.set(d, t); d.style.transition = 'opacity .8s, transform .8s'; el.appendChild(d);
    while (el.children.length > 5) el.removeChild(el.firstChild);
    setTimeout(() => { d.style.opacity = 0; d.style.transform = 'translateY(-16px)'; setTimeout(() => d.remove(), 900); }, 1800);
  },
  // událost: zvedne statistiku, dá XP a posune zakázky
  ev(name, amount, opt) {
    if (!Game.playing || !this.run) return;
    amount = amount === undefined ? 1 : amount;
    const sv = this.sv();
    if (!(opt && opt.set)) sv.st[name] = (sv.st[name] || 0) + amount;
    if (CAREER_EV_XP[name]) this.gain(CAREER_EV_XP[name] * amount * (name === 'bandit' && this.tal('bounty') ? 1.5 : 1), { bandit: 'bandita', coyote: 'kojot', drop: 'bedna', treasure: 'poklad', wreck: 'vrak', part: 'lepší díl', night: 'přežitá noc', revive: 'oživení', gold: 'zlato', valuable: 'cennost', poi: 'objev', event: 'událost' }[name]);
    for (let i = 0; i < sv.con.length; i++) {
      const c = sv.con[i], d = this.def(c); if (!d || d.ev !== name) continue;
      if (d.id === 'cls' && (opt && opt.cls) !== c.cls) continue;
      c.p = d.set ? Math.max(c.p, amount) : c.p + amount;
      if (c.p >= c.g) {
        sv.done++; Game.msg(`${Ic('clipboard')} Zakázka splněna: ${this.text(c)} · +${c.xp} XP`, 'good'); Sfx.coin && Sfx.coin();
        sv.con.splice(i, 1); i--;
        this.gain(c.xp, 'zakázka');
        sv.con.push(this.roll([c.id]));
        if (sv.done % 5 === 0) { this.gain(100, '5 zakázek'); Game.msg(Ic('clipboard') + ' Bonus: 5 splněných zakázek → +100 XP', 'good'); }
      }
    }
    this.store();
  },
  update(dt, km) {
    if (!this.run || !Game.playing) return;
    const R = this.run, A = this.ab;
    A.km = km; A.cd = Math.max(0, A.cd - dt);
    if (A.t > 0) { A.t -= dt; if (A.t <= 0 || !Game.inCar) A.t = 0; }
    if (Game.car) Game.car.nitroMul = A.t > 0 ? A.mul : 1;
    if (A.t > 0 && Game.inCar) { Game.camera.fov = U.lerp(Game.camera.fov, this._fov0 + 12, dt * 6); Game.camera.updateProjectionMatrix(); this._fovOn = true; }
    else if (this._fovOn) { Game.camera.fov = U.lerp(Game.camera.fov, this._fov0, dt * 4); if (Math.abs(Game.camera.fov - this._fov0) < 0.1) { Game.camera.fov = this._fov0; this._fovOn = false; } Game.camera.updateProjectionMatrix(); }
    else this._fov0 = Game.camera.fov;
    // km v jedné výpravě, noc, šrot, léčení
    if (km - R.lastKm >= 0.05) {
      const d = km - R.lastKm; R.lastKm = km;
      this.ev('kmrun', km, { set: 1 });
      if (Hazards.isNight()) { R.nightKm += d; if (R.nightKm >= 0.25) { this.ev('nightkm', R.nightKm); R.nightKm = 0; } }
    }
    const night = Hazards.isNight();
    if (R.nightWas && !night && Player.alive) this.ev('night');
    R.nightWas = night;
    if (Game.scrap > R.scrap) { this.ev('scrap', Game.scrap - R.scrap); } R.scrap = Game.scrap;
    if (Player.health > R.hp + 0.5) { this.ev('heal', Math.round(Player.health - R.hp)); R.hp = Player.health; } else if (Player.health < R.hp) R.hp = Player.health;
    if (Odysea.convoyKm - (R.cv || 0) >= 0.25) { this.ev('convoykm', Odysea.convoyKm - (R.cv || 0)); R.cv = Odysea.convoyKm; }
  },
  stage(st) { this.ev('stage', st + 1, { set: 1 }); },
  // konec výpravy: XP za km a etapy + souhrn na obrazovku smrti
  endRun(km, stage, extraXp) {
    if (!this.run) return '';
    const R = this.run, sv = this.sv();
    const kmXp = Math.floor(km * 10), stXp = stage * 15;
    this.gain(kmXp, 'kilometry', true); this.gain(stXp, 'etapy', true);
    if (extraXp) this.gain(extraXp, 'konvoj', true);
    if (km >= 2) this.ev('clsrun', 1, { cls: R.cls });
    sv.st.km = (sv.st.km || 0) + km; sv.st.best = Math.max(sv.st.best || 0, km);
    this.store();
    const rk = this.rankOf(sv.xp), lines = Object.entries(R.lines).filter(([, v]) => v > 0).map(([k, v]) => `${k} +${v}`).join(' · ');
    this.run = null; if (Game.car) Game.car.nitroMul = 1;
    return `<b style="color:#ffe14a">+${R.xp} XP</b> <span style="opacity:.8">(${lines})</span><br>${Ic('medal')} Hodnost ${rk.r} – ${this.title(rk.r)}${rk.next ? ` · do další ${rk.next - rk.cur} XP` : ''} · ${Ic('star')} ${CLASSES[R.cls].n} úr. ${this.mastery(R.cls)}<br><span style="opacity:.8">XP jdou i do dílny (celkem ${Perks.xp()} XP na vylepšení)</span>`;
  },
  masteryText(c, l) {
    const st = MASTERY_START[c] || [], nm = (a) => a.map(t => Items.name({ type: t, data: Items.defaults(t, {}) })).join(' + ');
    return ['', '', `Na startu: ${nm(st[0] || [])}`, 'Hlavní schopnost +10 %', `Na startu navíc: ${nm(st[1] || [])}`, 'Hlavní schopnost +20 % a titul Mistr'][l] || '';
  },

  // ---------- HUD a obrazovka kariéry ----------
  hud() {
    const sv = this.sv(), rk = this.rankOf(sv.xp);
    let h = this.abHud() + `<br><span style="color:#ffe14a">${Ic('medal')} ${rk.r}. ${this.title(rk.r)}</span> <span style="opacity:.75;font-size:12px">${rk.next ? rk.cur + '/' + rk.next + ' XP' : 'MAX'}</span>`;
    for (const c of sv.con) h += `<br><span style="font-size:12px;opacity:.85">${Ic('clipboard')} ${this.text(c)} · <b>${Math.floor(Math.min(c.p, c.g) * 10) / 10}/${c.g}</b></span>`;
    return h;
  },
  render() {
    this.fill();
    const sv = this.sv(), rk = this.rankOf(sv.xp), st = sv.st, esc = (t) => String(t).replace(/[<>&]/g, '');
    const bar = (a, b, col) => `<div style="height:9px;background:rgba(255,255,255,.12);border-radius:5px;overflow:hidden;margin:4px 0"><div style="height:100%;width:${b ? Math.min(100, a / b * 100) : 100}%;background:${col || '#ffb347'}"></div></div>`;
    let h = `<h3>${Ic('medal')} Kariéra v Pouštní odysei</h3>`;
    h += `<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap"><div style="font-size:40px;line-height:1">${rk.r >= 20 ? Ic('crown') : rk.r >= 10 ? Ic('medal') : Ic('medal')}</div><div style="flex:1;min-width:200px"><b style="font-size:20px;color:${rk.r >= 30 ? '#ffd040' : '#ffcf86'}">Hodnost ${rk.r}: ${this.title(rk.r)}</b>${bar(rk.cur, rk.next)}<span style="font-size:12px;opacity:.8">${rk.next ? `${rk.cur} / ${rk.next} XP do hodnosti ${rk.r + 1} (${this.title(rk.r + 1)})` : 'Nejvyšší hodnost!'} · celkem ${sv.xp} XP${Account.name ? ' · ' + Ic('cloud') + ' ukládá se k účtu ' + esc(Account.name) : ' · ' + Ic('warn') + ' přihlas se, ať postup nepřijde vniveč'}</span></div></div>`;
    const pts = this.talPts(), tl = sv.tal || {};
    h += `<h4 style="margin:12px 0 4px;color:#ffcf86">${Ic('tree')} Talenty <span style="font-weight:normal;opacity:.8;font-size:12px">volné body: <b style="color:${pts ? '#8fe38a' : '#ffcf86'}">${pts}</b> · 1 bod za každou hodnost · úroveň stojí 1/2/3 body</span>${this.talSpent() ? ' <button data-car="treset" style="font-size:11px">↺ Vrátit body</button>' : ''}</h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:6px">`;
    for (const [, b] of Object.entries(CAREER_TAL)) {
      h += `<div style="background:rgba(255,255,255,.05);border-radius:8px;padding:6px 8px;border-top:3px solid ${b.col}"><b style="color:${b.col}">${b.ic} ${b.n}</b>`;
      b.t.forEach(([k, n, d], i) => {
        const own = tl[k], can = !own && (i === 0 || tl[b.t[i - 1][0]]) && pts >= i + 1;
        h += `<button data-car="tal:${k}" ${can ? '' : 'disabled'} title="${d}" style="display:block;width:100%;margin-top:5px;text-align:left;padding:5px 6px;border-radius:6px;font-size:12px;line-height:1.25;cursor:${can ? 'pointer' : 'default'};background:${own ? b.col : can ? 'rgba(143,227,138,.18)' : 'rgba(0,0,0,.25)'};color:${own ? '#1a1008' : '#f3e2c8'};border:1px solid ${own ? b.col : can ? '#8fe38a' : 'rgba(255,255,255,.1)'};opacity:${own || can ? 1 : 0.55}"><b>${own ? Ic('check') + ' ' : ''}${n}</b> <span style="opacity:.75">${own ? '' : '· ' + (i + 1) + ' b.'}</span><br><span style="font-size:11px;opacity:.85">${d}</span></button>`;
      });
      h += '</div>';
    }
    h += '</div>';
    h += `<h4 style="margin:12px 0 4px;color:#ffcf86">${Ic('clipboard')} Zakázky <span style="font-weight:normal;opacity:.7;font-size:12px">(splněno ${sv.done} · každá 5. = +100 XP · výměna za 15 XP z dílny)</span></h4>`;
    h += sv.con.map((c, i) => `<div class="row"><span class="nm">${this.text(c)}${bar(Math.min(c.p, c.g), c.g, '#8fe38a')}<span style="font-size:12px;opacity:.75">${Math.floor(Math.min(c.p, c.g) * 10) / 10} / ${c.g}${this.def(c).set ? ' · v jedné výpravě' : ''}</span></span><b style="color:#ffe14a;white-space:nowrap">+${c.xp} XP</b><button data-car="re:${i}" ${Perks.xp() < 15 ? 'disabled' : ''}>Vyměnit</button></div>`).join('');
    h += `<h4 style="margin:12px 0 4px;color:#ffcf86">${Ic('star')} Mistrovství tříd</h4><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:6px">`;
    for (const [id, c] of Object.entries(CLASSES)) {
      const x = sv.cls[id] || 0, l = this.mastery(id), nx = MASTERY_XP[l];
      h += `<div style="background:rgba(255,255,255,.05);border-radius:8px;padding:6px 9px"><b style="color:${c.col}">${c.ic} ${c.n}</b> · úr. ${l}${l >= 5 ? ' ' + Ic('star') + ' Mistr' : ''}${bar(nx ? x - MASTERY_XP[l - 1] : 1, nx ? nx - MASTERY_XP[l - 1] : 1, c.col)}<span style="font-size:11.5px;opacity:.8">${nx ? `${x}/${nx} XP → ${this.masteryText(id, l + 1)}` : 'Mistrovství dokončeno'}</span></div>`;
    }
    h += '</div>';
    h += `<h4 style="margin:12px 0 4px;color:#ffcf86">${Ic('gift')} Odměny za hodnosti</h4><div style="font-size:13px;columns:2;column-gap:18px">` + Object.entries(CAREER_REWARDS).map(([k, w]) => `<div style="${+k <= rk.r ? 'color:#8fe38a' : 'opacity:.6'}">${+k <= rk.r ? Ic('check') : Ic('lock')} ${k}. ${w.d}</div>`).join('') + '</div>';
    h += `<h4 style="margin:12px 0 4px;color:#ffcf86">${Ic('chart')} Statistiky</h4><div style="font-size:13px;opacity:.9">Výprav ${st.runs || 0} · ujeto ${(st.km || 0).toFixed(1)} km · nejdál ${(st.best || 0).toFixed(2)} km · bandité ${st.bandit || 0} · kojoti ${st.coyote || 0} · bedny ${st.drop || 0} · poklady ${st.treasure || 0} · vraky ${st.wreck || 0} · noci ${st.night || 0} · oživení ${st.revive || 0}</div>`;
    $('career').innerHTML = h;
    $('career').onclick = (e) => {
      const b = e.target.closest('[data-car]'); if (!b) return; const a = b.dataset.car;
      if (a.startsWith('re:') && this.reroll(+a.slice(3))) { Sfx.click && Sfx.click(); this.render(); Game.renderPerks(); }
      else if (a.startsWith('tal:') && this.talBuy(a.slice(4))) { Sfx.coin && Sfx.coin(); this.render(); }
      else if (a === 'treset' && confirm('Vrátit všechny talentové body?')) { this.talReset(); Sfx.click && Sfx.click(); this.render(); }
    };
    if ($('careerBtnSub')) $('careerBtnSub').innerHTML = `${rk.r}. ${this.title(rk.r)}${this.talPts() ? ' · ' + Ic('tree') + this.talPts() : ''}`;
  },
};
window.Career = Career;
