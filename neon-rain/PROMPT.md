# Task: build the "Neon Rain" wallpaper

Create a new OLED audio-visualizer wallpaper for Wallpaper Engine in this folder (`neon-rain/`). The idea: you are looking through a window pane at night, with rain on the glass. Behind the glass is a city full of neon lights, so far out of focus that you **never see it directly**. The glass itself is black. Only the raindrops show the city: each drop is a tiny lens that bends the blurred neon behind it into a little bright image, so the drops are drawn by the light they catch. The music drives the rain and the lights: how hard it rains, how drops slide, merge and streak, and how the city lights behind them pulse.

**The point of this wallpaper is a drop letting go.** A drop gathers, holds, then suddenly runs down the pane, zig-zagging, swallowing smaller drops and leaving a trail of beads. That moment, and the city's colours flickering inside it, is what everything else serves.

The feel is lo-fi and calm: a rainy night, headphones on.

Numbers below are starting values, not requirements, unless they are under "Hard rules" or "Done when". Tune them by looking at the result.

## Read first

1. `../README.md` and `../CLAUDE.md`: how wallpapers are structured, built and installed.
2. `../rainbow-kois/CLAUDE.md` (section **Music**) and `onAudio` / `updateMusic` / `ONSET` in `../rainbow-kois/index.html`: the only wallpaper so far that listens to music, with an onset detector for "sounds that stand out" that was tuned on synthetic test tracks. Start from it.
3. `../liquid-metal/CLAUDE.md` and `PROMPT.md`: the closest relative in look. Objects seen only through what they reflect or refract, with the middle dark and the edges and highlights drawing the shape. Also how a convincing liquid surface was achieved there, and what failed.
4. `../rainbow-kois/CLAUDE.md` (Performance rules) and `../black-hole/CLAUDE.md`: the shared rules for `DEFS`, the panel, the frame cap, the single animation loop and the Wallpaper Engine hooks.
5. `../star-collision/CLAUDE.md`: bloom, hue-preserving tone mapping, dithering that keeps black at `#000`, how burn-in was measured, and the debug and skip conventions.

Worth reusing:

| What | Where |
|---|---|
| Audio listener, per-range onset score, "no audio for 0.5 s" fallback | `../rainbow-kois/index.html`: `onAudio`, `updateMusic`, `ONSET`, `music` |
| Fresnel-lit edges on black, crisp anti-aliased thin highlights | `../liquid-metal/index.html` |
| Bloom, tone mapping, dithering | `../star-collision/index.html`: `DOWNFS`, `UPFS`, `ENDFS` |
| Neon palettes | `../star-collision/index.html`: `HUES`, `neon()`, `hueDist()` |
| Settings, panel, `genproj.js`, frame cap, pause, context loss | any of the newer wallpapers |

Copy what you need into this folder's own `index.html`. Do not change the other wallpapers.

## The look

- **Background:** pure black. Dry glass shows nothing: no blurred city, no fog, no window frame.
- **The city behind** exists only as a procedural field the drops sample from. It's a few dozen soft bokeh discs and long blurred signs in a neon palette (magenta, cyan, violet, warm orange), drifting slowly sideways like traffic and lights far away. You only ever see it through water.
- **Drops** act as lenses: a drop shows a small, inverted, sharper image of the city behind it, so each drop carries a few specks and streaks of colour. A thin bright Fresnel rim sits on the side facing the lights and a tiny specular glint sits on top. The middle of a drop is mostly dark unless a light sits behind it. The refraction must look like real water, not a coloured circle.
- **Sizes:** a scatter of tiny beads (a few pixels), many small drops, and a few large ones that are ready to run. Big running drops are slightly elongated with a heavier bottom.
- **Trails:** a running drop leaves a broken line of tiny beads behind it, plus a briefly wet, clear streak in which no new drops sit for a while.
- **Colour:** one palette at a time, drifting slowly. The palette can lean warm or cool with the music. Never the whole rainbow at once, and no green next to red.
- Keep it sparse: most of the screen is black at any moment. Drops are small, and light inside them is smaller still.

## How the water behaves

Model what water on glass really does:

- **Drops stick** until gravity beats surface tension. A drop grows by catching new rain and by merging with neighbours. Over a critical size it lets go and **slides**, slowly at first, then faster.
- **Sliding is stick-slip:** a running drop moves in jerks and wanders sideways (follow a fixed, per-pane random "roughness" field, so paths look real and not random each frame). It swallows every drop it touches and gets bigger and faster, and it sheds beads behind it, which makes it smaller. Eventually it stops, or leaves the bottom of the screen.
- **Merging** keeps volume (radius from the sum of volumes) with a short wobble. No pop: the merged drop starts where the two met.
- **Tiny beads evaporate** slowly (tens of seconds to a few minutes) and are wiped up by runners. This keeps the count steady and prevents static dots (see Burn-in).
- **Wind:** a slowly changing slight angle, so runner paths are not all vertical and new rain lands more on one side for a while.

