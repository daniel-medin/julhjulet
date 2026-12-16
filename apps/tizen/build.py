"""Bygg Julhjulets osignerade Tizen-paket."""

from pathlib import Path
from xml.etree import ElementTree
from zipfile import ZIP_DEFLATED, ZipFile


ROOT = Path(__file__).resolve().parent
WEB = ROOT.parent / "web" / "public"


def main():
    manifest = ROOT / "config.xml"
    version = ElementTree.parse(manifest).getroot().get("version")
    output = ROOT / "dist" / f"Julhjulet-{version}.wgt"
    output.parent.mkdir(exist_ok=True)

    html = (WEB / "index.html").read_text(encoding="utf-8")
    anchor = '<script src="remote.js" defer></script>'
    if html.count(anchor) != 1:
        raise ValueError("Kunde inte placera TV-koden före fjärrkontrollstödet.")
    html = html.replace(anchor, f'<script src="tizen.js" defer></script>\n    {anchor}')

    with ZipFile(output, "w", compression=ZIP_DEFLATED) as package:
        for file in sorted(WEB.rglob("*")):
            relative = file.relative_to(WEB)
            if relative.is_relative_to("diy/julhjulet_diy/build"):
                continue
            if file.is_file() and not any(part.startswith(".") for part in relative.parts):
                if relative.as_posix() != "index.html":
                    package.write(file, relative.as_posix())
        package.writestr("index.html", html)
        for name in ("config.xml", "icon.png", "tizen.js"):
            package.write(ROOT / name, name)
    print(output)


if __name__ == "__main__":
    main()
