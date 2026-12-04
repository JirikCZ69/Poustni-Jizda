// drift.js – režim DRIFT: garáž s díly (motor, turbo, diferenciál, angle kit, podvozek, gumy, ručka…), 4 tratě,
// body za drift (úhel × rychlost × násobič), clip zóny, přehození, blízkost zdi, tandem v MP, kouř z gum a stopy na asfaltu.
// Fyzika = RallyCar (4 kola, přenos zatížení, kombinovaný skluz) se zadním náhonem, diferenciálem a velkým rejdem.
// Pořadí položek v poli se NESMÍ měnit (uložené profily si pamatují index) – nové díly jen na konec, v garáži se řadí podle levelu.
const DRIFT_CATS = [
  { id: 'engine', name: 'Motor', items: [
    { n: '2.0 16V sériový', d: '175 k. Na první smyky stačí, na pořádný kouř chce víc.', hp: 175, red: 7200, lay: 'i4', cyl: 4, price: 0, lvl: 1 },
    { n: '2.0 16V ostrý', d: '215 k, ostré vačky, rychle se točí.', hp: 215, red: 7800, lay: 'i4', cyl: 4, price: 2500, lvl: 1 },
    { n: '2.5 řadová šestka', d: '250 k, hedvábný zvuk a tah odspodu.', hp: 250, red: 7200, lay: 'i6', cyl: 6, price: 8000, lvl: 4 },
    { n: '3.0 šestka závodní', d: '330 k, kované písty, točí do 7800.', hp: 330, red: 7800, lay: 'i6', cyl: 6, price: 20000, lvl: 8 },
    { n: 'V8 5.7 swap', d: '430 k a moment, který přetočí zadek kdykoli.', hp: 430, red: 6800, lay: 'v8', cyl: 8, price: 38000, lvl: 12 },
    { n: 'Dvourotor', d: '480 k, vřískot nad 8000 otáček.', hp: 480, red: 9200, lay: 'v6', cyl: 6, price: 52000, lvl: 15 },
    { n: 'V8 7.0 závodní', d: '620 k. Kouř z gum až do nebe.', hp: 620, red: 7200, lay: 'v8', cyl: 8, price: 95000, lvl: 21 },
    { n: '2.2 16V kovaný', d: '235 k, kovaná klika, točí do 8000.', hp: 235, red: 8000, lay: 'i4', cyl: 4, price: 5000, lvl: 2 },
    { n: '2.5 šestka ostrá', d: '285 k, ostré vačky a lehký setrvačník.', hp: 285, red: 7600, lay: 'i6', cyl: 6, price: 13000, lvl: 6 },
    { n: 'V6 3.5 twin-cam', d: '370 k, krátký a lehký – auto zůstane hbité.', hp: 370, red: 7600, lay: 'v6', cyl: 6, price: 28000, lvl: 10 },
    { n: 'Třírotor', d: '560 k, ječí jako stíhačka až do 9000.', hp: 560, red: 9000, lay: 'v6', cyl: 6, price: 72000, lvl: 18 },
    { n: 'V10 5.2', d: '680 k, závodní desetiválec s vysokými otáčkami.', hp: 680, red: 8600, lay: 'v8', cyl: 10, price: 125000, lvl: 24 },
    { n: 'V8 7.4 kompresor', d: '740 k, kompresor kvílí a moment je všude.', hp: 740, red: 7200, lay: 'v8', cyl: 8, price: 165000, lvl: 27 },
    { n: 'V12 6.5 drift monstrum', d: '820 k. Konečná – víc už se do auta nevejde.', hp: 820, red: 8400, lay: 'v8', cyl: 12, price: 220000, lvl: 30 },
  ] },
  { id: 'ecu', name: 'Řídicí jednotka', items: [
    { n: 'Sériová jednotka', d: 'Opatrné nastavení z fabriky.', hpM: 1, redA: 0, price: 0, lvl: 1 },
    { n: 'Čip z bazaru', d: '+4 % výkonu, omezovač o 200 otáček výš.', hpM: 1.04, redA: 200, price: 3500, lvl: 3 },
    { n: 'Ladění na válcích', d: '+7 % výkonu, +300 otáček.', hpM: 1.07, redA: 300, price: 14000, lvl: 9 },
    { n: 'Stavitelná jednotka', d: '+10 % výkonu, +400 otáček.', hpM: 1.10, redA: 400, price: 34000, lvl: 15 },
    { n: 'Závodní jednotka', d: '+13 % výkonu, +500 otáček a ostrá odezva.', hpM: 1.13, redA: 500, price: 75000, lvl: 23 },
  ] },
  { id: 'intake', name: 'Sání a výfuk', items: [
    { n: 'Sériové', d: 'Tiché a přiškrcené.', hpM: 1, price: 0, lvl: 1 },
    { n: 'Sportovní filtr', d: '+2 % výkonu a hezčí sání.', hpM: 1.02, price: 1200, lvl: 1 },
    { n: 'Výfuk bez tlumiče', d: '+4 % výkonu. Sousedi tě budou milovat.', hpM: 1.04, price: 5000, lvl: 4 },
    { n: 'Svody 4-2-1 a velké sání', d: '+6 % výkonu.', hpM: 1.06, price: 18000, lvl: 11 },
    { n: 'Titanový závodní výfuk', d: '+9 % výkonu, plameny z koncovky.', hpM: 1.09, price: 45000, lvl: 19 },
  ] },
  { id: 'turbo', name: 'Turbo', items: [
    { n: 'Bez turba', d: 'Okamžitá odezva na plyn.', boost: 0, lag: 0, price: 0, lvl: 1 },
    { n: 'Malé turbo', d: '+20 % momentu, skoro bez turbodíry.', boost: 0.2, lag: 0.5, price: 2500, lvl: 2 },
    { n: 'Střední turbo', d: '+40 %, chce držet otáčky.', boost: 0.4, lag: 0.9, price: 9000, lvl: 6 },
    { n: 'Velké turbo', d: '+65 %, ale dlouhá díra – pod 4000 nic.', boost: 0.65, lag: 1.5, price: 22000, lvl: 11 },
    { n: 'Twin turbo', d: '+55 % a rychlý nástup.', boost: 0.55, lag: 0.6, price: 40000, lvl: 16 },
    { n: 'Turbo na kuličkách', d: '+48 % a skoro žádná díra.', boost: 0.48, lag: 0.45, price: 16000, lvl: 9 },
    { n: 'Velké twin-scroll', d: '+70 % s rozumnou dírou.', boost: 0.7, lag: 0.8, price: 65000, lvl: 20 },
    { n: 'Závodní antilag', d: '+70 % a turbo drží tlak i bez plynu – praská a střílí.', boost: 0.7, lag: 0.35, als: true, price: 110000, lvl: 26 },
  ] },
  { id: 'gearbox', name: 'Převodovka', items: [
    { n: '5st sériová', d: 'Dlouhé převody, řazení 0,3 s.', ratios: [3.2, 2.08, 1.5, 1.15, 0.92], final: 4.1, shift: 0.3, price: 0, lvl: 1 },
    { n: '6st krátká', d: 'Krátké převody – drift se drží ve 2. a 3.', ratios: [3.0, 2.12, 1.64, 1.31, 1.09, 0.92], final: 4.3, shift: 0.18, price: 5000, lvl: 3 },
    { n: '6st sekvenční', d: 'Řazení 0,06 s bez spojky.', ratios: [2.85, 2.08, 1.64, 1.34, 1.14, 0.98], final: 4.5, shift: 0.06, price: 22000, lvl: 10 },
    { n: 'Sekvenční s krátkou stálicí', d: 'Řazení 0,05 s, ostřejší zrychlení ze zatáček.', ratios: [2.85, 2.08, 1.64, 1.34, 1.14, 0.98], final: 4.8, shift: 0.05, price: 45000, lvl: 17 },
    { n: 'Drift dogbox', d: 'Řazení 0,04 s, převody na míru driftu.', ratios: [2.7, 2.02, 1.62, 1.35, 1.15, 1.0], final: 4.7, shift: 0.04, price: 85000, lvl: 24 },
  ] },
  { id: 'clutch', name: 'Spojka', items: [
    { n: 'Sériová spojka', d: 'Prokluzuje, řazení trvá.', shiftM: 1, price: 0, lvl: 1 },
    { n: 'Zesílená spojka', d: 'Řazení o 15 % rychlejší.', shiftM: 0.85, price: 3000, lvl: 3 },
    { n: 'Dvoulamelová', d: 'Řazení o 30 % rychlejší.', shiftM: 0.7, price: 15000, lvl: 10 },
    { n: 'Karbonová závodní', d: 'Řazení o 45 % rychlejší.', shiftM: 0.55, price: 36000, lvl: 17 },
  ] },
  { id: 'diff', name: 'Diferenciál', items: [
    { n: 'Svařený z garáže', d: 'Zadní kola natvrdo spojená. Smyk kdykoli, ale auto cuká a snadno se otočí.', diff: 1, stab: 0, gRm: 1, price: 0, lvl: 1 },
    { n: 'Samosvorný 1.5-way', d: 'Plynulejší smyk, auto se tolik neotáčí do hodin.', diff: 1, stab: 0.35, gRm: 1.02, price: 4000, lvl: 2 },
    { n: 'Samosvorný 2-way', d: 'Zamyká i při ubrání plynu – stabilní přehazování a víc rychlosti ve smyku.', diff: 1, stab: 0.6, gRm: 1.04, price: 14000, lvl: 7 },
    { n: 'Otevřený (sériový)', d: 'Pro hecaře: odlehčené vnitřní kolo se hrabe naprázdno, smyk se drží hodně těžko.', diff: 0, stab: 0, gRm: 1, price: 0, lvl: 1 },
    { n: 'Stavitelný 2-way', d: 'Nastavený na míru – ještě klidnější přechody.', diff: 1, stab: 0.75, gRm: 1.06, price: 32000, lvl: 14 },
    { n: 'Závodní 2-way Pro', d: 'Jak od šampionů – drží úhel i rychlost.', diff: 1, stab: 0.85, gRm: 1.08, price: 65000, lvl: 22 },
  ] },
  { id: 'steer', name: 'Řízení', items: [
    { n: 'Sériové řízení', d: 'Rejd 35° – při velkém úhlu nestačí na kontru.', lock: 0.61, price: 0, lvl: 1 },
    { n: 'Zkrácené tyče', d: 'Rejd 45°.', lock: 0.79, price: 3000, lvl: 2 },
    { n: 'Angle kit 55°', d: 'Kontra i při ostrém úhlu.', lock: 0.96, price: 10000, lvl: 5 },
    { n: 'Pro angle kit 65°', d: 'Jako profíci – smyk skoro bokem.', lock: 1.13, price: 30000, lvl: 13 },
    { n: 'Angle kit 60°', d: 'Upravená ramena a čepy.', lock: 1.05, price: 18000, lvl: 9 },
    { n: 'Šampionátní kit 70°', d: 'Kompletně nová geometrie – kontra skoro bez hranic.', lock: 1.22, price: 60000, lvl: 20 },
  ] },
  { id: 'susp', name: 'Podvozek', items: [
    { n: 'Sériový', d: 'Měkký, auto se houpe.', k: 0.9, gF: 1.0, price: 0, lvl: 1 },
    { n: 'Stavitelné coilovery', d: 'Tužší, nižší, přesnější předek.', k: 1.25, gF: 1.04, price: 5000, lvl: 3 },
    { n: 'Závodní drift podvozek', d: 'Tvrdý a přesný, víc přilnavosti vpředu.', k: 1.5, gF: 1.08, price: 16000, lvl: 8 },
    { n: 'Coilovery + stabilizátory', d: 'Méně náklonu, předek drží líp.', k: 1.35, gF: 1.06, price: 10000, lvl: 5 },
    { n: 'Hydraulicky stavitelný', d: 'Nastavení pro každou trať.', k: 1.6, gF: 1.11, price: 38000, lvl: 15 },
    { n: 'Šampionátní set-up', d: 'Nejpřesnější předek, jaký jde postavit.', k: 1.7, gF: 1.14, price: 70000, lvl: 23 },
  ] },
  { id: 'brakes', name: 'Brzdy', items: [
    { n: 'Sériové brzdy', d: 'Stačí na nákupy.', brake: 1.25, price: 0, lvl: 1 },
    { n: 'Sportovní destičky', d: '+8 % brzdné síly.', brake: 1.35, price: 2000, lvl: 2 },
    { n: 'Větší kotouče', d: '+20 % brzdné síly.', brake: 1.5, price: 8000, lvl: 6 },
    { n: '4pístkové třmeny', d: '+32 % – přibrzdíš i do smyku.', brake: 1.65, price: 20000, lvl: 12 },
    { n: 'Závodní 6pístkové', d: '+44 % brzdné síly.', brake: 1.8, price: 45000, lvl: 19 },
  ] },
  { id: 'hb', name: 'Ručka', items: [
    { n: 'Lankovka', d: 'Zabere, ale pomalu.', hbT: 3000, price: 0, lvl: 1 },
    { n: 'Hydraulická ručka', d: 'Zamkne zadní kola okamžitě – rozhození jedním cuknutím.', hbT: 6500, price: 3500, lvl: 2 },
    { n: 'Dvojitý válec', d: 'Ještě silnější zámek zadních kol.', hbT: 8000, price: 15000, lvl: 10 },
    { n: 'Závodní ručka', d: 'Zadek přehodíš kdykoli a kamkoli.', hbT: 9500, price: 32000, lvl: 18 },
  ] },
  { id: 'tires', name: 'Pneumatiky', items: [
    { n: 'Ojeté levné', d: 'Zadek ujíždí sám, ale moc to nejede.', tier: 0.9, rear: 0.93, price: 0, lvl: 1 },
    { n: 'Sportovní', d: 'Rozumný kompromis.', tier: 1.0, rear: 1.0, price: 2000, lvl: 2 },
    { n: 'Semi-slick', d: 'Víc rychlosti ve smyku, potřebuje výkon.', tier: 1.08, rear: 1.05, price: 9000, lvl: 6 },
    { n: 'Drift pro', d: 'Hodně kouře, přesto drží úhel. Pro silná auta.', tier: 1.13, rear: 1.08, price: 28000, lvl: 13 },
    { n: 'Semi-slick měkké', d: 'Lepivější směs, víc rychlosti.', tier: 1.1, rear: 1.06, price: 16000, lvl: 9 },
    { n: 'Drift pro měkké', d: 'Kouř jako z továrny a přesto drží.', tier: 1.16, rear: 1.1, price: 55000, lvl: 19 },
    { n: 'Šampionátní směs', d: 'Nejlepší gumy na světě – a nejdražší.', tier: 1.2, rear: 1.12, price: 95000, lvl: 27 },
  ] },
  { id: 'weight', name: 'Odlehčení', items: [
    { n: 'Sériová karoserie', d: '1300 kg.', mass: 1300, price: 0, lvl: 1 },
    { n: 'Vyhozený interiér', d: '1230 kg.', mass: 1230, price: 2500, lvl: 2 },
    { n: 'Karbonové díly', d: '1160 kg.', mass: 1160, price: 12000, lvl: 7 },
    { n: 'Závodní skelet', d: '1090 kg.', mass: 1090, price: 30000, lvl: 14 },
    { n: 'Plexi okna a lehká kola', d: '1200 kg.', mass: 1200, price: 6000, lvl: 4 },
    { n: 'Trubkový rám vpředu', d: '1040 kg.', mass: 1040, price: 55000, lvl: 20 },
    { n: 'Celokarbonová karoserie', d: '990 kg.', mass: 990, price: 110000, lvl: 28 },
  ] },
  { id: 'aero', name: 'Aerodynamika', items: [
    { n: 'Bez aerokitu', d: 'Holá karoserie.', aF: 0, aR: 0, drag: 0, price: 0, lvl: 1 },
    { n: 'Přední spoiler', d: 'Předek drží o kousek víc.', aF: 0.015, aR: 0, drag: 0.02, price: 6000, lvl: 5 },
    { n: 'Difuzor a boční prahy', d: 'Přítlak na obou nápravách.', aF: 0.02, aR: 0.015, drag: 0.03, price: 22000, lvl: 12 },
    { n: 'Kompletní aero kit', d: 'Přítlak jako na okruhu – rychlost ve smyku.', aF: 0.035, aR: 0.025, drag: 0.04, price: 55000, lvl: 21 },
  ] },
];
// skupiny záložek v garáži
const DRIFT_GROUPS = [['power', Ic('flame') + ' Motor', ['engine', 'ecu', 'intake', 'turbo']], ['drive', Ic('gear') + ' Pohon', ['gearbox', 'clutch', 'diff']], ['chassis', Ic('wheel') + ' Podvozek', ['steer', 'susp', 'brakes', 'hb', 'tires']], ['body', Ic('feather') + ' Karoserie', ['weight', 'aero']]];
const DRIFT_SMOKE = [['Bílý', 0xf0f0f0, 0], ['Šedý', 0x9a9a9a, 600], ['Červený', 0xff4a3a, 2500], ['Modrý', 0x3a8aff, 2500], ['Zelený', 0x3aff7a, 2500], ['Žlutý', 0xffe03a, 2500], ['Fialový', 0xb04aff, 3500], ['Růžový', 0xff6ad0, 3500], ['Duhový', -1, 9000]];
const DRIFT_LOOK = [['spoiler', 400], ['wing', 900], ['scoop', 500], ['stripes', 300], ['fenders', 700], ['exhaust', 600], ['rims_black', 300], ['rims_chrome', 500], ['rims_gold', 900]];
const DRIFT_ASSIST = ['Vypnutá', 'Střední', 'Silná'];
const DRIFT_RANKS = [[0, 'Drift'], [1200, 'Dobrý drift'], [3500, 'Skvělý drift'], [8000, 'Šílený drift!'], [18000, 'LEGENDÁRNÍ DRIFT!!']];
const DRIFT_TIME = { chal: 120, net: 180, cup: 120 };
// šampionát: kola = indexy tratí (0 plac, 1 okruh, 2 průsmyk, 3 noční čtvrť); tier = síla soupeřů
const DRIFT_CUPS = [
  { n: 'Garážový pohár', d: 'První závody mezi kamarády z dílny. Soupeři jsou zatím na zabití.', lvl: 1, tier: 0.12, cnt: 4, prize: 3000, rounds: [1, 0, 1] },
  { n: 'Pouštní série', d: 'Rychlé oblouky v poušti a horský průsmyk. Tady už se driftuje doopravdy.', lvl: 4, tier: 0.32, cnt: 5, prize: 7000, rounds: [1, 2, 0] },
  { n: 'Noční liga', d: 'Neony, lampy a pravoúhlé zatáčky. Diváci chtějí vidět kouř.', lvl: 8, tier: 0.52, cnt: 5, prize: 14000, rounds: [3, 1, 3] },
  { n: 'Horský mistr', d: 'Svodidla, vracáky a soupeři, co se nebojí zdi.', lvl: 13, tier: 0.72, cnt: 5, prize: 26000, rounds: [2, 3, 2] },
  { n: 'Král smyku', d: 'Finále sezóny – nejlepší drifteři pouště na všech tratích.', lvl: 18, tier: 0.92, cnt: 5, prize: 50000, rounds: [1, 2, 3] },
];
const DRIFT_CHALL = [
  { id: 'pts', n: 'Nasbírej body ve smyku', g: [60000, 400000, 2000000], r: [1600, 6000, 18000] },
  { id: 'combo', n: 'Jedna kombinace za tolik bodů', g: [6000, 18000, 45000], r: [1200, 5000, 14000] },
  { id: 'long', n: 'Nejdelší nepřerušený smyk', g: [8, 20, 45], r: [1000, 4000, 12000], f: (v) => Math.floor(v) + ' s' },
  { id: 'dist', n: 'Ujeď bokem', g: [3000, 25000, 120000], r: [1200, 5000, 16000], f: (v) => (v / 1000).toFixed(1).replace('.', ',') + ' km' },
  { id: 'clips', n: 'Projeď clip zóny', g: [25, 120, 400], r: [1000, 4000, 12000] },
  { id: 'flips', n: 'Přehoď smyk na druhou stranu', g: [30, 150, 500], r: [1000, 4000, 12000] },
  { id: 'wall', n: 'Driftuj těsně u zdi', g: [30, 180, 600], r: [1200, 5000, 14000], f: (v) => Math.floor(v) + ' s' },
  { id: 'tandem', n: 'Tandem se soupeřem nebo kámošem', g: [15, 90, 300], r: [1400, 5000, 14000], f: (v) => Math.floor(v) + ' s' },
  { id: 'gold', n: 'Zlaté medaile ve výzvě 2:00 (různé tratě)', g: [1, 2, 4], r: [2000, 6000, 16000] },
  { id: 'cups', n: 'Vyhraj šampionát', g: [1, 3, 5], r: [4000, 12000, 30000] },
];
const DRIFT_PROG = { id: 'drift', cur: 'Kč', chall: DRIFT_CHALL, cups: DRIFT_CUPS, scName: 'Body v kole',
  roundName: (mi) => DRIFT_MAPS[mi].name, roundShort: (mi) => DRIFT_MAPS[mi].name.split(' ').pop(),
  cupHint: 'Každé kolo jsou 2 minuty na body, na trati s tebou driftují soupeři (tandem s nimi = ×1,5). Body za umístění (10 · 7 · 5 · 4 · 3 · 2) se sčítají.' };
