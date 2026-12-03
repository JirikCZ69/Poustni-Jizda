// explore.js – průzkum Odysey: zajímavá místa mimo silnici (vidět zdálky podle kouře), mapa s mlhou,
// náhodné události na cestě a koop věci (páky do bunkru ve dvou, dalekohled, značky pro kámoše).
SUPPLIES.dalekohled = { name: 'Dalekohled (E = koukat, I = označit místo)', cat: 'binoc', value: 15 };
SUPPLIES.blackbox = { name: 'Černá skříňka z letadla (cennost)', cat: 'valuable', value: 60 };

const POI = {
  letadlo: { n: 'Zřícené letadlo', ic: 'plane', smoke: 0x2a2624, rad: 14, w: 1.2 },
  bunkr: { n: 'Vojenský bunkr', ic: 'shield', smoke: 0x7ab84a, rad: 11, w: 1 },
  oaza: { n: 'Oáza', ic: 'palm', smoke: 0x8ad8f0, rad: 13, w: 1 },
  dul: { n: 'Opuštěný důl', ic: 'pickaxe', smoke: 0xd0a040, rad: 13, w: 1 },
  nomadi: { n: 'Osada nomádů', ic: 'tent', smoke: 0xece4d4, rad: 13, w: 1 },
  vlak: { n: 'Vykolejený vlak', ic: 'train', smoke: 0x8a8a88, rad: 17, w: 0.9 },
  radio: { n: 'Radiostanice', ic: 'antenna', smoke: null, rad: 9, w: 0.8 },
  tabor: { n: 'Tábor banditů', ic: 'skull', smoke: 0x6a3a22, rad: 13, w: 1 },
};
const POI_LOOT = {
  letadlo: [4, 0.5, [['medkit', 2], ['defib', 0.6], ['watch', 1.5], ['gold', 0.6], ['ammo_pistol', 1], ['ammo_rifle', 1], ['w_smg', 0.5], ['w_pistol', 1], ['energy', 1], ['food', 1], ['dalekohled', 0.7]]],
  bunkr: [5, 0.9, [['w_sniper', 1], ['w_smg', 1], ['w_shotgun', 1], ['ammo_rifle', 2], ['ammo_shotgun', 1.5], ['ammo_pistol', 1.5], ['defib', 1], ['medkit', 1.5], ['engine', 1], ['gearbox', 0.6], ['dalekohled', 0.8]]],
  oaza: [3, 0.2, [['food', 2], ['energy', 2], ['medkit', 1.5], ['canister', 1.5], ['watch', 0.6], ['coolant', 1]]],
  dul: [5, 1.0, [['engine', 2], ['gearbox', 1.5], ['tire', 1], ['battery', 1], ['gold', 1.3], ['watch', 1], ['headlamp', 1], ['tirekit', 1], ['radiator', 0.8]]],
  nomadi: [3, 0.3, [['food', 2], ['energy', 1.5], ['canister', 1.5], ['oil', 1], ['coolant', 1], ['map', 1], ['headlamp', 0.8], ['dalekohled', 0.6]]],
  vlak: [6, 0.45, [['canister', 2], ['oil', 1], ['tire', 1.5], ['engine', 1], ['gearbox', 1], ['cosm', 2], ['spray', 1], ['tank', 1], ['repairkit', 1.2], ['tirekit', 0.8]]],
  radio: [2, 0.3, [['map', 2], ['energy', 1], ['food', 1], ['battery', 1.5], ['headlamp', 0.6]]],
  tabor: [5, 0.7, [['w_shotgun', 1], ['w_smg', 0.7], ['w_machete', 0.8], ['ammo_pistol', 2], ['ammo_shotgun', 1.5], ['ammo_rifle', 1.5], ['gold', 0.8], ['watch', 1], ['medkit', 1], ['cosm', 1]]],
};
const EVENTS = [['prepad', 2], ['stopar', 2], ['karavana', 1.4], ['letadlo', 1.1], ['bourka', 0.9], ['supi', 1.5]];

