# Quality assurance · MYTHRA homepage v2 (preview)

Tested 2026-12-22 in headless Chromium with software WebGL (SwiftShader, no GPU). Real-GPU frame rates were **not** measured; that has to be checked on real phones and laptops.

## Screens checked

390×844, 768×1024, 1440×900, 1920×1080: every scene (eye, dive, originals, making, director, network, studios, distribution, final reveal). Also reduced-motion and the `lite` tier (no WebGL stage, posters only). Director Mode: all four worlds, all cameras, times, moods, weather and outcomes, plus the "You just directed your first scene" card after three choices.

Fixed during QA: eye stayed closed (uniform scale bug), horizontal seam across the iris, text unreadable over the bright universe (added a scrim), director viewport leaving empty space, figure silhouette, fashion concept invisible on phones, sparse final wordmark.

## Measured (headless, local server, desktop viewport)

| Mode | LCP | CLS | JS errors |
|---|---|---|---|
| Reduced motion | 352 ms | 0.003 | none |
| Lite tier | 164 ms | 0.001 | none |

Page weight (uncompressed): HTML 18 KB, CSS 25 KB, JS 60 KB (app + shaders, no libraries), poster images 143 KB, film poster 206 KB, Google Fonts (3 families). Network latency was not simulated.

## Performance design

- Poster image shows behind the canvas before any JS runs; headline and buttons are HTML on the first frame.
- Only scenes on screen render; the eye/universe canvas stops after the Originals section.
- Render scale starts at 0.62 (desktop) / 0.5 (phone) of device pixels and drops automatically if frames take over 26 ms.
- Tiers: `full`, `standard` (phones), `lite` (Save-Data, ≤2 GB memory or ≤2 cores: no stage shader), reduced motion (static frames, no scroll-driven zoom), no WebGL (posters and a text note in Director).

## Accessibility

Skip link, real buttons with `aria-pressed`, visible focus rings, chapter rail links, keyboard-usable Director controls, drawer closes on Escape, Urdu/Arabic subtitles set `dir="rtl"` and `lang`. A full Lighthouse/axe audit has not been run yet.

## Still to check before going live

- Real devices: iPhone Safari, mid-range Android Chrome, 4K and ultrawide.
- Lighthouse on the Vercel preview.
- Replace temporary assets (see `asset-manifest.json`) and the provisional wordmark.
