# Black Hole: OLED wallpaper for Wallpaper Engine

A huge black hole in the middle; neon planets orbit it in an endless stream, are slowly pulled in and disappear.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json`. The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois` (see `../rainbow-kois/CLAUDE.md` for their rules).

## Style: neon line art (user's decision)
- The first two versions had realistically shaded objects; the user found they **looked bad** and asked for a stylized neon / OLED-contrast look for everything, objects above all. Don't go back to realistic shading.
- **Keep exactly as they are** (user): the black hole, its drift and the lens distortion. Only the things around it changed style.
- **Planets are the only objects** (user's decision; earlier versions also had asteroids, comets and spacecraft). Don't add other kinds back.
- **Planets never change shape** (user): no tidal stretching, no bending by the lens, no mirrored second image, no breaking up into blocks. All of that "made them look like sprites". Near the hole they brighten (`heat`), shed sparks, get a little smaller and fade out (`fade`).
- Their look follows the user's reference image: a dark ball with two coloured crescents (blue, pink, violet: `PLANETS`) and a thin rim. Two lights stand slightly behind it (`K1` on the hole's side, `K2` opposite); the surface is cells (`flake`), each tilted its own way, so the light breaks into shards. About one in five has a ring: a band of dust and ice with grooves and a gap (`ring`), **lit by the same two lights** and shadowed by the planet (`lit`). Never draw it as glowing lines: the user noticed that it seemed to emit its own light while the planets looked illuminated. No two planets on screen share a main colour.
- **Orbit lines** (also from the reference): each object's current ellipse (`LVS`, same formula as `Body.place`), bright in front, faint behind, colour running around it, fading in over 8 s and out below a = 2.1. They shrink and turn with the object, so they don't rest anywhere.
- Keep the colours saturated: mixing toward white made them beige.
- Background: stars in neon tints with ~1% four-pointed sparkles, and **light trails** instead of dust clouds.

## Scale (user feedback on the first version)
- The user likes the gravity lens and the background; keep them.
- The first version (hole 46% of the short side, 10 objects, objects 2.5x larger against the hole) was **too zoomed in, with far too large and too many objects**. Now: hole 24%, `OBJ_SCALE` 0.4, **1-3 objects at a time, never more** (slider maximum 3).
- Spawning (`nextSpawn`, `Body.entry`): a new object every 38-80 s, at once when all others are close to the hole, starting where it drifts into view soonest. Measured over 2 simulated hours at 1080p: 3 on screen 49% of the time, 2 41%, 1 9%, none 0.4%.

## How the hole is shown without burn-in (the central design decision)
The user wants the hole fully black and asked for a way to show it with as little OLED wear as possible. So **the hole emits nothing and has no permanent ring, disc or glow**. It is visible only through moving things:
- **Gravity lens**: drifting stars are stretched into arcs around it; orbit lines, trails and sparks behind it appear bent over the top, with a mirrored second image on the other side. Planets follow their bent line but stay round. Stars keep their surface brightness (as in nature), so lensing doesn't make the ring area brighter on average.
- **Glittering edge**: the stars' second images pile up just outside the shadow (softplus in `SVS`), always moving.
- **Rim glint**: a thin arc runs around the rim for ~6 s when something is swallowed, from where it fell in. Never permanent.
- **Slow drift** (`frame()`, setting "Slow drift of the hole"): centre and size move over minutes (periods 191-830 s), the orbital plane tilts and rolls (530-1490 s), the star drift changes course. The orbit direction is random per start (`mirror`), because the side coming toward the viewer is brighter.

Measured (3 simulated hours, sampled every 3 s at 960x540, linear light, 100% = constant full white):

| drift 50% (default) | 30 light trails (default) | 150 light trails (maximum) |
|---|---|---|
| Average light of the whole screen | 0.14% | 0.26% |
| Most-used spot (5x5 px) | 0.67% | 1.60% |
| Steepest step in wear over 8 px | 0.23% | 0.46% |
| Pixels lit at any moment | 6% | 13% |

