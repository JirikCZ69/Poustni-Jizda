// dealer.js – autosalon: auta s jiným tvarem karoserie, odemykají se postupem v módech a kupují za peníze z rally a dragu
// Vybrané auto se použije všude (HRÁT SÁM, drag, rally). Jezdí a funguje úplně stejně – liší se jen vzhledem.
const DEALER_CARS = [
  { id: 'kara', n: 'Stará kára', d: 'Tvoje první auto ze stodoly – klasický sedan s kufrem.', price: 0, paint: 0x4f7f86, req: [] },
  { id: 'kombi', n: 'Rodinný kombík', d: 'Dlouhá střecha až dozadu, střešní box a dřevěný obklad. Na výlet s celou rodinou i s kozou.', price: 1500, paint: 0x7a8a5a, req: [['km', 1]] },
  { id: 'taxi', n: 'Pouštní taxík', d: 'Žlutý sedan se šachovnicí a cedulí TAXI. Taxametr běží, i když stojíš.', price: 3500, paint: 0xf0c020, req: [['km', 2]] },
  { id: 'pickup', n: 'Pouštní pickup', d: 'Krátká kabina s rovnou zádí, korba s rámem a rezervou.', price: 2500, paint: 0xb8742a, req: [['km', 3]] },
  { id: 'rally', n: 'Rally hatchback', d: 'Zkrácená šikmá záď s pátými dveřmi, spoiler na střeše, mlhovky.', price: 6000, paint: 0x2a5ab0, req: [['rstage', 4]] },
  { id: 'sherif', n: 'Šerifův vůz', d: 'Majáky na střeše, nárazník na odtlačování a hvězda na dveřích. Zákon jsi teď ty.', price: 7500, paint: 0x1c1c22, req: [['rstage', 5]] },
  { id: 'dodavka', n: 'Dodávka', d: 'Vysoká skříň bez zadních oken, žebřík na střeše a posuvné dveře. Vejde se do ní celý bazar.', price: 8000, paint: 0xe8e4da, req: [['km', 5], ['dbeat', 2]] },
  { id: 'muscle', n: 'Muscle kupé', d: 'Nízká střecha, záď svažující se až ke kufru (fastback), kompresor z kapoty.', price: 9000, paint: 0xd85a1a, req: [['dbeat', 3]] },
  { id: 'kabrio', n: 'Kabriolet', d: 'Bez střechy, jen čelní sklo a ochranné oblouky. Vítr ve vlasech, písek v zubech.', price: 11000, paint: 0xc02a3a, req: [['rstage', 6], ['dbeat', 4]] },
  { id: 'zmrzka', n: 'Zmrzlinář', d: 'Dodávka s obří zmrzlinou na střeše a výdejním okýnkem. Nejobávanější auto pouště.', price: 12500, paint: 0xf2a8c8, req: [['km', 8], ['dbeat', 5]] },
  { id: 'offroad', n: 'Pouštní 4×4', d: 'Vysoká hranatá karoserie až dozadu, kolmé čelní sklo, nosič se světly.', price: 14000, paint: 0x6a7a4a, req: [['km', 10], ['rstage', 8]] },
  { id: 'buggy', n: 'Duna buggy', d: 'Žádné plechy nad pasem – jen trubkový rám, světelná rampa a rezerva vzadu.', price: 17000, paint: 0x18a878, req: [['km', 15], ['rstage', 10]] },
  { id: 'hotrod', n: 'Hot rod', d: 'Seříznutá střecha, kompresor s trychtýři skrz kapotu a výfuky po bocích. Hlučný jak bouřka.', price: 22000, paint: 0x6a1a8a, req: [['rstage', 12], ['dbeat', 6]] },
  { id: 'stihac', n: 'Pouštní stíhač', d: 'Nízký klín se střílnami místo oken, pancéřování a výfuky nad střechu.', price: 30000, paint: 0x2e2a26, req: [['km', 25], ['rstage', 14], ['dbeat', 7]] },
  { id: 'raketa', n: 'Raketový vůz', d: 'Nízká kapka s ploutví, raketová tryska vzadu a křidélka. Jezdí jako ostatní – ale vypadá na 1 000 km/h.', price: 45000, paint: 0xe8e8ee, req: [['km', 40], ['rstage', 18], ['dbeat', 8]] },
];
// tvar prosklené nástavby: p = [čelní sklo dole, střecha vpředu, střecha vzadu, zadní sklo dole] jako [z, y]; w = boční okna (mnohoúhelníky [z, y])
const DEALER_CABIN = {
  pickup: { p: [[0.75, 0.93], [0.5, 1.5], [-0.86, 1.5], [-0.9, 0.93]],
    w: [[[0.66, 0.96], [0.47, 1.43], [-0.1, 1.43], [-0.1, 0.96]], [[-0.2, 0.96], [-0.2, 1.43], [-0.78, 1.43], [-0.8, 0.96]]] },
  rally: { p: [[0.75, 0.93], [0.42, 1.47], [-1.25, 1.47], [-2.05, 1.0]],
    w: [[[0.66, 0.96], [0.43, 1.41], [-0.1, 1.41], [-0.1, 0.96]], [[-0.2, 0.96], [-0.2, 1.41], [-1.05, 1.41], [-1.35, 0.96]]] },
  muscle: { p: [[0.76, 0.93], [0.22, 1.46], [-0.48, 1.46], [-1.9, 1.0]],
    w: [[[0.64, 0.96], [0.25, 1.41], [-0.48, 1.41], [-0.95, 1.13], [-0.95, 0.96]]] },
  offroad: { p: [[0.74, 0.93], [0.58, 1.7], [-2.02, 1.7], [-2.06, 0.93]], cw: 0.14,
    w: [[[0.68, 0.96], [0.57, 1.64], [-0.1, 1.64], [-0.1, 0.96]], [[-0.2, 0.96], [-0.2, 1.64], [-1.0, 1.64], [-1.0, 0.96]], [[-1.1, 0.96], [-1.1, 1.64], [-1.92, 1.64], [-1.92, 0.96]]] },
  kombi: { p: [[0.75, 0.93], [0.45, 1.5], [-1.95, 1.5], [-2.06, 0.95]],
    w: [[[0.66, 0.96], [0.46, 1.44], [-0.1, 1.44], [-0.1, 0.96]], [[-0.2, 0.96], [-0.2, 1.44], [-1.0, 1.44], [-1.0, 0.96]], [[-1.1, 0.96], [-1.1, 1.44], [-1.88, 1.44], [-1.95, 0.96]]] },
  dodavka: { p: [[0.78, 0.93], [0.5, 1.95], [-2.04, 1.95], [-2.07, 0.95]], cw: 0.16,
    w: [[[0.69, 0.98], [0.51, 1.82], [-0.18, 1.82], [-0.18, 0.98]]] },
  zmrzka: { p: [[0.78, 0.93], [0.5, 1.95], [-2.04, 1.95], [-2.07, 0.95]], cw: 0.16,
    w: [[[0.69, 0.98], [0.51, 1.82], [-0.18, 1.82], [-0.18, 0.98]]] },
  hotrod: { p: [[0.72, 0.93], [0.3, 1.38], [-0.75, 1.38], [-1.35, 0.96]],
    w: [[[0.6, 0.98], [0.32, 1.33], [-0.7, 1.33], [-1.0, 0.98]]] },
  raketa: { p: [[0.95, 0.93], [0.1, 1.4], [-0.6, 1.4], [-1.9, 0.98]],
    w: [[[0.78, 0.97], [0.14, 1.35], [-0.6, 1.35], [-1.3, 0.99]]] },
  stihac: { p: [[0.78, 0.93], [0.12, 1.46], [-0.65, 1.46], [-1.4, 0.96]],
    w: [[[0.45, 1.13], [0.16, 1.4], [-0.55, 1.4], [-0.6, 1.13]]] },
};
const DEALER_REQ = {
  km: { n: (v) => `dojeď ${v} km v Odysei`, have: () => +(U.store.get('pj_best', 0)) || 0, fmt: (x) => x.toFixed(1) + ' km' },
  rstage: { n: (v) => `projeď ${v} rally etap`, have: () => (Rally.sv || U.store.get('pj_rally', {})).stage || 0, fmt: (x) => String(x) },
  dbeat: { n: (v) => `poraz ${v} soupeřů v dragu`, have: () => (Drag.sv || U.store.get('pj_drag', {})).beaten || 0, fmt: (x) => String(x) },
};

