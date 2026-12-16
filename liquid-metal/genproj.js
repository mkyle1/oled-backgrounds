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
  description: 'Weightless drops of liquid metal float through pure black, drawn only by thin neon reflections sliding along their edges. Now and then two of them touch, snap together and wobble until they come to rest as one; large drops sway, stretch to a thread and divide. The metal is simulated with real surface tension. Real-time WebGL, OLED-friendly (true #000 background, nothing stands still), sharp at any resolution including 4K.',
  file: 'index.html', preview: 'preview.jpg', tags: ['Abstract', 'Relaxing'], title: 'Liquid Metal (OLED)',
  type: 'web', visibility: 'private', general: { supportsaudioprocessing: false, properties: props }
};
fs.writeFileSync(__dirname + '/project.json', JSON.stringify(pj, null, '\t'));
console.log(Object.keys(props).join(', '));
