import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { serialize, deserialize } from '../src/index.js';

function chain(length) {
  let error = new Error('leaf');
  for (let i = 0; i < length; i++) error = new Error(`level ${i}`, { cause: error });
  return error;
}

describe('maxDepth', () => {
  test('errors deeper than the limit keep class, name and message only', () => {
    const data = serialize(chain(5), { maxDepth: 2 });
    const third = data.cause.cause;
    assert.deepEqual(third, { $error: 'Error', name: 'Error', message: 'level 2' });
    const restored = deserialize(data);
    assert.equal(restored.cause.cause.message, 'level 2');
    assert.equal(Object.hasOwn(restored.cause.cause, 'cause'), false);
    assert.equal(Object.hasOwn(restored.cause.cause, 'stack'), false);
  });

  test('containers deeper than the limit become markers', () => {
    const data = serialize({ a: { b: [1], c: new Map(), d: new Set() } }, { maxDepth: 1 });
    assert.deepEqual(data, { a: '[Object]' });
    assert.deepEqual(serialize({ a: { b: [1], c: new Map(), d: new Set() } }, { maxDepth: 2 }), {
      a: { b: '[Array]', c: '[Map]', d: '[Set]' },
    });
  });

  test('the default depth handles a 30 level cause chain exactly', () => {
    const restored = deserialize(serialize(chain(30)));
    let depth = 0;
    for (let e = restored; e.cause; e = e.cause) depth++;
    assert.equal(depth, 30);
  });

  test('very deep chains never overflow the stack', () => {
    const data = serialize(chain(100000));
    assert.ok(JSON.stringify(data).length < 100000);
  });

  test('maxDepth 0 still describes the top level error', () => {
    assert.deepEqual(serialize(new TypeError('t'), { maxDepth: 0 }), { $error: 'TypeError', name: 'TypeError', message: 't' });
  });

  test('deserialize maxDepth', () => {
    const data = serialize({ a: { b: { c: 1 } } });
    assert.deepEqual(deserialize(data, { maxDepth: 1 }), { a: { b: undefined } });
  });
});

describe('maxNodes', () => {
  test('caps the total number of containers', () => {
    const wide = Array.from({ length: 10 }, (_, i) => ({ i }));
    const data = serialize(wide, { maxNodes: 4 });
    assert.deepEqual(data.slice(0, 3), [{ i: 0 }, { i: 1 }, { i: 2 }]);
    assert.equal(data[3], '[Object]');
    assert.equal(data[9], '[Object]');
  });

  test('errors past the budget are shallow', () => {
    const data = serialize([new Error('a'), new Error('b')], { maxNodes: 2 });
    assert.equal(typeof data[0].stack, 'string');
    assert.deepEqual(data[1], { $error: 'Error', name: 'Error', message: 'b' });
  });
});

describe('maxLength and maxItems', () => {
  test('long strings and huge stacks are cut', () => {
    const error = new Error('m'.repeat(50));
    error.stack = 's'.repeat(1e6);
    const data = serialize(error, { maxLength: 10 });
    assert.equal(data.message, 'mmmmmmmmmm...');
    assert.equal(data.stack.length, 13);
  });

  test('items, keys and entries per container', () => {
    const data = serialize([[1, 2, 3], { a: 1, b: 2, c: 3 }, new Set([1, 2, 3])], { maxItems: 3 });
    assert.deepEqual(data, [[1, 2, 3], { a: 1, b: 2, c: 3 }, { $value: 'Set', data: [1, 2, 3] }]);
    const cut = serialize({ list: [1, 2, 3], set: new Set([1, 2, 3]) }, { maxItems: 2 });
    assert.deepEqual(cut, { list: [1, 2], set: { $value: 'Set', data: [1, 2] } });
    const error = Object.assign(new Error('x'), { a: 1, b: 2, c: 3 });
    assert.deepEqual(serialize(error, { maxItems: 1 }).props, { a: 1 });
  });

  test('invalid limits throw a RangeError', () => {
    for (const bad of [-1, NaN, '3', null]) {
      assert.throws(() => serialize(1, { maxDepth: bad }), {
        name: 'RangeError',
        message: 'serialize: options.maxDepth must be a non negative number',
      });
    }
    assert.throws(() => deserialize(1, { maxDepth: -1 }), { message: 'deserialize: options.maxDepth must be a non negative number' });
    assert.equal(serialize(1, null), 1);
    assert.equal(deserialize(1, null), 1);
  });
});

describe('stack option', () => {
  test('stack: false drops stacks everywhere', () => {
    const error = new Error('x', { cause: new Error('y') });
    const visible = Object.assign(new Error('z'), {});
    Object.defineProperty(visible, 'stack', { value: 'own', enumerable: true, writable: true, configurable: true });
    const data = serialize([error, visible], { stack: false });
    assert.equal('stack' in data[0], false);
    assert.equal('stack' in data[0].cause, false);
    assert.equal(data[1].props, undefined);
    const restored = deserialize(data);
    assert.equal(restored[0].stack, undefined);
  });
});

describe('toJSON', () => {
  test('plain objects with toJSON are replaced by its result', () => {
    const value = { toJSON: () => ({ safe: true }) };
    assert.deepEqual(serialize({ value }), { value: { safe: true } });
    assert.deepEqual(serialize(new URL('https://example.com/a')), 'https://example.com/a');
  });

  test('errors with toJSON use its result as properties', () => {
    class Public extends Error {
      toJSON() {
        return { code: 'E_PUBLIC' };
      }
    }
    const error = Object.assign(new Public('x'), { secret: 'hunter2' });
    const data = serialize(error);
    assert.deepEqual(data.props, { code: 'E_PUBLIC' });
    assert.deepEqual(serialize(error, { toJSON: false }).props, { secret: 'hunter2' });
  });

  test('toJSON returning itself, throwing or returning a primitive', () => {
    const self = {
      a: 1,
      toJSON() {
        return this;
      },
    };
    assert.deepEqual(serialize(self), { a: 1, toJSON: '[Function: toJSON]' });
    const throws = {
      b: 2,
      toJSON() {
        throw new Error('no');
      },
    };
    assert.deepEqual(serialize(throws), { b: 2, toJSON: '[Function: toJSON]' });
    const error = new Error('x');
    error.toJSON = () => 'nope';
    assert.equal(serialize(error).props.toJSON, '[Function: anonymous]');
    const thrower = new Error('y');
    thrower.toJSON = () => {
      throw new Error('bad');
    };
    assert.equal(serialize(thrower).message, 'y');
  });

  test('dates use their own encoding, not toJSON', () => {
    assert.deepEqual(serialize(new Date(0)), { $value: 'Date', data: '1970-01-01T00:00:00.000Z' });
  });
});
