# Task: build the "Cymatics" wallpaper

Create a new OLED audio-visualizer wallpaper for Wallpaper Engine in this folder (`cymatics/`). The idea: an invisible vibrating metal plate lies under a layer of glowing sand. The music makes the plate vibrate. Wherever the plate moves, the sand is shaken off, and it gathers along the lines that stay still (the nodal lines). This is how a real Chladni figure forms. A held chord draws a figure, and when the chord changes, the sand slides across the black to form the next one. Drums shake the whole plate and scatter the sand, and then it settles again.

**The point of this wallpaper is the migration.** The sand flowing from one figure to the next is the show. A finished figure is only the pause between two migrations.

Numbers below are starting values, not requirements, unless they are under "Hard rules" or "Done when". Tune them by looking at the result.

## Read first

1. `../README.md` and `../CLAUDE.md`: how wallpapers are structured, built and installed.
2. `../rainbow-kois/CLAUDE.md` (section **Music**) and `onAudio` / `updateMusic` / `ONSET` in `../rainbow-kois/index.html`: the only wallpaper so far that listens to music. Its onset detector already finds "sounds that stand out" (a piano note over a quiet background, a big drop) and was tuned against synthetic test tracks. Start from it; do not write a new one from scratch.
3. `../rainbow-kois/CLAUDE.md` (Performance rules) and `../black-hole/CLAUDE.md`: the shared rules for `DEFS`, the panel, the frame cap, the single animation loop and the Wallpaper Engine hooks.
4. `../star-collision/CLAUDE.md` and `../liquid-metal/CLAUDE.md`: bloom, hue-preserving tone mapping, dithering that keeps black at `#000`, how burn-in was measured, and the debug and skip conventions.

Worth reusing:

| What | Where |
|---|---|
| Audio listener, per-range onset score, "no audio for 0.5 s" fallback | `../rainbow-kois/index.html`: `onAudio`, `updateMusic`, `ONSET`, `music` |
| GPU particles with transform feedback (ping-pong) | `../rainbow-kois/index.html`: `PUVS`, `PRVS`/`PRFS` |
| Bloom, tone mapping, dithering | `../star-collision/index.html`: `DOWNFS`, `UPFS`, `ENDFS` |
| Neon palettes | `../star-collision/index.html`: `HUES`, `neon()`, `hueDist()` |
| Settings, panel, `genproj.js`, frame cap, pause, context loss | any of the newer wallpapers |
| Slow drift of the scene against burn-in | `../star-collision/index.html`: `nextSpot`, `movePan`, `frame` |

Copy what you need into this folder's own `index.html`. Do not change the other wallpapers.

## The look

- **Background:** pure black. The plate is never drawn: no plate outline, no rim, no speaker. You see only the sand.
- **Sand:** a great many fine grains (start around 300k at 4K, and measure how far it scales). Each grain is a tiny soft point. They glow in one palette colour, or in two close colours. Where they pile up on a line, the line glows brighter, with a hue-preserving roll-off so it doesn't burn out to white.
- **Moving sand glows, resting sand dims.** A grain's brightness follows its recent speed. Sand that is flowing or bouncing is bright (about 100%). Sand that has rested on a nodal line for a while sinks to about 25-35%. This is what the eye should follow, and it is also the main burn-in protection (see below).
- **Colour:** neon on black (cyan, blue, violet, magenta, orange), one palette at a time, drifting slowly. Optionally the colour follows the brightness of the sound: dark, bass-heavy music leans towards violet and blue, bright music towards cyan and white-hot orange. Never the whole rainbow at once, and no grains in random colours (see dislikes).
- **Figures:** thin, crisp lines with plenty of black between them. Low modes give a few broad curves, and high notes give fine, intricate lace. The sand should cover about half to two thirds of the screen's short side, centred on a spot that wanders.

## How the sand moves

Model what a real plate does, cheaply enough to run on the GPU every frame:

