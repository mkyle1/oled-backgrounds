# Bioluminescent Tide (OLED)

A Wallpaper Engine audio visualizer: deep open water at night, seen from straight above. The whole screen is sea, pure black (#000), full of plankton that only lights up where the water is disturbed. Swells run across the screen and light the plankton along their steep crests. Everything can react to music.

**History.** The first version (brief in `PROMPT.md`) was a beach: waves breaking on a shore, swash and a tide. On 2026-12-22 the owner scrapped the shore concept for this open-water one. `PROMPT.md` therefore describes the old version, but its hard rules, checks and the likes/dislikes below still apply. The beat tracker, demo song, panel, bloom/tonemap and the test hooks were kept from it.

## What the owner asked for (2026-12-22)

- A full screen of deep water with bioluminescent plankton, and waves running over it that light the plankton up.
- Sometimes a wave crashes, but not as at a shore: only the very top foams when a crest peaks too high. This may be synced with the music. **Later the same day the owner had these crashes removed** ("the rare big waves that have the old water effects, they look bad"): the whitecap foam still looked like the beach version's foam lace. There are no crashes and no foam any more. A big drop sends bigger swells instead.
- **Mouse (2026-12-22, same request):** the cursor effect must match the new style, and be off by default. It used to stir vortices that lit foam lace. Now the cursor leaves a trail of small ripple rings (setting "Cursor leaves ripples", off by default), and a click sends one stronger ripple ring (on by default).
- The owner is working on an interface that will say exactly how to react to music. Until then, everything must be *able* to react to music; the exact mapping is provisional (see "The drive" below).

## What the owner likes and dislikes

From feedback on the other wallpapers:

- **Start small and slow.** First versions have tended to be too large and too fast. Real swell is unhurried, so keep it that way even at 170 BPM.
- **Effects must not bury the main event.** Foam, splashes and sparkle must never hide the next crest.
- **No "simple sprites".** Nothing may just scale up and fade out. Change has to come from real movement.
- **No confetti:** no clouds of small dots in random colours.
- **No electrons:** nothing small racing around.
- **Physically believable**, even when exaggerated.
- When in doubt, leave it out. No sparks, smoke or lens flares.

## How it works

The file has three pure-JS parts that Node can test, between markers: `/*DEFS*/` (the settings), `/*CORE*/` (`makeCore`: music analysis, the drive, the sea) and `/*DEMO*/` (the synthetic test song). The page part follows them: WebGL, panel, Wallpaper Engine hooks and the loop.

### The sea: Gerstner waves, closed form

Every wave is a Gerstner wave with deep-water dispersion, `ω = √(G·k)`, with G chosen so a crest 0.2 units long moves 0.065 units/s (unit = short side of the screen). The core computes every wave's parameters each step and passes them to the shaders as uniform arrays. The shaders sum them at any point (`sea()` in COMMON). That gives:

- the **steepness** `S = Σ k·a·cos φ`: the upward acceleration of the water in g, largest on steep crests;
- its **rise** `Σ k·a·ω·sin φ`, positive on the front of a crest;
- the surface **velocity** (orbital motion) and the **displacement**.

There are two kinds of wave:

- **Background swell:** 12 components from around the wind direction, each living 70–180 s and fading in and out, so the sea never repeats. The wind turns slowly over tens of minutes. Their height follows `drive.sea`. On their own they stay below the light threshold, except where they happen to add up (rough sea / loud music).
- **Wave groups (swells):** up to 8. Each is a patch of a few crests (Gaussian envelope, ~1.2 wavelengths along, 2.4–4 across) that rises for ~6 s, peaks at `tPeak` with a crest exactly at its centre, and fades while drifting on at the group speed. Crests run through the group at twice its speed, rising at its back and dying at its front, as in real deep water. Peaks go to places far from the last few (this spreads the light for burn-in).

### Light

Plankton flashes at the onset of stress. So the light comes where the steepness is above `S_GLOW` (0.2) **and still rising**: a sharp line on the front of each steep crest with a short fading trail behind it, which also shows the direction the wave runs. A swell's own steepness is capped at `S_MAX` (0.55). Crests never break (the foam was removed, see above).

- **Light field:** a ping-pong RGBA16F field, at most 540 rows. Only A is used: the brief glow on crests and ripple fronts (τ 0.35 s, plus a floor so it reaches exactly zero). R, G and B held the removed foam and its texture offset. The field is advected semi-Lagrangian by the orbital velocity, the cursor's wake vortices and a slow current.
- **Plankton:** GPU particles via transform feedback, about 28k at 1080p with Amount 50.
  - Each has a rest position (which drifts with the current and the stirring) and is drawn at rest position + wave displacement, so it rides the swell in small circles.
  - It flashes when a steep, rising crest or a ripple front passes (each with its own threshold), fades in 0.4 s, and is a little tired for a few seconds after.
  - Particles wrap around the edges. Dark ones are now and then moved elsewhere, so none pile up.
  - **Resting glow** (asked for 2026-12-22, setting "Resting glow", default 40%): every cell also glows faintly all the time, fading in and out on its own 8–30 s cycle. Each cell also swims slowly its own way and drifts with a gentle curl flow (even with the drift setting at 0), so no pixel stays lit. A cell is moved elsewhere only while it is dark, so it fades in at its new place. At the default it is a faint scatter of dim points; it had to be ~8× stronger than first tried to get past the black cut, because the points are under a pixel wide.
- **Picture:** crest glow with a fine grain that drifts slowly, plus the plankton points. After that: bloom, a hue-preserving tonemap, a black cut and dithering on lit pixels only. Pure black stays 0.

### The drive: the interface between music and sea

`core.drive` is the one place where music acts on the picture. Everything that may react to music reads it:

| Field | Range | Effect |
|---|---|---|
| `sea` | 0.3 calm … 1.5 rough | height of the background swell |
| `size` | 0.25 … 1.6 | size of the next swells (length and steepness) |
| `glow` | ×, around 1 | plankton brightness |
| `sparkle`, `sparkleN` | 0 … 1, counter | momentary glint of a few lit plankton (new random set per hit) |
| `hue` | 0 … 1 | position inside the palette's narrow hue range |
| `rest` | ×, around 1 | brightness of the resting glow (fixed at 1 for now) |

Events: `core.place(at, size, {fx, fy, dir, big})` sends a swell that peaks at time `at`. `env.splash(strength)` sends a music "droplet": a ring of 2–3 ripples spreading from a random spot. As on the swells, the ripples run out through their widening group at twice its speed, and plankton flashes only on the front of each ripple crest. They are thin, slightly uneven lines with no foam, gone in about 2.5 s. They used to be foam rings, which the owner found overdone (2026-12-22).

**Ripple rings** are one mechanism for three sources, each with its own size (`RING` in the page code; λ and group speed in units, decay τ, life):

| Source | λ | group speed | τ | life |
|---|---|---|---|---|
| music droplet | 0.022 | 0.035 | 1.4 s | 3.2 s |
| cursor trail (setting off by default) | 0.015 | 0.028 | 0.8 s | 2 s |
| click | 0.028 | 0.042 | 1.8 s | 4 s |

The cursor drops a ring at most every 0.12 s and 0.035 units of travel, stronger the faster it moves, plus an unlit vortex pair that drags the plankton a little. At most 24 rings at once.

- `autoDrive()` fills the drive from the current analysis (provisional): loudness → sea and glow, bass of the last bar → size, a big drop → a set of 2–3 bigger swells, hi-hats → sparkle, spectral centroid → hue.
- An external source sets `drive.external = true` and writes the fields itself. With `drive.autoSwells = false` it also sends the swells itself.
- **When the owner's interface arrives, replace `autoDrive()` (or write `drive` from outside). Nothing else needs to change.**

### Music analysis (kept from the beach version)

- **Tempo:** log spectral flux, a phase-histogram comb over 60–180 BPM with a prior around 128 BPM, lock/candidate logic and a 12 s flywheel. Details are in the code comments.
- **Grid mapping:** beats are mapped from audio time to simulation time with `aOff`.
- **Modes:** `beat`, `free` (audio without a beat) and `none` (no audio for 0.5 s).
- **Scheduler:** a swell starts `LEAD` = 7.8 s before its planned peak, from zero height. While locked, its peak is put on a beat every n beats, chosen so swells come 3–8 s apart. Later corrections shift `tPeak` by at most 0.1 s per second (0.25 while far out), so a crest never visibly jumps.
- **Big drop:** the next 2 or 3 swells (also those already on their way) grow by 25%. Without a beat, swells come every 5–9 s, and with no audio, small calm swells come every 7–12 s.

### Clocks, robustness

- The GPU time wraps every hour. Every drift rate that uses it fits a whole number of periods into 3600 s, so the wrap is seamless.
- Wave phases are kept in JS doubles and wrapped mod 2π. The wave log is capped.
- Lost WebGL context is rebuilt on restore. There is one animation loop with a frame cap. Steps are capped at 0.05 s, and GPU substeps at 1/20 s.

## Testing hooks

- `?seed=N`, `?still=1`, `?audio=demo`, `?audio=mic`, `?warmup=S`.
- Keys: **H** for the panel, **F** for stats, **1 to 9** for the skips: calm sea, swell building, crests peaking, crest passing, big set, rough sea (loud music), music droplets, cursor wake and click, two swells crossing.
- `window.__tide`: `step(dt)`, `render()`, `skipTo(i)`, `simAudio(on)`, `drive`, `swell(at, size, o)`, `sample(x, y)` (the shader's wave sum in JS), `tempo`, `phase`, `waves`, `core`, `gl`.
- The test scripts were kept in the session scratchpad, not the repo.

## What did not work

- **Beach version (scrapped by the owner, not for technical reasons).** Kept from it: the beat tracker, the scheduler idea (launch early, retime slowly), the light field with an advected foam texture, and its fixes:
  - unbind the framebuffer before the transform-feedback pass;
  - the drifting texture offset against repeated foam blotches;
  - wrap-safe drift rates.
- **Crest glow from steepness alone** made wide fuzzy bands. Gating it on the rising steepness (the front of the crest) gave crisp lines.
- **The first whitecaps** were one big smooth swirl of foam. They became finer and torn after limiting them to the rising front, using higher-frequency breakup noise and less turbulence.
- **Crashes only on drops:** in normal music no crest ever broke. A small base chance during music was added (plus bass accents).
- **Whitecaps (crashes)** were removed on the owner's wish on 2026-12-22: even after they were made finer, the foam lace still looked like the old beach water. If crashes come back, they need a look of their own in the crest-glow style, not foam lace.
- **Cursor vortices lighting foam** (kept from the beach version) did not match the open-sea look either; replaced by ripple rings.

## Measurements (2026-12-22, RTX 5080, headless Chrome with ANGLE D3D11)

**Beat sync** (Node, the real core fed the demo song at 30 Hz, 60 fps):
- Lock times: 120 BPM 5.2 s, after the drop 4.5 s, 80 BPM 6.6 s, 80 BPM without hi-hats 0.2 s (kept), 170 BPM 6.2 s. The tempo at the end of each part is within 0.1 BPM.
- Once locked, peaks are mostly within ±10 ms of the beat. The first 1–2 swells after a tempo change are up to ~275 ms off.
- After the crashes were removed (same day): beat errors unchanged, the big drop sent 2 bigger swells (sizes 1.01 and 1.32), 24 splashes, max core step 0.35 ms.
- The pause and 30/60/144 fps behaviour comes from the beat tracker and scheduler kept from the beach version, measured then (no burst; same timing at all frame rates).

(The burn-in, speed and jump measurements below were taken before the crashes and the foam were removed. The removal only takes light away; the ripple rings add a loop over at most 24 rings per pixel of the light field, and it only runs over rings that exist.)

**Burn-in** (2 h of the demo song looping, a sample every 2 s, 1920×1080 averaged to 480×270, linear light, brightest channel):

| Most-used 5×5 spot | Brightest pixel | Steepest 8-px step | Pixels switched off | Mean light |
|---|---|---|---|---|
| 0.30% | 0.34% | 0.21% | 93.7% | 0.11% |

Without the resting glow it was 0.28% / 0.30% / 0.19% / 96.4% off / 0.09%.

**Resting glow movement** (drift setting 0, no swells): in 20 s the drawn plankton points moved a median of 41 px; 99% moved more than 7 px. The few that move less sit where the flow cancels their own swimming, and they still fade in and out every 8–30 s.

**Speed at 3840×2160** (GPU from timer queries, 300 frames per state):

| State | GPU mean / p95 / max | CPU step + render |
|---|---|---|
| calm | 0.26 / 0.52 / 1.3 ms | 0.15 ms |
| steady beat | 0.26 / 0.48 / 1.4 ms | 0.04 ms |
| big set | 0.26 / 0.40 / 1.9 ms | 0.04 ms |

(with the resting glow; CPU from the run before it)

**Live checks** (all passed):
- WE audio listener: locked within 10 s; audio stopping leads to calm mode; when it returns the beat relocks with no burst.
- WE list values arriving as text.
- Pause and 5× resume give one loop.
- Lost context is restored.
- Panel, keys 1 to 9, cursor ripples (none with the setting off; with it on a sweep left 10 rings, all gone 3 s later), click ring.
- All settings at min and max: no NaN.

**Screens:** 1080×1920 and 3840×1080 look right.

**Jumps:** 640 s of the demo song at 960×540, 60 fps, every frame read back. The largest frame-to-frame change relative to the 60 frames around it was ×1.8, and only at almost no light. The largest absolute change (0.66/255) is ×1.1 its neighbours.

**Not tested:** real audio inside Wallpaper Engine, real music beyond the synthetic song, days of uptime.
