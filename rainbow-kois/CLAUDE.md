# Chroma Koi: OLED wallpaper for Wallpaper Engine

A colour-shifting koi seen from above, gliding through pure black and leaving a boat-style V wake.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json` + `preview.jpg`.

## Rendering architecture
- **Everything is drawn in WebGL2** on `#gl`, in a handful of draw calls per frame for the whole scene, whatever the koi count:
  0. **Floating particles** (optional, on by default): simulated entirely on the GPU with transform feedback (two state buffers, ping-pong; update shader `PUVS`, drawn as points by `PRVS`/`PRFS`). JS only uploads a small float texture (`particleFrame`, built after `buildGL`, so it uses this frame's pose). One row per koi: position, velocity, hue, `KOI_PTS` points along its body, then the wake's bounds and `WAKE_PTS` samples of the wake. Each sample is a path point, the spread of the outer (bow) lines there and the wake's brightness there; samples are picked by emission number, so they're stable. Count = density% × 4000 per megapixel (default 30% ≈ 10k at 4K). Not drawn in the canvas fallback.
  1. **Wake lines** (`createWakeGL` → `addLine`): every line of every koi is one triangle strip, all in one call. The fragment shader computes the stepped glow falloff (`WAKE_LAYERS`) and HSL colour per pixel with 1px analytic anti-aliasing. Blending is **MAX** (brightest wins): a line folding onto itself never doubles up, and where lines cross the brighter one shows.
  2. **Soft colour trail** (`Fish.trailGL`): one strip per koi along the wake centre, also MAX. The shader draws it pre-blurred: a Gaussian-blurred band is `erf` maths, so there is no blur pass or texture.
  3. **Koi** (`Fish.buildGL` → koi shader `KFS`): about 250 vertices per koi, premultiplied source-over, back to front. Per koi: glow, tail fin, side fins, body. Only outline geometry is built in JS; everything else is computed per pixel, all with analytic anti-aliasing (no MSAA):
     - the head-to-tail gradient, the 19 stacked highlight layers, the colour patches and the dorsal fin (from the body vertices' along / across / half-width values);
     - the head outline (from `HEAD_TABLE`);
     - the glow, which mimics `shadowBlur` as an erf-blurred band.
- **Canvas fallback** (`#c`, 2D): `drawWater`/`ribbon`/`prepSection` for the wake, `renderTrail` for the trail, `Fish.draw` for the bodies. It's used when WebGL2 is unavailable, while the GPU context is lost, or with `?gl=0`. `#c` is hidden whenever WebGL draws, so the browser doesn't composite an empty full-screen layer. The fallback looks the same as WebGL but costs several times more. Keep it working: it's the A/B reference and the safety net. When changing how koi look, change `Fish.draw` and `buildGL`/`KFS` together.
- **GPU context loss** (driver updates, sleep; certain for a 24/7 wallpaper) is handled. While the context is lost, frames use the canvas fallback; the WebGL resources are rebuilt on `webglcontextrestored`. Tested with `WEBGL_lose_context`.
- **Wake points** (`Fish.collectLines`) go into one flat pool (`WP`, typed arrays), with no objects per point. A line is `{o, n}`. Points are emitted every 3.5% of a body length, which for small koi is far denser than a smooth line needs. So lines use every k-th emission, at least `WAKE_SPACING` (5) px apart, with smoothing passes reduced to keep the same smoothing distance. Points are **selected by emission number** (`e.id % k`), so the same points stay selected as old ones expire. Selecting by array index would make the lines shimmer.

## Hard requirements
- OLED-friendly: the background must be exactly `#000`. Max blending on black is used so faded things reach true black. Nothing on screen may stay still; the settings gear only shows while the mouse moves.
- Must look sharp at 4K and stay cheap to render. Measure before and after any change that might be expensive (see Testing); several "obvious" optimisations here turned out slower (see Performance rules).
- Every slider is defined once in the `DEFS` array (between `/*DEFS*/` and `/*END*/`). That list builds both the in-page settings panel and the Wallpaper Engine properties. After changing `DEFS`, run `node genproj.js` to regenerate `project.json`. `genproj.js` evaluates only the text between the markers, so `DEFS` must not reference constants defined elsewhere.
- When the meaning of saved settings changes, bump the localStorage key (`chromakoi.settings.vN`; currently v5).

## Performance rules (it runs 24/7)
- **Exactly one animation loop.** Always start it through `start()`, which does nothing while a frame is already requested. Never call `requestAnimationFrame(loop)` anywhere else: Wallpaper Engine can call `setPaused(false)` repeatedly, and each extra loop used to add a full render per refresh.
- **Frame rate limit** (`fpsCap`, default 60; the lower of it and Wallpaper Engine's global FPS wins). The loop draws on every k-th screen refresh, with k chosen per screen (60 → 60 Hz: 60, 120 Hz: 60, 144 Hz: 72, 165 Hz: 55). This keeps frame spacing perfectly even. Don't switch to a time-based limit: those drop a frame every few seconds when the screen isn't exactly 60 Hz.
- **Overall brightness**: 2D colours go through `hsl()`/`hslRGB()`, which apply it; the WebGL shader gets it as `uBright`. Don't use CSS `filter` on a canvas: that adds a full-screen pass every frame.
- **Measured at 4K, 60 fps cap** (headless Chrome, whole browser; about 18% of it is the idle browser):
  - **Before** moving the bodies and trail to WebGL, with the default config: 125%. The GPU process alone was 69%: the trail canvas upload + blur cost ~60%, and the 2D bodies ~40%.
  - **Now**: default 35%; 30 koi 36%; 60 koi 49%.
  - Particles cost almost nothing: uncapped at 4K, 1385 → 1378 fps with 33k particles (100%). With 60 koi and the wake glow: 724 → 685 fps, ~0.08 ms per frame.
  - At 60 koi almost all the remaining cost is building wake lines in JS (`collectLines`, `addLine`). Bodies (`buildGL`) and the trail are about 1 ms per second each.
- **Canvas 2D cost is per draw call**, not per pixel: covered area barely matters, the number of fills and gradient colour stops does. Uploading a 2D canvas to WebGL each frame is very expensive; never mix the two per frame.
- **Body glow**: the "Body glow" slider (0–200%, 0 = off) scales the glow's opacity, and above 100% also its radius. In WebGL it's an erf-blurred band around the spine (sigma = shadowBlur / 2, as canvas does) with no extra passes. The canvas fallback uses `shadowBlur`, which measured cheapest in 2D (a low-res glow canvas and `ctx.filter` blur were both slower).
- Canvas fallback specifics: few gradient colour stops, chosen adaptively (`prepSection`: add a stop where straight-line blending is furthest off, until within `STOP_TOL`; at most `RIBBON_STOPS`). Lines are split where they bend more than ~53°, and sections fully off-screen are skipped. `lighten` per shape is slow in canvas, because the GPU can't do it natively and Chrome copies the destination for every shape. An additive variant was faster, but crossing lines then looked different and it showed gradient dither, so the fallback keeps `lighten` for an identical look.
- The head outline shape is `headRaw`, precomputed once as `HEAD` (canvas) and `HEAD_TABLE` (shader; sampled densely near the snout). `Fish.pose()` computes the frame's body geometry; `bodyPath()` and `along()` use it.
- Koi-to-koi avoidance in `update` costs <1% of frame time; a toggle to switch it off would not save anything.
- `resize()` redraws at once, because resizing clears the canvases and a paused wallpaper would otherwise go blank.
- Pausing when covered is done by Wallpaper Engine's own Performance settings ("Other application maximized / fullscreen → Pause"), which then call `setPaused`.

## How things work now (all agreed with the user, keep unless asked)
- **Swimming:** each koi's pace drifts slowly by about ±18% (`surge`, its own phase per koi). It used to vary by up to 2.5×, which made some koi look much slower than others at any moment. The head travels on a smooth path (no head wiggle). A wave runs head-to-tail with amplitude growing toward the tail (applied when drawing, in `pose()`). Each tail beat gives a small thrust pulse, and the beat rate scales with speed. "Body swing" sets the wave amplitude.
- **Body:** one continuous outline from snout to tail; the head is sampled as part of the same curve. The head tapers to a slightly pointed but rounded snout, modelled on a real koi photo seen from above. Eye bulges are small swellings in the outline, in the body colour, with **no visible eyeballs**. Width only ever grows from snout to body (monotonic clamp), so there is **no neck indent**.
- **Tail fin:** an extension of the spine that continues the body curve; it moves with the body. No fin rays or "hairs". The dorsal fin sits exactly on the spine and only moves with the body.
- **Wake:** diverging lines on each side (up to 3 per side), like a boat parting the water. Generation:
  - Emission points come from a smoothed head path (`this.sm`, an exponential moving average) with sideways normals from the steady heading `this.angle`.
  - Spreading speed uses the cruise speed, not the thrust-pulsed speed, so the lines don't go wavy.
  - Three tiers: bow (shoulders), stern (tail root) and mid-body. Each has a time delay, a start width `start` (bow 0.85, others 0.5 of body width, so lines start just inside the body), a fade-in time and a speed rank. Different ranks make the lines drift apart as they spread.
  - Lines are smoothed (`smoothLine`) and drawn as **continuous ribbons**, so the short segments they're built from must never be visible. The WebGL strip follows the same curve as the canvas version (quadratic segments through the midpoints of the smoothed points). The glow is a stepped falloff (`WAKE_LAYERS`), brightest line wins where they cross.
- **Soft colour trail** (optional, default 50%): built from the same wake points along the wake centre, starting when the rearmost lines start, so it always sits exactly between them.

- **Mouse:** koi steer around a recently moved cursor like around another koi. When the cursor touches a body (any spine point), the koi darts off: a speed burst, turning sideways and forward, never fully around. The escape heading is chosen once and held, and further touches are ignored for 1.15 s. A new startle within 2.5 s keeps turning the same way, or darts straight on if the cursor is now on the other side. A cursor sweeping over the body therefore gives one clean escape, not a zigzag. A cursor that hasn't moved for ~2 s is ignored, so a resting cursor doesn't fence off part of the pond.
- **Food:** a click (not on the panel or gear) drops 5–8 warm pellets:
  - They fall in (large and faint → small and bright), scatter out a little, then drift and bob.
  - Uneaten pellets sink (shrink and fade) after 30 s.
  - Koi sense food within `foodRange`, which grows over ~3 s from the drop, so near koi react first. Each koi reacts after a short individual delay, sticks with its pellet unless another is much closer, and hurries (or slows to turn when the pellet is beside it, so it doesn't circle).
  - A pellet is eaten when it touches the snout tip (`Fish.mouth()`) or the side of the head. It's then pulled into the mouth and shrinks away there, so it never vanishes before the koi reaches it. Koi rush at up to 2.6× speed toward food ahead of them.
  - Startles override food.
  - Drawn as kind 4 in the koi shader, under the koi; the canvas fallback draws it too.
  - The click also sends out a **drop wave**: a leading ring and two fainter ones behind it, spreading at constant speed (~0.1 × screen size per second), widening and fading over 2.6 s (`ripples`, at most `MAX_RIPPLES` = 8). Pale aqua light, drawn as kind 5 in the koi shader under the food and koi, and added as light (alpha 0), so it doesn't darken the wake. As the front passes, particles are pushed outward and sparkle in its tone (`uRip` in `PUVS`). The canvas fallback strokes the rings. Measured cost: none (8 waves at once, uncapped 4K).
- **Particles:** faint dust drifting on a slow, coherent water flow, with a gentle twinkle (nothing static). Each particle also does a slow random walk (its direction turns smoothly, value noise per particle), which spreads particles back into the paths koi cleared. Speed = "Paths fill back in" (0–100% in 0.5 steps, default 12.5%). Measured: at 50% a cleared path is 60% refilled after 5 s and full after ~15 s; at 100% full after 5 s; at 0% it never refills.
  - Within 0.3 body lengths of a koi (measured to a chain of capsules from snout to tail fin tip), a particle's velocity is steered to push it aside and drag it along a little. Water drag then lets it settle where it ended up; it doesn't spring back.
  - Within 0.75 body lengths it lights up in that koi's colour (glow by proximity), then fades over ~1.5 s, like bioluminescent plankton.
  - The wake glows too: particles inside a wake's V or within 0.6 body lengths outside it light up, as bright as the wake is there (so fading with distance from the koi), up to ~0.9 × "Wake brightness"/55%. The koi clears the young part of its V itself, so mostly the particles lining the wake light up.
  - Particles wrap around just off screen. The particle clock (`partTime`) wraps every hour, because float32 time on the GPU would turn jerky after weeks of 24/7 running.
  - Settings: "Floating particles" on/off, "Particle density" (5–100%) and "Particle brightness" (20–300%, default 150%, scales resting and lit brightness), "Paths fill back in".
- **Wallpaper Engine** forwards mouse moves and clicks only when the user has mouse input enabled for wallpapers.

## Tried and rejected (don't reintroduce)
- Video wallpaper (compression artefacts on black, visible loop seam).
- Thick glowing ink trail as the main effect; circular ripple rings as the koi's wake (they're fine as the one-off click effect).
- Head-driven wiggle, which made the front move more than the tail.
- Tail fin flutter independent of the body; fin rays.
- A separate "glide spine" for wake emission: it caused abrupt line starts, a lagging trail ahead of the koi, and lines stopping and starting in turns. Fold-trimming of inner wake lines had the same stop/start problem.
- Wake lines drawn as many short strokes (visible segments).
- Eyeballs visible from above; bulbous head; a neck indent.
- WebGL wake with additive blending and a per-line depth trick to stop self-overlap: it produced dark notches where a line loops tightly. MAX blending solves it.
- Canvas wake with plain `source-over` sorted by brightness: dimmer lines cut dark notches through brighter ones where they cross.

## Testing
- **Test with the default configuration** (the user's target): 12 koi, size 20%, turning 20%, wake angle 10°, wake length 12 s, wake colour 100%, soft trail 50%, 60 fps cap, at 4K. Also check higher koi counts (30, 60): the user wants as many koi as possible.
- URL parameters: `?seed=N` (deterministic), `&warmup=S` (simulate S seconds before the first frame), `&still=1` (no animation loop), `&fish=N` (max 60), `&fps=1` (forces the FPS counter on, even in Wallpaper Engine), `&gl=0` (force the canvas fallback, for A/B comparison).
- The FPS counter (top left) shows by default in a browser; F toggles it (click into the page first). Wallpaper Engine switches it off on load, because static text is bad for OLEDs.
- Screenshots must capture the composited page, e.g. headless Chrome `--screenshot` or DevTools `Page.captureScreenshot`. Compare WebGL against `?gl=0` zoomed in.
- Also test the live loop without `warmup`/`still`, e.g. with real mouse events through DevTools `Input.dispatchMouseEvent`. Scripted `step()` calls hide timing issues: the first animation frame can have a timestamp before `start()`, so `step()` clamps `dt` to ≥ 0. A negative dt once broke every koi (NaN positions).
- After changing `fishSize` in a script, call `step()` a few hundred times before rendering. The spine keeps its old spacing until the koi swims, and the WebGL body assumes the current spacing.
- Performance testing: measure Chrome's CPU per process (renderer and GPU process) at the frame cap, and uncapped throughput with `--disable-gpu-vsync --disable-frame-rate-limit`. JavaScript time per frame alone is misleading: much of the cost is in the GPU process, and a cross-canvas `drawImage` moves flush time into JavaScript.
- `__ck.gl.particleState()` reads the particle state back from the GPU (8 floats each: x, y, vx, vy, glow, hue cos, hue sin, seed). Particles only advance when `render()` runs after `step()`.
- `window.__ck` exposes `step(dt)`, `render()`, `S` (settings), `applySetting(key)`, `fishes()`, `dropFood(x, y)` and `addRipple(x, y)` (device pixels) for scripted screenshots and frame capture.
- Wallpaper Engine import: open `index.html` via **Create Wallpaper** in the Wallpaper Engine editor.
