#!/usr/bin/env python3
"""Draw the OnionVuln brand: mark, favicons and a social card.

Every shape is authored here as explicit geometry (circles, arcs, ticks).
No generative model, stock art or traced bitmap is involved. The SVG marks in
docs/assets/ use the same coordinates.

Run: python3 scripts/make_brand.py
"""

from __future__ import annotations

import math
import os

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "docs", "assets")

INK = (11, 10, 8)
INK_2 = (20, 18, 14)
LINE = (38, 34, 27)
TEXT = (236, 231, 222)
MUTED = (163, 157, 144)
FAINT = (111, 105, 94)
AMBER = (217, 164, 65)
AMBER_DIM = (122, 90, 34)
AMBER_SOFT = (240, 204, 134)
CLAY = (201, 106, 74)
SAGE = (143, 168, 146)

FONT_DIR = "/usr/share/fonts/truetype/dejavu"


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(os.path.join(FONT_DIR, name), size)
    except OSError:
        return ImageFont.load_default()


def gradient(size: int) -> Image.Image:
    grid = 96
    small = Image.new("RGB", (grid, grid))
    pixel = small.load()
    for y in range(grid):
        for x in range(grid):
            t = (x + y) / (2 * (grid - 1))
            pixel[x, y] = tuple(
                round(a + (b - a) * t) for a, b in zip((12, 11, 9), (25, 21, 16))
            )
    return small.resize((size, size), Image.BICUBIC)


def render_icon(px: int) -> Image.Image:
    """The mark: a gapped outer ring, dashed middle, inner arc and an iris."""
    k = 2
    size = px * k
    s = size / 512.0

    image = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, size - 1, size - 1), radius=round(112 * s), fill=255
    )
    image.paste(gradient(size), (0, 0), mask)
    draw = ImageDraw.Draw(image)

    def box(cx: float, cy: float, r: float):
        return ((cx - r) * s, (cy - r) * s, (cx + r) * s, (cy + r) * s)

    # Outer ring: an arc with a gap, rotated like the SVG (128 degrees).
    start = 128.0
    gap = 40.0
    draw.arc(
        box(256, 256, 170),
        start=start + gap / 2,
        end=start + 360 - gap / 2,
        fill=AMBER,
        width=max(1, round(16 * s)),
    )

    # Cardinal ticks.
    for x1, y1, x2, y2 in (
        (256, 56, 256, 72), (256, 440, 256, 456),
        (56, 256, 72, 256), (440, 256, 456, 256),
    ):
        draw.line((x1 * s, y1 * s, x2 * s, y2 * s), fill=AMBER, width=max(1, round(8 * s)))

    # Middle dashed layer: sample the circle.
    for step in range(72):
        angle = step * 5.0
        if step % 4 == 0:
            continue
        theta = math.radians(angle)
        cx = 256 + 118 * math.cos(theta)
        cy = 256 + 118 * math.sin(theta)
        draw.ellipse(box(cx, cy, 3.5), fill=AMBER_DIM)

    # Inner arc.
    draw.arc(
        box(256, 256, 78),
        start=-36,
        end=184,
        fill=AMBER_SOFT,
        width=max(1, round(5 * s)),
    )

    # Crosshair.
    for x1, y1, x2, y2 in ((256, 56, 256, 456), (56, 256, 456, 256)):
        steps = 50
        for step in range(0, steps, 2):
            t1, t2 = step / steps, (step + 1) / steps
            draw.line(
                (
                    (x1 + (x2 - x1) * t1) * s, (y1 + (y2 - y1) * t1) * s,
                    (x1 + (x2 - x1) * t2) * s, (y1 + (y2 - y1) * t2) * s,
                ),
                fill=LINE,
                width=max(1, round(2 * s)),
            )

    # Iris.
    draw.ellipse(box(256, 256, 40), fill=AMBER)
    draw.ellipse(box(256, 256, 16), fill=INK)
    draw.ellipse(box(248, 247, 5), fill=(247, 230, 191))

    return image.resize((px, px), Image.LANCZOS)


def tracked(draw: ImageDraw.ImageDraw, xy, text: str, typeface, fill, spacing: int) -> None:
    x, y = xy
    for character in text:
        draw.text((x, y), character, font=typeface, fill=fill)
        x += draw.textlength(character, font=typeface) + spacing


def render_og(width: int = 1200, height: int = 630) -> Image.Image:
    card = Image.new("RGB", (width, height), INK)

    # Amber glow, computed on a small grid and upscaled.
    gw, gh = width // 4, height // 4
    glow = Image.new("L", (gw, gh), 0)
    gpix = glow.load()
    gcx, gcy, gr = gw * 0.86, -gh * 0.05, gw * 0.62
    for y in range(gh):
        for x in range(gw):
            distance = (((x - gcx) ** 2 + (y - gcy) ** 2) ** 0.5) / gr
            if distance < 1.0:
                gpix[x, y] = round(64 * (1.0 - distance) ** 2)
    glow = glow.resize((width, height), Image.BICUBIC)
    card.paste(Image.new("RGB", (width, height), (56, 42, 16)), (0, 0), glow)

    draw = ImageDraw.Draw(card)
    draw.rounded_rectangle((56, 48, width - 56, height - 48), radius=24, outline=LINE, width=2)

    icon = render_icon(150).convert("RGBA")
    card.paste(icon, (92, 90), icon)

    draw.text((268, 88), "OnionVuln", font=font("DejaVuSerif-Bold.ttf", 64), fill=TEXT)
    tracked(draw, (274, 164), "INDEPENDENT DEVELOPER / APT-6", font("DejaVuSansMono.ttf", 19), AMBER, 3)

    draw.text(
        (92, 282),
        "Useful things, found",
        font=font("DejaVuSerif-Bold.ttf", 50),
        fill=TEXT,
    )
    draw.text(
        (92, 340),
        "and given away.",
        font=font("DejaVuSerif-BoldItalic.ttf", 50),
        fill=AMBER_SOFT,
    )
    draw.text(
        (94, 414),
        "Free, open, defensive tools and a verified research index.",
        font=font("DejaVuSans.ttf", 24),
        fill=MUTED,
    )

    chips = ["open source", "local-first", "no trackers"]
    x = 94
    for label in chips:
        face = font("DejaVuSansMono.ttf", 19)
        text_width = draw.textlength(label, font=face)
        draw.rounded_rectangle(
            (x, 468, x + text_width + 36, 520), radius=26, fill=(16, 14, 11), outline=LINE
        )
        draw.text((x + 18, 481), label, font=face, fill=(198, 191, 178))
        x += text_width + 36 + 18

    draw.line((92, 556, width - 92, 556), fill=LINE, width=2)
    draw.text(
        (92, 574), "ovulndeveloper.github.io", font=font("DejaVuSansMono.ttf", 22), fill=AMBER
    )
    draw.ellipse((width - 330, 582, width - 322, 590), fill=SAGE)
    draw.text(
        (width - 312, 574),
        "free to use",
        font=font("DejaVuSans.ttf", 19),
        fill=MUTED,
    )
    return card


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    master = render_icon(1024)
    for name, size in (
        ("icon-512.png", 512),
        ("icon-192.png", 192),
        ("apple-touch-icon.png", 180),
        ("favicon-32.png", 32),
    ):
        master.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)
        print("wrote", os.path.join(OUT, name))
    render_og().save(os.path.join(OUT, "og.png"), optimize=True)
    print("wrote", os.path.join(OUT, "og.png"))


if __name__ == "__main__":
    main()
