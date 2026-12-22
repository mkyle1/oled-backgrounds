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
  description: 'A dark beach at night, seen from straight above. Sand and sea are pure black; the water is full of glowing plankton that only lights up where it is disturbed. The waves come in on the beat of your music: each one breaks in a line of cold blue light that runs along the crest, its foam sparkles with the hi-hats, it runs up the beach as a thin glowing sheet and leaves stranded points of light on the wet sand as it pulls back. Big drops send in sets of big waves. Move the cursor through the water to stir it, click to splash. The tide moves the surf slowly up and down the screen. Real-time WebGL, OLED-friendly (true #000 background, nothing stands still), sharp at any resolution including 4K.',
  file: 'index.html', preview: 'preview.jpg', tags: ['Nature', 'Relaxing', 'Music'], title: 'Bioluminescent Tide (OLED)',
  type: 'web', visibility: 'private', general: { supportsaudioprocessing: true, properties: props }
};
fs.writeFileSync(__dirname + '/project.json', JSON.stringify(pj, null, '\t'));
console.log(Object.keys(props).join(', '));
