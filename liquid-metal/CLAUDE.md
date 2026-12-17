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

Feedback after the first version:
- **The edges of the screen must be a hard border that the drops really bounce off.** Before, they were only pushed back softly and could drift out.
- **Merging "very rarely works"; mostly the drops just overlapped.** They moved at different depths, and only one planned pair at a time could merge; all others slid past each other (9-37 overlaps per hour next to about 50 merges). Now **any two drops that touch become one**.
- **A click on a drop must split it into 2 to 5 smaller drops.**

Feedback after the second version:
- **With more than two pieces, they must fly apart in several directions**, not only along a line.
- **Touching drops must always start to merge at once.** Before, drops that still wobbled, divided or had just merged bounced off each other, which looked inconsistent.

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
- The others keep a little apart (`shy` in `move`): more so when there are too few drops, less when there are too many. With that, drops meeting by chance do not use up the population.
- Far too many or too few drops (`odd`): the next event comes sooner.
- `fit`: all drops together cover at most a fifth of the screen. "Size of the drops" has no effect beyond that, because crowded drops would all end as one giant.
- `grow` corrects the total volume over about half an hour, against rounding errors over weeks.

## Meeting, bouncing, bursting
- **One plane.** All drops move at the same depth, so what looks like touching is touching.
- `meet`: as soon as two drops are about to touch, planned or not, they form a pair. They turn their axes to each other (`aim`; the long-round wobble moves into `Q`), bulge, and draw each other in over the last bit. `settle` and `smoothe` fade fine ripples, dents and flat sides in exactly the time left, so both are ready at the first touch, however much they wobbled. Then `touch` joins them.
- **Two drops never bounce off each other**, with one exception: pieces of the same drop that parted less than 1.3 s ago (`near`, `kin`), or every split would undo itself.
- A body still made of slices (fresh peanut, thread, star) cannot join yet. A drop coming near slows down over the last bit (`late` in `bounce`), so that it arrives once the other is ready. If they touch all the same, they stick together, the body becomes a `Ball` as early as possible (`want`, `ring(..., now)`), and they join. A planned split that is touched early is cancelled.
- `bounce`: the hard limits. A ball is pressed flat (`press`, a second dent) so that its outline stops exactly at the edge, and springs back; its drift direction turns round with it. `outer` allows for the perspective at the sides.
- Only the body counts at the edge, not a thin thread: a thread once pushed a heavy drop out on the other side.
- `burst` (click on a drop) picks 2 to 5 pieces of different sizes. Limited by size, by room, and to about 22 drops on the screen. A drop that is too restless waits a moment until it is round enough (`wish`, at most 2.5 s, `sound`). Clicking beside the drops only sends the pulse.
  - **Two pieces**: pulled apart along a line (`tearing`, `tear`).
  - **Three to five**: `Star`. Every arm is a `Metal` of its own from the common centre, of which only the outer half counts. A smooth union (`seam`) joins the arms in the middle; its width follows the thinnest neck and is zero by the time the necks are thin. So `release` can hand every arm over as a drop of its own without any visible change. The volume of the united body is measured on a grid in every step and corrected. In the shader this is kind 2, with the arms in extra rows (`ARMS`) of the textures.
  - A body that is still made of slices when clicked always parts in two.
- After many clicks the number of drops returns to normal within about ten minutes.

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

- **Different depths** for the drops: nice in a still, but overlapping drops that ignore each other looked broken.
- **Burst without keeping account of the necks**: the same neck was stretched twice and crumbled into up to 15 beads. Each snap now takes its neck off the list, and finished pieces have thicker, stickier threads that pull back.
- **Bursting along a line into 3 to 5 pieces**: worked, but looked like a string of pearls. Now only for two pieces.
- **Releasing the star's arms at the last moment**: the neck collapsed within one frame and left many beads. Now they are released earlier, with shorter arms and stickier threads (`sticky`).
- **Changing a drop with a flat end into slices**: invalid numbers. Hence `sound`.

## Measurements
Headless Chrome, RTX 5080, after the third round of feedback. Lines marked (v1) are from the first version; the code behind them has hardly changed.

| Check | Result |
|---|---|
| Wobble period (long-round) against theory (v1) | 2.217-2.233, theory 2.221 |
| Volume as drawn, relative to the start (v1) | merge 0.99995-1.0004, swallow 0.9998-1.0000, split 0.99998-1.0038 |
| 3 simulated hours, 3 seeds | 80-81 merges and 40-41 splits per hour (v1: about 50 and 26), usually 6-8 drops, 0 repaired shapes |
| Time between events | median 34-38 s, longest 56-61 s |
| Two drops overlapping without merging | 0 cases (v1: up to 37 per hour) |
| Touching but not joining at once | 0 cases in 2 hours without a mouse. With a click every 8 s: about 3 per half hour, tiny drops on a body still being torn; they stick and join after 0.4-1.8 s |
| Drops beyond the edge of the screen | 0.0% of the time (v1: up to 6.2%) |
| Clicks (209, 4 seeds) | always at least two pieces, 2 to 5 as planned; now and then a piece is a small bead; about 0.8 s, at most 3.3 s; 0 repaired shapes. 3 clicks on restless drops had no effect. Very small drops do not split |
| Jumps, 2 x 12 min, every frame against its neighbours | at most 1.5 times the change of the frames around it, at the moment of contact (the bridge snapping across) |
| Burn-in, 2 x 2 hours | most-used spot 1.53% and 1.31% of constant full brightness (aim: at most 3.7%) |
| Switched-off pixels | 92-94% (two 1080p samples) |
| GPU time at 3840x2160 with forced finish | median 0.6 ms (0.8 ms at maximum settings), highest 2.2 ms |
| CPU time per frame | median up to 0.4 ms (split), single worst step of 10-35 ms per hour |

- **30 and 60 fps** gave identical events, **144 fps** the same pace but other events (v1), because the step length differs.
- **Many drops at high speed** (12 at 200%): usually 7-9 on the screen, because they meet more often than they can divide. At maximum settings 2-8 large ones, some of them briefly partly off the screen while dividing.
- **Not tested**: inside Wallpaper Engine itself, a real run of several days, a real 144 Hz screen.
