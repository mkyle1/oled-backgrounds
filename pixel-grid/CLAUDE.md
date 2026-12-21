# Pixel Grid: OLED wallpaper for Wallpaper Engine

The whole screen is a grid of big square "pixels", about 32 x 18, that light up under the mouse. User's request: cells light up when the mouse is over them; after 2 minutes without mouse movement flash all pixels once, then switch all of them off; grid lines between the pixels only if they can be made OLED-safe, otherwise lines only where a lit neighbour's light hits them.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json` + `preview.jpg`. The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois` (see `../rainbow-kois/CLAUDE.md` for their rules).

## How it works
- **Grid** (`layout`, `place`): square cells, `cols` across (setting), as many rows as fit, centred. One extra ring of cells is kept around it for the slivers that show while the grid shifts. Cell (i, j), i in -1..cols, j in -1..rows, is stored at `(j + 1) * NX + i + 1`.
- **Cells**: energy `E` (0..1), colour `R/Gc/B` (linear), fade time `F`. `light(k, a, rgb, fade)` raises a cell and blends in the new colour. The cursor's cell stays at full energy and breathes ±12%; every cell the cursor jumped over between two mouse events is lit too. Energy falls to 5% after the fade time, then snaps to exactly 0.
- **Colour**: `hue(i, j)` turns with time ("Colour cycle speed") and runs across the screen ("Rainbow across the screen"); squared in linear light for pure neon.
- **Click**: a ring runs out at 14 cells/s and lights the cells it passes, weaker as it grows. Those cells fade in 0.3 s, so it reads as a ring.
- **Drawing**: one full-screen shader pass; cell light comes in an RGBA16F texture (8-bit would show steps in the fade). Each screen pixel looks at its cell and the 8 around it: the lit face, glow of lit cells into the gaps and onto neighbours, and a bright rim on the edges of an unlit cell that face a lit one (the outline is brightest on the side facing the light). Clamped keeping the hue (no white burn-out), sRGB, dither only above zero.
- **Idle** (`state`: on / flash / off): after "Flash and switch off after" (default 120 s) without mouse movement, every cell flashes once at 60% in its rainbow colour (rise 0.12 s, fall 0.7 s); at the peak all energy is cleared underneath, so it ends fully black. In `off` nothing is drawn (one black frame, then `render` returns early) until the mouse moves or clicks. The idle timer counts simulated time, so it pauses while Wallpaper Engine pauses the wallpaper.

## OLED-safe grid lines
Static lines would wear the same pixels all day, so the lines are:
- only drawn while the mouse is in use (state `on`): they fade in over 1.5 s and out with the idle flash, so they're never on for more than 2 minutes after the last movement;
- dim (at most 5% linear at 100%, default 35%) with a slow band of light running over them, so they never stand still;
- shifted together with the whole grid by up to 14% of a cell, along slow sine paths (7 and 11 minutes, from the wall clock, so restarts don't always start at the same spot): the wear of the lines spreads over a band several times their width. Setting "Shift the grid very slowly" (on by default). The shift is far too slow to see (about 0.1 px/s at 1080p).
With lines set to 0% there are no lines at all, only the neighbour light.

## Measured
- Step (cells, ripple, upload data): 0.015 ms at 32 x 18.
- After the flash, the screen is exactly `#000` and no frames are drawn.

## Rules
- Background exactly `#000`; nothing static (gear only while the mouse moves; FPS counter off in Wallpaper Engine).
- Colours stay saturated; no white.
- Every setting lives once in `DEFS` (between `/*DEFS*/` and `/*END*/`); run `node genproj.js` after changing it. Bump `STORE` when the meaning of saved settings changes.
- `preview.jpg` is made by hand (the build script's own preview would be black, since nothing is lit without a mouse): open `index.html?demo=1&still=1` at 1280 x 720 and capture it.

## Testing
- URL parameters: `?demo=1` (a cursor path that just swept across, lines on), `&still=1` (no animation loop).
- `window.__pg`: `step(dt)`, `render()`, `S`, `applySetting(key)`, `move(x, y)`, `click(x, y)`, `leave()` (device px), `state`, `E`, `C`, `cols`, `rows`.
