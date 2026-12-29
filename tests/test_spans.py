import unittest
from datetime import date
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from span_compare import spans, render_spans


class SpanComparison(unittest.TestCase):
    def test_empty_snapshot_leaves_guide_intact(self):
        self.assertEqual(render_spans([], date.today()), "")

    def test_each_label_counts_once_and_keeps_same_day_notices(self):
        def notice(categories, stop):
            return {"published": "2020-01-01", "closed": stop, "categories": categories}
        a, b = "Construction", "Services"
        rows = [notice([a,a,b], "2020-01-01T14:00:00"), notice([a], "2020-01-12"),
                notice([a], ""), notice([a], "2019-12-31"), notice([b], "2020-01-02"),
                notice([b], "2100-01-01")]
        data = spans(rows)
        self.assertEqual(data[a]["count"], 2)
        self.assertEqual(data[a]["median"], 5.5)
        self.assertEqual(data[b]["long"], 1)
        self.assertGreater(data[a]["median"], data[b]["median"])
        self.assertLess(data[a]["mean"], data[b]["mean"])
        html = render_spans(rows, date(2020,1,12))
        self.assertIn('Construction by 4.5 days', html)
        self.assertIn("2100", html)
        self.assertIn('data-mean="5.5"', html)

    def test_escaped_categories_and_tie(self):
        item = {"published":"2026-01-01", "closed":"2026-02-01","categories":["<x>",'A "B"']}
        content = render_spans([item], date.today())
        self.assertIn("Both have the same median",content)
        self.assertNotIn("<x>",content)
        self.assertIn("%3Cx%3E",content)
