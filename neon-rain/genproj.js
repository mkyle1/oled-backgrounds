// Regenerates project.json (Wallpaper Engine properties) from the DEFS list in index.html.
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/index.html', 'utf8');
const src = html.split('/*DEFS*/')[1].split('/*END*/')[0].replace('const DEFS =', '').trim().replace(/;$/, '');
const DEFS = eval(src);
const props = { schemecolor: { order: 0, text: 'ui_browse_properties_scheme_color', type: 'color', value: '0 0 0' } };
let o = 1;
for (const d of DEFS) {
  if (!d.key) continue;
  props[d.we] = d.type === 'bool'
    ? { order: o++, text: d.label, type: 'bool', value: d.def }
    : d.type === 'combo'
    ? { order: o++, text: d.label, type: 'combo', options: d.options.map((label, i) => ({ label, value: String(i) })), value: String(d.def) }
    : { order: o++, text: d.label + (d.unit ? ' (' + d.unit.trim() + ')' : ''), type: 'slider', min: d.min, max: d.max, step: d.step,
        fraction: d.step < 1, precision: d.step < 1 ? 1 : 0, value: d.def };
}
const pj = {
  contentrating: 'Everyone',
  description: 'Rain on a window at night. Behind the glass a city full of neon lights, so far out of focus that you never see it: only the raindrops show it, each a tiny lens that bends the blurred lights into a little bright image. Drops gather, hold, then suddenly run down the pane, zig-zagging, swallowing smaller drops and leaving a trail of beads. Listens to music: the rain gets heavier with it, drops let go on the beat, sounds that stand out drop a big drop on the glass, hi-hats bring a fine mist, and the city lights pulse. Drag to wipe the glass, click to tap it. Real-time WebGL, OLED-friendly (true #000 background, nothing stands still), sharp at any resolution including 4K.',
  file: 'index.html', preview: 'preview.jpg', tags: ['Abstract', 'Relaxing', 'Music'], title: 'Neon Rain (OLED)',
  type: 'web', visibility: 'private', general: { supportsaudioprocessing: true, properties: props }
};
fs.writeFileSync(__dirname + '/project.json', JSON.stringify(pj, null, '\t'));
console.log(Object.keys(props).join(', '));
