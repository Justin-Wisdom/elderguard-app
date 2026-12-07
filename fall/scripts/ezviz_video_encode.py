from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.config import load_config
from app.ezviz import EzvizClient, EzvizError


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Inspect or switch EZVIZ device video encode type."
    )
    parser.add_argument("--config", default="config.ezviz.yaml")
    parser.add_argument(
        "--stream-type",
        type=int,
        action="append",
        help="Stream type to inspect/switch. Repeatable. Defaults to 1 and 2.",
    )
    parser.add_argument(
        "--channel-no",
        type=int,
        help="Override channel number. Defaults to the configured channel.",
    )
    parser.add_argument(
        "--set",
        dest="target_encode",
        choices=["H264", "H265", "h264", "h265"],
        help="Switch the selected stream(s) to the target encode type.",
    )
    parser.add_argument(
        "--json",
        action="store_true",
        help="Print raw JSON only.",
    )
    args = parser.parse_args()

    cfg = load_config(args.config)
    client = EzvizClient(cfg.ezviz)
    stream_types = args.stream_type or [1, 2]
    channel_no = args.channel_no or cfg.ezviz.channel_no
    result: dict[str, object] = {
        "deviceSerial": cfg.ezviz.device_serial,
        "channelNo": channel_no,
        "streams": [],
    }

    for stream_type in stream_types:
        entry: dict[str, object] = {"streamType": stream_type}
        try:
            before = client.video_encode(stream_type=stream_type, channel_no=channel_no)
            entry["before"] = before
            if args.target_encode:
                switched = client.switch_video_encode(
                    encode_type=args.target_encode.upper(),
                    stream_type=stream_type,
                    channel_no=channel_no,
                )
                entry["switchResult"] = switched
                after = client.video_encode(stream_type=stream_type, channel_no=channel_no)
                entry["after"] = after
        except EzvizError as exc:
            entry["error"] = str(exc)
        result["streams"].append(entry)

    if args.json:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return

    print(f"设备序列号: {result['deviceSerial']}")
    print(f"通道号: {result['channelNo']}")
    for stream in result["streams"]:
        stream_type = stream["streamType"]
        print(f"\n码流类型 streamType={stream_type}")
        if "error" in stream:
            print(f"  查询失败: {stream['error']}")
            continue
        print(f"  切换前: {json.dumps(stream['before'], ensure_ascii=False)}")
        if "switchResult" in stream:
            print(f"  切换结果: {json.dumps(stream['switchResult'], ensure_ascii=False)}")
            print(f"  切换后: {json.dumps(stream['after'], ensure_ascii=False)}")


if __name__ == "__main__":
    main()
