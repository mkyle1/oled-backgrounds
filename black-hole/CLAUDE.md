# Black Hole: OLED wallpaper for Wallpaper Engine

A huge black hole in the middle; planets, asteroids, comets and spacecraft orbit it in an endless stream, are slowly pulled in, torn apart and disappear.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json`. The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois` (see `../rainbow-kois/CLAUDE.md` for their rules).

## Scale (user feedback on the first version)
- The user likes the gravity lens and the background; keep them.
- The first version (hole 46% of the short side, 10 objects, objects 2.5x larger against the hole) was **too zoomed in, with far too large and too many objects**. Now: hole 24%, `OBJ_SCALE` 0.4, **1-3 objects at a time, never more** (slider maximum 3). Spacecraft are a little larger than scale so they stay recognisable.
- Spawning (`nextSpawn`, `Body.entry`): a new object every 38-80 s, at once when all others are close to the hole, starting where it drifts into view soonest. Measured over 2 simulated hours at 1080p: 3 on screen 49% of the time, 2 41%, 1 9%, none 0.4%.

## How the hole is shown without burn-in (the central design decision)
The user wants the hole fully black and asked for a way to show it with as little OLED wear as possible. So **the hole emits nothing and has no permanent ring, disc or glow**. It is visible only through moving things:
- **Gravity lens**: drifting stars are stretched into arcs around it; whatever passes behind it appears bent over the top, with a mirrored second image on the other side. Stars keep their surface brightness (as in nature), so lensing doesn't make the ring area brighter on average.
- **Glittering edge**: the stars' second images pile up just outside the shadow (softplus in `SVS`), always moving.
- **Rim glint**: a thin arc runs around the rim for ~6 s when something is swallowed, from where it fell in. Never permanent.
- **Slow drift** (`frame()`, setting "Slow drift of the hole"): centre and size move over minutes (periods 191-830 s), the orbital plane tilts and rolls (530-1490 s), the star drift changes course. The orbit direction is random per start (`mirror`), because the side coming toward the viewer is brighter.

Measured (3 simulated hours, sampled every 3 s at 960x540, linear light, 100% = constant full white):

| | drift 0% | drift 50% (default) |
|---|---|---|
| Average light of the whole screen | 0.04% | 0.04% |
| Most-used spot (5x5 px) | 1.12% | 0.47% |
| Steepest step in wear over 8 px | 0.48% | 0.18% |

About 97% of the pixels are off at any moment, and no ring or edge shows in the accumulated light. Repeat this after adding anything bright near the hole.

## Units and motion
- 1 = the shadow's radius, origin = the hole's centre, x right, y up, z away from the viewer. `V` turns the orbital ("disc") frame into the view; objects and dust live in the disc frame.
- **Objects** (`Body`): a Kepler ellipse whose size `a` shrinks steadily and rounds off (scripted, not integrated: predictable). Inside r ~ 2.5 they shed debris, then stretch toward the hole (`st`), heat up (`heat`), crumble (`dis`, `tear` in GLSL; planets from the limb inward) and fade (`fade`, redshift); gone at r = 1.01. A fall takes ~3 minutes; about one is swallowed per minute. New ones start off-screen.
- Spacecraft come from a shuffled bag and planet types never repeat back to back, so the stream stays varied.
- **Dust**: GPU transform feedback (`DUVS`, ring buffer of `P_MAX`), real gravity + drag. Sources: torn objects, comet tails, wisps, clicks.

## Rendering (WebGL2 only)
- Order: stars, dust behind, objects behind, glints, objects in front, dust in front.
- Point lens: theta = (b ± sqrt(b² + 4 E²)) / 2. E² for an object grows with its distance behind the hole (`LENS_K`), eased in from z = 0: a plain z made a visible jerk when something passed from in front to behind. Stars use `LENS_SKY`, smaller than physical so the ring fits on the screen.
- Objects: the vertex shader covers just the area of each lensed image (`OVS`); the fragment shader maps each pixel back through the lens and ray-traces the object there, so it's sharp at any size. `PLANET` = spheres (7 styles, optional ring); `SOLIDS` = ray-marched distance functions, 4 rays per pixel. Supersampling must stay a loop with one call: four inlined copies of the planet shader took 30 s to compile. A new object: add an entry to `SOLIDS` (must fit in radius 1) plus `CRAFT` and `CRAFT_R`.
- Measured at 4K on an RTX 5080: GPU 1.1 ms median, 3.8 ms at the 95th percentile, JS 0.1 ms; steady at 144 Hz.

## Rules
- Background exactly `#000`; nothing static (gear only while the mouse moves; FPS counter off in Wallpaper Engine).
- Nothing may jump in one frame: ease or fade every change.
- Every setting lives once in `DEFS` (between `/*DEFS*/` and `/*END*/`); run `node genproj.js` after changing it. Bump `STORE` (`blackhole.settings.vN`, currently v2) when the meaning of saved settings changes.

## Testing
- URL parameters: `?seed=N`, `&warmup=S` (default 6), `&still=1`, `&objects=N`, `&fps=1`.
- `window.__bh`: `step(dt)`, `advanceDust()`, `render()`, `S`, `applySetting(key)`, `objects`, `glints`, `hole`, `Body`, `wisp`, `setTime(t)`, `gl`. Dust only moves in `advanceDust()` (at most 0.1 s per call; `render()` calls it too).
