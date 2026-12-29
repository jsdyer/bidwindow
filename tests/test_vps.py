from datetime import datetime, timezone
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
import challenges
import vps_recovery as v
from vps_receipt import receive


class ReceiptTests(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.file = Path(tmp.name)/'challenges.json'
        self.enterContext(patch.object(challenges, 'TARGET', self.file))
        self.enterContext(patch.object(challenges, 'FIRST', 2025))
        clock = self.enterContext(patch.object(v, 'datetime', wraps=datetime))
        clock.now.return_value = datetime(2026,12,29,1,tzinfo=timezone.utc)
        self.stamp = '2026-12-29T00:50:00Z'
        self.rows = {str(y):[dict(item=str(y), name='Public title', file='PR', date=str(y)+'-01-01',
                                 kind='Order')] for y in (2025,2026)}
        self.file.write_text(json.dumps(dict(checked='2026-12-13',years=self.rows)))
        with patch.object(challenges, 'get_year', side_effect=lambda y:self.rows[str(y)]):
            self.evidence = v.collect()

    def test_confirmation_is_scoped_and_contains_no_case_fields(self):
        self.assertNotIn('Public title',json.dumps(self.evidence))
        v.apply(self.evidence, self.stamp)
        self.assertEqual(json.loads(self.file.read_text()),dict(checked='2026-12-29',years=self.rows))
        with self.assertRaises(ValueError):
            v.apply(self.evidence, self.stamp)

    def test_changed_missing_future_old_and_malformed_do_not_write(self):
        before = self.file.read_bytes()
        for evidence in [{}, {'2026':self.evidence['2026']},dict(self.evidence,extra={}),
                         {**self.evidence,'2025':dict(self.evidence['2025'],count=True)},
                         {**self.evidence,'2026':dict(self.evidence['2026'],sha256='0'*64)}]:
            with self.assertRaises(ValueError):
                v.apply(evidence,self.stamp)
        for stamp in ['2026-12-29T03:00:00Z','2026-12-28T20:00:00Z']:
            with self.assertRaises(ValueError):
                v.apply(self.evidence,stamp)
        self.assertEqual(before,self.file.read_bytes())

    def test_dispatch_requires_watchdog_main(self):
        with self.assertRaises(ValueError):
            receive({'GITHUB_REPOSITORY':'jsdyer/bidwindow','GITHUB_EVENT_NAME':'push'},datetime.now(timezone.utc))

    def test_no_duplicate_rows(self):
        with self.assertRaises(ValueError):
            v.fingerprint(self.rows['2026']*2,2026)
