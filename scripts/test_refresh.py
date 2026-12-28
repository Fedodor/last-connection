import io
import json
import tempfile
import unittest
from datetime import date, datetime
from pathlib import Path
from unittest.mock import patch
from zipfile import ZipFile

from refresh import MARKER, parts, refresh, release, service_day


class UpdateTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.page = Path(folder.name) / "index.html"
        self.worker = self.page.with_name("sw.js")
        self.old = {"first": "2026-01-01", "modes": {"L": "metro", "R": "rail"}}
        self.html = MARKER + json.dumps(self.old).encode() + b"</script>app"
        self.page.write_bytes(self.html)
        self.worker.write_bytes(b"old\nworker")
        self.today = date(2026, 1, 2)
        archive = io.BytesIO()
        with ZipFile(archive, "w"):
            pass
        for name in ("download", "download_renfe"):
            stub = patch("refresh." + name, return_value=archive)
            stub.start()
            self.addCleanup(stub.stop)

    def test_skip_current_and_reject_public_html(self):
        self.assertFalse(refresh(self.page, date(2026, 1, 1)))
        with self.assertRaises(ValueError):
            parts(b"<body>demo</body>")

    @patch("refresh.compile_feed")
    def test_missing_operator_keeps_last_copy(self, compile_feed):
        compile_feed.return_value = {"modes": {"L": "metro"}}
        with self.assertRaises(ValueError):
            refresh(self.page, self.today)
        self.assertEqual(self.page.read_bytes(), self.html)
        self.assertEqual(self.worker.read_bytes(), b"old\nworker")

    @patch("refresh.compile_feed")
    def test_refresh_updates_revision_and_escapes_stop_names(self, compile_feed):
        data = dict(self.old, first="2026-01-02",
                    stations={"P.6660210": "</script>", "P.6660129": "B"})
        compile_feed.return_value = data
        self.assertTrue(refresh(self.page, self.today))
        html = self.page.read_bytes()
        self.assertEqual(parts(html)[1], data)
        self.assertEqual(html.count(b"</script>"), 1)
        self.assertEqual(self.worker.read_bytes(), release(html, b"old\nworker")[1])
        self.assertFalse(refresh(self.page, self.today))
        compile_feed.assert_called_once()


    def test_preserve_previous_evening_until_five(self):
        self.assertEqual(service_day(datetime(2026, 1, 2, 4, 59)), date(2026, 1, 1))
        self.assertEqual(service_day(datetime(2026, 1, 2, 5)), self.today)
