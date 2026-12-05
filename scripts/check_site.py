#!/usr/bin/env python3
"""Static checks for the OnionVuln 3D workstation.

Verifies required files, metadata, the manifest, that no page loads an external
resource, that the JS avoids network/storage APIs, that every DOM id used by
app.js exists, that Three.js is vendored locally, and that a reduced-motion
rule exists.

    python3 scripts/check_site.py
"""

from __future__ import annotations

import json
import os
import re
import struct
import xml.etree.ElementTree as ET
from typing import List, Set

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
DOCS = ROOT

problems: List[str] = []


def fail(message: str) -> None:
    problems.append(message)


def read(path: str) -> str:
    with open(path, encoding="utf-8") as handle:
        return handle.read()


def png_size(path: str) -> tuple:
    with open(path, "rb") as handle:
        header = handle.read(24)
    if header[:8] != b"\x89PNG\r\n\x1a\n":
        raise ValueError("not a PNG")
    return struct.unpack(">II", header[16:24])


def check_required() -> None:
    required = [
        "index.html",
        "404.html",
        "manifest.webmanifest",
        "robots.txt",
        "sitemap.xml",
        "assets/app.js",
        "assets/room.js",
        "assets/style.css",
        "assets/vendor/three/three.module.min.js",
        "assets/vendor/three/LICENSE",
        "assets/logo.svg",
        "assets/favicon.svg",
        "assets/favicon-32.png",
        "assets/icon-192.png",
        "assets/icon-512.png",
        "assets/apple-touch-icon.png",
        "assets/og.png",
        "scripts/make_brand.py",
        "tests/e2e-check.js",
        "README.md",
        "LICENSE",
    ]
    for relative in required:
        if not os.path.isfile(os.path.join(ROOT, relative)):
            fail(f"missing file: {relative}")


def check_html() -> None:
    html = read(os.path.join(DOCS, "index.html"))

    for needle, label in (
        ('name="viewport"', "viewport meta"),
        ('name="description"', "description meta"),
        ('rel="canonical"', "canonical link"),
        ('property="og:image"', "og:image"),
        ('name="twitter:card"', "twitter card"),
        ('http-equiv="Content-Security-Policy"', "content security policy"),
        ('rel="manifest"', "manifest link"),
        ('class="skip"', "skip link"),
        ('id="scene"', "WebGL canvas"),
        ('id="labels"', "3D hotspot layer"),
        ('id="boot"', "boot screen"),
        ('id="scrim"', "modal scrim"),
        ('id="fallback"', "text mode"),
        ('id="term-input"', "terminal input"),
        ('id="project-filter"', "project filter"),
        ('data-window="about"', "about window"),
        ('data-window="projects"', "projects window"),
        ('data-window="research"', "research window"),
        ('data-window="terminal"', "terminal window"),
        ('data-window="links"', "links window"),
        ('<noscript>', "no-JS fallback"),
    ):
        if needle not in html:
            fail(f"index.html missing {label}")

    if "http://" in html.replace("http://www.w3.org", ""):
        fail("index.html contains an insecure http:// reference")

    # Only same-origin assets may be loaded. External *links* are fine.
    for match in re.finditer(r'<(script|img)\b[^>]*\bsrc="([^"]+)"', html):
        value = match.group(2)
        if value.startswith(("http", "//")):
            fail(f"index.html loads an external resource: {value}")
        elif not os.path.isfile(os.path.join(DOCS, value)):
            fail(f"index.html references missing asset: {value}")

    for match in re.finditer(r"<link\b[^>]*>", html):
        tag = match.group(0)
        rel = re.search(r'rel="([^"]+)"', tag)
        href = re.search(r'href="([^"]+)"', tag)
        if not rel or not href:
            continue
        if rel.group(1) in ("canonical", "alternate"):
            continue
        value = href.group(1)
        if value.startswith(("http", "//")):
            fail(f"index.html loads an external resource: {value}")
        elif not os.path.isfile(os.path.join(DOCS, value)):
            fail(f"index.html references missing asset: {value}")

    ids = set(re.findall(r'\bid="([^"]+)"', html))
    anchors = set(re.findall(r'href="#([^"]+)"', html))
    dangling = sorted(anchors - ids)
    if dangling:
        fail("index.html has anchors with no target: " + ", ".join(dangling))

    for match in re.finditer(r'<a [^>]*href="(https?://[^"]+)"[^>]*>', html):
        tag, url = match.group(0), match.group(1)
        if 'target="_blank"' in tag and "noopener" not in tag:
            fail(f"external link without rel=noopener: {url}")

    for expected in (
        "https://apt-6.github.io/tools/",
        "https://apt-6.github.io/phishlens/",
        "https://apt-6.github.io/atlas/",
        "https://github.com/ovulndeveloper",
        "https://github.com/apt-6",
    ):
        if expected not in html:
            fail(f"index.html is missing the link {expected}")

    anchors_404 = set(re.findall(r'href="#([^"]+)"', read(os.path.join(DOCS, "404.html"))))
    if anchors_404:
        fail("404.html should not use in-page anchors")


