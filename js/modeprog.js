// modeprog.js – společný „kariérní“ systém pro závodní režimy (drift, rally, drag, letadla):
// výzvy po 3 stupních, šampionáty (na body ze 3 kol nebo vyřazovací pavouk), stálí soupeři se jménem, autem a barvou,
// poháry na polici v garáži. Stav se ukládá do profilu režimu (sv.prog), takže se synchronizuje s účtem spolu s ním.
// D = definice režimu: { id, cur: 'Kč', chall: [{id, n, g:[3 cíle], r:[3 odměny]}], cups: [{n, d, lvl, prize, rounds:[…], kind:'pts'|'ko', n?}] }
const MP_PTS = [10, 7, 5, 4, 3, 2, 1, 0];
const MP_FIRST = ['Pepa', 'Míra', 'Vláďa', 'Honza', 'Zdeněk', 'Láďa', 'Kuba', 'Ota', 'Franta', 'Radek', 'Tonda', 'Petr', 'Jarda', 'Mirek', 'Dáša', 'Jitka', 'Bára', 'Ivana', 'Lucka', 'Šárka', 'Karel', 'Vojta', 'Ondra', 'Matěj'];
const MP_LAST = ['Turbo', 'Smyk', 'Plyn', 'Brzda', 'Šotolina', 'Výfuk', 'Klopenka', 'Ručka', 'Kouř', 'Pneu', 'Píst', 'Blesk', 'Vrtule', 'Raketa', 'Rychlík', 'Pedál', 'Spojka', 'Kardan', 'Nitro', 'Vačka'];
const MP_COLS = ['#ffb070', '#7ad8ff', '#a8ff7a', '#ff8ab0', '#d0a0ff', '#f5d04a', '#ffc0a0', '#8affd8', '#e8e8e8', '#ff7a6a'];
const MP_PAINTS = [0xd81e1e, 0x1e5ad8, 0x18a048, 0xf0c020, 0xf07818, 0x8a2ad0, 0x10b8c8, 0xf0f0ea, 0x26282c, 0xe0407a, 0x6a8a20, 0xa0a4ac];
const MP_BODIES = ['kara', 'kombi', 'taxi', 'pickup', 'rally', 'sherif', 'muscle', 'offroad', 'hotrod', 'dodavka'];

