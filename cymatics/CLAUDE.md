# Cymatics: OLED audio-visualizer wallpaper for Wallpaper Engine

Glowing sand on an invisible vibrating plate. The music makes the plate vibrate; the sand is shaken off wherever the plate moves and gathers on the lines that stay still (the nodal lines): a Chladni figure. A held chord draws a figure, a new chord sends the sand streaming across the black into the next one, the beat shakes it, a big drop throws it.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, WebGL2, no libraries) + `project.json` (made by `genproj.js`, with `supportsaudioprocessing: true`). The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois`, `black-hole`, `star-collision` and `liquid-metal` (see their `CLAUDE.md` for the rules).

## What was asked for
The full brief is `PROMPT.md`. In short:
- **The migration is the point.** The sand flowing from one figure into the next is the show; a finished figure is only the pause between two migrations.
- Only the sand is seen: no plate, no rim, no speaker. Many fine grains in one palette colour (or two close ones); piles glow brighter with a hue-preserving roll-off. **Moving sand glows, resting sand dims** to about 25-35%.
- Plate shape = a few analytic standing-wave modes, no grid. Grains are kicked where the plate moves and drift down the gradient of A². Grain count constant, no spawning.
- Music: the 1-3 strongest pitches (not the sum of all bands) choose the modes, low band = low mode, crossfaded, with hysteresis; beats jolt the plate, stand-out sounds tap it; silence relaxes it into a slow room hum, never frozen.
- Burn-in solved by design and measured; under 2 ms GPU at 4K by default, under 0.3 ms CPU.

### Likes and dislikes (learned on the other wallpapers)
- **Start small and slow.** First versions have tended to be too large and too fast.
- **Effects must not bury the main event.** Here the event is the figure forming. Beats must not shake the figure away all the time; on a busy track it must still be readable most of the time.
- **No "simple sprites".** Nothing may just scale up and fade out; change comes from real movement.
- **No confetti:** no clouds of small dots in random colours. The sand is one material in one palette.
- **No electrons:** nothing small racing around.
- **Physically believable**, even when exaggerated.
- When in doubt, leave it out. No sparks, smoke or lens flares.

### Hard rules
Background exactly `#000` (dithering never lifts black); nothing static; no sudden change of the whole picture (no flash, cut or fade); one self-contained file; runs for days (no memory growth, clocks wrapped); recovers from a lost WebGL context and a pause; 16:9, 21:9, 32:9 and portrait; same speed at 30, 60 and 144 fps.

## How it works
### The sand (GPU, transform feedback)
- Each grain is position + velocity (`vec4`) and a glow value (`float`) in two ping-pong buffer pairs (`grains`, `UPVS`). Positions are in **plate coordinates** (-1..1): the plate turns and wanders on the screen and carries the sand with it, so turning never makes the sand migrate.
- Per substep (`UPVS`): `v -= drift · 2A·∇A · h` (slides down A²), `v += noise · sqrt(h · (jit² + kick²·A²))` (shaken where the plate moves, a little everywhere), impulses, the cursor, a soft rim, friction `exp(-8h)`, speed cap. The noise is a Box-Muller pair from a hash of the grain index and a step counter (`uStep`, uint, wraps), so nothing random is uploaded.
- Physics in plate units: friction 8/s, drift 0.25, kick 0.8, jitter 0.06. With these, a grain sits in a Gaussian of width `jit / (2·g·sqrt(fric·drift))` around a nodal line (g = slope of A): ~3 px at 4K for low modes, ~1 px for lace. The always-on jitter keeps every resting line shimmering.
- Substeps of at most 1/100 s (2 at 60 fps, 4 at 30, 1 at 144). The noise scales with √h and friction is exact, so the statistics don't depend on the frame rate (measured below).
- **Glow** = the recent speed: rises in 0.06 s, falls over 1.6 s (`smoothstep(0.03, 0.25, |v|)`). Drawn brightness `mix(rest, 1, glow)`, rest = "Resting sand dims to" (30%).
- Impulses (`uImp`, up to 4 per frame): whole-plate jolt (each grain hops in its own direction, fixed per jolt so a spread-out jolt adds up) or a radial tap/flick. A big drop is spread over 6 parts in 0.1 s (`later`), so it is a heavy hop and not a flash.
- The plate's edge is a soft spring at 0.96 (square or round), a hard limit just outside. The free edge of the modes moves, so sand leaves it by itself.

