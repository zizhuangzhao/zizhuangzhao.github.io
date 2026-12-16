#!/usr/bin/env python3
"""Build the public Skydive robotics dashboard dataset.

The dashboard is a curated snapshot of the CC0 Awesome Skydive Robotics
dataset. This script reads the fork's data/resources.json, normalizes the
fields used by the page, copies local cover images into assets/skydive/covers,
and writes resources/skydive-robotics/data.json.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "resources" / "skydive-robotics" / "data.json"
COVERS = ROOT / "assets" / "skydive" / "covers"
UPSTREAM = "https://github.com/LambdaHumanoid/Awesome-skydive-robotics"
FORK = "https://github.com/zizhuangzhao/Awesome-skydive-robotics"


def clean(value: object) -> str:
    return " ".join(str(value or "").split())


def shorten(value: object, limit: int = 240) -> str:
    text = clean(value)
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def as_list(value: object) -> list[str]:
    if isinstance(value, list):
        return [clean(item) for item in value if clean(item)]
    if clean(value):
        return [clean(value)]
    return []


def heat_record(value: object) -> dict[str, object] | None:
    if not isinstance(value, dict):
        return None
    record: dict[str, object] = {}
    for key in ("rank", "score", "count", "as_of"):
        if value.get(key) not in (None, ""):
            record[key] = value[key]
    return record or None


def copy_cover(item: dict[str, object], source: Path, entry_id: str) -> str | None:
    """Copy the first local image supplied by the upstream repository."""
    for field in ("thumbnail", "image"):
        value = clean(item.get(field))
        if not value.startswith("assets/"):
            continue
        origin = source / value
        if not origin.is_file():
            continue
        suffix = origin.suffix.lower()
        if suffix not in {".jpg", ".jpeg", ".png", ".webp", ".gif"}:
            continue
        COVERS.mkdir(parents=True, exist_ok=True)
        target = COVERS / f"{entry_id}{suffix}"
        if not target.is_file() or target.read_bytes() != origin.read_bytes():
            shutil.copyfile(origin, target)
        return f"../../assets/skydive/covers/{target.name}"
    return None


def source_commit(source: Path) -> str:
    try:
        result = subprocess.run(
            ["git", "-C", str(source), "rev-parse", "HEAD"],
            check=True,
            capture_output=True,
            text=True,
        )
        return result.stdout.strip()
    except Exception:
        return ""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, required=True, help="Path to the Awesome-skydive-robotics checkout")
    parser.add_argument("--commit", default="", help="Optional source commit override")
    args = parser.parse_args()

    source = args.source.expanduser().resolve()
    data_path = source / "data" / "resources.json"
    if not data_path.is_file():
        raise SystemExit(f"missing source data: {data_path}")
    raw_entries = json.loads(data_path.read_text(encoding="utf-8"))

    entries: list[dict[str, object]] = []
    for item in raw_entries:
        url = clean(item.get("url"))
        if not url.startswith(("https://", "http://")):
            continue
        description = item.get("description") if isinstance(item.get("description"), dict) else {}
        zh = shorten(description.get("zh") or item.get("zh"))
        en = shorten(description.get("en") or item.get("en"))
        outcome = clean(item.get("outcome"))
        if outcome not in {"success", "partial", "unknown"}:
            outcome = "unlabeled"
        entry_id = clean(item.get("id"))
        entries.append(
            {
                "id": entry_id,
                "name": clean(item.get("name")),
                "name_zh": clean(item.get("name_zh")) or clean(item.get("name")),
                "author": clean(item.get("author")),
                "url": url,
                "kind": clean(item.get("kind")) or "video",
                "category": clean(item.get("category")),
                "environment": as_list(item.get("environment")),
                "embodiment": as_list(item.get("embodiment")),
                "tasks": as_list(item.get("tasks")),
                "outcome": outcome,
                "platform": clean(item.get("source_platform")) or "Other",
                "added": clean(item.get("added")),
                "heat": heat_record(item.get("heat")),
                "cover": copy_cover(item, source, entry_id),
                "zh": zh,
                "en": en,
            }
        )

    def sort_key(entry: dict[str, object]) -> tuple:
        heat = entry.get("heat") or {}
        rank = heat.get("rank")
        score = heat.get("score")
        return (
            rank is None,
            rank if isinstance(rank, (int, float)) else 10**9,
            -(score if isinstance(score, (int, float)) else 0),
            str(entry.get("added") or ""),
            str(entry.get("id") or ""),
        )

    entries.sort(key=sort_key)

    environment = Counter()
    embodiment = Counter()
    tasks = Counter()
    outcomes = Counter()
    platforms = Counter()
    kinds = Counter()
    for entry in entries:
        for key in entry["environment"]:
            environment[key] += 1
        for key in entry["embodiment"]:
            embodiment[key] += 1
        for key in entry["tasks"]:
            tasks[key] += 1
        outcomes[str(entry["outcome"])] += 1
        platforms[str(entry["platform"])] += 1
        kinds[str(entry["kind"])] += 1

    last_check = ""
    last_check_path = source / "data" / "last-check.json"
    if last_check_path.is_file():
        try:
            last_check = clean(json.loads(last_check_path.read_text(encoding="utf-8")).get("last_check"))
        except Exception:
            last_check = ""

    meta = {
        "title": "Awesome Skydive Robotics · 项目看板",
        "generated_at": datetime.now(timezone.utc).replace(microsecond=0).isoformat(),
        "source_checked": last_check,
        "source_commit": args.commit or source_commit(source),
        "source_repo": UPSTREAM,
        "fork_repo": FORK,
        "license": "CC0-1.0",
        "total": len(entries),
    }
    stats = {
        "total": len(entries),
        "videos": kinds.get("video", 0),
        "projects": kinds.get("project", 0),
        "covers": sum(1 for entry in entries if entry.get("cover")),
        "simulation": environment.get("simulation", 0),
        "hardware": environment.get("hardware", 0),
        "outcomes": {key: outcomes.get(key, 0) for key in ("success", "partial", "unknown", "unlabeled")},
        "platforms": dict(platforms.most_common()),
        "kinds": dict(kinds.most_common()),
        "tasks": dict(tasks.most_common(12)),
        "embodiment": dict(embodiment.most_common()),
    }

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(
        json.dumps({"meta": meta, "stats": stats, "entries": entries}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"wrote {OUTPUT.relative_to(ROOT)} · {len(entries)} entries · {stats['covers']} covers · {OUTPUT.stat().st_size} bytes")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
