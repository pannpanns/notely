"""Whisper model metadata and download reporting through the Hub's public API."""
import fnmatch
import os
import threading
import time
from pathlib import Path

REPOSITORIES = {
 'maleo-ai/whisper-small-id': ('maleo-ai/whisper-small-id', ['ct2-int8/*'], 'ct2-int8'),
 'maleo-ai/whisper-large-v3-turbo-id': ('maleo-ai/whisper-large-v3-turbo-id', ['ct2-int8/*'], 'ct2-int8'),
 'cahya/faster-whisper-medium-id': ('cahya/faster-whisper-medium-id', None, ''),
 'Zoont/faster-whisper-large-v3-turbo-int8-ct2': ('Zoont/faster-whisper-large-v3-turbo-int8-ct2', None, ''),
 'small': ('Systran/faster-whisper-small', None, ''),
 'medium': ('Systran/faster-whisper-medium', None, ''),
 'turbo': ('mobiuslabsgmbh/faster-whisper-large-v3-turbo', None, ''),
 'large-v3': ('Systran/faster-whisper-large-v3', None, ''),
}
PATTERNS = ['config.json','preprocessor_config.json','model.bin','tokenizer.json','vocabulary.*']
_metadata = {}


def metadata(model, timeout=3):
    if model in _metadata:
        return _metadata[model]
    from huggingface_hub import HfApi
    repo, patterns, subdir = REPOSITORIES[model]
    info = HfApi().model_info(repo, files_metadata=True, timeout=timeout)
    files = [f for f in info.siblings if any(fnmatch.fnmatch(f.rfilename,p) for p in (patterns or PATTERNS))]
    total = sum(f.size or 0 for f in files)
    _metadata[model] = {'sizeBytes':total, 'revision':info.sha}
    return _metadata[model]


class DownloadCancelled(RuntimeError):
    pass


def _cache_dir():
    return os.environ.get('NOTELY_HF_CACHE')


def _hub_dir():
    cache_root = _cache_dir()
    if cache_root:
        return Path(cache_root)
    try:
        from huggingface_hub.constants import HF_HUB_CACHE
        return Path(HF_HUB_CACHE)
    except Exception:
        return Path.home() / '.cache' / 'huggingface' / 'hub'


def _is_valid_model_folder(folder):
    if not folder.is_dir():
        return False
    model_bin = folder / 'model.bin'
    config_json = folder / 'config.json'
    if not (model_bin.is_file() and config_json.is_file()):
        return False
    try:
        if model_bin.stat().st_size <= 0:
            return False
    except OSError:
        return False
    return (folder / 'tokenizer.json').is_file() or any(folder.glob('vocabulary.*'))


def find_cached_folder(model):
    if model not in REPOSITORIES:
        return None
    repo, patterns, subdir = REPOSITORIES[model]
    patterns = patterns or PATTERNS
    # 1. Direct snapshot scan: finds models downloaded with a commit SHA even when refs/main is absent.
    snapshots_dir = _hub_dir() / ('models--' + repo.replace('/', '--')) / 'snapshots'
    if snapshots_dir.is_dir():
        try:
            snaps = sorted([p for p in snapshots_dir.iterdir() if p.is_dir()],
                           key=lambda p: p.stat().st_mtime, reverse=True)
        except OSError:
            snaps = []
        for snap in snaps:
            candidate = (snap / subdir) if subdir else snap
            if _is_valid_model_folder(candidate):
                return str(candidate)
    # 2. Fallback to huggingface_hub local cache resolver.
    try:
        from huggingface_hub import snapshot_download
        folder = Path(snapshot_download(repo, cache_dir=_cache_dir(), allow_patterns=patterns, local_files_only=True))
        candidate = (folder / subdir) if subdir else folder
        if _is_valid_model_folder(candidate):
            return str(candidate)
    except Exception:
        pass
    return None


def is_installed(model):
    return find_cached_folder(model) is not None


