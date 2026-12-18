"""Ollama catalog and byte-based, multi-layer download telemetry."""
import json
import time
import urllib.request
import urllib.error
from providers import ollama_base
from concurrent.futures import ThreadPoolExecutor

BASE = 'http://127.0.0.1:11434/api'
CATALOG = [
    # Flagship / Paling Cerdas (14B)
    {'id': 'qwen2.5:14b', 'name': 'Qwen 2.5 (14B)', 'tier': '14B', 'category': 'flagship', 'ramRec': '16 GB+', 'vramRec': '8–12 GB', 'estimatedBytes': 8_990_000_000, 'description': 'Model cerdas kelas atas untuk analisis mendalam, pemahaman konteks luas, dan ringkasan sangat detail.'},
    {'id': 'deepseek-r1:14b', 'name': 'DeepSeek-R1 (14B)', 'tier': '14B', 'category': 'flagship', 'ramRec': '16 GB+', 'vramRec': '8–12 GB', 'estimatedBytes': 8_990_000_000, 'description': 'Model penalaran (reasoning) mutakhir dengan pemikiran mendalam langkah-demi-langkah.'},
    # Seimbang & Populer (7B–9B)
    {'id': 'qwen3:8b', 'name': 'Qwen 3 (8B)', 'tier': '8B', 'category': 'balanced', 'ramRec': '8–16 GB', 'vramRec': '5–6 GB', 'estimatedBytes': 5_230_000_000, 'description': 'Generasi terbaru Qwen 3: sangat pintar & cepat untuk ringkasan Bahasa Indonesia mendalam di GPU 6 GB.'},
    {'id': 'gemma4:latest', 'name': 'Google Gemma 4', 'tier': 'E4B', 'category': 'balanced', 'ramRec': '8–16 GB', 'vramRec': '6–8 GB', 'estimatedBytes': 6_580_000_000, 'description': 'Model generasi tercanggih Google Gemma 4 dengan kecerdasan dan penalaran mutakhir.'},
    {'id': 'qwen2.5:7b', 'name': 'Qwen 2.5 (7B)', 'tier': '7B', 'category': 'balanced', 'ramRec': '8–16 GB', 'vramRec': '4–6 GB', 'estimatedBytes': 4_680_000_000, 'description': 'Model terbaik untuk bahasa Indonesia dan ringkasan rekaman panjang yang sangat rinci.'},
    {'id': 'deepseek-r1:8b', 'name': 'DeepSeek-R1 (8B)', 'tier': '8B', 'category': 'balanced', 'ramRec': '8–16 GB', 'vramRec': '6–8 GB', 'estimatedBytes': 5_230_000_000, 'description': 'Model penalaran cerdas DeepSeek-R1 yang dioptimalkan untuk perangkat laptop dan PC harian.'},
    {'id': 'gemma2:9b', 'name': 'Google Gemma 2 (9B)', 'tier': '9B', 'category': 'balanced', 'ramRec': '8–16 GB', 'vramRec': '6–8 GB', 'estimatedBytes': 5_440_000_000, 'description': 'Model unggulan Google dengan akurasi dan penalaran mendalam.'},
    {'id': 'llama3.1:8b', 'name': 'Meta Llama 3.1 (8B)', 'tier': '8B', 'category': 'balanced', 'ramRec': '8–16 GB', 'vramRec': '6–8 GB', 'estimatedBytes': 4_920_000_000, 'description': 'Model komprehensif Meta untuk analisis materi dan pemahaman konteks luas.'},
    # Ringan & Cepat (1.7B–4B)
    {'id': 'qwen3:4b', 'name': 'Qwen 3 (4B)', 'tier': '4B', 'category': 'light', 'ramRec': '8 GB', 'vramRec': '3–4 GB', 'estimatedBytes': 2_500_000_000, 'description': 'Rekomendasi utama Bahasa Indonesia: jauh lebih cepat & ringkas (~2,3 GB) namun tetap sangat cerdas.'},
    {'id': 'qwen3:1.7b', 'name': 'Qwen 3 (1.7B)', 'tier': '1.7B', 'category': 'light', 'ramRec': '4–8 GB', 'vramRec': '2 GB / iGPU', 'estimatedBytes': 1_360_000_000, 'description': 'Model Qwen 3 super cepat (~1,3 GB) untuk ringkasan instan di laptop harian tanpa menunggu lama.'},
    {'id': 'gemma4:e2b', 'name': 'Google Gemma 4 (E2B)', 'tier': 'E2B', 'category': 'light', 'ramRec': '8 GB', 'vramRec': '4 GB / iGPU', 'estimatedBytes': 4_590_000_000, 'description': 'Versi efisien Google Gemma 4 untuk kinerja cepat dan hemat konsumsi daya laptop.'},
    {'id': 'gemma3:4b', 'name': 'Google Gemma 3 (4B)', 'tier': '4B', 'category': 'light', 'ramRec': '8 GB', 'vramRec': '3–4 GB', 'estimatedBytes': 3_350_000_000, 'description': 'Model Google Gemma 3 yang sangat cerdas, penalaran tinggi, dan hemat ruang.'},
    {'id': 'llama3.2:3b', 'name': 'Meta Llama 3.2 (3B)', 'tier': '3B', 'category': 'light', 'ramRec': '4–8 GB', 'vramRec': '2–4 GB', 'estimatedBytes': 2_020_000_000, 'description': 'Model generasi baru Meta: sangat cepat, cerdas, dan efisien untuk laptop.'},
    {'id': 'qwen3.5:4b', 'name': 'Qwen 3.5 (4B)', 'tier': '4B', 'category': 'light', 'ramRec': '8 GB', 'vramRec': '3–4 GB', 'estimatedBytes': 3_400_000_000, 'description': 'Pilihan utama yang seimbang untuk merangkum materi dan rekaman harian.'},
    {'id': 'qwen3.5:2b', 'name': 'Qwen 3.5 (2B)', 'tier': '2B', 'category': 'light', 'ramRec': '4–8 GB', 'vramRec': '2–3 GB', 'estimatedBytes': 2_700_000_000, 'description': 'Lebih hemat memori untuk laptop atau perangkat dengan RAM terbatas.'},
    {'id': 'qwen2.5:3b', 'name': 'Qwen 2.5 (3B)', 'tier': '3B', 'category': 'light', 'ramRec': '4–8 GB', 'vramRec': '2 GB / iGPU', 'estimatedBytes': 1_900_000_000, 'description': 'Model stabil yang kompatibel untuk kebutuhan ringkasan standar.'},
    {'id': 'qwen2.5:1.5b', 'name': 'Qwen 2.5 (1.5B)', 'tier': '1.5B', 'category': 'light', 'ramRec': '4 GB', 'vramRec': 'Terintegrasi / 1 GB+', 'estimatedBytes': 1_000_000_000, 'description': 'Model ultra-ringan (~1 GB) untuk perangkat dengan sumber daya paling minim.'},
]
_cache = {}


