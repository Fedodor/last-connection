# How Last Connection finds the last ride home

[Project overview](../README.md) · [Development](development.md) · [HTTP API](api.md)

A late departure is useful only if the passenger can board every onward service. Last Connection works backward from the destination to find that departure, then works forward to reconstruct the trip. The browser has everything it needs to repeat the search as the user changes the time or buffer.

## Data flow

```mermaid
flowchart LR
    D[Synthetic GTFS] --> K[Kotlin compiler]
    K --> P[Demo PWA]
    T[TMB and Renfe GTFS] --> I[Python importer]
    I --> S[Seven-night snapshot]
    S --> B[Barcelona PWA]
    P --> R[Browser routing engine]
    B --> R
    R --> V[Itinerary and diagram]
    TMB[TMB iBus and iTransit] --> A[Forecast API]
    A --> F[Arrival board]
    V --> F
```

| Component | Responsibility |
| --- | --- |
| [Kotlin compiler](../src/main/kotlin/Planner.kt) | Validate stop order and turn the [demo fixture](../data/demo) into a small JSON timetable. |
| [Python importer](../scripts/tmb.py) | Filter services, reconcile operator identifiers and calendars, and retain route geometry. |
| [Server](../scripts/server.py) | Refresh the snapshot, serve the PWA and fetch predictions for known stops. |
| [Browser planner](../web/src/route.js) | Filter active trips, search in both directions and explain transfer margins. |
| [Svelte interface](../web/src/App.svelte) | Present the itinerary, alternatives, favorites and maps. |

## Service days and midnight

GTFS can express a next-day arrival as `24:15`. In the demo that is minute 1,455, so it sorts after `23:55`. The demo covers 22:30–01:30 and stores minute-aligned calls.

The Barcelona importer keeps second-level times from 20:00 through 04:59. It checks both the selected service date and the next calendar date. A trip at `00:15` on the next service date can therefore appear alongside a trip at `24:15` on the selected date. The [calendar logic](../scripts/transit.py) applies weekday rules and service exceptions before merging those calls. The web app displays **+1** after midnight.

## Search and transfer rules

1. Filter trips by service date and enabled transport modes. Keep the best known time per boarding platform. Group platforms by station only when selecting endpoints.
2. Scan trips backward. At each change, subtract the required walking time and the passenger’s buffer. A round can use only labels from the preceding round, so three rounds allow at most three rides.
3. Search forward from the latest feasible departure to recover its legs. A second forward search from the selected ready time finds the earliest arrival. Each round scans all active trips.
4. If a change is tight, repeat the search with five additional minutes at each transfer. If the selected buffer eliminates all remaining routes, a zero-buffer comparison can identify the missed connection.

For the demo’s midnight L1, the incoming L3 arrives at 23:55. The five-minute gap minus the three-minute walk leaves two minutes. A two-minute buffer satisfies the constraint exactly. A three-minute buffer fails it by one minute.

A missed-connection search starts on the actual boarding platform at the missed departure time plus the selected delay. It may use up to two further transfers. Starting at the parent station instead would allow an instantaneous platform change.

The [exhaustive test](../web/test/route.test.js) compares both search directions with independent enumeration for all 182 ordered station pairs across three date and buffer combinations. [Platform tests](../web/test/platforms.test.js) cover directional walking links and missed connections.

## Coverage and approximations

- **Metro.** Explicit transfers use directional GTFS minimum times. The importer adds no estimated metro-to-metro shortcuts.
- **Bus.** Some TMB trips supply times only at reference stops. The importer interpolates intermediate calls by cumulative straight-line distance. The interface marks bus legs with ≈. Other operators, including Nitbus, are outside this feed.
- **Rail.** Renfe services use Catalonia route IDs starting with `51` and GTFS type `2`. Replacement buses and long-distance trains are excluded.
- **Walking.** Optional links use a 160 m radius, extended to 320 m for rail, a 1.35 detour factor, a walking speed of 1.1 m/s and additional access time. They cannot account for barriers, crossings or station entrances. Disable estimated walks to require explicit links.
- **Geometry.** The [map code](../web/src/geo.js) projects stops onto the nearest shape segment within 250 m. A section shorter than 40% of the direct distance or longer than four times that distance plus 500 m falls back to a dashed direct link. Loops and branches can still cause mismatches.

The timetable omits fares, step-free access and unplanned disruptions. The last result is limited to the loaded evening and transfer cap. Later services may exist outside that window.

## Forecasts and offline storage

The [arrival board](../web/src/arrivals.js) compares predicted arrivals against the scheduled onward departure. The feeds lack a shared trip identifier. The comparison uses line, direction and time proximity, and never changes the scheduled route.

The [service worker](../web/sw.js) verifies the HTML digest before activating a release. It caches the application, embedded timetable, icons and manifest under the installation scope. Forecast responses and street tiles stay outside that cache. The browser keeps favorite stop IDs separately in local storage.

Further reading · [GTFS Schedule](https://gtfs.org/documentation/schedule/reference/) · [Round-Based Public Transit Routing](https://www.microsoft.com/en-us/research/publication/round-based-public-transit-routing/) · [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/)
