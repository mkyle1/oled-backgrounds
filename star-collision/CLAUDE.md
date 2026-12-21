# Star Collision: OLED wallpaper for Wallpaper Engine

Two neon stars circle each other, collide violently, become one star inside a nebula; a new star comes in fast, is caught, and it starts again.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json`. The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois` and `black-hole` (see their `CLAUDE.md` for the rules).

## What the user asked for
- Two stars orbiting and colliding; neon-coloured and bright, with a light sun-like surface texture ("as a test": setting "Surface texture").
- The collision must be **really violent**: gravitational waves, stardust, nebulas.
- How it goes on was left to us: either a new star disturbs the merged one, or two new stars appear. Chosen: **the merged star survives and a new one comes in fast**, because then there is never a reset, and the colours move on every round.
- Reference: `references/NeutronStarCollision.m4v` (NASA), first 26 s: gas spiralling off both stars, melting together (12-13.5 s), jets with glowing heads and the arms flung out as rings (14-16 s), violet shells and a billowing blue cloud (16-20 s), filament nebula (20-26 s).

Feedback after the first version:
- **Much smaller, much slower**: a collision about every 15 minutes ("Time between collisions"), whole scene at 40% ("Size of the whole scene").
- **Buttons to skip to a moment** for development (`SKIPS`, `skipTo`).
- The glowing **lines** of the first gravitational waves were not liked: they must look like a **lens**, or be left out.
- The merger and the **first seconds of the explosion are great: keep them**. But the growing cloud and the change into the nebula looked "like simple sprites". Reason: one fixed noise pattern was only scaled up and faded into another. Now it is a real 3D flow (see "Explosion").

Feedback after the second version:
- Do not fill the longer time with slower stars: after the first close pass they **settle on a much wider orbit**, and then speed up far more. **Close to contact they spin really fast.**
- **Gravitational waves only very close to contact**; earlier the effect was too much.
- Stardust after the explosion looked like **confetti**: it must look like a nebula.
- The nebula must not just grow and fade out: the new star **sucks it in, slowly from the very start** (together with the particles, while the nebula still grows), and harder the bigger the star gets.
- Gas must leave a circling star at its **back** (against its motion), not at 90 degrees to the orbit.
- Rotation at contact even faster, and that last whirl longer. Holding the stars at one distance for a while (tried: fused, and just touching) was **not liked**: they must come together in one natural movement.
- **No sparks racing round the stars**: they looked like electrons around an atom, not like stars.
- Stars half as large as before (old 50% = new 100%), **explosion unchanged**: it looked too small for the stars. The explosion does not depend on the star size. The gas jets have a minimum width (`rg` in `advance`), or the arms of small, fast stars fall apart into dashes.
- Trails must **follow the way the star really took**; drifting outward with time is fine. No jagged edges in them.
- The stars must **swallow the particles of a click**, at any time.
- The nebula looked **pixelated** (a fine grid of dots in thin gas), and the explosion was still **too small next to the stars**: now 150% by default ("Size of the explosion", `boomSize`).

## The story (`story`, `phase`)
- **spiral**: the new star (`newcomer`) starts off-screen at the left or right on a long ellipse (`E0` = 0.92) and swings closely round the old one (`P_IN`). The orbit then widens and gets rounder with the angle travelled (`pNow`, `ecc`) and settles at `wide()`, as wide as the screen allows: about 3 units, one turn in 45 s. It stays there until the **approach** (`shrink`): over the last `APPROACH` = 90 s the distance falls as time left to the power `CHIRP`. `whirl` gives the turning speed: Kepler's law, exaggerated up to 6.5 times when the stars are close, at most `SPIN_MAX` = 48 rad/s (7.6 turns per second; 0.14 rad/s on the settled orbit). `share` = how much the old star reacts: 0 until the new one is near, then 1, so it is torn out of its place. Scripted, not integrated: the collision comes on time.
- **merge** (`MERGE_T` = 4.75 s): begins at `TOUCH` = 1.42 star radii (both added), just before the surfaces meet (at about 1.39, because the stars bulge towards each other). From there the distance falls to 0 by the same law as in the approach (`CHIRP`), only slower: never a stop, ever faster towards the end. Meanwhile they whirl at full speed and, from 30% of the time on, melt into one (`mergeX`, smooth union in `UFS`), turning white-hot. They shed less gas meanwhile, or it piles up into a flat, milky disc.
- **after**: `bang` picks the colours; everything in the explosion depends only on its age `te` (`explosion`, `render`). The merged star appears inside the nebula and drifts off (`kick`). From 3 s after the bang the star pulls the nebula in (`fallU`, `swallowed`); it grows by what it has swallowed (`starGrow`), and its size sets the pull on the particles. The nebula itself spreads for the first 42% of its time (`GROW`). At the end the star is alone when the next star comes after `restT` (`nebT` always ends before that).
- The first collision comes about three minutes after the start, later ones every `cycle` minutes (measured 898 s from bang to bang at 15 min). `restT` (22% of the cycle, at most 200 s) is the time the merged star is alone in its nebula.

