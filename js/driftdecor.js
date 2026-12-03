// driftdecor.js – výbava drift garáže: neonová dílna 24 × 24 m (zdi, strop s nosníky, neon DRIFT, stěna z pneumatik,
// regál s ráfky, motor na stojanu, auto pod plachtou, ponk s nářadím, skříňky, gauč, automat, sudy, palety, plakáty, TV).
// Pevné věci jsou slité do jednoho meshe (barvy ve vrcholech) a neony do druhého → pár vykreslení na celou místnost.
const DriftDecor = {
  build(sc) {
    const R = 12, HH = 7.5, anim = [];
    const S = new U.Merger(), N = new U.Merger();
    const G = {};
    const unit = (k, mk) => G[k] || (G[k] = mk());
    const cylG = (seg) => unit('c' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg).toNonIndexed());
    const torG = (r, t) => unit('t' + r + t, () => new THREE.TorusGeometry(r, t, 6, 16).toNonIndexed());
    const box = (m, w, h, d, x, y, z, c, ry, rx, rz) => m.addBox(w, h, d, x, y, z, ry || 0, c, rx, rz);
    const cyl = (m, r, h, x, y, z, c, rx, rz, seg, ry) => m.add(cylG(seg || 14), U.compose(x, y, z, rx || 0, ry || 0, rz || 0, r, h, r), c);
    const tire = (x, y, z, rx, ry) => { S.add(torG(0.3, 0.14), U.compose(x, y, z, rx === undefined ? Math.PI / 2 : rx, ry || 0, 0, 1, 1, 1), 0x1a1a1c); };
    const canvasPlane = (w, h, pw, ph, draw, x, y, z, ry, basic) => {
      const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph; draw(cv.getContext('2d'), pw, ph);
      const t = new THREE.CanvasTexture(cv); t.anisotropy = 4;
      const m = basic ? new THREE.MeshBasicMaterial({ map: t, transparent: basic === 't' }) : new THREE.MeshLambertMaterial({ map: t });
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry || 0; o.receiveShadow = !basic; sc.add(o);
      o.userData.cv = cv; o.userData.tex = t; return o;
    };

    // ---------- stěny, strop ----------
    const wallT = (() => {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
      g.fillStyle = '#2e2a3a'; g.fillRect(0, 0, 512, 256);
      for (let x = 0; x < 512; x += 64) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 3, 256); g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(x + 3, 0, 2, 256); }   // plechové panely
      for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.15})`; g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2); }
      g.fillStyle = '#16131c'; g.fillRect(0, 200, 512, 56);
      const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, 1); return t;
    })();
    const wallM = new THREE.MeshLambertMaterial({ map: wallT });
    for (const [x, z, ry] of [[0, -R, 0], [-R, 0, Math.PI / 2], [R, 0, -Math.PI / 2], [0, R, Math.PI]]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, HH), wallM); w.position.set(x, HH / 2, z); w.rotation.y = ry; w.receiveShadow = true; sc.add(w);
    }
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), U.mat(0x15131a)); ceil.rotation.x = Math.PI / 2; ceil.position.y = HH; sc.add(ceil);
    for (const z of [-8, -2.7, 2.7, 8]) { box(S, 2 * R, 0.3, 0.25, 0, HH - 0.3, z, 0x2e2a36); for (let x = -10; x <= 10; x += 5) { box(S, 1.8, 0.08, 0.35, x, HH - 0.55, z, 0x1a1a1a); box(N, 1.7, 0.04, 0.22, x, HH - 0.6, z, 0xf4eeff); } }
    // neonové pásy pod stropem a svislé trubice v rozích
    const NP = 0xb04aff, NC = 0x3affea, NK = 0xff3a8a;
    box(N, 2 * R - 0.4, 0.07, 0.07, 0, HH - 1.0, -R + 0.08, NP); box(N, 2 * R - 0.4, 0.07, 0.07, 0, HH - 1.0, R - 0.08, NC);
    box(N, 0.07, 0.07, 2 * R - 0.4, -R + 0.08, HH - 1.0, 0, NP); box(N, 0.07, 0.07, 2 * R - 0.4, R - 0.08, HH - 1.0, 0, NC);
    for (const [x, z, c] of [[-R + 0.12, -R + 0.12, NP], [R - 0.12, -R + 0.12, NC], [-R + 0.12, R - 0.12, NK], [R - 0.12, R - 0.12, NP]]) box(N, 0.08, HH - 1.2, 0.08, x, (HH - 1.2) / 2, z, c);
    // neonový kruh nad točnou
    N.add(torG(3.6, 0.045), U.compose(0, HH - 1.4, 0, Math.PI / 2, 0, 0, 1, 1, 1), NP);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; box(S, 0.03, 1.4, 0.03, Math.cos(a) * 3.6, HH - 0.7, Math.sin(a) * 3.6, 0x111111); }

    // ---------- zadní stěna: neon DRIFT, stěna z pneumatik, ponk ----------
    const sign = canvasPlane(7.6, 2.4, 1024, 324, (g, w, h) => {
      g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'italic 900 230px Arial Black, Arial';
      g.shadowColor = '#c060ff'; g.shadowBlur = 40; g.strokeStyle = '#e8b8ff'; g.lineWidth = 10; g.strokeText('DRIFT', w / 2, h / 2 + 8);
      g.shadowBlur = 18; g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeText('DRIFT', w / 2, h / 2 + 8);
    }, -0.6, 4.35, -R + 0.06, 0, 't');
    sign.material.depthWrite = false;
    anim.push((dt, t) => { sign.material.opacity = 0.88 + Math.sin(t * 2.3) * 0.05 + (Math.sin(t * 37) > 0.97 ? -0.4 : 0); });
    // stěna z pneumatik (levý zadní roh)
    for (let col = 0; col < 7; col++) for (let row = 0; row < 6 - (col % 2); row++) tire(-11.2 + col * 0.72, 0.16 + row * 0.29, -11.3 + (col % 2) * 0.1);
    for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) tire(-11.25 + (row % 2) * 0.05, 0.16 + row * 0.29, -10.4 + col * 0.72);
    // ponk s nářadím a děrovaná deska (pravý zadní roh)
    box(S, 3.6, 0.08, 0.9, 8.6, 0.95, -11.3, 0x6a4a2a);
    for (const x of [7, 10.2]) box(S, 0.08, 0.92, 0.8, x, 0.46, -11.3, 0x2a2a2e);
    box(S, 3.4, 0.05, 0.8, 8.6, 0.3, -11.3, 0x2a2a2e);
    box(S, 3.6, 1.4, 0.04, 8.6, 1.9, -11.88, 0x3a3440);
    for (let i = 0; i < 9; i++) { const x = 7.1 + i * 0.36, len = 0.25 + (i * 37 % 5) * 0.06; box(S, 0.05, len, 0.04, x, 2.1 - len / 2 + 0.3, -11.82, [0xb8bcc0, 0xc0281e, 0xe0a020, 0x2a6ad8][i % 4]); }
    box(S, 0.35, 0.22, 0.25, 7.6, 1.1, -11.2, 0x2a6ad8); box(S, 0.12, 0.12, 0.3, 7.6, 1.25, -11.2, 0x777a7e);   // svěrák
    cyl(S, 0.12, 0.3, 9.6, 1.14, -11.2, 0xe0701a); cyl(S, 0.07, 0.26, 9.9, 1.12, -11.1, 0xc0281e);   // plechovky
    // vysoký vozík s nářadím
    box(S, 1.2, 1.15, 0.6, 11.1, 0.62, -9.4, 0xc0281e, Math.PI / 2);
    for (let i = 0; i < 5; i++) box(S, 0.02, 0.03, 1.0, 10.78, 0.25 + i * 0.2, -9.4, 0xd8dcdf);
    box(S, 1.24, 0.05, 0.64, 11.1, 1.22, -9.4, 0x222222, Math.PI / 2);

    // ---------- levá stěna: regál s ráfky, motor na stojanu, auto pod plachtou ----------
    for (const y of [0.05, 0.85, 1.65]) box(S, 0.5, 0.05, 3.4, -11.55, y, -5.6, 0x3a3a40);
    for (const z of [-7.25, -3.95]) box(S, 0.5, 2.2, 0.05, -11.55, 1.1, z, 0x2a2a2e);
    for (let lv = 0; lv < 2; lv++) for (let i = 0; i < 4; i++) {
      const y = 0.37 + lv * 0.8, z = -6.8 + i * 0.8, c = [0xd8dcdf, 0x1a1a1a, 0xe8b81a, 0xb04aff][(i + lv) % 4];
      cyl(S, 0.3, 0.2, -11.5, y, z, c, 0, Math.PI / 2, 14); cyl(S, 0.1, 0.22, -11.5, y, z, 0x555a60, 0, Math.PI / 2, 8);
    }
    // motor na stojanu
    box(S, 0.08, 0.9, 0.08, -10.3, 0.45, -1.2, 0xe0701a); box(S, 1.0, 0.06, 0.08, -10.3, 0.04, -1.2, 0xe0701a); box(S, 0.08, 0.06, 0.8, -10.3, 0.04, -1.2, 0xe0701a);
    box(S, 0.62, 0.55, 0.8, -10.3, 1.15, -1.2, 0x5a5e64); box(S, 0.66, 0.14, 0.86, -10.3, 1.48, -1.2, 0x8a1a1a);
    for (let i = 0; i < 4; i++) box(S, 0.18, 0.08, 0.12, -10.0, 1.2, -1.5 + i * 0.2, 0xb8bcc0);
    cyl(S, 0.16, 0.12, -10.3, 1.12, -0.72, 0x2a2a2e, Math.PI / 2, 0, 12);
    // auto pod plachtou (podél levé stěny)
    const cover = 0x5a5866;
    box(S, 1.95, 0.75, 4.4, -10.3, 0.55, 6.6, cover); box(S, 1.75, 0.55, 2.2, -10.3, 1.18, 6.3, cover);
    box(S, 1.9, 0.2, 4.2, -10.3, 0.95, 6.6, 0x4e4c5a); box(S, 2.0, 0.08, 4.5, -10.3, 0.2, 6.6, 0x48465a);
    for (const [dx, dz] of [[-0.85, 5.2], [0.85, 5.2], [-0.85, 8.0], [0.85, 8.0]]) cyl(S, 0.33, 0.22, -10.3 + dx, 0.33, dz, 0x18181a, 0, Math.PI / 2, 14);

    // ---------- pravá stěna: skříňky, TV, plakáty ----------
    for (let i = 0; i < 5; i++) { const z = 2.6 + i * 0.62; box(S, 0.5, 2.0, 0.58, 11.65, 1.0, z, i % 2 ? 0x3a4a6a : 0x34445e); box(S, 0.02, 0.25, 0.05, 11.38, 1.3, z + 0.18, 0xd8dcdf); for (let k = 0; k < 3; k++) box(S, 0.02, 0.03, 0.4, 11.39, 1.75 + k * 0.06, z, 0x1a1a1a); }
    box(S, 0.6, 0.06, 2.2, 11.6, 0.45, -3.8, 0x4a3a2a); for (const z of [-4.8, -2.8]) box(S, 0.5, 0.45, 0.06, 11.6, 0.22, z, 0x2a2a2e);   // lavice
    // TV na pravé stěně
    box(S, 0.12, 1.5, 2.6, 11.9, 3.6, -2.2, 0x0a0a0c);
    const tv = canvasPlane(2.4, 1.35, 512, 288, () => {}, 11.82, 3.6, -2.2, -Math.PI / 2, true);

    // ---------- přední stěna: gauč, automat, sudy, palety, kužely ----------
    const sofa = (x, z, ry) => {
      const m = U.compose(x, 0, z, 0, ry, 0, 1, 1, 1), p = (w, h, d, lx, ly, lz, c) => S.add(U.unitBox, new THREE.Matrix4().multiplyMatrices(m, U.compose(lx, ly, lz, 0, 0, 0, w, h, d)), c);
      p(2.4, 0.42, 0.9, 0, 0.24, 0, 0x2a1a3a); p(2.4, 0.7, 0.22, 0, 0.6, 0.36, 0x2a1a3a); for (const s of [-1, 1]) p(0.22, 0.6, 0.9, s * 1.15, 0.35, 0, 0x24163a);
      p(1.0, 0.16, 0.7, -0.55, 0.52, -0.06, 0x3a2650); p(1.0, 0.16, 0.7, 0.55, 0.52, -0.06, 0x3a2650);
    };
    sofa(-8.6, 10.6, Math.PI); box(S, 1.2, 0.08, 0.6, -8.6, 0.42, 9.2, 0x6a4a2a); for (const [dx, dz] of [[-0.5, -0.22], [0.5, -0.22], [-0.5, 0.22], [0.5, 0.22]]) box(S, 0.05, 0.4, 0.05, -8.6 + dx, 0.2, 9.2 + dz, 0x222222);
    cyl(S, 0.04, 0.12, -8.9, 0.52, 9.2, 0xc0281e); cyl(S, 0.04, 0.12, -8.75, 0.52, 9.3, 0x2a6ad8);
    // arkádový automat
    box(S, 0.8, 1.8, 0.7, -5.2, 0.9, 11.5, 0x1a1030); box(S, 0.82, 0.12, 0.5, -5.2, 1.05, 11.2, 0x2a1a4a);
    const arc = canvasPlane(0.62, 0.48, 128, 100, (g, w, h) => { g.fillStyle = '#05010a'; g.fillRect(0, 0, w, h); g.fillStyle = '#3affea'; g.font = 'bold 18px Arial'; g.textAlign = 'center'; g.fillText('SIDEWAYS', w / 2, 30); g.fillStyle = '#b04aff'; g.fillRect(20, 50, 88, 6); g.fillStyle = '#ff3a8a'; g.fillRect(50, 68, 28, 18); }, -5.2, 1.45, 11.14, Math.PI, true);
    anim.push((dt, t) => { arc.material.color.setScalar(0.85 + Math.sin(t * 5) * 0.15); });
    box(N, 0.82, 0.12, 0.05, -5.2, 1.82, 11.14, NK);
    // sudy, palety, kužely (pravý přední roh)
    for (const [x, z, c] of [[10.6, 10.6, 0x2a6ad8], [9.7, 10.9, 0xc0281e], [10.8, 9.6, 0x2a6ad8], [9.9, 9.9, 0xe0701a]]) { cyl(S, 0.36, 1.0, x, 0.5, z, c, 0, 0, 14); cyl(S, 0.37, 0.05, x, 0.3, z, 0x1a1a1a, 0, 0, 14); cyl(S, 0.37, 0.05, x, 0.72, z, 0x1a1a1a, 0, 0, 14); }
    for (let i = 0; i < 3; i++) { box(S, 1.2, 0.14, 1.0, 6.8, 0.07 + i * 0.15, 11.2, 0x8a6a3a); }
    box(S, 0.7, 0.5, 0.6, 6.6, 0.7, 11.2, 0x8a6a40); box(S, 0.5, 0.4, 0.45, 7.1, 0.65, 11.15, 0x7a5a30); box(S, 0.45, 0.3, 0.4, 6.7, 1.1, 11.2, 0x9a7a4a);
    for (const [x, z] of [[4.2, 11.2], [3.4, 11.4], [2.6, 11.2]]) { S.add(unit('cone', () => new THREE.ConeGeometry(0.22, 0.65, 12).toNonIndexed()), U.compose(x, 0.33, z, 0, 0, 0, 1, 1, 1), 0xff6a10); box(S, 0.42, 0.04, 0.42, x, 0.02, z, 0x1a1a1a); }
    // volné pneumatiky u přední stěny
    for (let i = 0; i < 3; i++) tire(1.0 - i * 0.05, 0.16 + i * 0.29, 11.3);
    tire(-0.4, 0.42, 11.55, 0, 0.2);

    // ---------- plakáty ----------
    const poster = (x, y, z, ry, a, b, c1, c2) => canvasPlane(1.6, 2.2, 256, 352, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(w * 0.5, h * 0.58, 30 + i * 18, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'italic 900 44px Arial'; g.fillText(a, w / 2, 70); g.font = 'bold 22px Arial'; g.fillText(b, w / 2, h - 30);
    }, x, y, z, ry);
    poster(-7.6, 3.1, -R + 0.05, 0, 'KING', 'OF THE SMOKE', '#6a1ab0', '#1a0a3a');
    poster(5.0, 3.0, -R + 0.05, 0, 'SIDE', 'WAYS ONLY', '#0a8a8a', '#062a3a');
    poster(-R + 0.05, 3.4, 2.4, Math.PI / 2, 'NO GRIP', 'NO FUN', '#c0281e', '#3a0a0a');
    poster(R - 0.05, 3.4, 5.8, -Math.PI / 2, 'ANGLE', 'IS EVERYTHING', '#e0701a', '#3a1a0a');

    const solid = S.build(U.vcMat); sc.add(solid);
    const neon = N.build(new THREE.MeshBasicMaterial({ vertexColors: true })); neon.castShadow = false; neon.receiveShadow = false; sc.add(neon);
    // barevné světlo od neonů
    const l1 = new THREE.PointLight(NK, 0.6, 9); l1.position.set(-9, 2.2, 9); sc.add(l1);
    // zářivky pod stropem rozsvítí celou dílnu (bez stínů, ty dělá jen hlavní reflektor)
    for (const [x, z] of [[-6, -6], [6, -6], [-6, 6], [6, 6]]) { const l = new THREE.PointLight(0xe8e0ff, 0.35, 16); l.position.set(x, HH - 1, z); sc.add(l); }
    return { anim, tv, t: 0 };
  },
  drawTv(lines, ctx) {
    const tvm = ctx && ctx.tv; if (!tvm) return;
    const cv = tvm.userData.cv, g = cv.getContext('2d'), w = cv.width, h = cv.height;
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1a0a2a'); gr.addColorStop(1, '#06020c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    Ic.draw(g, 'wind', 22, 20, 36, '#c070ff', 2.4); g.fillStyle = '#c070ff'; g.font = 'bold 34px Arial'; g.textAlign = 'left'; g.fillText('DRIFT TV', 68, 50);
    g.font = 'bold 30px Arial'; lines.forEach((l, i) => { g.fillStyle = i === 0 ? '#3affea' : '#f0e8ff'; g.fillText(l, 22, 104 + i * 46); });
    g.fillStyle = 'rgba(255,255,255,.04)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 2);
    tvm.userData.tex.needsUpdate = true;
  },
  update(dt, ctx) { if (!ctx) return; ctx.t += dt; for (const f of ctx.anim) f(dt, ctx.t); },
};
