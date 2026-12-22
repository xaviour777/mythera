# Muse Agent production guide · MYTHRA homepage v2

Muse was not available from this build environment, so nothing was produced with it. Use it for the steps below, in order.

1. **Reference boards** (one per asset in `asset-manifest.json`): creature (scales, iris, pupil), universe (valley, waterfall, haze), director worlds (4), cities (5), studio concepts (6). Put the "Look" and "Creature continuity" rules from `google-flow-prompts.md` at the top of every board.
2. **Character sheet for the creature:** front, three-quarter, side, eye macro, wing silhouette. Lock it before any video. Every Flow prompt references it.
3. **Start/end frames:** generate stills for each start and end frame first; approve them; then run Flow with those frames so shots join (A01 end = A02 start, A02 end = A03 start).
4. **Portrait compositions:** generate 9:16 versions as their own compositions (subject in upper third, text-safe lower 40%).
5. **Iteration log:** keep prompt, seed, model and the chosen take per asset, so a shot can be regenerated.
6. **Hand-off:** export H.264 MP4 (desktop 1920 wide, mobile 1080 wide, CRF ~23) plus WebM VP9; posters as JPG/AVIF. Name files with the asset ID (e.g. `A01-desktop.mp4`, `A01-mobile.mp4`, `A01-poster.jpg`) and place them in `public/v2/media/`.
7. **Engineering help:** Muse can draft the `<video>` swaps described in each asset's "Website implementation"; review against `quality-assurance.md` before merging.
