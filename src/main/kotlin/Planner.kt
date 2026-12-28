import com.google.gson.Gson
import org.apache.commons.csv.CSVFormat
import java.nio.file.Path
import kotlin.io.path.bufferedReader
import kotlin.io.path.writeText

private val csv = CSVFormat.DEFAULT.builder().setHeader().setSkipHeaderRecord(true).get()
private fun rows(dir: Path, table: String) =
    dir.resolve("$table.txt").bufferedReader().use { reader ->
        csv.parse(reader).use { records -> records.map { it.toMap() } }
    }

// The demo runs at minute resolution. Never wrap times at midnight while routing.
fun minute(value: String): Int {
    val fields = value.split(':').map(String::toInt)
    require(fields.size == 3 && fields[0] >= 0 && fields[1] in 0..59 && fields[2] == 0) {
        "Expected a minute-aligned GTFS time, got $value"
    }
    return fields[0] * 60 + fields[1]
}

data class Call(val id: String, val arrival: Int, val departure: Int)
data class Leg(val line: String, val service: String, val stops: List<String>, val start: Int, val end: Int)
data class Journey(val first: Leg, val second: Leg?, val walk: Int = 0) {
    val margin = second?.let { it.start - first.end - walk }
}

fun legs(line: String, service: String, calls: List<Call>): List<Leg> = buildList {
    require(calls.size >= 2 && calls.all { it.arrival <= it.departure })
    require(calls.zipWithNext().all { (a, b) -> a.departure <= b.arrival })
    for (i in calls.indices) for (j in i + 1 until calls.size) {
        add(Leg(line, service, calls.subList(i, j + 1).map { it.id }, calls[i].departure, calls[j].arrival))
    }
}

// Compile all feasible connections once. Dwell and extra transfer buffer are distinct.
fun connections(legs: List<Leg>, walks: Map<String, Int>): Map<String, List<Journey>> {
    val boarding = legs.groupBy { it.stops.first() }
    val trips = legs.map { Journey(it, null) }.toMutableList()
    for (a in legs) {
        val station = a.stops.last()
        val walk = walks[station] ?: continue
        for (b in boarding[station].orEmpty()) {
            if (a.line == b.line || a.end + walk > b.start) continue
            trips.add(Journey(a, b, walk))
        }
    }
    return trips.groupBy { it.first.stops.first() + "-" + (it.second ?: it.first).stops.last() }
}

fun compileFeed(dir: Path): Map<String, Any> {
    val stations = rows(dir, "stops").associate { it.getValue("stop_id") to it.getValue("stop_name") }
    val calendar = rows(dir, "calendar").associateBy { it.getValue("service_id") }
    val lines = rows(dir, "routes").associate { it.getValue("route_id") to "#" + it.getValue("route_color") }
    val times = rows(dir, "stop_times").groupBy { it.getValue("trip_id") }
    val rides = rows(dir, "trips").flatMap { trip ->
        val calls = times.getValue(trip.getValue("trip_id")).sortedBy { it.getValue("stop_sequence").toInt() }
        val line = trip.getValue("route_id")
        val service = trip.getValue("service_id")
        require(line in lines && service in calendar)
        legs(line, service, calls.map {
            val stop = it.getValue("stop_id")
            require(stop in stations)
            Call(stop, minute(it.getValue("arrival_time")), minute(it.getValue("departure_time")))
        })
    }
    val walks = rows(dir, "transfers").associate {
        require(it["transfer_type"] == "2" && it["from_stop_id"] == it["to_stop_id"])
        val seconds = it.getValue("min_transfer_time").toInt()
        require(seconds >= 0 && seconds % 60 == 0)
        it.getValue("from_stop_id") to seconds / 60
    }
    return mapOf(
        "stations" to stations, "lines" to lines, "calendar" to calendar,
        "exceptions" to rows(dir, "calendar_dates"), "journeys" to connections(rides, walks)
    )
}

fun main() {
    val feed = compileFeed(Path.of("data/demo"))
    Path.of("web/src/timetable.json").writeText(Gson().toJson(feed))
}