const DRIFT_LOT_AI = [[-50, -15], [15, 15], [100, 10], [40, 72], [-100, -70], [-95, 50]];

const Drift = {
  active: false, mode: null, tab: 'engine', scenes: {},
  // ---------------------------------------------------------------- profil
  load() {
    const d = { money: 3000, xp: 0, lvl: 1, own: {}, eq: {}, paint: 0xe8e6e0, cosm: {}, lookOwn: [], smoke: 0, smokeOwn: [0], best: {}, map: 0, assist: 1, auto: true, cam: 'chase', total: 0 };
    this.sv = Object.assign(d, U.store.get('pj_drift', {}));
    for (const c of DRIFT_CATS) { if (!this.sv.own[c.id]) this.sv.own[c.id] = [0]; if (this.sv.eq[c.id] === undefined) this.sv.eq[c.id] = 0; }
    if (!DRIFT_MAPS[this.sv.map]) this.sv.map = 0;
  },
  store() { U.store.set('pj_drift', this.sv); },
  xpNeed(l) { return Math.round(350 * Math.pow(l, 1.2)); },
  // hodnocení auta 100–999 podle namontovaných dílů (pořadí dílu v kategorii podle levelu) + třída D…S+
  rating(sv) {
    sv = sv || this.sv;
    const W = { engine: 3, turbo: 2, ecu: 1, intake: 1, gearbox: 1, clutch: 0.5, diff: 1, steer: 1.5, susp: 1, brakes: 0.5, hb: 0.5, tires: 1.5, weight: 1.5, aero: 1 };
    let a = 0, w = 0;
    for (const c of DRIFT_CATS) {
      const k = W[c.id] || 1, ord = this.sorted(c).filter(([it]) => it.diff !== 0 || it.price), it = c.items[sv.eq[c.id]] || c.items[0];
      const pos = Math.max(0, ord.findIndex(([q]) => q === it));
      a += k * (ord.length > 1 ? pos / (ord.length - 1) : 1); w += k;
    }
    const v = Math.round(100 + 899 * a / w);
    return { v, cls: v >= 900 ? 'S+' : v >= 750 ? 'S' : v >= 600 ? 'A' : v >= 450 ? 'B' : v >= 300 ? 'C' : 'D' };
  },
  sorted(c) { return c.items.map((it, i) => [it, i]).sort((x, y) => x[0].lvl - y[0].lvl || x[0].price - y[0].price); },
  // nejbližší díly, které se odemknou dalším levelem
  nextUnlock(sv) {
    sv = sv || this.sv; let lv = Infinity, list = [];
    for (const c of DRIFT_CATS) c.items.forEach((it, i) => {
      if (it.lvl <= sv.lvl || sv.own[c.id].includes(i)) return;
      if (it.lvl < lv) { lv = it.lvl; list = []; }
      if (it.lvl === lv) list.push(`${it.n} (${c.name})`);
    });
    return lv === Infinity ? null : { lvl: lv, list };
  },
  addXp(n) {
    const sv = this.sv, ups = []; sv.xp += n;
    while (sv.xp >= this.xpNeed(sv.lvl)) { sv.xp -= this.xpNeed(sv.lvl); sv.lvl++; const b = 600 * sv.lvl; sv.money += b; ups.push([sv.lvl, b]); }
    return ups;
  },
  part(cat, sv) { sv = sv || this.sv; const c = DRIFT_CATS.find(q => q.id === cat); return c.items[sv.eq[cat]] || c.items[0]; },
  stats(sv) {
    sv = sv || this.sv;
    const P = (c) => this.part(c, sv), e = P('engine'), t = P('turbo'), g = P('gearbox'), su = P('susp'), ti = P('tires'), ecu = P('ecu'), ae = P('aero');
    return { hp: Math.round(e.hp * ecu.hpM * P('intake').hpM), red: e.red + ecu.redA, lay: e.lay, cyl: e.cyl, boost: t.boost, lag: t.lag, als: !!t.als, ratios: g.ratios, final: g.final, shift: g.shift * P('clutch').shiftM, mass: P('weight').mass + (sv.cosm.rear === 'wing' ? 6 : 0),
      brake: P('brakes').brake, springK: su.k, tire: { c: 'road', tier: ti.tier }, lc: false, aero: (sv.cosm.rear === 'wing' ? 0.05 : 0) + ae.drag, auto: !!sv.auto,
      rwd: true, diff: P('diff').diff, lock: P('steer').lock, lockFade: 0.00035, gF: 1.12 * su.gF * (1 + ae.aF), gR: 0.98 * ti.rear * (P('diff').gRm || 1) * (1 + ae.aR), stab: P('diff').stab || 0, hbT: P('hb').hbT, inertia: 1.5, noRev: false };
  },
  look(sv) { sv = sv || this.sv; return { body: Dealer.sel(), skin: Dealer.skinSel(), paint: sv.paint, cosm: Object.assign({}, sv.cosm), ex: {}, smoke: sv.smoke }; },
  smokeCol(i, t) { const s = DRIFT_SMOKE[i] || DRIFT_SMOKE[0]; return s[1] >= 0 ? s[1] : new THREE.Color().setHSL((t * 0.15) % 1, 0.9, 0.6).getHex(); },
  esc(t) { return String(t).replace(/[<>&"]/g, ''); },
  fmtN(n) { return Math.round(n).toLocaleString('cs-CZ'); },
  rankOf(p) { let r = DRIFT_RANKS[0][1]; for (const [m, n] of DRIFT_RANKS) if (p >= m) r = n; return r; },
  medal(mi, sc) { const g = DRIFT_MAPS[mi].goal; return sc >= g[2] ? 3 : sc >= g[1] ? 2 : sc >= g[0] ? 1 : 0; },

  // ---------------------------------------------------------------- garáž
  enter() {
    this.load(); this.active = true; this.mode = 'garage'; this.paused = false;
    Sfx.init();
    for (const id of ['menu', 'race', 'lobby', 'driftHud', 'driftPause']) $(id).style.display = 'none';
    $('driftMenu').style.display = 'flex';
    if (!this.gScene) this.buildGarage();
    this.refreshCar(); this.renderGarage(); ModeProg.fillShelf(this.gShelf, this.sv, DRIFT_PROG);
    Sfx.engine({ rpm: 0, throttle: 0, running: false, speed: 0, slip: 0, wspin: 0, lock: 0, onRoad: true, inCar: false, dist: 99, lay: 'i4', cyl: 4 });
  },
  exit() {
    if (!this.active) return;
    this.active = false; this.mode = null; this.paused = false;
    for (const id of ['driftMenu', 'driftHud', 'driftPause']) $(id).style.display = 'none';
    Sfx.engine({ rpm: 0, throttle: 0, running: false, speed: 0, slip: 0, wspin: 0, lock: 0, onRoad: true, inCar: false, dist: 99, lay: 'i4', cyl: 4 });
    if (document.pointerLockElement) document.exitPointerLock();
  },
  toMenu() { this.exit(); if (Net.active && Net.inRace) { Net.endRace(); this.net = false; } $('menu').style.display = 'flex'; },
  buildGarage() {
    const sc = this.gScene = new THREE.Scene();
    sc.background = new THREE.Color(0x0c0a14); sc.fog = new THREE.Fog(0x0c0a14, 14, 40);
    sc.add(new THREE.HemisphereLight(0xe4e0ff, 0x302840, 0.75));
    const key = new THREE.SpotLight(0xffffff, 1.3, 40, 0.7, 0.5, 1); key.position.set(-3, 7.0, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); sc.add(key); sc.add(key.target);
    const p1 = new THREE.PointLight(0xb04aff, 1.1, 16); p1.position.set(5, 2.5, -3); sc.add(p1);
    const p2 = new THREE.PointLight(0x3affea, 0.8, 16); p2.position.set(-5, 2, -4); sc.add(p2);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshLambertMaterial({ color: 0x2a2630, map: Tex.get('asphalt') })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; sc.add(fl);
    // otočná plošina s neonovým okrajem
    const tt = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.7, 0.12, 48), U.mat(0x1c1a22)); tt.position.y = 0.06; tt.receiveShadow = true; sc.add(tt);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3.65, 0.04, 6, 64), new THREE.MeshBasicMaterial({ color: 0xb04aff })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; sc.add(ring);
    // stopy gum na podlaze (na efekt)
    const sk = new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.55, depthWrite: false });
    for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(6 + i * 0.4, 6.25 + i * 0.4, 64, 1, i, 2.4), sk); m.rotation.x = -Math.PI / 2; m.position.y = 0.01; sc.add(m); }
    this.gTurn = new THREE.Group(); this.gTurn.position.y = 0.12; sc.add(this.gTurn);
    this.gDecor = DriftDecor.build(sc);
    this.gShelf = ModeProg.shelf(sc, { x: 0, y: 0.9, z: -11.6 });   // síň slávy pod neonem DRIFT
    this.gCam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 200);
    // kamera jako v ostatních garážích: táhni myší = otáčení, kolečko = přiblížení
    this.gYaw = -0.45; this.gPitch = 0.2; this.gDist = 8.2;
    const cv = Game.renderer.domElement;
    cv.addEventListener('pointerdown', (e) => { if (this.active && this.mode === 'garage') this._gDrag = [e.clientX, e.clientY]; });
    addEventListener('pointerup', () => { this._gDrag = null; });
    addEventListener('pointermove', (e) => {
      if (!this.active || this.mode !== 'garage' || !this._gDrag) return;
      this.gYaw -= (e.clientX - this._gDrag[0]) * 0.008; this.gPitch = U.clamp(this.gPitch + (e.clientY - this._gDrag[1]) * 0.004, 0.0, 1.2);
      this._gDrag = [e.clientX, e.clientY]; this.gIdle = 0;
    });
    cv.addEventListener('wheel', (e) => { if (this.active && this.mode === 'garage') { this.gDist = U.clamp(this.gDist + e.deltaY * 0.005, 4.6, 9.6); this.gIdle = 0; } }, { passive: true });
  },
  refreshCar() {
    if (this.gParts) this.gTurn.remove(this.gParts.root);
    this.gParts = Rally.makeCar(this.look()); this.gTurn.add(this.gParts.root);
  },
  renderGarage() {
    const sv = this.sv, st = this.stats(), need = this.xpNeed(sv.lvl), esc = (t) => this.esc(t);
    const bar = (v, max) => `<span class="gBar"><i style="width:${U.clamp(v / max, 0, 1) * 100}%"></i></span>`;
    const hp = st.hp * (1 + st.boost * 0.7);
    let L = `<div class="dmProf"><div class="gLvl" style="background:linear-gradient(135deg,#c07aff,#5a1a9a)">${sv.lvl}</div><div><b>${esc(Game.nick())}</b> · drift level ${sv.lvl}<div class="gXp"><i style="width:${Math.min(100, sv.xp / need * 100)}%"></i></div><span>${this.fmtN(sv.xp)} / ${this.fmtN(need)} XP</span></div><div class="dmMoney">${Ic('coins')} <b>${this.fmtN(sv.money)} Kč</b></div></div>`;
    const rt = this.rating(), nu = this.nextUnlock();
    let nParts = 0, nOwn = 0; for (const c of DRIFT_CATS) { nParts += c.items.length; nOwn += sv.own[c.id].length; }
    L += `<div class="dmRate"><span class="dmCls c${rt.cls.replace('+', 'p')}">${rt.cls}</span><div><b>Hodnocení auta ${rt.v}</b> <span>/ 999</span>${bar(rt.v - 100, 899)}<span>díly ${nOwn} / ${nParts}${nu ? ` · ${Ic('unlock')} lvl ${nu.lvl}: ${esc(nu.list[0])}${nu.list.length > 1 ? ` a ${nu.list.length - 1} další` : ''}` : ' · všechno odemčeno'}</span></div></div>`;
    L += `<div class="dmStats"><div class="gRow">Výkon ${bar(hp, 1600)} <b>${Math.round(hp)} k</b></div><div class="gRow">Hmotnost ${bar(1350 - st.mass, 360)} <b>${st.mass} kg</b></div>` +
      `<div class="gRow">Rejd ${bar(st.lock, 1.22)} <b>${Math.round(st.lock * 57.3)}°</b></div><div class="gRow">Přilnavost ${bar(st.gR * st.tire.tier - 0.8, 0.62)} <b>${Math.round(st.gR * st.tire.tier * 100)} %</b></div></div>`;
    const grp = DRIFT_GROUPS.find(g => g[2].includes(this.tab));
    const gOwn = (ids) => ids.reduce((n, id) => n + sv.own[id].length, 0), gAll = (ids) => ids.reduce((n, id) => n + DRIFT_CATS.find(c => c.id === id).items.length, 0);
    L += '<div class="dmTabs dmGroups">' + DRIFT_GROUPS.map(([id, n, ids]) => `<button class="gTab${grp && grp[0] === id ? ' on' : ''}" data-dg="grp:${id}">${n} <i>${gOwn(ids)}/${gAll(ids)}</i></button>`).join('') +
      `<button class="gTab${this.tab === 'look' ? ' on' : ''}" data-dg="tab:look">${Ic('palette')} Vzhled</button><button class="gTab${this.tab === 'smoke' ? ' on' : ''}" data-dg="tab:smoke">${Ic('wind')} Kouř</button></div>`;
    if (grp) L += '<div class="dmTabs dmSub">' + grp[2].map(id => { const c = DRIFT_CATS.find(q => q.id === id), can = c.items.some((it, i) => !sv.own[id].includes(i) && it.lvl <= sv.lvl && it.price <= sv.money); return `<button class="gTab${this.tab === id ? ' on' : ''}" data-dg="tab:${id}">${c.name}${can ? ' <b class="dmNew">●</b>' : ''}</button>`; }).join('') + '</div>';
    L += '<div class="dmList">';
    if (this.tab === 'look') {
      L += '<h3>Barva (zdarma)</h3><div class="gPaint">' + SPRAYS.map(([n, c]) => `<button title="${n}" data-dg="paint:${c}" style="background:#${c.toString(16).padStart(6, '0')}" class="${sv.paint === c ? 'on' : ''}"></button>`).join('') + '</div><h3>Doplňky</h3>';
      for (const [k, price] of DRIFT_LOOK) {
        const own = sv.lookOwn.includes(k), on = sv.cosm[COSM[k].slot] === k;
        L += `<div class="gItem${on ? ' eq' : ''}"><div><b>${COSM[k].name}</b></div>${own ? `<button data-dg="look:${k}">${on ? 'Sundat' : 'Nasadit'}</button>` : `<button data-dg="lbuy:${k}" ${sv.money < price ? 'disabled' : ''}>Koupit ${this.fmtN(price)} Kč</button>`}</div>`;
      }
      L += '<div style="font-size:12px;opacity:.75;margin-top:6px">Karoserie a polep se berou z ' + Ic('car') + ' Autosalonu.</div>';
    } else if (this.tab === 'smoke') {
      L += '<h3>Barva kouře z gum</h3>';
      DRIFT_SMOKE.forEach(([n, c, price], i) => {
        const own = sv.smokeOwn.includes(i), on = sv.smoke === i, sw = c >= 0 ? `#${c.toString(16).padStart(6, '0')}` : 'linear-gradient(90deg,#f44,#fd4,#4f6,#4af,#c4f)';
        L += `<div class="gItem${on ? ' eq' : ''}"><span class="dmSw" style="background:${sw}"></span><div><b>${n}</b></div>${on ? '<span class="gOk">' + Ic('check') + ' používáš</span>' : own ? `<button data-dg="smoke:${i}">Použít</button>` : `<button data-dg="sbuy:${i}" ${sv.money < price ? 'disabled' : ''}>Koupit ${this.fmtN(price)} Kč</button>`}</div>`;
      });
    } else {
      const cat = DRIFT_CATS.find(c => c.id === this.tab), own = sv.own[cat.id];
      this.sorted(cat).forEach(([it, i]) => {
        const has = own.includes(i), eq = sv.eq[cat.id] === i, locked = sv.lvl < it.lvl;
        const btn = eq ? '<span class="gOk">' + Ic('check') + ' namontováno</span>' : has ? `<button data-dg="eq:${i}">Namontovat</button>` : locked ? `<span class="gLock">${Ic('lock')} lvl ${it.lvl}</span>` : `<button data-dg="buy:${i}" ${sv.money < it.price ? 'disabled' : ''}>${it.price ? `Koupit ${this.fmtN(it.price)} Kč` : 'Zdarma'}</button>`;
        L += `<div class="gItem${eq ? ' eq' : ''}${locked && !has ? ' lock' : ''}"><div><b>${it.n}</b><span>${it.d || ''}</span></div>${btn}</div>`;
      });
    }
    L += '</div>';
    // pravý panel: tratě a nastavení
    let R = '<h3>Trať</h3><div class="dmMaps">' + DRIFT_MAPS.map((m, i) => {
      const b = sv.best[m.id] || 0, md = this.medal(i, b);
      return `<button class="dmMap${sv.map === i ? ' on' : ''}" data-dg="map:${i}"><canvas width="96" height="72" data-mm="${i}"></canvas><div><b>${m.name}</b>${m.night ? ' ' + Ic('moon') : ''}<span>${m.desc}</span><i>rekord ve výzvě: ${b ? this.fmtN(b) : '—'} ${['', Ic('medal', '#d48a4e'), Ic('medal', '#c9d2dc'), Ic('medal', '#f5c542')][md]} · ${Ic('medal', '#d48a4e')} ${this.fmtN(m.goal[0])} ${Ic('medal', '#c9d2dc')} ${this.fmtN(m.goal[1])} ${Ic('medal', '#f5c542')} ${this.fmtN(m.goal[2])}</i></div></button>`;
    }).join('') + '</div>';
    R += '<h3>Pomoc s kontrou</h3><div class="amRow">' + [0, 1, 2].map(a => `<button class="amOpt${sv.assist === a ? ' on' : ''}" data-dg="assist:${a}">${DRIFT_ASSIST[a]}</button>`).join('') + '</div>';
    R += `<div class="amHint">${['Žádná pomoc – kontru točíš sám, jako ve skutečném autě.', 'Volant sám trochu kontruje podle úhlu smyku. Ty ladíš plyn a směr.', 'Volant kontruje skoro sám, smyk se snadno drží. Na začátek nejlepší.'][sv.assist]}</div>`;
    R += `<label class="gAuto"><input type="checkbox" data-dgc="auto" ${sv.auto ? 'checked' : ''}> Automatické řazení</label>`;
    const K = (x) => Settings.keyName(Settings.key(x));
    R += `<details class="keysWrap"><summary>${Ic('keyboard')} Ovládání a jak driftovat</summary><div class="keys"><span><b>${K('forward')} / ${K('back')}</b> plyn / brzda</span><span><b>${K('left')} / ${K('right')}</b> zatáčení</span><span><b>${K('handbrake')}</b> ručka – cukni a zadek ujede</span><span><b>${K('interact')}</b> kopnutí spojkou</span><span><b>${K('camera')}</b> kamera</span><span><b>${K('gearmode')}</b> automat/manuál · <b>${K('shiftUp')}/${K('shiftDown')}</b> řazení</span><span><b>X</b> zpátky na trať</span><span><b>Esc</b> pauza</span></div>` +
      '<div class="amHint">Na rozhození: v zatáčce cukni ručkou nebo kopni spojkou a hned plyn. Smyk držíš plynem a kontrou. Body = úhel × rychlost × násobič. Násobič roste, dokud smyk nepřerušíš. Pro bonus projeď <b style="color:#ff6a5a">červené zóny</b> předkem a <b style="color:#5ab0ff">modré</b> zadkem. Rychlé přehození do opačného smyku dává bonus, náraz do zdi nebo hodiny (otočka) smaže rozjetou kombinaci.</div></details>';
    R = ModeProg.tabs(sv, DRIFT_PROG, R, 'dg', 'Trať');
    const C = ModeProg.cur(sv, DRIFT_PROG);
    $('dmBox').innerHTML = `<div class="dmHead mHead"><h2>${Ic('wind')} DRIFT</h2><span>Celková sbírka bodů: <b>${this.fmtN(sv.total || 0)}</b>${ModeProg.readyNote(sv, DRIFT_PROG)}</span></div><div class="dmL">${L}</div><div class="dmR">${R}</div>` +
      '<div class="dmBot">' + (C ? `<button class="btn" data-dg="mpgo">${Ic('trophy')} ŠAMPIONÁT · KOLO ${C.C.rd + 1}/${C.cup.rounds.length}</button>` : '') + '<button class="btn' + (C ? ' alt' : '') + '" data-dg="go:free">▶ VOLNÁ JÍZDA</button><button class="btn alt" data-dg="go:chal">' + Ic('stopwatch') + ' VÝZVA 2:00</button><button class="btn alt" data-dg="mp">' + Ic('users') + ' MULTIPLAYER BATTLE</button><button class="btn alt" data-dg="back">← MENU</button></div>';
    for (const cv of $('dmBox').querySelectorAll('canvas[data-mm]')) this.drawMini(cv, +cv.dataset.mm, 0.95);
    this.gDecor && DriftDecor.drawTv([`${Game.nick()} · level ${sv.lvl}`, C ? `${C.cup.n}: kolo ${C.C.rd + 1}/${C.cup.rounds.length}` : 'Trať: ' + DRIFT_MAPS[sv.map].name, `Hodnocení auta ${this.rating().cls} (${this.rating().v})`], this.gDecor);
  },
  garageClick(e) {
    const cb = e.target.closest('[data-dgc]');
    if (cb) { this.sv[cb.dataset.dgc] = cb.checked; this.store(); return; }
    const b = e.target.closest('[data-dg]'); if (!b || b.disabled) return;
    const [a, v] = b.dataset.dg.split(':'), sv = this.sv;
    Sfx.click();
    const mp = ModeProg.click(sv, DRIFT_PROG, a, v);
    if (mp === 'start') { this.store(); return this.startCup(); }
    if (mp) { this.store(); return this.renderGarage(); }
    if (a === 'tab') this.tab = v;
    else if (a === 'grp') this.tab = DRIFT_GROUPS.find(g => g[0] === v)[2][0];
    else if (a === 'buy') {
      const it = DRIFT_CATS.find(c => c.id === this.tab).items[+v];
      if (sv.money < it.price || sv.lvl < it.lvl) return;
      sv.money -= it.price; sv.own[this.tab].push(+v); sv.eq[this.tab] = +v; Sfx.coin(); Sfx.install();
    } else if (a === 'eq') { sv.eq[this.tab] = +v; Sfx.install(); }
    else if (a === 'paint') { sv.paint = +v; Sfx.spray(); this.refreshCar(); }
    else if (a === 'lbuy') { const L = DRIFT_LOOK.find(x => x[0] === v); if (sv.money < L[1]) return; sv.money -= L[1]; sv.lookOwn.push(v); sv.cosm[COSM[v].slot] = v; Sfx.coin(); this.refreshCar(); }
    else if (a === 'look') { const slot = COSM[v].slot; sv.cosm[slot] = sv.cosm[slot] === v ? null : v; Sfx.install(); this.refreshCar(); }
    else if (a === 'sbuy') { const S = DRIFT_SMOKE[+v]; if (sv.money < S[2]) return; sv.money -= S[2]; sv.smokeOwn.push(+v); sv.smoke = +v; Sfx.coin(); }
    else if (a === 'smoke') sv.smoke = +v;
    else if (a === 'map') { sv.map = +v; Net.syncMode('drift', 'drift:' + sv.map); }
    else if (a === 'assist') sv.assist = +v;
    else if (a === 'go') { this.store(); return this.start(v, sv.map); }
    else if (a === 'mp') { this.store(); const md = 'drift:' + sv.map; if (Net.isHost || !Net.connected()) Net.mode = md; Game.openLobby(); if (Net.isHost) Net.setMode(md); return; }
    else if (a === 'back') { this.store(); return this.toMenu(); }
    this.store(); this.renderGarage();
  },
  // náhled trati (obrys) do malého plátna; dots = hráči
  drawMini(cv, mi, alpha, dots) {
    const tr = DriftMap.get(mi), g = cv.getContext('2d'), W = cv.width, H = cv.height, B = tr.bounds, pad = 6;
    const k = Math.min((W - pad * 2) / (B.x1 - B.x0), (H - pad * 2) / (B.z1 - B.z0)), ox = (W - (B.x1 - B.x0) * k) / 2, oz = (H - (B.z1 - B.z0) * k) / 2;
    const X = (x) => ox + (x - B.x0) * k, Y = (z) => H - (oz + (z - B.z0) * k);
    g.clearRect(0, 0, W, H); g.globalAlpha = alpha || 1;
    if (tr.lot) {
      g.fillStyle = '#5a5a64'; g.fillRect(X(B.x0), Y(B.z1), (B.x1 - B.x0) * k, (B.z1 - B.z0) * k);
      g.fillStyle = '#c86a3a'; for (const b of tr.boxes) { g.save(); g.translate(X(b.x), Y(b.z)); g.rotate(b.ry || 0); if (b.t === 'c') { g.beginPath(); g.arc(0, 0, b.r * k, 0, 7); g.fill(); } else g.fillRect(-b.hw * k, -b.hd * k, b.hw * 2 * k, b.hd * 2 * k); g.restore(); }
    } else {
      g.strokeStyle = '#2a2a34'; g.lineWidth = Math.max(3, tr.def.w * 2 * k + 2); g.lineJoin = 'round'; g.beginPath();
      tr.pts.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.z)) : g.moveTo(X(p.x), Y(p.z))); g.closePath(); g.stroke();
      g.strokeStyle = '#d8d0e8'; g.lineWidth = Math.max(1.5, tr.def.w * 2 * k - 1); g.stroke();
      g.fillStyle = '#ff4a3a'; for (const z of tr.zones) if (z.type === 'in') { g.beginPath(); g.arc(X(z.x), Y(z.z), 1.6, 0, 7); g.fill(); }
    }
    g.globalAlpha = 1;
    for (const d of dots || []) { g.fillStyle = d.col; g.beginPath(); g.arc(X(d.x), Y(d.z), d.me ? 4.5 : 3.5, 0, 7); g.fill(); if (d.me) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke(); } }
  },
  bindUI() {
    $('dmBox').addEventListener('click', (e) => this.garageClick(e));
    $('dmBox').addEventListener('change', (e) => this.garageClick(e));
    $('dmBox').addEventListener('keydown', (e) => e.stopPropagation());
    $('driftPause').addEventListener('click', (e) => {
      const b = e.target.closest('[data-dp]'); if (!b) return;
      const a = b.dataset.dp;
      if (a === 'go') this.setPause(false);
      else if (a === 'restart') { this.setPause(false); this.start(this.kind, this.mi); }
      else if (a === 'garage') { if (this.net) Net.endRace(); this.net = false; this.enter(); }
    });
    const cv = Game.renderer.domElement, driving = () => this.active && this.mode === 'drive';
    // rozhlížení jako v rally: klikni do hry (myš se zamkne) nebo táhni myší; venkovní kamera obíhá auto dokola a zůstane, kam ji otočíš
    cv.addEventListener('mousedown', (e) => {
      if (!driving() || this.paused) return;
      this._mDrag = true; this._mx = e.clientX; this._my = e.clientY;
      if (document.pointerLockElement !== cv) Game.lock();
    });
    addEventListener('mouseup', () => { this._mDrag = false; });
    addEventListener('mousemove', (e) => {
      if (!driving() || this.paused) return;
      let dx, dy;
      if (document.pointerLockElement === cv) { dx = e.movementX; dy = e.movementY; if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return; }
      else if (this._mDrag) { dx = e.clientX - this._mx; dy = e.clientY - this._my; this._mx = e.clientX; this._my = e.clientY; }
      else return;
      const k = 0.0024 * (Settings.s.sens || 1), ny = (this.lookYaw || 0) - dx * k, orbit = this.camMode === 'chase' || this.camMode === 'far';
      this.lookYaw = orbit ? Math.atan2(Math.sin(ny), Math.cos(ny)) : U.clamp(ny, -2.6, 2.6);
      this.lookPitch = U.clamp((this.lookPitch || 0) - dy * k * (Settings.s.invertY ? -1 : 1), -0.9, 0.7); this.lookIdle = 0;
    });
    addEventListener('keydown', (e) => this.key(e));
  },
  setPause(on) {
    this.paused = on && !this.net;
    $('driftPause').style.display = on ? 'flex' : 'none';
    $('dpGo').textContent = this.net ? 'Zpět do jízdy (běží dál)' : 'Pokračovat';
    if (on && document.pointerLockElement) document.exitPointerLock();
    if (!on) Game.lock();
  },
  key(e) {
    if (!this.active || this.mode !== 'drive' || e.repeat) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    if ($('settings').style.display === 'flex') return;
    if (e.code === 'Space' || e.code === 'Tab') e.preventDefault();
    if (e.code === 'Escape') { if ($('race').style.display !== 'flex') this.setPause($('driftPause').style.display !== 'flex'); return; }
    if (this.paused) return;
    const acts = Settings.actionsFor(e.code), has = (a) => acts.includes(a), c = this.me && this.me.car;
    if (has('radio')) Radio.toggle();
    if (has('camera')) this.setCam({ chase: 'far', far: 'bonnet', bonnet: 'cockpit', cockpit: 'chase' }[this.camMode] || 'chase');
    if (!c) return;
    if (has('gearmode')) { c.s.auto = !c.s.auto; this.msg(c.s.auto ? 'Automat' : `Manuál – řadíš sám (${Settings.keyName(Settings.key('shiftUp'))} / ${Settings.keyName(Settings.key('shiftDown'))})`, 1.5); }
    if (!c.s.auto && has('shiftUp')) { if (c.shiftUp()) Sfx.shift(90); }
    else if (!c.s.auto && has('shiftDown')) { if (c.shiftDown()) Sfx.shift(90); }
    if (has('interact') && this.started && !this.over) this.clutchKick();
    if (e.code === 'KeyX' && this.started && !this.over) this.resetToTrack();
  },

  // ---------------------------------------------------------------- scéna tratě
  scene(mi) {
    if (this.scenes[mi]) return this.scenes[mi];
    const tr = DriftMap.get(mi), d = tr.def, sc = new THREE.Scene(), night = !!d.night;
    sc.background = new THREE.Color(d.sky); sc.fog = new THREE.Fog(d.fog, night ? 40 : 160, night ? 420 : 900);
    sc.add(new THREE.HemisphereLight(night ? 0x5a6a9a : 0xfff4e0, night ? 0x10141c : 0x7a6a50, night ? 0.5 : 0.72));
    const sun = new THREE.DirectionalLight(d.theme === 'mount' ? 0xffc890 : night ? 0x8aa0d8 : 0xfff1d8, night ? 0.25 : 1.0);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    const c = sun.shadow.camera; c.left = -45; c.right = 45; c.top = 45; c.bottom = -45; c.near = 1; c.far = 260; sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
    sc.add(sun); sc.add(sun.target);
    DriftMap.mesh(tr, sc);
    // kouř: zásobník spritů
    const sm = document.createElement('canvas'); sm.width = sm.height = 64; const g = sm.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(sm), smoke = [];
    for (let i = 0; i < 320; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, fog: true })); s.visible = false; sc.add(s); smoke.push({ s, life: 0 }); }
    // stopy gum: kruhový zásobník čtyřúhelníků
    const MAX = 4000, pos = new Float32Array(MAX * 12), idx = new Uint16Array(MAX * 6);
    for (let q = 0; q < MAX; q++) { const a = q * 4; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], q * 6); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setIndex(new THREE.BufferAttribute(idx, 1));
    const skid = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x0a0a0a, transparent: true, opacity: night ? 0.75 : 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }));
    skid.frustumCulled = false; sc.add(skid);
    const cam = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.08, 2000); cam.rotation.order = 'YXZ'; sc.add(cam);
    return (this.scenes[mi] = { tr, sc, sun, smoke, skid: { mesh: skid, pos, n: 0, MAX }, cam, night });
  },

  // ---------------------------------------------------------------- start
  start(kind, mi, netSlots) {
    if (!this.sv) this.load();
    this.active = true; this.mode = 'drive'; this.kind = kind; this.mi = mi; this.paused = false; this.net = kind === 'net';
    for (const id of ['driftMenu', 'menu', 'race', 'lobby', 'driftPause']) $(id).style.display = 'none';
    $('driftHud').style.display = 'block';
    if (Confetti) Confetti.stop();
    if (this.cur && this.racers) for (const r of this.racers) { this.cur.sc.remove(r.parts.root); U.dispose(r.parts.root); if (r.tag) { this.cur.sc.remove(r.tag); U.dispose(r.tag); } }
    const S = this.cur = this.scene(mi), tr = S.tr;
    for (const p of S.smoke) { p.life = 0; p.s.visible = false; }
    S.skid.pos.fill(0); S.skid.n = 0; S.skid.mesh.geometry.attributes.position.needsUpdate = true;
    for (const o of tr.zoneObjs) o.flash = 0;
    // závodníci: já + ostatní hráči v MP
    const slots = netSlots || [Net.slot || 0], mySlot = this.net ? Net.slot : slots[0];
    this.racers = slots.slice().sort((a, b) => a - b).map((sl, k) => {
      const mine = sl === mySlot, look = mine ? this.look() : { paint: SLOT_PAINT[sl] || 0x888888, cosm: {}, ex: {}, smoke: 0 };
      const r = { slot: sl, mine, nick: mine ? Game.nick() : Net.nickOf(sl), col: SLOT_COL[sl] || '#fff', look, k, tot: 0, cb: 0, mu: 1, dr: 0, sk: [null, null], smA: [0, 0] };
      r.parts = Rally.makeCar(look); S.sc.add(r.parts.root);
      const gp = DriftMap.grid(tr, k);
      r.pose = { x: gp.x, z: gp.z, y: gp.y, h: gp.h, p: 0, r: 0, st: 0, v: 0, rpm: 900, w: 0 };
      if (mine) { r.car = new RallyCar(this.stats()); r.car.reset(gp.x, gp.z, gp.h, gp.y); r.hands = Hands.carRig(r.parts); }
      else { r.tag = this.makeTag(r.nick, r.col); S.sc.add(r.tag); }
      r.parts.spot.intensity = S.night ? 2.4 : 0; r.parts.headMat.emissive.setHex(S.night ? 0xfff2c0 : 0);
      return r;
    });
    this.me = this.racers.find(r => r.mine);
    if (kind === 'cup') this.makeRivals(tr);
    this.clock = -3.5; this.started = false; this.over = false; this.overT = 0; this.shown = false; this.lastCount = 99;
    this.limit = DRIFT_TIME[kind] || Infinity;
    this.sc = { tot: 0, combo: 0, mul: 1, grace: 0, on: false, side: 0, sideT: 0, offT: 0, flipT: 9, best: 0, prox: false, tandem: false, earned: 0, xp: 0, clips: 0, flips: 0, ang: 0, dT: 0, longest: 0 };
    this.pops = []; $('dhPop').innerHTML = ''; this.msgT = 0; this.sendT = 0; this.kickT = 0;
    this.goAt = null; this.readySet = new Set(); this.readyDL = performance.now() / 1000 + 15; this._waitMsg = false;
    this.lookYaw = this.lookPitch = 0;
    this.setCam(this.sv.cam || 'chase');
    const CC = kind === 'cup' && ModeProg.cur(this.sv, DRIFT_PROG);
    $('dhMap').textContent = tr.def.name + (kind === 'chal' ? ' · VÝZVA' : kind === 'net' ? ' · DRIFT BATTLE' : CC ? ` · ${CC.cup.n.toUpperCase()} ${CC.C.rd + 1}/${CC.cup.rounds.length}` : ' · VOLNÁ JÍZDA');
    this.mapCv = null;
    const st = this.me.car.s;
    this.msg(CC ? `${CC.cup.n} · kolo ${CC.C.rd + 1}: 2 minuty, nejvíc bodů vyhrává. Drift vedle soupeře = tandem ×1,5!` : kind === 'chal' ? `Výzva: 2 minuty, co nejvíc bodů. ${Ic('medal', '#f5c542')} ${this.fmtN(tr.def.goal[2])}` : kind === 'net' ? 'Drift battle: 3 minuty, nejvíc bodů vyhrává. Tandem s kámošem = ×1,5!' : 'Volná jízda – každá dokončená kombinace se připíše na účet', 4);
    if (!st.auto) this.msg('Manuál: řadíš sám', 2);
  },
  makeTag(nick, col) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
    g.fillStyle = 'rgba(10,8,16,.6)'; g.fillRect(0, 8, 256, 48); g.fillStyle = col; g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(nick).slice(0, 14), 128, 33);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthTest: false, transparent: true })); s.scale.set(3.2, 0.8, 1); s.renderOrder = 5; return s;
  },
  startNet(seed, slots, mode) {
    if (Game.playing) { location.reload(); return; }
    if (Drag.active) Drag.exit(); if (Rally.active) Rally.exit(); if (Air.active) Air.exit();
    this.load(); this.net = true;
    const mi = U.clamp(+(String(mode).split(':')[1]) || 0, 0, DRIFT_MAPS.length - 1);
    $('menu').style.display = 'none'; $('lobby').style.display = 'none';
    this.start('net', mi, slots);
    Net.send({ t: 'fcar', look: this.me.look });
    this.readySet.add(Net.slot); Net.send({ t: 'fready' });
    const pend = (this.pending || []).filter(d => Net.fresh(d)); this.pending = [];
    for (const d of pend) this.onNet(d);
  },
  setCam(m) {
    this.camMode = m; const cam = this.cur.cam, p = this.me.parts;
    if (m === 'cockpit' || m === 'bonnet') {
      p.root.add(cam);
      if (m === 'cockpit') cam.position.set(0.38, 1.2, -0.28); else cam.position.set(0, 1.32, 0.9);
      cam.rotation.set(m === 'cockpit' ? -0.07 : -0.06, Math.PI, 0);
    } else { this.cur.sc.add(cam); this._cp = null; }
    this.lookYaw = this.lookPitch = 0;
    if (this.me.hands) this.me.hands.rig.visible = m === 'cockpit';
    this.sv.cam = m; this.store();
    $('driftHud').classList.toggle('incar', m === 'cockpit');
  },

  // ---------------------------------------------------------------- jízda
  clutchKick() {
    const c = this.me.car; if (this.kickT > 0 || c.thr < 0.4 || c.gear < 1) return;
    this.kickT = 0.6; c.wR *= 1.32; c.rpm = Math.min(c.s.red, c.rpm * 1.25);
    Sfx.burst(0.08, 420, 0.25, 'lowpass');
  },
  resetToTrack() {
    const c = this.me.car, tr = this.cur.tr;
    let x = c.x, z = c.z, h = c.h, y = 0;
    if (!tr.lot) { const nr = DriftMap.nearest(tr, c.x, c.z), p = tr.pts[nr.i]; x = p.x; z = p.z; h = p.h; y = p.y; }
    else { x = tr.spawn.x; z = tr.spawn.z; h = tr.spawn.h; }
    c.reset(x, z, h, y); c.wz = null; this.lose('Návrat na trať');
  },
  frame(dt) {
    const rd = Game.renderer;
    if (this.mode === 'garage') {
      this.gIdle = (this.gIdle || 0) + dt;
      if (this.gIdle > 4 && !this._gDrag) this.gYaw += dt * 0.12;
      const cam = this.gCam; cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
      cam.position.set(Math.sin(this.gYaw) * Math.cos(this.gPitch) * this.gDist, 1 + Math.sin(this.gPitch) * this.gDist, Math.cos(this.gYaw) * Math.cos(this.gPitch) * this.gDist);
      if (cam.position.y > 6.8) cam.position.y = 6.8;   // pod strop dílny
      cam.lookAt(0, 0.75, 0);   // panely jsou na obou stranách → auto přesně uprostřed
      DriftDecor.update(dt, this.gDecor);
      rd.shadowMap.needsUpdate = true; rd.render(this.gScene, cam);
      return;
    }
    if (this.mode !== 'drive') return;
    const S = this.cur;
    if (!this.paused) {
      if (this.net) this.netClock(); else this.clock += dt;
      this.kickT -= dt;
      const cd = Math.ceil(-this.clock);
      if (!this.started && cd !== this.lastCount && cd <= 3 && cd >= 1) { this.lastCount = cd; Sfx.tone(620, 0.14, 0.18, 'square'); this.count(String(cd)); }
      if (!this.started && this.clock >= 0) { this.started = true; Sfx.tone(1100, 0.4, 0.22, 'square'); this.count('JEĎ!'); setTimeout(() => { $('dhCount').style.opacity = 0; }, 700); }
      this.drive(dt);
      for (const r of this.racers) if (r.ai) this.aiStep(r, dt, this.started && !this.over); else if (!r.mine) this.interp(r, dt);
      for (const r of this.racers) this.vis(r, dt);
      this.fx(dt);
      if (this.net) { this.sendT -= dt; if (this.sendT <= 0) { this.sendT = 1 / 20; Net.send(this.state()); } }
      this.checkEnd(dt);
    }
    this.camera(dt);
    this.hud(dt);
    const p = this.me.pose; U.snapSun(S.sun, p, this._sunDir || (this._sunDir = new THREE.Vector3(30, 70, 25)), 80);
    rd.shadowMap.needsUpdate = true;
    rd.render(S.sc, S.cam);
  },
  netClock() {
    const now = performance.now() / 1000;
    if (this.goAt === null) {
      this.clock = -3.5;
      if (Net.isHost && (Object.keys(Net.players).every(s => this.readySet.has(+s)) || now > this.readyDL)) { const at = now + 3.5; Net.send({ t: 'fgo', at }); this.goAt = at; }
      else if (!this._waitMsg) { this._waitMsg = true; this.msg('Čekám, až se trať načte všem hráčům…', 15); }
      return;
    }
    if (this._waitMsg) { this._waitMsg = false; this.msgT = 0.01; }
    this.clock = now - this.goAt;
  },
  drive(dt) {
    const me = this.me, c = me.car, tr = this.cur.tr, K = Game.keys, sv = this.sv;
    const go = this.started && !this.over;
    const KD = (a) => (Settings.kdown(K, a) ? 1 : 0);
    let inp = go ? Object.assign(Pad.mix(KD('forward'), KD('back'), KD('left') - KD('right')), { hb: Settings.down(K, 'handbrake') }) : { thr: Math.max(KD('forward'), Pad.thr()), brk: 0, steer: 0, hb: true };
    // pomoc s kontrou: volant se sám natáčí po směru jízdy (úhel smyku β)
    const sh = Math.sin(c.h), ch = Math.cos(c.h), vf = c.vx * sh + c.vz * ch, vl = c.vx * ch - c.vz * sh, v = Math.hypot(c.vx, c.vz);
    const beta = v > 1.5 ? Math.atan2(vl, Math.abs(vf)) : 0;
    if (go && sv.assist > 0 && v > 3 && vf > 0 && !inp.direct) {   // s volantem kontru točí hráč sám (force feedback ve smyku zlehčí)   // až od ~10° smyku, ať nebrání rozhození
      // ve smyku volant sám drží kontru; šipky pak jen přidávají (do zatáčky) nebo ubírají úhel
      const w = U.smooth(0.12, 0.35, Math.abs(beta)), k = (sv.assist === 2 ? 1 : 0.86) * w, lock = c.s.lock / (1 + v * v * c.s.lockFade), a = U.clamp(beta / lock, -1, 1) * k;
      inp.steer = U.clamp(inp.steer * (1 - 0.62 * w) + a, -1, 1);
      // a při přetáčení přes ~45° ubere plyn, ať se auto neotočí do hodin
      inp.thr *= 1 - U.smooth(0.75, 1.15, Math.abs(beta)) * (sv.assist === 2 ? 0.9 : 0.7);
    }
    if (!this.started) { c.vx = c.vz = 0; c.wF = c.wR = 0; c.r = 0; }
    c.step(dt, inp, tr);
    // samosvorný diferenciál / silná pomoc: tlumí přetáčení do hodin při velkém úhlu
    const stab = c.s.stab + (sv.assist === 2 ? 0.8 : sv.assist === 1 ? 0.35 : 0), lim = c.s.lock;   // hranice úhlu roste s rejdem (angle kit)
    if (stab > 0 && Math.abs(beta) > lim * 0.7 && Math.sign(c.r) === -Math.sign(beta)) c.r *= 1 - Math.min(0.5, dt * stab * 5 * U.smooth(lim * 0.7, lim * 1.45, Math.abs(beta)));
    this.collide(dt);
    if (this.net || this.kind === 'cup') this.carCollide();
    if (go) this.score(dt, beta * 57.2958, v);
    Object.assign(me.pose, { x: c.x, z: c.z, y: c.y, h: c.h, p: c.pitch, r: c.roll, st: c.steer, v: c.vf, rpm: c.rpm, w: c.wR, brk: c.brk, g: c.gear, thr: c.thr });
    // kouř ze zadních kol podle skluzu (i protáčení na místě)
    const wsp = Math.abs(c.wR * RC_R);
    me.smk = [2, 3].map(i => U.clamp(((c.slip[i] || 0) - 1.05) / 0.55, 0, 1) * U.clamp((v + wsp) / 7, 0, 1) * (c.surf[i] === 'asphalt' ? 1 : 0.4));
    if (!go && this.started) me.smk = [0, 0];
    const surf = c.surf[2];
    Sfx.engine({ rpm: c.rpm, throttle: c.thr, running: true, speed: c.speed, slip: Math.max(c.slipAmt, (me.smk[0] + me.smk[1]) * 0.3), wspin: c.wspin, lock: c.hb && c.speed > 3 ? 0.6 : 0, onRoad: surf === 'asphalt', inCar: true,
      dist: 0, lay: c.s.lay || 'i4', cyl: c.s.cyl || 4, ind: c.s.boost ? 1 : 0, boost: c.boost, exhaust: true });
    if (c.boost > 0.6 && c.thr < 0.1 && (this._lastThr || 0) > 0.6) Sfx.blowoff && Sfx.blowoff(c.boost);
    if (c.thr < 0.1 && (this._lastThr || 0) > 0.7 && c.rpm > c.s.red * 0.7 && Math.random() < 0.5) Sfx.backfire(false);
    this._lastThr = c.thr;
  },
  // náraz do mantinelu / kontejneru: odraz s rotací, rozbitá kombinace
  collide() {
    const c = this.me.car, tr = this.cur.tr, m = c.s.mass, I = m * 1.5, R = 0.92;
    let close = false, worst = 0;
    const hit = (cx, cz, nx, nz, pen) => {
      c.x += nx * pen; c.z += nz * pen;
      const px = (cx - nx * R) - c.x, pz = (cz - nz * R) - c.z, vpx = c.vx + c.r * pz, vpz = c.vz - c.r * px, vn = vpx * nx + vpz * nz;
      if (vn >= 0) return;
      const arm = pz * nx - px * nz, J = -(1 + 0.2) * vn / (1 / m + arm * arm / I);
      c.vx += J * nx / m; c.vz += J * nz / m; c.r += J * arm / I;
      const tx = -nz, tz = nx, vt = vpx * tx + vpz * tz; c.vx -= tx * vt * 0.12; c.vz -= tz * vt * 0.12;
      worst = Math.max(worst, -vn);
    };
    for (const lz of [1.45, 0, -1.45]) {
      const [cx, cz] = c.local2world(0, lz);
      if (tr.lot) {
        const B = tr.bounds;
        if (cx - R < B.x0) hit(cx, cz, 1, 0, B.x0 - (cx - R)); if (cx + R > B.x1) hit(cx, cz, -1, 0, cx + R - B.x1);
        if (cz - R < B.z0) hit(cx, cz, 0, 1, B.z0 - (cz - R)); if (cz + R > B.z1) hit(cx, cz, 0, -1, cz + R - B.z1);
        for (const b of tr.boxes) {
          const q = U.circleVs(cx, cz, R, b); if (q) hit(cx, cz, q.nx, q.nz, q.depth);
          if (lz < 0 && !close && U.circleVs(cx, cz, R + 1.4, b)) close = true;
        }
        if (lz < 0 && (cx - B.x0 < R + 1.4 || B.x1 - cx < R + 1.4 || cz - B.z0 < R + 1.4 || B.z1 - cz < R + 1.4)) close = true;
      } else {
        const nr = DriftMap.nearest(tr, cx, cz), ex = Math.abs(nr.d) + R - tr.wall;
        if (ex > 0) { const sg = -Math.sign(nr.d) || 1; hit(cx, cz, Math.cos(nr.h) * sg, -Math.sin(nr.h) * sg, ex); }
        if (lz < 0 && tr.wall - Math.abs(nr.d) - R < 1.4) close = true;
      }
    }
    this.sc.prox = close;
    if (worst > 1.2) {
      Sfx.crash ? Sfx.crash(Math.min(1, worst / 12)) : Sfx.bump(); this.shake = Math.min(1, worst / 10);
      if (worst > 2.2 && this.started && !this.over) this.lose('NÁRAZ – kombinace smazaná');
    }
  },
  // MP: náraz do auta jiného hráče (každý řeší jen svoje auto)
  carCollide() {
    const A = this.me.car, R = 0.92;
    for (const t of this.racers) {
      const NT = t.net || t.ai; if (t.mine || !NT) continue;
      const P = t.pose, B = { x: P.x, z: P.z, h: P.h }, vx = NT.vx || 0, vz = NT.vz || 0;
      if (Math.abs(A.x - B.x) > 6 || Math.abs(A.z - B.z) > 6) continue;
      for (const la of [1.45, 0, -1.45]) for (const lb of [1.45, 0, -1.45]) {
        const [ax, az] = A.local2world(0, la), [bx, bz] = RallyCar.prototype.local2world.call(B, 0, lb);
        const dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz), pen = 2 * R - d;
        if (pen <= 0 || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d, m = A.s.mass;
        A.x += nx * pen * 0.5; A.z += nz * pen * 0.5;
        const rax = ax - A.x, raz = az - A.z, vax = A.vx + A.r * raz, vaz = A.vz - A.r * rax, vn = (vax - vx) * nx + (vaz - vz) * nz;
        if (vn >= 0) continue;
        const arm = raz * nx - rax * nz, I = m * 1.5, J = -(1 + 0.25) * vn / (2 / m + arm * arm / I);
        A.vx += J * nx / m; A.vz += J * nz / m; A.r += J * arm / I;
        if (t.ai && -vn > 3) { t.ai.combo = 0; t.ai.mul = 1; t.ai.v *= 0.8; }
        if (-vn > 4 && this.started && !this.over) this.lose(t.ai ? 'Srážka se soupeřem' : 'Srážka s kámošem');
        else if (-vn > 1) Sfx.burst(0.07, 380, Math.min(0.3, -vn * 0.08), 'lowpass');
      }
    }
  },

  // ---------------------------------------------------------------- body
  score(dt, betaDeg, v) {
    const S = this.sc, c = this.me.car, tr = this.cur.tr, ang = Math.abs(betaDeg);
    S.ang = ang;
    const offN = c.surf.filter(s => s !== 'asphalt').length;
    S.offT = offN >= 2 ? S.offT + dt : 0;
    if (S.offT > 0.45 && S.combo > 0) { this.lose('MIMO TRAŤ'); return; }
    if (ang > 105 && v > 4 && S.combo > 0) { this.lose('HODINY! Otočil ses'); return; }
    const drifting = v > 6 && ang > 11 && ang < 105 && offN < 2 && c.gear !== -1;
    // tandem: kámoš ve smyku do 9 m
    S.tandem = false;
    if (drifting && this.racers.length > 1) for (const r of this.racers) if (!r.mine && (r.net || r.ai) && r.dr && Math.hypot(r.pose.x - c.x, r.pose.z - c.z) < 9) S.tandem = true;
    const sv = this.sv;
    if (drifting) { ModeProg.stat(sv, 'dist', v * dt); S.dT += dt; if (S.prox) ModeProg.stat(sv, 'wall', dt); if (S.tandem) ModeProg.stat(sv, 'tandem', dt); }
    if (drifting) {
      const side = Math.sign(betaDeg);
      // přehození: smyk na opačnou stranu do 1,2 s od předchozího
      if (S.side && side !== S.side && S.sideT > 0.5 && S.flipT < 1.2) { S.mul = Math.min(10, S.mul + 0.5); S.combo += 120; S.flips++; ModeProg.stat(sv, 'flips'); this.pop('PŘEHOZENÍ! +½×', 'flip'); }
      if (side !== S.side) S.sideT = 0;
      S.side = side; S.sideT += dt; S.flipT = 0;
      const rate = U.clamp(ang - 8, 0, 70) * v * 0.4 * (S.prox ? 1.45 : 1) * (S.tandem ? 1.5 : 1);
      S.combo += rate * dt;
      S.mul = Math.min(S.mul < 5 ? 5 : 10, S.mul + dt / 3.2 * (S.mul < 5 ? 1 : 0));
      S.grace = 1.6; S.on = true;
      // clip zóny
      const t = this.clock;
      for (const o of tr.zoneObjs) {
        const z = o.z, lz = z.type === 'in' ? 1.9 : -2.1, [px, pz] = c.local2world(0, lz);
        if (Math.hypot(px - z.x, pz - z.z) < z.r + 0.6 && (!z.last || t - z.last > 5)) {
          z.last = t; o.flash = 1; S.mul = Math.min(10, S.mul + 0.5); S.combo += 250; S.clips++; ModeProg.stat(sv, 'clips');
          this.pop(z.type === 'in' ? 'CLIP! předek +250' : 'CLIP! zadek +250', 'clip'); Sfx.tone(1320, 0.12, 0.18, 'square');
        }
      }
      if (S.prox && !this._proxShown) { this._proxShown = true; this.pop('BLÍZKO ZDI ×1,45', 'prox'); }
      if (!S.prox) this._proxShown = false;
      if (S.tandem && !this._tanShown) { this._tanShown = true; this.pop('TANDEM ×1,5', 'tan'); }
      if (!S.tandem) this._tanShown = false;
    } else {
      S.flipT += dt;
      if (S.on) { S.grace -= dt; if (S.grace <= 0) this.bank(); }
    }
  },
  bank() {
    const S = this.sc, pts = Math.round(S.combo * S.mul);
    if (pts > 30) {
      S.tot += pts; S.best = Math.max(S.best, pts);
      ModeProg.stat(this.sv, 'pts', pts); ModeProg.stat(this.sv, 'combo', pts, true); ModeProg.stat(this.sv, 'long', S.dT, true); S.longest = Math.max(S.longest, S.dT);
      const kc = Math.round(pts / 10), xp = Math.round(pts / 25);
      S.earned += kc; S.xp += xp;
      this.pop(`+${this.fmtN(pts)} · ${this.rankOf(pts)}`, pts >= 8000 ? 'big' : 'bank', 2.2);
      if (pts >= 3500) Sfx.coin();
    }
    S.combo = 0; S.mul = 1; S.on = false; S.side = 0; S.sideT = 0; S.dT = 0;
  },
  lose(why) {
    const S = this.sc;
    if (S.combo > 30) { this.pop(`${Ic('x')} ${why}`, 'lost', 2); Sfx.tone(170, 0.35, 0.25, 'square'); }
    S.combo = 0; S.mul = 1; S.on = false; S.side = 0; S.grace = 0; S.dT = 0;
  },
  pop(t, cls, dur) {
    const e = document.createElement('div'); e.className = 'dpop ' + (cls || ''); Ic.set(e, t); $('dhPop').prepend(e);
    while ($('dhPop').children.length > 5) $('dhPop').lastChild.remove();
    setTimeout(() => { e.style.opacity = 0; setTimeout(() => e.remove(), 400); }, (dur || 1.3) * 1000);
  },
  msg(t, dur, cls) { const e = $('dhMsg'); Ic.set(e, t); e.className = cls || ''; e.style.opacity = 1; this.msgT = dur || 2; },
  count(t) { const e = $('dhCount'); Ic.set(e, t); e.style.opacity = 1; },
  checkEnd(dt) {
    if (this.over || !this.started) return;
    if (this.clock >= this.limit) {
      this.over = true; if (this.sc.on) this.bank();
      this.msg('KONEC ČASU!', 3, 'good'); Sfx.tone(880, 0.5, 0.25, 'square');
      this.me.done = true; if (this.net) Net.send({ t: 'ffin', tot: Math.round(this.sc.tot) });
      for (const r of this.racers) if (r.ai) { this.aiBank(r, false); r.fin = Math.round(r.tot); }
      this.overT = 0;
    }
    // volná jízda: body se připisují rovnou
    if (this.kind === 'free' && (this.sc.earned || this.sc.xp)) this.payout(false);
  },
  // připsání peněz a XP do profilu
  payout(final) {
    const S = this.sc, sv = this.sv, kc = S.earned, xp = S.xp;
    if (kc || xp) {
      sv.money += kc; const ups = this.addXp(xp); sv.total = (sv.total || 0) + kc * 10;
      for (const [l, b] of ups) this.pop(`${Ic('navArrow')} LEVEL ${l}! +${this.fmtN(b)} Kč`, 'big', 3);
      S.paidKc = (S.paidKc || 0) + kc; S.paidXp = (S.paidXp || 0) + xp; S.earned = 0; S.xp = 0;
      this.store();
    }
  },
  results() {
    this.shown = true;
    const S = this.sc, sv = this.sv, d = DRIFT_MAPS[this.mi];
    if (document.exitPointerLock) document.exitPointerLock();
    Sfx.engine({ rpm: 0, throttle: 0, running: false, speed: 0, slip: 0, wspin: 0, lock: 0, onRoad: true, inCar: false, dist: 99, lay: 'i4', cyl: 4 });
    if (this.kind === 'chal') {
      const old = sv.best[d.id] || 0, pb = S.tot > old, md = this.medal(this.mi, S.tot), bonus = [0, 300, 900, 2000][md];
      if (pb) sv.best[d.id] = Math.round(S.tot);
      ModeProg.stat(sv, 'gold', DRIFT_MAPS.filter((m, i) => this.medal(i, sv.best[m.id] || 0) >= 3).length, true);
      if (S.tot >= 1) Account.score('drift', d.id, Math.round(S.tot), 'kombo ' + this.fmtN(S.best));
      S.earned += bonus; this.payout(true);
      Game.showResults({ win: md > 0 || pb, title: pb ? 'NOVÝ REKORD!' : md ? ['', 'BRONZ', 'STŘÍBRO', 'ZLATO'][md] + '!' : 'KONEC VÝZVY',
        text: `${d.name} · nejlepší kombinace ${this.fmtN(S.best)} · clipů ${S.clips} · přehození ${S.flips}${old && !pb ? ` · rekord ${this.fmtN(old)}` : ''}`,
        cols: ['Jezdec', 'Body', 'Medaile'], rows: [{ me: true, cells: [this.esc(Game.nick()), this.fmtN(S.tot), ['—', Ic('medal', '#d48a4e'), Ic('medal', '#c9d2dc'), Ic('medal', '#f5c542')][md]] }],
        reward: `${Ic('coins')} +${this.fmtN(S.paidKc || 0)} Kč${bonus ? ` (z toho ${bonus} za medaili)` : ''} · ${Ic('star')} +${this.fmtN(S.paidXp || 0)} XP`,
        buttons: [{ label: Ic('repeat') + ' Znovu', fn: () => this.start('chal', this.mi) }, { label: Ic('wrench') + ' Garáž', alt: true, fn: () => this.enter() }] });
    } else if (this.kind === 'cup') {
      const st = this.standings(), res = ModeProg.round(sv, DRIFT_PROG, { rows: st.map(r => ({ key: r.mine ? 'me' : r.rkey, sc: Math.round(this.totOf(r)) })) });
      const pos = st.findIndex(r => r.mine) + 1;
      S.earned += [0, 1200, 700, 400][pos] || 0;
      this.payout(true); this.store();
      Game.showResults({ win: res.win, title: res.title, text: `${d.name} · ${pos}. v kole · nejlepší kombinace ${this.fmtN(S.best)}<br>${res.text}`, cols: res.cols, rows: res.rows,
        reward: `${Ic('coins')} +${this.fmtN(S.paidKc || 0)} Kč${res.prize ? ` + prémie ${this.fmtN(res.prize)} Kč` : ''} · ${Ic('star')} +${this.fmtN(S.paidXp || 0)} XP`,
        buttons: res.done ? [{ label: Ic('wrench') + ' Garáž', fn: () => this.enter() }] : [{ label: '▶ Další kolo', fn: () => this.startCup() }, { label: Ic('wrench') + ' Garáž', alt: true, fn: () => this.enter() }] });
    } else if (this.kind === 'net') {
      const rows = this.standings(), pos = rows.findIndex(r => r.mine) + 1, win = pos === 1;
      if (win) S.earned += Math.round(S.earned * 0.5) + 500;
      this.payout(true); Account.mp(win);
      this._resCols = ['Jezdec', 'Body', 'Nejlepší kombo'];
      Game.showResults({ win, title: win ? 'VYHRÁL JSI DRIFT BATTLE!' : `${pos}. MÍSTO`, text: `${d.name} · 3 minuty`,
        cols: this._resCols, rows: this.resRows(rows), reward: `${Ic('coins')} +${this.fmtN(S.paidKc || 0)} Kč${win ? ' (vítězný bonus)' : ''} · ${Ic('star')} +${this.fmtN(S.paidXp || 0)} XP`,
        buttons: [{ label: Ic('wrench') + ' Do garáže', fn: () => { Net.endRace(); this.net = false; this.enter(); } }] });
    }
  },
  standings() { return this.racers.slice().sort((a, b) => this.totOf(b) - this.totOf(a)); },
  totOf(r) { return r.mine ? this.sc.tot : (r.fin !== undefined ? r.fin : r.tot || 0); },
  resRows(rows) { return rows.map(r => ({ me: r.mine, col: r.col, cells: [this.esc(r.nick) + (r.left ? ' (odpojen)' : ''), this.fmtN(this.totOf(r)) + (!r.mine && r.fin === undefined && !r.left ? ' …' : ''), r.mine ? this.fmtN(this.sc.best) : '—'] })); },

  // ---------------------------------------------------------------- šampionát: soupeři
  startCup() { const C = ModeProg.cur(this.sv, DRIFT_PROG); if (!C) return this.enter(); this.sv.map = C.round; this.store(); this.start('cup', C.round); },
  // trasa pro soupeře na placu: ležatá osmička kolem volného místa (body po 2 m jako trať)
  lotPath(cx, cz, A) {
    const raw = []; for (let i = 0; i < 240; i++) { const t = i / 240 * Math.PI * 2, d = 1 + Math.sin(t) ** 2; raw.push([cx + A * Math.cos(t) / d, cz + A * Math.sin(t) * Math.cos(t) / d * 1.25]); }
    const cum = [0]; for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = cum[raw.length], N = Math.round(L / 2), step = L / N, pts = []; let j = 0;
    for (let k = 0; k < N; k++) { const s = k * step; while (cum[j + 1] < s) j++; const a = raw[j], b = raw[(j + 1) % raw.length], f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); pts.push({ x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f, y: 0, s }); }
    for (let k = 0; k < N; k++) { const a = pts[(k - 1 + N) % N], b = pts[(k + 1) % N]; pts[k].h = Math.atan2(b.x - a.x, b.z - a.z); }
    for (let k = 0; k < N; k++) pts[k].k = U.wrapAngle(pts[(k + 1) % N].h - pts[(k - 1 + N) % N].h) / (2 * step);
    return { pts, N, step, len: L, w: 6 };
  },
  makeRivals(tr) {
    const C = ModeProg.cur(this.sv, DRIFT_PROG), cup = C.cup, riv = ModeProg.rivals(C.C.seed, cup.cnt, cup.tier), S = this.cur;
    const R = U.rng(C.C.seed + C.C.rd * 31), goal = tr.def.goal, n = riv.length;
    riv.forEach((rv, j) => {
      const cosm = {}; for (const [k] of DRIFT_LOOK) if (R() < 0.22 && COSM[k] && !cosm[COSM[k].slot]) cosm[COSM[k].slot] = k;
      const look = { paint: rv.paint, body: rv.body, cosm, ex: {}, smoke: Math.floor(R() * DRIFT_SMOKE.length) };
      const r = { slot: 10 + j, rkey: rv.key, mine: false, nick: rv.nick, col: rv.col, look, k: j + 1, tot: 0, cb: 0, mu: 1, dr: 0, sk: [null, null], smA: [0, 0], smk: [0, 0] };
      r.parts = Rally.makeCar(look); S.sc.add(r.parts.root);
      r.tag = this.makeTag(r.nick, r.col); S.sc.add(r.tag);
      r.parts.spot.intensity = S.night ? 2.4 : 0; r.parts.headMat.emissive.setHex(S.night ? 0xfff2c0 : 0);
      const k = U.clamp(rv.k + (R() - 0.5) * 0.12, 0, 1.15), path = tr.lot ? this.lotPath(DRIFT_LOT_AI[j % DRIFT_LOT_AI.length][0], DRIFT_LOT_AI[j % DRIFT_LOT_AI.length][1], 20 + R() * 8) : { pts: tr.pts, N: tr.N, step: tr.step, len: tr.len, w: tr.def.w };
      const s0 = tr.lot ? R() * path.len : (tr.pts[tr.spawn.i].s + (j + 1) / (n + 1) * tr.len) % tr.len;
      const ai = r.ai = { k, path, s: s0, v: 0, b: 0, lat: 0, t: R() * 10, ph: R() * 6, bA: (24 + 22 * k + R() * 6) / 57.3, aLat: 7.5 + 4 * k, vMax: (tr.lot ? 17 : 22) + 9 * k,
        combo: 0, mul: 1, grace: 0, on: false, banked: 0, mist: 0.2 * (1 - Math.min(1, k)), vx: 0, vz: 0 };
      // cílové skóre za kolo (podle medailí trati) → přepočet „surových“ bodů z kinematiky na body jako hráč
      const T = (goal[0] * 0.55 + (goal[2] * 1.05 - goal[0] * 0.55) * Math.pow(k, 1.15)) * (0.9 + R() * 0.2);
      const sim = Object.assign({}, ai, { sim: true }); for (let t = 0; t < DRIFT_TIME.cup; t += 0.05) this.aiCore(sim, 0.05, true);
      this.aiCore(sim, 0, false, true);
      ai.scale = T / Math.max(1, sim.banked * (1 - ai.mist * 0.5));
      this.racers.push(r); this.aiPose(r);
    });
  },
  aiPt(P, s) {
    const N = P.N, f0 = s / P.step, i = Math.floor(f0) % N, f = f0 - Math.floor(f0), a = P.pts[i], b = P.pts[(i + 1) % N];
    let ka = 0; for (let q = 1; q <= 7; q++) ka += P.pts[(i + q) % N].k; ka /= 7;
    return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, y: a.y + (b.y - a.y) * f, h: a.h + U.wrapAngle(b.h - a.h) * f, ka };
  },
  // kinematický soupeř: jede po trase, rychlost podle zakřivení, v zatáčce zadek ven (úhel β), body jako hráč (úhel × rychlost × násobič)
  aiCore(ai, dt, score, flush) {
    const P = ai.path;
    if (flush) { if (ai.combo > 0) ai.banked += ai.combo * ai.mul; ai.combo = 0; ai.mul = 1; ai.on = false; return 0; }
    const p = this.aiPt(P, ai.s), kk = Math.abs(p.ka);
    const vT = U.clamp(Math.sqrt(ai.aLat / Math.max(kk, 0.004)), 8, ai.vMax);
    ai.v += U.clamp(vT - ai.v, -9 * dt, 4.2 * dt); ai.t += dt;
    ai.s = (ai.s + ai.v * dt) % P.len;
    const w = U.smooth(0.008, 0.03, kk), bT = ai.v > 6 ? Math.sign(p.ka) * (ai.bA + 0.1 * Math.sin(ai.t * 0.9 + ai.ph)) * w : 0;
    ai.b += U.clamp(bT - ai.b, -2.4 * dt, 2.4 * dt);
    ai.lat += U.clamp(-Math.sign(p.ka) * w * P.w * 0.22 - ai.lat, -2 * dt, 2 * dt);
    if (!score) return 0;
    const ang = Math.abs(ai.b) * 57.3, dr = ang > 11 && ai.v > 6;
    if (dr) { ai.combo += U.clamp(ang - 8, 0, 70) * ai.v * 0.4 * dt; ai.mul = Math.min(5, ai.mul + dt / 3.2); ai.grace = 1.6; ai.on = true; }
    else if (ai.on) { ai.grace -= dt; if (ai.grace <= 0) this.aiBank({ ai }, !ai.sim); }
    return dr;
  },
  aiBank(r, canFail) {
    const ai = r.ai;
    if (ai.combo > 0 && !(canFail && Math.random() < ai.mist)) ai.banked += ai.combo * ai.mul;
    ai.combo = 0; ai.mul = 1; ai.on = false;
    if (r.parts) r.tot = ai.banked * ai.scale;
  },
  aiStep(r, dt, go) {
    const ai = r.ai;
    if (!this.started) { this.aiPose(r); return; }
    const dr = this.aiCore(ai, dt, go);
    r.dr = !!dr; r.tot = ai.banked * ai.scale; r.cb = ai.on ? Math.round(ai.combo * ai.mul * ai.scale) : 0;
    const a = U.clamp((Math.abs(ai.b) - 0.18) / 0.3, 0, 1) * U.clamp(ai.v / 8, 0, 1);
    r.smk = [a, a];
    this.aiPose(r);
  },
  aiPose(r) {
    const ai = r.ai, p = this.aiPt(ai.path, ai.s), ps = r.pose || (r.pose = {});
    const x = p.x + Math.cos(p.h) * ai.lat, z = p.z - Math.sin(p.h) * ai.lat;
    ai.vx = Math.sin(p.h) * ai.v; ai.vz = Math.cos(p.h) * ai.v;
    Object.assign(ps, { x, z, y: p.y, h: p.h + ai.b, p: 0, r: -ai.b * 0.05, st: U.clamp(-ai.b * 0.9, -0.6, 0.6), v: ai.v, w: ai.v / RC_R * (1 + Math.abs(ai.b)), brk: 0 });
  },

  // ---------------------------------------------------------------- vizuál
  interp(r, dt) {
    const n = r.net; if (!n || !r.sm) return;
    const s = r.sm.update(dt); if (s) { const ps = r.pose; ps.x = s.x; ps.z = s.z; ps.y = s.y; ps.h = s.h; ps.p = s.p; ps.r = s.r; }
    Object.assign(r.pose, { st: n.st, v: n.v, rpm: n.rpm, w: n.v / RC_R, brk: n.bk, g: n.g });
    r.smk = n.sm || [0, 0]; r.dr = n.dr; r.tot = n.tot || 0; r.cb = n.cb || 0; r.mu = n.mu || 1;
  },
  vis(r, dt) {
    const p = r.parts, ps = r.pose, c = r.car, sh = r.mine && this.shake ? this.shake * 0.05 : 0;
    p.root.position.set(ps.x + (Math.random() - 0.5) * sh, ps.y + (Math.random() - 0.5) * sh, ps.z);
    p.root.rotation.set(-(ps.p || 0), ps.h, ps.r || 0, 'YXZ');
    if (r.mine && this.shake) this.shake = Math.max(0, this.shake - dt * 3);
    p.wheels.forEach((w, i) => {
      if (w.pivot.parent !== p.root) return;
      w.spin.rotation.x += c ? (i < 2 ? c.wF : c.wR) * dt : (ps.w || 0) * dt;
      w.pivot.position.y = WHEEL_R + (c && c.wy ? c.wy[i] : 0);
      if (w.susp.visible) { w.susp.position.y = w.pivot.position.y; w.susp.scale.y = SPRING_TOP - w.pivot.position.y; }
    });
    p.steerPivots.forEach(pv => { pv.rotation.y = ps.st || 0; });
    p.wheelGrp.rotation.z = -(ps.st || 0) * 2.6 / Math.max(1, (c ? c.s.lock : 0.8) / 0.61);
    p.tailMat.emissive.setHex((c ? c.brk : ps.brk || 0) > 0.1 ? 0xff2010 : this.cur.night ? 0x601008 : 0x300804);
    if (r.tag) { r.tag.position.set(ps.x, ps.y + 2.6, ps.z); }
  },
  l2w(ps, lx, lz) { const sh = Math.sin(ps.h), ch = Math.cos(ps.h); return [ps.x + ch * lx + sh * lz, ps.z - sh * lx + ch * lz]; },
  // kouř a stopy gum
  fx(dt) {
    const S = this.cur, tr = S.tr, t = this.clock;
    for (const r of this.racers) {
      const ps = r.pose, smk = r.smk || [0, 0], col = this.smokeCol(r.look.smoke || 0, t + r.slot), sp = Math.hypot(ps.v || 0, 0);
      for (let k = 0; k < 2; k++) {
        const lx = k ? -0.78 : 0.78, [wx, wz] = this.l2w(ps, lx, -1.3), on = smk[k] > 0.12;
        // stopa
        const gy = r.car ? r.car.gh[k + 2] : DriftMap.height(tr, wx, wz), L = r.sk[k];
        if (on && L && Math.hypot(wx - L.x, wz - L.z) > 0.3) { this.skid(L.x, L.z, wx, wz, gy + 0.025, 0.24); r.sk[k] = { x: wx, z: wz }; }
        else if (on && !L) r.sk[k] = { x: wx, z: wz };
        else if (!on) r.sk[k] = null;
        // kouř
        r.smA[k] += dt * smk[k] * (28 + sp * 0.6);
        while (r.smA[k] >= 1) {
          r.smA[k] -= 1;
          const q = S.smoke.find(o => o.life <= 0); if (!q) break;
          q.life = 1; q.max = 2.2 + Math.random() * 1.6; q.s.visible = true;
          q.s.position.set(wx + (Math.random() - 0.5) * 0.4, gy + 0.35, wz + (Math.random() - 0.5) * 0.4);
          q.s.material.color.setHex(col); if (S.night) q.s.material.color.multiplyScalar(0.55);
          const vx = Math.sin(ps.h) * (ps.v || 0) * 0.12, vz = Math.cos(ps.h) * (ps.v || 0) * 0.12;
          q.vx = vx + (Math.random() - 0.5) * 1.6; q.vy = 0.5 + Math.random() * 0.8; q.vz = vz + (Math.random() - 0.5) * 1.6; q.size = 1.1 + Math.random() * 0.6; q.a = 0.38 + smk[k] * 0.3;
        }
      }
    }
    for (const q of S.smoke) {
      if (q.life <= 0) continue;
      q.life -= dt / q.max; q.vx *= 1 - dt * 0.9; q.vz *= 1 - dt * 0.9; q.vy *= 1 - dt * 0.4;
      q.s.position.x += q.vx * dt; q.s.position.y += q.vy * dt; q.s.position.z += q.vz * dt;
      const sc = q.size * (1 + (1 - q.life) * 5.5); q.s.scale.set(sc, sc, sc);
      q.s.material.opacity = Math.max(0, q.life) * q.a; if (q.life <= 0) q.s.visible = false;
    }
    for (const o of tr.zoneObjs) {
      o.flash = Math.max(0, o.flash - dt * 1.5);
      o.fill.material.opacity = 0.12 + o.flash * 0.5; o.ring.material.opacity = 0.7 + o.flash * 0.3;
      if (o.g.userData.lamp) o.g.userData.lamp.scale.setScalar(1 + o.flash * 1.5);
    }
  },
  skid(x1, z1, x2, z2, y, w) {
    const K = this.cur.skid, dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, px = dz / l * w / 2, pz = -dx / l * w / 2, o = (K.n % K.MAX) * 12;
    K.pos.set([x1 + px, y, z1 + pz, x1 - px, y, z1 - pz, x2 + px, y, z2 + pz, x2 - px, y, z2 - pz], o); K.n++;
    K.mesh.geometry.attributes.position.needsUpdate = true;
  },
  camera(dt) {
    const cam = this.cur.cam, ps = this.me.pose, c = this.me.car, v = Math.abs(ps.v || 0);
    cam.aspect = innerWidth / innerHeight;
    this.lookIdle = (this.lookIdle || 0) + dt;
    if (this.camMode === 'chase' || this.camMode === 'far') {
      // kamera jde za směrem jízdy (ne za čumákem) → smyk je vidět z boku
      const vh = c && c.speed > 3 ? Math.atan2(c.vx, c.vz) : ps.h;
      const want = ps.h + U.wrapAngle(vh - ps.h) * 0.62;
      this._cy = this._cy === undefined ? want : this._cy + U.wrapAngle(want - this._cy) * Math.min(1, dt * 4.5);
      const lb = Settings.lookBack(Game.keys); if (lb !== this._lb) { this._lb = lb; this._cp = null; }   // drž C = pohled dozadu
      const yaw = this._cy + (this.lookYaw || 0) + (lb ? Math.PI : 0), far = this.camMode === 'far', dist = far ? 8.6 : 5.9, up = far ? 3.4 : 2.2;
      const f = [Math.sin(yaw), Math.cos(yaw)];
      const want3 = new THREE.Vector3(ps.x - f[0] * dist, ps.y + up + Math.max(0, -(this.lookPitch || 0)) * 4, ps.z - f[1] * dist);
      if (!this._cp) this._cp = want3.clone(); else this._cp.lerp(want3, Math.min(1, dt * 9));
      const gy = DriftMap.height(this.cur.tr, this._cp.x, this._cp.z) + 0.6; if (this._cp.y < gy) this._cp.y = gy;
      cam.position.copy(this._cp);
      const s = (this.shake || 0) * 0.15; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s;
      cam.lookAt(ps.x + f[0] * 3, ps.y + 0.9 + (this.lookPitch || 0) * 3, ps.z + f[1] * 3);
      cam.fov = Settings.s.fov - 4 + Math.min(16, v * 0.28);
    } else {
      cam.fov = Settings.s.fov + Math.min(10, v * 0.15);
      const lb = Settings.lookBack(Game.keys);
      cam.rotation.set((this.camMode === 'cockpit' ? -0.07 : -0.06) + (lb ? 0 : this.lookPitch || 0), Math.PI + (this.lookYaw || 0) + (lb ? Math.PI : 0), 0);
      if (this.camMode === 'cockpit' && this.me.hands) Hands.updateCar(this.me.hands, { parts: this.me.parts, shiftAnim: 0, handbrake: c && c.hb, speed: v, radioAnim: 0 }, true, dt);
    }
    cam.updateProjectionMatrix();
  },

  // ---------------------------------------------------------------- HUD
  hud(dt) {
    if (this.msgT > 0) { this.msgT -= dt; if (this.msgT <= 0) $('dhMsg').style.opacity = 0; }
    const S = this.sc, c = this.me.car;
    // čas
    const tl = this.limit === Infinity ? null : Math.max(0, this.limit - Math.max(0, this.clock));
    const tt = tl === null ? '∞' : `${Math.floor(tl / 60)}:${String(Math.floor(tl % 60)).padStart(2, '0')}`, te = $('dhTime');
    if (te._t !== tt) { te._t = tt; te.textContent = tt; te.className = tl !== null && tl < 15 ? 'low' : ''; }
    const tot = `${this.fmtN(S.tot)}`, to = $('dhTotal'); if (to._t !== tot) { to._t = tot; to.innerHTML = `<span>BODY</span>${tot}${this.kind === 'chal' ? `<i>${Ic('medal', '#f5c542')} ${this.fmtN(DRIFT_MAPS[this.mi].goal[2])} · rekord ${this.fmtN(this.sv.best[DRIFT_MAPS[this.mi].id] || 0)}</i>` : this.kind === 'free' ? `<i>${Ic('coins')} ${this.fmtN(this.sv.money)} Kč · lvl ${this.sv.lvl}</i>` : this.kind === 'cup' ? `<i>${Ic('trophy')} ${this.standings().findIndex(r => r.mine) + 1}. z ${this.racers.length}</i>` : ''}`; }
    // kombinace
    const cb = $('dhCombo'), live = S.on || S.combo > 0;
    cb.style.opacity = live ? 1 : 0;
    if (live) {
      const pts = Math.round(S.combo * S.mul);
      $('dhPts').textContent = this.fmtN(pts); $('dhMul').textContent = '×' + S.mul.toFixed(1);
      $('dhLabel').textContent = this.rankOf(pts);
      $('dhAngI').style.width = U.clamp(S.ang / 70, 0, 1) * 100 + '%';
      $('dhGraceI').style.width = (S.grace >= 1.6 ? 100 : U.clamp(S.grace / 1.6, 0, 1) * 100) + '%';
      cb.className = pts >= 8000 ? 'hot' : pts >= 3500 ? 'warm' : '';
    }
    $('dhAngN').textContent = Math.round(S.ang) + '°';
    // přístroje
    this.dashT = (this.dashT || 0) - dt;
    if (this.dashT <= 0 && c) {
      this.dashT = 1 / 30;
      const spd = Math.abs(c.vf) * 3.6;
      if (this.camMode === 'cockpit') this.drawCockpit(this.me.parts, c, spd);
      else this.drawDash(c, spd);
    }
    // minimapa + tabulka
    this._mT = (this._mT || 0) - dt;
    if (this._mT <= 0) {
      this._mT = 0.1;
      const mc = $('dhMini'); this.drawMini(mc, this.mi, 0.85, this.racers.map(r => ({ x: r.pose.x, z: r.pose.z, col: r.col, me: r.mine })));
      if (this.racers.length > 1) {
        const h = this.standings().map((r, i) => `<div style="color:${r.col}">${i + 1}. ${this.esc(r.nick)} <b>${this.fmtN(this.totOf(r))}</b>${!r.mine && r.cb > 0 ? ` <i>+${this.fmtN(r.cb)}</i>` : ''}</div>`).join('');
        const b = $('dhBoard'); if (b._h !== h) { b._h = h; b.innerHTML = h; }
      } else $('dhBoard').innerHTML = '';
      const K = (x) => Settings.keyName(Settings.key(x));
      const kh = `<b>${K('forward')}/${K('back')}</b> plyn/brzda · <b>${K('left')}/${K('right')}</b> řízení · <b>${K('handbrake')}</b> ručka · <b>${K('interact')}</b> spojka · ${c && !c.s.auto ? `<b>${K('shiftUp')}/${K('shiftDown')}</b> řazení · ` : ''}<b>${K('camera')}</b> kamera · <b>X</b> na trať · <b>Esc</b> pauza`;
      const ke = $('dhKeys'); if (ke._h !== kh) { ke._h = kh; ke.innerHTML = kh; }
    }
    if (this.over && !this.shown) { this.overT += dt; if (this.overT > (this.net ? 1.5 : 2.2) && (!this.net || this.racers.every(r => r.mine || r.fin !== undefined || r.left) || this.overT > 10)) this.results(); }
    else if (this.shown && this.net && $('race').style.display === 'flex') { this._rT = (this._rT || 0) - dt; if (this._rT <= 0) { this._rT = 0.5; Game.resTable({ cols: this._resCols, rows: this.resRows(this.standings()) }); } }
  },
  // otáčkoměr a tachometr vpravo dole (neonový)
  drawDash(c, spd) {
    const cv = $('dhDash'), g = cv.getContext('2d'), W = cv.width, H = cv.height, red = c.s.red, rmax = Math.ceil(red / 1000) + 1;
    g.clearRect(0, 0, W, H);
    const cx = 150, cy = 150, R = 120, a0 = Math.PI * 0.8, a1 = Math.PI * 2.2, fr = U.clamp(c.rpm / (rmax * 1000), 0, 1), rf = red / (rmax * 1000);
    g.lineCap = 'round'; g.lineWidth = 16;
    g.strokeStyle = 'rgba(20,14,30,.75)'; g.beginPath(); g.arc(cx, cy, R, a0, a1); g.stroke();
    g.strokeStyle = 'rgba(255,60,60,.45)'; g.beginPath(); g.arc(cx, cy, R, a0 + (a1 - a0) * rf, a1); g.stroke();
    const grd = g.createLinearGradient(0, 0, W, 0); grd.addColorStop(0, '#7a3aff'); grd.addColorStop(0.7, '#ff3ad8'); grd.addColorStop(1, '#ff5a3a');
    g.strokeStyle = c.limiter ? '#ff4a3a' : grd; g.beginPath(); g.arc(cx, cy, R, a0, a0 + (a1 - a0) * fr); g.stroke();
    g.fillStyle = '#e8dcff'; g.font = 'bold 15px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k <= rmax; k++) { const a = a0 + (a1 - a0) * k / rmax; g.fillText(String(k), cx + Math.cos(a) * (R - 26), cy + Math.sin(a) * (R - 26)); }
    g.font = 'bold 64px Arial'; g.fillStyle = '#fff'; g.fillText(String(Math.round(spd)), cx, cy - 6);
    g.font = 'bold 15px Arial'; g.fillStyle = '#b8a8d8'; g.fillText('km/h', cx, cy + 30);
    g.font = 'bold 34px Arial'; g.fillStyle = c.limiter ? '#ff5a4a' : '#ffcf3a'; g.fillText(c.gear === -1 ? 'R' : c.gear === 0 ? 'N' : String(c.gear), cx, cy + 72);
    if (c.s.boost) { g.fillStyle = 'rgba(20,14,30,.75)'; g.fillRect(cx - 50, cy + 98, 100, 9); g.fillStyle = '#5fd3ff'; g.fillRect(cx - 49, cy + 99, 98 * U.clamp(c.boost, 0, 1), 7); }
  },
  drawCockpit(parts, c, spd) {
    const cv = parts.dashCanvas; if (!cv) return;
    const g = cv.getContext('2d'), W = cv.width, H = cv.height, rmax = Math.ceil(c.s.red / 1000) + 1;
    g.fillStyle = '#0c0a10'; g.fillRect(0, 0, W, H);
    Rally.dial(g, 190, 200, 175, spd, 240, 20, { minor: 10, labelEvery: 2, label: 'km/h', center: String(Math.round(spd)), centerSize: 0.24, needle: '#ff3ad8' });
    Rally.dial(g, 834, 200, 175, c.rpm / 1000, rmax, 1, { redFrom: c.s.red / 1000, label: 'x1000 ot/min', needle: '#ff3ad8' });
    for (let i = 0; i < 10; i++) { const on = c.rpm / c.s.red > 0.6 + i * 0.04; g.fillStyle = on ? (i > 7 ? '#ff3a2a' : i > 4 ? '#ffcf3a' : '#5adf6a') : '#2a2420'; g.beginPath(); g.arc(413 + i * 22, 36, 8, 0, 7); g.fill(); }
    g.fillStyle = c.limiter ? '#ff4a3a' : '#c07aff'; g.font = 'bold 120px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(c.gear === -1 ? 'R' : c.gear === 0 ? 'N' : String(c.gear), 512, 140);
    g.fillStyle = '#d8ccf0'; g.font = 'bold 26px Arial'; g.fillText(`ÚHEL ${Math.round(this.sc.ang)}°`, 512, 240);
    g.fillText(this.fmtN(this.sc.tot) + ' b.', 512, 290);
    parts.dashTex.needsUpdate = true;
  },

  // ---------------------------------------------------------------- síť
  state() {
    const c = this.me.car, S = this.sc;
    return { t: 'fs', x: +c.x.toFixed(2), z: +c.z.toFixed(2), y: +c.y.toFixed(2), h: +c.h.toFixed(3), p: +c.pitch.toFixed(3), r: +c.roll.toFixed(3), st: +c.steer.toFixed(3),
      v: +c.vf.toFixed(2), vx: +c.vx.toFixed(2), vz: +c.vz.toFixed(2), rpm: Math.round(c.rpm), g: c.gear, bk: +c.brk.toFixed(2),
      sm: (this.me.smk || [0, 0]).map(v => +v.toFixed(2)), dr: S.on && S.grace >= 1.6 ? 1 : 0, tot: Math.round(S.tot), cb: Math.round(S.combo * S.mul), mu: +S.mul.toFixed(1) };
  },
  onNet(d) {
    if (!this.active || this.mode !== 'drive' || !this.net || !this.racers) { (this.pending = this.pending || []).push(d); return; }
    if (d.t === 'fready') { this.readySet.add(d.from); return; }
    if (d.t === 'fgo') { if (this.goAt === null && typeof d.at === 'number') this.goAt = d.at + (Net.hostOff !== undefined ? Net.hostOff : performance.now() / 1000 - d.ts); return; }
    const r = this.racers.find(q => !q.mine && q.slot === d.from); if (!r) return;
    if (d.t === 'fs') {
      if (!r.sm) r.sm = new U.NetSmooth(['x', 'y', 'z', 'h', 'p', 'r'], ['h', 'p', 'r']);
      if (!r.sm.push(d)) return;
      r.net = d;
    } else if (d.t === 'fcar' && d.look) {
      const lk = { body: d.look.body, skin: d.look.skin, paint: +d.look.paint || 0x888888, cosm: d.look.cosm || {}, ex: {}, smoke: U.clamp(d.look.smoke | 0, 0, DRIFT_SMOKE.length - 1) };
      this.cur.sc.remove(r.parts.root); U.dispose(r.parts.root); r.look = lk; r.parts = Rally.makeCar(lk); this.cur.sc.add(r.parts.root);
      r.parts.spot.intensity = this.cur.night ? 2.4 : 0; r.parts.headMat.emissive.setHex(this.cur.night ? 0xfff2c0 : 0);
    } else if (d.t === 'ffin') { r.fin = d.tot | 0; r.done = true; }
  },
  netLeft(slot) {
    for (const r of this.racers || []) if (!r.mine && (slot < 0 || r.slot === slot)) { r.left = true; r.fin = r.fin !== undefined ? r.fin : r.tot || 0; r.parts.root.visible = false; if (r.tag) r.tag.visible = false; this.msg(`${this.esc(r.nick)} se odpojil`, 2.5, 'bad'); }
  },
};
