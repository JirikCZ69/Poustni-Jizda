// air.js – režim LETECKÉ ZÁVODY: hangár (výběr letadla, barvy, trati, asistence), závod s AI, časovka, volný let z letiště,
// multiplayer až pro 4 (každý se svým letadlem), přístroje (umělý horizont, rychlost, výška, variometr, G, úhel náběhu),
// G-efekty (zatmění / zčervenání), varování před pádem a terénem, kouřová stopa, exploze, zvuk motoru, vrtule a větru.
const AIR_AI = [
  { n: 'Pepa Vrtule', k: 0.9, col: '#ff8a6a', paint: 0x2a6ad8 },
  { n: 'Jarka Křidélko', k: 0.95, col: '#8fe38a', paint: 0xf0f0ea },
  { n: 'Láďa Looping', k: 1.0, col: '#8ac8ff', paint: 0x8a2ad8 },
];
const AIR_ASSIST = ['Realismus', 'Částečná', 'Plná'];
const AIR_SMOKE = [['Bílý', 0xffffff, 0], ['Červený', 0xff4a3a, 800], ['Modrý', 0x3a8aff, 800], ['Zelený', 0x3aff7a, 800], ['Žlutý', 0xffe03a, 800], ['Oranžový', 0xff8a1a, 1200], ['Fialový', 0xb04aff, 1500], ['Růžový', 0xff6ad0, 1500], ['Černý', 0x303034, 2500], ['Duhový', -1, 6000]];
// šampionáty: každý pohár je pro jednu třídu letadel (plane), poslední je otevřený (letíš tím, co máš vybrané); rounds = indexy tratí
const AIR_CUPS = [
  { n: 'Pohár Čmeláků', d: 'Cvičné hornoplošníky nízko nad vodou a mezi skalami. Všichni na stejném stroji.', lvl: 1, plane: 'cmelak', tier: 0.15, cnt: 5, prize: 1500, rounds: [0, 1, 0] },
  { n: 'Akrobatický pohár', d: 'Lehké Sokoly, ostré obraty a pylony. Vyhraje ten, kdo nepřetáhne.', lvl: 3, plane: 'sokol', tier: 0.35, cnt: 5, prize: 3000, rounds: [1, 0, 2] },
  { n: 'Stíhací liga', d: 'Závodní stíhačky s V12 v kaňonu. Šest set za hodinu mezi skalami.', lvl: 6, plane: 'strela', tier: 0.55, cnt: 5, prize: 5000, rounds: [0, 2, 1] },
  { n: 'Nadzvukový pohár', d: 'Proudové Blesky s forsáží. Brány se blíží rychleji, než stihneš mrknout.', lvl: 9, plane: 'blesk', tier: 0.75, cnt: 5, prize: 8000, rounds: [2, 1, 0] },
  { n: 'Velká cena pouště', d: 'Otevřená třída – letíš svým vybraným letadlem proti nejlepším pilotům.', lvl: 12, plane: null, tier: 0.95, cnt: 5, prize: 12000, rounds: [1, 2, 0] },
];
// vylepšení letadel – každé letadlo má vlastní díly (cena × třída letadla), kupují se postupně, nasadit jde kterýkoli koupený stupeň
const AIR_UPK = { cmelak: 1, sokol: 1.7, strela: 2.8, blesk: 4 };
const AIR_UPG = [
  { id: 'motor', n: 'Motor', ic: 'bolt', d: 'Víc koní = rychlejší rovinky a výstup.', jn: 'Turbína', jd: 'Víc tahu na sucho i s forsáží.',
    lv: [['Sériový', 0, 1], ['Vyladěný karburátor', 500, 1], ['Sportovní vačky', 1300, 3], ['Kompresor', 2800, 5], ['Závodní speciál', 5200, 8], ['Rekordní motor', 9000, 11]],
    jlv: [['Sériová', 0, 1], ['Vyladěné lopatky', 500, 1], ['Keramické lopatky', 1300, 3], ['Vyšší teplota turbíny', 2800, 5], ['Závodní řídicí jednotka', 5200, 8], ['Prototyp', 9000, 11]],
    fs: (i, k, j) => `+${Math.round((k - 1) * 100)} % ${j ? 'tahu' : 'výkonu'}`,
    fx: [1, 1.07, 1.14, 1.22, 1.31, 1.4], ap(P, k) { if (P.jet) { P.T *= k; P.AB *= k; } else P.P *= k; } },
  { id: 'prop', n: 'Vrtule', ic: 'gauge', d: 'Lepší tah z nízké rychlosti – rychlejší rozjezd a výlet ze zatáček.', jn: 'Dýza', jd: 'Stavitelná dýza: silnější forsáž a rychlejší roztočení.',
    lv: [['Dřevěná', 0, 1], ['Kompozitní', 700, 2], ['Stavitelná', 1800, 4], ['Závodní pětilistá', 4000, 7]],
    jlv: [['Pevná', 0, 1], ['Dvoupolohová', 700, 2], ['Stavitelná', 1800, 4], ['Vektorovaná', 4000, 7]],
    fs: (i, k, j) => j ? `forsáž +${i * 5} %, roztočení turbíny +${i * 25} %${i >= 3 ? ', vektorování tahu (ostřejší přitažení)' : ''}` : `+${Math.round(i * 7)} % tahu při rozjezdu a ve stoupání`,
    fx: [0, 1, 2, 3], ap(P, i) { if (P.jet) { P.AB *= 1 + i * 0.05; P.spool = 1 + i * 0.25; if (i >= 3) P.Cmde *= 1.15; } else { P.eta = Math.min(0.92, P.eta + i * 0.022); P.Vp *= 1 - i * 0.07; } } },
  { id: 'aero', n: 'Aerodynamika', ic: 'wind', d: 'Nižší odpor – vyšší maximálka a menší ztráta rychlosti v zatáčce.',
    lv: [['Sériová', 0, 1], ['Zapuštěné nýty', 400, 1], ['Kryty kol a spár', 1100, 3], ['Kapotáže a vyleštění', 2600, 6], ['Závodní úprava', 5000, 9]],
    fs: (i, k) => `−${Math.round((1 - k) * 100)} % odporu`,
    fx: [1, 0.95, 0.9, 0.85, 0.8], ap(P, k) { P.CD0 *= k; P.gearCD *= k; } },
  { id: 'light', n: 'Odlehčení', ic: 'scale', d: 'Lehčí letadlo zrychluje, zatáčí i stoupá líp.',
    lv: [['Sériové', 0, 1], ['Bez zbytečné výbavy', 600, 2], ['Kompozitové panely', 1700, 4], ['Uhlíkový drak', 4200, 8]],
    fs: (i, k) => `−${Math.round((1 - k) * 100)} % hmotnosti, lehčí na kniplu`,
    fx: [1, 0.96, 0.91, 0.86], ap(P, k) { P.m *= k; P.I = P.I.map(v => v * (0.5 + k * 0.5) * k); } },
  { id: 'ctrl', n: 'Řízení', ic: 'gamepad', d: 'Rychlejší výkrut a ostřejší reakce kniplu.',
    lv: [['Lanka', 0, 1], ['Táhla na ložiskách', 500, 2], ['Větší křidélka', 1400, 4], ['Hydraulický posilovač', 3000, 6], ['Fly-by-wire', 6000, 10]],
    fs: (i, k) => `+${Math.round((k - 1) * 100)} % rychlost výkrutu, ostřejší výšková a směrovka`,
    fx: [1, 1.1, 1.2, 1.32, 1.45], ap(P, k) { P.Clda *= k; P.Cmde *= 1 + (k - 1) * 0.6; P.Cndr *= 1 + (k - 1) * 0.5; } },
  { id: 'wing', n: 'Křídlo', ic: 'plane', d: 'Větší vztlak a pozdější odtržení proudu – ostřejší zatáčky bez pádu.',
    lv: [['Sériové', 0, 1], ['Vírové generátory', 800, 3], ['Sloty náběžné hrany', 2000, 5], ['Závodní profil', 4500, 9]],
    fs: (i) => `+${i * 4} % vztlaku, pád o ${(i * 0.86).toFixed(1).replace('.', ',')}° později`,
    fx: [0, 1, 2, 3], ap(P, i) { P.CLa *= 1 + i * 0.04; P.aStall += i * 0.015; } },
  { id: 'frame', n: 'Drak', ic: 'shield', d: 'Pevnější konstrukce snese větší přetížení – asistence pustí víc G.',
    lv: [['Sériový', 0, 1], ['Vyztužený nosník', 900, 3], ['Ocelové kování', 2200, 6], ['Titanový drak', 4800, 10]],
    fs: (i) => `+${i} G pro asistenci, konstrukce snese +${(i * 1.2).toFixed(1).replace('.', ',')} G`,
    fx: [0, 1, 2, 3], ap(P, i) { P.nLim += i; P.nMax += i * 1.2; } },
  { id: 'gsuit', n: 'G-oblek', ic: 'user', d: 'Zatmění před očima přijde až při vyšším přetížení.',
    lv: [['Bez obleku', 0, 1], ['Dýchací technika', 400, 2], ['Anti-G kalhoty', 1200, 4], ['Plný anti-G oblek', 2800, 7]],
    fs: (i) => `zatmění o ${i} G později`,
    fx: [0, 1, 2, 3], ap(P, i) { P.gSuit = (P.gSuit || 0) + i; } },
  { id: 'boost', n: 'Boost', ic: 'flame', d: 'Oxid dusný do motoru: klávesa B = 4 s tahu navíc. Láhve se plní před každým závodem.', jn: 'Vstřik vody', jd: 'Vstřik vody a metanolu do turbíny: klávesa B = 4 s tahu navíc.',
    lv: [['Žádný', 0, 1], ['1 láhev N₂O', 900, 2], ['2 láhve N₂O', 2200, 5], ['3 láhve, závodní ventil', 4800, 9]],
    jlv: [['Žádný', 0, 1], ['1 nádrž', 900, 2], ['2 nádrže', 2200, 5], ['3 nádrže, závodní čerpadlo', 4800, 9]],
    fs: (i) => `${i}× na závod · 4 s · tah +${30 + i * 5} %`,
    fx: [0, 1, 2, 3], ap(P, i) { P.boostN = i; P.boostK = 1.3 + i * 0.05; P.boostDur = 4; } },
];
const AIR_CHALL = [
  { id: 'gates', n: 'Proleť brány', g: [100, 800, 3000], r: [150, 750, 2700] },
  { id: 'wins', n: 'Vyhraj závod proti AI', g: [1, 10, 40], r: [300, 1200, 3600] },
  { id: 'clean', n: 'Dolet bez penalizace', g: [1, 10, 30], r: [300, 900, 2700] },
  { id: 'km', n: 'Nalétej kilometry v závodech', g: [50000, 500000, 2000000], r: [150, 900, 3150], f: (v) => Math.floor(v / 1000) + ' km' },
  { id: 'speed', n: 'Nejvyšší rychlost', g: [300, 650, 1200], r: [300, 1200, 3600], f: (v) => Math.floor(v) + ' km/h' },
  { id: 'gmax', n: 'Přetížení v zatáčce', g: [5, 8, 11], r: [150, 600, 2250], f: (v) => v.toFixed(1).replace('.', ',') + ' G' },
  { id: 'pbs', n: 'Rekordy (trať × letadlo)', g: [1, 4, 12], r: [300, 1200, 3600] },
  { id: 'cups', n: 'Vyhraj šampionát', g: [1, 3, 5], r: [900, 2700, 6600] },
  { id: 'parts', n: 'Kup vylepšení letadel', g: [3, 15, 40], r: [300, 1200, 3500] },
];
const AIR_PROG = { id: 'air', cur: 'Kč', chall: AIR_CHALL, cups: AIR_CUPS, scName: 'Čas',
  roundName: (ti) => AIR_TRACKS[ti].name, roundShort: (ti) => AIR_TRACKS[ti].name.split(' ').pop(), fmtSc: (t) => t < 0 || !isFinite(t) ? 'nedoletěl' : Air.fmt(t),
  rivalInfo: null, cupHint: 'Tři závody, každý pilot na stejném typu letadla (kromě Velké ceny). Body za umístění (10 · 7 · 5 · 4 · 3 · 2) se sčítají, penalizace za brány se připočítávají k času.' };
