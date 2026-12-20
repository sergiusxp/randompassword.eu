#!/usr/bin/env python3
"""Render the raster icons and the Open Graph image into public/.

Development helper only (the generated files are committed). Needs Playwright with a
Chromium-based browser:  pip install playwright && python3 tools/render_assets.py
Set BROWSER_CHANNEL (default "msedge"; e.g. "chrome", or "" for Playwright's Chromium).
"""
import base64
import os
import pathlib
import struct

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
PUB, ASSETS = ROOT / "public", ROOT / "tools" / "assets"


def svg_png(page, svg, size):
    page.set_viewport_size({"width": size, "height": size})
    uri = "data:image/svg+xml;base64," + base64.b64encode(svg.read_bytes()).decode()
    page.set_content(f'<html><body style="margin:0;background:transparent">'
                     f'<img src="{uri}" width="{size}" height="{size}" style="display:block"></body></html>')
    page.wait_for_function("document.images[0].complete")
    return page.screenshot(omit_background=True, clip={"x": 0, "y": 0, "width": size, "height": size})


def ico(pngs):
    # ICO container with embedded PNG images (supported since Windows Vista and by all browsers).
    head = struct.pack("<HHH", 0, 1, len(pngs))
    offset, entries, data = 6 + 16 * len(pngs), b"", b""
    for size, png in pngs:
        entries += struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(png), offset + len(data))
        data += png
    return head + entries + data


def main():
    channel = os.environ.get("BROWSER_CHANNEL", "msedge") or None
    fav, mask = PUB / "favicon.svg", ASSETS / "icon-maskable.svg"
    with sync_playwright() as p:
        b = p.chromium.launch(channel=channel, headless=True)
        page = b.new_page(device_scale_factor=1)
        (PUB / "favicon.ico").write_bytes(ico([(s, svg_png(page, fav, s)) for s in (16, 32, 48)]))
        for name, src, size in [("apple-touch-icon.png", mask, 180), ("icon-192.png", fav, 192), ("icon-512.png", fav, 512),
                                ("icon-maskable-512.png", mask, 512)]:
            (PUB / name).write_bytes(svg_png(page, src, size))
        og = b.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
        og.goto((ASSETS / "og-image.html").as_uri())
        og.wait_for_function("document.images[0].complete")
        og.screenshot(path=str(PUB / "og-image.png"))
        b.close()
    print("rendered icons and og-image.png into public/")


if __name__ == "__main__":
    main()
