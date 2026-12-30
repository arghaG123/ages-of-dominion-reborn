#!/usr/bin/env python3
"""Deterministically extract all 61 production WebP assets and catalog metadata
for the Panoramic HD Kingdom Redesign from the owner-approved standalone prototype.

Usage:
    python docs/plan/references/kingdom-panoramic-20261230/scripts/extract_kingdom_panoramic_assets.py
    python docs/plan/references/kingdom-panoramic-20261230/scripts/extract_kingdom_panoramic_assets.py --dry-run
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import io
import json
import re
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[5]
DEFAULT_PROTOTYPE = REPO_ROOT / "docs/plan/references/kingdom-panoramic-20261230/panoramic-hd-kingdom-prototype.html"
OUT_ASSET_ROOT = REPO_ROOT / "assets/derivatives/kingdom-panoramic-20261230"
OUT_CATALOG = REPO_ROOT / "src/data/kingdom-panoramic-20261230.json"

PANORAMA_KEYS = [
    ("stone", "stone.webp"),
    ("bronze", "bronze.webp"),
    ("iron", "iron.webp"),
    ("medieval", "medieval.webp"),
    ("gunpowder", "gunpowder.webp"),
    ("industrial", "industrial.webp"),
    ("modern", "modern.webp"),
    ("future", "future.webp"),
    ("day1_frontier", "day1-frontier.webp"),
]

# Exact visually verified 1344x756 valley coordinates for all 18 real campaign plots + perimeter walls.
# Verified on Day-1, Medieval, Industrial (with exact RAIL_SPLINE) & Future: zero river/wall/rail/HUD overlap,
# minimum pairwise separation >= 76px; all points safely inside x=[146..1244], y=[292..642].
PLOT_ANCHORS = {
    "townhall": {"x": 584,  "y": 298, "rx": 116, "ry": 74, "scafW": 196, "scafH": 128, "zone": "citadel",    "region": "citadel"},
    "P01":      {"x": 482,  "y": 586, "rx": 52,  "ry": 32, "scafW": 146, "scafH": 96,  "zone": "buildplot",  "region": "upper"},
    "P02":      {"x": 416,  "y": 484, "rx": 52,  "ry": 32, "scafW": 144, "scafH": 86,  "zone": "barracks",   "region": "upper"},
    "P03":      {"x": 556,  "y": 464, "rx": 48,  "ry": 30, "scafW": 116, "scafH": 80,  "zone": "armory",     "region": "upper"},
    "P04":      {"x": 654,  "y": 522, "rx": 50,  "ry": 30, "scafW": 136, "scafH": 78,  "zone": "market",     "region": "upper"},
    "P05":      {"x": 774,  "y": 468, "rx": 52,  "ry": 32, "scafW": 150, "scafH": 92,  "zone": "guild",      "region": "upper"},
    "P06":      {"x": 1196, "y": 292, "rx": 44,  "ry": 26, "scafW": 124, "scafH": 78,  "zone": "hill-farm",  "region": "upper"},
    "P07":      {"x": 484,  "y": 396, "rx": 44,  "ry": 26, "scafW": 124, "scafH": 78,  "zone": "upper-west", "region": "upper"},
    "P08":      {"x": 702,  "y": 396, "rx": 44,  "ry": 26, "scafW": 124, "scafH": 78,  "zone": "upper-east", "region": "upper"},
    "P09":      {"x": 844,  "y": 438, "rx": 44,  "ry": 26, "scafW": 124, "scafH": 78,  "zone": "east-ward",  "region": "upper"},
    "P10":      {"x": 184,  "y": 432, "rx": 56,  "ry": 32, "scafW": 146, "scafH": 82,  "zone": "quarry",     "region": "lower"},
    "P11":      {"x": 146,  "y": 504, "rx": 44,  "ry": 26, "scafW": 128, "scafH": 78,  "zone": "lumberyard", "region": "lower"},
    "P12":      {"x": 392,  "y": 558, "rx": 42,  "ry": 26, "scafW": 126, "scafH": 78,  "zone": "lower-west", "region": "lower"},
    "P13":      {"x": 614,  "y": 594, "rx": 46,  "ry": 28, "scafW": 128, "scafH": 78,  "zone": "south-plaza","region": "lower"},
    "P14":      {"x": 782,  "y": 554, "rx": 46,  "ry": 28, "scafW": 130, "scafH": 80,  "zone": "se-hall",    "region": "lower"},
    "P15":      {"x": 1244, "y": 406, "rx": 48,  "ry": 28, "scafW": 138, "scafH": 82,  "zone": "east-vale",  "region": "lower"},
    "P16":      {"x": 1114, "y": 330, "rx": 52,  "ry": 30, "scafW": 152, "scafH": 84,  "zone": "farms",      "region": "lower"},
    "P17":      {"x": 890,  "y": 520, "rx": 42,  "ry": 26, "scafW": 130, "scafH": 80,  "zone": "east-gate",  "region": "lower"},
    "walls":    {"x": 806,  "y": 642, "rx": 78,  "ry": 42, "scafW": 144, "scafH": 90,  "zone": "gatehouse",  "region": "perimeter"},
}


def decode_data_uri(uri: str) -> bytes:
    if not isinstance(uri, str) or "," not in uri:
        raise ValueError("Invalid data URI")
    header, payload = uri.split(",", 1)
    if "webp" not in header.lower():
        raise ValueError(f"Expected WebP data URI, got: {header[:40]}")
    return base64.b64decode(payload)


def write_and_verify_webp(rel_path: str, raw: bytes, dry_run: bool) -> dict:
    with Image.open(io.BytesIO(raw)) as im:
        width, height = im.size
        if im.format != "WEBP":
            raise ValueError(f"{rel_path}: decoded format {im.format}, expected WEBP")
    digest = hashlib.sha256(raw).hexdigest()
    if not dry_run:
        target = REPO_ROOT / rel_path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(raw)
    return {
        "file": rel_path.replace("\\", "/"),
        "width": width,
        "height": height,
        "bytes": len(raw),
        "sha256": digest,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract Panoramic HD Kingdom assets from approved prototype.")
    parser.add_argument("--prototype", type=Path, default=DEFAULT_PROTOTYPE)
    parser.add_argument("--dry-run", action="store_true", help="Verify decoding and hashes without writing files.")
    args = parser.parse_args()

    html = args.prototype.read_text(encoding="utf-8")
    match = re.search(r"const ASSETS = (\{.*?\});\n", html)
    if not match:
        raise SystemExit("ERROR: Could not locate 'const ASSETS = {...};' in prototype HTML.")
    assets = json.loads(match.group(1))

    catalog = {
        "version": "kingdom-panoramic-v1-20261230",
        "stage": [1344, 756],
        "assetNamespace": "assets/derivatives/kingdom-panoramic-20261230",
        "assetCount": 0,
        "panoramas": {},
        "sprites3d": {},
        "cleanPlates": {},
        "scaffold": {},
        "plotAnchors": PLOT_ANCHORS,
    }

    total_bytes = 0
    count = 0

    for key, filename in PANORAMA_KEYS:
        raw = decode_data_uri(assets["panoramas"][key])
        rel = f"assets/derivatives/kingdom-panoramic-20261230/panoramas/{filename}"
        info = write_and_verify_webp(rel, raw, args.dry_run)
        if (info["width"], info["height"]) != (1344, 756):
            raise ValueError(f"Panorama {key} expected 1344x756, got {info['width']}x{info['height']}")
        catalog["panoramas"][key] = info
        total_bytes += info["bytes"]
        count += 1

    for key, meta in assets["sprites3d"].items():
        raw = decode_data_uri(meta["img"])
        rel = f"assets/derivatives/kingdom-panoramic-20261230/sprites3d/{key}.webp"
        info = write_and_verify_webp(rel, raw, args.dry_run)
        catalog["sprites3d"][key] = {
            **info,
            "fw": meta["fw"],
            "fh": meta["fh"],
            "cols": meta["cols"],
            "rows": meta["rows"],
            "angles": meta["angles"],
            "ax": meta["ax"],
            "ay": meta["ay"],
            "unitsW": meta.get("unitsW", 5.0),
        }
        total_bytes += info["bytes"]
        count += 1

    for key, cp in assets["cleanPlates"].items():
        raw = decode_data_uri(cp["img"])
        rel = f"assets/derivatives/kingdom-panoramic-20261230/clean-plates/{key}.webp"
        info = write_and_verify_webp(rel, raw, args.dry_run)
        catalog["cleanPlates"][key] = {
            **info,
            "x": cp["x"],
            "y": cp["y"],
            "w": cp["w"],
            "h": cp["h"],
        }
        total_bytes += info["bytes"]
        count += 1

    scaf_raw = decode_data_uri(assets["scaffold"])
    scaf_info = write_and_verify_webp(
        "assets/derivatives/kingdom-panoramic-20261230/scaffold/scaffold-timber.webp",
        scaf_raw,
        args.dry_run,
    )
    catalog["scaffold"] = scaf_info
    total_bytes += scaf_info["bytes"]
    count += 1

    catalog["assetCount"] = count
    if count != 61:
        raise ValueError(f"Expected exactly 61 assets, extracted {count}")

    if not args.dry_run:
        OUT_CATALOG.parent.mkdir(parents=True, exist_ok=True)
        OUT_CATALOG.write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")

    print(json.dumps({
        "dryRun": args.dry_run,
        "assetCount": count,
        "panoramas": len(catalog["panoramas"]),
        "sprites3d": len(catalog["sprites3d"]),
        "cleanPlates": len(catalog["cleanPlates"]),
        "scaffold": 1,
        "totalBytes": total_bytes,
        "totalMB": round(total_bytes / (1024 * 1024), 2),
        "catalogPath": str(OUT_CATALOG.relative_to(REPO_ROOT)).replace("\\", "/"),
    }, indent=2))


if __name__ == "__main__":
    main()
