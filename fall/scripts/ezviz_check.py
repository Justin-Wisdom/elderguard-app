from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

import cv2

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.config import load_config
from app.ezviz import EzvizClient


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--config", default="config.example.yaml")
    parser.add_argument("--device-info", action="store_true")
    parser.add_argument("--show-url", action="store_true")
    parser.add_argument("--read-frame", action="store_true")
    args = parser.parse_args()

    cfg = load_config(args.config)
    client = EzvizClient(cfg.ezviz)
    if args.device_info:
        info = client.device_info()
        safe_info = {k: v for k, v in info.items() if "token" not in k.lower()}
        print(json.dumps(safe_info, ensure_ascii=False, indent=2))
        return

    live = client.live_address()
    result = {
        "url": live.url if args.show_url else mask_url(live.url),
        "expire_time": live.expire_time,
    }
    if args.read_frame:
        cap = cv2.VideoCapture(live.url, cv2.CAP_FFMPEG)
        ok, frame = cap.read()
        cap.release()
        result["frame_read_ok"] = bool(ok)
        if ok:
            result["frame_shape"] = list(frame.shape)
    print(json.dumps(result, ensure_ascii=False, indent=2))


def mask_url(url: str) -> str:
    parts = urlsplit(url)
    safe_query = ""
    if parts.query:
        safe_query = "..."
    netloc = parts.netloc
    if "@" in netloc:
        netloc = "***@" + netloc.rsplit("@", 1)[1]
    return urlunsplit((parts.scheme, netloc, parts.path[:48] + ("..." if len(parts.path) > 48 else ""), safe_query, ""))


if __name__ == "__main__":
    main()
