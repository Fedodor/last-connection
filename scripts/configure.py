"""Interactive first run. Store configuration outside the downloaded app files."""

import argparse
import json
import os
import subprocess
from getpass import getpass

from server import ROOT, STATE, validate


def main():
    config = STATE / "config.json"
    if config.exists() or (ROOT / ".env").exists():
        raise SystemExit("Existing settings found. No changes made.")
    parser = argparse.ArgumentParser()
    parser.add_argument("--public-host", help="Dedicated public DNS name without scheme or port")
    args = parser.parse_args()
    if args.public_host:
        host = args.public_host.lower()
        access, login = "public", ""
    else:
        status = json.loads(subprocess.check_output(["tailscale", "status", "--json"]))
        host = status["Self"]["DNSName"].rstrip(".").lower() + ":8443"
        access = "private"
        login = input("Your exact Tailscale login (phone account): ").strip()
    print(f"{access} origin: https://{host}/")
    values = validate({
        "access": access,
        "host": host,
        "login": login,
        "app_id": getpass("TMB App ID: ").strip(),
        "app_key": getpass("TMB App key: ").strip(),
    })
    security = subprocess.check_output(
        ["docker", "info", "--format", "{{json .SecurityOptions}}"], text=True
    )
    uid, gid = (0, 0) if "name=rootless" in security else (os.getuid(), os.getgid())
    os.umask(0o077)
    STATE.mkdir(exist_ok=True, mode=0o700)
    with config.open("x") as out:
        json.dump(values, out)
    with (ROOT / ".env").open("x") as out:
        out.write(f"LC_UID={uid}\nLC_GID={gid}\n")
        if access == "public":
            out.write(f"LC_PUBLIC_HOST={host}\n")
    print("Configuration saved. Start Compose using the selected proxy mode.")


if __name__ == "__main__":
    main()
