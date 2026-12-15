#!/usr/bin/env node
// Packages a wallpaper folder of this repo (index.html + project.json, like rainbow-kois/) as a
// Wallpaper Engine web wallpaper, and optionally installs it into Wallpaper Engine.
//
//   node build-wallpaper.js [folder ...] [options]
//
//   folder              wallpaper folder(s) to build; default: every folder in the repo with an index.html
//   --install           also copy the result into Wallpaper Engine's projects/myprojects folder
//   --we-dir <path>     Wallpaper Engine install folder (default: found through Steam, or WALLPAPER_ENGINE_DIR)
//   --out <path>        output folder (default: dist/)
//   --no-preview        don't render a preview image when the folder has none
//   --refresh-preview   render a new preview image even if the folder has one
//
// Per folder it:
//   1. runs genproj.js if the folder has one (it regenerates project.json from the page's settings),
//   2. checks project.json (type "web", the page it names exists),
//   3. copies the wallpaper's files to dist/<folder>/, leaving out development files
//      (*.md, genproj.js, dotfiles, node_modules, references/),
//   4. renders the preview image named in project.json if the folder has none: the page is opened in
//      headless Chrome or Edge, given its Wallpaper Engine properties (as Wallpaper Engine would) and
//      captured after a few seconds,
//   5. with --install, copies dist/<folder>/ to <Wallpaper Engine>/projects/myprojects/<folder>/.
//
// Needs Node 22 or newer (built-in WebSocket and fetch) and nothing else.

'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = __dirname;
const SKIP = name => name.startsWith('.') || /\.md$/i.test(name) || name === 'genproj.js' || name === 'node_modules' || name === 'references';
const PREVIEW = { width: 1280, height: 720, settle: 6000 };   // px, ms of animation before the capture

// ---------------- arguments ----------------
function parseArgs(argv) {
  const o = { folders: [], install: false, weDir: process.env.WALLPAPER_ENGINE_DIR || '', out: path.join(ROOT, 'dist'), preview: true, refresh: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => { if (i + 1 >= argv.length) fail(`${a} needs a value`); return argv[++i]; };
    if (a === '--install') o.install = true;
    else if (a === '--we-dir') o.weDir = next();
    else if (a === '--out') o.out = path.resolve(next());
    else if (a === '--no-preview') o.preview = false;
    else if (a === '--refresh-preview') o.refresh = true;
    else if (a === '-h' || a === '--help') { console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 21).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(0); }
    else if (a.startsWith('--')) fail(`unknown option ${a} (see --help)`);
    else o.folders.push(path.resolve(a));
  }
  if (!o.folders.length) {
    o.folders = fs.readdirSync(ROOT, { withFileTypes: true })
      .filter(d => d.isDirectory() && !SKIP(d.name) && d.name !== 'dist' && fs.existsSync(path.join(ROOT, d.name, 'index.html')))
      .map(d => path.join(ROOT, d.name));
    if (!o.folders.length) fail('no wallpaper folders found (a folder with an index.html)');
  }
  return o;
}

function fail(msg) { console.error(`error: ${msg}`); process.exit(1); }

// ---------------- build ----------------
async function build(src, opts) {
  const name = path.basename(src);
  console.log(`\n${name}`);
  if (!fs.existsSync(path.join(src, 'index.html')) && !fs.existsSync(path.join(src, 'project.json'))) throw new Error(`${src} is not a wallpaper folder`);

  if (fs.existsSync(path.join(src, 'genproj.js'))) {
    execFileSync(process.execPath, [path.join(src, 'genproj.js')], { cwd: src, stdio: 'ignore' });
    console.log('  regenerated project.json (genproj.js)');
  }

  const pjPath = path.join(src, 'project.json');
  if (!fs.existsSync(pjPath)) throw new Error('project.json missing (Wallpaper Engine needs it)');
  const pj = JSON.parse(fs.readFileSync(pjPath, 'utf8'));
  if (pj.type !== 'web') throw new Error(`project.json: type is "${pj.type}", only "web" wallpapers are supported`);
  if (!pj.file || !fs.existsSync(path.join(src, pj.file))) throw new Error(`project.json: "file" (${pj.file}) doesn't exist`);
  if (!pj.title) throw new Error('project.json: "title" missing');

  const out = path.join(opts.out, name);
  fs.rmSync(out, { recursive: true, force: true });
  copyDir(src, out);

  const preview = pj.preview || 'preview.jpg';
  if (!pj.preview) { pj.preview = preview; fs.writeFileSync(path.join(out, 'project.json'), JSON.stringify(pj, null, '\t')); }
  const hasPreview = fs.existsSync(path.join(out, preview));
  if (opts.preview && (!hasPreview || opts.refresh)) {
    if (!/\.jpe?g$/i.test(preview)) console.warn(`  warning: can only render JPEG previews, but project.json names ${preview}; skipped`);
    else {
      try { await renderPreview(path.join(out, pj.file), path.join(out, preview), pj); console.log(`  rendered ${preview}`); }
      catch (e) { console.warn(`  warning: preview not rendered (${e.message}); Wallpaper Engine will show no thumbnail`); }
    }
  } else if (!hasPreview) console.warn(`  warning: ${preview} missing; Wallpaper Engine will show no thumbnail`);
  console.log(`  built ${path.relative(process.cwd(), out) || out}`);

  if (opts.install) {
    const dest = path.join(opts.weProjects, name);
    fs.rmSync(dest, { recursive: true, force: true });
    copyDir(out, dest);
    console.log(`  installed to ${dest}`);
  }
}

