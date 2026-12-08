# ovulndeveloper.github.io

The OnionVuln portfolio: a small **3D workstation** you can orbit, with an
accessible text version. Served at **https://ovulndeveloper.github.io/** from
`main` (repository root).

- Hand-written HTML, CSS and JavaScript. No framework, no build step.
- A **3D profile card** in the about window: the mascot portrait tilts toward the
  pointer and links the organizations (apt-6, 75ocial, rook-mei, urldate).
- The 3D room uses a **vendored** copy of [Three.js](https://threejs.org) r160
  (MIT, see `assets/vendor/three/LICENSE`) imported as an ES module. No CDN,
  no runtime dependency.
- Every texture (monitor screen, tower panel, keycaps, sticky note, wall mark,
  rug) is drawn in code on a canvas. No image assets, no AI-generated art.
- No external fonts, trackers or third-party requests. No storage.

## The experience

- **Orbit camera** around the desk: drag to look, wheel or pinch to zoom, arrow
  keys and `+`/`-` from the keyboard.
- Five **hotspots** projected from 3D anchors onto the monitor, tower,
  keyboard, mug and sticky note. Click one to open its window.
- Overlay windows for about, projects (with a live filter), research, the
  interactive terminal and links.
- **`text mode`** (also the skip link) renders the same content as a plain
  document, and is what appears automatically if WebGL is unavailable.
- Motion is limited to a slow fan spin and drifting dust. Both stop under
  `prefers-reduced-motion`, and the scene then only redraws when the camera
  moves. Software renderers (CI, VMs) get the same on-demand rendering.

## Development

```bash
python3 scripts/check_site.py      # static checks
python3 -m http.server 8080
# → http://localhost:8080/

# browser checks (Playwright + Chromium)
BASE=http://127.0.0.1:8080/ node tests/e2e-check.js

# redraw the brand assets (needs Pillow + DejaVu fonts)
python3 scripts/make_brand.py
```

## Layout

| Path | Purpose |
| --- | --- |
| `index.html` | Page, HUD, hotspots, overlay windows, text version |
| `assets/room.js` | Three.js scene: desk, rig, lights, orbit controls, label projection |
| `assets/app.js` | Boot, windows, terminal, project filter, text mode |
| `assets/style.css` | Design system, HUD, windows, responsive rules |
| `assets/vendor/three/` | Vendored Three.js build + MIT license |
| `scripts/make_brand.py` | Draws the mark, favicons and OG card |
| `scripts/check_site.py` | Asset, link, CSP, DOM and offline checks |
| `tests/e2e-check.js` | Desktop, mobile and reduced-motion browser checks |

## License

MIT for the code and site. Three.js is MIT and copyright its authors.
See [LICENSE](LICENSE).
