# Bioluminescent Tide (OLED)

A Wallpaper Engine audio visualizer: a dark beach at night, seen from straight above. The sea is at the top, the sand at the bottom, and both are pure black (#000). The light comes from plankton, and only where the water is disturbed: along a breaking crest, in the foam it leaves, at the leading edge of the swash, in points stranded on the wet sand, and around the cursor. Waves break on the beat of the music.

The original brief is in `PROMPT.md`. Read it before changing behaviour.

## What was asked for (short)

- **Waves break on the beat.** The wallpaper predicts the beat and launches each wave early enough that its crest breaks on it. A wave breaks every 2, 4, 8 or 16 beats, chosen so they come 3 to 8 s apart. The size follows the bass of the previous bar. A big drop sends a set of 2 or 3 big waves.
- **Other music cues.** Hi-hats make the foam sparkle. A sound that stands out sends a single splash ring. The hue may follow the spectral centroid, but only within a narrow palette.
- **Without a beat:** irregular waves every 6 to 10 s, sized by loudness. **Without audio (0.5 s):** small, dim, calm waves, never a still picture.
- **The surf itself.** The crest lights up along its length and its ends break later. Foam tears into patches and fades in 2 to 4 s. The swash is a thin sheet with a glowing edge. Stranded points fade in 2 to 6 s. The shoreline is never drawn. Coves and points change slowly, and a tide cycle of 20 to 40 min moves the surf zone.
- **Mouse.** The cursor stirs the water (nothing happens on sand). A click splashes (this is a setting).
- **Hard rules.** Pure black; dithering must not lift black; the light reaches exactly zero; nothing static; no flashes or cuts. One self-contained WebGL2 `index.html` with no libraries. It must run for days and handle 16:9, 21:9, 32:9 and portrait screens.
- **Limits.** Burn-in: the most-used 5×5 spot at most 3.7% over 2 h, with more than 85% of pixels switched off. Speed: under 2 ms GPU at 3840×2160 on an RTX 5080, under 0.3 ms CPU per frame, and the same behaviour at 30, 60 and 144 fps.

## What the owner likes and dislikes

From feedback on the other wallpapers:

- **Start small and slow.** First versions have tended to be too large and too fast. Real surf is unhurried, so keep it that way even at 170 BPM.
- **Effects must not bury the main event.** Foam, splashes and sparkle must never hide the next crest breaking.
- **No "simple sprites".** Nothing may just scale up and fade out. Change has to come from real movement.
- **No confetti:** no clouds of small dots in random colours.
- **No electrons:** nothing small racing around.
- **Physically believable**, even when exaggerated: waves slow in shallow water, wrap around points and break from one end.
- When in doubt, leave it out. No sparks, smoke or lens flares.

## How it works

The file has three pure-JS parts that Node can test, between markers: `/*DEFS*/` (the settings), `/*CORE*/` (`makeCore`: music analysis, wave scheduling, the wave and swash maths) and `/*DEMO*/` (the synthetic test song). The page part follows them: WebGL, panel, Wallpaper Engine hooks and the loop.

### Waves: closed form, not a fluid simulation

The screen is cut into 256 columns, spanning x from −0.1W to 1.1W. Each column has a beach profile that slopes up to the shoreline `ys[i]`. Crests move by the shallow-water law, speed = 2·A·√(depth) with depth = d + H0. With that law √(depth) changes linearly with time, so every column has a closed form:

- `r = √(d0 + H0) + A·(tRef − t)`, crest y = `ys − (r² − H0)·unit`.
- A column breaks where the depth falls below k·(wave height), at `d_b(size)`. "Time since break" is `α = (√(d_b+H0) − r)/A`.

Refraction comes free: where the shore sticks out the water is shallower, so the crest slows and wraps around the point. The crest also bends into the coves. The middle breaks first and the ends later, as asked. A wave's whole future is known when it launches, so it can be timed exactly. To land the break on the beat, the scheduler solves for `tRef`. Later corrections shift `tRef` by at most 10% of the speed (25% while the break is more than 4 s away), so nothing visibly jumps. Wave size follows the music until 1.2 s before the break.

When a column reaches the shore it kicks the **swash**: per column, run-up `R ∝ size`, with beach cusps (a sine pattern along x), gravity, backwash damping and lateral smoothing. Each frame the core packs everything into a 256×9 float texture: per column the shoreline, swash and backwash, and per wave the crest y, α, strength and speed.

### Music (`onAudio`, 128 values at ~30 Hz)

- **Levels:** smoothed bass (bar and long-term), loudness, hi-hats (with onsets), spectral centroid and drop detection (only while locked to a beat).
- **Tempo:** log spectral flux in bands 0 to 11 goes into a ring buffer. Every 0.25 s a phase-histogram comb runs over 60 to 180 BPM (0.5 BPM steps, 48 phase bins). The score is weighted by a log-Gaussian prior around 128 BPM and refined with a parabola. The phase is a circular mean, with half an audio frame of latency compensation.
- **Lock:** it locks after 4 agreeing estimates (confidence > 0.45). Tempo and phase only adapt when all four quarters of the window have beats in them. A tempo change needs 16 agreeing estimates, or 8 if the new tempo is not a ×2 or ×½ harmonic. A 12 s flywheel keeps the grid through short gaps.
- **Grid mapping:** the beat grid lives in audio time and is mapped to simulation time with `aOff`. A gap of more than 1 s (pause, track change) restarts the analysis without a burst of waves.
- **Modes:** `beat` (locked and sync on), `free` (audio, no beat) and `none` (no audio for 0.5 s).
- **Splashes:** at most one every 1.5 s. Onsets on the beat grid are ignored while locked, so the beat itself never makes splashes.

### Light: one field, decaying to exactly zero

- **Light field:** a ping-pong RGBA16F field at up to 540 rows. R holds the light. G and B hold how far that water has moved since it was lit, so the foam texture moves and tears with the water instead of sliding over it. Each frame it is advected semi-Lagrangian by the water velocity (waves, bore, swash, backwash, cursor vortices, splash rings, some curl turbulence). It then decays exponentially (τ from "How long foam glows"), and a floor `max(L·e^(−dt/τ) − floor·dt, 0)` takes it to exactly zero. Light is injected where the lip tips over (strongest), in the bore's foam, a little under a steep swell, and at the swash edge.
- **Foam:** the light field times two layers of noise sampled at the advected position. Fresh foam is dense. As it fades it tears into a lace of streaks and then into shrinking patches (`keep` mask), then into nothing. Newly lit water starts at a texture offset that drifts slowly, so each wave has its own foam pattern. Without it the same blotches came back at the same place and showed up in the burn-in average.
- **Plankton:** GPU particles via transform feedback, about 28k at 1080p with Amount 50. They are moved by the same velocity and glow from the light field. A few glint as a swell lifts them. When the backwash leaves them on the sand, 38% become stranded points, brighter where the swash was stronger, fading with "How long stranded light lasts". Dark particles are quietly moved elsewhere, so they never pile up.
- **Picture:** foam, then the crisp crest front (the lip, then the roller of the bore, with a ragged edge), then the swash edge and the thin sheet behind it. After that: bloom, a tonemap that keeps the hue (from star-collision), a black cut (`max(c − 0.009, 0)`) and dithering on lit pixels only. Pure black stays 0.
- **Colour:** palettes (cyan-blue, blue-violet, aqua-green, red tide) map to a hue range. The centroid moves the hue within the range, eased over 2.5 s.

### Clocks, robustness

- The GPU time uniform wraps every hour. Every drift rate that uses it is chosen to fit a whole number of periods into 3600 s (noise tiles at period 1), so the wrap is seamless. The core clock is a JS double, the tide phase wraps at 1 and the wave log is capped.
- Lost WebGL context: `preventDefault`, then rebuild on restore. There is one animation loop (`start()` does nothing while a frame is requested), and a frame cap that draws on every k-th refresh. Steps are capped at 0.05 s, and GPU substeps at 1/20 s.
- Audio arrives at 30 Hz and frames at 60 to 144: everything audio-driven is eased.

## Testing hooks

- `?seed=N`, `?still=1` (no loop, for scripts), `?audio=demo` (the synthetic song), `?audio=mic`, `?warmup=S`.
- Keys: **H** for the panel, **F** for stats, **1 to 9** for the skips: calm surf, wave approaching, crest breaking, foam rolling in, swash at its highest, backwash with stranded light, big set, high tide, low tide. Each skip simulates the seconds before the moment.
- `window.__tide`: `step(dt)`, `render()`, `skipTo(i)`, `simAudio(on)` (demo song on the simulation clock), `tempo`, `phase`, `waves`, `core`, `music`, `S`, `gl` (`read(w,h)`, `particleState()`).
- The test scripts (Node beat test, headless Chrome screenshots, burn-in, speed, jumps, live checks) were kept in the session scratchpad, not the repo, as the brief asks.

## What did not work (and what was done instead)

- **Planned break sliding forward:** in beat mode no wave ever launched, because the planned break moved ahead every frame. Now `plannedNext()` is computed without the launch lead, and a wave launches once it can still make that break.
- **Drop detection in ambient music** fired at random. Drops now count only while locked to a beat.
- **80 → 170 BPM treated as a harmonic** (ratio 0.47 is close to ½). Now the harmonic tolerances are tight, and 16 agreeing estimates override them.
- **Stale lock** in piano-over-silence, and tempo drift at the start of a breakdown. Fixed with a flux threshold, beat strength in the confidence, a window-coverage requirement and a shorter flywheel (20 → 12 s).
- **Too many splashes:** 491 in two passes of the demo, now about 25 per pass. Fixed with a higher threshold, 1.5 s spacing and ignoring onsets on the grid.
- **Particles never updated:** `drawArrays` with transform feedback gave INVALID_OPERATION, because the light texture was still attached to the bound framebuffer while being sampled. The framebuffer is now unbound before the particle pass, and the buffers are interleaved with feedback bound only during the update.
- **GLSL `patch`** is a reserved word.
- **Looks that were dropped:**
  - Foam as plain noise looked like camouflage blobs: replaced by lace plus a patch mask.
  - The shore was too straight: higher-frequency coves.
  - The surf zone was too thin: larger break depth.
  - The swash was too faint: more run-up and a ragged, thicker edge with cusps.
  - Stranded points were invisible: now set when the water leaves them, scaled by the swash energy.
  - An analytic "glint along the swell" in the scene shader made soft rectangular blocks in open water. It was removed (the particles glint instead).
  - Fixed foam texture coordinates made the same blotches every wave: replaced by the drifting offset.

## Measurements (2026-12-21, RTX 5080, headless Chrome with ANGLE D3D11)

**Beat sync** (Node, real `onAudio` fed the demo song at 30 Hz, 2 passes, 60 fps). Error = crest break − true beat.

| Part | Lock time | Tempo at end (true) | Break error |
|---|---|---|---|
| 120 BPM | 5.2 s | 119.96 (120) | median 6 ms, all ≤15 ms |
| big drop, 120 BPM | 4.5 s after the breakdown | 119.97 | first 2 waves 76 / −147 ms, then ≤7 ms; 2–3 big waves |
| 80 BPM | 6.6 s | 79.93 (80) | first wave after the change −248 ms, then ≤14 ms |
| 80 BPM, no hi-hats | 0.2 s (kept) | 79.97 | first two −247 / −86 ms, then ≤13 ms |
| 170 BPM | 6.2 s | 170.09 (170) | first −123 / 51 ms, then ≤9 ms |

- In the **breakdown** the lock and grid hold (errors 3–34 ms), and the wave rate halves (4 s, then 8 s).
- **Piano over silence:** the 12 s flywheel keeps the old grid (a wave every 5.6 s), then free mode.
- **Ambient (no beat):** free mode, intervals 6.9–9.8 s. **No audio:** calm mode.
- **Frame rate:** at 30, 60 and 144 fps the break times agree to within a few ms.
- **Pauses** (6 s, 1.5 s, 40 s without audio): no burst. The shortest interval was 2.9 s, as in the steady state.
- Waves right after a tempo change land up to ~250 ms off: the scheduler only knows the new tempo once it has locked. From the 2nd or 3rd wave on they are within ~15 ms.

**Burn-in:** 2 h of the demo song looping, a sample every 2 s, rendered at 1920×1080 and averaged to 480×270, linear light, brightest channel.

| Most-used 5×5 spot | Brightest pixel | Steepest 8-px step | Pixels switched off | Mean light |
|---|---|---|---|---|
| 1.30% | 1.40% | 0.68% | 93.5% | 0.17% |

The averaged image is a smooth horizontal band over the surf zone. Before the drifting foam offset it was blotchy (spot 1.96%, step 1.58%). Earlier, brighter versions: 3.22% spot, 82.7% off.

**Speed at 3840×2160** (GPU from timer queries, 300 frames per state):

| State | GPU mean / p95 / max | CPU step + render |
|---|---|---|
| calm | 0.24 / 0.35 / 2.9 ms | 0.08 ms |
| steady beat | 0.24 / 0.26 / 1.7 ms | 0.10 ms |
| big set | 0.24 / 0.24 / 2.7 ms | 0.09 ms |

Frames synced with a 1-pixel `readPixels` take 0.6–0.7 ms in total (an upper bound). The rare GPU maxima are single frames.

**Jumps:** 640 s of the demo song at 960×540, 60 fps, every frame read back. The largest frame-to-frame change relative to the 60 frames around it was ×2.8, and only at almost no light (mean change 0.01/255). The largest absolute change (1.3/255, at the big-drop break) is ×1.1 its neighbours. The largest mean-brightness change in one frame was 0.31/255.

**Live checks in headless Chrome** (all passed):
- WE audio listener: tempo 120.0 locked within 10 s. When the audio stopped, mode went to `none` within 1.5 s and the tempo was dropped after 3 s. When the audio came back mid-song, it was free mode first and then relocked at 8 s, with waves 3.9–4.0 s apart and no burst.
- WE properties: list values arriving as text become numbers. The fps counter hides in WE.
- `setPaused(true)` stops the clock, and 5× `setPaused(false)` still gives one loop.
- Lost context: restored and drawing again.
- Panel (H), keys 1 to 9, cursor vortices only over water (0 over sand), click ring.
- Every setting at its minimum and at its maximum: no NaN, 17 saturated pixels at max.
- Screens: 2560×1080, 3840×1080, 1080×1920 and 3840×2160 look right.

**Not tested:** real audio inside Wallpaper Engine (only a stand-in for `wallpaperRegisterAudioListener` fed with the demo song), real music beyond the synthetic song, and days of uptime (only the clock wrap logic was reasoned through, plus a 2 h simulated run).
