# Task: build the "Liquid Metal" wallpaper

Create a new OLED wallpaper for Wallpaper Engine in this folder (`liquid-metal/`): weightless drops of liquid metal float through pure black. They are mirrors in a dark room, so you see almost nothing of them except thin neon reflections sliding along their edges. Now and then two drops touch, snap together and wobble until they come to rest as one.

**The merge is the point of this wallpaper.** Everything else exists to make it look good, and nothing may cover it.

Numbers below are starting values, not requirements, unless they are under "Hard rules" or "Done when". Tune them by looking at the result.

## Read first

1. `../README.md`: how wallpapers are structured, built and installed.
2. `../star-collision/CLAUDE.md` and `../star-collision/index.html`: the closest relative. Two ray-marched bodies that stretch towards each other and melt into one.
3. `../black-hole/CLAUDE.md` and `../rainbow-kois/CLAUDE.md`: the shared rules for settings, panel, frame cap and Wallpaper Engine hooks.

Worth reusing from `star-collision/index.html`:

| What | Where |
|---|---|
| Smooth union of two bodies, stretched towards each other | `UFS` (`ball`, `sd`), driven by `suns()` |
| Bloom, hue-preserving tone mapping, dithering that keeps black at `#000` | `DOWNFS`, `UPFS`, `ENDFS` |
| 3D noise made once on the GPU | `N3FS` |
| Neon colours | `HUES`, `neon()`, `hueDist()` |
| One settings list for panel and Wallpaper Engine | `DEFS`, `buildPanel`, `genproj.js` |
| Wallpaper Engine listener, frame cap, pause, context loss | `wallpaperPropertyListener` and the main loop |
| Buttons and keys that jump to a moment | `SKIPS`, `skipTo` |
| Moving the scene around against burn-in | `nextSpot`, `movePan`, `frame` |

Copy what you need into this folder's own `index.html`. Do not change the other wallpapers.

## The look

- **Background:** pure black. No stars, floor, horizon or fog. Empty black is part of the look.
- **Drops:** smooth, polished liquid metal, like mercury in zero gravity. The middle of a drop reflects the dark room and stays black, so a drop is drawn by its edge and its highlights.
- **Light:** the "room" holds a few invisible neon lights, such as long strips and soft panels in two to four colours. You never see them directly, only their reflections, bent by the curve of the drops. They move very slowly, so the reflections keep sliding over the metal.
- **Reflections:** strongest at the edge (Fresnel), thin and crisp, with a little bloom. Where two drops are close, each should show a hint of the other. That makes the moment before contact more exciting.
- **Colour:** neon (cyan, blue, violet, magenta, orange) on black. One palette at a time, drifting slowly. Avoid the whole rainbow at once, and green next to red.
- **Sizes:** clearly different, from pea to plum: one or two large drops, a few medium and some small ones. The largest is about a quarter of the screen height. Keep plenty of black between them.

It should look like real metal under real light, not like glowing jelly or a 90s metaball demo.

## The merge

It should be readable from across the room. Roughly:

1. **Approach (10-30 s).** Two drops drift towards each other. You can see it coming.
2. **Tension (1-2 s).** Just before contact the facing sides bulge a little towards each other, and the gap becomes a thin bright line.
3. **Contact (well under 0.5 s).** A thin bridge snaps across. It widens quickly at first, then more slowly. This is the one fast moment in the wallpaper.
4. **Flow (1-3 s).** The bridge becomes a waist, then a peanut, then an egg. A ripple runs from the contact point over both bodies and meets at the far ends, and the reflections race along with it.
5. **Wobble (5-10 s).** The new drop overshoots: long one way, then the other, fading out. Large drops wobble slowly and heavily, small ones quickly.
6. **Rest.** A calm, slightly breathing drop drifts on.

Rules for it:

- **Volume is kept.** Two equal drops become one that is about 1.26 times as wide, not twice. Momentum is kept too.
- **No pop.** There must be no visible frame where two objects are swapped for one. Shape, speed and reflections stay continuous.
- **No melting at a distance.** The smooth union must be off until the drops really touch, then grow. A constant blend radius gives the cheap metaball look, where everything near everything else swells.
- **Size matters.** A small drop landing on a large one gets swallowed and leaves a dent and ring ripples. Two equals make the full peanut.
- **Every merge differs** in angle, speed and size ratio. Some drops graze each other and spin as they join.

## Splitting

Merging alone would end with one drop, so drops must also divide. Make it as beautiful as the merge, but calmer: a large drop starts to sway, stretches into a dumbbell, the waist thins to a thread, the thread snaps, both ends recoil and wobble, and one or two tiny beads are left where the thread was. Those beads are later swallowed by a larger drop.

Aim for a steady population (about 7 drops) and one merge or split every 30-60 s. Usually only one happens at a time, with calm in between. Never let it become busy.

## Movement

- Weightless, slow and heavy. Drops drift, turn and breathe, and never sit still.
- Plan encounters in advance (who meets whom, when and where) and steer the drops there gently with small forces, so it looks like chance. Do not let drops collide unplanned while another merge is running: let them slip past each other.
- Depth is welcome: drops may be a little nearer or farther. Merges must still happen in full view, never hidden behind another drop.

