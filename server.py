"""Pouštní jízda – herní server: servíruje hru a drží účty + žebříček.

Spuštění:  python server.py [port]        (výchozí port 8765)
Data:      data/leaderboard.json  (hesla jen jako PBKDF2 hash se solí, přihlašovací tokeny jen jako SHA-256 hash)

Bezpečnost (veřejný hosting):
  * ven jde jen index.html a js/*.js (whitelist) – data, zdroják serveru, TTS model ani nic jiného stáhnout nejde
  * limity na počet požadavků z jedné IP (registrace, přihlášení, API, hlas spolujezdce), velikost požadavků,
    počet současných spojení a timeout pomalých spojení
  * bezpečnostní hlavičky (CSP, nosniff, zákaz vkládání do cizích stránek)
  * za reverzní proxy (Caddy/nginx/Cloudflare) spusť s proměnnou PJ_TRUST_PROXY=1, ať se limity počítají podle IP hráče
  * hesla po síti chrání jen HTTPS → na veřejném internetu vždy přes HTTPS (proxy / hosting s certifikátem)
"""
import hashlib, hmac, json, os, re, secrets, shutil, sys, threading, time, urllib.parse, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.environ.get('PJ_DATA') or os.path.join(ROOT, 'data')
DB_PATH = os.path.join(DATA_DIR, 'leaderboard.json')
SAVE_DIR = os.path.join(DATA_DIR, 'saves')     # postup hry každého účtu (rally, drag, perky…)
TTS_DIR = os.path.join(DATA_DIR, 'tts')        # cache hlášení spolujezdce
import hfsync, ttspiper, wsrelay                                  # záloha dat do HF datasetu (jen na hostingu)
hfsync.restore(DATA_DIR)
SAVE_MAX = 600_000
MAX_USERS = 20_000
TTS_CACHE_MAX = 8_000                          # max souborů v cache hlasu (ať nikdo nezaplní disk)
TRUST_PROXY = os.environ.get('PJ_TRUST_PROXY') == '1'
# realistický mužský hlas spolujezdce: Piper (offline neuronový TTS) + český mužský hlas „jirka“
# soubory: tts/piper/piper.exe (nebo piper) a tts/cs_CZ-jirka-medium.onnx (+ .onnx.json)
PIPER_DIR = os.path.join(ROOT, 'tts')
TTS_LOCK = threading.Lock()
TTS_TEXT_RE = re.compile(r'^[\w\s.,!?…:;()%+\'"–-]{1,180}$', re.UNICODE)

# veřejné soubory – nic jiného server nevydá
HOST_RE = re.compile(r'^[A-Za-z0-9.-]{1,100}(:\d{1,5})?$')
JS_RE = re.compile(r'^/js/[a-z0-9_]{1,40}\.js$')
CTYPES = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8'}
CSP = ("default-src 'self'; script-src 'self' https://cdnjs.cloudflare.com https://unpkg.com; "
       "style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob: https://translate.google.com; font-src 'self' data:; "
       "connect-src 'self' https://*.peerjs.com wss://*.peerjs.com; object-src 'none'; base-uri 'none'; "
       "form-action 'self'; frame-ancestors 'self' https://huggingface.co")


def piper_paths():
    exe = None
    for n in ('piper.exe', 'piper'):
        c = os.path.join(PIPER_DIR, 'piper', n)
        if os.path.isfile(c):
            exe = c
    model = None
    if os.path.isdir(PIPER_DIR):
        for n in sorted(os.listdir(PIPER_DIR)):
            if n.startswith('cs_CZ') and n.endswith('.onnx'):
                model = os.path.join(PIPER_DIR, n)
    return (exe, model) if exe and model else (None, None)


NAME_RE = re.compile(r'^[\w ._-]{2,16}$', re.UNICODE)
RID_RE = re.compile(r'^[a-z0-9]{4,16}$')
ITER = 120_000
DUMMY_SALT = secrets.token_hex(16)
lock = threading.Lock()


# ---------- omezení počtu požadavků (token bucket podle klíče, typicky IP) ----------
class Limiter:
    def __init__(self, rate, burst):
        self.rate, self.burst, self.b, self.lk = rate, burst, {}, threading.Lock()

    def allow(self, key, cost=1.0):
        now = time.time()
        with self.lk:
            if len(self.b) > 50_000:     # úklid, ať slovník neroste do nekonečna
                self.b = {k: v for k, v in self.b.items() if now - v[1] < 3600}
            tok, t = self.b.get(key, (self.burst, now))
            tok = min(self.burst, tok + (now - t) * self.rate)
            if tok < cost:
                self.b[key] = (tok, now)
                return False
            self.b[key] = (tok - cost, now)
            return True

    def check(self, key):     # jsou ještě pokusy? (nic neodečte)
        now = time.time()
        with self.lk:
            tok, t = self.b.get(key, (self.burst, now))
            return min(self.burst, tok + (now - t) * self.rate) >= 1


