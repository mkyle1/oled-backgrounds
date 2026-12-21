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
    : { order: o++, text: d.label + (d.unit ? ' (' + d.unit.trim() + ')' : ''), type: 'slider', min: d.min, max: d.max, step: d.step,
        fraction: d.step < 1, precision: d.step < 1 ? 1 : 0, value: d.def };
}
const pj = {
  contentrating: 'Everyone',
  description: 'A dark grid of big square pixels that light up in neon colours under the mouse and fade out behind it, spilling light onto their neighbours. Click to send a ripple across the grid. After 2 minutes without mouse movement every pixel flashes once and the screen turns fully black. Real-time WebGL, OLED-friendly (true #000 background, faint grid lines only while you use the mouse, and they shift slowly against burn-in), sharp at any resolution including 4K.',
  file: 'index.html', preview: 'preview.jpg', tags: ['Abstract'], title: 'Pixel Grid (OLED)',
  type: 'web', visibility: 'private', general: { supportsaudioprocessing: false, properties: props }
};
fs.writeFileSync(__dirname + '/project.json', JSON.stringify(pj, null, '\t'));
console.log(Object.keys(props).join(', '));
