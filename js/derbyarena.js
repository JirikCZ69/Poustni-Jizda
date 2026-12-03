// derbyarena.js – arény pro DEMOLIČNÍ DERBY: bahenní ovál, pouštní jáma a noční stadion.
// Tvar arény = vzdálenostní funkce (kladná uvnitř, 0 = zeď), překážky = kruhy, terén = výška podle místa.
// Rozhraní pro fyziku (RallyCar přes tr.api): nearest / surfAt / height.
const DERBY_ARENAS = [
  { id: 'oval', name: 'Bahenní ovál', desc: 'Klasika z venkova: rozbahněný ovál, betonové zídky, hromada pneumatik uprostřed a plné tribuny.',
    shape: 'oval', L: 20, R: 28, surf: 'dmud', theme: 'mud', sky: 0xb8cce0, fog: 0xc4d2e0, ground: '#6b5236',
    obst: [{ x: 0, z: 0, r: 2.6, k: 'tires' }, { x: -24, z: 9, r: 1.5, k: 'wreck', ry: 0.4 }, { x: 25, z: -10, r: 1.5, k: 'wreck', ry: 2.2 }, { x: -6, z: -17, r: 1.1, k: 'bales' }, { x: 9, z: 17, r: 1.1, k: 'bales' }] },
  { id: 'pit', name: 'Pouštní jáma', desc: 'Kruhová jáma v písku: svahy po krajích, hrboly a skokánky uprostřed. Kdo vyjede po svahu, spadne zpátky do mely.',
    shape: 'circle', R: 40, surf: 'dsand', theme: 'desert', sky: 0xf0bf8a, fog: 0xecc08e, ground: '#d2a865', bowl: 5.5, sunset: true,
    mounds: [[0, 0, 1.9, 5.5], [-17, 9, 1.3, 3.4], [16, -11, 1.3, 3.4], [6, 21, 1.0, 3], [-10, -22, 1.0, 3]],
    obst: [{ x: 22, z: 14, r: 1.6, k: 'wreck', ry: 1.1 }, { x: -24, z: -6, r: 1.1, k: 'barrels' }] },
  { id: 'stadium', name: 'Noční stadion', desc: 'Udusaná hlína pod reflektory, ostrůvek z pneumatik uprostřed a tribuny dokola. Hraje se, dokud jede poslední auto.',
    shape: 'rect', W: 44, D: 30, rc: 11, surf: 'dmud', theme: 'night', night: true, sky: 0x0b1020, fog: 0x0e1426, ground: '#5a4a3c',
    obst: [{ x: 0, z: 0, r: 6, k: 'island' }, { x: -26, z: -14, r: 1.2, k: 'blocks' }, { x: 26, z: 14, r: 1.2, k: 'blocks' }, { x: 26, z: -15, r: 1.2, k: 'bales' }, { x: -26, z: 15, r: 1.2, k: 'bales' }] },
];

// derby povrchy: udusaná hlína a ujetý písek – drží líp než rally šotolina (auta mají jezdit a bourat, ne plavat)
RALLY_SURF.dmud = { name: 'Udusaná hlína', mu: 1.02, roll: 0.02, slip: 1.1, dust: 1, col: 0x6b5236 };
RALLY_SURF.dsand = { name: 'Ujetý písek', mu: 0.95, roll: 0.03, slip: 1.2, dust: 1.3, col: 0xd2a865 };
for (const c in RALLY_COMPOUND) { RALLY_COMPOUND[c].dmud = 1; RALLY_COMPOUND[c].dsand = 1; }
RC_PEAK.dmud = [0.12, 0.15]; RC_PEAK.dsand = [0.14, 0.17];
if (typeof RC_TEX !== 'undefined') { RC_TEX.dmud = 0.004; RC_TEX.dsand = 0.006; }

