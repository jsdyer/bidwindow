import sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from deadlines import empty, update


class Moves(unittest.TestCase):
    def test_same_files_and_missing_editions(self):
        log = empty()
        for d, t in [("a", 1), ("a", 1), ("b", 2), ("c", None), ("d", 4), ("e", 3)]:
            update(
                log,
                dict(
                    csv_sha256=d,
                    source_modified_at=d,
                    checked_at=d,
                    notices=(
                        [dict(ref="x", closed=f"2026-01-0{t}T12:00:00")] if t else []
                    ),
                ),
            )
        r = log["records"]["x"]
        self.assertEqual(
            (len(log["editions"]), r["pairs"], len(r["events"])), (5, 2, 2)
        )