function copyDir(from, to) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from, { withFileTypes: true })) {
    if (SKIP(e.name)) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copyDir(a, b); else if (e.isFile()) fs.copyFileSync(a, b);
  }
}

// ---------------- Wallpaper Engine location ----------------
function findWallpaperEngine(given) {
  const ok = d => d && fs.existsSync(path.join(d, 'projects'));
  if (given) { if (ok(given)) return given; fail(`${given} doesn't look like a Wallpaper Engine folder (no projects/ inside)`); }
  const steams = process.platform === 'win32'
    ? ['C:/Program Files (x86)/Steam', 'C:/Program Files/Steam', path.join(os.homedir(), 'Steam')]
    : [path.join(os.homedir(), '.steam/steam'), path.join(os.homedir(), '.local/share/Steam'), path.join(os.homedir(), 'Library/Application Support/Steam')];
  const libs = new Set();
  for (const s of steams) {
    libs.add(s);
    const vdf = path.join(s, 'steamapps', 'libraryfolders.vdf');   // other Steam libraries (other drives)
    if (fs.existsSync(vdf)) for (const m of fs.readFileSync(vdf, 'utf8').matchAll(/"path"\s+"([^"]+)"/g)) libs.add(m[1].replace(/\\\\/g, '\\'));
  }
  for (const l of libs) { const d = path.join(l, 'steamapps', 'common', 'wallpaper_engine'); if (ok(d)) return d; }
  fail('Wallpaper Engine not found through Steam; pass its folder with --we-dir "<path>\\wallpaper_engine"');
}

// ---------------- preview rendering (headless Chrome / Edge over the DevTools protocol) ----------------
function findBrowser() {
  const env = process.env.CHROME_PATH;
  const c = process.platform === 'win32' ? [
    path.join(process.env['PROGRAMFILES'] || 'C:/Program Files', 'Google/Chrome/Application/chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)', 'Google/Chrome/Application/chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google/Chrome/Application/chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:/Program Files (x86)', 'Microsoft/Edge/Application/msedge.exe'),
    path.join(process.env['PROGRAMFILES'] || 'C:/Program Files', 'Microsoft/Edge/Application/msedge.exe'),
  ] : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  return [env, ...c].find(p => p && fs.existsSync(p));
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function renderPreview(htmlFile, outFile, pj) {
  if (typeof WebSocket !== 'function') throw new Error('needs Node 22 or newer');
  const exe = findBrowser();
  if (!exe) throw new Error('no Chrome or Edge found; set CHROME_PATH');
  const port = 9400 + Math.floor(Math.random() * 500);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'wp-preview-'));
  const browser = spawn(exe, ['--headless=new', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--allow-file-access-from-files',
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${PREVIEW.width},${PREVIEW.height}`, 'about:blank'], { stdio: 'ignore' });
  try {
    let page;
    for (let i = 0; i < 75 && !page; i++) {
      try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch { }
      if (!page) await sleep(200);
    }
    if (!page) throw new Error('browser did not start');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('DevTools connection failed')); });
    let id = 0; const wait = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } };
    const send = (method, params = {}) => new Promise((res, rej) => {
      const i = ++id; wait.set(i, d => d.error ? rej(new Error(d.error.message)) : res(d.result)); ws.send(JSON.stringify({ id: i, method, params }));
    });
    await send('Page.enable');
    await send('Page.navigate', { url: pathToFileURL(htmlFile).href });
    await sleep(1500);
    // what Wallpaper Engine does on load: hand the page its properties (this also tells it that it runs in
    // Wallpaper Engine, so e.g. browser-only overlays switch off)
    const props = (pj.general && pj.general.properties) || {};
    await send('Runtime.evaluate', { expression: `(() => { const l = window.wallpaperPropertyListener;
      if (l && l.applyUserProperties) l.applyUserProperties(${JSON.stringify(props)}); })()` });
    await sleep(PREVIEW.settle);
    const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
    fs.writeFileSync(outFile, Buffer.from(shot.data, 'base64'));
    ws.close();
  } finally {
    browser.kill();
    await sleep(500);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch { }   // the browser may still hold files briefly
  }
}

// ---------------- main ----------------
(async () => {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.install) {
    const we = findWallpaperEngine(opts.weDir);
    opts.weProjects = path.join(we, 'projects', 'myprojects');
    fs.mkdirSync(opts.weProjects, { recursive: true });
  }
  let failed = 0;
  for (const f of opts.folders) {
    try { await build(f, opts); } catch (e) { failed++; console.error(`  error: ${e.message}`); }
  }
  if (opts.install && !failed) console.log('\nDone. In Wallpaper Engine, the wallpaper is now under "Installed" (restart Wallpaper Engine if it doesn\'t show up yet).');
  process.exit(failed ? 1 : 0);
})();