def check_offline() -> None:
    for name in ("app.js", "room.js"):
        source = read(os.path.join(DOCS, "assets", name))
        for banned in (
            "localStorage", "sessionStorage", "document.cookie",
            "sendBeacon", "WebSocket", "eval(", "new Function(",
            "XMLHttpRequest", "innerHTML",
        ):
            if banned in source:
                fail(f"{name} uses banned API: {banned}")
        if re.search(r"\bfetch\s*\(", source):
            fail(f"{name} must not fetch anything")

    room = read(os.path.join(DOCS, "assets", "room.js"))
    if 'from "./vendor/three/three.module.min.js"' not in room:
        fail("room.js must import the vendored Three.js build")

    vendor = read(os.path.join(DOCS, "assets", "vendor", "three", "three.module.min.js"))
    if "SPDX-License-Identifier: MIT" not in vendor[:400]:
        fail("vendored Three.js is missing its MIT license header")
    if "Copyright 2010-2023 Three.js Authors" not in vendor[:400]:
        fail("vendored Three.js is missing its copyright header")

    css = read(os.path.join(DOCS, "assets", "style.css"))
    if "@import" in css:
        fail("style.css uses @import")
    if re.search(r"url\(\s*['\"]?https?://", css):
        fail("style.css loads an external resource")
    if "prefers-reduced-motion" not in css:
        fail("style.css has no prefers-reduced-motion rule")
    if "@keyframes" not in css:
        fail("style.css has no keyframes")


def check_ids() -> None:
    html = read(os.path.join(DOCS, "index.html"))
    app = read(os.path.join(DOCS, "assets", "app.js"))

    present: Set[str] = set(re.findall(r'\bid="([^"]+)"', html))
    used: Set[str] = set(re.findall(r'getElementById\("([^"]+)"\)', app))

    missing = sorted(used - present)
    if missing:
        fail("app.js references missing DOM ids: " + ", ".join(missing))

    for anchor in ("about", "projects", "research", "terminal", "links"):
        if f'data-anchor="{anchor}"' not in html:
            fail(f"hotspot anchor missing: {anchor}")


def check_manifest() -> None:
    try:
        manifest = json.loads(read(os.path.join(DOCS, "manifest.webmanifest")))
    except ValueError as error:
        fail(f"manifest is not valid JSON: {error}")
        return

    for key in ("name", "short_name", "start_url", "display", "theme_color", "icons"):
        if key not in manifest:
            fail(f"manifest missing {key}")

    if manifest.get("display") != "standalone":
        fail("manifest display should be standalone")

    for icon in manifest.get("icons", []):
        relative = icon.get("src", "")
        path = os.path.join(DOCS, relative)
        if not os.path.isfile(path):
            fail(f"manifest icon missing: {relative}")
            continue
        width, height = png_size(path)
        expected = icon.get("sizes", "")
        if expected and expected != f"{width}x{height}":
            fail(f"manifest icon {relative} declares {expected} but is {width}x{height}")


def check_svg() -> None:
    for name in ("logo.svg", "favicon.svg"):
        try:
            ET.parse(os.path.join(DOCS, "assets", name))
        except (ET.ParseError, OSError) as error:
            fail(f"{name} is not valid SVG/XML: {error}")


def main() -> int:
    check_required()
    check_html()
    check_offline()
    check_ids()
    check_manifest()
    check_svg()

    if problems:
        print(f"{len(problems)} problem(s) found:")
        for problem in problems:
            print("  - " + problem)
        return 1

    print("site ok: assets, metadata, manifest, icons, CSP, anchors, DOM wiring, vendored Three.js and offline guarantees")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
