"""Build a private evening snapshot. Only the download process needs credentials."""

import argparse
import csv
import io
import json
import os
import tempfile
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta
from pathlib import Path
from zipfile import ZipFile
from zoneinfo import ZoneInfo

from transit import interpolate, night_rows, rail_tables, service_days, walking_links

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/src/tmb.local.json"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def download():
    query = urllib.parse.urlencode(
        {
            "app_id": os.environ["TMB_APP_ID"].strip(),
            "app_key": os.environ["App_Tmb"].strip(),
        }
    )
    url = "https://api.tmb.cat/v1/static/datasets/gtfs.zip?" + query
    return fetch_zip(url, "TMB")


def download_renfe():
    return fetch_zip(
        "https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip",
        "Renfe",
    )


def fetch_zip(url, operator):
    try:
        with urllib.request.build_opener(NoRedirect).open(url, timeout=90) as response:
            data = response.read(64 * 1024 * 1024 + 1)
    except OSError as exc:
        raise SystemExit(
            f"{operator} download failed ({getattr(exc, 'code', 'network')})"
        ) from None
    if len(data) > 64 * 1024 * 1024 or not data.startswith(b"PK"):
        raise SystemExit("Expected a GTFS ZIP of at most 64 MiB")
    return io.BytesIO(data)


def seconds(value):
    h, m, s = map(int, value.split(":"))
    if h < 0 or not 0 <= m < 60 or not 0 <= s < 60:
        raise ValueError("Invalid GTFS time")
    return h * 3600 + m * 60 + s


def read_shapes(archive, wanted, prefix):
    if not wanted or "shapes.txt" not in archive.namelist():
        return {}
    points = {}
    with io.TextIOWrapper(archive.open("shapes.txt"), encoding="utf-8-sig") as src:
        for row in csv.DictReader(src):
            key = prefix + row["shape_id"].strip()
            if key not in wanted:
                continue
            lon, lat = float(row["shape_pt_lon"]), float(row["shape_pt_lat"])
            if not (-180 <= lon <= 180 and -90 <= lat <= 90):
                raise ValueError("Invalid shape coordinates")
            points.setdefault(key, []).append((int(row["shape_pt_sequence"]), lon, lat))
    return {
        key: [[x, y] for _, x, y in sorted(path)]
        for key, path in points.items()
        if len(path) >= 2
    }


