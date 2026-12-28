import unittest

from arrivals import board


class ArrivalTests(unittest.TestCase):
    def test_bus_counts_seconds_from_response_date(self):
        data = {"status": "success", "data": {"ibus": [
            {"line": "B", "destination": "East", "t-in-s": 95},
            {"line": "A", "destination": "West", "t-in-s": 1},
        ]}}
        self.assertEqual(board("bus", data, 100, 103),
                         {"updated": 100, "rows": [(195, "B", "East")]})

    def test_metro_uses_provider_time_and_sorts_directions(self):
        def track(name, at):
            return {"linies_trajectes": [{
                "nom_linia": "L8", "desti_trajecte": name,
                "propers_trens": [{"temps_arribada": at}],
            }]}

        data = {"timestamp": 100000, "linies": [
            {"estacions": [track("East", 185000), track("West", 110000)]}
        ]}
        self.assertEqual(board("metro", data, 101, 102),
                         {"updated": 100, "rows": [(110, "L8", "West"), (185, "L8", "East")]})
        with self.assertRaises(ValueError):
            board("metro", data, 160, 160)

    def test_rejects_stale_and_failed_bus_responses(self):
        for timestamp in [40, 106]:
            with self.assertRaises(ValueError):
                board("bus", {"status": "success", "data": {"ibus": []}}, timestamp, 100)
        with self.assertRaises(ValueError):
            board("bus", {"status": "error"}, 100, 100)
