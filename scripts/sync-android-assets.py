"""
Sync web game assets into android/app/src/main/assets/www/
and automatically switch ads-config.js mode to 'admob_webview' for the Android bundle.
"""

from pathlib import Path
import re
import shutil

ROOT = Path(__file__).resolve().parent.parent
WWW_DIR = ROOT / "android" / "app" / "src" / "main" / "assets" / "www"

FILES_TO_COPY = [
    "index.html",
    "privacy.html",
    "manifest.json",
    "css/style.css",
    "icons/icon-192.png",
    "icons/icon-512.png",
    "js/app.js",
    "js/i18n.js",
    "js/hashi-engine.js",
    "js/ad-manager.js",
    "js/ads-config.js",
    "js/sound.js",
    "js/storage.js",
]


def sync():
    if WWW_DIR.exists():
        shutil.rmtree(WWW_DIR)
    WWW_DIR.mkdir(parents=True, exist_ok=True)

    for rel in FILES_TO_COPY:
        src = ROOT / rel
        if not src.exists():
            continue
        dst = WWW_DIR / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)

    ads_cfg = WWW_DIR / "js" / "ads-config.js"
    if ads_cfg.exists():
        text = ads_cfg.read_text(encoding="utf-8")
        text = re.sub(r"mode:\s*'[^']+'", "mode: 'admob_webview'", text, count=1)
        ads_cfg.write_text(text, encoding="utf-8")

    print(f"Synced web assets to {WWW_DIR}")


if __name__ == "__main__":
    sync()
