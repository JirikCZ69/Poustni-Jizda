// avatar.js – vzhled postavy (co vidí kámoši): barvy, oblečení, pokrývka hlavy, obličej, záda.
// Vzácnější kousky se odemykají hodnostmi kariéry. Uloženo v pj_look (synchronizuje se k účtu).
const AV_SKIN = [['světlá', 0xf1c9a5], ['béžová', 0xe0ac7e], ['opálená', 0xc68a5e], ['hnědá', 0x9a6440], ['tmavá', 0x6a4028]];
const AV_COL = [
  ['písková', 0xc8a878], ['červená', 0xb8322a], ['modrá', 0x2a5ab0], ['zelená', 0x3a7a3a], ['olivová', 0x5a6040], ['černá', 0x222224], ['bílá', 0xeeeae2],
  ['oranžová', 0xe0701e], ['růžová', 0xd0608a], ['fialová', 0x6a3a9a], ['tyrkysová', 0x2a9a9a], ['hnědá', 0x6b4a2a], ['šedá', 0x7a7c80],
  ['neonová', 0x7aff2a, 15], ['krvavá', 0x7a0a14, 18], ['zlatá', 0xffc830, 30],
];
const AV_TOP = { tricko: ['Tričko', 1], vesta: ['Vesta s kapsami', 1], bunda: ['Bunda se zipem', 2], kosile: ['Pruhovaná košile', 3], kabat: ['Pouštní kabát', 6], pancir: ['Pancíř', 10] };
const AV_HAT = { none: ['Nic', 1], klobouk: ['Kovbojský klobouk', 1], ksiltovka: ['Kšiltovka', 1], satek: ['Šátek', 2], turban: ['Turban', 3], helma: ['Motorkářská helma', 5], pilot: ['Letecká čepice', 8], viking: ['Vikingská helma', 12], koruna: ['Koruna', 20], svatozar: ['Svatozář', 30] };
const AV_FACE = { none: ['Nic', 1], bryle: ['Sluneční brýle', 1], knir: ['Knír', 1], satek: ['Šátek přes pusu', 2], lyzarske: ['Lyžařské brýle', 4], maska: ['Plynová maska', 9], lebka: ['Maska lebky', 16] };
const AV_BACK = { none: ['Nic', 1], batoh: ['Batoh', 1], kanystr: ['Kanystr na zádech', 2], kytara: ['Kytara', 7], plast: ['Plášť', 13], kridla: ['Křídla', 22], raketa: ['Raketový batoh', 25] };
const AV_DEF = { skin: 2, shirt: 0, pants: 2, hatCol: 11, top: 'tricko', hat: 'klobouk', face: 'none', back: 'none' };

