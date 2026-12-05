import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'backend/engine'))
from model_download import download, is_installed, delete_cached_model, find_cached_folder, DownloadCancelled

class ModelDownloadTests(unittest.TestCase):
    def test_cached_model_works_without_network(self):
        with tempfile.TemporaryDirectory() as tmp:
            for name in ['model.bin','config.json','tokenizer.json']:
                (Path(tmp)/name).write_text('cached')
            with patch.dict('os.environ', {'NOTELY_HF_CACHE': tmp}), patch('huggingface_hub.snapshot_download',return_value=tmp), patch('model_download.metadata',side_effect=AssertionError('network not allowed')):
                self.assertEqual(download('small'),tmp)

    def test_snapshot_without_refs_main_is_detected_offline(self):
        with tempfile.TemporaryDirectory() as tmp:
            snap = Path(tmp) / 'models--maleo-ai--whisper-large-v3-turbo-id' / 'snapshots' / '4bf82e4e' / 'ct2-int8'
            snap.mkdir(parents=True)
            for name in ['model.bin', 'config.json', 'vocabulary.json']:
                (snap / name).write_text('cached-data')
            with patch.dict('os.environ', {'NOTELY_HF_CACHE': tmp}), patch('huggingface_hub.snapshot_download', side_effect=AssertionError('must not need refs/main')):
                self.assertTrue(is_installed('maleo-ai/whisper-large-v3-turbo-id'))
                self.assertEqual(find_cached_folder('maleo-ai/whisper-large-v3-turbo-id'), str(snap))
                self.assertEqual(download('maleo-ai/whisper-large-v3-turbo-id'), str(snap))

    def test_cancel_download_aborts_and_deletes_partial_cache(self):
        import threading
        with tempfile.TemporaryDirectory() as tmp:
            repo_dir = Path(tmp) / 'models--Systran--faster-whisper-small'
            ev = threading.Event()
            def snapshot(repo, **kwargs):
                if kwargs.get('local_files_only'):
                    raise FileNotFoundError()
                (repo_dir / 'blobs').mkdir(parents=True, exist_ok=True)
                (repo_dir / 'blobs' / 'partial.incomplete').write_text('partial-bytes')
                cls = kwargs['tqdm_class']
                bar = cls(unit='B', name='huggingface_hub.snapshot_download', total=100)
                ev.set()
                bar.update(25)
                return str(repo_dir)
            with patch.dict('os.environ', {'NOTELY_HF_CACHE': tmp}), patch('huggingface_hub.snapshot_download', side_effect=snapshot), patch('model_download.metadata', return_value={'sizeBytes': 100, 'revision': 'rev1'}):
                with self.assertRaises(DownloadCancelled):
                    download('small', cancel_event=ev)
            self.assertFalse(repo_dir.exists())

    def test_is_installed_and_delete_cached_model(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo_dir = Path(tmp) / 'models--Systran--faster-whisper-small'
            snap = repo_dir / 'snapshots' / 'abc123'
            snap.mkdir(parents=True)
            for name in ['model.bin', 'config.json', 'vocabulary.txt']:
                (snap / name).write_text('cached')
            with patch.dict('os.environ', {'NOTELY_HF_CACHE': tmp}):
                self.assertTrue(is_installed('small'))
                res = delete_cached_model('small')
                self.assertEqual(res['deleted'], 'small')
                self.assertGreater(res['freedBytes'], 0)
                self.assertFalse(repo_dir.exists())

    def test_download_byte_progress_is_forwarded(self):
        events=[]
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp)/'model.bin').write_text('model')
            def snapshot(repo,**kwargs):
                if kwargs.get('local_files_only'):raise FileNotFoundError()
                cls=kwargs['tqdm_class']
                transfer=cls(unit='B',name='huggingface_hub.snapshot_download.transfer',total=100)
                reconstructed=cls(unit='B',name='huggingface_hub.snapshot_download',total=100)
                transfer.update(50);reconstructed.update(50)
                return tmp
            with patch('huggingface_hub.snapshot_download',side_effect=snapshot),patch('model_download.metadata',return_value={'sizeBytes':100,'revision':'commit'}),patch('model_download.time.monotonic',side_effect=[0,1,2]):
                self.assertEqual(download('small',events.append),tmp)
            self.assertTrue(any(x.get('downloadedBytes')==50 for x in events))
            self.assertEqual(events[-1]['percent'],100)

if __name__=='__main__':unittest.main()
