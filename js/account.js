// account.js – účet (jméno + heslo), žebříček a postup hry uložený na serveru (přihlásíš se odkudkoli a máš svůj progres)
const SYNC_KEYS = ['pj_rally', 'pj_drag', 'pj_dragsb', 'pj_xp', 'pj_perks', 'pj_best', 'pj_cars', 'pj_air', 'pj_drift', 'pj_derby', 'pj_ody', 'pj_cls', 'pj_look'];
const Account = {
  token: null, name: null, me: null, sentKm: 0, sentT: 0, recShown: false,
  init() {
    // každá změna postupu se po chvilce pošle na server
    const set0 = U.store.set;
    U.store.set = (k, v) => { set0.call(U.store, k, v); if (SYNC_KEYS.includes(k)) this.dirty(); };
    addEventListener('pagehide', () => this.flushSave());
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') this.flushSave(); });
    const s = U.store.get('pj_acct', null);
    if (s && s.token) { this.token = s.token; this.name = s.name; this.api('/api/me', {}).then(u => { this.adopt(u); this.pullSave(false); }).catch(e => { if (e.status === 401) this.clear(); }); }
    // vrátíš se do okna (třeba po přejmenování na jiném zařízení) → načíst aktuální jméno
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && this.token) this.refreshMe(); });
    this.renderBar();
    $('acctBox').addEventListener('click', (e) => this.click(e));
    $('acctBox').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if ($('acNew')) this.rename(); else this.submit('login'); } e.stopPropagation(); });
    $('board').addEventListener('click', (e) => {
      if (e.target.id === 'board') { $('board').style.display = 'none'; return; }
      const b = e.target.closest('[data-bd]'), v = b && b.dataset.bd; if (!v) return;
      if (v === 'close') $('board').style.display = 'none';
      else if (v === 'reload') this.openBoard();
      else if (v.startsWith('m:')) { this.bdMode = v.slice(2); this.renderBoard(); }
      else if (v.startsWith('rs:')) { this.rsTab = +v.slice(3); this.renderBoard(); }
      else if (v.startsWith('k:')) { this.bdKey[this.bdMode] = +v.slice(2); this.renderBoard(); }
    });
    $('nickWrap').addEventListener('click', (e) => {
      const a = e.target.dataset.ac;
      if (a === 'open') this.openForm();
      else if (a === 'logout') this.logout();
      else if (a === 'rename') this.openRename();
      else if (a === 'board') this.openBoard();
      else if (a === 'backup') { e.preventDefault(); this.openBackup(); }
    });
  },
  async api(path, body) {
    const r = await fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ token: this.token }, body)) } : {});
    let d = null; try { d = await r.json(); } catch (e) { /* není JSON = server bez API */ }
    if (!r.ok || !d) { const err = new Error((d && d.error) || 'Server žebříčku neběží – spusť hru přes „python server.py“'); err.status = r.status; throw err; }
    return d;
  },
  esc(t) { return String(t).replace(/[<>&"]/g, ''); },
  // ---------- postup hry na serveru ----------
  syncInfo() { try { return JSON.parse(localStorage.getItem('pj_sync') || 'null'); } catch (e) { return null; } },
  dirty() {
    if (!this.token || !this.name || this._applying || this._merge) return;   // během výběru postupu nic neposílat
    try { localStorage.setItem('pj_sync', JSON.stringify({ user: this.name.toLowerCase(), t: Date.now() })); } catch (e) { /* nic */ }
    this._pending = true; clearTimeout(this._svT); this._svT = setTimeout(() => this.pushSave(), 2500);
  },
  pack() {
    const keys = {};
    for (const k of SYNC_KEYS) { const v = localStorage.getItem(k); if (v !== null) keys[k] = v; }
    return { t: (this.syncInfo() || {}).t || Date.now(), keys };
  },
  async pushSave() {
    if (!this.token) return;
    clearTimeout(this._svT);
    try { await this.api('/api/save', { data: this.pack() }); this._pending = false; this.savedAt = Date.now(); this.renderBar(); } catch (e) { /* server bez API – zkusíme příště */ }
  },
  flushSave() {
    if (!this.token || !this._pending || !navigator.sendBeacon) return;
    try { navigator.sendBeacon('/api/save', new Blob([JSON.stringify({ token: this.token, data: this.pack() })], { type: 'text/plain' })); this._pending = false; } catch (e) { /* nic */ }
  },
  async pullSave(fromLogin) {
    if (!this.token || !this.name) return;
    let srv = null;
    try { srv = (await this.api('/api/load', {})).data; } catch (e) { return; }
    const me = this.name.toLowerCase(), loc = this.syncInfo(), mine = loc && loc.user === me;
    if (srv && srv.keys && (!mine || (srv.t || 0) > (loc.t || 0))) {
      // jiný postup na tomhle zařízení (host nebo jiný účet) → zeptat se, který si nechat; nic se nepřepíše bez ptaní
      const lk = this.localKeys();
      if (!mine && this.hasProgress(lk) && this.differs(lk, srv.keys)) return this.askMerge(srv, lk, loc ? loc.user : null);
      this.applySrv(srv, mine ? null : (loc ? loc.user : 'host'));
    } else if (!srv || (mine && (loc.t || 0) > (srv.t || 0))) {
      // server nic nemá (nový účet si vezme dosavadní postup) nebo je tady novější → nahrát
      if (!mine) localStorage.setItem('pj_sync', JSON.stringify({ user: me, t: Date.now() }));
      this.pushSave();
    }
  },
  localKeys() { const o = {}; for (const k of SYNC_KEYS) { const v = localStorage.getItem(k); if (v !== null) o[k] = v; } return o; },
  hasProgress(keys) { return SYNC_KEYS.some(k => k !== 'pj_look' && k !== 'pj_cls' && keys[k] != null); },
  differs(a, b) { return SYNC_KEYS.some(k => k !== 'pj_look' && (a[k] || null) !== (b[k] || null)); },
  // záloha postupu, který se má přepsat (vždy jen jedna – poslední); jde vrátit tlačítkem Záloha
  backup(keys, from) {
    if (!this.hasProgress(keys)) return;
    try { localStorage.setItem('pj_backup', JSON.stringify({ t: Date.now(), from: from || 'host', keys })); } catch (e) { /* plné úložiště */ }
  },
  getBackup() { try { const b = JSON.parse(localStorage.getItem('pj_backup') || 'null'); return b && b.keys ? b : null; } catch (e) { return null; } },
  // přepsat místní postup novějším/serverovým (místní se předtím zazálohuje)
  applySrv(srv, from) {
    const me = this.name.toLowerCase(), lk = this.localKeys();
    if (this.hasProgress(lk) && this.differs(lk, srv.keys)) this.backup(lk, from || me);
    this.setKeys(srv.keys);
    localStorage.setItem('pj_sync', JSON.stringify({ user: me, t: srv.t || Date.now() }));
    if (this.differs(lk, srv.keys) && !sessionStorage.getItem('pj_synced')) { sessionStorage.setItem('pj_synced', '1'); this.reloadNote('Načítám tvůj uložený postup…'); }
  },
  setKeys(keys) {
    this._applying = true;
    for (const k of SYNC_KEYS) { const v = keys[k]; if (typeof v === 'string') localStorage.setItem(k, v); else if (k !== 'pj_look') localStorage.removeItem(k); }
    this._applying = false;
  },
  reloadNote(t) {
    const note = document.createElement('div'); note.innerHTML = Ic('cloud') + ' ' + t;
    note.style.cssText = 'position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:9999;background:rgba(14,12,10,.92);color:#ffcf86;padding:16px 26px;border-radius:12px;font:bold 20px Arial;border:2px solid #ffb347';
    document.body.appendChild(note);
    setTimeout(() => location.reload(), 900);
  },
  // krátký přehled postupu pro porovnání
  summary(keys) {
    const j = (k) => { try { return JSON.parse(keys[k] || 'null'); } catch (e) { return null; } };
    const r = j('pj_rally') || {}, d = j('pj_drag') || {}, o = j('pj_ody') || {}, best = +j('pj_best') || 0;
    const lv = (k) => { const s = j(k); return s && s.lvl ? s.lvl : 1; };
    return [`${Ic('desert')} Odysea: rekord ${best.toFixed(1)} km · ${o.xp || 0} XP kariéry · dílna ${+j('pj_xp') || 0} XP`,
      `${Ic('mountain')} Rally: ${r.stage || 0} etap · úroveň ${r.lvl || 1} · ${(r.money || 0).toLocaleString('cs-CZ')} $`,
      `${Ic('flag')} Drag: úroveň ${d.lvl || 1} · poraženo ${d.beaten || 0} soupeřů · ${(d.money || 0).toLocaleString('cs-CZ')} $`,
      `${Ic('wind')} Drift úr. ${lv('pj_drift')} · ${Ic('burst')} Derby úr. ${lv('pj_derby')} · ${Ic('plane')} Letadla úr. ${lv('pj_air')}`].join('<br>');
  },
  askMerge(srv, lk, from) {
    this._merge = { srv, lk, from };
    $('acctBox').innerHTML = `<h2>${Ic('cloud')} Který postup si nechat?</h2>
      <p style="opacity:.85;margin-top:0">Na tomhle zařízení máš jiný postup${from ? ` (účet ${this.esc(from)})` : ' (hraní za hosta)'} než na účtu <b>${this.esc(this.name)}</b>. Vyber, se kterým chceš hrát dál – ten druhý se uloží jako záloha a půjde vrátit tlačítkem ${Ic('cloud')} Záloha.</p>
      <div class="acMerge"><div><b>Na účtu ${this.esc(this.name)}</b><p>${this.summary(srv.keys)}</p><button class="btn" data-acf="keepSrv">Hrát s postupem z účtu</button></div>
      <div><b>Na tomhle zařízení</b><p>${this.summary(lk)}</p><button class="btn" data-acf="keepLoc">Hrát s postupem z tohohle zařízení</button></div></div>`;
    $('acct').style.display = 'flex';
  },
  mergeChoice(a) {
    const M = this._merge; if (!M) return;
    this._merge = null; $('acct').style.display = 'none';
    if (a === 'keepSrv') { sessionStorage.removeItem('pj_synced'); this.applySrv(M.srv, M.from || 'host'); return; }
    // postup ze zařízení vyhrál → na účet se nahraje, ten z účtu zůstane jako záloha
    this.backup(M.srv.keys, this.name.toLowerCase());
    localStorage.setItem('pj_sync', JSON.stringify({ user: this.name.toLowerCase(), t: Date.now() }));
    this.pushSave(); this.renderBar();
  },
  openBackup() {
    const b = this.getBackup(); if (!b) return;
    $('acctBox').innerHTML = `<h2>${Ic('cloud')} Záloha postupu</h2>
      <p style="opacity:.85;margin-top:0">Záloha z ${new Date(b.t).toLocaleString('cs-CZ')} (${b.from === 'host' ? 'hraní za hosta' : 'účet ' + this.esc(b.from)}). Když ji vrátíš, tvůj současný postup se uloží jako nová záloha – můžeš je tak kdykoli prohodit zpátky.</p>
      <div class="acMerge"><div><b>Záloha</b><p>${this.summary(b.keys)}</p></div><div><b>Teď hraješ</b><p>${this.summary(this.localKeys())}</p></div></div>
      <div><button class="btn" data-acf="restore">Vrátit zálohu</button><button class="btn alt" data-acf="close">Zavřít</button></div>`;
    $('acct').style.display = 'flex';
  },
  restoreBackup() {
    const b = this.getBackup(); if (!b) return;
    const cur = this.localKeys();
    this.setKeys(b.keys);
    this.backup(cur, this.name ? this.name.toLowerCase() : 'host');
    if (this.name) { localStorage.setItem('pj_sync', JSON.stringify({ user: this.name.toLowerCase(), t: Date.now() })); this.pushSave().then(() => this.reloadNote('Vracím zálohu…')); }
    else this.reloadNote('Vracím zálohu…');
  },
  // údaje účtu ze serveru – jméno se mohlo změnit na jiném zařízení, tak ho převzít (i do uloženého přihlášení a značky synchronizace)
  adopt(u) {
    if (!u) return;
    this.me = u;
    if (u.name && u.name !== this.name) {
      const old = this.name; this.name = u.name;
      U.store.set('pj_acct', { token: this.token, name: u.name });
      const si = this.syncInfo(); if (si && old && si.user === old.toLowerCase()) localStorage.setItem('pj_sync', JSON.stringify({ user: u.name.toLowerCase(), t: si.t }));
      if (typeof OdyHub !== 'undefined' && OdyHub.active) OdyHub.render();
    }
    this.renderBar();
  },
  async refreshMe() {
    if (this._meT && Date.now() - this._meT < 30000) return;
    this._meT = Date.now();
    try { this.adopt(await this.api('/api/me', {})); } catch (e) { if (e.status === 401) this.clear(); }
  },
  clear() { this.token = null; this.name = null; this.me = null; U.store.set('pj_acct', null); this.renderBar(); },
  set(d) { this.token = d.token; this.name = d.name; this.me = d; U.store.set('pj_acct', { token: d.token, name: d.name }); this.renderBar(); sessionStorage.removeItem('pj_synced'); this.pullSave(true); },
  renderBar() {
    const w = $('nickWrap'); if (!w) return;
    if (this.name) {
      const m = this.me;
      w.innerHTML = `<div class="acBar">${Ic('user')} <b>${this.esc(this.name)}</b>${m ? `<span>rekord ${m.bestKm.toFixed(2)} km · Multiplayer výhry ${m.mpWins}/${m.mpGames}</span>` : ''}<span title="Postup hry se ukládá k tvému účtu">${this.savedAt ? Ic('cloud') + ' uloženo' : Ic('cloud')}</span>${this.getBackup() ? `<button data-ac="backup" class="ghost" title="Vrátit předchozí postup">${Ic('cloud')} Záloha</button>` : ''}<button data-ac="rename" class="ghost" title="Změnit jméno (jednou za týden)">${Ic('pencil')} Jméno</button><button data-ac="logout" class="ghost">Odhlásit</button></div>`;
    } else {
      w.innerHTML = `Hraješ jako host: <input id="nick" maxlength="16" placeholder="Řidič" autocomplete="off"> <button data-ac="open">${Ic('key')} Přihlásit / registrovat</button>
        <div class="acHint">Jako host se tvoje výsledky do žebříčku nezapisují.${this.getBackup() ? ` <a href="#" data-ac="backup" style="color:#ffcf86">${Ic('cloud')} Záloha postupu</a>` : ''}</div>`;
      $('nick').value = U.store.get('pj_nick', '');
      $('nick').oninput = () => U.store.set('pj_nick', $('nick').value.trim().slice(0, 16));
    }
  },
  openForm(err) {
    $('acctBox').innerHTML = `<h2>${Ic('key')} Účet hráče</h2>
      <p style="opacity:.85;margin-top:0">Pod svým jménem se zapisuješ do žebříčku – kdo dojel nejdál a kdo má nejvíc výher v multiplayeru.</p>
      <div class="acForm"><label>Jméno<input id="acName" maxlength="16" autocomplete="username" value="${this.esc(U.store.get('pj_nick', ''))}"></label>
      <label>Heslo<input id="acPass" type="password" maxlength="64" autocomplete="current-password"></label></div>
      <div id="acErr">${err ? this.esc(err) : ''}</div>
      <div><button class="btn" data-acf="login">Přihlásit</button><button class="btn alt" data-acf="register">Nový účet</button><button class="btn alt" data-acf="close">Zavřít</button></div>
      <p style="opacity:.6;font-size:12px">Heslo se ukládá jen jako hash na serveru, na kterém hra běží. Nepoužívej heslo, které máš jinde.</p>`;
    $('acct').style.display = 'flex';
    setTimeout(() => $('acName').focus(), 30);
  },
  click(e) {
    const a = e.target.dataset.acf; if (!a) { if (e.target.id === 'acct') $('acct').style.display = 'none'; return; }
    if (a === 'keepSrv' || a === 'keepLoc') return this.mergeChoice(a);
    if (a === 'restore') return this.restoreBackup();
    if (a === 'close') $('acct').style.display = 'none'; else if (a === 'rename') this.rename(); else this.submit(a);
  },
  async submit(kind) {
    const name = $('acName').value.trim(), pass = $('acPass').value;
    if (!name || !pass) { $('acErr').textContent = 'Vyplň jméno i heslo'; return; }
    $('acErr').textContent = '…';
    try {
      const d = await this.api(kind === 'register' ? '/api/register' : '/api/login', { name, pass, token: undefined });
      this.set(d); $('acct').style.display = 'none'; Sfx.coin && Sfx.coin();
      Game.msg && Game.msg(kind === 'register' ? `Účet ${d.name} vytvořen – vítej v žebříčku!` : `Přihlášen jako ${d.name}`, 'good');
    } catch (err) { $('acErr').textContent = err.message; }
  },
  // ---------- změna jména (jednou za týden, hlídá server) ----------
  waitText(at) {
    const t = Math.max(1, Math.ceil((at - Date.now() / 1000) / 3600)), d = Math.floor(t / 24), h = t % 24;
    return d ? `${d} d ${h} h` : `${h} h`;
  },
  openRename(err) {
    const at = this.me && this.me.renameAt || 0, locked = at > Date.now() / 1000;
    $('acctBox').innerHTML = `<h2>${Ic('pencil')} Změna jména</h2>
      <p style="opacity:.85;margin-top:0">Jméno můžeš změnit <b>jednou za týden</b>. Rekordy, žebříček, postup i přihlášení na ostatních zařízeních zůstanou.</p>
      ${locked ? `<p style="color:#ffb08a">Další změna půjde za <b>${this.waitText(at)}</b>.</p>` : ''}
      <div class="acForm"><label>Nové jméno<input id="acNew" maxlength="16" autocomplete="off" value="${this.esc(this.name || '')}" ${locked ? 'disabled' : ''}></label></div>
      <div id="acErr">${err ? this.esc(err) : ''}</div>
      <div><button class="btn" data-acf="rename" ${locked ? 'disabled' : ''}>Změnit jméno</button><button class="btn alt" data-acf="close">Zavřít</button></div>
      <p style="opacity:.6;font-size:12px">2–16 znaků: písmena, čísla, mezera, _ - .</p>`;
    $('acct').style.display = 'flex';
    if (!locked) setTimeout(() => { const i = $('acNew'); i.focus(); i.select(); }, 30);
  },
  async rename() {
    const name = $('acNew').value.trim();
    if (!name || name === this.name) { $('acErr').textContent = 'Napiš nové jméno'; return; }
    $('acErr').textContent = '…';
    try {
      const d = await this.api('/api/rename', { name });
      this.name = d.name; this.me = d; U.store.set('pj_acct', { token: this.token, name: d.name });
      const si = this.syncInfo(); if (si) localStorage.setItem('pj_sync', JSON.stringify({ user: d.name.toLowerCase(), t: si.t }));
      this.renderBar(); $('acct').style.display = 'none'; Sfx.coin && Sfx.coin();
      Game.msg && Game.msg(`Odteď jsi ${d.name}. Další změna jména za týden.`, 'good');
      if (typeof OdyHub !== 'undefined' && OdyHub.active) OdyHub.render();
    } catch (err) {
      if (err.status === 429 && this.me) { try { this.me = await this.api('/api/me', {}); } catch (e) { /* nic */ } }
      $('acErr').textContent = err.message;
    }
  },
  async logout() {
    let saved = !this._pending;
    if (this._pending) { await this.pushSave(); saved = !this._pending; }
    if (!saved && !confirm('Postup se nepodařilo uložit na server. Po odhlášení by se z tohoto prohlížeče smazal. Odhlásit i tak?')) return;
    try { await this.api('/api/logout', {}); } catch (e) { /* nevadí */ }
    this.clear();
    for (const k of SYNC_KEYS) localStorage.removeItem(k);
    localStorage.removeItem('pj_sync'); sessionStorage.removeItem('pj_synced');
    location.reload();
  },

  // ---------- zápis výsledků ----------
  newRun() { this.sentKm = 0; this.sentT = 0; this.recShown = false; this.rid = Math.random().toString(36).slice(2, 12); },   // rid = id jízdy → server ji započítá jednou, hned při prvním hlášení
  tick(km) {   // volá se ze hry; posílá průběžně, ať se rekord neztratí ani při zavření okna
    if (!this.token) return;
    const now = performance.now();
    if (km - this.sentKm >= 0.2 && now - this.sentT > 8000) { this.sentT = now; this.run(km, false); }
  },
  run(km, final) {
    if (!this.token) return;
    this.sentKm = Math.max(this.sentKm, km);
    const prev = this.me ? this.me.bestKm : 0;
    this.api('/api/run', { km, final: !!final, rid: this.rid || (this.rid = Math.random().toString(36).slice(2, 12)) }).then(d => {
      this.me = d;
      if (d.record && !this.recShown && prev > 0) { this.recShown = true; Game.msg(`${Ic('trophy')} Nový osobní rekord v žebříčku: ${km.toFixed(2)} km!`, 'good'); }
    }).catch(() => {});
  },
  // nejlepší čas rally etapy (server si nechá jen lepší)
  rally(stage, time, crew) {
    if (!this.token) return Promise.resolve(null);
    return this.api('/api/rally', { stage, time, crew }).then(d => { this.me = d; return d; }).catch(() => null);
  },
  // rekord módu (drag čas, drift body, letecký čas) – server si nechá jen lepší
  score(mode, key, v, x) {
    if (!this.token || !(v > 0)) return;
    this.api('/api/score', { mode, key, v, x: x || '' }).then(d => { this.me = d; if (d.record) Game.msg && Game.msg(Ic('trophy') + ' Zapsáno do žebříčku!', 'good'); }).catch(() => {});
  },
  async rallyBoard() { try { const d = await this.api('/api/leaderboard'); return d.rally || {}; } catch (e) { return null; } },
  mp(win) {
    if (!this.token) return;
    this.api('/api/mp', { win: !!win }).then(d => { this.me = d; }).catch(() => {});
  },

  // ---------- žebříček: záložky pro všechny módy ----------
  BD_MODES: [
    { id: 'ody', ic: Ic('desert'), n: 'Odysea', ac: '#ffb347', d: 'Kdo dojel pouští nejdál' },
    { id: 'mp', ic: Ic('users'), n: 'Multiplayer', ac: '#8ac8ff', d: 'Nejvíc výher v multiplayeru' },
    { id: 'rally', ic: Ic('mountain'), n: 'Rally', ac: '#6fd36b', d: 'Nejlepší časy etap' },
    { id: 'drag', ic: Ic('flag'), n: 'Drag', ac: '#ff6a50', d: 'Nejrychlejší čtvrt míle (čas bez reakce)' },
    { id: 'drift', ic: Ic('wind'), n: 'Drift', ac: '#c08aff', d: 'Nejvíc bodů ve výzvě na trati' },
    { id: 'derby', ic: Ic('burst'), n: 'Derby', ac: '#ff8a3a', d: 'Nejvíc bodů v jednom sólo derby na aréně' },
    { id: 'air', ic: Ic('plane'), n: 'Letecké', ac: '#7fe8ff', d: 'Nejlepší časy okruhů (jakékoli letadlo)' },
  ],
  async openBoard() {
    this.bdMode = this.bdMode || 'ody'; this.bdKey = this.bdKey || {};
    $('board').style.display = 'flex';
    $('boardBox').innerHTML = '<div class="bdHead"><h2>' + Ic('trophy') + ' ŽEBŘÍČEK</h2></div><p class="bdEmpty">Načítám…</p>';
    try { this.bd = await this.api('/api/leaderboard'); } catch (err) {
      $('boardBox').innerHTML = `<div class="bdHead"><h2>${Ic('trophy')} ŽEBŘÍČEK</h2></div><p class="bdEmpty">${this.esc(err.message)}</p><div class="bdBtns"><button class="btn alt" data-bd="close">Zavřít</button></div>`; return;
    }
    this.bdRally = this.bd.rally || {};
    this.renderBoard();
  },
  // seznam řádků pro aktuální mód/trať: { name, val (text), sub (text), raw }
  bdRows() {
    const d = this.bd || {}, m = this.bdMode, fmtT = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`;
    if (m === 'ody') return { rows: (d.dist || []).map(u => ({ name: u.name, val: u.bestKm.toFixed(2) + ' km', sub: u.runs + ' výprav' })) };
    if (m === 'mp') return { rows: (d.wins || []).map(u => ({ name: u.name, val: u.mpWins + ' výher', sub: u.mpGames + ' zápasů · ' + Math.round(u.mpWins / Math.max(1, u.mpGames) * 100) + ' %' })) };
    if (m === 'rally') {
      const ids = Object.keys(this.bdRally).filter(k => /^r\d+$/.test(k)).map(k => +k.slice(1) - 1), mine = typeof Rally !== 'undefined' && Rally.sv ? Rally.sv.stage || 0 : 0;
      const top = Math.min(Math.max(mine, ...ids, 0), 39), i = Math.min(this.rsTab || 0, top), st = RALLY_STAGES[i];
      return { tabs: Array.from({ length: top + 1 }, (_, k) => RALLY_STAGES[k].name), cur: i, pre: 'rs:', rows: (this.bdRally[st.id] || []).map(r => ({ name: r.name, val: fmtT(r.t), sub: r.crew || '' })) };
    }
    const sc = (d.sc || {})[m] || {};
    if (m === 'drag') return { rows: (sc.qm || []).map(r => ({ name: r.name, val: r.v.toFixed(3) + ' s', sub: r.x })) };
    const list = m === 'drift' ? (typeof DRIFT_MAPS !== 'undefined' ? DRIFT_MAPS : []) : m === 'derby' ? (typeof DERBY_ARENAS !== 'undefined' ? DERBY_ARENAS : []) : (typeof AIR_TRACKS !== 'undefined' ? AIR_TRACKS : []);
    const i = Math.min(this.bdKey[m] || 0, Math.max(0, list.length - 1)), t = list[i];
    const rows = t ? (sc[t.id] || []).map(r => ({ name: r.name, val: m === 'drift' || m === 'derby' ? Math.round(r.v).toLocaleString('cs-CZ') + ' b' : fmtT(r.v), sub: r.x })) : [];
    return { tabs: list.map(q => q.name), cur: i, pre: 'k:', rows };
  },
  renderBoard() {
    const d = this.bd || {}, M = this.BD_MODES.find(q => q.id === this.bdMode) || this.BD_MODES[0], me = (this.name || '').toLowerCase();
    const { rows, tabs, cur, pre } = this.bdRows(), esc = (t) => this.esc(t || '');
    const myI = rows.findIndex(r => r.name.toLowerCase() === me);
    const pod = [1, 0, 2].map(k => rows[k] ? `<div class="bdPod p${k + 1}${k === myI ? ' me' : ''}"><i>${[Ic('medal', '#f5c542'), Ic('medal', '#c9d2dc'), Ic('medal', '#d48a4e')][k]}</i><b>${esc(rows[k].name)}</b><span>${esc(rows[k].val)}</span><em>${esc(rows[k].sub)}</em><div class="bdStep">${k + 1}</div></div>` : `<div class="bdPod p${k + 1} empty"><i>${[Ic('medal', '#f5c542'), Ic('medal', '#c9d2dc'), Ic('medal', '#d48a4e')][k]}</i><b>—</b><div class="bdStep">${k + 1}</div></div>`).join('');
    const rest = rows.slice(3).map((r, k) => `<tr class="${k + 3 === myI ? 'me' : ''}"><td class="bdN">${k + 4}.</td><td>${esc(r.name)}</td><td class="bdV">${esc(r.val)}</td><td class="bdS">${esc(r.sub)}</td></tr>`).join('');
    $('boardBox').innerHTML = `<div class="bdWrap" style="--ac:${M.ac}">
      <div class="bdHead"><h2>${Ic('trophy')} ŽEBŘÍČEK</h2><span>${d.players || 0} registrovaných hráčů</span></div>
      <div class="bdModes">${this.BD_MODES.map(q => `<button data-bd="m:${q.id}" class="${q.id === M.id ? 'on' : ''}" style="--ac:${q.ac}"><i>${q.ic}</i>${q.n}</button>`).join('')}</div>
      <div class="bdSub">${M.ic} ${M.d}</div>
      ${tabs ? `<div class="bdTabs">${tabs.map((n, k) => `<button data-bd="${pre}${k}" class="${k === cur ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>` : ''}
      ${rows.length ? `<div class="bdPodium">${pod}</div>${rest ? `<div class="bdList"><table class="bdT">${rest}</table></div>` : ''}` : '<p class="bdEmpty">Zatím tu nikdo není. Buď první!</p>'}
      <div class="bdMine">${!this.name ? Ic('key') + ' Přihlas se v menu a tvoje výsledky se začnou zapisovat.' : myI >= 0 ? `Tvoje pozice: <b>${myI + 1}.</b> · ${esc(rows[myI].val)}` : 'Tady ještě nemáš výsledek – jdi do toho!'}</div>
      <div class="bdBtns"><button class="btn alt" data-bd="reload">↻ Obnovit</button><button class="btn" data-bd="close">Zavřít</button></div></div>`;
  },
  renderRally() { if ($('board').style.display === 'flex') this.renderBoard(); },
};