const DerbyArena = {
  cache: {},
  get(i) { return this.cache[i] || (this.cache[i] = this.build(DERBY_ARENAS[i] || DERBY_ARENAS[0])); },
  build(def) {
    const tr = { def, api: DerbyArena, boxes: def.obst.map(o => ({ t: 'c', x: o.x, z: o.z, r: o.r, k: o.k, ry: o.ry || 0 })) };
    // obrys arény (body po ~2,5 m) – pro zdi, minimapu a tribuny
    const raw = [];
    for (let k = 0; k < 720; k++) { const a = k / 720 * Math.PI * 2, r = this.rayR(def, Math.sin(a), Math.cos(a)); raw.push({ x: Math.sin(a) * r, z: Math.cos(a) * r }); }
    let len = 0; for (let k = 0; k < raw.length; k++) { const p = raw[k], q = raw[(k + 1) % raw.length]; p.s = len; len += Math.hypot(q.x - p.x, q.z - p.z); }
    const n = Math.round(len / 2.5), out = [];
    let j = 0;
    for (let k = 0; k < n; k++) {
      const s = k / n * len; while (j < raw.length - 1 && raw[j + 1].s < s) j++;
      const p = raw[j], q = raw[(j + 1) % raw.length], seg = Math.hypot(q.x - p.x, q.z - p.z) || 1, t = (s - p.s) / seg;
      out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
    }
    out.forEach((p, k) => { const a = out[(k - 1 + n) % n], b = out[(k + 1) % n]; p.h = Math.atan2(b.x - a.x, b.z - a.z); });
    tr.ring = out; tr.len = len;
    let mx = 0, mz = 0; for (const p of out) { mx = Math.max(mx, Math.abs(p.x)); mz = Math.max(mz, Math.abs(p.z)); }
    tr.bounds = { x0: -mx, x1: mx, z0: -mz, z1: mz };
    return tr;
  },
  // vzdálenost ke zdi (kladná = uvnitř)
  sd(def, x, z) {
    if (def.shape === 'circle') return def.R - Math.hypot(x, z);
    if (def.shape === 'oval') { const px = Math.max(Math.abs(x) - def.L, 0); return def.R - Math.hypot(px, z); }
    const qx = Math.abs(x) - (def.W - def.rc), qz = Math.abs(z) - (def.D - def.rc);
    return -(Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - def.rc);
  },
  // normála dovnitř arény (gradient vzdálenosti)
  sdN(def, x, z) {
    const e = 0.05, gx = this.sd(def, x + e, z) - this.sd(def, x - e, z), gz = this.sd(def, x, z + e) - this.sd(def, x, z - e), l = Math.hypot(gx, gz) || 1;
    return [gx / l, gz / l];
  },
  rayR(def, dx, dz) { let a = 0, b = 200; for (let k = 0; k < 40; k++) { const m = (a + b) / 2; if (this.sd(def, dx * m, dz * m) > 0) a = m; else b = m; } return a; },

  // ---------------------------------------------------------------- rozhraní pro fyziku
  _nr: { i: 0, s: 0, d: 0, y: 0, h: 0, w: 1e9 },
  nearest() { return this._nr; },
  surfAt(tr, x, z) { return this.sd(tr.def, x, z) > -0.5 ? tr.def.surf : 'off'; },
  height(tr, x, z) {
    const d = tr.def; let y = 0;
    if (d.bowl) { const t = U.clamp(1 - this.sd(d, x, z) / 13, 0, 1.25); y += d.bowl * t * t; }
    if (d.mounds) for (const [mx, mz, a, s] of d.mounds) { const q = ((x - mx) ** 2 + (z - mz) ** 2) / (s * s); if (q < 9) y += a * Math.exp(-q); }
    return y;
  },
  // startovní místa dokola, čumákem zhruba do středu (trochu natočená, ať se hned nesrazí čelně)
  spawn(tr, k, n) {
    const a = k / n * Math.PI * 2 + 0.35, dx = Math.sin(a), dz = Math.cos(a), r = this.rayR(tr.def, dx, dz) * 0.66;
    const x = dx * r, z = dz * r;
    return { x, z, y: this.height(tr, x, z), h: Math.atan2(-x, -z) + 0.3 };
  },

  // ---------------------------------------------------------------- vizuál
  groundTex(def) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), r = U.rng(def.id.length * 31 + 7);
    g.fillStyle = def.ground; g.fillRect(0, 0, 256, 256);
    const base = new THREE.Color(def.ground);
    for (let i = 0; i < 2600; i++) {
      const c = base.clone().multiplyScalar(0.72 + r() * 0.5);
      g.fillStyle = `rgba(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0},${0.35 + r() * 0.5})`;
      const s = 1 + r() * (def.theme === 'desert' ? 2 : 5); g.fillRect(r() * 256, r() * 256, s, s * (0.5 + r()));
    }
    // vyjeté koleje
    g.strokeStyle = def.theme === 'desert' ? 'rgba(150,110,60,.35)' : 'rgba(30,20,12,.35)'; g.lineWidth = 3;
    for (let i = 0; i < 7; i++) { g.beginPath(); let x = r() * 256, y = r() * 256; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 120; y += (r() - 0.5) * 120; g.quadraticCurveTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60, x, y); } g.stroke(); }
    if (def.theme === 'mud') for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(40,30,22,${0.25 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 6 + r() * 18, 4 + r() * 10, r() * 3, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  },
  mesh(tr, sc) {
    const d = tr.def, root = new THREE.Group(); sc.add(root);
    const B = tr.bounds, size = Math.max(B.x1, B.z1) * 2 + 120, seg = d.bowl || d.mounds ? 110 : 8;
    // terén (jáma a hrboly se zdeformují podle výšky)
    const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      pos.setY(i, this.height(tr, x, z) + (this.sd(d, x, z) < -1.5 && !d.bowl ? -0.02 : 0));
      uv.setXY(i, x / 9, z / 9);
    }
    g.computeVertexNormals();
    const gm = U.noTile(new THREE.MeshLambertMaterial({ map: this.groundTex(d) }));
    const ground = new THREE.Mesh(g, gm); ground.receiveShadow = true; root.add(ground);
    // okolí arény (mimo zdi): tráva / písek / beton
    const outCol = d.theme === 'mud' ? 0x5a6a3a : d.theme === 'desert' ? 0xd8b070 : 0x2a2a30;
    const ring = new THREE.Mesh(new THREE.RingGeometry(size * 0.5, 1400, 48, 1), U.mat(outCol)); ring.rotation.x = -Math.PI / 2; ring.position.y = d.bowl ? d.bowl * 1.5625 : -0.03; root.add(ring);
    const M = new U.Merger(), R = U.rng(d.id.length * 97 + 3);
    // zeď kolem arény
    const wallCol = d.theme === 'night' ? (k) => (k % 2 ? 0xd83a2a : 0xf0f0ea) : d.theme === 'desert' ? () => 0x8a6a48 : () => 0x9a9a98;
    tr.ring.forEach((p, k) => {
      const [nx, nz] = this.sdN(d, p.x, p.z), y = this.height(tr, p.x - nx * 0.4, p.z - nz * 0.4);
      const wx = p.x - nx * 0.45, wz = p.z - nz * 0.45;
      if (d.theme === 'desert') {   // dřevěná ohrada z pražců a pneumatik
        M.addBox(2.6, 0.5, 0.3, wx, y + 0.35, wz, p.h + Math.PI / 2, 0x6a4a30); M.addBox(2.6, 0.5, 0.3, wx, y + 1.0, wz, p.h + Math.PI / 2, 0x7a5636);
        if (k % 2 === 0) M.addBox(0.28, 1.9, 0.28, wx - nx * 0.25, y + 0.9, wz - nz * 0.25, 0, 0x4a3420);
      } else {
        M.addBox(2.42, 1.0, 0.62, wx, y + 0.5, wz, p.h + Math.PI / 2, wallCol(k));
        M.addBox(2.42, 0.18, 0.3, wx, y + 1.08, wz, p.h + Math.PI / 2, d.theme === 'night' ? 0x2a2a2a : 0x8a8a88);
      }
      // řada pneumatik před zdí (ovál) – na pohled
      if (d.theme === 'mud' && k % 3 === 0) for (let s = 0; s < 2; s++) this.tire(M, wx + nx * 0.55, y + 0.13 + s * 0.26, wz + nz * 0.55, 0x1c1c1e);
    });
    // tribuny s diváky
    if (d.theme !== 'desert') {
      tr.ring.forEach((p, k) => {
        if (d.theme === 'mud' && Math.abs(p.z) < d.R * 0.55) return;   // ovál: tribuny jen na dlouhých stranách
        const [nx, nz] = this.sdN(d, p.x, p.z), ry = p.h + Math.PI / 2;
        for (let st = 0; st < 6; st++) {
          const o = 4.2 + st * 1.15, x = p.x - nx * o, z = p.z - nz * o, h = 0.6 + st * 0.7;
          M.addBox(2.6, h, 1.2, x, h / 2, z, ry, st % 2 ? 0x5a5a62 : 0x6a6a72);
          if (R() < 0.78) {   // divák
            const sx = (R() - 0.5) * 1.6, cx = x + Math.cos(ry) * sx, cz = z - Math.sin(ry) * sx, col = new THREE.Color().setHSL(R(), 0.55, 0.35 + R() * 0.3);
            M.addBox(0.42, 0.62, 0.32, cx, h + 0.31, cz, ry, col); M.addBox(0.24, 0.24, 0.24, cx, h + 0.75, cz, ry, R() < 0.5 ? 0xe0b090 : 0x8a5a3a);
          }
        }
        if (k % 4 === 0) M.addBox(0.12, 9, 0.12, p.x - nx * 11.4, 4.5, p.z - nz * 11.4, 0, 0x3a3a40);   // sloupy zábradlí
      });
    } else {
      // jáma: duny, kaktusy, zaparkovaná auta a lidi na kraji
      for (let i = 0; i < 70; i++) {
        const a = R() * Math.PI * 2, rr = d.R + 8 + R() * 70, x = Math.sin(a) * rr, z = Math.cos(a) * rr, y = d.bowl * 1.5625;
        if (R() < 0.35) { M.addBox(0.35, 2 + R() * 2, 0.35, x, y + 1.2, z, 0, 0x4a7a3a); M.addBox(0.9, 0.25, 0.25, x, y + 1.5, z, a, 0x4a7a3a); }
        else if (R() < 0.5 && rr < d.R + 30) { const col = [0xb03a2a, 0x2a5aa0, 0xe0e0d8, 0x3a3a3a, 0xc8a030][Math.floor(R() * 5)]; M.addBox(1.8, 1.0, 4.2, x, y + 0.75, z, a, col); M.addBox(1.6, 0.6, 2, x, y + 1.5, z, a, 0x2a3440); }
        else { const col = new THREE.Color().setHSL(R(), 0.5, 0.45); M.addBox(0.42, 0.95, 0.32, x, y + 0.48, z, a, col); M.addBox(0.24, 0.24, 0.24, x, y + 1.1, z, a, 0xe0b090); }
      }
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + R(), rr = 420 + R() * 120; M.addBox(80 + R() * 90, 30 + R() * 50, 60, Math.sin(a) * rr, 10, Math.cos(a) * rr, a, 0xb0704a); }
    }
    // stožáry se světly
    const lamps = [], LM = new THREE.MeshBasicMaterial({ color: 0xfff4d8 });
    const towers = d.theme === 'desert' ? 4 : 6;
    for (let i = 0; i < towers; i++) {
      const a = i / towers * Math.PI * 2 + 0.5, dx = Math.sin(a), dz = Math.cos(a), r0 = this.rayR(d, dx, dz) + (d.theme === 'desert' ? 6 : 13), x = dx * r0, z = dz * r0, y0 = d.bowl ? d.bowl * 1.5625 : 0;
      M.addBox(0.5, 18, 0.5, x, y0 + 9, z, 0, 0x4a4a50); M.addBox(4.2, 1.6, 0.4, x, y0 + 18.4, z, Math.atan2(-x, -z), 0x2a2a30);
      lamps.push(new THREE.Vector3(x - dx * 0.3, y0 + 18.4, z - dz * 0.3));
    }
    // překážky
    for (const o of tr.boxes) {
      const y = this.height(tr, o.x, o.z);
      if (o.k === 'tires' || o.k === 'island') {
        const rings = o.k === 'island' ? 3 : 2;
        for (let rr = 0; rr < rings; rr++) {
          const rad = o.r - 0.45 - rr * 1.0, n = Math.max(5, Math.round(rad * Math.PI * 2 / 0.75)), hgt = o.k === 'island' ? 3 - rr : 4 - rr;
          for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; for (let s = 0; s < hgt; s++) this.tire(M, o.x + Math.sin(a) * rad, y + 0.13 + s * 0.26, o.z + Math.cos(a) * rad, s % 2 && o.k === 'island' ? 0xd8d8d0 : 0x1c1c1e); }
        }
        if (o.k === 'island') M.addBox(0.3, 7, 0.3, o.x, y + 3.5, o.z, 0, 0x8a8a90);
      } else if (o.k === 'wreck') {   // vrak bez kol
        const col = [0x8a3a2a, 0x3a5a7a, 0x6a6a3a][Math.floor(R() * 3)];
        M.addBox(1.8, 0.8, 4.2, o.x, y + 0.5, o.z, o.ry, col, 0.05, 0.08); M.addBox(1.5, 0.55, 1.8, o.x, y + 1.15, o.z, o.ry, new THREE.Color(col).multiplyScalar(0.7), 0.1);
      } else if (o.k === 'bales') { for (const [sx, sz, sy] of [[-0.55, 0, 0], [0.55, 0, 0], [0, 0, 1]]) M.addBox(1.05, 0.9, 1.6, o.x + sx, y + 0.45 + sy * 0.9, o.z + sz, 0.3, 0xd8b050); }
      else if (o.k === 'barrels') { for (const [sx, sz] of [[-0.45, -0.3], [0.45, -0.3], [0, 0.45]]) M.add(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 10), U.compose(o.x + sx, y + 0.47, o.z + sz, 0, 0, 0, 1, 1, 1), 0xb83a20); }
      else if (o.k === 'blocks') { M.addBox(1.6, 0.8, 1.6, o.x, y + 0.4, o.z, 0.4, 0xa8a8a4); M.addBox(1.2, 0.8, 1.2, o.x, y + 1.2, o.z, 0.9, 0x989894); }
    }
    const mesh = M.build(); if (mesh) root.add(mesh);
    // svítidla: na noc záře, ve dne jen lampy
    for (const p of lamps) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.2, 0.2), LM); l.position.copy(p); l.lookAt(0, p.y - 18, 0); root.add(l);
      if (d.night) { const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex(), color: 0xfff0c8, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.set(14, 14, 1); glow.position.copy(p); root.add(glow); }
    }
    // transparenty na zdi
    const ban = U.textTexture('DEMOLIČNÍ DERBY', 1024, 128, d.theme === 'night' ? '#d8242a' : '#f0c020', d.theme === 'night' ? '#fff' : '#1a1a1a', 'bold 86px Arial');
    const bm = new THREE.MeshLambertMaterial({ map: ban, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const p = tr.ring[Math.floor((i + 0.5) / 4 * tr.ring.length)], [nx, nz] = this.sdN(d, p.x, p.z), y = this.height(tr, p.x, p.z);
      const b = new THREE.Mesh(new THREE.PlaneGeometry(8, 1), bm); b.position.set(p.x - nx * 0.12, y + (d.theme === 'desert' ? 1.9 : 1.75), p.z - nz * 0.12); b.lookAt(b.position.x + nx, b.position.y, b.position.z + nz); root.add(b);
    }
    tr.lamps = lamps;
    return root;
  },
  tire(M, x, y, z, col) { M.add(this._tg || (this._tg = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 10)), U.compose(x, y, z, 0, 0, 0, 1, 1, 1), col); },
  glowTex() {
    if (this._glow) return this._glow;
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'), gr = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,240,200,.6)'); gr.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return (this._glow = new THREE.CanvasTexture(cv));
  },
};
