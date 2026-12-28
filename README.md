# Last Connection

[![Checks](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml/badge.svg)](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml)
![Kotlin](https://img.shields.io/badge/Kotlin-7048CE?style=flat-square&logo=kotlin&logoColor=white)
![Svelte](https://img.shields.io/badge/Svelte-C43800?style=flat-square&logo=svelte&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6650BE?style=flat-square&logo=vite&logoColor=white)
![GTFS](https://img.shields.io/badge/GTFS-Schedule-247452?style=flat-square)

**Can I stay ten more minutes and still catch my connection home?** Move the time slider, change your transfer buffer and see exactly when the last route disappears.

![Screenshot of the last trip from Paral·lel to Ciutadella via Catalunya and Urquinaona](docs/demo.png)

**Public demo.** The 14 Barcelona station names are real. The timetable, service exceptions and walking times are invented. The map is schematic. Use the operator’s timetable for travel.

## Try it in 30 seconds

Download the `last-connection` artifact from a [successful Checks run](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml), unzip it and open `index.html`. GitHub requires sign-in for artifact downloads. You can also build locally. Switch between Russian and English in the header.

1. Start with **Paral·lel → Marina**, Thursday 12 November 2026 at 23:30. The final L3 leaves at 23:40 and arrives at Catalunya at 23:55.
2. Walk three minutes to L1. The 00:00 train gets you to Marina at 00:15 the next day. Two minutes remain for delays.
3. Add a three-minute buffer. Now the 23:40 option falls short by one minute. The previous option left at 23:20.
4. Reset and change to Friday 13 November. Extra trains extend the last departure by an hour.

5. Select **Try two transfers**. The second change is at Urquinaona. Arrive at 00:04, walk four minutes and take L4 at 00:10. The final arrival at Ciutadella is 00:25. Both changes leave two minutes to spare.

## How the planner works

- The [Kotlin compiler for the demo feed](src/main/kotlin/Planner.kt) reads a small [GTFS Schedule fixture](data/demo). It validates ordered stop times and bundles 42 trips with service calendars and station-specific walking times. The timetable is about 13 KB before compression.
- The [browser planner](web/src/route.js) applies the selected service date, calendar exceptions and extra walking buffer. A backward search finds the latest departure. Forward searches reconstruct the last itinerary and the earliest arrival from the requested time. Each round scans active trips once using the previous round’s best times, so one round corresponds to one train. Walking time and the selected buffer are charged at every change. The three-round cap allows two transfers.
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

## Private TMB timetable

The optional [Python importer](scripts/tmb.py) reads official TMB metro schedules. Use Python 3.11+ with time zone data and a [TMB developer account](https://developer.tmb.cat/). Set `TMB_APP_ID` and `App_Tmb` in the importer environment only. The latter is the API key. Keep both out of client configuration, Git and shell history.

From the repository root, after installing the web dependencies, run

```sh
python3 -m unittest discover -s scripts
python3 scripts/tmb.py --days 7
cd web
npm run build:tmb
```

Open `web/dist-tmb/index.html`. The start date defaults to today in Barcelona. Use `--start YYYY-MM-DD` and 1–14 days within the feed validity period. For offline import, add `--zip /path/to/gtfs.zip` with a trusted TMB archive. Refresh by rerunning both the importer and the build. Python reads the ZIP without extracting its files. The generated JSON and private HTML are ignored by Git. Check TMB’s reuse terms before distributing either. Public CI builds only the synthetic timetable.

The network view projects station coordinates on a grid. Segments connect consecutive stops. The search uses integer seconds, directional minimum transfer times between platforms, and grouping by parent station for origins and destinations. A shared station name alone never permits a transfer. The app considers trips ending at or after 21:00 on the selected service day and allows up to two changes. Times past 24:00 carry into the next morning. A separate service day may include further departures, especially during continuous weekend service. Always check [TMB](https://www.tmb.cat/) before travelling. Disruptions, delays, station access and real-time train positions are outside this snapshot.

## Scope and next steps

The fixture covers 2026–2027 with three lines, two same-station interchanges, minute-aligned times and unrestricted boarding. The [exhaustive test oracle](web/test/route.test.js) checks the latest departure and earliest arrival for 182 ordered station pairs across three service and buffer combinations. The synthetic fixture uses uniform walking times at each interchange. Both modes scan all active trips.

- Merge adjacent service days for continuous overnight service and display disruptions separately.
- Benchmark route-indexed RAPTOR against the full trip scan.
- Add a geographic view with MapLibre and publish reproducible benchmarks.

[Original project brief in Russian](docs/idea.ru.md) · [GTFS Schedule reference](https://gtfs.org/documentation/schedule/reference/)
