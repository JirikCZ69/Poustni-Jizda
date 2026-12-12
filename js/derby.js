// derby.js – režim DEMOLIČNÍ DERBY: aréna, 4–8 aut, každý proti každému, vyhrává poslední pojízdné auto.
// Fyzika = RallyCar (4 kola, zatížení, skluz) + srážky aut impulsem; poškození podle místa nárazu
// (čumák bere motor, bok bolí nejvíc, zadek nejmíň – proto se v derby couvá do soupeřů), promáčklé plechy,
// upadávající díly a kola, kouř a oheň. Garáž s upgrady (motor, chladič, beranidlo, klec, pancíř, gumy),
// sólo proti botům i multiplayer (boty doplní volná místa, počítá je hostitel).
// Pořadí položek v polích se NESMÍ měnit (uložený profil si pamatuje index) – nové díly jen na konec.
const DERBY_CATS = [
  { id: 'engine', name: 'Motor', items: [
    { n: 'Unavený čtyřválec', d: '130 k. Jede, ale moc toho neutáhne.', hp: 130, red: 6000, lay: 'i4', cyl: 4, price: 0, lvl: 1 },
    { n: '2.0 z vrakoviště', d: '165 k, na první rány to stačí.', hp: 165, red: 6400, lay: 'i4', cyl: 4, price: 1800, lvl: 1 },
    { n: 'Šestiválec 3.0', d: '220 k, utáhne i pancíř a klec.', hp: 220, red: 6400, lay: 'i6', cyl: 6, price: 6000, lvl: 3 },
    { n: 'V8 4.6 z policejního sedanu', d: '290 k, dělaný na honičky a nárazy.', hp: 290, red: 6000, lay: 'v8', cyl: 8, price: 14000, lvl: 6 },
    { n: 'V8 6.0 big block', d: '370 k a moment jako buldozer.', hp: 370, red: 5800, lay: 'v8', cyl: 8, price: 30000, lvl: 10 },
    { n: 'V8 s kompresorem', d: '480 k. Rozjezd, který odhodí každého.', hp: 480, red: 6400, lay: 'v8', cyl: 8, price: 60000, lvl: 15 },
    { n: 'Turbodiesel z traktoru', d: '250 k, ale tah od volnoběhu – ideální na tlačení.', hp: 250, red: 4600, lay: 'i6', cyl: 6, price: 11000, lvl: 5 },
    { n: 'V12 z limuzíny', d: '580 k. Nejsilnější srdce na vrakovišti.', hp: 580, red: 6200, lay: 'v8', cyl: 8, price: 110000, lvl: 19 },
  ] },
  { id: 'cool', name: 'Ochrana motoru', items: [
    { n: 'Sériový chladič', d: 'Rána do čumáku jde rovnou do motoru.', em: 1, price: 0, lvl: 1 },
    { n: 'Přesunutý chladič', d: 'Chladič za motorem – motor dostane o 20 % méně.', em: 0.8, price: 2200, lvl: 2 },
    { n: 'Ocelová vana motoru', d: 'Motor dostane o 35 % méně.', em: 0.65, price: 9000, lvl: 5 },
    { n: 'Chlazení schované v kleci', d: 'Motor dostane o polovinu méně.', em: 0.5, price: 26000, lvl: 9 },
    { n: 'Chladič na střeše', d: 'Kam rána nedosáhne. Motor dostane o 62 % méně.', em: 0.38, price: 52000, lvl: 14 },
  ] },
  { id: 'ram', name: 'Beranidlo', items: [
    { n: 'Sériový nárazník', d: 'Plast a pěna. Moc toho nevydrží.', atk: 1, fp: 1, kg: 0, price: 0, lvl: 1 },
    { n: 'Vyztužený nárazník', d: 'Úder +15 %, čumák dostane o 15 % méně.', atk: 1.15, fp: 0.85, kg: 20, price: 1500, lvl: 1 },
    { n: 'Ocelová trubka', d: 'Úder +30 %, čumák o 30 % odolnější.', atk: 1.3, fp: 0.7, kg: 40, price: 5500, lvl: 3 },
    { n: 'Pluh z traverzy', d: 'Úder +50 %, čumák o 45 % odolnější.', atk: 1.5, fp: 0.55, kg: 70, price: 15000, lvl: 7 },
    { n: 'Beranidlo z kolejnice', d: 'Úder +75 %, čumák skoro nezničitelný.', atk: 1.75, fp: 0.42, kg: 100, price: 38000, lvl: 12 },
    { n: 'Radlice ze sněžného pluhu', d: 'Úder ×2, čumák vydrží všechno. Těžká.', atk: 2.0, fp: 0.34, kg: 150, price: 80000, lvl: 17 },
  ] },
  { id: 'cage', name: 'Ochranný rám', items: [
    { n: 'Bez klece', d: 'Auto vydrží 100 bodů poškození.', hp: 100, kg: 0, price: 0, lvl: 1 },
    { n: 'Jednoduchý oblouk', d: 'Výdrž 120.', hp: 120, kg: 25, price: 2500, lvl: 2 },
    { n: 'Šestibodová klec', d: 'Výdrž 145.', hp: 145, kg: 45, price: 8000, lvl: 4 },
    { n: 'Svařovaná klec', d: 'Výdrž 175.', hp: 175, kg: 70, price: 20000, lvl: 8 },
    { n: 'Klec z chrom-molybdenu', d: 'Výdrž 210 a ještě lehčí.', hp: 210, kg: 55, price: 48000, lvl: 13 },
    { n: 'Klec z kolejnic', d: 'Výdrž 250. Auto je spíš tank.', hp: 250, kg: 120, price: 95000, lvl: 18 },
  ] },
  { id: 'plates', name: 'Pancíř boků a zádi', items: [
    { n: 'Holé plechy', d: 'Rána do boku bolí nejvíc.', sp: 1, kg: 0, price: 0, lvl: 1 },
    { n: 'Navařené plechy', d: 'Boky a záď o 15 % odolnější.', sp: 0.85, kg: 35, price: 2000, lvl: 2 },
    { n: 'Zdvojené dveře', d: 'Boky a záď o 30 % odolnější.', sp: 0.7, kg: 60, price: 7000, lvl: 5 },
    { n: 'Pancéřové pláty', d: 'Boky a záď o 45 % odolnější.', sp: 0.55, kg: 95, price: 22000, lvl: 9 },
    { n: 'Tankový pancíř', d: 'Boky a záď o 58 % odolnější.', sp: 0.42, kg: 140, price: 56000, lvl: 15 },
  ] },
  { id: 'tires', name: 'Pneumatiky', items: [
    { n: 'Ojeté gumy', d: 'Trochu kloužou a kola rády upadnou.', tier: 0.97, wr: 1.2, price: 0, lvl: 1 },
    { n: 'Nové silniční', d: 'Lepší úchyt.', tier: 1.02, wr: 1.0, price: 900, lvl: 1 },
    { n: 'Terénní s hrubým vzorkem', d: 'Drží v blátě i v písku.', tier: 1.1, wr: 0.85, price: 4000, lvl: 3 },
    { n: 'Zesílené pneumatiky', d: 'Kolo jen tak neurazíš.', tier: 1.07, wr: 0.5, price: 12000, lvl: 6 },
    { n: 'Plné gumy z vysokozdvižky', d: 'Nedají se prorazit ani skoro utrhnout.', tier: 1.05, wr: 0.25, price: 30000, lvl: 11 },
    { n: 'Traktorové hřeby', d: 'Zakousnou se do čehokoli. Nejlepší úchyt.', tier: 1.18, wr: 0.45, price: 45000, lvl: 14 },
  ] },
  { id: 'layout', name: 'Uložení motoru', items: [
    { n: 'Motor vpředu', d: 'Sériově. Čumák je motor – rány zepředu ho ničí, proto se couvá.', ef: 0.75, er: 0.12, es: 0.3, ez: 1.5, price: 0, lvl: 1 },
    { n: 'Motor přestěhovaný dozadu', d: 'Motor v kufru: do soupeřů můžeš rvát čumákem a nemusíš couvat. Teď ale hlídej záď.', ef: 0.12, er: 0.75, es: 0.3, ez: -1.6, price: 6500, lvl: 3 },
    { n: 'Motor uprostřed v kleci', d: 'Za sedadly a obalený klecí: čumák i záď ho chrání stejně, boky trochu míň.', ef: 0.3, er: 0.3, es: 0.38, ez: -0.2, price: 32000, lvl: 9 },
  ] },
  { id: 'gear', name: 'Převodovka', items: [
    { n: 'Sériový automat', d: 'Líně řadí, dlouhé převody.', final: 4.1, shift: 0.3, price: 0, lvl: 1 },
    { n: 'Zkrácené převody', d: 'Rychlejší rozjezd z místa – v aréně to rozhoduje.', final: 4.7, shift: 0.24, price: 2500, lvl: 2 },
    { n: 'Sekvenční převodovka', d: 'Řadí bleskově, krátké převody.', final: 4.9, shift: 0.1, price: 16000, lvl: 7 },
    { n: 'Derby převodovka s uzávěrkou', d: 'Nejkratší převody a silnější ručka na otočky.', final: 5.3, shift: 0.08, diff: 0.75, price: 36000, lvl: 12 },
  ] },
  { id: 'susp', name: 'Podvozek', items: [
    { n: 'Sériový podvozek', d: 'Kola se po ráně snadno ohnou.', wr: 1, sk: 1.0, price: 0, lvl: 1 },
    { n: 'Zesílená ramena', d: 'Kola o 25 % odolnější.', wr: 0.75, sk: 1.08, price: 2000, lvl: 2 },
    { n: 'Výztuhy náprav', d: 'Kola o 45 % odolnější, auto pevnější v zatáčce.', wr: 0.55, sk: 1.18, price: 11000, lvl: 6 },
    { n: 'Podvozek z dodávky', d: 'Kola o 60 % odolnější, tvrdé pružiny.', wr: 0.4, sk: 1.3, price: 28000, lvl: 11 },
  ] },
  { id: 'nitro', name: 'Nitro', items: [
    { n: 'Bez nitra', d: 'Rozjezd jen motorem.', nc: 0, nd: 0, na: 0, price: 0, lvl: 1 },
    { n: 'Malá láhev', d: '1 nitro na zápas. Rána s nitrem je o 30 % silnější.', nc: 1, nd: 1.0, na: 10, price: 3000, lvl: 2 },
    { n: 'Dvě láhve', d: '2 nitra na zápas.', nc: 2, nd: 1.0, na: 10, price: 9000, lvl: 4 },
    { n: 'Velká láhev', d: '2 delší a silnější nitra.', nc: 2, nd: 1.4, na: 12, price: 20000, lvl: 8 },
    { n: 'Nitro systém s tryskami', d: '3 dlouhá nitra na zápas. Funguje i při couvání.', nc: 3, nd: 1.5, na: 14, price: 42000, lvl: 13 },
  ] },
  { id: 'repair', name: 'Opravy v zápase', items: [
    { n: 'Bez nářadí', d: 'Co se rozbije, zůstane rozbité.', rc: 0, ra: 0, price: 0, lvl: 1 },
    { n: 'Izolepa a drát', d: '1 oprava za zápas: +18 výdrže. Musíš stát 1,6 s.', rc: 1, ra: 18, price: 1200, lvl: 1 },
    { n: 'Svářečka v kufru', d: '1 oprava: +32 výdrže a spraví i kus motoru.', rc: 1, ra: 32, price: 7000, lvl: 4 },
    { n: 'Svářečka a náhradní díly', d: '2 opravy po +32.', rc: 2, ra: 32, price: 22000, lvl: 9 },
    { n: 'Mechanik na zadním sedadle', d: '3 opravy po +38.', rc: 3, ra: 38, price: 45000, lvl: 14 },
  ] },
];
const DERBY_GROUPS = [['motor', Ic('flame') + ' Motor', ['engine', 'cool', 'layout', 'gear']], ['armor', Ic('shield') + ' Pancíř', ['ram', 'cage', 'plates']], ['chassis', Ic('wheel') + ' Podvozek', ['tires', 'susp']], ['tools', Ic('wrench') + ' Výbava', ['nitro', 'repair']]];
// ozdoby: jen vzhled (a chlouba), kupují se jednou, zapínají zvlášť
const DERBY_DECO = [
  { id: 'flag', n: 'Vlajka na anténě', price: 800, lvl: 1 },
  { id: 'cone', n: 'Dopravní kužel na střeše', price: 600, lvl: 1 },
  { id: 'bar', n: 'Majáky na střeše', price: 1500, lvl: 2 },
  { id: 'chains', n: 'Řetězy na nárazníku', price: 2000, lvl: 3 },
  { id: 'skull', n: 'Lebka na kapotě', price: 2500, lvl: 4 },
  { id: 'horns', n: 'Býčí rohy', price: 3500, lvl: 5 },
  { id: 'wing', n: 'Křídlo z vrat od stodoly', price: 4000, lvl: 6 },
  { id: 'stacks', n: 'Komínové výfuky', price: 5000, lvl: 8 },
  { id: 'spikes', n: 'Bodáky na kolech', price: 7000, lvl: 10 },
  { id: 'crown', n: 'Zlatá koruna šampiona', price: 25000, lvl: 1, cup: 2 },
];
// šampionáty: 3 kola, body podle umístění, poháry
const DERBY_CUPS = [
  { n: 'Okresní přebor', d: 'Sousedi, rezavé kombíky a jedna babička.', lvl: 1, bots: 4, tier: 0.08, dm: 0.85, arenas: [0, 1, 0], prize: 2000 },
  { n: 'Krajská liga', d: 'Už mají klece a vyztužené nárazníky.', lvl: 3, bots: 5, tier: 0.25, dm: 0.92, arenas: [1, 2, 0], prize: 5500 },
  { n: 'Pohár vrakovišť', d: 'Profíci, co couvají zádí a míří do boků.', lvl: 6, bots: 6, tier: 0.45, dm: 1, arenas: [2, 0, 1], prize: 12500 },
  { n: 'Národní šampionát', d: 'Sedm aut, pancíře, nitra a svářečky.', lvl: 10, bots: 7, tier: 0.68, dm: 1.05, arenas: [0, 2, 1], prize: 28000 },
  { n: 'Mistrovství Evropy', d: 'Nejlepší demoliční řidiči. Jen pro tanky.', lvl: 14, bots: 7, tier: 0.9, dm: 1.1, arenas: [1, 0, 2], prize: 63000 },
];
const DERBY_CUP_PTS = [10, 7, 5, 4, 3, 2, 1, 0];
const DERBY_CHALL = [
  { id: 'games', n: 'Odehraj zápasy', g: [5, 30, 100], r: [400, 2000, 6000] },
  { id: 'kills', n: 'Vyřaď soupeře', g: [5, 30, 120], r: [750, 3000, 10000] },
  { id: 'wins', n: 'Vyhraj zápas', g: [1, 10, 40], r: [1000, 4000, 12500] },
  { id: 'tbone', n: 'Napal někoho do boku (T-BONE)', g: [10, 60, 250], r: [500, 2500, 7500] },
  { id: 'rear', n: 'Trefa zádí', g: [10, 60, 250], r: [500, 2500, 7500] },
  { id: 'head', n: 'Čelovka', g: [5, 30, 120], r: [500, 2000, 6000] },
  { id: 'wall', n: 'Natlač soupeře do zdi', g: [5, 40, 150], r: [500, 2500, 7000] },
  { id: 'wheels', n: 'Urazit soupeřům kola', g: [3, 25, 100], r: [600, 3000, 8000] },
  { id: 'nitro', n: 'Rána s nitrem', g: [5, 30, 120], r: [750, 3000, 8000] },
  { id: 'repair', n: 'Oprav auto během zápasu', g: [3, 20, 60], r: [400, 2000, 5000] },
  { id: 'survive', n: 'Dožij se konce zápasu', g: [3, 20, 60], r: [750, 3000, 9000] },
  { id: 'pts', n: 'Nasbírej body ze zápasů', g: [10000, 100000, 600000], r: [750, 4000, 15000] },
  { id: 'cups', n: 'Vyhraj šampionát', g: [1, 3, 5], r: [2500, 10000, 30000] },
];
const DERBY_TIME = 240;
const DERBY_BOTS = ['Rezavý Franta', 'Kamikaze Kája', 'Plechovka', 'Drtič', 'Babička Zdena', 'Bourák Béďa', 'Šrot Šimon', 'Zlomená Náprava', 'Turbo Tonda', 'Pepa Pancíř', 'Mlátička', 'Kapota Karel', 'Divoká Dáša', 'Míra Mačkadlo'];
const DERBY_BOT_COL = ['#ffb070', '#f5d04a', '#7ad8ff', '#d0a0ff', '#ff8ab0', '#a8ff7a', '#e8e8e8', '#ffc0a0'];
const DERBY_BODIES = ['kara', 'kombi', 'taxi', 'pickup', 'rally', 'sherif', 'dodavka', 'muscle', 'offroad', 'hotrod'];
const DERBY_PAINT = [0xd8402a, 0x2a6ad8, 0xe8c020, 0x3a9a4a, 0xe0e0d8, 0x8a3ac8, 0xe8702a, 0x2a2a2e, 0x5ac8e0, 0xc83a7a];
// povahy botů: agresor jede po nejbližším, sup dorazí slabé, couvač chrání motor, opatrný se drží stranou a čeká
const DERBY_PERS = [{ id: 'agr', vult: 0.3, rev: 0.15, cow: 0 }, { id: 'vult', vult: 1.2, rev: 0.3, cow: 0.2 }, { id: 'rev', vult: 0.5, rev: 0.9, cow: 0.1 }, { id: 'cow', vult: 0.8, rev: 0.4, cow: 1 }];

