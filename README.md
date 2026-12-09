# ovulndeveloper.github.io

The OnionVuln portfolio: a small, classic-modern **3D page** built around the
mascot. Served at **https://ovulndeveloper.github.io/** from `main`
(repository root).

- Hand-written HTML, CSS and JavaScript. No framework, no build step.
- The mascot image is the site backdrop, and the cut-out boy floats in a 3D
  stage that tilts toward the pointer.
- 3D extruded type, 3D icon badges on the work cards, and a 3D cursor ring.
- Responsive: the hero stacks and the cards become one column on mobile.
- No external fonts, trackers or third-party requests. No storage.

## Files

| Path | Purpose |
| --- | --- |
| `index.html` | The page: hero, work, about, footer, no-JS fallback |
| `assets/style.css` | Design system, 3D transforms, responsive rules |
| `assets/app.js` | Cursor ring, stage and card tilt, embers |
| `assets/mascot.jpg` | The original mascot image (backdrop) |
| `assets/mascot-cutout.png` | Transparent cut-out of the boy |
| `assets/favicon.svg` | The mark |

## Development

```bash
python3 -m http.server 8080
# -> http://localhost:8080/
```

## License

MIT for the code and site. See [LICENSE](LICENSE).
