"""Portable Hero Hall Pillar Banner Unifier (Royal Sapphire Blue & Burnished Gold Crown-Compass Crest).

Replaces blurred/mismatched AI pillar banner emblems on any 1376x768 Sovereign Overlook Hall by:
  1. Wiping only the interior emblem via per-column vertical cloth interpolation (zero stone-wall bleed)
  2. Perspective-warping the canonical Royal Crown + 8-Point Compass Shield Crest built from brand-crest.webp

Usage:
  python docs/plan/references/hero-hall-redesign-20261228/scripts/unify_hall3c_banners.py ^
      --hall path/to/raw_hall_ancient.png ^
      --output assets/derivatives/hero-hall-v5-20261228/halls/hall-ancient.webp ^
      --quads path/to/ancient_banner_quads.json
"""

import argparse
import hashlib
import json
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parents[4]  # c:\dev\ages-of-dominion-reborn
DEFAULT_CREST = REPO_ROOT / "assets/derivatives/game-ui-icons-20261209/brand-crest.webp"

# Verified pixel-tight interior cloth quads on the 1376x768 Medieval Hall 3C baseline
DEFAULT_BANNERS = [
    {
        "name": "left_outer",
        "clean_quad": [[270, 100], [294, 118], [294, 200], [270, 186]],
        "crest_quad": [[271, 112], [293, 128], [293, 193], [271, 180]],
        "opacity": 0.96,
    },
    {
        "name": "left_inner",
        "clean_quad": [[403, 212], [415, 220], [415, 276], [403, 269]],
        "crest_quad": [[404, 218], [414, 225], [414, 270], [404, 264]],
        "opacity": 0.90,
    },
    {
        "name": "right_inner",
        "clean_quad": [[966, 220], [978, 212], [978, 269], [966, 276]],
        "crest_quad": [[967, 225], [977, 218], [977, 264], [967, 270]],
        "opacity": 0.90,
    },
    {
        "name": "right_outer",
        "clean_quad": [[1096, 118], [1122, 100], [1122, 186], [1096, 200]],
        "crest_quad": [[1098, 128], [1120, 112], [1120, 180], [1098, 193]],
        "opacity": 0.96,
    },
]


