# oled-backgrounds
Collection of custom OLED desktop backgrounds created using Claude

Watch them live and download them: **https://mkyle1.github.io/oled-backgrounds/**

Each wallpaper lives in its own folder (for example `rainbow-kois/`) as a Wallpaper Engine **web wallpaper**: an `index.html` page plus a `project.json` that describes it to Wallpaper Engine. All backgrounds are pure black (`#000`) with nothing static on screen, so they're safe for OLED displays.

| Folder | Wallpaper |
|---|---|
| [rainbow-kois](rainbow-kois/) | **Chroma Koi**: colour-shifting koi seen from above, gliding through black water with glowing wakes and drifting particles. Click to drop food. Reacts to music: the koi change colour with it, and sounds that stand out (a piano note, a big drop) send raindrops into the pond. |
| [jellyfish](jellyfish/) | **Night Jellyfish**: translucent jellyfish (sea nettles and moon jellies) pulse through dark water, and every pulse sheds glowing vortex rings of particles. Move the cursor to stir the water. |
| [aquarium](aquarium/) | **Night Aquarium** (in progress): a side view into a dark aquarium. It started from the same jellyfish and is growing into a mixed aquarium with fish of many kinds. Fish so far: clownfish, darting about in bursts and leaving zigzag trails of glowing orange swirls, and dark, spotted cleaner fish (plecos) that creep along the edges and whirl up sand. |
| [aquarium-neon](aquarium-neon/) | **Neon Aquarium**: the Night Aquarium with its fish redrawn as glowing neon signs. Clownfish with orange-to-pink outlines and cyan glowing bands dart between the jellyfish, and dim neon cleaner fish with glowing spots creep along the edges. Now and then a huge neon great white cruises through, and all the fish scatter out of its way. |
| [black-hole](black-hole/) | **Black Hole**: a huge black hole made of switched-off pixels with a glowing accretion disk that its gravity bends over and under it. Stars bend into arcs, light trails spiral in, and one to three neon planets at a time circle in on glowing orbit lines, shed sparks and sink into the dark. Click to drop a puff of sparks. |
| [star-collision](star-collision/) | **Star Collision**: two neon stars circle each other, tear glowing gas off one another and collide in a violent explosion with jets, gravitational waves and a shock wave. A nebula is left, with the merged star inside, until a new star races in and it starts again in new colours. Click to stir up stardust. |
| [liquid-metal](liquid-metal/) | **Liquid Metal**: weightless drops of liquid metal float through pure black, seen only by the thin neon reflections on their edges. Now and then two of them touch, snap together and wobble until they rest as one, or a large one stretches to a thread and divides. They bounce off the edges of the screen. The cursor pushes and dents them, a click on one bursts it into two to five that fly apart in all directions. |
| [three-body](three-body/) | **Three Bodies**: three neon bodies pull on each other with real gravity and draw glowing orbits that never repeat and reach almost to the edges of the screen. After a minute or more one of them is flung out, and a new trio begins in new colours. Click to push them. |
| [pixel-grid](pixel-grid/) | **Pixel Grid**: the whole screen is a grid of big square pixels (32 x 18) that light up in neon colours under the mouse and fade out behind it, glowing into the gaps and lighting up the edges of their neighbours. Faint grid lines show while you use the mouse and shift too slowly to see, against burn-in. Click to send a ripple across the grid. After 2 minutes without mouse movement every pixel flashes once and the screen turns fully black. |
| [cymatics](cymatics/) | **Cymatics**: glowing sand on an invisible plate that vibrates to your music. The sand is shaken off wherever the plate moves and gathers on the lines that stay still, drawing a Chladni figure. A held chord draws a figure, a new chord sends the sand streaming across the black into the next one, the beat shakes it and a big drop throws it. Moving sand glows, resting sand dims. In silence a faint hum keeps it slowly drifting. The cursor pushes the sand aside, a click flicks it. |
| [duck-tracks](duck-tracks/) | **Duck Tracks**: invisible neon ducks waddle across the screen, seen only by their glowing cartoon footprints, which fade as they go. They roam the whole screen and stop now and then to look around. Once a minute (adjustable), the roaming ducks gather and write the time in footprints at a random spot, hours in one colour and minutes in the other, then wander off again. Click to scatter crumbs: the ducks hurry over and peck them up. |
| [bioluminescent-tide](bioluminescent-tide/) | **Bioluminescent Tide**: deep open water at night seen from straight above, pure black and full of glowing plankton that lights up only where the water is disturbed. Swells run across the whole screen and light the plankton in moving lines along their steep crests. They peak on the beat of your music, the bass sets their size and a big drop sends a set of bigger ones. Stand-out sounds drop rings of ripples on the sea. Hi-hats make the lit plankton sparkle. Without music the sea stays calm and dark. A click sends a ring of ripples; the cursor can leave a trail of them (off by default). |
| [neon-rain](neon-rain/) | **Neon Rain**: rain on a black window pane at night. The neon city behind the glass is never shown, only seen upside down inside the drops, which act as small lenses with a thin bright rim and a glint. Drops grow, merge and, once heavy enough, let go and zig-zag down, swallowing others and leaving a clear streak and a trail of beads. Reacts to music: the rain follows the loudness, drops let go on the kick, sounds that stand out drop a big splash, hi-hats bring fine mist, and the city lights pulse with the music. Without music a calm drizzle goes on. Drag to wipe the glass, click to tap it. |