def delete_cached_model(model):
    if model not in REPOSITORIES:
        raise ValueError('Model transkripsi tidak dikenal.')
    import shutil
    repo, _, _ = REPOSITORIES[model]
    hub_dir = _hub_dir()
    repo_slug = 'models--' + repo.replace('/', '--')
    repo_folder = hub_dir / repo_slug
    lock_folder = hub_dir / '.locks' / repo_slug
    freed = 0
    if repo_folder.exists():
        if repo_folder.is_symlink() or repo_folder.resolve().parent != hub_dir.resolve():
            raise ValueError('Lokasi cache model tidak valid.')
        freed = sum(f.stat().st_size for f in repo_folder.rglob('*') if f.is_file() and not f.is_symlink())
        last_err = None
        for _ in range(6):
            try:
                shutil.rmtree(repo_folder)
                last_err = None
                break
            except OSError as exc:
                last_err = exc
                time.sleep(0.25)
        if last_err is not None and repo_folder.exists():
            shutil.rmtree(repo_folder, ignore_errors=True)
    if lock_folder.exists() and not lock_folder.is_symlink():
        shutil.rmtree(lock_folder, ignore_errors=True)
    return {'deleted': model, 'freedBytes': freed}


def download(model, progress=None, cancel_event=None):
    from huggingface_hub import snapshot_download
    from tqdm.auto import tqdm
    repo, patterns, subdir = REPOSITORIES[model]
    cache = _cache_dir()
    patterns = patterns or PATTERNS
    cached = find_cached_folder(model)
    if cached:
        return cached
    if cancel_event and cancel_event.is_set():
        raise DownloadCancelled('Unduhan dibatalkan oleh pengguna.')
    try:info=metadata(model)
    except Exception:info={'sizeBytes':0,'revision':None}
    if cancel_event and cancel_event.is_set():
        raise DownloadCancelled('Unduhan dibatalkan oleh pengguna.')
    lock=threading.RLock()
    report={'downloaded':0,'transfer':0,'lastTransfer':0,'time':time.monotonic(),'speed':0}
    class Progress(tqdm):
        def __init__(self,*args,**kwargs):
            self.byte_bar=kwargs.get('unit')=='B'
            self.transfer_bar='transfer' in kwargs.get('name','') or kwargs.get('desc')=='Downloading bytes'
            self.observed=kwargs.get('initial',0)
            kwargs.pop('name',None)
            kwargs['disable']=True
            super().__init__(*args,**kwargs)
        def update(self,n=1):
            if cancel_event and cancel_event.is_set():
                raise DownloadCancelled('Unduhan dibatalkan oleh pengguna.')
            self.observed+=n or 0
            if self.byte_bar and progress:
                with lock:
                    report['transfer' if self.transfer_bar else 'downloaded']=max(0,self.observed)
                    now=time.monotonic()
                    dt=now-report['time']
                    if dt>=.3:
                        report['speed']=max(0,report['transfer']-report['lastTransfer'])/dt
                        report['time'],report['lastTransfer']=now,report['transfer']
                        done=min(report['downloaded'],info['sizeBytes'])
                        total=info['sizeBytes'];speed=report['speed']
                        progress({'message':'Mengunduh model transkripsi','model':repo.split('/')[-1],
                                  'downloadedBytes':done,'totalBytes':total,'bytesPerSecond':speed,
                                  'percent':min(99.9,done*100/total) if total else None,
                                  'etaSeconds':(total-done)/speed if speed else None,'sampledAt':time.time()})
            return super().update(n)
    if progress:
        progress({'message':'Menyiapkan unduhan transkripsi','model':repo.split('/')[-1],
                  'downloadedBytes':0,'totalBytes':info['sizeBytes'],'percent':0})
    try:
        folder=Path(snapshot_download(repo,cache_dir=cache,revision=info['revision'],allow_patterns=patterns,tqdm_class=Progress))/subdir
        if cancel_event and cancel_event.is_set():
            raise DownloadCancelled('Unduhan dibatalkan oleh pengguna.')
    except DownloadCancelled:
        try:delete_cached_model(model)
        except Exception:pass
        raise
    except Exception:
        if cancel_event and cancel_event.is_set():
            try:delete_cached_model(model)
            except Exception:pass
            raise DownloadCancelled('Unduhan dibatalkan oleh pengguna.')
        raise
    if not (folder/'model.bin').exists():
        raise RuntimeError('Unduhan model belum lengkap.')
    if progress:
        progress({'message':'Unduhan selesai. Memuat model…','model':repo.split('/')[-1],
                  'downloadedBytes':info['sizeBytes'],'totalBytes':info['sizeBytes'],'percent':100})
    return str(folder)