def build_crest_embroidery_rgba(crest_path: Path, w=260, h=360, canonical_out: Path = None):
    """Build crisp gilded heraldic Crown-Compass shield crest on transparent RGBA."""
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    dr = ImageDraw.Draw(img)

    cx, cy = w // 2, h // 2
    sh_w, sh_h = 204, 276
    shield_pts = [
        (cx - sh_w // 2, cy - sh_h // 2 + 22),
        (cx, cy - sh_h // 2 - 4),
        (cx + sh_w // 2, cy - sh_h // 2 + 22),
        (cx + sh_w // 2 - 6, cy + int(sh_h * 0.14)),
        (cx + int(sh_w * 0.34), cy + int(sh_h * 0.38)),
        (cx, cy + sh_h // 2 + 6),
        (cx - int(sh_w * 0.34), cy + int(sh_h * 0.38)),
        (cx - sh_w // 2 + 6, cy + int(sh_h * 0.14)),
    ]
    dr.polygon(shield_pts, fill=(24, 42, 72, 165))
    for offset, col, width in [
        (2, (74, 58, 30, 200), 13),
        (0, (184, 154, 90, 240), 9),
        (-1, (232, 208, 144, 235), 4),
    ]:
        pts = [(px, py + offset) for (px, py) in shield_pts]
        dr.polygon(pts, outline=col, width=width)

    crest = Image.open(crest_path).convert("RGBA")
    carr = np.array(crest)
    if carr[0, 0, 3] > 200 and carr[0, 0, 0] > 235:
        gray = cv2.cvtColor(carr[:, :, :3], cv2.COLOR_RGB2GRAY)
        _, mask = cv2.threshold(gray, 242, 255, cv2.THRESH_BINARY)
        h_c, w_c = mask.shape
        ff = mask.copy()
        flood_mask = np.zeros((h_c + 2, w_c + 2), np.uint8)
        for seed in [(0, 0), (w_c - 1, 0), (0, h_c - 1), (w_c - 1, h_c - 1)]:
            if ff[seed[1], seed[0]] == 255:
                cv2.floodFill(ff, flood_mask, seed, 128)
        bg_mask = (ff == 128)
        carr[:, :, 3] = np.where(bg_mask, 0, 255)
        alpha_f = cv2.GaussianBlur(carr[:, :, 3].astype(np.float32), (3, 3), 0.7)
        carr[:, :, 3] = np.clip(alpha_f, 0, 255).astype(np.uint8)
        crest = Image.fromarray(carr)

    bbox = crest.getbbox()
    if bbox:
        crest = crest.crop(bbox)
    c_rgb = ImageEnhance.Color(crest.convert("RGB")).enhance(0.98)
    c_rgb = ImageEnhance.Contrast(c_rgb).enhance(0.98)
    c_rgb = ImageEnhance.Brightness(c_rgb).enhance(1.12)
    crest = Image.merge("RGBA", (*c_rgb.split(), crest.split()[3]))

    target_sz = 192
    crest_r = crest.resize((target_sz, target_sz), Image.Resampling.LANCZOS)
    img.alpha_composite(crest_r, (cx - target_sz // 2, cy - target_sz // 2 - 4))

    if canonical_out:
        ref = Image.new("RGBA", (320, 640), (38, 65, 108, 255))
        rdr = ImageDraw.Draw(ref)
        rdr.rectangle([16, 16, 304, 624], outline=(196, 166, 98, 255), width=6)
        rdr.rectangle([24, 24, 296, 616], outline=(232, 208, 142, 200), width=2)
        ref.alpha_composite(img, ((320 - w) // 2, 110))
        canonical_out.parent.mkdir(parents=True, exist_ok=True)
        ref.convert("RGB").save(canonical_out)
    return img


def clean_cloth_vertical_interp(work_bgr, quad_pts):
    """Replace only the old center emblem by vertically interpolating that banner's own blue velvet above & below."""
    x_min = int(round(min(quad_pts[:, 0])))
    x_max = int(round(max(quad_pts[:, 0])))
    tl, tr, br, bl = quad_pts
    rng = np.random.default_rng(77)

    for x in range(x_min, x_max + 1):
        u = float(np.clip((x - tl[0]) / max(tr[0] - tl[0], 1.0), 0.0, 1.0))
        y_top = int(round(tl[1] * (1.0 - u) + tr[1] * u))
        y_bot = int(round(bl[1] * (1.0 - u) + br[1] * u))
        if y_bot <= y_top + 2:
            continue
        top_strip = work_bgr[max(0, y_top - 8):max(1, y_top - 2), x, :]
        bot_strip = work_bgr[min(work_bgr.shape[0] - 1, y_bot + 2):min(work_bgr.shape[0], y_bot + 8), x, :]
        c_top = np.median(top_strip, axis=0)
        c_bot = np.median(bot_strip, axis=0)
        span = y_bot - y_top
        t = np.linspace(0.0, 1.0, span + 1)[:, None]
        col_fill = c_top[None, :] * (1.0 - t) + c_bot[None, :] * t + rng.normal(0.0, 1.4, (span + 1, 3))
        fy = np.ones(span + 1, dtype=np.float32)
        fade_len = min(5, span // 4)
        if fade_len > 0:
            fy[:fade_len] = np.linspace(0.0, 1.0, fade_len)
            fy[-fade_len:] = np.linspace(1.0, 0.0, fade_len)
        fx = 0.65 if (x == x_min or x == x_max) else 1.0
        w = (fy * fx)[:, None]
        work_bgr[y_top:y_bot + 1, x, :] = work_bgr[y_top:y_bot + 1, x, :] * (1.0 - w) + col_fill * w


def apply_unified_banners(hall_path: Path, out_path: Path, crest_path: Path, banners: list, canonical_out: Path = None, verify_out: Path = None):
    hall_pil = Image.open(hall_path).convert("RGB")
    if hall_pil.size != (1376, 768):
        hall_pil = hall_pil.resize((1376, 768), Image.Resampling.LANCZOS)
    hall = cv2.cvtColor(np.array(hall_pil), cv2.COLOR_RGB2BGR)
    H, W = hall.shape[:2]

    crest_rgba = np.array(build_crest_embroidery_rgba(crest_path, 260, 360, canonical_out=canonical_out))
    crest_bgra = cv2.cvtColor(crest_rgba, cv2.COLOR_RGBA2BGRA)
    ch, cw = crest_bgra.shape[:2]
    src_pts = np.float32([[0, 0], [cw - 1, 0], [cw - 1, ch - 1], [0, ch - 1]])

    work = hall.astype(np.float32).copy()
    for b in banners:
        clean_cloth_vertical_interp(work, np.float32(b["clean_quad"]))

    for b in banners:
        dst_pts = np.float32(b["crest_quad"])
        strength = float(b.get("opacity", 0.94))
        M = cv2.getPerspectiveTransform(src_pts, dst_pts)
        warped = cv2.warpPerspective(
            crest_bgra, M, (W, H),
            flags=cv2.INTER_AREA,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=(0, 0, 0, 0),
        )
        depth_gain = 0.90 if "inner" in b.get("name", "") else 0.97
        w_bgr = np.clip(warped[:, :, :3].astype(np.float32) * depth_gain, 0, 255)
        alpha = (warped[:, :, 3].astype(np.float32) / 255.0) * strength
        work = work * (1.0 - alpha[:, :, None]) + w_bgr * alpha[:, :, None]

    out_rgb = cv2.cvtColor(np.clip(work, 0, 255).astype(np.uint8), cv2.COLOR_BGR2RGB)
    out_pil = Image.fromarray(out_rgb, mode="RGB")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    if out_path.suffix.lower() == ".webp":
        out_pil.save(out_path, format="WEBP", quality=92, method=6)
    elif out_path.suffix.lower() in (".jpg", ".jpeg"):
        out_pil.save(out_path, format="JPEG", quality=95)
    else:
        out_pil.save(out_path)

    sha = hashlib.sha256(out_path.read_bytes()).hexdigest()
    print(f"[HALL] Saved {out_path} ({out_pil.size[0]}x{out_pil.size[1]}, {out_path.stat().st_size} bytes, sha256={sha})")

    if verify_out:
        verify_out.parent.mkdir(parents=True, exist_ok=True)
        sheet = Image.new("RGB", (1120, 560), (14, 18, 24))
        dr = ImageDraw.Draw(sheet)
        x_cur = 20
        for b in banners[:4]:
            pts = np.array(b["clean_quad"])
            bx0 = max(0, int(pts[:, 0].min()) - 22)
            by0 = max(0, int(pts[:, 1].min()) - 42)
            bx1 = min(W, int(pts[:, 0].max()) + 22)
            by1 = min(H, int(pts[:, 1].max()) + 42)
            c_old = hall_pil.crop((bx0, by0, bx1, by1)).resize((120, 240), Image.Resampling.LANCZOS)
            c_new = out_pil.crop((bx0, by0, bx1, by1)).resize((120, 240), Image.Resampling.LANCZOS)
            dr.text((x_cur, 8), b.get("name", "banner").upper(), fill=(242, 214, 134))
            sheet.paste(c_old, (x_cur, 32))
            sheet.paste(c_new, (x_cur + 126, 32))
            x_cur += 270
        sheet.save(verify_out)


def main():
    parser = argparse.ArgumentParser(description="Unify 4 pillar banners on any 1376x768 Hero Hall with canonical Crown-Compass crest.")
    parser.add_argument("--hall", required=True, help="Input hall painting path (normalized to 1376x768).")
    parser.add_argument("--output", required=True, help="Output unified hall path (.webp/.jpg/.png).")
    parser.add_argument("--crest", default=str(DEFAULT_CREST), help="Path to brand-crest.webp.")
    parser.add_argument("--quads", default="", help="Optional JSON array of {name, clean_quad, crest_quad, opacity} for custom pillar coordinates.")
    parser.add_argument("--canonical-out", default="", help="Optional path to also write kingdom_banner_canonical.png.")
    parser.add_argument("--verify-out", default="", help="Optional path to save before/after banner zoom verification sheet.")
    args = parser.parse_args()

    banners = json.loads(Path(args.quads).read_text(encoding="utf-8")) if args.quads else DEFAULT_BANNERS
    apply_unified_banners(
        Path(args.hall),
        Path(args.output),
        Path(args.crest),
        banners,
        canonical_out=Path(args.canonical_out) if args.canonical_out else None,
        verify_out=Path(args.verify_out) if args.verify_out else None,
    )


if __name__ == "__main__":
    main()