const Air = {
  active: false, mode: null, paused: false,
  load() {
    this.sv = Object.assign({ plane: 'cmelak', paint: 0, track: 0, assist: 2, cam: 'chase', yoke: false, smoke: true, pb: {}, money: 0, xp: 0, lvl: 1, smk: 0, smkOwn: [0], up: {} }, U.store.get('pj_air', {}));
    if (!this.sv.up || typeof this.sv.up !== 'object') this.sv.up = {};
    if (!Array.isArray(this.sv.smkOwn)) this.sv.smkOwn = [0];
    if (!PLANES[this.sv.plane]) this.sv.plane = 'cmelak';
  },
  store() { U.store.set('pj_air', this.sv); },
  xpNeed(l) { return Math.round(200 * Math.pow(l, 1.35)); },
  addXp(n) { const sv = this.sv, ups = []; sv.xp += n; while (sv.xp >= this.xpNeed(sv.lvl)) { sv.xp -= this.xpNeed(sv.lvl); sv.lvl++; const b = 100 * sv.lvl; sv.money += b; ups.push([sv.lvl, b]); } return ups; },
  // vylepšení: stav letadla { own: {kat: nejvyšší koupený}, eq: {kat: nasazený} }
  upS(id) { const u = this.sv.up; if (!u[id]) u[id] = { own: {}, eq: {} }; return u[id]; },
  upLv(c, P) { return P.jet && c.jlv ? c.jlv : c.lv; },
  upPrice(c, i, id) { return Math.round(this.upLv(c, PLANES[id])[i][1] * AIR_UPK[id] * 0.5 / 50) * 50; },
  // upravená kopie parametrů letadla podle nasazených dílů (eq může přepsat jiný výběr – náhled v obchodě)
  pm(id, eq) {
    const B = PLANES[id], P = Object.assign({}, B, { I: B.I.slice() }), E = eq || (this.sv && this.sv.up[id] ? this.sv.up[id].eq : {}) || {};
    for (const c of AIR_UPG) { const i = E[c.id] | 0; if (i > 0) c.ap(P, c.fx[i]); }
    P.Vrace = B.Vrace * Math.sqrt(this.vmax(id, P) / this.vmax(id));   // AI a respawn letí úměrně rychleji
    return P;
  },
  upCount(id) { const s = this.sv.up[id]; return s ? Object.values(s.eq).reduce((a, b) => a + (b | 0), 0) : 0; },
  smokeHex(i, t) { const s = AIR_SMOKE[i] || AIR_SMOKE[0]; return s[1] >= 0 ? s[1] : new THREE.Color().setHSL(((t || 0) * 0.12) % 1, 0.9, 0.6).getHex(); },
  fmt(t) { if (!isFinite(t)) return '—'; const m = Math.floor(t / 60), s = t - m * 60; return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`; },
  esc(t) { return String(t).replace(/[<>&"]/g, ''); },
  // odhad maximální rychlosti ve vodorovném letu (tah = odpor)
  vmax(id, Pm) {
    const P = Pm || PLANES[id];
    for (let V = P.jet ? this.vstall(id, P) * 1.2 : 20; V < 500; V += 0.5) {
      const qd = 0.5 * AIR_RHO * V * V, CL = P.m * AIR_G / (qd * P.S), D = qd * P.S * (P.CD0 + P.gearCD * (P.retract ? 0 : 1) + CL * CL / (Math.PI * P.b * P.b / P.S * P.e) + (P.jet ? 0.03 * U.smooth(280, 345, V) : 0));
      if ((P.jet ? P.AB : P.P * P.eta / Math.max(V, P.Vp)) < D) return V;
    }
    return 500;
  },
  vstall(id, Pm) { const P = Pm || PLANES[id]; return Math.sqrt(2 * P.m * AIR_G / (AIR_RHO * P.S * (P.CL0 + P.CLa * P.aStall))); },

  // ---------------------------------------------------------------- scéna
  ensureScene(ti) {
    if (this.scene && this.ti === ti) return;
    if (this.scene) this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    const T = AIR_TRACKS[ti];
    const sc = this.scene = new THREE.Scene(); this.ti = ti;
    sc.background = new THREE.Color(T.sky); sc.fog = new THREE.Fog(T.fog, 900, 4200);
    sc.add(new THREE.HemisphereLight(0xeaf4ff, 0x7a6a50, 0.62));
    const sun = this.sun = new THREE.DirectionalLight(0xfff2dc, 1.05);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera; c.left = -70; c.right = 70; c.top = 70; c.bottom = -70; c.near = 1; c.far = 900; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.08;
    sc.add(sun); sc.add(sun.target);
    this.sunDir = new THREE.Vector3(0.45, 0.8, 0.35).normalize();
    this.course = AirCourse.build(ti); this.course.sunDir = this.sunDir;
    AirCourse.mesh(this.course, sc);
    if (!this.cam) { this.cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.3, 12000); }
    sc.add(this.cam);
    this.fx = new AirFx(sc);
    this.racers = []; this.mapBg = null;
  },
  env(x, z) {
    const c = this.course;
    const e = this._env || (this._env = { wind: new THREE.Vector3(), height: (xx, zz) => this.course.height(xx, zz), normal: (xx, zz, o) => this.course.normal(xx, zz, o), water: null, agl: 100, overWater: false, gnd: 0 });
    e.water = c.water; e.overWater = c.overWater(x, z); e.gnd = c.height(x, z);
    // turbulence: jemné poryvy, v kaňonu silnější
    const t = performance.now() / 1000, k = (c.T.biome === 'canyon' ? 1.6 : 1) * (this.sv.assist === 2 ? 0.5 : 1);
    e.wind.set(U.vnoise(t * 0.35, 1.7, 3) * 2.2 * k, U.vnoise(t * 0.6, 4.1, 9) * 1.2 * k, U.vnoise(t * 0.3, 8.3, 5) * 2.2 * k);
    return e;
  },

  // ---------------------------------------------------------------- hangár (menu)
  enter() {
    this.load(); this.active = true; this.mode = 'menu'; this.paused = false;
    Sfx.init();
    $('menu').style.display = 'none'; $('race').style.display = 'none'; $('airHud').style.display = 'none'; $('airPause').style.display = 'none';
    $('airMenu').style.display = 'flex';
    Sfx.engine({ rpm: 0, throttle: 0, running: false, speed: 0, slip: 0, wspin: 0, lock: 0, onRoad: true, inCar: false, dist: 99, lay: 'i4', cyl: 4 });
    this.demo(); ModeProg.fillShelf(this.hgShelf, this.sv, AIR_PROG);
    this.renderMenu();
  },
  startCup() {
    const C = ModeProg.cur(this.sv, AIR_PROG); if (!C) return this.enter();
    this.sv.track = C.round; this.store();
    this.start('cup');
  },
  exit() {
    if (!this.active) return;
    this.active = false; this.mode = null;
    $('airMenu').style.display = 'none'; $('airHud').style.display = 'none'; $('airPause').style.display = 'none';
    this.sndOff();
    if (document.pointerLockElement) document.exitPointerLock();
  },
  toMenu() { this.exit(); if (Net.active && Net.inRace) { Net.endRace(); this.net = false; } $('menu').style.display = 'flex'; },
  // hangár v menu: vybrané letadlo stojí na kolech, kamera ho pomalu obchází (jako auto v garážích ostatních módů)
  demo() {
    if (!this.hg) this.buildHangar();
    const H = this.hg;
    if (H.m) { H.sc.remove(H.m.root); H.m.root.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    const sv = this.sv, m = H.m = PlaneModel.build(sv.plane, AIR_PAINTS[sv.paint]);
    m.root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    PlaneModel.pose(m, { da: 0, de: 0, dr: 0, flaps: 0, rpm: 0, gearPos: 1, comp: [0, 0, 0] }, 0);
    // na podlahu: náklon podle podvozku (ostruhové kolo vzadu = nos nahoru, příďové kolo = rovně), nejnižší kolo na zemi
    const g = PlaneModel.gearPts(sv.plane), mainY = g[0].p[1], tailY = g[2].p[1], dz = g[2].p[2] - g[0].p[2];
    const pitch = Math.abs(dz) > 0.01 ? Math.atan((tailY - mainY) / dz) : 0;
    m.root.quaternion.setFromEuler(new THREE.Euler(pitch, 0, 0, 'YXZ'));
    let lo = Infinity; const v = new THREE.Vector3();
    for (const q of g) { v.set(q.p[0], q.p[1], q.p[2]).applyQuaternion(m.root.quaternion); lo = Math.min(lo, v.y); }
    m.root.position.set(0, -lo + 0.02, 0);
    H.sc.add(m.root);
    H.size = Math.max(m.L || 8, (m.half || 5) * 2);
    if (H.tv) H.tv(PLANES[sv.plane].name.toUpperCase(), AIR_TRACKS[sv.track].name);
  },
  buildHangar() {
    const sc = new THREE.Scene(), H = this.hg = { sc, yaw: 0.9 };
    sc.background = new THREE.Color(0x0e141c); sc.fog = new THREE.Fog(0x0e141c, 45, 110);
    sc.add(new THREE.HemisphereLight(0xdfe9ff, 0x3a342c, 0.6));
    const key = new THREE.SpotLight(0xfff2dc, 1.25, 90, 0.75, 0.55, 1); key.position.set(-10, 17, 12); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; sc.add(key); sc.add(key.target);
    const door = new THREE.DirectionalLight(0xffd8a8, 0.55); door.position.set(4, 6, -30); sc.add(door);
    const W = 21, D = 24, Hh = 11;
    const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
    const add = (geo, mat, x, y, z, rx, ry) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx || 0, ry || 0, 0); o.receiveShadow = true; sc.add(o); return o; };
    const box = (w, h, d, c, x, y, z, ry) => { const o = add(new THREE.BoxGeometry(w, h, d), U.mat(c), x, y, z, 0, ry); o.castShadow = true; return o; };
    // betonová podlaha se žlutým značením a skvrnami od oleje
    const flT = cv(512, 512, (g, w, h) => {
      g.fillStyle = '#8a8680'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const v = 120 + Math.random() * 30; g.fillStyle = `rgba(${v},${v - 3},${v - 8},.35)`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.strokeStyle = 'rgba(40,38,34,.5)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); }
      for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(20,18,14,${0.08 + Math.random() * 0.12})`; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 10 + Math.random() * 40, 8 + Math.random() * 25, Math.random() * 3, 0, 7); g.fill(); }
    });
    flT.wrapS = flT.wrapT = THREE.RepeatWrapping; flT.repeat.set(5, 5);
    add(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshLambertMaterial({ map: flT }), 0, 0, 0, -Math.PI / 2);
    const yl = new THREE.MeshBasicMaterial({ color: 0xe8b81a });
    add(new THREE.RingGeometry(9.2, 9.45, 64), yl, 0, 0.012, 0, -Math.PI / 2);
    for (let i = 0; i < 12; i++) add(new THREE.PlaneGeometry(0.3, 1.4), yl, 0, 0.012, -11 - i * 2.4, -Math.PI / 2);
    // obloukový strop z vlnitého plechu s příhradovými nosníky
    const tinT = cv(256, 64, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 96 + Math.sin(x / w * Math.PI * 16) * 26; g.fillStyle = `rgb(${v},${v + 4},${v + 10})`; g.fillRect(x, 0, 1, h); } });
    tinT.wrapS = tinT.wrapT = THREE.RepeatWrapping; tinT.repeat.set(3, 6);
    const roof = add(new THREE.CylinderGeometry(W, W, D * 2, 40, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshLambertMaterial({ map: tinT, side: THREE.BackSide }), 0, 0, 0, Math.PI / 2, 0);
    roof.scale.set(1, 1, Hh / W);
    const steel = U.mat(0x3a4048);
    for (let z = -D + 4; z <= D - 2; z += 8) for (let k = 0; k < 20; k++) {
      const a0 = k / 20 * Math.PI, a1 = (k + 1) / 20 * Math.PI, x0 = Math.cos(a0) * (W - 0.3), y0 = Math.sin(a0) * (Hh - 0.3), x1 = Math.cos(a1) * (W - 0.3), y1 = Math.sin(a1) * (Hh - 0.3);
      const L = Math.hypot(x1 - x0, y1 - y0), o = box(L + 0.05, 0.35, 0.3, 0x3a4048, (x0 + x1) / 2, (y0 + y1) / 2, z); o.rotation.z = Math.atan2(y1 - y0, x1 - x0); o.material = steel;
    }
    // zářivky pod stropem
    const lampM = new THREE.MeshBasicMaterial({ color: 0xfff6e0 });
    for (let z = -D + 4; z <= D - 2; z += 8) for (const x of [-7, 0, 7]) { const yy = Math.sqrt(Math.max(0, 1 - (x / W) ** 2)) * Hh - 1.4; box(2.2, 0.12, 0.4, 0x2a2a2a, x, yy, z); add(new THREE.BoxGeometry(2.0, 0.05, 0.25), lampM, x, yy - 0.08, z); }
    // zadní stěna s nápisem, otevřená vrata vpředu (za nimi světlo z letiště)
    const back = add(new THREE.PlaneGeometry(W * 2, Hh), new THREE.MeshLambertMaterial({ color: 0x4a4e54 }), 0, Hh / 2, D);
    back.rotation.y = Math.PI;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 2), new THREE.MeshBasicMaterial({ map: U.textTexture('HANGÁR 3', 512, 102, '#1a2230', '#ffd060') })); sign.position.set(0, 7.2, D - 0.05); sign.rotation.y = Math.PI; sc.add(sign);
    const sky = cv(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5a9ade'); gr.addColorStop(0.62, '#f4d8a8'); gr.addColorStop(0.64, '#c89a62'); gr.addColorStop(1, '#8a6a46'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#5a6a7a'; g.beginPath(); g.moveTo(0, h * 0.63); for (let x = 0; x <= w; x += 16) g.lineTo(x, h * (0.56 + Math.sin(x * 0.03) * 0.03 + Math.sin(x * 0.011) * 0.04)); g.lineTo(w, h * 0.63); g.fill();
      g.fillStyle = '#3a3a3e'; g.fillRect(0, h * 0.7, w, h * 0.12); g.fillStyle = '#e8e8e0'; for (let x = 0; x < w; x += 40) g.fillRect(x, h * 0.755, 22, 3);
    });
    const front = add(new THREE.PlaneGeometry(W * 2, Hh), new THREE.MeshBasicMaterial({ map: sky, fog: false }), 0, Hh / 2, -D);
    for (const s of [-1, 1]) { const dr = box(W * 0.55, Hh * 0.98, 0.4, 0x5a626c, s * (W - W * 0.3), Hh * 0.49, -D + 0.8); dr.material = new THREE.MeshLambertMaterial({ map: tinT, color: 0x8a96a4 }); }
    // vybavení: vozík s nářadím, sudy s palivem, schůdky, kužely, zakládací klíny, hasicí přístroj
    const props = new THREE.Group(); sc.add(props);
    const P = (o) => { props.add(o); o.castShadow = true; o.receiveShadow = true; return o; };
    const mk = (geo, c, x, y, z, ry) => { const o = new THREE.Mesh(geo, U.mat(c)); o.position.set(x, y, z); o.rotation.y = ry || 0; return P(o); };
    mk(new THREE.BoxGeometry(1.6, 0.9, 0.7), 0xc0281e, -12, 0.65, 8, 0.3); mk(new THREE.BoxGeometry(1.5, 0.08, 0.65), 0x222222, -12, 1.14, 8, 0.3);
    for (const [x, z] of [[-12.6, 7.8], [-11.4, 8.3]]) mk(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 10), 0x111111, x, 0.1, z);
    for (const [x, z, c] of [[13, 10, 0x2a6ad8], [14.1, 10.4, 0x2a6ad8], [13.5, 11.3, 0xd85a1a], [14.6, 11.6, 0x2a6ad8]]) { mk(new THREE.CylinderGeometry(0.42, 0.42, 1.25, 16), c, x, 0.63, z); mk(new THREE.TorusGeometry(0.42, 0.03, 6, 16), 0x222222, x, 1.0, z).rotation.x = Math.PI / 2; }
    for (let i = 0; i < 4; i++) mk(new THREE.BoxGeometry(1.1, 0.12, 0.45), 0xb8bcc0, 11, 0.2 + i * 0.35, -6 + i * 0.4).position.y = 0.06 + i * 0.32;
    for (const s of [-1, 1]) mk(new THREE.BoxGeometry(0.08, 1.6, 0.08), 0xb8bcc0, 11 + s * 0.52, 0.8, -5.2);
    for (const [x, z] of [[-8, -12], [-6.5, -14], [8, -12], [6.5, -14]]) { mk(new THREE.ConeGeometry(0.28, 0.75, 14), 0xff6a10, x, 0.38, z); mk(new THREE.CylinderGeometry(0.22, 0.25, 0.1, 14), 0xf0f0f0, x, 0.42, z); }
    mk(new THREE.CylinderGeometry(0.16, 0.16, 0.6, 12), 0xd01a10, -16, 0.3, 14);
    // televize na stěně: jméno letadla a trať
    const tvC = document.createElement('canvas'); tvC.width = 512; tvC.height = 256; const tvT = new THREE.CanvasTexture(tvC);
    const tv = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), new THREE.MeshBasicMaterial({ map: tvT })); tv.position.set(-9, 4.2, D - 0.08); tv.rotation.y = Math.PI; sc.add(tv);
    H.tv = (a, b) => {
      const g = tvC.getContext('2d'); g.fillStyle = '#0a1420'; g.fillRect(0, 0, 512, 256); g.strokeStyle = '#3a88e0'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 248);
      g.fillStyle = '#a8d0ff'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.fillText('PŘIPRAVENO K LETU', 256, 60);
      g.fillStyle = '#fff'; g.font = 'bold 54px Arial'; g.fillText(a, 256, 140); g.fillStyle = '#ffd060'; g.font = '30px Arial'; g.fillText(b, 256, 205); tvT.needsUpdate = true;
    };
    this.hangarFill(sc, W, D, Hh, tinT);
    this.hgShelf = ModeProg.shelf(sc, { x: -3.5, y: 1.0, z: 23.3, ry: Math.PI });   // síň slávy u zadní stěny
    H.cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.1, 300);
    // kamera jako v garážích: táhni myší = otáčení, kolečko = přiblížení
    H.pitch = 0.16; H.zoom = 1;
    const c = Game.renderer.domElement;
    c.addEventListener('pointerdown', (e) => { if (this.active && this.mode === 'menu') H.drag = [e.clientX, e.clientY]; });
    addEventListener('pointerup', () => { H.drag = null; });
    addEventListener('pointermove', (e) => {
      if (!this.active || this.mode !== 'menu' || !H.drag) return;
      H.yaw -= (e.clientX - H.drag[0]) * 0.007; H.pitch = U.clamp(H.pitch + (e.clientY - H.drag[1]) * 0.0035, 0.0, 1.2);
      H.drag = [e.clientX, e.clientY]; H.idle = 0;
    });
    c.addEventListener('wheel', (e) => { if (this.active && this.mode === 'menu') { H.zoom = U.clamp(H.zoom + e.deltaY * 0.0008, 0.45, 1.25); H.idle = 0; } }, { passive: true });
  },
  // vybavení hangáru: kancelář, regály s bednami, ponk, vrtule na zdi, hvězdicový motor, cisterna, tahač, náhradní křídlo,
  // palety, pneumatiky, hadice, praporky pod stropem. Pevné věci = jeden slitý mesh.
  hangarFill(sc, W, D, Hh, tinT) {
    const S = new U.Merger(), G = {};
    const unit = (k, mk) => G[k] || (G[k] = mk());
    const cylG = (seg) => unit('c' + seg, () => new THREE.CylinderGeometry(1, 1, 1, seg).toNonIndexed());
    const box = (w, h, d, x, y, z, c, ry, rx, rz) => S.addBox(w, h, d, x, y, z, ry || 0, c, rx, rz);
    const cyl = (r, h, x, y, z, c, rx, rz, seg, ry) => S.add(cylG(seg || 14), U.compose(x, y, z, rx || 0, ry || 0, rz || 0, r, h, r), c);
    const tire = (x, y, z, r) => S.add(unit('tire', () => new THREE.TorusGeometry(0.32, 0.15, 6, 16).toNonIndexed()), U.compose(x, y, z, Math.PI / 2, 0, 0, r || 1, r || 1, r || 1), 0x1a1a1c);
    // kancelář v pravém zadním rohu (s rozsvíceným oknem)
    box(7, 3.2, 3.4, 13.5, 1.6, 21.6, 0xd8d2c4); box(7.2, 0.2, 3.6, 13.5, 3.3, 21.6, 0x3a4048);
    box(0.9, 2.1, 0.06, 11, 1.05, 19.88, 0x4a5a6a); box(0.06, 0.06, 0.06, 11.3, 1.05, 19.84, 0xd8dcdf);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), new THREE.MeshBasicMaterial({ color: 0xffe6a8 })); win.position.set(14.3, 1.9, 19.88); win.rotation.y = Math.PI; sc.add(win);
    for (let i = 0; i < 4; i++) box(0.05, 1.2, 0.04, 12.8 + i * 1.0, 1.9, 19.86, 0x3a4048);
    box(3.2, 0.08, 0.1, 14.3, 2.52, 19.85, 0x3a4048); box(3.2, 0.08, 0.1, 14.3, 1.28, 19.85, 0x3a4048);
    // regály s bednami podél zadní stěny vlevo
    for (let r = 0; r < 2; r++) {
      const x0 = -15 + r * 4.6;
      for (const y of [0.1, 1.3, 2.5, 3.7]) box(4.2, 0.08, 1.2, x0, y, 22.6, 0xe07a1a);
      for (const dx of [-2.05, 2.05]) box(0.1, 4.0, 1.2, x0 + dx, 2.0, 22.6, 0x2a5aa8);
      for (let lv = 0; lv < 3; lv++) for (let k = 0; k < 3; k++) {
        if ((r * 7 + lv * 3 + k) % 5 === 4) continue;
        const w = 0.8 + ((lv + k + r) % 3) * 0.25, h = 0.55 + ((lv * 2 + k) % 3) * 0.15;
        box(w, h, 0.9, x0 - 1.3 + k * 1.3, 0.14 + lv * 1.2 + h / 2, 22.6, [0x9a7a4a, 0x7a8a5a, 0x8a6a3a, 0x5a6a7a][(lv + k + r) % 4]);
      }
    }
    // vrtule na zadní stěně
    cyl(0.25, 0.3, 3, 4.6, 23.85, 0x3a3a3a, Math.PI / 2);
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 0.3; box(0.28, 1.9, 0.06, 3 + Math.sin(a) * 1.0, 4.6 + Math.cos(a) * 1.0, 23.8, 0x6a4a2a, 0, 0, -a); box(0.3, 0.25, 0.07, 3 + Math.sin(a) * 1.85, 4.6 + Math.cos(a) * 1.85, 23.78, 0xe8b81a, 0, 0, -a); }
    // ponk s nářadím a skříňky u levé stěny
    box(5, 0.1, 1.0, -18.4, 1.0, 12, 0x6a4a2a, Math.PI / 2); box(4.8, 0.06, 0.9, -18.4, 0.35, 12, 0x2a2a2e, Math.PI / 2);
    for (const z of [9.7, 14.3]) box(0.9, 1.0, 0.1, -18.4, 0.5, z, 0x2a2a2e);
    box(0.06, 1.6, 5, -19.35, 2.0, 12, 0x3a3440);
    for (let i = 0; i < 12; i++) { const len = 0.25 + (i * 37 % 5) * 0.07; box(0.04, len, 0.06, -19.28, 2.3 - len / 2 + 0.4, 9.9 + i * 0.38, [0xb8bcc0, 0xc0281e, 0xe0a020, 0x2a6ad8][i % 4]); }
    box(0.5, 0.35, 0.3, -18.3, 1.22, 10.4, 0x2a6ad8); cyl(0.13, 0.32, -18.5, 1.2, 13.4, 0xe0701a); cyl(0.09, 0.28, -18.2, 1.19, 13.7, 0x2a8a3a);
    for (let i = 0; i < 4; i++) { box(0.6, 2.0, 0.6, -18.7, 1.0, 16 + i * 0.65, i % 2 ? 0x3a6a4a : 0x346048); box(0.02, 0.3, 0.05, -18.38, 1.2, 16.2 + i * 0.65, 0xd8dcdf); }
    // náhradní křídlo na kozách (levá strana vpředu)
    box(1.5, 0.22, 7, -17.2, 1.15, -6, 0xd8d2c4); box(1.5, 0.05, 1.2, -17.2, 1.28, -9, 0xc0281e);
    for (const z of [-8.5, -3.5]) { box(1.2, 0.08, 0.1, -17.2, 1.0, z, 0x3a3a3a); for (const dx of [-0.5, 0.5]) box(0.08, 1.0, 0.08, -17.2 + dx, 0.5, z, 0x3a3a3a, 0, 0, dx * 0.3); }
    // hvězdicový motor na stojanu (pravá strana)
    box(1.2, 0.08, 1.2, 18, 0.04, 3, 0xe0701a); box(0.12, 1.1, 0.12, 18, 0.6, 3, 0xe0701a);
    cyl(0.35, 0.6, 18, 1.4, 3, 0x5a5e64, Math.PI / 2, 0, 12);
    for (let i = 0; i < 7; i++) { const a = i * Math.PI * 2 / 7; cyl(0.13, 0.55, 18 + Math.sin(a) * 0.5, 1.4 + Math.cos(a) * 0.5, 3.1, 0x8a8e94, 0, -a, 10); }
    // cisterna s palivem na podvozku (pravá strana)
    cyl(1.0, 5.2, 18.2, 1.55, -7, 0xd8d8d0, Math.PI / 2, 0, 18); box(1.8, 0.2, 5.6, 18.2, 0.55, -7, 0x2a2a2e);
    for (const z of [-9, -5]) for (const dx of [-0.85, 0.85]) cyl(0.38, 0.3, 18.2 + dx, 0.38, z, 0x18181a, 0, Math.PI / 2, 14);
    box(0.06, 0.4, 3.4, 17.18, 1.6, -7, 0xc0281e); box(0.1, 0.1, 1.6, 18.2, 0.5, -10.3, 0x2a2a2e);
    cyl(0.35, 0.25, 17.0, 0.5, -4, 0x1a1a1a, Math.PI / 2, 0, 16);   // buben s hadicí
    // tahač letadel u vrat
    box(1.6, 0.6, 2.6, 15.5, 0.65, -17, 0xe8b81a); box(1.2, 0.6, 1.0, 15.5, 1.2, -17.6, 0xe8b81a); box(1.0, 0.08, 0.6, 15.5, 1.15, -16.7, 0x222222);
    for (const [dx, dz] of [[-0.85, -17.9], [0.85, -17.9], [-0.85, -16.1], [0.85, -16.1]]) cyl(0.34, 0.3, 15.5 + dx, 0.34, dz, 0x18181a, 0, Math.PI / 2, 14);
    box(0.1, 0.1, 1.6, 15.5, 0.45, -15.0, 0x2a2a2e);
    // palety a bedny v levém předním rohu
    for (let i = 0; i < 4; i++) box(1.2, 0.14, 1.0, -17, 0.07 + i * 0.15, -17, 0x8a6a3a);
    box(1.0, 0.8, 0.9, -17, 1.0, -17, 0x7a8a5a); box(0.8, 0.5, 0.7, -16.9, 1.65, -17, 0x9a7a4a);
    box(1.1, 0.7, 1.0, -15.5, 0.35, -18.5, 0x5a6a7a); box(1.0, 0.6, 0.9, -15.6, 1.0, -18.5, 0x5a6a7a);
    // pneumatiky podvozku
    for (let i = 0; i < 4; i++) tire(-17.5, 0.16 + i * 0.3, 4.5, 1.1);
    for (let i = 0; i < 3; i++) tire(-16.7, 0.16 + i * 0.3, 5.3, 1.1);
    const m = S.build(U.vcMat); sc.add(m);
    // praporky pod stropem
    const fm = [0xc0281e, 0xf2f2f2, 0x2a6ad8].map(c => new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
    for (const z of [-10, 10]) for (let i = 0; i < 24; i++) {
      const t = (i + 0.5) / 24, x = -16 + t * 32, y = Math.sqrt(Math.max(0, 1 - (x / W) ** 2)) * Hh - 2.2 - Math.sin(t * Math.PI) * 1.2;
      const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.25, 0, 0, 0.25, 0, 0, 0, -0.5, 0], 3));
      const f = new THREE.Mesh(tri, fm[i % 3]); f.position.set(x, y, z); sc.add(f);
    }
    // plakát na zadní stěně
    const pc = document.createElement('canvas'); pc.width = 256; pc.height = 352; const g = pc.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 352); gr.addColorStop(0, '#5a9ade'); gr.addColorStop(1, '#f4d8a8'); g.fillStyle = gr; g.fillRect(0, 0, 256, 352);
    Ic.draw(g, 'plane', 58, 90, 140, '#1a2230', 1.6); g.fillStyle = '#1a2230'; g.textAlign = 'center'; g.font = 'bold 34px Arial'; g.fillText('AIR RACE', 128, 60); g.font = 'bold 20px Arial'; g.fillText('PYLONY · KAŇONY', 128, 320);
    const pt = new THREE.CanvasTexture(pc); const po = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.5), new THREE.MeshLambertMaterial({ map: pt })); po.position.set(-4, 3.6, D - 0.06); po.rotation.y = Math.PI; sc.add(po);
  },
  hangarFrame(dt) {
    const H = this.hg, cam = H.cam, r = H.size || 9;
    H.idle = (H.idle || 0) + dt;
    if (H.idle > 4 && !H.drag) H.yaw += dt * 0.1;
    const d = Math.min(19, (r * 1.3 + 7) * H.zoom), a = H.yaw;
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
    cam.position.set(Math.sin(a) * Math.cos(H.pitch) * d, 1.2 + Math.sin(H.pitch) * d, Math.cos(a) * Math.cos(H.pitch) * d);
    { const x = cam.position.x / 21, roof = Math.sqrt(Math.max(0, 1 - x * x)) * 11 - 0.8; if (cam.position.y > roof) cam.position.y = Math.max(0.6, roof); }   // ne nad oblouk střechy
    cam.lookAt(0, 1.2 + r * 0.04, 0);
    if (H.m) PlaneModel.pose(H.m, { da: 0, de: 0, dr: 0, flaps: 0, rpm: 0, gearPos: 1, comp: [0, 0, 0] }, dt);
    const rd = Game.renderer; rd.shadowMap.needsUpdate = true; rd.render(H.sc, cam);
  },
  renderMenu() {
    const sv = this.sv, P = PLANES[sv.plane];
    let h = '<div class="amHead mHead"><h2>' + Ic('plane') + ' LETECKÉ ZÁVODY</h2><span>Brány, pylony a kaňony · realistický letový model</span></div><div class="amSide amL">';
    const lt = this.lt || 'plane';
    h += `<div class="mpTabs amLt"><button class="gTab${lt === 'plane' ? ' on' : ''}" data-ap="lt:plane">${Ic('plane')} Letadlo</button><button class="gTab${lt === 'upg' ? ' on' : ''}" data-ap="lt:upg">${Ic('wrench')} Vylepšení${this.upCount(sv.plane) ? ' · ' + this.upCount(sv.plane) : ''}</button><button class="gTab${lt === 'look' ? ' on' : ''}" data-ap="lt:look">${Ic('star')} Vzhled</button></div>`;
    if (lt === 'plane') h += '<h3>Letadlo</h3><div class="amCards">' + PLANE_IDS.map(id => {
      const q = this.pm(id), vm = this.vmax(id, q) * 3.6, vs = this.vstall(id, q) * 3.6, uc = this.upCount(id);
      return `<button class="amCard${sv.plane === id ? ' on' : ''}" data-ap="plane:${id}"><b>${q.name}</b> <span class="amCls">${q.cls}${uc ? ` · ${Ic('wrench')} ${uc}` : ''}</span><br><span>${q.desc}</span><div class="amSt">${q.jet ? `${Ic('flame')} ${Math.round(q.AB / 1000)} kN` : `${Ic('bolt')} ${Math.round(q.P / 1000 * 1.36)} k`} · ${Ic('scale')} ${Math.round(q.m)} kg · ⇢ ${Math.round(vm)} km/h · pád ${Math.round(vs)} km/h · ${+q.nMax.toFixed(1)} G</div></button>`;
    }).join('') + '</div>';
    else if (lt === 'upg') h += this.upgHtml();
    const need = this.xpNeed(sv.lvl);
    h = h.replace('<div class="amSide amL">', `<div class="amSide amL"><div class="dmProf"><div class="gLvl">${sv.lvl}</div><div><b>${this.esc(Game.nick())}</b> · pilot level ${sv.lvl}<div class="gXp"><i style="width:${Math.min(100, sv.xp / need * 100)}%"></i></div><span>${sv.xp} / ${need} XP${ModeProg.readyNote(sv, AIR_PROG)}</span></div><div class="dmMoney">${Ic('coins')} <b>${(sv.money || 0).toLocaleString('cs-CZ')} Kč</b></div></div>`);
    if (lt === 'look') h += '<h3>Barva</h3><div class="amPaints">' + AIR_PAINTS.map((c, i) => `<button class="amPaint${sv.paint === i ? ' on' : ''}" data-ap="paint:${i}" style="background:#${(c === null ? P.col : c).toString(16).padStart(6, '0')}"></button>`).join('') + '</div>';
    if (lt === 'look') h += '<h3>Barva kouře</h3><div class="amPaints">' + AIR_SMOKE.map(([n, c, pr], i) => { const own = sv.smkOwn.includes(i), bg = c >= 0 ? '#' + c.toString(16).padStart(6, '0') : 'linear-gradient(90deg,#f44,#fd4,#4f6,#4af,#c4f)'; return `<button class="amPaint${sv.smk === i ? ' on' : ''}" data-ap="smk:${i}" title="${n}${own ? '' : ' – ' + pr.toLocaleString('cs-CZ') + ' Kč'}" style="background:${bg};${own ? '' : 'opacity:.45'}">${own ? '' : Ic('lock')}</button>`; }).join('') + '</div>';
    if (lt === 'look') { const nb = AIR_SMOKE[sv.smk]; h += `<div class="amHint" style="margin-top:4px">Kouř: <b>${nb[0]}</b> · zamčené barvy koupíš kliknutím (výdělek ze závodů a šampionátů)</div>`; }
    h += '</div><div class="amSide amR">';
    const rStart = h.length;
    h += '<h3>Trať</h3><div class="amCards">' + AIR_TRACKS.map((t, i) => {
      const pb = sv.pb[t.id + '_' + sv.plane];
      return `<button class="amCard${sv.track === i ? ' on' : ''}" data-ap="track:${i}"><b>${t.name}</b> <span class="amCls">${t.gates} bran · ${t.laps} kola</span><br><span>${t.desc}</span><div class="amSt">${Ic('trophy')} rekord (${P.name}): ${pb ? this.fmt(pb) : '—'}</div></button>`;
    }).join('') + '</div>';
    h += '<h3>Asistence</h3><div class="amRow">' + [2, 1, 0].map(a => `<button class="amOpt${sv.assist === a ? ' on' : ''}" data-ap="assist:${a}">${AIR_ASSIST[a]}</button>`).join('') + '</div>';
    h += `<div class="amHint">${['Žádná pomoc: kormidla přímo, kroutící moment vrtule táhne letadlo do strany, přetáhneš ho do pádu i do vývrtky, přetížení si hlídáš sám.', 'Knipl ovládá přetížení (do maxima letadla), zatáčky se samy koordinují. Pád a vývrtka jsou možné.', 'Knipl = přetížení s ochranou proti pádu, zatáčky koordinované, křídla se při puštění vyrovnají. Méně turbulence.'][sv.assist]}</div>`;
    h += `<div class="amRow"><label><input type="checkbox" data-apc="yoke" ${sv.yoke ? 'checked' : ''}> Myš jako knipl</label><label><input type="checkbox" data-apc="smoke" ${sv.smoke ? 'checked' : ''}> Kouřová stopa</label></div>`;
    h += '<details class="keysWrap"><summary>' + Ic('keyboard') + ' Ovládání letadla</summary><div class="keys">' +
      `<span><b>${Settings.keyName(Settings.key('forward'))} / ${Settings.keyName(Settings.key('back'))}</b> potlačit / přitáhnout (nos dolů / nahoru)</span><span><b>${Settings.keyName(Settings.key('left'))} / ${Settings.keyName(Settings.key('right'))}</b> křidélka (náklon)</span>` +
      '<span><b>Q / E</b> směrovka (pedály)</span><span><b>Shift / Ctrl</b> plyn + / − (nebo kolečko)</span><span><b>F</b> klapky</span><span><b>G</b> podvozek (Střela)</span>' +
      '<span><b>B</b> boost (N₂O / vstřik vody)</span><span><b>Mezerník</b> brzdy kol</span><span><b>V</b> kamera</span><span><b>X</b> kouř</span><span><b>R</b> zpět na poslední bránu</span><span><b>Myš</b> rozhlížení (nebo knipl)</span><span><b>Gamepad</b> páčky + spouště</span><span><b>Esc</b> pauza</span>' +
      '</div></details>';
    h = h.slice(0, rStart) + ModeProg.tabs(sv, AIR_PROG, h.slice(rStart), 'ap', 'Trať');
    const CC = ModeProg.cur(sv, AIR_PROG);
    h += `</div><div class="amCenter"><div class="amSel"><b>${P.name}</b><span>${P.cls} · ${AIR_TRACKS[sv.track].name}</span></div></div>`;
    h += '<div class="amBot"><div class="amBtns">' + (CC ? `<button class="btn" data-ap="mpgo">${Ic('trophy')} ${this.esc(CC.cup.n).toUpperCase()} · ZÁVOD ${CC.C.rd + 1}/${CC.cup.rounds.length}</button>` : '') + '<button class="btn' + (CC ? ' alt' : '') + '" data-ap="go:ai">' + Ic('flag') + ' ZÁVOD S AI (3)</button><button class="btn" data-ap="go:solo">' + Ic('stopwatch') + ' ČASOVKA</button><button class="btn alt" data-ap="go:free">' + Ic('plane') + ' VOLNÝ LET Z LETIŠTĚ</button><button class="btn alt" data-ap="mp">' + Ic('users') + ' MULTIPLAYER</button><button class="btn alt" data-ap="back">← MENU</button></div></div>';
    $('airMenuBox').innerHTML = h;
  },
  // výkonové údaje pro porovnání sériové × vylepšené
  pstat(id, P) {
    const vm = this.vmax(id, P) * 3.6, vs = this.vstall(id, P) * 3.6, V = P.Vrace;
    const roll = Math.abs(P.Clda * P.da / P.Clp) * 2 * V / P.b * 57.3;   // ustálený výkrut při závodní rychlosti
    const pw = P.jet ? P.AB / 1000 : P.P / 1000 * 1.36, tw = P.jet ? P.AB / (P.m * AIR_G) : P.P / P.m;
    return { vm, vs, roll, pw, tw, g: P.nMax, gl: 5.5 + (P.gSuit || 0), m: P.m };
  },
  upgHtml() {
    const sv = this.sv, id = sv.plane, B = PLANES[id], S = this.upS(id), cur = this.pm(id), a = this.pstat(id, B), b = this.pstat(id, cur);
    const cat = AIR_UPG.find(c => c.id === this.uc) || AIR_UPG[0];
    const row = (n, x, y, f, u, inv) => { const d = inv ? x - y : y - x, rel = Math.abs(d) / Math.max(1e-6, Math.abs(x)); return `<div class="amStat"><span>${n}</span><b>${f(y)}${u}</b><em class="${rel < 0.005 ? '' : 'up'}">${rel < 0.005 ? '' : (d > 0 ? '▲ ' : '▼ ') + (inv ? '−' : '+') + f(Math.abs(y - x)) + u}</em></div>`; };
    const r0 = (v) => Math.round(v).toLocaleString('cs-CZ'), r1 = (v) => (+v.toFixed(1)).toLocaleString('cs-CZ');
    let h = `<h3>${B.name} · vylepšení</h3><div class="amHint" style="margin:0 0 6px">Díly platí jen pro <b>${B.name}</b> – v šampionátu dané třídy letíš s díly toho letadla. Koupený stupeň nasadíš/sundáš kliknutím.</div>`;
    h += '<div class="amStats">' + row(B.jet ? 'Tah s forsáží' : 'Výkon', a.pw, b.pw, r0, B.jet ? ' kN' : ' k') + row('Maximálka', a.vm, b.vm, r0, ' km/h') + row('Pádová rychlost', a.vs, b.vs, r0, ' km/h', true) +
      row('Výkrut', a.roll, b.roll, r0, ' °/s') + row('Snese přetížení', a.g, b.g, r1, ' G') + row('Zatmění od', a.gl, b.gl, r1, ' G') + row('Hmotnost', a.m, b.m, r0, ' kg', true) + (cur.boostN ? `<div class="amStat"><span>Boost (B)</span><b>${cur.boostN} × 4 s</b><em class="up">+${Math.round((cur.boostK - 1) * 100)} % tahu</em></div>` : '') + '</div>';
    h += '<div class="mpTabs amUc">' + AIR_UPG.map(c => { const L = this.upLv(c, B), e = S.eq[c.id] | 0; return `<button class="gTab${c === cat ? ' on' : ''}" data-ap="uc:${c.id}">${Ic(c.ic)} ${B.jet && c.jn ? c.jn : c.n}${e ? ` <small>${e}/${L.length - 1}</small>` : ''}</button>`; }).join('') + '</div>';
    const L = this.upLv(cat, B), own = S.own[cat.id] | 0, eq = S.eq[cat.id] | 0;
    h += `<div class="amHint" style="margin:6px 0">${B.jet && cat.jd ? cat.jd : cat.d}</div>`;
    h += L.map(([n, , lv], i) => {
      const pr = this.upPrice(cat, i, id), have = i <= own, lock = sv.lvl < lv, next = i === own + 1;
      const eff = i ? cat.fs(i, cat.fx[i], !!B.jet) : 'tovární stav';
      let btn;
      if (i === eq) btn = `<span class="gOk">${Ic('check')} nasazeno</span>`;
      else if (have) btn = `<button data-ap="ueq:${cat.id}.${i}">Nasadit</button>`;
      else if (lock) btn = `<button disabled>${Ic('lock')} level ${lv}</button>`;
      else if (!next) btn = `<button disabled>nejdřív stupeň ${i - 1}</button>`;
      else btn = `<button data-ap="ubuy:${cat.id}.${i}"${(sv.money || 0) < pr ? ' disabled' : ''}>${pr.toLocaleString('cs-CZ')} Kč</button>`;
      return `<div class="gItem${i === eq ? ' eq' : ''}${lock && !have ? ' lock' : ''}"><div><b>${i}. ${n}</b><span>${eff}</span></div>${btn}</div>`;
    }).join('');
    return h;
  },
  menuClick(e) {
    const cb = e.target.closest('[data-apc]');
    if (cb) { this.sv[cb.dataset.apc] = cb.checked; this.store(); return; }
    const b = e.target.closest('[data-ap]'); if (!b) return;
    const [a, v] = b.dataset.ap.split(':'), sv = this.sv;
    Sfx.click();
    const mp = ModeProg.click(sv, AIR_PROG, a, v);
    if (mp === 'start') { this.store(); return this.startCup(); }
    if (mp) { this.store(); return this.renderMenu(); }
    if (a === 'lt') { this.lt = v; return this.renderMenu(); }
    if (a === 'uc') { this.uc = v; return this.renderMenu(); }
    if (a === 'ubuy' || a === 'ueq') {
      const [ci, si] = v.split('.'), i = +si, c = AIR_UPG.find(x => x.id === ci), S = this.upS(sv.plane);
      if (!c) return;
      if (a === 'ubuy') {
        const pr = this.upPrice(c, i, sv.plane), lv = this.upLv(c, PLANES[sv.plane])[i][2];
        if (i !== (S.own[ci] | 0) + 1 || sv.lvl < lv || (sv.money || 0) < pr) return;
        sv.money -= pr; S.own[ci] = i; S.eq[ci] = i; Sfx.coin(); ModeProg.stat(sv, 'parts');
      } else if (i <= (S.own[ci] | 0)) S.eq[ci] = i;
      this.store(); return this.renderMenu();
    }
    if (a === 'smk') {
      const i = +v, S = AIR_SMOKE[i];
      if (sv.smkOwn.includes(i)) sv.smk = i;
      else if ((sv.money || 0) >= S[2]) { sv.money -= S[2]; sv.smkOwn.push(i); sv.smk = i; Sfx.coin(); }
      this.store();
    } else if (a === 'plane') { sv.plane = v; this.store(); this.demo(); }
    else if (a === 'paint') { sv.paint = +v; this.store(); this.demo(); }
    else if (a === 'track') { sv.track = +v; this.store(); this.demo(); Net.syncMode('air', 'air:' + sv.track); }
    else if (a === 'assist') { sv.assist = +v; this.store(); }
    else if (a === 'go') return this.start(v);
    else if (a === 'mp') { const md = 'air:' + sv.track; if (Net.isHost || !Net.connected()) Net.mode = md; Game.openLobby(); if (Net.isHost) Net.setMode(md); return; }
    else if (a === 'back') return this.toMenu();
    this.renderMenu();
  },
  bindUI() {
    $('airMenuBox').addEventListener('click', (e) => this.menuClick(e));
    $('airMenuBox').addEventListener('change', (e) => this.menuClick(e));
    $('airPause').addEventListener('click', (e) => {
      const b = e.target.closest('[data-apause]'); if (!b) return;
      const a = b.dataset.apause;
      if (a === 'go') this.setPause(false);
      else if (a === 'restart') { this.setPause(false); this.start(this.kind); }
      else if (a === 'hangar') { if (this.net) { Net.endRace(); this.net = false; } this.setPause(false); this.enter(); }
    });
    const cv = Game.renderer.domElement, flying = () => this.active && this.mode === 'fly';
    // rozhlížení jako jinde: myš (s „myš jako knipl“ drž pravé tlačítko) nebo tažení myší; venkovní kamera obíhá letadlo dokola
    cv.addEventListener('mousedown', (e) => {
      if (!flying() || this.paused) return;
      if (e.button === 2) this._rLook = true;
      this._mDrag = true; this._mx = e.clientX; this._my = e.clientY;
      if (document.pointerLockElement !== cv) Game.lock();
    });
    addEventListener('mouseup', (e) => { this._mDrag = false; if (e.button === 2) this._rLook = false; });
    document.addEventListener('pointerlockchange', () => {
      if (!flying()) return;
      if (document.pointerLockElement !== cv && !this.done && !this.net && $('settings').style.display !== 'flex') this.setPause(true);
    });
    addEventListener('mousemove', (e) => {
      if (!flying() || this.paused) return;
      const locked = document.pointerLockElement === cv;
      let dx, dy;
      if (locked) { dx = e.movementX; dy = e.movementY; if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return; }
      else if (this._mDrag) { dx = e.clientX - this._mx; dy = e.clientY - this._my; this._mx = e.clientX; this._my = e.clientY; }
      else return;
      const k = 0.0024 * (Settings.s.sens || 1), inv = Settings.s.invertY ? -1 : 1;
      if (this.sv.yoke && locked && !this._rLook) { this.mStick.x = U.clamp(this.mStick.x + dx * k * 1.4, -1, 1); this.mStick.y = U.clamp(this.mStick.y + dy * k * 1.4 * inv, -1, 1); this.mIdle = 0; }
      else {
        const ny = this.lookYaw - dx * k;
        this.lookYaw = this.sv.cam === 'cockpit' ? U.clamp(ny, -2.8, 2.8) : Math.atan2(Math.sin(ny), Math.cos(ny));
        this.lookPitch = U.clamp(this.lookPitch - dy * k * inv, -1.2, 1.1); this.lookIdle = 0;
      }
    });
    addEventListener('wheel', (e) => { if (flying() && !this.paused && this.me && this.me.phys) this.me.phys.thr = U.clamp(this.me.phys.thr - Math.sign(e.deltaY) * 0.08, 0, 1); }, { passive: true });
    addEventListener('keydown', (e) => this.key(e));
  },
  setPause(on) {
    if (this.net) on = false;
    this.paused = on;
    $('airPause').style.display = on ? 'flex' : 'none';
    if (on && document.pointerLockElement) document.exitPointerLock();
    if (!on) Game.lock();
  },
  key(e) {
    if (!this.active || this.mode !== 'fly' || e.repeat) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    if ($('settings').style.display === 'flex') return;
    if (e.code === 'Space') e.preventDefault();
    if (e.code === 'Escape') { if (this.done) return; this.setPause(!this.paused); return; }
    if (this.paused) return;
    const me = this.me, ph = me && me.phys; if (!ph) return;
    switch (e.code) {
      case 'KeyF': if (ph.P.flapCL.length > 1) { ph.flaps = (ph.flaps + 1) % ph.P.flapCL.length; this.msg(['Klapky zasunuté', 'Klapky 1 (vzlet)', 'Klapky 2 (přistání)'][ph.flaps], 1.2); Sfx.ratchet(); } break;
      case 'KeyG': if (ph.P.retract) { if (ph.onGround && ph.gearDown) { this.msg('Na zemi podvozek nezatáhneš', 1.2); break; } ph.gearDown = !ph.gearDown; this.msg(ph.gearDown ? 'Podvozek vysouvám' : 'Podvozek zatahuji', 1.2); Sfx.install(); } break;
      case 'KeyV': case 'KeyC': { const L = ['chase', 'cockpit', 'wide']; this.sv.cam = L[(L.indexOf(this.sv.cam) + 1) % L.length]; this.store(); this.lookYaw = 0; this.lookPitch = 0; break; }
      case 'KeyX': this.sv.smoke = !this.sv.smoke; this.store(); this.msg(this.sv.smoke ? 'Kouř zapnutý' : 'Kouř vypnutý', 1); break;
      case 'KeyR': if (!me.done && this.countT <= 0 && !me.crashT) this.respawn(me, true); break;
      case 'KeyB': if (!me.done && this.countT <= 0) { if (ph.boost()) { this.msg((ph.P.jet ? 'VSTŘIK VODY' : 'N₂O') + '! Zbývá ' + ph.boostN, 1.2); Sfx.coin(); } else if (!ph.boostT) this.msg(ph.P.boostN ? 'Boost došel' : 'Nemáš boost – kup ho v hangáru', 1.2); } break;
      case 'KeyH': $('ahKeys').style.display = $('ahKeys').style.display === 'none' ? 'block' : 'none'; break;
    }
    const acts = Settings.actionsFor(e.code);
    if (acts.includes('settings')) { Settings.open('air'); if (!this.net) this.paused = true; }
    if (acts.includes('radio')) Radio.toggle();
  },

  // ---------------------------------------------------------------- závodníci
  clearRacers() {
    for (const r of this.racers || []) { if (r.model) { this.scene.remove(r.model.root); U.dispose(r.model.root); } if (r.smoke) r.smoke.dispose(); if (r.tag) { this.scene.remove(r.tag); U.dispose(r.tag); } }
    this.racers = [];
  },
  makeRacer(o) {
    const r = Object.assign({ passes: 0, done: false, time: 0, pen: 0, crashT: 0 }, o);
    r.model = PlaneModel.build(r.plane, r.paint);
    this.scene.add(r.model.root);
    r.P = PLANES[r.plane];
    r.smoke = new AirSmoke(this.scene, r.kind === 'me' ? (r.smk !== undefined ? r.smk : 0xffffff) : new THREE.Color(r.col || '#ffffff').lerp(new THREE.Color(0xffffff), 0.55).getHex());
    r.pos = new THREE.Vector3(); r.q = new THREE.Quaternion(); r.prev = new THREE.Vector3(); r.vel = new THREE.Vector3();
    if (r.kind === 'ai') r.ai = Object.assign({ s: 0, v: r.P.Vrace, lat: 0, ph: Math.random() * 6, bank: 0, sTot: 0 }, r.ai || {});
    if (r.kind !== 'me' && r.nick) {
      const cv = document.createElement('canvas'); cv.width = 256; cv.height = 48; const g = cv.getContext('2d');
      g.fillStyle = 'rgba(10,15,25,.6)'; g.fillRect(0, 4, 256, 40); g.fillStyle = r.col || '#fff'; g.font = 'bold 26px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(this.esc(r.nick).slice(0, 16), 128, 25);
      r.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true }));
      r.tag.renderOrder = 10; this.scene.add(r.tag);
    }
    this.racers.push(r);
    return r;
  },
  gateS(p) { const c = this.course, G = c.gates.length; return c.gates[p % G].i + Math.floor(p / G) * c.M; },
  totalPasses() { return this.laps * this.course.gates.length + 1; },
  // start: kind = 'ai' | 'solo' | 'free' | 'net'
  start(kind, netSlots) {
    this.ensureScene(this.net ? this.ti : this.sv.track);
    $('airMenu').style.display = 'none'; $('race').style.display = 'none'; $('airHud').style.display = 'block'; $('airPause').style.display = 'none'; $('lobby').style.display = 'none';
    Confetti.stop();
    this.kind = kind; this.net = kind === 'net'; this.mode = 'fly'; this.active = true; this.paused = false; this.done = false; this.doneT = 0;
    const c = this.course; this.laps = c.T.laps;
    this.clearRacers(); this.fx.clear();
    this.mStick = { x: 0, y: 0 }; this.stick = { p: 0, r: 0, y: 0 }; this.lookYaw = 0; this.lookPitch = 0; this.lookIdle = 0; this.gStress = 0; this.red = 0; this.maxG = 0;
    this.camQ = null; this.clock = 0; this.sendT = 0; this.hudT = 0; this.touch = null;
    const sv = this.sv, CC = kind === 'cup' ? ModeProg.cur(sv, AIR_PROG) : null;
    this.cupC = CC; this.pl = CC && CC.cup.plane ? CC.cup.plane : sv.plane;
    const me = this.me = this.makeRacer({ kind: 'me', plane: this.pl, smk: this.smokeHex(sv.smk, 0), paint: AIR_PAINTS[sv.paint], nick: Game.nick(), col: SLOT_COL[this.net ? Net.slot : 0], slot: this.net ? Net.slot : 0 });
    me.P = this.pm(this.pl); me.phys = new AirPhys(this.pl, me.P); me.phys.assist = sv.assist; me.phys.torqueK = sv.assist === 0 ? 1 : 0; me.phys.seed = Math.random() * 10;
    if (CC) ModeProg.rivals(CC.C.seed, CC.cup.cnt, CC.cup.tier).forEach((rv, i) => this.makeRacer({ kind: 'ai', plane: this.pl, paint: rv.paint, nick: rv.nick, col: rv.col, rkey: rv.key, ai: { k: (0.86 + Math.min(1.05, rv.k) * 0.14 + (rv.rnd - 0.5) * 0.02) * (1 + CC.cup.tier * 0.07) }, slot: i + 1 }));
    if (kind === 'ai') AIR_AI.forEach((a, i) => this.makeRacer({ kind: 'ai', plane: this.pl, paint: a.paint, nick: a.n, col: a.col, ai: { k: a.k * (0.97 + Math.random() * 0.04) }, slot: i + 1 }));
    if (kind === 'net') for (const sl of netSlots) if (sl !== Net.slot) {
      const r = this.makeRacer({ kind: 'net', plane: 'cmelak', paint: SLOT_PAINT[sl], nick: Net.nickOf(sl), col: SLOT_COL[sl], slot: sl });
      r.model.root.visible = false;
    }
    // startovní pozice: letmý start za bránou 0 (formace), volný let = na dráze
    const order = this.racers.slice().sort((a, b) => a.slot - b.slot);
    order.forEach((r, k) => this.placeStart(r, k));
    this.countT = kind === 'free' ? 0 : 3.5; this._cd = -1;
    if (kind === 'free') { this.msg('Volný let – plyn Shift, rozjeď se a přitáhni kolem ' + Math.round(this.vstall(this.pl) * 3.6 * 1.25) + ' km/h', 5); }
    else this.msg(kind === 'net' ? 'Multiplayer! Letmý start za 3…' : CC ? `${CC.cup.n} · závod ${CC.C.rd + 1}/${CC.cup.rounds.length} – letmý start` : 'Letmý start – připrav se', 2.5);
    this.initSnd();
    $('ahKeys').innerHTML = `<b>${Settings.keyName(Settings.key('forward'))}/${Settings.keyName(Settings.key('back'))}</b> nos dolů/nahoru · <b>${Settings.keyName(Settings.key('left'))}/${Settings.keyName(Settings.key('right'))}</b> náklon · <b>Q/E</b> směrovka · <b>Shift/Ctrl</b> plyn · <b>F</b> klapky${PLANES[this.pl].retract ? ' · <b>G</b> podvozek' : ''}${me.P.boostN ? ' · <b>B</b> boost' : ''} · <b>Mezerník</b> brzdy · <b>V</b> kamera · <b>X</b> kouř · <b>R</b> reset · <b>H</b> skrýt`;
    this.mapBg = null;
    Game.lock();
  },
  placeStart(r, k) {
    const c = this.course, ds = c.ds;
    if (this.kind === 'free') {
      const rw = c.rw, back = rw.hl - 30 - k * 0;
      const x = rw.x - rw.cx * back + (k ? (k % 2 ? 1 : -1) * 8 : 0), z = rw.z - rw.cz * back;
      if (r.phys) {
        const g = r.phys.gearPts, mainY = g[0].p[1], tailY = g[2].p[1], dz = g[2].p[2] - g[0].p[2];
        const pitch = Math.abs(dz) > 0.01 ? Math.atan((tailY - mainY) / dz) : 0;   // příďový podvozek (stíhačka) má kolo vpředu – atan2 by dal 180° a letadlo by stálo na zádech
        r.phys.place(x, c.height(x, z) - mainY + 0.05, z, rw.yaw, 0, pitch);
        r.phys.flaps = r.phys.P.flapCL.length > 1 ? 1 : 0;
        this.sync(r);
      }
      return;
    }
    const i0 = Math.round(-(240 + k * 55) / ds);
    const ii = ((i0 % c.M) + c.M) % c.M, p = c.pts[ii], q = c.pts[(ii + 3) % c.M];
    const tan = new THREE.Vector3().subVectors(q, p).normalize(), right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const lat = k === 0 ? 0 : (k % 2 ? 1 : -1) * 22 * Math.ceil(k / 2);
    const x = p.x + right.x * lat, z = p.z + right.z * lat, y = Math.max(p.y + (k % 2) * 6, c.height(x, z) + 25);
    const yaw = Math.atan2(-tan.x, -tan.z), pitch = Math.asin(U.clamp(tan.y, -1, 1));
    r.passes = 0; r.done = false; r.time = 0; r.pen = 0; r.crashT = 0; r.lastGate = -1;
    if (r.phys) { r.phys.place(x, y, z, yaw, r.P.Vrace * 0.85, pitch); this.sync(r); }
    if (r.ai) { r.ai.s = i0; r.ai.sTot = i0; r.ai.lat = lat; r.ai.lat0 = lat; r.ai.v = r.P.Vrace * 0.85; this.aiPose(r, 0); }
    r.prev.copy(r.pos);
  },
  sync(r) { r.pos.copy(r.phys.pos); r.q.copy(r.phys.q); r.vel.copy(r.phys.vel); },

  // ---------------------------------------------------------------- AI (letí po ideální stopě s fyzikálními limity zatáčení)
  aiPose(r, dt) {
    const c = this.course, M = c.M, a = r.ai, P = r.P;
    const idx = (i) => ((i % M) + M) % M;
    // hladká stopa (Catmull-Rom přes body trati) → žádné zlomy směru mezi body
    const at = (s, out) => {
      const i = Math.floor(s), f = s - i, p0 = c.pts[idx(i - 1)], p1 = c.pts[idx(i)], p2 = c.pts[idx(i + 1)], p3 = c.pts[idx(i + 2)];
      const f2 = f * f, f3 = f2 * f, cr = (A, B, C, D) => 0.5 * (2 * B + (-A + C) * f + (2 * A - 5 * B + 4 * C - D) * f2 + (-A + 3 * B - 3 * C + D) * f3);
      return out.set(cr(p0.x, p1.x, p2.x, p3.x), cr(p0.y, p1.y, p2.y, p3.y), cr(p0.z, p1.z, p2.z, p3.z));
    };
    const V = this._aiV || (this._aiV = [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector3()));
    // křivost dopředu → maximální rychlost zatáčky v = √(g·n·R)
    const look = Math.max(6, a.v * 1.2 / c.ds);
    const h0 = this.heading(c, a.s), h1 = this.heading(c, a.s + look), turn = U.wrapAngle(h1 - h0) / (look * c.ds);
    const nAI = Math.min(P.nLim, 6), R = 1 / Math.max(Math.abs(turn), 1e-4), vTurn = Math.sqrt(AIR_G * nAI * R);
    const vT = Math.min(P.Vrace * a.k * (this.mode === 'menu' ? 0.9 : 1), vTurn);
    a.v += U.clamp(vT - a.v, -9 * dt, 4 * dt);
    a.s += a.v * dt / c.ds; a.sTot += a.v * dt / c.ds;
    // boční odchylka (rozestupy), u bran se srovná na střed – mění se pomalu, aby letadlo neuhýbalo bokem
    let gd = 1e9; for (const g of c.gates) { let d = Math.abs(((a.s - g.i) % M + M) % M); d = Math.min(d, M - d); gd = Math.min(gd, d * c.ds); }
    a.ph += dt * 0.25;
    const latT = (a.lat0 || 0) * U.smooth(150, 400, gd) * 0.6 + Math.sin(a.ph) * 4;
    a.lat += (latT - a.lat) * Math.min(1, dt * 0.4);
    const pp = at(a.s, V[0]), tn = at(a.s + 0.5, V[1]).sub(at(a.s - 0.5, V[2])).normalize();
    const rx = -tn.z, rz = tn.x, rl = Math.hypot(rx, rz) || 1;
    const nx = pp.x + rx / rl * a.lat, nz = pp.z + rz / rl * a.lat;
    // nad terénem: plynule nahoru už s předstihem (žádné skoky)
    let need = 0;
    for (const k of [0, 1.5, 3]) { const q = at(a.s + k * a.v / c.ds, V[3]); need = Math.max(need, c.height(q.x + rx / rl * a.lat, q.z + rz / rl * a.lat) + 14 - q.y); }
    a.lift = a.lift === undefined ? Math.max(0, need) : a.lift + (Math.max(0, need) - a.lift) * Math.min(1, dt * (need > a.lift ? 1.5 : 0.5));
    const prev = V[4].copy(r.pos);
    r.pos.set(nx, pp.y + a.lift, nz);
    // směr letu a přetížení ze skutečného pohybu → nos míří tam, kam letadlo letí, náklon podle zatáčky
    if (!(dt > 0) || !a.vel) {
      a.vel = (a.vel || new THREE.Vector3()).copy(tn).multiplyScalar(a.v); a.acc = (a.acc || new THREE.Vector3()).set(0, 0, 0); a.bank = 0;
    } else {
      const vNow = V[5].copy(r.pos).sub(prev).divideScalar(dt);
      if (vNow.lengthSq() > 1) {
        const k = Math.min(1, dt * 8), dv = vNow.clone().sub(a.vel).divideScalar(dt);
        a.acc.lerp(dv, Math.min(1, dt * 4)); a.vel.lerp(vNow, k);
      }
    }
    const fw = V[5].copy(a.vel).normalize();
    const right = new THREE.Vector3(-fw.z, 0, fw.x).normalize();   // vpravo ve vodorovné rovině (dopředu = fw)
    const aLat = a.acc.dot(right), aUp = a.acc.y;
    const bankT = U.clamp(Math.atan2(aLat, AIR_G + aUp), -1.35, 1.35);
    a.bank += (bankT - a.bank) * Math.min(1, dt * 4);
    const yaw = Math.atan2(-fw.x, -fw.z), pitch = Math.asin(U.clamp(fw.y, -1, 1));
    const aoa = 0.03 + Math.abs(a.bank) * 0.05;   // v zatáčce víc přitáhnutý nos
    const E = this._e1 || (this._e1 = new THREE.Euler(0, 0, 0, 'YXZ'));   // pozor: bez závorek by se .set() zavolalo jen poprvé
    r.q.setFromEuler(E.set(pitch + aoa, yaw, -a.bank, 'YXZ'));
    r.vel.copy(a.vel);
    const rollRate = (bankT - a.bank);
    r.aiSt = { da: U.clamp(rollRate * 0.8, -0.35, 0.35), de: 0.05 + Math.abs(a.bank) * 0.15, dr: U.clamp(rollRate * 0.2, -0.15, 0.15), flaps: 0, rpm: P.rpmMax * (P.jet ? 1 : 0.95), gearPos: P.retract ? 0 : 1 };
  },
  heading(c, s) {
    const M = c.M, i = ((Math.floor(s) % M) + M) % M, j = (i + 4) % M, A = c.pts[i], B = c.pts[j];
    return Math.atan2(-(B.x - A.x), -(B.z - A.z));
  },

  // ---------------------------------------------------------------- brány
  checkGates(r) {
    if (r.done || this.countT > 0) return;
    const c = this.course, G = c.gates.length, gi = r.passes % G, gt = c.gates[gi];
    const p0 = r.prev, p1 = r.pos;
    const d0 = (p0.x - gt.pos.x) * gt.tan.x + (p0.y - gt.pos.y) * gt.tan.y + (p0.z - gt.pos.z) * gt.tan.z;
    const d1 = (p1.x - gt.pos.x) * gt.tan.x + (p1.y - gt.pos.y) * gt.tan.y + (p1.z - gt.pos.z) * gt.tan.z;
    // pylony: náraz = penalizace
    if (gt.type === 'pylon' && r.kind === 'me') {
      const o = c.gateObjs[gi];
      for (const s of [-1, 1]) {
        const px = gt.pos.x + gt.right.x * s * gt.W / 2, pz = gt.pos.z + gt.right.z * s * gt.W / 2;
        if (Math.hypot(p1.x - px, p1.z - pz) < 2.4 + r.P.b * 0.35 && p1.y < gt.top + 1 && !r['hit' + gi + s]) {
          r['hit' + gi + s] = true; this.penalty(r, 3, 'Náraz do pylonu +3 s'); Sfx.pop(); Sfx.burst(0.3, 400, 0.4);
          o.wob = 1; o.wobS = s;
        }
      }
    }
    if (!(d0 < 0 && d1 >= 0)) return;
    const f = d0 / (d0 - d1), x = U.lerp(p0.x, p1.x, f) - gt.pos.x, y = U.lerp(p0.y, p1.y, f) - gt.pos.y, z = U.lerp(p0.z, p1.z, f) - gt.pos.z;
    const lx = x * gt.right.x + y * gt.right.y + z * gt.right.z, ly = x * gt.up.x + y * gt.up.y + z * gt.up.z;
    if (Math.abs(lx) > 260 || Math.abs(ly) > 260) return;          // úplně jinde – nepočítá se, musíš se vrátit
    let clean = gt.type === 'ring' ? Math.hypot(lx, ly) <= gt.R - 0.6 : Math.abs(lx) <= gt.W / 2 - 1 && (U.lerp(p0.y, p1.y, f) <= gt.top);
    r.passes++; r.lastGate = gi;
    if (r.kind !== 'me') { if (r.passes >= this.totalPasses()) this.finish(r); return; }
    if (!clean) this.penalty(r, 5, 'Minul jsi bránu +5 s');
    else {
      if (gt.level && Math.abs(r.phys.bank) > 0.42) this.penalty(r, 2, 'Nesprávný průlet – křídla do vodorovna! +2 s');
      else { Sfx.coin(); this.flashGate(gi); ModeProg.stat(this.sv, 'gates'); }
    }
    for (const s of [-1, 1]) delete r['hit' + gi + s];
    const lapNow = Math.floor((r.passes - 1) / G) + 1;
    if (r.passes >= this.totalPasses()) this.finish(r);
    else if (gi === 0 && r.passes > 1) { this.msg(`Kolo ${lapNow}/${this.laps} · ${this.fmt(this.clock)}${lapNow === this.laps ? ' – POSLEDNÍ KOLO!' : ''}`, 2.5); Sfx.tone(880, 0.2, 0.2, 'triangle', 1320); }
  },
  penalty(r, s, t) { r.pen += s; if (r.kind === 'me') { this.msg(t, 2, 'bad'); Sfx.tone(160, 0.35, 0.3, 'square'); } },
  flashGate(gi) { const o = this.course.gateObjs[gi]; if (o) o.flash = 1; },
  finish(r) {
    if (r.done) return;
    r.done = true; r.time = this.clock; r.total = r.time + r.pen;
    if (r.kind === 'me') {
      this.msg(`CÍL! ${this.fmt(r.total)}${r.pen ? ` (penalizace ${r.pen} s)` : ''}`, 4, 'good');
      Sfx.tone(1046, 0.4, 0.25, 'triangle');
      if (this.net) Net.send({ t: 'afin', time: r.time, pen: r.pen });
      this.doneT = 0;
    }
  },
  // po havárii / resetu: zpět k poslední proleténé bráně ve stejném směru
  respawn(r, manual) {
    const c = this.course, ph = r.phys;
    if (this.kind === 'free') { this.placeStart(r, 0); r.crashT = 0; r.model.root.visible = true; this.camQ = null; return; }
    const G = c.gates.length;
    let x, y, z, tan;
    if (r.passes === 0) { this.placeStart(r, 0); r.model.root.visible = true; r.crashT = 0; this.camQ = null; return; }
    const gt = c.gates[(r.passes - 1) % G];
    tan = gt.tan; x = gt.pos.x + tan.x * 30; z = gt.pos.z + tan.z * 30; y = Math.max(gt.type === 'ring' ? gt.pos.y : (gt.gnd + gt.top) / 2 + 2, c.height(x, z) + 20);
    ph.place(x, y, z, Math.atan2(-tan.x, -tan.z), r.P.Vrace * 0.8, Math.asin(U.clamp(tan.y, -0.3, 0.3)));
    ph.assist = this.sv.assist; this.sync(r); r.prev.copy(r.pos);
    r.crashT = 0; r.model.root.visible = true; this.camQ = null;
    if (manual) this.msg('Zpět na poslední bránu', 1.5);
  },

  // ---------------------------------------------------------------- multiplayer
  startNet(seed, slots, mode) {
    if (Game.playing) { location.reload(); return; }
    if (Drag.active) Drag.exit(); if (Rally.active) Rally.exit();
    this.load();
    this.net = true; this.netEnd = false;
    const ti = U.clamp(+(String(mode).split(':')[1]) || 0, 0, AIR_TRACKS.length - 1);
    $('menu').style.display = 'none'; $('lobby').style.display = 'none';
    this.ensureScene(ti); this.ti = ti;
    this.start('net', slots);
    Net.send({ t: 'aplane', pl: this.sv.plane, pt: this.sv.paint });
    const pend = (this.pending || []).filter(d => Net.fresh(d)); this.pending = [];
    for (const d of pend) this.onNet(d);
  },
  onNet(d) {
    if (!this.active || this.mode !== 'fly' || !this.net) { (this.pending = this.pending || []).push(d); return; }
    const r = this.racers.find(q => q.kind === 'net' && q.slot === d.from); if (!r) return;
    if (d.t === 'aplane') {
      const pl = PLANES[d.pl] ? d.pl : 'cmelak', pt = AIR_PAINTS[U.clamp(d.pt | 0, 0, AIR_PAINTS.length - 1)];
      this.scene.remove(r.model.root); U.dispose(r.model.root);
      r.plane = pl; r.P = PLANES[pl]; r.model = PlaneModel.build(pl, pt === null ? null : pt); this.scene.add(r.model.root); r.model.root.visible = !!r.got;
    } else if (d.t === 'as') {
      if (!r.sm) r.sm = new U.NetSmooth(['x', 'y', 'z', 'yw', 'pt', 'rl'], ['yw', 'pt', 'rl']);
      if (!r.sm.push(d)) return;
      r.got = true; r.net = d; r.passes = Math.max(r.passes, d.p | 0); r.frac = d.fr || 0;
      if (d.cr && !r.wasCr) { this.fx.boom(r.pos, r.vel, r.model); r.model.root.visible = false; }
      r.wasCr = !!d.cr;
    } else if (d.t === 'afin') { r.done = true; r.time = d.time; r.pen = d.pen; r.total = d.time + d.pen; this.msg(`${this.esc(r.nick)} je v cíli: ${this.fmt(r.total)}`, 2.5); }
  },
  netLeft(slot) {
    for (const r of this.racers || []) if (r.kind === 'net' && (slot < 0 || r.slot === slot) && !r.done) { r.left = true; r.done = true; r.total = Infinity; this.msg(`${this.esc(r.nick)} se odpojil`, 2.5, 'bad'); if (r.model) r.model.root.visible = false; }
  },
  updateRemote(r, dt) {
    if (!r.sm) return;
    const s = r.sm.update(dt); if (!s) return;
    r.prev.copy(r.pos);
    r.pos.set(s.x, s.y, s.z);
    r.q.setFromEuler((this._e2 || (this._e2 = new THREE.Euler(0, 0, 0, 'YXZ'))).set(s.pt, s.yw, s.rl, 'YXZ'));
    if (dt > 0) r.vel.copy(r.pos).sub(r.prev).divideScalar(dt);
    const d = r.net;
    r.model.root.visible = !d.cr && !r.left;
    r.aiSt = { da: d.da || 0, de: d.de || 0, dr: d.dr || 0, flaps: d.fl | 0, rpm: d.rpm || 2000, gearPos: d.gp === undefined ? 1 : d.gp, comp: [0, 0, 0] };
    r.smokeOn = !!d.sm;
  },

  // ---------------------------------------------------------------- hlavní smyčka
  frame(dt) {
    const rd = Game.renderer;
    if (this.mode === 'menu') return this.hangarFrame(dt);
    if (this.mode !== 'fly') return;
    if (this.paused) { this.renderScene(rd, this.me.pos, 0); return; }
    this.clock += this.countT > 0 ? 0 : dt;
    const me = this.me, ph = me.phys;
    // ---- odpočet letmého startu ----
    if (this.countT > 0) {
      this.countT -= dt; const n = Math.ceil(this.countT);
      if (n !== this._cd && n <= 3) { this._cd = n; if (n > 0) { this.msg(String(n), 0.9, 'big'); Sfx.tone(660, 0.15, 0.3, 'square'); } }
      if (this.countT <= 0) { this.msg('LEŤ!', 1.2, 'big'); Sfx.tone(1320, 0.4, 0.35, 'square'); this.clock = 0; }
    }
    // ---- vstup ----
    this.input(dt);
    // ---- fyzika hráče ----
    me.prev.copy(me.pos);
    if (me.crashT > 0) {
      me.crashT -= dt; if (me.crashT <= 0) this.respawn(me);
    } else if (this.countT > 0) {
      // letmý start: drž letadlo na místě (rychlost zůstává)
      ph.thr = Math.max(ph.thr, 0.85);
      if (this.kind !== 'free') this.placeStart(me, this.racers.slice().sort((a, b) => a.slot - b.slot).indexOf(me));
    } else {
      const n = Math.min(12, Math.ceil(dt / 0.004)), h = dt / n;
      const inp = { pitch: this.stick.p, roll: this.stick.r, yaw: this.stick.y, brake: this.brakeIn };
      for (let i = 0; i < n; i++) {
        const env = this.env(ph.pos.x, ph.pos.z);
        env.agl = ph.pos.y - Math.max(env.gnd, env.water === null ? -1e9 : env.water);
        ph.gearPos = U.clamp(ph.gearPos + (ph.gearDown ? h : -h) / 3.5, 0, 1);
        ph.step(h, inp, env);
        if (ph.crashed) break;
      }
      // mimo mapu
      if (Math.abs(ph.pos.x) > AirCourse.E - 40 || Math.abs(ph.pos.z) > AirCourse.E - 40) ph.crash('Vyletěl jsi z prostoru závodu', 'out');
      if (ph.pos.y > 2500) ph.crash('Moc vysoko – motor se dusí', 'out');
      // stromy, domy, hangáry, loďky: střed letadla, konce křídel a nos
      if (!ph.crashed && this.course.obst) {
        const v = this._v6 || (this._v6 = new THREE.Vector3()), m = me.model;
        for (const [ox, oz] of [[0, 0], [m.half * 0.95, 0], [-m.half * 0.95, 0], [0, -m.L * 0.45]]) {
          v.set(ox, 0, oz).applyQuaternion(ph.q).add(ph.pos);
          if (AirCourse.obstAt(this.course, v.x, v.y, v.z)) { ph.crash(ox ? 'Zachytil jsi křídlem o překážku' : 'Náraz do překážky', 'ground'); break; }
        }
      }
      this.sync(me);
      if (ph.crashed) this.onCrash(me);
      this.checkGates(me);
      this.landing(ph, dt);
      this.gfx(ph, dt);
    }
    // ---- AI a ostatní hráči ----
    for (const r of this.racers) {
      if (r.kind === 'ai') {
        if (this.countT > 0) this.placeStart(r, this.racers.slice().sort((a, b) => a.slot - b.slot).indexOf(r));
        else { r.prev.copy(r.pos); this.aiPose(r, dt); this.aiPasses(r); }
      } else if (r.kind === 'net') this.updateRemote(r, dt);
      this.poseModel(r, dt);
      // kouř
      const on = r.kind === 'me' ? this.sv.smoke && !r.crashT && this.kind !== 'free' || (r.kind === 'me' && this.sv.smoke && this.kind === 'free' && !ph.onGround) : r.kind === 'net' ? r.smokeOn : this.sv.smoke;
      if (r.kind === 'me' && AIR_SMOKE[this.sv.smk] && AIR_SMOKE[this.sv.smk][1] < 0) r.smoke.mat.uniforms.uCol.value.setHex(this.smokeHex(this.sv.smk, this.clock));
      r.smoke.update(dt, on && r.model.root.visible && this.countT <= 0, r.pos, r.q, r.model.L);
      if (r.kind === 'me' && this.kind !== 'free' && this.countT <= 0 && !r.done && r.phys) { const sp = r.phys.vel.length(); ModeProg.stat(this.sv, 'km', sp * dt); if (sp > 30) ModeProg.stat(this.sv, 'speed', sp * 3.6, true); }
      if (r.tag) { r.tag.visible = r.model.root.visible; r.tag.position.copy(r.pos).y += 6; const dd = this.cam.position.distanceTo(r.pos); r.tag.scale.set(dd * 0.06 + 4, (dd * 0.06 + 4) * 0.19, 1); }
    }
    // gate animace
    for (const o of this.course.gateObjs) {
      if (o.wob > 0) { o.wob = Math.max(0, o.wob - dt * 0.8); for (const pg of o.pyl || []) pg.rotation.z = Math.sin(o.wob * 18) * o.wob * 0.25; }
      const nextI = me.passes % this.course.gates.length, isNext = o.gt.idx === nextI && !me.done && this.kind !== 'free';
      const fl = o.flash > 0 ? (o.flash = Math.max(0, o.flash - dt * 2)) : 0;
      const em = isNext ? 0.35 + 0.35 * Math.sin(this.clock * 6) : fl * 0.8;
      for (const m of o.mats) m.emissive.setRGB(em, em * (isNext ? 0.75 : 1), isNext ? 0 : em);
    }
    // ---- síť ----
    if (this.net) this.netSend(dt);
    // ---- konec závodu ----
    this.checkEnd(dt);
    // ---- kamera, efekty, HUD, zvuk ----
    this.camera(dt);
    this.fx.update(dt, this.course);
    this.hud(dt);
    this.snd(dt);
    this.renderScene(rd, me.pos, dt);
  },
  aiPasses(r) {
    if (this.kind === 'free') return;
    while (!r.done && r.ai.sTot >= this.gateS(r.passes)) {
      r.passes++;
      if (r.passes >= this.totalPasses()) { r.done = true; r.time = this.clock; r.total = r.time; }
    }
  },
  onCrash(me) {
    const ph = me.phys;
    me.crashT = 3.2; this.fx.boom(me.pos, ph.vel, me.model); me.model.root.visible = false;
    this.msg(Ic('burst') + ' ' + ph.crashed.why, 3, 'bad'); Sfx.crash(1); if (Pad.rumble) Pad.rumble(1);
    this.crashes = (this.crashes || 0) + 1;
  },
  // dosednutí: změř svislou rychlost (pro radost z pěkného přistání)
  landing(ph, dt) {
    if (!this._air && ph.onGround) return;
    if (!ph.onGround) { this._air = true; this._vy = ph.vel.y; this._airT = (this._airT || 0) + dt; return; }
    if (this._air && this._airT > 3) {
      const v = -this._vy;
      this.msg(v < 0.8 ? `Přistání jak na peřinu (${v.toFixed(1)} m/s) ${Ic('check')}` : v < 1.8 ? `Pěkné přistání (${v.toFixed(1)} m/s)` : v < 3 ? `Tvrdší dosednutí (${v.toFixed(1)} m/s)` : `Au! Podvozek to skoro nevydržel (${v.toFixed(1)} m/s)`, 3, v < 1.8 ? 'good' : '');
    }
    this._air = false; this._airT = 0;
  },
  // G-efekty: krev odtéká z hlavy (zatmění) při velkém kladném G, při záporném zčervenání
  gfx(ph, dt) {
    const n = ph.n;
    this.maxG = Math.max(this.maxG * Math.exp(-dt * 0.05), n);
    const gt = 5.5 + (ph.P.gSuit || 0);   // anti-G oblek posouvá hranici zatmění
    if (n > gt) this.gStress += 0.085 * Math.pow(n - gt, 1.5) * dt; else this.gStress -= dt * (n < 3 ? 0.45 : 0.15);
    this.gStress = U.clamp(this.gStress, 0, 1.3);
    if (n < -2) this.red += (-n - 2) * 0.25 * dt; else this.red -= dt * 0.5;
    this.red = U.clamp(this.red, 0, 1);
  },
  input(dt) {
    const K = Game.keys, kd = (a) => Settings.kdown(K, a), me = this.me, ph = me.phys;
    let kp = (kd('back') || K.ArrowDown ? 1 : 0) - (kd('forward') || K.ArrowUp ? 1 : 0);
    let kr = (kd('right') || K.ArrowRight ? 1 : 0) - (kd('left') || K.ArrowLeft ? 1 : 0);
    let ky = (K.KeyE ? 1 : 0) - (K.KeyQ ? 1 : 0);
    let thrD = (K.ShiftLeft || K.ShiftRight ? 1 : 0) - (K.ControlLeft || K.ControlRight ? 1 : 0);
    this.brakeIn = K.Space || K.KeyB ? 1 : 0;
    // gamepad (standardní rozložení): levá páčka = knipl, spouště = plyn, bumpery = směrovka
    let gp = null; try { const gps = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of gps) if (g && g.mapping === 'standard') { gp = g; break; } } catch (e) { /* nic */ }
    let ap = 0, ar = 0, ay = 0;
    if (gp) {
      const dz = (v) => Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88;
      ar = dz(gp.axes[0] || 0); ap = dz(gp.axes[1] || 0); ay = dz(gp.axes[2] || 0) * 0.5 + ((gp.buttons[5] && gp.buttons[5].pressed ? 1 : 0) - (gp.buttons[4] && gp.buttons[4].pressed ? 1 : 0));
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0, lt = gp.buttons[6] ? gp.buttons[6].value : 0; thrD += rt - lt;
      if (gp.buttons[0] && gp.buttons[0].pressed) this.brakeIn = 1;
    }
    // myš jako knipl: pomalu se vrací do středu
    this.mIdle = (this.mIdle || 0) + dt;
    if (this.sv.yoke && this.mIdle > 0.25) { const f = Math.exp(-dt * 1.6); this.mStick.x *= f; this.mStick.y *= f; }
    if (!this.sv.yoke) { this.mStick.x = 0; this.mStick.y = 0; }
    const ramp = (cur, tgt, up, down) => { const r = Math.abs(tgt) > Math.abs(cur) || Math.sign(tgt) !== Math.sign(cur) ? up : down; return cur + U.clamp(tgt - cur, -r * dt, r * dt); };
    const S = this.stick;
    const tp = U.clamp(kp + ap + this.mStick.y, -1, 1), tr = U.clamp(kr + ar + this.mStick.x, -1, 1), ty = U.clamp(ky + ay, -1, 1);
    S.p = (ap || this.mStick.y) && !kp ? tp : ramp(S.p, tp, 2.6, 5);
    S.r = (ar || this.mStick.x) && !kr ? tr : ramp(S.r, tr, 4.5, 7);
    S.y = ramp(S.y, ty, 3, 5);
    // zatmění: ruce slábnou
    if (this.gStress > 1) S.p *= 0.4;
    if (thrD && ph) ph.thr = U.clamp(ph.thr + thrD * 0.6 * dt, 0, 1);
    this.lookIdle += dt;   // pohled zůstane, kam ho otočíš (reset = přepnutí kamery V)
  },
  poseModel(r, dt) {
    const m = r.model; m.root.position.copy(r.pos); m.root.quaternion.copy(r.q);
    const st = r.phys || r.aiSt; if (!st) return;
    PlaneModel.pose(m, st, dt);
    const inCk = r.kind === 'me' && this.sv.cam === 'cockpit';
    if (m.head) m.head.visible = !inCk;
    if (m.torso) m.torso.visible = !inCk;
    if (m.glass) m.glass.visible = !inCk;
    if (m.deck) m.deck.visible = !inCk;   // zevnitř by plochy skla jen rušily
    if (m.cockpit) {
      m.cockpit.visible = inCk;
      if (inCk) {
        AirCockpit.build(m);
        AirCockpit.pose(m, { p: this.stick.p, r: this.stick.r, y: this.stick.y, thr: r.phys ? r.phys.thr : 0 });
      }
    }
  },
  camera(dt) {
    const me = this.me, cam = this.cam, q = me.q, P = me.P;
    const camMode = this.sv.cam, scale = me.model.L / 7;
    cam.fov = Settings.s.fov || 70;
    if (!this.camQ) { this.camQ = q.clone(); this.camP = null; }
    const look = this._lq || (this._lq = new THREE.Quaternion()), e = this._le || (this._le = new THREE.Euler(0, 0, 0, 'YXZ'));
    e.set(this.lookPitch, this.lookYaw, 0, 'YXZ'); look.setFromEuler(e);
    if (camMode === 'cockpit') {
      const eye = this._eye || (this._eye = new THREE.Vector3());
      eye.copy(me.model.eye).applyQuaternion(q).add(me.pos);
      // hlava se pod přetížením lehce propadá, při pádu třese
      const shake = (me.phys ? me.phys.stall * 0.012 + Math.min(0.02, me.phys.V * me.phys.V * 2e-7) : 0);
      cam.position.copy(eye).add(this._v4 = (this._v4 || new THREE.Vector3()).set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake - (me.phys ? U.clamp((me.phys.n - 1) * 0.008, -0.03, 0.05) : 0), 0).applyQuaternion(q));
      cam.quaternion.copy(q).multiply(look);
      // pohled pilota: lehce dolů a aspoň 70° zorné pole, aby byla vidět celá přístrojová deska i krajina před nosem
      cam.quaternion.multiply(this._ckTilt || (this._ckTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -7.5 * Math.PI / 180)));
      cam.fov = Math.max(cam.fov, 72);
      cam.near = 0.05;
    } else {
      // sledovací kamera: plynule dohání orientaci letadla (náklon trochu méně), hledí kus před letadlo
      const k = camMode === 'wide' ? 2.2 : 4.5;
      this.camQ.slerp(q, Math.min(1, dt * k));
      const off = this._v5 || (this._v5 = new THREE.Vector3());
      const dist = (camMode === 'wide' ? 32 : 13) * scale, up = (camMode === 'wide' ? 7 : 3.2) * scale;
      off.set(0, up, dist).applyQuaternion(look).applyQuaternion(this.camQ);
      cam.position.copy(me.pos).add(off);
      // kamera nesmí pod terén
      const gh = this.course.height(cam.position.x, cam.position.z) + 1.5; if (cam.position.y < gh) cam.position.y = gh;
      const upv = this._v6 || (this._v6 = new THREE.Vector3()); upv.set(0, 1, 0).applyQuaternion(this.camQ);
      cam.up.copy(upv);
      const tgt = this._v7 || (this._v7 = new THREE.Vector3()); tgt.set(0, up * 0.35, -20 * scale * Math.max(0, Math.cos(this.lookYaw)) * Math.max(0, Math.cos(this.lookPitch))).applyQuaternion(look).applyQuaternion(this.camQ).add(me.pos);
      cam.lookAt(tgt);
      cam.near = 0.3;
      if (me.crashT > 0) { cam.lookAt(me.pos); }
    }
    cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  },
  renderScene(rd, focus, dt) {
    U.snapSun(this.sun, focus, this.sunDir, 400);
    if (this.course && this.course.sky) this.course.sky.position.copy(this.cam.position);
    if (this.course && this.course.waterU) this.course.waterU.uT.value = performance.now() / 1000;
    rd.shadowMap.needsUpdate = true;
    rd.render(this.scene, this.cam);
  },
  netSend(dt) {
    this.sendT -= dt; if (this.sendT > 0) return; this.sendT = 1 / 20;
    const me = this.me, ph = me.phys, e = ph.euler();
    Net.send({ t: 'as', x: +me.pos.x.toFixed(2), y: +me.pos.y.toFixed(2), z: +me.pos.z.toFixed(2), yw: +e.y.toFixed(3), pt: +e.x.toFixed(3), rl: +e.z.toFixed(3),
      da: +ph.da.toFixed(2), de: +ph.de.toFixed(2), dr: +ph.dr.toFixed(2), fl: ph.flaps, rpm: Math.round(ph.rpm), gp: +ph.gearPos.toFixed(2),
      p: me.passes, fr: +this.frac(me).toFixed(3), cr: me.crashT > 0 ? 1 : 0, sm: this.sv.smoke ? 1 : 0 });
  },
  frac(r) {
    const c = this.course, G = c.gates.length, gt = c.gates[r.passes % G], pg = r.passes > 0 ? c.gates[(r.passes - 1) % G] : null;
    const dn = r.pos.distanceTo(gt.pos), seg = pg ? pg.pos.distanceTo(gt.pos) : 400;
    return U.clamp(1 - dn / Math.max(seg, 1), 0, 0.99);
  },
  standings() {
    return this.racers.slice().sort((a, b) => {
      if (a.done && b.done) return (a.total || 1e9) - (b.total || 1e9);
      if (a.done !== b.done) return a.done ? -1 : 1;
      const pa = a.passes + (a.kind === 'net' ? a.frac || 0 : this.frac(a)), pb = b.passes + (b.kind === 'net' ? b.frac || 0 : this.frac(b));
      return pb - pa;
    });
  },
  checkEnd(dt) {
    if (this.kind === 'free' || this.done) return;
    const me = this.me;
    if (!me.done) return;
    this.doneT += dt;
    const others = this.racers.filter(r => r !== me);
    const allDone = others.every(r => r.done);
    if (allDone || this.doneT > (this.net ? 60 : 25)) {
      for (const r of others) if (!r.done) {
        r.done = true;
        // AI, která ještě letí, dostane odhadnutý čas podle svého tempa (pořadí podle toho, kdo je dál); hráči v MP = nedoletěl
        if (r.kind === 'ai') { const pr = r.passes + this.frac(r), T = this.totalPasses(); r.total = this.clock * T / Math.max(0.5, pr) + r.pen; r.est = true; }
        else { r.dnf = true; r.total = Infinity; }
      }
      this.done = true;
      setTimeout(() => this.results(), 1500);
    }
  },
  results() {
    const me = this.me, st = this.standings(), sv = this.sv, key = this.course.T.id + '_' + this.pl;
    const old = sv.pb[key], pb = !old || me.total < old;
    if (pb && this.kind !== 'free') { sv.pb[key] = me.total; this.store(); }
    const pos = st.indexOf(me) + 1;
    if (this.net) Account.mp(pos === 1);
    if (this.kind !== 'free' && !me.dnf && Number.isFinite(me.total)) Account.score('air', this.course.T.id, me.total, PLANES[this.pl].name);
    const rows = st.map(r => ({ me: r === me, col: r.col, cells: [this.esc(r.nick) + (r.kind === 'ai' ? ' ' + Ic('bot') : ''), r.dnf || r.left ? 'nedoletěl' : (r.est ? '~' : '') + this.fmt(r.total), r.pen ? `+${r.pen} s` : '—', PLANES[r.plane].name] }));
    let win = this.kind === 'solo' ? pb : pos === 1;
    // odměny (peníze, XP), výzvy, šampionát
    const fin = !me.dnf && Number.isFinite(me.total), tk = 1 + this.ti * 0.25;
    let money = 0;
    if (this.kind === 'ai' || this.kind === 'cup') money = fin ? Math.round(([1100, 700, 450, 300, 200, 120][pos - 1] || 100) * tk) : 0;
    else if (this.kind === 'solo') money = fin ? Math.round((250 + (pb ? 400 : 0)) * tk) : 0;
    else if (this.net) money = fin ? Math.round((pos === 1 ? 1200 : 400) * tk) : 0;
    const xp = Math.round(money / 3 + (fin ? 40 : 10));
    money = Math.round(money / 10) * 10;
    let ups = [];
    if (this.kind !== 'free') {
      sv.money = (sv.money || 0) + money; ups = this.addXp(xp);
      if (fin && !me.pen) ModeProg.stat(sv, 'clean');
      if (fin && pos === 1 && (this.kind === 'ai' || this.kind === 'cup')) ModeProg.stat(sv, 'wins');
      ModeProg.stat(sv, 'gmax', this.maxG || 0, true); ModeProg.stat(sv, 'pbs', Object.keys(sv.pb).length, true);
    }
    let cupRes = null;
    if (this.kind === 'cup' && this.cupC && ModeProg.cur(sv, AIR_PROG)) {
      cupRes = ModeProg.round(sv, AIR_PROG, { rows: st.map(r => ({ key: r === me ? 'me' : r.rkey, sc: r.dnf || r.left || !Number.isFinite(r.total) ? -1 : r.total, dnf: r.dnf })).map((r, i) => r.dnf ? Object.assign(r, { bonus: -([10, 7, 5, 4, 3, 2][i] || 0) }) : r) });
      win = cupRes.win;
    }
    this.store();
    let rew = this.kind === 'free' ? '' : `<div class="rwd"><span>${Ic('coins')} +${money.toLocaleString('cs-CZ')} Kč</span><span>${Ic('star')} +${xp} XP</span></div>`;
    if (cupRes && cupRes.prize) rew += `<div class="lvlup">${Ic('trophy')} Prémie za šampionát +${cupRes.prize.toLocaleString('cs-CZ')} Kč</div>`;
    for (const [l, b] of ups) rew += `<div class="lvlup">PILOT LEVEL ${l}! Bonus ${b.toLocaleString('cs-CZ')} Kč</div>`;
    if (document.exitPointerLock) document.exitPointerLock();
    this.sndOff();
    if (cupRes) {
      Game.showResults({ win, title: cupRes.title, text: `${this.course.T.name} · ${PLANES[this.pl].name} · ${pos}. v závodě<br>${cupRes.text}`, cols: cupRes.cols, rows: cupRes.rows, reward: rew,
        buttons: cupRes.done ? [{ label: Ic('plane') + ' Hangár', fn: () => { this.crashes = 0; this.enter(); } }] : [{ label: Ic('flag') + ' Další závod', fn: () => { this.crashes = 0; this.startCup(); } }, { label: Ic('plane') + ' Hangár', alt: true, fn: () => { this.crashes = 0; this.enter(); } }] });
      return;
    }
    Game.showResults({ win, title: this.kind === 'solo' ? (pb ? 'NOVÝ REKORD!' : 'CÍL') : pos === 1 ? 'VYHRÁL JSI!' : `${pos}. MÍSTO`, reward: rew,
      text: `${this.course.T.name} · ${PLANES[this.pl].name} · ${this.laps} kola${pb && old ? ` · zlepšení o ${(old - me.total).toFixed(2)} s` : ''}${!pb && old ? ` · rekord ${this.fmt(old)}` : ''}${this.crashes ? ` · havárie: ${this.crashes}` : ''}`,
      cols: ['Pilot', 'Čas', 'Penalizace', 'Letadlo'], rows,
      buttons: this.net ? [{ label: Ic('plane') + ' Zpět do hangáru', fn: () => { Net.endRace(); this.net = false; this.enter(); } }]
        : [{ label: Ic('repeat') + ' Letět znovu', fn: () => { this.crashes = 0; this.start(this.kind); } }, { label: Ic('plane') + ' Hangár', alt: true, fn: () => { this.crashes = 0; this.enter(); } }] });
  },

  // ---------------------------------------------------------------- HUD
  msg(t, dur, cls) { const e = $('ahMsg'); Ic.set(e, t); e.className = cls || ''; e.style.opacity = 1; clearTimeout(this._mt); this._mt = setTimeout(() => { e.style.opacity = 0; }, (dur || 2) * 1000); },
  hud(dt) {
    const me = this.me, ph = me.phys, c = this.course, G = c.gates.length;
    // zatmění / zčervenání
    const v = $('ahVig'), gs = this.gStress, rd = this.red;
    if (gs > 0.05 || rd > 0.05) {
      v.style.display = 'block';
      const a = U.smooth(0.05, 1, gs), hole = U.lerp(70, 0, U.smooth(0.3, 1.15, gs));
      v.style.background = rd > gs ? `radial-gradient(circle, rgba(160,0,0,${rd * 0.25}) ${U.lerp(70, 10, rd)}%, rgba(140,0,0,${rd * 0.85}) 100%)` : `radial-gradient(circle, rgba(0,0,0,0) ${hole}%, rgba(0,0,0,${a}) ${hole + 30}%)`;
      if (gs > 1.05) v.style.background = 'rgba(0,0,0,.94)';
    } else v.style.display = 'none';
    // značka další brány
    const mk = $('ahMark');
    if (this.kind !== 'free' && !me.done) {
      const gt = c.gates[me.passes % G], p = this._v8 || (this._v8 = new THREE.Vector3());
      p.copy(gt.pos).project(this.cam);
      const behind = p.z > 1, W = innerWidth, H = innerHeight;
      let x = (p.x * 0.5 + 0.5) * W, y = (-p.y * 0.5 + 0.5) * H;
      if (behind) { x = W - x; y = H - y; }
      const off = behind || x < 30 || x > W - 30 || y < 30 || y > H - 30;
      if (off) { const cx = W / 2, cy = H / 2, dx = x - cx, dy = y - cy, k = Math.min((W / 2 - 40) / Math.abs(dx || 1), (H / 2 - 40) / Math.abs(dy || 1)); x = cx + dx * k; y = cy + dy * k; }
      mk.style.display = 'block'; mk.style.left = x + 'px'; mk.style.top = y + 'px';
      mk.className = off ? 'off' : '';
      mk.innerHTML = `<i style="transform:rotate(${off ? Math.atan2(y - H / 2, x - W / 2) * 180 / Math.PI + 90 : 0}deg)">${off ? '▲' : '◇'}</i><b>${Math.round(me.pos.distanceTo(gt.pos))} m${gt.level ? ' · ⟷' : ''}</b>`;
    } else mk.style.display = 'none';
    // varování
    const warn = $('ahWarn');
    let w = '';
    if (ph && !me.crashT) {
      const vs = ph.vel.y, agl = ph.pos.y - Math.max(c.height(ph.pos.x, ph.pos.z), c.water === null ? -1e9 : c.water);
      if (ph.stall > 0.25 || (ph.alpha > ph.P.aStall - 0.025 && ph.V > 8 && !ph.onGround)) w = 'PÁD! POVOL KNIPL';
      else if (!ph.onGround && vs < -8 && agl / -vs < 3.2) w = 'TERÉN! VYTÁHNI!';
      else if (ph.n > ph.P.nMax * 0.95) w = 'PŘETÍŽENÍ!';
      else if (ph.sb > 0.3) w = 'BRZDA';
      else if (ph.V < this.vstall(me.plane, ph.P) * 1.15 && !ph.onGround && ph.V > 5) w = 'MALÁ RYCHLOST';
    }
    Ic.set(warn, w); warn.style.display = w ? 'block' : 'none';
    this.hudT -= dt; if (this.hudT > 0) return; this.hudT = 1 / 15;
    // horní lišta
    if (this.kind === 'free') $('ahTop').innerHTML = `<b>VOLNÝ LET</b> · ${c.T.name}${me.crashT > 0 ? '' : ''} <span class="dim">· R = zpět na dráhu</span>`;
    else {
      const lap = Math.min(this.laps, Math.max(1, Math.floor(Math.max(0, me.passes - 1) / G) + 1)), st = this.standings(), pos = st.indexOf(me) + 1;
      const pb = this.sv.pb[c.T.id + '_' + (this.pl || this.sv.plane)];
      $('ahTop').innerHTML = `<span class="big">${this.fmt(me.done ? me.time : this.clock)}</span>${me.pen ? `<span class="bad"> +${me.pen} s</span>` : ''} · Kolo <b>${lap}/${this.laps}</b> · Brána <b>${Math.min(me.passes, this.totalPasses())}/${this.totalPasses()}</b>${this.racers.length > 1 ? ` · <b>${pos}.</b> z ${this.racers.length}` : ''}${pb ? ` <span class="dim">· rekord ${this.fmt(pb)}</span>` : ''}${this.me.phys && this.me.phys.P.boostN ? ` · ${Ic('flame')} <b${this.me.phys.boostT > 0 ? ' style="color:#ff9a3a"' : ''}>${this.me.phys.boostT > 0 ? 'BOOST ' + this.me.phys.boostT.toFixed(1) + ' s' : 'B × ' + this.me.phys.boostN}</b>` : ''}`;
      $('ahBoard').innerHTML = this.racers.length > 1 ? st.map((r, i) => `<div class="${r === me ? 'me' : ''}"><span>${i + 1}.</span> <b style="color:${r.col}">${this.esc(r.nick)}</b> ${r.done ? (r.dnf || r.left ? '—' : Ic('flag') + ' ' + this.fmt(r.total)) : ''}</div>`).join('') : '';
    }
    $('ahInst').style.opacity = this.sv.cam === 'cockpit' ? '0' : '1';
    if (ph) {
      if (this.sv.cam === 'cockpit') {
        // budíky v kokpitu: 30× za sekundu
        this._ckT = (this._ckT || 0) - dt;
        if (this._ckT <= 0 && this.me.model.ck) {
          this._ckT = 1 / 30; const me = this.me, c = this.course;
          AirCockpit.draw(me.model, ph, { time: this.fmt(Math.max(0, me.done ? me.time : this.clock || 0)), gate: this.kind === 'free' ? 'VOLNÝ LET' : `BRÁNA ${Math.min(me.passes, this.totalPasses())}/${this.totalPasses()}`, agl: ph.pos.y - Math.max(c.height(ph.pos.x, ph.pos.z), c.water === null ? -1e9 : c.water), smoke: this.sv.smoke });
        }
      } else this.drawInst(ph);
    }
    this.drawMap();
  },
  drawInst(ph) {
    const cv = $('ahInst'), g = cv.getContext('2d'), W = cv.width, H = cv.height, P = ph.P;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(8,14,22,.62)'; g.beginPath(); g.roundRect ? g.roundRect(0, 0, W, H, 14) : g.rect(0, 0, W, H); g.fill();
    const e = ph.euler(), pitch = e.x, bank = ph.bank || 0;
    // umělý horizont
    const cx = W / 2, cy = 112, R = 92;
    g.save(); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
    g.translate(cx, cy); g.rotate(-bank);
    const ppd = R / 30, off = pitch * 180 / Math.PI * ppd;
    g.fillStyle = '#3a8ad8'; g.fillRect(-R * 2, -R * 3 + off, R * 4, R * 3);
    g.fillStyle = '#8a5a2a'; g.fillRect(-R * 2, off, R * 4, R * 3);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-R * 2, off); g.lineTo(R * 2, off); g.stroke();
    g.font = '11px Arial'; g.fillStyle = '#fff'; g.textAlign = 'left';
    for (let d = -60; d <= 60; d += 10) { if (!d) continue; const y = off - d * ppd, l = d % 20 ? 14 : 26; g.beginPath(); g.moveTo(-l, y); g.lineTo(l, y); g.stroke(); if (!(d % 20)) g.fillText(Math.abs(d), l + 4, y + 4); }
    g.restore();
    // pevný symbol letadla + stupnice náklonu
    g.strokeStyle = '#ffd040'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 46, cy); g.lineTo(cx - 14, cy); g.lineTo(cx - 6, cy + 8); g.moveTo(cx + 46, cy); g.lineTo(cx + 14, cy); g.lineTo(cx + 6, cy + 8); g.stroke();
    g.fillStyle = '#ffd040'; g.fillRect(cx - 2, cy - 2, 4, 4);
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
    for (const a of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const r = a * Math.PI / 180 - Math.PI / 2; g.beginPath(); g.moveTo(cx + Math.cos(r) * (R - 2), cy + Math.sin(r) * (R - 2)); g.lineTo(cx + Math.cos(r) * (R - (a % 30 ? 8 : 14)), cy + Math.sin(r) * (R - (a % 30 ? 8 : 14))); g.stroke(); }
    const br = -bank - Math.PI / 2; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx + Math.cos(br) * (R - 16), cy + Math.sin(br) * (R - 16)); g.lineTo(cx + Math.cos(br + 0.07) * (R - 28), cy + Math.sin(br + 0.07) * (R - 28)); g.lineTo(cx + Math.cos(br - 0.07) * (R - 28), cy + Math.sin(br - 0.07) * (R - 28)); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
    // kulička skluzu
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(cx - 40, cy + R + 4, 80, 12); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + U.clamp(ph.beta * 180, -34, 34), cy + R + 10, 5, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#000'; g.beginPath(); g.moveTo(cx - 7, cy + R + 4); g.lineTo(cx - 7, cy + R + 16); g.moveTo(cx + 7, cy + R + 4); g.lineTo(cx + 7, cy + R + 16); g.stroke();
    // rychlost (vlevo) a výška (vpravo)
    const kmh = ph.V * 3.6, vs = this.vstall(this.me.plane, ph.P) * 3.6;
    const box = (x, label, val, unit, col, sub) => {
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x, 40, 120, 84);
      g.fillStyle = '#9ab'; g.font = '12px Arial'; g.textAlign = 'center'; g.fillText(label, x + 60, 56);
      g.fillStyle = col; g.font = 'bold 34px Arial'; g.fillText(val, x + 60, 94);
      g.fillStyle = '#cde'; g.font = '13px Arial'; g.fillText(unit, x + 60, 112);
      if (sub) { g.fillStyle = '#cde'; g.font = '13px Arial'; g.fillText(sub, x + 60, 142); }
    };
    const agl = ph.pos.y - Math.max(this.course.height(ph.pos.x, ph.pos.z), this.course.water === null ? -1e9 : this.course.water);
    box(14, 'RYCHLOST', Math.round(kmh), 'km/h', kmh < vs * 1.15 ? '#ff5a4a' : kmh > this.vmax(this.me.plane) * 3.6 * 1.25 ? '#ffb347' : '#fff', `max ${Math.round(this.vmax(this.me.plane) * 3.6)}`);
    box(W - 134, 'VÝŠKA', Math.round(ph.pos.y), 'm n. m.', '#fff', `nad zemí ${Math.round(Math.max(0, agl))} m`);
    // variometr
    const vsi = ph.vel.y; g.fillStyle = vsi > 0.5 ? '#8fe38a' : vsi < -0.5 ? '#ffb347' : '#cde'; g.font = 'bold 16px Arial'; g.textAlign = 'center';
    g.fillText(`${vsi > 0 ? '▲' : vsi < 0 ? '▼' : ''} ${Math.abs(vsi).toFixed(1)} m/s`, W - 74, 168);
    // přetížení
    const n = ph.n; g.fillStyle = n > P.nMax * 0.85 || n < -2.5 ? '#ff5a4a' : n > P.nLim * 0.8 ? '#ffb347' : '#fff';
    g.fillText(`${n.toFixed(1)} G`, 74, 168); g.fillStyle = '#9ab'; g.font = '12px Arial'; g.fillText(`max ${this.maxG.toFixed(1)}`, 74, 184);
    // plyn, otáčky, klapky, podvozek, úhel náběhu
    const by = H - 30;
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(14, by, 120, 14); g.fillStyle = '#ffb347'; g.fillRect(14, by, 120 * ph.thr, 14);
    g.fillStyle = '#fff'; g.font = '12px Arial'; g.textAlign = 'left'; g.fillText(`PLYN ${Math.round(ph.thr * 100)} % · ${Math.round(ph.rpm)} ot/min`, 14, by - 4);
    g.textAlign = 'right'; g.fillText(`${P.flapCL.length > 1 ? 'KLAPKY ' + ['0', '1', '2'][ph.flaps] : ''}${P.retract ? ' · PODVOZEK ' + (ph.gearPos > 0.98 ? 'DOLE' : ph.gearPos < 0.02 ? 'NAHOŘE' : '…') : ''}${ph.brake ? ' · BRZDY' : ''}`, W - 14, by - 4);
    const aRatio = U.clamp(ph.alpha / P.aStall, -0.4, 1.3);
    g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(W - 134, by, 120, 14); g.fillStyle = '#c03020'; g.fillRect(W - 134 + 120 * (0.95 / 1.7 + 0.4 / 1.7), by, 120 * (0.35 / 1.7), 14);
    g.fillStyle = aRatio > 0.92 ? '#ff5a4a' : '#8fe38a'; g.fillRect(W - 134 + 120 * (aRatio + 0.4) / 1.7 - 2, by - 2, 4, 18);
    g.fillStyle = '#9ab'; g.textAlign = 'center'; g.fillText('úhel náběhu', W - 74, by + 26);
    // knipl (myš / pozice)
    if (this.sv.yoke) { g.strokeStyle = 'rgba(255,255,255,.35)'; g.strokeRect(cx - 20, H - 44, 40, 40); g.fillStyle = '#ffd040'; g.beginPath(); g.arc(cx + this.stick.r * 18, H - 24 + this.stick.p * 18, 4, 0, Math.PI * 2); g.fill(); }
  },
  drawMap() {
    const cv = $('ahMap'), g = cv.getContext('2d'), W = cv.width, c = this.course;
    const sx = c.maxX - c.minX, sz = c.maxZ - c.minZ, sc = (W - 24) / Math.max(sx, sz), ox = W / 2 - (c.minX + sx / 2) * sc, oz = W / 2 - (c.minZ + sz / 2) * sc;
    const X = (x) => ox + x * sc, Z = (z) => oz + z * sc;
    if (!this.mapBg) {
      const b = this.mapBg = document.createElement('canvas'); b.width = W; b.height = W; const q = b.getContext('2d');
      q.fillStyle = 'rgba(8,14,22,.55)'; q.beginPath(); q.arc(W / 2, W / 2, W / 2, 0, Math.PI * 2); q.fill();
      q.strokeStyle = 'rgba(255,255,255,.55)'; q.lineWidth = 3; q.beginPath();
      c.pts.forEach((p, i) => i ? q.lineTo(X(p.x), Z(p.z)) : q.moveTo(X(p.x), Z(p.z))); q.closePath(); q.stroke();
      const rw = c.rw; q.strokeStyle = '#ccc'; q.lineWidth = 4; q.beginPath(); q.moveTo(X(rw.x - rw.cx * rw.hl), Z(rw.z - rw.cz * rw.hl)); q.lineTo(X(rw.x + rw.cx * rw.hl), Z(rw.z + rw.cz * rw.hl)); q.stroke();
    }
    g.clearRect(0, 0, W, W); g.drawImage(this.mapBg, 0, 0);
    const G = c.gates.length, nx = this.me.passes % G;
    c.gates.forEach((gt, i) => { g.fillStyle = i === nx && this.kind !== 'free' ? '#ffd040' : gt.start ? '#fff' : gt.type === 'ring' ? '#ff6a50' : '#6ab0ff'; g.beginPath(); g.arc(X(gt.pos.x), Z(gt.pos.z), i === nx ? 5 : 3, 0, Math.PI * 2); g.fill(); });
    for (const r of this.racers) {
      if (!r.model.root.visible && r !== this.me) continue;
      const fw = this._v9 || (this._v9 = new THREE.Vector3()); fw.set(0, 0, -1).applyQuaternion(r.q);
      const a = Math.atan2(fw.z, fw.x), x = X(r.pos.x), z = Z(r.pos.z);
      g.fillStyle = r.kind === 'me' ? '#ffd040' : r.col || '#fff'; g.beginPath();
      g.moveTo(x + Math.cos(a) * 8, z + Math.sin(a) * 8); g.lineTo(x + Math.cos(a + 2.5) * 6, z + Math.sin(a + 2.5) * 6); g.lineTo(x + Math.cos(a - 2.5) * 6, z + Math.sin(a - 2.5) * 6); g.fill();
    }
  },

  // ---------------------------------------------------------------- zvuk
  initSnd() {
    const c = Sfx.ctx; if (!c || this.sn) return;
    const gain = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const filt = (t, f, q, to) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = f; x.Q.value = q || 0.7; if (to) x.connect(to); return x; };
    const osc = (t, f, to) => { const o = c.createOscillator(); o.type = t; o.frequency.value = f; o.start(); if (to) o.connect(to); return o; };
    const noise = (to) => { const s = c.createBufferSource(); s.buffer = Sfx.noiseBuf; s.loop = true; s.start(); s.connect(to); return s; };
    const out = gain(0, Sfx.master), lp = filt('lowpass', 900, 0.8, out), shp = c.createWaveShaper();
    const cu = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; cu[i] = Math.tanh(x * 2.2); } shp.curve = cu; shp.connect(lp);
    const drv = gain(0.9, shp);
    const s = this.sn = { out, lp };
    s.o1 = osc('sawtooth', 60, gain(0.55, drv)); s.o2 = osc('square', 30, gain(0.3, drv));
    s.nG = gain(0.25, drv); noise(filt('bandpass', 260, 1.2, s.nG));
    s.pG = gain(0, Sfx.master); s.pF = filt('bandpass', 120, 2.5, s.pG); s.o3 = osc('sawtooth', 80, s.pF);
    s.wG = gain(0, Sfx.master); s.wF = filt('bandpass', 500, 0.6, s.wG); noise(s.wF);
    // varování před pádem: tón → modulace (0..1, přerušování 4 Hz) → hlasitost sG; bez pádu sG = 0 → ticho
    // (dřív šla modulace přímo do sG.gain a tón 880 Hz pískal pořád napůl hlasitě)
    s.sG = gain(0, Sfx.master); const sM = gain(0.5, filt('lowpass', 2000, 0.7, s.sG)); osc('square', 880, sM); s.sL = osc('square', 4, gain(0.5, sM.gain));
    s.rG = gain(0, Sfx.master); noise(filt('lowpass', 150, 0.8, s.rG));
    s.xG = gain(0, Sfx.master); s.xF = filt('lowpass', 700, 0.8, s.xG); s.ox = osc('sawtooth', 60, s.xF); s.ox2 = osc('square', 30, s.xF);
  },
  sndOff() { const s = this.sn; if (!s) return; const t = Sfx.ctx.currentTime; for (const g of [s.out, s.pG, s.wG, s.sG, s.rG, s.xG]) g.gain.setTargetAtTime(0, t, 0.05); },
  snd(dt) {
    const s = this.sn; if (!s) return;
    const c = Sfx.ctx, t = c.currentTime, me = this.me, ph = me.phys, P = me.P, vol = Sfx.engVol === undefined ? 1 : Sfx.engVol;
    const set = (p, v, k) => p.setTargetAtTime(v, t, k || 0.05);
    if (!ph || me.crashT > 0) { this.sndOff(); return; }
    const cock = this.sv.cam === 'cockpit', f = ph.rpm / 60 * P.cyl / 2;
    set(s.o1.frequency, f); set(s.o2.frequency, f / 2);
    set(s.out.gain, vol * (0.16 + 0.32 * ph.thr) * (cock ? 0.8 : 1));
    set(s.lp.frequency, (300 + 1900 * ph.thr) * (cock ? 0.55 : 1) + P.cyl * 40);
    set(s.o3.frequency, ph.rpm / 60 * P.blades); set(s.pF.frequency, ph.rpm / 60 * P.blades * 2);
    set(s.pG.gain, vol * (P.jet ? 0.02 + 0.035 * ph.thr : 0.04 + 0.1 * ph.thr));
    const V = ph.V, ab = P.jet ? ph.ab || 0 : 0;   // forsáž = hluboký řev
    set(s.wG.gain, Math.min(0.5, (V / 110) ** 2 * 0.28) * (cock ? 0.7 : 1) + ph.stall * 0.12 + ab * vol * 0.4); set(s.wF.frequency, ab > 0.2 ? 180 + V * 1.5 : 260 + Math.min(V, 200) * 7);
    const stallW = !ph.onGround && (ph.alpha > P.aStall - 0.03 || ph.stall > 0.2) && V > 8;
    set(s.sG.gain, stallW ? 0.05 : 0, 0.02);
    set(s.rG.gain, ph.onGround ? Math.min(0.35, V / 30 * 0.3) : 0);
    // nejbližší jiné letadlo (průlet kolem = dopplerův jev)
    let best = null, bd = 1e9; for (const r of this.racers) { if (r === me || !r.model.root.visible) continue; const d = r.pos.distanceTo(this.cam.position); if (d < bd) { bd = d; best = r; } }
    if (best && bd < 700) {
      const rel = this._va || (this._va = new THREE.Vector3()); rel.copy(best.pos).sub(this.cam.position).normalize();
      const vr = (best.vel.dot(rel) - ph.vel.dot(rel)), dop = U.clamp(340 / (340 + vr), 0.6, 1.6), fo = best.P.rpmMax * 0.92 / 60 * best.P.cyl / 2 * dop;
      set(s.ox.frequency, fo, 0.08); set(s.ox2.frequency, fo / 2, 0.08); set(s.xG.gain, vol * 0.3 * (1 - bd / 700) ** 2, 0.08);
    } else set(s.xG.gain, 0);
  },
};

