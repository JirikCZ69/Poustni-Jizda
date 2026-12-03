// skins.js – polepy (skiny) z autosalonu: kreslí se do textury z barvy laku, platí na každé auto a ve všech módech
const SKINS = [
  { id: 'none', n: 'Tovární lak', d: 'Čistý lak bez polepu.', price: 0 },
  { id: 'carbon', n: 'Karbon', d: 'Tmavá karbonová vlákna s lesklými pruhy v barvě laku.', price: 1200 },
  { id: 'stripes', n: 'Závodní pruhy', d: 'Dva bílé pruhy přes celé auto.', price: 900 },
  { id: 'camo', n: 'Pouštní maskáč', d: 'Skvrny písku a hlíny – v poušti tě nikdo neuvidí.', price: 1500 },
  { id: 'urban', n: 'Digitální maskáč', d: 'Šedé pixely jako od armády.', price: 1800 },
  { id: 'checker', n: 'Šachovnice', d: 'Černobílé čtverce – cílová vlajka na kolech.', price: 2000 },
  { id: 'flames', n: 'Plameny', d: 'Klasické hot-rod plameny zespodu.', price: 2500 },
  { id: 'rust', n: 'Patina', d: 'Prorezlý lak – vypadá jak z vrakoviště, a to je ten styl.', price: 600 },
  { id: 'zebra', n: 'Zebra', d: 'Černobílé pruhy jako zebra.', price: 2200 },
  { id: 'tiger', n: 'Tygr', d: 'Oranžové tělo s černými tygřími pruhy.', price: 2800, req: [['rstage', 3]] },
  { id: 'dots', n: 'Puntíky', d: 'Bílé puntíky – nejmíň nebezpečné auto v poušti.', price: 700 },
  { id: 'livery', n: 'Závodní livrej', d: 'Velké startovní číslo, pruh a nálepky.', price: 3200, req: [['dbeat', 2]] },
  { id: 'neon', n: 'Neonová mřížka', d: 'Tmavý lak se svítící mřížkou v barvě laku.', price: 4500, req: [['km', 5]] },
  { id: 'galaxy', n: 'Galaxie', d: 'Hvězdy a mlhoviny – auto z vesmíru.', price: 6000, req: [['km', 12]] },
  { id: 'gold', n: 'Zlatý chrom', d: 'Celé auto ze zlata. Proč ne.', price: 12000, req: [['rstage', 10], ['dbeat', 5]] },
];

