"""
One-command release builder for Solitary Hashi (혼자쟁이 다리 잇기):
1. Syncs web assets into android/app/src/main/assets/www/
2. Auto-generates android/auto-release-keystore.jks + keystore.properties on first run
3. Builds signed Release AAB and Release APK
4. Deletes old dist/*.apk and dist/*.aab before copying the latest outputs into dist/
"""

from pathlib import Path
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent
ANDROID_DIR = ROOT / "android"
DIST_DIR = ROOT / "dist"


def get_version_name():
    gradle_file = ANDROID_DIR / "app" / "build.gradle.kts"
    if gradle_file.exists():
        m = re.search(r'versionName\s*=\s*"([^"]+)"', gradle_file.read_text(encoding="utf-8"))
        if m:
            return m.group(1)
    return "1.0.0"


def run(cmd, cwd):
    print(">", " ".join(cmd))
    res = subprocess.run(cmd, cwd=str(cwd))
    if res.returncode != 0:
        sys.exit(res.returncode)


def main():
    version_name = get_version_name()
    run([sys.executable, str(ROOT / "scripts" / "sync-android-assets.py")], ROOT)
    gradlew = str(ANDROID_DIR / ("gradlew.bat" if sys.platform.startswith("win") else "gradlew"))
    run([gradlew, "bundleRelease", "assembleRelease", "--no-daemon"], ANDROID_DIR)

    DIST_DIR.mkdir(exist_ok=True)
    for old_file in list(DIST_DIR.glob("*.apk")) + list(DIST_DIR.glob("*.aab")):
        old_file.unlink()

    aab_src = ANDROID_DIR / "app" / "build" / "outputs" / "bundle" / "release" / "app-release.aab"
    apk_src = ANDROID_DIR / "app" / "build" / "outputs" / "apk" / "release" / "app-release.apk"

    if aab_src.exists():
        shutil.copy2(aab_src, DIST_DIR / f"HonjaHashi-v{version_name}-release.aab")
    if apk_src.exists():
        shutil.copy2(apk_src, DIST_DIR / f"HonjaHashi-v{version_name}-release.apk")

    print("\nRelease build complete!")


if __name__ == "__main__":
    main()