// ---------------------------------------------------------------- kouřová stopa (jeden draw call na letadlo)
class AirSmoke {
  constructor(scene, color) {
    const N = this.N = 420;
    this.scene = scene; this.p = new Float32Array(N * 3); this.a = new Float32Array(N); this.s = new Float32Array(N); this.life = new Float32Array(N); this.k = 0; this.t = 0;
    const g = this.g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aA', new THREE.BufferAttribute(this.a, 1)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 1));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 }, uCol: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute float aA; attribute float aS; varying float vA; uniform float uScale;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vA=aA*smoothstep(3.0, 18.0, -mv.z); gl_PointSize = min(aS*uScale/max(-mv.z,0.5), 400.0); gl_Position = projectionMatrix*mv;\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: 'varying float vA; uniform vec3 uCol;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nvoid main(){\n#include <logdepthbuf_fragment>\nvec2 c=gl_PointCoord-0.5; float d=dot(c,c); if(d>0.25) discard; gl_FragColor=vec4(uCol, vA*(1.0-d*4.0)); }',
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; scene.add(this.pts);
    this._v = new THREE.Vector3();
  }
  emit(pos, size, alpha, life) { const i = this.k; this.k = (this.k + 1) % this.N; this.p[i * 3] = pos.x; this.p[i * 3 + 1] = pos.y; this.p[i * 3 + 2] = pos.z; this.s[i] = size; this.a[i] = alpha; this.life[i] = life; this.l0 = this.l0 || new Float32Array(this.N); this.l0[i] = life; }
  update(dt, on, pos, q, L) {
    this.mat.uniforms.uScale.value = innerHeight / (2 * Math.tan((Air.cam.fov * Math.PI / 180) / 2));
    if (on) {
      this.t -= dt;
      while (this.t <= 0) { this.t += 0.035; this._v.set(0, -0.2, (L || 7) * 0.55).applyQuaternion(q).add(pos); this.emit(this._v, 1.0, 0.75, 9); }
    }
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue; }
      this.life[i] -= dt; const f = this.life[i] / this.l0[i];
      this.s[i] += dt * 0.9; this.a[i] = Math.max(0, f) * 0.6;
      this.p[i * 3 + 1] += dt * 0.25;
    }
    this.g.attributes.position.needsUpdate = true; this.g.attributes.aA.needsUpdate = true; this.g.attributes.aS.needsUpdate = true;
  }
  dispose() { this.scene.remove(this.pts); this.g.dispose(); this.mat.dispose(); }
}

