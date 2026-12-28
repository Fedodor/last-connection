"""Refresh a private HTML snapshot without Node or a browser-side API key."""

import hashlib
import json
import os
import tempfile
import time
from datetime import datetime, timedelta
from pathlib import Path
from zipfile import ZipFile
from zoneinfo import ZoneInfo

from tmb import compile_feed, download, download_renfe

MARKER = b'<script id="private-feed" type="application/json">'


def parts(html):
    before, marker, tail = html.partition(MARKER)
    payload, end, after = tail.partition(b"</script>")
    if not marker or not end:
        raise ValueError("Expected the private build")
    return before + marker, json.loads(payload), end + after


def release(html, worker):
    """Derive the service worker from the same immutable HTML served to clients."""
    revision = hashlib.sha256(html).hexdigest()
    header = f'const REVISION = "{revision}";\n'.encode()
    return html, header + worker.split(b"\n", 1)[1]


def replace(path, data):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as out:
        out.write(data)
    try:
        os.replace(out.name, path)
    finally:
        Path(out.name).unlink(missing_ok=True)


def refresh(path, today, force=False):
    before, old, after = parts(path.read_bytes())
    if not force and old["first"] >= today.isoformat():
        return False
    rail = "rail" in old["modes"].values()
    with ZipFile(download()) as archive:
        data = compile_feed(archive, today, 7, download_renfe() if rail else None)
    if not set(old["modes"].values()) <= set(data["modes"].values()):
        raise ValueError("Missing transport mode")
    if not {"P.6660210", "P.6660129"} <= data["stations"].keys():
        raise ValueError("Missing default stops")
    payload = json.dumps(data, separators=(",", ":")).replace("<", "\\u003c").encode()
    html = before + payload + after
    worker = path.with_name("sw.js")
    _, script = release(html, worker.read_bytes())
    replace(path, html)
    replace(worker, script)
    return True


def service_day(local):
    # The current evening includes departures until 04:59 the next day.
    return (local - timedelta(hours=5)).date()


def schedule(server, path):
    while True:
        try:
            today = service_day(datetime.now(ZoneInfo("Europe/Madrid")))
            if refresh(path, today):
                print("Updated the seven-night timetable.", flush=True)
            server.release = release(path.read_bytes(), path.with_name("sw.js").read_bytes())
        except (Exception, SystemExit):
            # Do not log request URLs or expose credentials on provider errors.
            print("Refresh failed. Keeping the last snapshot. Retrying in one hour.", flush=True)
        time.sleep(3600)
