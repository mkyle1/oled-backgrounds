# Three Bodies: OLED wallpaper for Wallpaper Engine

A simple 2D neon simulation of the three-body problem. User's request: "simple", 2D, neon, with the widest orbit reaching close to the edges of the screen.
Built as a Wallpaper Engine **web wallpaper**: `index.html` (one self-contained file, no dependencies) + `project.json`. The settings list, panel, frame cap, loop and Wallpaper Engine hooks work as in `rainbow-kois` (see `../rainbow-kois/CLAUDE.md` for their rules).

## How it works
- **Gravity** (`deriv`, `advance`): Newton in the plane, RK4 in fixed ticks with smaller steps inside a tick when bodies are close, slightly softened (`EPS2`). `advance` depends only on the state. Keep it that way: the motion is chaotic, and the planner relies on a system running again exactly as it was simulated ahead. For the same reason turning and scaling to the screen happen only when drawing (`sx`, `sy`), never in the state.
- **Planner** (`planner`, `judge`): these systems end with one body flung out. Random systems are simulated up to that point, about 1 ms per frame, while the current one plays. The best is kept: widest orbits near all four edges (turned to fit), 45-240 s long, not just a tight pair spinning. Scale = widest orbit / setting "Orbit size". `rate` gives every system the same typical speed on the screen (`PACE`).
- **End**: when a body leaves the screen, the others fade out (`END_T`) and the next system fades in after `PAUSE`, in another colour trio (`TRIOS`). The old trails age out normally.
- **Click** (`push`): up to 48 slightly different pushes are simulated ahead, and the one that keeps all bodies on the screen longest is used. Some clicks still end the system within seconds.
- **Trails**: points are added where the line bends, also inside a tick (`mark`, `at`: Hermite curve). Drawn as capsules with MAX blending: no seams at the joints, and spots passed many times don't burn out to white. Bodies are added on top.

## Measured
- 40 systems in a row (16:9, orbit size 93%): 54-164 s long; the widest orbit reached 87-93% of the half width and of the half height; energy error below 0.1%.
- Wear over 1 simulated hour (640x360, sampled every second, linear light, 100% = constant full white): screen average 0.26%, most-used spot (5x5 px) 1.6%, 88% of pixels exactly black.
- 4K on an RTX 5080, simulation + drawing + GPU: 0.4 ms median, 0.6 ms at the 95th percentile. A click takes up to 4 ms.

## Rules
- Background exactly `#000`; nothing static (gear only while the mouse moves; FPS counter off in Wallpaper Engine).
- Colours stay saturated; white only in the middle of the bodies.
- Every setting lives once in `DEFS` (between `/*DEFS*/` and `/*END*/`); run `node genproj.js` after changing it. Bump `STORE` when the meaning of saved settings changes.

## Testing
- URL parameters: `?seed=N`, `&warmup=S` (default 6), `&still=1`.
- `window.__tb`: `step(dt)`, `render()`, `S`, `applySetting(key)`, `cur`, `systems`, `planner`, `push(x, y)` (screen heights from the centre, y up), `energy(state, masses)`.
