# Last Connection

[![Checks](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml/badge.svg)](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml)
![Kotlin](https://img.shields.io/badge/Kotlin-7048CE?style=flat-square&logo=kotlin&logoColor=white)
![Svelte](https://img.shields.io/badge/Svelte-C43800?style=flat-square&logo=svelte&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6650BE?style=flat-square&logo=vite&logoColor=white)
![GTFS](https://img.shields.io/badge/GTFS-Schedule-247452?style=flat-square)

**Can I stay ten more minutes and still catch my connection home?** Move the time slider, change your transfer buffer and see exactly when the last route disappears.

![Screenshot of the last trip from Paral·lel to Marina via Catalunya](docs/demo.png)

**Demo only.** The 11 Barcelona station names are real. The timetable, service exceptions and walking times are invented. The map is schematic. Use the operator’s timetable for travel.

## Try it in 30 seconds

Download the `last-connection` artifact from a [successful Checks run](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml), unzip it and open `index.html`. GitHub requires sign-in for artifact downloads. You can also build locally. Switch between Russian and English in the header.

1. Start with **Paral·lel → Marina**, Thursday 12 November 2026 at 23:30. The final L3 leaves at 23:40 and arrives at Catalunya at 23:55.
2. Walk three minutes to L1. The 00:00 train gets you to Marina at 00:15 the next day. Two minutes remain for delays.
3. Add a three-minute buffer. Now the 23:40 option falls short by one minute. The previous option left at 23:20.
4. Reset and change to Friday 13 November. Extra trains extend the last departure by an hour.

## How the planner works

- The [Kotlin compiler for the demo feed](src/main/kotlin/Planner.kt) reads a small [GTFS Schedule fixture](data/demo). It enumerates forward rides and pairs them at an allowed interchange when the second departure is reachable on foot.
- The [browser planner](web/src/route.js) applies the selected service date, calendar exceptions and extra walking buffer. It chooses the latest feasible departure and the earliest available arrival separately.
- Times use minutes since the start of the service day. For example, 24:15 stays at minute 1455 until display. This keeps cross-midnight comparisons in order. The slider covers 22:30 through 01:30 the following morning in Barcelona.
- The [Svelte interface](web/src/App.svelte) and [SVG diagram](web/src/Metro.svelte) run locally. Vite embeds the index, fonts, icons and application in one HTML file. No API keys, tile requests or backend service are needed at runtime.

## Build and test

Use JDK 21, Maven 3.9 and Node.js 24 with npm. From the repository root run

```sh
mvn clean test exec:java
cd web
npm ci
npm run check
npm test
npm run build
```

Open `web/dist/index.html` or run `npm run dev` from `web/`. Run the Maven command again after editing the timetable. The generated `web/src/timetable.json` stays out of Git.

## Scope and next steps

The fixture covers 2026–2027 with two lines, one same-station interchange, minute-aligned times and unrestricted boarding. Tests include all 110 ordered pairs of distinct stations. Enumerating all connections is practical at this scale. The full metro network will need a different search strategy.

- Verify data reuse terms and validate a real operator feed, including platform changes, restricted boarding and second-level times.
- Compare a round-based route search with the small exhaustive planner on the same fixtures.
- Add a geographic view with MapLibre and publish reproducible benchmarks.

[Original project brief in Russian](docs/idea.ru.md) · [GTFS Schedule reference](https://gtfs.org/documentation/schedule/reference/)
