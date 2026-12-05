"""Whisper model metadata and download reporting through the Hub's public API."""
import fnmatch
import os
import threading
import time
from pathlib import Path

REPOSITORIES = {
 'maleo-ai/whisper-small-id': ('maleo-ai/whisper-small-id', ['ct2-int8/*'], 'ct2-int8'),
 'maleo-ai/whisper-large-v3-turbo-id': ('maleo-ai/whisper-large-v3-turbo-id', ['ct2-int8/*'], 'ct2-int8'),
 'small': ('Systran/faster-whisper-small', None, ''),
 'medium': ('Systran/faster-whisper-medium', None, ''),
 'turbo': ('mobiuslabsgmbh/faster-whisper-large-v3-turbo', None, ''),
 'large-v3': ('Systran/faster-whisper-large-v3', None, ''),
}
PATTERNS = ['config.json','preprocessor_config.json','model.bin','tokenizer.json','vocabulary.*']
_metadata = {}


def metadata(model):
    if model in _metadata:
        return _metadata[model]
    from huggingface_hub import HfApi
    repo, patterns, subdir = REPOSITORIES[model]
    info = HfApi().model_info(repo, files_metadata=True, timeout=8)
    files = [f for f in info.siblings if any(fnmatch.fnmatch(f.rfilename,p) for p in (patterns or PATTERNS))]
    total = sum(f.size or 0 for f in files)
    _metadata[model] = {'sizeBytes':total, 'revision':info.sha}
    return _metadata[model]


def _cache_dir():
    return os.environ.get('NOTELY_HF_CACHE')


def is_installed(model):
    if model not in REPOSITORIES:
        return False
    repo, patterns, subdir = REPOSITORIES[model]
    patterns = patterns or PATTERNS
    try:
        from huggingface_hub import snapshot_download
        folder = Path(snapshot_download(repo, cache_dir=_cache_dir(), allow_patterns=patterns, local_files_only=True)) / subdir
        has_vocab = (folder / 'tokenizer.json').exists() or any(folder.glob('vocabulary.*'))
        return (folder / 'model.bin').exists() and (folder / 'config.json').exists() and has_vocab
    except Exception:
        return False


def delete_cached_model(model):
    if model not in REPOSITORIES:
        raise ValueError('Model transkripsi tidak dikenal.')
    import shutil
    repo, _, _ = REPOSITORIES[model]
    cache_root = _cache_dir()
    if cache_root:
        hub_dir = Path(cache_root)
    else:
        try:
            from huggingface_hub.constants import HF_HUB_CACHE
            hub_dir = Path(HF_HUB_CACHE)
        except Exception:
            hub_dir = Path.home() / '.cache' / 'huggingface' / 'hub'
    repo_folder = hub_dir / ('models--' + repo.replace('/', '--'))
    if not repo_folder.exists():
        return {'deleted': model, 'freedBytes': 0}
    if repo_folder.is_symlink() or repo_folder.resolve().parent != hub_dir.resolve():
        raise ValueError('Lokasi cache model tidak valid.')
    freed = sum(f.stat().st_size for f in repo_folder.rglob('*') if f.is_file() and not f.is_symlink())
    shutil.rmtree(repo_folder)
    return {'deleted': model, 'freedBytes': freed}


def download(model, progress=None):
    from huggingface_hub import snapshot_download
    from tqdm.auto import tqdm
    repo, patterns, subdir = REPOSITORIES[model]
    cache = _cache_dir()
    patterns = patterns or PATTERNS
    try:
        folder=Path(snapshot_download(repo, cache_dir=cache, allow_patterns=patterns, local_files_only=True))/subdir
        has_vocab = (folder/'tokenizer.json').exists() or any(folder.glob('vocabulary.*'))
        if (folder/'model.bin').exists() and (folder/'config.json').exists() and has_vocab:
            return str(folder)
    except Exception:
        pass
    try:info=metadata(model)
    except Exception:info={'sizeBytes':0,'revision':None}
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
    folder=Path(snapshot_download(repo,cache_dir=cache,revision=info['revision'],allow_patterns=patterns,tqdm_class=Progress))/subdir
    if not (folder/'model.bin').exists():
        raise RuntimeError('Unduhan model belum lengkap.')
    if progress:
        progress({'message':'Unduhan selesai. Memuat model…','model':repo.split('/')[-1],
                  'downloadedBytes':info['sizeBytes'],'totalBytes':info['sizeBytes'],'percent':100})
    return str(folder)
