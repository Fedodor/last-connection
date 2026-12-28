# HTTP API

[Deployment](deployment.md) · [Architecture](architecture.md)

The self-hosted application uses the same HTTPS origin for the PWA and its API. Use the exact configured hostname. In private mode, Tailscale Serve supplies the account identity. Clients never send a TMB key. Browser route searches run locally.

## Readiness

`GET /healthz` returns an empty JSON object. Status 200 means a snapshot is loaded. Status 503 means the first import has not completed. This endpoint is available on the host loopback interface for Docker health checks. A loaded snapshot can be out of date.

## Timetable status

`GET /api/v1/status` returns the current service day and import state. The following response shows a loaded week.

```json
{
  "first": "2026-12-28",
  "last": "2027-01-03",
  "stops": 2855,
  "trips": 9968,
  "ready": true,
  "refreshFailed": false,
  "serviceDate": "2026-12-28"
}
```

Dates are ISO calendar dates in Barcelona. The service day rolls over at 05:00. The range is inclusive. Counts describe the entire snapshot. Before the first successful import, the response omits dates other than `serviceDate` and both counts. If a refresh fails, the last loaded week can still be served.

## TMB arrivals

`GET /api/v1/arrivals/{mode}/{code}` accepts `bus` or `metro` and a numeric stop code in the loaded feed. Bus codes identify a direction. Metro codes identify an individual station on a line. Include the `X-Last-Connection: 1` header. This header identifies an application request and provides no authentication.

```sh
curl -H 'X-Last-Connection: 1' https://last.example.org/api/v1/arrivals/metro/323
```

This example shows two predicted arrivals at Paral·lel.

```json
{
  "updated": 1798452000,
  "rows": [
    [1798452120, "L3", "Trinitat Nova"],
    [1798452180, "L3", "Zona Universitària"]
  ]
}
```

Each row contains the predicted arrival, line and destination, ordered by arrival. Timestamps are Unix seconds. An empty array means no predictions are available. Clients should filter past arrivals and discard forecasts 60 seconds after `updated`.

Each server process reuses results for 20 seconds and allows up to four concurrent upstream requests and 30 requests per rolling minute. Only one request per stop can be in flight.

| Status | Meaning |
| --- | --- |
| 403 | Host or private account check failed. |
| 404 | Unknown path, unsupported stop or missing application header. |
| 405 | Unsupported HTTP method. Use GET for arrivals. |
| 429 | Duplicate in-flight request or exhausted server budget. Retry later. |
| 502 | TMB returned an unusable response or could not be reached. |
| 503 | The server has no usable snapshot yet. |

Check the HTTP status before parsing a response. Startup errors can be plain text. The local development forecast server exposes only the arrival routes and PWA assets. The synthetic demo runs entirely in the browser.