def compile_feed(z, first, days, renfe=None):
    def rows(name):
        with io.TextIOWrapper(
            z.open(name + ".txt"), encoding="utf-8-sig", newline=""
        ) as source:
            yield from csv.DictReader(source)

    info = next(rows("feed_info"))
    dates = [(first + timedelta(days=n)).strftime("%Y%m%d") for n in range(days + 1)]
    if not info["feed_start_date"] <= dates[0] <= dates[-1] <= info["feed_end_date"]:
        raise ValueError("Requested dates outside feed validity")
    routes = {r["route_id"]: r for r in rows("routes") if r["route_type"] in ("1", "3")}
    calendar = {r["service_id"]: r for r in rows("calendar")}
    exceptions = [r for r in rows("calendar_dates") if r["date"] in dates]
    services = set(calendar) | {
        r["service_id"] for r in exceptions if r["exception_type"] == "1"
    }
    trips = {
        t["trip_id"]: t
        for t in rows("trips")
        if t["route_id"] in routes and t["service_id"] in services
    }
    if any(r["trip_id"] in trips for r in rows("frequencies")):
        raise ValueError("Frequency-based metro service needs separate handling")
    times = {}
    with io.TextIOWrapper(z.open("stop_times.txt"), encoding="utf-8-sig") as source:
        reader = csv.reader(source)
        header = next(reader)
        if header != [
            "trip_id",
            "arrival_time",
            "departure_time",
            "stop_id",
            "stop_sequence",
        ]:
            raise ValueError("Check updated TMB stop_times schema before importing")
        for tid, arr, dep, stop, seq in reader:
            if tid in trips:
                times.setdefault(tid, []).append(
                    (
                        int(seq),
                        stop,
                        seconds(arr) if arr else None,
                        seconds(dep) if dep else None,
                    )
                )
    stops = {s["stop_id"]: s for s in rows("stops")}
    active = service_days(calendar, exceptions, dates)
    if renfe:
        with ZipFile(renfe) as archive:
            rr, rt, rtime, rs, ra = rail_tables(archive, dates, seconds)
        if set(trips) & set(rt) or set(active) & set(ra) or set(routes) & set(rr):
            raise ValueError("Feed identifiers overlap")
        routes.update(rr)
        trips.update(rt)
        times.update(rtime)
        stops.update(rs)
        active.update(ra)
    wanted = set()
    packed = []
    kinds = {}
    modes = {}

    used = set()
    for tid, calls in times.items():
        calls.sort()
        if calls[0][3] is None or calls[-1][2] is None:
            raise ValueError("Missing trip endpoint time")
        if calls[-1][2] < 20 * 3600 and calls[0][3] >= 5 * 3600:
            continue
        if any(c[2] is None for c in calls):
            interpolate(calls, stops)
        previous = 0
        for _, stop, arr, dep in calls:
            if not previous <= arr <= dep:
                raise ValueError("Non-monotonic stop times")
            previous = dep
        trip = trips[tid]
        route = routes[trip["route_id"]]
        line = route["route_short_name"]
        mode = {"1": "metro", "3": "bus", "2": "rail"}[route["route_type"]]
        for record in night_rows(line, trip["service_id"], calls, active, dates):
            headsign = (
                trip.get("trip_headsign", "").strip()
                or stops[calls[-1][1]]["stop_name"]
            )
            item = [*record, headsign]
            shape = trip.get("shape_id", "").strip()
            if shape:
                key = ("rail:" if mode == "rail" else "tmb:") + shape
                wanted.add(key)
                item.append(key)
            packed.append(item)
            modes[line] = mode
            for sid, _, _ in record[2]:
                used.add(sid)
                kinds[stops[sid]["parent_station"] or sid] = mode
    stations, coords, parents, walks = {}, {}, {}, {}
    for sid in sorted(used):
        s = stops[sid]
        parent = s["parent_station"] or sid
        parents[sid] = parent
        station = stops.get(parent, s)
        stations[parent] = station["stop_name"]
        coords[parent] = [float(station["stop_lon"]), float(station["stop_lat"])]
    for edge in rows("transfers"):
        a, b = edge["from_stop_id"], edge["to_stop_id"]
        if a in used and b in used:
            if edge["transfer_type"] != "2" or parents[a] != parents[b]:
                raise ValueError("Unsupported transfer rule")
            walks.setdefault(a, {})[b] = int(edge["min_transfer_time"])
    if not packed or not walks:
        raise ValueError("No metro timetable or transfers")
    shapes = read_shapes(z, wanted, "tmb:")
    if renfe:
        with ZipFile(renfe) as archive:
            shapes.update(read_shapes(archive, wanted, "rail:"))
    return {
        "shapes": shapes,
        "packed": packed,
        "kinds": kinds,
        "modes": modes,
        "estimated": walking_links(kinds, parents, coords, walks),
        "codes": {
            sid: stops[sid].get("stop_code", "")
            for sid in used
            if kinds[parents[sid]] == "bus"
        },
        "stations": stations,
        "parents": parents,
        "coords": coords,
        "walks": walks,
        "calendar": calendar,
        "exceptions": exceptions,
        "first": first.isoformat(),
        "last": (first + timedelta(days=days - 1)).isoformat(),
        "version": info["feed_version"],
        "lines": {
            r["route_short_name"]: "#" + r["route_color"] for r in routes.values()
        },
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--zip", type=Path)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--renfe", type=Path)
    group.add_argument("--download-renfe", action="store_true")
    parser.add_argument(
        "--start",
        type=date.fromisoformat,
        default=datetime.now(ZoneInfo("Europe/Madrid")).date(),
    )
    parser.add_argument("--days", type=int, choices=range(1, 15), default=7)
    args = parser.parse_args()
    with ZipFile(args.zip or download()) as archive:
        data = compile_feed(
            archive,
            args.start,
            args.days,
            download_renfe() if args.download_renfe else args.renfe,
        )
    with tempfile.NamedTemporaryFile("w", dir=OUT.parent, delete=False) as f:
        json.dump(data, f, separators=(",", ":"))
    os.replace(f.name, OUT)
    print(
        data["first"],
        data["last"],
        len(data["stations"]),
        "stations",
        len(data["packed"]),
        "trips",
    )
