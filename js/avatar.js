// avatar.js – vzhled postavy (co vidí kámoši): pleť, vlasy, vousy, oblečení, pokrývka hlavy, obličej, záda.
// Vzácnější kousky se odemykají hodnostmi kariéry. Uloženo v pj_look (synchronizuje se k účtu).
const AV_SKIN = [['světlá', 0xf1c9a5], ['béžová', 0xe0ac7e], ['opálená', 0xc68a5e], ['hnědá', 0x9a6440], ['tmavá', 0x6a4028]];
const AV_COL = [
  ['písková', 0xc8a878], ['červená', 0xb8322a], ['modrá', 0x2a5ab0], ['zelená', 0x3a7a3a], ['olivová', 0x5a6040], ['černá', 0x2a2a2c], ['bílá', 0xeeeae2],
  ['oranžová', 0xe0701e], ['růžová', 0xd0608a], ['fialová', 0x6a3a9a], ['tyrkysová', 0x2a9a9a], ['hnědá', 0x6b4a2a], ['šedá', 0x7a7c80], ['džínová', 0x3a5070],
  ['neonová', 0x7aff2a, 15], ['krvavá', 0x7a0a14, 18], ['zlatá', 0xffc830, 30],
];
const AV_HAIRC = [['černé', 0x1c1612], ['tmavě hnědé', 0x3a2414], ['hnědé', 0x6a4426], ['zrzavé', 0xa8481c], ['blond', 0xd8b060], ['šedivé', 0x9a9a96], ['bílé', 0xe8e6e0], ['modré', 0x2a6ad0, 6], ['růžové', 0xe060a0, 9], ['zelené', 0x40c040, 12]];
const AV_TOP = { tricko: ['Tričko', 1], mikina: ['Mikina s kapucí', 1], vesta: ['Vesta s kapsami', 1], bunda: ['Kožená bunda', 2], kosile: ['Kostkovaná košile', 3], kabat: ['Pouštní kabát', 6], pancir: ['Taktická vesta', 10] };
const AV_HAIR = { none: ['Holá hlava', 1], kratke: ['Krátké', 1], dlouhe: ['Dlouhé', 1], culik: ['Culík', 2], ciro: ['Čírko', 4], afro: ['Afro', 5] };
const AV_BEARD = { none: ['Nic', 1], strniste: ['Strniště', 1], knir: ['Knír', 1], bradka: ['Kozí bradka', 2], plnovous: ['Plnovous', 3] };
const AV_HAT = { none: ['Nic', 1], klobouk: ['Kovbojský klobouk', 1], ksiltovka: ['Kšiltovka', 1], kulich: ['Kulich', 1], satek: ['Šátek', 2], turban: ['Turban', 3], sombrero: ['Sombrero', 4], helma: ['Motorkářská helma', 5], pilot: ['Letecká čepice', 8], viking: ['Vikingská helma', 12], koruna: ['Koruna', 20], svatozar: ['Svatozář', 30] };
const AV_FACE = { none: ['Nic', 1], bryle: ['Pilotky', 1], kulate: ['Kulaté brýle', 1], paska: ['Páska přes oko', 2], satek: ['Šátek přes pusu', 2], lyzarske: ['Lyžařské brýle', 4], maska: ['Plynová maska', 9], lebka: ['Maska lebky', 16] };
const AV_BACK = { none: ['Nic', 1], batoh: ['Batoh se spacákem', 1], kanystr: ['Kanystr na zádech', 2], kytara: ['Kytara', 7], plast: ['Plášť', 13], kridla: ['Křídla', 22], raketa: ['Raketový batoh', 25] };
const AV_DEF = { skin: 2, hair: 'kratke', hairCol: 1, beard: 'none', shirt: 0, pants: 13, hatCol: 11, top: 'tricko', hat: 'klobouk', face: 'none', back: 'none' };
const AV_COLKEYS = { skin: AV_SKIN, hairCol: AV_HAIRC, shirt: AV_COL, pants: AV_COL, hatCol: AV_COL };
const AV_OPTKEYS = { hair: AV_HAIR, beard: AV_BEARD, top: AV_TOP, hat: AV_HAT, face: AV_FACE, back: AV_BACK };