def read_json(url, timeout=8):
    with urllib.request.urlopen(url, timeout=timeout) as response:
        return json.load(response)


def manifest(model):
    # Catalog is allowlisted. Never construct a remote URL from arbitrary input.
    if model not in {m['id'] for m in CATALOG}:
        return {}
    if model in _cache and time.monotonic() - _cache[model][0] < 3600:
        return _cache[model][1]
    name, tag = model.split(':', 1)
    url = f'https://registry.ollama.ai/v2/library/{name}/manifests/{tag}'
    req = urllib.request.Request(url, headers={'Accept': 'application/vnd.docker.distribution.manifest.v2+json'})
    with urllib.request.urlopen(req, timeout=6) as response:
        data = json.load(response)
    layers = {x['digest']: int(x['size']) for x in data.get('layers', []) + [data.get('config', {})] if x.get('digest') and x.get('size')}
    _cache[model] = (time.monotonic(), layers)
    return layers


def catalog():
    connected, error, installed = True, '', {}
    try:
        installed = {x['name']: x for x in read_json(ollama_base() + '/api/tags').get('models', [])}
    except Exception:
        connected, error = False, 'Ollama belum terhubung. Pasang dan jalankan Ollama, lalu periksa kembali.'
    def entry(model):
        result = dict(model, installed=model['id'] in installed, sizeBytes=model['estimatedBytes'], sizeSource='estimate')
        try:
            layers = manifest(model['id'])
            if layers:
                result.update(sizeBytes=sum(layers.values()), sizeSource='registry')
        except Exception:
            pass  # Offline catalog stays usable and estimates remain labelled.
        if model['id'] in installed:
            result.update(sizeBytes=installed[model['id']].get('size', result['sizeBytes']), sizeSource='installed')
        return result
    with ThreadPoolExecutor(max_workers=5) as pool:
        entries = list(pool.map(entry, CATALOG))
    for name, item in installed.items():
        if name not in {x['id'] for x in entries}:
            entries.append(dict(id=name, name=name, tier='Lokal', category='installed', ramRec='-', vramRec='-', description='Model terpasang di Ollama.', installed=True, sizeBytes=item.get('size', 0), sizeSource='installed'))
    return {'connected': connected, 'message': error, 'models': entries}