const Avatar = {
  look() { if (!this._lk) { this._lk = Object.assign({}, AV_DEF, U.store.get('pj_look', {})); } return this._lk; },
  save() { U.store.set('pj_look', this._lk); this.applyHands(); },
  // ochrana proti nesmyslům ze sítě / starým uloženým datům
  clean(l) {
    l = Object.assign({}, AV_DEF, l && typeof l === 'object' ? l : {});
    const ix = (v, n, d) => Number.isInteger(v) && v >= 0 && v < n ? v : d;
    return { skin: ix(l.skin, AV_SKIN.length, 2), shirt: ix(l.shirt, AV_COL.length, 0), pants: ix(l.pants, AV_COL.length, 2), hatCol: ix(l.hatCol, AV_COL.length, 11),
      top: AV_TOP[l.top] ? l.top : 'tricko', hat: AV_HAT[l.hat] ? l.hat : 'klobouk', face: AV_FACE[l.face] ? l.face : 'none', back: AV_BACK[l.back] ? l.back : 'none' };
  },
  need(kind, v) { return kind === 'col' ? (AV_COL[v][2] || 1) : ({ top: AV_TOP, hat: AV_HAT, face: AV_FACE, back: AV_BACK }[kind][v] || [0, 1])[1]; },
  open(kind, v) { return (typeof Career === 'undefined' ? 1 : Career.rank()) >= this.need(kind, v); },
  // ruce v první osobě v barvě oblečení
  applyHands() { const l = this.clean(this.look()); if (Hands.mats) { Hands.mats.skin.color.setHex(AV_SKIN[l.skin][1]); Hands.mats.sleeve.color.setHex(AV_COL[l.shirt][1]); } },

  // ---------- 3D postava (přední strana = +z, chodidla v 0) ----------
  build(look) {
    const l = this.clean(look), g = new THREE.Group();
    const M = (c) => U.mat(c), skin = M(AV_SKIN[l.skin][1]), cloth = M(AV_COL[l.shirt][1]), pants = M(AV_COL[l.pants][1]), hc = M(AV_COL[l.hatCol][1]);
    const dark = M(0x1a1a1a), metal = M(0x9a9ea2), gold = M(0xffc830);
    const box = (w, h, d, x, y, z, m, par, rx, ry, rz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = true; (par || g).add(o); return o; };
    const cyl = (r1, r2, h, x, y, z, m, par, rx, rz, seg) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 12), m); o.position.set(x, y, z); o.rotation.set(rx || 0, 0, rz || 0); o.castShadow = true; (par || g).add(o); return o; };
    const legs = [], arms = [];
    // tělo se dá naklánět (ležení, plazení) – vše kromě nohou je v body
    const body = new THREE.Group(); g.add(body);
    for (const sd of [-1, 1]) {
      const lp = new THREE.Group(); lp.position.set(sd * 0.12, 0.9, 0); g.add(lp); box(0.16, 0.82, 0.18, 0, -0.41, 0, pants, lp); box(0.18, 0.1, 0.24, 0, -0.85, 0.03, dark, lp); legs.push(lp);
      const ap = new THREE.Group(); ap.position.set(sd * 0.3, 1.5, 0); body.add(ap); box(0.12, 0.5, 0.14, 0, -0.25, 0, cloth, ap); box(0.1, 0.12, 0.11, 0, -0.56, 0, skin, ap); arms.push(ap);
    }
    box(0.48, 0.62, 0.26, 0, 1.22, 0, cloth, body);
    box(0.5, 0.06, 0.28, 0, 0.92, 0, dark, body);                                  // opasek
    box(0.08, 0.05, 0.02, 0, 0.92, 0.145, gold, body);
    // vrchní díl
    if (l.top === 'vesta') { const v = M(0x3a3a30); box(0.5, 0.5, 0.05, 0, 1.24, 0.13, v, body); for (const sx of [-0.12, 0.12]) box(0.12, 0.1, 0.03, sx, 1.12, 0.165, M(0x2a2a22), body); box(0.5, 0.5, 0.05, 0, 1.24, -0.13, v, body); }
    if (l.top === 'bunda') { box(0.5, 0.64, 0.28, 0, 1.22, 0, cloth, body); box(0.02, 0.6, 0.01, 0, 1.22, 0.145, metal, body); box(0.36, 0.08, 0.3, 0, 1.54, 0, cloth, body); }
    if (l.top === 'kosile') for (let i = 0; i < 5; i++) box(0.49, 0.04, 0.27, 0, 0.98 + i * 0.12, 0, M(0xf2f2ea), body);
    if (l.top === 'kabat') { const k = M(0x8a6a44); box(0.52, 0.66, 0.3, 0, 1.2, 0, k, body); for (const sx of [-0.13, 0.13]) box(0.2, 0.55, 0.3, sx, 0.62, 0, k, g); box(0.3, 0.1, 0.32, 0, 1.52, 0, k, body); }
    if (l.top === 'pancir') { const p = M(0x5a5e62); box(0.52, 0.42, 0.3, 0, 1.3, 0, p, body); for (const sx of [-0.31, 0.31]) box(0.18, 0.12, 0.2, sx, 1.5, 0, p, body); for (let i = 0; i < 3; i++) box(0.4, 0.06, 0.02, 0, 1.18 + i * 0.1, 0.16, metal, body); }
    // hlava
    const head = new THREE.Group(); head.position.set(0, 1.68, 0); body.add(head);
    box(0.26, 0.28, 0.26, 0, 0, 0, skin, head);
    for (const sx of [-0.06, 0.06]) box(0.04, 0.04, 0.01, sx, 0.03, 0.131, dark, head);   // oči
    box(0.08, 0.02, 0.01, 0, -0.07, 0.131, M(0x8a4a3a), head);                              // pusa
    // pokrývka hlavy
    const H = l.hat;
    if (H === 'klobouk') { box(0.44, 0.04, 0.44, 0, 0.16, 0, hc, head); box(0.28, 0.14, 0.28, 0, 0.24, 0, hc, head); box(0.29, 0.03, 0.29, 0, 0.19, 0, dark, head); }
    if (H === 'ksiltovka') { box(0.28, 0.1, 0.28, 0, 0.17, 0, hc, head); box(0.24, 0.02, 0.16, 0, 0.13, 0.2, hc, head); }
    if (H === 'satek') { box(0.28, 0.08, 0.28, 0, 0.12, 0, hc, head); box(0.06, 0.12, 0.05, 0.05, 0.06, -0.16, hc, head, 0.4); }
    if (H === 'turban') { cyl(0.17, 0.15, 0.16, 0, 0.17, 0, hc, head); cyl(0.19, 0.19, 0.06, 0, 0.12, 0, hc, head); box(0.28, 0.3, 0.04, 0, -0.08, -0.14, hc, head); }
    if (H === 'helma') { const s = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.7), hc); s.position.y = 0.02; s.castShadow = true; head.add(s); box(0.3, 0.12, 0.02, 0, 0.02, 0.17, M(0x1a2a3a), head); }
    if (H === 'pilot') { box(0.29, 0.14, 0.29, 0, 0.12, 0, M(0x6b4426), head); for (const sx of [-0.145, 0.145]) box(0.03, 0.18, 0.12, sx, -0.02, 0, M(0x6b4426), head); for (const sx of [-0.06, 0.06]) cyl(0.045, 0.045, 0.03, sx, 0.16, 0.13, metal, head, Math.PI / 2); }
    if (H === 'viking') { const s = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), metal); s.position.y = 0.1; head.add(s); for (const sd of [-1, 1]) cyl(0.04, 0.005, 0.22, sd * 0.2, 0.24, 0, M(0xf0e6c8), head, 0, -sd * 0.6, 6); }
    if (H === 'koruna') { cyl(0.15, 0.15, 0.1, 0, 0.19, 0, gold, head, 0, 0, 10); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; box(0.04, 0.08, 0.04, Math.cos(a) * 0.14, 0.27, Math.sin(a) * 0.14, gold, head); } box(0.05, 0.05, 0.03, 0, 0.2, 0.15, M(0xd01a2a), head); }
    if (H === 'svatozar') { const t = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffe880 })); t.rotation.x = Math.PI / 2; t.position.y = 0.32; head.add(t); }
    // obličej
    const F = l.face;
    if (F === 'bryle') { box(0.26, 0.06, 0.02, 0, 0.03, 0.14, dark, head); }
    if (F === 'lyzarske') { box(0.28, 0.09, 0.03, 0, 0.04, 0.14, M(0xffa020), head); box(0.3, 0.03, 0.27, 0, 0.04, 0, dark, head); }
    if (F === 'knir') box(0.14, 0.03, 0.02, 0, -0.04, 0.135, M(0x3a2414), head);
    if (F === 'satek') box(0.27, 0.13, 0.27, 0, -0.07, 0.005, hc, head);
    if (F === 'maska') { box(0.22, 0.16, 0.05, 0, -0.04, 0.14, M(0x3a4030), head); cyl(0.05, 0.06, 0.08, 0, -0.08, 0.2, M(0x2a2a2a), head, Math.PI / 2); for (const sx of [-0.06, 0.06]) cyl(0.04, 0.04, 0.02, sx, 0.04, 0.15, M(0x9ad0d8), head, Math.PI / 2); }
    if (F === 'lebka') { box(0.27, 0.29, 0.02, 0, 0, 0.135, M(0xeee6d0), head); for (const sx of [-0.06, 0.06]) box(0.06, 0.06, 0.01, sx, 0.03, 0.147, dark, head); for (let i = -2; i <= 2; i++) box(0.02, 0.04, 0.01, i * 0.03, -0.08, 0.147, dark, head); }
    // záda
    const B = l.back;
    if (B === 'batoh') { box(0.36, 0.42, 0.16, 0, 1.22, -0.21, M(0x6a5a3a), body); box(0.3, 0.12, 0.04, 0, 1.12, -0.3, M(0x5a4a2a), body); }
    if (B === 'kanystr') { box(0.3, 0.4, 0.14, 0, 1.24, -0.2, M(0xb8261c), body); box(0.06, 0.06, 0.06, 0.1, 1.48, -0.2, dark, body); }
    if (B === 'kytara') { const k = new THREE.Group(); k.position.set(0, 1.2, -0.17); k.rotation.z = 0.6; body.add(k); cyl(0.16, 0.16, 0.08, 0, -0.2, 0, M(0xb8763a), k, Math.PI / 2); box(0.05, 0.5, 0.03, 0, 0.15, 0, M(0x3a2414), k); }
    if (B === 'plast') { const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.1, 0.03), hc); c.position.set(0, 0.98, -0.16); c.rotation.x = 0.12; c.castShadow = true; body.add(c); g.userData.cape = c; }
    if (B === 'kridla') for (const sd of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.03), new THREE.MeshLambertMaterial({ color: 0xf4f0e8 })); w.position.set(sd * 0.42, 1.36, -0.2); w.rotation.set(0, sd * 0.35, sd * 0.35); w.castShadow = true; body.add(w); }
    if (B === 'raketa') {
      for (const sx of [-0.1, 0.1]) { cyl(0.08, 0.08, 0.44, sx, 1.24, -0.22, metal, body); cyl(0.05, 0.07, 0.08, sx, 0.98, -0.22, dark, body); }
      const fl = []; for (const sx of [-0.1, 0.1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.85 })); f.rotation.x = Math.PI; f.position.set(sx, 0.8, -0.22); body.add(f); fl.push(f); } g.userData.flames = fl;
    }
    g.userData.legs = legs; g.userData.arms = arms; g.userData.body = body; g.userData.head = head; g.userData.ph = 0;
    return g;
  },
  // drobná animace doplňků (plášť vlaje, raketový batoh plápolá)
  tick(g, t, speed) {
    const u = g.userData;
    if (u.cape) u.cape.rotation.x = 0.12 + Math.min(0.9, speed * 0.12) + Math.sin(t * 7) * 0.04 * (0.3 + speed * 0.2);
    if (u.flames) u.flames.forEach((f, i) => { const s = 0.7 + Math.random() * 0.5; f.scale.set(1, s, 1); f.position.y = 0.86 - 0.15 * s; });
  },

  // ---------- okno „Postava“ s náhledem ----------
  render() {
    const l = this.clean(this.look()), r = typeof Career === 'undefined' ? 1 : Career.rank();
    const sw = (kind, key, arr) => arr.map(([n, c, need], i) => { const ok = r >= (need || 1); return `<button class="avSw${l[key] === i ? ' on' : ''}" data-av="${key}:${i}" title="${n}${ok ? '' : ' – od hodnosti ' + need}" style="background:#${c.toString(16).padStart(6, '0')}" ${ok ? '' : 'disabled'}>${ok ? '' : '🔒'}</button>`; }).join('');
    const opts = (key, tbl) => Object.entries(tbl).map(([id, [n, need]]) => { const ok = r >= need; return `<button class="avOpt${l[key] === id ? ' on' : ''}" data-av="${key}:${id}" ${ok ? '' : 'disabled'}>${ok ? '' : '🔒 '}${n}${ok ? '' : ` <i>(hodnost ${need})</i>`}</button>`; }).join('');
    $('avatarUi').innerHTML = `<h3>🧍 Postava – takhle tě vidí kámoši</h3>
      <div class="avWrap"><div class="avPrev"><canvas id="avCv" width="260" height="340"></canvas><div style="font-size:12px;opacity:.7">táhni myší = otočit</div><button class="avOpt" data-av="rnd">🎲 Náhodně</button></div>
      <div class="avOpts">
        <b>Pleť</b><div class="avRow">${sw('col', 'skin', AV_SKIN)}</div>
        <b>Oblečení nahoře</b><div class="avRow">${sw('col', 'shirt', AV_COL)}</div>
        <b>Kalhoty</b><div class="avRow">${sw('col', 'pants', AV_COL)}</div>
        <b>Barva klobouku / šátku / pláště</b><div class="avRow">${sw('col', 'hatCol', AV_COL)}</div>
        <b>Vrchní díl</b><div class="avRow">${opts('top', AV_TOP)}</div>
        <b>Na hlavu</b><div class="avRow">${opts('hat', AV_HAT)}</div>
        <b>Obličej</b><div class="avRow">${opts('face', AV_FACE)}</div>
        <b>Na záda</b><div class="avRow">${opts('back', AV_BACK)}</div>
        <div style="font-size:12px;opacity:.75;margin-top:6px">🔒 Zamčené kousky odemkneš vyšší hodností v 🏅 Kariéře (teď máš ${r}).</div>
      </div></div>`;
    $('avatarUi').onclick = (e) => {
      const b = e.target.closest('[data-av]'); if (!b || b.disabled) return;
      const lk = this.look(), a = b.dataset.av;
      if (a === 'rnd') {
        const pick = (arr, kind) => { const ok = arr.map((x, i) => i).filter(i => r >= (arr[i][2] || 1)); return ok[Math.floor(Math.random() * ok.length)]; };
        const pk = (tbl) => { const ok = Object.keys(tbl).filter(k => r >= tbl[k][1]); return ok[Math.floor(Math.random() * ok.length)]; };
        Object.assign(lk, { skin: pick(AV_SKIN), shirt: pick(AV_COL), pants: pick(AV_COL), hatCol: pick(AV_COL), top: pk(AV_TOP), hat: pk(AV_HAT), face: pk(AV_FACE), back: pk(AV_BACK) });
      } else { const [k, v] = a.split(':'); lk[k] = ['skin', 'shirt', 'pants', 'hatCol'].includes(k) ? +v : v; }
      this.save(); Sfx.click && Sfx.click(); this.render();
    };
    this.preview();
  },
  preview() {
    const cv = $('avCv'); if (!cv) return;
    if (!this.pv) {
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 260 / 340, 0.1, 50);
      cam.position.set(0, 1.25, 4.6); cam.lookAt(0, 1.0, 0);
      sc.add(new THREE.HemisphereLight(0xfff4e0, 0x4a3a2a, 0.75)); const d = new THREE.DirectionalLight(0xfff0d8, 0.8); d.position.set(2, 4, 3); sc.add(d);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 30), U.mat(0x3a3028)); disc.position.y = -0.02; sc.add(disc);
      this.pv = { sc, cam, yaw: 0.5, rd: null };
    }
    const pv = this.pv;
    if (!pv.rd || pv.rd.domElement !== cv) { try { if (pv.rd) pv.rd.dispose(); pv.rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return; } pv.rd.setPixelRatio(Math.min(2, devicePixelRatio)); pv.rd.setSize(260, 340, false); }
    if (pv.g) pv.sc.remove(pv.g);
    pv.g = this.build(this.look()); pv.sc.add(pv.g);
    let drag = null;
    cv.onpointerdown = (e) => { drag = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (drag !== null) { pv.yaw += (e.clientX - drag) * 0.01; drag = e.clientX; } };
    cv.onpointerup = () => { drag = null; };
    if (!pv.loop) {
      const tick = () => {
        if (!$('avatarUi') || $('avatarUi').style.display === 'none' || !$('mmModal').classList.contains('on')) { pv.loop = false; return; }
        pv.loop = requestAnimationFrame(tick);
        const t = performance.now() / 1000; pv.yaw += 0.004;
        pv.g.rotation.y = pv.yaw; this.tick(pv.g, t, 0.5);
        pv.g.userData.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.5 + i * Math.PI) * 0.08; });
        pv.rd.render(pv.sc, pv.cam);
      };
      pv.loop = requestAnimationFrame(tick);
    }
  },
};
window.Avatar = Avatar;