## Music → rain and lights

Wallpaper Engine calls the function registered with `window.wallpaperRegisterAudioListener` about 30 times a second with 128 values: 64 frequency bands for the left channel, then 64 for the right, from low to high. The project needs `supportsaudioprocessing: true` (set in `genproj.js`, as the koi do).

- **Rain intensity** follows overall loudness, smoothed over a few seconds: drizzle in quiet passages, steady rain in the verse, a downpour in the chorus.
- **Bass** (kick onsets) knocks the pane slightly: drops near the critical size let go together, so runners start on the beat. Heavy bass makes drops merge more readily and streak further.
- **Stand-out sounds** (the koi's onset detector): a big drop lands on the glass with a visible small splash ring of beads. Place it on a spot with free space, preferring areas that were empty for a while.
- **Highs** (hats, cymbals): a fine mist of tiny beads arrives, and existing beads glint a little more.
- **The city lights** each listen to one frequency band (as the koi do, round-robin over bass / mids / highs). A light's brightness and size breathe with its band relative to its own recent level, so the colours inside the drops flicker with the music. Because the city is only visible through drops, this stays subtle and costs no extra screen wear.
- **No audio for ~0.5 s:** a light, steady drizzle with calm lights. It must never be fully still.
- **Audio arrives at about 30 Hz, but frames come at 60-144 fps.** Smooth or interpolate every value that drives the picture.
- **Testing without Wallpaper Engine:** add `?audio=demo`, a built-in synthetic track fed into the same listener at 30 Hz. It should have a quiet lo-fi beat, a loud chorus, a breakdown and a drop, piano notes over silence, and hats on and off. Also add `?audio=mic` (getUserMedia + AnalyserNode mapped to 64 log-spaced bands), so the owner can try real music in a browser. Both are off by default.

## Mouse

- Dragging the cursor across the pane wipes it like a finger: drops in the path are pushed aside and pile into a bead line along the edges of the stroke, from which a few start to run. The wiped streak stays clear for a while and slowly rains back in.
- A click taps the glass: drops within a radius shiver, and the larger ones let go and run. Give it a setting to switch it off.
- Everything must look complete without any mouse input or any audio.

## How to build it

You are free to choose the method. A sensible starting point:

- **Simulation on the CPU** for drops above a few pixels (a few hundred to about 2,000), with a spatial grid for neighbour checks. Tiny beads in a separate cheap pool (GPU particles or a compact typed array), up to ~20-40k at 4K.
- **Rendering in two passes:**
  1. Splat every drop as an instanced quad into a small **water texture** (RG16F or RGBA16F): thickness/height and its gradient, with drops shaped as soft-capped domes (runners elongated). Use MAX or a smooth union so touching drops form one surface.
  2. One full-screen pass reads the water texture. Where there is no water, it writes exact black and returns early. Where there is water, it computes the normal, refracts into the procedural city (analytic bokeh discs and lines, evaluated per pixel, with no city texture), and adds the Fresnel rim and the glint.
- Optionally split pass 2 into tiles and skip empty ones. Measure whether it pays.
- Bloom (small) and hue-preserving tone mapping once at the end.

If something better looks more convincing, use it. Judge by the result.

## Burn-in (central design problem)

Water on glass tends to sit still: beads can stay put for minutes, and runners tend to repeat the same paths down a fixed roughness field. Solve this by design, then measure it:

- **Beads evaporate** and are wiped up, so none lives longer than a few minutes, and any bead older than ~60 s fades slowly.
- **The city drifts**, so even a bead that sits still shows changing light, and many still beads show nothing at times.
- **The roughness field slowly evolves** (or is offset over time), and the wind angle changes, so runners don't carve the same lanes for hours.
- **New rain and big drops prefer areas that have been empty**, as the koi's `ROAM` grid evens out screen use.
- **Slow drift of the scene**, as in the other wallpapers, if it doesn't break the illusion of glass (a very slow shift of the whole pane is fine).
- Brightness budget: the most-used spot at or under 3.7% of constant full brightness over 2 hours. Report it honestly.

## Performance

- Empty glass costs almost nothing: an early-out to black in the full-screen pass, or tile skipping.
- The water texture can be lower resolution than the screen if refraction stays crisp. Measure 1/1, 1/2 and keep what looks right at 4K. Thin rims need full-resolution edges.
- Aim for **under 2 ms GPU per frame at 3840x2160** on an RTX 5080 at default settings, and under 4 ms in a downpour at maximum settings. Aim for under 0.5 ms CPU per frame in a downpour. Measure drizzle, steady rain and downpour separately.
- Same speed at 30, 60 and 144 fps: drive everything with real time, with substeps for runners if needed.

## Settings

Panel (key H) and Wallpaper Engine properties from one `DEFS` list, as in the other wallpapers. At least:

- **Rain:** base amount, how strongly the rain follows the music, drop size, how often drops run, trail beads, how long beads last, wind.
- **Music:** runners start on the beat, big drops on stand-out sounds (0 = off), mist on the highs, lights pulse with the music.
- **City lights:** palette, brightness, number of lights, drift speed, colour drift.
- **Look:** rim brightness, glint, glow.
- **Mouse:** wipe on or off, tap on or off.
- **Display:** slow drift (burn-in), overall brightness, frame rate limit and the Wallpaper Engine options the others have (including "Ignore Wallpaper Engine FPS limit").

Labels in plain English, naming the effect, not the technique.

**Skip buttons from the first version on**, at the top of the panel and on keys 1-9: dry-ish drizzle, steady rain, downpour, a drop about to let go, runner mid-path, merge, big drop splash, after a wipe, long silence. Each one must simulate the moments before it, so the picture looks as it would in a normal run.

## Hard rules

- Background exactly `#000`. Dithering must not lift black pixels. Dry glass is exactly black.
- Nothing static: no bead, light or label stays lit on the same pixels for long.
- No sudden change of the whole picture: no lightning, flashes, cuts or fades to a new scene.
- One self-contained `index.html`: WebGL2, no libraries, no network.
- It must run for days: no memory growth, a stable drop count, no drift in the numbers (wrap clocks), and clean recovery after a lost WebGL context and after a pause.
- Works at 16:9, 21:9, 32:9 and portrait, and at 30, 60 and 144 fps at the same speed.

## What the owner likes and dislikes

Learned from feedback on the other wallpapers:

- **Start small and slow.** First versions have tended to be too large and too fast. Start with a gentle rain and small drops.
- **Effects must not bury the main event.** A downpour must not hide the runners. Cap the clutter.
- **No "simple sprites".** Nothing may just scale up and fade out. Drops come and go by landing, merging, running and evaporating.
- **No confetti:** no clouds of small dots in random colours. Beads show the city's light, not random colours.
- **No electrons:** nothing small racing around.
- **Physically believable**, even when exaggerated: drops stick, then slide, and heavy ones go faster.
- **Real liquid, not a demo effect** (from Liquid Metal): no cheap metaball blob look.
- When in doubt, leave it out. No sparks, smoke or lens flares.

## Check your work

Do not rely on reading the code. Look at it:

- Give the page `?seed=N`, `?still=1`, `?audio=demo` and a debug handle `window.__rain` with `step(dt)`, `render()`, `skipTo(i)`, the drop counts and the current audio state.
- Drive it in headless Chrome or Edge (see how `../build-wallpaper.js` does it), take screenshots and look at them, including 100% crops at 4K to judge the refraction and the rims. Keep test scripts and screenshots out of the repo (use the scratchpad).
- **Drops:** contact sheets every 0.1 s of drops letting go, runners swallowing drops, and merges. Look for pops, flat discs, jagged rims and drops that don't read as water.
- **Music:** run the real `onAudio` code over synthetic tracks in Node. Report rain intensity over the track, how many runners start within ~80 ms of a kick, how many big drops each kind of track triggers (piano over silence should, a dense mix mostly not), and the behaviour in silence.
- **Stability:** drop and bead counts over 2 simulated hours of looping demo, and over 2 hours of silence. They must stay bounded with no slow growth.
- **Jumps:** compare every frame with the one before over at least 10 minutes. No frame may stand out.
- **Burn-in:** average every pixel's brightness over 2 simulated hours (every 2 s at 480x270, linear light, brightest colour channel, 100% = constant full brightness). Report the most-used 5x5 spot (aim 3.7% or less), check the averaged image for vertical lanes, and report the share of switched-off pixels (aim above 90%; this one should be very dark).
- **Speed:** time per frame at 3840x2160 with a forced GPU finish in drizzle, steady rain and a downpour at maximum settings. Also measure CPU per frame.
- Try the extremes of the settings, all screen shapes, a lost context, the panel, the keys and the Wallpaper Engine listener with audio arriving, stopping and coming back.

## Deliver

- `index.html`, `genproj.js` and `project.json` (title "Neon Rain (OLED)").
- `CLAUDE.md`: what was asked for, how it works, why it was done that way, what did not work, and the measurements. Include the likes and dislikes above.
- A row in the table in `../README.md`.
- Build and install as `../CLAUDE.md` says (`node build-wallpaper.js neon-rain --install` from the repo root). Look at the preview image too. Do not commit.

## Done when

- Someone who has never seen it understands at a glance: rain on a window at night, with a neon city behind it, though the city is never actually shown.
- The rain clearly breathes with the music, and runners start on the beat, while staying calm enough to sit behind desktop icons all day.
- Silence is a quiet drizzle, never frozen.
- All the checks above were run, and the final message states their results honestly, including what could not be tested (above all: real audio inside Wallpaper Engine).
