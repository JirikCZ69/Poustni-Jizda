// odysea.js – „Pouštní odysea“ (dřív Hrát sám): třídy postav, pomalé léčení, zásobovací bedny z letadla,
// vzácné předměty (defibrilátor, lepení pneu, energiťák) a koop pro dva až čtyři kámoše s oživováním
const CLASSES = {
  mechanik: { ic: '🔧', n: 'Mechanik', col: '#ffb347', d: ['Píchlé kolo opraví na místě (drž E na kole)', 'Opravná sada opraví 2× víc', 'Díly se opotřebují o 30 % pomaleji', 'Koop: opraví auto kámošovi (opravná sada na jeho auto)'] },
  medik: { ic: '⛑', n: 'Zdravotník', col: '#ff6a6a', d: ['Léčí se 3× rychleji', 'Lékárnička léčí +100 místo +50', 'Koop: oživí kámoše 2× rychleji a má navíc jedno vlastní oživení', 'Koop: lékárničkou vyléčí kámoše'] },
  strelec: { ic: '🎯', n: 'Pistolník', col: '#ff8a5a', d: ['+50 % poškození všech zbraní', 'Začíná s pistolí a 24 náboji', 'Bandité z něj padá víc nábojů', 'Koop: kryje kámoše, když opravuje'] },
  kaskader: { ic: '🏎', n: 'Kaskadér', col: '#7fe8ff', d: ['Smrtelná bouračka až o 25 km/h později', 'Auto dostává o 35 % menší poškození', 'Spotřeba benzínu −15 %', 'Koop: nejlepší řidič konvoje'] },
  mrchozrout: { ic: '🎒', n: 'Mrchožrout', col: '#c08aff', d: ['V každé budově +2 věci navíc', 'Lepší šance na vzácné díly', '+4 místa v kufru, +50 % šrotu', 'Vzácné věci svítí do dálky'] },
};
const ODY_NEW = { defib: 1, tirekit: 1, energy: 1 };   // nové zásoby (definice v SUPPLIES níže)
SUPPLIES.defib = { name: 'Defibrilátor (oživení)', cat: 'defib', value: 40 };
SUPPLIES.tirekit = { name: 'Lepení na pneu', cat: 'tirekit', value: 7 };
SUPPLIES.energy = { name: 'Energiťák (+25 zdraví, rychlý běh)', cat: 'energy', value: 5 };

