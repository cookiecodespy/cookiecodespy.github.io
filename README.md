# cookiecodespy.github.io

Personal site of **Tomás Sotz** — AI & automation builder, Computer Engineering student in Santiago, Chile.
Live: <https://cookiecodespy.github.io> · Recruiter mode (printable CV): <https://cookiecodespy.github.io/?mode=recruiter#cv>

## What's here
- **ASCII identity engine** — my exact 192×150 ASCII portrait rendered on a canvas; its own characters travel (optimal-transport assignment, eased and staggered) to form the Omarchy logo and a `</>` symbol, then return. Glyphs near the cursor bend away like a lens.
- **Interactive terminal** over the page's facts (`help`, `projects`, `open <id>`, `stack`, `contact`, `cv`), with history and tab completion. It runs nothing on any server.
- **Projects grouped by maturity** — in production, pilot/prototype, public code, case study, R&D. Readable without JavaScript.
- **Systems atlas** — projects and the tools they use, as an interactive graph (mouse, touch and keyboard).
- **Recruiter mode** — a plain CV view with a shareable URL and print-to-PDF styles.
- **Machine-readable** — JSON-LD `Person`, [`llms.txt`](llms.txt), sitemap and Open Graph image.

## Stack
Plain HTML, CSS and JavaScript — no framework, no build step, no trackers. Fonts: JetBrains Mono subset (SIL OFL 1.1, see `assets/site/JetBrainsMono-OFL.txt`). Omarchy logo from the MIT-licensed Omarchy project, used to refer to the OS I run.

```
index.html               page and all content
assets/site/site.css     Absolute Black + Rosso Corsa theme, responsive, print styles
assets/site/site.js      ASCII engine, typer, filters, atlas, terminal, recruiter mode
assets/site/ascii.json   portrait + figure grids and precomputed traveller paths
llms.txt                 summary for AI readers
pulso-santiago/          separate project preview (unchanged by this site)
```

## Run locally
```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

## Notes
- Respects `prefers-reduced-motion` (static portrait, no loops) and pauses animation when off-screen.
- The ASCII data is generated from the portrait and logo sources in a private lab repository (`profile-readme-v2/scripts/hero`).
