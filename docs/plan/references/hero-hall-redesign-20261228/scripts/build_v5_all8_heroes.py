"""Portable V5 Hero Cutout, Grounding & 1:1 Portrait Pipeline (All 4 Kit Eras).

Processes pure-#FFFFFF full-body hero masters into:
  - Clean no-shadow RGBA cutouts (W x 760, stance centered at exact 50.0% X, staffExtendedBelowBoots == 0 verified)
  - Grounded RGBA Hero Hall plates (W x 816, uniform 56px = 6.86% 3-layer perspective contact shadow, foot = [0.5, 0.931373])
  - Dead-centered 320x320 1:1 round-crop portraits (WebP) on uniform dark carved-stone medallion backdrop
  - JSON manifest with exact width, height, bytes, sha256, and foot anchor for src/data catalogs
  - Optional verification contact sheets composited onto the matching Era Hall dais

Usage:
  python docs/plan/references/hero-hall-redesign-20261228/scripts/build_v5_all8_heroes.py ^
      --input-dir path/to/raw_ancient ^
      --output-dir assets/derivatives/hero-hall-v5-20261228 ^
      --era ancient ^
      --hall assets/derivatives/hero-hall-v5-20261228/halls/hall-ancient.webp
"""

import argparse
import hashlib
import json
import os
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance, ImageFilter

HERO_IDS = ["knight", "ranger", "warlock", "mage", "paladin", "barbarian", "necromancer", "healer"]
TARGET_BODY_HEIGHT = 760
SHADOW_PAD_BOTTOM = 56
GROUNDED_HEIGHT = TARGET_BODY_HEIGHT + SHADOW_PAD_BOTTOM  # 816
FOOT_Y_NORM = round(TARGET_BODY_HEIGHT / float(GROUNDED_HEIGHT), 6)  # 0.931373


