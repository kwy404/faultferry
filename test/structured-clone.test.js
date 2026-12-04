// Cross check against the HTML structured clone algorithm (section 2.7.3,
// "serializable objects", error handling in StructuredSerializeInternal).
// Each case asserts what faultferry keeps and, on Node 24 where the
// behavior was recorded for the README, what structuredClone does.
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { serialize, deserialize, register, unregister } from '../src/index.js';

const major = Number(process.versions.node.split('.')[0]);
const native = major >= 24 ? test : test.skip;
const ferry = (value) => deserialize(JSON.parse(JSON.stringify(serialize(value))));

class HttpError extends Error {
  constructor(message) {
    super(message);
    this.name = 'HttpError';
    this.status = 500;
  }
}

describe('both keep the basics', () => {
  test('name, message, stack and a nested cause', () => {
    const error = new RangeError('x', { cause: new TypeError('inner') });
    for (const copy of [structuredClone(error), ferry(error)]) {
      assert.ok(copy instanceof RangeError);
      assert.equal(copy.message, 'x');
      assert.equal(copy.stack, error.stack);
      assert.ok(copy.cause instanceof TypeError);
    }
  });

  test('DOMException name and code', () => {
    const error = new DOMException('m', 'AbortError');
    // structuredClone keeps DOMException only from Node 22 on.
    const copies = major >= 22 ? [structuredClone(error), ferry(error)] : [ferry(error)];
    for (const copy of copies) {
      assert.ok(copy instanceof DOMException);
      assert.equal(copy.code, 20);
    }
  });

  test('errors from a node:vm context', () => {
    const foreign = vm.runInNewContext('new TypeError("v")');
    assert.ok(structuredClone(foreign) instanceof TypeError);
    assert.ok(ferry(foreign) instanceof TypeError);
  });
});

describe('where they differ', () => {
  native('custom classes: structuredClone returns a plain Error and drops own props', () => {
    const copy = structuredClone(new HttpError('x'));
    assert.equal(Object.getPrototypeOf(copy), Error.prototype);
    assert.equal(copy.name, 'Error');
    assert.equal(copy.status, undefined);
  });

  test('custom classes: faultferry keeps prototype, name and props', () => {
    register(HttpError);
    try {
      const copy = ferry(new HttpError('x'));
      assert.ok(copy instanceof HttpError);
      assert.equal(copy.name, 'HttpError');
      assert.equal(copy.status, 500);
    } finally {
      unregister(HttpError);
    }
  });

  native('AggregateError: structuredClone returns an Error without errors', () => {
    const copy = structuredClone(new AggregateError([1], 'a'));
    assert.equal(copy.constructor, Error);
    assert.equal(copy.errors, undefined);
  });

  test('AggregateError: faultferry keeps the class and errors', () => {
    const copy = ferry(new AggregateError([1], 'a'));
    assert.ok(copy instanceof AggregateError);
    assert.deepEqual(copy.errors, [1]);
  });

  native('SuppressedError: structuredClone drops error and suppressed', { skip: typeof SuppressedError !== 'function' }, () => {
    const copy = structuredClone(new SuppressedError(1, 2, 's'));
    assert.equal(copy.constructor, Error);
    assert.equal(copy.error, undefined);
  });

  test('SuppressedError: faultferry keeps both', { skip: typeof SuppressedError !== 'function' }, () => {
    const copy = ferry(new SuppressedError(1, 2, 's'));
    assert.equal(copy.error, 1);
    assert.equal(copy.suppressed, 2);
  });

  native('own enumerable props (errno, code, syscall) are dropped by structuredClone', async () => {
    const { readFile } = await import('node:fs/promises');
    const error = await readFile('/nope/nope').catch((e) => e);
    assert.equal(structuredClone(error).code, undefined);
    assert.equal(ferry(error).code, 'ENOENT');
  });

  native('uncloneable values throw DataCloneError in structuredClone', () => {
    assert.throws(() => structuredClone(new Error('x', { cause: () => 1 })), { name: 'DataCloneError' });
    assert.throws(() => structuredClone(new Proxy(new Error('x'), {})), { name: 'DataCloneError' });
    assert.equal(ferry(new Error('x', { cause: () => 1 })).cause, '[Function: cause]');
  });

  test('a non string message: structuredClone coerces, faultferry keeps the value', () => {
    const error = new Error('x');
    error.message = 42;
    if (major >= 24) assert.equal(typeof structuredClone(error).message, 'string');
    assert.equal(ferry(error).message, 42);
  });

  native('the output: structuredClone gives live objects, JSON.stringify of them is {}', () => {
    assert.equal(JSON.stringify(structuredClone(new Error('x'))), '{}');
    assert.match(JSON.stringify(serialize(new Error('x'))), /"message":"x"/);
  });

  test('serialize output is itself structured cloneable', () => {
    const data = serialize(new AggregateError([new Error('a', { cause: 1n })], 'b'));
    assert.deepEqual(structuredClone(data), data);
  });
});
