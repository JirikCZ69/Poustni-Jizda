// avatar.js – vzhled postavy (co vidí kámoši): pleť, vlasy, vousy, oblečení, pokrývka hlavy, obličej, záda.
// Vzácnější kousky se odemykají hodnostmi kariéry. Uloženo v pj_look (synchronizuje se k účtu).
const AV_SKIN = [['světlá', 0xf1c9a5], ['béžová', 0xe0ac7e], ['opálená', 0xc68a5e], ['hnědá', 0x9a6440], ['tmavá', 0x6a4028]];
const AV_COL = [
  ['písková', 0xc8a878], ['červená', 0xb8322a], ['modrá', 0x2a5ab0], ['zelená', 0x3a7a3a], ['olivová', 0x5a6040], ['černá', 0x2a2a2c], ['bílá', 0xeeeae2],
  ['oranžová', 0xe0701e], ['růžová', 0xd0608a], ['fialová', 0x6a3a9a], ['tyrkysová', 0x2a9a9a], ['hnědá', 0x6b4a2a], ['šedá', 0x7a7c80], ['džínová', 0x3a5070],
  ['neonová', 0x7aff2a, 15], ['krvavá', 0x7a0a14, 18], ['zlatá', 0xffc830, 30],
];
const AV_HAIRC = [['černé', 0x1c1612], ['tmavě hnědé', 0x3a2414], ['hnědé', 0x6a4426], ['zrzavé', 0xa8481c], ['blond', 0xd8b060], ['šedivé', 0x9a9a96], ['bílé', 0xe8e6e0], ['modré', 0x2a6ad0, 6], ['růžové', 0xe060a0, 9], ['zelené', 0x40c040, 12],
  ['kaštanové', 0x5a2a18], ['platinové', 0xf0e6c0], ['popelavé', 0x8a7a68], ['tyrkysové', 0x20c0c0, 8], ['fialové', 0x8a3ad0, 10], ['ohnivé', 0xff5a10, 14]];
const AV_TOP = { tricko: ['Tričko', 1], mikina: ['Mikina s kapucí', 1], vesta: ['Vesta s kapsami', 1], bunda: ['Kožená bunda', 2], kosile: ['Kostkovaná košile', 3], kabat: ['Pouštní kabát', 6], pancir: ['Taktická vesta', 10] };
const AV_HAIR = { none: ['Holá hlava', 1], kratke: ['Krátké', 1], jezek: ['Ježek', 1], pesinka: ['S pěšinkou', 1], ofina: ['Ofina do oka', 1], dlouhe: ['Dlouhé', 1], mullet: ['Mullet', 2], culik: ['Culík', 2], drdol: ['Drdol', 2], copanky: ['Copánky', 3], ciro: ['Čírko', 4], afro: ['Afro', 5], dredy: ['Dredy', 6] };
const AV_BEARD = { none: ['Nic', 1], strniste: ['Strniště', 1], knir: ['Knír', 1], bradka: ['Kozí bradka', 2], plnovous: ['Plnovous', 3] };
const AV_HAT = { none: ['Nic', 1], klobouk: ['Kovbojský klobouk', 1], ksiltovka: ['Kšiltovka', 1], kulich: ['Kulich', 1], satek: ['Šátek', 2], turban: ['Turban', 3], sombrero: ['Sombrero', 4], helma: ['Motorkářská helma', 5], pilot: ['Letecká čepice', 8], viking: ['Vikingská helma', 12], koruna: ['Koruna', 20], svatozar: ['Svatozář', 30] };
const AV_FACE = { none: ['Nic', 1], bryle: ['Pilotky', 1], kulate: ['Kulaté brýle', 1], paska: ['Páska přes oko', 2], satek: ['Šátek přes pusu', 2], lyzarske: ['Lyžařské brýle', 4], maska: ['Plynová maska', 9], lebka: ['Maska lebky', 16] };
const AV_BACK = { none: ['Nic', 1], batoh: ['Batoh se spacákem', 1], kanystr: ['Kanystr na zádech', 2], kytara: ['Kytara', 7], plast: ['Plášť', 13], kridla: ['Křídla', 22], raketa: ['Raketový batoh', 25] };
const AV_DEF = { skin: 2, hair: 'kratke', hairCol: 1, beard: 'none', shirt: 0, pants: 13, hatCol: 11, top: 'tricko', hat: 'klobouk', face: 'none', back: 'none' };
const AV_COLKEYS = { skin: AV_SKIN, hairCol: AV_HAIRC, shirt: AV_COL, pants: AV_COL, hatCol: AV_COL };
const AV_OPTKEYS = { hair: AV_HAIR, beard: AV_BEARD, top: AV_TOP, hat: AV_HAT, face: AV_FACE, back: AV_BACK };

