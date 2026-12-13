import json,sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from challenges import parse_page,TARGET

class TestChallenges(unittest.TestCase):
    def test_index(self):
        years=json.loads(TARGET.read_text())['years']
        self.assertIn('2016',years)
        for y,records in years.items():
            self.assertTrue(all(r['item'].isdigit() and r['date'].startswith(y) and r['name'] for r in records))
            self.assertEqual(len(records),len(set(r['item'] for r in records)))

    def test_meta(self):
        html="""<h2>7&nbsp;result(s)</h2><li class="odd list-item-expanded">
        <a href="/citt-tcce/p/en/item/123/index.do">A &amp; B</a>
        <span class="citation">PR-2024-001</span>
        <span class="publicationDate">2025-02-01</span>
        <div class="subMetadata"><span>Procurement</span><span>Order</span></div></li>"""
        total,rows=parse_page(html,2025)
        self.assertEqual(total,7)
        self.assertEqual(rows,[dict(item='123',name='A & B',file='PR-2024-001',date='2025-02-01',kind='Order')])
        with self.assertRaises(ValueError):parse_page(html,2024)
