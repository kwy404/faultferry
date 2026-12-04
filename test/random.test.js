// Property style round trips: random graphs of errors and values, built
// from a fixed seed, must come back structurally identical after a trip
// through JSON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { serialize, deserialize } from '../src/index.js';
import { snapshot, rng } from './helpers.js';

const SEED = 0x5eed1404;
const CASES = 400;

const CLASSES = [Error, TypeError, RangeError, SyntaxError, ReferenceError, EvalError, URIError];

function generator(random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const word = () => pick(['', 'a', 'boom', 'ünïcode', 'line\nbreak', '$error', '__proto__', 'x'.repeat(40)]);
  const created = [];

  function primitive() {
    return pick([
      () => word(),
      () => Math.floor(random() * 2000) - 1000,
      () => random() * 1e6,
      () => pick([NaN, Infinity, -Infinity, -0, 0, Number.MAX_SAFE_INTEGER]),
      () => random() < 0.5,
      () => null,
      () => undefined,
      () => BigInt(Math.floor(random() * 1e9)) * 1000000007n,
    ])();
  }

  function value(depth) {
    if (depth > 4 || random() < 0.35) return primitive();
    if (created.length > 0 && random() < 0.08) return pick(created);
    const kind = pick(['error', 'error', 'aggregate', 'object', 'array', 'map', 'set', 'date', 'dom']);
    let out;
    switch (kind) {
      case 'error': {
        const Ctor = pick(CLASSES);
        out = random() < 0.2 ? new Ctor() : new Ctor(word());
        created.push(out);
        if (random() < 0.5) out.cause = value(depth + 1);
        if (random() < 0.4) Object.defineProperty(out, 'cause', { value: value(depth + 1), writable: true, configurable: true });
        if (random() < 0.4) {
          Object.defineProperty(out, word() || 'k', { value: value(depth + 1), enumerable: true, writable: true, configurable: true });
        }
        if (random() < 0.2) delete out.stack;
        if (random() < 0.1) Object.defineProperty(out, 'name', { value: word(), enumerable: true, writable: true, configurable: true });
        break;
      }
      case 'aggregate': {
        const list = [];
        out = new AggregateError(list, word());
        created.push(out);
        const count = Math.floor(random() * 4);
        for (let i = 0; i < count; i++) out.errors.push(value(depth + 1));
        break;
      }
      case 'dom':
        out = new DOMException(word(), pick(['AbortError', 'TimeoutError', 'DataError', 'Custom']));
        created.push(out);
        break;
      case 'object': {
        out = {};
        created.push(out);
        const count = Math.floor(random() * 4);
        for (let i = 0; i < count; i++) {
          const key = word() || `k${i}`;
          if (key === '__proto__') Object.defineProperty(out, key, { value: value(depth + 1), enumerable: true, writable: true, configurable: true });
          else out[key] = value(depth + 1);
        }
        break;
      }
      case 'array': {
        out = [];
        created.push(out);
        const count = Math.floor(random() * 4);
        for (let i = 0; i < count; i++) out.push(value(depth + 1));
        break;
      }
      case 'map':
        out = new Map();
        created.push(out);
        out.set(primitive(), value(depth + 1));
        break;
      case 'set':
        out = new Set();
        created.push(out);
        out.add(value(depth + 1));
        break;
      case 'date':
        out = new Date(Math.floor(random() * 4e12));
        break;
    }
    return out;
  }
  return value;
}

test(`${CASES} random graphs round trip exactly (seed ${SEED})`, () => {
  const random = rng(SEED);
  for (let i = 0; i < CASES; i++) {
    const value = generator(random)(0);
    const json = JSON.stringify(serialize(value));
    const restored = deserialize(JSON.parse(json));
    assert.deepStrictEqual(snapshot(restored), snapshot(value), `case ${i}: ${json.slice(0, 200)}`);
  }
});

test('serialize output is stable: serializing a restored value gives the same JSON', () => {
  const random = rng(SEED + 1);
  for (let i = 0; i < 100; i++) {
    const value = generator(random)(0);
    const first = JSON.stringify(serialize(value));
    assert.equal(JSON.stringify(serialize(deserialize(JSON.parse(first)))), first, `case ${i}`);
  }
});
