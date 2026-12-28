# Last Connection

[![Checks](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml/badge.svg)](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml)
![Svelte](https://img.shields.io/badge/Svelte-FF3E00?style=flat-square&logo=svelte&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-7048CE?style=flat-square&logo=kotlin&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?style=flat-square&logo=python&logoColor=white)
![GTFS](https://img.shields.io/badge/GTFS-Schedule-247452?style=flat-square)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=flat-square&logo=docker&logoColor=white)

**How late can you leave and still get home?** Last Connection finds the last feasible departure across Barcelona’s metro, bus and commuter rail networks. It shows how long each transfer takes, how much time you have to spare and what you can still catch if you miss a connection.

[Try the demo](#try-the-demo) · [Plan a trip](docs/guide.md) · [Self-host](docs/deployment.md) · [Explore the routing algorithm](docs/architecture.md)

![Last Connection showing a 23:40 departure from Paral·lel, a three-minute walk at Catalunya and arrival at Marina at 00:15](docs/demo.png)

## Try the demo

Download **last-connection** from the artifacts of a [successful Checks run](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml?query=branch%3Amain), extract it and open `index.html`. GitHub requires sign-in for artifact downloads. The app follows your browser’s language preferences. Choose Español, Català, English or Русский in the header to save a different preference on this device.

The demo uses real station names and **fictional schedules**. It runs offline without credentials. For an example, leave the default trip set to **Paral·lel → Marina** at 23:30 on 12 November 2026.

| Extra time requested at each transfer | Last departure | What happens at Catalunya |
| --- | --- | --- |
| 0 min | 23:40 | L3 arrives at 23:55. A three-minute walk leaves two minutes before L1 departs at midnight. |
| 2 min | 23:40 | The transfer meets your buffer exactly. You reach Marina at 00:15. |
| 3 min | 23:20 | The later connection falls short by one minute. At 23:30 the last feasible train has already left. |

## Run from source

Use JDK 21, Maven 3.9 and Node.js 24. From the repository root, run

```sh
mvn clean test exec:java
cd web
npm ci
npm run dev
```

Open the URL printed by Vite. See [Development](docs/development.md) for production builds, tests and operator imports.

## Choose a build

| Build | Timetable | Best for |
| --- | --- | --- |
| [Demo](docs/guide.md) | 14 stations and 42 synthetic trips | Exploring routing decisions and testing changes |
| [Local Barcelona build](docs/development.md#local-barcelona-build) | TMB metro and buses, optional Renfe services | Working with a private GTFS snapshot |
| [Self-hosted PWA](docs/deployment.md) | Seven evenings of TMB and Renfe service, refreshed on the server | Using the planner on a phone over HTTPS |

The browser computes routes locally and stores favorite stops on the device. The server keeps operator credentials and supplies optional TMB arrival forecasts. The installed app can search its saved timetable offline.

**Coverage matters.** Barcelona searches cover 20:00–04:59 local time with up to two transfers. Some bus times and walking links are estimates. Check late-night service with [TMB](https://www.tmb.cat/) and [Rodalies](https://rodalies.gencat.cat/) before travelling.

## Documentation

- [User guide](docs/guide.md) — compare journeys, recover from a missed train and install the app.
- [Architecture](docs/architecture.md) — follow a GTFS trip from import to the transfer calculation.
- [Development](docs/development.md) — build, test and package each edition.
- [Deployment](docs/deployment.md) — use Tailscale without a domain or publish through an HTTPS proxy.
- [HTTP API](docs/api.md) — inspect timetable freshness, arrival predictions and error responses.
