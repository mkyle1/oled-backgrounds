# Chroma Koi: OLED wallpaper for Wallpaper Engine

A colour-shifting koi seen from above, gliding through pure black and leaving a boat-style V wake.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json` + `preview.jpg`.

## Rendering architecture
- Two stacked full-screen canvases:
  - `#gl` (WebGL2, bottom): black background, all wake lines and the soft colour trail.
  - `#c` (canvas 2D, top, transparent): the koi bodies, fins and their `shadowBlur` glow.
- **WebGL wake** (`createWakeGL`): every wake line of every koi is one triangle strip, and all strips go out in ONE draw call. The fragment shader computes the stepped glow falloff (`WAKE_LAYERS`) and the HSL colour per pixel, with 1px analytic anti-aliasing at each step. Blending is **MAX** ("brightest wins"), which is native on the GPU. A line folding onto itself never doubles up, and where lines cross the brighter one shows. The soft trail is the blurred low-res 2D trail canvas uploaded as a texture each frame and drawn with MAX.
- **Canvas fallback** (`drawWater`/`ribbon`/`prepSection`): used when WebGL2 is unavailable, while the GPU context is lost, or with `?gl=0`. Then `#c` is opaque and draws everything. It looks the same as the WebGL path (the nested glow layers drawn with `lighten`), but costs several times more per koi. Keep it working: it's the A/B reference and the safety net.
- **GPU context loss** (driver updates, sleep; certain for a 24/7 wallpaper) is handled. While the context is lost, frames use the canvas fallback, and the WebGL resources are rebuilt on `webglcontextrestored`. Tested with `WEBGL_lose_context`.
- `Fish.collectLines` builds the wake lines (smoothed crest points with `L`, `h`, `hw`) once per frame; both renderers consume them.

## Hard requirements
- OLED-friendly: the background must be exactly `#000`. Max blending on black is used so faded things reach true black. Nothing on screen may stay still; the settings gear only shows while the mouse moves.
- Must look sharp at 4K and stay cheap to render. Measure before and after any change that might be expensive (see Testing); several "obvious" optimisations here turned out slower (see Performance rules).
- Every slider is defined once in the `DEFS` array (between `/*DEFS*/` and `/*END*/`). That list builds both the in-page settings panel and the Wallpaper Engine properties. After changing `DEFS`, run `node genproj.js` to regenerate `project.json`. `genproj.js` evaluates only the text between the markers, so `DEFS` must not reference constants defined elsewhere.
- When the meaning of saved settings changes, bump the localStorage key (`chromakoi.settings.vN`; currently v5).

