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
  description: 'A side view into a dark aquarium: translucent jellyfish pulse through pure black, and every pulse sheds glowing vortex rings of drifting particles. Neon clownfish dart between them, leaving zigzag trails of glowing orange swirls, and dim neon cleaner fish creep along the edges, whirling up sand. Now and then a huge neon great white cruises through and every fish scatters out of its way. Real-time WebGL, OLED-friendly (true #000 background, no static elements), sharp at any resolution including 4K.',
  file: 'index.html', preview: 'preview.jpg', tags: ['Abstract', 'Animal', 'Relaxing'], title: 'Neon Aquarium (OLED)',
  type: 'web', visibility: 'private', general: { supportsaudioprocessing: false, properties: props }
};
fs.writeFileSync(__dirname + '/project.json', JSON.stringify(pj, null, '\t'));
console.log(Object.keys(props).join(', '));