- **The plate's shape** is a sum of a few standing-wave modes, computed analytically in the shader with no simulation grid. For a free square plate the classic approximation is `cos(nπx)cos(mπy) ± cos(mπx)cos(nπy)`. A round plate (Bessel-like radial × angular modes, approximated cheaply) or a choice between the two is welcome. Each mode has an amplitude and a phase that the music drives (below).
- **Grains** get kicked in random directions in proportion to how hard the plate moves where they are (`|A|`). They also drift down the gradient of `A²`. Together these make grains leave the moving areas and settle where `A ≈ 0`. Add friction, so grains slide and stop instead of orbiting forever.
- **Migration** when the mix of modes changes: the old lines dissolve from where the new figure moves hardest, and the sand streams across in rivulets. It should take roughly 1-3 s and stay readable: you should be able to watch one figure become the next.
- **Beats** (kick and bass onsets): the whole plate jolts. Grains hop, and for a moment they spread and brighten (a little motion blur along their velocity helps). Then they fall back onto the current figure. A heavy drop throws sand far and needs 2-4 s to settle.
- **Stand-out sounds** (the koi's onset detector): a sharp local tap at a point on the plate. A ring of sand is thrown outward from it and drifts back into the figure.
- **The plate is finite.** Grains that would leave the plate are reflected softly, or fall off and reappear later as a thin sprinkle. Do not draw an edge.
- **Grain count stays constant.** No spawning or dying, only movement, so the picture never pops.

## Music → plate

Wallpaper Engine calls the function registered with `window.wallpaperRegisterAudioListener` about 30 times a second with 128 values: 64 frequency bands for the left channel, then 64 for the right, from low to high. The project needs `supportsaudioprocessing: true` (set in `genproj.js`, as the koi do).

- **Pick the few strongest pitches, do not sum all 64 bands.** Summing everything gives mush. Find the 1-3 strongest peaks (relative to each band's own recent level, as the koi do, so bass doesn't win every time). Map each peak's band to one mode, ordered by the mode's own frequency (low band → low mode). Crossfade amplitudes over ~0.3-1 s so that one noisy frame cannot flip the figure.
- **Keep it stable on a held chord, responsive on a change.** Add a little hysteresis: a new mode must beat the old one clearly for a moment before it takes over.
- **Audio arrives at about 30 Hz, but frames come at 60-144 fps.** Smooth or interpolate every value that drives the picture, or the sand will stutter at 30 Hz.
- **Left and right** may tilt the figure or shift it slightly. That's optional, and only if it looks good.
- **No audio for ~0.5 s:** let the plate relax. Amplitudes fade, and a very faint slow "room hum" (one low mode, slowly changing) keeps the sand drifting, so it never freezes. After a minute of silence the sand spreads into a dim, gently drifting haze or a slow figure. It must never be fully still.
- **Testing without Wallpaper Engine:** add `?audio=demo`, a built-in synthetic track fed into the same listener at 30 Hz. It should contain a held chord, chord changes, a kick/snare/hat beat, solo piano notes over silence, a breakdown and a big drop. Also add `?audio=mic` (getUserMedia + AnalyserNode, mapped to 64 log-spaced bands like Wallpaper Engine's), so the owner can try real music in a browser. Both are for testing only and are off by default.

## Mouse

- Moving the cursor across the sand pushes grains aside, like a finger drawn through sand, and they slide back onto the figure afterwards.
- A click flicks the sand: grains near the cursor are thrown outward and fall back. Give it a setting to switch it off.
- Everything must look complete without any mouse input or any audio.

## Burn-in (central design problem)

A Chladni figure is a standing pattern: a held chord would draw the same bright lines in the same place for minutes. Many square-plate modes also have lines through the centre, which would create a permanent hot spot there. Solve this by design, then measure it:

- **Resting sand dims** (see The look).
- **The invisible plate turns slowly** (a full turn in about 8-15 min, with the direction occasionally reversing) and **its centre wanders** over the screen (`nextSpot` / `movePan`, as in Star Collision), so the same figure lands on other pixels.
- **A figure held too long** (about 20-40 s without a change) gets a slow variation: the ± between paired modes shifts, the plate's proportions change slightly, or it turns faster, so the lines creep.
- **Grains always jitter a little**, so a resting line shimmers instead of sitting still.
- **Avoid a centre hot spot.** Measure it, and if the centre is too bright, prefer modes or plate offsets that move the crossing points.

## Performance

It runs all day behind the desktop, so cheap matters as much as pretty:

- Everything per grain runs on the GPU: transform feedback or float-texture ping-pong. JS only uploads a handful of uniforms per frame (mode indices, amplitudes, phases, the beat jolt, the tap position, the cursor).
- Mode shapes are analytic in the shader (a few cos/sin per mode, up to ~4 active modes): no grid, no texture reads.
- Draw grains as points with additive blending into an RGBA16F target, then do bloom and tone mapping once. Use quarter-size bloom from about 1300 lines up, as Star Collision does.
- When the screen is mostly resting sand, the cost must not climb. Measure idle, loud and drop separately.
- Aim for **under 2 ms GPU per frame at 3840x2160** on an RTX 5080 with the default grain count, and under 0.3 ms CPU per frame for audio analysis and the rest of JS. Find out how many grains fit in 4 ms and make that the top of the "Amount of sand" slider.
- Same speed at 30, 60 and 144 fps: drive everything with real time, with substeps if the grain physics needs them.

## Settings

Panel (key H) and Wallpaper Engine properties from one `DEFS` list, as in the other wallpapers. At least:

- **Sand:** amount, grain size, brightness, how much resting sand dims, glow.
- **Music:** how strongly the figure reacts, how quickly figures change (crossfade), beat shake strength, taps on stand-out sounds (0 = off, as on the koi), how many pitches at once (1-3).
- **Plate:** round or square, size, turning speed, idle hum.
- **Colour:** palette, colour drift, colour follows the music on or off.
- **Mouse:** push strength, click flick on or off.
- **Display:** slow drift of the scene (burn-in), overall brightness, frame rate limit and the Wallpaper Engine options the others have (including "Ignore Wallpaper Engine FPS limit").

Labels in plain English, naming the effect, not the technique.

**Skip buttons from the first version on**, at the top of the panel and on keys 1-9: silence, held chord (settled figure), chord change (mid-migration), beat, big drop, piano taps, high lace figure, long silence. Each one must simulate the moments before it, so the picture looks as it would in a normal run.

## Hard rules

- Background exactly `#000`. Dithering must not lift black pixels.
- Nothing static: no grain, line or label stays on the same pixels.
- No sudden change of the whole picture: no flashes, cuts or fades to a new scene. A big drop throws sand, but the picture must not flash.
- One self-contained `index.html`: WebGL2, no libraries, no network.
- It must run for days: no memory growth, no drift in the numbers (wrap clocks as the koi do with `partTime`), and clean recovery after a lost WebGL context and after a pause.
- Works at 16:9, 21:9, 32:9 and portrait, and at 30, 60 and 144 fps at the same speed.

## What the owner likes and dislikes

Learned from feedback on the other wallpapers:

- **Start small and slow.** First versions have tended to be too large and too fast.
- **Effects must not bury the main event.** Here the event is the figure forming. Keep beats from shaking the figure away all the time; on a busy track it must still be readable most of the time.
- **No "simple sprites".** Nothing may just scale up and fade out. Change has to come from real movement.
- **No confetti:** no clouds of small dots in random colours. The sand is one material in one palette.
- **No electrons:** nothing small racing around.
- **Physically believable**, even when exaggerated.
- When in doubt, leave it out. No sparks, smoke or lens flares.

## Check your work

Do not rely on reading the code. Look at it:

- Give the page `?seed=N`, `?still=1`, `?audio=demo` and a debug handle `window.__cy` with `step(dt)`, `render()`, `skipTo(i)` and the current audio state, as in Star Collision.
- Drive it in headless Chrome or Edge (see how `../build-wallpaper.js` does it), take screenshots and look at them. Keep test scripts and screenshots out of the repo (use the scratchpad).
- **Figures:** contact sheets every 0.1 s through several chord changes. Check that each figure is readable, that migrations are smooth and that nothing pops.
- **Music:** run the real `onAudio` code over synthetic tracks in Node, as was done for the koi: held chord, chord changes, steady beat, piano over silence, dense loud mix, breakdown + drop. Report how often the figure changes, how long it holds, how often a beat jolt fires and how often a tap fires.
- **Jumps:** compare every frame with the one before over at least 10 minutes of `?audio=demo`. No frame may stand out.
- **Burn-in:** average every pixel's brightness over 2 simulated hours (every 2 s at 480x270, linear light, brightest colour channel, 100% = constant full brightness), once with the demo track looping and once with a single chord held for the whole 2 hours, which is the worst case. Aim for Star Collision's 3.7% or less at the most-used 5x5 spot in the first case, and report the second honestly. Also report the share of switched-off pixels (aim above 85%) and the centre's value.
- **Speed:** time per frame at 3840x2160 with a forced GPU finish, at idle, held chord, migration and drop. Also measure CPU per frame.
- Try the extremes of the settings, all screen shapes, a lost context, the panel, the keys and the Wallpaper Engine listener with audio arriving, stopping and coming back.

## Deliver

- `index.html`, `genproj.js` and `project.json` (title "Cymatics (OLED)").
- `CLAUDE.md`: what was asked for, how it works, why it was done that way, what did not work, and the measurements. Include the likes and dislikes above.
- A row in the table in `../README.md`.
- Build and install as `../CLAUDE.md` says (`node build-wallpaper.js cymatics --install` from the repo root). Look at the preview image too. Do not commit.

## Done when

- Someone who has never seen it understands at a glance: this is sand on something vibrating to the music.
- Changing chords visibly redraw the figure, and the beat visibly shakes it, in a way that is still calm enough to sit behind desktop icons.
- Silence looks intentional, never frozen.
- All the checks above were run, and the final message states their results honestly, including what could not be tested (above all: real audio inside Wallpaper Engine).
