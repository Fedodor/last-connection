"""Private, optional Renfe importer and short estimated walking links."""

import csv
import io
import math
from collections import defaultdict
from datetime import datetime

DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]


def service_days(calendar, exceptions, dates):
    result = defaultdict(set)
    for service, row in calendar.items():
        for day in dates:
            weekday = datetime.strptime(day, "%Y%m%d").weekday()
            if (
                row["start_date"] <= day <= row["end_date"]
                and row[DAYS[weekday]] == "1"
            ):
                result[service].add(day)
    for rule in exceptions:
        dates_for_service = result[rule["service_id"]]
        if rule["exception_type"] == "1":
            dates_for_service.add(rule["date"])
        else:
            dates_for_service.discard(rule["date"])
    return result


def night_rows(line, service, calls, active, dates):
    """Include post-midnight calls from both GTFS service dates, ending before 05:00."""
    for shift in (0, 1):
        times = [
            (sid, arr + shift * 86400, dep + shift * 86400)
            for _, sid, arr, dep in calls
            if arr + shift * 86400 < 29 * 3600 and dep + shift * 86400 >= 20 * 3600
        ]
        if len(times) < 2:
            continue
        days = [
            d for i, d in enumerate(dates[:-1]) if dates[i + shift] in active[service]
        ]
        if days:
            yield [line, service, times, days]


def rail_tables(archive, dates, seconds):
    def rows(name):
        with io.TextIOWrapper(
            archive.open(name + ".txt"), encoding="utf-8-sig"
        ) as source:
            reader = csv.reader(source)
            fields = [f.strip() for f in next(reader)]
            for row in reader:
                yield dict(zip(fields, [v.strip() for v in row]))

    routes = {
        r["route_id"]: r
        for r in rows("routes")
        if r["route_id"].startswith("51") and r["route_type"] == "2"
    }
    calendar = {r["service_id"]: r for r in rows("calendar")}
    active = service_days(calendar, [], dates)
    trips = {
        r["trip_id"]: r
        for r in rows("trips")
        if r["route_id"] in routes and active[r["service_id"]]
    }
    if not trips:
        raise ValueError("Renfe has no Catalonia trains for these dates")
    covered = set().union(*(active[t["service_id"]] for t in trips.values()))
    if set(dates) - covered:
        raise ValueError("Renfe coverage missing for one or more requested dates")
    times = defaultdict(list)
    with io.TextIOWrapper(
        archive.open("stop_times.txt"), encoding="utf-8-sig"
    ) as source:
        reader = csv.reader(source)
        if [v.strip() for v in next(reader)] != [
            "trip_id",
            "arrival_time",
            "departure_time",
            "stop_id",
            "stop_sequence",
        ]:
            raise ValueError("Unexpected Renfe stop_times schema")
        for tid, arr, dep, sid, seq in reader:
            tid = tid.strip()
            if tid not in trips:
                continue
            times[tid].append(
                (
                    int(seq),
                    "rail:" + sid.strip(),
                    seconds(arr.strip()),
                    seconds(dep.strip()),
                )
            )
    stops = {"rail:" + s["stop_id"]: dict(s, parent_station="") for s in rows("stops")}
    return routes, trips, times, stops, active


def walking_links(kinds, parents, coords, walks):
    # Small geographic buckets restrict candidates. No guessed metro-to-metro shortcuts.
    cells = defaultdict(list)
    estimated = {}
    for sid, station in parents.items():
        mode = kinds[station]
        lon, lat = coords[station]
        x, y = lon * 83500, lat * 111200
        col, row = int(x // 350), int(y // 350)
        if mode != "metro":
            walks.setdefault(sid, {})[sid] = 120 if mode == "bus" else 480
            estimated.setdefault(sid, {})[sid] = True
        for i in range(col - 1, col + 2):
            for j in range(row - 1, row + 2):
                for other, ox, oy in cells[i, j]:
                    modes = {mode, kinds[parents[other]]}
                    if modes == {"metro"} or modes == {"rail"}:
                        continue
                    distance = math.hypot(x - ox, y - oy)
                    if distance > (320 if "rail" in modes else 160):
                        continue
                    padding = (
                        360 if "rail" in modes else 210 if "metro" in modes else 90
                    )
                    duration = math.ceil((distance * 1.35 / 1.1 + padding) / 30) * 30
                    for a, b in ((sid, other), (other, sid)):
                        if b not in walks.setdefault(a, {}):
                            walks[a][b] = duration
                            estimated.setdefault(a, {})[b] = True
        cells[col, row].append((sid, x, y))
    return estimated


def interpolate(calls, stops):
    """Fill untimed calls between fixed timepoints using cumulative distance."""
    if calls[0][2] is None or calls[-1][2] is None:
        raise ValueError("Cannot extrapolate untimed endpoints")
    anchor = 0
    for end, (_, _, arr, _) in enumerate(calls):
        if arr is None:
            continue
        if end > anchor + 1:
            lengths = [0]
            for i in range(anchor + 1, end + 1):
                a, b = (stops[calls[j][1]] for j in (i - 1, i))
                dx = (float(a["stop_lon"]) - float(b["stop_lon"])) * 83500
                dy = (float(a["stop_lat"]) - float(b["stop_lat"])) * 111200
                lengths.append(lengths[-1] + max(1, math.hypot(dx, dy)))
            base = calls[anchor][3]
            for i in range(anchor + 1, end):
                t = base + round((arr - base) * lengths[i - anchor] / lengths[-1])
                calls[i] = (*calls[i][:2], t, t)
        anchor = end