## Mouse

- The cursor pushes nearby drops away softly, like a finger moving through water, and dents the side facing it.
- A click sends a pulse outward: drops wobble, and a large one near the click may split. Give it a setting to switch it off.
- Everything must also look complete without any mouse input.

## How to build it

You are free to choose the method. A sensible starting point:

- **Shape:** each drop is a ray-marched sphere with a few deformation modes (stretch along an axis, pear shape, a travelling ripple). Each mode is a damped spring on the CPU, whose frequency depends on the drop's size.
- **Merging pair:** two bodies joined by a smooth union whose radius starts at zero on contact and grows. When the shape is nearly one ellipsoid, hand over to a single drop whose modes are set to match it exactly. Check the hand-over frame by frame.
- **Volume:** a smooth union adds volume. Measure it or correct for it, so the pair does not swell and then shrink.
- **Shading:** compute the normal from the distance field, reflect the view ray and look it up in a procedural room (black plus neon strips). Add one extra step to see neighbouring drops.
- **Speed:** march only inside the boxes around the drops. Thin reflections need full resolution and clean anti-aliasing at 4K, so do not simply lower the resolution.

If this cannot produce a convincing merge, use something better, such as a real surface-tension simulation. Judge by the result.

## Settings

Panel (key H) and Wallpaper Engine properties from one `DEFS` list, as in the other wallpapers. At least:

- **Drops:** number, size, size variety, speed, time between merges, wobble strength, how long they wobble.
- **Light:** brightness of the reflections, thickness of the edge, number of lights, speed of the lights, palette, colour drift, glow.
- **Mouse:** strength of the push, click pulse on or off.
- **Display:** slow drift of the scene (burn-in protection), overall brightness, frame rate limit and the Wallpaper Engine options the others have.

Labels in plain English, with the effect named, not the technique.

**Skip buttons from the first version on**, at the top of the panel, also on keys 1-9: calm, approach, just before contact, contact, peanut, wobble, small drop swallowed, split starting, thread snaps. A skip must simulate the moments before it, so the picture looks as it would in a normal run.

## Hard rules

- Background exactly `#000`. Dithering must not lift black pixels.
- Nothing static: no highlight, drop or label rests on the same pixels.
- No sudden change of the whole picture: no flashes, cuts or fades to a new scene.
- One self-contained `index.html`: WebGL2, no libraries, no network.
- It must run for days: no memory growth, no drift in the numbers, clean recovery after a lost WebGL context and after a pause.
- Works at 16:9, 21:9, 32:9 and portrait, and at 30, 60 and 144 fps with the same speed.

## What the owner likes and dislikes

Learned from feedback on the other wallpapers, above all Star Collision:

- **Start small and slow.** The first version there was much too large and too fast.
- **Effects must not bury the main event.** The merging stars were a favourite, until gas and sparks covered them. That is why this wallpaper exists.
- **No "simple sprites".** Nothing may just scale up and fade out. Change has to come from real movement.
- **No confetti:** no clouds of small dots in random colours.
- **No electrons:** nothing small racing round the bodies.
- **Things must be physically believable**, even when exaggerated: trails behind a body, heavy things moving heavily.

When in doubt, leave it out. Do not add particles, sparks, smoke or lens flares.

## Check your work

Do not rely on reading the code. Look at it:

- Give the page `?seed=N`, `?still=1` (no animation loop) and a debug handle `window.__...` with `step(dt)`, `render()`, `skipTo(i)`, as in Star Collision.
- Drive it in headless Chrome or Edge (see how `../build-wallpaper.js` does it), take screenshots and view them. Keep test scripts and screenshots out of the repo.
- **Merge:** take frames every 0.1 s through several merges with different seeds and size ratios, put them on one sheet and look for pops, swelling, flat or jagged reflections.
- **Jumps:** compare every frame with the one before over at least 10 minutes. No frame may stand out.
- **Volume:** print the total volume through a merge and a split. It should stay within a few percent.
- **Burn-in:** average the brightness of every pixel over 2 simulated hours. Star Collision's most-used spot reaches 3.7% of constant full brightness; aim for that or less. Also note the share of switched-off pixels, which should be above 85%.
- **Speed:** measure the time per frame at 3840x2160 with a forced GPU finish. Aim for 4 ms or less on an RTX 5080.
- Try the extreme ends of the settings, all screen shapes, a lost context, the panel, the keys and the Wallpaper Engine listener.

## Deliver

- `index.html`, `genproj.js` and `project.json` (title "Liquid Metal (OLED)").
- `CLAUDE.md`: what was asked for, how it works, why it was done that way, what did not work, and the measurements. Include the likes and dislikes above.
- A row in the table in `../README.md`.
- A successful `node build-wallpaper.js liquid-metal`, run from the repo root. Look at the preview image too.

Do not commit, and do not install into Wallpaper Engine (`--install`), unless asked.

## Done when

- Someone who has never seen it understands at a glance: two drops of metal just became one.
- A merge can be watched from start to end with nothing in front of it and no visible trick.
- Between merges it is calm and dark enough to sit behind desktop icons all day.
- All checks above were run, and the final message states their results honestly, including what was not tested.
