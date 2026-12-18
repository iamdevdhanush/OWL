import shutil
import sys
from pathlib import Path


def main() -> int:
    checks = {
        "python": sys.version.split()[0],
        "node": shutil.which("node"),
        "npm": shutil.which("npm"),
        "git": shutil.which("git"),
        "docker": shutil.which("docker"),
        "tirion": shutil.which("tirion"),
        "sonar-scanner": shutil.which("sonar-scanner"),
    }
    print("OWL Prerequisite Diagnostics")
    print("=" * 40)
    for name, val in checks.items():
        status = f"OK ({val})" if val else "MISSING"
        print(f"{name:16s}: {status}")

    omega_dist = Path(__file__).resolve().parents[1] / "apps" / "runner" / "omega-runtime" / "dist" / "index.js"
    print(f"{'omega-runtime':16s}: {'BUILT' if omega_dist.exists() else 'NOT BUILT (run npm install && npm run build in apps/runner/omega-runtime)'}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

