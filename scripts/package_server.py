"""Assemble the deployable Compose bundle from an allowlist, without private data."""

import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

from refresh import parts

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "web/dist-server"


def build(target):
    if parts((ASSETS / "index.html").read_bytes())[1] != {}:
        raise ValueError("Expected the empty server template. Run npm run build:server.")
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        shutil.copyfile(ROOT / "docs/deployment.md", folder / "README.md")
        for file in ("Caddyfile", "compose.yaml"):
            shutil.copyfile(ROOT / file, folder / file)
        (folder / "scripts").mkdir()
        for module in ("server", "arrivals", "refresh", "configure", "tmb", "transit"):
            file = Path("scripts") / (module + ".py")
            shutil.copyfile(ROOT / file, folder / file)
        (folder / "web/dist-server").mkdir(parents=True)
        for name in ("index.html", "sw.js", "manifest.webmanifest",
                     "icon-180.png", "icon-192.png", "icon-512.png"):
            shutil.copyfile(ASSETS / name, folder / "web/dist-server" / name)
        subprocess.run([
            sys.executable, "-m", "pip", "install", "--no-compile", "--require-hashes",
            "--only-binary=:all:", "-r", str(ROOT / "scripts/requirements-server.txt"),
            "--target", str(folder / "vendor"),
        ], check=True)
        with ZipFile(target, "w", ZIP_DEFLATED) as archive:
            for file in sorted(folder.rglob("*")):
                if file.is_file() and "bin" not in file.relative_to(folder).parts:
                    archive.write(file, file.relative_to(folder))


if __name__ == "__main__":
    build(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "last-connection-server.zip")
