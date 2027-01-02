#!/usr/bin/env python3
"""Generate Android launcher icons from the repository's JARVIS PWA icon.

Capacitor's `cap add android` scaffolds its own default launcher artwork.
This script replaces both legacy density icons and Android adaptive icons.
"""
from pathlib import Path
import sys

try:
    from PIL import Image, ImageOps, ImageDraw
except ImportError as exc:
    raise SystemExit("Pillow is required to generate Android launcher icons") from exc

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "www" / "icon-512.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"
BACKGROUND = "#030710"
DENSITIES = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}
ADAPTIVE_DENSITIES = {
    "mdpi": 108,
    "hdpi": 162,
    "xhdpi": 216,
    "xxhdpi": 324,
    "xxxhdpi": 432,
}


def main():
    if not SOURCE.is_file():
        raise SystemExit(f"Missing JARVIS icon source: {SOURCE}")

    with Image.open(SOURCE) as opened:
        source = opened.convert("RGBA")
    if source.width < 192 or source.height < 192:
        raise SystemExit("JARVIS launcher source must be at least 192x192 pixels")

    # Preserve the full supplied artwork in the legacy launcher icon.
    for density, size in DENSITIES.items():
        folder = RES / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        icon = ImageOps.fit(source, (size, size), method=Image.Resampling.LANCZOS)
        icon.save(folder / "ic_launcher.png", optimize=True)
        icon.save(folder / "ic_launcher_round.png", optimize=True)

    # Adaptive icons need a transparent foreground with generous safe-zone
    # padding; Android applies the device-specific circle/squircle mask.
    for density, size in ADAPTIVE_DENSITIES.items():
        folder = RES / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        artwork_size = int(size * 0.66)
        artwork = ImageOps.contain(
            source, (artwork_size, artwork_size), method=Image.Resampling.LANCZOS
        )
        x = (size - artwork.width) // 2
        y = (size - artwork.height) // 2
        canvas.alpha_composite(artwork, (x, y))
        canvas.save(folder / "ic_launcher_foreground.png", optimize=True)

    values = RES / "values"
    values.mkdir(parents=True, exist_ok=True)
    (values / "jarvis_launcher.xml").write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<resources>\n'
        f'    <color name="jarvis_launcher_background">{BACKGROUND}</color>\n'
        '</resources>\n',
        encoding="utf-8",
    )

    adaptive = RES / "mipmap-anydpi-v26"
    adaptive.mkdir(parents=True, exist_ok=True)
    xml = (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@color/jarvis_launcher_background" />\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground" />\n'
        '</adaptive-icon>\n'
    )
    (adaptive / "ic_launcher.xml").write_text(xml, encoding="utf-8")
    (adaptive / "ic_launcher_round.xml").write_text(xml, encoding="utf-8")

    # Fail the build if the generated manifest targets are missing or malformed.
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        if not (adaptive / name).is_file():
            raise SystemExit(f"Failed to generate adaptive icon: {name}")
    for density in DENSITIES:
        folder = RES / f"mipmap-{density}"
        for name in ("ic_launcher.png", "ic_launcher_round.png", "ic_launcher_foreground.png"):
            path = folder / name
            if not path.is_file():
                raise SystemExit(f"Missing generated launcher asset: {path}")
            with Image.open(path) as check:
                check.verify()

    print("Generated branded JARVIS legacy and adaptive Android launcher icons.")
    print(f"Source: {SOURCE.relative_to(ROOT)} ({source.width}x{source.height})")


if __name__ == "__main__":
    main()
