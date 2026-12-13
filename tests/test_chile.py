import io
import json
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import chile


class ChileComparison(unittest.TestCase):
    def test_read_count_only(self):
        result = {'pagination': {'offset': 0, 'total': 417}, 'data': [{'ocid': 'ocds-sample'}]}
        self.assertEqual(chile.total(result), 417)
        result['pagination']['total'] = 0
        with self.assertRaises(ValueError):
            chile.total(result)

    def test_one_reference_per_earliest_month(self):
        data = 'referenceNumber-numeroReference,publicationDate-datePublication\nr,2026-07-01\nr,2026-06-02\ns,2026-06-18\n'
        self.assertEqual(chile.canadian_counts(io.StringIO(data)), {'2026-06': 2})

    def test_region_of_office_with_valid_dated_open_method(self):
        def line(ocid, days, method='open'):
            body = {'ocid': ocid, 'parties': [{'id': 'supplier', 'name': 'private'},
                    {'id': 'buyer', 'address': {'region': 'Región de Atacama '}, 'name': 'private'}],
                    'tender': {'procurementMethod': method, 'procuringEntity': {'id': 'buyer'},
                               'tenderPeriod': {'startDate': '2026-05-01T15:00:00Z', 'durationInDays': 90,
                                                'endDate': f'2026-05-{days + 1:02d}T12:30:00Z'}}}
            return json.dumps(body)
        data = [line(i, days) for i, days in enumerate([7,8,14,15,30], 1)]
        data += [data[0],line(7,1,'direct'),line(8,50)]
        bulk = chile.windows(data,2026,'2026-06-05T00:00:00Z')
        self.assertEqual(bulk['rows'],[{'month':'2026-05','region':'Región de Atacama','bins':[1,2,2,0]}])
        self.assertNotIn('private',json.dumps(bulk))

    def test_gap_rejected(self):
        data = json.loads(chile.TARGET.read_text())
        chile.validate(data)
        del data['months'][4]
        with self.assertRaises(ValueError):
            chile.validate(data)
