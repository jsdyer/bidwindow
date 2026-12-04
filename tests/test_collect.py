import csv
from datetime import datetime, timezone
import io
from pathlib import Path
import sys
import unittest
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from collect import FIELDS, load, transform

MOD = "Tue, 01 Dec 2026 11:20:16 GMT"
CHECKED = datetime(2026, 12, 1, 13, tzinfo=timezone.utc)

def data(*updates):
    out = io.StringIO()
    writer = csv.DictWriter(out, fieldnames=FIELDS.values()); writer.writeheader()
    for update in updates:
        item = {"ref":"AB1", "status":"Open", "title":"Municipal equipment", "closed":"2027-01-01T10:00:00",
                "categories":"*SRV\n*GD", "delivery":"*Canada\n*Nova Scotia"}
        item.update(update)
        writer.writerow({v:item.get(k, "") for k, v in FIELDS.items()})
    return out.getvalue().encode("utf-8-sig")

class CanadaBuysTests(unittest.TestCase):
    def test_edition_integrity(self):
        x = transform(data({}), MOD, CHECKED)
        self.assertEqual(x["source_modified_at"], "2026-12-01T11:20:16Z")
        self.assertEqual(x["notices"][0]["delivery"], ["Canada", "Nova Scotia"])
        self.assertEqual(x["notices"][0]["categories"], ["Services","Goods"])
        self.assertEqual(x["notices"][0]["opportunity"], [])
        self.assertIsNone(x["previous_source_modified_at"])
        changed = transform(data({"closed":"2027-02-07T10:00:00"}), MOD, CHECKED, x)
        self.assertEqual(changed["notices"][0]["previous_close"], "2027-01-01T10:00:00")
        self.assertEqual(transform(data({"closed":"2027-02-07T10:00:00"}), MOD, CHECKED, changed), changed)
    def test_identical_recheck_does_not_redate_observed_deadline_changes(self):
        old=transform(data({}),MOD,CHECKED)
        payload=data({"closed":"2027-02-07T10:00:00"})
        changed=transform(payload,MOD,CHECKED,old)
        again=transform(payload,"Wed, 02 Dec 2026 11:20:00 GMT",datetime(2026,12,2,tzinfo=timezone.utc),changed)
        self.assertNotEqual(again["checked_at"],changed["checked_at"])
        self.assertNotEqual(again["source_modified_at"],changed["source_modified_at"])
        for key in ["changes_observed_at","edition_modified_at","notices"]:
            self.assertEqual(again[key],changed[key])
        next_file=transform(data({}),"Thu, 03 Dec 2026 11:20:00 GMT",datetime(2026,12,3,tzinfo=timezone.utc),again)
        self.assertEqual(next_file["previous_source_modified_at"],changed["edition_modified_at"])
    def test_fails_on_wrong_source_duplicate_or_missing_title(self):
        for body in [b"unrelated,col\n1,2", data(), data({"status":"Closed"}),data({},{}),data({"title":""})]:
            with self.assertRaises(ValueError):
                transform(body,MOD,CHECKED)
    def test_real_file_provenance(self):
        x=load(); self.assertEqual(len(x["notices"]),x["notice_count"])
        self.assertEqual(len({r["ref"] for r in x["notices"]}),x["notice_count"])
        self.assertRegex(x["csv_sha256"],r"^[0-9a-f]{64}$")
        self.assertIn("canadabuys.canada.ca", x["source"])
