// driftmap.js – tratě pro DRIFT: přístavní plac (volná plocha), pouštní okruh, horský průsmyk a noční přístavní čtvrť.
// Trať = středová čára (body po 2 m) s pevnou šířkou, mantinely ve vzdálenosti w + run, zóny pro „clip“ u vrcholů zatáček.
// Rozhraní pro fyziku (RallyCar přes tr.api): nearest / surfAt / height.
const DRIFT_MAPS = [
  { id: 'lot', name: 'Přístavní plac', desc: 'Obrovský asfaltový plac mezi kontejnery. Kroužky, osmičky a objíždění kontejnerů – nejlepší místo na trénink.',
    kind: 'lot', W: 250, D: 180, theme: 'docks', sky: 0xb8cfe0, fog: 0xc4d4e0, goal: [5000, 14000, 30000] },
  { id: 'circuit', name: 'Pouštní okruh', desc: 'Široký závodní okruh s rychlými oblouky, esíčky na přehazování a vracákem. Hodně místa na chyby.',
    kind: 'loop', w: 7.5, run: 5, theme: 'desert', sky: 0xe6d4b2, fog: 0xe9d8b8, goal: [8000, 22000, 45000],
    pts: [[0, -250], [0, -60], [18, 18], [62, 64], [122, 76], [172, 46], [192, -2], [178, -44], [142, -58], [112, -36], [82, -48], [58, -86], [54, -140], [96, -192], [146, -204], [174, -244], [150, -292], [90, -312], [28, -306]] },
  { id: 'touge', name: 'Horský průsmyk', desc: 'Úzká horská silnice s vracáky, stoupáním a svodidly. Za západu slunce. Jedna chyba a jsi ve svodidlech.',
    kind: 'loop', w: 4.6, run: 1.2, theme: 'mount', sky: 0xf0b888, fog: 0xe8b090, goal: [6000, 16000, 34000],
    pts: [[0, -40, 0], [58, -2, 3], [74, 32, 5], [50, 50, 7], [10, 44, 9], [-48, 62, 12], [-70, 92, 14], [-46, 116, 16], [36, 132, 20], [72, 166, 23], [50, 202, 25], [-24, 220, 26], [-104, 196, 24], [-148, 136, 19], [-160, 46, 13], [-142, -36, 7], [-94, -78, 3], [-42, -74, 1]] },
  { id: 'city', name: 'Noční přístavní čtvrť', desc: 'Noční ulice mezi sklady a kontejnery, pravoúhlé zatáčky, lampy a neony. Krátké rovinky a hodně přehazování.',
    kind: 'loop', w: 6.2, run: 1.6, theme: 'city', night: true, sky: 0x0c1424, fog: 0x101a2c, goal: [7000, 18000, 38000],
    poly: [[0, -100], [0, 100], [80, 100], [80, 40], [160, 40], [160, 160], [260, 160], [260, -60], [160, -60], [160, -20], [80, -20], [80, -100]], fillet: 16 },
];

