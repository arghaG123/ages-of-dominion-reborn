import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
QA_DIR = os.path.join(ROOT, 'qa', 'adventure-diorama-20261207')
MOCK_DIR = os.path.join(ROOT, 'mock', '03-homm7-vast-adventure-maps-gallery')

PAIRS = [
    {
        'id': 'grasslands',
        'title': 'Grasslands / Sunlit Riverlands',
        'mock': '01_Vast_Map_Grasslands_Sunny.png',
        'live': '01-grasslands-1280x720.png',
        'out': 'comparison-grasslands.png'
    },
    {
        'id': 'tundra',
        'title': 'Tundra / Frostpeak Tundra',
        'mock': '02_Vast_Map_Glacial_Tundra_Blizzard.png',
        'live': '02-tundra-1280x720.png',
        'out': 'comparison-tundra.png'
    },
    {
        'id': 'desert-volcano',
        'title': 'Desert-Volcano / Ash & Cinder Dunes',
        'mock': '04_Vast_Map_Desert_Volcanic_Sandstorm.png',
        'live': '04-desert-volcano-1280x720.png',
        'out': 'comparison-desert-volcano.png'
    },
    {
        'id': 'underworld',
        'title': 'Underworld / Deep Chasm',
        'mock': '05_Vast_Map_Subterranean_Underworld_Cavern.png',
        'live': '05-underworld-1280x720.png',
        'out': 'comparison-underworld.png'
    },
    {
        'id': 'feywild',
        'title': 'Feywild / Sylvan Glade',
        'mock': '06_Vast_Map_Sylvan_Cherry_Blossom_Feywild.png',
        'live': '06-feywild-1280x720.png',
        'out': 'comparison-feywild.png'
    },
    {
        'id': 'sunken-jungle',
        'title': 'Sunken Jungle / Drowned Canopy',
        'mock': '12_Vast_Map_Sunken_Jungle_Ruins_Ziggurat.png',
        'live': '12-sunken-jungle-1280x720.png',
        'out': 'comparison-sunken-jungle.png'
    },
]

def build_comparison(pair):
    mock_path = os.path.join(MOCK_DIR, pair['mock'])
    live_path = os.path.join(QA_DIR, pair['live'])
    out_path = os.path.join(QA_DIR, pair['out'])

    if not os.path.exists(mock_path):
        print(f"Warning: Mock path missing: {mock_path}")
        return False
    if not os.path.exists(live_path):
        print(f"Warning: Live path missing: {live_path}")
        return False

    mock_img = Image.open(mock_path).convert('RGB')
    live_img = Image.open(live_path).convert('RGB')

    target_h = 720
    # Scale mock to target height maintaining aspect ratio
    mock_w = int(mock_img.width * (target_h / mock_img.height))
    mock_resized = mock_img.resize((mock_w, target_h), Image.Resampling.LANCZOS)

    # Live image is 1280x720
    live_w = int(live_img.width * (target_h / live_img.height))
    live_resized = live_img.resize((live_w, target_h), Image.Resampling.LANCZOS)

    header_h = 44
    border = 4
    total_w = mock_w + live_w + (border * 3)
    total_h = target_h + header_h + (border * 2)

    comp = Image.new('RGB', (total_w, total_h), color=(18, 22, 28))
    draw = ImageDraw.Draw(comp)

    # Paste mock
    mock_x = border
    mock_y = header_h + border
    comp.paste(mock_resized, (mock_x, mock_y))

    # Paste live
    live_x = mock_x + mock_w + border
    live_y = header_h + border
    comp.paste(live_resized, (live_x, live_y))

    # Header labels
    try:
        font = ImageFont.truetype("arial.ttf", 18)
        font_sm = ImageFont.truetype("arial.ttf", 14)
    except Exception:
        font = ImageFont.load_default()
        font_sm = ImageFont.load_default()

    draw.rectangle([(0, 0), (total_w, header_h)], fill=(12, 15, 20))
    draw.text((mock_x + 12, 12), f"[TARGET BENCHMARK MOCK]  {pair['title']}", fill=(220, 190, 120), font=font)
    draw.text((live_x + 12, 12), f"[LIVE IN-GAME 1280x720]  {pair['title']}", fill=(130, 220, 240), font=font)

    comp.save(out_path, quality=92)
    print(f"Generated comparison: {pair['out']} ({total_w}x{total_h})")
    return True

def main():
    os.makedirs(QA_DIR, exist_ok=True)
    success_count = 0
    for p in PAIRS:
        if build_comparison(p):
            success_count += 1
    print(f"Successfully created {success_count}/{len(PAIRS)} comparison sheets.")

if __name__ == '__main__':
    main()