const ModeProg = {
  P(sv) { if (!sv.prog || typeof sv.prog !== 'object') sv.prog = {}; const p = sv.prog; for (const k of ['st', 'ch', 'cups']) if (!p[k] || typeof p[k] !== 'object') p[k] = {}; if (p.cup === undefined) p.cup = null; return p; },
  stat(sv, k, n, best) { const st = this.P(sv).st; n = n === undefined ? 1 : n; st[k] = best ? Math.max(st[k] || 0, n) : (st[k] || 0) + n; },
  chState(sv, ch) { const p = this.P(sv), v = p.st[ch.id] || 0, t = p.ch[ch.id] || 0; return { v, t, goal: ch.g[Math.min(t, ch.g.length - 1)], done: t >= ch.g.length, ready: t < ch.g.length && v >= ch.g[t] }; },
  ready(sv, D) { return D.chall.filter(ch => this.chState(sv, ch).ready).length; },
  fmt(n) { return Math.round(n).toLocaleString('cs-CZ'); },
  // hodnocení auta 100–999 (jako v driftu a derby): pozice namontovaného dílu v kategorii podle levelu a ceny, váhy W, volitelně val(cat, item) → 0…1
  rating(cats, eq, W, val, own) {
    let a = 0, w = 0, nP = 0, nO = 0;
    for (const c of cats) {
      const k = W[c.id] === undefined ? 1 : W[c.id], it = c.items[eq[c.id]] || c.items[0];
      nP += c.items.length; nO += own && own[c.id] ? own[c.id].length : 0;
      if (!k) continue;
      let f = val ? val(c, it) : undefined;
      if (f === undefined) { const ord = c.items.slice().sort((x, y) => (x.lvl || 0) - (y.lvl || 0) || (x.price || 0) - (y.price || 0)), pos = Math.max(0, ord.indexOf(it)); f = ord.length > 1 ? pos / (ord.length - 1) : 1; }
      a += k * U.clamp(f, 0, 1); w += k;
    }
    const v = Math.round(100 + 899 * a / Math.max(1e-6, w));
    return { v, cls: v >= 900 ? 'S+' : v >= 750 ? 'S' : v >= 600 ? 'A' : v >= 450 ? 'B' : v >= 300 ? 'C' : 'D', nP, nO };
  },
  // dlaždice s hodnocením; nu = { lvl, n } nejbližší odemčený díl
  rateHtml(rt, nu) {
    const bar = `<span class="gBar"><i style="width:${(rt.v - 100) / 8.99}%"></i></span>`;
    return `<div class="dmRate"><span class="dmCls c${rt.cls.replace('+', 'p')}">${rt.cls}</span><div><b>Hodnocení auta ${rt.v}</b> <span>/ 999</span>${bar}<span>díly ${rt.nO} / ${rt.nP}${nu ? ` · ${Ic('unlock')} lvl ${nu.lvl}: ${String(nu.n).replace(/[<>&]/g, '')}${nu.more ? ` a ${nu.more} další` : ''}` : ' · všechno odemčeno'}</span></div></div>`;
  },
  // nejbližší díly, které se odemknou dalším levelem
  nextUnlock(cats, lvl) {
    let lv = Infinity, list = [];
    for (const c of cats) for (const it of c.items) if ((it.lvl || 0) > lvl) { if (it.lvl < lv) { lv = it.lvl; list = [it.n]; } else if (it.lvl === lv) list.push(it.n); }
    return list.length ? { lvl: lv, n: list[0], more: list.length - 1 } : null;
  },
  esc(t) { return String(t).replace(/[<>&"]/g, ''); },
  // stálí soupeři šampionátu: ze seedu (stejní ve všech kolech), k = síla 0–1
  rivals(seed, n, tier, opts) {
    const R = U.rng(seed + 991), used = new Set(), out = [];
    for (let i = 0; i < n; i++) {
      let nm; do { nm = MP_FIRST[Math.floor(R() * MP_FIRST.length)] + ' ' + MP_LAST[Math.floor(R() * MP_LAST.length)]; } while (used.has(nm)); used.add(nm);
      const bodies = (opts && opts.bodies) || MP_BODIES;
      out.push({ key: 'r' + i, nick: nm, col: MP_COLS[i % MP_COLS.length], paint: MP_PAINTS[Math.floor(R() * MP_PAINTS.length)], body: bodies[Math.floor(R() * bodies.length)],
        k: U.clamp(tier + (R() - 0.5) * 0.22 + (i === 0 ? 0.06 : 0), 0, 1.1), rnd: R() });
    }
    return out;
  },
  cupOpen(sv, D, i) { const c = D.cups[i], p = this.P(sv); return (sv.lvl || 1) >= c.lvl && (i === 0 || !!p.cups[i - 1]); },
  startCup(sv, D, i) { const p = this.P(sv); if (p.cup || !this.cupOpen(sv, D, i)) return false; p.cup = { i, rd: 0, seed: Math.floor(Math.random() * 1e6), pts: {}, last: {} }; return true; },
  cur(sv, D) { const p = this.P(sv); return p.cup ? { C: p.cup, cup: D.cups[p.cup.i], round: D.cups[p.cup.i].rounds[p.cup.rd] } : null; },
  // výsledek kola: rows = pořadí v kole [{key:'me'|'r0'…, nick, col, extra?}], pro 'ko' stačí {won}
  // vrací { done, place, prize, title, text, cols, rows } pro Game.showResults
  round(sv, D, res) {
    const p = this.P(sv), C = p.cup; if (!C) return null;
    const cup = D.cups[C.i], riv = this.rivals(C.seed, cup.cnt || 5, cup.tier);
    const nick = (k) => k === 'me' ? Game.nick() : (riv.find(r => r.key === k) || {}).nick || k, colOf = (k) => k === 'me' ? '#ffd27a' : (riv.find(r => r.key === k) || {}).col;
    let out;
    if (cup.kind === 'ko') {
      const R = cup.rounds.length, rdName = ['Čtvrtfinále', 'Semifinále', 'Finále'].slice(-R);
      C.last = { won: !!res.won, rd: C.rd }; C.rd++;
      const done = !res.won || C.rd >= R, place = res.won && C.rd >= R ? 1 : !res.won ? (C.rd >= R ? 2 : C.rd === R - 1 ? 3 : 0) : 0;
      out = { done, place, title: res.won ? (done ? `${cup.n.toUpperCase()}: VÍTĚZ!` : `${rdName[C.rd - 1]} vyhráno!`) : `${cup.n}: konec ${rdName[C.rd - 1] === 'Semifinále' ? 'v' : 've'} ${rdName[C.rd - 1].toLowerCase()}`,
        text: res.won ? (done ? 'Vyhrál jsi celý pavouk.' : `Postupuješ: ${rdName[C.rd]} proti ${this.esc(riv[C.rd].nick)}`) : place ? `Bereš pohár za ${place}. místo.` : 'Vypadl jsi hned na začátku – na pohár to nestačilo.',
        cols: ['Kolo', 'Soupeř', 'Výsledek'], rows: cup.rounds.map((q, i) => ({ me: i === C.rd - 1, cells: [rdName[i], this.esc(riv[i].nick), i < C.rd - 1 || (i === C.rd - 1 && res.won) ? Ic('check') + ' výhra' : i === C.rd - 1 ? Ic('x') + ' prohra' : '—'] })) };
    } else {
      C.last = {}; const sc = {}, hasSc = res.rows.some(r => r.sc !== undefined);
      res.rows.forEach((r, i) => { const pts = (MP_PTS[i] || 0) + (r.bonus || 0); C.pts[r.key] = (C.pts[r.key] || 0) + pts; C.last[r.key] = pts; sc[r.key] = r.sc; });
      C.rd++;
      const keys = ['me'].concat(riv.map(r => r.key)), tab = keys.sort((a, b) => (C.pts[b] || 0) - (C.pts[a] || 0)), cpos = tab.indexOf('me') + 1, R = cup.rounds.length, done = C.rd >= R;
      out = { done, place: done ? cpos : 0, title: done ? (cpos === 1 ? `${cup.n.toUpperCase()}: ŠAMPION!` : `${cup.n}: ${cpos}. místo`) : `Kolo ${C.rd}/${R}: ${res.rows.findIndex(r => r.key === 'me') + 1}. místo`,
        text: done ? (cpos <= 3 ? `Pohár za ${cpos}. místo míří na poličku v garáži.` : 'Na stupně vítězů to tentokrát nestačilo. Vylepši auto a zkus to znovu.') : `${cup.n} · po ${C.rd}. kole jsi ${cpos}. z ${tab.length}`,
        cols: hasSc ? ['Jezdec', D.scName || 'Výsledek', 'Body', 'Celkem'] : ['Jezdec', 'Toto kolo', 'Body poháru'],
        rows: tab.map(k => ({ me: k === 'me', col: colOf(k), cells: [this.esc(nick(k))].concat(hasSc ? [sc[k] === undefined ? '—' : D.fmtSc ? D.fmtSc(sc[k]) : this.fmt(sc[k])] : [], ['+' + (C.last[k] || 0), String(C.pts[k] || 0)]) })) };
    }
    if (out.done) {
      const was = p.cups[C.i]; out.prize = out.place >= 1 && out.place <= 3 ? Math.round(cup.prize * [1, 0.5, 0.25][out.place - 1]) : 0;
      if (out.place >= 1 && out.place <= 3 && (!was || out.place < was)) p.cups[C.i] = out.place;
      if (out.place === 1) this.stat(sv, 'cups');
      if (out.prize) { sv.money = (sv.money || 0) + out.prize; out.text += ` · prémie ${this.fmt(out.prize)} ${D.cur}`; }
      p.cup = null;
    }
    out.win = out.done ? out.place === 1 : res.won || (res.rows && res.rows[0].key === 'me');
    return out;
  },
  // pravý panel garáže: záložky [volné] [šampionát] [výzvy]; free = HTML původního obsahu, A = název data atributu režimu
  tabs(sv, D, free, A, freeLabel) {
    const p = this.P(sv), t = p.rtab || 'free', rdy = this.ready(sv, D), at = (s) => `data-${A}="${s}"`;
    let h = `<div class="mpTabs">${[['free', Ic('flag') + ' ' + (freeLabel || 'Závod')], ['cup', Ic('trophy') + ' Šampionát' + (p.cup ? ' <b class="dmNew">●</b>' : '')], ['ch', Ic('star') + ' Výzvy' + (rdy ? ` <b class="dmNew">${rdy}</b>` : '')]].map(([id, n]) => `<button class="gTab${t === id ? ' on' : ''}" ${at('mptab:' + id)}>${n}</button>`).join('')}</div>`;
    return h + (t === 'free' ? free : this.panel(sv, D, t, A));
  },
  // obsah záložky 'cup' (šampionát) nebo 'ch' (výzvy) – režimy s vlastními záložkami ho vkládají samy
  panel(sv, D, t, A) {
    const p = this.P(sv), at = (s) => `data-${A}="${s}"`; let h = '';
    if (t === 'cup') {
      const C = p.cup;
      if (C) {
        const cup = D.cups[C.i], riv = this.rivals(C.seed, cup.cnt || 5, cup.tier), R = cup.rounds.length;
        h += `<div class="xCup on"><div class="xCupH"><b>${Ic('trophy')} ${cup.n}</b><span>kolo ${C.rd + 1} z ${R} · ${this.esc(D.roundName(cup.rounds[C.rd], C.rd, cup))}</span></div>` +
          `<div class="xCupR">${cup.rounds.map((q, i) => `<i class="${i < C.rd ? 'done' : i === C.rd ? 'now' : ''}">${this.esc(D.roundShort(q, i, cup))}</i>`).join('')}</div>`;
        if (cup.kind === 'ko') h += `<div class="amHint">Vyřazovací pavouk: prohraješ a končíš. Další soupeř: <b style="color:${riv[C.rd].col}">${this.esc(riv[C.rd].nick)}</b>${D.rivalInfo ? ' · ' + D.rivalInfo(riv[C.rd], cup, C.rd) : ''}</div>`;
        else {
          const tab = ['me'].concat(riv.map(r => r.key)).sort((a, b) => (C.pts[b] || 0) - (C.pts[a] || 0));
          h += `<table class="xCupT">${tab.map((k, i) => { const r = riv.find(q => q.key === k); return `<tr class="${k === 'me' ? 'me' : ''}"><td>${i + 1}.</td><td style="color:${k === 'me' ? '' : r.col}">${this.esc(k === 'me' ? Game.nick() : r.nick)}</td><td>${C.pts[k] || 0} b</td></tr>`; }).join('')}</table>`;
        }
        h += `<div class="amRow"><button class="btn" ${at('mpgo')}>▶ KOLO ${C.rd + 1}/${R}</button><button class="btn alt" ${at('mpquit')}>Vzdát</button></div></div>`;
      }
      h += `<div class="amHint">${D.cupHint || 'Body za umístění v každém kole (10 · 7 · 5 · 4 · 3 · 2 · 1) se sčítají.'} Pohár za první tři místa se postaví na poličku v garáži.</div>`;
      D.cups.forEach((cup, i) => {
        const won = p.cups[i], open = this.cupOpen(sv, D, i), cur = C && C.i === i, medal = won ? Ic('trophy', ['', '#f5c542', '#c9d2dc', '#d48a4e'][won]) : '';
        h += `<div class="xCup${open ? '' : ' lock'}${cur ? ' cur' : ''}"><div class="xCupH"><b>${medal} ${cup.n}</b><span>${cup.d}</span><span>${cup.kind === 'ko' ? 'pavouk ' + cup.rounds.length + ' kola' : cup.rounds.length + ' kola · ' + ((cup.cnt || 5) + 1) + ' jezdců'} · prémie ${this.fmt(cup.prize)} ${D.cur}${won ? ` · nejlíp ${won}. místo` : ''}</span></div>` +
          (cur ? '' : open ? `<button ${at('mpcup:' + i)} ${C ? 'disabled' : ''}>${C ? 'běží jiný' : won ? 'Znovu' : 'Začít'}</button>` : `<span class="gLock">${Ic('lock')} ${(sv.lvl || 1) < cup.lvl ? 'lvl ' + cup.lvl : 'stupně v ' + D.cups[i - 1].n}</span>`) + '</div>';
      });
      return h;
    }
    h += `<div class="amHint">Výzvy se plní v každé jízdě. Každá má tři stupně a odměnu v ${D.cur}.</div>`;
    for (const ch of D.chall) {
      const q = this.chState(sv, ch), stars = [0, 1, 2].map(i => Ic(i < q.t ? 'starFill' : 'star', i < q.t ? '#ffc040' : '#6a5a4a')).join('');
      const btn = q.done ? `<span class="gOk">${Ic('check')} hotovo</span>` : q.ready ? `<button ${at('mpclaim:' + ch.id)}>Vyzvednout ${this.fmt(ch.r[q.t])} ${D.cur}</button>` : `<span class="xChR">${this.fmt(ch.r[q.t])} ${D.cur}</span>`;
      const fv = (v) => ch.f ? ch.f(v) : this.fmt(v);
      h += `<div class="gItem xCh${q.ready ? ' eq' : ''}"><div><b>${stars} ${ch.n}</b><span class="gBar"><i style="width:${q.done ? 100 : Math.min(100, q.v / q.goal * 100)}%"></i></span><span>${fv(Math.min(q.v, q.goal))} / ${fv(q.goal)}</span></div>${btn}</div>`;
    }
    return h;
  },
  // klik v panelu; vrací 'start' (spusť kolo šampionátu), true (překreslit) nebo false (není náš)
  click(sv, D, a, v) {
    const p = this.P(sv);
    if (a === 'mptab') { p.rtab = v; return true; }
    if (a === 'mpcup') { this.startCup(sv, D, +v); return true; }
    if (a === 'mpgo') return p.cup ? 'start' : true;
    if (a === 'mpquit') { if (confirm('Opravdu vzdát šampionát? Body propadnou.')) p.cup = null; return true; }
    if (a === 'mpclaim') { const ch = D.chall.find(q => q.id === v), q = ch && this.chState(sv, ch); if (q && q.ready) { sv.money = (sv.money || 0) + ch.r[q.t]; p.ch[v] = q.t + 1; Sfx.coin(); } return true; }
    return false;
  },
  readyNote(sv, D) { const n = this.ready(sv, D); return n ? ` · <b style="color:#ffd27a">${Ic('trophy')} ${n} ${n === 1 ? 'výzva čeká' : 'výzvy čekají'} na vyzvednutí</b>` : ''; },
  // poháry na polici (police + až 5 pohárů); o = {x, y, z, ry}
  shelf(scene, o) {
    const g = new THREE.Group(); g.position.set(o.x, o.y, o.z); g.rotation.y = o.ry || 0; scene.add(g);
    const wood = U.mat(0x5a4030), s1 = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.06, 0.42), wood); s1.position.y = 0; g.add(s1);
    const s2 = s1.clone(); s2.position.y = 0.85; g.add(s2);
    for (const x of [-1.75, 1.75]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.4), U.mat(0x3a3a3a)); b.position.set(x, 0.35, 0); g.add(b); }
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.22), new THREE.MeshBasicMaterial({ map: U.textTexture('SÍŇ SLÁVY', 256, 36, '#1a120c', '#ffc890', 'bold 24px Arial') })); lab.position.set(0, 1.12, 0.05); g.add(lab);
    const cups = new THREE.Group(); g.add(cups); g.userData.cups = cups;
    return g;
  },
  fillShelf(shelf, sv, D) {
    if (!shelf) return; const G = shelf.userData.cups, p = this.P(sv);
    while (G.children.length) G.remove(G.children[0]);
    const prof = [[0, 0], [0.16, 0], [0.16, 0.05], [0.06, 0.08], [0.04, 0.2], [0.05, 0.24], [0.18, 0.32], [0.2, 0.5], [0.17, 0.5], [0.15, 0.34], [0, 0.3]].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = this._trG || (this._trG = new THREE.LatheGeometry(prof, 16));
    D.cups.forEach((cup, i) => {
      const pl = p.cups[i]; if (!pl) return;
      const col = [0, 0xf5c542, 0xc9d2dc, 0xd48a4e][pl], m = new THREE.Mesh(geo, new THREE.MeshPhongMaterial({ color: col, emissive: col, emissiveIntensity: 0.15, shininess: 90, specular: 0xffffff }));
      m.scale.setScalar(0.8 + i / D.cups.length * 0.7); m.position.set(-1.15 + (i % 3) * 1.15, i < 3 ? 0.03 : 0.88, 0); m.castShadow = true; G.add(m);
      for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), m.material); h.position.set(s * 0.19, 0.4, 0); h.rotation.z = -s * Math.PI / 2; m.add(h); }
    });
  },
};