## Colours
Stars have hues from `HUES`; partners differ by more than 62 degrees. **No greens**: next to red or orange they looked like Christmas. The explosion uses both stars' colours plus the hue from the list that is furthest from both (`c3`): cloud = cooler star, jets = warmer star, jet heads and shells = third colour. The merged star gets the hue in between.

## Rendering (WebGL2 with float targets, HDR)
Unlike `black-hole`, everything is drawn into an RGBA16F target, then bloom and tone mapping (`ENDFS`). Tone mapping keeps the hue (scales by the brightest channel); only the very brightest turns white. Output is dithered against bands, but black stays exactly `#000`. Order: background stars, orbital plane, stars, explosion, stardust, bloom, flash + shock wave distortion.
- **Gas** (`VELFS`, `DIVFS`, `JACFS`, `SUBFS`, `DYEFS`): a real 2D fluid simulation in the orbital plane (velocity 256², colour 1536²). Each star emits at its back while it circles and, when the two are close, on the side away from its partner (`behind`, also for the sparks); the arms, folds and swirls come from the flow. Emission is in fine strands (the `sin` in `DYEFS`), which the flow draws out into silk; without them the arms were flat, blurry bands. Colour is moved with Catmull-Rom lookups: bilinear ones blurred the strands away. The explosion adds an outward flow (`uBlast`), which flings the arms off the screen. The faster a star moves, the more gas it sheds (`rate` in `advance`), or its arm would become too thin to see; close to contact less again, or the middle turns white. While the stars circle far apart and during the first fly-by (`calm` in `advance`), the gas stays almost where the star left it: hardly any wind, no drag by the star, weak turbulence (`uStir`). Before, a constant wind nearly as fast as the star pushed the trail off the orbit at about 30 degrees. Gas is laid along the whole way since the last step (`uSrcS`), or fast stars leave dots. The strands lie side by side across the way (`srcU`), so they run along the trail. They must stay at least about 6 grid cells wide, weak in contrast and slow to wander, or they come out as steps, or the trail seems to break off. `PFS` looks the gas up four times per layer, spread over one pixel or one grid cell, whichever is larger: a single lookup gave jagged trails ("Nebula sharpness" has nothing to do with them, it is only for the explosion). Sparks are dropped anywhere on the way since the last frame (`shed`), otherwise they come in clumps. Very faint gas is cut to true black at the end of `PFS`.
- **Gravitational waves** (`WAVE`, `remember`, `fillHist`, used in `ENDFS`): at distance r we see how the stars stood r / `WAVE_C` seconds ago, from a history of the orbit. They draw nothing themselves; they shift the finished picture, as a lens would (red, green and blue a little differently). The shift is limited by the steepness of the wave, so the picture never folds over. They start only when the stars are about four star widths apart (the `smooth` in `remember`), 3 to 4 s before contact. Very short waves are left out, and the waves are weak after the bang: otherwise they cut the jets into slices.
- **Stars** (`UFS`): ray-marched spheres, textured with the 3D noise, each with its own corona (adding up; one shared corona had a visible seam between the stars).
- **Explosion**: a real 3D fluid simulation (`FVEL`, `FDIV`, `FJAC`, `FSUB`, `FMAP`; 128³, 8 layers per draw call, 30 steps per second) in a box that grows with the cloud. It does not move colour but **where each bit of gas came from** (`uMap`). `XFS` looks up the noise and the colours at that origin, so detail is stretched and folded by the flow, and never blurred. `push`, `bubble` and `damp` (in `render`/`advance`) set how violent it is: push 0.55 tore the fireball to splatter within 7 s, 0.10 is right. Jets, jet heads and shells are separate cheap passes in `XFS`. It runs at a lower resolution ("Nebula sharpness") and is averaged over frames (`uKeep`), otherwise the ray jitter shows as fine hatching. After the fireball (`Soft`, from 6 to 12 s) `OVERFS` enlarges it with four lookups one texel apart, and from 10 s on it is averaged over more frames (0.9 per 1/30 s): the thin strands of the nebula are finer than its pixels and showed as a grid of dots. A random jitter per pixel instead of the interleaved gradient noise was tried: it made speckles, not less grain.
- **Shock wave**: a ball, not a ring in the orbital plane (the user asked for that). A thin shell (`uSh` in `PFS`, a pass of its own over the whole screen) glows by the length of shell along each ray: bright, sharp edge, faint middle. The light bending in `ENDFS` sits on its edge.
- **Size** (`boomSize`, `Big`): `XFS` divides the camera position by it, so cloud, jets and shells grow together; the stardust of the explosion, the shock wave and the fall into the star (`Fall`) are scaled with it. The 3D simulation does not change.
- **The nebula falls into the star** (`fall` in `XFS`): gas now at the distance l from the star was at (l³ + C)^(1/3) before, and has swung round it on the way. C grows with time and differs by direction, so streams arrive one after the other. It only changes where the cloud is looked up, so it is exact and free of blur.
- **First use of the explosion shaders** froze the first flash for 0.4 s, so `draw` uses them once at the start (`cold`).
- **Stardust**: GPU transform feedback as in `black-hole`; the stars' gravity pulls on it. Near a circling or a lone star friction takes away the sideways motion relative to that star (`uS1`, `uS2`) and limits the speed (`uCalm`), so dust falls in almost straight instead of racing round it. While the pair circles, the pull is 4 times as strong, so that clicks far away are caught too (never switch it off: then nothing swallows them). The stars shed sparks only when they are close together. It must be swallowed at the stars' surface (`uRad`) and hidden behind them: otherwise it collects in their centres as white blobs. The dust of the explosion (`shed`) gathers along the ridges of a smooth pattern of directions, its colour changes smoothly with the direction, and 90% of it are soft, growing wisps (seed + 1 in `aK.w`). A random colour per grain looked like confetti.
- **Motion blur** (`blur` in `draw`, `suns(back)`): when the pair turns more than 0.07 rad per frame, the stars are drawn at up to 12 positions along the way and averaged. Without it the fast whirl flickers. For the same reason the waves turn at most at 20 rad/s (`wavePh`).
- 3D noise: 128³, made once on the GPU (`N3FS`).

