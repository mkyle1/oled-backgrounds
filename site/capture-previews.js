#!/usr/bin/env node
// Records the gallery's preview clips: for each wallpaper in wallpapers.json, a seamless looping MP4 and a poster
// JPEG. Frames are stepped deterministically (?still=1 and the page's test hooks: step(dt) + render()), so the clip
// is smooth however slow the browser renders, then encoded with ffmpeg; the last second crossfades into the first,
// so the loop has no seam.
//
//   node site/capture-previews.js [--out <folder>] [id ...]
//
// The default folder is site/previews/, which site/build-site.js copies into the site. Commit the new files there.
//
// Needs Playwright (with a Chromium) and ffmpeg on the PATH.
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..');
const W = 960, H = 540, FPS = 30, FADE = 1;      // length: capture.seconds in wallpapers.json, default 7

async function main() {
  const args = process.argv.slice(2);
  const oi = args.indexOf('--out');
  const out = oi < 0 ? path.join(__dirname, 'previews') : path.resolve(args[oi + 1]);
  if (oi >= 0) args.splice(oi, 2);
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, 'wallpapers.json'), 'utf8')).filter(w => !args.length || args.includes(w.id));
  const { chromium } = require('playwright');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  fs.mkdirSync(out, { recursive: true });
  for (const w of list) {
    const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'cap-'));
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const url = pathToFileURL(path.join(ROOT, w.id, 'index.html')).href + '?still=1&seed=' + (w.capture.seed || 7) + (w.capture.query || '');
    await page.goto(url); await page.waitForTimeout(500);
    // warm up (simulation only, rendering every few steps so the particles move too), then the scripted setup
    await page.evaluate(([hook, warm, setup]) => {
      const A = window[hook];
      for (let i = 0; i < warm * 60; i++) { A.step(1 / 60); if (i % 4 === 3) A.render(); }
      if (setup) new Function('A', setup)(A);
    }, [w.capture.hook, w.capture.warmup || 8, w.capture.setup || '']);
    const SECONDS = w.capture.seconds || 7, n = SECONDS * FPS;
    for (let f = 0; f < n; f++) {
      await page.evaluate(([hook, f, ev]) => {
        const A = window[hook];
        if (ev && ev[f]) new Function('A', ev[f])(A);
        A.step(1 / 60); A.step(1 / 60); A.render();
      }, [w.capture.hook, f, w.capture.events || null]);
      await page.screenshot({ path: path.join(tmp, String(f).padStart(4, '0') + '.png') });
    }
    if (errors.length) console.warn(w.id, 'page errors:', errors);
    await page.close();
    const mp4 = path.join(out, w.id + '.mp4'), jpg = path.join(out, w.id + '.jpg');
    // the clip starts FADE s in; its last FADE s fade into the first FADE s, so the end meets the start
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(tmp, '%04d.png'),
      '-filter_complex', `[0]split[a][b];[a]trim=0:${FADE},setpts=PTS-STARTPTS[s];[b]trim=${FADE}:${SECONDS},setpts=PTS-STARTPTS[m];[m][s]xfade=transition=fade:duration=${FADE}:offset=${SECONDS - 2 * FADE},format=yuv420p[v]`,
      '-map', '[v]', '-c:v', 'libx264', '-preset', 'slow', '-crf', '24', '-movflags', '+faststart', '-an', mp4]);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', path.join(tmp, String(Math.round(FPS * (w.capture.posterAt || 2))).padStart(4, '0') + '.png'), '-q:v', '3', jpg]);
    fs.rmSync(tmp, { recursive: true, force: true });
    console.log(w.id, (fs.statSync(mp4).size / 1024).toFixed(0) + ' KB mp4,', (fs.statSync(jpg).size / 1024).toFixed(0) + ' KB jpg');
  }
  await browser.close();
}
main().catch(e => { console.error(e); process.exit(1); });
