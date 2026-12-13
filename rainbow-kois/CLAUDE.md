# Chroma Koi: OLED wallpaper for Wallpaper Engine

A colour-shifting koi seen from above, gliding through pure black and leaving a boat-style V wake.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file: canvas 2D, no dependencies) + `project.json` + `preview.jpg`.

## Hard requirements
- OLED-friendly: the background must be exactly `#000`. Additive/max blending is used on black so faded things reach true black. Nothing on screen may stay still; the settings gear only shows while the mouse moves.
- Must look sharp at 4K and stay cheap to render. Heavy effects (blur) run on small low-res canvases only.
- Every slider is defined once in the `DEFS` array (between `/*DEFS*/` and `/*END*/`). That list builds both the in-page settings panel and the Wallpaper Engine properties. After changing `DEFS`, run `node genproj.js` to regenerate `project.json`.
- When the meaning of saved settings changes, bump the localStorage key (`chromakoi.settings.vN`).

## How things work now (all agreed with the user, keep unless asked)
- **Swimming:** the head travels on a smooth path (no head wiggle). A wave runs head-to-tail with amplitude growing toward the tail (applied when drawing, in `draw()`). Each tail beat gives a small thrust pulse, and the beat rate scales with speed. "Body swing" sets the wave amplitude.
- **Body:** one continuous outline from snout to tail; the head is sampled as part of the same curve. The head tapers to a slightly pointed but rounded snout, modelled on a real koi photo seen from above. Eye bulges are small swellings in the outline, in the body colour, with **no visible eyeballs**. Width only ever grows from snout to body (monotonic clamp), so there is **no neck indent**.
- **Tail fin:** an extension of the spine that continues the body curve; it moves with the body. No fin rays or "hairs". The dorsal fin sits exactly on the spine and only moves with the body.
- **Wake:** two diverging lines per side, like a boat parting the water. Generation:
  - Emission points come from a smoothed head path (`this.sm`, an exponential moving average) with sideways normals from the steady heading `this.angle`.
  - Spreading speed uses the cruise speed, not the thrust-pulsed speed, so the lines don't go wavy.
  - Three tiers: bow (shoulders), stern (tail root) and mid-body. Each has a time delay, a start width `start` (bow 0.85, others 0.5 of body width, so lines start just inside the body), a fade-in time and a speed rank. Different ranks make the lines drift apart as they spread.
  - Lines are smoothed (`smoothLine`) and drawn as **continuous filled ribbons with a gradient** (`ribbon()`), so the short segments they're built from must never be visible. The glow is a stepped falloff.
- **Soft colour trail** (optional, default 0): built from the same wake points along the wake centre, starting when the rearmost lines start, so it always sits exactly between them.

## Tried and rejected (don't reintroduce)
- Video wallpaper (compression artefacts on black, visible loop seam).
- Thick glowing ink trail as the main effect; circular ripple rings.
- Head-driven wiggle, which made the front move more than the tail.
- Tail fin flutter independent of the body; fin rays.
- A separate "glide spine" for wake emission: it caused abrupt line starts, a lagging trail ahead of the koi, and lines stopping and starting in turns. Fold-trimming of inner wake lines had the same stop/start problem.
- Wake lines drawn as many short strokes (visible segments).
- Eyeballs visible from above; bulbous head; a neck indent.

## Testing
- URL parameters: `?seed=N` (deterministic), `&warmup=S` (simulate S seconds before the first frame), `&still=1` (no animation loop), `&fish=N`.
- `window.__ck` exposes `step(dt)`, `render()`, `S` (settings), `applySetting(key)` and `fishes()` for scripted screenshots and frame capture.
- Wallpaper Engine import: open `index.html` via **Create Wallpaper** in the Wallpaper Engine editor.
