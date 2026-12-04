"""Záloha účtů, žebříčku a uložených her do soukromého HF datasetu.

Disk na bezplatném hostingu (Render) se při uspání/restartu smaže, proto:
  - při startu se data stáhnou z datasetu (restore, několik pokusů),
  - každá změna se nahraje do ~8 s (touch), jinak kontrola každé 2 minuty a při vypínání.
  - dokud se obnova nepovede, NIC se nenahrává (prázdná databáze by přepsala zálohu);
    pozdější obnova se sloučí s tím, co mezitím vzniklo (callback on_late_restore).
Aktivní, když je nastaven HF_TOKEN (PJ_HF_DATASET = "jmeno/dataset" je nepovinný, jinak se odvodí z účtu).
Stav zálohy (bez citlivých údajů) vrací status() → /api/status.
"""
import os, shutil, signal, sys, tempfile, threading, time

# token se hledá ve víc proměnných; když je omylem v PJ_HF_DATASET (začíná „hf_“), použije se jako token
# a název datasetu se odvodí z účtu (jmeno/pouste-jizda-data)
_ENV_TOKENS = ['HF_TOKEN', 'HUGGINGFACE_TOKEN', 'HUGGING_FACE_HUB_TOKEN', 'HF_API_TOKEN', 'PJ_HF_TOKEN']
REPO = os.environ.get('PJ_HF_DATASET', '').strip()
TOKEN = next((os.environ.get(k, '').strip() for k in _ENV_TOKENS if os.environ.get(k, '').strip()), '')
_HINT = ''
if REPO.startswith('hf_'):
    if not TOKEN:
        TOKEN = REPO
    REPO = ''
    _HINT = 'token byl v PJ_HF_DATASET – použit jako token, dataset se pojmenoval automaticky'
elif REPO and '/' not in REPO:
    _HINT = 'PJ_HF_DATASET má být ve tvaru jmeno/dataset – doplněno jméno účtu automaticky'
_REPO_AUTO = not REPO or '/' not in REPO
PATTERNS = ['leaderboard.json', 'saves/*.json', 'turn_usage.json']   # turn.json (klíče) se NIKDY nezálohuje
INTERVAL = 120
DEBOUNCE = 8

_lock = threading.Lock()
_wake = threading.Event()
_last = None
_dir = None
_restored = False
on_late_restore = None    # fn(tmp_dir) – server sloučí zálohu stažené později s aktuálními daty
_st = {'restore': None, 'restoreErr': '', 'push': None, 'pushErr': '', 'pushes': 0, 'fails': 0}


def enabled():
    return bool(TOKEN)


def _resolve_repo():
    """Doplní název datasetu podle účtu, kterému patří token."""
    global REPO
    if REPO and '/' in REPO:
        return REPO
    from huggingface_hub import whoami
    user = whoami(token=TOKEN)['name']
    REPO = user + '/' + (REPO or 'pouste-jizda-data')
    return REPO


def status():
    now = time.time()
    ago = lambda t: None if t is None else round(now - t)
    return {'enabled': enabled(), 'tokenSet': bool(TOKEN), 'repoSet': bool(REPO), 'repoAuto': _REPO_AUTO, 'hint': _HINT, 'restored': _restored,
            'restoreAgo': ago(_st['restore']), 'restoreErr': _st['restoreErr'],
            'pushAgo': ago(_st['push']), 'pushErr': _st['pushErr'], 'pushes': _st['pushes'], 'fails': _st['fails'],
            'pending': _last is not None and _dir is not None and _sig(_dir) != _last}


def _err(e):
    s = type(e).__name__ + ': ' + str(e).replace(TOKEN, '***') if TOKEN else type(e).__name__ + ': ' + str(e)
    return s[:300]


def _sig(data_dir):
    out = []
    sd = os.path.join(data_dir, 'saves')
    try:
        saves = sorted(f for f in os.listdir(sd) if f.endswith('.json')) if os.path.isdir(sd) else []
    except OSError:
        saves = []
    for rel in ['leaderboard.json', 'turn_usage.json'] + ['saves/' + f for f in saves]:
        try:
            st = os.stat(os.path.join(data_dir, rel))
            out.append((rel, st.st_size, st.st_mtime_ns))
        except OSError:
            pass
    return tuple(out)


def _download(target):
    from huggingface_hub import create_repo, snapshot_download
    _resolve_repo()
    create_repo(REPO, repo_type='dataset', private=True, exist_ok=True, token=TOKEN)
    os.makedirs(target, exist_ok=True)
    snapshot_download(repo_id=REPO, repo_type='dataset', local_dir=target, token=TOKEN, allow_patterns=PATTERNS)


def restore(data_dir, tries=4):
    """Stáhne zálohu (volat před načtením databáze)."""
    global _last, _dir, _restored
    _dir = data_dir
    if not enabled():
        print('[záloha] vypnuto (chybí HF_TOKEN)', flush=True)
        return
    for i in range(tries):
        try:
            _download(data_dir)
            _restored = True
            _st['restore'] = time.time(); _st['restoreErr'] = ''
            print('[záloha] data obnovena z', REPO, flush=True)
            break
        except Exception as e:
            _st['restoreErr'] = _err(e)
            print('[záloha] obnova selhala (pokus %d):' % (i + 1), _st['restoreErr'], flush=True)
            time.sleep(2 + i * 3)
    _last = _sig(data_dir)


def _late_restore():
    """Obnova se při startu nepovedla → zkusit znovu a sloučit se současnými daty."""
    global _restored
    tmp = tempfile.mkdtemp(prefix='pjrestore')
    try:
        _download(tmp)
        if on_late_restore:
            on_late_restore(tmp)
        _restored = True
        _st['restore'] = time.time(); _st['restoreErr'] = ''
        print('[záloha] pozdní obnova + sloučení OK', flush=True)
    except Exception as e:
        _st['restoreErr'] = _err(e)
        print('[záloha] pozdní obnova selhala:', _st['restoreErr'], flush=True)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def push(reason='změna'):
    global _last
    if not enabled() or not _dir:
        return
    with _lock:
        if not _restored:
            _late_restore()
            if not _restored:
                return
        s = _sig(_dir)
        if s == _last or not s:
            return
        try:
            from huggingface_hub import upload_folder
            upload_folder(folder_path=_dir, repo_id=REPO, repo_type='dataset', token=TOKEN,
                          allow_patterns=PATTERNS, commit_message='záloha (' + reason + ')')
            _last = s
            _st['push'] = time.time(); _st['pushErr'] = ''; _st['pushes'] += 1
            print('[záloha] nahráno (' + reason + ')', flush=True)
        except Exception as e:
            _st['pushErr'] = _err(e); _st['fails'] += 1
            print('[záloha] nahrání selhalo:', _st['pushErr'], flush=True)


flush_hook = None   # server nastaví: zapsat odložené změny před vypnutím


def touch():
    """Data se změnila → nahrát za pár sekund (víc změn najednou = jedno nahrání)."""
    _wake.set()


def start():
    if not enabled():
        return

    def loop():
        while True:
            hit = _wake.wait(INTERVAL)
            if hit:
                time.sleep(DEBOUNCE)
                _wake.clear()
            push()
    threading.Thread(target=loop, daemon=True).start()

    def on_term(signum, frame):
        if flush_hook:
            flush_hook()      # odložené zápisy serveru nejdřív na disk
        push('vypínání')
        sys.exit(0)
    try:
        signal.signal(signal.SIGTERM, on_term)
    except (ValueError, OSError):
        pass
