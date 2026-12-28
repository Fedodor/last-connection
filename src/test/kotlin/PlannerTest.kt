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
            Trip("L3", "base", listOf(Call("A", 12, 12), Call("B", 8, 8)))
        }
    }

    @Test fun departureCannotPrecedeArrival() {
        assertThrows<IllegalArgumentException> {
            Trip("L1", "base", listOf(Call("A", 1, 0), Call("B", 6, 8)))
        }
    }

    @Test fun everyTripHasOrderedCalls() {
        val trips = compileFeed(Path.of("data/demo"))["trips"] as List<*>
        assertEquals(42, trips.size)
        assertEquals(listOf("URQ", "JAU", "BAR", "CIU"),
            (trips.first { (it as Trip).line == "L4" } as Trip).calls.map { it.id })
    }

    @Test fun transferTimesAreInMinutes() {
        assertEquals(mapOf("CAT" to 3, "URQ" to 4), compileFeed(Path.of("data/demo"))["walks"])
    }
}