const Odysea = {
  cls: U.store.get('pj_cls', 'mechanik'),
  coop: false, drops: [], nextDrop: 0, teamRev: 1, ownRev: 0, energyT: 0, downT: 0, convoyKm: 0,
  has(c) { return this.cls === c; },
  setCls(c) { if (CLASSES[c]) { this.cls = c; U.store.set('pj_cls', c); } },

  // ---------- volba třídy (před hrou i v koop lobby) ----------
  pickHtml(sel) {
    return '<div class="odyCls">' + Object.entries(CLASSES).map(([id, c]) => `<button class="odyC${(sel || this.cls) === id ? ' on' : ''}" data-cls="${id}" style="--cc:${c.col}"><span class="ic">${c.ic}</span><b>${c.n}</b><ul>${c.d.map(x => `<li>${x}</li>`).join('')}</ul></button>`).join('') + '</div>';
  },
  openPick(onGo) {
    const box = $('odyPick');
    const render = () => {
      box.innerHTML = `<div class="pbox odyBox"><h2>POUŠTNÍ ODYSEA</h2><div class="odySub">Poskládej auto, přežij poušť a dojeď co nejdál. Vyber si, kým budeš:</div>${this.pickHtml()}` +
        `<div class="odyBtns"><button class="btn" data-ody="go">▶ Vyrazit sám</button><button class="btn alt" data-ody="coop">🤝 Koop s kámoši</button><button class="btn alt" data-ody="close">Zpět</button></div></div>`;
    };
    box.onclick = (e) => {
      const c = e.target.closest('[data-cls]'); if (c) { this.setCls(c.dataset.cls); Sfx.click && Sfx.click(); render(); return; }
      const b = e.target.closest('[data-ody]'); if (!b) return;
      const a = b.dataset.ody; box.style.display = 'none';
      if (a === 'go') onGo();
      else if (a === 'coop') { Sfx.init(); Net.mode = 'coop'; Game.openLobby(); if (Net.isHost) Net.setMode('coop'); }
    };
    render(); box.style.display = 'flex';
  },

  // ---------- začátek hry ----------
  begin(coop) {
    this.coop = !!coop; this.drops.forEach(d => this.removeDrop(d)); this.drops = [];
    this.nextDrop = 0; this.teamRev = 1; this.ownRev = this.has('medik') ? 1 : 0; this.energyT = 0; this.downT = 0; this.convoyKm = 0;
    Player.hurtT = 0; Player.downed = false;
    if (this.has('strelec')) { Weapons.add('pistol'); Weapons.ammo.ammo_pistol = (Weapons.ammo.ammo_pistol || 0) + 24; }
    Game.msg(`${CLASSES[this.cls].ic} Hraješ za: ${CLASSES[this.cls].n}`, 'good');
  },
  trunkBonus() { return this.has('mrchozrout') ? 4 : 0; },
  scrapMul() { return this.has('mrchozrout') ? 1.5 : 1; },
  wearMul() { return this.has('mechanik') ? 0.7 : 1; },
  fatalBonus() { return this.has('kaskader') ? 7 : 0; },
  carDmgMul() { return this.has('kaskader') ? 0.65 : 1; },
  consMul() { return this.has('kaskader') ? 0.85 : 1; },
  gunMul() { return this.has('strelec') ? 1.5 : 1; },
  healAmt() { return this.has('medik') ? 100 : 50; },
  repairMul() { return this.has('mechanik') ? 2 : 1; },
  runMul() { return this.energyT > 0 ? 1.45 : 1; },
  // věci navíc v budově pro Mrchožrouta (náhodně mimo generátor světa, ať mají kámoši v koopu stejný svět)
  bonusLoot(type, km) {
    if (!this.has('mrchozrout') || !Game.playing) return [];
    const out = [];
    for (let i = 0; i < 2; i++) out.push(Items.rollOne(U.pickWeighted(Math.random(), [['medkit', 2], ['tirekit', 1.5], ['energy', 1.5], ['repairkit', 1.5], ['engine', 1], ['tire', 1], ['ammo_pistol', 1], ['defib', 0.25]]), km, Math.random, 0.6));
    return out;
  },

  // ---------- každý snímek ----------
  update(dt, km) {
    if (this.energyT > 0) this.energyT -= dt;
    // pomalé léčení: 4 s po zranění se začne doplňovat zdraví (Zdravotník 3× rychleji)
    if (Player.alive && Player.health < Player.maxHealth) {
      Player.hurtT = (Player.hurtT || 0) + dt;
      if (Player.hurtT > 4) Player.health = Math.min(Player.maxHealth, Player.health + dt * (this.has('medik') ? 4.5 : 1.5) * (this.energyT > 0 ? 1.5 : 1));
    }
    this.updateDrops(dt, km);
    if (this.coop) this.updateCoop(dt, km);
  },

  // ---------- zásobovací bedny ----------
  // pozice beden jsou dané seedem světa → v koopu padají všem na stejné místo (každý si z ní vezme svůj loot)
  dropS(k) { return 1100 + k * 1300 + U.hash(k, 77, Game.seed || 1) * 500; },
  roadAt(s) {
    const P = World.pts; if (!P || !P.length || P[P.length - 1].s < s) return null;
    let lo = 0, hi = P.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (P[m].s < s) lo = m; else hi = m; }
    const a = P[lo], b = P[hi], t = (s - a.s) / Math.max(0.01, b.s - a.s);
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, dx: b.x - a.x, dz: b.z - a.z };
  },
  updateDrops(dt, km) {
    const s = km * 1000, k = this.nextDrop, ds = this.dropS(k);
    if (s > ds - 450) {
      const r = this.roadAt(ds);
      if (r) {
        this.nextDrop++;
        const l = Math.hypot(r.dx, r.dz) || 1, side = U.hash(k, 3, Game.seed || 1) < 0.5 ? -1 : 1, off = 14 + U.hash(k, 9, Game.seed || 1) * 18;
        const x = r.x - r.dz / l * off * side, z = r.z + r.dx / l * off * side;
        this.spawnDrop(x, z, k);
        Game.msg('📦 Letadlo shazuje zásobovací bednu – kousek před tebou u silnice! Hledej rudý kouř.', 'good');
        Sfx.tone && Sfx.tone(180, 1.6, 0.12, 'sawtooth');
      }
    }
    for (const d of this.drops) {
      if (d.y > d.gy) {
        d.y = Math.max(d.gy, d.y - dt * 7); d.sway += dt;
        d.g.position.set(d.x + Math.sin(d.sway * 0.8) * 1.2, d.y, d.z);
        d.chute.visible = true;
        if (d.y === d.gy) { d.chute.visible = false; Sfx.burst && Sfx.burst(0.2, 200, 0.25, 'lowpass'); }
      }
      d.beam.material.opacity = d.opened ? 0 : 0.28 + Math.sin(performance.now() / 300) * 0.08;
      // rudý kouř z dýmovnice
      if (!d.opened && d.y === d.gy) {
        d.smT -= dt;
        if (d.smT <= 0) { d.smT = 0.12; const p = d.smoke[d.smI++ % d.smoke.length]; p.life = 1; p.s.position.set(d.x + 0.6, d.gy + 0.8, d.z + 0.4); p.s.visible = true; }
      }
      for (const p of d.smoke) {
        if (p.life <= 0) continue;
        p.life -= dt * 0.22; p.s.position.y += dt * 3.2; p.s.position.x += dt * 1.1;
        const sc = 1.2 + (1 - p.life) * 7; p.s.scale.set(sc, sc, 1); p.s.material.opacity = Math.max(0, p.life) * 0.55;
        if (p.life <= 0) p.s.visible = false;
      }
    }
    // daleko za hráčem → pryč
    for (const d of this.drops.slice()) if (d.s < s - 900) this.removeDrop(d);
  },
  spawnDrop(x, z, k) {
    const sc = Game.scene, gy = World.groundAt(x, z), g = new THREE.Group();
    const wood = U.mat(0x8a6238), dark = U.mat(0x3a2a18), mil = U.mat(0x4a5a3a);
    const box = (w, h, d, px, py, pz, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.castShadow = true; g.add(o); return o; };
    box(1.2, 0.9, 1.2, 0, 0.45, 0, mil);
    for (const sx of [-0.61, 0.61]) { box(0.04, 0.92, 1.24, sx, 0.45, 0, wood); }
    box(1.24, 0.08, 1.24, 0, 0.92, 0, dark);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.35), new THREE.MeshBasicMaterial({ map: U.textTexture('ZÁSOBY', 256, 128, '#f2e6c8', '#3a2a18') }));
    lab.position.set(0, 0.5, 0.605); g.add(lab);
    // padák
    const chute = new THREE.Group();
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 16; const c2 = cv.getContext('2d');
    for (let i = 0; i < 8; i++) { c2.fillStyle = i % 2 ? '#e8e2d0' : '#d04a2a'; c2.fillRect(i * 16, 0, 16, 16); }
    const cm = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide }));
    cm.position.y = 6.5; chute.add(cm);
    const lm = new THREE.LineBasicMaterial({ color: 0x2a2a2a }), lg = new THREE.BufferGeometry(), lp = [];
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; lp.push(0, 0.95, 0, Math.cos(a) * 2.6, 8.1, Math.sin(a) * 2.6); }
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); chute.add(new THREE.LineSegments(lg, lm));
    g.add(chute);
    // vysoký světelný sloup, ať je bedna vidět zdálky
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 60, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4a2a, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.position.set(x, gy + 30, z); sc.add(beam);
    const smoke = [];
    if (!this._smTex) { const s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), gr = q.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); this._smTex = new THREE.CanvasTexture(s); }
    for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this._smTex, color: 0xd8402a, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; sc.add(s); smoke.push({ s, life: 0 }); }
    const y0 = gy + 110;
    g.position.set(x, y0, z); sc.add(g);
    this.drops.push({ k, x, z, gy, y: y0, g, chute, beam, smoke, smT: 0, smI: 0, sway: 0, opened: false, s: this.dropS(k) });
  },
  removeDrop(d) {
    const sc = Game.scene; sc.remove(d.g); sc.remove(d.beam); for (const p of d.smoke) sc.remove(p.s);
    const i = this.drops.indexOf(d); if (i >= 0) this.drops.splice(i, 1);
  },
  dropNear(x, z) { for (const d of this.drops) if (!d.opened && d.y === d.gy && Math.hypot(d.x - x, d.z - z) < 2.6) return d; return null; },
  openDrop(d) {
    d.opened = true; Sfx.coin && Sfx.coin();
    const km = (Game.maxS / 1000) + 3, R = Math.random;
    const loot = [
      Items.rollOne(U.pickWeighted(R(), [['engine', 3], ['gearbox', 1.5], ['tire', 2], ['radiator', 1], ['battery', 1], ['tank', 1]]), km, R, 1),
      R() < 0.3 ? ['defib', {}] : Items.rollOne(U.pickWeighted(R(), [['w_smg', 1], ['w_sniper', 1], ['w_shotgun', 1.5], ['ammo_rifle', 2], ['ammo_shotgun', 2]]), 9, R, 0),
      [U.pickWeighted(R(), [['medkit', 3], ['tirekit', 2], ['energy', 2], ['repairkit', 2]]), {}],
    ];
    if (this.has('mrchozrout')) loot.push(Items.rollOne(U.pickWeighted(R(), [['cosm', 1], ['medkit', 1], ['repairkit', 1]]), km, R, 0.5));
    loot.forEach(([t, dd], i) => { const a = i / loot.length * Math.PI * 2, x = d.x + Math.cos(a) * 1.6, z = d.z + Math.sin(a) * 1.6; Items.spawn(t, x, World.groundAt(x, z), z, dd); });
    Game.msg('📦 Bedna otevřená! Kolem leží vzácné věci.', 'good');
    if (d.g.children[2]) d.g.children[2].visible = false;
  },

  // ---------- použití nových předmětů ----------
  useEnergy() { Player.health = Math.min(Player.maxHealth, Player.health + 25); this.energyT = 30; Game.msg('⚡ Energiťák: +25 zdraví a 30 s rychlý běh', 'good'); Sfx.install && Sfx.install(); },
  fixTire(car, i, cond, why) {
    const t = car.tires[i]; if (!t) return false;
    if (t.cond >= cond) { Game.msg('Tohle kolo je v pořádku', 'warn'); return false; }
    if (car.speed > 0.5) { Game.msg('Auto musí stát', 'warn'); return false; }
    t.cond = cond; Sfx.ratchet && Sfx.ratchet(); Game.msg(`${why}: kolo ${TIRE_NAMES[i]} zase drží (${cond} %)`, 'good');
    return true;
  },
  // nejhorší kolo (pro lepení z kufru)
  worstTire(car) { let w = 0; car.tires.forEach((t, i) => { if (t.cond < car.tires[w].cond) w = i; }); return w; },

  // ---------- koop ----------
  mates() { return Net.others(); },
  aliveMates() { return this.mates().filter(p => p.target && !p.target.dd); },
  // smrt v koopu: dokud žije kámoš, padneš jen „dolů“ a on tě může oživit
  tryDown(reason) {
    if (!this.coop || Player.downed || !this.aliveMates().length) return false;
    Player.downed = true; Player.alive = false; this.downT = 45; this.downReason = reason;
    Game.flash(0.7); Sfx.crash && Sfx.crash(0.4);
    Net.send({ t: 'cdown', reason });
    Game.msg('⛑ Jsi dole! Kámoš má 45 s, aby tě oživil.', 'bad');
    return true;
  },
  updateCoop(dt, km) {
    // konvoj: když jste u sebe, XP za kilometry ×1,5
    const near = this.mates().some(p => p.target && Math.hypot(p.target.cx - Player.x, p.target.cz - Player.z) < 150 && Math.hypot((p.target.in ? p.target.cx : p.target.px) - Player.x, (p.target.in ? p.target.cz : p.target.pz) - Player.z) < 150);
    this.convoy = near;
    if (near && km > (this._lastKm || 0)) this.convoyKm += km - (this._lastKm || 0);
    this._lastKm = km;
    if (Player.downed) {
      this.downT -= dt;
      $('downBar').style.display = 'block';
      $('downBar').innerHTML = `⛑ <b>JSI DOLE</b> – kámoš tě může oživit · vykrvácíš za <b>${Math.ceil(Math.max(0, this.downT))} s</b><br><span style="font-size:13px;opacity:.8">oživení: ${this.revInfo()}</span>`;
      Game.camera.rotation.z = U.lerp(Game.camera.rotation.z, 1.2, dt * 2);
      if (this.downT <= 0 || !this.aliveMates().length) this.finalDeath(this.downReason || 'Vykrvácel jsi');
    } else $('downBar').style.display = 'none';
    // kámoš dole → upozornění a vzdálenost
    const dn = this.mates().filter(p => p.target && p.target.dn && !p.target.dd);
    $('mateAlert').style.display = dn.length && Player.alive ? 'block' : 'none';
    if (dn.length && Player.alive) $('mateAlert').innerHTML = dn.map(p => `⛑ <b style="color:${SLOT_COL[p.slot]}">${this.esc(p.nick)}</b> je dole – ${Math.round(Math.hypot(this.matePos(p).x - Player.x, this.matePos(p).z - Player.z))} m · oživení: ${this.revInfo()}`).join('<br>');
    // konec hry: všichni mrtví
    if (!this._over && this.deadFinal && this.mates().every(p => p.target && p.target.dd)) this.gameOver();
  },
  esc(t) { return String(t).replace(/[<>&]/g, ''); },
  matePos(p) { const t = p.target || {}; return t.in ? { x: t.cx, z: t.cz } : { x: t.px, z: t.pz }; },
  revInfo() {
    const defib = Game.trunk.filter(it => it.type === 'defib').length + (Player.held && Player.held.type === 'defib' ? 1 : 0);
    const parts = [];
    if (this.teamRev > 0) parts.push('1× zdarma');
    if (this.ownRev > 0) parts.push('Zdravotník 1×');
    if (defib) parts.push(defib + '× defibrilátor');
    return parts.length ? parts.join(', ') : '<span style="color:#ff6a50">žádné – sežeňte defibrilátor!</span>';
  },
  // na kámoše se dá mířit (oživit, vyléčit, podat věc, opravit auto)
  mateTarget(eye, dir) {
    let best = null;
    for (const p of this.mates()) {
      const t = p.target; if (!t || t.dd) continue;
      const pos = this.matePos(p), dx = pos.x - eye.x, dz = pos.z - eye.z, d = Math.hypot(dx, dz);
      if (d < 3 && (dx * dir.x + dz * dir.z) / (d * Math.hypot(dir.x, dir.z) || 1) > 0.55 && (!best || d < best.d)) best = { kind: 'mate', p, d };
      const cd = Math.hypot(t.cx - eye.x, t.cz - eye.z);
      if (!t.ex && cd < 4.5 && (!best || best.kind !== 'mate') && Player.held && Player.held.type === 'repairkit' && this.has('mechanik')) best = { kind: 'mateCar', p, d: cd };
    }
    return best;
  },
  mateAction(t) {
    const p = t.p, held = Player.held, nm = `<b style="color:${SLOT_COL[p.slot]}">${this.esc(p.nick)}</b>`;
    if (t.kind === 'mateCar') return { text: `<b>E</b> opravit auto kámoše ${nm} (opravná sada)`, run: () => { Net.send({ t: 'cfix', to: p.slot }); Player.consumeHeld(); Sfx.install(); Game.msg('Auto kámoše opraveno 🔧', 'good'); } };
    if (p.target.dn) return { text: `<b>Drž E</b> – oživit ${nm} (${this.revInfo()})`, hold: true, time: this.has('medik') ? 1.5 : 3.2 };
    if (held && held.type === 'medkit') return { text: `<b>E</b> vyléčit ${nm} lékárničkou`, run: () => { Net.send({ t: 'cheal', to: p.slot, n: this.healAmt() }); Player.consumeHeld(); Sfx.install(); Game.msg(`Vyléčil jsi ${this.esc(p.nick)} (+${this.healAmt()})`, 'good'); } };
    if (held) return { text: `<b>E</b> podat kámošovi ${nm}: <span style="color:${Items.color(held)}">${Items.label(held)}</span>`, run: () => { Net.send({ t: 'cgive', to: p.slot, type: held.type, data: held.data }); Player.consumeHeld(); Sfx.pickup(); Game.msg('Podáno 🤝', 'good'); } };
    return { text: `${nm} · ${Math.round((p.target.hp || 0) * 100)} % zdraví${p.target.cl && CLASSES[p.target.cl] ? ' · ' + CLASSES[p.target.cl].ic + ' ' + CLASSES[p.target.cl].n : ''}` };
  },
  // oživení: nejdřív společné zdarma, pak vlastní Zdravotníka, pak defibrilátor z ruky nebo z kufru
  revive(p) {
    let how = null;
    if (this.teamRev > 0) { this.teamRev = 0; Net.send({ t: 'crevused' }); how = 'zdarma'; }
    else if (this.ownRev > 0) { this.ownRev--; how = 'Zdravotník'; }
    else if (Player.held && Player.held.type === 'defib') { Player.consumeHeld(); how = 'defibrilátor'; }
    else { const i = Game.trunk.findIndex(it => it.type === 'defib'); if (i >= 0 && Math.hypot(Game.car.x - Player.x, Game.car.z - Player.z) < 40) { Game.trunk.splice(i, 1); how = 'defibrilátor z kufru'; } }
    if (!how) { Game.msg('Nemáš čím oživit – sežeň defibrilátor (vzácný loot, zásobovací bedny)', 'bad'); return; }
    Net.send({ t: 'crevive', to: p.slot }); Sfx.tone(880, 0.3, 0.2, 'sine');
    Game.msg(`⛑ Oživil jsi ${this.esc(p.nick)} (${how})!`, 'good');
  },
  onNet(d) {
    const me = Net.slot, from = Net.players[d.from];
    if (d.t === 'cdown') { if (from) Game.msg(`⛑ ${this.esc(from.nick)} je dole (${d.reason})! Doběhni ho oživit – drž E.`, 'bad'); }
    else if (d.t === 'crevused') this.teamRev = 0;
    else if (d.to !== me) return;
    else if (d.t === 'crevive' && Player.downed) {
      Player.downed = false; Player.alive = true; Player.health = Math.round(Player.maxHealth * 0.5); Player.hurtT = 0;
      Game.camera.rotation.z = 0; $('downBar').style.display = 'none'; $('death').style.display = 'none';
      Game.msg(`⛑ ${from ? this.esc(from.nick) : 'Kámoš'} tě oživil!`, 'good'); Game.lock();
    } else if (d.t === 'cheal' && Player.alive) { Player.health = Math.min(Player.maxHealth, Player.health + (+d.n || 50)); Game.msg(`⛑ ${from ? this.esc(from.nick) : 'Kámoš'} tě vyléčil`, 'good'); }
    else if (d.t === 'cgive' && typeof d.type === 'string' && ITEM_DEFS[d.type]) {
      const it = Items.make(d.type, d.data && typeof d.data === 'object' ? d.data : {});
      if (it.def.cat === 'weapon') Game.msg(Weapons.add(it.def.id), 'good');
      else if (it.def.cat === 'ammo') { Weapons.ammo[it.type] = (Weapons.ammo[it.type] || 0) + it.data.amount; Game.msg(`+${it.data.amount} ks: ${it.def.name}`, 'good'); }
      else if (!Player.held && Player.alive && !Game.inCar) Player.hold(it);
      else if (Game.trunk.length < Game.trunkCap()) Game.trunk.push(it);
      else { const [x, z] = Game.feet(); Items.putDown(it, x, World.groundAt(x, z), z); }
      Game.msg(`🤝 ${from ? this.esc(from.nick) : 'Kámoš'} ti podal: ${Items.name(it)}`, 'good');
    } else if (d.t === 'cfix') {
      const c = Game.car; c.body = Math.min(100, c.body + 45 * 1.5); c.tires.forEach(t => { if (t.cond < 60) t.cond = 60; });
      if (c.slots.radiator) c.slots.radiator.cond = Math.min(100, c.slots.radiator.cond + 40);
      c.wrecked = false; Game.msg(`🔧 ${from ? this.esc(from.nick) : 'Kámoš'} ti opravil auto`, 'good');
    }
  },
  finalDeath(reason) {
    Player.downed = false; this.deadFinal = true; $('downBar').style.display = 'none';
    Net.send({ t: 'cdead', reason });
    if (this.mates().every(p => p.target && p.target.dd)) return this.gameOver(reason);
    $('deathReason').textContent = reason; $('deathDist').textContent = `Dojel jsi ${(Game.maxS / 1000).toFixed(2)} km`;
    $('deathXp').textContent = 'Kámoši jedou dál – hra skončí, až padnou všichni.';
    $('btnRespawn').style.display = 'none'; $('btnRestart').style.display = 'none';
    setTimeout(() => { $('death').style.display = 'flex'; if (document.exitPointerLock) document.exitPointerLock(); }, 1200);
  },
  gameOver(reason) {
    if (this._over) return; this._over = true;
    const km = Game.maxS / 1000, xp = Math.round(km * 10 + this.convoyKm * 5) + Game.stage * 15;
    Perks.addXp(xp); Account.run(km, true);
    if (km > Game.best) { Game.best = km; U.store.set('pj_best', km); }
    $('death').style.display = 'none';
    const rows = [{ me: true, slot: Net.slot, nick: Game.nick(), km }].concat(this.mates().map(p => ({ slot: p.slot, nick: p.nick, km: p.km || 0 }))).sort((a, b) => b.km - a.km)
      .map(q => ({ me: q.me, col: SLOT_COL[q.slot], cells: [this.esc(q.nick), q.km.toFixed(2) + ' km'] }));
    Game.showResults({ win: km > 3, title: 'KONEC VÝPRAVY', text: `${reason ? reason + '. ' : ''}Spolu jste dojeli ${Math.max(...rows.map(r => parseFloat(r.cells[1]))).toFixed(2)} km. Konvoj (spolu do 150 m): ${this.convoyKm.toFixed(2)} km → bonus XP.`,
      cols: ['Hráč', 'Dojeto'], rows, reward: `<div class="rwd"><span>⭐ +${xp} XP do dílny</span></div>`, buttons: [{ label: 'Zpět do menu', fn: () => location.reload() }] });
  },
};
window.Odysea = Odysea;