const Explore = {
  cells: new Map(), pings: [], evs: [], beacons: new Map(), binoc: false, mapZoom: 0,
  mats: new Map(),
  msg(t, c) { Game.msg(String(t).replace(/<(?!\/?(svg|path)\b)[^>]+>/g, ''), c); },   // HTML značky pryč, ikonky zůstanou
  mat(c) { let m = this.mats.get(c); if (!m) { m = U.mat(c); this.mats.set(c, m); } return m; },
  smokeTex() {
    if (!this._st) { const s = document.createElement('canvas'); s.width = s.height = 64; const q = s.getContext('2d'), g = q.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g; q.fillRect(0, 0, 64, 64); this._st = new THREE.CanvasTexture(s); }
    return this._st;
  },

  // ---------- generování (volá World při stavbě silnice; deterministické = kámoši mají stejná místa) ----------
  place(world, p) {
    const rand = world.rand, kind = U.pickWeighted(rand(), Object.entries(POI).map(([k, v]) => [k, v.w]));
    const D = POI[kind], nx = Math.cos(p.t), nz = Math.sin(p.t), side = rand() < 0.5 ? 1 : -1, off0 = 45 + rand() * 75;
    for (let k = 0; k < 6; k++) {
      const sd = k % 2 ? -side : side, off = off0 + Math.floor(k / 2) * 18, x = p.x + nx * sd * off, z = p.z + nz * sd * off;
      if (!world.houseFree(x, z, D.rad)) continue;
      const h = { type: 'poi', poi: kind, x, z, ry: Math.atan2(-nx * sd, -nz * sd), y: world.L(x, z), rad: D.rad, km: p.s / 1000, s: p.s, id: world.pois.length, spawned: false };
      h.loot = this.rollLoot(kind, h.km, rand);
      world.addHouse(h); world.pois.push(h);
      return h;
    }
    return null;
  },
  rollLoot(kind, km, rand) {
    const [n, bonus, tbl] = POI_LOOT[kind], t = tbl.filter(([x]) => !(x in WEAPON_GATE) || km + 3 >= WEAPON_GATE[x]), out = [];
    if (kind === 'letadlo') out.push(['blackbox', {}]);
    if (kind === 'radio') out.push(['dalekohled', {}]);
    for (let i = 0; i < n; i++) out.push(Items.rollOne(U.pickWeighted(rand(), t), km + 2, rand, bonus));
    if (kind === 'bunkr' || kind === 'dul') out.push(Items.rollOne(U.pickWeighted(rand(), [['engine', 2], ['gearbox', 1], ['tire', 1]]), km + 6, rand, 1.2));
    return out;
  },

  // ---------- stavba místa (volá Buildings.build při stavbě chunku) ----------
  build(world, h, group, cols, floors) {
    const r = U.rng(Math.floor(h.x * 13 + h.z * 7) ^ world.seed), b = Buildings.ctx(h, cols, floors, 1), y0 = h.y;
    const self = this, own = [];
    const put = (geo, c, lx, ly, lz, rx, ry, rz, par) => {
      const m = new THREE.Mesh(geo, typeof c === 'number' ? self.mat(c) : c);
      if (par) { m.position.set(lx, ly, lz); m.rotation.set(rx || 0, ry || 0, rz || 0); par.add(m); }
      else { const [wx, wz] = b.toW(lx, lz); m.position.set(wx, y0 + ly, wz); m.rotation.set(rx || 0, h.ry + (ry || 0), rz || 0, 'YXZ'); group.add(m); }
      m.castShadow = true; m.receiveShadow = true; return m;
    };
    const bx = (w, hh, d, lx, ly, lz, c, rx, ry, rz, par) => put(new THREE.BoxGeometry(w, hh, d), c, lx, ly, lz, rx, ry, rz, par);
    const grp = (lx, ly, lz, rx, ry, rz) => { const g = new THREE.Group(), [wx, wz] = b.toW(lx, lz); g.position.set(wx, y0 + ly, wz); g.rotation.set(rx || 0, h.ry + (ry || 0), rz || 0, 'YXZ'); group.add(g); return g; };
    const col = (lx, lz, w, d, ry2) => { const [wx, wz] = b.toW(lx, lz), o = { t: 'b', x: wx, z: wz, hw: w / 2, hd: d / 2, ry: h.ry + (ry2 || 0), kind: 'wall' }; cols.push(o); return o; };
    const sign = (txt, lx, ly, lz, w, bg, fg, ry2) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshBasicMaterial({ map: U.textTexture(txt, 256, 64, bg, fg), side: THREE.DoubleSide })); m.userData.ownMat = true; const [sx, sz] = b.toW(lx, lz); m.position.set(sx, y0 + ly, sz); m.rotation.y = h.ry + (ry2 || 0); group.add(m); };
    const fire = (lx, lz) => {
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; b.box('vc', 0.3, 0.2, 0.3, lx + Math.cos(a) * 0.7, 0.1, lz + Math.sin(a) * 0.7, 0x6a6460); }
      for (let i = 0; i < 3; i++) bx(1.1, 0.14, 0.14, lx, 0.12, lz, 0x4a3020, 0, i * 1.05, 0);
      const fm = new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.85 }), fl = put(new THREE.ConeGeometry(0.35, 0.9, 6), fm, lx, 0.55, lz); fl.castShadow = false; fl.userData.ownMat = true;
      const L = new THREE.PointLight(0xff8a3a, 1.3, 16, 2); const [wx, wz] = b.toW(lx, lz); L.position.set(wx, y0 + 1.2, wz); group.add(L);
      own.push({ fire: fl, light: L });
    };
    const npc = (lx, lz, seed) => {
      const a = Avatar.build(this.rndLook(U.rng(seed))), [wx, wz] = b.toW(lx, lz); a.position.set(wx, y0, wz); a.rotation.y = h.ry; group.add(a);
      h.npc = { x: wx, z: wz, y: y0 + 1.6 };
    };
    const camel = (lx, lz, ry2) => {
      const g = grp(lx, 0, lz, 0, ry2), c = 0xc8a070, cd = 0xa8804a;
      bx(0.75, 0.7, 1.8, 0, 1.55, 0, c, 0, 0, 0, g); bx(0.6, 0.45, 0.7, 0, 2.05, -0.1, cd, 0, 0, 0, g);
      bx(0.3, 0.9, 0.3, 0, 2.0, 1.05, c, -0.5, 0, 0, g); bx(0.32, 0.3, 0.55, 0, 2.45, 1.35, c, 0, 0, 0, g);
      for (const [x, z] of [[-0.25, 0.7], [0.25, 0.7], [-0.25, -0.7], [0.25, -0.7]]) bx(0.16, 1.25, 0.16, x, 0.62, z, cd, 0, 0, 0, g);
      bx(0.7, 0.08, 0.9, 0, 1.92, 0.25, 0xb03020, 0, 0, 0, g);
      col(lx, lz, 0.9, 2, ry2);
    };
    let slots = [];
    const K = h.poi;
    if (K === 'letadlo') {
      const wc = 0xd8dcdf, gc = 0xc8ccd0, win = (c) => ({ c, w: 0.5, y0: 1.2, y1: 1.7, win: true });
      for (const sx of [-1.35, 1.35]) { b.wall('metal', wc, 'z', sx, -7, 6, 2.5, 0.12, 0.15, [win(-4.5), win(-2), win(0.5), win(3)]); b.box('vc', 0.02, 0.15, 13, sx * 1.055, 1.0, -0.5, 0xb03020); }
      b.box('metal', 2.84, 0.16, 13.4, 0, 2.72, -0.5, wc); b.box('vc', 2.6, 0.15, 13, 0, 0.08, -0.5, 0x4a4c50); b.floor(0, -0.5, 1.3, 6.5, 0.15);
      b.box('metal', 2.84, 2.6, 0.14, 0, 1.45, -7.05, wc, true);
      for (let i = 0; i < 4; i++) bx(0.5 + r() * 0.6, 0.6 + r(), 0.12, -1 + i * 0.7, 2.2 - r() * 0.8, 6.05, wc, r() * 0.5, 0, r() - 0.5);   // utržený okraj
      b.box('metal', 0.16, 3.2, 2.6, 0, 4.2, -6.4, wc); b.box('metal', 5.4, 0.12, 1.6, 0, 2.85, -6.6, gc); b.box('vc', 0.17, 1, 1.2, 0, 4.9, -6.6, 0xb03020);
      bx(7.4, 0.24, 2.7, -5, 0.55, -1, gc, 0, 0, 0.07); col(-5, -1, 7.4, 2.7);
      bx(2.4, 0.24, 2.7, 2.6, 0.55, -1, gc); bx(5.6, 0.24, 2.5, 7.4, 0.25, 4.5, gc, 0, 0.6, 0.12); col(7.4, 4.5, 5.6, 2.5, 0.6);
      put(new THREE.CylinderGeometry(0.55, 0.5, 2, 12), 0x5a5e62, -3.3, 0.45, -0.7, Math.PI / 2); put(new THREE.CylinderGeometry(0.55, 0.5, 2, 12), 0x3a3a3a, 5.2, 0.5, 2.4, Math.PI / 2, 0.8, 0.3);
      const ck = grp(2.2, 1.2, 10.5, 0, 0.55, 0.18); bx(2.6, 2.4, 3.2, 0, 0, 0, wc, 0, 0, 0, ck); bx(2.2, 0.7, 0.1, 0, 0.55, 1.62, 0x1a2a3a, -0.4, 0, 0, ck); bx(2.62, 0.15, 3.22, 0, -0.3, 0, 0xb03020, 0, 0, 0, ck); col(2.2, 10.5, 2.8, 3.4, 0.55);
      for (let z = -6; z <= 4; z += 1.5) for (const sx of [-0.8, 0.8]) { const tip = r() < 0.25; b.box('vc', 0.5, 0.55, 0.5, sx, tip ? 0.4 : 0.45, z, 0x2a3a6a, false, 1, tip ? r() * 2 : 0); }
      for (let i = 0; i < 10; i++) { const a = r() * 6.28, d = 5 + r() * 10; bx(0.3 + r() * 0.6, 0.15 + r() * 0.3, 0.3 + r() * 0.6, Math.cos(a) * d, 0.12, Math.sin(a) * d + 2, [0xa83020, 0x3060a0, 0x6a4a2a, 0xc8ccd0, 0x2a2a2a][i % 5], 0, r() * 3, 0); }
      const burn = put(new THREE.CircleGeometry(6, 18), new THREE.MeshBasicMaterial({ color: 0x1a1612, transparent: true, opacity: 0.55, depthWrite: false }), 1, 0.04, 6); burn.rotation.set(-Math.PI / 2, 0, 0); burn.castShadow = false; burn.userData.ownMat = true;
      slots = [[0, 0.15, -5.5], [0, 0.15, -3], [0, 0.15, -0.5], [0, 0.15, 2], [0.7, 0.15, 4.5], [3.5, 0, 7], [-4.5, 0, 4], [0, 0, -9]];
    }
    if (K === 'bunkr') {
      const cc = 0x9a988c;
      b.wall('concrete', cc, 'x', 4, -4.3, 4.3, 3, 0.5, 0, [{ c: 0, w: 2, y0: 0, y1: 2.2 }]);
      b.wall('concrete', cc, 'x', -4, -4.3, 4.3, 3, 0.5, 0, []);
      for (const sx of [-4.05, 4.05]) b.wall('concrete', cc, 'z', sx, -3.75, 3.75, 3, 0.5, 0, []);
      b.box('concrete', 9.2, 0.6, 9.2, 0, 3.3, 0, 0x8a887c); b.box('fabric', 9.8, 0.05, 9.8, 0, 3.65, 0, 0x4a5a3a);
      b.box('vc', 7.5, 0.1, 7.5, 0, 0.05, 0, 0x5a5a55); b.floor(0, 0, 3.7, 3.7, 0.1);
      for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) b.box('vc', 0.9, 0.35, 0.5, sx * (1.9 + i * 0.05), 0.2 + (i % 3) * 0.36, 5.2 + Math.floor(i / 3) * 0.5, 0x8a7a58);
      for (let i = -3; i <= 3; i++) b.box('vc', 0.6, 0.12, 0.02, i * 0.62, 2.45, 4.27, i % 2 ? 0x1a1a1a : 0xe8c020);
      sign('ARMÁDA', 0, 2.75, 4.28, 2.4, '#3a4a2a', '#f0e0a0');
      b.box('vc', 1.6, 0.9, 1, -2.5, 0.45, -3, 0x4a5a3a); b.box('vc', 1.6, 0.9, 1, 2.5, 0.45, -3, 0x4a5a3a); b.box('vc', 0.1, 1.6, 2.2, -3.7, 0.9, 0, 0x5a5040);
      const door = bx(2.05, 2.25, 0.18, h.open ? 2.1 : 0, 1.12, 4.0, 0x4a524a); h.doorMesh = door; h.doorL = b.toW(0, 4.0); h.doorO = b.toW(2.1, 4.0);
      for (let i = 0; i < 4; i++) bx(0.12, 0.12, 0.2, 0.7, 0.4 + i * 0.5, 0, 0xe8c020, 0, 0, 0, door);
      if (!h.open) h.doorCol = col(0, 4.0, 2.1, 0.4);
      h.levers = [];
      for (const sx of [-6.5, 6.5]) {
        b.box('vc', 0.35, 1.1, 0.35, sx, 0.55, 6.5, 0x5a5a55, true); b.box('vc', 0.5, 0.3, 0.42, sx, 1.15, 6.5, 0xe8c020);
        const hg = grp(sx, 1.3, 6.5); bx(0.08, 0.7, 0.08, 0, 0.3, 0, 0x2a2a2a, 0, 0, 0, hg); bx(0.16, 0.16, 0.16, 0, 0.66, 0, 0xd02020, 0, 0, 0, hg);
        hg.rotation.x = h.open ? 0.9 : -0.6;
        const [lx, lz] = b.toW(sx, 6.5); h.levers.push({ x: lx, z: lz, y: y0 + 1.2, g: hg });
      }
      slots = [[0, 0.1, -1.2], [-1, 0.1, 0.5], [1, 0.1, -0.4], [0, 0.1, 0.8], [-0.8, 0.1, -0.9], [0.9, 0.1, 0.9], [0, 0.1, 0]];
    }
    if (K === 'oaza') {
      const wm = new THREE.MeshPhongMaterial({ color: 0x2f86b0, transparent: true, opacity: 0.86, shininess: 120, specular: 0xffffff });
      const pond = put(new THREE.CircleGeometry(5.5, 28), wm, 0, 0.07, 0); pond.rotation.set(-Math.PI / 2, 0, 0); pond.castShadow = false; pond.userData.ownMat = true;
      const shore = put(new THREE.RingGeometry(5.4, 7.6, 28), 0x6a8a3a, 0, 0.05, 0); shore.rotation.set(-Math.PI / 2, 0, 0); shore.castShadow = false;
      for (let i = 0; i < 7; i++) {
        const a = i / 7 * Math.PI * 2 + r() * 0.4, d = 7 + r() * 2.5, px = Math.cos(a) * d, pz = Math.sin(a) * d, g = grp(px, 0, pz, 0, r() * 6.28), lean = 0.12 + r() * 0.15, hh = 5 + r() * 2.5;
        let y = 0, z = 0; for (let s = 0; s < 5; s++) { bx(0.36 - s * 0.03, hh / 5 + 0.05, 0.36 - s * 0.03, 0, y + hh / 10, z, s % 2 ? 0x7a5a34 : 0x8a6a40, lean * s * 0.4, 0, 0, g); y += hh / 5; z += Math.sin(lean * s * 0.4) * hh / 5; }
        for (let k = 0; k < 8; k++) { const la = k / 8 * Math.PI * 2, f = new THREE.Group(); f.position.set(0, y, z); f.rotation.set(0, la, 0); g.add(f); bx(0.5, 0.06, 2.4, 0, -0.25, 1.1, k % 2 ? 0x3a8a3a : 0x4a9a3a, 0.35, 0, 0, f); }
        for (let k = 0; k < 3; k++) bx(0.2, 0.2, 0.2, Math.cos(k * 2) * 0.22, y - 0.25, z + Math.sin(k * 2) * 0.22, 0x5a3a1a, 0, 0, 0, g);
        col(px, pz, 0.5, 0.5);
      }
      for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 5.8 + r() * 3; b.box('vc', 0.12, 0.3 + r() * 0.4, 0.12, Math.cos(a) * d, 0.2, Math.sin(a) * d, 0x5a9a3a); }
      b.cyl('vc', 0.8, 0.9, 9, 0.45, -3, 0x8a8478, true); b.cyl('vc', 0.6, 0.05, 9, 0.92, -3, 0x1a3a4a); b.box('vc', 0.1, 1.6, 0.1, 8.3, 1.4, -3, 0x5a3a22); b.box('vc', 0.1, 1.6, 0.1, 9.7, 1.4, -3, 0x5a3a22); b.box('vc', 1.6, 0.1, 0.1, 9, 2.2, -3, 0x5a3a22);
      h.heal = true;
      slots = [[7.5, 0, 3], [-7, 0, -2], [3, 0, -7.5], [-4, 0, 7]];
    }
    if (K === 'dul') {
      const rock = 0x8a6a4a, wood = 0x6a4a2a;
      bx(5.5, 7, 15, -4.6, 1.5, -2, rock); col(-4.6, -2, 5.5, 15); bx(5.5, 7, 15, 4.6, 1.5, -2, rock); col(4.6, -2, 5.5, 15);
      bx(3.8, 2.2, 15, 0, 4.4, -2, rock); bx(14.5, 7, 3, 0, 1.5, -10.4, rock); col(0, -10.4, 14.5, 3);
      for (let i = 0; i < 7; i++) bx(2 + r() * 3, 1.5 + r() * 2, 2 + r() * 3, (r() - 0.5) * 11, 5 + r() * 1.5, -9 + r() * 12, i % 2 ? 0x7a5a3a : 0x9a7a54, r() * 0.5, r() * 3, r() * 0.5);
      for (let z = 5.4; z >= -8; z -= 3.2) { for (const sx of [-1.65, 1.65]) b.box('vc', 0.25, 3.3, 0.25, sx, 1.65, z, wood); b.box('vc', 3.6, 0.28, 0.3, 0, 3.4, z, wood); }
      for (let z = 7; z >= -8.5; z -= 0.9) b.box('vc', 1.6, 0.08, 0.22, 0, 0.05, z, 0x4a3420);
      for (const sx of [-0.5, 0.5]) b.box('vc', 0.07, 0.1, 16, sx, 0.12, -0.8, 0x6a6a6a);
      const cart = grp(0, 0, 6.3); bx(1.2, 0.7, 1.6, 0, 0.6, 0, 0x5a4a3a, 0, 0, 0, cart); bx(1.1, 0.25, 1.5, 0, 0.98, 0, 0x3a3a3a, 0, 0, 0, cart); for (const [x, z] of [[-0.55, 0.5], [0.55, 0.5], [-0.55, -0.5], [0.55, -0.5]]) bx(0.1, 0.3, 0.3, x, 0.2, z, 0x2a2a2a, 0, 0, 0, cart); col(0, 6.3, 1.3, 1.7);
      sign('DŮL', 0, 3.85, 5.6, 1.6, '#4a3420', '#f0d080');
      const lan = put(new THREE.BoxGeometry(0.15, 0.22, 0.15), new THREE.MeshBasicMaterial({ color: 0xffc860 }), 1.4, 2.4, -2); lan.castShadow = false; lan.userData.ownMat = true;
      const L = new THREE.PointLight(0xffb050, 0.9, 10, 2); const [lx, lz] = b.toW(1.3, -2); L.position.set(lx, y0 + 2.3, lz); group.add(L);
      slots = [[0, 0, -6], [0.8, 0, -7.5], [-0.8, 0, -8], [0, 0, -3.5], [0.9, 0, -1.5], [-0.9, 0, 0.5]];
    }
    if (K === 'nomadi') {
      [[-5, -3, 0.5, 0xb83a2a], [5, -3, -0.5, 0xd8c8a0], [0, -6.5, 0, 0x8a5a3a]].forEach(([x, z, ry, c]) => { b.prism('fabric', 3.4, 2.4, 3.8, x, 0, z, c, ry); col(x, z, 3.2, 3.6, ry); });
      fire(0, 0);
      b.box('fabric', 2.8, 0.03, 1.8, 0, 0.02, 3.8, 0x9a2a3a); for (let i = 0; i < 5; i++) b.box('vc', 0.3, 0.25, 0.3, -1 + i * 0.5, 0.15, 3.4, [0xd0a040, 0x6a4a2a, 0xc04030, 0x3a6a9a, 0xe8e0d0][i]);
      npc(0, 4.6, Math.floor(h.x * 7 + h.z));
      camel(-7.5, 3, 0.8); camel(8, 2, -0.6);
      slots = [[-5, 0, -0.5], [5, 0, -0.5], [2, 0, -6.5], [-2.5, 0, 2]];
    }
    if (K === 'vlak') {
      for (let x = -16; x <= 16; x += 1.1) b.box('vc', 0.25, 0.1, 2.2, x, 0.05, -2, 0x5a4028);
      for (const sz of [-2.72, -1.28]) b.box('vc', 34, 0.12, 0.1, 0, 0.16, sz, 0x6a6a6a);
      const loco = grp(-9, 1.3, 1.5, 1.35, 0.25, 0);
      bx(9, 2.4, 2.5, 0, 0, 0, 0x2a3a2a, 0, 0, 0, loco); bx(3, 3, 2.6, -3.2, 0.4, 0, 0x22301e, 0, 0, 0, loco); bx(0.8, 0.9, 0.8, 3.3, 1.6, 0, 0x1a1a1a, 0, 0, 0, loco); bx(0.4, 1.6, 2.6, 4.6, -0.6, 0, 0xb03020, 0, 0, 0, loco);
      for (let i = 0; i < 4; i++) for (const sz of [-1.1, 1.1]) { const w = bx(0.15, 1.2, 1.2, -3 + i * 2, -1.3, sz, 0x1a1a1a, 0, 0, 0, loco); w.rotation.x = Math.PI / 4; }
      col(-9, 1.5, 9.5, 3.2, 0.25);
      const wag = grp(2.5, 0, -2, 0, -0.12, 0);
      bx(8, 2.6, 2.7, 0, 1.75, 0, 0x8a4a2a, 0, 0, 0, wag); bx(8.1, 0.2, 2.8, 0, 3.1, 0, 0x5a3a22, 0, 0, 0, wag); bx(2.2, 2.2, 0.05, 0.5, 1.6, 1.38, 0x1a1208, 0, 0, 0, wag);
      for (const x of [-2.8, 2.8]) for (const z of [-1, 1]) bx(0.7, 0.7, 0.15, x, 0.45, z * 1.15, 0x1a1a1a, 0, 0, 0, wag);
      col(2.5, -2, 8.2, 2.9, -0.12);
      const tank = grp(12, 1.2, 2.5, -1.4, 0.5, 0); put(new THREE.CylinderGeometry(1.2, 1.2, 7, 14), 0x3a3a3c, 0, 0, 0, 0, 0, Math.PI / 2, tank); bx(7.4, 0.3, 1.6, 0, -1.25, 0, 0x2a2a2a, 0, 0, 0, tank); col(12, 2.5, 7.4, 2.5, 0.5);
      for (let i = 0; i < 9; i++) { const x = 0.5 + (r() - 0.3) * 6, z = 1 + r() * 4.5; b.box('vc', 0.9, 0.7, 0.9, x, 0.35, z, i % 3 ? 0x8a6a3a : 0x6a5030, true, 1, r() * 3); }
      const oil = put(new THREE.CircleGeometry(3.5, 16), new THREE.MeshBasicMaterial({ color: 0x0c0a08, transparent: true, opacity: 0.6, depthWrite: false }), 12, 0.04, 5); oil.rotation.set(-Math.PI / 2, 0, 0); oil.castShadow = false; oil.userData.ownMat = true;
      slots = [[-1.5, 0, 3], [1.5, 0, 4.5], [3.5, 0, 2.5], [-4, 0, 5], [6, 0, 4], [0, 0, 6], [8, 0, 5.5]];
    }
    if (K === 'radio') {
      b.wall('planks', 0xb89a70, 'x', 1.5, -1.8, 1.8, 2.5, 0.12, 0, [{ c: 0.6, w: 1, y0: 0, y1: 2 }]);
      b.wall('planks', 0xb89a70, 'x', -1.5, -1.8, 1.8, 2.5, 0.12, 0, [{ c: 0, w: 0.8, y0: 1.1, y1: 1.7, win: true }]);
      for (const sx of [-1.8, 1.8]) b.wall('planks', 0xb89a70, 'z', sx, -1.44, 1.44, 2.5, 0.12, 0, [{ c: 0, w: 0.8, y0: 1.1, y1: 1.7, win: true }]);
      b.box('metal', 4.2, 0.12, 3.6, 0, 2.6, 0, 0x8a8a80); b.box('floor', 3.5, 0.08, 2.9, 0, 0.04, 0, 0x8a6a4a); b.floor(0, 0, 1.75, 1.45, 0.08);
      b.box('vc', 2, 0.8, 0.7, -0.4, 0.4, -1.05, 0x5a4a3a); b.box('vc', 1.4, 0.5, 0.45, -0.4, 1.05, -1.15, 0x3a3e3a);
      for (let i = 0; i < 5; i++) b.box('vc', 0.08, 0.08, 0.03, -0.9 + i * 0.25, 1.1, -0.91, [0xe0e0e0, 0x30c050, 0xe0e0e0, 0xd04020, 0xe0e0e0][i]);
      const [cx, cz] = b.toW(-0.4, -0.6); h.console = { x: cx, z: cz, y: y0 + 1.1 };
      const mx = 5, mz = -2, H = 26;
      for (const [ox, oz] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) b.box('vc', 0.12, H, 0.12, mx + ox, H / 2, mz + oz, 0xc8c8c0, true);
      for (let y = 1.5; y < H; y += 2) { b.box('vc', 0.95, 0.06, 0.06, mx, y, mz - 0.45, 0xd04020); b.box('vc', 0.95, 0.06, 0.06, mx, y, mz + 0.45, 0xc8c8c0); b.box('vc', 0.06, 0.06, 0.95, mx - 0.45, y + 1, mz, 0xc8c8c0); b.box('vc', 0.06, 0.06, 0.95, mx + 0.45, y + 1, mz, 0xd04020); }
      b.box('vc', 0.08, 4, 0.08, mx, H + 2, mz, 0xc8c8c0);
      const lamp = put(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 }), mx, H + 4.1, mz); lamp.castShadow = false; lamp.userData.ownMat = true; own.push({ blink: lamp });
      const dish = put(new THREE.CylinderGeometry(1.1, 0.25, 0.35, 16), 0xe8e8e0, mx, 14, mz + 0.9, -1.1); dish.castShadow = false;
      sign('VYSÍLAČ 7', 0, 2.9, 1.56, 1.8, '#5a2a1a', '#f0e8d0');
      slots = [[0.8, 0.08, -0.8], [1, 0.08, 0.7], [3, 0, 2], [-3, 0, 1.5]];
    }
    if (K === 'tabor') {
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; if (Math.abs(U.wrapAngle(a - Math.PI / 2)) < 0.45) continue; const x = Math.cos(a) * 10, z = Math.sin(a) * 10;
        if (i % 3 === 0) { for (let k = 0; k < 3; k++) b.cyl('vc', 0.45, 0.3, x, 0.15 + k * 0.3, z, 0x1a1a1a, k === 0); }
        else { b.box('vc', 2.2, 0.9, 0.7, x, 0.45, z, 0x8a7a58, true, 1, -a + Math.PI / 2); } }
      [[-4, -3, 0.3], [4, -4, -0.4]].forEach(([x, z, ry]) => { b.prism('fabric', 3.2, 2.2, 3.6, x, 0, z, 0x3a3428, ry); col(x, z, 3, 3.4, ry); });
      fire(0, 0);
      const wr = grp(-6, 0.7, 3, 0, 0.9, 0.12); bx(1.9, 0.6, 4.2, 0, 0, 0, 0x5a2a20, 0, 0, 0, wr); bx(1.7, 0.6, 2, 0, 0.55, -0.4, 0x4a2018, 0, 0, 0, wr); col(-6, 3, 2, 4.3, 0.9);
      b.box('vc', 0.12, 6, 0.12, 6, 3, -1, 0x4a3420); const fl = put(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshBasicMaterial({ map: Ic.texture('skull', 128, 80, '#1a1a1a', '#f0f0f0'), side: THREE.DoubleSide }), 6.85, 5.4, -1); fl.userData.ownMat = true; fl.castShadow = false;
      b.box('vc', 1.6, 1, 1, 0, 0.5, -6, 0x4a3a2a, true); b.box('vc', 1.65, 0.1, 1.05, 0, 1.02, -6, 0x2a2a2a);
      slots = [[0, 0, -4.8], [1, 0, -5], [-1, 0, -5.2], [-4, 0, -0.8], [4, 0, -1.8], [2, 0, 2]];
    }
    b.build(group);
    h.fx = own;
    if (!h.spawned) {
      h.spawned = true;
      h.loot.forEach(([type, data], i) => {
        let sl = slots[i % slots.length]; if (type === 'blackbox' && K === 'letadlo') sl = [0, 0, -9];
        const [wx, wz] = b.toW(sl[0] + (i >= slots.length ? 0.5 : 0), sl[2]);
        Items.spawn(type, wx, sl[1] > 0 ? y0 + sl[1] : world.height(wx, wz), wz, data);
      });
    }
  },
  rndLook(r) {
    const pk = (o) => { const k = Object.keys(o).filter(x => o[x][1] <= 6); return k[Math.floor(r() * k.length)]; };
    return { skin: Math.floor(r() * AV_SKIN.length), hair: pk(AV_HAIR), hairCol: Math.floor(r() * 7), beard: pk(AV_BEARD), shirt: Math.floor(r() * 13), pants: Math.floor(r() * 14), hatCol: Math.floor(r() * 13), top: pk(AV_TOP), hat: ['satek', 'turban', 'klobouk', 'none', 'kulich'][Math.floor(r() * 5)], face: r() < 0.3 ? 'satek' : 'none', back: 'none' };
  },

  // ---------- běh hry ----------
  reset() {
    const sc = Game.scene;
    for (const [, bc] of this.beacons) sc.remove(bc.g); this.beacons.clear();
    for (const p of this.pings) sc.remove(p.g); this.pings = [];
    for (const e of this.evs) this.evRemove(e); this.evs = [];
    this.cells = new Map(); this.binoc = false; this.mapZoom = 0; this.mapOn = false; this.mapV = null; this.showMap(false); this._cellT = 0;
    this.evRng = U.rng((World.seed * 3 + 11) >>> 0); this.nextEv = 1400 + this.evRng() * 900;
    this.healMsg = 0;
    setTimeout(() => { if (Game.playing) Explore.msg(`${Ic('map')} <b>${Settings.keyName(Settings.key('map'))}</b> = mapa průzkumu · <b>${Settings.keyName(Settings.key('ping'))}</b> = označit místo · Barevný kouř na obzoru = zajímavé místo mimo silnici!`, 'good'); }, 9000);
  },
  update(dt, km) {
    if (!World.pois || !Game.playing) return;
    const px = Player.x, pz = Player.z, t = performance.now() / 1000;
    // prozkoumané okolí (moje + kámošů) do mapy
    this._cellT -= dt;
    if (this._cellT <= 0) {
      this._cellT = 0.3; this.reveal(px, pz, 150);
      if (Net.active) for (const p of Net.others()) if (p.target) { const q = Odysea.matePos(p); this.reveal(q.x, q.z, 150); }
    }
    // místa: kouř zdálky, objevení, efekty
    for (const h of World.pois) {
      const d = Math.hypot(h.x - px, h.z - pz);
      if (d < 1700) this.beacon(h, d, t); else if (this.beacons.has(h.id)) { Game.scene.remove(this.beacons.get(h.id).g); this.beacons.delete(h.id); }
      if (d < 1100 && !h.seen) h.seen = true;
      if (!h.disc && d < h.rad + 18 && Player.alive) this.discover(h, true);
      if (d > 200) continue;
      for (const f of h.fx || []) {
        if (f.fire) { const s = 0.8 + Math.sin(t * 17 + h.id) * 0.12 + Math.random() * 0.12; f.fire.scale.set(1, s, 1); f.light.intensity = 1.1 + Math.random() * 0.4; }
        if (f.blink) f.blink.visible = Math.sin(t * 4) > 0;
      }
      if (h.heal && d < 10 && Player.alive && Player.health < Player.maxHealth) { Player.health = Math.min(Player.maxHealth, Player.health + dt * 6); if (t - this.healMsg > 30) { this.healMsg = t; Explore.msg(Ic('palm') + ' Oáza tě osvěžuje – zdraví se rychle doplňuje', 'good'); } }
      if (h.poi === 'tabor' && !h.raided && d < 75 && Player.alive) { h.raided = true; this.banditsAt(h.x, h.z, 2, h.ry); Explore.msg(Ic('skull') + ' Tábor banditů! Vyjíždějí proti tobě – v táboře je jejich kořist.', 'bad'); Sfx.horn && Sfx.horn(); }
      if (h.poi === 'bunkr' && h.doorMesh) {
        const lv = h.levers || [], now = t;
        lv.forEach((l, i) => { const on = (h.lev && h.lev[i] > now) || h.open; l.g.rotation.x = U.lerp(l.g.rotation.x, on ? 0.9 : -0.6, dt * 8); });
        const tgt = h.open ? 1 : 0; h.doorK = U.lerp(h.doorK || 0, tgt, dt * 1.2);
        const [ax, az] = h.doorL, [bx, bz] = h.doorO; h.doorMesh.position.x = U.lerp(ax, bx, h.doorK); h.doorMesh.position.z = U.lerp(az, bz, h.doorK);
      }
    }
    // dalekohled
    if (this.binoc && (!Player.held || Player.held.type !== 'dalekohled' || Game.inCar || !Player.alive)) this.toggleBinoc(false);
    // značky
    for (let i = this.pings.length - 1; i >= 0; i--) {
      const p = this.pings[i]; p.life -= dt;
      if (p.life <= 0) { Game.scene.remove(p.g); this.pings.splice(i, 1); continue; }
      p.dia.rotation.y += dt * 2; p.dia.position.y = 3 + Math.sin(t * 3) * 0.3;
      const dd = Math.hypot(p.x - px, p.z - pz), s = Math.max(1, dd / 40); p.dia.scale.setScalar(s); p.beam.material.opacity = 0.35 * Math.min(1, p.life / 5);
    }
    // náhodné události na cestě
    if (Game.maxS >= this.nextEv - 320) { this.startEvent(this.nextEv); this.nextEv += 1300 + this.evRng() * 1100; }
    for (let i = this.evs.length - 1; i >= 0; i--) { const e = this.evs[i]; if (this.evUpdate(e, dt, t) === false || Math.hypot(e.x - px, e.z - pz) > 1100) { this.evRemove(e); this.evs.splice(i, 1); } }
    if (this.mapOn && (!Player.alive || Player.downed)) this.closeMap(false);
    if (this.mapOn && !this._mDrag && (this._mapT = (this._mapT || 0) - dt) <= 0) { this._mapT = 0.2; this.drawMap(); }
  },
  reveal(x, z, R) {
    const C = 25, r = Math.ceil(R / C), cx = Math.floor(x / C), cz = Math.floor(z / C);
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
      if (i * i + j * j > r * r) continue;
      const k = (cx + i) + ',' + (cz + j); if (this.cells.has(k)) continue;
      const wx = (cx + i + 0.5) * C, wz = (cz + j + 0.5) * C, bio = World.biome(wz), c = new THREE.Color(bio.ground[1]);
      const e = World.L(wx, wz); c.multiplyScalar(0.78 + U.clamp(e / 60, 0, 0.4));
      this.cells.set(k, '#' + c.getHexString());
    }
  },
  beacon(h, d, t) {
    const D = POI[h.poi]; let bc = this.beacons.get(h.id);
    if (!bc) {
      const g = new THREE.Group(); g.position.set(h.x, h.y, h.z); Game.scene.add(g); bc = { g, puffs: [] };
      if (D.smoke !== null) for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex(), color: D.smoke, transparent: true, depthWrite: false, fog: false })); g.add(s); bc.puffs.push({ s, ph: i / 14 }); }
      if (h.poi === 'radio') { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex(), color: 0xff2010, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.position.set(5 * Math.cos(h.ry) + -2 * Math.sin(h.ry), 30.1, -5 * Math.sin(h.ry) + -2 * Math.cos(h.ry)); g.add(s); bc.lamp = s; }
      if (h.poi === 'nomadi' || h.poi === 'tabor') { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex(), color: 0xff7a20, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); s.position.y = 1.5; g.add(s); bc.glow = s; }
      this.beacons.set(h.id, bc);
    }
    const far = U.smooth(60, 260, d), night = Hazards.isNight();
    for (const p of bc.puffs) {
      const k = (t * 0.045 + p.ph) % 1, y = 3 + k * 46, sc = 3 + k * 9;
      p.s.position.set(Math.sin(k * 6 + p.ph * 9) * 1.5 + k * 6, y, Math.cos(k * 5 + p.ph * 7) * 1.5);
      p.s.scale.set(sc, sc, 1); p.s.material.opacity = (0.55 * Math.sin(k * Math.PI)) * (0.35 + far * 0.65) * (night ? 0.35 : 1);
    }
    if (bc.lamp) { const on = Math.sin(t * 4) > 0; bc.lamp.visible = on; const s = 2 + d / 80; bc.lamp.scale.set(s, s, 1); }
    if (bc.glow) { bc.glow.visible = night; const s = 5 + d / 60; bc.glow.scale.set(s, s, 1); bc.glow.material.opacity = 0.6 + Math.random() * 0.15; }
  },
  discover(h, mine) {
    if (h.disc) return; h.disc = true; h.seen = true;
    const D = POI[h.poi];
    if (mine) {
      Game.bigText(`${Ic(D.ic)} ${D.n.toUpperCase()}`); Explore.msg(`${Ic('compass')} Objeveno: <b>${D.n}</b>${this.hint(h)}`, 'good'); Sfx.coin && Sfx.coin();
      Career.ev('poi'); if (Net.active) Net.send({ t: 'xdisc', id: h.id });
    } else Explore.msg(`${Ic('compass')} Kámoš objevil: <b>${D.n}</b> – je na mapě (${Settings.keyName(Settings.key('map'))})`, 'good');
  },
  hint(h) {
    return { letadlo: ' – uvnitř trupu a u ocasu (černá skříňka!) je kořist', bunkr: ' – dveře otevřou páky po stranách' + (Odysea.coop ? ' (každý jednu, naráz!)' : ' (drž E na páce)'), oaza: ' – u vody se rychle hojíš', dul: ' – v tunelu jsou kvalitní díly a zlato, vezmi čelovku', nomadi: ' – nomád obchoduje (E)', vlak: ' – kolem vagonů je rozsypaný náklad', radio: ' – vysílačka uvnitř odhalí místa na mapě', tabor: ' – kořist banditů je v bedně uprostřed' }[h.poi] || '';
  },
  banditsAt(x, z, n, ry) {
    if (Coop.banditsRemote()) { Net.send({ t: 'bspawn', x, z, n, ry: ry || 0 }); return; }   // koop: bandity vypustí hostitel
    const km = Game.maxS / 1000;
    for (let i = 0; i < n; i++) {
      const a = (ry || 0) + (i - (n - 1) / 2) * 0.8, bx = x + Math.sin(a) * 6, bz = z + Math.cos(a) * 6;
      const bd = { mesh: Hazards.makeBandit(), x: bx, z: bz, yaw: Math.atan2(Player.x - bx, Player.z - bz), sp: 0, life: 0, cd: 1.5, hp: 12 + km * 0.3 };
      Hazards.scene.add(bd.mesh); Hazards.bandits.push(bd);
    }
  },

  // ---------- míření na páky / vysílačku ----------
  target(dir) {
    const px = Player.x, pz = Player.z, look = (x, z, R) => { const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); return d < R && (dx * dir.x + dz * dir.z) / (d * Math.hypot(dir.x, dir.z) || 1) > 0.55; };
    for (const h of World.pois) {
      if (Math.abs(h.x - px) > 30 || Math.abs(h.z - pz) > 30) continue;
      if (h.levers && !h.open) for (let i = 0; i < h.levers.length; i++) if (look(h.levers[i].x, h.levers[i].z, 2.4)) return { kind: 'lever', h, i };
      if (h.console && look(h.console.x, h.console.z, 2.2)) return { kind: 'radio', h };
    }
    return null;
  },
  solo() { return !Odysea.coop || !Odysea.aliveMates().length; },
  action(t) {
    const h = t.h;
    if (t.kind === 'radio') return h.used ? { text: Ic('antenna') + ' Vysílačka už je vybitá' } : { text: '<b>Drž E</b> – ' + Ic('antenna') + ' naladit vysílačku (odhalí místa na mapě)', hold: true, time: 3 };
    if (this.solo()) return { text: '<b>Drž E</b> – ' + Ic('wrench') + ' páka bunkru (sám to trvá déle a spustí alarm)', hold: true, time: 6 };
    const other = (h.lev || []).some((v, i) => i !== t.i && v > performance.now() / 1000);
    return { text: `<b>Drž E</b> – páka bunkru · ${other ? '<b style="color:#8fe38a">kámoš drží druhou – teď!</b>' : 'kámoš musí naráz držet druhou páku'}`, hold: true, time: 0.6 };
  },
  holdDone(T) {
    const h = T.h;
    if (T.kind === 'radio') return this.useRadio(h, true);
    if (T.kind !== 'lever' || h.open) return;
    if (this.solo()) { this.openBunker(h, true); this.banditsAt(h.x, h.z, 1, h.ry); Explore.msg(Ic('siren') + ' Alarm! Přijíždějí bandité.', 'bad'); return; }
    h.lev = h.lev || []; h.lev[T.i] = performance.now() / 1000 + 1.2; Game.holdT = 0.01;
    Net.send({ t: 'xlev', id: h.id, i: T.i });
    this.checkLevers(h);
  },
  checkLevers(h) { const now = performance.now() / 1000; if (!h.open && h.levers && h.levers.every((l, i) => h.lev && h.lev[i] > now)) this.openBunker(h, true); },
  openBunker(h, mine) {
    if (h.open) return; h.open = true;
    if (h.doorCol) { h.doorCol.x = 1e6; h.doorCol.z = 1e6; }
    Explore.msg(Ic('shield') + ' Dveře bunkru se otevírají!', 'good'); Sfx.burst && Sfx.burst(1.2, 200, 0.5, 'lowpass', true); Career.ev('event');
    if (mine && Net.active) Net.send({ t: 'xopen', id: h.id });
  },
  useRadio(h, mine) {
    if (h.used) return; h.used = true;
    let n = 0; for (const q of World.pois) if (!q.seen && Math.abs(q.s - h.s) < 5000) { q.seen = true; n++; }
    if (mine) {
      Explore.msg(`${Ic('antenna')} Zachycené vysílání: na mapě se objevilo ${n} míst${Odysea.useMap ? ' a souřadnice pokladu' : ''}!`, 'good'); Odysea.useMap && Odysea.useMap(); Career.ev('event');
      if (Net.active) Net.send({ t: 'xradio', id: h.id });
    } else Explore.msg(`${Ic('antenna')} Kámoš naladil vysílačku – na mapě přibylo ${n} míst`, 'good');
  },
  onNet(d) {
    const h = World.pois && World.pois[d.id | 0];
    if (d.t === 'xdisc' && h) this.discover(h, false);
    else if (d.t === 'xlev' && h) { h.lev = h.lev || []; h.lev[d.i | 0] = performance.now() / 1000 + 1.2; this.checkLevers(h); }
    else if (d.t === 'xopen' && h) this.openBunker(h, false);
    else if (d.t === 'xradio' && h) this.useRadio(h, false);
    else if (d.t === 'xping' && isFinite(d.x) && isFinite(d.z)) { const p = Net.players[d.from]; this.addPing(+d.x, +d.y || World.height(d.x, d.z), +d.z, p ? p.slot : 1, p ? p.nick : 'Kámoš'); }
  },

  // ---------- dalekohled a značky ----------
  toggleBinoc(on) {
    on = on === undefined ? !this.binoc : on; if (on === this.binoc) return;
    this.binoc = on; $('xBinoc').style.display = on ? 'block' : 'none';
    if (on) Explore.msg(`${Ic('binoculars')} Dalekohled: <b>${Settings.keyName(Settings.key('ping'))}</b> označí místo pro kámoše (až 2 km), E = schovat`, 'good');
  },
  ping() {
    if (!Game.playing || !Player.alive || Game.inCar && !Odysea.riding()) { if (Game.inCar) Explore.msg('Označit místo jde pěšky (nebo jako spolujezdec)', 'warn'); return; }
    const eye = Game._eye, dir = Player.lookDir(new THREE.Vector3()), R = this.binoc ? 2000 : 400;
    let prev = 0, hit = null;
    for (let s = 6; s <= R; s += s < 100 ? 4 : 12) {
      const x = eye.x + dir.x * s, y = eye.y + dir.y * s, z = eye.z + dir.z * s;
      if (y <= World.height(x, z)) { let a = prev, c = s; for (let k = 0; k < 6; k++) { const m = (a + c) / 2; if (eye.y + dir.y * m <= World.height(eye.x + dir.x * m, eye.z + dir.z * m)) c = m; else a = m; } hit = c; break; }
      prev = s;
    }
    if (hit === null) { if (dir.y > -0.02) return Explore.msg('Míříš do nebe – namiř na zem', 'warn'); hit = R; }
    const x = eye.x + dir.x * hit, z = eye.z + dir.z * hit, y = World.height(x, z);
    this.addPing(x, y, z, Net.active ? Net.slot : 0, 'Ty');
    if (Net.active) Net.send({ t: 'xping', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10 });
    Sfx.tone && Sfx.tone(980, 0.12, 0.15, 'sine');
  },
  addPing(x, y, z, slot, nick) {
    const col = new THREE.Color(typeof SLOT_COL !== 'undefined' ? SLOT_COL[slot] || '#ffd040' : '#ffd040').getHex(), g = new THREE.Group(); g.position.set(x, y, z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 120, 8, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); beam.position.y = 60; g.add(beam);
    const dia = new THREE.Mesh(new THREE.OctahedronGeometry(0.8), new THREE.MeshBasicMaterial({ color: col, fog: false })); dia.position.y = 3; g.add(dia);
    Game.scene.add(g);
    if (this.pings.length > 6) { Game.scene.remove(this.pings[0].g); this.pings.shift(); }
    this.pings.push({ g, beam, dia, x, z, life: 90, slot, nick });
    const d = Math.round(Math.hypot(x - Player.x, z - Player.z)), near = World.pois.find(h => Math.hypot(h.x - x, h.z - z) < h.rad + 25);
    Explore.msg(`${Ic('pin')} ${nick === 'Ty' ? 'Označil jsi' : String(nick).replace(/[<>&]/g, '') + ' označil'} místo · ${d} m${near && near.seen ? ' · ' + Ic(POI[near.poi].ic) + ' ' + POI[near.poi].n : ''}`, 'good');
  },

  // ---------- mapa ----------
  // K otevře mapu s kurzorem: táhnutím myší se posouvá, kolečkem přibližuje (kolem kurzoru), pravým tlačítkem se označí místo.
  // Hra mezitím běží (jde i dál řídit), jen se nemíří ani nestřílí. K / Esc mapu zavře a myš se zase zamkne.
  toggleMap() { if (this.mapOn) this.closeMap(); else this.openMap(); },
  openMap() {
    if (!Game.playing) return;
    this.mapOn = true; this.mapZoom = 1; Game.mouseDown = false; Game.aim = false;
    this.mapV = { x: Player.x, z: Player.z, span: this.mapV ? this.mapV.span : 1400 };   // vždy od tebe, zoom zůstane
    this.showMap(true); this.drawMap();
    if (document.exitPointerLock) document.exitPointerLock();
  },
  closeMap(relock = true) {
    if (!this.mapOn) return;
    this.mapOn = false; this.mapZoom = 0; this._mDrag = null; this.showMap(false);
    if (relock && Game.playing && !Game.paused && Player.alive) Game.lock();
  },
  showMap(on) {
    let el = $('xMap');
    if (!el) {
      el = document.createElement('div'); el.id = 'xMap';
      el.innerHTML = `<div class="xmBox"><canvas id="xMapCv"></canvas>
        <div class="xmTop"><b>${Ic('map')} MAPA PRŮZKUMU</b><span id="xmInfo"></span></div>
        <div class="xmBtns"><button data-xm="in" title="Přiblížit">+</button><button data-xm="out" title="Oddálit">−</button><button data-xm="me" title="Zpátky na mě">${Ic('navArrow')}</button><button data-xm="close" title="Zavřít">${Ic('x')}</button></div>
        <div class="xmHelp">táhni myší = posun · kolečko = přiblížit / oddálit · pravé tlačítko = označit místo · <span id="xmKey"></span> / Esc = zavřít</div></div>`;
      document.body.appendChild(el);
      const cv = el.querySelector('canvas'), V = () => this.mapV;
      const toWorld = (e) => { const r = cv.getBoundingClientRect(), v = V(), sc = r.width / v.span; return { x: v.x + (e.clientX - r.left - r.width / 2) / sc, z: v.z + (e.clientY - r.top - r.height / 2) / sc }; };
      cv.addEventListener('pointerdown', (e) => {
        if (e.button === 2) { const w = toWorld(e); this.pingAt(w.x, w.z); return; }
        if (e.button !== 0) return;
        this._mDrag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
      });
      cv.addEventListener('pointermove', (e) => {
        const d = this._mDrag; if (!d) return;
        const r = cv.getBoundingClientRect(), sc = r.width / V().span;
        V().x -= (e.clientX - d.x) / sc; V().z -= (e.clientY - d.y) / sc; d.x = e.clientX; d.y = e.clientY; V().keep = true; this.drawMap();
      });
      const up = () => { this._mDrag = null; cv.style.cursor = ''; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', (e) => {
        e.preventDefault(); e.stopPropagation();
        this.zoomMap(Math.pow(1.0018, e.deltaMode ? e.deltaY * 33 : e.deltaY), e);
      }, { passive: false });
      cv.addEventListener('contextmenu', (e) => e.preventDefault());
      el.querySelector('.xmBtns').onclick = (e) => {
        const b = e.target.closest('button'); if (!b) return; const a = b.dataset.xm;
        if (a === 'in') this.zoomMap(1 / 1.6); else if (a === 'out') this.zoomMap(1.6);
        else if (a === 'me') { this.mapV = { x: Player.x, z: Player.z, span: this.mapV.span }; this.drawMap(); }
        else if (a === 'close') this.closeMap();
      };
    }
    el.style.display = on ? 'flex' : 'none';
    if (on) $('xmKey').textContent = Settings.keyName(Settings.key('map'));
  },
  // zoom kolem bodu pod kurzorem (bez události = kolem středu)
  zoomMap(f, e) {
    const v = this.mapV, cv = $('xMapCv'); if (!v || !cv) return;
    const ns = U.clamp(v.span * f, 250, 9000);
    if (e) { const r = cv.getBoundingClientRect(), px = (e.clientX - r.left - r.width / 2) / r.width, pz = (e.clientY - r.top - r.height / 2) / r.width; v.x += px * (v.span - ns); v.z += pz * (v.span - ns); }
    v.span = ns; v.keep = true; this.drawMap();
  },
  pingAt(x, z) {
    if (!Game.playing || !Player.alive) return;
    const y = World.height(x, z);
    this.addPing(x, y, z, Net.active ? Net.slot : 0, 'Ty');
    if (Net.active) Net.send({ t: 'xping', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10 });
    Sfx.tone && Sfx.tone(980, 0.12, 0.15, 'sine'); this.drawMap();
  },
  drawMap() {
    const cv = $('xMapCv'); if (!cv || !this.mapOn) return;
    const cw = Math.round(cv.clientWidth), chh = Math.round(cv.clientHeight); if (!cw || !chh) return;
    if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
    const g = cv.getContext('2d'), W = cw, H = chh, v = this.mapV, span = v.span, sc = W / span, cx = v.x, cz = v.z, spanZ = H / sc;
    const X = (x) => W / 2 + (x - cx) * sc, Y = (z) => H / 2 + (z - cz) * sc;
    g.fillStyle = '#1c140c'; g.fillRect(0, 0, W, H);
    g.globalAlpha = 0.08; for (let i = 0; i < 400; i++) { g.fillStyle = i % 2 ? '#3a2a1a' : '#000'; g.fillRect((i * 97) % W, (i * 57 + i * i) % H, 3, 3); } g.globalAlpha = 1;
    const C = 25, s = C * sc + 0.6, x0 = cx - span / 2 - C, x1 = cx + span / 2, z0 = cz - spanZ / 2 - C, z1 = cz + spanZ / 2;
    for (const [k, col] of this.cells) { const i = k.indexOf(','), x = +k.slice(0, i) * C, z = +k.slice(i + 1) * C; if (x < x0 || x > x1 || z < z0 || z > z1) continue; g.fillStyle = col; g.fillRect(X(x), Y(z), s, s); }
    // silnice (jen prozkoumané kusy)
    g.strokeStyle = '#3a3230'; g.lineWidth = Math.max(3, 7 * sc); g.lineCap = 'round'; g.beginPath(); let pen = false;
    const P = World.pts, step = sc > 0.4 ? 1 : sc > 0.15 ? 2 : 5;
    for (let i = 0; i < P.length; i += step) { const p = P[i]; if (p.z < z0 - 50 || p.z > z1 + 50) { pen = false; continue; } const k = Math.floor(p.x / C) + ',' + Math.floor(p.z / C); if (!this.cells.has(k)) { pen = false; continue; } if (pen) g.lineTo(X(p.x), Y(p.z)); else g.moveTo(X(p.x), Y(p.z)); pen = true; }
    g.stroke(); g.strokeStyle = 'rgba(240,220,140,.6)'; g.lineWidth = 1; g.setLineDash([6, 8]); g.stroke(); g.setLineDash([]);
    // budovy u silnice
    for (const h of World.houses) {
      if (h.poi || !this.cells.has(Math.floor(h.x / C) + ',' + Math.floor(h.z / C))) continue;
      const q = Math.max(4, h.rad * sc * 0.8); g.fillStyle = '#6a4a30'; g.fillRect(X(h.x) - q / 2, Y(h.z) - q / 2, q, q);
      if (h.npc && h.type === 'obchod') { g.beginPath(); g.arc(X(h.x), Y(h.z) - q / 2 - 11, 10, 0, 7); g.fillStyle = 'rgba(20,14,8,.85)'; g.fill(); Ic.draw(g, 'cart', X(h.x) - 7, Y(h.z) - q / 2 - 18, 14, '#ffcf86'); }
    }
    // zajímavá místa
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const h of World.pois) {
      if (!h.seen) continue; const x = X(h.x), y = Y(h.z); if (x < -60 || x > W + 60 || y < -60 || y > H + 60) continue;
      const D = POI[h.poi];
      g.beginPath(); g.arc(x, y, 17, 0, Math.PI * 2); g.fillStyle = h.disc ? 'rgba(255,207,134,.92)' : 'rgba(80,70,60,.85)'; g.fill(); g.lineWidth = 2; g.strokeStyle = h.disc ? '#fff' : '#aaa'; g.stroke();
      if (h.disc) Ic.draw(g, D.ic, x - 10, y - 10, 20, '#1a1008', 2.2); else { g.font = 'bold 18px Arial'; g.fillStyle = '#ddd'; g.fillText('?', x, y + 1); }
      g.font = 'bold 13px Arial'; g.fillStyle = h.disc ? '#ffe8c0' : '#bbb'; g.strokeStyle = '#000'; g.lineWidth = 3; const lab = h.disc ? D.n + (h.open || h.used ? ' – vybráno' : '') : 'neprozkoumáno'; g.strokeText(lab, x, y + 28); g.fillText(lab, x, y + 28);
    }
    // bedny
    for (const d of Odysea.drops) { if (d.opened) continue; g.beginPath(); g.arc(X(d.x), Y(d.z), 12, 0, 7); g.fillStyle = 'rgba(255,138,90,.9)'; g.fill(); Ic.draw(g, 'box', X(d.x) - 8, Y(d.z) - 8, 16, '#1a1008', 2.2); }
    // značky, kámoši, auto, já
    for (const p of this.pings) { g.fillStyle = SLOT_COL[p.slot] || '#ffd040'; g.save(); g.translate(X(p.x), Y(p.z)); g.rotate(Math.PI / 4); g.fillRect(-8, -8, 16, 16); g.strokeStyle = '#000'; g.lineWidth = 2; g.strokeRect(-8, -8, 16, 16); g.restore(); }
    if (!Game.car.exploded && !Game.inCar) { const x = X(Game.car.x), y = Y(Game.car.z); g.beginPath(); g.arc(x, y, 13, 0, 7); g.fillStyle = 'rgba(20,14,8,.85)'; g.fill(); g.strokeStyle = '#8fd3ff'; g.lineWidth = 2; g.stroke(); Ic.draw(g, 'car', x - 9, y - 9, 18, '#8fd3ff'); }
    if (Net.active) for (const p of Net.others()) { if (!p.target) continue; const q = Odysea.matePos(p); g.beginPath(); g.arc(X(q.x), Y(q.z), 8, 0, 7); g.fillStyle = SLOT_COL[p.slot]; g.fill(); g.strokeStyle = '#000'; g.lineWidth = 2; g.stroke(); g.font = 'bold 13px Arial'; g.fillStyle = '#fff'; g.strokeText(p.nick, X(q.x), Y(q.z) - 16); g.fillText(p.nick, X(q.x), Y(q.z) - 16); }
    g.save(); g.translate(X(Player.x), Y(Player.z)); g.rotate(-(Game.inCar ? Game.car.yaw + Math.PI : Player.yaw)); g.beginPath(); g.moveTo(0, -15); g.lineTo(10, 11); g.lineTo(0, 5); g.lineTo(-10, 11); g.closePath(); g.fillStyle = '#ff4a2a'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); g.restore();
    // hráč mimo výřez: šipka na okraji
    const px = X(Player.x), pz = Y(Player.z);
    if (px < 0 || px > W || pz < 0 || pz > H) { const a = Math.atan2(pz - H / 2, px - W / 2), k = Math.min((W / 2 - 24) / Math.abs(Math.cos(a) || 1e-6), (H / 2 - 24) / Math.abs(Math.sin(a) || 1e-6)); g.save(); g.translate(W / 2 + Math.cos(a) * k, H / 2 + Math.sin(a) * k); g.rotate(a + Math.PI / 2); g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 8); g.lineTo(-9, 8); g.closePath(); g.fillStyle = '#ff4a2a'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); g.restore(); }
    // měřítko
    const nice = [50, 100, 200, 500, 1000, 2000, 5000], m = nice.find(n => n * sc > 90) || 5000;
    g.fillStyle = 'rgba(20,14,8,.82)'; g.fillRect(W - 36 - m * sc, H - 76, m * sc + 24, 44);
    g.font = '13px Arial'; g.fillStyle = '#e8dcc4'; g.fillRect(W - 24 - m * sc, H - 44, m * sc, 4); g.textAlign = 'right'; g.textBaseline = 'alphabetic'; g.fillText(m >= 1000 ? m / 1000 + ' km' : m + ' m', W - 24, H - 54);
    g.beginPath(); g.arc(W - 36, 82, 15, 0, 7); g.fillStyle = 'rgba(20,14,8,.82)'; g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 13px Arial'; g.fillStyle = '#ffcf86'; g.fillText('S', W - 36, 83);
    const disc = World.pois.filter(h => h.disc).length, inf = $('xmInfo');
    if (inf) inf.textContent = `Objeveno míst: ${disc} · kouř na obzoru = zajímavé místo · ? = viděl jsi ho, ale ještě jsi tam nebyl`;
  },

  // ---------- náhodné události ----------
  roadAt(s) { const P = World.pts, i = Math.min(P.length - 1, Math.max(0, Math.round(s / W_STEP))); return P[i]; },
  startEvent(s) {
    const r = this.evRng, kind = U.pickWeighted(r(), EVENTS), p = this.roadAt(s); if (!p) return;
    const nx = Math.cos(p.t), nz = Math.sin(p.t), side = r() < 0.5 ? 1 : -1, sc = Game.scene;
    const e = { kind, x: p.x, z: p.z, s, objs: [], t: 0, good: r() < 0.55, side, nx, nz, p, rr: r() };
    const at = (off, along) => { const fx = Math.sin(p.t), fz = -Math.cos(p.t); return [p.x + nx * side * off + fx * (along || 0), p.z + nz * side * off + fz * (along || 0)]; };
    const add = (o, x, z, y) => { o.position.set(x, y === undefined ? World.height(x, z) : y, z); sc.add(o); e.objs.push(o); return o; };
    const M = (c) => this.mat(c);
    const B = (w, h, d, c, x, y, z, par) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c)); m.position.set(x, y, z); m.castShadow = true; par.add(m); return m; };
    if (kind === 'prepad') {
      const [bx, bz] = at(7, 0), g = new THREE.Group(); g.rotation.y = Math.atan2(nx, nz);
      for (let i = 0; i < 5; i++) B(0.9, 0.5, 0.35, 0x8a7a58, (i - 2) * 0.95, 0.25 + (i % 2) * 0.1, 0, g);
      for (let i = 0; i < 3; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 10), M(0x1a1a1a)); t.position.set(3.2, 0.15 + i * 0.3, 0.6); g.add(t); }
      add(g, bx, bz); e.ax = bx; e.az = bz;
    }
    if (kind === 'stopar') {
      const [cx, cz] = at(6, 0), car = CarModel.build([0x8a2a20, 0x2a4a7a, 0xd8d0c0, 0x3a5a3a][Math.floor(e.rr * 4)]).root; car.rotation.y = p.t + Math.PI * (side > 0 ? 0 : 1) + 0.2;
      add(car, cx, cz, World.height(cx, cz) + 0.02);
      const hz = []; for (const sx of [-0.7, 0.7]) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex(), color: 0xffa020, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.set(1.2, 1.2, 1); s.position.set(sx, 0.85, 2.3); car.add(s); hz.push(s); }
      e.hz = hz;
      const [ax, az] = at(3.6, 2), npc = Avatar.build(this.rndLook(U.rng(Math.floor(s)))); npc.rotation.y = Math.atan2(-nx * side, -nz * side); add(npc, ax, az); e.npc = npc;
    }
    if (kind === 'karavana') {
      const [tx, tz] = at(9, 0), g = new THREE.Group(); g.rotation.y = p.t;
      B(2.3, 1.2, 6.5, 0x6a5a3a, 0, 1.1, 0, g); B(2.3, 1.6, 2, 0xb84a2a, 0, 1.6, 3.6, g); B(2.4, 1.8, 4.4, 0xd8c8a0, 0, 2.4, -0.8, g);
      for (const [x, z] of [[-1.1, 2.8], [1.1, 2.8], [-1.1, -1.6], [1.1, -1.6], [-1.1, -2.8], [1.1, -2.8]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.35, 10), M(0x1a1a1a)); w.rotation.z = Math.PI / 2; w.position.set(x, 0.5, z); g.add(w); }
      add(g, tx, tz);
      const [ax, az] = at(5, -3), npc = Avatar.build(this.rndLook(U.rng(Math.floor(s) + 5))); npc.rotation.y = Math.atan2(-nx * side, -nz * side); add(npc, ax, az);
      const y = World.height(ax, az); e.shop = { type: 'karavana', x: ax, z: az, rad: 0, km: s / 1000 + 2, npc: { x: ax, z: az, y: y + 1.6 } }; World.houses.push(e.shop);
    }
    if (kind === 'letadlo') {
      const g = new THREE.Group(); B(1.6, 1.6, 9, 0xd8dcdf, 0, 0, 0, g); B(11, 0.2, 2, 0xc8ccd0, 0, 0, 0.5, g); B(0.15, 2, 1.6, 0xb03020, 0, 1.2, -4, g); B(3.6, 0.15, 1.2, 0xc8ccd0, 0, 0.3, -4, g);
      const [ex, ez] = at(110 + e.rr * 60, 120); e.ex = ex; e.ez = ez; e.ey = World.height(ex, ez);
      const sx = ex - nx * side * 900, sz = ez - nz * side * 900; e.sx = sx; e.sz = sz; add(g, sx, sz, e.ey + 220); g.visible = false; e.plane = g; e.trail = [];
    }
    if (kind === 'supi') {
      const [vx, vz] = at(55 + e.rr * 50, 60); e.vx = vx; e.vz = vz;
      const body = Avatar.build(this.rndLook(U.rng(Math.floor(s) + 9))); body.rotation.set(-Math.PI / 2, e.rr * 6, 0, 'YXZ'); add(body, vx, vz, World.height(vx, vz) + 0.16);
      e.birds = [];
      for (let i = 0; i < 5; i++) { const b = new THREE.Group(); B(0.25, 0.2, 0.7, 0x2a2420, 0, 0, 0, b); const w1 = B(0.9, 0.04, 0.35, 0x1a1612, -0.5, 0, 0, b), w2 = B(0.9, 0.04, 0.35, 0x1a1612, 0.5, 0, 0, b); B(0.12, 0.12, 0.2, 0xd8b8a0, 0, 0.05, 0.42, b); add(b, vx, vz, 0); e.birds.push({ b, w1, w2, ph: i / 5 * Math.PI * 2, r: 7 + i * 1.7, h: 18 + i * 2.5 }); }
      const R = U.rng(Math.floor(s) + 3), km = s / 1000 + 4;
      for (let i = 0; i < 3; i++) { const [t, d] = Items.rollOne(U.pickWeighted(R(), [['medkit', 1], ['gold', 0.5], ['watch', 1], ['w_pistol', 0.7], ['ammo_pistol', 1], ['map', 0.7], ['engine', 0.6], ['dalekohled', 0.5]]), km, R, 0.6); const a = i * 2.1; const ix = vx + Math.cos(a) * 1.6, iz = vz + Math.sin(a) * 1.6; e.objs.push(Items.spawn(t, ix, World.height(ix, iz), iz, d)); }
    }
    this.evs.push(e);
  },
  evUpdate(e, dt, t) {
    e.t += dt;
    const px = Player.x, pz = Player.z, d = Math.hypot(e.x - px, e.z - pz), slow = !Game.inCar || Math.abs(Game.car.speed) < 4;
    if (e.kind === 'prepad' && !e.done && Math.hypot(e.ax - px, e.az - pz) < 140) {
      e.done = true; const fx = Math.sin(e.p.t), fz = -Math.cos(e.p.t);
      this.banditsAt(e.ax + fx * 20, e.az + fz * 20, 2, Math.atan2(-fx, -fz)); Game.bigText(Ic('skull') + ' PŘEPADENÍ!'); Explore.msg(Ic('skull') + ' Zátaras a bandité! Projeď nebo se braň.', 'bad'); Sfx.horn && Sfx.horn(); Career.ev('event');
    }
    if (e.kind === 'stopar') {
      e.hz.forEach(s => { s.visible = Math.sin(t * 6) > 0; });
      if (!e.done && e.npc) {
        const nd = Math.hypot(e.npc.position.x - px, e.npc.position.z - pz);
        const u = e.npc.userData; if (u.arms) { u.arms[0].rotation.set(-2.6 + Math.sin(t * 7) * 0.4, 0, 0.3); }
        e.npc.rotation.y = Math.atan2(px - e.npc.position.x, pz - e.npc.position.z);
        if (nd < 60 && !e.warned) { e.warned = true; Explore.msg(Ic('hand_wave') + ' U silnice mává řidič s porouchaným autem…', 'warn'); }
        if (nd < (Game.inCar ? 11 : 5) && slow) {
          e.done = true; Career.ev('event');
          if (e.good) {
            Explore.msg(Ic('heart') + ' „Díky, že jsi zastavil! Vem si tohle, mně už je to k ničemu.“', 'good');
            const R = U.rng(Math.floor(e.s) + 1), km = e.s / 1000 + 3;
            for (let i = 0; i < 3; i++) { const [tp, dd] = Items.rollOne(U.pickWeighted(R(), [['canister', 2], ['medkit', 1.5], ['repairkit', 1.5], ['tire', 1], ['engine', 0.6], ['map', 0.7], ['energy', 1], ['dalekohled', 0.5]]), km, R, 0.5); const ix = e.npc.position.x + Math.cos(i * 2) * 1.2, iz = e.npc.position.z + Math.sin(i * 2) * 1.2; e.objs.push(Items.spawn(tp, ix, World.height(ix, iz), iz, dd)); }
            Career.gain(20, 'pomoc');
          } else {
            Game.bigText(Ic('skull') + ' PAST!'); Explore.msg(Ic('skull') + ' „Hehe… kluci, máme ho!“ – byla to léčka!', 'bad');
            const fx = Math.sin(e.p.t), fz = -Math.cos(e.p.t); this.banditsAt(e.x - fx * 40, e.z - fz * 40, 2, 0);
            Game.scene.remove(e.npc); e.npc = null;
          }
        }
      }
    }
    if (e.kind === 'karavana' && !e.said && d < 70) { e.said = true; Explore.msg(Ic('camel') + ' Karavana obchodníků u silnice – zastav a obchoduj (E u obchodníka)', 'good'); Career.ev('event'); }
    if (e.kind === 'letadlo') {
      if (!e.go && d < 600) { e.go = true; e.t = 0; e.plane.visible = true; Explore.msg(Ic('plane') + ' Nad pouští letí hořící letadlo!', 'warn'); Sfx.burst && Sfx.burst(3, 300, 0.25, 'lowpass', true); }
      if (e.go && !e.crashed) {
        const k = Math.min(1, e.t / 9), x = U.lerp(e.sx, e.ex, k), z = U.lerp(e.sz, e.ez, k), y = e.ey + 220 * (1 - k * k);
        e.plane.position.set(x, y, z); e.plane.rotation.set(0.25 * k, Math.atan2(e.ex - e.sx, e.ez - e.sz), Math.sin(t * 3) * 0.2, 'YXZ');
        if ((e._tt = (e._tt || 0) - dt) <= 0) { e._tt = 0.08; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex(), color: e.trail.length % 3 ? 0x2a2a2a : 0xff7020, transparent: true, depthWrite: false, opacity: 0.8 })); s.position.copy(e.plane.position); s.scale.set(4, 4, 1); Game.scene.add(s); e.objs.push(s); e.trail.push({ s, life: 0 }); }
        if (k >= 1) {
          e.crashed = true; e.plane.rotation.set(0.15, e.plane.rotation.y, 0.4, 'YXZ'); e.plane.position.y = e.ey + 0.6;
          const dd = Math.hypot(e.ex - px, e.ez - pz); Sfx.crash && Sfx.crash(Math.max(0.3, 1 - dd / 800)); if (dd < 400) Game.flash && Game.flash(0.25);
          const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex(), color: 0xffa040, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); fl.scale.set(40, 40, 1); fl.position.set(e.ex, e.ey + 6, e.ez); Game.scene.add(fl); e.objs.push(fl); e.boom = fl;
          Odysea.spawnDrop(e.ex + 4, e.ez + 3, 3000 + Math.floor(e.s), true); const dr = Odysea.drops[Odysea.drops.length - 1]; dr.y = dr.gy;
          e.objs.push(Items.spawn('blackbox', e.ex - 3, World.height(e.ex - 3, e.ez), e.ez));
          Explore.msg(`${Ic('burst')} Letadlo spadlo ${Math.round(dd)} m od tebe – trosky a bedna se zásobami čekají!`, 'good'); Career.ev('event');
        }
      }
      for (const q of e.trail) { q.life += dt; q.s.scale.setScalar(4 + q.life * 3); q.s.material.opacity = Math.max(0, 0.8 - q.life / 6); }
      if (e.boom) { e.boom.material.opacity = Math.max(0, e.boom.material.opacity - dt * 0.5); e.boom.scale.setScalar(40 + e.t * 5); }
      if (e.crashed && (e._ts = (e._ts || 0) - dt) <= 0) { e._ts = 0.25; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.smokeTex(), color: 0x1a1a1a, transparent: true, depthWrite: false, opacity: 0.7 })); s.position.set(e.ex, e.ey + 2, e.ez); s.scale.set(5, 5, 1); Game.scene.add(s); e.objs.push(s); e.trail.push({ s, life: 0, up: true }); }
      for (const q of e.trail) if (q.up) q.s.position.y += dt * 4;
      if (e.trail.length > 160) { const q = e.trail.shift(); Game.scene.remove(q.s); }
    }
    if (e.kind === 'bourka' && !e.done && d < 250) {
      e.done = true; const st = Hazards.storm;
      if (!st.active) { st.active = true; st.t = 0; st.dur = 40 + e.rr * 30; const a = e.rr * 6.28; st.wx = Math.cos(a); st.wz = Math.sin(a); }
      Game.bigText(Ic('tornado') + ' PÍSEČNÁ BOUŘE'); Explore.msg(Ic('tornado') + ' Ze dun se valí písečná bouře – zpomal a drž se silnice!', 'warn'); Career.ev('event');
    }
    if (e.kind === 'supi') {
      for (const q of e.birds) { const a = t * 0.5 + q.ph; q.b.position.set(e.vx + Math.cos(a) * q.r, World.height(e.vx, e.vz) + q.h + Math.sin(t + q.ph) * 1.5, e.vz + Math.sin(a) * q.r); q.b.rotation.set(0, -a, -0.3); const f = Math.sin(t * 5 + q.ph) * 0.35; q.w1.rotation.z = f; q.w2.rotation.z = -f; }
      if (!e.said && d < 260) { e.said = true; Explore.msg(Ic('bird') + ' Nad pouští krouží supi – něco tam leží…', 'warn'); }
      if (!e.done && Math.hypot(e.vx - px, e.vz - pz) < 8) { e.done = true; Explore.msg(Ic('bird') + ' Supi hlídali mrtvého poutníka – nechal tu své věci.', 'good'); Career.ev('event'); }
    }
  },
  evRemove(e) {
    for (const o of e.objs) { if (o && o.type && o.def) { if (Items.list.includes(o)) Items.take(o); } else if (o) Game.scene.remove(o); }
    if (e.npc) Game.scene.remove(e.npc);
    if (e.shop) { const i = World.houses.indexOf(e.shop); if (i >= 0) World.houses.splice(i, 1); }
  },
};