## Performance rules (it runs 24/7)
- **Exactly one animation loop.** Always start it through `start()`, which does nothing while a frame is already requested. Never call `requestAnimationFrame(loop)` anywhere else: Wallpaper Engine can call `setPaused(false)` repeatedly, and each extra loop used to add a full render per refresh.
- **Frame rate limit** (`fpsCap`, default 60; the lower of it and Wallpaper Engine's global FPS wins). The loop draws on every k-th screen refresh, with k chosen per screen (60 → 60 Hz: 60, 120 Hz: 60, 144 Hz: 72, 165 Hz: 55). This keeps frame spacing perfectly even. Don't switch to a time-based limit: those drop a frame every few seconds when the screen isn't exactly 60 Hz.
- **Overall brightness**: 2D colours go through `hsl()`/`hslRGB()`, which apply it; the WebGL shader gets it as `uBright`. Don't use CSS `filter` on a canvas: that adds a full-screen pass every frame.
- **Canvas 2D cost is per draw call**, not per pixel: covered area and outline detail barely matter, the number of fills and gradient colour stops does. Hence the WebGL wake. Measured at 4K, 12 koi, 60 fps cap: canvas wake ~79% of a core (renderer + GPU process), WebGL wake ~45%. Uncapped: 12 koi 206 → 400 fps, 1 koi 2650 → 4200 fps.
- What's left per koi: building wake vertices in JS (`collectLines`, `addLine`) and the 2D body (~21 fills: the 18 stacked highlight layers, fins, patches). Moving the body to WebGL would be the next step if more is needed.
- **Body glow uses `shadowBlur`**; the "Body glow" slider (0–200%, 0 = off) scales the shadow's opacity, and above 100% also its radius. The intensity has no measurable cost. `shadowBlur` measured cheapest: about 0.07 ms per frame at 4K, because Chrome blurs large shadows at reduced resolution internally. Hand-made alternatives were worse: a low-res glow canvas cost about 0.33 ms per frame plus extra CPU, and `ctx.filter` blur about 0.54 ms.
- Canvas fallback specifics: few gradient colour stops, chosen adaptively (`prepSection`: add a stop where straight-line blending is furthest off, until within `STOP_TOL`; at most `RIBBON_STOPS`). Lines are split where they bend more than ~53°, and sections fully off-screen are skipped. `lighten` per shape is slow in canvas, because the GPU can't do it natively and Chrome copies the destination for every shape. An additive variant was faster, but crossing lines then looked different and it showed gradient dither, so the fallback keeps `lighten` for an identical look.
- The head outline shape is precomputed once (`HEAD`). `Fish.pose()` computes the frame's body geometry; `bodyPath()` and `along()` use it.
- Koi-to-koi avoidance in `update` costs <1% of frame time; a toggle to switch it off would not save anything.
- `resize()` redraws at once, because resizing clears the canvases and a paused wallpaper would otherwise go blank.
- Pausing when covered is done by Wallpaper Engine's own Performance settings ("Other application maximized / fullscreen → Pause"), which then call `setPaused`.

## How things work now (all agreed with the user, keep unless asked)
- **Swimming:** the head travels on a smooth path (no head wiggle). A wave runs head-to-tail with amplitude growing toward the tail (applied when drawing, in `pose()`). Each tail beat gives a small thrust pulse, and the beat rate scales with speed. "Body swing" sets the wave amplitude.
- **Body:** one continuous outline from snout to tail; the head is sampled as part of the same curve. The head tapers to a slightly pointed but rounded snout, modelled on a real koi photo seen from above. Eye bulges are small swellings in the outline, in the body colour, with **no visible eyeballs**. Width only ever grows from snout to body (monotonic clamp), so there is **no neck indent**.
- **Tail fin:** an extension of the spine that continues the body curve; it moves with the body. No fin rays or "hairs". The dorsal fin sits exactly on the spine and only moves with the body.
- **Wake:** diverging lines on each side (up to 3 per side), like a boat parting the water. Generation:
  - Emission points come from a smoothed head path (`this.sm`, an exponential moving average) with sideways normals from the steady heading `this.angle`.
  - Spreading speed uses the cruise speed, not the thrust-pulsed speed, so the lines don't go wavy.
  - Three tiers: bow (shoulders), stern (tail root) and mid-body. Each has a time delay, a start width `start` (bow 0.85, others 0.5 of body width, so lines start just inside the body), a fade-in time and a speed rank. Different ranks make the lines drift apart as they spread.
  - Lines are smoothed (`smoothLine`) and drawn as **continuous ribbons**, so the short segments they're built from must never be visible. The WebGL strip follows the same curve as the canvas version (quadratic segments through the midpoints of the smoothed points). The glow is a stepped falloff (`WAKE_LAYERS`), brightest line wins where they cross.
- **Soft colour trail** (optional, default 0): built from the same wake points along the wake centre, starting when the rearmost lines start, so it always sits exactly between them.

## Tried and rejected (don't reintroduce)
- Video wallpaper (compression artefacts on black, visible loop seam).
- Thick glowing ink trail as the main effect; circular ripple rings.
- Head-driven wiggle, which made the front move more than the tail.
- Tail fin flutter independent of the body; fin rays.
- A separate "glide spine" for wake emission: it caused abrupt line starts, a lagging trail ahead of the koi, and lines stopping and starting in turns. Fold-trimming of inner wake lines had the same stop/start problem.
- Wake lines drawn as many short strokes (visible segments).
- Eyeballs visible from above; bulbous head; a neck indent.
- WebGL wake with additive blending and a per-line depth trick to stop self-overlap: it produced dark notches where a line loops tightly. MAX blending solves it.
- Canvas wake with plain `source-over` sorted by brightness: dimmer lines cut dark notches through brighter ones where they cross.

## Testing
- URL parameters: `?seed=N` (deterministic), `&warmup=S` (simulate S seconds before the first frame), `&still=1` (no animation loop), `&fish=N`, `&fps=1` (forces the FPS counter on, even in Wallpaper Engine), `&gl=0` (force the canvas fallback, for A/B comparison).
- The FPS counter (top left) shows by default in a browser; F toggles it (click into the page first). Wallpaper Engine switches it off on load, because static text is bad for OLEDs.
- Screenshots must capture the composited page (both canvases), e.g. headless Chrome `--screenshot` or DevTools `Page.captureScreenshot`; `#c` alone only holds the koi.
- Performance testing: measure Chrome's CPU per process (renderer and GPU process) at the frame cap, and uncapped throughput with `--disable-gpu-vsync --disable-frame-rate-limit`. JavaScript time per frame alone is misleading: much of the cost is in the GPU process, and a cross-canvas `drawImage` moves flush time into JavaScript.
- `window.__ck` exposes `step(dt)`, `render()`, `S` (settings), `applySetting(key)` and `fishes()` for scripted screenshots and frame capture.
- Wallpaper Engine import: open `index.html` via **Create Wallpaper** in the Wallpaper Engine editor.