## Performance
It runs all day behind other windows, so skip everything that does nothing at the moment:
- **Gas in tiles** (`TILE_N`, `TILEFS`, `GROWFS`, `TILE`): a 64x64 map holds the most gas per tile; the gas is simulated and drawn as 4096 small quads, and the vertex shader throws the empty ones away. Tiles next to gas count as full, so gas may move at most one tile per step. The blast is faster: then (`tiled` = false) the whole grid is simulated.
- **Dust**: only the parts of the ring buffer with living grains are simulated and drawn (`dieAt`, `alive`). New grains go through small buffers (`spawn`) and are copied by the GPU: an upload into buffers the GPU writes to makes everything wait (0.2 ms). Soft wisps are drawn with 540 lines (`fog`), sharp sparks at full size.
- **Stars**: far apart, each is drawn in its own small box (`apart`); the motion blur touches only the part of the screen with the stars.
- **Waves** cost nothing while there are none (`waving`).
- **Explosion**: simulated 30 times per second, 15 from 40 s on; from 10 s on the nebula is drawn 30 times per second, never in the same frame as a simulation step. `FCURL` stores the whirls once instead of computing them six times per cell.
- **Pressure** (`pressure`): Jacobi steps sped up after Chebyshev, the second half done by the blending unit. rho = 0.9 damps like the old plain Jacobi (5 steps like 12 in 3D, 8 like 18 in 2D). **Do not make it more exact**: with rho = 0.98 the explosion turned into a tame, round ball; its wildness comes from the leftover pressure error.
- **Nebula, only where there is gas**: from 20 s on a picture 8 times smaller (`uPre`, `gas`, `range`) finds where the gas starts and ends along each ray; the real march covers only that part. Same picture. The rough pass has few steps on purpose (its cost is waiting for one lookup after the other). During the fireball it costs more than it saves.
- **Bloom** starts at a quarter of the size from 1300 lines up (`quarter`); `LIFT` makes up for the level left out.
- The user wants **60 fps at all times**: no lower frame rate while the stars circle.
- Tried, not worth it: R11F_G11F_B10F for the bloom and the soft dust (no faster, and the dust got up to 7% darker).
- GPU time per frame at 4K on an RTX 5080 (timer queries, average), before all this and now: settled orbit 0.95 / 0.23 ms, 8 s before contact 1.7 / 0.35, whirl 1.5 / 0.5, 10 s after the bang 3.0 / 1.1, 25 s 3.7 / 0.9, nebula after 1 min 2.4 / 0.7, after 2 min 2.1 / 0.65. JS 0.1 ms.
- Comparing two versions: same `?seed`, same `skipTo` and steps give the same picture, so compare pixels. Any change to the 3D flow changes the shape of the nebula after about 10 s; compare its character over several seeds then.

