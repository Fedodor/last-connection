"""Same-origin Last Connection PWA and TMB API behind an HTTPS reverse proxy."""

import json
import os
import re
import time
import urllib.parse
from collections import deque
from datetime import datetime
from http import HTTPStatus
from pathlib import Path
from threading import Lock, Thread
from zoneinfo import ZoneInfo

from arrivals import fetch
from refresh import encode_feed, import_week, parts, release, replace, service_day

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "web/dist-server"
STATE = ROOT / "private"
SNAPSHOT = STATE / "snapshot.json"
JSON = "application/json"
STATIC = {
    "/manifest.webmanifest": "application/manifest+json",
    **{f"/icon-{size}.png": "image/png" for size in (180, 192, 512)},
}


def today():
    return service_day(datetime.now(ZoneInfo("Europe/Madrid")))


def validate(config):
    if config["access"] == "private":
        if not re.fullmatch(r"[a-z0-9-]+\.[a-z0-9-]+\.ts\.net:8443", config["host"]):
            raise ValueError("Expected the Tailscale DNS name with port 8443")
        if not config.get("login") or "," in config["login"]:
            raise ValueError("Missing or invalid Tailscale login")
    elif config["access"] != "public" or not re.fullmatch(
        r"(?:[a-z0-9-]+\.)+[a-z]{2,63}", config["host"]
    ):
        raise ValueError("Expected access mode and dedicated HTTPS hostname")
    for key in ("app_id", "app_key"):
        value = config[key]
        if not value or not value.isascii() or any(c.isspace() for c in value):
            raise ValueError("Invalid " + key)
    return config


class Planner:
    def __init__(self, config, assets=ASSETS):
        self.config = validate(config)
        self.assets = assets
        self.snapshot = None
        self.failed = False
        self.credentials = urllib.parse.urlencode({
            "app_id": config["app_id"], "app_key": config["app_key"]
        })
        self.cache = {}
        self.requests = deque()
        self.lock = Lock()
        self.pending = set()

    def load(self, data, persist=False):
        before, placeholder, after = parts((self.assets / "index.html").read_bytes())
        if placeholder != {}:
            raise ValueError("Expected an empty server template")
        status = {k: data[k] for k in ("first", "last")}
        status.update(stops=len(data["stations"]), trips=len(data["packed"]))
        stops = {("bus", code) for code in data["codes"].values()}
        stops.update(("metro", sid.split(".")[1]) for sid in data["parents"]
                     if sid.startswith("1."))
        html = before + encode_feed(dict(data, arrivals=True)) + after
        page, worker = release(html, (self.assets / "sw.js").read_bytes())
        if persist:
            replace(SNAPSHOT, encode_feed(data))
        self.snapshot = page, worker, status, stops

    def update(self):
        while True:
            try:
                day = today()
                if not self.snapshot or self.snapshot[2]["first"] < day.isoformat():
                    self.load(import_week(day, {"rail", "metro", "bus"}), persist=True)
                    print("Seven-night timetable ready.", flush=True)
                self.failed = False
            except (Exception, SystemExit):
                self.failed = True
                print("Import failed. Check credentials, network and feed dates.", flush=True)
            time.sleep(3600 if self.snapshot else 900)

    def forecasts(self, key):
        with self.lock:
            now = time.time()
            if key in self.cache and now - self.cache[key]["updated"] < 20:
                return 200, json.dumps(self.cache[key]).encode(), JSON
            while self.requests and self.requests[0] <= now - 60:
                self.requests.popleft()
            if key in self.pending or len(self.pending) >= 4 or len(self.requests) >= 30:
                return 429, b'{"error":"busy"}', JSON
            self.requests.append(now)
            self.pending.add(key)
        try:
            result = fetch(*key, self.credentials)
            with self.lock:
                self.cache[key] = result
            return 200, json.dumps(result).encode(), JSON
        except Exception:
            return 502, b'{"error":"provider_unavailable"}', JSON
        finally:
            with self.lock:
                self.pending.remove(key)

    def route(self, env):
        path = env["PATH_INFO"]
        snapshot = self.snapshot
        if env["REQUEST_METHOD"] not in ("GET", "HEAD"):
            return 405, b"{}", JSON
        if path == "/healthz":
            return (200 if snapshot else 503), b"{}", JSON
        if env.get("HTTP_HOST") != self.config["host"]:
            return 403, b"{}", JSON
        if self.config["access"] == "private":
            if env.get("HTTP_TAILSCALE_USER_LOGIN") != self.config["login"]:
                return 403, b"{}", JSON
        if path == "/api/v1/status":
            status = dict(snapshot[2]) if snapshot else {}
            status.update(ready=bool(snapshot), refreshFailed=self.failed,
                          serviceDate=today().isoformat())
            return 200, json.dumps(status).encode(), JSON
        if not snapshot:
            return 503, b"Timetable unavailable. Check /api/v1/status", "text/plain"
        if path in ("/", "/index.html"):
            return 200, snapshot[0], "text/html; charset=utf-8"
        if path == "/sw.js":
            return 200, snapshot[1], "text/javascript"
        if path in STATIC:
            return 200, (self.assets / path[1:]).read_bytes(), STATIC[path]
        match = re.fullmatch(r"/api/v1/arrivals/(bus|metro)/([0-9]{1,6})", path)
        if (match and match.groups() in snapshot[3] and env["REQUEST_METHOD"] == "GET"
                and env.get("HTTP_X_LAST_CONNECTION") == "1"):
            return self.forecasts(match.groups())
        return 404, b"{}", JSON

    def __call__(self, env, start_response):
        code, body, mime = self.route(env)
        start_response(f"{code} {HTTPStatus(code).phrase}", [
            ("Content-Type", mime), ("Content-Length", str(len(body))),
            ("Cache-Control", "no-store"), ("X-Content-Type-Options", "nosniff"),
            ("Content-Security-Policy", "connect-src 'self' blob: https://tile.openstreetmap.org; frame-ancestors 'none'"),
        ])
        return [] if env["REQUEST_METHOD"] == "HEAD" else [body]


if __name__ == "__main__":
    from waitress import serve

    app = Planner(json.loads((STATE / "config.json").read_text()))
    os.environ.update(TMB_APP_ID=app.config["app_id"], App_Tmb=app.config["app_key"])
    if SNAPSHOT.is_file():
        try:
            app.load(json.loads(SNAPSHOT.read_bytes()))
        except (ValueError, KeyError, TypeError):
            print("Invalid snapshot, requesting a fresh import.", flush=True)
    Thread(target=app.update, daemon=True).start()
    bind = "0.0.0.0" if os.environ.get("LC_CONTAINER") == "1" else "127.0.0.1"
    serve(app, host=bind, port=8765, threads=8, max_request_body_size=1024,
          max_request_header_size=16384, connection_limit=80, channel_timeout=30)
