import os
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'backend'))

from deadlines import (
    load_deadlines,
    save_deadlines,
    add_or_update_deadline,
    delete_deadline,
    toggle_deadline_status,
    _clean_json_output,
    build_extraction_prompt,
    extract_deadlines_heuristically
)

class DeadlinesTests(unittest.TestCase):
    def test_crud_operations(self):
        with tempfile.TemporaryDirectory() as td:
            # Initial state is empty
            self.assertEqual(load_deadlines(td), [])

            # Add deadline
            item = add_or_update_deadline(td, {
                'title': 'Laporan Fisika Dasar',
                'course': 'Fisika 1',
                'deadline': '2026-11-20',
                'time': '23:59',
                'priority': 'tinggi'
            })
            self.assertTrue(item['id'].startswith('dl_'))
            self.assertEqual(item['status'], 'pending')
            self.assertEqual(item['reminder'], 30)
            loaded = load_deadlines(td)
            self.assertEqual(len(loaded), 1)
            self.assertEqual(loaded[0]['title'], 'Laporan Fisika Dasar')
            self.assertEqual(loaded[0]['reminder'], 30)

            # Toggle status
            toggled = toggle_deadline_status(td, item['id'])
            self.assertEqual(toggled['status'], 'completed')
            self.assertEqual(load_deadlines(td)[0]['status'], 'completed')

            # Update existing
            item['title'] = 'Laporan Fisika Lanjutan'
            add_or_update_deadline(td, item)
            self.assertEqual(load_deadlines(td)[0]['title'], 'Laporan Fisika Lanjutan')

            # Delete
            delete_deadline(td, item['id'])
            self.assertEqual(load_deadlines(td), [])

    def test_clean_json_output(self):
        sample = '''
        Berikut hasil ekstraksi tugas yang ditemukan:
        ```json
        [
            {
                "title": "Tugas 1 Pemrograman Web",
                "course": "Pemrograman Web",
                "deadline": "2026-11-25",
                "time": "14:00",
                "description": "Kirim link github",
                "priority": "tinggi"
            },
            {
                "title": "Kuis Basis Data",
                "course": "Basis Data",
                "deadline": "2026-11-30",
                "time": "10:00",
                "description": "Bab Normalisasi",
                "priority": "sedang"
            }
        ]
        ```
        Semoga membantu!
        '''
        results = _clean_json_output(sample)
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0]['title'], 'Tugas 1 Pemrograman Web')
        self.assertEqual(results[0]['deadline'], '2026-11-25')
        self.assertEqual(results[0]['priority'], 'tinggi')
        self.assertEqual(results[1]['title'], 'Kuis Basis Data')

    def test_clean_json_invalid_fallback(self):
        invalid = "Tidak ditemukan tugas apapun."
        results = _clean_json_output(invalid)
        self.assertEqual(results, [])

    def test_build_extraction_prompt(self):
        prompt = build_extraction_prompt("Tugas dikumpul besok", "Cari tugas fisika")
        self.assertIn("Tugas dikumpul besok", prompt)
        self.assertIn("Cari tugas fisika", prompt)
        self.assertIn("YYYY-MM-DD", prompt)

    def test_heuristic_extractor_user_prompt(self):
        import datetime
        ref = datetime.date(2026, 11, 15)
        text = "Laporan praktikum fisika deadline 3 hari lagi jam 23:59, revisi proposal senin depan"
        items = extract_deadlines_heuristically(text, ref_date=ref)
        self.assertEqual(len(items), 2)
        self.assertEqual(items[0]['title'], 'Laporan Praktikum Fisika')
        self.assertEqual(items[0]['course'], 'Fisika')
        self.assertEqual(items[0]['deadline'], '2026-11-18')
        self.assertEqual(items[0]['time'], '23:59')
        self.assertEqual(items[1]['title'], 'Revisi Proposal')
        self.assertEqual(items[1]['deadline'], '2026-11-23')

    def test_heuristic_extractor_dates_and_course(self):
        import datetime
        ref = datetime.date(2026, 11, 15)
        text = "Tugas makalah Kecerdasan Buatan dikumpul jumat depan jam 12:00, kuis Basis Data tanggal 25 jam 10:00"
        items = extract_deadlines_heuristically(text, ref_date=ref)
        self.assertEqual(len(items), 2)
        self.assertIn('Kecerdasan Buatan', items[0]['title'])
        self.assertEqual(items[0]['time'], '12:00')
        self.assertEqual(items[0]['deadline'], '2026-11-20')
        self.assertIn('Basis Data', items[1]['title'])
        self.assertEqual(items[1]['time'], '10:00')
        self.assertEqual(items[1]['deadline'], '2026-11-25')

    def test_clean_json_output_sanitizes_kuliah_course(self):
        sample = '''
        [
            {
                "title": "Perkuliahan Google Meet",
                "course": "Kuliah",
                "deadline": "2026-11-23",
                "time": "16:30",
                "description": "Meet",
                "priority": "sedang"
            }
        ]
        '''
        results = _clean_json_output(sample)
        self.assertEqual(len(results), 1)
        self.assertEqual(results[0]['course'], 'Akademik')
        self.assertEqual(results[0]['reminder'], 60)

    def test_heuristic_extractor_google_meet_lecture(self):
        import datetime
        ref = datetime.date(2026, 11, 21)
        text = "Selamat siang, Bapak & teman-teman 🙏 Mohon izin mengirimkan link google meet untuk perkuliahan hari ini yang dijadwalkan pada jam 16.30-19.29 Link dapat diakses dibawah ini. https://meet.google.com/bfd-ghon-ght"
        items = extract_deadlines_heuristically(text, ref_date=ref)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['title'], 'Perkuliahan Google Meet')
        self.assertEqual(items[0]['course'], 'Akademik')
        self.assertEqual(items[0]['deadline'], '2026-11-21')
        self.assertEqual(items[0]['time'], '16:30')
        self.assertEqual(items[0]['end_time'], '19:29')
        self.assertEqual(items[0]['reminder'], 60)
        self.assertIn('meet.google.com', items[0]['description'])

    def test_conversational_questions_ignored(self):
        import datetime
        ref = datetime.date(2026, 11, 21)
        text = "Jam berapa meet?"
        items = extract_deadlines_heuristically(text, ref_date=ref)
        self.assertEqual(len(items), 0)

    def test_heuristic_conversational_task_prompt(self):
        import datetime
        ref = datetime.date(2026, 11, 23)
        text = "hari ini saya ada tugas uts deadline nya jam 8 tolong buatkan"
        items = extract_deadlines_heuristically(text, ref_date=ref)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['title'], 'Tugas UTS')
        self.assertEqual(items[0]['deadline'], '2026-11-23')
        self.assertEqual(items[0]['time'], '20:00')
        self.assertEqual(items[0]['priority'], 'tinggi')
        self.assertEqual(items[0]['description'], '')

    def test_heuristic_polite_prefix(self):
        import datetime
        ref = datetime.date(2026, 11, 23)
        text = "tolong buatkan tugas uts deadline nya jam 8"
        items = extract_deadlines_heuristically(text, ref_date=ref)
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['title'], 'Tugas UTS')
        self.assertEqual(items[0]['deadline'], '2026-11-24')
        self.assertEqual(items[0]['time'], '20:00')
        self.assertEqual(items[0]['description'], '')

    def test_heuristic_clean_prompt_no_raw_echo_and_word_boundary_course(self):
        import datetime
        ref = datetime.date(2026, 12, 5)
        items1 = extract_deadlines_heuristically(
            "saya ada tugas design thingking dengan tenggat jumat minggu depan tolong dibuatkan jadwalnya",
            ref_date=ref
        )
        self.assertEqual(len(items1), 1)
        self.assertEqual(items1[0]['title'], 'Tugas Design Thingking')
        self.assertEqual(items1[0]['course'], 'Umum')
        self.assertEqual(items1[0]['description'], '')

        items2 = extract_deadlines_heuristically("besok saya ada kerumah temen saya", ref_date=ref)
        self.assertEqual(len(items2), 1)
        self.assertEqual(items2[0]['title'], 'Kerumah Temen Saya')
        self.assertEqual(items2[0]['deadline'], '2026-12-06')
        self.assertEqual(items2[0]['description'], '')

        cleaned = _clean_json_output(
            '[{"title":"Tugas Design Thinking","course":"Umum","deadline":"2026-12-11","time":"23:59","description":"saya ada tugas design thinking dengan tenggat jumat minggu depan tolong dibuatkan jadwalnya","priority":"sedang"}]',
            raw_prompt="saya ada tugas design thinking dengan tenggat jumat minggu depan tolong dibuatkan jadwalnya"
        )
        self.assertEqual(len(cleaned), 1)
        self.assertEqual(cleaned[0]['description'], '')

    def test_server_status_preserves_deadline_extract_result(self):
        import tempfile, shutil, time
        from backend.server import Service
        tmpdir = tempfile.mkdtemp()
        try:
            svc = Service(tmpdir)
            expected = {'deadlines': [{'title': 'UTS'}], 'count': 1}
            job_info = svc.job('deadline_extract', lambda u: expected)
            time.sleep(0.05)
            st = svc.status()
            job = st.get('jobs', {}).get(job_info['job'])
            self.assertIsNotNone(job)
            self.assertEqual(job.get('status'), 'done')
            self.assertEqual(job.get('result'), expected)
        finally:
            shutil.rmtree(tmpdir, ignore_errors=True)

    def test_extract_deadlines_multi_image_heuristic_fallback(self):
        import base64
        from unittest.mock import patch
        from deadlines import extract_deadlines

        fake_b64 = base64.b64encode(b'fakeimg').decode('ascii')
        ocr_outputs = [
            "Link google meet untuk perkuliahan hari ini jam 16.30-19.29 https://meet.google.com/abc-defg-hij",
            "Tugas makalah Kecerdasan Buatan dikumpul besok jam 12:00"
        ]
        call_idx = {'i': 0}

        def fake_ocr(_bytes):
            out = ocr_outputs[call_idx['i']]
            call_idx['i'] += 1
            return out

        with patch('deadlines.extract_text_from_image', side_effect=fake_ocr), \
             patch('deadlines._ask', side_effect=RuntimeError('offline')):
            res = extract_deadlines(
                prompt="Tolong jadwalkan semua dari gambar",
                images=[f"data:image/png;base64,{fake_b64}", f"data:image/png;base64,{fake_b64}"],
                provider="openai",
                model="test"
            )
            self.assertEqual(res['count'], 2)
            titles = [d['title'] for d in res['deadlines']]
            self.assertTrue(any('Meet' in t for t in titles))
            self.assertTrue(any('Kecerdasan Buatan' in t or 'Makalah' in t for t in titles))

if __name__ == '__main__':
    unittest.main()