const Avatar = {
  look() {
    if (!this._lk) {
      let raw = null; try { raw = localStorage.getItem('pj_look'); } catch (e) { /* nic */ }
      // nový hráč (nový účet / host bez účtu): náhodný vzhled jen z kousků pro hodnost 1, uložit hned (stejný i příště).
      // Zápis mimo U.store.set → neoznačí postup jako novější než na serveru (uložený vzhled z účtu ho po přihlášení přepíše)
      if (raw === null) { this._lk = this.randomLook(1); this.isNew = true; try { localStorage.setItem('pj_look', JSON.stringify(this._lk)); } catch (e) { /* nic */ } }
      else this._lk = this.clean(U.store.get('pj_look', {}));
    }
    return this._lk;
  },
  // náhodný vzhled z kousků odemčených pro danou hodnost
  randomLook(r) {
    const pick = (arr) => { const ok = arr.map((x, i) => i).filter(i => r >= (arr[i][2] || 1)); return ok[Math.floor(Math.random() * ok.length)]; };
    const pk = (tbl) => { const ok = Object.keys(tbl).filter(k => r >= tbl[k][1]); return ok[Math.floor(Math.random() * ok.length)]; };
    const l = {};
    for (const [k, arr] of Object.entries(AV_COLKEYS)) l[k] = pick(arr);
    for (const [k, tbl] of Object.entries(AV_OPTKEYS)) l[k] = pk(tbl);
    return this.clean(l);
  },
  save() { U.store.set('pj_look', this._lk); this.applyHands(); },
  // ochrana proti nesmyslům ze sítě / starým uloženým datům
  clean(l) {
    l = Object.assign({}, AV_DEF, l && typeof l === 'object' ? l : {});
    if (l.face === 'knir') { l.face = 'none'; l.beard = 'knir'; }    // starší uložení: knír byl v obličeji
    const o = {};
    for (const [k, arr] of Object.entries(AV_COLKEYS)) o[k] = Number.isInteger(l[k]) && l[k] >= 0 && l[k] < arr.length ? l[k] : AV_DEF[k];
    for (const [k, tbl] of Object.entries(AV_OPTKEYS)) o[k] = typeof l[k] === 'string' && tbl[l[k]] ? l[k] : AV_DEF[k];
    return o;
  },
  // ruce v první osobě v barvě oblečení
  applyHands() {
    const l = this.clean(this.look()); if (!Hands.mats) return;
    Hands.mats.skin.color.setHex(AV_SKIN[l.skin][1]);
    Hands.mats.sleeve.color.setHex(l.top === 'tricko' || l.top === 'vesta' ? AV_SKIN[l.skin][1] : l.top === 'bunda' ? 0x2a2420 : AV_COL[l.shirt][1]);
  },

  // ---------- 3D postava (přední strana = +z, chodidla v 0) ----------
  build(look) {
    const l = this.clean(look), g = new THREE.Group();
    const M = (c) => U.mat(c), shade = (c, k) => { const x = new THREE.Color(c); x.multiplyScalar(k); return x.getHex(); };
    const shiny = (c, sh, sp) => new THREE.MeshPhongMaterial({ color: c, shininess: sh || 90, specular: sp || 0x888888 });
    const SK = AV_SKIN[l.skin][1], CL = AV_COL[l.shirt][1], HC = AV_COL[l.hatCol][1], HR = AV_HAIRC[l.hairCol][1];
    const skin = M(SK), skinD = M(shade(SK, 0.85)), cloth = M(CL), clothD = M(shade(CL, 0.72)), pants = M(AV_COL[l.pants][1]), pantsD = M(shade(AV_COL[l.pants][1], 0.78));
    const hc = M(HC), hcD = M(shade(HC, 0.7)), hair = M(HR), dark = M(0x1c1c1e), metal = shiny(0xb0b4b8, 60, 0xaaaaaa), gold = shiny(0xffc830, 80, 0xffeeaa);
    const leather = M(0x5a3a22), boot = M(0x4a301c), white = M(0xf4f0e8);
    const box = (w, h, d, x, y, z, m, par, rx, ry, rz) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, rz || 0); o.castShadow = true; (par || g).add(o); return o; };
    const cyl = (r1, r2, h, x, y, z, m, par, rx, rz, seg, open) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg || 14, 1, !!open), m); o.position.set(x, y, z); o.rotation.set(rx || 0, 0, rz || 0); o.castShadow = true; (par || g).add(o); return o; };
    const sph = (r, x, y, z, m, par, sy, ts, tl) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10, 0, Math.PI * 2, ts || 0, tl || Math.PI), m); o.position.set(x, y, z); o.scale.y = sy || 1; o.castShadow = true; (par || g).add(o); return o; };
    const tor = (r, t, x, y, z, m, par, rx, arc) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 20, arc || Math.PI * 2), m); o.position.set(x, y, z); o.rotation.x = rx || 0; o.castShadow = true; (par || g).add(o); return o; };
    const T = l.top, longSleeve = T !== 'tricko' && T !== 'vesta', sleeve = T === 'bunda' ? M(0x2a2420) : cloth;
    const legs = [], arms = [], hands = [];
    // ----- nohy: stehno, holeň, bota -----
    for (const sd of [-1, 1]) {
      const lp = new THREE.Group(); lp.position.set(sd * 0.11, 0.92, 0); g.add(lp);
      box(0.17, 0.46, 0.19, 0, -0.23, 0, pants, lp);
      box(0.155, 0.38, 0.17, 0, -0.62, 0, pants, lp);
      box(0.16, 0.05, 0.18, 0, -0.44, 0.005, pantsD, lp);                       // koleno / šev
      box(0.06, 0.1, 0.01, sd * 0.05, -0.12, -0.096, pantsD, lp);               // zadní kapsa
      box(0.17, 0.12, 0.2, 0, -0.84, 0.01, boot, lp);                            // kotník boty
      box(0.17, 0.08, 0.1, 0, -0.875, 0.13, boot, lp);                           // špička
      box(0.18, 0.03, 0.3, 0, -0.905, 0.04, dark, lp);                           // podrážka
      legs.push(lp);
    }
    // ----- trup: pánev, břicho, hrudník, ramena, krk -----
    const body = new THREE.Group(); g.add(body);
    box(0.4, 0.16, 0.22, 0, 0.95, 0, pants, body);
    box(0.38, 0.24, 0.21, 0, 1.13, 0, cloth, body);
    box(0.46, 0.3, 0.25, 0, 1.36, 0, cloth, body);
    for (const sd of [-1, 1]) box(0.12, 0.1, 0.22, sd * 0.25, 1.47, 0, sleeve, body);
    cyl(0.055, 0.06, 0.1, 0, 1.54, 0, skin, body);
    box(0.41, 0.05, 0.225, 0, 1.02, 0, leather, body);                           // opasek
    box(0.07, 0.045, 0.02, 0, 1.02, 0.118, gold, body);                          // přezka
    // ----- ruce: rameno → loket → ruka (palec), držák pro věc v ruce -----
    for (const sd of [-1, 1]) {
      const ap = new THREE.Group(); ap.position.set(sd * 0.3, 1.47, 0); body.add(ap);
      if (longSleeve) { box(0.12, 0.31, 0.13, 0, -0.15, 0, sleeve, ap); box(0.11, 0.27, 0.12, 0, -0.44, 0, sleeve, ap); box(0.115, 0.04, 0.125, 0, -0.56, 0, T === 'bunda' ? dark : clothD, ap); }
      else { box(0.13, 0.15, 0.14, 0, -0.07, 0, T === 'vesta' ? M(0xd8d0bc) : cloth, ap); box(0.105, 0.16, 0.115, 0, -0.22, 0, skin, ap); box(0.1, 0.28, 0.11, 0, -0.44, 0, skin, ap); }
      const hd = new THREE.Group(); hd.position.set(0, -0.62, 0); ap.add(hd);
      box(0.095, 0.11, 0.1, 0, 0, 0, skin, hd); box(0.03, 0.06, 0.035, -sd * 0.05, 0.01, 0.03, skinD, hd);
      arms.push(ap); hands.push(hd);
    }
    // ----- vrchní díl -----
    if (T === 'tricko') { box(0.2, 0.03, 0.02, 0, 1.49, 0.12, clothD, body); box(0.14, 0.1, 0.01, 0, 1.36, 0.128, M(CL === 0xeeeae2 ? 0x2a2a2c : 0xf0ece0), body); box(0.08, 0.04, 0.012, 0, 1.36, 0.13, M(0xd04020), body); }
    if (T === 'mikina') {
      box(0.39, 0.12, 0.012, 0, 1.12, 0.112, clothD, body);                       // klokaní kapsa
      box(0.32, 0.12, 0.08, 0, 1.5, -0.13, clothD, body); box(0.28, 0.2, 0.06, 0, 1.42, -0.15, cloth, body);   // kapuce na zádech
      for (const sx of [-0.05, 0.05]) box(0.012, 0.14, 0.012, sx, 1.4, 0.13, white, body);                    // tkaničky
    }
    if (T === 'vesta') {
      const v = M(shade(CL, 0.9)); box(0.39, 0.2, 0.23, 0, 1.13, 0, M(0xd8d0bc), body); box(0.47, 0.31, 0.26, 0, 1.36, 0, M(0xd8d0bc), body);
      for (const sd of [-1, 1]) { box(0.17, 0.52, 0.03, sd * 0.13, 1.24, 0.12, v, body); box(0.12, 0.1, 0.02, sd * 0.13, 1.33, 0.14, clothD, body); box(0.12, 0.1, 0.02, sd * 0.13, 1.14, 0.14, clothD, body); box(0.12, 0.025, 0.025, sd * 0.13, 1.385, 0.145, clothD, body); }
      box(0.47, 0.52, 0.03, 0, 1.24, -0.125, v, body);
    }
    if (T === 'bunda') {
      const j = M(0x2a2420), jd = M(0x1a1612);
      box(0.395, 0.25, 0.22, 0, 1.13, 0, j, body); box(0.47, 0.31, 0.26, 0, 1.36, 0, j, body);
      box(0.18, 0.08, 0.02, 0, 1.47, 0.125, cloth, body);                         // tričko ve výstřihu
      box(0.012, 0.42, 0.012, 0.02, 1.24, 0.133, metal, body);                     // zip
      for (const sd of [-1, 1]) { box(0.1, 0.14, 0.03, sd * 0.1, 1.48, 0.12, j, body, 0, 0, sd * 0.35); box(0.09, 0.012, 0.01, sd * 0.12, 1.12, 0.12, jd, body); }   // klopy, kapsy
      box(0.4, 0.06, 0.23, 0, 1.0, 0, jd, body);
    }
    if (T === 'kosile') {
      const st = M(shade(CL, 0.55)), lt = M(0xf2eee4);
      for (let i = 0; i < 4; i++) for (const z of [0.127, -0.127]) box(0.465, 0.025, 0.004, 0, 1.06 + i * 0.12, z, st, body);
      for (let i = 0; i < 4; i++) for (const z of [0.127, -0.127]) box(0.025, 0.54, 0.004, -0.165 + i * 0.11, 1.24, z, st, body);
      for (const sd of [-1, 1]) box(0.09, 0.06, 0.02, sd * 0.05, 1.49, 0.12, lt, body, 0, 0, sd * 0.5);
      for (let i = 0; i < 4; i++) box(0.018, 0.018, 0.01, 0, 1.08 + i * 0.12, 0.132, lt, body);
    }
    if (T === 'kabat') {
      const k = cloth, kd = clothD; box(0.18, 0.2, 0.02, 0, 1.4, 0.125, M(0xd8d0bc), body);
      for (const sd of [-1, 1]) {
        box(0.2, 0.56, 0.27, sd * 0.14, 1.23, 0, k, body);                        // přední díly
        box(0.13, 0.22, 0.03, sd * 0.11, 1.44, 0.14, kd, body, 0, 0, sd * 0.25);  // klopy
        box(0.2, 0.62, 0.04, sd * 0.12, 0.66, 0.11, k, body);                     // šosy vpředu (k kolenům)
        box(0.2, 0.62, 0.04, sd * 0.12, 0.66, -0.11, k, body);
        box(0.04, 0.62, 0.2, sd * 0.22, 0.66, 0, kd, body);
      }
      box(0.5, 0.09, 0.29, 0, 1.52, -0.02, kd, body);                              // límec
      for (let i = 0; i < 3; i++) box(0.022, 0.022, 0.01, 0.04, 1.08 + i * 0.12, 0.142, dark, body);
    }
    if (T === 'pancir') {
      const p = M(0x4a5040), pd = M(0x353a2e);
      box(0.48, 0.4, 0.3, 0, 1.28, 0, p, body);
      for (const sd of [-1, 1]) { box(0.16, 0.06, 0.22, sd * 0.28, 1.5, 0, p, body); box(0.12, 0.13, 0.08, sd * 0.13, 1.13, 0.16, pd, body); box(0.04, 0.03, 0.08, sd * 0.13, 1.19, 0.2, M(0x2a2e24), body); }
      box(0.1, 0.13, 0.08, 0, 1.13, 0.16, pd, body);
      box(0.3, 0.12, 0.02, 0, 1.38, 0.152, pd, body); box(0.12, 0.05, 0.005, -0.06, 1.4, 0.164, M(0xc8b048), body);   // jmenovka
      box(0.44, 0.34, 0.02, 0, 1.28, -0.16, pd, body);
    }
    // ----- hlava -----
    const head = new THREE.Group(); head.position.set(0, 1.7, 0); body.add(head);
    box(0.25, 0.24, 0.25, 0, 0.015, 0, skin, head);
    box(0.215, 0.07, 0.22, 0, -0.125, 0.008, skin, head);                       // čelist
    box(0.04, 0.06, 0.04, 0, -0.03, 0.14, skinD, head);                         // nos
    for (const sd of [-1, 1]) {
      box(0.025, 0.06, 0.05, sd * 0.135, 0, -0.005, skinD, head);                // uši
      box(0.05, 0.03, 0.01, sd * 0.055, 0.02, 0.126, white, head);               // bělmo
      box(0.022, 0.026, 0.01, sd * 0.052, 0.02, 0.131, M(0x2a1c10), head);       // zornice
      box(0.06, 0.016, 0.012, sd * 0.055, 0.058, 0.128, hair, head, 0, 0, -sd * 0.12);   // obočí
    }
    box(0.07, 0.016, 0.01, 0, -0.095, 0.126, M(shade(SK, 0.62)), head);         // pusa
    // vlasy – hranaté jako hlava; pod pokrývkou hlavy jen to, co kouká (dlouhé, culík, copánky…)
    const H = l.hat, covered = H !== 'none' && H !== 'svatozar' && H !== 'koruna', HS = l.hair, hD = M(shade(HR, 0.78)), hL = M(shade(HR, 1.18));
    const hb = (w, h, d, x, y, z, m, rx, ry, rz) => box(w, h, d, x, y, z, m || hair, head, rx, ry, rz);
    const top = (t) => { if (!covered) hb(0.27, t, 0.27, 0, 0.135 + t / 2, -0.002); };
    const back = (y0, y1) => hb(0.27, y1 - y0, 0.026, 0, (y0 + y1) / 2, -0.138);
    const sides = (y0, y1, d) => { for (const sd of [-1, 1]) hb(0.022, y1 - y0, d || 0.2, sd * 0.136, (y0 + y1) / 2, -0.03); };
    const fringe = (h, tilt) => { if (!covered) hb(0.27, h, 0.026, 0, 0.135 - h / 2 + 0.01, 0.128, hair, 0, 0, tilt || 0); };
    if (HS === 'kratke') { top(0.035); back(0.03, 0.15); sides(0.06, 0.15, 0.17); fringe(0.03); }
    if (HS === 'jezek') { top(0.03); back(0.04, 0.15); sides(0.07, 0.15, 0.16); if (!covered) for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * 0.08, z = (Math.floor(i / 3) - 1) * 0.08; hb(0.05, 0.07, 0.05, x, 0.19 + (i % 2) * 0.01, z, i % 2 ? hair : hL, (z > 0 ? 0.25 : -0.2), 0, -x * 3); } }
    if (HS === 'pesinka') { top(0.045); back(0.02, 0.16); sides(0.05, 0.16, 0.18); if (!covered) { hb(0.2, 0.06, 0.06, 0.04, 0.17, 0.11, hair, 0.2, 0, -0.12); hb(0.012, 0.01, 0.2, -0.07, 0.181, 0, M(shade(SK, 0.85))); } }
    if (HS === 'ofina') { top(0.04); back(-0.02, 0.16); sides(-0.02, 0.16, 0.2); if (!covered) { hb(0.2, 0.09, 0.03, 0.03, 0.1, 0.133, hair, 0, 0, -0.15); hb(0.08, 0.13, 0.03, 0.09, 0.075, 0.13, hD); } }
    if (HS === 'dlouhe') { top(0.04); back(-0.3, 0.16); sides(-0.26, 0.16, 0.2); for (const sd of [-1, 1]) hb(0.05, 0.32, 0.04, sd * 0.11, -0.12, -0.12, hD); fringe(0.035); }
    if (HS === 'mullet') { top(0.03); back(-0.3, 0.15); sides(0.06, 0.15, 0.16); hb(0.22, 0.16, 0.03, 0, -0.24, -0.15, hD); fringe(0.03); }
    if (HS === 'culik') { top(0.035); back(0.02, 0.16); sides(0.05, 0.16, 0.18); fringe(0.03); hb(0.065, 0.06, 0.06, 0, 0.08, -0.165, hcD); hb(0.07, 0.22, 0.07, 0, -0.06, -0.185, hair, 0.22); hb(0.05, 0.08, 0.05, 0, -0.19, -0.215, hD, 0.3); }
    if (HS === 'drdol') { top(0.035); back(0.03, 0.16); sides(0.05, 0.16, 0.18); if (!covered) { hb(0.12, 0.1, 0.12, 0, 0.21, -0.07); hb(0.13, 0.025, 0.13, 0, 0.17, -0.07, hcD); } }
    if (HS === 'copanky') {
      top(0.035); back(-0.05, 0.16); sides(-0.04, 0.16, 0.2); if (!covered) hb(0.012, 0.01, 0.26, 0, 0.171, 0, M(shade(SK, 0.85)));
      for (const sd of [-1, 1]) { for (let i = 0; i < 6; i++) hb(0.055 - i * 0.003, 0.055, 0.055, sd * (0.15 + i * 0.008), -0.02 - i * 0.05, 0.03 + i * 0.012, i % 2 ? hD : hair, 0, 0, sd * 0.3); hb(0.04, 0.03, 0.04, sd * 0.2, -0.33, 0.1, hcD); }
    }
    if (HS === 'dredy') { top(0.04); for (let i = 0; i < 9; i++) { const a = i / 8; hb(0.035, 0.3 + (i % 3) * 0.04, 0.035, -0.12 + a * 0.24, -0.06 - (i % 3) * 0.02 + (i % 2) * 0.007, -0.15 - (i % 2) * 0.008, i % 2 ? hair : hD); } for (const sd of [-1, 1]) for (let i = 0; i < 3; i++) hb(0.035, 0.26, 0.035, sd * (0.15 + (i % 2) * 0.008), -0.04 - (i % 2) * 0.03, -0.09 + i * 0.06, i % 2 ? hD : hair); }
    if (HS === 'ciro') { if (!covered) { hb(0.06, 0.13, 0.28, 0, 0.2, -0.005); hb(0.05, 0.05, 0.05, 0, 0.27, 0.11, hL); } back(0.06, 0.12); }
    if (HS === 'afro') { if (!covered) { hb(0.36, 0.22, 0.34, 0, 0.17, -0.025); hb(0.32, 0.05, 0.3, 0, 0.295, -0.025, hL); } for (const sd of [-1, 1]) hb(0.05, 0.2, 0.26, sd * 0.16, 0.05, -0.04); back(-0.04, 0.12); }
    if (HS === 'holy' || HS === 'none') { }
    // vousy
    const BD = l.beard, bm = hair;
    if (BD === 'strniste') { const s = new THREE.MeshLambertMaterial({ color: HR, transparent: true, opacity: 0.45 }); box(0.22, 0.08, 0.01, 0, -0.12, 0.122, s, head); for (const sd of [-1, 1]) box(0.01, 0.12, 0.12, sd * 0.11, -0.08, 0.05, s, head); }
    if (BD === 'knir') { box(0.12, 0.03, 0.025, 0, -0.068, 0.135, bm, head); for (const sd of [-1, 1]) box(0.03, 0.05, 0.02, sd * 0.07, -0.085, 0.132, bm, head, 0, 0, sd * 0.4); }
    if (BD === 'bradka') { box(0.08, 0.025, 0.02, 0, -0.068, 0.134, bm, head); box(0.06, 0.08, 0.04, 0, -0.16, 0.11, bm, head); }
    if (BD === 'plnovous') { box(0.23, 0.13, 0.07, 0, -0.13, 0.095, bm, head); box(0.12, 0.03, 0.03, 0, -0.068, 0.138, bm, head); for (const sd of [-1, 1]) box(0.025, 0.14, 0.14, sd * 0.118, -0.05, 0.03, bm, head); box(0.08, 0.02, 0.012, 0, -0.1, 0.132, M(shade(SK, 0.55)), head); }
    // ----- pokrývka hlavy (hranatá, sedí přesně na hlavu 0,25 × 0,24 × 0,25) -----
    const hx = (w, h, d, x, y, z, m, rx, ry, rz) => box(w, h, d, x, y, z, m, head, rx, ry, rz);
    if (H === 'klobouk') {
      hx(0.52, 0.024, 0.46, 0, 0.152, 0, hc);                                       // krempa
      for (const sd of [-1, 1]) hx(0.08, 0.024, 0.44, sd * 0.285, 0.172, 0, hc, 0, 0, -sd * 0.5);   // ohnuté kraje
      hx(0.52, 0.024, 0.06, 0, 0.145, 0.24, hc, -0.25);                              // předek krempy dolů
      hx(0.27, 0.15, 0.255, 0, 0.24, 0, hc);                                         // koruna
      hx(0.06, 0.03, 0.2, 0, 0.31, 0, hcD); for (const sd of [-1, 1]) hx(0.04, 0.05, 0.03, sd * 0.06, 0.29, 0.13, hcD);   // promáčknutí
      hx(0.276, 0.035, 0.261, 0, 0.183, 0, dark); hx(0.03, 0.03, 0.01, 0.09, 0.183, 0.132, gold);   // stuha se sponou
    }
    if (H === 'ksiltovka') {
      hx(0.27, 0.1, 0.27, 0, 0.175, 0, hc); hx(0.2, 0.03, 0.2, 0, 0.235, 0, hc);
      hx(0.25, 0.02, 0.15, 0, 0.135, 0.2, hcD, 0.12);                               // kšilt
      hx(0.035, 0.025, 0.035, 0, 0.26, 0, hcD); hx(0.1, 0.06, 0.008, 0, 0.18, 0.136, white);
      hx(0.08, 0.03, 0.01, 0, -0.0 + 0.155, -0.137, dark);                          // přezka vzadu
    }
    if (H === 'kulich') { hx(0.27, 0.1, 0.27, 0, 0.175, 0, hc); hx(0.2, 0.04, 0.2, 0, 0.24, 0, hc); hx(0.278, 0.055, 0.278, 0, 0.14, 0, hcD); hx(0.09, 0.09, 0.09, 0, 0.3, 0, white); for (let i = 0; i < 5; i++) hx(0.012, 0.09, 0.005, -0.1 + i * 0.05, 0.19, 0.137, hcD); }
    if (H === 'satek') {
      hx(0.272, 0.07, 0.272, 0, 0.165, 0, hc); hx(0.276, 0.03, 0.276, 0, 0.13, 0, hcD);
      hx(0.07, 0.06, 0.05, 0, 0.13, -0.16, hcD); for (const sd of [-1, 1]) hx(0.05, 0.13, 0.015, sd * 0.03, 0.06, -0.17, hc, 0.3, 0, sd * 0.3);
      for (let i = 0; i < 6; i++) hx(0.016, 0.016, 0.005, -0.1 + i * 0.04, 0.16 + (i % 2) * 0.02, 0.138, white);
    }
    if (H === 'turban') {
      hx(0.29, 0.06, 0.29, 0, 0.15, 0, hcD); hx(0.28, 0.06, 0.28, 0, 0.205, 0.0, hc, 0, 0.12); hx(0.24, 0.05, 0.24, 0, 0.255, 0, hcD, 0, -0.1); hx(0.16, 0.04, 0.16, 0, 0.295, 0, hc, 0, 0.2);
      hx(0.05, 0.06, 0.02, 0, 0.2, 0.15, M(0x30a0e0)); hx(0.07, 0.02, 0.02, 0, 0.235, 0.148, gold);
    }
    if (H === 'sombrero') {
      hx(0.84, 0.024, 0.84, 0, 0.152, 0, hc);
      for (const [x, z, w, d] of [[0, 0.41, 0.84, 0.03], [0, -0.41, 0.84, 0.03], [0.41, 0, 0.03, 0.84], [-0.41, 0, 0.03, 0.84]]) hx(w, 0.06, d, x, 0.18, z, hcD);
      hx(0.24, 0.2, 0.24, 0, 0.26, 0, hc); hx(0.18, 0.04, 0.18, 0, 0.375, 0, hc);
      [0xd02020, 0x20a040, 0xe0c020].forEach((c, i) => hx(0.245, 0.02, 0.245, 0, 0.18 + i * 0.03, 0, M(c)));
    }
    if (H === 'helma') {   // hranatá integrálka: skořepina kolem hlavy, vepředu lesklé hledí
      const sh = shiny(HC, 110, 0xffffff), shD = shiny(shade(HC, 0.7), 90, 0xaaaaaa);
      hx(0.3, 0.05, 0.3, 0, 0.17, 0, sh); hx(0.3, 0.33, 0.03, 0, 0.0, -0.15, sh);
      for (const sd of [-1, 1]) { hx(0.03, 0.33, 0.3, sd * 0.15, 0.0, 0, sh); hx(0.035, 0.05, 0.05, sd * 0.16, 0.03, 0.08, shD); }
      hx(0.3, 0.1, 0.035, 0, -0.12, 0.15, sh); hx(0.3, 0.04, 0.035, 0, 0.13, 0.15, sh);
      hx(0.24, 0.14, 0.012, 0, 0.025, 0.157, shiny(0x0e1418, 160, 0xccddee));     // hledí
      hx(0.05, 0.006, 0.3, 0, 0.196, 0, white); hx(0.18, 0.02, 0.02, 0, -0.165, 0.15, dark);
    }
    if (H === 'pilot') {
      const lt = M(0x6b4426), ltD = M(0x4a2e1a);
      hx(0.275, 0.08, 0.275, 0, 0.17, 0, lt); hx(0.2, 0.025, 0.2, 0, 0.22, 0, lt);
      for (const sd of [-1, 1]) { hx(0.025, 0.18, 0.13, sd * 0.14, -0.03, -0.01, lt); hx(0.03, 0.02, 0.06, sd * 0.14, -0.13, 0.03, ltD); }
      hx(0.28, 0.03, 0.28, 0, 0.135, 0, M(0x8a7050));                              // kožíšek
      hx(0.28, 0.022, 0.012, 0, 0.17, 0.14, dark);
      for (const sd of [-1, 1]) { hx(0.08, 0.06, 0.03, sd * 0.055, 0.175, 0.15, metal); const ln = hx(0.06, 0.042, 0.01, sd * 0.055, 0.175, 0.167, shiny(0x6ab0c8, 120, 0xffffff)); ln.castShadow = false; }
    }
    if (H === 'viking') {
      const br = M(0x8a6a3a), bone = M(0xf0e6c8);
      hx(0.275, 0.1, 0.275, 0, 0.17, 0, metal); hx(0.2, 0.04, 0.2, 0, 0.235, 0, metal); hx(0.04, 0.03, 0.29, 0, 0.23, 0, br);
      hx(0.28, 0.035, 0.28, 0, 0.13, 0, br); hx(0.035, 0.11, 0.02, 0, 0.07, 0.143, metal);
      for (let i = 0; i < 6; i++) hx(0.015, 0.015, 0.01, -0.11 + i * 0.044, 0.13, 0.142, metal);   // nýty
      for (const sd of [-1, 1]) { hx(0.07, 0.07, 0.07, sd * 0.17, 0.18, 0, bone); hx(0.055, 0.1, 0.055, sd * 0.22, 0.24, 0, bone, 0, 0, -sd * 0.5); hx(0.04, 0.08, 0.04, sd * 0.245, 0.31, 0, M(0xe0d4b0), 0, 0, -sd * 0.15); }
    }
    if (H === 'koruna') {
      for (const [x, z, w, d] of [[0, 0.13, 0.27, 0.015], [0, -0.13, 0.27, 0.015], [0.13, 0, 0.015, 0.27], [-0.13, 0, 0.015, 0.27]]) hx(w, 0.07, d, x, 0.17, z, gold);
      for (const [x, z] of [[-0.125, 0.13], [0, 0.13], [0.125, 0.13], [-0.125, -0.13], [0, -0.13], [0.125, -0.13], [-0.13, 0], [0.13, 0]]) { hx(0.03, 0.06, 0.03, x, 0.235, z, gold, 0, Math.PI / 4); hx(0.022, 0.022, 0.022, x, 0.275, z, gold); }
      [0xd01a2a, 0x2050e0, 0x20b050].forEach((c, i) => hx(0.035, 0.035, 0.012, (i - 1) * 0.08, 0.17, 0.14, shiny(c, 140, 0xffffff)));
    }
    if (H === 'svatozar') { const hm = new THREE.MeshBasicMaterial({ color: 0xffe880 }); for (const [x, z, w, d] of [[0, 0.15, 0.32, 0.03], [0, -0.15, 0.32, 0.03], [0.15, 0, 0.03, 0.32], [-0.15, 0, 0.03, 0.32]]) { const o = hx(w, 0.03, d, x, 0.3, z, hm); o.castShadow = false; } }
    // ----- obličej -----
    const F = l.face;
    if (F === 'bryle') {   // pilotky: kapkovitá skla, kovový rámeček, nožičky k uším
      const gl = shiny(0x1a2a3a, 150, 0xaabbcc);
      for (const sd of [-1, 1]) { box(0.075, 0.045, 0.012, sd * 0.055, 0.028, 0.136, gl, head); box(0.06, 0.022, 0.012, sd * 0.057, 0.0, 0.136, gl, head); box(0.08, 0.008, 0.01, sd * 0.055, 0.053, 0.137, gold, head); box(0.008, 0.01, 0.24, sd * 0.13, 0.04, 0.015, gold, head); }
      box(0.04, 0.007, 0.008, 0, 0.045, 0.14, gold, head);
    }
    if (F === 'kulate') {
      for (const sd of [-1, 1]) { tor(0.036, 0.007, sd * 0.055, 0.022, 0.135, dark, head); const ln = cyl(0.034, 0.034, 0.004, sd * 0.055, 0.022, 0.134, new THREE.MeshPhongMaterial({ color: 0xc8e0e8, transparent: true, opacity: 0.35, shininess: 150 }), head, Math.PI / 2); ln.castShadow = false; box(0.007, 0.008, 0.23, sd * 0.13, 0.03, 0.02, dark, head); }
      box(0.035, 0.007, 0.008, 0, 0.035, 0.137, dark, head);
    }
    if (F === 'paska') { box(0.065, 0.06, 0.012, -0.055, 0.022, 0.133, dark, head); box(0.3, 0.012, 0.012, 0, 0.05, 0.13, dark, head, 0, 0, -0.35); for (const sd of [-1, 1]) box(0.01, 0.012, 0.26, sd * 0.13, sd > 0 ? 0.085 : 0.0, 0, dark, head); }
    if (F === 'lyzarske') {
      box(0.25, 0.09, 0.035, 0, 0.03, 0.135, dark, head);
      const ln = box(0.225, 0.07, 0.01, 0, 0.03, 0.155, new THREE.MeshPhongMaterial({ color: 0xff8a20, emissive: 0x401800, shininess: 160, specular: 0xffeecc }), head); ln.castShadow = false;
      for (const sd of [-1, 1]) box(0.01, 0.035, 0.26, sd * 0.132, 0.03, 0, M(HC), head); box(0.27, 0.035, 0.01, 0, 0.03, -0.132, M(HC), head);
    }
    if (F === 'satek') {
      box(0.258, 0.13, 0.03, 0, -0.085, 0.124, hc, head); box(0.11, 0.11, 0.02, 0, -0.15, 0.125, hc, head, 0, 0, Math.PI / 4);
      for (const sd of [-1, 1]) box(0.012, 0.12, 0.24, sd * 0.131, -0.08, 0, hc, head);
      box(0.06, 0.05, 0.03, 0, -0.06, -0.14, hcD, head);
      for (let i = 0; i < 5; i++) box(0.015, 0.015, 0.004, -0.08 + i * 0.04, -0.1 + (i % 2) * 0.03, 0.141, white, head);
    }
    if (F === 'maska') {
      const rb = M(0x2e3328); box(0.235, 0.22, 0.05, 0, -0.025, 0.13, rb, head);
      for (const sd of [-1, 1]) { tor(0.043, 0.01, sd * 0.058, 0.03, 0.158, metal, head); const ln = cyl(0.04, 0.04, 0.01, sd * 0.058, 0.03, 0.158, shiny(0x9ad0d8, 140, 0xffffff), head, Math.PI / 2); ln.castShadow = false; box(0.012, 0.03, 0.26, sd * 0.13, 0.03, 0, rb, head); }
      const fl = cyl(0.055, 0.06, 0.1, 0, -0.1, 0.205, M(0x4a5236), head, Math.PI / 2); for (let i = 0; i < 3; i++) tor(0.058, 0.006, 0, -0.1, 0.18 + i * 0.025, M(0x3a4028), head);
      cyl(0.03, 0.03, 0.012, 0, -0.1, 0.258, dark, head, Math.PI / 2);
    }
    if (F === 'lebka') {
      const bn = M(0xeee6d0); box(0.255, 0.25, 0.02, 0, 0.0, 0.133, bn, head); box(0.2, 0.06, 0.02, 0, -0.14, 0.12, bn, head);
      for (const sd of [-1, 1]) { box(0.07, 0.065, 0.01, sd * 0.057, 0.025, 0.145, dark, head); box(0.02, 0.03, 0.01, sd * 0.012, -0.04, 0.145, dark, head, 0, 0, sd * 0.4); }
      box(0.16, 0.05, 0.008, 0, -0.1, 0.144, dark, head); for (let i = 0; i < 6; i++) box(0.018, 0.04, 0.01, -0.05 + i * 0.02, -0.1, 0.148, bn, head);
    }
    // ----- záda -----
    const B = l.back;
    if (B === 'batoh') {
      const bg = M(0x6a5a3a), bgD = M(0x4a3e28);
      box(0.34, 0.42, 0.16, 0, 1.24, -0.21, bg, body); box(0.34, 0.12, 0.17, 0, 1.43, -0.215, bgD, body, -0.1);
      box(0.26, 0.16, 0.05, 0, 1.12, -0.31, bgD, body); box(0.04, 0.012, 0.01, 0, 1.18, -0.336, metal, body);
      for (const sd of [-1, 1]) { box(0.05, 0.4, 0.02, sd * 0.12, 1.3, 0.13, bgD, body); box(0.05, 0.05, 0.25, sd * 0.12, 1.5, 0, bgD, body); }
      cyl(0.075, 0.075, 0.42, 0, 1.53, -0.2, M(0x3a6a8a), body, 0, Math.PI / 2); for (const sx of [-0.12, 0.12]) tor(0.078, 0.008, sx, 1.53, -0.2, dark, body, 0).rotation.y = Math.PI / 2;
    }
    if (B === 'kanystr') {
      const rd = M(0xa82418); box(0.3, 0.42, 0.14, 0, 1.24, -0.2, rd, body);
      box(0.32, 0.03, 0.15, 0, 1.36, -0.2, M(0x8a1c12), body); box(0.32, 0.03, 0.15, 0, 1.12, -0.2, M(0x8a1c12), body);
      box(0.02, 0.36, 0.01, 0, 1.24, -0.272, M(0x8a1c12), body, 0, 0, 0.6); box(0.02, 0.36, 0.01, 0, 1.24, -0.272, M(0x8a1c12), body, 0, 0, -0.6);
      for (const sx of [-0.06, 0, 0.06]) box(0.025, 0.06, 0.03, sx, 1.48, -0.2, rd, body); box(0.15, 0.025, 0.03, 0, 1.51, -0.2, rd, body);
      cyl(0.03, 0.03, 0.05, 0.1, 1.48, -0.2, metal, body);
      for (const sd of [-1, 1]) box(0.04, 0.4, 0.02, sd * 0.12, 1.3, 0.13, leather, body);
    }
    if (B === 'kytara') {
      const k = new THREE.Group(); k.position.set(0, 1.2, -0.18); k.rotation.z = 0.65; body.add(k); const wd = M(0xc07a38), wdD = M(0x3a2414);
      cyl(0.16, 0.16, 0.08, 0, -0.24, 0, wd, k, Math.PI / 2, 0, 20); cyl(0.12, 0.12, 0.08, 0, -0.02, 0, wd, k, Math.PI / 2, 0, 18);
      cyl(0.045, 0.045, 0.01, 0, -0.08, -0.042, dark, k, Math.PI / 2); box(0.08, 0.02, 0.02, 0, -0.27, -0.045, wdD, k);
      box(0.05, 0.42, 0.03, 0, 0.3, 0, wdD, k); box(0.07, 0.11, 0.025, 0, 0.56, 0, wdD, k);
      for (let i = 0; i < 4; i++) box(0.004, 0.62, 0.004, -0.015 + i * 0.01, 0.13, -0.022, metal, k);
      box(0.04, 0.72, 0.015, 0, 1.24, 0.13, leather, body, 0, 0, 0.75);
    }
    if (B === 'plast') {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.15, 0.025), hc); c.geometry.translate(0, -0.575, 0); c.position.set(0, 1.53, -0.15); c.rotation.x = 0.12; c.castShadow = true; body.add(c); g.userData.cape = c;
      box(0.5, 0.06, 0.28, 0, 1.53, -0.02, hcD, body); for (const sd of [-1, 1]) sph(0.025, sd * 0.13, 1.5, 0.13, gold, body);
    }
    if (B === 'kridla') for (const sd of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(sd * 0.1, 1.38, -0.17); w.rotation.set(0, -sd * 0.35, sd * 0.25); body.add(w);
      const fm = new THREE.MeshLambertMaterial({ color: 0xf8f4ec }), fm2 = new THREE.MeshLambertMaterial({ color: 0xe8e0d0 });
      for (let i = 0; i < 4; i++) box(0.62 - i * 0.1, 0.09, 0.025, sd * (0.33 - i * 0.03), 0.12 - i * 0.1, -i * 0.006, i % 2 ? fm2 : fm, w, 0, 0, -sd * (0.05 + i * 0.1));
      g.userData.wings = (g.userData.wings || []).concat(w);
    }
    if (B === 'raketa') {
      for (const sx of [-0.1, 0.1]) { cyl(0.08, 0.08, 0.44, sx, 1.24, -0.22, metal, body); sph(0.08, sx, 1.46, -0.22, M(0xd02020), body, 0.8, 0, Math.PI / 2); cyl(0.05, 0.07, 0.08, sx, 0.98, -0.22, dark, body); }
      box(0.14, 0.3, 0.06, 0, 1.24, -0.17, M(0x3a3a3a), body);
      for (const sd of [-1, 1]) box(0.04, 0.4, 0.02, sd * 0.12, 1.3, 0.13, dark, body);
      const fl = []; for (const sx of [-0.1, 0.1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 8), new THREE.MeshBasicMaterial({ color: 0xff9a2a, transparent: true, opacity: 0.85 })); f.rotation.x = Math.PI; f.position.set(sx, 0.8, -0.22); body.add(f); fl.push(f); } g.userData.flames = fl;
    }
    Object.assign(g.userData, { legs, arms, hands, body, head, ph: 0 });
    for (let i = 0; i < 4 && this.unFight(g); i++);   // nafouknutí může vytvořit novou shodu → znovu
    return g;
  },
  // dva různobarevné díly se stěnou přesně ve stejné rovině (koleno na stehně, vlasy u uší, čepice…) se perou
  // o to, který je vidět → problikávají. Pozdější díl (detail) se o pár mm nafoukne ven, aby byl vždy navrchu.
  unFight(g) {
    g.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(), M = new THREE.Matrix4(), F = [], list = [];
    g.traverse(o => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && !o.material.transparent) list.push(o); });
    const bbOf = (o) => { M.multiplyMatrices(inv, o.matrixWorld); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); return o.geometry.boundingBox.clone().applyMatrix4(M); };
    list.forEach((o, i) => {
      M.multiplyMatrices(inv, o.matrixWorld); const e = M.elements;
      if (![0, 4, 8].every(c => [e[c], e[c + 1], e[c + 2]].filter(v => Math.abs(v) > 1e-4).length === 1)) return;   // jen díly natočené po 90°
      const bb = bbOf(o), c = o.material.color ? o.material.color.getHex() : 0;
      for (const k of ['x', 'y', 'z']) { F.push({ i, o, k, s: -1, v: bb.min[k], bb, c }); F.push({ i, o, k, s: 1, v: bb.max[k], bb, c }); }
    });
    const grow = new Map();
    for (let a = 0; a < F.length; a++) for (let b = a + 1; b < F.length; b++) {
      const A = F[a], B = F[b];
      if (A.o === B.o || A.k !== B.k || A.s !== B.s || A.c === B.c || Math.abs(A.v - B.v) > 0.0015) continue;
      let ov = true; for (const q of ['x', 'y', 'z']) if (q !== A.k && Math.min(A.bb.max[q], B.bb.max[q]) - Math.max(A.bb.min[q], B.bb.min[q]) < 0.002) ov = false;
      if (!ov) continue;
      const D = A.i > B.i ? A : B, g2 = grow.get(D.o) || {}; g2[D.k] = 1; grow.set(D.o, g2);
    }
    const ax = ['x', 'y', 'z'];
    for (const [o, ks] of grow) {
      M.multiplyMatrices(inv, o.matrixWorld); const e = M.elements, bb = bbOf(o);
      for (const k of Object.keys(ks)) {
        const ki = ax.indexOf(k), li = [0, 1, 2].find(c => Math.abs(e[c * 4 + ki]) > 1e-4), sz = bb.max[k] - bb.min[k];
        if (li === undefined || sz <= 0) continue;
        o.scale[ax[li]] *= (sz + 0.007) / sz;
      }
    }
    return grow.size;
  },
  // drobná animace doplňků (plášť vlaje, křídla mávají, raketový batoh plápolá)
  tick(g, t, speed) {
    const u = g.userData;
    if (u.cape) u.cape.rotation.x = 0.12 + Math.min(0.9, speed * 0.12) + Math.sin(t * 7) * 0.04 * (0.3 + speed * 0.2);
    if (u.wings) u.wings.forEach((w, i) => { w.rotation.y = (i ? 0.35 : -0.35) + Math.sin(t * 2.2) * 0.12 * (i ? 1 : -1); });
    if (u.flames) u.flames.forEach((f) => { const s = 0.7 + Math.random() * 0.5; f.scale.set(1, s, 1); f.position.y = 0.86 - 0.15 * s; });
  },
  // věc v ruce: 'w:pistol' = zbraň v pravé ruce, 'i:engine' = věc nesená oběma rukama před sebou
  hold(g, hi) {
    const u = g.userData;
    if (u.held) { u.held.parent && u.held.parent.remove(u.held); u.held = null; }
    u.holdKind = null; u.hi = hi || '';
    if (!hi || typeof hi !== 'string') return;
    let m = null;
    if (hi.startsWith('w:') && typeof WEAPONS !== 'undefined' && WEAPONS[hi.slice(2)]) {
      const id = hi.slice(2); m = Items.weaponMesh(id); u.holdKind = WEAPONS[id].melee ? 'melee' : (id === 'pistol' ? 'pistol' : 'rifle');
      if (u.holdKind === 'melee') { m.rotation.set(-0.8, Math.PI, 0); m.position.set(0, -0.02, 0.02); }
      else { m.rotation.set(-Math.PI / 2, 0, Math.PI); m.position.set(0, u.holdKind === 'rifle' ? 0.2 : -0.03, 0.03); }   // puška: pažba u ramene
      u.hands[0].add(m);
    } else if (hi.startsWith('i:')) {
      try { m = Items.makeMesh(hi.slice(2), Items.defaults(hi.slice(2), {})); } catch (e) { return; }
      const bb = new THREE.Box3().setFromObject(m), sz = bb.getSize(new THREE.Vector3()), mx = Math.max(sz.x, sz.y, sz.z) || 1, s = Math.min(1, 0.5 / mx);
      m.scale.setScalar(s); const c = bb.getCenter(new THREE.Vector3()).multiplyScalar(s);
      const hold = new THREE.Group(); hold.position.set(0, 1.12, 0.3); hold.add(m); m.position.sub(c); u.body.add(hold); m = hold;
      u.holdKind = 'item';
    }
    if (m) { m.traverse(o => { o.castShadow = true; }); u.held = m; }
  },
  // póza rukou podle toho, co drží (volá se po animaci chůze)
  pose(g, swing) {
    const u = g.userData, [R, L] = u.arms, k = u.holdKind;
    if (!k) return;
    if (k === 'melee') { R.rotation.x = -0.5 - (swing || 0) * 1.6; R.rotation.z = 0.1; return; }
    if (k === 'item') { R.rotation.set(-1.0, 0, 0.32); L.rotation.set(-1.0, 0, -0.32); return; }
    const kick = (swing || 0) * 0.25;
    if (k === 'pistol') { R.rotation.set(-1.45 - kick, 0, 0.18); L.rotation.set(-1.3 - kick, 0, -0.45); }
    else { R.rotation.set(-1.5 - kick, 0, 0.12); L.rotation.set(-1.45 - kick, 0, -0.5); }
  },

  // posazená póza v autě: stehna dopředu, lýtka dolů (ohnutá kolena), řidič drží volant (podle natočení), hlava podle pohledu.
  // s = null → zpět do stoje. s = { drive, steer, ly, lp, gun } (gun = míří zbraní z okna)
  sit(g, s) {
    const u = g.userData;
    const knee = (lp, k) => {
      if (!lp.userData.kn) lp.userData.kn = lp.children.filter(o => o.position.y < -0.43).map(o => ({ o, y: o.position.y, z: o.position.z, rx: o.rotation.x }));
      const c = Math.cos(k), sn = Math.sin(k);
      for (const q of lp.userData.kn) { const ry = q.y + 0.44, rz = q.z; q.o.position.y = -0.44 + ry * c - rz * sn; q.o.position.z = ry * sn + rz * c; q.o.rotation.x = q.rx + k; }
    };
    if (!s) {
      if (u.seated) { u.seated = false; u.legs.forEach(l => { knee(l, 0); l.rotation.set(0, 0, 0); }); u.body.rotation.set(0, 0, 0); if (u.head) u.head.rotation.set(0, 0, 0); }
      return;
    }
    u.seated = true;
    u.legs.forEach((l, i) => { l.rotation.set(-1.45, 0, (i ? -1 : 1) * 0.07); knee(l, 1.45); });
    const ly = U.clamp(s.ly || 0, -2.2, 2.2), lp = U.clamp(s.lp || 0, -1.2, 1.2), [R, L] = u.arms, k = u.holdKind;
    const gun = s.gun && k && k !== 'item' && k !== 'melee';
    const tw = gun ? U.clamp(ly, -1.3, 1.3) * 0.75 : 0;     // se zbraní se natočí trupem k oknu
    u.body.rotation.set(0, tw, 0);
    if (u.head) { u.head.rotation.order = 'YXZ'; u.head.rotation.set(U.clamp(-lp * 0.8, -0.6, 0.6), U.clamp(ly - tw, -1.4, 1.4), 0); }   // kývnutí omezené, ať krempa nedrhne o strop
    // ruka na věnci volantu: bod na věnci otočený jako volant (střed volantu v souřadnicích postavy: wy nad zemí postavy, wz před ní)
    const wy = s.wy || 1.13, wz = s.wz || 0.55, wr = s.wr || 0.15;
    const grip = (arm, side) => {
      const wa = U.clamp(-(s.steer || 0) * 2.6, -1.3, 1.3) + (side > 0 ? 0 : Math.PI);
      const dx = Math.cos(wa) * wr - arm.position.x, dy = wy + Math.sin(wa) * wr - arm.position.y, dz = wz - arm.position.z, l = Math.hypot(dx, dy, dz) || 1;
      arm.rotation.set(Math.atan2(-dz / l, -dy / l), 0, Math.asin(U.clamp(dx / l, -1, 1)));
    };
    if (gun) { Avatar.pose(g, s.swing || 0); R.rotation.x -= lp * 0.8; L.rotation.x -= lp * 0.8; }
    else if (s.drive) grip(R, -1);
    else R.rotation.set(-0.55, 0, 0.12);
    if (s.drive && !(gun && k === 'rifle')) grip(L, 1);
    else if (!gun) L.rotation.set(-0.55, 0, -0.12);
  },

  // ---------- okno „Postava“ s náhledem ----------
  render() {
    const l = this.clean(this.look()), r = typeof Career === 'undefined' ? 1 : Career.rank();
    const hex = (c) => '#' + c.toString(16).padStart(6, '0');
    const sw = (key, arr) => arr.map(([n, c, need], i) => { const ok = r >= (need || 1); return `<button class="avSw${l[key] === i ? ' on' : ''}" data-av="${key}:${i}" title="${n}${ok ? '' : ' – od hodnosti ' + need}" style="background:${hex(c)}" ${ok ? '' : 'disabled'}>${ok ? '' : Ic('lock')}</button>`; }).join('');
    const opts = (key, tbl) => Object.entries(tbl).map(([id, [n, need]]) => { const ok = r >= need; return `<button class="avOpt${l[key] === id ? ' on' : ''}" data-av="${key}:${id}" ${ok ? '' : 'disabled'} title="${ok ? n : 'Odemkneš na hodnosti ' + need}">${ok ? '' : Ic('lock') + ' '}${n}${ok ? '' : ` <i>${need}</i>`}</button>`; }).join('');
    const sec = (ic, t, inner) => `<div class="avSec"><b>${ic} ${t}</b>${inner}</div>`;
    $('avatarUi').innerHTML = `<h3>${Ic('body')} Postava <span style="font-weight:normal;font-size:13px;opacity:.7">– takhle tě vidí kámoši v koopu</span></h3>
      <div class="avWrap">
        <div class="avPrev"><canvas id="avCv" width="760" height="980"></canvas>
          <div class="avTools"><button class="avOpt${this.zoomT ? '' : ' on'}" data-av="z:0">${Ic('body')} Celá</button><button class="avOpt${this.zoomT ? ' on' : ''}" data-av="z:1">${Ic('user')} Hlava</button><button class="avOpt" data-av="rnd">${Ic('dice')} Náhodně</button></div>
          <div style="font-size:12px;opacity:.6">táhni = otočit · kolečko = přiblížit</div></div>
        <div class="avOpts">
          ${sec(Ic('palette'), 'Pleť', `<div class="avRow">${sw('skin', AV_SKIN)}</div>`)}
          ${sec(Ic('scissors'), 'Vlasy', `<div class="avRow">${opts('hair', AV_HAIR)}</div><div class="avRow">${sw('hairCol', AV_HAIRC)}</div>`)}
          ${sec(Ic('face'), 'Vousy', `<div class="avRow">${opts('beard', AV_BEARD)}</div>`)}
          ${sec(Ic('shirt'), 'Nahoře', `<div class="avRow">${opts('top', AV_TOP)}</div><div class="avRow">${sw('shirt', AV_COL)}</div>`)}
          ${sec(Ic('pants'), 'Kalhoty', `<div class="avRow">${sw('pants', AV_COL)}</div>`)}
          ${sec(Ic('hat'), 'Na hlavu', `<div class="avRow">${opts('hat', AV_HAT)}</div><div class="avRow">${sw('hatCol', AV_COL)}</div><div class="avHint">barva platí i pro šátek, plášť a pásek brýlí</div>`)}
          ${sec(Ic('glasses'), 'Obličej', `<div class="avRow">${opts('face', AV_FACE)}</div>`)}
          ${sec(Ic('backpack'), 'Na záda', `<div class="avRow">${opts('back', AV_BACK)}</div>`)}
          <div class="avHint" style="grid-column:1/-1">${Ic('lock')} Zamčené kousky odemkneš vyšší hodností v ${Ic('medal')} Kariéře (najdeš ji v Pouštní odysei) (teď máš ${r}).</div>
        </div></div>`;
    $('avatarUi').onclick = (e) => {
      const b = e.target.closest('[data-av]'); if (!b || b.disabled) return;
      const lk = this.look(), a = b.dataset.av;
      if (a.startsWith('z:')) { this.zoomT = +a.slice(2); this.render(); return; }
      if (a === 'rnd') Object.assign(lk, this.randomLook(r));
      else { const [k, v] = a.split(':'); lk[k] = AV_COLKEYS[k] ? +v : v; }
      this._lk = this.clean(lk); this.save(); Sfx.click && Sfx.click(); this.render();
    };
    this.preview();
  },
  preview() {
    const cv = $('avCv'); if (!cv) return;
    if (!this.pv) {
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 760 / 980, 0.1, 50);
      sc.add(new THREE.HemisphereLight(0xfff4e0, 0x4a3a2a, 0.7));
      const d = new THREE.DirectionalLight(0xfff0d8, 0.85); d.position.set(2, 4, 3); d.castShadow = true; d.shadow.mapSize.set(1024, 1024);
      Object.assign(d.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -0.5, near: 0.5, far: 10 }); sc.add(d);
      const rim = new THREE.DirectionalLight(0xffc890, 0.45); rim.position.set(-2, 2, -3); sc.add(rim);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.05, 40), U.mat(0x4a3a2c)); disc.position.y = -0.025; disc.receiveShadow = true; sc.add(disc);
      this.pv = { sc, cam, yaw: 0.45, rd: null, z: 0 };
    }
    const pv = this.pv;
    if (!pv.rd || pv.rd.domElement !== cv) {
      try { if (pv.rd) pv.rd.dispose(); pv.rd = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); } catch (e) { return; }
      pv.rd.setPixelRatio(1); pv.rd.setSize(760, 980, false); pv.rd.shadowMap.enabled = true; pv.rd.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    if (pv.g) pv.sc.remove(pv.g);
    pv.g = this.build(this.look()); pv.sc.add(pv.g);
    let drag = null;
    cv.onpointerdown = (e) => { drag = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (drag !== null) { pv.yaw += (e.clientX - drag) * 0.012; pv.spin = 0; drag = e.clientX; } };
    cv.onpointerup = () => { drag = null; };
    cv.onwheel = (e) => { e.preventDefault(); this.zoomT = U.clamp((this.zoomT || 0) - e.deltaY * 0.0015, 0, 1); };
    if (!pv.loop) {
      const tick = () => {
        if (!$('avatarUi') || $('avatarUi').style.display === 'none' || !$('mmModal').classList.contains('on')) { pv.loop = false; return; }
        pv.loop = requestAnimationFrame(tick);
        const t = performance.now() / 1000; if (drag === null) pv.yaw += 0.0035;
        pv.z = U.lerp(pv.z, this.zoomT || 0, 0.12);
        pv.cam.position.set(0, U.lerp(1.15, 1.72, pv.z), U.lerp(4.9, 1.35, pv.z)); pv.cam.lookAt(0, U.lerp(0.98, 1.68, pv.z), 0);
        pv.g.rotation.y = pv.yaw; this.tick(pv.g, t, 0.5);
        pv.g.userData.arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.5 + i * Math.PI) * 0.06; a.rotation.z = (i ? -1 : 1) * 0.06; });
        pv.g.userData.body.position.y = Math.sin(t * 2.2) * 0.006;
        if (pv.g.userData.head) pv.g.userData.head.rotation.y = Math.sin(t * 0.7) * 0.15;
        pv.rd.render(pv.sc, pv.cam);
      };
      pv.loop = requestAnimationFrame(tick);
    }
  },
};
window.Avatar = Avatar;
