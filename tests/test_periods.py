from datetime import datetime, timezone
import io
import json
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import bid_periods
import chile
import nigeria


class TestPeriods(unittest.TestCase):
    def test_tender_only_no_contact_info_and_incomplete_dates(self):
        def record(i, start=None, end=None):
            return json.dumps({'ocid': i, 'buyer':{'name':'private'},
                               'tender':{'procurementMethod':'open', 'procurementMethodDetails':'Selective  Tendering',
                                         'tenderPeriod':{'startDate':start,'endDate':end}}})
        start = '2021-06-01T23:45:00-01:00'
        lines = [record(i, start, d) for i,d in enumerate([
            '2021-06-08', '2021-06-09', '2021-06-15','2021-06-16',
            '2021-07-01', '2021-07-02',None,'2021-01-01','2022-06-02',
            'invalid','2021-06-01'],1)]
        lines += [record('a','2029-10-01','2029-10-07'),
                  record('b','2001-01-01','2001-01-02'), '{"planning":{}}']
        result = nigeria.aggregate(lines,'2026-11-19')
        self.assertEqual(result['total'],13)
        self.assertEqual((result['missing'],result['rejected']),(1,5))
        self.assertEqual(result['rows'],[dict(year=2021, method='Selective Tendering', bins=[2,2,2,1])])
        self.assertNotIn('private',json.dumps(result))
        with self.assertRaises(ValueError):
            nigeria.aggregate([lines[0],lines[0]],'2026-11-19')

    def test_canada_deduplicates_and_rejects_conflicts_for_windows_only(self):
        data = ('referenceNumber-numeroReference,publicationDate-datePublication,'
                'tenderClosingDate-appelOffresDateCloture,procurementMethod-methodeApprovisionnement-eng\n'
                'a,2023-05-01,2023-05-10,Bids\na,2023-05-01,2023-05-10,Bids\n'
                'b,2023-05-01,2023-06-10,Bids\nb,2023-04-01,2023-06-10,Bids\n')
        groups = bid_periods.Periods('2026-12-01')
        self.assertEqual(chile.canadian_counts(io.StringIO(data),groups),{'2023-04':1, '2023-05':1})
        self.assertEqual(groups.result()['rejected'],1)
        self.assertEqual(groups.result()['rows'][0]['bins'],[0,1,0,0])

    def test_validation_and_stale_release(self):
        data = json.loads(nigeria.TARGET.read_text())
        bid_periods.validate(data)
        with patch('nigeria.remote'), patch('nigeria.modified',return_value='2008-01-01'):
            with self.assertRaises(ValueError):
                nigeria.refresh(data,datetime.now(timezone.utc))
        data['missing'] += 1
        with self.assertRaises(ValueError):
            bid_periods.validate(data)