class DownloadProgress:
    def __init__(self, model, layers=None, clock=time.monotonic):
        self.model, self.layers, self.done = model, dict(layers or {}), {}
        self.clock = clock
        self.last_time = clock()
        self.last_done, self.speed = 0, 0

    def feed(self, event):
        digest = event.get('digest')
        if digest and event.get('total'):
            self.layers[digest] = int(event['total'])
            value = max(0, int(event.get('completed', 0)))
            self.done[digest] = min(value, self.layers[digest])
        completed, total = sum(self.done.values()), sum(self.layers.values())
        now = self.clock()
        elapsed = now - self.last_time
        # First event of each layer may represent a resumed/cached blob, not traffic.
        if digest and digest == getattr(self, 'last_digest', None) and elapsed >= .2:
            self.speed = max(0, completed - self.last_done) / elapsed
        elif digest != getattr(self, 'last_digest', None):
            self.speed = 0
        if elapsed >= .2 or digest != getattr(self, 'last_digest', None):
            self.last_time, self.last_done = now, completed
        self.last_digest = digest
        success = event.get('status') == 'success'
        if success:
            completed = total
            self.speed = 0
        return {'message': event.get('status', 'Mengunduh model'), 'model': self.model,
                'downloadedBytes': completed, 'totalBytes': total,
                'bytesPerSecond': self.speed, 'sampledAt': time.time(),
                'percent': (100 if success else min(99.9, completed * 100 / total)) if total else None,
                'etaSeconds': max(0, total-completed) / self.speed if self.speed else None}


def cleanup_partial_ollama(model):
    import os
    from pathlib import Path
    try:
        delete_model(model)
    except Exception:
        pass
    root = os.environ.get('NOTELY_MODEL_ROOT')
    if not root:
        return
    blobs = Path(root) / 'ollama' / 'blobs'
    if not blobs.is_dir():
        return
    for item in blobs.glob('*-partial*'):
        try:
            if item.is_file() and not item.is_symlink():
                item.unlink(missing_ok=True)
        except OSError:
            pass


def pull_model(model, update, cancel_event=None):
    if model not in {x['id'] for x in CATALOG}:
        raise ValueError('Pilih model dari katalog unduhan lokal.')
    if cancel_event and cancel_event.is_set():
        raise RuntimeError('Unduhan dibatalkan oleh pengguna.')
    try:
        layers = manifest(model)
    except Exception:
        layers = {}
    tracker = DownloadProgress(model, layers)
    update(tracker.feed({'status': 'Menghubungkan ke Ollama'}))
    req = urllib.request.Request(ollama_base() + '/api/pull', data=json.dumps({'model': model, 'stream': True}).encode(), headers={'Content-Type': 'application/json'})
    success = False
    try:
        with urllib.request.urlopen(req, timeout=3600) as response:
            for line in response:
                if cancel_event and cancel_event.is_set():
                    response.close()
                    cleanup_partial_ollama(model)
                    raise RuntimeError('Unduhan dibatalkan oleh pengguna.')
                if not line.strip():
                    continue
                event = json.loads(line)
                if event.get('error'):
                    raise RuntimeError(str(event['error'])[:250])
                update(tracker.feed(event))
                success = success or event.get('status') == 'success'
    except urllib.error.HTTPError as exc:
        code=exc.code;exc.close()
        if code==404:raise RuntimeError('Model tidak tersedia pada registry Ollama. Pilih model lain dari katalog.') from None
        raise RuntimeError(f'Ollama gagal mengunduh model (HTTP {code}). Periksa versi Ollama, koneksi dan ruang disk.') from None
    except (urllib.error.URLError, TimeoutError) as exc:
        if cancel_event and cancel_event.is_set():
            cleanup_partial_ollama(model)
            raise RuntimeError('Unduhan dibatalkan oleh pengguna.') from None
        raise RuntimeError('Unduhan terputus atau Ollama belum berjalan. Periksa koneksi dan coba lagi; Ollama dapat menggunakan data parsial.') from exc
    except Exception:
        if cancel_event and cancel_event.is_set():
            cleanup_partial_ollama(model)
        raise
    if cancel_event and cancel_event.is_set():
        cleanup_partial_ollama(model)
        raise RuntimeError('Unduhan dibatalkan oleh pengguna.')
    if not success:
        raise RuntimeError('Aliran unduhan terputus sebelum model selesai diverifikasi. Coba unduh kembali.')
    return {'model': model}


def delete_model(model):
    installed=read_json(ollama_base()+'/api/tags').get('models',[])
    if model not in {x.get('name') for x in installed}:raise ValueError('Model tidak ditemukan di penyimpanan aktif Notely.')
    req=urllib.request.Request(ollama_base()+'/api/delete',data=json.dumps({'model':model}).encode(),headers={'Content-Type':'application/json'},method='DELETE')
    with urllib.request.urlopen(req,timeout=60) as response:response.read()
    return {'deleted':model}