// modely nových věcí
(() => {
  const mk = Items.makeMesh.bind(Items);
  Items.makeMesh = function (type, data, inBay) {
    if (type !== 'dalekohled' && type !== 'blackbox') return mk(type, data, inBay);
    const g = new THREE.Group(), box = (w, h, d, x, y, z, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), U.mat(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); };
    if (type === 'dalekohled') { for (const sx of [-0.055, 0.055]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.16, 10), U.mat(0x2a2a2a)); t.rotation.x = Math.PI / 2; t.position.set(sx, 0.05, 0); g.add(t); const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.005, 10), new THREE.MeshPhongMaterial({ color: 0x6ab0d8, shininess: 120 })); l.rotation.x = Math.PI / 2; l.position.set(sx, 0.05, 0.082); g.add(l); } box(0.06, 0.03, 0.06, 0, 0.05, 0, 0x3a3a3a); }
    else { box(0.3, 0.2, 0.2, 0, 0.1, 0, 0xe86a10); box(0.31, 0.03, 0.21, 0, 0.16, 0, 0x1a1a1a); box(0.31, 0.03, 0.21, 0, 0.04, 0, 0x1a1a1a); box(0.12, 0.03, 0.03, 0, 0.215, 0, 0x2a2a2a); }
    return g;
  };
})();
window.Explore = Explore;