const Avatar = {
  look() { if (!this._lk) { this._lk = this.clean(U.store.get('pj_look', {})); } return this._lk; },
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
    // vlasy (pod pokrývkou hlavy jen to, co kouká)
    const H = l.hat, covered = H !== 'none' && H !== 'svatozar' && H !== 'koruna', HS = l.hair;
    if (HS !== 'none') {
      if (!covered) {
        if (HS === 'ciro') { box(0.05, 0.12, 0.27, 0, 0.18, -0.005, hair, head); box(0.26, 0.012, 0.26, 0, 0.138, 0, M(shade(SK, 0.8)), head); }
        else if (HS === 'afro') { sph(0.19, 0, 0.13, -0.02, hair, head, 0.85); }
        else { box(0.27, 0.06, 0.27, 0, 0.15, -0.005, hair, head); box(0.24, 0.05, 0.04, 0, 0.115, 0.12, hair, head, -0.3); }
      }
      if (HS !== 'ciro') {
        box(0.265, HS === 'dlouhe' ? 0.32 : 0.15, 0.04, 0, HS === 'dlouhe' ? -0.03 : 0.07, -0.132, hair, head);
        for (const sd of [-1, 1]) box(0.02, HS === 'dlouhe' ? 0.3 : 0.1, 0.18, sd * 0.13, HS === 'dlouhe' ? -0.02 : 0.08, -0.04, hair, head);
        if (HS === 'culik') { box(0.06, 0.06, 0.06, 0, 0.06, -0.16, hcD, head); box(0.06, 0.2, 0.06, 0, -0.06, -0.17, hair, head, 0.25); }
      }
    }
    // vousy
    const BD = l.beard, bm = hair;
    if (BD === 'strniste') { const s = new THREE.MeshLambertMaterial({ color: HR, transparent: true, opacity: 0.45 }); box(0.22, 0.08, 0.01, 0, -0.12, 0.122, s, head); for (const sd of [-1, 1]) box(0.01, 0.12, 0.12, sd * 0.11, -0.08, 0.05, s, head); }
    if (BD === 'knir') { box(0.12, 0.03, 0.025, 0, -0.068, 0.135, bm, head); for (const sd of [-1, 1]) box(0.03, 0.05, 0.02, sd * 0.07, -0.085, 0.132, bm, head, 0, 0, sd * 0.4); }
    if (BD === 'bradka') { box(0.08, 0.025, 0.02, 0, -0.068, 0.134, bm, head); box(0.06, 0.08, 0.04, 0, -0.16, 0.11, bm, head); }
    if (BD === 'plnovous') { box(0.23, 0.13, 0.07, 0, -0.13, 0.095, bm, head); box(0.12, 0.03, 0.03, 0, -0.068, 0.138, bm, head); for (const sd of [-1, 1]) box(0.025, 0.14, 0.14, sd * 0.118, -0.05, 0.03, bm, head); box(0.08, 0.02, 0.012, 0, -0.1, 0.132, M(shade(SK, 0.55)), head); }
    // ----- pokrývka hlavy -----
    if (H === 'klobouk') {
      const br = cyl(0.27, 0.27, 0.02, 0, 0.155, 0, hc, head, 0, 0, 24); br.scale.z = 0.85;
      for (const sd of [-1, 1]) box(0.1, 0.02, 0.34, sd * 0.235, 0.18, 0, hc, head, 0, 0, -sd * 0.55);
      const cr = cyl(0.12, 0.145, 0.17, 0, 0.245, 0, hc, head, 0, 0, 16); cr.scale.z = 0.85;
      box(0.03, 0.03, 0.2, 0, 0.33, 0, hcD, head);                              // promáčknutí
      const bd = cyl(0.147, 0.147, 0.035, 0, 0.18, 0, dark, head, 0, 0, 16); bd.scale.z = 0.86;
    }
    if (H === 'ksiltovka') {
      sph(0.145, 0, 0.1, -0.005, hc, head, 0.75, 0, Math.PI / 2);
      const v = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.014, 16, 1, false, -Math.PI / 2, Math.PI), hcD); v.position.set(0, 0.1, 0.06); v.rotation.x = 0.12; v.castShadow = true; head.add(v);
      sph(0.018, 0, 0.21, 0, hcD, head); box(0.1, 0.06, 0.01, 0, 0.14, 0.135, white, head, -0.35);
    }
    if (H === 'kulich') { sph(0.142, 0, 0.09, 0, hc, head, 0.95, 0, Math.PI / 2); cyl(0.143, 0.143, 0.06, 0, 0.1, 0, hcD, head); sph(0.05, 0, 0.24, 0, white, head); }
    if (H === 'satek') { sph(0.14, 0, 0.09, -0.005, hc, head, 0.75, 0, Math.PI / 2); for (const sd of [-1, 1]) box(0.04, 0.14, 0.02, sd * 0.03, 0.02, -0.15, hc, head, 0.35, 0, sd * 0.3); for (let i = 0; i < 6; i++) box(0.015, 0.015, 0.005, Math.cos(i) * 0.1, 0.13, 0.1, white, head); }
    if (H === 'turban') { for (let i = 0; i < 4; i++) tor(0.13 - i * 0.025, 0.045, 0, 0.1 + i * 0.045, 0, i % 2 ? hc : hcD, head, Math.PI / 2); box(0.04, 0.05, 0.02, 0, 0.13, 0.17, M(0x30a0e0), head); box(0.06, 0.02, 0.02, 0, 0.16, 0.168, gold, head); }
    if (H === 'sombrero') {
      cyl(0.42, 0.42, 0.02, 0, 0.16, 0, hc, head, 0, 0, 28); tor(0.41, 0.02, 0, 0.175, 0, hcD, head, Math.PI / 2);
      cyl(0.09, 0.15, 0.22, 0, 0.28, 0, hc, head); for (let i = 0; i < 3; i++) tor(0.115 + i * 0.01, 0.01, 0, 0.21 - i * 0.03, 0, M([0xd02020, 0x20a040, 0xe0c020][i]), head, Math.PI / 2);
    }
    if (H === 'helma') {
      // skořepina přes celou hlavu, vepředu okno s tmavým lesklým hledím
      const R = 0.232, P = Math.PI, W = 0.8, sh = shiny(HC, 110, 0xffffff), part = (ps, pl, ts, tl, m) => { const o = new THREE.Mesh(new THREE.SphereGeometry(R, 24, 14, ps, pl, ts, tl), m); o.position.set(0, -0.005, -0.008); o.castShadow = true; head.add(o); return o; };
      part(0, P * 2, 0, P * 0.34, sh);                                           // vršek
      part(P / 2 + W, P * 2 - W * 2, P * 0.34, P * 0.42, sh);                    // boky a týl
      part(P / 2 - W, W * 2, P * 0.6, P * 0.16, sh);                             // bradový díl
      part(P / 2 - W, W * 2, P * 0.34, P * 0.26, shiny(0x0e1418, 160, 0xccddee)); // hledí
      box(0.05, 0.2, 0.01, 0, 0.12, -0.2, white, head, 0.75);                    // pruh
      tor(0.17, 0.012, 0, -0.165, -0.008, dark, head, Math.PI / 2);
    }
    if (H === 'pilot') {
      const lt = M(0x6b4426); sph(0.15, 0, 0.06, 0, lt, head, 0.95, 0, Math.PI / 2);
      for (const sd of [-1, 1]) box(0.03, 0.16, 0.12, sd * 0.14, -0.03, -0.01, lt, head);
      for (const sd of [-1, 1]) { tor(0.04, 0.012, sd * 0.055, 0.13, 0.125, metal, head, -0.3); const ln = cyl(0.034, 0.034, 0.01, sd * 0.055, 0.13, 0.125, shiny(0x6ab0c8, 120, 0xffffff), head, Math.PI / 2 - 0.3); ln.castShadow = false; }
      box(0.27, 0.025, 0.27, 0, 0.12, 0, M(0x3a2414), head);
    }
    if (H === 'viking') {
      sph(0.155, 0, 0.08, 0, metal, head, 1, 0, Math.PI / 2); cyl(0.158, 0.158, 0.035, 0, 0.09, 0, M(0x8a6a3a), head);
      box(0.03, 0.1, 0.02, 0, 0.04, 0.155, metal, head);
      for (const sd of [-1, 1]) { const hn = new THREE.Group(); hn.position.set(sd * 0.15, 0.13, 0); hn.rotation.z = -sd * 0.9; head.add(hn); cyl(0.038, 0.03, 0.12, 0, 0.06, 0, M(0xf0e6c8), hn); const t2 = cyl(0.03, 0.005, 0.12, 0, 0.16, 0, M(0xe8dcbc), hn); t2.rotation.z = sd * 1.0; t2.position.x = sd * 0.04; }
    }
    if (H === 'koruna') {
      cyl(0.135, 0.135, 0.07, 0, 0.17, 0, gold, head, 0, 0, 16, true).material.side = THREE.DoubleSide;
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, c = cyl(0.025, 0.001, 0.08, Math.sin(a) * 0.135, 0.245, Math.cos(a) * 0.135, gold, head, 0, 0, 4); sph(0.012, Math.sin(a) * 0.135, 0.29, Math.cos(a) * 0.135, gold, head); }
      [0xd01a2a, 0x2050e0, 0x20b050].forEach((c, i) => { const a = (i - 1) * 0.6; sph(0.02, Math.sin(a) * 0.14, 0.17, Math.cos(a) * 0.14, shiny(c, 140, 0xffffff), head); });
    }
    if (H === 'svatozar') { const t = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffe880 })); t.rotation.x = Math.PI / 2; t.position.y = 0.3; head.add(t); }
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
    return g;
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

  // ---------- okno „Postava“ s náhledem ----------
  render() {
    const l = this.clean(this.look()), r = typeof Career === 'undefined' ? 1 : Career.rank();
    const hex = (c) => '#' + c.toString(16).padStart(6, '0');
    const sw = (key, arr) => arr.map(([n, c, need], i) => { const ok = r >= (need || 1); return `<button class="avSw${l[key] === i ? ' on' : ''}" data-av="${key}:${i}" title="${n}${ok ? '' : ' – od hodnosti ' + need}" style="background:${hex(c)}" ${ok ? '' : 'disabled'}>${ok ? '' : '🔒'}</button>`; }).join('');
    const opts = (key, tbl) => Object.entries(tbl).map(([id, [n, need]]) => { const ok = r >= need; return `<button class="avOpt${l[key] === id ? ' on' : ''}" data-av="${key}:${id}" ${ok ? '' : 'disabled'} title="${ok ? n : 'Odemkneš na hodnosti ' + need}">${ok ? '' : '🔒 '}${n}${ok ? '' : ` <i>${need}</i>`}</button>`; }).join('');
    const sec = (ic, t, inner) => `<div class="avSec"><b>${ic} ${t}</b>${inner}</div>`;
    $('avatarUi').innerHTML = `<h3>🧍 Postava <span style="font-weight:normal;font-size:13px;opacity:.7">– takhle tě vidí kámoši v koopu</span></h3>
      <div class="avWrap">
        <div class="avPrev"><canvas id="avCv" width="760" height="980"></canvas>
          <div class="avTools"><button class="avOpt${this.zoomT ? '' : ' on'}" data-av="z:0">🧍 Celá</button><button class="avOpt${this.zoomT ? ' on' : ''}" data-av="z:1">👤 Hlava</button><button class="avOpt" data-av="rnd">🎲 Náhodně</button></div>
          <div style="font-size:12px;opacity:.6">táhni = otočit · kolečko = přiblížit</div></div>
        <div class="avOpts">
          ${sec('🎨', 'Pleť', `<div class="avRow">${sw('skin', AV_SKIN)}</div>`)}
          ${sec('💇', 'Vlasy', `<div class="avRow">${opts('hair', AV_HAIR)}</div><div class="avRow">${sw('hairCol', AV_HAIRC)}</div>`)}
          ${sec('🧔', 'Vousy', `<div class="avRow">${opts('beard', AV_BEARD)}</div>`)}
          ${sec('👕', 'Nahoře', `<div class="avRow">${opts('top', AV_TOP)}</div><div class="avRow">${sw('shirt', AV_COL)}</div>`)}
          ${sec('👖', 'Kalhoty', `<div class="avRow">${sw('pants', AV_COL)}</div>`)}
          ${sec('🤠', 'Na hlavu', `<div class="avRow">${opts('hat', AV_HAT)}</div><div class="avRow">${sw('hatCol', AV_COL)}</div><div class="avHint">barva platí i pro šátek, plášť a pásek brýlí</div>`)}
          ${sec('🕶', 'Obličej', `<div class="avRow">${opts('face', AV_FACE)}</div>`)}
          ${sec('🎒', 'Na záda', `<div class="avRow">${opts('back', AV_BACK)}</div>`)}
          <div class="avHint" style="grid-column:1/-1">🔒 Zamčené kousky odemkneš vyšší hodností v 🏅 Kariéře (teď máš ${r}).</div>
        </div></div>`;
    $('avatarUi').onclick = (e) => {
      const b = e.target.closest('[data-av]'); if (!b || b.disabled) return;
      const lk = this.look(), a = b.dataset.av;
      if (a.startsWith('z:')) { this.zoomT = +a.slice(2); this.render(); return; }
      if (a === 'rnd') {
        const pick = (arr) => { const ok = arr.map((x, i) => i).filter(i => r >= (arr[i][2] || 1)); return ok[Math.floor(Math.random() * ok.length)]; };
        const pk = (tbl) => { const ok = Object.keys(tbl).filter(k => r >= tbl[k][1]); return ok[Math.floor(Math.random() * ok.length)]; };
        for (const [k, arr] of Object.entries(AV_COLKEYS)) lk[k] = pick(arr);
        for (const [k, tbl] of Object.entries(AV_OPTKEYS)) lk[k] = pk(tbl);
      } else { const [k, v] = a.split(':'); lk[k] = AV_COLKEYS[k] ? +v : v; }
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