// ---------------------------------------------------------------- exploze a trosky
class AirFx {
  constructor(scene) {
    this.scene = scene; this.items = [];
    this.smoke = new AirSmoke(scene, 0x3a3a3a);
  }
  clear() { for (const it of this.items) this.scene.remove(it.m); this.items = []; }
  boom(pos, vel, model) {
    const fire = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.95 }));
    fire.position.copy(pos); this.scene.add(fire); this.items.push({ m: fire, t: 0, fire: true });
    for (let i = 0; i < 26; i++) this.smoke.emit(new THREE.Vector3(pos.x + (Math.random() - 0.5) * 8, pos.y + Math.random() * 5, pos.z + (Math.random() - 0.5) * 8), 6 + Math.random() * 8, 0.9, 6 + Math.random() * 4);
    // trosky: kusy letadla odletí
    const mats = [model.main, U.mat(0x2a2a2a), U.mat(0x9a9ca0)];
    for (let i = 0; i < 14; i++) {
      const s = 0.3 + Math.random() * (i < 4 ? 2.2 : 0.8);
      const m = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.25, s * (0.5 + Math.random())), mats[i % 3]); m.castShadow = true;
      m.position.copy(pos); this.scene.add(m);
      const v = new THREE.Vector3((Math.random() - 0.5) * 30, 8 + Math.random() * 20, (Math.random() - 0.5) * 30).addScaledVector(vel, 0.35);
      this.items.push({ m, t: 0, v, w: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8) });
    }
  }
  update(dt, course) {
    this.smoke.update(dt, false, null, null);
    for (const it of this.items) {
      it.t += dt;
      if (it.fire) { const s = 4 + it.t * 30; it.m.scale.setScalar(s); it.m.material.opacity = Math.max(0, 0.95 - it.t * 1.4); it.m.material.color.setHSL(0.08 - it.t * 0.05, 1, 0.55 - it.t * 0.2); continue; }
      it.v.y -= AIR_G * dt; it.m.position.addScaledVector(it.v, dt);
      it.m.rotation.x += it.w.x * dt; it.m.rotation.y += it.w.y * dt;
      const gh = course.height(it.m.position.x, it.m.position.z);
      if (it.m.position.y < gh + 0.2) { it.m.position.y = gh + 0.2; it.v.multiplyScalar(0.4); it.v.y = Math.abs(it.v.y) * 0.3; it.w.multiplyScalar(0.5); }
      if (it.t < 3 && Math.random() < dt * 8) this.smoke.emit(it.m.position, 2.5, 0.5, 3);
    }
    this.items = this.items.filter(it => { if (it.t > (it.fire ? 1 : 12)) { this.scene.remove(it.m); it.m.geometry.dispose(); return false; } return true; });
  }
}
