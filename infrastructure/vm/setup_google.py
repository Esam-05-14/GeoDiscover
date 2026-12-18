"""Install only the Google OAuth credentials on the existing GeoDiscover VM."""
import json
from pathlib import Path
import re
import shutil
import subprocess
import time
from urllib.request import Request, urlopen
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
HOST = "geodiscover-esam.denmarkeast.cloudapp.azure.com"
REMOTE = r"""#!/usr/bin/env bash
set -euo pipefail
cd /opt/geodiscover
umask 077
grep -Fxq 'APP_URL=https://geodiscover-esam.denmarkeast.cloudapp.azure.com' release.env
test ! -e release.next.env
python3 - <<'PY'
import os
from pathlib import Path
from tempfile import NamedTemporaryFile

keys = ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET")
lines = Path(".env").read_text().splitlines()
keep = [line for line in lines if line.partition("=")[0].strip() not in keys]
with NamedTemporaryFile(mode="w", dir=".", delete=False) as out:
    out.write("\n".join(keep + [k + "=" + os.environ[k] for k in keys]) + "\n")
os.replace(out.name, ".env")
PY
unset GOOGLE_CLIENT_ID GOOGLE_CLIENT_SECRET
docker compose --env-file .env --env-file release.env up -d --no-deps --pull never --wait --wait-timeout 120 api
python3 - <<'PY'
from urllib.parse import urlsplit, parse_qs
from subprocess import check_output
host = "geodiscover-esam.denmarkeast.cloudapp.azure.com"
url = "https://" + host + "/api/auth/google/"
target = urlsplit(check_output(["curl", "-fsS", "--max-time", "10", "--retry", "5",
    "--retry-all-errors", "--resolve", host + ":443:127.0.0.1",
    "-o", "/dev/null", "-w", "%{redirect_url}", url + "redirect"], text=True))
params = parse_qs(target.query)
if not (target.scheme == "https" and target.hostname == "accounts.google.com"
        and params.get("client_id") and params.get("state")
        and params.get("redirect_uri") == [url + "callback"]):
    raise SystemExit("Google redirect check failed")
PY
"""


def credentials():
    params = []
    for line in (ROOT / "geoBackend/.env").read_text().splitlines():
        name, _, value = line.partition("=")
        if name in ("GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"):
            value = value.strip().strip("'").strip('"')
            if not re.fullmatch(r"[a-zA-Z0-9._-]+", value):
                raise SystemExit(f"Check {name} in geoBackend/.env")
            params.append({"name": name, "value": value})
    if len(params) != 2 or len({p["name"] for p in params}) != 2:
        raise SystemExit("Provide one Google client ID and one secret in geoBackend/.env")
    return params


def az(*args):
    return json.loads(subprocess.check_output([shutil.which("az") or "az", *args, "-o", "json"], text=True))


def main():
    vm = az("vm", "show", "-g", "geodiscover-vm-rg", "-n", "geodiscover-vm", "-d")
    if vm.get("fqdns") != HOST:
        raise SystemExit("Check your Azure subscription and VM hostname.")
    token = az("account", "get-access-token", "--resource", "https://management.azure.com/")["accessToken"]
    name = "google-" + uuid4().hex
    uri = "https://management.azure.com" + vm["id"] + "/runCommands/" + name + "?api-version=2024-11-01"

    def request(method, body=None):
        req = Request(uri + ("&$expand=instanceView" if method == "GET" else ""),
                      data=json.dumps(body).encode() if body else None, method=method,
                      headers={"Authorization": "Bearer " + token, "Content-Type": "application/json"})
        with urlopen(req, timeout=90) as response:
            return response.read()

    request("PUT", {"location": vm["location"], "properties": {
        "source": {"script": REMOTE}, "protectedParameters": credentials(), "timeoutInSeconds": 300}})
    try:
        for _ in range(90):
            time.sleep(5)
            props = json.loads(request("GET"))["properties"]
            view = props.get("instanceView") or {}
            if view.get("executionState") == "Succeeded" and view.get("exitCode") == 0:
                print("Verified the Google redirect. Complete sign-in in your browser.")
                return
            if props.get("provisioningState") == "Failed" or view.get("executionState") in ("Failed", "TimedOut", "Canceled"):
                raise SystemExit("VM setup failed. Check HTTPS, pending deployments and API health.")
        raise SystemExit("Timed out waiting for the VM.")
    finally:
        request("DELETE")


if __name__ == "__main__":
    main()
