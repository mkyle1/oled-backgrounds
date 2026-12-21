# Duck Tracks: OLED wallpaper for Wallpaper Engine

Invisible neon ducks walking across pure black, seen **only by their footprints** (no duck drawn). They roam the whole screen like the koi in `../rainbow-kois`, and come to peck food scattered by a click. Once per interval the roaming ducks break off, **write the time in footprints**, and go back to roaming.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json`. The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois` (see `../rainbow-kois/CLAUDE.md` for their rules).

## History (user decisions, keep unless asked)
- It started as a family: a mother in front and 5-10 ducklings in single file. The ducklings stepping in each other's prints looked bad. Spreading them sideways, and later "fresh prints cover old ones" (older prints under a new one faded within 0.3 s), were both rejected. The user chose **one duck at a time**. There are no ducklings and no single file.
- The clock: first written by extra ducks that walked in from the edges and walked off again. Rejected: "I dont want new ducks to do this, i want enough ducks walking around to do it, break formation and then do it again next time without spawning or despawning ducks." The **colon was also rejected** ("think of something better"). Now the hours are written in one colour and the minutes in another, with a wider gap between them. With the clock on there are always at least 4 roaming ducks (`CLOCK_DUCKS`); they keep apart, so it still reads as separate ducks.
- Then (Dec 21 2026): default 8 ducks, feet half as big, the **nearest** ducks are chosen ("i dont want one duck to have to walk too far"), a chosen duck **changes colour** to its part of the time, the hour and minute colours are a new pair from the whole wheel every time (never the same), and rounder digits ("especially the 0 looks very blocky").
- Feet: realistic webbed feet (thin toes, scooped web, claws) were rejected for **stylised, round cartoon feet**. The outline follows a reference photo of plush duck slippers: a rounded body that widens from the heel to the front, rounded shoulders, two small dips, and a broad, taller middle lobe. Rejected on the way: separate round toe balls on a stem (read as a paw), and fingers reaching back into the body (read as a glove).

