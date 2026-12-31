from pathlib import Path
import xml.etree.ElementTree as ET
import cairosvg

source = Path("assets/branding/master.svg")
root = Path("custom_components/weather_sight")
paths = " ".join(p.attrib["d"] for p in ET.parse(source).getroot())
(root / "frontend/icon.js").write_text(
    '(window.customIcons ??= {})["weather-sight"]={async getIcon(){return {viewBox:"0 0 24 24",path:"'
    + paths
    + '"}}};\n'
)
for name in ["icon", "logo"]:
    for suffix, size in [("", 256), ("@2x", 512)]:
        cairosvg.svg2png(
            url=str(source),
            output_width=size,
            output_height=size,
            write_to=str(root / f"brand/{name}{suffix}.png"),
        )
