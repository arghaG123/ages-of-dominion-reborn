"""
Slice, chroma-key, despill, resize, and package real AI-generated painted game UI icons
and the regenerated E02-bandit sprite.

Strictly NO procedural drawing (no PIL.ImageDraw / SVG / canvas primitives):
PIL & NumPy are used solely for slicing, alpha-keying, resizing, and lossless WebP conversion
of real AI-generated artwork.
"""

import argparse
import hashlib
import json
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
ICONS_OUT_DIR = ROOT / "assets" / "derivatives" / "game-ui-icons-20261209"
DIORAMA_OUT_DIR = ROOT / "assets" / "derivatives" / "adventure-diorama-20261208"
DEFAULT_RAW_DIR = Path(
    r"C:\Users\pupan\.gemini\antigravity\brain\8fce94cb-c50a-495d-9cc3-a6d72683b9e6"
)

GENERATOR_ID = "gemini-3.1-flash-image-preview / image-generator (Nano Banana)"

ICON_SHEETS = [
    {
        "file": "ui_icons_sheet_1_1797142990062.jpg",
        "rows": 3,
        "cols": 3,
        "ids": [
            ("nav-kingdom", "nav"),
            ("nav-adventure", "nav"),
            ("nav-hero", "nav"),
            ("nav-army", "nav"),
            ("nav-war", "nav"),
            ("ui-menu", "ui"),
            ("ui-save", "ui"),
            ("ui-back", "ui"),
            ("ui-places", "ui"),
        ],
    },
    {
        "file": "ui_icons_sheet_2_1797143010878.jpg",
        "rows": 3,
        "cols": 3,
        "ids": [
            ("ui-quests", "ui"),
            ("ui-bag", "ui"),
            ("ui-camp", "ui"),
            ("ui-diplomacy", "ui"),
            ("ui-end-day", "ui"),
            ("ui-zoom-in", "ui"),
            ("ui-zoom-out", "ui"),
            ("ui-center-hero", "ui"),
            ("ui-dir-arrow", "ui"),
        ],
    },
    {
        "file": "ui_icons_sheet_3_1797142988820.jpg",
        "rows": 3,
        "cols": 3,
        "ids": [
            ("ui-build", "ui"),
            ("ui-forge", "ui"),
            ("ui-market", "ui"),
            ("ui-story", "ui"),
            ("ui-settings", "ui"),
            ("ui-help", "ui"),
            ("ui-defense", "ui"),
            ("ui-auto", "ui"),
            ("ui-step", "ui"),
        ],
    },
    {
        "file": "ui_icons_sheet_4_1797143010496.jpg",
        "rows": 3,
        "cols": 3,
        "ids": [
            ("ui-check", "ui"),
            ("ui-equip", "ui"),
            ("ui-unequip", "ui"),
            ("ui-pause", "ui"),
            ("ui-play", "ui"),
            ("ui-speed", "ui"),
            ("ui-blast", "ui"),
            ("slot-helm", "slot"),
            ("slot-weapon", "slot"),
        ],
    },
    {
        "file": "ui_icons_sheet_5_1797142987211.jpg",
        "rows": 2,
        "cols": 2,
        "ids": [
            ("slot-offhand", "slot"),
            ("slot-armor", "slot"),
            ("slot-boots", "slot"),
            ("slot-accessory", "slot"),
        ],
    },
]


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def chroma_key_magenta(rgb_img: Image.Image) -> Image.Image:
    """Remove solid #FF00FF magenta key background cleanly and despill edges."""
    arr = np.array(rgb_img.convert("RGB"), dtype=np.float32)
    r = arr[:, :, 0]
    g = arr[:, :, 1]
    b = arr[:, :, 2]

    # Magenta excess: both R and B exceed G significantly while R & B stay close
    mag_excess = np.minimum(r, b) - g
    rb_diff = np.abs(r - b)

    # Pure key background mask
    is_bg = (mag_excess > 95.0) & (r > 150.0) & (b > 150.0) & (rb_diff < 90.0)

    # Smooth alpha ramp across anti-aliased border (mag_excess in [16..95])
    alpha = np.ones_like(r, dtype=np.float32)
    edge_zone = (mag_excess > 16.0) & (rb_diff < 110.0) & (r > 90.0) & (b > 90.0)
    alpha = np.where(is_bg, 0.0, alpha)
    ramp = np.clip((95.0 - mag_excess) / (95.0 - 16.0), 0.0, 1.0)
    alpha = np.where(edge_zone & (~is_bg), ramp, alpha)

    # Un-premultiply RGB against (255, 0, 255) on semi-transparent edge pixels
    safe_a = np.maximum(alpha, 0.08)
    edge_mask = (alpha > 0.0) & (alpha < 0.995)
    r_out = np.where(edge_mask, np.clip((r - (1.0 - alpha) * 255.0) / safe_a, 0.0, 255.0), r)
    g_out = np.where(edge_mask, np.clip(g / safe_a, 0.0, 255.0), g)
    b_out = np.where(edge_mask, np.clip((b - (1.0 - alpha) * 255.0) / safe_a, 0.0, 255.0), b)

    # Hard despill on any remaining edge pixels AND 1px interior neighbors touching background
    bg_img = Image.fromarray(((is_bg | edge_zone).astype(np.uint8) * 255), "L")
    near_bg = np.array(bg_img.filter(ImageFilter.MaxFilter(5))) > 0
    excess_after = np.minimum(r_out, b_out) - g_out
    despill = (edge_mask | near_bg) & (excess_after > 3.0)
    # Remove magenta component cleanly: clamp the lesser-excess channel to g + 2
    r_out = np.where(despill & (r_out > g_out), r_out - np.minimum(excess_after, r_out - g_out) * 0.85, r_out)
    b_out = np.where(despill & (b_out > g_out), np.minimum(b_out, g_out + 2.0), b_out)

    # Also clean any residual pinkish pixels anywhere on low-alpha or very thin fringe
    low_a = alpha < 0.14
    alpha = np.where(low_a, 0.0, alpha)

    out = np.zeros((arr.shape[0], arr.shape[1], 4), dtype=np.uint8)
    out[:, :, 0] = np.where(alpha > 0, np.clip(r_out, 0, 255), 0).astype(np.uint8)
    out[:, :, 1] = np.where(alpha > 0, np.clip(g_out, 0, 255), 0).astype(np.uint8)
    out[:, :, 2] = np.where(alpha > 0, np.clip(b_out, 0, 255), 0).astype(np.uint8)
    out[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def find_split_indices(proj: np.ndarray, parts: int) -> list[int]:
    """Find cleanest gutter cut positions near expected grid splits."""
    length = len(proj)
    cuts = [0]
    for k in range(1, parts):
        target = int(round(length * k / parts))
        window = int(round(length * 0.08))
        lo = max(1, target - window)
        hi = min(length - 1, target + window)
        sub = proj[lo:hi]
        min_val = sub.min()
        candidates = np.where(sub == min_val)[0] + lo
        # Pick candidate closest to target inside the flat minimum gutter
        best = int(candidates[len(candidates) // 2])
        cuts.append(best)
    cuts.append(length)
    return cuts


def count_fringe(rgba_img: Image.Image) -> dict:
    """Count edge pixels near-pure magenta or green after compositing on #101010 and #F0F0F0."""
    arr = np.array(rgba_img, dtype=np.float32)
    a = arr[:, :, 3:4] / 255.0
    rgb = arr[:, :, :3]
    alpha_mask = (arr[:, :, 3] > 0) & (arr[:, :, 3] < 250)
    results = {}
    for bg_name, bg_val in [("101010", 16.0), ("F0F0F0", 240.0)]:
        comp = rgb * a + bg_val * (1.0 - a)
        r, g, b = comp[:, :, 0], comp[:, :, 1], comp[:, :, 2]
        magenta = int(np.sum(alpha_mask & (r > 180) & (b > 180) & (g < 85)))
        green = int(np.sum(alpha_mask & (g > 180) & (r < 95) & (b < 95)))
        results[bg_name] = {"magenta": magenta, "green": green}
    return results


def fit_icon_canvas(cell_rgba: Image.Image, canvas_size: int = 128, fill_ratio: float = 0.84) -> Image.Image:
    """Crop transparent margins and fit icon to ~84% of a 128x128 transparent canvas."""
    bbox = cell_rgba.getbbox()
    if not bbox:
        raise ValueError("Empty icon cell after chroma key")
    cropped = cell_rgba.crop(bbox)
    w, h = cropped.size
    target_max = int(round(canvas_size * fill_ratio))
    scale = target_max / max(w, h)
    nw = max(1, int(round(w * scale)))
    nh = max(1, int(round(h * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    ox = (canvas_size - nw) // 2
    oy = (canvas_size - nh) // 2
    canvas.paste(resized, (ox, oy), resized)
    return canvas


def save_png_and_webp(img: Image.Image, png_path: Path, webp_path: Path, max_webp_bytes: int):
    png_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(png_path, format="PNG", optimize=True)
    img.save(webp_path, format="WEBP", lossless=True, quality=100, method=6, exact=True)
    webp_bytes = webp_path.stat().st_size
    if webp_bytes > max_webp_bytes:
        # Fall back to high-quality lossy WebP only if lossless exceeds cap
        img.save(webp_path, format="WEBP", lossless=False, quality=94, method=6)
        webp_bytes = webp_path.stat().st_size
    assert webp_bytes <= max_webp_bytes, f"{webp_path} ({webp_bytes} B) exceeds {max_webp_bytes} B"
    return png_path.read_bytes(), webp_path.read_bytes()


def process_icons(raw_dir: Path) -> dict:
    ICONS_OUT_DIR.mkdir(parents=True, exist_ok=True)
    provenance = {}

    for sheet_spec in ICON_SHEETS:
        sheet_path = raw_dir / sheet_spec["file"]
        if not sheet_path.is_file():
            raise FileNotFoundError(f"Missing raw AI icon sheet: {sheet_path}")
        raw_img = Image.open(sheet_path).convert("RGB")
        rgba_sheet = chroma_key_magenta(raw_img)
        alpha_arr = np.array(rgba_sheet)[:, :, 3] > 20

        row_proj = alpha_arr.sum(axis=1)
        col_proj = alpha_arr.sum(axis=0)
        y_cuts = find_split_indices(row_proj, sheet_spec["rows"])
        x_cuts = find_split_indices(col_proj, sheet_spec["cols"])

        idx = 0
        for r in range(sheet_spec["rows"]):
            for c in range(sheet_spec["cols"]):
                if idx >= len(sheet_spec["ids"]):
                    break
                icon_id, category = sheet_spec["ids"][idx]
                idx += 1

                cell = rgba_sheet.crop((x_cuts[c], y_cuts[r], x_cuts[c + 1], y_cuts[r + 1]))
                icon_128 = fit_icon_canvas(cell, canvas_size=128, fill_ratio=0.84)
                fringe = count_fringe(icon_128)
                assert all(v["magenta"] == 0 and v["green"] == 0 for v in fringe.values()), (
                    f"Fringe detected in {icon_id}: {fringe}"
                )

                png_path = ICONS_OUT_DIR / f"{icon_id}.png"
                webp_path = ICONS_OUT_DIR / f"{icon_id}.webp"
                png_data, webp_data = save_png_and_webp(icon_128, png_path, webp_path, max_webp_bytes=35840)

                provenance[icon_id] = {
                    "png": f"assets/derivatives/game-ui-icons-20261209/{icon_id}.png",
                    "webp": f"assets/derivatives/game-ui-icons-20261209/{icon_id}.webp",
                    "pngBytes": len(png_data),
                    "webpBytes": len(webp_data),
                    "sha256": sha256_bytes(webp_data),
                    "pngSha256": sha256_bytes(png_data),
                    "category": category,
                    "generator": GENERATOR_ID,
                    "sourceSheet": sheet_spec["file"],
                    "fringeOn101010AndF0F0F0": fringe,
                }
                print(f"Icon {icon_id:16s} -> {len(webp_data):5d} B (fringe=0)")

    prov_path = ICONS_OUT_DIR / "provenance.json"
    prov_path.write_text(json.dumps(provenance, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(provenance)} real AI icons + provenance to {prov_path}")
    return provenance


def process_bandit(raw_dir: Path) -> dict:
    raw_bandit = raw_dir / "e02_bandit_raw_1797142804618.jpg"
    if not raw_bandit.is_file():
        raise FileNotFoundError(f"Missing raw AI bandit sprite: {raw_bandit}")
    img = Image.open(raw_bandit).convert("RGB")
    rgba = chroma_key_magenta(img)
    bbox = rgba.getbbox()
    assert bbox, "Empty bandit sprite after chroma key"
    cropped = rgba.crop(bbox)
    w, h = cropped.size
    target_h = 280
    target_w = max(1, int(round(w * (target_h / h))))
    resized = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)

    fringe = count_fringe(resized)
    assert all(v["magenta"] == 0 and v["green"] == 0 for v in fringe.values()), (
        f"Fringe detected in E02-bandit: {fringe}"
    )

    png_path = DIORAMA_OUT_DIR / "E02-bandit.png"
    webp_path = DIORAMA_OUT_DIR / "E02-bandit.webp"
    png_data, webp_data = save_png_and_webp(resized, png_path, webp_path, max_webp_bytes=122880)
    print(f"Bandit E02-bandit ({target_w}x{target_h}) -> PNG {len(png_data)} B, WebP {len(webp_data)} B (fringe=0)")
    return {
        "id": "E02-bandit",
        "png": "assets/derivatives/adventure-diorama-20261208/E02-bandit.png",
        "webp": "assets/derivatives/adventure-diorama-20261208/E02-bandit.webp",
        "dimensions": [target_w, target_h],
        "pngBytes": len(png_data),
        "webpBytes": len(webp_data),
        "sha256": sha256_bytes(webp_data),
        "pngSha256": sha256_bytes(png_data),
        "generator": GENERATOR_ID,
        "sourceRaw": raw_bandit.name,
        "fringeOn101010AndF0F0F0": fringe,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--raw-dir", type=Path, default=DEFAULT_RAW_DIR)
    parser.add_argument("--skip-bandit", action="store_true")
    args = parser.parse_args()

    prov = process_icons(args.raw_dir)
    if not args.skip_bandit:
        bandit_info = process_bandit(args.raw_dir)
        # Store bandit provenance alongside icons provenance metadata
        prov_meta_path = ICONS_OUT_DIR / "bandit-provenance.json"
        prov_meta_path.write_text(json.dumps(bandit_info, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
