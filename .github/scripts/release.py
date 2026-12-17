"""Run on the Ubuntu VM in /opt/geodiscover after the candidate images are pulled."""
from pathlib import Path
import os

import subprocess
import sys


def setting(file, name):
    for line in Path(file).read_text().splitlines():
        key, _, value = line.partition("=")
        if key == name and value:
            return value
    raise ValueError(f"Missing {name} in {file}")


def start_and_check(suffix):
    release = f"release{suffix}.env"
    host = setting(release, "APP_HOST")
    # Azure supplies the candidate settings as environment variables. Compose
    # would otherwise use them in preference to the saved release file.
    env = os.environ.copy()
    for key in ("IMAGE_TAG", "REGISTRY", "APP_URL", "APP_HOST", "CADDY_FILE"):
        env.pop(key, None)
    subprocess.run([
        "docker", "compose", "--env-file", ".env", "--env-file", release,
        "-f", f"compose{suffix}.yaml", "up", "-d", "--wait",
        "--wait-timeout", "180", "--pull", "never",
    ], check=True, env=env)
    for path in ("/up", "/"):
        status = subprocess.check_output([
            "curl", "-fsS", "--resolve", f"{host}:443:127.0.0.1",
            "--retry", "40", "--retry-all-errors", "--retry-delay", "3",
            "--retry-max-time", "125" if suffix == ".next" and path == "/up" else "25",
            "--max-time", "8", "-o", "/dev/null", "-w", "%{http_code}",
            f"https://{host}{path}",
        ], text=True)
        if status != "200":
            raise RuntimeError(f"{path} returned {status}")


def restore():
    if not Path("release.env").is_file():
        raise RuntimeError("No previous release exists. Inspect the first deployment.")
    print("Restoring", setting("release.env", "IMAGE_TAG"), flush=True)
    start_and_check("")
    print("Previous release passed HTTPS checks.", flush=True)


def deploy():
    if Path("release.env").exists() != Path("compose.yaml").exists():
        raise RuntimeError("Incomplete saved release. Check the VM before deploying.")
    try:
        start_and_check(".next")
    except (OSError, ValueError, RuntimeError, subprocess.CalledProcessError):
        print("Candidate failed on the VM.", flush=True)
        restore()
        raise


def finish(action, expected):
    if setting("release.next.env", "IMAGE_TAG") != expected:
        raise RuntimeError("Candidate changed. Refusing to modify another release.")
    if action == "rollback":
        restore()
        return
    if action != "confirm":
        raise ValueError(action)
    Path("compose.next.yaml").replace("compose.yaml")
    Path("release.next.env").replace("release.env")
    print("Confirmed", expected)


if __name__ == "__main__":
    if sys.argv[1:] == ["deploy"]:
        deploy()
    else:
        finish(*sys.argv[1:])
