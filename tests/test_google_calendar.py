import json
import tempfile
import unittest
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'backend'))

from google_calendar import (
    get_config,
    save_config,
    get_tokens,
    save_tokens,
    get_status,
    disconnect,
    import_credentials_json
)

class GoogleCalendarTests(unittest.TestCase):
    def test_config_and_status(self):
        with tempfile.TemporaryDirectory() as td:
            # Default status when empty
            status = get_status(td)
            self.assertFalse(status['connected'])
            self.assertEqual(status['email'], '')
            self.assertTrue(status['autoSync'])
            self.assertFalse(status['dismissPrompt'])

            # Save config
            save_config(td, {
                'clientId': 'test_client_id.apps.googleusercontent.com',
                'clientSecret': 'test_client_secret',
                'autoSync': False,
                'dismissPrompt': True
            })
            cfg = get_config(td)
            self.assertEqual(cfg['clientId'], 'test_client_id.apps.googleusercontent.com')
            self.assertFalse(cfg['autoSync'])
            self.assertTrue(cfg['dismissPrompt'])

            # Tokens simulation
            save_tokens(td, {
                'access_token': 'ya29.sample',
                'refresh_token': '1//sample_refresh',
                'email': 'mahasiswa@gmail.com',
                'expires_at': 9999999999
            })
            status2 = get_status(td)
            self.assertTrue(status2['connected'])
            self.assertEqual(status2['email'], 'mahasiswa@gmail.com')
            self.assertEqual(status2['preferredMode'], 'oauth')
            self.assertFalse(status2['autoSync'])
            self.assertTrue(status2['dismissPrompt'])

            # Disconnect
            disconnect(td)
            status3 = get_status(td)
            self.assertFalse(status3['connected'])
            self.assertEqual(status3['email'], '')
            self.assertEqual(status3['preferredMode'], 'web')

    def test_delete_event(self):
        from google_calendar import delete_event_from_google_calendar
        with tempfile.TemporaryDirectory() as td:
            # Should safely ignore direct_ or demo_ or not connected without error
            delete_event_from_google_calendar(td, 'direct_123456')
            delete_event_from_google_calendar(td, '')

    def test_import_credentials_json(self):
        with tempfile.TemporaryDirectory() as td:
            sample_gcp_json = {
                "installed": {
                    "client_id": "78910-xyz.apps.googleusercontent.com",
                    "project_id": "notely-calendar",
                    "auth_uri": "https://accounts.google.com/o/oauth2/auth",
                    "token_uri": "https://oauth2.googleapis.com/token",
                    "client_secret": "GOCSPX-secret123"
                }
            }
            res = import_credentials_json(td, json.dumps(sample_gcp_json))
            self.assertTrue(res['success'])
            self.assertEqual(res['clientId'], "78910-xyz.apps.googleusercontent.com")
            self.assertTrue(res['hasSecret'])

            cfg = get_config(td)
            self.assertEqual(cfg['clientId'], "78910-xyz.apps.googleusercontent.com")
            self.assertEqual(cfg['clientSecret'], "GOCSPX-secret123")

    def test_sync_event_generation(self):
        from google_calendar import sync_event_to_google_calendar
        with tempfile.TemporaryDirectory() as td:
            item = {
                'id': 'dl_test_1',
                'title': 'Tugas Praktikum Jaringan Komputer',
                'course': 'Jarkom',
                'deadline': '2026-11-20',
                'time': '23:59',
                'description': 'Laporan bab 3 format PDF',
                'priority': 'tinggi'
            }
            res = sync_event_to_google_calendar(td, item)
            self.assertTrue(res['success'])
            self.assertTrue(res['gcal_event_id'].startswith('direct_'))
            self.assertIn('calendar.google.com/calendar/render', res['htmlLink'])
            self.assertIn('Tugas%20Praktikum', res['htmlLink'])

    def test_pull_events_disconnected(self):
        from google_calendar import pull_events_from_google_calendar
        with tempfile.TemporaryDirectory() as td:
            res = pull_events_from_google_calendar(td)
            self.assertFalse(res['success'])
            self.assertEqual(res['imported'], 0)

    def test_pull_events_etag_not_modified(self):
        import io
        import urllib.error
        from unittest.mock import patch
        from google_calendar import pull_events_from_google_calendar, _clear_pull_etag
        with tempfile.TemporaryDirectory() as td:
            _clear_pull_etag(td)
            save_tokens(td, {
                'access_token': 'ya29.sample',
                'refresh_token': '1//sample_refresh',
                'email': 'mahasiswa@gmail.com',
                'expires_at': 9999999999
            })
            class FakeResp:
                headers = {'ETag': '"etag-v1"'}
                def read(self): return b'{"etag":"\\"etag-v1\\"","items":[]}'
                def __enter__(self): return self
                def __exit__(self, *a): return False
            seen_headers = []
            def fake_urlopen(req, timeout=12):
                seen_headers.append(dict(req.header_items()))
                if len(seen_headers) == 1:
                    return FakeResp()
                raise urllib.error.HTTPError(req.full_url, 304, 'Not Modified', {}, io.BytesIO(b''))
            with patch('google_calendar.urllib.request.urlopen', side_effect=fake_urlopen):
                r1 = pull_events_from_google_calendar(td)
                r2 = pull_events_from_google_calendar(td)
            self.assertTrue(r1['success'])
            self.assertTrue(r2['success'])
            self.assertTrue(r2.get('notModified'))
            self.assertEqual(seen_headers[1].get('If-none-match'), '"etag-v1"')


if __name__ == '__main__':
    unittest.main()