### The plate's shape (analytic, in the shader)
- **Square** (`square`): `cos ψ · cos(nπX) cos(mπY) + sin ψ · cos(mπX) cos(nπY)`, X, Y = 0..1 across the plate, with analytic gradient. ψ = ±45° gives the classic ± figures. 135 modes (2 ≤ m ≤ 16, n < m), ordered by n² + m² (`SQ`).
- **Round** (`round1`): `J_n(k r) cos(nφ + φ0)` with k a zero of J_n' (free rim), J_n by a 24-point quadrature of its integral, gradient by finite differences. 60 modes up to k = 20 (`RD`), normalised by J_n's maximum (`0.6748 n^-1/3`).
- Up to 8 voices are summed **coherently** (A = Σ aᵢ uᵢ): the zero set of a sum is always crisp lines, and as the amplitudes crossfade the nodal lines morph continuously; the sand follows. The old lines dissolve first where the new mode moves hardest. (A sum of squares was considered and rejected: its minima are blobs unless one mode dominates.)
- The mix is normalised (Σa² = 1); `drive` sets how hard the plate moves. Square ↔ round crossfades over 3 s; the sand migrates.
- Band → mode: `modeOf(b) = list[round((b/63)^1.1 · (len-1))]`. Low bands give m ≈ 3, the demo chords (bands 8-19) m ≈ 5-7, the lace chord (31-39) m ≈ 11-12.

