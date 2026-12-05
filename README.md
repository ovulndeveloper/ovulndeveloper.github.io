# ovulndeveloper.github.io

The OnionVuln portfolio and research notes, served at
**https://ovulndeveloper.github.io/** from `main` / `docs`.

- Hand-written HTML, CSS and JavaScript. No framework, no build step.
- No external fonts, scripts, trackers or third-party requests.
- Custom mark, favicons and social card drawn from code (`scripts/make_brand.py`).
- Motion is transform/opacity only and disabled under `prefers-reduced-motion`.

## Development

```bash
python3 scripts/check_site.py           # static checks
python3 -m http.server 8080 --directory docs
# → http://localhost:8080/

# browser checks (Playwright + Chromium)
BASE=http://127.0.0.1:8080/ node tests/e2e-check.js
```

## Layout

| Path | Purpose |
| --- | --- |
| `docs/index.html` | The portfolio |
| `docs/assets/style.css` | Design system and layout |
| `docs/assets/app.js` | Navigation, scroll reveals |
| `scripts/make_brand.py` | Draws the mark and OG card |
| `scripts/check_site.py` | Asset, link, CSP and DOM checks |
| `tests/e2e-check.js` | Desktop and mobile browser checks |

## License

MIT. See [LICENSE](LICENSE).
