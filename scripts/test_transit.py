import io
import unittest
from zipfile import ZipFile

from tmb import seconds
from transit import interpolate, night_rows, rail_tables, service_days, walking_links


class MultiModalTests(unittest.TestCase):
    def test_next_day_runs_shift_back_to_previous_evening(self):
        dates = ["20261231", "20270101", "20270102"]
        active = service_days(
            {}, [{"date": dates[1], "service_id": "x", "exception_type": "1"}], dates
        )
        calls = [(1, "A", 1, 5), (2, "B", 60, 60), (3, "C", 18000, 18000)]
        self.assertEqual(
            list(night_rows("L", "x", calls, active, dates)),
            [["L", "x", [("A", 86401, 86405), ("B", 86460, 86460)], ["20261231"]]],
        )

    def test_after_midnight_not_shifted_twice(self):
        calls = [(1, "A", 86400, 86420), (2, "B", 90000, 90000)]
        rows = list(
            night_rows("L", "s", calls, {"s": {"20261231"}}, ["20261231", "20270101"])
        )
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0][2][0], ("A", 86400, 86420))

    def test_interpolation_uses_distance_not_stop_count(self):
        stops = {
            s: {"stop_lon": lon, "stop_lat": 41}
            for s, lon in zip("ABC", [2, 2.001, 2.004])
        }
        calls = [(1, "A", 0, 10), (2, "B", None, None), (3, "C", 410, 415)]
        interpolate(calls, stops)
        self.assertEqual(calls[1], (2, "B", 110, 110))
        self.assertEqual(calls[2], (3, "C", 410, 415))

    def test_walks_respect_gtfs_and_distance(self):
        modes = {"a": "metro", "b": "metro", "c": "bus", "d": "rail"}
        coords = {"a": [2, 41], "b": [2, 41], "c": [2.001, 41], "d": [2.1, 41]}
        walks = {"a": {"b": 45}}
        estimates = walking_links(modes, {s: s for s in modes}, coords, walks)
        self.assertEqual(walks["a"]["b"], 45)
        self.assertNotIn("b", estimates["a"])
        self.assertNotIn("d", walks["a"])
        self.assertEqual(walks["a"]["c"], walks["c"]["a"])
        self.assertTrue(estimates["a"]["c"])

    def test_renfe_padding_and_replacement_buses(self):
        with ZipFile(io.BytesIO(), "w") as archive:
            for name, text in {
                "routes": "route_id,route_type,route_short_name  \n51A  ,2,R1   \n51B,3,R1",
                "trips": "trip_id,route_id,service_id\n1,51A,s\n2,51B,s",
                "calendar": "service_id,monday,start_date,end_date   \ns,1,20261228,20261228  ",
                "stop_times": "trip_id,arrival_time,departure_time,stop_id,stop_sequence  \n1,20:01:00,20:01:00,12345,1 \n2,20:01:00,20:01:00,12345,1",
                "stops": "stop_id,stop_name\n12345,X",
            }.items():
                archive.writestr(name + ".txt", text)
            routes, trips, times, stops, _ = rail_tables(archive, ["20261228"], seconds)
            self.assertEqual(routes["51A"]["route_short_name"], "R1")
            self.assertEqual(set(trips), {"1"})
            self.assertIn("rail:12345", stops)
            self.assertEqual(times["1"][0][1], "rail:12345")
