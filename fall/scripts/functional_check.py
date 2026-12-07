from __future__ import annotations

import json
import subprocess
import sys
import time
import urllib.request
from pathlib import Path


def main() -> None:
    root = Path(__file__).resolve().parents[1]
    report_dir = root / "reports"
    report_dir.mkdir(exist_ok=True)
    port = 8010
    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=root,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    report = {"checks": []}
    try:
        time.sleep(4)
        status = get_json(f"http://127.0.0.1:{port}/api/status")
        report["checks"].append({"name": "status_api", "ok": bool(status.get("running")), "data": status})
        time.sleep(16)
        events = get_json(f"http://127.0.0.1:{port}/api/events?limit=5")
        report["checks"].append({"name": "event_generation", "ok": len(events.get("items", [])) > 0, "data": events})
    finally:
        try:
            post(f"http://127.0.0.1:{port}/api/stop")
        except Exception:
            pass
        proc.terminate()
        proc.wait(timeout=5)

    report["ok"] = all(item["ok"] for item in report["checks"])
    out = report_dir / "functional_report.json"
    out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if not report["ok"]:
        raise SystemExit(1)


def get_json(url: str):
    with urllib.request.urlopen(url, timeout=10) as response:
        return json.loads(response.read().decode("utf-8"))


def post(url: str):
    request = urllib.request.Request(url, data=b"", method="POST")
    with urllib.request.urlopen(request, timeout=10) as response:
        return response.read()


if __name__ == "__main__":
    main()
