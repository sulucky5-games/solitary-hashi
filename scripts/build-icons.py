from pathlib import Path
from PIL import Image, ImageDraw
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent.parent
SVG_PATH = ROOT / "icons" / "honja-hashi-child.svg"
TMP_SVG = ROOT / "icons" / "_fullbleed_tmp.svg"
OUT_512 = ROOT / "icons" / "icon-512.png"
OUT_192 = ROOT / "icons" / "icon-192.png"

CHROME_CANDIDATES = [
    Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
]


def render_fullbleed_512():
    svg = SVG_PATH.read_text(encoding="utf-8").replace('rx="88"', 'rx="0"')
    TMP_SVG.write_text(svg, encoding="utf-8")

    browser = next((p for p in CHROME_CANDIDATES if p.exists()), None)
    if browser is None:
        raise RuntimeError("Chrome or Edge executable not found for SVG rendering.")

    profile_dir = ROOT / "icons" / "_chrome_tmp"
    profile_dir.mkdir(exist_ok=True)
    cmd = [
        str(browser),
        "--headless=new",
        "--disable-gpu",
        "--hide-scrollbars",
        "--window-size=512,512",
        f"--user-data-dir={profile_dir}",
        f"--screenshot={OUT_512}",
        TMP_SVG.resolve().as_uri(),
    ]
    res = subprocess.run(cmd)
    if res.returncode != 0 or not OUT_512.exists():
        raise RuntimeError(f"Failed to render SVG via headless browser (exit={res.returncode})")

    TMP_SVG.unlink(missing_ok=True)
    shutil.rmtree(profile_dir, ignore_errors=True)


def generate_all_icons():
    src = Image.open(OUT_512).convert("RGBA").resize((512, 512), Image.Resampling.LANCZOS)
    src.save(OUT_512, "PNG", optimize=True)
    src.resize((192, 192), Image.Resampling.LANCZOS).save(OUT_192, "PNG", optimize=True)

    res_dir = ROOT / "android" / "app" / "src" / "main" / "res"
    nodpi = res_dir / "drawable-nodpi"
    nodpi.mkdir(parents=True, exist_ok=True)
    src.resize((432, 432), Image.Resampling.LANCZOS).save(
        nodpi / "ic_launcher_artwork.png", "PNG", optimize=True
    )

    densities = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for name, size in densities.items():
        d = res_dir / f"mipmap-{name}"
        d.mkdir(parents=True, exist_ok=True)
        sq = src.resize((size, size), Image.Resampling.LANCZOS)
        sq.save(d / "ic_launcher.png", "PNG", optimize=True)

        mask = Image.new("L", (size, size), 0)
        ImageDraw.Draw(mask).ellipse((0, 0, size - 1, size - 1), fill=255)
        rnd = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        rnd.paste(sq, (0, 0), mask)
        rnd.save(d / "ic_launcher_round.png", "PNG", optimize=True)

    print("Generated Hashi 512/192 PNGs and all Android mipmap/adaptive icons!")


if __name__ == "__main__":
    render_fullbleed_512()
    generate_all_icons()
