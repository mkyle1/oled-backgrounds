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
  description: 'Deep open water at night, seen from straight above, pure black and full of glowing plankton that only lights up where the water is disturbed. Swells run across the whole screen; where a crest is steep the plankton flashes in a moving line of cold blue light. The swells peak on the beat of your music, the bass sets their size (a big drop sends a set of bigger ones), and stand-out sounds drop rings of ripples on the sea. Hi-hats make the lit plankton sparkle. All the time the plankton glows faintly, every point slowly fading in and out and drifting, so no pixel stays lit. Without music the sea stays calm and dark, never quite still. Click to send a ring of ripples; optionally the cursor leaves a trail of ripples as you move it (off by default). Real-time WebGL, OLED-friendly (true #000 background, nothing stands still), sharp at any resolution including 4K.',
  file: 'index.html', preview: 'preview.jpg', tags: ['Nature', 'Relaxing', 'Music'], title: 'Bioluminescent Tide (OLED)',
  type: 'web', visibility: 'private', general: { supportsaudioprocessing: true, properties: props }
};
fs.writeFileSync(__dirname + '/project.json', JSON.stringify(pj, null, '\t'));
console.log(Object.keys(props).join(', '));
