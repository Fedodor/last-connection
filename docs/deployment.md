# Deploy Last Connection on Linux

This guide covers the Barcelona edition of Last Connection. The server downloads seven nights of service, keeps the last successful import on disk and handles TMB forecasts. A phone needs only the HTTPS address. The browser receives a timetable and computes routes locally.

## Choose an access model

| Goal | Start here | Who can connect |
| --- | --- | --- |
| Test on a phone without buying a domain | [Tailscale Serve](#private-access-with-tailscale-serve) | The configured Tailscale account |
| Use an existing Caddy installation or another HTTPS proxy | [Existing proxy](#existing-https-proxy) | Anyone who can reach the configured hostname, subject to your proxy rules |
| Publish a new site on a dedicated host | [Bundled Caddy](#bundled-caddy) | Anyone with the URL |

For a public service, check the TMB and Renfe redistribution terms, API quota and [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/). A visitor can save the timetable for offline use. The TMB key stays on the server.

## Prepare the host

Use Linux with Python 3.11+, Docker Engine, Docker Compose v2 and time zone data under `/usr/share/zoneinfo`. Run the commands as a regular user with access to the local Docker daemon. Have your [TMB App ID and key](https://developer.tmb.cat/) ready.

1. Download **last-connection-server** from a [successful Checks run](https://github.com/Fedodor/last-connection/actions/workflows/checks.yml?query=branch%3Amain). Extract the artifact and then the enclosed `last-connection-server.zip`.
2. Work in the directory containing `compose.yaml`. Inspect existing services before choosing a proxy.

```sh
docker compose version
docker ps --format 'table {{.Names}}\t{{.Ports}}'
ss -ltn | grep -E ':(80|443|8443|8765)\b' || true
```

3. Choose **one** configuration below. The setup command prompts for credentials without echoing them. It creates `private/config.json` with mode `0600` and writes Compose settings to `.env`. It refuses to overwrite either file. Keep both out of version control and web roots.

Compose publishes the planner at `127.0.0.1:8765`. Keep that port private. Serve the app at the root of a dedicated HTTPS origin. A loopback URL opened on a phone points to the phone itself.

## Private access with Tailscale Serve

Connect the server and phone to the same tailnet. Enable HTTPS and Serve for that network. Verify that the server has a MagicDNS name and that no existing Serve rule uses port 8443.

```sh
tailscale serve status
python3 scripts/configure.py
docker compose up -d
tailscale serve --bg --https=8443 http://127.0.0.1:8765
```

Enter the phone account’s exact Tailscale login when prompted. Open the printed address, such as `https://server.example.ts.net:8443/`, on the phone. The bundled Caddy service stays off. An existing Caddy instance on port 443 can continue running.

The application trusts the identity header supplied by Tailscale Serve. Use this mode on a trusted host where other local processes and containers cannot impersonate the proxy. Do not expose it through Funnel or an unrestricted proxy. The health endpoint reports readiness without checking identity.

## Existing HTTPS proxy

Point a dedicated hostname to the proxy. Replace `last.example.org` in both the command and proxy configuration. Use the plain Compose command to leave the bundled proxy off.

```sh
python3 scripts/configure.py --public-host last.example.org
docker compose up -d
```

For Caddy running directly on the host, add this site block to your existing configuration. Validate and reload it using your normal deployment procedure.

```caddyfile
last.example.org {
    encode gzip
    reverse_proxy 127.0.0.1:8765
}
```

For Caddy in another container, attach the proxy and planner to a shared, isolated Docker network. Use `planner:8765` as the upstream on that network. The proxy container’s loopback interface cannot reach the planner.

Preserve the original Host header. Disable HTML rewriting and proxy caching for the service worker and API. Compression is safe. Configure request limits at the edge for your expected traffic and TMB quota.

## Bundled Caddy

Use this option only when ports 80 and 443 are available. Configure public DNS and inbound TCP access on both ports. If the server is behind carrier-grade NAT, arrange a reachable HTTPS proxy or tunnel first.

```sh
python3 scripts/configure.py --public-host last.example.org
docker compose --profile https up -d
```

Caddy starts after the planner becomes healthy. It manages certificates and renewals. Preserve the Compose volumes when upgrading or restarting.

## Verify the installation

```sh
docker compose ps
docker compose logs --tail 30 planner
curl -i http://127.0.0.1:8765/healthz
```

The first import can take several minutes. A successful health check returns 200. Open `/api/v1/status` on your configured **HTTPS origin**. Check that `ready` is true and `serviceDate` falls between `first` and `last`. On the phone, try a route before installing through Safari or Chrome. Open the installed app online once and wait for **Ready offline**.

| Symptom | Check |
| --- | --- |
| 403 on the application | Verify the exact hostname, proxy Host header and, for Tailscale, the login and port. |
| 503 during startup | Check the logs, credentials, outbound HTTPS and operator coverage. With no saved timetable the importer retries every 15 minutes. |
| The app shows an expired week | Inspect `refreshFailed` and `last`. The server retries hourly when a previous snapshot exists. Check for an app update after a successful import. |
| The API returns 429 | Wait for in-flight requests to finish or for the request budget to recover. Cached results remain available. |

## Maintain the service

The server checks for a new service day hourly. Each evening ends at 05:00 in Barcelona. A successful refresh replaces `private/snapshot.json`. To rotate credentials, update `private/config.json` securely and restart the planner with `docker compose restart planner`.

For an upgrade, back up `.env` and `private/` securely, replace the application files with a new bundle and recreate the containers. Use `docker compose up -d --force-recreate` for an external proxy or Serve. Include `--profile https` before `up` if you use bundled Caddy. Recheck readiness and the timetable dates.

To switch from private to public access, stop the private instance, retire only its Serve rule and configure a fresh directory for the new origin. Browser favorites and offline storage are scoped to each origin.
