// odyhub.js – obrazovka Pouštní odysey (jako garáže ostatních módů): ve stodole stojí tvoje auto a tvoje postava,
// vlevo volba třídy, vpravo kariéra a dílna, dole start (sám / koop). Kariéra a dílna patří jen k Odysei, proto jsou tady.
const ODY_HOLD = { mechanik: 'i:repairkit', medik: 'i:medkit', strelec: 'w:pistol', kaskader: 'i:energy', mrchozrout: 'i:gold', zved: 'i:map' };

const OdyHub = {
  active: false, tab: 'career',

  open() {
    this.active = true; Sfx.init();
    $('menu').style.display = 'none'; $('odyHub').style.display = 'block';
    if (!this.sc) this.build();
    this.showCar(); this.showAvatar(); this.render();
  },
  close(toMenu) {
    this.active = false; this._drag = null; $('odyHub').style.display = 'none';
    if (toMenu !== false) $('menu').style.display = 'flex';
  },

  // ---------- scéna: stodola, otevřená vrata do pouště při západu slunce ----------
  build() {
    const sc = this.sc = new THREE.Scene();
    sc.background = new THREE.Color(0x1a120a); sc.fog = new THREE.Fog(0x1a120a, 18, 46);
    sc.add(new THREE.HemisphereLight(0xffe2b8, 0x3a2412, 0.55));
    const sun = new THREE.DirectionalLight(0xffa860, 1.0); sun.position.set(6, 7, 16); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 50 }); sun.shadow.bias = -0.0005; sc.add(sun); sc.add(sun.target);
    const lamp = new THREE.PointLight(0xffb060, 0.9, 16, 1.6); lamp.position.set(-2.5, 4.2, -2); sc.add(lamp);
    this.lamp = lamp;
    const cv = (w, h, draw, rep) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; };
    const mesh = (geo, mat, x, y, z, rx, ry, rz) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = true; o.receiveShadow = true; sc.add(o); return o; };
    const L = (c, m) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, m || {}));
    // podlaha: udusaná hlína se slámou
    const dirt = cv(512, 512, (g, w, h) => {
      g.fillStyle = '#6a4a2a'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? 'rgba(90,62,34,.5)' : 'rgba(130,96,58,.45)'; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3); }
      g.lineWidth = 1.5; for (let i = 0; i < 700; i++) { const x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28, l = 6 + Math.random() * 14; g.strokeStyle = `rgba(${210 + Math.random() * 40},${170 + Math.random() * 40},90,${0.35 + Math.random() * 0.4})`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    }, [4, 4]);
    mesh(new THREE.PlaneGeometry(30, 30), L(0xffffff, { map: dirt }), 0, 0, 0, -Math.PI / 2).castShadow = false;
    // stěny z prken (vrata vpředu otevřená – za nimi poušť)
    const plank = cv(256, 256, (g, w, h) => {
      for (let x = 0; x < w; x += 32) { const v = 120 + Math.random() * 40; g.fillStyle = `rgb(${v + 30},${v - 20},${v - 50})`; g.fillRect(x, 0, 32, h); g.fillStyle = 'rgba(30,15,5,.6)'; g.fillRect(x + 30, 0, 2, h);
        for (let k = 0; k < 6; k++) { g.strokeStyle = 'rgba(60,30,10,.25)'; g.beginPath(); const xx = x + 4 + Math.random() * 24; g.moveTo(xx, 0); g.bezierCurveTo(xx + 3, h * 0.3, xx - 3, h * 0.6, xx, h); g.stroke(); }
        g.fillStyle = 'rgba(20,10,4,.7)'; g.fillRect(x + 14, 30 + Math.random() * 10, 3, 3); g.fillRect(x + 14, h - 40, 3, 3); }
    }, [5, 1]);
    const wallM = L(0xc07050, { map: plank }), W = 7, D = 9, H = 5;
    mesh(new THREE.PlaneGeometry(W * 2, H), wallM, 0, H / 2, -D);
    mesh(new THREE.PlaneGeometry(D * 2, H), wallM, -W, H / 2, 0, 0, Math.PI / 2);
    mesh(new THREE.PlaneGeometry(D * 2, H), wallM, W, H / 2, 0, 0, -Math.PI / 2);
    for (const s of [-1, 1]) mesh(new THREE.PlaneGeometry(W - 3.2, H), wallM, s * (W + 3.2) / 2, H / 2, D, 0, Math.PI);
    mesh(new THREE.PlaneGeometry(6.4, H - 4.1), wallM, 0, 4.1 + (H - 4.1) / 2, D, 0, Math.PI);
    // otevřená vrata (křídla), za nimi poušť se zapadajícím sluncem
    const doorM = L(0xa85a3a, { map: plank });
    for (const s of [-1, 1]) { const d = mesh(new THREE.BoxGeometry(3.2, 4.0, 0.12), doorM, s * 4.6, 2.0, D + 1.4, 0, s * 1.1); d.castShadow = true; }
    const sky = cv(1024, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h * 0.62); gr.addColorStop(0, '#3a2a5a'); gr.addColorStop(0.45, '#e86a3a'); gr.addColorStop(1, '#ffd27a'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#fff1c4'; g.beginPath(); g.arc(w * 0.62, h * 0.56, 46, 0, 7); g.fill();
      g.fillStyle = '#a8522a'; g.beginPath(); g.moveTo(0, h * 0.62); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * (0.55 + Math.sin(x * 0.012) * 0.04 + Math.sin(x * 0.031) * 0.02)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
      g.fillStyle = '#d98a3a'; g.fillRect(0, h * 0.64, w, h); g.fillStyle = '#c47a34'; for (let i = 0; i < 40; i++) g.fillRect(Math.random() * w, h * (0.66 + Math.random() * 0.3), 30 + Math.random() * 80, 3);
      g.fillStyle = '#3a2414'; for (const x of [0.15, 0.8, 0.9]) { const X = w * x, Y = h * 0.66; g.fillRect(X, Y - 60, 12, 60); g.fillRect(X - 18, Y - 44, 18, 8); g.fillRect(X - 18, Y - 60, 8, 20); g.fillRect(X + 12, Y - 36, 16, 8); g.fillRect(X + 22, Y - 52, 8, 20); }
    });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshBasicMaterial({ map: sky, fog: false })); back.position.set(0, 6, D + 14); back.rotation.y = Math.PI; sc.add(back);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 16), L(0xd98a3a)); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.01, D + 7); ground.receiveShadow = true; sc.add(ground);
    // trámy a seník
    const beam = L(0x5a3a22);
    for (const z of [-6, -2, 2, 6]) mesh(new THREE.BoxGeometry(W * 2, 0.3, 0.3), beam, 0, H - 0.2, z);
    for (const x of [-W + 0.2, W - 0.2]) for (const z of [-6, -2, 2, 6]) mesh(new THREE.BoxGeometry(0.3, H, 0.3), beam, x, H / 2, z);
    const hay = cv(256, 128, (g, w, h) => { g.fillStyle = '#c8a050'; g.fillRect(0, 0, w, h); g.lineWidth = 1.4; for (let i = 0; i < 900; i++) { const x = Math.random() * w, y = Math.random() * h; g.strokeStyle = `rgba(${220 + Math.random() * 30},${180 + Math.random() * 40},${80 + Math.random() * 40},.8)`; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 18, y + (Math.random() - 0.5) * 6); g.stroke(); } g.fillStyle = 'rgba(90,60,20,.7)'; g.fillRect(w * 0.3, 0, 4, h); g.fillRect(w * 0.7, 0, 4, h); });
    const hayM = L(0xffffff, { map: hay });
    for (const [x, y, z, ry] of [[-5.6, 0.45, -7.6, 0], [-4.2, 0.45, -7.7, 0.05], [-5.0, 1.35, -7.6, -0.04], [-5.8, 0.45, -6.4, 1.57], [5.4, 0.45, -7.5, 0.1], [5.6, 1.35, -7.4, 0.06], [4.0, 0.45, -7.8, 0], [-5.8, 0.45, 3.5, 1.5]]) mesh(new THREE.BoxGeometry(1.4, 0.9, 0.9), hayM, x, y, z, 0, ry);
    // ponk s nářadím, sudy, pneumatiky, kanystr
    mesh(new THREE.BoxGeometry(3, 0.12, 1), L(0x7a5232), 4.9, 1.0, -3, 0, Math.PI / 2);
    for (const [dx, dz] of [[-0.4, -1.3], [0.4, -1.3], [-0.4, 1.3], [0.4, 1.3]]) mesh(new THREE.BoxGeometry(0.1, 1.0, 0.1), beam, 4.9 + dx, 0.5, -3 + dz);
    mesh(new THREE.BoxGeometry(0.5, 0.3, 0.3), L(0xc0281e), 4.8, 1.21, -3.6); mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), L(0x888888), 4.9, 1.1, -2.4, 0, 0, Math.PI / 2);
    for (const [x, z] of [[-5.9, -1], [-5.9, 0.0], [-5.1, -0.5]]) mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 14), L(x < -5.5 ? 0x4a5a3a : 0x8a3a1a), x, 0.55, z);
    for (let i = 0; i < 4; i++) mesh(new THREE.TorusGeometry(0.36, 0.14, 8, 18), L(0x1a1a1a), 5.6, 0.14 + i * 0.27, 3.4, Math.PI / 2);
    mesh(new THREE.BoxGeometry(0.35, 0.5, 0.2), L(0xc0281e), -4.6, 0.25, 2.4, 0, 0.4);
    // lucerna na trámu
    mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.6, 4), beam, -2.5, 4.5, -2);
    mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd08a }), -2.5, 4.15, -2).castShadow = false;
    // poletující prach ve světle
    const n = 160, pg = new THREE.BufferGeometry(), pp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pp[i * 3] = (Math.random() - 0.5) * 10; pp[i * 3 + 1] = Math.random() * 4; pp[i * 3 + 2] = (Math.random() - 0.3) * 12; }
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    this.dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffd8a0, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false })); sc.add(this.dust);
    this.cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 120);
    this.yaw = 0.55; this.pitch = 0.14; this.dist = 10.5;
    // otáčení myší a přiblížení kolečkem (jako v autosalonu)
    const c = Game.renderer.domElement;
    c.addEventListener('pointerdown', (e) => { if (this.active) this._drag = [e.clientX, e.clientY]; });
    addEventListener('pointerup', () => { this._drag = null; });
    addEventListener('pointermove', (e) => {
      if (!this.active || !this._drag) return;
      this.yaw -= (e.clientX - this._drag[0]) * 0.008; this.pitch = U.clamp(this.pitch + (e.clientY - this._drag[1]) * 0.004, 0.02, 0.8);
      this._drag = [e.clientX, e.clientY]; this.idle = 0;
    });
    c.addEventListener('wheel', (e) => { if (this.active) this.dist = U.clamp(this.dist + Math.sign(e.deltaY) * 0.6, 6, 15); }, { passive: true });
    $('odyHub').addEventListener('click', (e) => this.click(e));
    addEventListener('keydown', (e) => { if (this.active && e.code === 'Escape' && $('lobby').style.display !== 'flex') this.close(); });
  },
  showCar() {
    if (this.parts) { this.sc.remove(this.parts.root); for (const m of this.parts.mirrors || []) m.rt.dispose(); }
    const id = Dealer.sel();
    this.parts = CarModel.build(Dealer.car(id).paint, id, Dealer.skinSel());
    this.parts.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    this.parts.root.position.set(0, 0, 0); this.parts.root.rotation.y = 0.35;
    this.sc.add(this.parts.root);
  },
  showAvatar() {
    if (this.av) this.sc.remove(this.av);
    const g = this.av = Avatar.build(Avatar.look());
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.position.set(-1.9, 0, 1.4); g.rotation.y = 0.9;
    try { Avatar.hold(g, ODY_HOLD[Odysea.cls] || ''); } catch (e) { /* věc se nepovedla postavit – postava bude bez ní */ }
    this.sc.add(g);
  },

  // ---------- panely ----------
  render() {
    const esc = (t) => String(t).replace(/[<>&"]/g, '');
    const cs = Career.sv(), rk = Career.rankOf(cs.xp), xp = Perks.xp(), best = (cs.st && cs.st.best) || U.store.get('pj_best', 0) || 0;
    $('ohRank').innerHTML = `<div class="gLvl">${rk.r}</div><div><b>${esc(Game.nick())}</b> · ${esc(Career.title(rk.r))}<div class="gXp"><i style="width:${rk.next ? Math.min(100, rk.cur / rk.next * 100) : 100}%"></i></div><span>${rk.next ? `${rk.cur} / ${rk.next} XP do hodnosti ${rk.r + 1}` : 'nejvyšší hodnost'}</span></div>`;
    $('ohStat').innerHTML = `${Ic('flag')} nejdál <b>${(+best).toFixed(2)} km</b><br><span>${Ic('wrench')} ${xp} XP v dílně · výprav ${(cs.st && cs.st.runs) || 0}</span>`;
    // vlevo: třída
    const sel = CLASSES[Odysea.cls];
    let h = '<h3>Kým budeš</h3><div class="ohCls">' + Object.entries(CLASSES).map(([id, c]) => `<button class="${Odysea.cls === id ? 'on' : ''}" data-oh="cls:${id}" style="--cc:${c.col}"><span>${c.ic}</span><b>${c.n}</b><i>úr. ${Career.mastery(id)}</i></button>`).join('') + '</div>';
    h += `<div class="ohSel" style="--cc:${sel.col}"><b>${sel.ic} ${sel.n}</b> <span>${Ic('star')} mistrovství ${Career.mastery(Odysea.cls)}/5</span><ul>${sel.d.map(x => `<li>${x}</li>`).join('')}</ul></div>`;
    $('ohCls').innerHTML = h;
    // vpravo: kariéra / dílna
    const tal = Career.talPts(), canPerk = PERKS.some(p => !Perks.has(p.id) && xp >= p.cost);
    $('ohTabs').innerHTML = `<button class="gTab${this.tab === 'career' ? ' on' : ''}" data-oh="tab:career">${Ic('medal')} Kariéra${tal ? ` <b class="ohDot">${Ic('tree')}${tal}</b>` : ''}</button><button class="gTab${this.tab === 'perks' ? ' on' : ''}" data-oh="tab:perks">${Ic('wrench')} Dílna${canPerk ? ' <b class="ohDot">●</b>' : ''}</button>`;
    $('career').style.display = this.tab === 'career' ? '' : 'none'; $('perks').style.display = this.tab === 'perks' ? '' : 'none';
    if (this.tab === 'career') Career.render(); else Game.renderPerks();
  },
  click(e) {
    const b = e.target.closest('[data-oh]'); if (!b) { if (e.target.closest('#perks, #career')) setTimeout(() => this.active && this.renderTop(), 0); return; }
    const [a, v] = b.dataset.oh.split(':');
    Sfx.click && Sfx.click();
    if (a === 'cls') { Odysea.setCls(v); this.showAvatar(); this.render(); }
    else if (a === 'tab') { this.tab = v; this.render(); }
    else if (a === 'go') { this.close(false); Game.begin(); }
    else if (a === 'coop') { this.close(); Sfx.init(); Net.mode = 'coop'; Game.openLobby(); if (Net.isHost) Net.setMode('coop'); }
    else if (a === 'back') this.close();
  },
  // po nákupu v dílně / talentu se obnoví horní řádek a odznaky záložek (seznam si překreslí kariéra/dílna samy)
  renderTop() { const t = this.tab; this.render(); this.tab = t; },

  frame(dt) {
    this.idle = (this.idle || 0) + dt;
    if (this.idle > 4 && !this._drag) this.yaw += dt * 0.12;
    const t = performance.now() / 1000, cam = this.cam;
    cam.aspect = innerWidth / innerHeight;
    // auto a postava mají stát uprostřed volného místa mezi panely (pravý panel je širší než levý)
    const lw = $('ohCls').getBoundingClientRect().right, rw = innerWidth - $('odyHub').querySelector('.gRight').getBoundingClientRect().left;
    const off = innerWidth > 900 ? (rw - lw) / 2 : 0;
    cam.setViewOffset(innerWidth, innerHeight, off, 0, innerWidth, innerHeight);
    cam.updateProjectionMatrix();
    const cx = -0.6, cz = 0.5;
    cam.position.set(cx + Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist, 1.0 + Math.sin(this.pitch) * this.dist, cz + Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist);
    cam.lookAt(cx, 0.85, cz);
    // postava: dýchá, rozhlíží se, drží věc své třídy
    const g = this.av;
    if (g) {
      const u = g.userData;
      if (u.arms && !u.holdKind) u.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.5 + i * Math.PI) * 0.06; a.rotation.z = (i ? -1 : 1) * 0.06; });
      Avatar.pose(g, 0);
      if (u.body) u.body.position.y = Math.sin(t * 2.2) * 0.006;
      if (u.head) u.head.rotation.y = Math.sin(t * 0.5) * 0.35;
      Avatar.tick(g, t, 0.3);
    }
    this.lamp.intensity = 0.85 + Math.sin(t * 9) * 0.04 + Math.sin(t * 23) * 0.03;
    const p = this.dust.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * 0.05; if (y > 4) y = 0; p.setY(i, y); p.setX(i, p.getX(i) + Math.sin(t * 0.7 + i) * dt * 0.03); }
    p.needsUpdate = true;
    const r = Game.renderer; r.shadowMap.needsUpdate = true; r.render(this.sc, cam);
  },
};
window.OdyHub = OdyHub;
