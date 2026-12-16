# Liquid Metal: OLED wallpaper for Wallpaper Engine

Weightless drops of liquid metal on pure black. Only thin neon reflections show them. Now and then two drops touch, snap together and wobble until they rest as one; now and then one divides.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, WebGL2, no dependencies) + `project.json`. The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois`, `black-hole` and `star-collision` (see their `CLAUDE.md` for the rules).

## What the user asked for
The full brief is `PROMPT.md`. In short:
- **The merge is the point of this wallpaper.** Everything else exists to make it look good, and nothing may cover it.
- Drops are mirrors in a dark room: the middle stays black, the edge and a few highlights draw the drop. Real metal under real light, not glowing jelly or a metaball demo.
- A merge goes: approach 10-30 s, sides bulge 1-2 s, contact under 0.5 s, flow 1-3 s, wobble 5-10 s, rest. Volume and momentum are kept, there is no pop, and nothing melts together at a distance. Size matters, and no two merges are alike.
- Splitting: sway, dumbbell, thread, snap, recoil, one or two beads that are swallowed later.
- About 7 drops, one event every 30-60 s, usually one at a time, calm in between.
- The cursor pushes and dents, a click sends out a pulse (can be switched off). Complete without a mouse.

No feedback on the finished wallpaper yet.

### Likes and dislikes (learned on the other wallpapers)
- **Start small and slow.** The first Star Collision was much too large and too fast.
- **Effects must not bury the main event.** Gas and sparks once covered the merging stars, a favourite. That is why this wallpaper exists.
- **No "simple sprites".** Nothing may just scale up and fade out; change comes from real movement.
- **No confetti:** no clouds of small dots in random colours.
- **No electrons:** nothing small racing round the bodies.
- **Physically believable**, even when exaggerated; heavy things move heavily.
- When in doubt, leave it out. No particles, sparks, smoke or lens flares.

### Hard rules
Background exactly `#000`; nothing static; no sudden change of the whole picture; runs for days; 16:9, 21:9, 32:9 and portrait; same speed at 30, 60 and 144 fps.

## How the metal works
The brief suggested spheres joined by a smooth union and allowed something better. This is a small **surface-tension simulation** on the CPU instead. Bridge, peanut, ripples, thread, recoil and beads are not scripted: they come out of it. Volume is kept by construction, and there is nothing that could melt at a distance.

A drop (`Drop`) has its shape in one of two forms:

1. **`Metal`**: round about one axis, cut into N = 160 slices of fixed volume. The forces are the gradient of the surface area; the sideways movement of the metal counts as inertia too, or the wobble would be too fast. Viscosity is solved implicitly. `balance()` makes a ball an exact rest state on the slices. `remesh` puts more slices where it is thin. Used from contact until no overhang is left, and for a whole split.
2. **`Ball`**: distance from the centre by angle, as a sum of 56 natural modes of a drop (Lamb). Each is a damped spring, solved exactly, so no time step is too long. Used for everything else: wobble, dents, rings of ripples. Big swings lose extra energy (`big` in `step`).

`ring()` turns Metal into Ball with the same shape and speed, as soon as the ends are blunt (`blunt`) and the outline is single-valued (`polar`). What the modes cannot express is kept in `rest` and fades. `melt()` goes the other way before a split or a merge.

On top, each drop has a slight symmetric stretch `Q` (breathing, knocks), one `dent` (cursor, click), a spin and the `glow` in the gap before contact. `hold` takes Q and the dent away before a merge or split, so the shapes fit exactly.

**Contact** is found from the real outlines. Only then is one `Metal` made from both drops; in that frame the bridge is thin.

**Splitting**: an outer force pulls the drop apart until the waist is a thread. It grows until the drop gets longer at the wanted rate, because a fixed pull was either too weak or tore. Surface tension does the rest. `breaks()` looks for the pinch in every substep.

## The director (`direct`)
One event (`ev`) at a time, planned ahead.
- `choosePair`: mixes equal, middle and small partners, prefers near pairs, and scores the sizes that would result against the wanted spread (`ladder`, `misfit`). Without that score all sizes converge within an hour.
- `planMerge`: place, time, closing speed and sideways speed (some graze and spin). It keeps away from the last meeting places (burn-in). `move` steers with the smallest push that arrives on time. If the cursor drives them apart, it tries again.
- `planSplit`: picks a direction that has room.
- Other drops slip past each other and keep clear of a running event.
- `grow` corrects the total volume over about half an hour, against rounding errors over weeks.

