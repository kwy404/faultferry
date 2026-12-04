// Checks the published entry points: the ESM source, the CommonJS build and
// the export names declared in index.d.ts all line up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import * as esm from '../src/index.js';

const require = createRequire(import.meta.url);
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const exported = ['deserialize', 'isError', 'register', 'serialize', 'unregister'];

test('ESM exports', () => {
  assert.deepEqual(Object.keys(esm).sort(), exported);
});

test('the CommonJS build matches the source', () => {
  const cjs = require('../dist/index.cjs');
  assert.deepEqual(Object.keys(cjs).sort(), exported);
  const restored = cjs.deserialize(JSON.parse(JSON.stringify(cjs.serialize(new RangeError('r', { cause: 1 })))));
  assert.ok(restored instanceof RangeError);
  assert.equal(restored.cause, 1);
  assert.equal(readFileSync(new URL('../dist/index.d.cts', import.meta.url), 'utf8'), readFileSync(new URL('../index.d.ts', import.meta.url), 'utf8'));
});

test('package self reference resolves both conditions', async () => {
  assert.equal(pkg.exports['.'].require.default, './dist/index.cjs');
  const viaImport = await import('faultferry');
  assert.equal(viaImport.serialize, esm.serialize);
  assert.equal(typeof require('faultferry').serialize, 'function');
});

test('every export is declared in index.d.ts', () => {
  const dts = readFileSync(new URL('../index.d.ts', import.meta.url), 'utf8');
  for (const name of exported) assert.ok(dts.includes(`export declare function ${name}`), name);
});
