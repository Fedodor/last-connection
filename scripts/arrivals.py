"""Loopback-only TMB arrival board for the private single-file build."""

import json
import os
import re
import time
import urllib.parse
import urllib.request
from email.utils import parsedate_to_datetime
from getpass import getpass
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HTML = Path(__file__).resolve().parents[1] / "web/dist-tmb/index.html"
HOST = "127.0.0.1:8765"
PATHS = {"bus": "ibus/stops", "metro": "itransit/metro/estacions"}


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def predictions(mode, payload, timestamp):
    if mode == "bus":
        if payload["status"] != "success":
            raise ValueError("Invalid iBus response")
        for bus in payload["data"]["ibus"]:
            yield bus["line"], bus["destination"], timestamp + int(bus["t-in-s"])
    else:
        for line in payload["linies"]:
            for station in line["estacions"]:
                for route in station["linies_trajectes"]:
                    for train in route["propers_trens"]:
                        yield (route["nom_linia"], route["desti_trajecte"],
                               int(train["temps_arribada"]) // 1000)


def board(mode, payload, timestamp, now):
    if mode == "metro":
        timestamp = int(payload["timestamp"]) // 1000
    if not now - 60 < timestamp <= now + 5:
        raise ValueError("Stale response")
    rows = sorted(
        (at, line, destination)
        for line, destination, at in predictions(mode, payload, timestamp)
        if isinstance(line, str) and isinstance(destination, str) and at >= now
    )
    return {"updated": timestamp, "rows": rows}


def fetch(mode, code, credentials):
    url = f"https://api.tmb.cat/v1/{PATHS[mode]}/{code}?" + credentials
    with urllib.request.build_opener(NoRedirect).open(url, timeout=6) as response:
        timestamp = int(parsedate_to_datetime(response.headers["Date"]).timestamp())
        raw = response.read(512001)
        if len(raw) > 512000:
            raise ValueError("Response too large")
        return board(mode, json.loads(raw), timestamp, int(time.time()))


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def reply(self, status, data=b"", mime="application/json"):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "connect-src 'self' blob: https://tile.openstreetmap.org; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.headers.get("Host") != HOST:
            return self.reply(403)
        if self.path == "/":
            return self.reply(200, self.server.html, "text/html; charset=utf-8")
        match = re.fullmatch(r"/arrivals/(bus|metro)/([0-9]{1,6})", self.path)
        if not match or self.headers.get("X-Last-Connection") != "1":
            return self.reply(404)
        key = match.groups()
        now = time.time()
        cache = self.server.cache
        if key not in cache or now - cache[key]["updated"] >= 20:
            try:
                result = fetch(*key, self.server.credentials)
            except Exception:
                # Exceptions from urllib may contain the authenticated URL.
                return self.reply(502)
            if len(cache) >= 128:
                cache.pop(next(iter(cache)))
            cache[key] = result
        self.reply(200, json.dumps(cache[key]).encode())


if __name__ == "__main__":
    html = HTML.read_bytes()
    credentials = urllib.parse.urlencode({
        "app_id": (os.getenv("TMB_APP_ID") or input("TMB App ID: ")).strip(),
        "app_key": (os.getenv("App_Tmb") or getpass("TMB App key: ")).strip(),
    })
    with HTTPServer(("127.0.0.1", 8765), Handler) as server:
        server.html, server.credentials, server.cache = html, credentials, {}
        print(f"Open http://{HOST}/ in your browser. Ctrl+C to stop.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
