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

    def test_failed_or_incomplete_check_keeps_both_years(self):
        from datetime import date
        from tempfile import TemporaryDirectory
        from unittest.mock import patch
        import challenges
        with TemporaryDirectory() as tmp:
            path=Path(tmp)/'challenges.json'
            original=json.dumps({'checked':'2026-11-01','years':{'2025':[{'item':'10'}],'2026':[{'item':'12'}]}})
            path.write_text(original)
            for second in ([{'item':'13'}],PermissionError('denied')):
                with patch.object(challenges,'TARGET',path),patch.object(challenges,'FIRST',2025),patch.object(challenges,'get_year',side_effect=[[{'item':'10'},{'item':'11'}],second]):
                    with self.assertRaises((ValueError, PermissionError)):
                        challenges.refresh(date(2026,12,28))
                self.assertEqual(path.read_text(),original)
                self.assertFalse(path.with_suffix('.pending').exists())

    def test_denial_page_cannot_be_a_valid_edition(self):
        with self.assertRaisesRegex(ValueError,'publication count'):
            parse_page('<html>Forbidden</html>',2026)
