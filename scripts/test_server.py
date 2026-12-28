import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from refresh import MARKER
from server import Planner


class ServerTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        assets = Path(folder.name)
        (assets / "index.html").write_bytes(MARKER + b"{}</script>")
        (assets / "sw.js").write_bytes(b"old\nworker")
        self.config = dict(access="public", host="app.example.org", app_id="fake", app_key="never-ship")
        self.app = Planner(self.config, assets)
        self.feed = dict(first="2026-01-01", last="2026-01-07", stations={"a": "A"},
                         packed=[], parents={"1.123": "a"}, codes={"b": "7"})
        self.env = dict(HTTP_HOST=self.config["host"], HTTP_X_LAST_CONNECTION="1",
                        REQUEST_METHOD="GET", PATH_INFO="/api/v1/arrivals/bus/7")

    def test_public_shell_status_and_key_isolation(self):
        self.assertEqual(self.app.route(self.env)[0], 503)
        self.app.load(self.feed)
        for path in ["/", "/api/v1/status", "/sw.js"]:
            status, body, _ = self.app.route(dict(self.env, PATH_INFO=path))
            self.assertEqual(status, 200)
            self.assertNotIn(b"never-ship", body)
        self.assertTrue(json.loads(self.app.route(dict(self.env, PATH_INFO="/api/v1/status"))[1])["ready"])
        self.assertEqual(self.app.route(dict(self.env, HTTP_HOST="wrong.example.org"))[0], 403)

    def test_private_requires_matching_identity(self):
        host = "device.example.ts.net:8443"
        app = Planner(dict(self.config, access="private", host=host, login="alice@example.com"))
        env = dict(self.env, HTTP_HOST=host, PATH_INFO="/api/v1/status")
        self.assertEqual(app.route(env)[0], 403)
        self.assertEqual(app.route(dict(env, HTTP_TAILSCALE_USER_LOGIN="bob@example.com"))[0], 403)
        self.assertEqual(app.route(dict(env, HTTP_TAILSCALE_USER_LOGIN="alice@example.com"))[0], 200)

    @patch("server.fetch")
    def test_stop_allowlist_cache_and_global_budget(self, fetch):
        self.app.load(self.feed)
        fetch.return_value = {"rows": [], "updated": 9999999999}
        self.assertEqual(self.app.route(dict(self.env, PATH_INFO="/api/v1/arrivals/bus/8"))[0], 404)
        self.assertEqual(self.app.route(dict(self.env, HTTP_X_LAST_CONNECTION=""))[0], 404)
        fetch.assert_not_called()
        for _ in range(2):
            self.assertEqual(self.app.route(self.env)[0], 200)
        fetch.assert_called_once()
        self.app.requests.extend([9999999999] * 30)
        self.assertEqual(self.app.route(dict(self.env, PATH_INFO="/api/v1/arrivals/metro/123"))[0], 429)

    @patch("server.fetch", side_effect=ValueError("never-ship"))
    def test_provider_errors_are_redacted(self, fetch):
        self.app.load(self.feed)
        code, body, _ = self.app.route(self.env)
        self.assertEqual(code, 502)
        self.assertNotIn(b"never-ship", body)
        self.assertFalse(self.app.pending)
