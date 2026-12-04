// Renders docs/og.svg to docs/og.png (1200 x 630), because many social
// platforms ignore SVG preview images. The renderer is not a dependency of
// the package: install it next to the repo only when the card changes.
//
//   npm i --no-save @resvg/resvg-js@2 && node scripts/og-png.mjs
//
// Set RESVG_DIR to a folder where @resvg/resvg-js is installed to use that copy.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(process.env.RESVG_DIR ? join(process.env.RESVG_DIR, 'package.json') : import.meta.url);
const { Resvg } = require('@resvg/resvg-js');

const svg = readFileSync(new URL('../docs/og.svg', import.meta.url), 'utf8');
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 }, font: { loadSystemFonts: true, defaultFontFamily: 'Arial' } })
  .render()
  .asPng();
writeFileSync(new URL('../docs/og.png', import.meta.url), png);
console.log(`wrote docs/og.png (${(png.length / 1024).toFixed(1)} kB)`);
