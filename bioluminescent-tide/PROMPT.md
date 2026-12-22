# Task: build the "Bioluminescent Tide" wallpaper

Create a new OLED audio-visualizer wallpaper for Wallpaper Engine in this folder (`bioluminescent-tide/`). The idea: a dark beach at night, seen from straight above. Sand and sea are both pure black. The water is full of glowing plankton that only lights up when the water is disturbed. **The waves come in on the beat.** Each wave's height follows the bass, it breaks in a line of cold blue light, and its foam sparkles with the highs. It runs up the beach as a thin glowing sheet, and as it pulls back it leaves stranded points of light on the wet sand that fade out.

**The point of this wallpaper is the breaking wave.** The moment a crest tips over and lights up along its whole length, in time with the music, is what everything else serves.

It's a sibling of `../rainbow-kois` and `../jellyfish`: the same night water and the same glowing particles, in a new place.

Numbers below are starting values, not requirements, unless they are under "Hard rules" or "Done when". Tune them by looking at the result.

## Read first

1. `../README.md` and `../CLAUDE.md`: how wallpapers are structured, built and installed.
2. `../rainbow-kois/CLAUDE.md` (sections **Music** and **Particles**) and `onAudio` / `updateMusic` / `ONSET` / `PUVS` in `../rainbow-kois/index.html`. The koi already have both halves of this wallpaper: a music listener with an onset detector tuned on synthetic tracks, and GPU plankton that light up where they are disturbed and fade over ~1.5 s, plus cursor vortices that stir them. Start from those.
3. `../rainbow-kois/CLAUDE.md` (Performance rules) and `../black-hole/CLAUDE.md`: the shared rules for `DEFS`, the panel, the frame cap, the single animation loop and the Wallpaper Engine hooks.
4. `../star-collision/CLAUDE.md` and `../liquid-metal/CLAUDE.md`: bloom, hue-preserving tone mapping, dithering that keeps black at `#000`, how burn-in was measured, and the debug and skip conventions.

Worth reusing:

| What | Where |
|---|---|
| Audio listener, per-range onset score, "no audio for 0.5 s" fallback | `../rainbow-kois/index.html`: `onAudio`, `updateMusic`, `ONSET`, `music` |
| GPU plankton with transform feedback, glow on disturbance, slow fade | `../rainbow-kois/index.html`: `PUVS`, `PRVS`/`PRFS` |
| Cursor sheds vortex pairs that roll the plankton into spirals | `../rainbow-kois/index.html`: `vortices`, `updateVortices` |
| Bloom, tone mapping, dithering | `../star-collision/index.html`: `DOWNFS`, `UPFS`, `ENDFS` |
| Settings, panel, `genproj.js`, frame cap, pause, context loss | any of the newer wallpapers |
| Slow drift of the scene against burn-in | `../star-collision/index.html`: `nextSpot`, `movePan`, `frame` |

Copy what you need into this folder's own `index.html`. Do not change the other wallpapers.

## The look

- **Background:** pure black, sea and sand alike. No moon, no horizon, no beach texture, no foam drawn as white. All light comes from the plankton.
- **Colour:** real bioluminescence is a cold cyan-blue (about 470-490 nm), and that is the default. Offer a few neighbouring palettes (cyan-blue, blue-violet, aqua-green, and a warm "red tide" orange-magenta for fun), each narrow. The music may shift the hue a little within the palette. Never the rainbow, and no grains in random colours.
- **Open water** (the top part of the screen, away from the shore): almost black. Now and then a faint glint where a swell passes over plankton, which makes the incoming waves just readable before they break.
- **The breaking crest:** a long, slightly curved line that lights up along its length as it tips, not all at once. It's bright and crisp at the front, with a ragged, glowing curl behind. The ends of a wave break later than its middle (or the other way round), so the light runs sideways along the crest.
- **Foam:** behind the crest the light breaks into patches and streaks of foam that drift shoreward, tear apart and fade over 2-4 s. Its texture comes from advected noise and plankton, not from a sprite.
- **Swash:** the leftover water runs up the beach as a thin sheet with a glowing leading edge that slows, stops, and slides back down.
- **Stranded light:** as the backwash retreats, single points of light are left on the wet sand. They twinkle and fade over 2-6 s, and the next swash washes them away or relights them.
- **Shoreline:** never drawn. You only see where the beach is from where the swash stops.
- Keep plenty of black. Most of the screen is dark at any moment, and the light is concentrated where the water is breaking.

## Layout

- Seen from straight above. The sea is on one side of the screen and the beach on the other, with the shore line roughly across the screen. Pick the orientation that works best at 16:9, 32:9 and portrait (for example sea at the top, beach at the bottom, with the shore tilted a little).
- The shore is not a straight line: gentle coves and points (a slowly evolving noise curve), so waves wrap around them and break at different moments along their length.
- **The tide moves.** Over a slow cycle (about 20-40 min), the whole surf zone moves up and down the screen by a good part of its height. This is the main burn-in protection, and it is also realistic (see Burn-in).