### Music (`makeMusic`, between `/*MUSIC*/` and `/*ENDMUSIC*/`, also run by the Node tests)
- **Pitches**: per band a slow-attack level `ls` (0.25 s up, 0.3 s down), so held tones count and drum hits hardly. A peak must stand out against the spectrum's long-term shape (its band ÷ the 20-s mean of the 11 bands around it > 1.35, which keeps bass from always winning without a held note wearing itself out) **and** against its current neighbours (> 1.4 × the bands 2-4 away; noise has no pitch). The 4 best peaks feed an evidence level per band (0.9 s). The 1-3 bands with most evidence are the voices (`act`).
- **Hysteresis**: a newcomer must beat the weakest voice by 30% (+0.1) for 0.3 s; a band right next to a voice is the same pitch. The voices of one chord change may change within 0.9 s of each other (one migration); after that the figure rests at least 1.8 s ("How quickly figures change" scales this and the 0.6 s crossfade).
- **Drive**: `react × clamp(0.5 + 0.5 · loudness/20-s loudness, 0.55, 1.4)`, at least 0.3; eased (0.4 s up, 1.5 s down) every frame, because audio comes only ~30 times a second.
- **Onsets**: the koi's detector, unchanged (`ONSET`, `env`, `floor`, score = level − floor, bass × 0.6, + 0.3 × second range). An onset with a bass rise (`kick` > 0.7) is a **beat**: jolt strength `clamp((kick − 0.5)/1.8, 0.08, 1) / (1 + 0.06 × beats in the last ~4 s)`, at most one per 0.15 s; on a busy track each jolt is smaller. Any other onset is a **tap** when the koi's score passes `need` = 1 + 1.2 × (1 − taps/100), no kick at the same moment and the rise is concentrated in 6 bands (≥ 50%, so a snare doesn't count but a piano note does). The tap throws a ring of sand from a random point.
- **Big drop**: the bass (bands 0-2) comes back above 0.5 and 4× its 6-s average after that average had fallen below 35% of its 60-s average (a breakdown). Then a jolt of 1.7.
- **Silence** (no audio for 0.5 s, or all levels ~0, which Wallpaper Engine sends when nothing plays): voices fade out, one low mode (bands 4-13) hums at drive 0.55 × "Movement in silence", changing every 35-50 s; after a minute 0.42 and every 60-80 s. With music but no pitch yet, the hum stays.
- **A figure held too long** (`vary`, from 20 s to 35 s without a change): ψ and φ0 creep (0.025 and 0.02 rad/s), the plate's proportions sway by ±5.5% (`uAsp`, 97-s period) and it turns 2.5 times as fast.
- Colour follows the spectral centroid (eased over 5 s): dark music pulls the palette towards violet (266), bright music towards cyan or orange plus up to 22% white.

### Drawing
- Points, additive into RGBA16F (`PVS`/`PFS`): a soft Gaussian (σ = 0.62 px × grain size at 4K, at least 0.55 px; energy kept when clamped) drawn out along its velocity (motion blur, ≤ 30 px at 4K, energy spread along the streak). Two close hues per palette, chosen per grain by a hash; ±35% brightness per grain.
- The sand fades out softly and roundly over the outer 40% of the plate (`edge`), so neither the square nor the circle of the plate is ever seen.
- Bloom (quarter size from 1300 lines, `LIFT`), hue-preserving tone mapping and dithering as in `star-collision`: dithering only where a pixel is lit; very faint light is cut to true black.
- Colours along the liquid-metal hue scale (180 → 392, never through green); palettes change every 4-6 min.

### Burn-in
Resting sand dims to 30%; the plate turns once in 10 min (direction reverses smoothly every 4-9 min); its centre pans every 2-3 min to the farthest of 12 random spots (`nextSpot`, 75-s pan) within the screen, plus a slow sine drift; held figures creep (above); every grain jitters.

## Settings
One `DEFS` list drives the panel (key H) and Wallpaper Engine. Stored in the browser under `cymatics.settings.v1`. `combo` lists arrive from Wallpaper Engine as text, hence `Number()`. Amount of sand is in thousands of grains at 4K; the count scales with the short side squared (the plate's area), so a 1080p screen gets a quarter.

## For development
- Skip buttons and keys 1-8 (`SKIPS`, `PLAN`, `skipTo`): silence, held chord, chord change (mid-migration), beat, big drop, piano taps, high lace, long silence. The sand is scattered afresh and the seconds before the moment are simulated with the test track (the big drop from 70 s of the track, because a drop is only recognised when the bass was there before). Afterwards the track runs 12 s more (silence: 20 s), then the normal source returns.
- URL: `?seed=N`, `?still=1`, `?warmup=S` (default 8), `?fps=1`, `?grains=N` (exact count), `?audio=demo` (150-s synthetic track in simulated time: silence, held chord, chord changes, beat, piano over silence, breakdown, big drop at 112 s, high lace), `?audio=mic` (getUserMedia → AnalyserNode → 64 log bands 30 Hz-16 kHz; test only).
- `window.__cy`: `step(dt)`, `render()`, `skipTo(i)`, `S`, `applySetting`, `music` (audio state), `voices`, `M`, `audio(frame)`, `setScript(kind, secs)` (`'demo'`, `'hold'`, `'silence'`, null), `demoT`, `plate`, `read()` / `readGlow()` (grain state from the GPU), `count`, `gl`.
- Contact sheets: draw the WebGL canvas into a 2D canvas right after `render()` in the same task (the drawing buffer is not preserved).

## What did not work
- **First brightness** was a third of the final one; blue palettes looked almost black.
- **A square fade** at 0.8 of the plate left the plate's square visible as diamond-shaped figures. The fade is now round (max of max-norm and 0.86 × radius) from 0.58 to 0.98.
- **Peaks on the fast level**: a steady drum beat redrew the figure 54 times a minute (the snare's broadband noise had random local peaks). Fixed by the slow-attack level and the "stands out from its neighbours" test: 2 per minute.
- **No minimum hold**: a piano melody flipped the figure every 0.6 s, never readable. Now ≥ 1.8 s between migrations.
- **Dropping faded voices separately**: a chord change went old → one voice → new (three figures in 2.6 s). Now faded voices are replaced, and changes within 0.9 s count as one migration.
- **Taps from the koi's rule alone** fired on every snare that coincided with a kick. Now no tap with a kick, and the rise must be concentrated.
- **Big drop by overall loudness** (quiet for a while, then loud): never fired, because the 20-s loudness followed the breakdown down. Now by the bass coming back.
- **Beat jolt 0.26** moved grains 6 px at 1080p: not visible. Now 0.55 with a gentler busy-track damping.
- **Big drop in one frame**: 0.55% of the pixels changed by more than 64 levels at once. Spread over 0.1 s: 0.18%.

## Measurements
Headless Chrome (ANGLE / D3D11) on an RTX 5080, default settings unless stated.

| Check | Result |
|---|---|
| GPU + CPU per frame at 3840x2160, 300k grains, forced finish (1-px readback) | median 0.7 ms at idle, held chord, migration, drop and lace alike; 95th percentile 1.5-1.6 ms. With 1000 grains: 0.5 ms, i.e. bloom, tone mapping and readback overhead; the sand itself costs ~0.2 ms |
| Grains that fit in 4 ms | 1 M: 1.4 ms, 2 M: 2.4-2.6, 3 M: 3.5-3.8 (round plate mid-migration 4.6), 3.5 M: 3.9-4.4. Slider top: 3000 thousand |
| Round plate | 0.6-0.8 ms at 300k |
| CPU per frame (all JS incl. audio analysis), 4K | mean 0.038-0.046 ms, single worst 0.3-0.4 ms; audio analysis alone 2-14 µs (Node) |
| Idle vs loud vs drop | the same cost: nothing depends on how much sand moves |
| 30 / 60 / 144 fps | same chord change: the migration starts at the same moment and settles at the same rate (mean glow 0.29 / 0.23 / 0.26 at its peak, from different random kicks) |
| Jumps, 10 min of `?audio=demo` at 60 fps, every frame against the one before | median change 0.10/255 per pixel, 99th percentile 0.87, largest 1.9. Largest frame 3.7 times the median of the 2 s around it, at the big drop (112 s); the average level moves 0.63/255 there, and at most 0.18% of the pixels change by more than 64 levels. Next largest (99.9th percentile) 2.95 times |
| Burn-in, 2 h demo looping (every 2 s, 480x270 map from 1920x1080, linear light, brightest channel) | most-used 5x5 spot **1.73%** (aim ≤ 3.7%), centre 1.38%, average 0.24%, steepest step over 8 px 0.85%, switched-off pixels **95.3%** |
| Burn-in, 2 h one chord held (worst case) | most-used spot **0.61%**, centre 0.40%, average 0.09%, switched off 98.1%. The held figure rests (30%) and creeps; the same two voices for the whole time |
| Burn-in, 2 h silence | most-used spot 1.54%, centre 0.88%, average 0.15%, switched off 95.9% |
| Wear map | one soft patch over the screen's middle, no rings, no square, no hot centre |
| Screen shapes 21:9, 32:9, portrait, 4:3 | sand always fully on screen, also while the plate wanders (30 simulated min) |
| Extreme settings (all minimum, all maximum, round) | no invalid numbers, no grain outside the plate |
| Lost WebGL context | wallpaper waits, after the restore the sand starts again scattered and forms a figure; no errors |
| Pause | time stops; five `setPaused(false)` give one loop |
| Wallpaper Engine listener (stub feeding 30 frames/s) | figure within 0.3 s of audio; stops → hum after 0.5 s; all-zero frames → hum; audio back → figure |

Music, real `makeMusic` over synthetic tracks in Node (simulated time, default settings; "migrations" merges voice changes less than 1 s apart):

| Track | Migrations | Figure held | Beat jolts | Taps |
|---|---|---|---|---|
| Held chord, 60 s | 0 after it formed | 60 s | 0 | 0 |
| Chord change every 6 s, 60 s | 10 | median 6.0 s, shortest 2.2 | 0 | 5 (on chord onsets) |
| Chord change every 2 s, 40 s | 17 | median 2.2 s | 0 | 9 |
| Steady kick/snare/hat, no chords, 30 s | 1 | 22 s | 1.9/s | 0 |
| Beat + chords (demo 46-76 s) | 3 | median 7.8 s | 1.9/s | 0 |
| Piano over silence (demo 76-96 s) | 6 | median 2.6 s | 0 | 16 of 16 notes |
| Dense loud mix, 40 s | 9 | median 4.0 s | 0.3/s (weak: median strength 0.12) | 0 |
| Beat, piano, breakdown, drop (demo 50-140 s) | 16 | median 4.6 s | 1.2/s | drop recognised at 112 s |
| Whole demo loop, 150 s | 24 (9.6/min) | median 6.0 s, longest 19 s | 0.8/s | 24 |

**Not tested**: real music inside Wallpaper Engine (only a stub listener and synthetic tracks; WE's real band spacing and levels may need the thresholds tuned), `?audio=mic` (no microphone in headless Chrome), a real multi-day run, a real 144 Hz screen, and how it looks on an actual OLED.
