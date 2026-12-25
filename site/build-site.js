#!/usr/bin/env node
// Builds the gallery site (https://mkyle1.github.io/oled-backgrounds/) from this repo into a folder:
//
//   node site/build-site.js --out <folder>
//
//   <folder>/index.html            the gallery (generated from site/wallpapers.json + each wallpaper's project.json)
//   <folder>/<id>/index.html       each wallpaper, live
//   <folder>/downloads/<id>.zip    each wallpaper packaged for Wallpaper Engine (build-wallpaper.js + the poster as preview.jpg)
//   <folder>/previews/<id>.mp4|jpg preview clip and poster, copied from site/previews/ (recorded by site/capture-previews.js)
//   <folder>/favicon.svg
//
// GitHub Actions runs this on every push to main and publishes the result (.github/workflows/pages.yml).
// To add a wallpaper to the gallery: add it to site/wallpapers.json, record its preview
// (node site/capture-previews.js <id>, which writes to site/previews/), commit both and push.
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '..');

const args = process.argv.slice(2), oi = args.indexOf('--out');
if (oi < 0) { console.error('usage: node site/build-site.js --out <folder>'); process.exit(1); }
const OUT = path.resolve(args[oi + 1]);
const list = JSON.parse(fs.readFileSync(path.join(__dirname, 'wallpapers.json'), 'utf8'));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const kb = n => n < 1024 * 1024 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const SITE = 'https://mkyle1.github.io/oled-backgrounds/';

// ---- preview clips and posters, recorded into site/previews/ ----
const PREV = path.join(__dirname, 'previews');
fs.mkdirSync(path.join(OUT, 'previews'), { recursive: true });
if (fs.existsSync(PREV) && PREV !== path.join(OUT, 'previews'))
  for (const f of fs.readdirSync(PREV)) fs.copyFileSync(path.join(PREV, f), path.join(OUT, 'previews', f));

