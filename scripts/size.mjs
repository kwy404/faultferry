// Reports the size of the ESM entry: raw, a conservative minification
// (comments and indentation stripped, no renaming) and gzip of both.
// No bundler or minifier is installed, so the "min" figure is an upper bound.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

const source = readFileSync(new URL('../src/index.js', import.meta.url), 'utf8');

export function strip(code) {
  let out = '';
  let i = 0;
  let quote = null;
  while (i < code.length) {
    const ch = code[i];
    if (quote) {
      out += ch;
      if (ch === '\\') {
        out += code[i + 1];
        i += 2;
        continue;
      }
      if (ch === quote) quote = null;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      out += ch;
      i++;
      continue;
    }
    if (ch === '/' && code[i + 1] === '/') {
      while (i < code.length && code[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && code[i + 1] === '*') {
      i = code.indexOf('*/', i + 2) + 2;
      continue;
    }
    out += ch;
    i++;
  }
  return out
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) report();

function report() {
  const min = strip(source);
  const kb = (n) => `${(n / 1024).toFixed(2)} kB`;
  console.log(`src/index.js      ${kb(Buffer.byteLength(source))} raw, ${kb(gzipSync(source, { level: 9 }).length)} gzip`);
  console.log(`stripped (min)    ${kb(Buffer.byteLength(min))} raw, ${kb(gzipSync(min, { level: 9 }).length)} gzip`);
}