Switching the drift off made the steepest step ~2.5x higher (measured on an earlier version). No ring or edge shows in the accumulated light. Repeat this after adding anything bright near the hole.

## Units and motion
- 1 = the shadow's radius, origin = the hole's centre, x right, y up, z away from the viewer. `V` turns the orbital ("disc") frame into the view; objects and dust live in the disc frame.
- **Objects** (`Body`): a Kepler ellipse whose size `a` shrinks steadily and rounds off (scripted, not integrated: predictable). Inside r ~ 2.5 they shed sparks and brighten, inside 1.5 they fade; gone at r = 1.01. A fall takes ~3 minutes; about one is swallowed per minute. New ones start off-screen.
- **Planet rotation** (user asked for one that makes sense): about an axis fixed in space, leaning 3-28 degrees from the orbit's axis, always in the sense of the orbit, one turn in 19-36 s (setting "Planet rotation speed"). Axis and equator (`axis`, `eq1`, `eq2`) live in the disc frame, so it stays right when `mirror` flips the orbit direction. The ring lies on the equator; ringed planets get an axis that keeps the ring from being seen edge-on. The flakes' tilts turn with the planet (`* uM` in `surface`), so shards light up and go dark as they pass the lights.
- **Dust**: GPU transform feedback (`DUVS`, ring buffer of `P_MAX`), real gravity + drag. Sources: falling planets, clicks.
- **Light trails** (`bundle`, `TVS`): threads in bundles of 2-5 on spiral orbits with a closed-form solution (r^1.5 falls linearly with time), so nothing is simulated; each is a lensed ribbon of `TRAIL_SEG` segments, depth-split per pixel. The setting "Number of light trails" (`trailCount`) is the number really alive: `updateTrails` starts a new bundle when a whole one is missing and fades surplus trails out over 2 s. `TRAIL_MAX` (buffer size) must stay above the slider maximum, with room for trails that are fading out.

## Rendering (WebGL2 only)
- Order: stars, trails + orbit lines + dust behind, objects behind, glints, trails + orbit lines in front, objects in front, dust in front.
- Point lens: theta = (b ± sqrt(b² + 4 E²)) / 2. E² for an object grows with its distance behind the hole (`LENS_K`), eased in from z = 0 as z² / (z + 2): a plain z made objects jerk, and a shorter ease put a kink in the lines, where they pass from in front to behind. Objects, dust, trails and orbit lines must all use the same formula, or objects leave their lines. Stars use `LENS_SKY`, smaller than physical so the ring fits on the screen.
- Planets: one square each (`OVS`); `PLANET` ray-traces the crescent-lit sphere and its ring, so it is sharp at any size. The lens only moves the centre (`lx`, `ly` in `Body.prepare`), with the same formula as the orbit lines.
- Measured at 4K on an RTX 5080: GPU 1.2 ms median, 3.9 ms at the 95th percentile, JS 0.1 ms; steady at 144 Hz.

## Rules
- Background exactly `#000`; nothing static (gear only while the mouse moves; FPS counter off in Wallpaper Engine).
- Nothing may jump in one frame: ease or fade every change.
- Every setting lives once in `DEFS` (between `/*DEFS*/` and `/*END*/`); run `node genproj.js` after changing it. Bump `STORE` (`blackhole.settings.vN`, currently v3) when the meaning of saved settings changes.

## Testing
- URL parameters: `?seed=N`, `&warmup=S` (default 6), `&still=1`, `&objects=N`, `&fps=1`.
- `window.__bh`: `step(dt)`, `advanceDust()`, `render()`, `S`, `applySetting(key)`, `objects`, `glints`, `hole`, `Body`, `trails`, `bundle`, `setTime(t)`, `gl`. Dust only moves in `advanceDust()` (at most 0.1 s per call; `render()` calls it too).