# ---------- STUN/TURN pro multiplayer (WebRTC) ----------
# Bez TURN serveru se hráči spojí jen tehdy, když jim sítě dovolí přímé spojení (mobilní data, CGNAT a přísné
# routery ne). TURN se nastaví v prostředí: buď Cloudflare (CF_TURN_KEY_ID + CF_TURN_TOKEN, krátkodobé
# přihlašovací údaje generuje server), nebo libovolný TURN se statickým heslem (TURN_URLS, TURN_USER, TURN_PASS).
ICE_STUN = [{'urls': ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478']}]
# Hlídání limitu: Cloudflare dává 1000 GB TURN přenosu měsíčně zdarma. Hry hlásí, kolik dat jim šlo přes TURN
# (/api/turnuse), server to sčítá po měsících a po dosažení rozpočtu TURN přestane rozdávat (zbude jen přímé spojení).
TURN_BUDGET = float(os.environ.get('PJ_TURN_BUDGET_GB') or 500) * 1e9   # bezpečně pod 1000 GB zdarma
TURN_OFF = os.environ.get('PJ_TURN_OFF') == '1'                          # nouzový vypínač
TURN_USAGE_FILE = os.path.join(DATA_DIR, 'turn_usage.json')
_ice_cache = {'t': 0, 'v': None}
_ice_lock = threading.Lock()


def turn_keys():
    kid, tok = os.environ.get('CF_TURN_KEY_ID', '').strip(), os.environ.get('CF_TURN_TOKEN', '').strip()
    if not (kid and tok):   # lokálně: data/turn.json (data/ není v gitu)
        try:
            with open(os.path.join(DATA_DIR, 'turn.json'), encoding='utf-8') as f:
                d = json.load(f)
            kid, tok = str(d.get('cf_key_id', '')).strip(), str(d.get('cf_token', '')).strip()
        except (OSError, ValueError, AttributeError):
            pass
    ok = re.fullmatch(r'[A-Za-z0-9_-]{8,80}', kid or '') and re.fullmatch(r'[A-Za-z0-9_.-]{8,200}', tok or '')
    return (kid, tok) if ok else (None, None)


def turn_usage():
    """{'m': '2026-11', 'b': bajty tento měsíc, 'n': vydané přihlašovací údaje} – nový měsíc = od nuly."""
    m = time.strftime('%Y-%m', time.gmtime())
    try:
        with open(TURN_USAGE_FILE, encoding='utf-8') as f:
            u = json.load(f)
        if isinstance(u, dict) and u.get('m') == m:
            return {'m': m, 'b': float(u.get('b') or 0), 'n': int(u.get('n') or 0)}
    except (OSError, ValueError, TypeError):
        pass
    return {'m': m, 'b': 0.0, 'n': 0}


def turn_usage_save(u):
    try:
        os.makedirs(DATA_DIR, exist_ok=True)
        tmp = TURN_USAGE_FILE + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(u, f)
        os.replace(tmp, TURN_USAGE_FILE)
    except OSError:
        pass


def turn_allowed(u=None):
    return not TURN_OFF and (u or turn_usage())['b'] < TURN_BUDGET


def turn_add(nbytes):
    with _ice_lock:
        u = turn_usage()
        was = turn_allowed(u)
        u['b'] += nbytes
        turn_usage_save(u)
        if was and not turn_allowed(u):
            _ice_cache['v'] = None   # rozpočet vyčerpán → hned přestat rozdávat TURN
            print('[TURN] měsíční rozpočet vyčerpán (%.1f GB) – TURN vypnut do konce měsíce' % (u['b'] / 1e9), flush=True)


def ice_servers():
    with _ice_lock:
        now = time.time()
        if _ice_cache['v'] is not None and now - _ice_cache['t'] < 1800:
            return _ice_cache['v']
        out = list(ICE_STUN)
        u = turn_usage()
        if turn_allowed(u):
            kid, tok = turn_keys()
            if kid:
                try:
                    # jedny sdílené údaje na 30 min (platí 2 h) → málo vydaných klíčů a staré po čase přestanou fungovat
                    req = urllib.request.Request(
                        'https://rtc.live.cloudflare.com/v1/turn/keys/%s/credentials/generate-ice-servers' % kid,
                        data=json.dumps({'ttl': 2 * 3600}).encode(), method='POST',
                        headers={'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json'})
                    with urllib.request.urlopen(req, timeout=6) as r:
                        d = json.loads(r.read(200000).decode())
                    ice = d.get('iceServers')
                    if isinstance(ice, dict):
                        ice = [ice]
                    if isinstance(ice, list):
                        out += [s for s in ice if isinstance(s, dict) and s.get('urls')][:6]
                    u['n'] += 1
                    turn_usage_save(u)
                except Exception as e:  # noqa: BLE001 – bez TURN to pořád jde (aspoň přímé spojení)
                    print('[TURN] Cloudflare údaje se nepodařilo získat:', type(e).__name__, flush=True)
            urls = [x.strip() for x in os.environ.get('TURN_URLS', '').split(',') if x.strip().startswith(('turn:', 'turns:'))]
            if urls:
                out.append({'urls': urls[:6], 'username': os.environ.get('TURN_USER', ''), 'credential': os.environ.get('TURN_PASS', '')})
        _ice_cache['t'], _ice_cache['v'] = now, out
        return out

LIM_HTTP = Limiter(40, 400)           # všechny požadavky z IP (načtení hry ~35 souborů)
LIM_API = Limiter(5, 60)              # API z IP
LIM_REG = Limiter(5 / 3600, 5)        # registrace: 5 za hodinu z IP
LIM_LOGIN_IP = Limiter(8 / 60, 8)     # neúspěšná přihlášení z IP
LIM_LOGIN_NAME = Limiter(20 / 600, 20)  # neúspěšná přihlášení na jeden účet (proti hádání z mnoha IP)
LIM_TTS = Limiter(3, 400)             # generování hlasu (nové hlášky) z IP – start etapy jich přednačte hodně
LIM_TTS_ALL = Limiter(6, 60)          # generování hlasu celkem
LIM_SAVE = Limiter(1, 10)             # ukládání postupu na účet
LIM_WS = Limiter(1 / 2, 10)           # nová WebSocket spojení (záložní přenos MP) z IP
LIM_ICE = Limiter(1 / 5, 6)           # seznam STUN/TURN serverů pro multiplayer
LIM_TURNUSE = Limiter(1 / 20, 3)      # hlášení spotřeby TURN z IP
LIM_MP = Limiter(1 / 15, 4)           # výsledky multiplayeru na účet
LIM_SCORE = Limiter(1 / 5, 6)         # rekordy módů (drag, drift, letecké závody) na účet
# rekordy módů: (nejmenší, největší hodnota, větší = lepší)
SCORE_MODES = {'drag': (2.0, 60.0, False), 'drift': (1.0, 5e6, True), 'derby': (1.0, 1e6, True), 'air': (20.0, 7200.0, False)}
_lb_cache = {'t': 0, 'v': None}
run_seen = {}                         # (účet, id jízdy) -> čas prvního hlášení – kontrola nereálné vzdálenosti


def load():
    try:
        with open(DB_PATH, encoding='utf-8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return {'users': {}}


def save(db):
    os.makedirs(DATA_DIR, exist_ok=True)
    tmp = DB_PATH + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
    os.replace(tmp, DB_PATH)
    hfsync.touch()


DB = load()
TOK = {}                              # hash tokenu → klíč účtu (rychlé ověření bez procházení všech účtů)
_save_t = [None]                      # odložený zápis DB (časté hlášky jako vzdálenost nebo rekordy)


def tok_rebuild():
    """Index tokenů; staré tokeny v čisté podobě se při tom rovnou převedou na hash."""
    TOK.clear()
    changed = False
    for k, u in DB['users'].items():
        ts = []
        for t in u.get('tokens', []):
            if not t.startswith('h:'):
                t = tok_hash(t)
                changed = True
            ts.append(t)
            TOK[t] = k
        if changed:
            u['tokens'] = ts
    return changed


def save_soon():
    """Zápis do 5 s – kvůli hláškám každých pár sekund se celá databáze nepřepisuje pořád dokola."""
    if _save_t[0] is not None:
        return

    def run():
        with lock:
            _save_t[0] = None
            save(DB)
    _save_t[0] = threading.Timer(5.0, run)
    _save_t[0].daemon = True
    _save_t[0].start()


def merge_backup(tmp):
    """Záloha se stáhla až po startu: doplnit účty a savy, které tu ještě nejsou (nic nepřepisovat)."""
    try:
        with open(os.path.join(tmp, 'leaderboard.json'), encoding='utf-8') as f:
            old = json.load(f)
    except (OSError, ValueError):
        old = {'users': {}}
    with lock:
        for k, u in (old.get('users') or {}).items():
            if k not in DB['users']:
                DB['users'][k] = u
        tok_rebuild()
        save(DB)
    sd = os.path.join(tmp, 'saves')
    if os.path.isdir(sd):
        os.makedirs(SAVE_DIR, exist_ok=True)
        for fn in os.listdir(sd):
            dst = os.path.join(SAVE_DIR, fn)
            if fn.endswith('.json') and not os.path.exists(dst):
                shutil.copyfile(os.path.join(sd, fn), dst)


hfsync.on_late_restore = merge_backup


def save_path(u):
    return os.path.join(SAVE_DIR, hashlib.sha1(u['name'].lower().encode('utf-8')).hexdigest() + '.json')


def hash_pw(pw, salt):
    return hashlib.pbkdf2_hmac('sha256', pw.encode('utf-8'), bytes.fromhex(salt), ITER).hex()


def tok_hash(tok):
    return 'h:' + hashlib.sha256(tok.encode('utf-8')).hexdigest()


RENAME_EVERY = 7 * 24 * 3600          # jméno účtu jde změnit jednou za týden


def public(u):
    return {'name': u['name'], 'bestKm': round(u.get('bestKm', 0), 2), 'mpWins': u.get('mpWins', 0), 'mpGames': u.get('mpGames', 0),
            'runs': u.get('runs', 0), 'renameAt': int(u.get('renamed', 0) + RENAME_EVERY) if u.get('renamed') else 0}


def by_token(tok):
    if not isinstance(tok, str) or not re.match(r'^[0-9a-f]{48}$', tok):
        return None
    th = tok_hash(tok)
    k = TOK.get(th)
    u = DB['users'].get(k) if k else None
    if u and th in u.get('tokens', []):
        return u
    return None


def new_token(u):
    tok = secrets.token_hex(24)
    old = u.get('tokens', [])
    u['tokens'] = (old + [tok_hash(tok)])[-8:]   # max 8 přihlášených zařízení
    for t in old:
        if t not in u['tokens']:
            TOK.pop(t, None)
    TOK[tok_hash(tok)] = u['name'].lower()
    return tok


if tok_rebuild():
    save(DB)


def flush_db():
    with lock:
        if _save_t[0] is not None:
            _save_t[0].cancel()
            _save_t[0] = None
            save(DB)


hfsync.flush_hook = flush_db


class Handler(BaseHTTPRequestHandler):
    server_version = 'PJ'
    sys_version = ''
    timeout = 20                  # pomalá/visící spojení se zavřou
    protocol_version = 'HTTP/1.0'

    def log_message(self, fmt, *args):
        if '/api/' in (self.path or ''):
            return
        super().log_message(fmt, *args)

    def ip(self):
        if TRUST_PROXY:
            xf = self.headers.get('X-Forwarded-For', '')
            if xf:
                return xf.split(',')[-1].strip()[:64]
        return self.client_address[0]

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        host = self.headers.get('Host', '') if self.headers else ''
        ws = (' ws://%s wss://%s' % (host, host)) if HOST_RE.match(host) else ''   # WebSocket na vlastní server (Safari nebere 'self' pro ws)
        self.send_header('Content-Security-Policy', CSP.replace("connect-src 'self'", "connect-src 'self'" + ws))
        super().end_headers()

    def send_error(self, code, message=None, explain=None):
        # krátká chyba bez detailů o serveru
        body = (str(code)).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    # ---------- statické soubory: jen whitelist ----------
    def static_file(self, head):
        p = self.path.split('?', 1)[0].split('#', 1)[0]
        if p in ('/', '/index.html'):
            rel = 'index.html'
        elif JS_RE.match(p):
            rel = p[1:]
        else:
            return self.send_error(404)
        fn = os.path.join(ROOT, *rel.split('/'))
        try:
            with open(fn, 'rb') as f:
                data = f.read()
        except OSError:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', CTYPES[os.path.splitext(fn)[1]])
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        if not head:
            self.wfile.write(data)

    def do_GET(self):
        if not LIM_HTTP.allow(self.ip()):
            return self.send_error(429)
        p = self.path.split('?', 1)[0]
        if p == '/api/leaderboard':
            if not LIM_API.allow(self.ip()):
                return self.reply(429, {'error': 'Moc požadavků, zpomal'})
            return self.leaderboard()
        if p == '/api/tts':
            return self.tts()
        if p == '/ws':   # záložní přenos pro multiplayer
            if not LIM_WS.allow(self.ip()):
                return self.send_error(429)
            q = urllib.parse.parse_qs(self.path.split('?', 1)[1] if '?' in self.path else '')
            return wsrelay.serve(self, (q.get('room') or [''])[0], (q.get('role') or [''])[0])
        if p == '/api/status':   # stav zálohy dat (bez citlivých údajů) – diagnostika hostingu
            if not LIM_API.allow(self.ip()):
                return self.reply(429, {'error': 'Moc požadavků, zpomal'})
            with lock:
                n = len(DB['users'])
            st = dict(hfsync.status())
            for k in ('restoreErr', 'pushErr'):   # ven jen typ chyby, ne celý text
                if st.get(k):
                    st[k] = str(st[k]).split(':', 1)[0][:40]
            return self.reply(200, {'users': n, 'backup': st})
        if p == '/api/ice':
            if not LIM_ICE.allow(self.ip()):
                return self.reply(429, {'error': 'Moc požadavků, zpomal'})
            return self.reply(200, {'iceServers': ice_servers()})
        if p.startswith('/api/'):
            return self.send_error(404)
        return self.static_file(False)

    def do_HEAD(self):
        if not LIM_HTTP.allow(self.ip()):
            return self.send_error(429)
        return self.static_file(True)

    def reply(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def turnuse(self, d, ip):
        if not LIM_TURNUSE.allow(ip):
            return self.reply(429, {'error': 'Moc požadavků'})
        b = d.get('b')
        if not isinstance(b, (int, float)) or b != b or b < 0:
            return self.reply(400, {'error': 'Špatný požadavek'})
        turn_add(min(float(b), 200e6))   # jedno hlášení max 200 MB (za ~minutu hry je to pár MB)
        return self.reply(200, {'ok': True, 'turn': turn_allowed()})

    def leaderboard(self):
        now = time.time()
        c = _lb_cache
        if c['v'] is not None and now - c['t'] < 10:     # žebříček se počítá nejvýš jednou za 10 s
            return self.reply(200, c['v'])
        with lock:
            us = [public(u) for u in DB['users'].values()]
            rally = {}
            for u in DB['users'].values():
                for sid, r in (u.get('rally') or {}).items():
                    rally.setdefault(sid, []).append({'name': u['name'], 't': r['t'], 'crew': r.get('crew', '')})
            sc = {}
            for u in DB['users'].values():
                for mode, keys in (u.get('sc') or {}).items():
                    if mode not in SCORE_MODES:
                        continue
                    for key, r in keys.items():
                        sc.setdefault(mode, {}).setdefault(key, []).append({'name': u['name'], 'v': r['v'], 'x': r.get('x', '')})
        dist = sorted([u for u in us if u['bestKm'] > 0], key=lambda u: -u['bestKm'])[:50]
        wins = sorted([u for u in us if u['mpGames'] > 0], key=lambda u: (-u['mpWins'], u['mpGames']))[:50]
        for sid in rally:
            rally[sid] = sorted(rally[sid], key=lambda r: r['t'])[:30]
        for mode, keys in sc.items():
            hi = SCORE_MODES[mode][2]
            for key in keys:
                keys[key] = sorted(keys[key], key=lambda r: -r['v'] if hi else r['v'])[:30]
        c['t'], c['v'] = now, {'dist': dist, 'wins': wins, 'rally': rally, 'sc': sc, 'players': len(us)}
        self.reply(200, c['v'])

    def do_POST(self):
        ip = self.ip()
        if not LIM_HTTP.allow(ip) or not LIM_API.allow(ip):
            return self.reply(429, {'error': 'Moc požadavků, zpomal'})
        p = self.path.split('?', 1)[0]
        try:
            n = int(self.headers.get('Content-Length') or 0)
            if n < 0:
                raise ValueError
            if n > (SAVE_MAX + 2000 if p == '/api/save' else 4096):
                return self.reply(413, {'error': 'Moc dat'})
            d = json.loads(self.rfile.read(n) or b'{}')
            if not isinstance(d, dict):
                raise ValueError
        except (ValueError, OSError):
            return self.reply(400, {'error': 'Špatný požadavek'})
        if p == '/api/register':     # hashování hesla trvá – mimo hlavní zámek, ať nebrzdí ostatní hráče
            return self.register(d, ip)
        if p == '/api/login':
            return self.login(d, ip)
        with lock:
            if p == '/api/turnuse':  # kolik dat šlo přes TURN (hlídání bezplatného limitu)
                return self.turnuse(d, ip)
            u = by_token(d.get('token'))
            if not u:
                return self.reply(401, {'error': 'Nejsi přihlášený – přihlas se znovu'})
            if p == '/api/me':
                return self.reply(200, public(u))
            if p == '/api/save':     # uložení postupu hry k účtu
                if not LIM_SAVE.allow(u['name'].lower()):
                    return self.reply(429, {'error': 'Ukládáš moc často'})
                data = d.get('data')
                if not isinstance(data, dict):
                    return self.reply(400, {'error': 'Špatná data'})
                raw = json.dumps(data, ensure_ascii=False)
                if len(raw) > SAVE_MAX:
                    return self.reply(413, {'error': 'Moc velký save'})
                os.makedirs(SAVE_DIR, exist_ok=True)
                tmp = save_path(u) + '.tmp'
                with open(tmp, 'w', encoding='utf-8') as f:
                    f.write(raw)
                os.replace(tmp, save_path(u))
                hfsync.touch()
                return self.reply(200, {'ok': True, 't': data.get('t', 0)})
            if p == '/api/load':     # načtení postupu (jiný počítač, nový prohlížeč)
                try:
                    with open(save_path(u), encoding='utf-8') as f:
                        return self.reply(200, {'data': json.load(f)})
                except (OSError, ValueError):
                    return self.reply(200, {'data': None})
            if p == '/api/logout':
                tok = d.get('token')
                th = tok_hash(tok)
                u['tokens'] = [t for t in u.get('tokens', []) if t != th and t != tok]
                TOK.pop(th, None)
                save(DB)
                return self.reply(200, {'ok': True})
            if p == '/api/rename':   # změna jména účtu (jednou za týden); rekordy, postup i přihlášení zůstávají
                return self.rename(u, d)
            if p == '/api/run':      # dojetá vzdálenost (průběžně i po smrti)
                return self.run(u, d)
            if p == '/api/mp':       # výsledek multiplayeru
                if not LIM_MP.allow(u['name'].lower()):
                    return self.reply(429, {'error': 'Moc výsledků za sebou'})
                u['mpGames'] = u.get('mpGames', 0) + 1
                if d.get('win') is True:
                    u['mpWins'] = u.get('mpWins', 0) + 1
                save_soon()
                return self.reply(200, public(u))
            if p == '/api/score':    # rekord módu (drag čas, drift body, letecký čas) – ukládá se nejlepší na trať
                mode = str(d.get('mode', ''))
                if mode not in SCORE_MODES:
                    return self.reply(400, {'error': 'Neznámý mód'})
                if not LIM_SCORE.allow(u['name'].lower()):
                    return self.reply(429, {'error': 'Moc výsledků za sebou'})
                key = str(d.get('key', ''))[:24]
                try:
                    v = float(d.get('v', 0))
                except (TypeError, ValueError):
                    return self.reply(400, {'error': 'v'})
                lo, hi, higher = SCORE_MODES[mode]
                if not re.match(r'^[a-z0-9_-]{1,24}$', key) or not (lo <= v <= hi):
                    return self.reply(400, {'error': 'Neplatný výsledek'})
                ms = u.setdefault('sc', {}).setdefault(mode, {})
                if key not in ms and len(ms) >= 64:
                    return self.reply(400, {'error': 'Neplatná trať'})
                x = re.sub(r'[<>&"\'`\\]', '', str(d.get('x', '')))[:40]
                old = ms.get(key)
                rec = old is None or (v > old['v'] if higher else v < old['v'])
                if rec:
                    ms[key] = {'v': round(v, 3), 'x': x}
                    save_soon()
                return self.reply(200, {'record': rec, **public(u)})
            if p == '/api/rally':    # čas rally etapy (ukládá se nejlepší na etapu)
                sid = str(d.get('stage', ''))[:24]
                try:
                    t = float(d.get('time', 0))
                except (TypeError, ValueError):
                    return self.reply(400, {'error': 'time'})
                if not re.match(r'^[a-z0-9_-]{1,24}$', sid) or not (20.0 <= t <= 7200.0):
                    return self.reply(400, {'error': 'Neplatný čas'})
                rl = u.setdefault('rally', {})
                if sid not in rl and len(rl) >= 64:
                    return self.reply(400, {'error': 'Neplatná etapa'})
                crew = re.sub(r'[<>&"\'`\\]', '', str(d.get('crew', '')))[:40]
                old = rl.get(sid)
                rec = old is None or t < old['t']
                if rec:
                    rl[sid] = {'t': round(t, 3), 'crew': crew}
                    save_soon()
                return self.reply(200, {'record': rec, **public(u)})
        return self.reply(404, {'error': 'Neznámá akce'})

    def run(self, u, d):
        try:
            km = float(d.get('km', 0))
        except (TypeError, ValueError):
            return self.reply(400, {'error': 'km'})
        if km != km:   # NaN
            km = 0.0
        km = max(0.0, min(km, 100000.0))
        rid = d.get('rid')
        changed = False
        now = time.time()
        if isinstance(rid, str) and RID_RE.match(rid):
            key = (u['name'].lower(), rid)
            if len(run_seen) > 20_000:
                for k in [k for k, t in run_seen.items() if now - t > 6 * 3600]:
                    del run_seen[k]
            t0 = run_seen.setdefault(key, now)
            # rozumná horní mez: první hlášení max 3 km, dál nejvýš ~430 km/h (podvržená čísla neprojdou)
            km = min(km, 3.0 + (now - t0) * 0.12)
            if u.get('lastRid') != rid:      # jízda se započítá hned při prvním hlášení (ne až po smrti)
                u['lastRid'] = rid
                u['runs'] = u.get('runs', 0) + 1
                changed = True
        else:
            km = min(km, 3.0)
            if d.get('final'):
                u['runs'] = u.get('runs', 0) + 1
                changed = True
        rec = km > u.get('bestKm', 0)
        if rec:
            u['bestKm'] = km
        if rec or changed:
            save_soon()
        return self.reply(200, {'record': rec, **public(u)})

    # hlášení spolujezdce česky: Piper (offline) nebo jednou z Google překladače, pak z cache
    def tts(self):
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get('q', [''])[0].strip()[:180]
        if not q or not TTS_TEXT_RE.match(q):
            return self.send_error(400)
        os.makedirs(TTS_DIR, exist_ok=True)
        key = hashlib.sha1(q.encode('utf-8')).hexdigest()
        exe, model = piper_paths()
        fn_p = os.path.join(TTS_DIR, 'p3_' + key + '.wav')
        fn_g = os.path.join(TTS_DIR, key + '.mp3')
        fn_s = os.path.join(ROOT, 'ttsseed', 'p3_' + key + '.wav')   # předem namluvené kousky hlášek (Docker build)
        if os.path.exists(fn_s):
            return self.send_audio(fn_s, 'audio/wav', 'male')
        if exe and os.path.exists(fn_p):
            return self.send_audio(fn_p, 'audio/wav', 'male')
        if not exe and os.path.exists(fn_g):
            return self.send_audio(fn_g, 'audio/mpeg', 'female')
        # nová hláška → generování stojí výkon/síť, proto limit a strop velikosti cache
        if not LIM_TTS.allow(self.ip()) or not LIM_TTS_ALL.allow('all'):
            return self.send_error(429)
        try:
            if len(os.listdir(TTS_DIR)) >= TTS_CACHE_MAX:
                return self.send_error(503)
        except OSError:
            return self.send_error(503)
        if exe:     # 1) Piper – skutečný mužský hlas, bez přelaďování
            fn = fn_p
            import subprocess
            try:
                with TTS_LOCK:
                    if not os.path.exists(fn):
                        # trvale běžící piper (model načtený jednou) – jinak jednorázové spuštění
                        if not ttspiper.synth(exe, model, q, fn + '.tmp'):
                            subprocess.run([exe, '--model', model, '--output_file', fn + '.tmp', '--length_scale', '0.85', '--noise_scale', '0.5', '--noise_w', '0.6', '--sentence_silence', '0.18'],
                                           input=q.encode('utf-8'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60, check=True)
                        os.replace(fn + '.tmp', fn)
            except Exception:
                fn = None
            if fn:
                return self.send_audio(fn, 'audio/wav', 'male')
        fn = fn_g
        if not os.path.exists(fn):
            url = 'https://translate.google.com/translate_tts?ie=UTF-8&tl=cs&client=tw-ob&q=' + urllib.parse.quote(q)
            try:
                req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=6) as r:
                    data = r.read(400_000)
                if len(data) < 500:
                    raise ValueError('není mp3')
                with open(fn + '.tmp', 'wb') as f:
                    f.write(data)
                os.replace(fn + '.tmp', fn)
            except Exception:
                return self.send_error(502)
        return self.send_audio(fn, 'audio/mpeg', 'female')

    def send_audio(self, fn, ctype, voice):
        try:
            with open(fn, 'rb') as f:
                data = f.read()
        except OSError:
            return self.send_error(404)
        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('X-Voice', voice)
        self.send_header('Access-Control-Expose-Headers', 'X-Voice')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def rename(self, u, d):
        name = str(d.get('name', '')).strip()
        if not NAME_RE.match(name):
            return self.reply(400, {'error': 'Jméno: 2–16 znaků (písmena, čísla, mezera, _ - .)'})
        if name == u['name']:
            return self.reply(400, {'error': 'Tohle jméno už máš'})
        now = time.time()
        wait = u.get('renamed', 0) + RENAME_EVERY - now
        if wait > 0:
            hours = int(-(-wait // 3600))
            days, hours = hours // 24, hours % 24
            return self.reply(429, {'error': f'Jméno půjde znovu změnit za {days} d {hours} h' if days else f'Jméno půjde znovu změnit za {max(1, hours)} h', 'renameAt': int(now + wait)})
        old, key = u['name'].lower(), name.lower()
        if key != old and key in DB['users']:
            return self.reply(409, {'error': 'Tohle jméno už někdo má'})
        old_save = save_path(u)
        u['name'] = name
        u['renamed'] = int(now)
        if key != old:
            del DB['users'][old]
            DB['users'][key] = u
            for t in u.get('tokens', []):
                TOK[t] = key
            try:
                if os.path.exists(old_save):
                    os.replace(old_save, save_path(u))
            except OSError:
                pass
        save(DB)
        return self.reply(200, public(u))

    def register(self, d, ip):
        name, pw = str(d.get('name', '')).strip(), str(d.get('pass', ''))
        if not NAME_RE.match(name):
            return self.reply(400, {'error': 'Jméno: 2–16 znaků (písmena, čísla, mezera, _ - .)'})
        if len(pw) < 6 or len(pw) > 64:
            return self.reply(400, {'error': 'Heslo musí mít 6–64 znaků'})
        key = name.lower()
        with lock:
            if key in DB['users']:
                return self.reply(409, {'error': 'Tohle jméno už někdo má'})
            if len(DB['users']) >= MAX_USERS:
                return self.reply(503, {'error': 'Registrace jsou teď plné'})
            if not LIM_REG.allow(ip):
                return self.reply(429, {'error': 'Moc registrací – zkus to později'})
        salt = secrets.token_hex(16)
        h = hash_pw(pw, salt)
        with lock:
            if key in DB['users']:   # mezitím ho někdo zabral
                return self.reply(409, {'error': 'Tohle jméno už někdo má'})
            u = {'name': name, 'salt': salt, 'hash': h, 'created': int(time.time()), 'bestKm': 0, 'mpWins': 0, 'mpGames': 0, 'runs': 0}
            DB['users'][key] = u
            tok = new_token(u)
            save(DB)
            out = {'token': tok, **public(u)}
        self.reply(200, out)

    def login(self, d, ip):
        name, pw = str(d.get('name', '')).strip()[:32], str(d.get('pass', ''))[:128]
        key = name.lower()
        # jen zkontrolovat, jestli jsou ještě pokusy (bez odečtu); odečítá se až při chybě
        if not LIM_LOGIN_IP.check(ip) or not LIM_LOGIN_NAME.check(key):
            return self.reply(429, {'error': 'Moc pokusů – zkus to za minutu'})
        with lock:
            u = DB['users'].get(key)
            salt, want = (u['salt'], u['hash']) if u else (DUMMY_SALT, '')
        ok = hmac.compare_digest(hash_pw(pw, salt), want) and u is not None   # i neexistující účet stojí stejně času
        if not ok:
            LIM_LOGIN_IP.allow(ip)
            LIM_LOGIN_NAME.allow(key)
            return self.reply(401, {'error': 'Špatné jméno nebo heslo'})
        with lock:
            if DB['users'].get(key) is not u:
                return self.reply(401, {'error': 'Špatné jméno nebo heslo'})
            tok = new_token(u)
            save(DB)
            out = {'token': tok, **public(u)}
        self.reply(200, out)


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 64
    slots = threading.BoundedSemaphore(128)    # max současných spojení – zbytek se rovnou zavře

    def process_request(self, request, client_address):
        if not self.slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            super().process_request(request, client_address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self.slots.release()

    def handle_error(self, request, client_address):
        pass    # odpojení klientů apod. nevypisovat celé tracebacky


if __name__ == '__main__':
    for st in (sys.stdout, sys.stderr):   # konzole na Windows neumí češtinu → nespadnout
        try:
            st.reconfigure(errors='replace')
        except (AttributeError, ValueError):
            pass
    port = int(sys.argv[1]) if len(sys.argv) > 1 else int(os.environ.get('PORT') or 8765)   # hosting (Railway…) dává port v PORT
    srv = Server(('0.0.0.0', port), Handler)
    hfsync.start()
    if not hfsync.enabled():     # bez zálohy aspoň dopsat odložené změny při vypnutí
        import signal
        try:
            signal.signal(signal.SIGTERM, lambda *_: (flush_db(), sys.exit(0)))
        except (ValueError, OSError):
            pass
    exe, model = piper_paths()
    if exe:   # model hlasu načíst hned při startu (na slabém hostingu to trvá desítky sekund)
        threading.Thread(target=lambda: ttspiper.synth(exe, model, 'Start', os.path.join(DATA_DIR, 'warm.wav'), timeout=120), daemon=True).start()
    print(f'Pouštní jízda běží na http://localhost:{port}  (z jiného PC: http://<IP tohoto PC>:{port})')
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    flush_db()