## Drawing
- One square per drop, far drops first. The shader gets the outlines as a float texture and reads them with a cubic B-spline: linear reading showed every sample as a step in the reflections.
- `MFS`: Newton's method along the ray. After a hit it goes back to the exact surface; where a ray only grazes, the closest point gives the smooth edge. Then reflection, Fresnel, one bounce (neighbours, and the drop itself while it has hollows).
- `room`: up to 6 invisible lights, long tubes with a hot core and soft panels. They sit in **two groups** (`AZ`), so each drop also has dark sides. They wander and turn slowly. `w` is how much of the room one pixel sees; it keeps thin reflections clean.
- Bloom, tone mapping and dithering as in `star-collision`; dithering never lifts black.
- **Colours** lie on a hue scale from 180 to 392 (cyan over blue, violet and magenta to orange). Palettes change along that scale, so never through green.

## Settings
One `DEFS` list drives the panel (key H) and Wallpaper Engine. Defaults live there. After changing it, the build runs `genproj.js` again.
- New here: type `combo` (a choice list). Wallpaper Engine sends its value as text, hence `Number()`.
- Stored in the browser under `liquidmetal.settings.v1`.

## For development
- Skip buttons and keys 1-9 (`SKIPS`, `skipTo`): calm, approach, just before contact, contact, peanut, wobble, small drop swallowed, split starting, thread snaps. A new set of drops is made and the time before the moment is really simulated.
- URL: `?seed=N`, `?still=1` (no loop), `?warmup=S`, `?fps=1`.
- `window.__lm`: `step(dt)`, `render()`, `skipTo(i)`, `S`, `drops`, `ev`, `volume()` and more. `__lm.bad` counts shapes the simulation had to repair; it must stay 0.
- Build and preview image: `node build-wallpaper.js liquid-metal` from the repo root.

## What did not work
- **Slices only**: fail at flattened ends, where one slice is wide and very thin. Hence the second form.
- **Switching to modes too early**: equal pairs swung much too far. Hence `blunt` and the extra damping.
- **Lights all around the drops**: looked like soap bubbles. Two groups and brighter tube cores made it metal.
- **Speckled reflections at the neck**: noise from slice to slice. Damping at slice scale and smoothing in `row` fixed it.
- **Speckle in a hollow side** (about 1.3 s after contact): Newton's method overshot into the metal, and any point inside counted as a hit. Now it returns to the surface. Rays that graze a rim also need bigger steps afterwards, or they run out of steps before the surface behind it.
- **Dashed edge line**: its colour followed the reflected ray, which flips at the edge. Now it follows the normal.
- **Reflections of far drops**: looked like small holes in the metal, so they fade with distance.
- **Thread check once per frame**: the thread could collapse within one frame. Now every substep.
- **Beads shot away** by the recoil: they get extra drag (`cut`).
- **Maximum settings**: everything ended as one giant drop. Splitting now needs less room, and merges stop when too few drops are left.

## Measurements
Headless Chrome, RTX 5080. Entries marked * were repeated after the last change (the ray fix above, which is drawing only).

| Check | Result |
|---|---|
| Wobble period (long-round) against theory | 2.217-2.233, theory 2.221 |
| Volume as drawn, relative to the start | merge 0.99995-1.0004, swallow 0.9998-1.0000, split 0.99998-1.0038 |
| 8 simulated hours, 8 seeds | 0 repaired shapes; in the first 6 hours 5-9 drops, 50-53 merges and 26 splits per hour |
| Time between events | median 45-48 s, range 31-91 s (first 6 hours) |
| Jumps*, 2 x 12 min, every frame against its neighbours | at most 1.29 times the change of the frames around it, at the moment of contact; switching between the two forms never shows |
| Burn-in*, 2 x 2 hours | most-used spot 1.69% and 1.81% of constant full brightness (aim: at most 3.7%) |
| Switched-off pixels* | 93.5% on average, at least 92.4% (1080p) |
| GPU time at 3840x2160 with forced finish* | median 0.5 ms, highest 1.4 ms; maximum settings 1.0 and 2.0 ms |
| CPU time per frame* | median up to 0.4 ms (split); peaks up to 8 ms in the short test, and a single worst step of 25-35 ms in hours of simulation |

- **30 and 60 fps** give identical events. **144 fps** runs at the same pace, but the events drift apart from the 60 fps run (first merge 27.33 instead of 26.88 s), because the step length differs.
- **Extreme settings***, 1 simulated hour each: 0 repaired shapes. At maximum (14 drops at 200%) the screen is crowded and some drops drift partly off it. At minimum (2 drops) there are 1-5 drops, as one has to divide before the next merge.
- **Not tested**: inside Wallpaper Engine itself, a real run of several days, a real 144 Hz screen.
