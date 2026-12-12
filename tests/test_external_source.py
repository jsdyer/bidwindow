import unittest
from scripts.sam_opportunities import notices


class Solicitations(unittest.TestCase):
    def test_deduplicates_and_keeps_public_fields_only(self):
        row = {"noticeId": "a" * 32, "title": "Service tender", "postedDate": "2026-12-09",
               "fullParentPathName": "Department", "responseDeadLine": "2027-01-10",
               "pointOfContact": ["private"], "description": "private"}
        rows, total = notices({"opportunitiesData": [row, row], "totalRecords": 8})
        self.assertEqual(total, 8)
        self.assertEqual(rows, [{"notice": "a" * 32, "title": "Service tender", "posted": "2026-12-09",
                                 "agency": "Department", "deadline": "2027-01-10"}])
        with self.assertRaises(ValueError):
            notices({"opportunitiesData": [], "totalRecords": 1})
