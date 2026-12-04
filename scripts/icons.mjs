// Inlines the glyphfox icons used by the website into site/icons.json, so
// the page never requests icons at runtime. glyphfox is not a dependency of
// the package: install it next to the repo only when the icon list changes.
//
//   npm i --no-save glyphfox@1.3.1 && node scripts/icons.mjs
//
// Set GLYPHFOX_DIR to a folder where glyphfox is installed to use that copy.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const VERSION = '1.3.1';
const NAMES = [
  'arrow-right', 'book', 'braces', 'brand-github', 'bug', 'check', 'chevron-down', 'circle-help', 'code', 'copy',
  'cpu', 'external-link', 'feather', 'gauge', 'git-branch', 'globe', 'infinity', 'key', 'layers', 'link', 'lock',
  'menu', 'moon', 'package', 'play', 'refresh', 'repeat', 'ruler', 'shield', 'ship', 'sparkles', 'sun', 'terminal',
  'timer', 'triangle-alert', 'waves', 'x', 'zap',
];

async function load() {
  if (process.env.GLYPHFOX_DIR) {
    const require = createRequire(join(process.env.GLYPHFOX_DIR, 'package.json'));
    return import(pathToFileURL(require.resolve('glyphfox')).href);
  }
  return import('glyphfox');
}

const loaded = await load();
const glyphfox = typeof loaded.toSvg === 'function' ? loaded : loaded.default;
const icons = {};
for (const name of NAMES) {
  icons[name] = glyphfox
    .toSvg(name, { size: 20 })
    .replace(/ class="[^"]*"/, ' class="gf"')
    .replace(/ width="20" height="20"/, ' width="1em" height="1em"');
}
const out = { source: `glyphfox@${VERSION}`, icons };
writeFileSync(new URL('../site/icons.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
console.log(`wrote site/icons.json with ${NAMES.length} icons from glyphfox@${VERSION}`);
