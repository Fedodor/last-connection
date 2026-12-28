import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertThrows
import java.nio.file.Path

class PlannerTest {
    @Test fun midnightBelongsToTheSameServiceDay() {
        assertEquals(1455, minute("24:15:00"))
        assertThrows<IllegalArgumentException> { minute("23:60:00") }
        assertThrows<IllegalArgumentException> { minute("23:59:59") }
    }

    @Test fun invalidChronologyIsRejected() {
        assertThrows<IllegalArgumentException> {
            legs("L3", "base", listOf(Call("A", 12, 12), Call("B", 8, 8)))
        }
    }

    @Test fun boardingUsesDepartureAndFollowsStopOrder() {
        val rides = legs("L1", "base", listOf(Call("A", 1, 2), Call("B", 6, 8), Call("C", 10, 10)))
        val index = connections(rides, emptyMap())
        assertEquals(setOf("A-B", "A-C", "B-C"), index.keys)
        assertEquals(8, index.getValue("B-C").single().first.start)
        assertEquals(6, index.getValue("A-B").single().first.end)
    }

    @Test fun walkingTimeCanUseAllAvailableMinutes() {
        val rides = listOf(Leg("L1", "base", listOf("A", "B"), 10, 20),
            Leg("L3", "base", listOf("B", "C"), 23, 30))
        assertEquals(0, connections(rides, mapOf("B" to 3)).getValue("A-C").single().margin)
        assertFalse("A-C" in connections(rides, mapOf("B" to 4)))
        assertFalse("A-C" in connections(rides, emptyMap()))
    }

    @Test fun sampleHasDirectAndConnectingTripsBetweenAllDistinctStations() {
        val feed = compileFeed(Path.of("data/demo"))
        val stations = (feed["stations"] as Map<*, *>).keys
        val pairs = (feed["journeys"] as Map<*, *>).keys
        assertEquals(11, stations.size)
        for (from in stations) for (to in stations) assertEquals(from != to, "$from-$to" in pairs)
    }
}
