// Benchmarks serialize and deserialize against structuredClone and, when
// installed, serialize-error. Competitors are never dependencies of this
// package: install them in a scratch folder and point BENCH_DEPS at it.
//
//   mkdir /tmp/ffbench && cd /tmp/ffbench && npm i serialize-error@13
//   BENCH_DEPS=/tmp/ffbench node bench/index.mjs [--save]
//
// --save writes site/bench.json, which the website chart is built from.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';
import os from 'node:os';
import { writeFileSync } from 'node:fs';
import { serialize, deserialize } from '../src/index.js';

async function load(name) {
  const dir = process.env.BENCH_DEPS;
  if (!dir) return undefined;
  try {
    const require = createRequire(join(dir, 'package.json'));
    return await import(pathToFileURL(require.resolve(name)).href);
  } catch {
    return undefined;
  }
}

const se = await load('serialize-error');

function makeCases() {
  const simple = new TypeError('invalid input');
  let chain = new Error('root cause');
  for (let i = 0; i < 5; i++) chain = new Error(`layer ${i}`, { cause: chain });
  const props = Object.assign(new Error('request failed'), {
    status: 503,
    code: 'E_UPSTREAM',
    meta: { url: 'https://example.com/api', attempt: 3, tags: ['a', 'b', 'c'] },
  });
  const aggregate = new AggregateError(
    Array.from({ length: 20 }, (_, i) => Object.assign(new RangeError(`item ${i}`), { index: i })),
    'batch failed',
  );
  return { 'simple TypeError': simple, 'cause chain x6': chain, 'error with props': props, 'AggregateError x20': aggregate };
}

function measure(fn, budgetMs = 300) {
  for (let i = 0; i < 2000; i++) fn(); // warmup
  const runs = [];
  for (let run = 0; run < 5; run++) {
    let count = 0;
    const start = process.hrtime.bigint();
    let elapsed = 0;
    while (elapsed < budgetMs) {
      for (let i = 0; i < 100; i++) fn();
      count += 100;
      elapsed = Number(process.hrtime.bigint() - start) / 1e6;
    }
    runs.push((count / elapsed) * 1000);
  }
  runs.sort((a, b) => a - b);
  return runs[2]; // median ops per second
}

const fmt = (ops) => (ops >= 1e6 ? `${(ops / 1e6).toFixed(2)}M` : `${Math.round(ops / 1e3)}k`);
const rows = [];
for (const [label, error] of Object.entries(makeCases())) {
  const json = JSON.stringify(serialize(error));
  const row = { case: label };
  row['faultferry serialize + stringify'] = measure(() => JSON.stringify(serialize(error)));
  if (se) row['serialize-error + stringify'] = measure(() => JSON.stringify(se.serializeError(error)));
  row['faultferry parse + deserialize'] = measure(() => deserialize(JSON.parse(json)));
  if (se) {
    const seJson = JSON.stringify(se.serializeError(error));
    row['serialize-error parse + deserialize'] = measure(() => se.deserializeError(JSON.parse(seJson)));
  }
  row['structuredClone (no JSON)'] = measure(() => structuredClone(error));
  rows.push(row);
}

console.log(`Node ${process.version}, ${os.cpus()[0].model.trim()}, ${os.platform()} ${os.arch()}`);
if (!se) console.log('serialize-error not found: set BENCH_DEPS to a folder where it is installed');
const columns = Object.keys(rows[0]);
console.log(`| ${columns.join(' | ')} |`);
console.log(`| ${columns.map(() => '---').join(' | ')} |`);
for (const row of rows) console.log(`| ${columns.map((c) => (typeof row[c] === 'number' ? fmt(row[c]) : row[c])).join(' | ')} |`);
if (process.argv.includes('--save')) {
  const meta = { node: process.version, cpu: os.cpus()[0].model.trim(), platform: `${os.platform()} ${os.arch()}`, date: new Date().toISOString().slice(0, 10) };
  writeFileSync(new URL('../site/bench.json', import.meta.url), JSON.stringify({ meta, rows }, null, 2) + '\n');
  console.log('saved site/bench.json');
}