const Derby = {
  active: false, mode: null, tab: 'engine', scenes: {}, racers: [],
  // ---------------------------------------------------------------- profil
  load() {
    const d = { money: 2500, xp: 0, lvl: 1, own: {}, eq: {}, paint: 0xd8402a, num: 7, best: {}, arena: 0, bots: 5, cam: 'chase', wins: 0, kills: 0, games: 0,
      deco: [], decoOn: [], cups: {}, cup: null, st: {}, ch: {}, rtab: 'free' };
    this.sv = Object.assign(d, U.store.get('pj_derby', {}));
    for (const k of ['deco', 'decoOn']) if (!Array.isArray(this.sv[k])) this.sv[k] = [];
    for (const k of ['cups', 'st', 'ch']) if (!this.sv[k] || typeof this.sv[k] !== 'object') this.sv[k] = {};
    for (const c of DERBY_CATS) { if (!this.sv.own[c.id]) this.sv.own[c.id] = [0]; if (this.sv.eq[c.id] === undefined) this.sv.eq[c.id] = 0; }
    if (!DERBY_ARENAS[this.sv.arena]) this.sv.arena = 0;
  },
  store() { U.store.set('pj_derby', this.sv); },
  xpNeed(l) { return Math.round(300 * Math.pow(l, 1.2)); },
  addXp(n) {
    const sv = this.sv, ups = []; sv.xp += n;
    while (sv.xp >= this.xpNeed(sv.lvl)) { sv.xp -= this.xpNeed(sv.lvl); sv.lvl++; const b = 500 * sv.lvl; sv.money += b; ups.push([sv.lvl, b]); }
    return ups;
  },
  sorted(c) { return c.items.map((it, i) => [it, i]).sort((x, y) => x[0].lvl - y[0].lvl || x[0].price - y[0].price); },
  part(cat, eq) { const c = DERBY_CATS.find(q => q.id === cat); return c.items[eq[cat]] || c.items[0]; },
  // výkon a podvozek pro RallyCar
  stats(eq) {
    const P = (c) => this.part(c, eq), e = P('engine');
    const g = P('gear'), su = P('susp');
    // derby auto: pohon všech kol, krátké převody, záď drží (gR > gF), rejd se s rychlostí zmenšuje – má jezdit a bourat, ne plavat
    return { hp: e.hp, red: e.red, lay: e.lay, cyl: e.cyl, boost: 0, lag: 1, als: false, ratios: [3.0, 1.9, 1.36, 1.04], final: g.final, shift: g.shift,
      mass: 1080 + P('ram').kg + P('cage').kg + P('plates').kg, brake: 1.15, springK: 1.1 * su.sk, tire: { c: 'all', tier: P('tires').tier * 1.04 }, lc: false, aero: 0, auto: true,
      rwd: false, gF: 1.14, gR: 1.24, stab: 0.35, hbT: 4200 + (g.diff ? 600 : 0), inertia: 1.2, land: 0.5, noRev: false, revDelay: 0.2 };
  },
  // obrana a útok podle dílů
  armor(eq) {
    const P = (c) => this.part(c, eq), n = P('nitro'), rp = P('repair'), ly = P('layout');
    return { ef: ly.ef, er: ly.er, es: ly.es, ez: ly.ez, atk: P('ram').atk, fp: P('ram').fp, sp: P('plates').sp, hp: P('cage').hp, em: P('cool').em, wr: P('tires').wr * P('susp').wr, nc: n.nc, nd: n.nd, na: n.na, rc: rp.rc, ra: rp.ra };
  },
  look(sv) { sv = sv || this.sv; return { body: Dealer.sel(), skin: Dealer.skinSel(), paint: sv.paint, cosm: {}, ex: {}, num: sv.num, eq: Object.assign({}, sv.eq), deco: sv.decoOn.slice() }; },
  stat(k, n) { if (!this.sv) return; const st = this.sv.st; st[k] = (st[k] || 0) + (n || 1); },
  rating(eq) {
    let a = 0, w = 0;
    for (const c of DERBY_CATS) { const ord = this.sorted(c), it = c.items[eq[c.id]] || c.items[0], pos = Math.max(0, ord.findIndex(([q]) => q === it)); a += pos / Math.max(1, ord.length - 1); w++; }
    const v = Math.round(100 + 899 * a / w);
    return { v, cls: v >= 900 ? 'S+' : v >= 750 ? 'S' : v >= 600 ? 'A' : v >= 450 ? 'B' : v >= 300 ? 'C' : 'D' };
  },
  nextUnlock() {
    const sv = this.sv; let lv = Infinity, list = [];
    for (const c of DERBY_CATS) c.items.forEach((it, i) => { if (it.lvl <= sv.lvl || sv.own[c.id].includes(i)) return; if (it.lvl < lv) { lv = it.lvl; list = []; } if (it.lvl === lv) list.push(`${it.n} (${c.name})`); });
    return lv === Infinity ? null : { lvl: lv, list };
  },
  esc(t) { return String(t).replace(/[<>&"]/g, ''); },
  fmtN(n) { return Math.round(n).toLocaleString('cs-CZ'); },

  // ---------------------------------------------------------------- vzhled auta
  makeCar(lk) {
    const p = Rally.makeCar({ body: lk.body, skin: lk.skin, paint: lk.paint, cosm: {}, ex: {} });
    const g = new THREE.Group(); p.root.add(g); p.derbyG = g;
    const eq = lk.eq || {}, lvl = (cat) => { const c = DERBY_CATS.find(q => q.id === cat), it = c.items[eq[cat] || 0] || c.items[0]; return Math.max(0, this.sorted(c).findIndex(([q]) => q === it)); };
    // startovní číslo na dveřích a na střeše
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#f4f4f0'; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.strokeStyle = '#111'; c.lineWidth = 12; c.stroke();
    c.fillStyle = '#111'; c.font = 'bold 140px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(lk.num || 7), 128, 138);
    const nm = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv), transparent: true });
    for (const s of [1, -1]) { const d = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), nm); d.position.set(s * 0.93, 0.66, 0.1); d.rotation.y = s * Math.PI / 2; g.add(d); }
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), nm); top.rotation.x = -Math.PI / 2; top.position.set(0, 0.04, 0.6); p.hood.add(top);
    // beranidlo
    const steel = U.mat(0x3a3a3e), rust = U.mat(0x6a4a34), rl = lvl('ram');
    if (rl >= 1) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.16, 0.16), steel); b.position.set(0, 0.42, 2.38); g.add(b); }
    if (rl >= 2) { for (const s of [-0.55, 0.55]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.12), steel); v.position.set(s, 0.5, 2.4); g.add(v); } const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.14, 0.14), steel); b2.position.set(0, 0.66, 2.4); g.add(b2); }
    if (rl >= 3) { const pl = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.5, 0.1), rl >= 4 ? rust : steel); pl.position.set(0, 0.5, 2.52); pl.rotation.x = -0.35; g.add(pl); }
    if (rl >= 4) { const rail = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 0.28), U.mat(0x5a3a28)); rail.position.set(0, 0.36, 2.62); g.add(rail); }
    // pancíř na dveřích a záď
    const plv = lvl('plates');
    if (plv >= 1) for (const s of [1, -1]) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 1.7 + plv * 0.2), plv >= 3 ? rust : steel); pl.position.set(s * 0.95, 0.48, 0); g.add(pl); }
    if (plv >= 2) { const rp = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.4, 0.06), steel); rp.position.set(0, 0.48, -2.36); g.add(rp); }
    // klec přes okna
    if (lvl('cage') >= 2) for (const s of [1, -1]) { const x = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.3), steel); x.position.set(s * 0.8, 1.05, 0); x.rotation.x = 0.45; g.add(x); }
    // motor vzadu / uprostřed: sání a vzduchový filtr trčí z kufru (je vidět, že tam něco je)
    const lyi = (lk.eq || {}).layout | 0;
    if (lyi > 0) {
      p.root.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(p.root), hy = new THREE.Vector3(); p.hood.getWorldPosition(hy);
      const z = lyi === 1 ? bb.min.z + 0.75 : -0.9, y = lyi === 1 ? hy.y + 0.1 : bb.max.y - 0.05, chrome = new THREE.MeshLambertMaterial({ color: 0xb0b0b4, emissive: 0x202022 });
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.5), U.mat(0x2a2a2e)); blk.position.set(0, y + 0.08, z); g.add(blk);
      const fil = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 16), chrome); fil.position.set(0, y + 0.25, z); g.add(fil);
      for (const sx of [-0.2, 0.2]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), chrome); st.position.set(sx, y + 0.3, z + (lyi === 1 ? -0.32 : 0.32)); st.rotation.x = lyi === 1 ? -0.6 : 0.6; g.add(st); }
    }
    this.decorate(p, g, lk);
    g.traverse(o => { if (o.isMesh) o.castShadow = true; });
    p.det = p.det || {};
    return p;
  },

  // ozdoby na auto (jen vzhled)
  decorate(p, g, lk) {
    const on = lk.deco || []; if (!on.length) return;
    p.root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(p.root), top = bb.max.y, fz = bb.max.z, rz = bb.min.z, hy = new THREE.Vector3(); p.hood.getWorldPosition(hy);
    const M = (c, o) => new THREE.MeshLambertMaterial(Object.assign({ color: c }, o || {})), add = (geo, mat, x, y, z, rx, ry, rz2, par) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz2 || 0); (par || g).add(m); return m; };
    const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (r1, r2, h, n) => new THREE.CylinderGeometry(r1, r2, h, n || 8);
    const chrome = M(0x9a9a9e, { emissive: 0x202022 }), gold = M(0xf0c030, { emissive: 0x4a3008 });
    if (on.includes('flag')) { add(C(0.015, 0.015, 1.5, 5), M(0x222222), -0.72, top + 0.3, rz + 0.5); const cv = document.createElement('canvas'); cv.width = 64; cv.height = 40; const q = cv.getContext('2d'); q.fillStyle = '#' + (lk.paint || 0xd8402a).toString(16).padStart(6, '0'); q.fillRect(0, 0, 64, 40); q.fillStyle = '#111'; for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) q.fillRect(i * 8, j * 8, 8, 8); const f = add(new THREE.PlaneGeometry(0.62, 0.38), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide }), -0.72, top + 0.86, rz + 0.18, 0, Math.PI / 2); p.flag = f; }
    if (on.includes('cone')) { add(C(0.03, 0.2, 0.5, 12), M(0xff6a10), 0.1, top + 0.25, -0.2); add(C(0.09, 0.12, 0.1, 12), M(0xf4f4f0), 0.1, top + 0.27, -0.2); }
    if (on.includes('bar')) { add(B(1.2, 0.08, 0.22), M(0x222226), 0, top + 0.04, 0.15); add(B(0.5, 0.14, 0.2), new THREE.MeshBasicMaterial({ color: 0xff2a1a }), -0.32, top + 0.15, 0.15); add(B(0.5, 0.14, 0.2), new THREE.MeshBasicMaterial({ color: 0x2a6aff }), 0.32, top + 0.15, 0.15); }
    if (on.includes('chains')) for (let i = 0; i < 13; i++) { const t = i / 12, x = -0.85 + t * 1.7; add(new THREE.TorusGeometry(0.045, 0.014, 4, 8), chrome, x, 0.56 - Math.sin(t * Math.PI) * 0.14, fz - 0.02, 0, i % 2 ? Math.PI / 2 : 0); }
    if (on.includes('skull')) { const sk = M(0xf0ece0); add(new THREE.SphereGeometry(0.17, 10, 8), sk, 0, 0.17, 0.3, 0, 0, 0, p.hood); add(B(0.2, 0.1, 0.14), sk, 0, 0.07, 0.42, 0, 0, 0, p.hood); for (const x of [-0.06, 0.06]) add(new THREE.SphereGeometry(0.045, 6, 5), M(0x111111), x, 0.2, 0.44, 0, 0, 0, p.hood); }
    if (on.includes('horns')) for (const sx of [1, -1]) { add(C(0.025, 0.08, 0.42, 8), M(0xe8dcc0), sx * 0.66, hy.y + 0.26, fz - 0.55, 0.35, 0, -sx * 0.7); }
    if (on.includes('wing')) { for (const sx of [0.55, -0.55]) add(B(0.06, 0.4, 0.06), M(0x3a2a1e), sx, top - 0.18, rz + 0.3); add(B(1.9, 0.06, 0.5), M(0x7a5a3a), 0, top + 0.03, rz + 0.25, -0.12); }
    if (on.includes('stacks')) for (const sx of [0.42, -0.42]) { add(C(0.07, 0.07, 0.8, 10), chrome, sx, hy.y + 0.4, fz - 1.15); add(C(0.08, 0.07, 0.06, 10), M(0x1a1a1a), sx, hy.y + 0.81, fz - 1.15); }
    if (on.includes('spikes')) for (const w of p.wheels) { const sd = w.x > 0 ? 1 : -1; add(C(0.0, 0.07, 0.34, 8), chrome, sd * 0.2, 0, 0, 0, 0, -sd * Math.PI / 2, w.pivot); }
    if (on.includes('crown')) { add(C(0.26, 0.24, 0.14, 14, 1), gold, 0, top + 0.08, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; add(new THREE.ConeGeometry(0.05, 0.16, 5), gold, Math.sin(a) * 0.23, top + 0.22, Math.cos(a) * 0.23); } }
  },

  // ---------------------------------------------------------------- garáž
  enter() {
    this.load(); this.active = true; this.mode = 'garage'; this.paused = false;
    Sfx.init();
    for (const id of ['menu', 'race', 'lobby', 'driftHud', 'derbyPause']) $(id).style.display = 'none';
    $('driftMenu').classList.add('derby'); $('driftMenu').style.display = 'flex';
    if (!this.gScene) this.buildGarage();
    this.refreshCar(); this.refreshTrophies(); this.renderGarage();
    Sfx.engine({ rpm: 0, throttle: 0, running: false, speed: 0, slip: 0, wspin: 0, lock: 0, onRoad: true, inCar: false, dist: 99, lay: 'i4', cyl: 4 });
  },
  exit() {
    if (!this.active) return;
    this.active = false; this.mode = null; this.paused = false;
    for (const id of ['driftMenu', 'driftHud', 'derbyPause']) $(id).style.display = 'none';
    $('driftMenu').classList.remove('derby'); $('driftHud').classList.remove('derby');
    Sfx.engine({ rpm: 0, throttle: 0, running: false, speed: 0, slip: 0, wspin: 0, lock: 0, onRoad: true, inCar: false, dist: 99, lay: 'i4', cyl: 4 });
    if (document.pointerLockElement) document.exitPointerLock();
  },
  toMenu() { this.exit(); if (Net.active && Net.inRace) { Net.endRace(); this.net = false; } $('menu').style.display = 'flex'; },
  // dílna: obdélníková hala z tvárnic a vlnitého plechu, pracovní místo se šrafováním, zvedák, ponk, police s poháry
  buildGarage() {
    const sc = this.gScene = new THREE.Scene(), W = 10, D = 7.5, H = 6;
    this.gRoom = { W, D, H };
    sc.background = new THREE.Color(0x15110d); sc.fog = new THREE.Fog(0x15110d, 20, 44);
    sc.add(new THREE.HemisphereLight(0xfff2e4, 0x40342a, 0.72));
    const key = new THREE.SpotLight(0xfff4e0, 1.3, 30, 0.8, 0.55, 1); key.position.set(-1.5, H - 0.4, 2); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); sc.add(key); key.target.position.set(0, 0, 0); sc.add(key.target);
    for (const [x, z, c, i] of [[-5, -3, 0xe8f0ff, 0.55], [5, -3, 0xe8f0ff, 0.55], [-5, 3.5, 0xe8f0ff, 0.45], [5, 3.5, 0xe8f0ff, 0.45]]) { const l = new THREE.PointLight(c, i, 14); l.position.set(x, H - 0.8, z); sc.add(l); }
    const neon = new THREE.PointLight(0xff7a2a, 1.2, 10); neon.position.set(0, 4.3, -D + 1.2); sc.add(neon);
    // textury z canvasu
    const cvTex = (w, h, fn, rx, ry) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; fn(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t; };
    const blocks = cvTex(256, 128, (g, w, h) => { g.fillStyle = '#6e6a64'; g.fillRect(0, 0, w, h); for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) { const x = c * 64 + (r % 2) * 32, y = r * 32, v = 100 + Math.floor(Math.random() * 22); g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(x + 2, y + 2, 60, 28); } }, 6, 3);
    const corr = cvTex(64, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#5a5c5e'); gr.addColorStop(0.25, '#8a8c8e'); gr.addColorStop(0.5, '#6a6c6e'); gr.addColorStop(0.75, '#4a4c4e'); gr.addColorStop(1, '#5a5c5e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(120,70,30,.25)'; for (let i = 0; i < 6; i++) g.fillRect(Math.random() * w, Math.random() * h, 6, 14); }, 40, 1);
    const door = cvTex(64, 64, (g, w, h) => { g.fillStyle = '#8a8478'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) { g.fillStyle = '#6a645a'; g.fillRect(0, y, w, 2); g.fillStyle = '#a49c90'; g.fillRect(0, y + 2, w, 1); } }, 4, 6);
    const lam = (o) => new THREE.MeshLambertMaterial(o);
    const plane = (w, h, mat, x, y, z, ry, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, 0, 'YXZ'); m.receiveShadow = true; sc.add(m); return m; };
    // podlaha, stěny, strop
    const ft = Tex.get('concrete'); const fl = plane(W * 2, D * 2, lam({ color: 0x8e8478, map: ft }), 0, 0, 0, 0, -Math.PI / 2);
    plane(W * 2, H, lam({ map: blocks }), 0, H / 2, -D, 0);                                   // zadní: tvárnice
    plane(D * 2, H, lam({ map: corr }), -W, H / 2, 0, Math.PI / 2);                           // levá: plech
    plane(D * 2, H, lam({ map: corr }), W, H / 2, 0, -Math.PI / 2);                           // pravá: plech
    plane(W * 2, H, lam({ map: corr }), 0, H / 2, D, Math.PI);                                // přední: plech
    plane(W * 2, D * 2, lam({ color: 0x2a2622 }), 0, H, 0, 0, Math.PI / 2);                  // strop
    const rd = plane(5.2, 4.3, lam({ map: door }), W - 0.03, 2.15, -1.2, -Math.PI / 2);      // rolovací vrata
    const M = new U.Merger(), R = U.rng(4242), box = (w, h, d, x, y, z, ry, c, rx, rz) => M.addBox(w, h, d, x, y, z, ry || 0, c, rx, rz);
    const cyl = (r1, r2, h, x, y, z, c, rx, rz, n) => M.add(new THREE.CylinderGeometry(r1, r2, h, n || 10), U.compose(x, y, z, rx || 0, 0, rz || 0, 1, 1, 1), c);
    // obvodové sokly, rám vrat, nosníky stropu
    box(W * 2, 0.3, 0.12, 0, 0.15, -D + 0.06, 0, 0x3a3836); box(W * 2, 0.3, 0.12, 0, 0.15, D - 0.06, 0, 0x3a3836); box(0.12, 0.3, D * 2, -W + 0.06, 0.15, 0, 0, 0x3a3836); box(0.12, 0.3, D * 2, W - 0.06, 0.15, 0, 0, 0x3a3836);
    box(0.2, 4.6, 0.25, W - 0.1, 2.3, -3.9, 0, 0xd8a020); box(0.2, 4.6, 0.25, W - 0.1, 2.3, 1.5, 0, 0xd8a020); box(0.3, 0.45, 5.6, W - 0.15, 4.5, -1.2, 0, 0x4a4846);
    for (let x = -W + 1.5; x < W; x += 3.4) { box(0.22, 0.42, D * 2, x, H - 0.21, 0, 0, 0x4a3a2e); }
    box(W * 2, 0.2, 0.22, 0, H - 0.5, -2, 0, 0x3a3a3e); box(W * 2, 0.2, 0.22, 0, H - 0.5, 2.5, 0, 0x3a3a3e);
    // zářivky
    for (const [x, z] of [[-5, -3], [5, -3], [-5, 3.5], [5, 3.5], [0, -3], [0, 3.5]]) { box(2.0, 0.1, 0.34, x, H - 0.75, z, 0, 0x4a4a4c); for (const a of [-1, 1]) box(0.04, 0.7, 0.04, x + a * 0.8, H - 0.36, z, 0, 0x2a2a2a); }
    // pracovní místo: šrafovaný okraj a zvedák
    box(4.6, 0.012, 7.0, 0, 0.006, 0, 0, 0x34322f);
    const stripe = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.4); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; box(Math.abs(x1 - x0) > 0.01 ? 0.4 : 0.16, 0.016, Math.abs(z1 - z0) > 0.01 ? 0.4 : 0.16, x0 + (x1 - x0) * t, 0.012, z0 + (z1 - z0) * t, 0, i % 2 ? 0x1a1a1a : 0xf0c020); } };
    stripe(-2.4, -3.6, 2.4, -3.6); stripe(-2.4, 3.6, 2.4, 3.6); stripe(-2.4, -3.6, -2.4, 3.6); stripe(2.4, -3.6, 2.4, 3.6);
    for (const sx of [-1, 1]) { box(0.5, 0.05, 0.5, sx * 2.15, 0.03, -0.4, 0, 0x2a4a7a); box(0.2, 2.6, 0.2, sx * 2.15, 1.32, -0.4, 0, 0x2a5aa0); box(0.28, 0.36, 0.28, sx * 2.15, 0.4, -0.4, 0, 0xd8b020); for (const a of [0.5, -0.5]) box(0.1, 0.06, 1.0, sx * 1.75, 0.1, -0.4 + a * 1.0, sx * a * 0.6, 0x3a3a3e); }
    // zadní stěna: ponk, nářadí, skříň, police na poháry, plakáty
    box(3.6, 0.1, 0.9, -4.2, 0.95, -D + 0.55, 0, 0x7a5a3a); for (const x of [-5.85, -2.55]) for (const z of [-D + 0.2, -D + 0.9]) box(0.08, 0.95, 0.08, x, 0.47, z, 0, 0x3a3a3a);
    box(1.3, 0.85, 0.8, -3.0, 0.44, -D + 0.5, 0, 0xb02a1e); for (let i = 0; i < 4; i++) box(1.2, 0.02, 0.02, -3.0, 0.2 + i * 0.2, -D + 0.91, 0, 0x2a2a2a);
    box(0.26, 0.22, 0.2, -5.4, 1.12, -D + 0.45, 0, 0x3a5a8a); box(0.5, 0.18, 0.3, -4.6, 1.09, -D + 0.6, 0.3, 0xd84a2a); box(0.7, 0.04, 0.25, -3.8, 1.02, -D + 0.5, 0.1, 0x9a9a9e);
    box(3.4, 1.4, 0.05, -4.2, 1.95, -D + 0.04, 0, 0x8a6a48);
    for (let i = 0; i < 14; i++) { const x = -5.6 + (i % 7) * 0.45, y = 1.55 + Math.floor(i / 7) * 0.65; box(0.06, 0.38 + R() * 0.2, 0.04, x, y + 0.2, -D + 0.1, (R() - 0.5) * 0.5, [0x9a9a9e, 0x2a2a2a, 0xc83a2a, 0x3a6ac8][i % 4]); }
    for (const y of [1.55, 2.4]) box(3.6, 0.06, 0.42, 4.6, y, -D + 0.22, 0, 0x5a4a3a); for (const x of [2.85, 6.35]) box(0.05, 1.3, 0.4, x, 1.9, -D + 0.22, 0, 0x3a3a3a);
    box(1.0, 2.0, 0.55, 8.8, 1.0, -D + 0.3, 0, 0x4a5a6a); box(0.02, 1.8, 0.02, 8.8, 1.0, -D + 0.58, 0, 0x2a2a2a);
    // levá stěna: pneumatiky, sudy, jeřáb s motorem, svářečka
    const tire = (x, y, z) => M.add(this._tg || (this._tg = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12)), U.compose(x, y, z, 0, 0, 0, 1, 1, 1), 0x1c1c1e);
    for (const [x, z, n] of [[-9.2, -6.6, 7], [-8.4, -6.6, 5], [-9.2, -5.8, 6], [-8.3, 6.6, 4]]) for (let k = 0; k < n; k++) tire(x, 0.13 + k * 0.26, z);
    for (const [x, z, c] of [[-9.3, -1.2, 0xb83a20], [-9.3, -0.4, 0x2a5aa0], [-8.6, -0.8, 0x3a7a3a]]) { cyl(0.3, 0.3, 0.9, x, 0.45, z, c); cyl(0.31, 0.31, 0.04, x, 0.3, z, 0x2a2a2a); cyl(0.31, 0.31, 0.04, x, 0.65, z, 0x2a2a2a); }
    box(0.12, 2.8, 0.12, -7.6, 1.4, 3.2, 0, 0xd8a020); box(1.8, 0.1, 0.1, -7.6, 0.08, 3.2, 0, 0xd8a020); box(0.1, 0.1, 1.6, -7.6, 0.08, 3.2, 0, 0xd8a020); box(2.0, 0.12, 0.12, -6.8, 2.75, 3.2, 0, 0xd8a020, 0, -0.12);
    box(0.03, 0.8, 0.03, -5.9, 2.25, 3.2, 0, 0x2a2a2a); box(0.7, 0.5, 0.55, -5.9, 1.6, 3.2, 0, 0x5a5a5e); box(0.6, 0.2, 0.5, -5.9, 1.95, 3.2, 0, 0x3a3a3e); for (const z of [-0.18, 0, 0.18]) box(0.1, 0.12, 0.08, -5.6, 1.6, 3.2 + z, 0, 0x8a8a8e);
    box(0.6, 0.7, 0.45, -9.1, 0.45, 5.3, 0, 0x2a6a9a); cyl(0.12, 0.12, 1.2, -9.4, 0.7, 5.7, 0x3a8a4a); box(0.5, 0.05, 0.5, -9.1, 0.1, 5.3, 0, 0x2a2a2a);
    // pravá strana: vrak bez kol na pneumatikách, náhradní dveře a kapoty opřené o zeď
    tire(7.3, 0.13, 4.6); tire(7.3, 0.39, 4.6); tire(8.6, 0.13, 5.6);
    box(1.9, 0.75, 4.3, 7.8, 0.95, 5.2, 0.5, 0x7a3a24, 0.04, 0.05); box(1.6, 0.55, 1.9, 7.7, 1.55, 5.1, 0.5, 0x5a2a1a, 0.08, 0.02); box(1.5, 0.04, 1.2, 8.3, 1.36, 6.2, 0.5, 0x2a2a2a, -0.3, 0.2);
    for (let i = 0; i < 4; i++) box(0.06, 1.1, 1.3, W - 0.4 - i * 0.12, 0.6, 3.3 + i * 0.15, 0, [0x2a6ad8, 0xe8c020, 0xd8402a, 0xe0e0d8][i], 0, 0.22);
    // přední stěna: skříňky, gauč, automat, okna
    for (let i = 0; i < 5; i++) { box(0.62, 1.9, 0.5, -6.6 + i * 0.66, 0.95, D - 0.3, 0, i % 2 ? 0x5a6a7a : 0x4a5a6a); box(0.3, 0.04, 0.02, -6.6 + i * 0.66, 1.6, D - 0.56, 0, 0x2a2a2a); }
    box(2.2, 0.45, 0.9, 5.5, 0.32, D - 0.6, 0, 0x6a3a2a); box(2.2, 0.7, 0.25, 5.5, 0.75, D - 0.2, 0, 0x5a2e22); for (const sx of [-1, 1]) box(0.25, 0.6, 0.9, 5.5 + sx * 1.0, 0.55, D - 0.6, 0, 0x5a2e22);
    box(0.9, 1.9, 0.75, 8.6, 0.95, D - 0.5, 0, 0xc83a2a);
    const m = M.build(); if (m) sc.add(m);
    // svítící věci (bez stínu): zářivky, okenní pás, škvíra pod vraty, automat
    const glow = new U.Merger();
    for (const [x, z] of [[-5, -3], [5, -3], [-5, 3.5], [5, 3.5], [0, -3], [0, 3.5]]) for (const a of [-0.08, 0.08]) glow.addBox(1.9, 0.05, 0.06, x, H - 0.82, z + a, 0, 0xf4f8ff);
    for (let i = 0; i < 6; i++) glow.addBox(2.4, 0.7, 0.02, -7.5 + i * 3, H - 1.4, D - 0.03, 0, 0xb8d4e8);
    glow.addBox(0.02, 0.06, 5.0, W - 0.05, 0.03, -1.2, 0, 0xfff0c0);
    glow.addBox(0.7, 1.2, 0.02, 8.6, 1.2, D - 0.89, 0, 0xffd8a0);
    const gm = glow.build(new THREE.MeshBasicMaterial({ vertexColors: true })); gm.castShadow = gm.receiveShadow = false; sc.add(gm);
    // skvrny od oleje
    for (let i = 0; i < 7; i++) { const o = new THREE.Mesh(new THREE.CircleGeometry(0.2 + R() * 0.4, 16), new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.22, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.set((R() - 0.5) * 14, 0.02 + i * 0.001, (R() - 0.5) * 10); sc.add(o); }
    // neonová cedule – text se vejde vždycky (velikost písma podle šířky)
    const sign = cvTex(1024, 256, (g, w, h) => {
      g.fillStyle = '#140a06'; g.fillRect(0, 0, w, h); g.strokeStyle = '#ff7a2a'; g.lineWidth = 10; g.shadowColor = '#ff7a2a'; g.shadowBlur = 22; g.strokeRect(16, 16, w - 32, h - 32);
      const t = 'DÍLNA U VRAKU'; let fs = 150; g.font = `900 ${fs}px Arial`; while (g.measureText(t).width > w - 110 && fs > 40) { fs -= 4; g.font = `900 ${fs}px Arial`; }
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd0a0'; g.shadowBlur = 30; g.fillText(t, w / 2, h / 2 + 6); g.shadowBlur = 0; g.fillStyle = '#fff4e8'; g.fillText(t, w / 2, h / 2 + 6);
    });
    sign.repeat.set(1, 1); sign.wrapS = sign.wrapT = THREE.ClampToEdgeWrapping;
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 1.6), new THREE.MeshBasicMaterial({ map: sign })); sg.position.set(0, 4.4, -D + 0.06); sc.add(sg);
    // plakáty
    const poster = (txt, sub, bg, fg, x, z, ry) => { const t = cvTex(256, 360, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.font = '900 54px Arial'; g.fillText(txt, w / 2, 120); g.font = 'bold 26px Arial'; g.fillText(sub, w / 2, 200); g.fillRect(30, 250, w - 60, 8); g.font = 'bold 22px Arial'; g.fillText('VSTUP 50 Kč', w / 2, 310); }); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(1, 1); plane(1.0, 1.4, new THREE.MeshLambertMaterial({ map: t }), x, 2.3, z, ry); };
    poster('DERBY', 'SOBOTA 15:00', '#e8c020', '#1a1a1a', -9.96, -3, Math.PI / 2); poster('CRASH', 'NOČNÍ STADION', '#c83a2a', '#fff', -9.96, -1.6 + 3.4, Math.PI / 2); poster('VRAK', 'TÝDNE', '#2a2a2e', '#ff7a2a', 1.8 + 6, D - 0.04, Math.PI);
    // místo pro auto, poháry
    this.gTurn = new THREE.Group(); sc.add(this.gTurn);
    this.gTrophy = new THREE.Group(); sc.add(this.gTrophy);
    this.gCam = new THREE.PerspectiveCamera(46, innerWidth / innerHeight, 0.1, 200);
    this.gYaw = 0.6; this.gPitch = 0.2; this.gDist = 7.2;
    const cv = Game.renderer.domElement, on = () => this.active && this.mode === 'garage';
    cv.addEventListener('pointerdown', (e) => { if (on()) this._gDrag = [e.clientX, e.clientY]; });
    addEventListener('pointerup', () => { this._gDrag = null; });
    addEventListener('pointermove', (e) => {
      if (!on() || !this._gDrag) return;
      this.gYaw -= (e.clientX - this._gDrag[0]) * 0.008; this.gPitch = U.clamp(this.gPitch + (e.clientY - this._gDrag[1]) * 0.004, 0.02, 1.15);
      this._gDrag = [e.clientX, e.clientY]; this.gIdle = 0;
    });
    cv.addEventListener('wheel', (e) => { if (on()) { this.gDist = U.clamp(this.gDist + e.deltaY * 0.005, 4.4, 9); this.gIdle = 0; } }, { passive: true });
  },
  // poháry ze šampionátů na polici
  refreshTrophies() {
    const G = this.gTrophy; if (!G) return;
    while (G.children.length) G.remove(G.children[0]);
    const prof = [[0, 0], [0.16, 0], [0.16, 0.05], [0.06, 0.08], [0.04, 0.2], [0.05, 0.24], [0.18, 0.32], [0.2, 0.5], [0.17, 0.5], [0.15, 0.34], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = this._trG || (this._trG = new THREE.LatheGeometry(prof, 16)), D = this.gRoom.D;
    DERBY_CUPS.forEach((cup, i) => {
      const pl = this.sv.cups[i]; if (!pl) return;
      const col = [0, 0xf5c542, 0xc9d2dc, 0xd48a4e][pl], m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: col, emissive: col, emissiveIntensity: 0.15, shininess: 90, specular: 0xffffff }));
      const sc = 0.8 + (i / DERBY_CUPS.length) * 0.7; m.scale.setScalar(sc); m.position.set(3.2 + (i % 3) * 1.15, i < 3 ? 1.58 : 2.43, -D + 0.24); m.castShadow = true; G.add(m);
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), m.material); h.position.set(s * 0.19, 0.4, 0); h.rotation.z = -s * Math.PI / 2; m.add(h); }
    });
  },
  refreshCar() {
    if (this.gParts) this.gTurn.remove(this.gParts.root);
    this.gParts = this.makeCar(this.look()); this.gTurn.add(this.gParts.root);
  },
  renderGarage() {
    const sv = this.sv, st = this.stats(sv.eq), ar = this.armor(sv.eq), need = this.xpNeed(sv.lvl), esc = (t) => this.esc(t);
    const bar = (v, max) => `<span class="gBar"><i style="width:${U.clamp(v / max, 0, 1) * 100}%"></i></span>`;
    let L = `<div class="dmProf"><div class="gLvl">${sv.lvl}</div><div><b>${esc(Game.nick())}</b> · derby level ${sv.lvl}<div class="gXp"><i style="width:${Math.min(100, sv.xp / need * 100)}%"></i></div><span>${this.fmtN(sv.xp)} / ${this.fmtN(need)} XP</span></div><div class="dmMoney">${Ic('coins')} <b>${this.fmtN(sv.money)} Kč</b></div></div>`;
    const rt = this.rating(sv.eq), nu = this.nextUnlock();
    L += `<div class="dmRate"><span class="dmCls c${rt.cls.replace('+', 'p')}">${rt.cls}</span><div><b>Hodnocení auta ${rt.v}</b> <span>/ 999</span>${bar(rt.v - 100, 899)}<span>${nu ? `${Ic('unlock')} lvl ${nu.lvl}: ${esc(nu.list[0])}${nu.list.length > 1 ? ` a ${nu.list.length - 1} další` : ''}` : 'všechno odemčeno'}</span></div></div>`;
    L += `<div class="dmStats"><div class="gRow">Výkon ${bar(st.hp, 580)} <b>${st.hp} k</b></div><div class="gRow">Výdrž ${bar(ar.hp, 210)} <b>${ar.hp}</b></div>` +
      `<div class="gRow">Úder ${bar(ar.atk - 0.8, 0.95)} <b>${Math.round(ar.atk * 100)} %</b></div><div class="gRow">Pancíř ${bar(1.1 - (ar.fp + ar.sp) / 2, 0.62)} <b>${Math.round((1 - (ar.fp + ar.sp) / 2) * 100)} %</b></div><div class="gRow">Hmotnost ${bar(st.mass - 1000, 450)} <b>${st.mass} kg</b></div><div class="gRow">Výbava <b style="margin-left:auto">${Ic('flame')} ${ar.nc}× nitro · ${Ic('wrench')} ${ar.rc}× oprava</b></div></div>`;
    const grp = DERBY_GROUPS.find(g => g[2].includes(this.tab));
    const gOwn = (ids) => ids.reduce((n, id) => n + sv.own[id].length, 0), gAll = (ids) => ids.reduce((n, id) => n + DERBY_CATS.find(c => c.id === id).items.length, 0);
    L += '<div class="dmTabs dmGroups">' + DERBY_GROUPS.map(([id, n, ids]) => `<button class="gTab${grp && grp[0] === id ? ' on' : ''}" data-xg="grp:${id}">${n} <i>${gOwn(ids)}/${gAll(ids)}</i></button>`).join('') +
      `<button class="gTab${this.tab === 'look' ? ' on' : ''}" data-xg="tab:look">${Ic('palette')} Vzhled</button></div>`;
    if (grp) L += '<div class="dmTabs dmSub">' + grp[2].map(id => { const c = DERBY_CATS.find(q => q.id === id), can = c.items.some((it, i) => !sv.own[id].includes(i) && it.lvl <= sv.lvl && it.price <= sv.money); return `<button class="gTab${this.tab === id ? ' on' : ''}" data-xg="tab:${id}">${c.name}${can ? ' <b class="dmNew">●</b>' : ''}</button>`; }).join('') + '</div>';
    L += '<div class="dmList">';
    if (this.tab === 'look') {
      L += '<h3>Barva (zdarma)</h3><div class="gPaint">' + SPRAYS.map(([n, c]) => `<button title="${n}" data-xg="paint:${c}" style="background:#${c.toString(16).padStart(6, '0')}" class="${sv.paint === c ? 'on' : ''}"></button>`).join('') + '</div>';
      L += `<h3>Startovní číslo</h3><div class="amRow"><button class="amOpt" data-xg="num:-1">−</button><b style="font-size:26px;min-width:50px;text-align:center">${sv.num}</b><button class="amOpt" data-xg="num:1">+</button></div>`;
      L += '<h3>Ozdoby</h3>';
      for (const o of DERBY_DECO) {
        const has = sv.deco.includes(o.id), on = sv.decoOn.includes(o.id), locked = sv.lvl < o.lvl, cupL = o.cup && !has;
        const btn = has ? `<button data-xg="deco:${o.id}" class="${on ? '' : 'off'}">${on ? Ic('check') + ' Na autě' : 'Nasadit'}</button>` : cupL ? `<span class="gLock">${Ic('trophy')} vyhraj ${DERBY_CUPS[o.cup].n}</span>` : locked ? `<span class="gLock">${Ic('lock')} lvl ${o.lvl}</span>` : `<button data-xg="dbuy:${o.id}" ${sv.money < o.price ? 'disabled' : ''}>Koupit ${this.fmtN(o.price)} Kč</button>`;
        L += `<div class="gItem${on ? ' eq' : ''}${(locked || cupL) && !has ? ' lock' : ''}"><div><b>${o.n}</b><span>${has ? (on ? 'nasazeno' : 'v dílně') : 'jen pro parádu'}</span></div>${btn}</div>`;
      }
      L += '<div style="font-size:12px;opacity:.75;margin-top:6px">Karoserie a polep se berou z ' + Ic('car') + ' Autosalonu. Beranidlo, pancíř, klec i ozdoby jsou vidět na autě.</div>';
    } else {
      const cat = DERBY_CATS.find(c => c.id === this.tab), own = sv.own[cat.id];
      this.sorted(cat).forEach(([it, i]) => {
        const has = own.includes(i), eq = sv.eq[cat.id] === i, locked = sv.lvl < it.lvl;
        const btn = eq ? '<span class="gOk">' + Ic('check') + ' namontováno</span>' : has ? `<button data-xg="eq:${i}">Namontovat</button>` : locked ? `<span class="gLock">${Ic('lock')} lvl ${it.lvl}</span>` : `<button data-xg="buy:${i}" ${sv.money < it.price ? 'disabled' : ''}>${it.price ? `Koupit ${this.fmtN(it.price)} Kč` : 'Zdarma'}</button>`;
        L += `<div class="gItem${eq ? ' eq' : ''}${locked && !has ? ' lock' : ''}"><div><b>${it.n}</b><span>${it.d || ''}</span></div>${btn}</div>`;
      });
    }
    L += '</div>';
    const rt2 = sv.rtab || 'free', rdy = this.readyChall();
    let R = `<div class="dmTabs xRt">${[['free', Ic('flag') + ' Zápas'], ['cup', Ic('trophy') + ' Šampionát'], ['ch', Ic('star') + ' Výzvy' + (rdy ? ` <b class="dmNew">${rdy}</b>` : '')]].map(([id, n]) => `<button class="gTab${rt2 === id ? ' on' : ''}" data-xg="rtab:${id}">${n}</button>`).join('')}</div>`;
    if (rt2 === 'free') {
      R += '<h3>Aréna</h3><div class="dmMaps">' + DERBY_ARENAS.map((m, i) => `<button class="dmMap${sv.arena === i ? ' on' : ''}" data-xg="arena:${i}"><canvas width="96" height="72" data-xm="${i}"></canvas><div><b>${m.name}</b>${m.night ? ' ' + Ic('moon') : ''}<span>${m.desc}</span><i>rekord: ${sv.best[m.id] ? this.fmtN(sv.best[m.id]) + ' b' : '—'}</i></div></button>`).join('') + '</div>';
      R += '<h3>Boti v aréně</h3><div class="amRow">' + [3, 5, 7].map(n => `<button class="amOpt${sv.bots === n ? ' on' : ''}" data-xg="bots:${n}">${n} aut</button>`).join('') + '</div>';
      R += `<div class="amHint">Soupeři mají díly podle tvého levelu. Výher: <b>${sv.wins}</b> · vyřazených soupeřů: <b>${sv.kills}</b> · zápasů: <b>${sv.games}</b></div>`;
    } else if (rt2 === 'cup') {
      const C = sv.cup;
      if (C) {
        const cup = DERBY_CUPS[C.i], tab = Object.entries(C.pts).sort((a, b) => b[1] - a[1]);
        R += `<div class="xCup on"><div class="xCupH"><b>${Ic('trophy')} ${cup.n}</b><span>kolo ${C.rd + 1} ze 3 · další aréna: ${DERBY_ARENAS[cup.arenas[C.rd]].name}</span></div>` +
          `<div class="xCupR">${[0, 1, 2].map(i => `<i class="${i < C.rd ? 'done' : i === C.rd ? 'now' : ''}">${DERBY_ARENAS[cup.arenas[i]].name}</i>`).join('')}</div>` +
          (tab.length ? `<table class="xCupT">${tab.map(([k, v], i) => `<tr class="${k === 'me' ? 'me' : ''}"><td>${i + 1}.</td><td>${k === 'me' ? esc(Game.nick()) : esc(k)}</td><td>${v} b</td></tr>`).join('')}</table>` : '<div class="amHint">Zatím žádné body – první kolo tě čeká.</div>') +
          `<div class="amRow"><button class="btn" data-xg="cupgo">▶ KOLO ${C.rd + 1}/3</button><button class="btn alt" data-xg="cupquit">Vzdát</button></div></div>`;
      }
      R += `<div class="amHint">Tři kola, body za umístění (10 · 7 · 5 · 4 · 3 · 2 · 1) a +1 za každé vyřazení. Pohár za první tři místa se postaví na poličku v dílně.</div>`;
      DERBY_CUPS.forEach((cup, i) => {
        const won = sv.cups[i], prevOk = i === 0 || sv.cups[i - 1], lvOk = sv.lvl >= cup.lvl, open = prevOk && lvOk, cur = C && C.i === i;
        const medal = won ? Ic('trophy', ['', '#f5c542', '#c9d2dc', '#d48a4e'][won]) : '';
        R += `<div class="xCup${open ? '' : ' lock'}${cur ? ' cur' : ''}"><div class="xCupH"><b>${medal} ${cup.n}</b><span>${cup.bots + 1} aut · ${cup.d}</span><span>prémie ${this.fmtN(cup.prize)} Kč${won ? ` · nejlíp ${won}. místo` : ''}</span></div>` +
          (cur ? '' : open ? `<button data-xg="cup:${i}" ${C ? 'disabled' : ''}>${C ? 'běží jiný' : won ? 'Znovu' : 'Začít'}</button>` : `<span class="gLock">${Ic('lock')} ${!lvOk ? 'lvl ' + cup.lvl : 'stupně v ' + DERBY_CUPS[i - 1].n}</span>`) + '</div>';
      });
    } else {
      R += '<div class="amHint">Výzvy se plní ve všech zápasech (sólo, šampionát i multiplayer). Každá má tři stupně.</div>';
      for (const ch of DERBY_CHALL) {
        const q = this.chState(ch), stars = [0, 1, 2].map(i => Ic(i < q.t ? 'starFill' : 'star', i < q.t ? '#ffc040' : '#6a5a4a')).join('');
        const btn = q.done ? `<span class="gOk">${Ic('check')} hotovo</span>` : q.ready ? `<button data-xg="claim:${ch.id}">Vyzvednout ${this.fmtN(ch.r[q.t])} Kč</button>` : `<span class="xChR">${this.fmtN(ch.r[q.t])} Kč</span>`;
        R += `<div class="gItem xCh${q.ready ? ' eq' : ''}"><div><b>${stars} ${ch.n}</b><span class="gBar"><i style="width:${q.done ? 100 : Math.min(100, q.v / q.goal * 100)}%"></i></span><span>${this.fmtN(Math.min(q.v, q.goal))} / ${this.fmtN(q.goal)}</span></div>${btn}</div>`;
      }
    }
    const K = (x) => Settings.keyName(Settings.key(x));
    R += `<details class="keysWrap"><summary>${Ic('keyboard')} Ovládání a jak vyhrát</summary><div class="keys"><span><b>${K('forward')} / ${K('back')}</b> plyn / brzda a couvání</span><span><b>${K('left')} / ${K('right')}</b> zatáčení</span><span><b>${K('handbrake')}</b> ručka – otočka na místě</span><span><b>${K('nitro')}</b> nitro (když ho máš)</span><span><b>${K('reload')}</b> oprava – zastav a svařuj</span><span><b>${K('camera')}</b> kamera / další auto, když jsi venku</span><span><b>X</b> postavit auto na kola</span><span><b>Esc</b> pauza</span></div>` +
      '<div class="amHint">Vyhrává poslední pojízdné auto (nebo po 4 minutách nejvíc bodů). <b>Čumák je motor</b> – rány zepředu ho ničí, proto profíci <b>couvají zádí do soupeřů</b> (×1,3), nebo si v garáži (Motor → Uložení motoru) <b>přesunou motor dozadu</b> a rvou to čumákem. Nejvíc bolí rána do boku (<b>T-BONE ×1,5</b>). Nitro přidá ráně 30 %. Body jsou za poškození soupeřů a +500 za každé vyřazení.</div></details>';
    $('dmBox').innerHTML = `<div class="dmHead mHead"><h2>${Ic('burst')} DEMOLIČNÍ DERBY</h2><span>Poslední pojízdné auto vyhrává</span></div><div class="dmL">${L}</div><div class="dmR">${R}</div>` +
      `<div class="dmBot">${sv.cup && (sv.rtab || 'free') === 'cup' ? `<button class="btn" data-xg="cupgo">▶ ${DERBY_CUPS[sv.cup.i].n.toUpperCase()} · KOLO ${sv.cup.rd + 1}/3</button>` : '<button class="btn" data-xg="go:solo">▶ SÓLO DERBY</button>'}` + '<button class="btn alt" data-xg="mp">' + Ic('users') + ' MULTIPLAYER</button><button class="btn alt" data-xg="back">← MENU</button></div>';
    for (const cv of $('dmBox').querySelectorAll('canvas[data-xm]')) this.drawMini(cv, +cv.dataset.xm, 0.95);
  },
  garageClick(e) {
    if (!this.active || this.mode !== 'garage') return;
    const b = e.target.closest('[data-xg]'); if (!b || b.disabled) return;
    const [a, v] = b.dataset.xg.split(':'), sv = this.sv;
    Sfx.click();
    if (a === 'tab') this.tab = v;
    else if (a === 'grp') this.tab = DERBY_GROUPS.find(g => g[0] === v)[2][0];
    else if (a === 'buy') {
      const it = DERBY_CATS.find(c => c.id === this.tab).items[+v];
      if (sv.money < it.price || sv.lvl < it.lvl) return;
      sv.money -= it.price; sv.own[this.tab].push(+v); sv.eq[this.tab] = +v; Sfx.coin(); Sfx.install(); this.refreshCar();
    } else if (a === 'eq') { sv.eq[this.tab] = +v; Sfx.install(); this.refreshCar(); }
    else if (a === 'paint') { sv.paint = +v; Sfx.spray(); this.refreshCar(); }
    else if (a === 'num') { sv.num = (sv.num + +v + 98) % 99 + 1; this.refreshCar(); }
    else if (a === 'arena') { sv.arena = +v; Net.syncMode('derby', 'derby:' + sv.arena + ':' + sv.bots); }
    else if (a === 'rtab') sv.rtab = v;
    else if (a === 'dbuy') { const o = DERBY_DECO.find(q => q.id === v); if (!o || sv.deco.includes(v) || sv.money < o.price || sv.lvl < o.lvl || o.cup) return; sv.money -= o.price; sv.deco.push(v); sv.decoOn.push(v); Sfx.coin(); Sfx.install(); this.refreshCar(); }
    else if (a === 'deco') { const i = sv.decoOn.indexOf(v); if (i >= 0) sv.decoOn.splice(i, 1); else if (sv.deco.includes(v)) sv.decoOn.push(v); Sfx.install(); this.refreshCar(); }
    else if (a === 'cup') { const i = +v, cup = DERBY_CUPS[i]; if (sv.cup || !cup || sv.lvl < cup.lvl || (i > 0 && !sv.cups[i - 1])) return; sv.cup = { i, rd: 0, seed: Math.floor(Math.random() * 1e6), pts: {} }; }
    else if (a === 'cupgo') { if (!sv.cup) return; this.store(); return this.start('cup', DERBY_CUPS[sv.cup.i].arenas[sv.cup.rd]); }
    else if (a === 'cupquit') { if (!confirm('Opravdu vzdát šampionát? Body propadnou.')) return; sv.cup = null; }
    else if (a === 'claim') { const ch = DERBY_CHALL.find(q => q.id === v), q = ch && this.chState(ch); if (!q || !q.ready) return; sv.money += ch.r[q.t]; sv.ch[v] = q.t + 1; Sfx.coin(); }
    else if (a === 'bots') { sv.bots = +v; Net.syncMode('derby', 'derby:' + sv.arena + ':' + sv.bots); }
    else if (a === 'go') { this.store(); return this.start('solo', sv.arena); }
    else if (a === 'mp') { this.store(); const md = 'derby:' + sv.arena + ':' + sv.bots; if (Net.isHost || !Net.connected()) Net.mode = md; Game.openLobby(); if (Net.isHost) Net.setMode(md); return; }
    else if (a === 'back') { this.store(); return this.toMenu(); }
    this.store(); this.renderGarage();
  },
  // náhled arény; dots = auta
  drawMini(cv, ai, alpha, dots) {
    const tr = DerbyArena.get(ai), g = cv.getContext('2d'), W = cv.width, H = cv.height, B = tr.bounds, pad = 6;
    const k = Math.min((W - pad * 2) / (B.x1 - B.x0), (H - pad * 2) / (B.z1 - B.z0)), X = (x) => W / 2 + x * k, Y = (z) => H / 2 - z * k;
    g.clearRect(0, 0, W, H); g.globalAlpha = alpha || 1;
    g.fillStyle = tr.def.ground; g.strokeStyle = tr.def.night ? '#e8e8e0' : '#2a2a2a'; g.lineWidth = 2; g.beginPath();
    tr.ring.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#1c1c1e'; for (const o of tr.boxes) { g.beginPath(); g.arc(X(o.x), Y(o.z), Math.max(1.5, o.r * k), 0, 7); g.fill(); }
    if (tr.def.mounds) { g.fillStyle = 'rgba(255,240,200,.35)'; for (const [x, z, , s] of tr.def.mounds) { g.beginPath(); g.arc(X(x), Y(z), s * k, 0, 7); g.fill(); } }
    g.globalAlpha = 1;
    for (const d of dots || []) {
      if (d.out) { g.strokeStyle = d.col; g.lineWidth = 2; const x = X(d.x), y = Y(d.z); g.beginPath(); g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); g.stroke(); continue; }
      g.fillStyle = d.col; g.beginPath(); g.arc(X(d.x), Y(d.z), d.me ? 5 : 4, 0, 7); g.fill(); if (d.me) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); }
    }
  },
  bindUI() {
    $('dmBox').addEventListener('click', (e) => this.garageClick(e));
    $('derbyPause').addEventListener('click', (e) => {
      const b = e.target.closest('[data-xp]'); if (!b) return;
      const a = b.dataset.xp;
      if (a === 'go') this.setPause(false);
      else if (a === 'restart') { this.setPause(false); this.start(this.kind === 'cup' && this.sv.cup ? 'cup' : 'solo', this.ai); }
      else if (a === 'garage') { if (this.net) Net.endRace(); this.net = false; this.enter(); }
    });
    const cv = Game.renderer.domElement, driving = () => this.active && this.mode === 'drive';
    cv.addEventListener('mousedown', (e) => { if (!driving() || this.paused) return; this._mDrag = true; this._mx = e.clientX; this._my = e.clientY; if (document.pointerLockElement !== cv) Game.lock(); });
    addEventListener('mouseup', () => { this._mDrag = false; });
    addEventListener('mousemove', (e) => {
      if (!driving() || this.paused) return;
      let dx, dy;
      if (document.pointerLockElement === cv) { dx = e.movementX; dy = e.movementY; if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return; }
      else if (this._mDrag) { dx = e.clientX - this._mx; dy = e.clientY - this._my; this._mx = e.clientX; this._my = e.clientY; }
      else return;
      const k = 0.0024 * (Settings.s.sens || 1), ny = (this.lookYaw || 0) - dx * k, orbit = this.camMode === 'chase' || this.camMode === 'far' || this.view !== this.me;
      this.lookYaw = orbit ? Math.atan2(Math.sin(ny), Math.cos(ny)) : U.clamp(ny, -2.6, 2.6);
      this.lookPitch = U.clamp((this.lookPitch || 0) - dy * k * (Settings.s.invertY ? -1 : 1), -0.9, 0.7);
    });
    addEventListener('keydown', (e) => this.key(e));
  },
  setPause(on) {
    this.paused = on && !this.net;
    $('derbyPause').style.display = on ? 'flex' : 'none';
    $('xpGo').textContent = this.net ? 'Zpět do arény (běží dál)' : 'Pokračovat';
    $('xpRestart').style.display = this.net ? 'none' : '';
    if (on && document.pointerLockElement) document.exitPointerLock();
    if (!on) Game.lock();
  },
  key(e) {
    if (!this.active || this.mode !== 'drive' || e.repeat) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    if ($('settings').style.display === 'flex') return;
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (e.code === 'Escape') { if ($('race').style.display !== 'flex') this.setPause($('derbyPause').style.display !== 'flex'); return; }
    if (this.paused) return;
    const acts = Settings.actionsFor(e.code), has = (a) => acts.includes(a);
    if (has('radio')) Radio.toggle();
    if (has('camera')) {
      if (!this.me.alive || this.view !== this.me) this.nextView();
      else this.setCam({ chase: 'far', far: 'bonnet', bonnet: 'cockpit', cockpit: 'chase' }[this.camMode] || 'chase');
    }
    if (e.code === 'KeyX' && this.me.alive && this.me.car && this.started && !this.over) this.unflip();
    if (this.me.car && (has('nitro') || has('ability'))) this.nitro(this.me);
    if (this.me.car && has('reload')) this.repair(this.me);
  },

  // ---------------------------------------------------------------- scéna arény
  scene(ai) {
    if (this.scenes[ai]) return this.scenes[ai];
    const tr = DerbyArena.get(ai), d = tr.def, sc = new THREE.Scene(), night = !!d.night;
    sc.background = new THREE.Color(d.sky); sc.fog = new THREE.Fog(d.fog, night ? 60 : 120, night ? 380 : 700);
    sc.add(new THREE.HemisphereLight(night ? 0x8a9ac8 : d.sunset ? 0xffd8b0 : 0xfff4e0, night ? 0x1a1c24 : 0x6a5a40, night ? 0.55 : 0.7));
    const sun = new THREE.DirectionalLight(night ? 0xfff0d8 : d.sunset ? 0xffb070 : 0xfff1d8, night ? 0.75 : 1.0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera; c.left = -60; c.right = 60; c.top = 60; c.bottom = -60; c.near = 1; c.far = 300; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
    sun.position.set(night ? 10 : 40, night ? 90 : d.sunset ? 30 : 70, night ? 6 : 30); sc.add(sun); sc.add(sun.target);
    DerbyArena.mesh(tr, sc);
    // kouř, oheň a jiskry: zásobník spritů
    const sm = document.createElement('canvas'); sm.width = sm.height = 64; const g = sm.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(sm), fx = [];
    for (let i = 0; i < 360; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: true })); s.visible = false; sc.add(s); fx.push({ s, life: 0 }); }
    const cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 2000); cam.rotation.order = 'YXZ'; sc.add(cam);
    return (this.scenes[ai] = { tr, sc, sun, fx, cam, night });
  },

  // ---------------------------------------------------------------- start
  // boti: vzhled a díly z náhodného seedu (v MP stejné u všech)
  botSetup(rng, i, tier) {
    const eq = {};
    for (const c of DERBY_CATS) { const ord = this.sorted(c), k = U.clamp(Math.round(tier * (ord.length - 1) + (rng() - 0.5) * 1.6), 0, ord.length - 1); eq[c.id] = ord[k][1]; }
    const body = DERBY_BODIES[Math.floor(rng() * DERBY_BODIES.length)], paint = DERBY_PAINT[Math.floor(rng() * DERBY_PAINT.length)];
    const deco = DERBY_DECO.filter(q => !q.cup && rng() < 0.08 + tier * 0.22).map(q => q.id);
    return { look: { body, skin: null, paint, cosm: {}, ex: {}, num: 2 + Math.floor(rng() * 96), eq, deco }, pers: DERBY_PERS[Math.floor(rng() * DERBY_PERS.length)], aim: 0.7 + rng() * 0.5, f: 0.5 + rng() };
  },
  start(kind, ai, netSlots, seed) {
    if (!this.sv) this.load();
    this.active = true; this.mode = 'drive'; this.kind = kind; this.ai = ai; this.paused = false; this.net = kind === 'net';
    for (const id of ['driftMenu', 'menu', 'race', 'lobby', 'derbyPause']) $(id).style.display = 'none';
    $('driftMenu').classList.remove('derby');
    const hud = $('driftHud'); hud.style.display = 'block'; hud.classList.add('derby');
    if (!$('dhDmg')) { const c = document.createElement('canvas'); c.id = 'dhDmg'; c.width = 160; c.height = 220; hud.appendChild(c); }
    if (!$('xFeed')) { const f = document.createElement('div'); f.id = 'xFeed'; hud.appendChild(f); }
    if (!$('xTools')) { const f = document.createElement('div'); f.id = 'xTools'; hud.appendChild(f); }
    $('xFeed').innerHTML = '';
    if (Confetti) Confetti.stop();
    if (this.cur) { for (const r of this.racers) { this.cur.sc.remove(r.parts.root); U.dispose(r.parts.root); if (r.tag) { this.cur.sc.remove(r.tag); U.dispose(r.tag); } } for (const o of this.loose || []) { this.cur.sc.remove(o.obj); U.dispose(o.obj); } }
    const S = this.cur = this.scene(ai), tr = S.tr;
    for (const p of S.fx) { p.life = 0; p.s.visible = false; }
    this.loose = [];
    const cup = kind === 'cup' && this.sv.cup ? DERBY_CUPS[this.sv.cup.i] : null; this.cupDef = cup;
    const rng = U.rng((cup ? this.sv.cup.seed : seed || Math.floor(Math.random() * 1e6)) + 17);
    const humans = netSlots ? netSlots.slice().sort((a, b) => a - b) : [Net.slot || 0], mySlot = this.net ? Net.slot : humans[0];
    const nBots = this.net ? U.clamp(this.netBots === undefined ? 5 : this.netBots, 0, Math.max(0, 8 - humans.length)) : cup ? cup.bots : U.clamp(this.sv.bots || 5, 1, 7);
    const tier = this.net ? 0.45 : cup ? cup.tier : U.clamp((this.sv.lvl - 1) / 16, 0, 1) * 0.8 + 0.05;
    // kolik botů smí jet po tobě naráz a jak tvrdě ti ubližují (sólo) – začátečník nemá být sestřelen v první minutě
    this.dmgMe = this.net ? 1 : cup ? cup.dm : U.clamp(0.8 + (this.sv.lvl - 1) * 0.025, 0.8, 1.05);
    this.maxOnMe = this.net ? 9 : this.sv.lvl < 5 && !cup ? 1 : 2;
    const ids = humans.concat(Array.from({ length: nBots }, (_, i) => 10 + i)), n = ids.length;
    const names = U.shuffle(DERBY_BOTS, rng);   // stejná jména botů u všech hráčů
    this.racers = ids.map((id, k) => {
      const bot = id >= 10, mine = id === mySlot && !bot, B = bot ? this.botSetup(rng, id - 10, tier) : null;
      const look = mine ? this.look() : bot ? B.look : { body: 'kara', paint: SLOT_PAINT[id] || 0x888888, cosm: {}, ex: {}, num: id + 1, eq: {} };
      const local = mine || (bot && (!this.net || Net.isHost));
      const r = { id, bot, mine, local, nick: mine ? Game.nick() : bot ? names[(id - 10) % names.length] : Net.nickOf(id), col: bot ? DERBY_BOT_COL[(id - 10) % DERBY_BOT_COL.length] : SLOT_COL[id] || '#fff',
        look, arm: this.armor(look.eq), mass: this.stats(look.eq).mass, alive: true, outT: 0, sc: 0, kills: 0, dealt: 0, last: { by: -1, t: -9 }, lostVis: [], offVis: [false, false, false, false], smT: 0, sk: 0 };
      r.hp = r.max = r.arm.hp; r.nit = r.arm.nc; r.nT = 0; r.rep = r.arm.rc; r.repT = 0;
      r.parts = this.makeCar(look); S.sc.add(r.parts.root);
      const sp = DerbyArena.spawn(tr, k, n);
      r.pose = { x: sp.x, z: sp.z, y: sp.y, h: sp.h, p: 0, r: 0, st: 0, v: 0, w: 0, brk: 0 };
      if (local) { const cs = this.stats(look.eq); if (bot) cs.revDelay = 0.1; r.car = new RallyCar(cs); r.car.reset(sp.x, sp.z, sp.h, sp.y); }
      if (mine) r.hands = Hands.carRig(r.parts);
      if (bot) r.ai = { tgt: null, ret: 0, mode: 'atk', t: 0, stuckT: 0, pushT: 0, st: 1, P: B.pers, aim: B.aim, f: B.f, hbT: 0, hitT: 9, grudge: -1, useRev: false, nitT: 2 + Math.random() * 4, idleT: 0 };
      if (!mine) { r.tag = this.makeTag(r.nick, r.col); S.sc.add(r.tag); }
      r.parts.spot.intensity = S.night ? 2.4 : 0; r.parts.headMat.emissive.setHex(S.night ? 0xfff2c0 : 0);
      return r;
    });
    this.me = this.racers.find(r => r.mine); this.view = this.me;
    this.clock = -3.5; this.started = false; this.over = false; this.endWait = undefined; this.overT = 0; this.shown = false; this.lastCount = 99;
    this.pairT = {}; this.msgT = 0; this.sendT = 0; this.botT = 0; this.endSent = false;
    $('dhPop').innerHTML = '';
    this.goAt = null; this.readySet = new Set(); this.readyDL = performance.now() / 1000 + 15; this._waitMsg = false;
    this.lookYaw = this.lookPitch = 0;
    this.setCam(this.sv.cam || 'chase');
    $('dhMap').textContent = tr.def.name + (this.net ? ' · DERBY MULTIPLAYER' : ' · DEMOLIČNÍ DERBY');
    if (cup) $('dhMap').textContent = `${cup.n} · kolo ${this.sv.cup.rd + 1}/3 · ${tr.def.name}`;
    const tip = this.me.arm.ez < -1 ? 'Motor máš vzadu – rvi to do nich čumákem, záď chraň!' : this.me.arm.ez < 1 ? 'Motor máš uprostřed – můžeš čumákem i zádí.' : 'Couvej zádí do soupeřů, čumák je motor!';
    this.msg(cup ? `${cup.n} – kolo ${this.sv.cup.rd + 1} ze 3. ${tip}` : `${n} aut v aréně – vyhrává poslední pojízdné. ${tip}`, 4.5);
  },
  makeTag(nick, col) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = 'rgba(16,10,6,.6)'; g.fillRect(0, 8, 256, 48); g.fillStyle = col; g.font = 'bold 32px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(nick).slice(0, 15), 128, 33);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true })); s.scale.set(3.2, 0.8, 1); s.renderOrder = 5; return s;
  },
  startNet(seed, slots, mode) {
    if (Game.playing) { location.reload(); return; }
    if (Drag.active) Drag.exit(); if (Rally.active) Rally.exit(); if (Air.active) Air.exit(); if (Drift.active) Drift.exit();
    this.load(); this.net = true;
    const mp = String(mode).split(':'), ai = U.clamp(+mp[1] || 0, 0, DERBY_ARENAS.length - 1);
    this.netBots = mp[2] !== undefined && mp[2] !== '' ? U.clamp(+mp[2] | 0, 0, 7) : 5;
    $('menu').style.display = 'none'; $('lobby').style.display = 'none';
    this.start('net', ai, slots, seed);
    Net.send({ t: 'xcar', look: this.me.look });
    this.readySet.add(Net.slot); Net.send({ t: 'xready' });
    const pend = (this.pending || []).filter(d => Net.fresh(d)); this.pending = [];
    for (const d of pend) this.onNet(d);
  },
  setCam(m) {
    this.camMode = m; const cam = this.cur.cam, p = this.view.parts;
    if ((m === 'cockpit' || m === 'bonnet') && this.view === this.me) {
      p.root.add(cam);
      if (m === 'cockpit') cam.position.set(0.38, 1.2, -0.28); else cam.position.set(0, 1.32, 0.9);
      cam.rotation.set(m === 'cockpit' ? -0.07 : -0.06, Math.PI, 0);
    } else { this.cur.sc.add(cam); this._cp = null; }
    this.lookYaw = this.lookPitch = 0;
    if (this.me.hands) this.me.hands.rig.visible = m === 'cockpit' && this.view === this.me;
    if (this.view === this.me) { this.sv.cam = m; this.store(); }
    $('driftHud').classList.toggle('incar', m === 'cockpit' && this.view === this.me);
  },
  nextView() {
    const al = this.racers.filter(r => r.alive && r !== this.me);
    if (!al.length) return;
    const i = al.indexOf(this.view); this.view = al[(i + 1) % al.length];
    this.setCam('chase'); this.msg(`Sleduješ: ${this.esc(this.view.nick)}`, 1.5);
  },
  unflip() {
    const r = this.me, c = r.car;
    if ((this._flipT || 0) > this.clock) { this.msg('Postavit jde jen jednou za 5 s', 1.2, 'bad'); return; }
    this._flipT = this.clock + 5;
    c.reset(c.x, c.z, c.h, DerbyArena.height(this.cur.tr, c.x, c.z) + 0.3); c.wz = null;
    this.hurt(r, 4, 'front', 0, 1.4, 0, 1, -1, true);
    this.msg('Auto zpátky na kolech (−4 výdrže)', 1.5);
  },

  // ---------------------------------------------------------------- snímek
  frame(dt) {
    const rd = Game.renderer;
    if (this.mode === 'garage') {
      this.gIdle = (this.gIdle || 0) + dt;
      if (this.gIdle > 4 && !this._gDrag) this.gYaw += dt * 0.12;
      const cam = this.gCam; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      const Rm = this.gRoom;
      cam.position.set(Math.sin(this.gYaw) * Math.cos(this.gPitch) * this.gDist, 1 + Math.sin(this.gPitch) * this.gDist, Math.cos(this.gYaw) * Math.cos(this.gPitch) * this.gDist);
      cam.position.x = U.clamp(cam.position.x, -Rm.W + 0.7, Rm.W - 0.7); cam.position.z = U.clamp(cam.position.z, -Rm.D + 0.7, Rm.D - 0.7); cam.position.y = U.clamp(cam.position.y, 0.45, Rm.H - 0.9);
      cam.lookAt(0, 0.75, 0);
      rd.shadowMap.needsUpdate = true; rd.render(this.gScene, cam);
      return;
    }
    if (this.mode !== 'drive') return;
    const S = this.cur;
    if (!this.paused) {
      if (this.net) this.netClock(); else this.clock += dt;
      const cd = Math.ceil(-this.clock);
      if (!this.started && cd !== this.lastCount && cd <= 3 && cd >= 1) { this.lastCount = cd; Sfx.tone(620, 0.14, 0.18, 'square'); this.count(String(cd)); }
      if (!this.started && this.clock >= 0) { this.started = true; Sfx.tone(1100, 0.4, 0.22, 'square'); this.count('BOURAT!'); setTimeout(() => { $('dhCount').style.opacity = 0; }, 800); }
      for (const p in this.pairT) if ((this.pairT[p] -= dt) <= 0) delete this.pairT[p];
      for (const r of this.racers) if (r.local) this.drive(r, dt);
      for (const r of this.racers) if (!r.local) this.interp(r, dt);
      for (const r of this.racers) if (r.local) this.collideWorld(r);
      this.collideCars();
      for (const r of this.racers) { if (r.local) this.syncPose(r); this.vis(r, dt); }
      this.fx(dt);
      if (this.net) {
        this.sendT -= dt; if (this.sendT <= 0) { this.sendT = 1 / 20; Net.send(this.state()); }
        if (Net.isHost) { this.botT -= dt; if (this.botT <= 0) { this.botT = 1 / 15; const b = this.botState(); if (b.length) Net.send({ t: 'xb', b }); } }
      }
      this.checkEnd(dt);
    }
    this.camera(dt);
    this.hud(dt);
    const p = this.view.pose; U.snapSun(S.sun, p, this._sunDir || (this._sunDir = new THREE.Vector3(30, 70, 25)), 80);
    rd.shadowMap.needsUpdate = true;
    rd.render(S.sc, S.cam);
  },
  netClock() {
    const now = performance.now() / 1000;
    if (this.goAt === null) {
      this.clock = -3.5;
      if (Net.isHost && (Object.keys(Net.players).every(s => this.readySet.has(+s)) || now > this.readyDL)) { const at = now + 3.5; Net.send({ t: 'xgo', at }); this.goAt = at; }
      else if (!this._waitMsg) { this._waitMsg = true; this.msg('Čekám, až se aréna načte všem hráčům…', 15); }
      return;
    }
    if (this._waitMsg) { this._waitMsg = false; this.msgT = 0.01; }
    this.clock = now - this.goAt;
  },
  // ovládání: hráč z klávesnice / volantu, boti z AI
  drive(r, dt) {
    const c = r.car, go = this.started && !this.over && r.alive;
    let inp;
    if (r.mine) {
      const K = Game.keys, KD = (a) => (Settings.kdown(K, a) ? 1 : 0);
      inp = go ? Object.assign(Pad.mix(KD('forward'), KD('back'), KD('left') - KD('right')), { hb: Settings.down(K, 'handbrake') }) : { thr: !this.started ? Math.max(KD('forward'), Pad.thr()) : 0, brk: 0, steer: 0, hb: true };
      r.direct = !!inp.direct;
    } else inp = go ? this.think(r, dt) : { thr: 0, brk: 0, steer: 0, hb: true };
    if (!r.alive) { inp.thr = 0; inp.brk = 0.3; }
    // oprava: auto stojí, jiskry od svářečky
    if (r.repT > 0 && r.alive) {
      r.repT -= dt; inp = { thr: 0, brk: 0, steer: 0, hb: true };
      if (Math.random() < dt * 14) { const [wx, wz] = this.l2w(r.pose, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 3.4); this.sparks(wx, r.pose.y + 0.5, wz, 3); }
      if (r.repT <= 0) this.repairDone(r);
    }
    if (!this.started) { c.vx = c.vz = 0; c.wF = c.wR = 0; c.r = 0; }
    c.step(dt, inp, this.cur.tr);
    // nitro: tah ve směru jízdy (i couvání), plný plyn
    if (r.nT > 0) {
      r.nT -= dt;
      const dir = r.nDir || 1, sh = Math.sin(c.h), ch = Math.cos(c.h), vf = c.vx * sh + c.vz * ch;
      if (vf * dir < 26) { c.vx += sh * dir * r.arm.na * dt; c.vz += ch * dir * r.arm.na * dt; }
      if (Math.random() < dt * 40) { const [wx, wz] = this.l2w(r.pose, (Math.random() - 0.5) * 0.6, dir > 0 ? -2.3 : 2.4); this.puff(wx, r.pose.y + 0.4, wz, Math.random() < 0.5 ? 0x4aa8ff : 0xc8e8ff, 0.4, -sh * dir * 4, 0.4, -ch * dir * 4, 0.35, true); }
    }
    if (r.mine) {
      Sfx.engine({ rpm: r.alive ? c.rpm : 0, throttle: c.thr, running: r.alive, speed: c.speed, slip: c.slipAmt, wspin: c.wspin, lock: c.hb && c.speed > 3 ? 0.6 : 0, onRoad: false, inCar: true,
        dist: 0, lay: c.s.lay || 'i4', cyl: c.s.cyl || 4, ind: 0, boost: r.nT > 0 ? 1 : 0, exhaust: true });
    }
  },
  nitro(r) {
    if (!r.alive || !this.started || this.over || r.nT > 0 || r.repT > 0) return;
    if (r.nit <= 0) { if (r.mine) this.msg(r.arm.nc ? 'Nitro došlo' : 'Nemáš nitro – kup ho v garáži (Výbava)', 1.4, 'bad'); return; }
    const c = r.car; r.nit--; r.nT = r.arm.nd; r.nDir = c.vf < -1 || (c.gear === -1 && c.vf < 0.5) ? -1 : 1;
    if (r.mine) { Sfx.burst(0.5, 900, 0.35, 'bandpass'); this.pop(`${Ic('flame')} NITRO!`, 'flip', 0.9); }
    else if (this.near(r)) Sfx.burst(0.3, 900, 0.15, 'bandpass');
  },
  repair(r) {
    if (!r.alive || !this.started || this.over || r.repT > 0 || r.nT > 0) return;
    if (r.rep <= 0) { if (r.mine) this.msg(r.arm.rc ? 'Opravy došly' : 'Nemáš nářadí – kup ho v garáži (Výbava)', 1.4, 'bad'); return; }
    if (r.car.speed > 2.5) { if (r.mine) this.msg('Na opravu musíš zastavit', 1.2, 'bad'); return; }
    if (r.hp >= r.max - 2) { if (r.mine) this.msg('Auto je v pořádku', 1); return; }
    r.rep--; r.repT = 1.6;
    if (r.mine) { this.msg(`${Ic('wrench')} Svařuju… (1,6 s, stůj!)`, 1.6); Sfx.burst(1.4, 2400, 0.12, 'highpass'); }
  },
  repairDone(r) {
    const c = r.car, d = c.dmg, a = r.arm.ra, k = 100 / r.max;
    r.hp = Math.min(r.max, r.hp + a);
    for (const z of ['front', 'rear', 'left', 'right']) d[z] = Math.max(0, d[z] - a * 1.4 * k);
    d.engine = Math.max(0, d.engine - a * (a >= 30 ? 1.0 : 0.5) * k);
    for (let i = 0; i < 4; i++) if (!d.off[i]) d.wheel[i] = Math.max(0, d.wheel[i] - a * 1.2 * k);
    if (r.mine) { this.pop(`${Ic('wrench')} OPRAVENO +${a}`, 'tan', 1.6); Sfx.install(); this.stat('repair'); }
  },
  syncPose(r) { const c = r.car; Object.assign(r.pose, { x: c.x, z: c.z, y: c.y, h: c.h, p: c.pitch, r: c.roll, st: c.steer, v: c.vf, w: c.wR, brk: c.brk }); r.vx = c.vx; r.vz = c.vz; },
  // ---------------------------------------------------------------- AI botů
  // cíl: blízko, slabý (sup), ten kdo mi ublížil (pomsta); nesmí se na jednoho slétnout všichni
  pickTarget(r) {
    const A = r.ai, c = r.car, P = A.P; let best = null, bs = 1e9;
    for (const o of this.racers) {
      if (o === r || !o.alive) continue;
      const crowd = this.racers.filter(q => q.ai && q !== r && q.alive && q.ai.tgt === o).length;
      let s = Math.hypot(o.pose.x - c.x, o.pose.z - c.z) * (0.75 + Math.random() * 0.5) + crowd * 14 - (1 - o.hp / o.max) * 22 * P.vult - (o === A.tgt ? 6 : 0) - (A.grudge === o.id ? 14 : 0);
      if (o.mine && crowd >= this.maxOnMe) s += 80;
      if (s < bs) { bs = s; best = o; }
    }
    A.tgt = best; A.ret = 3.5 + Math.random() * 4.5;
  },
  // zaseknutí se pozná podle povelu: stejný směr (plyn / couvání) drží přes 1,3 s a auto se nehne
  think(r, dt) {
    const o = this.thinkCore(r, dt), A = r.ai, c = r.car;
    if (A.mode === 'unstuck') return o;
    const cmd = o.thr > 0.5 ? 1 : o.brk > 0.5 ? -1 : 0;
    if (cmd !== A.cmd) { A.cmd = cmd; A.cmdT = 0; } A.cmdT = (A.cmdT || 0) + dt;
    A.stuckT = cmd && A.cmdT > 1.3 && Math.abs(c.vf) < 0.7 && this.clock > 1.5 ? A.stuckT + dt : 0;
    if (A.stuckT > 0.45) { A.mode = 'unstuck'; A.t = 0.9 + Math.random() * 0.5; A.st = -(Math.sign(c.steer) || 1); A.ub = cmd > 0; A.stuckT = 0; A.cmd = 9; }
    return o;
  },
  thinkCore(r, dt) {
    const c = r.car, A = r.ai, P = A.P, d = this.cur.tr.def;
    A.ret -= dt; A.hitT += dt; A.nitT -= dt;
    if (A.mode !== A.pm) { A.pm = A.mode; A.mt = 0; } A.mt = (A.mt || 0) + dt;
    if (A.ret <= 0 || !A.tgt || !A.tgt.alive) this.pickTarget(r);
    const T = A.tgt;
    const sh = Math.sin(c.h), ch = Math.cos(c.h), toL = (wx, wz) => { const dx = wx - c.x, dz = wz - c.z; return [dx * ch - dz * sh, dx * sh + dz * ch]; };
    const steerTo = (wx, wz, k) => { const [x, z] = toL(wx, wz); return U.clamp(Math.atan2(x, z) * (k || 2.4), -1, 1); };
    if (!T) return { thr: 0.4, brk: 0, steer: 0.5, hb: false };
    // oprava, když je zle a nikdo není blízko
    if (r.rep > 0 && r.hp < r.max * 0.38 && r.repT <= 0) {
      const near = Math.min(...this.racers.filter(o => o !== r && o.alive).map(o => Math.hypot(o.pose.x - c.x, o.pose.z - c.z)));
      if (near > 16) { if (c.speed < 2.5) { this.repair(r); return { thr: 0, brk: 0, steer: 0, hb: true }; } return { thr: 0, brk: 1, steer: 0, hb: false }; }
    }
    const dist = Math.hypot(T.pose.x - c.x, T.pose.z - c.z), lead = Math.min(1.0, dist / Math.max(9, c.speed + 5)) * A.aim;
    const tvx = T.car ? T.car.vx : T.vx || 0, tvz = T.car ? T.car.vz : T.vz || 0;
    const ax = T.pose.x + tvx * lead, az = T.pose.z + tvz * lead, [lx, lz] = toL(ax, az), a = Math.atan2(lx, lz);
    // zaseknutý: stojí a chce jet → kus opačně s opačným rejdem
    if (A.mode === 'unstuck') { A.t -= dt; if (A.t <= 0) A.mode = 'atk'; return A.ub ? { thr: 0, brk: 1, steer: A.st, hb: false } : { thr: 1, brk: 0, steer: A.st, hb: false }; }
    // po ráně (nebo když se jen tlačí) odjet a vzít si rozjezd – jinak se auta jen přetlačují a nic se neděje
    A.pushT = dist < 5.2 && c.speed < 4 ? A.pushT + dt : 0;
    if (A.mode === 'atk' && (A.hitT < 0.12 || A.pushT > 0.55)) {
      A.mode = 'back'; A.t = 1.2 + Math.random() * 0.8; A.want = 10 + Math.random() * 8; A.hitT = 9; A.pushT = 0;
      A.useRev = Math.random() < (r.arm.er > r.arm.ef ? 0 : P.rev) && r.hp > r.max * 0.2;   // příště couváním zádí (chrání motor)
      A.bs = (Math.random() - 0.5) * 0.8;
      if (Math.random() < 0.35) this.pickTarget(r);
    }
    if (A.mode === 'back') {
      A.t -= dt; if (A.t <= 0 || dist > A.want || (A.mt > 1.3 && Math.abs(c.vf) < 0.5)) A.mode = 'atk';
      // couvač si nabírá rozjezd dopředu (pak se otočí zádí), ostatní couvají a drží čumák na cíli
      if (A.useRev) return { thr: 1, brk: 0, steer: U.clamp(-a * 1.5 + A.bs, -1, 1), hb: false };
      const fwdWall = DerbyArena.sd(d, c.x - sh * 4, c.z - ch * 4) < 2;
      if (fwdWall) { A.mode = 'atk'; }
      return { thr: 0, brk: 1, steer: U.clamp(A.bs - lx * 0.15, -1, 1), hb: false };
    }
    // opatrný bot se na začátku drží stranou a nechá ostatní, ať se rozbijí
    if (P.cow > 0.5 && this.clock < 35 && r.hp > r.max * 0.5 && dist < 14 && T.ai) {
      const [ox, oz] = [c.x * 0.6, c.z * 0.6];
      return { thr: 0.75, brk: 0, steer: steerTo(-T.pose.x + ox, -T.pose.z + oz), hb: false };
    }
    // nitro při rozjezdu na cíl
    if (r.nit > 0 && A.nitT <= 0 && r.nT <= 0) {
      const aligned = A.useRev ? Math.abs(U.wrapAngle(a - Math.PI)) < 0.18 : Math.abs(a) < 0.15;
      if (aligned && dist > 7 && dist < 24) { this.nitro(r); A.nitT = 8 + Math.random() * 8; }
    }
    // útok zádí: když je cíl za autem, couvej do něj
    if (A.useRev && Math.abs(a) > 1.9 && dist < 26) return { thr: 0, brk: 1, steer: U.clamp(-lx / Math.max(2, Math.abs(lz)) * 2.6, -1, 1), hb: false };
    if (A.useRev && dist < 8 && Math.abs(a) < 1.2) A.useRev = false;   // cíl je stejně před čumákem
    let steer = U.clamp(a * 2.4, -1, 1) + Math.sin(this.clock * A.f + r.id) * 0.05, thr = Math.abs(a) > 1.4 && c.vf > 9 ? 0.7 : 1, hb = false;
    // otočka ručkou, když je cíl hodně z boku (jen při jízdě dopředu)
    if (Math.abs(a) > 1.6 && c.vf > 7 && A.hbT <= 0) A.hbT = 0.5;
    if (A.hbT > 0) { A.hbT -= dt; hb = A.hbT > 0.18; }
    // nejet zbytečně do zdi, když cíl není blízko
    if (dist > 10 && DerbyArena.sd(d, c.x + sh * 7, c.z + ch * 7) < 3) { steer = steerTo(0, 0, 2.6); thr = 0.75; }
    return { thr, brk: 0, steer: U.clamp(steer, -1, 1), hb };
  },

  // ---------------------------------------------------------------- srážky
  l2w(ps, lx, lz) { const sh = Math.sin(ps.h), ch = Math.cos(ps.h); return [ps.x + ch * lx + sh * lz, ps.z - sh * lx + ch * lz]; },
  toLocal(ps, wx, wz) { const sh = Math.sin(ps.h), ch = Math.cos(ps.h); return [wx * ch - wz * sh, wx * sh + wz * ch]; },
  collideWorld(r) {
    const c = r.car, tr = this.cur.tr, d = tr.def, m = c.s.mass, I = m * 1.6, R = 0.95;
    let worst = 0, wn = null, wp = null;
    const hit = (cx, cz, nx, nz, pen, e) => {
      c.x += nx * pen; c.z += nz * pen;
      const px = (cx - nx * R) - c.x, pz = (cz - nz * R) - c.z, vpx = c.vx + c.r * pz, vpz = c.vz - c.r * px, vn = vpx * nx + vpz * nz;
      if (vn >= 0) return;
      const arm = pz * nx - px * nz, J = -(1 + e) * vn / (1 / m + arm * arm / I);
      c.vx += J * nx / m; c.vz += J * nz / m; c.r += J * arm / I;
      const tx = -nz, tz = nx, vt = vpx * tx + vpz * tz; c.vx -= tx * vt * 0.15; c.vz -= tz * vt * 0.15;
      if (-vn > worst) { worst = -vn; wn = [nx, nz]; wp = [px, pz]; }
    };
    for (const lz of [1.5, 0, -1.5]) {
      const [cx, cz] = c.local2world(0, lz), sd = DerbyArena.sd(d, cx, cz);
      if (sd < R) { const [nx, nz] = DerbyArena.sdN(d, cx, cz); hit(cx, cz, nx, nz, R - sd, 0.25); }
      for (const b of tr.boxes) { const q = U.circleVs(cx, cz, R, b); if (q) hit(cx, cz, q.nx, q.nz, q.depth, 0.2); }
    }
    if (worst > 3 && r.alive && this.started) {
      // zeď bolí méně než soupeř; když tě do ní někdo před chvílí natlačil, body jdou jemu
      const [lx, lz] = this.toLocal(c, wp[0], wp[1]), [nlx, nlz] = this.toLocal(c, wn[0], wn[1]);
      const zone = lz > 1.0 ? 'front' : lz < -1.0 ? 'rear' : lx > 0 ? 'left' : 'right', prot = zone === 'front' ? r.arm.fp : r.arm.sp;
      const dmg = Math.pow(worst - 3, 1.25) * 0.42 * prot;
      const by = r.last.by >= 0 && this.clock - r.last.t < 1.8 ? r.last.by : -1;
      if (dmg > 0.4) {
        this.hurt(r, dmg, zone, lx, lz, nlx, nlz, by);
        if (by >= 0) { this.credit(by, Math.round(dmg * 8), 'DO ZDI!', r); if (this.me && by === this.me.id && dmg > 3) this.stat('wall'); }
        if (r.mine || r === this.view) this.shake = Math.min(1, worst / 14);
        if (r.mine || this.near(r)) Sfx.crash(Math.min(1, worst / 16) * (r.mine ? 1 : 0.5));
      }
    }
  },
  near(r) { const v = this.view.pose; return Math.hypot(r.pose.x - v.x, r.pose.z - v.z) < 30; },
  // auto proti autu: aspoň jedno musí být počítané tady (lokální); každé auto si škody počítá jeho „majitel“
  collideCars() {
    const L = this.racers, R = 0.95;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const A = L[i], B = L[j];
      if (!A.local && !B.local) continue;
      const pa = A.pose, pb = B.pose;
      if (Math.abs(pa.x - pb.x) > 7 || Math.abs(pa.z - pb.z) > 7) continue;
      let best = null;
      for (const la of [1.5, 0, -1.5]) for (const lb of [1.5, 0, -1.5]) {
        const [ax, az] = A.local ? A.car.local2world(0, la) : this.l2w(pa, 0, la), [bx, bz] = B.local ? B.car.local2world(0, lb) : this.l2w(pb, 0, lb);
        const dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz), pen = 2 * R - d;
        if (pen > 0 && d > 1e-4 && (!best || pen > best.pen)) best = { pen, nx: dx / d, nz: dz / d, cx: (ax + bx) / 2, cz: (az + bz) / 2 };
      }
      if (!best) continue;
      const { pen, nx, nz, cx, cz } = best;
      // rozstrčit (každý lokální svou půlku; vzdálené auto si to udělá samo)
      if (A.local) { A.car.x += nx * pen * 0.5; A.car.z += nz * pen * 0.5; }
      if (B.local) { B.car.x -= nx * pen * 0.5; B.car.z -= nz * pen * 0.5; }
      const vel = (Q, px, pz) => Q.local ? [Q.car.vx + Q.car.r * pz, Q.car.vz - Q.car.r * px] : [Q.vx || 0, Q.vz || 0];
      const rax = cx - pa.x, raz = cz - pa.z, rbx = cx - pb.x, rbz = cz - pb.z;
      const [vax, vaz] = vel(A, rax, raz), [vbx, vbz] = vel(B, rbx, rbz), vn = (vax - vbx) * nx + (vaz - vbz) * nz;
      if (vn >= 0) continue;
      const mA = A.mass, mB = B.mass, IA = mA * 1.6, IB = mB * 1.6, armA = raz * nx - rax * nz, armB = rbz * nx - rbx * nz;
      const J = -(1 + 0.42) * vn / (1 / mA + armA * armA / IA + 1 / mB + armB * armB / IB);   // pružnější odraz → rány auta rozhodí a roztočí
      if (A.local) { A.car.vx += J * nx / mA; A.car.vz += J * nz / mA; A.car.r += J * armA / IA; }
      if (B.local) { B.car.vx -= J * nx / mB; B.car.vz -= J * nz / mB; B.car.r -= J * armB / IB; }
      const s = -vn, key = A.id + ':' + B.id;
      if (s < 2.5 || !this.started || this.over || this.pairT[key]) { if (s > 1.2 && (A.mine || B.mine)) Sfx.burst(0.06, 380, Math.min(0.25, s * 0.06), 'lowpass'); continue; }
      this.pairT[key] = 0.45;
      if (A.ai) A.ai.hitT = 0; if (B.ai) B.ai.hitT = 0;
      // kdo do koho čím
      const zoneOf = (Q, wx, wz) => { const [lx, lz] = this.toLocal(Q.pose, wx, wz); return lz > 0.6 ? 'front' : lz < -0.6 ? 'rear' : lx > 0 ? 'left' : 'right'; };
      const zA = zoneOf(A, -nx, -nz), zB = zoneOf(B, nx, nz);
      if (A.local && A.alive) this.impact(A, B, zA, zB, s, cx, cz, nx, nz);
      if (B.local && B.alive) this.impact(B, A, zB, zA, s, cx, cz, -nx, -nz);
      this.sparks(cx, (pa.y + pb.y) / 2 + 0.6, cz, Math.min(14, 4 + s));
      if (A.mine || B.mine || this.near(A)) { Sfx.crash(Math.min(1, s / 15) * (A.mine || B.mine ? 1 : 0.55)); if (A.mine || B.mine) this.shake = Math.min(1, s / 12); }
    }
  },
  // V dostal ránu od X: vz = místo na V, xz = čím X udeřil, s = rychlost nárazu, n = směr od X k V
  impact(V, X, vz, xz, s, cx, cz, nx, nz) {
    if (!X.alive && s < 6) return;
    const atk = xz === 'front' ? X.arm.atk : xz === 'rear' ? 0.95 : 0.6, zm = vz === 'front' ? 0.85 : vz === 'rear' ? 0.7 : 1.3, prot = vz === 'front' ? V.arm.fp : V.arm.sp;
    const nit = X.nT > 0 ? 1.3 : 1, me = V.mine && !this.net && X.bot ? this.dmgMe : 1;
    const mf = U.clamp(Math.sqrt(X.mass / V.mass), 0.8, 1.3), dmg = Math.pow(s - 2.5, 1.3) * 0.95 * atk * zm * prot * mf * nit * me;
    if (dmg < 0.3) return;
    if (V.ai && Math.random() < 0.6) V.ai.grudge = X.id;
    const [lx, lz] = this.toLocal(V.pose, cx - V.pose.x, cz - V.pose.z), [nlx, nlz] = this.toLocal(V.pose, nx, nz);
    V.last = { by: X.id, t: this.clock };
    // styl: T-bone (čumákem do boku), zádí (couváním), čelovka
    const tag = (vz === 'left' || vz === 'right') && xz === 'front' && s > 7 ? 'T-BONE!' : xz === 'rear' && s > 5 ? 'ZÁDÍ!' : vz === 'front' && xz === 'front' && s > 8 ? 'ČELOVKA!' : '';
    const mul = (tag === 'T-BONE!' ? 1.5 : tag === 'ZÁDÍ!' ? 1.3 : 1) * (nit > 1 ? 1.2 : 1);
    if (X.mine && X.local) { if (tag === 'T-BONE!') this.stat('tbone'); else if (tag === 'ZÁDÍ!') this.stat('rear'); else if (tag === 'ČELOVKA!') this.stat('head'); if (nit > 1 && s > 5) this.stat('nitro'); }
    this.hurt(V, dmg, vz, lx, lz, nlx, nlz, X.id);
    this.credit(X.id, Math.round(dmg * 10 * mul), nit > 1 && s > 5 ? (tag ? tag + ' + NITRO' : 'NITRO RÁNA!') : tag, V);
  },
  // body útočníkovi (u vzdáleného hráče / bota hostitele přes síť)
  credit(id, pts, tag, V) {
    if (pts <= 0) return;
    const X = this.racers.find(q => q.id === id); if (!X) return;
    if (X.local) { X.sc += pts; X.dealt += pts; if (X.mine) this.pop(`+${pts}${tag ? ' · ' + tag : ''}`, tag ? 'big' : 'bank', 1.2); }
    else if (this.net) Net.send({ t: 'xhit', to: id, pts, tag, v: V.id });
  },
  // poškození auta (jen u jeho majitele)
  hurt(r, dmg, zone, lx, lz, nlx, nlz, by, quiet) {
    const c = r.car; if (!c || !r.alive) return;
    const d = c.dmg, k = 100 / r.max;
    r.hp = Math.max(0, r.hp - dmg);
    d[zone] = Math.min(100, d[zone] + dmg * 1.3 * k);
    const A = r.arm; d.engine = Math.min(100, d.engine + dmg * (zone === 'front' ? A.ef : zone === 'rear' ? A.er : A.es) * A.em * k);
    // kolo v rohu nárazu
    if (Math.abs(lz) > 0.5 && Math.abs(lx) > 0.2 || zone === 'left' || zone === 'right') {
      const wi = (lz >= 0 ? 0 : 2) + (lx >= 0 ? 0 : 1);
      if (!d.off[wi]) { d.wheel[wi] += dmg * 1.7 * r.arm.wr * k; if (d.wheel[wi] >= 100 && d.off.filter(Boolean).length < 2) { d.off[wi] = true; this.wheelOff(r, wi); if (this.me && by === this.me.id && !r.mine) this.stat('wheels'); if (this.net) Net.send({ t: 'xpart', id: r.id, name: 'w' + wi }); } }
    }
    // promáčklé plechy a odpadávající díly
    const dep = Math.min(0.3, dmg * 0.011);
    if (dep > 0.015 && !quiet) { Rally.dent(r.parts, lx, 0.65, lz, nlx, nlz, dep); if (this.net) Net.send({ t: 'xdent', id: r.id, lx: +lx.toFixed(2), lz: +lz.toFixed(2), nx: +nlx.toFixed(2), nz: +nlz.toFixed(2), dep: +dep.toFixed(3) }); }
    const lose = (name, cond) => { if (cond && !r.lostVis.includes(name)) { this.partOff(r, name); if (this.net) Net.send({ t: 'xpart', id: r.id, name }); } };
    lose('fbump', d.front > 22); lose('hood', d.front > 55 && dmg > 4); lose('rbump', d.rear > 22);
    lose('mirL', zone === 'left' && dmg > 3); lose('mirR', zone === 'right' && dmg > 3);
    if (r.mine && !quiet) { if (r.hp < r.max * 0.3 && r.hp + dmg >= r.max * 0.3) this.msg('Auto je na kaši! Ještě pár ran…', 2, 'bad'); if (d.engine > 70 && d.engine - dmg * k * 0.75 * A.em <= 70) this.msg('Motor kouří a ztrácí výkon!', 2, 'bad'); }
    if (r.hp <= 0 || d.engine >= 100) this.wreck(r, by, d.engine >= 100 ? 'motor' : 'kaše');
  },
  wreck(r, by, why) {
    if (!r.alive) return;
    r.alive = false; r.outT = this.clock; r.hp = 0;
    this.outFx(r, by, why);
    if (by >= 0) { const K = this.racers.find(q => q.id === by); if (K && K.local) this.killCredit(K, r); }
    if (this.net) Net.send({ t: 'xout', id: r.id, by, why });
    if (r.mine) { this.msg('VYŘAZEN! Sleduješ zbytek zápasu (kamera = další auto)', 4, 'bad'); setTimeout(() => { if (this.active && !this.me.alive && this.view === this.me) this.nextView(); }, 2500); }
  },
  killCredit(K, r) {
    K.kills++; K.sc += 500; if (K.mine) this.stat('kills');
    if (K.mine) { this.pop(`${Ic('skull')} VYŘADIL JSI ${this.esc(r.nick)}! +500`, 'big', 2.4); Sfx.coin(); }
  },
  outFx(r, by, why) {
    const K = this.racers.find(q => q.id === by);
    this.feed(K ? `${Ic('burst')} <b style="color:${K.col}">${this.esc(K.nick)}</b> vyřadil <b style="color:${r.col}">${this.esc(r.nick)}</b>` : `${Ic('skull')} <b style="color:${r.col}">${this.esc(r.nick)}</b> ${why === 'motor' ? 'má mrtvý motor' : 'je na odpis'}`);
    if (this.near(r) || r.mine) Sfx.crash(1);
    r.parts.headMat && r.parts.headMat.emissive.setHex(0);
    r.fire = 1;
  },
  // hlášky o vyřazení vpravo (HTML: jména jsou už očištěná přes esc)
  feed(h) {
    const box = $('xFeed'); if (!box) return;
    const e = document.createElement('div'); e.className = 'xf'; e.innerHTML = h; box.prepend(e);
    while (box.children.length > 5) box.lastChild.remove();
    setTimeout(() => { e.style.opacity = 0; setTimeout(() => e.remove(), 500); }, 6000);
  },
  wheelOff(r, i) {
    if (r.offVis[i]) return; r.offVis[i] = true;
    const w = r.parts.wheels[i]; r.parts.root.updateMatrixWorld(true); this.cur.sc.attach(w.pivot); w.susp.visible = false;
    const ps = r.pose, side = w.x > 0 ? 1 : -1, ch = Math.cos(ps.h), sh = Math.sin(ps.h);
    this.loose.push({ obj: w.pivot, vx: (r.vx || 0) * 0.7 + ch * side * 3, vz: (r.vz || 0) * 0.7 - sh * side * 3, vy: 3 + Math.random() * 2, sx: (Math.random() - 0.5) * 8, sz: 8 + Math.random() * 8, rest: false, r: 0.36 });
    if (r.mine) { this.msg('UTRHLO SE TI KOLO!', 2, 'bad'); }
  },
  partOff(r, name) {
    if (r.lostVis.includes(name)) return; r.lostVis.push(name);
    const o = r.parts.det && r.parts.det[name]; if (!o || !o.parent) return;
    r.parts.root.updateMatrixWorld(true); this.cur.sc.attach(o);
    this.loose.push({ obj: o, vx: (r.vx || 0) * 0.6 + (Math.random() - 0.5) * 3, vz: (r.vz || 0) * 0.6 + (Math.random() - 0.5) * 3, vy: name === 'hood' ? 5 : 2.5, sx: (Math.random() - 0.5) * 6, sz: (Math.random() - 0.5) * 6, rest: false, r: 0.08 });
    if (r.mine && name === 'hood') this.msg('KAPOTA ODLETĚLA!', 1.6, 'bad');
  },

  // ---------------------------------------------------------------- konec a výsledky
  standings() {
    const L = this.racers.slice();
    return L.sort((a, b) => (b.alive - a.alive) || (a.alive ? (b.sc + b.hp * 4) - (a.sc + a.hp * 4) : b.outT - a.outT));
  },
  checkEnd(dt) {
    if (this.over || !this.started) return;
    const alive = this.racers.filter(r => r.alive).length;
    const timeUp = this.clock >= DERBY_TIME;
    if (this.net && !Net.isHost) { if (this.endWait !== undefined && performance.now() / 1000 - this.endWait > 8) this.finish(null); else if ((alive <= 1 || timeUp) && this.endWait === undefined) this.endWait = performance.now() / 1000; return; }
    if (alive <= 1 || timeUp) {
      const rows = this.standings().map(r => [r.id, Math.round(r.sc), r.alive ? 1 : 0, +r.outT.toFixed(2), r.kills]);
      if (this.net) Net.send({ t: 'xend', rows });
      this.finish(rows);
    }
  },
  finish(rows) {
    if (this.over) return;
    this.over = true; this.overT = 0;
    if (rows) for (const [id, sc, al, ot, k] of rows) { const r = this.racers.find(q => q.id === id); if (r && !r.local) { r.sc = sc; r.alive = !!al; r.outT = ot; r.kills = k; } }
    const st = rows ? rows.map(q => this.racers.find(r => r.id === q[0])).filter(Boolean) : this.standings();
    this.final = st;
    // bonus za umístění
    [800, 400, 200].forEach((b, i) => { if (st[i] && st[i].local) st[i].sc += b; });
    const win = st[0] === this.me;
    this.msg(win ? 'POSLEDNÍ, KDO JEDE – VYHRÁL JSI!' : this.clock >= DERBY_TIME ? 'KONEC ČASU!' : `Vyhrál ${this.esc(st[0].nick)}`, 3.5, win ? 'good' : '');
    Sfx.tone(win ? 1320 : 660, 0.6, 0.25, 'square');
    if (win && typeof Confetti !== 'undefined' && Confetti.start) Confetti.start();
  },
  results() {
    this.shown = true;
    const sv = this.sv, me = this.me, st = this.final || this.standings(), pos = st.indexOf(me) + 1, win = pos === 1, d = DERBY_ARENAS[this.ai];
    if (document.exitPointerLock) document.exitPointerLock();
    Sfx.engine({ rpm: 0, throttle: 0, running: false, speed: 0, slip: 0, wspin: 0, lock: 0, onRoad: true, inCar: false, dist: 99, lay: 'i4', cyl: 4 });
    const cup = this.cupDef && sv.cup ? this.cupDef : null;
    let kc = Math.round(me.sc / 6) + (pos <= 3 ? [0, 1500, 800, 400][pos] : 0), xp = Math.round(me.sc / 10) + (win ? 300 : 60);
    if (cup) { kc = Math.round(kc * (1 + cup.tier)); xp = Math.round(xp * (1 + cup.tier * 0.8)); }
    sv.money += kc; const ups = this.addXp(xp); sv.games++; sv.kills += me.kills; if (win) sv.wins++;
    this.stat('games'); if (win) this.stat('wins'); if (me.alive) this.stat('survive'); this.stat('pts', Math.round(me.sc));
    const old = sv.best[d.id] || 0, pb = !this.net && me.sc > old;
    if (pb) sv.best[d.id] = Math.round(me.sc);
    let text = `${d.name} · ${this.racers.length} aut${pb ? ' · nový rekord!' : ''}`, rows, cols = ['Řidič', 'Body', 'Vyřadil', 'Stav'], title = win ? 'VYHRÁL JSI DERBY!' : `${pos}. MÍSTO`, cupEnd = false, cupWin = false;
    const stateCell = (r) => r.alive ? Ic('check') + ' jede' : `${Ic('skull')} ${Math.floor(r.outT / 60)}:${String(Math.floor(r.outT % 60)).padStart(2, '0')}`;
    if (cup) {
      // body šampionátu: umístění + 1 za každé vyřazení
      const C = sv.cup, key = (r) => r.mine ? 'me' : r.nick;
      st.forEach((r, i) => { C.pts[key(r)] = (C.pts[key(r)] || 0) + (DERBY_CUP_PTS[i] || 0) + r.kills; C.last = C.last || {}; C.last[key(r)] = (DERBY_CUP_PTS[i] || 0) + r.kills; });
      C.rd++;
      const tab = this.racers.slice().sort((a, b) => (C.pts[key(b)] || 0) - (C.pts[key(a)] || 0)), cpos = tab.indexOf(me) + 1;
      cols = ['Řidič', 'Toto kolo', 'Body poháru'];
      rows = tab.map(r => ({ me: r.mine, col: r.col, cells: [this.esc(r.nick), '+' + (C.last[key(r)] || 0), String(C.pts[key(r)] || 0)] }));
      if (C.rd >= 3) {
        cupEnd = true; cupWin = cpos === 1;
        const prize = Math.round(cup.prize * [1, 0.5, 0.25][cpos - 1] || 0), was = sv.cups[C.i];
        sv.money += prize; kc += prize;
        if (cpos <= 3 && (!was || cpos < was)) sv.cups[C.i] = cpos;
        if (cpos === 1) { this.stat('cups'); if (C.i >= 2 && !sv.deco.includes('crown')) sv.deco.push('crown'); }
        title = cpos === 1 ? `${cup.n.toUpperCase()}: ŠAMPION!` : `${cup.n}: ${cpos}. místo`;
        text = cpos <= 3 ? `Pohár za ${cpos}. místo míří do tvojí dílny${prize ? ` · prémie ${this.fmtN(prize)} Kč` : ''}${cpos === 1 && C.i >= 2 ? ' · odemčena zlatá koruna na střechu' : ''}` : 'Na stupně vítězů to tentokrát nestačilo. Vylepši auto a zkus to znovu.';
        sv.cup = null;
      } else { title = `${pos}. místo v kole ${C.rd}`; text = `${cup.n} · po ${C.rd}. kole jsi ${cpos}. z ${tab.length}`; }
    } else rows = st.map(r => ({ me: r.mine, col: r.col, cells: [this.esc(r.nick) + (r.bot ? ' <i style="opacity:.6">(bot)</i>' : '') + (r.left ? ' (odpojen)' : ''), this.fmtN(r.sc), String(r.kills), stateCell(r)] }));
    this.store();
    if (!this.net && me.sc >= 1) Account.score('derby', d.id, Math.round(me.sc), `${me.kills} vyřazení · ${pos}. místo`);
    if (this.net) Account.mp(win);
    for (const [l, b] of ups) this.pop(`${Ic('navArrow')} LEVEL ${l}! +${this.fmtN(b)} Kč`, 'big', 3);
    const ready = this.readyChall();
    const btns = this.net ? [{ label: Ic('wrench') + ' Do garáže', fn: () => { Net.endRace(); this.net = false; this.enter(); } }]
      : cup && !cupEnd ? [{ label: Ic('flag') + ` Kolo ${sv.cup.rd + 1}/3`, fn: () => this.start('cup', DERBY_CUPS[sv.cup.i].arenas[sv.cup.rd]) }, { label: Ic('wrench') + ' Garáž', alt: true, fn: () => this.enter() }]
      : [{ label: Ic('repeat') + ' Znovu', fn: () => this.start('solo', this.ai) }, { label: Ic('wrench') + ' Garáž', alt: true, fn: () => { if (cupEnd) this.sv.rtab = 'cup'; this.enter(); } }];
    Game.showResults({ win: cup ? cupWin || (!cupEnd && win) : win, title, text: text + (ready ? ` · <b style="color:#ffc890">${Ic('trophy')} ${ready} ${ready === 1 ? 'výzva čeká' : 'výzvy čekají'} na vyzvednutí</b>` : ''),
      cols, rows, reward: `${Ic('coins')} +${this.fmtN(kc)} Kč · ${Ic('star')} +${this.fmtN(xp)} XP`, buttons: btns });
  },
  // výzvy
  chState(ch) { const v = (this.sv.st[ch.id] || 0), t = this.sv.ch[ch.id] || 0; return { v, t, goal: ch.g[Math.min(t, ch.g.length - 1)], done: t >= ch.g.length, ready: t < ch.g.length && v >= ch.g[t] }; },
  readyChall() { return DERBY_CHALL.filter(ch => this.chState(ch).ready).length; },

  // ---------------------------------------------------------------- vizuál
  interp(r, dt) {
    const n = r.net; if (!n || !r.sm) return;
    const s = r.sm.update(dt); if (s) { const ps = r.pose; ps.x = s.x; ps.z = s.z; ps.y = s.y; ps.h = s.h; ps.p = s.p; ps.r = s.r; }
    Object.assign(r.pose, { st: n.st || 0, v: n.v || 0, w: (n.v || 0) / RC_R, brk: n.bk || 0 });
    r.vx = n.vx || 0; r.vz = n.vz || 0;
  },
  vis(r, dt) {
    const p = r.parts, ps = r.pose, c = r.car, sh = r === this.view && this.shake ? this.shake * 0.05 : 0;
    p.root.position.set(ps.x + (Math.random() - 0.5) * sh, ps.y + (Math.random() - 0.5) * sh, ps.z);
    const off = c ? c.dmg.off : r.offVis, tilt = (off[0] || off[2] ? -0.07 : 0) + (off[1] || off[3] ? 0.07 : 0), pt = (off[0] || off[1] ? 0.05 : 0) + (off[2] || off[3] ? -0.05 : 0);
    p.root.rotation.set(-(ps.p || 0) + pt, ps.h, (ps.r || 0) + tilt, 'YXZ');
    if (r === this.view && this.shake) this.shake = Math.max(0, this.shake - dt * 3);
    p.wheels.forEach((w, i) => {
      if (w.pivot.parent !== p.root) return;
      w.spin.rotation.x += c ? (i < 2 ? c.wF : c.wR) * dt : (ps.w || 0) * dt;
      w.pivot.position.y = WHEEL_R + (c && c.wy ? c.wy[i] : 0);
      if (w.susp.visible) { w.susp.position.y = w.pivot.position.y; w.susp.scale.y = SPRING_TOP - w.pivot.position.y; }
      const wd = c ? c.dmg.wheel[i] : 0; w.pivot.rotation.z = wd > 50 ? (w.x > 0 ? 1 : -1) * (wd - 50) * 0.0025 : 0;
    });
    p.steerPivots.forEach(pv => { pv.rotation.y = ps.st || 0; });
    const vr = r.mine && r.direct ? Pad.visRot() : null;   // volant v kokpitu = tvůj volant 1:1
    p.wheelGrp.rotation.z = vr !== null ? vr : -(ps.st || 0) * 2.6;
    p.tailMat.emissive.setHex((c ? c.brk : ps.brk || 0) > 0.1 && r.alive ? 0xff2010 : 0x300804);
    // kapota plápolá, když je čumák rozbitý
    const front = c ? c.dmg.front : r.netFront || 0;
    if (p.hood.parent === p.root) p.hood.rotation.x = U.lerp(p.hood.rotation.x, front > 38 ? -0.3 - Math.sin(this.clock * 21 + r.id) * 0.06 * Math.min(1, Math.abs(ps.v || 0) / 12) : 0, Math.min(1, dt * 8));
    if (r.tag) {   // jmenovka: zblízka zmizí, jinak drží rozumnou velikost
      r.tag.position.set(ps.x, ps.y + 2.6, ps.z);
      const cp = this.cur.cam.position, d = Math.hypot(cp.x - ps.x, cp.y - ps.y - 2.6, cp.z - ps.z), k = U.clamp((d - 6) / 5, 0, 1);
      r.tag.visible = r.alive && k > 0.02 && d < 90; r.tag.material.opacity = k; const sc = U.clamp(d * 0.045, 1, 3); r.tag.scale.set(3.2 * sc, 0.8 * sc, 1);
    }
  },
  puff(x, y, z, col, size, vx, vy, vz, life, add) {
    const q = this.cur.fx.find(o => o.life <= 0); if (!q) return;
    q.life = 1; q.max = life || 1.6; q.s.visible = true; q.s.position.set(x, y, z);
    q.s.material.color.setHex(col); q.s.material.blending = add ? THREE.AdditiveBlending : THREE.NormalBlending;
    q.vx = vx; q.vy = vy; q.vz = vz; q.size = size; q.a = add ? 0.9 : 0.55; q.grow = add ? 0.6 : 3.5;
  },
  sparks(x, y, z, n) { for (let i = 0; i < n; i++) this.puff(x, y, z, i % 3 ? 0xffc040 : 0xfff0a0, 0.18, (Math.random() - 0.5) * 9, 1 + Math.random() * 4, (Math.random() - 0.5) * 9, 0.35 + Math.random() * 0.25, true); },
  fx(dt) {
    const S = this.cur, tr = S.tr;
    for (const r of this.racers) {
      const ps = r.pose, eng = r.car ? r.car.dmg.engine : r.netEng || 0, dead = !r.alive;
      r.smT -= dt;
      if ((eng > 50 || dead || r.hp < r.max * 0.3) && r.smT <= 0) {
        r.smT = dead ? 0.06 : eng > 80 ? 0.07 : 0.14;
        const [wx, wz] = this.l2w(ps, 0, r.arm.ez);
        this.puff(wx, ps.y + 1.0, wz, dead || eng > 80 ? 0x262220 : 0x8a8680, 1.2, (Math.random() - 0.5) * 0.6, 1.2 + Math.random(), (Math.random() - 0.5) * 0.6, dead ? 2.6 : 1.8);
        if (dead && (r.fire || 0) > 0) { this.puff(wx + (Math.random() - 0.5) * 0.6, ps.y + 0.9, wz + (Math.random() - 0.5) * 0.6, Math.random() < 0.5 ? 0xff7a20 : 0xffc040, 0.7, 0, 1.6 + Math.random(), 0, 0.5, true); }
      }
      if (dead && r.fire > 0) r.fire = Math.max(0.25, r.fire - dt * 0.02);
      // prach / bláto od kol
      const v = Math.abs(ps.v || 0);
      if (v > 5 && !dead) { r.dT = (r.dT || 0) - dt * v * 0.1; if (r.dT <= 0) { r.dT = 1; const [wx, wz] = this.l2w(ps, (Math.random() < 0.5 ? -1 : 1) * 0.8, -1.4); this.puff(wx, ps.y + 0.25, wz, tr.def.theme === 'desert' ? 0xd8b878 : tr.def.theme === 'mud' ? 0x6a5236 : 0x7a6a58, 0.7, 0, 0.5, 0, 1.0); } }
    }
    for (const q of S.fx) {
      if (q.life <= 0) continue;
      q.life -= dt / q.max; q.vx *= 1 - dt * 1.2; q.vz *= 1 - dt * 1.2; q.vy += q.a > 0.8 ? -9 * dt : -0.2 * dt;
      q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt;
      const sc = q.size * (1 + (1 - q.life) * q.grow); q.s.scale.set(sc, sc, sc);
      q.s.material.opacity = Math.max(0, q.life) * q.a; if (q.life <= 0) q.s.visible = false;
    }
    // utržené díly a kola
    for (const o of this.loose) {
      if (o.rest) continue;
      o.vy -= 9.81 * dt; o.obj.position.x += o.vx * dt; o.obj.position.y += o.vy * dt; o.obj.position.z += o.vz * dt;
      o.obj.rotation.x += o.sx * dt; o.obj.rotation.z += o.sz * dt;
      const gy = DerbyArena.height(tr, o.obj.position.x, o.obj.position.z) + o.r;
      if (DerbyArena.sd(tr.def, o.obj.position.x, o.obj.position.z) < 0.4) { const [nx, nz] = DerbyArena.sdN(tr.def, o.obj.position.x, o.obj.position.z); const vn = o.vx * nx + o.vz * nz; if (vn < 0) { o.vx -= 1.6 * vn * nx; o.vz -= 1.6 * vn * nz; } }
      if (o.obj.position.y < gy) { o.obj.position.y = gy; o.vy = Math.abs(o.vy) * 0.3; o.vx *= 0.6; o.vz *= 0.6; o.sx *= 0.5; o.sz *= 0.5; if (Math.abs(o.vy) < 0.6 && Math.hypot(o.vx, o.vz) < 0.4) o.rest = true; }
    }
  },
  camera(dt) {
    const cam = this.cur.cam, V = this.view, ps = V.pose, c = V.car, v = Math.abs(ps.v || 0);
    cam.aspect = innerWidth / innerHeight;
    const outside = this.camMode === 'chase' || this.camMode === 'far' || V !== this.me;
    if (outside) {
      if (cam.parent !== this.cur.sc) this.cur.sc.add(cam);
      const vh = c && c.speed > 3 && c.vf > 0 ? Math.atan2(c.vx, c.vz) : ps.h, want = ps.h + U.wrapAngle(vh - ps.h) * 0.4;
      this._cy = this._cy === undefined ? want : this._cy + U.wrapAngle(want - this._cy) * Math.min(1, dt * 4);
      const lb = Settings.lookBack(Game.keys); if (lb !== this._lb) { this._lb = lb; this._cp = null; }
      const yaw = this._cy + (this.lookYaw || 0) + (lb ? Math.PI : 0), far = this.camMode === 'far' || V !== this.me, dist = far ? 9 : 6.2, up = far ? 3.6 : 2.4;
      const f = [Math.sin(yaw), Math.cos(yaw)];
      const want3 = new THREE.Vector3(ps.x - f[0] * dist, ps.y + up + Math.max(0, -(this.lookPitch || 0)) * 4, ps.z - f[1] * dist);
      if (!this._cp) this._cp = want3.clone(); else this._cp.lerp(want3, Math.min(1, dt * 8));
      const gy = DerbyArena.height(this.cur.tr, this._cp.x, this._cp.z) + 0.8; if (this._cp.y < gy) this._cp.y = gy;
      cam.position.copy(this._cp);
      const s = (this.shake || 0) * 0.18; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s;
      cam.lookAt(ps.x + f[0] * 3, ps.y + 0.9 + (this.lookPitch || 0) * 3, ps.z + f[1] * 3);
      cam.fov = Settings.s.fov - 2 + Math.min(14, v * 0.3);
    } else {
      cam.fov = Settings.s.fov + Math.min(10, v * 0.15);
      const lb = Settings.lookBack(Game.keys);
      cam.rotation.set((this.camMode === 'cockpit' ? -0.07 : -0.06) + (lb ? 0 : this.lookPitch || 0), Math.PI + (this.lookYaw || 0) + (lb ? Math.PI : 0), 0);
      if (this.camMode === 'cockpit' && this.me.hands) Hands.updateCar(this.me.hands, { parts: this.me.parts, shiftAnim: 0, handbrake: c && c.hb, speed: v, radioAnim: 0 }, true, dt);
    }
    cam.updateProjectionMatrix();
  },

  // ---------------------------------------------------------------- HUD
  pop(t, cls, dur) {
    const e = document.createElement('div'); e.className = 'dpop ' + (cls || ''); Ic.set(e, t); $('dhPop').prepend(e);
    while ($('dhPop').children.length > 5) $('dhPop').lastChild.remove();
    setTimeout(() => { e.style.opacity = 0; setTimeout(() => e.remove(), 400); }, (dur || 1.3) * 1000);
  },
  msg(t, dur, cls) { const e = $('dhMsg'); Ic.set(e, t); e.className = cls || ''; e.style.opacity = 1; this.msgT = dur || 2; },
  count(t) { const e = $('dhCount'); Ic.set(e, t); e.style.opacity = 1; },
  hud(dt) {
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) $('dhMsg').style.opacity = 0; }
    const me = this.me, c = me.car, alive = this.racers.filter(r => r.alive).length;
    const tl = Math.max(0, DERBY_TIME - Math.max(0, this.clock)), tt = `${Math.floor(tl / 60)}:${String(Math.floor(tl % 60)).padStart(2, '0')}`, te = $('dhTime');
    if (te._t !== tt) { te._t = tt; te.textContent = tt; te.className = tl < 20 ? 'low' : ''; }
    const tot = `<span>BODY</span>${this.fmtN(me.sc)}<i>${Ic('skull')} ${me.kills} · ${Ic('car')} jede ${alive} z ${this.racers.length}</i>`, to = $('dhTotal'); if (to._h !== tot) { to._h = tot; to.innerHTML = tot; }
    const KN = (x) => Settings.keyName(Settings.key(x)), pip = (n, m, on) => Array.from({ length: m }, (_, i) => `<b class="${i < n ? 'on' : ''}${on && i === n ? ' act' : ''}"></b>`).join('');
    const tl2 = me.alive && (me.arm.nc || me.arm.rc) ? `${me.arm.nc ? `<div class="xt n">${Ic('flame')} NITRO <span>${pip(me.nit, me.arm.nc)}</span> <em>${KN('nitro')}</em></div>` : ''}${me.arm.rc ? `<div class="xt r${me.repT > 0 ? ' busy' : ''}">${Ic('wrench')} OPRAVA <span>${pip(me.rep, me.arm.rc)}</span> <em>${KN('reload')}</em></div>` : ''}` : '';
    const xt = $('xTools'); if (xt && xt._h !== tl2) { xt._h = tl2; xt.innerHTML = tl2; }
    this._mT = (this._mT || 0) - dt;
    if (this._mT <= 0) {
      this._mT = 0.1;
      this.drawMini($('dhMini'), this.ai, 0.85, this.racers.map(r => ({ x: r.pose.x, z: r.pose.z, col: r.col, me: r.mine, out: !r.alive })));
      const h = this.racers.slice().sort((a, b) => (b.alive - a.alive) || (b.alive ? b.sc - a.sc : b.outT - a.outT)).map(r => `<div class="xRow${r.alive ? '' : ' out'}" style="color:${r.col}">${r.alive ? '' : Ic('skull') + ' '}${this.esc(r.nick)} <b>${this.fmtN(r.sc)}</b><span class="xHp"><i style="width:${Math.round(r.hp / r.max * 100)}%;background:${r.hp / r.max > 0.5 ? '#6ad06a' : r.hp / r.max > 0.25 ? '#f0c040' : '#ff5a3a'}"></i></span></div>`).join('');
      const b = $('dhBoard'); if (b._h !== h) { b._h = h; b.innerHTML = h; }
      const K = (x) => Settings.keyName(Settings.key(x));
      const kh = me.alive ? `<b>${K('forward')}/${K('back')}</b> plyn/brzda a couvání · <b>${K('left')}/${K('right')}</b> řízení · <b>${K('handbrake')}</b> ručka ${me.arm.nc ? ` · <b>${K('nitro')}</b> nitro` : ''}${me.arm.rc ? ` · <b>${K('reload')}</b> oprava` : ''} · <b>${K('camera')}</b> kamera · <b>X</b> na kola · <b>Esc</b> pauza` : `<b>${K('camera')}</b> další auto · <b>Esc</b> pauza`;
      const ke = $('dhKeys'); if (ke._h !== kh) { ke._h = kh; ke.innerHTML = kh; }
    }
    this.dashT = (this.dashT || 0) - dt;
    if (this.dashT <= 0 && c) {
      this.dashT = 1 / 20;
      const spd = Math.abs(c.vf) * 3.6;
      if (this.camMode === 'cockpit' && this.view === me) this.drawCockpit(me.parts, c, spd); else this.drawDash(c, spd);
      this.drawDmg(me);
    }
    if (this.over && !this.shown) { this.overT += dt; if (this.overT > 3) this.results(); }
    else if (!this.over && this.net && !Net.isHost && this.endWait !== undefined && performance.now() / 1000 - this.endWait > 8) this.finish(null);
  },
  drawDash(c, spd) {
    const cv = $('dhDash'), g = cv.getContext('2d'), W = cv.width, H = cv.height, red = c.s.red, rmax = Math.ceil(red / 1000) + 1;
    g.clearRect(0, 0, W, H);
    const cx = 150, cy = 150, R = 120, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2, fr = U.clamp(c.rpm / (rmax * 1000), 0, 1), rf = red / (rmax * 1000);
    g.lineCap = 'round'; g.lineWidth = 16;
    g.strokeStyle = 'rgba(24,14,8,.75)'; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.strokeStyle = 'rgba(255,60,40,.45)'; g.beginPath(); g.arc(cx, cy, R, a0 + (a1 - a0) * rf, a1); g.stroke();
    const grd = g.createLinearGradient(0, 0, W, 0); grd.addColorStop(0, '#ffcf3a'); grd.addColorStop(0.7, '#ff7a2a'); grd.addColorStop(1, '#ff3a2a');
    g.strokeStyle = grd; g.beginPath(); g.arc(cx, cy, R, a0, a0 + (a1 - a0) * fr); g.stroke();
    g.fillStyle = '#ffe8d0'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k <= rmax; k++) { const a = a0 + (a1 - a0) * k / rmax; g.fillText(String(k), cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26)); }
    g.font = 'bold 64px Arial'; g.fillStyle = '#fff'; g.fillText(String(Math.round(spd)), cx, cy - 6);
    g.font = 'bold 15px Arial'; g.fillStyle = '#d8b8a0'; g.fillText('km/h', cx, cy + 30);
    g.font = 'bold 34px Arial'; g.fillStyle = '#ffcf3a'; g.fillText(c.gear === -1 ? 'R' : c.gear === 0 ? 'N' : String(c.gear), cx, cy + 72);
  },
  drawCockpit(parts, c, spd) {
    const cv = parts.dashCanvas; if (!cv) return;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, rmax = Math.ceil(c.s.red / 1000) + 1;
    g.fillStyle = '#100c08'; g.fillRect(0, 0, W, H);
    Rally.dial(g, 190, 200, 175, spd, 200, 20, { minor: 10, labelEvery: 2, label: 'km/h', center: String(Math.round(spd)), centerSize: 0.24, needle: '#ff7a2a' });
    Rally.dial(g, 834, 200, 175, c.rpm / 1000, rmax, 1, { redFrom: c.s.red / 1000, label: 'x1000 ot/min', needle: '#ff7a2a' });
    g.fillStyle = '#ff9a4a'; g.font = 'bold 120px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(c.gear === -1 ? 'R' : c.gear === 0 ? 'N' : String(c.gear), 512, 140);
    g.fillStyle = '#f0d8c0'; g.font = 'bold 30px Arial'; g.fillText(`VÝDRŽ ${Math.round(this.me.hp)} / ${this.me.max}`, 512, 250);
    parts.dashTex.needsUpdate = true;
  },
  // obrázek auta shora s poškozením zón
  drawDmg(r) {
    const cv = $('dhDmg'); if (!cv) return;
    const g = cv.getContext('2d'), d = r.car.dmg, W = cv.width, H = cv.height;
    g.clearRect(0, 0, W, H);
    const col = (v) => v < 25 ? '#5ac85a' : v < 50 ? '#e8d040' : v < 75 ? '#ff8a2a' : '#ff3a2a';
    const x0 = 45, y0 = 22, w = 70, h = 150;
    g.fillStyle = 'rgba(20,12,6,.6)'; g.fillRect(0, 0, W, H);
    g.fillStyle = col(d.front); g.fillRect(x0, y0, w, 34);
    g.fillStyle = col(d.rear); g.fillRect(x0, y0 + h - 30, w, 30);
    g.fillStyle = col(d.left); g.fillRect(x0 - 2, y0 + 36, 12, h - 68);
    g.fillStyle = col(d.right); g.fillRect(x0 + w - 10, y0 + 36, 12, h - 68);
    g.fillStyle = 'rgba(30,24,20,.9)'; g.fillRect(x0 + 12, y0 + 36, w - 24, h - 68);
    // motor
    const ez = r.arm.ez, ey = ez > 1 ? y0 + 17 : ez < -1 ? y0 + h - 15 : y0 + h / 2;
    g.fillStyle = col(d.engine); g.beginPath(); g.arc(x0 + w / 2, ey, 10, 0, 7); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 2; g.stroke();
    // kola
    [[x0 - 12, y0 + 10], [x0 + w + 2, y0 + 10], [x0 - 12, y0 + h - 40], [x0 + w + 2, y0 + h - 40]].forEach(([x, y], i) => { g.fillStyle = d.off[i] ? 'rgba(255,255,255,.12)' : col(d.wheel[i]); g.fillRect(x, y, 10, 28); });
    g.fillStyle = '#fff'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.fillText('VÝDRŽ', W / 2, 12);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(14, H - 22, W - 28, 12);
    g.fillStyle = col(100 - r.hp / r.max * 100); g.fillRect(14, H - 22, (W - 28) * r.hp / r.max, 12);
    g.fillStyle = '#fff'; g.font = 'bold 11px Arial'; g.fillText(`${Math.round(r.hp)} / ${r.max}`, W / 2, H - 12);
  },

  // ---------------------------------------------------------------- síť
  state() {
    const r = this.me, c = r.car, d = c.dmg;
    return { t: 'xs', x: +c.x.toFixed(2), z: +c.z.toFixed(2), y: +c.y.toFixed(2), h: +c.h.toFixed(3), p: +c.pitch.toFixed(3), r: +c.roll.toFixed(3), st: +c.steer.toFixed(3),
      v: +c.vf.toFixed(2), vx: +c.vx.toFixed(2), vz: +c.vz.toFixed(2), bk: +c.brk.toFixed(2), hp: Math.round(r.hp), al: r.alive ? 1 : 0, sc: Math.round(r.sc), k: r.kills, eng: Math.round(d.engine), fr: Math.round(d.front) };
  },
  botState() {
    return this.racers.filter(r => r.bot && r.local).map(r => { const c = r.car; return [r.id, +c.x.toFixed(2), +c.z.toFixed(2), +c.y.toFixed(2), +c.h.toFixed(3), +c.pitch.toFixed(3), +c.roll.toFixed(3), +c.steer.toFixed(3), +c.vf.toFixed(2), +c.vx.toFixed(2), +c.vz.toFixed(2), Math.round(r.hp), r.alive ? 1 : 0, Math.round(r.sc), r.kills, Math.round(c.dmg.engine), Math.round(c.dmg.front)]; });
  },
  applyState(r, d) {
    if (!r.sm) r.sm = new U.NetSmooth(['x', 'y', 'z', 'h', 'p', 'r'], ['h', 'p', 'r']);
    if (!r.sm.push(d)) return;
    r.net = d; r.hp = d.hp; r.sc = d.sc; r.kills = d.k; r.netEng = d.eng; r.netFront = d.fr;
    if (!d.al && r.alive) { r.alive = false; r.outT = this.clock; r.fire = 1; }
  },
  onNet(d) {
    if (!this.active || this.mode !== 'drive' || !this.net || !this.racers.length) { (this.pending = this.pending || []).push(d); return; }
    if (d.t === 'xready') { this.readySet.add(d.from); return; }
    if (d.t === 'xgo') { if (this.goAt === null && typeof d.at === 'number') this.goAt = d.at + (Net.hostOff !== undefined ? Net.hostOff : performance.now() / 1000 - d.ts); return; }
    if (d.t === 'xb') {
      if (d.from !== 0 || Net.isHost) return;
      for (const q of d.b || []) {
        const r = this.racers.find(o => o.id === q[0] && o.bot); if (!r) continue;
        this.applyState(r, { ts: d.ts, x: q[1], z: q[2], y: q[3], h: q[4], p: q[5], r: q[6], st: q[7], v: q[8], vx: q[9], vz: q[10], hp: q[11], al: q[12], sc: q[13], k: q[14], eng: q[15], fr: q[16] });
      }
      return;
    }
    if (d.t === 'xhit') { const X = this.racers.find(o => o.id === d.to); if (X && X.local) { X.sc += d.pts | 0; if (X.mine) this.pop(`+${d.pts | 0}${d.tag ? ' · ' + this.esc(d.tag) : ''}`, d.tag ? 'big' : 'bank', 1.2); } return; }
    if (d.t === 'xout') {
      const r = this.racers.find(o => o.id === d.id); if (!r) return;
      if (r.alive) { r.alive = false; r.outT = this.clock; r.hp = 0; this.outFx(r, d.by, d.why); }
      const K = this.racers.find(o => o.id === d.by); if (K && K.local) this.killCredit(K, r);
      return;
    }
    if (d.t === 'xend') { if (d.from === 0) this.finish(d.rows || null); return; }
    if (d.t === 'xdent') { const r = this.racers.find(o => o.id === d.id); if (r && !r.local) Rally.dent(r.parts, d.lx, 0.65, d.lz, d.nx, d.nz, Math.min(0.3, +d.dep || 0)); return; }
    if (d.t === 'xpart') { const r = this.racers.find(o => o.id === d.id); if (r && !r.local) { if (/^w\d$/.test(d.name)) this.wheelOff(r, +d.name[1]); else this.partOff(r, String(d.name)); } return; }
    const r = this.racers.find(q => !q.bot && !q.mine && q.id === d.from); if (!r) return;
    if (d.t === 'xs') this.applyState(r, d);
    else if (d.t === 'xcar' && d.look) {
      const eq = {}; for (const c of DERBY_CATS) eq[c.id] = U.clamp((d.look.eq || {})[c.id] | 0, 0, c.items.length - 1);
      const lk = { body: d.look.body, skin: d.look.skin, paint: +d.look.paint || 0x888888, cosm: {}, ex: {}, num: U.clamp(d.look.num | 0, 1, 99), eq, deco: (Array.isArray(d.look.deco) ? d.look.deco : []).filter(x => DERBY_DECO.some(q => q.id === x)).slice(0, 12) };
      this.cur.sc.remove(r.parts.root); U.dispose(r.parts.root); r.look = lk; r.arm = this.armor(eq); r.mass = this.stats(eq).mass; r.hp = r.max = r.arm.hp;
      r.parts = this.makeCar(lk); this.cur.sc.add(r.parts.root);
      r.parts.spot.intensity = this.cur.night ? 2.4 : 0; r.parts.headMat.emissive.setHex(this.cur.night ? 0xfff2c0 : 0);
    }
  },
  netLeft(slot) {
    for (const r of this.racers || []) if (!r.bot && !r.mine && (slot < 0 || r.id === slot) && !r.left) {
      r.left = true; if (r.alive) { r.alive = false; r.outT = this.clock; }
      r.parts.root.visible = false; if (r.tag) r.tag.visible = false; this.msg(`${this.esc(r.nick)} se odpojil`, 2.5, 'bad');
    }
    if (slot < 0 && !this.over) this.finish(null);   // hostitel odešel → konec u každého zvlášť
  },
};
