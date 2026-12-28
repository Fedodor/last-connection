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

## Compare transfer options

Reset, select **Try two transfers** and move the time back to 22:50. Compare **Last departure** with **More margin**. The latter finds the latest trip with at least five minutes left at every change after walking and your chosen buffer. A direct ride also qualifies. This option appears only when the last itinerary has a tight change and a qualifying alternative is still available.

Select **Arrive first** and expand **What if I miss** at a transfer. Choose how many minutes after departure you reach the boarding platform. The planner searches from that exact platform for the earliest arrival with up to two further changes. It keeps your transport filters, walking preferences and buffer. Results cover the loaded timetable only.

## Favorites

Expand **Favorites** below the stops to save the origin, destination or ordered pair. Select a saved stop as either endpoint, or select a route to run a fresh search with the current date, time and transfer settings. Endpoint transport modes are enabled automatically. Use × to remove an entry.

Only station IDs are stored in browser local storage. Demo and Barcelona lists are separate. Different ports, browsers and devices have separate lists. Blocked storage keeps changes in memory until reload. Entries missing from the current timetable are hidden.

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

## Install and use offline

Serve the entire production directory from HTTPS or loopback. For example, from the repository root run `python3 -m http.server 8766 --bind 127.0.0.1 --directory web/dist` and open [the local demo](http://127.0.0.1:8766/). Opening the HTML directly runs the standalone planner without service worker installation.

1. Open the download button in the header and wait for **Ready offline**. On Android use the install prompt or Chrome menu. On iPhone open the HTTPS site in Safari and choose **Share → Add to Home Screen**. A desktop loopback address works only on that computer.
2. Open the installed app online once. The service worker saves the planner, bundled timetable, manifest and icons for this scope. Routing, the diagram and favorites work offline while the browser retains storage. The cache excludes forecasts and map tiles.
3. The app checks for new builds when it opens, returns to the foreground or reconnects, and hourly while visible. Use **Update** to reload immediately or close all app windows to activate the waiting release. A failed installation leaves the active release available. Device storage limits and private browsing may affect persistence.

### Publish the demo

For GitHub Pages, select **GitHub Actions** as the Pages source in repository settings. Run **Checks** manually on `main` and enable **Publish the synthetic timetable to GitHub Pages**. Pushes and pull requests only run verification. The workflow validates the contents of `web/dist/` before upload. For another static HTTPS host, deploy that whole directory without rewriting the files. Keep `sw.js` revalidatable. The worker verifies the HTML digest before activating a release.

The public build uses the fictional feed. Keep `web/dist-tmb/` and the loopback arrival server private. Do not copy credentials into a static host or GitHub Pages.

## Self-hosted Barcelona service

The [Linux and Docker Compose guide](SERVER.md) covers a public HTTPS deployment with Caddy, existing reverse proxies and an optional private Tailscale Serve origin. Users open the PWA without a TMB key. The server imports seven nights, stores the last valid snapshot and proxies forecasts for known stops. Route searches and favorites stay on the device. Check operator redistribution terms before public deployment.

Download the **last-connection-server** artifact from Checks and unpack the ZIP inside. To build it locally, run `cd web && npm ci && npm run build:server`, then run `python3 scripts/package_server.py` from the repository root. Packaging includes a pinned Waitress dependency and an empty timetable template. It excludes operator data, caches and credentials. GitHub Actions builds the archive without accessing your server.

## Private timetable for metro, buses and Rodalies

The optional [Python importer](scripts/tmb.py) combines TMB metro and bus services with optional Renfe trains. Use Python 3.11+ with time zone data and a [TMB developer account](https://developer.tmb.cat/). Set `TMB_APP_ID` and `App_Tmb` only in the environment of the importer or local arrival server. The latter is the API key. Keep both out of client configuration, Git and shell history.

From the repository root, after installing the web dependencies, run

```sh
python3 -m unittest discover -s scripts
python3 scripts/tmb.py --days 7 --download-renfe
cd web
npm run build:tmb
```

Open `web/dist-tmb/index.html`. The start date defaults to today in Barcelona. Use `--start YYYY-MM-DD` and 1–14 evenings. Both sources must cover the following morning too. Omit `--download-renfe` for TMB only. To use trusted local archives instead of the download options, run

```sh
python3 scripts/tmb.py --zip /path/to/tmb.zip --renfe /path/to/renfe.zip --days 7
```

Rerun the importer and web build to refresh. The [Renfe Cercanías feed](https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip) is fetched separately without TMB credentials. Generated JSON and private HTML are ignored by Git. Check both operators’ reuse terms before distributing either. Public CI builds only the synthetic timetable.

### Automatic seven-night refresh

Run `python3 scripts/arrivals.py --refresh` from the repository root. This enables background imports while the server is running. It needs Python 3.11+ and the Europe/Madrid time zone database. On systems without that database, install `tzdata` with `python -m pip install tzdata`. The process checks at startup and hourly, downloading a new week once the service date changes at 05:00 in Barcelona. Renfe is refreshed only if already present. The browser checks the server for the new version independently. No GTFS download runs in the phone or the public demo.

The importer validates coverage and transport modes before replacing the embedded snapshot in `web/dist-tmb/index.html`. If an operator is unavailable, the server retries in an hour. The planner flags an expired week. The source JSON remains the manual build input, so rerun the importer before rebuilding with Vite. Omit `--refresh` to keep a fixed timetable.

### Exploring the private build

- Search by name without accents, bus stop number or line. Each bus stop has a separate ID for its direction. Use the mode buttons to restrict intermediate rides. Endpoint modes stay enabled.
- Try **T2B → Marina** to combine bus and metro, or **Paral·lel → Sitges** for metro and Rodalies when available. Check the destination sign on each leg. The network view projects stop coordinates and draws straight segments between calls.
- Each evening covers 20:00 through 04:59 local time. Post-midnight services can have times like 24:15 on the selected date or 00:15 on the next calendar date. The [importer](scripts/transit.py) resolves both calendars, including exceptions. “Last” means the last feasible route within this window and a maximum of two changes. Service can continue later.

### Nearby stops and street map

Open either stop picker and select **Stops near me**. The browser asks for location permission on demand. The picker ranks up to 60 matching stops within 3 km of your position. It respects mode and search filters. Distances are straight-line estimates. Set the departure slider to the time you expect to reach the stop. The app clears the position when the picker closes and does not send coordinates to the tile service.

For street maps, use the arrival server below, or serve only the private build without TMB credentials from the repository root with

```sh
python3 -m http.server 8766 --bind 127.0.0.1 --directory web/dist-tmb
```

Open [the local map build](http://127.0.0.1:8766/) and choose **Street map**. MapLibre requests visible tiles from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), revealing the viewed area and your IP to the tile provider. Tap stops for names, zoom and pan, or fit the route again. A and B mark the endpoints. Solid lines use the operator’s GTFS shape clipped to the selected ride. Colored dashes connect stops directly when shape data is missing or fails a plausibility check. Black dots along a link indicate a walk. These are not turn-by-turn directions.

The importer keeps each referenced shape once, namespaced by operator. The map projects each stop onto the nearest segment within 250 m and aligns the endpoints with stop markers. Either direction is supported. A segment shorter than 40% of the straight-line distance or longer than four times that distance plus 500 m falls back to a direct link. Loops, branches and shared station coordinates can still cause mismatches.

If WebGL or tiles are unavailable, the diagram remains usable. Opening the HTML directly keeps the diagram only. Review the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/) before deploying.

### Optional live TMB arrivals

After building the private HTML, run `python3 scripts/arrivals.py` from the repository root and open [the local planner](http://127.0.0.1:8765/). The server prompts for missing credentials. Keep this process on your own machine. Stop it with Ctrl+C. Opening the HTML directly still works offline without live controls.

Choose **TMB arrivals now** below the itinerary. Select a boarding stop or the inbound line at a transfer. The server calls TMB iBus or iTransit for that stop on demand, reuses results for up to 20 seconds and never sends the API key to the browser. Refresh manually. Forecasts expire after 60 seconds. The board always shows current Barcelona time, even while planning a different night.

At a transfer, each prediction within 15 minutes of the scheduled arrival with the same line and normalized destination gets its own comparison. The displayed spare time subtracts the forecast arrival, walking time and your buffer from the scheduled onward departure. Orange means fewer than five minutes remain. These endpoints lack a shared GTFS trip identifier, so several vehicles may qualify. Check the direction. An empty board does not imply cancellation. Route selection, onward services and Renfe remain schedule-based.

### Accuracy and coverage

- TMB provides some bus arrival times only at reference stops. The importer estimates intermediate times by cumulative straight-line distance. The interface flags all bus legs with ≈. It does not include other operators such as Nitbus.
- Metro transfers use directional GTFS minimum times. Optional estimated links use a 160 m radius, extended to 320 m for rail, with a detour factor of 1.35, walking speed of 1.1 m/s and extra access time. They do not account for barriers, crossings or station entrances. Disable estimated walks to use only explicit transfer edges. Apply a separate safety buffer to every change.
- Renfe coverage uses train services in the Catalonia group (route IDs beginning with 51, GTFS type 2). Replacement buses, long-distance trains and other operators are excluded. Fares, step-free access, disruptions and delays are outside the snapshot. Confirm travel with [TMB](https://www.tmb.cat/) and [Rodalies](https://rodalies.gencat.cat/).

## Scope and next steps

The fixture covers 2026–2027 with three lines, two same-station interchanges, minute-aligned times and unrestricted boarding. The [exhaustive test oracle](web/test/route.test.js) checks the latest departure and earliest arrival for 182 ordered station pairs across three service and buffer combinations. The synthetic fixture uses uniform walking times at each interchange. Both modes scan all active trips.

- Add verified pedestrian paths and display disruptions separately.
- Benchmark route-indexed RAPTOR against the full trip scan.
- Improve matching at branches and loops with GTFS shape distances when available.

[Original project brief in Russian](docs/idea.ru.md) · [GTFS Schedule reference](https://gtfs.org/documentation/schedule/reference/)