## Import a wallpaper into Wallpaper Engine

### What you need
- [Wallpaper Engine](https://store.steampowered.com/app/431960/Wallpaper_Engine/) (Windows, from Steam).
- [Node.js](https://nodejs.org/) 22 or newer, to run the build script.
- Google Chrome or Microsoft Edge (Edge comes with Windows). The script uses it to render a preview image; without it the wallpaper still works but shows no thumbnail.

### Steps
1. **Get the repo.** Clone it (`git clone <repo url>`) or download it as a ZIP and unpack it.
2. **Open a terminal in the repo folder** (the folder with this README and `build-wallpaper.js`).
3. **Build and install the wallpaper:**
   ```
   node build-wallpaper.js rainbow-kois --install
   ```
   This packs the wallpaper into `dist/rainbow-kois/` and copies it into Wallpaper Engine's own projects folder (`...\steamapps\common\wallpaper_engine\projects\myprojects\`). The script finds Wallpaper Engine through Steam, also on other drives. To build every wallpaper in the repo, leave out the folder name.
4. **Open Wallpaper Engine.** The wallpaper now appears in the **Installed** tab, under its title (for example "Chroma Koi (OLED)"). If it isn't listed yet, close Wallpaper Engine completely (also from the system tray) and start it again.
5. **Select it** and click **OK** to apply it.
6. **Adjust it** in the properties panel on the right of the Installed tab (number of koi, size, colours, particles and more). Wallpaper Engine remembers your settings.
7. **Allow mouse input**, for wallpapers that react to the mouse (Chroma Koi: koi dodge the cursor, and a click drops food). Wallpaper Engine only passes mouse moves and clicks to a wallpaper when mouse input is enabled in its settings.
8. **Optional, recommended for a 24/7 wallpaper:** in Wallpaper Engine's settings, on the **Performance** tab, set what happens when another application is maximized or fullscreen to **Pause**. The wallpaper then uses no resources while it's covered.

### Updating a wallpaper
Pull or download the new version of the repo and run step 3 again. It replaces the installed copy; your settings in Wallpaper Engine are kept.

### If something goes wrong
- **"Wallpaper Engine not found"**: tell the script where it is: `node build-wallpaper.js rainbow-kois --install --we-dir "D:\SteamLibrary\steamapps\common\wallpaper_engine"`.
- **No preview image**: the script found no Chrome or Edge. Set `CHROME_PATH` to a Chromium-based browser and run it again. The wallpaper itself works either way.
- **Install by hand instead**: run `node build-wallpaper.js rainbow-kois` (without `--install`), then copy the folder `dist/rainbow-kois` into `<Steam library>\steamapps\common\wallpaper_engine\projects\myprojects\` and restart Wallpaper Engine.

### Script options
```
node build-wallpaper.js [folder ...] [--install] [--we-dir <path>] [--out <path>] [--no-preview] [--refresh-preview]
```
| Option | Does |
|---|---|
| `folder` | Wallpaper folder(s) to build. Default: every folder in the repo that has an `index.html`. |
| `--install` | Also copy the result into Wallpaper Engine's `projects/myprojects` folder. |
| `--we-dir <path>` | Wallpaper Engine's install folder, if it isn't found automatically (or set `WALLPAPER_ENGINE_DIR`). |
| `--out <path>` | Where to put the built wallpapers. Default: `dist/`. |
| `--no-preview` | Don't render a preview image. |
| `--refresh-preview` | Render a new preview image even if the folder has one. |

The script leaves out development files (`*.md`, `genproj.js`, dotfiles, `references/`). If a folder has a `genproj.js`, the script runs it first to regenerate `project.json` from the page's settings.

## Adding a new wallpaper
Make a new folder with:
- `index.html`: the wallpaper page. Wallpaper Engine passes property changes to `window.wallpaperPropertyListener.applyUserProperties`.
- `project.json`: with `"type": "web"`, `"file": "index.html"`, a `"title"` and `"preview": "preview.jpg"`, plus the user-adjustable properties under `general.properties`.
- `preview.jpg` (optional): if it's missing, the build script renders one from the page.

Then build it with `node build-wallpaper.js <folder>`.

## The gallery website
The gallery at https://mkyle1.github.io/oled-backgrounds/ is built from this repo by [site/build-site.js](site/build-site.js). GitHub Actions ([.github/workflows/pages.yml](.github/workflows/pages.yml)) runs it on every push to `main` and publishes the result, so pushing is all it takes to update the site. It lists the wallpapers in [site/wallpapers.json](site/wallpapers.json).

To add a wallpaper to the gallery:
1. Add it to `site/wallpapers.json`.
2. Record its preview clip and poster: `node site/capture-previews.js <folder>`. They are saved to `site/previews/`. This needs Playwright and ffmpeg.
3. Commit both and push.

To check the site locally before pushing: `node site/build-site.js --out _site`, then open `_site/index.html`.