// ---- wallpapers and downloads ----
fs.mkdirSync(path.join(OUT, 'downloads'), { recursive: true });
for (const w of list) {
  const src = path.join(ROOT, w.id);
  fs.mkdirSync(path.join(OUT, w.id), { recursive: true });
  fs.copyFileSync(path.join(src, 'index.html'), path.join(OUT, w.id, 'index.html'));
  const pj = JSON.parse(fs.readFileSync(path.join(src, 'project.json'), 'utf8'));
  w.settings = Object.keys(pj.general.properties).filter(k => k !== 'schemecolor').length;
  // Wallpaper Engine package: the repo's own build script, with the gallery's poster as its preview image
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-'));
  execFileSync(process.execPath, [path.join(ROOT, 'build-wallpaper.js'), w.id, '--no-preview', '--out', tmp], { stdio: 'pipe' });
  const poster = path.join(OUT, 'previews', w.id + '.jpg');
  if (fs.existsSync(poster)) fs.copyFileSync(poster, path.join(tmp, w.id, 'preview.jpg'));
  const zip = path.join(OUT, 'downloads', w.id + '.zip');
  fs.rmSync(zip, { force: true });
  // zip where it exists; on Windows without it, the bsdtar that ships with Windows 10+ writes zips too
  try { execFileSync('zip', ['-q', '-r', '-X', zip, w.id], { cwd: tmp, stdio: 'pipe' }); }
  catch (e) { if (e.code !== 'ENOENT') throw e; execFileSync(process.platform === 'win32' ? path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe') : 'tar', ['-a', '-c', '-f', zip, w.id], { cwd: tmp, stdio: 'pipe' }); }
  fs.rmSync(tmp, { recursive: true, force: true });
  w.zipSize = kb(fs.statSync(zip).size);
  w.hasClip = fs.existsSync(path.join(OUT, 'previews', w.id + '.mp4'));
}

// ---- the page ----
const byNew = [...list].sort((a, b) => b.added.localeCompare(a.added));
const feat = byNew[0];
const video = (w, cls, lazy) => w.hasClip
  ? `<video class="${cls}" muted loop playsinline preload="none" poster="previews/${w.id}.jpg" ${lazy ? 'data-src' : 'src'}="previews/${w.id}.mp4" aria-hidden="true"></video>`
  : `<img class="${cls}" src="previews/${w.id}.jpg" alt="">`;
const card = w => `
      <article class="card" style="--ac:${esc(w.accent)}">
        <a class="media" href="${w.id}/" aria-label="Open ${esc(w.title)} live">
          ${video(w, 'clip', true)}
          ${w === feat ? '<span class="badge">New</span>' : ''}
        </a>
        <div class="body">
          <h2><a href="${w.id}/">${esc(w.title)}</a></h2>
          <p class="tag">${esc(w.tagline)}</p>
          <p class="desc">${esc(w.description)}</p>
          <ul class="hints">${w.interact.map(t => `<li>${esc(t)}</li>`).join('')}</ul>
          <div class="actions">
            <a class="btn primary" href="${w.id}/">Open live</a>
            <a class="btn" href="downloads/${w.id}.zip" download>Download <span class="size">${w.zipSize}</span></a>
          </div>
          <p class="meta">${w.settings} settings · Wallpaper Engine ready</p>
        </div>
      </article>`;

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>OLED Backgrounds: live wallpapers on true black</title>
<meta name="description" content="Real-time animated wallpapers made for OLED screens: jellyfish, koi, black holes, colliding stars, liquid metal, duck tracks and more, glowing on pure black. Watch them in the browser or install them in Wallpaper Engine.">
<meta name="theme-color" content="#000000">
<meta property="og:title" content="OLED Backgrounds">
<meta property="og:description" content="Live wallpapers on true black, for OLED screens and Wallpaper Engine.">
<meta property="og:image" content="${SITE}previews/${feat.id}.jpg">
<link rel="canonical" href="${SITE}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sora:wght@500;600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
  :root { color-scheme: dark; --ink: #ececec; --mut: #9b9b9b; --line: #1b1b1b; --card: #060606; }
  * { box-sizing: border-box; min-width: 0; }
  html { scroll-behavior: smooth; scroll-padding-top: 24px; }
  body { margin: 0; background: #000; color: var(--ink); font: 16px/1.6 Inter, system-ui, -apple-system, "Segoe UI", sans-serif; overflow-x: clip; }
  a { color: inherit; }
  h1, h2, h3 { font-family: Sora, Inter, system-ui, sans-serif; font-weight: 600; margin: 0; }
  .wrap { max-width: 1240px; margin: 0 auto; padding: 0 clamp(16px, 4vw, 40px); }
  :focus-visible { outline: 2px solid var(--ac, #ff8a3d); outline-offset: 3px; border-radius: 6px; }

  /* header */
  .top { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding-top: 22px; padding-bottom: 22px; }
  .mark { display: flex; align-items: center; gap: 10px; text-decoration: none; font: 600 17px/1 Sora, sans-serif; letter-spacing: -.01em; }
  .mark svg { width: 26px; height: 26px; }
  .top nav { display: flex; gap: 22px; font-size: 15px; }
  .top nav a { text-decoration: none; color: var(--mut); }
  .top nav a:hover { color: var(--ink); }

  /* hero: the newest wallpaper, playing */
  .hero { display: grid; grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); gap: clamp(24px, 4vw, 56px); align-items: center; padding-top: clamp(20px, 5vw, 64px); padding-bottom: clamp(48px, 7vw, 96px); }
  .hero h1 { font-size: clamp(34px, 5vw, 52px); line-height: 1.05; letter-spacing: -.02em; }
  .hero .lede { color: #c9c9c9; font-size: 17px; max-width: 34em; margin: 20px 0 28px; }
  .count { color: var(--mut); font-size: 15px; margin: 0 0 14px; }
  .count b { color: var(--ink); font-weight: 600; }
  .hero-media { position: relative; display: block; border-radius: 18px; overflow: hidden; aspect-ratio: 16 / 9; background: #000;
    box-shadow: 0 0 0 1px #1d1d1d, 0 30px 120px -40px var(--ac); }
  .hero-media video, .hero-media img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .hero-media .label { position: absolute; left: 16px; bottom: 14px; font-size: 14px; color: #fff; background: rgba(0, 0, 0, .55);
    padding: 6px 12px; border-radius: 999px; backdrop-filter: blur(6px); }
  .hero-media .label b { color: var(--ac); font-weight: 600; }

  /* buttons */
  .actions, .cta { display: flex; flex-wrap: wrap; gap: 10px; }
  .btn { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 18px; border-radius: 999px; text-decoration: none;
    font-weight: 600; font-size: 15px; border: 1px solid #2a2a2a; color: var(--ink); transition: border-color .2s, background .2s; }
  .btn:hover { border-color: #4a4a4a; background: #0d0d0d; }
  .btn.primary { background: var(--ac, #ff8a3d); border-color: transparent; color: #000; }
  .btn.primary:hover { filter: brightness(1.1); background: var(--ac, #ff8a3d); }
  .btn .size { font-weight: 400; color: var(--mut); font-size: 13px; }

  /* the gallery */
  .section-head { display: flex; align-items: baseline; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 26px; }
  .section-head h2 { font-size: clamp(26px, 3.4vw, 36px); letter-spacing: -.015em; }
  .section-head p { color: var(--mut); margin: 0; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr)); gap: 28px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 18px; overflow: hidden; display: flex; flex-direction: column;
    transition: border-color .3s, box-shadow .3s; }
  .card:hover { border-color: color-mix(in srgb, var(--ac) 45%, #1b1b1b); box-shadow: 0 20px 80px -50px var(--ac); }
  .media { position: relative; display: block; aspect-ratio: 16 / 9; background: #000; overflow: hidden; }
  .media .clip { width: 100%; height: 100%; object-fit: cover; display: block; transition: transform .6s ease; }
  .card:hover .clip { transform: scale(1.03); }
  .badge { position: absolute; top: 12px; left: 12px; font-size: 13px; font-weight: 600; color: #000; background: var(--ac); padding: 3px 10px; border-radius: 999px; }
  .body { padding: 22px 22px 20px; display: flex; flex-direction: column; flex: 1; }
  .body h2 { font-size: 23px; letter-spacing: -.01em; }
  .body h2 a { text-decoration: none; }
  .tag { margin: 2px 0 12px; color: var(--ac); font-weight: 500; }
  .desc { margin: 0 0 14px; color: #c4c4c4; font-size: 15px; }
  .hints { list-style: none; margin: 0 0 20px; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .hints li { font-size: 13px; color: #d6d6d6; border: 1px solid #232323; border-radius: 999px; padding: 3px 10px; }
  .card .actions { margin-top: auto; }
  .meta { margin: 14px 0 0; font-size: 13px; color: var(--mut); }

  /* how to use */
  .use { padding-top: clamp(64px, 8vw, 110px); }
  .steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr)); gap: 28px; }
  .step { border-top: 1px solid #262626; padding-top: 20px; }
  .step h3 { font-size: 19px; margin-bottom: 10px; }
  .step p, .step li { color: #c4c4c4; font-size: 15px; }
  .step ol { padding-left: 20px; margin: 0; }
  .step li + li { margin-top: 6px; }
  code { font: 13px/1.4 ui-monospace, Consolas, monospace; background: #111; border: 1px solid #222; padding: 1px 5px; border-radius: 5px; overflow-wrap: anywhere; }
  kbd { font: 600 12px/1 ui-monospace, Consolas, monospace; border: 1px solid #333; border-bottom-width: 2px; padding: 2px 6px; border-radius: 5px; }

  footer.wrap { margin-top: clamp(64px, 8vw, 110px); padding-top: 26px; padding-bottom: 40px; border-top: 1px solid #161616; color: #777; font-size: 14px;
    display: flex; justify-content: space-between; gap: 16px; flex-wrap: wrap; }

  @media (max-width: 900px) {
    .hero { grid-template-columns: 1fr; }
    .hero-media { order: -1; }
  }
  @media (max-width: 520px) { .top nav { display: none; } }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } .media .clip, .card, .btn { transition: none; } }
</style>
</head>
<body>
  <header class="top wrap">
    <a class="mark" href="./"><svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#000" stroke="#2a2a2a"/><circle cx="12" cy="13" r="4.5" fill="#5ec8ff"/><circle cx="21" cy="19" r="3" fill="#ff8a3d"/><circle cx="22" cy="10" r="1.6" fill="#c78bff"/></svg>OLED Backgrounds</a>
    <nav><a href="#wallpapers">Wallpapers</a><a href="#use">How to use</a><a href="/">More projects</a></nav>
  </header>

  <main>
    <section class="hero wrap" style="--ac:${esc(feat.accent)}">
      <div>
        <p class="count"><b>${list.length} live wallpapers</b> · real-time WebGL</p>
        <h1>Living light on true black</h1>
        <p class="lede">Animated wallpapers made for OLED screens. The background is pure black, so every pixel that isn't glowing stays switched off. Watch them right here in the browser, or install them in Wallpaper Engine.</p>
        <div class="cta"><a class="btn primary" href="#wallpapers">Browse wallpapers</a><a class="btn" href="${feat.id}/">Open ${esc(feat.title)}</a></div>
      </div>
      <a class="hero-media" href="${feat.id}/" aria-label="Open ${esc(feat.title)} live">
        ${video(feat, 'hero-clip', false)}
        <span class="label"><b>New</b> · ${esc(feat.title)}</span>
      </a>
    </section>

    <section id="wallpapers" class="wrap">
      <div class="section-head"><h2>Wallpapers</h2><p>Click a preview to open it live, full screen.</p></div>
      <div class="grid">${byNew.map(card).join('')}
      </div>
    </section>

    <section id="use" class="use wrap">
      <div class="section-head"><h2>How to use them</h2></div>
      <div class="steps">
        <div class="step">
          <h3>In your browser</h3>
          <ol>
            <li>Open a wallpaper and press <kbd>F11</kbd> for full screen.</li>
            <li>Move the mouse to show the settings button, or press <kbd>H</kbd>. Your settings are remembered.</li>
            <li>Works on phones too; touch interactions are limited.</li>
          </ol>
        </div>
        <div class="step">
          <h3>In Wallpaper Engine</h3>
          <ol>
            <li>Download the wallpaper and unzip it into <code>steamapps\\common\\wallpaper_engine\\projects\\myprojects</code>.</li>
            <li>Restart Wallpaper Engine. The wallpaper appears in the Installed tab, with all its settings in the properties panel.</li>
            <li>Turn on mouse input in Wallpaper Engine's settings so the wallpapers react to the cursor and to clicks.</li>
          </ol>
        </div>
        <div class="step">
          <h3>Made for OLED</h3>
          <p>The background is exactly black and nothing on screen stays still: the settings button hides itself when the mouse rests. A frame-rate limit keeps the power draw low; set Wallpaper Engine to pause the wallpaper while another app is full screen.</p>
        </div>
      </div>
    </section>
  </main>

  <footer class="wrap"><span>OLED Backgrounds by <a href="/">mkyle1</a></span><span>Made with Claude</span></footer>

<script>
{
  // play a clip only while it's on screen (and never with reduced motion); load it the first time it's seen
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = document.querySelector('.hero-clip');
  if (hero && hero.play) { if (still) hero.removeAttribute('src'); else { hero.preload = 'auto'; hero.play().catch(() => {}); } }
  const clips = document.querySelectorAll('video.clip');
  if (!still && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        const v = e.target;
        if (e.isIntersecting) { if (!v.src) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause();
      }
    }, { threshold: 0.35 });
    clips.forEach(v => io.observe(v));
  }
}
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'index.html'), html);
fs.writeFileSync(path.join(OUT, 'favicon.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#000"/><circle cx="12" cy="13" r="4.5" fill="#5ec8ff"/><circle cx="21" cy="19" r="3" fill="#ff8a3d"/><circle cx="22" cy="10" r="1.6" fill="#c78bff"/></svg>\n');
console.log('built', OUT, list.map(w => `${w.id} (${w.settings} settings, ${w.zipSize})`).join(', '));