## Music → waves

Wallpaper Engine calls the function registered with `window.wallpaperRegisterAudioListener` about 30 times a second with 128 values: 64 frequency bands for the left channel, then 64 for the right, from low to high. The project needs `supportsaudioprocessing: true` (set in `genproj.js`, as the koi do).

- **Tempo and beat:** estimate the tempo from the onset strength of the bass and low mids over the last ~8 s (autocorrelation or a comb filter, 60-180 BPM), and lock a beat phase to it. When it is confident, waves break **on** the beat: plan each wave so that its crest tips over at the predicted beat time. This means launching it from offshore early enough, which is why the beat has to be predicted, not only detected.
- **Wave spacing:** one wave per beat would be too busy at 120 BPM. Break a wave every 2 or 4 beats (one bar), chosen from the tempo, so waves come every 3-8 s like real surf. A breakdown can thin them to one every 2 bars.
- **Wave size** follows bass energy over the bar before it. A big drop sends in a "set": two or three large waves that break further out with more light and run far up the beach.
- **Foam sparkle** follows the highs (hi-hats, cymbals): more and brighter glints in the foam and on the stranded points, twinkling in time.
- **Stand-out sounds** (the koi's onset detector): a single bright splash somewhere in the surf, like a fish jumping. It's a small ring of lit plankton that spreads out and fades.
- **Hue** may follow the spectral centroid a little within the palette.
- **No clear beat** (ambient music, speech): waves come at natural, irregular intervals (6-10 s) with sizes following loudness.
- **No audio for ~0.5 s:** calm surf. Small waves at natural intervals keep it alive and very dim. It must never be fully still.
- **Audio arrives at about 30 Hz, but frames come at 60-144 fps.** Smooth or interpolate every value that drives the picture.
- **Testing without Wallpaper Engine:** add `?audio=demo`, a built-in synthetic track fed into the same listener at 30 Hz. It needs steady beats at a few tempos (80, 120 and 170 BPM), a tempo change, a breakdown, a big drop, hats on and off, piano notes over silence, and a stretch of ambient music with no beat. Also add `?audio=mic` (getUserMedia + AnalyserNode mapped to 64 log-spaced bands), so the owner can try real music in a browser. Both are off by default.

## Mouse

- Moving the cursor through the water stirs it, like a hand trailing from a boat. It leaves lit, swirling trails (the koi's vortex pairs are exactly this). On the sand, the cursor does nothing.
- A click splashes: a ring of light where you click, plus a short burst of churned plankton. Give it a setting to switch it off.
- Everything must look complete without any mouse input or any audio.

## How to build it

You are free to choose the method. A sensible starting point that stays cheap:

- **Waves are analytic, not simulated:** each wave is a curve (its crest line) moving shoreward. It refracts towards the shore, slows in shallow water, and breaks where depth < height × k. It stores its own size, break time and phase. JS keeps a short list (at most ~6 alive) and sends them to the GPU as a small uniform array or texture.
- **Plankton light field:** a ping-pong float texture at half or quarter resolution holds "light". Each frame it is advected by the water velocity (which comes from the waves: forward at the crest, up the beach in the swash, back in the backwash), light is injected where crests break and where foam churns, and it decays. **Make it decay to exactly zero:** subtract a small floor after multiplying, because a pure exponential leaves a faint glow forever, which wears the screen.
- **Plankton particles** on top, for crisp sparkle: GPU particles (as in the koi), lit by the light field and by local agitation. Stranded points are particles that the backwash left behind.
- **Swash:** a 1D run-up per column along the shore (position and speed), updated in JS or in a tiny texture.
- Bloom and hue-preserving tone mapping once at the end.

If something better gives a more convincing break, use it. Judge by the result.

## Burn-in (central design problem)

A beach has a fixed surf zone, so the breaking line and the swash line would hit the same band of pixels all day. Solve this by design, then measure it:

- **Tide:** the whole surf zone moves slowly across a good part of the screen over the tide cycle.
- **The shore's shape evolves:** coves and points shift over tens of minutes.
- **Slow drift of the scene**, as in the other wallpapers, on top.
- **Every wave breaks in a slightly different place and at a slightly different angle**, so successive crests don't trace the same line.
- **Decay to true black** in the light field and on stranded points, with no lingering haze.
- **Brightness budget:** most-used spot at or under 3.7% of constant full brightness over 2 hours with a looping beat track. Report the result honestly.

## Performance

- Waves are analytic, the light field is at reduced resolution, and the plankton is GPU particles. JS work per frame is the wave list, the swash columns and the audio analysis.
- Aim for **under 2 ms GPU per frame at 3840x2160** on an RTX 5080 at default settings, and under 0.3 ms CPU per frame. Measure calm surf, a steady beat and a big set separately.
- Same speed at 30, 60 and 144 fps: drive everything with real time. The beat lock must use real audio time, not frame counts.

## Settings

Panel (key H) and Wallpaper Engine properties from one `DEFS` list, as in the other wallpapers. At least:

- **Waves:** size, waves per bar (auto, every 2 beats, every bar, every 2 bars), how far they run up the beach, how long foam glows, how long stranded light lasts.
- **Music:** sync waves to the beat on or off, how strongly size follows the bass, foam sparkle with the highs, splashes on stand-out sounds (0 = off).
- **Plankton:** amount, brightness, glow, palette, colour follows the music on or off.
- **Beach:** tide speed, how much the tide moves, how winding the shore is.
- **Mouse:** stirring on or off, stir strength, click splash on or off.
- **Display:** slow drift of the scene (burn-in), overall brightness, frame rate limit and the Wallpaper Engine options the others have (including "Ignore Wallpaper Engine FPS limit").

Labels in plain English, naming the effect, not the technique.

**Skip buttons from the first version on**, at the top of the panel and on keys 1-9: calm surf, wave approaching, crest breaking, foam rolling in, swash at its highest, backwash with stranded light, big set, high tide, low tide. Each one must simulate the moments before it, so the picture looks as it would in a normal run.

## Hard rules

- Background exactly `#000`. Dithering must not lift black pixels. The light field must reach exactly zero.
- Nothing static: no light, line or label stays on the same pixels.
- No sudden change of the whole picture: no flashes, cuts or fades to a new scene. A big set is bigger waves, not a flash.
- One self-contained `index.html`: WebGL2, no libraries, no network.
- It must run for days: no memory growth, no drift in the numbers (wrap clocks), and clean recovery after a lost WebGL context and after a pause. The tempo tracker must recover after a pause or a track change without a burst of waves.
- Works at 16:9, 21:9, 32:9 and portrait, and at 30, 60 and 144 fps at the same speed.

## What the owner likes and dislikes

Learned from feedback on the other wallpapers:

- **Start small and slow.** First versions have tended to be too large and too fast. Real surf is unhurried, so keep it that way even at 170 BPM.
- **Effects must not bury the main event.** Foam, splashes and sparkle must never hide the next crest breaking.
- **No "simple sprites".** Nothing may just scale up and fade out. Change has to come from real movement.
- **No confetti:** no clouds of small dots in random colours.
- **No electrons:** nothing small racing around.
- **Physically believable**, even when exaggerated: waves slow in shallow water, wrap around points and break from one end.
- When in doubt, leave it out. No sparks, smoke or lens flares.

## Check your work

Do not rely on reading the code. Look at it:

- Give the page `?seed=N`, `?still=1`, `?audio=demo` and a debug handle `window.__tide` with `step(dt)`, `render()`, `skipTo(i)`, the current tempo, beat phase and wave list.
- Drive it in headless Chrome or Edge (see how `../build-wallpaper.js` does it), take screenshots and look at them. Keep test scripts and screenshots out of the repo (use the scratchpad).
- **Break:** contact sheets every 0.1 s through several breaking waves of different sizes. Check that the crest lights up along its length, that foam forms and tears apart, and that the swash and the stranded light are readable.
- **Beat sync:** run the real `onAudio` code over the synthetic tracks in Node. Report the tempo found against the true tempo, how long it takes to lock, the error between crest-break times and beat times (aim within ~60 ms), behaviour across a tempo change and a breakdown, and what happens on the beatless stretch.
- **Jumps:** compare every frame with the one before over at least 10 minutes of `?audio=demo`. No frame may stand out.
- **Burn-in:** average every pixel's brightness over 2 simulated hours (every 2 s at 480x270, linear light, brightest colour channel, 100% = constant full brightness) with the demo track looping. Report the most-used 5x5 spot (aim 3.7% or less), the steepest step, and the share of switched-off pixels (aim above 85%). Show the averaged image and check that the surf zone is smeared out, not a band.
- **Speed:** time per frame at 3840x2160 with a forced GPU finish in calm surf, a steady beat and a big set. Also measure CPU per frame.
- Try the extremes of the settings, all screen shapes, a lost context, the panel, the keys and the Wallpaper Engine listener with audio arriving, stopping and coming back.

## Deliver

- `index.html`, `genproj.js` and `project.json` (title "Bioluminescent Tide (OLED)").
- `CLAUDE.md`: what was asked for, how it works, why it was done that way, what did not work, and the measurements. Include the likes and dislikes above.
- A row in the table in `../README.md`.
- Build and install as `../CLAUDE.md` says (`node build-wallpaper.js bioluminescent-tide --install` from the repo root). Look at the preview image too. Do not commit.

## Done when

- Someone who has never seen it understands at a glance: glowing waves breaking on a dark beach, in time with the music.
- You can tap your foot to the crests.
- Between waves it is dark and calm enough to sit behind desktop icons all day.
- All the checks above were run, and the final message states their results honestly, including what could not be tested (above all: real audio inside Wallpaper Engine).
