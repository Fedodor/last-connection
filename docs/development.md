# Development

[Project overview](../README.md) · [Architecture](architecture.md) · [Deployment](deployment.md)

Run each command block from the repository root unless indicated otherwise. The examples use a POSIX shell. Use JDK 21, Maven 3.9, Node.js 24 and npm. Python 3.11+ is required for operator imports, server packaging and Python tests.

## Build the demo

```sh
mvn clean test exec:java
cd web
npm ci
npm run dev
```

Maven validates the Kotlin compiler and generates `web/src/timetable.json` from the [synthetic feed](../data/demo). Rerun Maven after editing the fixture. Vite prints the development URL.

## Verify changes

```sh
python3 -m unittest discover -s scripts
mvn clean test exec:java
cd web
npm ci
npm run check
npm test
npm run build
node verify-public.js
```

Tests use synthetic data. No operator credentials are required. The public build check validates the asset list, icon sizes, manifest scope and service worker revision. It rejects a private feed embedded in the demo.

| npm script in `web/` | Output | Required input |
| --- | --- | --- |
| `npm run build` | `web/dist/` | Kotlin-generated demo timetable |
| `npm run build:tmb` | `web/dist-tmb/` | Local operator snapshot |
| `npm run build:server` | `web/dist-server/` | Empty data template populated by the server at runtime |

For an offline smoke test, serve the production demo on loopback.

```sh
python3 -m http.server 8766 --bind 127.0.0.1 --directory web/dist
```

Open [the demo](http://127.0.0.1:8766/), wait for **Ready offline**, disable networking in browser developer tools and reload. Swap the endpoints and confirm the itinerary changes. Opening the HTML directly also supports the planner, but skips service worker installation.

## Local Barcelona build

Install web dependencies with `npm ci` in `web/`. The importer needs the Europe/Madrid time zone database. On systems without one, run `python3 -m pip install tzdata`.

For downloads, configure `TMB_APP_ID` and `App_Tmb` in the importer environment through your secret manager. The latter is the API key. Obtain credentials from the [TMB developer portal](https://developer.tmb.cat/). Keep both values out of the web build environment, version control and shell history.

```sh
python3 scripts/tmb.py --days 7 --download-renfe
cd web
npm run build:tmb
```

Omit `--download-renfe` for TMB only. The importer downloads the [Renfe archive](https://ssl.renfe.com/ftransit/Fichero_CER_FOMENTO/fomento_transit.zip) separately without TMB credentials. For trusted local archives use the following import command instead, then run the same web build.

```sh
python3 scripts/tmb.py --zip /path/to/tmb.zip --renfe /path/to/renfe.zip --days 7
```

The start date defaults to today in Barcelona. Use `--start YYYY-MM-DD` and `--days` from 1 to 14. Both feeds must cover the following morning. Git ignores the generated `web/src/tmb.local.json` and private output directory.

### Test maps and forecasts

| Goal | Command from the repository root | URL |
| --- | --- | --- |
| Street map with a fixed timetable | `python3 -m http.server 8766 --bind 127.0.0.1 --directory web/dist-tmb` | [Port 8766](http://127.0.0.1:8766/) |
| Map and TMB forecasts | `python3 scripts/arrivals.py` | [Port 8765](http://127.0.0.1:8765/) |
| Forecasts and daily imports | `python3 scripts/arrivals.py --refresh` | [Port 8765](http://127.0.0.1:8765/) |

The local forecast server prompts for missing credentials. Stop it with Ctrl+C. Keep it on loopback. For a phone or public deployment use the [Compose service](deployment.md).

With `--refresh`, the server checks at startup and hourly. Once the service day advances at 05:00 in Barcelona, it imports seven evenings and updates the built HTML and service worker. It includes Renfe only if the previous snapshot included rail. The importer leaves the last loaded copy available on download failure. Rebuilds still use the original source JSON, so rerun the importer before rebuilding with Vite.

## Package the self-hosted application

```sh
(cd web && npm ci && npm run build:server)
python3 scripts/package_server.py
```

The packager validates the empty template and installs a hash-pinned Waitress dependency via pip. The resulting `last-connection-server.zip` contains the runtime, assets, Compose configuration and [deployment guide](deployment.md) as its top-level README. It contains no timetable or credentials. The server imports data on first launch.

## Publish the synthetic demo

The [Checks workflow](../.github/workflows/checks.yml) produces two separate artifacts, **last-connection** and **last-connection-server**. A push runs verification without deploying either artifact.

For GitHub Pages, select **GitHub Actions** as the Pages source in repository settings. Run **Checks** manually on `main` and enable **Publish the synthetic timetable to GitHub Pages**. For another static HTTPS host, deploy only `web/dist/`, preserve file contents and allow revalidation of `sw.js`. HTML rewriting invalidates the service worker digest.
