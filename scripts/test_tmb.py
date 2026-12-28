import io
import unittest
from datetime import date
from zipfile import ZipFile

from tmb import compile_feed, seconds, read_shapes


class ImportTests(unittest.TestCase):
    def test_seconds_and_invalid_time(self):
        self.assertEqual(seconds("24:13:22"), 87202)
        with self.assertRaises(ValueError):
            seconds("23:12:60")

    def test_filters_modes_dates_and_daytime_trips(self):
        with ZipFile(io.BytesIO(), "w") as archive:
            tables = {
                "feed_info": "feed_start_date,feed_end_date,feed_version\n20260101,20261231,test",
                "routes": "route_id,route_type,route_short_name,route_color\nm,1,M,aabbcc\nb,7,B,eeeeee",
                "calendar": "service_id\n",
                "calendar_dates": "service_id,date,exception_type\ns,20260101,1\nt,20260102,1",
                "trips": "trip_id,route_id,service_id\nx,m,s\ny,m,t\nz,b,s\nw,m,s",
                "frequencies": "trip_id\n",
                "stop_times": "trip_id,arrival_time,departure_time,stop_id,stop_sequence\n"
                + "".join(
                    f"{tid},{hour}:00:05,{hour}:00:25,A,1\n"
                    f"{tid},{hour}:03:00,{hour}:03:00,B,2\n"
                    for tid, hour in [("x", 24), ("y", 24), ("z", 24), ("w", 10)]
                ),
                "stops": "stop_id,stop_name,stop_lon,stop_lat,parent_station\nA,X,2,41,P\nB,X,2,41,P",
                "transfers": "from_stop_id,to_stop_id,transfer_type,min_transfer_time\nA,B,2,45",
            }
            for name, content in tables.items():
                archive.writestr(name + ".txt", content)
            result = compile_feed(archive, date(2026, 1, 1), 1)
            self.assertEqual(result["walks"], {"A": {"B": 45}})
            self.assertEqual(
                result["packed"],
                [
                    [
                        "M",
                        "s",
                        [("A", 86405, 86425), ("B", 86580, 86580)],
                        ["20260101"],
                        "X",
                    ]
                ],
            )
            with self.assertRaises(ValueError):
                compile_feed(archive, date(2026, 12, 31), 2)

    def test_shapes_are_ordered_filtered_and_namespaced(self):
        with ZipFile(io.BytesIO(), "w") as archive:
            archive.writestr("shapes.txt", "shape_id,shape_pt_lat,shape_pt_lon,shape_pt_sequence\n"
                             "a,41,2,10\na,42,3,2\nb,41,2,1\nb,42,3,2\n")
            self.assertEqual(read_shapes(archive, {"rail:a"}, "rail:"),
                             {"rail:a": [[3, 42], [2, 41]]})
