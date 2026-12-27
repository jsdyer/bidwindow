import copy
import csv
import hashlib
import io
import json
from pathlib import Path
import shutil
import tempfile
import unittest
from scripts import order_desk as desk

ROOT = Path(__file__).resolve().parents[1]


class OrderDesk(unittest.TestCase):
    def test_archive(self):
        cfg, snap = desk.data(ROOT/'web')
        self.assertEqual(snap['count'],408)
        self.assertEqual(sum(not item['end'] for item in snap['records'].values()),21)
        self.assertEqual(sum(item['end']==cfg['rounds'][0]['target'] for item in snap['records'].values()),11)
        self.assertIn('27 builds',snap['records']['WS5791878547-Doc5856904474']['excerpt'])
        for row in snap['records'].values():
            self.assertFalse(set(row)-{'end','type','sol','title','excerpt','published'})
        html = desk.render(ROOT/'web')
        for key in ('10,000','WS5967400952','Royal Canadian Mounted Police','endUserEntitiesName','2026-12-26'):
            self.assertIn(key,html)

    def test_extract_uses_only_public_fields_and_reviewed_excerpts(self):
        members=['1','2']
        metadata={'title':'Boat','sol':'F1','type':'Information','published':'2026-01-01'}
        config={'buyer':'Office','rounds':[{'items':[['1','boat','Boat','A boat','blue boat']]}]}
        def rows(refs):
            buffer=io.StringIO()
            w=csv.writer(buffer)
            w.writerow([*desk.FIELDS.values(), desk.BUYER, desk.DESCRIPTION,'contact'])
            for ref in refs:
                w.writerow([ref,'F1','Boat','Agency','Information','2026-01-01','Office',
                           'new blue boat MORE PRIVATE TEXT','example@example.com'])
            return buffer.getvalue().encode()
        def snap(payload):
            return dict(csv_sha256=hashlib.sha256(payload).hexdigest(), source='CSV',
                        checked_at='2026-01-02', edition_modified_at='2026-01-01',
                        notices=[dict(metadata,ref=ref,buyer='Office') for ref in members])
        raw=rows(members[::-1])
        result=desk.extract(raw,snap(raw),config)
        self.assertEqual(result['records']['1']['excerpt'],'blue boat')
        self.assertNotIn('PRIVATE',str(result))
        self.assertNotIn('example.com',str(result))
        for bad in [rows(['1','1']),rows(['1','3']),rows(['1']),raw.replace(b'blue',b'red')]:
            with self.assertRaises(ValueError):
                desk.extract(bad,snap(bad),config)
        with self.assertRaises(ValueError):
            desk.extract(rows(members),snap(raw),config)

    def test_rounds_validate_against_archive(self):
        with tempfile.TemporaryDirectory() as d:
            stage=Path(d)/'web'
            shutil.copytree(ROOT/'web',stage)
            path=stage/'order-desk.json'
            cfg=json.loads(path.read_text())
            extra=copy.deepcopy(cfg['rounds'][0])
            extra['slug']='new'
            extra['items'].reverse()
            extra['label']='<A&B>'
            cfg['rounds'].append(extra)
            path.write_text(json.dumps(cfg))
            self.assertIn('&lt;A&amp;B&gt;',desk.render(stage))
            self.assertEqual(desk.render(stage).count('class="od-page"'),4)
            extra['target']='wrong agency'
            path.write_text(json.dumps(cfg))
            with self.assertRaises(ValueError):
                desk.render(stage)
            (stage/'sources'/cfg['file']).write_text('{}')
            with self.assertRaisesRegex(ValueError,'Unexpected buyer extract'):
                desk.render(stage)