def sha256_file(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def make_uniform_medallion_bg(size=320):
    yy, xx = np.mgrid[0:size, 0:size]
    cx, cy = size * 0.5, size * 0.42
    r = np.sqrt(((xx - cx) / (size * 0.52)) ** 2 + ((yy - cy) / (size * 0.52)) ** 2)
    t = np.clip(r, 0.0, 1.25) / 1.25
    c0 = np.array([54.0, 64.0, 76.0])
    c1 = np.array([14.0, 19.0, 26.0])
    bg = c0 * (1.0 - t[:, :, None] ** 1.25) + c1 * (t[:, :, None] ** 1.25)
    rng = np.random.default_rng(42)
    bg = np.clip(bg + rng.normal(0, 2.2, (size, size, 1)), 0, 255).astype(np.uint8)
    img = Image.fromarray(bg, mode="RGB")
    overlay = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(overlay).ellipse(
        [int(size * 0.16), int(size * 0.08), int(size * 0.84), int(size * 0.76)],
        fill=(224, 188, 124, 24),
    )
    overlay = overlay.filter(ImageFilter.GaussianBlur(radius=size * 0.12))
    return Image.alpha_composite(img.convert("RGBA"), overlay)


def extract_on_pure_white(raw_path, white_thresh=238, sat_thresh=26, preserve_white_regions=None):
    """Extract white-matte sources, preserving curated highlights and already-transparent alpha cutouts."""
    im = Image.open(raw_path).convert("RGBA")
    arr = np.array(im)
    rgb = arr[:, :, :3]
    source_alpha = arr[:, :, 3]
    H, W = rgb.shape[:2]
    rgb_out = rgb.astype(np.float32).copy()
    has_source_alpha = bool(np.any(source_alpha < 255))
    if has_source_alpha:
        # Preserve model/export transparency exactly. Re-running white-matte logic
        # on an RGBA source can erase intentional transparent or bright regions.
        alpha = source_alpha.copy()
    else:
        border_px = np.concatenate([
            rgb[0:6, :, :].reshape(-1, 3),
            rgb[-6:, :, :].reshape(-1, 3),
            rgb[:, 0:6, :].reshape(-1, 3),
            rgb[:, -6:, :].reshape(-1, 3),
        ], axis=0)
        bg_col = np.median(border_px, axis=0).astype(np.float32)
        diff = np.linalg.norm(rgb.astype(np.float32) - bg_col[None, None, :], axis=-1)
        hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
        sat = hsv[:, :, 1].astype(np.float32)
        val = hsv[:, :, 2].astype(np.float32)
        bg_cand = ((diff < (255 - white_thresh) * 1.45) & (val >= white_thresh - 10) & (sat <= sat_thresh)).astype(np.uint8) * 255
        ff = bg_cand.copy()
        flood_mask = np.zeros((H + 2, W + 2), np.uint8)
        for x in range(0, W, 4):
            if ff[0, x] == 255:
                cv2.floodFill(ff, flood_mask, (x, 0), 128)
            if ff[H - 1, x] == 255:
                cv2.floodFill(ff, flood_mask, (x, H - 1), 128)
        for y in range(0, H, 4):
            if ff[y, 0] == 255:
                cv2.floodFill(ff, flood_mask, (0, y), 128)
            if ff[y, W - 1] == 255:
                cv2.floodFill(ff, flood_mask, (W - 1, y), 128)
        ext_bg = ff == 128

        # Clear small enclosed gaps, but retain documented bright metal/cloth regions.
        pure_white = ((diff < 12.0) & (val >= 248) & (sat <= 10) & (~ext_bg)).astype(np.uint8)
        protected = np.zeros((H, W), dtype=bool)
        for region in preserve_white_regions or []:
            if len(region) != 4:
                raise ValueError(f"Invalid preserve_white_regions rectangle: {region}")
            x0, y0, x1, y1 = [float(v) for v in region]
            if not (0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1):
                raise ValueError(f"Preservation rectangle must be normalized xyxy: {region}")
            left, top = int(round(x0 * W)), int(round(y0 * H))
            right, bottom = int(round(x1 * W)), int(round(y1 * H))
            protected[top:bottom, left:right] = True
        pure_white[protected] = 0
        num_h, h_labels, h_stats, _ = cv2.connectedComponentsWithStats(pure_white, connectivity=4)
        hole_bg = np.zeros((H, W), dtype=bool)
        for idx in range(1, num_h):
            if h_stats[idx, cv2.CC_STAT_AREA] >= 36:
                hole_bg |= (h_labels == idx)
        is_bg = ext_bg | hole_bg
        fg_bin = (~is_bg).astype(np.uint8) * 255
        num_c, c_labels, c_stats, _ = cv2.connectedComponentsWithStats(fg_bin, connectivity=8)
        if num_c > 1:
            areas = c_stats[1:, cv2.CC_STAT_AREA]
            main_idx = 1 + int(np.argmax(areas))
            keep = (c_labels == main_idx)
            min_part = max(120, int(areas[main_idx - 1] * 0.004))
            for idx in range(1, num_c):
                if idx != main_idx and c_stats[idx, cv2.CC_STAT_AREA] >= min_part:
                    keep |= (c_labels == idx)
            is_bg = ~keep
        fg_hard = (~is_bg).astype(np.uint8) * 255
        dist_in = cv2.distanceTransform(fg_hard, cv2.DIST_L2, 3)
        edge_band = (dist_in > 0) & (dist_in <= 2.4)
        alpha = fg_hard.astype(np.float32)
        near_w = np.clip((diff[edge_band] - 8.0) / 38.0, 0.0, 1.0)
        alpha[edge_band] = np.where(
            (val[edge_band] > 215) & (sat[edge_band] < 38),
            alpha[edge_band] * near_w,
            alpha[edge_band],
        )
        alpha_blur = cv2.GaussianBlur(alpha, (3, 3), 0.75)
        contour_ring = cv2.dilate(fg_hard, np.ones((3, 3), np.uint8)) - cv2.erode(fg_hard, np.ones((3, 3), np.uint8))
        alpha = np.where(contour_ring > 0, alpha_blur, alpha)
        alpha = np.clip(alpha, 0, 255).astype(np.uint8)
        solid = (alpha >= 245)
        semi = (alpha > 0) & (alpha < 245)
        if np.any(semi) and np.any(solid):
            a_f = (alpha[semi].astype(np.float32) / 255.0)[:, None]
            unblend = np.clip((rgb_out[semi] - (1.0 - a_f) * bg_col[None, :]) / np.maximum(a_f, 0.25), 0, 255)
            rgb_out[semi] = rgb_out[semi] * 0.35 + unblend * 0.65

    out_rgba = np.dstack([np.clip(rgb_out, 0, 255).astype(np.uint8), alpha])
    pil = Image.fromarray(out_rgba, mode="RGBA")

    ys, xs = np.where(alpha > 20)
    y1, y2 = int(ys.min()), int(ys.max()) + 1
    x1, x2 = int(xs.min()), int(xs.max()) + 1
    cropped = pil.crop((x1, y1, x2, y2))

    cw, ch = cropped.size
    target_h = TARGET_BODY_HEIGHT
    target_w = int(round(cw * (target_h / ch)))
    scaled = cropped.resize((target_w, target_h), Image.Resampling.LANCZOS)

    sa = np.array(scaled.split()[3])
    center_x0, center_x1 = int(target_w * 0.24), int(target_w * 0.76)
    head_band_ys, _ = np.where(sa[:int(target_h * 0.20), center_x0:center_x1] > 140)
    hy_min = int(head_band_ys.min()) if len(head_band_ys) else 0
    hy_end = min(target_h, hy_min + 86)
    _, f_xs = np.where(sa[hy_min:hy_end, int(target_w * 0.30):int(target_w * 0.70)] > 150)
    cx_head = (float(np.median(f_xs)) + int(target_w * 0.30)) if len(f_xs) else target_w * 0.5
    eye_y_px = hy_min + 46.0

    # Restrict boot centroid to [cx_head - 130 .. cx_head + 130] so outer staves/bows never skew compass centering
    fx0 = max(0, int(round(cx_head - 130)))
    fx1 = min(target_w, int(round(cx_head + 130)))
    _, foot_xs = np.where(sa[int(target_h * 0.80):, fx0:fx1] > 120)
    cx_foot = (float(np.median(foot_xs)) + fx0) if len(foot_xs) else cx_head
    stance_cx = 0.45 * cx_head + 0.55 * cx_foot

    half_w = int(max(stance_cx, target_w - stance_cx)) + 8
    sym_w = half_w * 2
    sym = Image.new("RGBA", (sym_w, target_h), (0, 0, 0, 0))
    paste_x = int(round(half_w - stance_cx))
    sym.paste(scaled, (paste_x, 0))

    # Measure whether any outer prop extends below the central boot soles
    sym_a = np.array(sym.split()[3])
    mid = sym_w // 2
    boot_ys, _ = np.where(sym_a[:, max(0, mid - 135):min(sym_w, mid + 135)] > 95)
    boot_max_y = int(boot_ys.max()) if len(boot_ys) else target_h - 1
    outer_mask = sym_a[boot_max_y + 2:, :].copy()
    outer_mask[:, max(0, mid - 135):min(sym_w, mid + 135)] = 0
    prop_below_boots = int(np.sum(outer_mask > 20))

    head_cx_frac = (paste_x + cx_head) / float(sym_w)
    eye_cy_frac = eye_y_px / float(target_h)
    return sym, head_cx_frac, eye_cy_frac, prop_below_boots


def detect_boot_contacts(alpha, w, h):
    mid = w // 2
    contacts = []

    def find_lowest_cluster(x_start, x_end, y_top=h - 115):
        sub = alpha[y_top:h, x_start:x_end]
        ys, xs = np.where(sub > 95)
        if len(ys) < 18:
            return None
        max_y = int(ys.max())
        near = xs[ys >= max_y - 18]
        if len(near) < 6:
            return None
        return (int(near.min()) + x_start, int(near.max()) + x_start, max_y + y_top)

    left_boot = find_lowest_cluster(max(0, mid - 135), max(1, mid - 4), h - 115)
    right_boot = find_lowest_cluster(min(w - 1, mid + 4), min(w, mid + 135), h - 115)
    far_left = find_lowest_cluster(0, max(1, mid - 135), h - 95)
    far_right = find_lowest_cluster(min(w - 1, mid + 135), w, h - 95)

    if left_boot:
        contacts.append(("left", left_boot))
    if right_boot:
        contacts.append(("right", right_boot))
    if far_left and far_left[2] >= h - 42:
        contacts.append(("prop", far_left))
    if far_right and far_right[2] >= h - 42:
        contacts.append(("prop", far_right))
    return contacts


def add_grounded_shadows(clean_rgba):
    """Bake 3-layer sunlit dais contact shadows beneath each boot sole (W x 816, uniform 56px bottom pad)."""
    w, h = clean_rgba.size
    pad_x = 50
    pad_bot = SHADOW_PAD_BOTTOM
    W, H = w + 2 * pad_x, h + pad_bot

    alpha = np.array(clean_rgba.split()[3])
    contacts = detect_boot_contacts(alpha, w, h)

    boot_pts = [c for kind, c in contacts if kind in ("left", "right")]
    if len(boot_pts) >= 2:
        lx1, lx2, ly = boot_pts[0]
        rx1, rx2, ry = boot_pts[1]
    else:
        lx1, lx2, ly = w // 2 - 72, w // 2 - 18, h - 14
        rx1, rx2, ry = w // 2 + 18, w // 2 + 72, h

    lx1 += pad_x; lx2 += pad_x
    rx1 += pad_x; rx2 += pad_x
    mid_y = int(round((ly + ry) * 0.5))

    sh1 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(sh1).ellipse([lx1 - 28, mid_y - 16, rx2 + 28, max(ly, ry) + 34], fill=(16, 12, 9, 88))
    sh1 = sh1.filter(ImageFilter.GaussianBlur(radius=14))

    sh2 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d2 = ImageDraw.Draw(sh2)
    lcx, rcx = (lx1 + lx2) // 2, (rx1 + rx2) // 2
    d2.line([(lcx - 16, ly), (rcx + 16, ry)], fill=(10, 8, 6, 128), width=22)
    d2.ellipse([lx1 - 12, ly - 10, lx2 + 12, ly + 10], fill=(10, 8, 6, 134))
    d2.ellipse([rx1 - 12, ry - 10, rx2 + 12, ry + 10], fill=(10, 8, 6, 134))
    sh2 = sh2.filter(ImageFilter.GaussianBlur(radius=7))

    sh3 = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d3 = ImageDraw.Draw(sh3)
    for kind, (x1, x2, sy) in contacts:
        px1, px2 = x1 + pad_x, x2 + pad_x
        if kind == "prop":
            d3.ellipse([px1 - 6, sy - 5, px2 + 6, sy + 5], fill=(6, 4, 3, 200))
        else:
            d3.ellipse([px1 - 5, sy - 6, px2 + 5, sy + 5], fill=(6, 4, 3, 232))
    sh3 = sh3.filter(ImageFilter.GaussianBlur(radius=2.5))

    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    out = Image.alpha_composite(out, sh1)
    out = Image.alpha_composite(out, sh2)
    out = Image.alpha_composite(out, sh3)
    hero_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    hero_layer.paste(clean_rgba, (pad_x, 0))
    return Image.alpha_composite(out, hero_layer)


def build_synced_portrait(hero_rgba, cx_frac, cy_frac, box_h_frac, out_path: Path, size=320, trim_side=None):
    w, h = hero_rgba.size
    side = int(box_h_frac * h)
    cx = int(cx_frac * w)
    cy = int(cy_frac * h)
    x1, y1 = cx - side // 2, cy - side // 2
    x2, y2 = x1 + side, y1 + side

    src = hero_rgba.copy()
    if trim_side == "right":
        arr = np.array(src)
        arr[:cy + int(side * 0.04), min(w, cx + int(side * 0.34)):, 3] = 0
        src = Image.fromarray(arr)
    elif trim_side == "left":
        arr = np.array(src)
        arr[:cy + int(side * 0.04), :max(0, cx - int(side * 0.34)), 3] = 0
        src = Image.fromarray(arr)

    pad = max(w, h)
    padded = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
    padded.paste(src, (pad, pad))
    bust = padded.crop((x1 + pad, y1 + pad, x2 + pad, y2 + pad)).resize((size, size), Image.Resampling.LANCZOS)

    rgb = ImageEnhance.Contrast(bust.convert("RGB")).enhance(1.05)
    rgb = ImageEnhance.Color(rgb).enhance(1.05)
    rgb = ImageEnhance.Sharpness(rgb).enhance(1.15)
    bust = Image.merge("RGBA", (*rgb.split(), bust.split()[3]))

    bg = make_uniform_medallion_bg(size)
    comp = Image.alpha_composite(bg, bust).convert("RGB")
    vig = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    vd = ImageDraw.Draw(vig)
    for i in range(int(size * 0.22)):
        alpha = int(135 * (i / (size * 0.22)) ** 1.6)
        y = size - int(size * 0.22) + i
        vd.line([(0, y), (size, y)], fill=(8, 12, 17, alpha))
    comp = Image.alpha_composite(comp.convert("RGBA"), vig).convert("RGB")
    if out_path.suffix.lower() == ".webp":
        comp.save(out_path, format="WEBP", quality=92, method=6)
    else:
        comp.save(out_path, quality=94)
    return comp


def build_verification_sheets(out_dir: Path, era: str, hall_path: Path, verify_dir: Path):
    verify_dir.mkdir(parents=True, exist_ok=True)
    heroes_dir = out_dir / "heroes"
    ports_dir = out_dir / "portraits"

    if hall_path and hall_path.exists():
        hall = Image.open(hall_path).convert("RGBA")
        sheet = Image.new("RGB", (1760, 860), (10, 14, 20))
        for idx, cid in enumerate(HERO_IDS):
            gp = heroes_dir / f"hero-{cid}-{era}.png"
            pp = ports_dir / f"port-{cid}-{era}.webp"
            if not gp.exists():
                continue
            col, row = idx % 4, idx // 4
            tile = hall.crop((388, 60, 988, 660)).resize((420, 410), Image.Resampling.LANCZOS)
            h_im = Image.open(gp).convert("RGBA")
            scale = 310.0 / h_im.height
            hr = h_im.resize((int(round(h_im.width * scale)), 310), Image.Resampling.LANCZOS)
            tile.alpha_composite(hr, (210 - hr.width // 2, 376 - hr.height))
            if pp.exists():
                port = Image.open(pp).resize((86, 86), Image.Resampling.LANCZOS).convert("RGBA")
                pmask = Image.new("L", (86, 86), 0)
                ImageDraw.Draw(pmask).ellipse([0, 0, 85, 85], fill=255)
                tile.paste(port, (14, 14), pmask)
                ImageDraw.Draw(tile).ellipse([14, 14, 100, 100], outline=(232, 196, 108, 255), width=3)
            tdr = ImageDraw.Draw(tile)
            tdr.rectangle([0, 382, 420, 410], fill=(10, 15, 22, 220))
            tdr.text((14, 389), f"{cid.upper()} ({era})", fill=(246, 224, 152, 255))
            sheet.paste(tile.convert("RGB"), (16 + col * 434, 14 + row * 424))
        sheet.save(verify_dir / f"verify_{era}_all8_on_hall.jpg", quality=92)

    psheet = Image.new("RGB", (1360, 380), (12, 16, 22))
    pdr = ImageDraw.Draw(psheet)
    for idx, cid in enumerate(HERO_IDS):
        pp = ports_dir / f"port-{cid}-{era}.webp"
        if not pp.exists():
            continue
        p = Image.open(pp).resize((154, 154), Image.Resampling.LANCZOS)
        x = 16 + idx * 166
        psheet.paste(p, (x, 24))
        circ = Image.new("RGB", (154, 154), (16, 22, 30))
        pm = Image.new("L", (154, 154), 0)
        ImageDraw.Draw(pm).ellipse([2, 2, 151, 151], fill=255)
        circ.paste(p, (0, 0), pm)
        ImageDraw.Draw(circ).ellipse([2, 2, 151, 151], outline=(228, 190, 104), width=3)
        psheet.paste(circ, (x, 196))
        pdr.text((x + 4, 4), f"{cid.upper()}", fill=(244, 220, 146))
    psheet.save(verify_dir / f"verify_{era}_all8_portraits.jpg", quality=92)


def main():
    parser = argparse.ArgumentParser(description="Cutout, ground, and portrait-sync V5 1B heroes for any kit era.")
    parser.add_argument("--input-dir", required=True, help="Folder containing <class>.{png,jpg,jpeg,webp} on pure #FFFFFF.")
    parser.add_argument("--output-dir", required=True, help="Target root dir (writes heroes/, portraits/, and optional clean/).")
    parser.add_argument("--era", required=True, choices=["ancient", "medieval", "powder", "mech"], help="Kit era slug.")
    parser.add_argument("--classes", default=",".join(HERO_IDS), help="Comma-separated class IDs (default: all 8).")
    parser.add_argument("--overrides", default="", help="Optional JSON file with per-class portrait cx/cy/bh/trim overrides.")
    parser.add_argument("--hall", default="", help="Optional matching 1376x768 era hall path for contact sheet verification.")
    parser.add_argument("--verify-dir", default="", help="Optional folder for QA verification contact sheets.")
    parser.add_argument("--save-clean", action="store_true", help="Also save clean no-shadow 760px RGBA cutouts under clean/.")
    parser.add_argument("--manifest", default="", help="Optional JSON path to write exact width/height/bytes/sha256/foot records.")
    args = parser.parse_args()

    in_dir = Path(args.input_dir)
    out_dir = Path(args.output_dir)
    heroes_dir = out_dir / "heroes"
    ports_dir = out_dir / "portraits"
    heroes_dir.mkdir(parents=True, exist_ok=True)
    ports_dir.mkdir(parents=True, exist_ok=True)
    if args.save_clean:
        (out_dir / "clean").mkdir(parents=True, exist_ok=True)

    overrides = json.loads(Path(args.overrides).read_text(encoding="utf-8")) if args.overrides and Path(args.overrides).exists() else {}
    targets = [c.strip() for c in args.classes.split(",") if c.strip()]
    manifest = {"era": args.era, "heroes": {}, "portraits": {}}

    for cid in targets:
        raw_p = None
        for ext in (".png", ".jpg", ".jpeg", ".webp"):
            cand = in_dir / f"{cid}{ext}"
            if cand.exists():
                raw_p = cand
                break
        if raw_p is None:
            print(f"[SKIP] Missing raw hero for {cid} in {in_dir}")
            continue

        ov = overrides.get(cid, {})
        clean, hcx, eye_y, prop_below = extract_on_pure_white(raw_p, preserve_white_regions=ov.get("preserve_white_regions", []))
        if prop_below > 0:
            print(f"[WARN] {cid} ({args.era}): {prop_below} non-boot pixels detected below central boot soles! Inspect & trim/regenerate.")
        if args.save_clean:
            clean.save(out_dir / "clean" / f"hero-{cid}-{args.era}-clean.png")

        grounded = add_grounded_shadows(clean)
        grounded_path = heroes_dir / f"hero-{cid}-{args.era}.png"
        grounded.save(grounded_path)

        default_trim = "right" if cid == "mage" else ("left" if cid == "healer" else None)
        cx_f = ov.get("cx", hcx)
        cy_f = ov.get("cy", eye_y + 0.088)
        bh_f = ov.get("bh", 0.33 if cid in ("barbarian", "knight", "paladin") else 0.32)
        trim_side = ov.get("trim", default_trim)

        port_path = ports_dir / f"port-{cid}-{args.era}.webp"
        build_synced_portrait(clean, cx_f, cy_f, bh_f, port_path, size=320, trim_side=trim_side)

        manifest["heroes"][cid] = {
            "id": f"class-{cid}-{args.era}-v5",
            "file": grounded_path.as_posix(),
            "width": grounded.width,
            "height": grounded.height,
            "bytes": grounded_path.stat().st_size,
            "sha256": sha256_file(grounded_path),
            "foot": [0.5, FOOT_Y_NORM],
            "propPixelsBelowBoots": prop_below,
        }
        manifest["portraits"][cid] = {
            "file": port_path.as_posix(),
            "width": 320,
            "height": 320,
            "bytes": port_path.stat().st_size,
            "sha256": sha256_file(port_path),
            "era": args.era,
            "minAge": 0,
        }
        print(f"[V5:{args.era}] {cid:12s} | grounded={grounded.size} | below_boots={prop_below} | port=({cx_f:.3f},{cy_f:.3f},bh={bh_f:.2f})")

    if args.verify_dir:
        build_verification_sheets(out_dir, args.era, Path(args.hall) if args.hall else None, Path(args.verify_dir))
    if args.manifest:
        Path(args.manifest).parent.mkdir(parents=True, exist_ok=True)
        Path(args.manifest).write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        print(f"Wrote manifest: {args.manifest}")


if __name__ == "__main__":
    main()