const Dealer = {
  active: false, prev: null,
  sv() { if (!this._sv) this._sv = Object.assign({ own: ['kara'], sel: 'kara' }, U.store.get('pj_cars', {})); return this._sv; },
  store() { U.store.set('pj_cars', this._sv); },
  car(id) { return DEALER_CARS.find(c => c.id === id) || DEALER_CARS[0]; },
  sel() { const s = this.sv(); return s.own.includes(s.sel) ? s.sel : 'kara'; },
  unlocked(c) { return c.req.every(([k, v]) => DEALER_REQ[k].have() >= v); },
  // peníze: rally + drag (nejdřív se bere z rally peněženky)
  wallets() {
    if (!Rally.sv) Rally.load(); if (!Drag.sv) Drag.load();
    return { rally: Rally.sv.money || 0, drag: Drag.sv.money || 0 };
  },
  buy(id) {
    const c = this.car(id), s = this.sv(), w = this.wallets();
    if (s.own.includes(id) || !this.unlocked(c) || w.rally + w.drag < c.price) return false;
    const fromR = Math.min(w.rally, c.price);
    Rally.sv.money -= fromR; Drag.sv.money -= c.price - fromR;
    Rally.store(); Drag.store();
    s.own.push(id); s.sel = id; this.store();
    return true;
  },
  // ---------- vzhled: jiný tvar karoserie + doplňky ----------
  // nová prosklená nástavba místo původní (sloupky, střecha, skla, boční plech s okny)
  cabin(parts, P, S) {
    const g = parts.kit, glass = parts.glassMat, chrome = U.mat(0xd0d0c8);
    const old = new Set(parts.cabin); for (const m of old) m.visible = false;
    parts.debris = parts.debris.filter(m => !old.has(m));   // schované díly nesmí při výbuchu létat
    const add = (m, deb) => { m.castShadow = true; m.userData.zone = 'body'; g.add(m); if (deb) { parts.debris.push(m); CarModel.outline(m); } return m; };
    const strip = (a, b, w, t, mat, x, deb) => {   // kvádr natažený mezi dvěma body [z, y]
      const dz = b[0] - a[0], dy = b[1] - a[1], m = add(new THREE.Mesh(new THREE.BoxGeometry(w, Math.hypot(dz, dy), t), mat), deb);
      m.position.set(x, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2); m.rotation.x = Math.atan2(dz, dy); return m;
    };
    const [a, b, c, d] = S.p;
    strip(a, b, 1.6, 0.02, glass, 0); strip(c, d, 1.6, 0.02, glass, 0);                  // čelní a zadní sklo
    for (const sx of [0.81, -0.81]) strip(a, b, 0.08, 0.08, P, sx, true);                  // A-sloupky
    for (const sx of [0.8, -0.8]) strip(c, d, S.cw || 0.1, 0.1, P, sx, true);              // C-sloupky
    strip(b, c, 1.76, 0.07, P, 0, true);                                                    // střecha
    const sh = new THREE.Shape(); [[a[0], 0.9], a, b, c, d, [d[0], 0.9]].forEach(([z, y], i) => i ? sh.lineTo(z, y) : sh.moveTo(z, y));
    for (const w of S.w) { const h = new THREE.Path(); w.forEach(([z, y], i) => i ? h.lineTo(z, y) : h.moveTo(z, y)); sh.holes.push(h); }
    const side = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }), panes = new THREE.ShapeGeometry(S.w.map(w => new THREE.Shape(w.map(([z, y]) => new THREE.Vector2(z, y)))));
    for (const s of [1, -1]) {
      const m = add(new THREE.Mesh(s > 0 ? side : side.clone(), P), true); m.rotation.y = -Math.PI / 2; m.position.x = s > 0 ? 0.885 : -0.845;   // bok s okny
      const gl = new THREE.Mesh(panes, glass); gl.rotation.y = -Math.PI / 2; gl.position.x = s * 0.865; gl.userData.zone = 'body'; g.add(gl);
      strip([b[0], b[1] - 0.045], [c[0], c[1] - 0.045], 0.03, 0.03, chrome, s * 0.885);      // okap
    }
    // vnitřní zrcátko pod přední hranu střechy (u nízké střechy by viselo venku)
    const rm = parts.mirrors && parts.mirrors[2];
    if (rm && b[1] < 1.55) { const grp = rm.glass.parent, dv = new THREE.Vector3(0, b[1] - 0.11, Math.min(0.47, b[0] - 0.1)).sub(grp.position); grp.position.add(dv); rm.cam.position.add(dv); }
  },
  // otevřené auto (kabriolet, buggy): pryč s kabinou, zůstane jen čelní sklo v rámu
  topless(parts, P, frame) {
    const old = new Set(parts.cabin); for (const m of old) m.visible = false;
    parts.debris = parts.debris.filter(m => !old.has(m));
    const g = parts.kit, glass = parts.glassMat;
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 0.02), glass); ws.position.set(0, 1.13, 0.64); ws.rotation.x = -0.5; ws.userData.zone = 'body'; g.add(ws);
    const fr = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frame); m.position.set(x, y, z); m.rotation.x = -0.5; m.castShadow = true; m.userData.zone = 'body'; g.add(m); };
    fr(1.68, 0.05, 0.05, 0, 1.35, 0.53); for (const s of [1, -1]) fr(0.05, 0.52, 0.05, s * 0.82, 1.13, 0.64);
    const rm = parts.mirrors && parts.mirrors[2];
    if (rm) { const grp = rm.glass.parent, dv = new THREE.Vector3(0, 1.3, 0.5).sub(grp.position); grp.position.add(dv); rm.cam.position.add(dv); }
  },
  kit(parts, id, P) {
    if (!id || id === 'kara') return;
    const root = parts.root, g = new THREE.Group(); root.add(g); parts.kit = g;
    if (DEALER_CABIN[id]) this.cabin(parts, P, DEALER_CABIN[id]);
    const dark = U.mat(0x1e1c1a), chrome = U.mat(0xd0d0c8), white = U.mat(0xf2efe6), black = U.mat(0x141414);
    const b = (w, h, d, m, x, y, z, rx, ry, rz, par) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0, 'YXZ'); o.castShadow = true; o.userData.zone = 'body'; (par || g).add(o); return o; };
    const c = (r, len, m, x, y, z, rx, ry, rz, par, seg) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg || 10), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0, 'YXZ'); o.castShadow = true; o.userData.zone = 'body'; (par || g).add(o); return o; };
    const lamp = new THREE.MeshLambertMaterial({ color: 0xfff2c0, emissive: 0x3a3010 });
    const spare = (x, y, z, rx, ry) => { c(0.33, 0.22, black, x, y, z, rx, ry, 0, null, 16); c(0.19, 0.23, U.mat(0x8a8a82), x, y, z, rx, ry, 0, null, 12); };
    const flares = (m) => { for (const s of [1, -1]) for (const zc of [1.3, -1.3]) { const f = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 4, 14, Math.PI), m); f.position.set(s * 0.93, WHEEL_R, zc); f.rotation.y = Math.PI / 2; f.castShadow = true; g.add(f); } };
    const glow = (col) => new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.6 });
    const tube = (a, bb, r, m) => {   // trubka mezi dvěma body [x, y, z]
      const A = new THREE.Vector3(...a), B = new THREE.Vector3(...bb), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 8), m);
      o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); o.castShadow = true; o.userData.zone = 'body'; g.add(o); return o;
    };
    const sign = (txt, w, h, bg, fg, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: U.textTexture(txt, 256, Math.round(256 * h / w), bg, fg), transparent: true })); m.position.set(x, y, z); m.rotation.y = ry || 0; m.userData.zone = 'body'; g.add(m); return m; };
    switch (id) {
      case 'kombi':
        for (const s of [1, -1]) b(0.05, 0.05, 2.1, chrome, s * 0.72, 1.56, -0.75);                      // střešní nosiče
        for (const z of [-1.5, 0.1]) b(1.5, 0.04, 0.05, dark, 0, 1.58, z);
        b(0.9, 0.3, 1.5, U.mat(0x2a2a2e), 0, 1.75, -0.7); b(0.84, 0.05, 1.44, U.mat(0x3a3a40), 0, 1.91, -0.7);   // střešní box
        for (const s of [1, -1]) b(0.012, 0.16, 3.6, U.mat(0x8a5a2a), s * 0.925, 0.7, -0.05);            // dřevěný obklad
        b(1.9, 0.2, 0.2, dark, 0, 0.46, -2.26);
        break;
      case 'taxi':
        for (let i = 0; i < 18; i++) for (const s of [1, -1]) { b(0.012, 0.07, 0.2, i % 2 ? black : white, s * 0.925, 0.76, 1.7 - i * 0.2); b(0.012, 0.07, 0.2, i % 2 ? white : black, s * 0.925, 0.69, 1.7 - i * 0.2); }   // šachovnice
        b(0.62, 0.2, 0.26, white, 0, 1.64, -0.2);
        sign('TAXI', 0.58, 0.16, '#ffd030', '#111', 0, 1.64, -0.068); sign('TAXI', 0.58, 0.16, '#ffd030', '#111', 0, 1.64, -0.332, Math.PI);
        break;
      case 'sherif':
        for (const s of [1, -1]) b(0.012, 0.5, 1.45, white, s * 0.925, 0.64, -0.04);                     // bílé dveře
        for (const s of [1, -1]) { const st = new THREE.Mesh(new THREE.CircleGeometry(0.17, 5), U.mat(0xd8a830)); st.position.set(s * 0.935, 0.66, -0.05); st.rotation.y = s * Math.PI / 2; st.userData.zone = 'body'; g.add(st); }   // hvězda
        b(1.3, 0.1, 0.28, dark, 0, 1.59, -0.15);                                                         // rampa majáků
        b(0.55, 0.12, 0.24, glow(0xff2020), -0.34, 1.68, -0.15); b(0.55, 0.12, 0.24, glow(0x2050ff), 0.34, 1.68, -0.15);
        for (const sx of [-0.55, 0.55]) b(0.08, 0.5, 0.08, dark, sx, 0.6, 2.42);                          // odtlačovací rám
        b(1.3, 0.08, 0.08, dark, 0, 0.82, 2.44); b(1.3, 0.08, 0.08, dark, 0, 0.5, 2.44);
        sign('ŠERIF', 0.7, 0.14, 'rgba(0,0,0,0)', '#f0d070', 0, 1.02, -2.04, Math.PI);
        break;
      case 'dodavka': case 'zmrzka':
        for (const s of [1, -1]) { b(0.02, 0.86, 0.03, dark, s * 0.9, 1.4, -0.95); b(0.02, 0.02, 0.7, dark, s * 0.9, 1.86, -0.6); }   // posuvné dveře
        b(0.02, 0.86, 0.02, dark, 0, 1.45, -2.08);                                                       // zadní dvoukřídlé dveře
        if (id === 'dodavka') {
          for (const s of [1, -1]) b(0.04, 0.04, 2.0, chrome, s * 0.3, 2.04, -0.9);                      // žebřík na střeše
          for (let i = 0; i < 8; i++) b(0.6, 0.03, 0.03, chrome, 0, 2.04, -1.8 + i * 0.26);
          for (const s of [1, -1]) b(0.03, 0.9, 0.03, chrome, s * 0.2, 1.45, -2.1);
          for (const s of [1, -1]) b(0.012, 0.1, 2.7, U.mat(0x2a5ab0), s * 0.925, 1.2, -0.65);
        } else {
          for (const s of [1, -1]) for (let i = 0; i < 13; i++) b(0.012, 0.18, 0.27, i % 2 ? white : U.mat(0x5ac8e8), s * 0.925, 0.65, 1.7 - i * 0.27);
          b(0.02, 0.55, 1.0, U.mat(0x3a2a20), 0.9, 1.45, -1.2); b(0.1, 0.04, 1.1, white, 0.95, 1.16, -1.2);   // výdejní okýnko + pult
          sign('ZMRZLINA', 1.0, 0.18, '#ff6fa8', '#fff', 0.93, 1.82, -1.2, Math.PI / 2);
          const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.9, 12), U.mat(0xd8a050)); cone.position.set(0, 2.42, -0.9); cone.rotation.x = Math.PI; cone.castShadow = true; g.add(cone);
          for (const [y, col, r] of [[2.92, 0xf2a8c8, 0.36], [3.2, 0xf8f0d8, 0.3], [3.44, 0x8a5a3a, 0.24]]) { const sp = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), U.mat(col)); sp.position.set(0, y, -0.9); sp.castShadow = true; g.add(sp); }
          const ch = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), U.mat(0xd01a2a)); ch.position.set(0, 3.7, -0.9); g.add(ch);
        }
        break;
      case 'kabrio':
        this.topless(parts, P, chrome);
        for (const s of [1, -1]) { const x0 = s * 0.38; tube([x0 - 0.18, 0.95, -0.75], [x0 - 0.18, 1.45, -0.78], 0.03, chrome); tube([x0 + 0.18, 0.95, -0.75], [x0 + 0.18, 1.45, -0.78], 0.03, chrome); tube([x0 - 0.18, 1.45, -0.78], [x0 + 0.18, 1.45, -0.78], 0.03, chrome); }   // ochranné oblouky
        b(1.7, 0.1, 0.5, dark, 0, 1.0, -1.25);                                                           // složená střecha
        for (const s of [1, -1]) b(0.012, 0.04, 3.4, white, s * 0.925, 0.86, -0.05);
        break;
      case 'buggy': {
        this.topless(parts, P, dark);
        const cg = U.mat(0x2a2a2a);
        for (const s of [1, -1]) {
          tube([s * 0.8, 0.95, 0.55], [s * 0.72, 1.65, -0.05], 0.04, cg); tube([s * 0.72, 1.65, -0.05], [s * 0.72, 1.65, -0.85], 0.04, cg);
          tube([s * 0.72, 1.65, -0.85], [s * 0.8, 0.95, -1.3], 0.04, cg); tube([s * 0.8, 0.95, -0.85], [s * 0.72, 1.65, -0.85], 0.04, cg);
        }
        tube([0.72, 1.65, -0.05], [-0.72, 1.65, -0.05], 0.04, cg); tube([0.72, 1.65, -0.85], [-0.72, 1.65, -0.85], 0.04, cg); tube([0.72, 1.65, -0.05], [-0.72, 1.65, -0.85], 0.035, cg);
        b(1.3, 0.12, 0.12, dark, 0, 1.74, -0.05);
        for (const sx of [-0.45, -0.15, 0.15, 0.45]) b(0.2, 0.08, 0.02, lamp, sx, 1.74, 0.0);           // světelná rampa
        spare(0, 1.25, -1.6, 0.3);
        flares(dark);
        break;
      }
      case 'hotrod': {
        const hb = new THREE.Group(); parts.hood.add(hb);
        b(0.5, 0.2, 0.6, chrome, 0, 0.14, 0.6, 0, 0, 0, hb);                                              // kompresor
        for (const sx of [-0.13, 0.13]) for (const sz of [0.45, 0.75]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.05, 0.22, 10, 1, true), chrome); t.position.set(sx, 0.35, sz); hb.add(t); }  // trychtýře
        for (const s of [1, -1]) for (let i = 0; i < 4; i++) tube([s * 0.88, 0.75, 1.6 - i * 0.18], [s * 1.0, 0.42, 1.5 - i * 0.18], 0.035, chrome);   // svody výfuku
        for (const s of [1, -1]) c(0.06, 2.6, chrome, s * 1.0, 0.38, 0.1, Math.PI / 2);
        flares(P);
        b(1.86, 0.06, 0.1, chrome, 0, 0.5, 2.3);
        break;
      }
      case 'raketa': {
        const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(-1.0, 0); fin.lineTo(-1.25, 1.0); fin.lineTo(-0.85, 1.0); fin.lineTo(0, 0);
        const fm = new THREE.Mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.05, bevelEnabled: false }), P); fm.rotation.y = -Math.PI / 2; fm.position.set(-0.025, 0.97, -1.0); fm.castShadow = true; fm.userData.zone = 'body'; g.add(fm);   // ploutev
        const noz = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 0.5, 14, 1, true), U.mat(0x3a3a3a)); noz.rotation.x = Math.PI / 2; noz.position.set(0, 0.7, -2.4); g.add(noz);   // tryska
        const fl = new THREE.Mesh(new THREE.CircleGeometry(0.2, 14), glow(0xff8a2a)); fl.position.set(0, 0.7, -2.38); fl.rotation.y = Math.PI; g.add(fl);
        for (const s of [1, -1]) { b(0.7, 0.04, 0.4, P, s * 1.15, 0.6, -1.5, 0, 0, s * 0.15); b(0.04, 0.2, 0.3, U.mat(0xd01a2a), s * 1.5, 0.66, -1.55); }   // křidélka
        b(1.86, 0.05, 0.4, P, 0, 0.42, 2.38, 0.3);                                                       // nízký předek
        for (const s of [1, -1]) b(0.012, 0.08, 3.6, U.mat(0xd01a2a), s * 0.925, 0.7, -0.05);
        sign('RAKETA', 0.9, 0.16, 'rgba(0,0,0,0)', '#d01a2a', 0.932, 0.85, -0.2, Math.PI / 2); sign('RAKETA', 0.9, 0.16, 'rgba(0,0,0,0)', '#d01a2a', -0.932, 0.85, -0.2, -Math.PI / 2);
        break;
      }
      case 'pickup':
        for (const s of [1, -1]) b(0.07, 0.26, 1.24, P, s * 0.87, 1.09, -1.52);                          // bočnice korby
        b(1.74, 0.26, 0.07, P, 0, 1.09, -2.13);                                                          // zadní čelo
        b(1.6, 0.02, 1.15, dark, 0, 0.975, -1.52);                                                       // vana korby
        for (const s of [1, -1]) b(0.07, 0.6, 0.07, dark, s * 0.76, 1.25, -1.0);                          // rám za kabinou
        b(1.6, 0.07, 0.07, dark, 0, 1.55, -1.0);
        b(0.07, 0.07, 0.6, dark, 0.76, 1.55, -1.3, 0.75); b(0.07, 0.07, 0.6, dark, -0.76, 1.55, -1.3, 0.75);
        spare(0, 1.1, -1.65, 0, 0);                                                                      // rezerva v korbě
        for (const s of [1, -1]) b(0.3, 0.32, 0.02, black, s * 0.78, 0.25, -1.82);                        // lapače bláta
        b(1.9, 0.2, 0.2, dark, 0, 0.46, 2.26);                                                           // tmavý nárazník přes chrom
        break;
      case 'rally':
        b(1.66, 0.04, 0.34, P, 0, 1.53, -1.36, 0.14); for (const s of [-1, 1]) b(0.03, 0.06, 0.2, dark, s * 0.6, 1.5, -1.3);   // spoiler na hraně střechy
        b(0.42, 0.1, 0.42, P, 0, 1.54, 0.0); b(0.36, 0.06, 0.02, black, 0, 1.55, 0.21);                  // nasávání na střeše
        for (const sx of [-0.62, -0.32, 0.32, 0.62]) { c(0.075, 0.06, lamp, sx, 0.66, 2.33, Math.PI / 2); c(0.085, 0.07, dark, sx, 0.66, 2.3, Math.PI / 2); }  // mlhovky
        for (const s of [1, -1]) { b(0.02, 0.07, 3.5, white, s * 0.925, 0.52, -0.05); b(0.1, 0.08, 1.5, dark, s * 0.9, 0.33, -0.04); }  // pruh + prahy
        for (const s of [1, -1]) b(0.3, 0.32, 0.02, U.mat(0xd02a1a), s * 0.78, 0.25, -1.82);
        b(1.2, 0.03, 0.5, black, 0, 0.022, 0.8, 0, 0, 0, parts.hood);                                   // černý pruh přes kapotu
        break;
      case 'muscle': {
        const hb = new THREE.Group(); parts.hood.add(hb);
        b(0.44, 0.16, 0.5, U.mat(0x8a8a86), 0, 0.11, 0.55, 0, 0, 0, hb);                                 // kompresor
        b(0.5, 0.05, 0.56, chrome, 0, 0.2, 0.55, 0, 0, 0, hb);
        for (const sx of [-0.1, 0.1]) b(0.14, 0.12, 0.16, black, sx, 0.28, 0.62, 0, 0, 0, hb);           // klapky sání
        for (const sx of [-0.18, 0.18]) b(0.14, 0.012, 1.42, white, sx, 0.035, 0.7, 0, 0, 0, hb);        // pruhy na kapotě
        for (const sx of [-0.18, 0.18]) { b(0.14, 0.01, 0.72, white, sx, 1.5, -0.13); b(0.14, 0.01, 0.2, white, sx, 0.975, -2.02); }
        flares(dark);
        for (const s of [1, -1]) { c(0.05, 1.3, chrome, s * 0.95, 0.3, -0.05, Math.PI / 2); c(0.06, 0.06, black, s * 0.95, 0.3, 0.62, Math.PI / 2); }  // boční výfuky
        b(1.7, 0.05, 0.2, P, 0, 0.99, -2.07, -0.35);                                                     // kachní záď
        break;
      }
      case 'offroad':
        for (const sx of [-0.7, 0.7]) c(0.04, 0.6, chrome, sx, 0.62, 2.42);                             // ochranný rám
        b(1.5, 0.08, 0.08, chrome, 0, 0.88, 2.42); b(1.5, 0.08, 0.08, chrome, 0, 0.5, 2.42);
        for (const sx of [-0.35, 0.35]) b(0.06, 0.42, 0.06, chrome, sx, 0.69, 2.42);
        for (const s of [1, -1]) b(0.05, 0.05, 2.3, dark, s * 0.78, 1.78, -0.75);                       // střešní nosič
        for (const z of [-1.8, -1.2, -0.6, 0.0, 0.4]) b(1.56, 0.04, 0.05, dark, 0, 1.78, z);
        for (const s of [1, -1]) for (const z of [-1.8, 0.4]) b(0.04, 0.08, 0.04, dark, s * 0.78, 1.74, z);
        for (const sx of [-0.54, -0.18, 0.18, 0.54]) { b(0.18, 0.13, 0.08, dark, sx, 1.88, 0.42); b(0.14, 0.09, 0.01, lamp, sx, 1.88, 0.465); }
        c(0.055, 1.25, dark, -0.95, 1.2, 0.68); c(0.055, 0.22, dark, -0.95, 1.82, 0.76, Math.PI / 2);    // šnorchl
        spare(0, 1.15, -2.36, Math.PI / 2);                                                               // rezerva na zádi
        flares(dark);
        for (const s of [1, -1]) c(0.045, 1.5, dark, s * 0.94, 0.3, -0.04, Math.PI / 2);                // ochranné trubky na prazích
        break;
      case 'stihac':
        { const w = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.7), dark); w.position.set(0, 0.32, 2.42); w.rotation.x = 0.55; w.castShadow = true; g.add(w); }  // klín
        for (let i = -3; i <= 3; i++) b(0.03, 0.03, 0.22, chrome, i * 0.26, 0.42, 2.62, -0.5);          // hroty v klínu
        for (const s of [1, -1]) for (const z of [-0.35, -0.1, 0.15]) b(0.03, 0.3, 0.035, dark, s * 0.9, 1.27, z);  // mříže ve střílnách
        for (const s of [1, -1]) { c(0.07, 1.1, chrome, s * 0.68, 1.52, -1.58); c(0.085, 0.12, black, s * 0.68, 2.1, -1.58); }  // výfuky nad střechu
        for (const sx of [-0.28, 0.28]) b(0.3, 0.38, 0.22, U.mat(0xb02a1a), sx, 1.16, -1.92);         // kanystry
        b(0.8, 0.05, 0.05, dark, 0, 1.34, -1.92);
        flares(U.mat(0x3a3632));
        for (const s of [1, -1]) b(0.03, 0.5, 1.4, U.mat(0x4a4642), s * 0.94, 0.62, -0.05);            // pancéřové pláty na dveřích
        for (const s of [1, -1]) for (const z of [-0.6, -0.1, 0.4]) c(0.025, 0.03, chrome, s * 0.96, 0.62, z, 0, 0, Math.PI / 2);  // nýty
        break;
    }
  },

  // ---------- showroom ----------
  open() {
    this.active = true; this.prev = this.sel(); this.selAtOpen = this.sel(); this.skinAtOpen = this.skinSel();
    Sfx.init();
    if (!Rally.sv) Rally.load(); if (!Drag.sv) Drag.load();
    $('menu').style.display = 'none'; $('dealer').style.display = 'block';
    if (!this.sc) this.build();
    this.show(this.prev); this.render();
  },
  close() {
    this.active = false; this.prevSkin = null; $('dealer').style.display = 'none'; $('menu').style.display = 'flex';
    // jiné auto → v HRÁT SÁM ho najdeš ve stodole (svět v menu se postaví znovu s novým autem)
    if ((this.sel() !== this.selAtOpen || this.skinSel() !== this.skinAtOpen) && !Game.playing && !Net.active) Game.buildWorld(Math.floor(Math.random() * 1e6));
  },
  build() {
    const sc = this.sc = new THREE.Scene();
    sc.background = new THREE.Color(0x15120f);
    sc.add(new THREE.HemisphereLight(0xfff0e0, 0x3a3028, 0.65));
    const key = new THREE.SpotLight(0xfff0d8, 1.3, 40, 0.75, 0.5, 1); key.position.set(-4, 7, 5); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); sc.add(key); sc.add(key.target);
    const rim = new THREE.PointLight(0xffc060, 0.7, 18); rim.position.set(5, 3, -4); sc.add(rim);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshLambertMaterial({ color: 0x5a5650, map: Tex.get('floor') }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.5, 0.08, 40), U.mat(0x2a2622)); disc.position.y = 0.04; disc.receiveShadow = true; sc.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.04, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffb347 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.085; sc.add(ring);
    this.decor = GarageDecor.build(sc);
    this.turn = new THREE.Group(); this.turn.position.y = 0.08; sc.add(this.turn);
    this.cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 200);
    this.yaw = 0.75; this.pitch = 0.2; this.dist = 8.5;
    const cv = Game.renderer.domElement;
    cv.addEventListener('pointerdown', (e) => { if (this.active) this._drag = [e.clientX, e.clientY]; });
    addEventListener('pointerup', () => { this._drag = null; });
    addEventListener('pointermove', (e) => {
      if (!this.active || !this._drag) return;
      this.yaw -= (e.clientX - this._drag[0]) * 0.008; this.pitch = U.clamp(this.pitch + (e.clientY - this._drag[1]) * 0.004, 0.02, 0.9);
      this._drag = [e.clientX, e.clientY]; this.idle = 0;
    });
    cv.addEventListener('wheel', (e) => { if (this.active) this.dist = U.clamp(this.dist + Math.sign(e.deltaY) * 0.6, 5, 14); }, { passive: true });
    $('dealer').addEventListener('click', (e) => this.click(e));
  },
  show(id) {
    this.prev = id;
    if (this.parts) { this.turn.remove(this.parts.root); for (const m of this.parts.mirrors || []) m.rt.dispose(); }
    const c = this.car(id);
    this.parts = CarModel.build(c.paint, id, this.prevSkin || this.skinSel());
    this.parts.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.turn.add(this.parts.root);
  },
  render() {
    const s = this.sv(), w = this.wallets(), c = this.car(this.prev);
    $('dlTitle').innerHTML = `<span style="font-size:13px;opacity:.85">Za postup v módech se odemykají další auta.<br>Vybrané auto jezdí v Odysei, dragu i rally.</span>`;
    $('dlMoney').innerHTML = `${Ic('coins')} <b>${(w.rally + w.drag).toLocaleString('cs-CZ')} Kč</b><br><span style="font-size:12px;opacity:.8">rally ${w.rally.toLocaleString('cs-CZ')} · drag ${w.drag.toLocaleString('cs-CZ')}</span>`;
    let h = `<h3>${c.n}</h3><div style="font-size:14px;opacity:.9;margin-bottom:8px">${c.d}</div>`;
    h += `<div class="gEst" style="font-size:13px">Jezdí a funguje úplně stejně jako stará kára (díly, opravy, tuning) – liší se jen tvarem a vzhledem.</div>`;
    $('dlInfo').innerHTML = h;
    const tab = this.tab || 'cars';
    let l = `<div class="dlTabs"><button data-dtab="cars" class="${tab === 'cars' ? 'on' : ''}">${Ic('car')} Auta</button><button data-dtab="skins" class="${tab === 'skins' ? 'on' : ''}">${Ic('palette')} Polepy (${SKINS.length})</button></div>`;
    if (tab === 'skins') { $('dlList').innerHTML = l + this.renderSkins() + '<div style="font-size:12px;opacity:.7;margin-top:8px">Klikni na polep = vyzkoušet na autě. Barvu laku pod polepem mění sprej (Odysea) nebo lak v rally/dragu.</div>'; return; }
    l += '<h3>Auta na prodej</h3>';
    for (const q of DEALER_CARS) {
      const own = s.own.includes(q.id), on = this.sel() === q.id, open = this.unlocked(q), view = this.prev === q.id;
      const reqs = q.req.map(([k, v]) => { const R = DEALER_REQ[k], hv = R.have(), ok = hv >= v; return `<i style="color:${ok ? '#8fd36b' : '#ffb08a'}">${ok ? Ic('check') : Ic('x')} ${R.n(v)}${ok ? '' : ` (máš ${R.fmt(hv)})`}</i>`; }).join('');
      const btn = on ? '<span class="gOk">' + Ic('check') + ' jezdíš s ním</span>' : own ? `<button data-dsel="${q.id}">Vybrat</button>`
        : !open ? '<span class="gLock">' + Ic('lock') + ' zamčeno</span>' : `<button data-dbuy="${q.id}" ${w.rally + w.drag < q.price ? 'disabled' : ''}>Koupit ${q.price.toLocaleString('cs-CZ')} Kč</button>`;
      l += `<div class="gItem dlCar${on ? ' eq' : ''}${!open && !own ? ' lock' : ''}${view ? ' view' : ''}" data-dview="${q.id}"><div><b>${q.n}</b><span>${q.d}</span>${own ? '' : reqs}</div>${btn}</div>`;
    }
    l += '<div style="font-size:12px;opacity:.7;margin-top:8px">Klikni na auto = prohlédnout si ho. Platí se z peněz z rally a dragu (nejdřív z rally).</div>';
    $('dlList').innerHTML = l;
  },
  click(e) {
    if (e.target.id === 'dlBack') { this.close(); return; }
    const bt = e.target.closest('button'), row = e.target.closest('[data-dview]');
    const kv = e.target.closest('[data-kview]');
    if (bt && bt.dataset.dtab) { this.tab = bt.dataset.dtab; this.prevSkin = null; this.show(this.prev); this.render(); return; }
    if (bt && bt.dataset.kbuy) { if (this.buySkin(bt.dataset.kbuy)) { Sfx.coin && Sfx.coin(); this.prevSkin = null; this.show(this.prev); } this.render(); return; }
    if (bt && bt.dataset.ksel) { this.sv().skin = bt.dataset.ksel; this.store(); this.prevSkin = null; Sfx.click && Sfx.click(); this.show(this.prev); this.render(); return; }
    if (kv) { this.prevSkin = kv.dataset.kview; this.show(this.prev); this.render(); return; }
    if (bt && bt.dataset.dbuy) { if (this.buy(bt.dataset.dbuy)) { Sfx.coin && Sfx.coin(); Game.msg && Game.msg(`Koupil sis ${this.car(bt.dataset.dbuy).n}!`, 'good'); this.show(bt.dataset.dbuy); } }
    else if (bt && bt.dataset.dsel) { this.sv().sel = bt.dataset.dsel; this.store(); Sfx.click && Sfx.click(); this.show(bt.dataset.dsel); }
    else if (row && row.dataset.dview !== this.prev) this.show(row.dataset.dview);
    else return;
    this.render();
  },
  frame(dt) {
    this.idle = (this.idle || 0) + dt;
    if (this.idle > 3 && !this._drag) this.yaw += dt * 0.25;
    const cam = this.cam; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    cam.position.set(Math.sin(this.yaw) * Math.cos(this.pitch) * this.dist, 1 + Math.sin(this.pitch) * this.dist, Math.cos(this.yaw) * Math.cos(this.pitch) * this.dist);
    cam.lookAt(1.0 * Math.cos(this.yaw), 0.7, -1.0 * Math.sin(this.yaw));   // auto trochu vlevo – vpravo je seznam aut
    GarageDecor.update(dt, this.decor);
    const r = Game.renderer; r.shadowMap.needsUpdate = true; r.render(this.sc, cam);
  },
};