## Camera that follows the stars (setting `follow`, off by default)
A test the user asked for: both stars always in the picture, all the way in for the merger, all the way out for the explosion. With it off, the picture is exactly as before (compared pixel by pixel); keep it that way, as that look is approved.
- `fitZoom` looks one turn ahead and fits the tilted orbit into the screen, so the zoom changes calmly instead of pumping with every turn. Closest: the touching pair fills about a third of the height (zoom 7-8 with the default settings). While a new star is still coming in from outside, it cannot be in the picture yet.
- The end of `story` moves `zoom` by factors: slowly inwards at first, faster just before contact, and out to 0.8 within about a second after the bang. `movePan` pans less, so there is more room.
- Close up, some things must not grow with the zoom: the flash (`flashZ`), the gas (dimmed in `PFS`' brightness, or it becomes a milky wall) and above all the **gravitational waves** (`rip`): at full strength they shook the enlarged gas, and 17% of the screen flickered. The background stars come only slightly closer (`sky`).
- The motion blur uses up to 20 positions close up (fewer showed double edges), at half size from 1300 lines up.
- **Flicker**: 5-8% of the screen still changes strongly more than three times a second during the whirl (1-2% with the camera off). That is the stars themselves, large and at 7.6 turns a second. A longer exposure (up to half a turn) hardly helped. Slower or smaller stars would.
- Measured: after its arrival no star leaves the picture, at 16:9, 21:9, 32:9 and portrait, also with extreme settings. Burn-in 2.1% (3.7% with the camera off). GPU at 4K: settled 0.24 ms, 8 s before contact 1.2, whirl 1.5, after the bang 1.2.

## Burn-in
- **Every round takes place somewhere else** (`nextSpot`, `movePan`): while the new pair circles, the view pans slowly to the next spot, far from the last few. The pan is smaller while the orbit is wide, so that both stars stay on the screen (`pan.mx`, `pan.my`; checked at 16:9, 32:9 and portrait; only at 100% scene size or 360% star size can a star be cut off for a moment, during the first wide swing). On top of it the slow drift, tilt and lean as in `black-hole` (`frame`). Both scale with "Slow drift of the scene".
- Measured over 2 simulated hours (every 2 s at 480x270, linear light, brightest single colour channel, 100% = constant full brightness):

| | Most-used spot (5x5 px) | Steepest step over 8 px |
|---|---|---|
| First version (large, every 4 min), without the pan | 15.4% | 2.2% |
| First version, drift 70% | 5.5% | 0.7% |
| Now (40% size, 15 min, wide orbit), drift 70% = default | 3.7% | 0.8% |
| Explosion at 150% (now the default) | 4.1% | 0.65% |

- Average light of the screen 0.35%; switched-off pixels: 89% while the stars circle, 82% in the last 30 s, 66% during the explosion and nebula. Repeat this after adding anything bright.

## Rules
- Background exactly `#000`; nothing static.
- Nothing may jump in one frame, except the flash of the collision (one per round; setting "Flash", 0 = off). Measured over 2 rounds with the default settings: it is the only jump. (At 100% scene size with 360% star size and 200% orbit speed, the whirling stars themselves change large areas from frame to frame.)
- Every setting lives once in `DEFS`; run `node genproj.js` after changing it. Bump `STORE` when the meaning of saved settings changes.

## Testing
- The panel (H) has "Skip to" buttons; the keys 1-9 and 0 do the first ten. `skipTo` really simulates the last seconds before the moment (up to about 2.5 s of waiting for the last points), so gas and nebula look as they would in a normal run. In Wallpaper Engine there is no panel, so use a browser.
- URL parameters: `?seed=N`, `&left=S` (seconds on the clock at the start, before the warmup; the stars touch when about 4-6 are left), `&warmup=S` (default 14), `&still=1` (no animation loop), `&fps=1`.
- `window.__sc`: `step(dt)`, `advance()` (GPU simulation; `render()` calls it too, at most 0.1 s per call), `render()`, `state`, `S`, `skipTo(i)`, `gl`.
- Checking the trails: record the positions of `state.A` and `state.B` while stepping, and draw them as a line over the picture. Distance of the trail from that line, in star radii, on the settled orbit: at most about 1 after 3 s, 1.5-3 after 10 s (before the fix: 2-4 and 9-11).
