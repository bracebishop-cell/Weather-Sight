"""Produce a versioned manual install zip. Run from repository root."""

from pathlib import Path
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED
import json, runpy, re

root = Path("custom_components/weather_sight")
for path in root.rglob("*.json"):
    json.loads(path.read_text())
v = json.loads((root / "manifest.json").read_text())["version"]
assert re.fullmatch(r"\d+\.\d+\.\d+", v)
assert v == runpy.run_path(str(root / "const.py"))["VERSION"]
panel = (root / "frontend/panel.js").read_text()
assert panel.count("?v=" + v) >= 2 and v in Path("CHANGELOG.md").read_text()
assert Path("releases", f"v{v}.md").is_file()
dest = Path("dist", f"Weather-Sight-v{v}.zip")
dest.parent.mkdir(exist_ok=True)
with ZipFile(dest, "w", compression=ZIP_DEFLATED) as z:
    for path in sorted(root.rglob("*")):
        if path.suffix in (".js", ".css", ".py", ".json", ".png"):
            z.write(path, path.relative_to(root.parent))
    z.write("LICENSE", "weather_sight/LICENSE")
with ZipFile(dest) as z:
    assert z.testzip() is None
    for name in [
        "manifest.json",
        "__init__.py",
        "config_flow.py",
        "sensor.py",
        "forecast.py",
        "engine.py",
        "sleep.py",
        "select.py",
        "switch.py",
        "const.py",
        "translations/en.json",
        "frontend/panel.js",
        "frontend/math.js",
        "frontend/icon.js",
        "frontend/style.css",
        "diagnostics.py",
    ]:
        assert "weather_sight/" + name in z.namelist()
    for name in ["icon", "logo", "icon@2x", "logo@2x"]:
        assert z.read(f"weather_sight/brand/{name}.png").startswith(b"\x89PNG")
dest.with_suffix(".zip.sha256").write_text(
    sha256(dest.read_bytes()).hexdigest() + "  " + dest.name + "\n"
)
print(dest)