Object.assign(Dealer, {
  skinDef(id) { return SKINS.find(s => s.id === id) || SKINS[0]; },
  skinSel() { const s = this.sv(); s.skins = s.skins || ['none']; return s.skins.includes(s.skin) ? s.skin : 'none'; },
  skinOpen(k) { return (k.req || []).every(([r, v]) => DEALER_REQ[r].have() >= v); },
  buySkin(id) {
    const k = this.skinDef(id), s = this.sv(), w = this.wallets();
    s.skins = s.skins || ['none'];
    if (s.skins.includes(id) || !this.skinOpen(k) || w.rally + w.drag < k.price) return false;
    const fromR = Math.min(w.rally, k.price);
    Rally.sv.money -= fromR; Drag.sv.money -= k.price - fromR; Rally.store(); Drag.store();
    s.skins.push(id); s.skin = id; this.store();
    return true;
  },
  // textura polepu (256×256, opakuje se) z barvy laku
  skinTex(id, paint) {
    this._skc = this._skc || new Map();
    const key = id + ':' + paint;
    if (this._skc.has(key)) return this._skc.get(key);
    const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'), base = '#' + new THREE.Color(paint).getHexString();
    const R = U.rng(id.length * 7919 + 13), rr = (a, b) => a + R() * (b - a);
    const fill = (c) => { g.fillStyle = c; g.fillRect(0, 0, S, S); };
    const blob = (c, n, r0, r1) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const x = rr(0, S), y = rr(0, S), r = rr(r0, r1); for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); g.ellipse(x + ox, y + oy, r, r * rr(0.5, 1), rr(0, 3), 0, 7); g.fill(); } } };
    switch (id) {
      case 'carbon': {
        fill('#1a1b1e');
        for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 8) { g.fillStyle = ((x + y) / 8) % 2 ? '#26282c' : '#141518'; g.fillRect(x, y, 8, 4); g.fillStyle = ((x + y) / 8) % 2 ? '#141518' : '#2c2e33'; g.fillRect(x, y + 4, 8, 4); }
        g.fillStyle = base; g.globalAlpha = 0.85; g.fillRect(0, 108, S, 14); g.fillRect(0, 134, S, 5); g.globalAlpha = 1; break;
      }
      case 'stripes': fill(base); g.fillStyle = '#f4f2ea'; g.fillRect(96, 0, 26, S); g.fillRect(134, 0, 26, S); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(122, 0, 12, S); break;
      case 'camo': fill('#c8a878'); blob('#9a7a4a', 14, 18, 40); blob('#6a5434', 12, 14, 30); blob(base, 8, 10, 24); break;
      case 'urban': {
        fill('#8a8c8e'); const cols = ['#5a5c60', '#b0b2b4', '#3a3c40', base];
        for (let i = 0; i < 260; i++) { g.fillStyle = cols[i % cols.length]; const x = Math.floor(rr(0, 32)) * 8, y = Math.floor(rr(0, 32)) * 8; g.fillRect(x, y, 8 * Math.ceil(rr(1, 3)), 8 * Math.ceil(rr(1, 2))); }
        break;
      }
      case 'checker': fill(base); for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#f4f4f0'; g.fillRect(x * 32, 64 + y * 32, 32, 32); } break;
      case 'flames': {
        fill(base);
        const gr = g.createLinearGradient(0, S, 0, 60); gr.addColorStop(0, '#ffe14a'); gr.addColorStop(0.45, '#ff8a1a'); gr.addColorStop(1, '#c8201a');
        g.fillStyle = gr; g.beginPath(); g.moveTo(0, S);
        for (let x = 0; x <= S; x += 32) { const top = rr(50, 140); g.quadraticCurveTo(x + 8, top + 40, x + 14, top); g.quadraticCurveTo(x + 22, top + 60, x + 32, S - rr(40, 80)); }
        g.lineTo(S, S); g.closePath(); g.fill(); g.strokeStyle = '#ffe14a'; g.lineWidth = 3; g.stroke(); break;
      }
      case 'rust': fill(base); blob('#7a3a18', 18, 6, 22); blob('#a85a2a', 14, 4, 12); blob('#4a2a14', 10, 2, 7); g.fillStyle = 'rgba(255,240,220,.08)'; for (let i = 0; i < 400; i++) g.fillRect(rr(0, S), rr(0, S), 2, 2); break;
      case 'zebra': case 'tiger': {
        fill(id === 'tiger' ? '#e8821a' : '#f2f0ea'); g.fillStyle = '#111';
        for (let i = 0; i < 9; i++) { const y0 = i * 30 + rr(-6, 6); g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= S; x += 16) g.lineTo(x, y0 + Math.sin(x / 30 + i) * 10 + rr(-3, 3)); for (let x = S; x >= 0; x -= 16) g.lineTo(x, y0 + 12 + Math.sin(x / 26 + i) * 8 * (id === 'tiger' ? rr(0.3, 1) : 1)); g.fill(); }
        break;
      }
      case 'dots': fill(base); g.fillStyle = '#f6f4ee'; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(x * 32 + 16 + (y % 2) * 16, y * 32 + 16, 8, 0, 7); g.fill(); } break;
      case 'livery': {
        fill(base); g.fillStyle = '#f4f2ea'; g.fillRect(0, 150, S, 30); g.fillStyle = '#111'; g.fillRect(0, 180, S, 8);
        g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(128, 80, 50, 0, 7); g.fill(); g.fillStyle = '#111'; g.font = 'bold 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('69', 128, 84);
        g.fillStyle = '#ffd21a'; g.fillRect(16, 210, 70, 22); g.fillStyle = '#2a6ad0'; g.fillRect(170, 210, 70, 22); break;
      }
      case 'neon': {
        fill('#0c0e14'); g.strokeStyle = base; g.lineWidth = 3; g.shadowColor = base; g.shadowBlur = 12;
        for (let i = 0; i <= S; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke(); }
        g.shadowBlur = 0; break;
      }
      case 'galaxy': {
        const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, '#120a2a'); gr.addColorStop(1, '#2a0a3a'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
        g.globalAlpha = 0.35; blob('#6a2ac0', 6, 30, 60); blob('#c02a8a', 5, 20, 45); blob(base, 4, 18, 36); g.globalAlpha = 1;
        g.fillStyle = '#fff'; for (let i = 0; i < 180; i++) { const r = rr(0.4, 1.6); g.globalAlpha = rr(0.4, 1); g.beginPath(); g.arc(rr(0, S), rr(0, S), r, 0, 7); g.fill(); } g.globalAlpha = 1; break;
      }
      case 'gold': {
        const gr = g.createLinearGradient(0, 0, 0, S); [['0', '#fff0a0'], ['.25', '#d8a830'], ['.5', '#8a6010'], ['.75', '#e8c050'], ['1', '#fff0a0']].forEach(([o, c]) => gr.addColorStop(+o, c));
        g.fillStyle = gr; g.fillRect(0, 0, S, S); break;
      }
      default: fill(base);
    }
    const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 4;
    this._skc.set(key, tex);
    return tex;
  },
  // nasadí polep na lak auta (volá CarModel.build a změna barvy laku)
  skinApply(parts, skin, paint) {
    const P = parts.paintMat; parts.skin = skin;
    if (!skin || skin === 'none') { P.map = null; P.color.setHex(paint); }
    else { this.skinUv(parts); P.map = this.skinTex(skin, paint); P.color.setHex(0xffffff); }
    P.needsUpdate = true;
  },
  // polep se nanáší podle polohy na autě (ne zvlášť na každý díl) → překrývající se plechy ukážou stejný kus
  // textury a nic neproblikává; zároveň vzor plynule navazuje přes víc dílů
  skinUv(parts) {
    if (parts._skUv) return; parts._skUv = true;
    const P = parts.paintMat, root = parts.root, inv = new THREE.Matrix4(), M = new THREE.Matrix4(), nm = new THREE.Matrix3();
    root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    const v = new THREE.Vector3(), n = new THREE.Vector3(), SC = 0.55;
    root.traverse(o => {
      if (!o.isMesh || o.material !== P || !o.geometry || !o.geometry.attributes.position || !o.geometry.attributes.normal) return;
      const g = o.geometry = o.geometry.clone(), pos = g.attributes.position, nor = g.attributes.normal;
      M.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(M);
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(M); n.fromBufferAttribute(nor, i).applyMatrix3(nm);
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        const [a, b] = ax >= ay && ax >= az ? [v.z, v.y] : ay >= az ? [v.x, v.z] : [v.x, v.y];
        uv[i * 2] = a * SC; uv[i * 2 + 1] = b * SC;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    });
  },
  renderSkins() {
    const s = this.sv(), w = this.wallets(), cur = this.skinSel();
    s.skins = s.skins || ['none'];
    let l = '<h3>' + Ic('palette') + ' Polepy (na každé auto, ve všech módech)</h3>';
    for (const k of SKINS) {
      const own = s.skins.includes(k.id), on = cur === k.id, open = this.skinOpen(k), view = this.prevSkin === k.id;
      const reqs = (k.req || []).map(([r, v]) => { const Q = DEALER_REQ[r], hv = Q.have(), ok = hv >= v; return `<i style="color:${ok ? '#8fd36b' : '#ffb08a'}">${ok ? Ic('check') : Ic('x')} ${Q.n(v)}${ok ? '' : ` (máš ${Q.fmt(hv)})`}</i>`; }).join('');
      const btn = on ? '<span class="gOk">' + Ic('check') + ' nasazeno</span>' : own ? `<button data-ksel="${k.id}">Nasadit</button>`
        : !open ? '<span class="gLock">' + Ic('lock') + ' zamčeno</span>' : `<button data-kbuy="${k.id}" ${w.rally + w.drag < k.price ? 'disabled' : ''}>Koupit ${k.price.toLocaleString('cs-CZ')} Kč</button>`;
      l += `<div class="gItem dlCar${on ? ' eq' : ''}${!open && !own ? ' lock' : ''}${view ? ' view' : ''}" data-kview="${k.id}"><div><b>${k.n}</b><span>${k.d}</span>${own ? '' : reqs}</div>${btn}</div>`;
    }
    return l;
  },
});