const DriftMap = {
  cache: {},
  get(i) { return this.cache[i] || (this.cache[i] = this.build(DRIFT_MAPS[i])); },
  build(def) {
    const tr = { def, api: DriftMap, pts: [], zones: [], boxes: [], lot: def.kind === 'lot' };
    if (tr.lot) this.buildLot(tr); else this.buildLoop(tr);
    return tr;
  },

  // ---------------------------------------------------------------- geometrie
  cr(p0, p1, p2, p3, t) {   // Catmull-Rom
    const t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
    return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), f(p0[2] || 0, p1[2] || 0, p2[2] || 0, p3[2] || 0)];
  },
  // pravoúhlé zatáčky města: roh nahradí oblouk (kvadratická Bézierova křivka) o poloměru r
  fillet(P, r) {
    const n = P.length, out = [];
    for (let i = 0; i < n; i++) {
      const a = P[(i - 1 + n) % n], c = P[i], b = P[(i + 1) % n];
      const la = Math.hypot(c[0] - a[0], c[1] - a[1]), lb = Math.hypot(b[0] - c[0], b[1] - c[1]);
      const ua = [(c[0] - a[0]) / la, (c[1] - a[1]) / la], ub = [(b[0] - c[0]) / lb, (b[1] - c[1]) / lb];
      const t = Math.min(r, la / 2.2, lb / 2.2), s = [c[0] - ua[0] * t, c[1] - ua[1] * t], e = [c[0] + ub[0] * t, c[1] + ub[1] * t];
      for (let k = 0; k <= 12; k++) { const q = k / 12, m = 1 - q; out.push([m * m * s[0] + 2 * m * q * c[0] + q * q * e[0], m * m * s[1] + 2 * m * q * c[1] + q * q * e[1], 0]); }
    }
    return out;
  },
  buildLoop(tr) {
    const d = tr.def; let raw = [];
    if (d.poly) raw = this.fillet(d.poly, d.fillet);
    else { const P = d.pts, n = P.length; for (let i = 0; i < n; i++) for (let k = 0; k < 20; k++) raw.push(this.cr(P[(i - 1 + n) % n], P[i], P[(i + 1) % n], P[(i + 2) % n], k / 20)); }
    // rovnoměrně po 2 m
    const cum = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = cum[raw.length], N = Math.round(L / 2), step = L / N, pts = [];
    let j = 0;
    for (let k = 0; k < N; k++) {
      const s = k * step; while (cum[j + 1] < s) j++;
      const a = raw[j], b = raw[(j + 1) % raw.length], f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
      pts.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * f, s });
    }
    // vyhladit výšku (žádné schody mezi kontrolními body)
    for (let pass = 0; pass < 3; pass++) { const ys = pts.map(p => p.y); for (let k = 0; k < N; k++) { let a = 0; for (let q = -4; q <= 4; q++) a += ys[(k + q + N) % N]; pts[k].y = a / 9; } }
    for (let k = 0; k < N; k++) { const a = pts[(k - 1 + N) % N], b = pts[(k + 1) % N]; pts[k].h = Math.atan2(b.x - a.x, b.z - a.z); }
    for (let k = 0; k < N; k++) pts[k].k = U.wrapAngle(pts[(k + 1) % N].h - pts[(k - 1 + N) % N].h) / (2 * step);
    tr.pts = pts; tr.len = L; tr.step = step; tr.N = N; tr.wall = d.w + d.run;
    // mřížka pro rychlé hledání nejbližšího bodu
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    for (const p of pts) { x0 = Math.min(x0, p.x); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); z1 = Math.max(z1, p.z); }
    const cs = 16, pad = 60; x0 -= pad; z0 -= pad; x1 += pad; z1 += pad;
    const nx = Math.ceil((x1 - x0) / cs), nz = Math.ceil((z1 - z0) / cs), cells = Array.from({ length: nx * nz }, () => []);
    pts.forEach((p, i) => { const gx = Math.floor((p.x - x0) / cs), gz = Math.floor((p.z - z0) / cs); cells[gz * nx + gx].push(i); });
    tr.grid = { x0, z0, cs, nx, nz, cells }; tr.bounds = { x0, z0, x1, z1 };
    // zóny pro clip: u vrcholů zatáček na vnitřní straně, u některých i na výjezdu po vnější straně
    const peaks = [];
    for (let k = 0; k < N; k++) {
      const kk = Math.abs(pts[k].k); if (kk < 1 / 75) continue;
      let max = true; for (let q = -6; q <= 6; q++) if (q && Math.abs(pts[(k + q + N) % N].k) > kk) { max = false; break; }
      if (max && !peaks.some(i => Math.abs(pts[i].s - pts[k].s) < 45 || Math.abs(Math.abs(pts[i].s - pts[k].s) - L) < 45)) peaks.push(k);
    }
    peaks.forEach((k, n) => {
      const p = pts[k], side = Math.sign(p.k) || 1, lx = Math.cos(p.h), lz = -Math.sin(p.h), off = d.w - 0.8;
      tr.zones.push({ x: p.x + lx * off * side, z: p.z + lz * off * side, y: p.y, r: 3.2, type: 'in', s: p.s });
      if (n % 2 === 0) {
        const e = pts[(k + 11) % N], lx2 = Math.cos(e.h), lz2 = -Math.sin(e.h);
        tr.zones.push({ x: e.x - lx2 * off * side, z: e.z - lz2 * off * side, y: e.y, r: 3.4, type: 'out', s: e.s });
      }
    });
    // start: když začátek trati není rovný, postaví auta doprostřed nejdelší rovinky
    const flat = (k) => Math.abs(pts[k % N].k) < 1 / 120;
    let si = 0, ahead = 0; while (ahead < N && flat(ahead)) ahead++;
    if (ahead * step < 60) {
      let best = 0, bs = 0;
      for (let k = 0; k < N; k++) if (flat(k) && !flat(k - 1 + N)) { let n = 0; while (n < N && flat(k + n)) n++; if (n > best) { best = n; bs = k; } }
      si = (bs + Math.min(18, Math.floor(best * 0.4))) % N;
    }
    const st = pts[si];
    tr.spawn = { x: st.x, z: st.z, y: st.y, h: st.h, i: si };
  },
  buildLot(tr) {
    const d = tr.def, W = d.W / 2, D = d.D / 2;
    tr.bounds = { x0: -W, z0: -D, x1: W, z1: D }; tr.len = 0; tr.wall = 0;
    // stohy kontejnerů (překážky) – [x, z, natočení, počet podélně, výška]
    const stacks = [[-40, 20, 0, 2, 2], [40, -25, Math.PI / 2, 1, 3], [0, 55, Math.PI / 2, 3, 1], [70, 45, 0.4, 1, 2], [-75, -45, 0, 1, 2], [-20, -55, Math.PI / 2, 2, 1], [95, -60, 0, 2, 1]];
    for (const [x, z, ry, n, h] of stacks) {
      const hw = 1.25, hd = 6.1 * n / 2;
      tr.boxes.push({ t: 'b', x, z, hw, hd, ry, h, n });
      // clip zóny u rohů stohu
      for (const [sx, sz] of [[1, 1], [-1, -1]]) {
        const lx = sx * (hw + 3), lz = sz * (hd + 3), c = Math.cos(ry), s = Math.sin(ry);
        tr.zones.push({ x: x + lx * c + lz * s, z: z - lx * s + lz * c, y: 0, r: 3.4, type: 'out' });
      }
    }
    // kruhový ostrůvek s lampou uprostřed pro „kolečka“
    tr.boxes.push({ t: 'c', x: 30, z: 15, r: 2.2, lamp: true });
    tr.zones.push({ x: 30, z: 15, y: 0, r: 6.5, type: 'in', ring: true });
    tr.spawn = { x: -100, z: -8, y: 0, h: Math.PI / 2, i: 0 };
  },

  // ---------------------------------------------------------------- rozhraní pro fyziku
  _lotNr: { i: 0, s: 0, d: 0, y: 0, h: 0, w: 1e9 },
  nearest(tr, x, z) {
    if (tr.lot) return this._lotNr;
    const G = tr.grid, gx = Math.floor((x - G.x0) / G.cs), gz = Math.floor((z - G.z0) / G.cs), P = tr.pts;
    let best = -1, bd = 1e18;
    for (let r = 1; r <= 7 && best < 0; r += 3) {
      for (let a = gz - r; a <= gz + r; a++) for (let b = gx - r; b <= gx + r; b++) {
        if (a < 0 || b < 0 || a >= G.nz || b >= G.nx) continue;
        for (const i of G.cells[a * G.nx + b]) { const p = P[i], dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; best = i; } }
      }
    }
    if (best < 0) {   // hodně daleko od trati – hrubě přes všechny body
      for (let i = 0; i < P.length; i += 4) { const p = P[i], dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; best = i; } }
    }
    // přesná projekce na úsečku před a za bodem
    const N = tr.N, i0 = best, p = P[i0], n1 = P[(i0 + 1) % N], n0 = P[(i0 - 1 + N) % N];
    const proj = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz, t = U.clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1); return { t, px: a.x + dx * t, pz: a.z + dz * t }; };
    const A = proj(p, n1), B = proj(n0, p);
    const useA = (A.px - x) ** 2 + (A.pz - z) ** 2 <= (B.px - x) ** 2 + (B.pz - z) ** 2;
    const a = useA ? p : n0, b = useA ? n1 : p, q = useA ? A : B, h = Math.atan2(b.x - a.x, b.z - a.z);
    let s = a.s + q.t * tr.step; if (s >= tr.len) s -= tr.len;
    const d = (x - q.px) * Math.cos(h) - (z - q.pz) * Math.sin(h);   // + = vlevo od směru trati
    return { i: useA ? i0 : (i0 - 1 + N) % N, s, d, y: a.y + (b.y - a.y) * q.t, h, w: tr.def.w };
  },
  surfAt(tr, x, z, nr) {
    if (tr.lot) { const B = tr.bounds; return x > B.x0 + 1 && x < B.x1 - 1 && z > B.z0 + 1 && z < B.z1 - 1 ? 'asphalt' : 'off'; }
    nr = nr || this.nearest(tr, x, z);
    return Math.abs(nr.d) <= tr.def.w + (tr.def.theme === 'desert' ? 1.2 : 0.6) ? 'asphalt' : 'off';
  },
  height(tr, x, z, nr) { if (tr.lot) return 0; return (nr || this.nearest(tr, x, z)).y; },
  // místa na startovním roštu (MP): dvě řady vedle sebe, 9 m za sebou
  grid(tr, k) {
    const sp = tr.spawn;
    if (tr.lot) { const ox = (k % 2 ? 3.2 : -3.2), oz = -Math.floor(k / 2) * 9, c = Math.cos(sp.h), s = Math.sin(sp.h); return { x: sp.x + c * ox + s * oz, z: sp.z - s * ox + c * oz, y: 0, h: sp.h }; }
    const N = tr.N, i = (sp.i - Math.floor(k / 2) * 5 + N * 4) % N, p = tr.pts[i], lat = (k % 2 ? -1 : 1) * Math.min(2.6, tr.def.w * 0.45);
    return { x: p.x + Math.cos(p.h) * lat, z: p.z - Math.sin(p.h) * lat, y: p.y, h: p.h };
  },

  // ---------------------------------------------------------------- vizuál
  ribbon(tr, a, b, yOff, col, mat, uvLen) {   // pás podél trati mezi příčnými odsazeními a..b (+ = vlevo)
    const P = tr.pts, N = tr.N, pos = [], uv = [], cl = [], idx = [], C = new THREE.Color();
    for (let k = 0; k <= N; k++) {
      const p = P[k % N], lx = Math.cos(p.h), lz = -Math.sin(p.h), v = (k * tr.step) / (uvLen || 8);
      const ya = typeof yOff === 'function' ? yOff(p, a) : yOff, yb = typeof yOff === 'function' ? yOff(p, b) : yOff;
      pos.push(p.x + lx * a, p.y + ya, p.z + lz * a, p.x + lx * b, p.y + yb, p.z + lz * b);
      uv.push(0, v, 1, v);
      C.setHex(typeof col === 'function' ? col(k, p) : col); cl.push(C.r, C.g, C.b, C.r, C.g, C.b);
      if (k < N) { const q = k * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
    g.setIndex(idx); g.computeVertexNormals();
    // pás má být vidět shora – když vyjde obráceně, otočit trojúhelníky
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  },
  mesh(tr, sc) {
    const d = tr.def, night = !!d.night, root = new THREE.Group(); sc.add(root); tr.root = root;
    const asph = Tex.get('asphalt'), aMat = new THREE.MeshLambertMaterial({ map: asph, vertexColors: true });
    const theme = { desert: { ground: 0xd8b47a, run: 0xcfae7a, far: 0xc49a66 }, mount: { ground: 0x5a7a44, run: 0x8a8070, far: 0x6a7a5a }, city: { ground: 0x2a2a30, run: 0x6a6a70, far: 0x1a1a20 }, docks: { ground: 0x6a6a68, run: 0x6a6a68, far: 0x50606a } }[d.theme];
    const M = new U.Merger(), dark = night ? 0.55 : 1;
    const shade = (c, k) => { const C = new THREE.Color(c); C.multiplyScalar(k); return C; };
    if (tr.lot) this.meshLot(tr, root, aMat, M, theme);
    else {
      // terén: výšková mřížka kolem trati (silnice zapuštěná, dál od ní kopce / hory)
      this.terrain(tr, root, theme);
      root.add(this.ribbon(tr, -d.w, d.w, 0.03, night ? 0x6a6a70 : 0x8a8a8e, aMat, 10));
      // středová a krajní čára
      const lineM = new THREE.MeshBasicMaterial({ color: night ? 0xb8b090 : 0xf2f0e6, transparent: true, opacity: 0.85 });
      for (const e of [-d.w + 0.35, d.w - 0.35]) root.add(this.ribbon(tr, e - 0.08, e + 0.08, 0.045, 0xffffff, lineM));
      if (d.theme === 'mount') { const dash = new THREE.MeshBasicMaterial({ color: 0xf0d040, transparent: true, opacity: 0.8 }); root.add(this.ribbon(tr, -0.07, 0.07, 0.045, 0xffffff, dash)); }
      // obrubníky (okruh červenobílé, jinde beton)
      const curb = d.theme === 'desert' ? 1.2 : 0.6;
      for (const sg of [1, -1]) root.add(this.ribbon(tr, sg * d.w, sg * (d.w + curb), (p, o) => Math.abs(o) > d.w + 0.01 ? 0.09 : 0.04,
        d.theme === 'desert' ? ((k) => (Math.floor(k / 2) % 2 ? 0xd8302a : 0xf0f0ea)) : d.theme === 'city' ? 0x8a8a90 : 0x9a948a, U.vcMat));
      // výběh za obrubníkem (písek / štěrk / chodník)
      for (const sg of [1, -1]) root.add(this.ribbon(tr, sg * (d.w + curb), sg * (d.w + d.run + 0.4), d.theme === 'city' ? 0.16 : 0.06, d.theme === 'city' ? 0x7a7a80 : theme.run, U.vcMat));
      this.walls(tr, root, M);
      this.scenery(tr, root, M);
    }
    // zóny pro clip: pruhované kolo na zemi + tyč se světlem
    tr.zoneObjs = [];
    for (const z of tr.zones) {
      const g = new THREE.Group(); g.position.set(z.x, z.y + 0.08, z.z); root.add(g);
      const ring = new THREE.Mesh(new THREE.RingGeometry(z.r - 0.35, z.r, 32), new THREE.MeshBasicMaterial({ color: z.type === 'in' ? 0xff4a3a : 0x3aa8ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
      ring.rotation.x = -Math.PI / 2; g.add(ring);
      const fill = new THREE.Mesh(new THREE.CircleGeometry(z.r - 0.35, 32), new THREE.MeshBasicMaterial({ color: z.type === 'in' ? 0xff4a3a : 0x3aa8ff, transparent: true, opacity: 0.12, depthWrite: false }));
      fill.rotation.x = -Math.PI / 2; g.add(fill);
      if (!z.ring) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), U.mat(0xe8e8e8)); pole.position.y = 1.2; g.add(pole);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: z.type === 'in' ? 0xff5a3a : 0x4ab0ff })); lamp.position.y = 2.5; g.add(lamp);
        g.userData.lamp = lamp;
      }
      tr.zoneObjs.push({ z, g, ring, fill, flash: 0 });
    }
    const merged = M.build(); if (merged) root.add(merged);
    return root;
  },
  terrain(tr, root, theme) {
    const d = tr.def, B = tr.bounds, pad = d.theme === 'mount' ? 260 : 200, x0 = B.x0 - pad, z0 = B.z0 - pad, x1 = B.x1 + pad, z1 = B.z1 + pad;
    const step = d.theme === 'mount' ? 5 : 6, nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step);
    const pos = [], col = [], idx = [], C = new THREE.Color(), Cg = new THREE.Color(theme.ground), Cf = new THREE.Color(theme.far), Cr = new THREE.Color(0x8a8278);
    const P = tr.pts, wall = tr.wall + 0.6, base = Math.min(...P.map(p => p.y)) - (d.theme === 'mount' ? 18 : 0.4);
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * step, z = z0 + j * step;
      let bd = 1e18, bi = 0; for (let k = 0; k < P.length; k += 3) { const p = P[k], dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < bd) { bd = dd; bi = k; } }
      const dist = Math.sqrt(bd), p = P[bi], out = Math.max(0, dist - wall);
      let y;
      if (d.theme === 'mount') {
        // horská strana: dál od silnice terén stoupá do hor, na „vnější“ straně zatáček padá do údolí
        const side = ((x - p.x) * Math.cos(p.h) - (z - p.z) * Math.sin(p.h)) * (p.k >= 0 ? 1 : -1);
        const hill = U.fbm(x * 0.006, z * 0.006, 7, 3) * 70 + 30;
        y = out < 0.5 ? p.y - 0.4 : U.lerp(p.y - 0.4, side < 0 ? base - 10 + hill * 0.3 : p.y + hill, U.smooth(0, 120, out));
      } else if (d.theme === 'desert') {
        const dune = U.fbm(x * 0.01, z * 0.01, 3, 3) * 9;
        y = out < 0.5 ? p.y - 0.3 : U.lerp(p.y - 0.3, dune + U.smooth(150, 300, out) * 30, U.smooth(0, 60, out));
      } else y = p.y - 0.3;
      pos.push(x, y, z);
      const t = U.smooth(10, 120, out);
      C.copy(Cg).lerp(Cf, t); if (d.theme === 'mount' && y > p.y + 30) C.lerp(Cr, U.smooth(30, 60, y - p.y));
      const n = U.hash(i, j, 3) * 0.08; C.r *= 0.96 + n; C.g *= 0.96 + n; C.b *= 0.96 + n;
      col.push(C.r, C.g, C.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; idx.push(a, c, b, b, c, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); m.receiveShadow = true; root.add(m);
    tr.terrainY = (x, z) => { const i = U.clamp(Math.round((x - x0) / step), 0, nx), j = U.clamp(Math.round((z - z0) / step), 0, nz); return pos[(j * (nx + 1) + i) * 3 + 1]; };
  },
  // mantinely na hranici w + run: okruh pneumatiky a beton, průsmyk svodidla, město betonové zídky
  walls(tr, root, M) {
    const d = tr.def, P = tr.pts, N = tr.N, off = tr.wall + 0.25;
    for (const sg of [1, -1]) for (let k = 0; k < N; k++) {
      const p = P[k], q = P[(k + 1) % N], lx = Math.cos(p.h), lz = -Math.sin(p.h), lx2 = Math.cos(q.h), lz2 = -Math.sin(q.h);
      const ax = p.x + lx * off * sg, az = p.z + lz * off * sg, bx = q.x + lx2 * off * sg, bz = q.z + lz2 * off * sg;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2, my = (p.y + q.y) / 2, len = Math.hypot(bx - ax, bz - az) + 0.05, ry = Math.atan2(bx - ax, bz - az);
      if (d.theme === 'desert') {
        // pneumatiková stěna (střídavě bílé a červené pruhy) a za ní betonová zeď
        M.addBox(0.5, 0.9, len, mx, my + 0.45, mz, ry, (Math.floor(k / 3) % 2) ? 0x1c1c1c : 0x2a2a2a);
        if (k % 3 === 0) M.addBox(0.52, 0.18, len, mx, my + 0.62, mz, ry, k % 6 ? 0xd8302a : 0xf0f0ea);
        M.addBox(0.4, 1.3, len, mx + lx * sg * 0.55, my + 0.65, mz + lz * sg * 0.55, ry, 0xbab4a8);
      } else if (d.theme === 'mount') {
        M.addBox(0.08, 0.32, len, mx, my + 0.6, mz, ry, 0xb8bcc0);
        if (k % 2 === 0) M.addBox(0.12, 0.75, 0.12, ax, p.y + 0.38, az, ry, 0x5a5a5e);
        if (k % 12 === 0) M.addBox(0.1, 0.12, 0.05, mx - lx * sg * 0.06, my + 0.62, mz - lz * sg * 0.06, ry, 0xff8a20);   // odrazka
      } else {
        M.addBox(0.5, 1.0, len, mx, my + 0.5, mz, ry, (Math.floor(k / 4) % 2) ? 0x9a9aa0 : 0x8a8a92);
        if (k % 4 === 0) M.addBox(0.52, 0.12, 0.6, mx, my + 1.0, mz, ry, 0xd8c020);
      }
    }
  },
  scenery(tr, root, M) {
    const d = tr.def, P = tr.pts, N = tr.N, R = U.rng(d.id.length * 977 + 13), off = tr.wall;
    const free = (x, z, r) => { const nr = this.nearest(tr, x, z); return Math.abs(nr.d) > off + 3 + r; };
    const gy = (x, z) => tr.terrainY ? tr.terrainY(x, z) : 0;
    if (d.theme === 'desert') {
      // tribuny podél startovní rovinky, boxy, startovní brána
      const st = P[0];
      for (let k = 6; k < 60; k += 14) {
        const p = P[(N - k) % N], lx = Math.cos(p.h), lz = -Math.sin(p.h), o = off + 9;
        for (let r = 0; r < 6; r++) M.addBox(12, 0.6, 1.2, p.x + lx * (o + r * 1.2), p.y + 0.5 + r * 0.6, p.z + lz * (o + r * 1.2), p.h, 0x8a8a90);
        for (let r = 0; r < 6; r++) for (let c = -5; c <= 5; c++) if (R() < 0.75) {
          const cc = [0xd84a3a, 0x3a6ad8, 0xf0d040, 0xf0f0f0, 0x3aa84a, 0xe08a2a][Math.floor(R() * 6)], ax = c * 1.0;
          M.addBox(0.45, 0.7, 0.4, p.x + lx * (o + r * 1.2) + Math.sin(p.h) * ax, p.y + 1.15 + r * 0.6, p.z + lz * (o + r * 1.2) + Math.cos(p.h) * ax, p.h, cc);
        }
        M.addBox(12.5, 0.25, 8, p.x + lx * (o + 3.4), p.y + 4.6, p.z + lz * (o + 3.4), p.h, 0xe8e8e8);
      }
      // startovní brána
      const lx = Math.cos(st.h), lz = -Math.sin(st.h), W = off + 1;
      for (const sg of [1, -1]) M.addBox(0.6, 7, 0.6, st.x + lx * W * sg, st.y + 3.5, st.z + lz * W * sg, st.h, 0x3a3a40);
      M.addBox(W * 2 + 0.6, 1.4, 0.5, st.x, st.y + 7, st.z, st.h + Math.PI / 2, 0xd8302a);
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.6, 1.1), new THREE.MeshBasicMaterial({ map: U.textTexture('POUŠŤ DRIFT', 512, 64, '#d8302a', '#ffffff', 'bold 44px Arial'), side: THREE.DoubleSide }));
      ban.position.set(st.x - Math.sin(st.h) * 0.3, st.y + 7, st.z - Math.cos(st.h) * 0.3); ban.rotation.y = st.h; root.add(ban);
      // šachovnice na startu
      for (let a = -Math.floor(d.w); a < d.w; a++) for (let b = 0; b < 2; b++) if ((a + b) % 2 === 0) M.addBox(1, 0.02, 1, st.x + lx * (a + 0.5) + Math.sin(st.h) * (b - 0.5), st.y + 0.05, st.z + lz * (a + 0.5) + Math.cos(st.h) * (b - 0.5), st.h, 0x111111);
      // kaktusy a balvany
      for (let i = 0; i < 260; i++) {
        const x = tr.bounds.x0 - 120 + R() * (tr.bounds.x1 - tr.bounds.x0 + 240), z = tr.bounds.z0 - 120 + R() * (tr.bounds.z1 - tr.bounds.z0 + 240);
        if (!free(x, z, 3)) continue;
        const y = gy(x, z);
        if (R() < 0.55) { const h = 2 + R() * 3; M.addBox(0.5, h, 0.5, x, y + h / 2, z, 0, 0x4a7a3a); if (R() < 0.7) { M.addBox(1.2, 0.4, 0.4, x + 0.6, y + h * 0.55, z, 0, 0x4a7a3a); M.addBox(0.4, 1.0, 0.4, x + 1.1, y + h * 0.55 + 0.6, z, 0, 0x4a7a3a); } }
        else { const s = 0.8 + R() * 2.5; M.addBox(s * 1.4, s, s * 1.1, x, y + s * 0.35, z, R() * 3, 0xa8865e, R() * 0.4, R() * 0.4); }
      }
    } else if (d.theme === 'mount') {
      // borovice a skály
      const tr0 = [];
      for (let i = 0; i < 700; i++) {
        const x = tr.bounds.x0 - 200 + R() * (tr.bounds.x1 - tr.bounds.x0 + 400), z = tr.bounds.z0 - 200 + R() * (tr.bounds.z1 - tr.bounds.z0 + 400);
        if (!free(x, z, 2)) continue;
        tr0.push([x, gy(x, z), z, 0.8 + R() * 0.7]);
      }
      const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.26, 1, 6), U.mat(0x5a3a22), tr0.length);
      const crown = new THREE.InstancedMesh(new THREE.ConeGeometry(1.6, 1, 7), U.mat(0x2a5a32), tr0.length * 2);
      tr0.forEach(([x, y, z, s], i) => {
        trunk.setMatrixAt(i, U.compose(x, y + 1.2 * s, z, 0, 0, 0, s, 2.4 * s, s));
        crown.setMatrixAt(i * 2, U.compose(x, y + 4.2 * s, z, 0, i, 0, 1.6 * s, 5 * s, 1.6 * s));
        crown.setMatrixAt(i * 2 + 1, U.compose(x, y + 6.6 * s, z, 0, i, 0, 1.1 * s, 3.6 * s, 1.1 * s));
      });
      trunk.castShadow = crown.castShadow = true; root.add(trunk); root.add(crown);
      for (let i = 0; i < 120; i++) {
        const x = tr.bounds.x0 - 100 + R() * (tr.bounds.x1 - tr.bounds.x0 + 200), z = tr.bounds.z0 - 100 + R() * (tr.bounds.z1 - tr.bounds.z0 + 200);
        if (!free(x, z, 4)) continue;
        const s = 1 + R() * 4; M.addBox(s * 1.3, s, s, x, gy(x, z) + s * 0.3, z, R() * 3, 0x7a756e, R() * 0.5, R() * 0.5);
      }
    } else if (d.theme === 'city') {
      // sklady a bloky domů podél ulic, lampy, kontejnery
      tr.lamps = [];
      for (let k = 0; k < N; k += 6) {
        const p = P[k];
        for (const sg of [1, -1]) {
          const lx = Math.cos(p.h) * sg, lz = -Math.sin(p.h) * sg, o = off + 7 + R() * 6, x = p.x + lx * o, z = p.z + lz * o;
          if (!free(x, z, 6)) continue;
          const h = 6 + R() * (R() < 0.2 ? 30 : 14), w = 10 + R() * 8;
          M.addBox(w, h, 10, x, p.y + h / 2, z, p.h, [0x3a3a44, 0x44403a, 0x2e3440, 0x4a3a34][Math.floor(R() * 4)]);
          // okna (svítící)
          for (let fy = 2; fy < h - 1; fy += 3) for (let fx = -w / 2 + 1.5; fx < w / 2 - 1; fx += 2.4) if (R() < 0.45) {
            const ox = x - lx * 5.05, oz = z - lz * 5.05;
            M.addBox(1.2, 1.3, 0.1, ox + Math.sin(p.h) * fx, p.y + fy, oz + Math.cos(p.h) * fx, p.h + Math.PI / 2 * 0, R() < 0.7 ? 0xffd890 : 0x8ac8ff);
          }
        }
      }
      for (let k = 0; k < N; k += 14) {
        const p = P[k], sg = (k / 14) % 2 ? 1 : -1, lx = Math.cos(p.h) * sg, lz = -Math.sin(p.h) * sg, o = off + 0.9, x = p.x + lx * o, z = p.z + lz * o;
        M.addBox(0.18, 7, 0.18, x, p.y + 3.5, z, 0, 0x3a3a40);
        M.addBox(1.6, 0.12, 0.3, x - lx * 0.8, p.y + 7, z - lz * 0.8, p.h + Math.PI / 2, 0x3a3a40);
        tr.lamps.push({ x: x - lx * 1.5, z: z - lz * 1.5, y: p.y });
      }
      // svítící hlavy lamp + světelné kruhy na zemi (bez drahých světel)
      const head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.12, 0.35), new THREE.MeshBasicMaterial({ color: 0xffe0a0 }), tr.lamps.length);
      const pool = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }), tr.lamps.length);
      tr.lamps.forEach((l, i) => { head.setMatrixAt(i, U.compose(l.x, l.y + 6.9, l.z, 0, 0, 0, 1, 1, 1)); pool.setMatrixAt(i, U.compose(l.x, l.y + 0.07, l.z, -Math.PI / 2, 0, 0, 7, 7, 1)); });
      root.add(head); root.add(pool);
      // neonové nápisy
      const signs = ['DRIFT BAR', 'NOČNÍ SERVIS', 'PNEU 24/7', 'KEBAB', 'TURBO'];
      for (let i = 0; i < 10; i++) {
        const p = P[Math.floor(R() * N)], sg = R() < 0.5 ? 1 : -1, lx = Math.cos(p.h) * sg, lz = -Math.sin(p.h) * sg, o = off + 1.9;
        const t = signs[i % signs.length], cols = ['#ff3ad8', '#3affea', '#ffea3a', '#ff6a3a'], c = cols[i % 4];
        const tex = U.textTexture(t, 512, 96, 'rgba(0,0,0,0)', c, 'bold 64px Arial');
        const s = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.95), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }));
        s.position.set(p.x + lx * o, p.y + 4.5, p.z + lz * o); s.rotation.y = p.h + Math.PI / 2 * sg; root.add(s);
      }
      // kontejnery u zdí
      for (let i = 0; i < 40; i++) {
        const p = P[Math.floor(R() * N)], sg = R() < 0.5 ? 1 : -1, lx = Math.cos(p.h) * sg, lz = -Math.sin(p.h) * sg, o = off + 3.5;
        const x = p.x + lx * o, z = p.z + lz * o; if (!free(x, z, 1.5)) continue;
        this.container(M, x, p.y, z, p.h, [0xb8402a, 0x2a6ab8, 0x3a8a4a, 0xd8a02a, 0x6a6a6a][Math.floor(R() * 5)], R() < 0.3 ? 2 : 1);
      }
    }
  },
  container(M, x, y, z, ry, col, stack) {
    for (let k = 0; k < (stack || 1); k++) {
      const yy = y + 1.3 + k * 2.6, C = new THREE.Color(col).multiplyScalar(k ? 0.85 : 1);
      M.addBox(2.44, 2.59, 6.06, x, yy, z, ry, C);
      for (let r = -2; r <= 2; r++) M.addBox(2.5, 2.4, 0.08, x + Math.sin(ry) * r * 1.2, yy, z + Math.cos(ry) * r * 1.2, ry, C.clone().multiplyScalar(0.8));
    }
  },
  meshLot(tr, root, aMat, M, theme) {
    const d = tr.def, B = tr.bounds;
    const g = new THREE.PlaneGeometry(B.x1 - B.x0, B.z1 - B.z0); g.rotateX(-Math.PI / 2);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (B.x1 - B.x0) / 10, uv.getY(i) * (B.z1 - B.z0) / 10);
    const col = []; for (let i = 0; i < g.attributes.position.count; i++) col.push(0.52, 0.52, 0.55); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const fl = new THREE.Mesh(g, aMat); fl.receiveShadow = true; root.add(fl);
    // okolí: moře na jedné straně, beton jinde
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(2000, 900), U.mat(0x2a5a7a)); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -1.6, B.z1 + 460); root.add(sea);
    const out = new THREE.Mesh(new THREE.PlaneGeometry(1400, 900), U.mat(0x5a5a58)); out.rotation.x = -Math.PI / 2; out.position.set(0, -0.05, B.z0 - 440 + (B.z1 - B.z0) * 0.5); root.add(out);
    // vodorovné čáry parkoviště
    const lineM = new THREE.MeshBasicMaterial({ color: 0xf0e8c0, transparent: true, opacity: 0.7 });
    for (let x = B.x0 + 20; x < B.x1 - 20; x += 6) for (const z of [B.z0 + 14, B.z1 - 14]) { const l = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 6), lineM); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.02, z); root.add(l); }
    // obvodová zeď (betonové bloky) a plot
    const wallBox = (x, z, w, dd) => M.addBox(w, 1.1, dd, x, 0.55, z, 0, 0x9a9a9e);
    wallBox(0, B.z0 - 0.4, B.x1 - B.x0 + 1.6, 0.8); wallBox(0, B.z1 + 0.4, B.x1 - B.x0 + 1.6, 0.8);
    wallBox(B.x0 - 0.4, 0, 0.8, B.z1 - B.z0); wallBox(B.x1 + 0.4, 0, 0.8, B.z1 - B.z0);
    for (let x = B.x0; x <= B.x1; x += 4) M.addBox(0.05, 2.5, 0.05, x, 2.35, B.z0 - 0.4, 0, 0x5a5a5e);
    // kontejnery
    const R = U.rng(77);
    for (const b of tr.boxes) {
      if (b.t === 'c') { M.addBox(b.r * 1.9, 0.25, b.r * 1.9, b.x, 0.12, b.z, 0, 0xd8d020); M.addBox(0.3, 9, 0.3, b.x, 4.5, b.z, 0, 0x6a6a70); M.addBox(2.2, 0.3, 0.6, b.x, 9, b.z, 0, 0x6a6a70); continue; }
      for (let i = 0; i < b.n; i++) {
        const lz = -b.hd + 3.05 + i * 6.1, x = b.x + Math.sin(b.ry) * lz, z = b.z + Math.cos(b.ry) * lz;
        this.container(M, x, 0, z, b.ry, [0xb8402a, 0x2a6ab8, 0x3a8a4a, 0xd8a02a, 0x8a3a8a][Math.floor(R() * 5)], b.h);
      }
    }
    // jeřáby v dálce
    for (const x of [-80, 0, 80]) {
      const z = B.z1 + 25;
      for (const sx of [-6, 6]) M.addBox(1, 32, 1, x + sx, 16, z, 0, 0xd8a020);
      M.addBox(14, 2, 2, x, 32, z, 0, 0xd8a020); M.addBox(2, 2, 60, x, 34, z + 10, 0, 0xd8a020);
    }
  },
};