## How it works
- **Duck** (`Duck`, `updateDuck`): a point with a heading. Every stride (`stepFeet`) puts the next foot down, left and right in turn, beside the path and toed in slightly (`Duck.step` → `addPrint`). Turning on the spot also counts as walking, and a standing duck shuffles now and then, so a stopped duck still leaves prints. Step length shrinks when slow and grows when hurrying.
- **Sizes**: `Lb()` = foot length = 1.3% of the shorter screen side × "Footprint size" (half the first version). Pace `vB()` = 5.2 foot lengths per second (the first version's pace over the screen, in quicker little steps) × "Walking speed".
- **Wandering**: a smooth turn rate (three sines), plus the roam goal (capped at ±0.5 rad/s), edge turning (from 0.09 × screen size in), and keeping apart from other ducks. The turn rate is set directly. An earlier version aimed at a point and let `moveDuck` turn toward it, which turned ~15× too sharply and made loops. It stops for 1-3 s every 18-40 s and looks around.
- **Food** (`dropFood`, click): 7-12 crumbs scattered ~0.5-3 foot lengths around the click, plus a fading ring. A duck notices crumbs within `senseR`, which grows over ~1.5 s from the drop. Once after one, it keeps looking within 1.3 × that. It goes for the nearest crumb, with a penalty for crumbs another duck is after (`claims`), pecks it (0.35-0.75 s; the crumb is pulled to the bill and shrinks) and picks the next, then walks on. Uneaten crumbs fade after 45 s.
  - When a crumb disappears, the eater's `peck` must be cleared. Crumb removal and the peck timer run separately, and a leftover peck once stopped a duck from ever looking for food again.
- **Even out screen use** (`ROAM`, `pickRoam`): as in the koi. Goals in outer cells lie 0.06 × screen size from the edge.
- **Colours**: the ducks' hues are spread round the wheel, each drifting ("Colour drift", 100% = 6°/s). Each print keeps the hue it was made with.

- **The time in footprints** (user request: "duck tracks display the time at a random part of the screen once in a user defined interval", default once a minute). Code: `writeTime`, `assign`, `clockDuck`, `updateClock`, `GLYPHS`.
  - No spawning or despawning. `buildDucks` makes max(4, "Ducks on screen") ducks (default 8, up to 16) while the clock is on.
  - Colours: per clock a random hour hue and a minute hue 100-260° away from it (`clock.hues`). A chosen duck blends its own hue into its clock hue over 0.5 s (`hc`, `mix`; full by the time it writes), and back over 3 s once it walks off.
  - Trigger: real time (`Date`), on the local boundary of "Write the time every" minutes (`scheduleClock`, +0.3 s). At load it writes after 4 s, unless the boundary is under 30 s away; it would otherwise show a minute that is about to change. If a time is still showing when the next is due, it waits until that one has gone. Uses `HH MM` (24 h, leading zero) or `H MM` ("24-hour clock" off).
  - Glyphs: control points in a 0.6 × 1 box (`GCP`), a third value 1 marking a sharp corner (top of 1, 4, 5, 7, base of 2, middle of 3). Between corners the stroke is a Catmull-Rom curve sampled every 0.03 (`smoothGlyph`); 0 is an ellipse, 9 is 6 turned round. Every digit is one stroke; 0 and 8 are closed loops. Gaps 0.3 between digits, 0.8 between hours and minutes (`GAP_HM`, in place of the colon). Digit height = "Clock size" × screen height, capped at 86% of the screen width for the whole text. Random spot, 0.07 × screen size from the edges.
  - Assignment: over all ducks, every pairing of ducks and digits is tried (pruned), least total **squared** walk wins, so the nearest ducks write and no one has far to go. A stroke starts at its end nearer the duck; a loop at its point nearest the duck.
  - Modes (`mode`): `come` → walks (dim, 0.45) to a lead-in point 1.5 foot lengths before the stroke start, then to the start. Pace is up to 2.2 × normal, slower when close. Food is dropped. `write` → follows a point ~0.9 foot lengths ahead on the dense stroke at 1.6 × pace with even steps a bit shorter than walking (`writeStep` 0.9 L; 0.55 L was too dense, user Dec 21 2026), full brightness, prints **held**. Turning counts 0.3 instead of 0.9 toward steps, so corners don't blot. `go` → 4 s walking away from the clock's centre with a push from the screen edges (without it ducks left the screen 1% of the time), then `roam` again.
  - Prints: held ones have fade start = `HELD` (`prints[o + 8]`) and the clock id (`[o + 9]`). When no clock duck is still coming or writing (or after 50 s), all of them get fade start = now + "Time stays readable for" (default 15 s), then fade over "Footprints fade over". Fading is computed in JS per print; the shader only does the landing flash.
  - Roaming ducks keep 0.1 × screen size clear of the clock's box while it shows.
  - Measured (1080p, 8 ducks): 10 clocks in a row released after 8-11 s each, all ducks roaming again afterwards, never off screen. Longest walk to a digit over 20 clocks: 0.17-0.75 screen heights, typically ~0.3. Whole cycle ~10 + 15 + 15 s, so once a minute fits. Live in Chrome (real time): `23 03` written at 23:03:02. 4K: 0.2 ms per frame at defaults, 0.8 ms with 16 ducks, size 250%, life 40 s.

## Rendering (WebGL2, `createGL`/`render`)
- Footprints: a ring buffer (`prints`, `MAXP` = 8192, 10 values each), uploaded each frame oldest first. One instanced quad each, MAX blending (faded prints reach true black). A print flashes briefly when it lands and fades as (1 − t/life)^1.5 over "Footprints fade over", t counted from its fade start.
- **Foot shape** (`PF`; foot space: x toward the toes, units of foot length):
  - The body is a rounded trapezoid (`sdTrap`, heel at x = −0.42, rounding 0.22). It reaches past the front.
  - The front is cut off by the toe edge `x = toeEdge(y)`: three circle caps (the shoulders at (0.1, ±0.23) r 0.16, the middle at (0.2, 0) r 0.2), whose maximum leaves V-dips where they meet.
  - Distance to that edge:
    - outside: the exact distance to the cap circles;
    - inside: the height difference divided by the local slope. The slope is measured over ±0.03 and capped at ±1.5; at full slope the steep cap sides near the dips made glowing streaks inside the foot.
  - Combined with a smooth max.
- Rejected ways of building it: unions of circles and capsules with a smooth min left faint glowing seams inside, wherever primitives overlapped only shallowly. The neon tube is wide (0.042 L), so any shallow inner edge shows.
- The look: a neon rim, a faint fill (0.2), a whitish core on the rim, and a two-part glow ("Neon glow").
- Food crumbs and click rings: a second tiny instanced program (`FV`/`FF`). Crumbs shimmer slightly, so nothing stands still.
- No canvas fallback; GPU context loss is handled by rebuilding on `webglcontextrestored`, as in `three-body`.
- GLSL: don't name variables `out` (reserved: the shader fails to compile and the screen stays black).

## Measured
- One duck, 1080p, 30 simulated minutes: never off screen; coverage of 8×4 areas, variation 0.26, least-visited area 0.54 of an even share (it's one duck).
- A click 250 px ahead of the duck: all crumbs eaten after 9.5-11 s.
- Earlier, with 4 families × 12 ducklings at 4K: 2.2 ms per frame; one duck is far below that (about 30 prints on screen).

## Rules
- Background exactly `#000`; nothing static (gear only while the mouse moves; FPS counter off in Wallpaper Engine).
- No duck drawn, only footprints (and food), unless the user asks.
- Every setting lives once in `DEFS` (between `/*DEFS*/` and `/*END*/`); run `node genproj.js` after changing it. Bump `STORE` (`ducktracks.settings.v2`) when the meaning of saved settings changes. Changing "Ducks on screen" or the clock toggle rebuilds the ducks (old prints fade normally).

## Testing
- URL parameters: `?seed=N`, `&warmup=S` (default 10), `&still=1`, `&fps=1`.
- `window.__dk`: `step(dt)`, `render()`, `S`, `applySetting(key)`, `ducks`, `foods`, `dropFood(x, y)` (device px), `buildDucks()`, `writeTime(h, m)` (writes that time now; returns false while one is showing), `clock`, `addPrint(x, y, angle, L, hue, side, brightness)`, `clearPrints()`, `prints()` (count), `W`, `H`. To look at the foot shape: empty `ducks`, `clearPrints()`, `addPrint` one large print at angle −π/2 (toes up), `step(0.5)`, `render()`.
