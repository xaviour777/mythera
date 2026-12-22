# Google Flow and image prompts · MYTHRA homepage v2

Nothing here has been generated yet. The preview uses real-time WebGL stand-ins. Each asset below drops into the slot named in "Website implementation" without changing the page structure.

Global rules for every prompt:
- **Creature continuity:** the MYTHRA creature is original. Obsidian-black overlapping scales with bronze edges, amber-gold iris with green flecks near the rim, vertical slit pupil, heavy dark lids. Never pink/white (that is The Mother's Monster dragon, a different character).
- **Look:** anamorphic 2.39:1 feel, natural depth of field, rich blacks with visible shadow detail, controlled highlights, light film grain. No neon, no lens-flare spam, no text, no logos, no watermarks.
- **Negative (all assets):** cartoon, plastic skin, extra pupils, warped anatomy, text, captions, watermark, logo, oversaturated colour, HDR halo, jitter, flicker, morphing background.
- Make every desktop asset 16:9 (or 21:9) and a separate 9:16 portrait composition. Do not crop desktop to portrait.

---

## A01 · Eye awakening loop
1. **ID:** A01 · 2. **Scene:** 01 The Awakening
3. **Purpose:** first five seconds: scale, mystery, curiosity.
4. **Image prompt (start frame):** Extreme macro of a colossal mythical creature's closed eye in near darkness. Obsidian overlapping scales with thin bronze edges catch a faint warm key light from upper left. Fine dust drifting in the air. Moisture along the lid seam. Cinematic, 100mm macro, f/2.8, shallow depth of field, rich blacks.
5. **Flow video prompt:** The creature breathes slowly; dust drifts across frame. The heavy lid opens over four seconds, revealing an immense amber-gold iris with radial fibres and a vertical slit pupil. A tiny dusk landscape with mountains and a waterfall is reflected in the wet cornea. The pupil narrows slightly as light reaches it. Locked-off camera, micro push-in.
6. **Start frame:** eye closed, lid seam glistening.
7. **End frame:** eye fully open, pupil centred, reflection visible. Must match the first frame of A02.
8. **Camera:** locked, 2% push-in. · 9. **Lens:** 100mm macro, eye centred right of frame (desktop), upper third (portrait).
10. **Light:** single warm key upper left, faint amber bounce from the iris onto surrounding scales.
11. **Continuity:** creature rules above; same iris pattern in A02.
12. **Negative:** see global; plus "human eye, cat eye, glowing red eye".
13. **Duration:** 8 s (loop last 3 s). · 14. **Desktop:** 16:9 · 15. **Mobile:** 9:16
16. **Transition:** holds open; scroll begins A02.
17. **Website:** replace the stage shader's eye with a `<video>` (muted, playsinline, loop) behind `#stage`; keep `poster-eye.jpg` as poster. Pointer response moves to a 2-layer parallax of the video and a pupil mask.

## A02 · Dive into the pupil
1. A02 · 2. 01 → 02
3. Transport the visitor from the creature into its world.
4. Image: same as A01 end frame.
5. Flow: Continuous push into the slit pupil. The reflection grows until the reflected dusk landscape fills the frame and becomes real: clouds part, depth appears, the camera is now flying above a valley at sunset.
6. Start: A01 end frame. · 7. End: A03 first frame (wide valley at dusk).
8. Accelerating dolly-in, slight roll (3°). · 9. 100mm macro to 24mm wide (simulate with a match cut inside the pupil).
10. Light warms from amber iris to golden-hour sky.
11. Iris pattern identical to A01.
12. Negative: global + "cut, fade to black".
13. 6 s · 14. 16:9 · 15. 9:16
16. Ends on A03 first frame exactly.
17. Scroll-scrubbed video: map `#awaken` scroll progress to `currentTime` (encode with all-keyframe or short GOP for smooth scrubbing).

## A03 · The universe (establishing plate)
3. Background for Originals: "We create worlds worth returning to."
4. Image: Vast original fantasy valley at dusk: three layered mountain ranges in atmospheric haze, a tall thin waterfall falling from a dark cliff, low clouds lit gold from a setting sun, first stars in a deep indigo sky. Painterly realism, 24mm, deep focus.
5. Flow: Slow lateral drift right to left, clouds moving, waterfall mist rising, a distant winged creature (the MYTHRA creature, tiny) glides across the sky.
6/7. Start: A02 end. End: same framing, 8 s later (loopable).
8. Slow truck left. · 9. 24mm, horizon on lower third. · 10. Sun just above far range, haze between ranges.
11. Flying creature silhouette matches A01 creature's wing shape.
13. 10 s loop · 14. 21:9 · 15. 9:16 (sun upper third)
16. Darkens under Originals scrim.
17. Replace universe shader output after Z>0.84 with this looping video; also export 3 depth layers (sky / mid / fore) as PNG for parallax on low-power devices.

## A04 · Creature flyover pass
Optional alpha-channel (ProRes 4444 or WebM VP9 alpha) of the creature crossing frame, for compositing over A03. 4 s, 16:9 and 9:16.

## A05 · The making-of layers (needs the film's real files)
Not a prompt. Request from the production: for one shot of The Mother's Monster, export final graded frame, ungraded log frame, lighting pass, VFX pass, animation/rig playblast, environment-only plate, storyboard panel, and the original logline note. Same framing for all. Each 3840×2160 and a 1080×1920 portrait reframe. Drops into `buildMaking()` in place of the generated canvases; remove the "illustration" disclaimer once real.

## A06 · Director scene base plates (4 worlds × 1 framing)
Same blocking for all four: a lone cloaked figure seen from behind stands left of centre, facing a free-standing doorway right of centre; the doorway glows from within. Ground plane flat. Camera height 1.5 m, 35mm, figure at one-third.
- **A06-F Fantasy:** ancient carved stone arch, golden swirling light inside, misty mountain range, a floating island far left, dusk.
- **A06-S Science fiction:** brushed metal door frame with violet light strips, reflective floor with faint grid, distant megastructure ring and towers.
- **A06-A Stylized animation:** hand-painted 3D animation look, soft rounded hills, puffy clouds, warm pastel palette, clean ink outlines.
- **A06-R Cinematic reality:** weathered concrete door frame on an open plain, overcast sky, low fog, tungsten light spilling out.
Flow prompt (each): "Locked-off 35mm wide shot, [world description]. The cloaked figure breathes and the cloak moves in a light wind; the doorway light pulses slowly. No camera movement." 6 s loop, 21:9 and 4:5. Start and end frames identical for looping; all four must share the figure's exact silhouette and position (use the A06-F frame as reference image for the other three).
Website: four `<video>` textures in the director shader; world switch keeps the noise dissolve; camera/time/mood/weather stay real-time (zoom crop, grade, fog, rain overlay). Outcomes need two extra clips per world (step in, turn back), 4 s each.

## A07 · Creator vignettes (5)
"Night interior, seen from behind: an independent creator at a desk lit by a monitor, a window showing [city skyline] at blue hour, warm practical lamp, 35mm, quiet and focused." Cities: Lahore (domes and minarets), London (gabled roofs, a clock tower), Dubai (needle towers), Tokyo (dense towers, small neon signs), São Paulo (hills and dense mid-rise). People shown from behind only, no identifiable faces. 3:4 stills + 4 s subtle loops.

## A08 · Studio concept films (6)
Each 6 s, 16:9 + 9:16, labelled as concepts on the page:
1. Luxury car on a rain-wet night road, rim-lit in gold, headlight bloom, no brand marks.
2. Glass fragrance bottle sinking through teal water with light shafts and rising bubbles.
3. Model in a long sculptural gown under an arch of violet light, slow turn, fabric trail.
4. Brutalist cantilevered house at dawn in fog, slow aerial orbit.
5. A gold sphere product floating above a plinth under one spotlight, dust in the beam.
6. Lone figure flying a kite on a hill at golden hour, long shadow.
Negative add: "real brand logos, licence plates, recognisable products".

## A10 · Wordmark reveal
Only after an approved logo exists. Particles/ember of every scene's palette gather into the logo; 5 s; alpha.
