from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ICON_DIR = ROOT / "Nocturne Extension" / "Resources" / "images"
APP_ICON_DIR = ROOT / "Nocturne" / "Assets.xcassets" / "AppIcon.appiconset"


def make_icon(size: int, toolbar: bool = False) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = max(1, size // 16)
    bg = (18, 20, 28, 255) if toolbar else (14, 16, 22, 255)
    draw.rounded_rectangle(
        [pad, pad, size - pad - 1, size - pad - 1],
        radius=max(2, size // 5),
        fill=bg,
    )
    cx, cy = size * 0.52, size * 0.50
    radius = size * (0.30 if toolbar else 0.28)
    moon = (232, 196, 122, 255)
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=moon)
    cut_r = radius * 0.82
    cut_cx = cx + radius * 0.42
    draw.ellipse(
        [cut_cx - cut_r, cy - cut_r - size * 0.04, cut_cx + cut_r, cy + cut_r - size * 0.04],
        fill=bg,
    )
    if size >= 32:
        sx, sy, sr = size * 0.30, size * 0.30, max(1, size * 0.035)
        draw.ellipse([sx - sr, sy - sr, sx + sr, sy + sr], fill=(245, 236, 210, 230))
    return img


def main() -> None:
    ICON_DIR.mkdir(parents=True, exist_ok=True)
    APP_ICON_DIR.mkdir(parents=True, exist_ok=True)
    sizes = {
        "icon-48.png": 48,
        "icon-64.png": 64,
        "icon-96.png": 96,
        "icon-128.png": 128,
        "icon-256.png": 256,
        "icon-512.png": 512,
        "toolbar-icon-16.png": 16,
        "toolbar-icon-19.png": 19,
        "toolbar-icon-32.png": 32,
        "toolbar-icon-38.png": 38,
    }
    for name, size in sizes.items():
        make_icon(size, toolbar=name.startswith("toolbar")).save(ICON_DIR / name, "PNG")
    app_icon = Image.new("RGB", (1024, 1024), (14, 16, 22))
    draw = ImageDraw.Draw(app_icon)
    cx, cy, radius = 530, 512, 286
    draw.ellipse([cx - radius, cy - radius, cx + radius, cy + radius], fill=(232, 196, 122))
    cut_r = int(radius * 0.82)
    cut_cx = int(cx + radius * 0.42)
    draw.ellipse(
        [cut_cx - cut_r, cy - cut_r - 40, cut_cx + cut_r, cy + cut_r - 40],
        fill=(14, 16, 22),
    )
    draw.ellipse([292, 292, 340, 340], fill=(245, 236, 210))
    app_icon.save(APP_ICON_DIR / "AppIcon-1024.png", "PNG")
    print(f"Wrote icons to {ICON_DIR} and {APP_ICON_DIR}")


if __name__ == "__main__":
    main()
