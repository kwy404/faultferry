import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { types } from 'node:util';
import { isError, serialize, deserialize } from '../src/index.js';
import { snapshot } from './helpers.js';

const context = vm.createContext({});
const foreign = vm.runInContext(
  `({
    error: new Error('vm'),
    type: new TypeError('vm type'),
    aggregate: new AggregateError([new RangeError('inner')], 'vm agg'),
    chain: new SyntaxError('top', { cause: new URIError('bottom') }),
    plain: { message: 'not an error' },
  })`,
  context,
);

class Tagged extends Error {
  get [Symbol.toStringTag]() {
    return 'Tagged';
  }
}

function samples() {
  return [
    ['Error', new Error('x'), true],
    ['TypeError', new TypeError('x'), true],
    ['AggregateError', new AggregateError([]), true],
    ['subclass', new (class Sub extends RangeError {})('x'), true],
    // DOMException carries [[ErrorData]] only from Node 22 on; before that it
    // is a plain class whose prototype inherits from Error.prototype.
    ['DOMException', new DOMException('x'), typeof Error.isError === 'function' ? Error.isError(new DOMException('x')) : types.isNativeError(new DOMException('x'))],
    ['vm Error', foreign.error, true],
    ['vm TypeError', foreign.type, true],
    ['custom toStringTag on a real error', new Tagged('x'), true],
    ['error with a string tag of Error', Object.assign(new Error('x'), { [Symbol.toStringTag]: 'Error' }), true],
    ['null prototype error', Object.setPrototypeOf(new Error('x'), null), true],
    ['Error.prototype', Error.prototype, false],
    ['Object.create(Error.prototype)', Object.create(Error.prototype), false],
    ['fake tag', { [Symbol.toStringTag]: 'Error', message: 'x' }, false],
    ['fake tag with function', { [Symbol.toStringTag]: 'Error', fn() {} }, false],
    ['plain object', { name: 'Error', message: 'x', stack: 'x' }, false],
    ['vm plain object', foreign.plain, false],
    ['proxy of an error', new Proxy(new Error('x'), {}), false],
    ['revoked proxy', (() => {
      const r = Proxy.revocable({}, {});
      r.revoke();
      return r.proxy;
    })(), false],
    ['throwing tag getter', Object.defineProperty({}, Symbol.toStringTag, { get() { throw new Error('t'); } }), false],
    ['function', function Error() {}, false],
    ['string', 'Error', false],
    ['null', null, false],
    ['undefined', undefined, false],
    ['number', 1, false],
  ];
}

describe('isError', () => {
  test('matches util.types.isNativeError (the [[ErrorData]] slot)', () => {
    for (const [label, value, expected] of samples()) {
      assert.equal(isError(value), expected, label);
      if (label !== 'revoked proxy' && label !== 'DOMException') assert.equal(types.isNativeError(value), expected, `node agrees: ${label}`);
    }
  });

  test('uses the native Error.isError when present', { skip: typeof Error.isError !== 'function' }, () => {
    const original = Error.isError;
    let calls = 0;
    Error.isError = (value) => {
      calls++;
      return original(value);
    };
    try {
      assert.equal(isError(new Error('x')), true);
      assert.equal(calls, 1);
    } finally {
      Error.isError = original;
    }
  });

  test('the fallback gives the same answers without Error.isError', () => {
    const original = Error.isError;
    Error.isError = undefined;
    try {
      for (const [label, value, expected] of samples()) assert.equal(isError(value), expected, `fallback: ${label}`);
    } finally {
      Error.isError = original;
    }
  });

  test('the fallback without structuredClone uses instanceof for tagged values', () => {
    const original = Error.isError;
    const clone = globalThis.structuredClone;
    Error.isError = undefined;
    globalThis.structuredClone = undefined;
    try {
      assert.equal(isError(new Tagged('x')), true);
      assert.equal(isError({ [Symbol.toStringTag]: 'Error' }), false);
      assert.equal(isError(new Error('x')), true);
    } finally {
      Error.isError = original;
      globalThis.structuredClone = clone;
    }
  });
});

describe('errors from another realm (node:vm)', () => {
  test('serialize finds the native class by name', () => {
    assert.equal(serialize(foreign.type).$error, 'TypeError');
    assert.equal(serialize(foreign.aggregate).$error, 'AggregateError');
  });

  test('round trip turns them into errors of this realm', () => {
    const restored = deserialize(serialize(foreign.chain));
    assert.ok(restored instanceof SyntaxError);
    assert.ok(restored.cause instanceof URIError);
    assert.equal(restored.stack, foreign.chain.stack);
    const agg = deserialize(serialize(foreign.aggregate));
    assert.ok(agg instanceof AggregateError);
    assert.ok(agg.errors[0] instanceof RangeError);
    const shape = snapshot(agg);
    assert.equal(shape.proto, AggregateError.prototype);
  });

  test('a user class named like a native is not mistaken for it', () => {
    const fake = vm.runInContext('class TypeError extends Error {}; new TypeError("x")', vm.createContext({}));
    assert.equal(serialize(fake).$error, 'Error');
  });

  test('DOMException is found by tag when the class is foreign', () => {
    const local = new DOMException('m', 'DataError');
    const lookalike = Object.create(Object.getPrototypeOf(local));
    Object.defineProperty(Object.getPrototypeOf(lookalike), 'constructor', { value: DOMException });
    assert.equal(serialize(local).$error, 'DOMException');
    const noCtor = Object.create(null);
    Object.defineProperty(noCtor, Symbol.toStringTag, { value: 'DOMException' });
    const fakeDom = Object.create(noCtor);
    assert.equal(serialize(fakeDom).$error, 'DOMException');
  });
});
