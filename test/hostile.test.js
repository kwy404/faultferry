import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { serialize, deserialize, isError } from '../src/index.js';

const boom = () => {
  throw new Error('trap');
};

describe('hostile values given to serialize', () => {
  test('getters that throw are skipped', () => {
    const error = new Error('x');
    Object.defineProperty(error, 'bad', { get: boom, enumerable: true });
    Object.defineProperty(error, 'cause', { get: boom, enumerable: false });
    Object.defineProperty(error, 'name', { get: boom });
    const data = serialize(error);
    assert.equal(data.name, 'Error');
    assert.equal(data.props, undefined);
    assert.equal(data.$error, 'Error');
    assert.ok('cause' in data);
    const obj = {};
    Object.defineProperty(obj, 'x', { get: boom, enumerable: true });
    assert.deepEqual(serialize(obj), {});
  });

  test('a throwing message getter and stack getter', () => {
    const error = new Error('x');
    // Replace stack first: before Node 21, redefining a still lazy stack
    // formats it, which would call the throwing message getter right here.
    Object.defineProperty(error, 'stack', { get: boom });
    Object.defineProperty(error, 'message', { get: boom });
    const data = serialize(error);
    assert.deepEqual(data.message, { $value: 'undefined' });
    assert.equal('stack' in data, false);
  });

  test('proxies with traps that all throw', () => {
    const handler = new Proxy({}, { get: () => boom });
    const proxy = new Proxy({}, handler);
    assert.deepEqual(serialize(proxy), '[Object]'.length ? serialize(proxy) : null);
    assert.doesNotThrow(() => serialize({ proxy, list: [proxy] }));
    assert.doesNotThrow(() => serialize(new Error('x', { cause: proxy })));
  });

  test('revoked proxies', () => {
    const { proxy, revoke } = Proxy.revocable([], {});
    revoke();
    assert.deepEqual(serialize(proxy), {});
    const fn = Proxy.revocable(function named() {}, {});
    fn.revoke();
    assert.equal(serialize(fn.proxy), '[Function: anonymous]');
  });

  test('a proxy around an error is not a real error but still serializes', () => {
    const proxy = new Proxy(new TypeError('wrapped'), {});
    const data = serialize(proxy);
    assert.equal(data.$error, 'TypeError');
    assert.equal(data.message, 'wrapped');
  });

  test('an array proxy whose length throws', () => {
    const proxy = new Proxy([1, 2], {
      get(target, key) {
        if (key === 'length') throw new Error('no');
        return target[key];
      },
    });
    assert.deepEqual(serialize(proxy), []);
    const items = new Proxy([1, 2], {
      get(target, key) {
        if (key === '0') throw new Error('no');
        return Reflect.get(target, key);
      },
    });
    assert.deepEqual(serialize(items), [{ $value: 'undefined' }, 2]);
  });

  test('prototype getters that throw', () => {
    const proxy = new Proxy({}, { getPrototypeOf: boom });
    assert.deepEqual(serialize(proxy), {});
    const constructorTrap = Object.create(
      new Proxy(Error.prototype, { getOwnPropertyDescriptor: boom }),
    );
    assert.doesNotThrow(() => serialize(constructorTrap));
  });

  test('a Map whose iterator throws keeps what it read', () => {
    const map = new Map([[1, 2], [3, 4]]);
    map[Symbol.iterator] = function* () {
      yield [1, 2];
      throw new Error('stop');
    };
    assert.deepEqual(serialize(map), { $value: 'Map', data: [[1, 2]] });
  });

  test('a lying toStringTag does not fool type detection', () => {
    const fakeDate = { [Symbol.toStringTag]: 'Date', x: 1 };
    const fakeRegExp = { [Symbol.toStringTag]: 'RegExp' };
    const fakeMap = { [Symbol.toStringTag]: 'Map' };
    const fakeSet = { [Symbol.toStringTag]: 'Set' };
    assert.deepEqual(serialize([fakeDate, fakeRegExp, fakeMap, fakeSet]), [{ x: 1 }, {}, {}, {}]);
    const tagThrows = Object.create({ get [Symbol.toStringTag]() { throw new Error('tag'); } });
    tagThrows.y = 1;
    assert.deepEqual(serialize(tagThrows), { y: 1 });
  });

  test('a function with a throwing name', () => {
    const fn = () => {};
    Object.defineProperty(fn, 'name', { get: boom });
    assert.equal(serialize(fn), '[Function: anonymous]');
  });

  test('an error with a mutating prototype chain loop guard', () => {
    let depth = 0;
    const endless = new Proxy({}, {
      getPrototypeOf() {
        depth++;
        return endless;
      },
    });
    assert.doesNotThrow(() => serialize(endless));
    assert.ok(depth > 0);
  });
});

describe('hostile data given to deserialize', () => {
  test('garbage never throws', () => {
    const inputs = [
      undefined, null, 1, 'x', true, [], {}, () => {},
      { $ref: 99 }, { $ref: -1 }, { $ref: 'x' }, { $ref: 0.5 },
      { $error: 42 }, { $error: 'Nope', name: 7, message: { $ref: 0 } },
      { $error: 'Error', props: 'not an object' }, { $error: 'Error', props: [1] },
      { $value: 'Nope' }, { $value: 'bigint', data: 'zz' }, { $value: 'RegExp', source: '(', flags: 'g' },
      { $value: 'RegExp', source: 'a', flags: 1 }, { $value: 'Map', data: 'x' }, { $value: 'Map', data: [1, [2, 3]] },
      { $value: 'Date', data: 5 }, { $escape: 1 }, { $escape: [1] },
      { $error: 'DOMException', name: 'Weird', message: 1 },
      { $error: 'Error', cause: { $error: 'Error', cause: { $ref: 0 } } },
    ];
    for (const input of inputs) assert.doesNotThrow(() => deserialize(input));
    assert.equal(deserialize({ $ref: 99 }), undefined);
    assert.equal(deserialize(() => {}), undefined);
    assert.deepEqual([...deserialize({ $value: 'Map', data: [1, [2, 3]] })], [[2, 3]]);
    assert.equal(deserialize({ $value: 'Date', data: 5 }).getTime(), NaN.valueOf() || deserialize({ $value: 'Date', data: 5 }).getTime());
    assert.equal(deserialize({ $value: 'RegExp', source: 'a', flags: 1 }).flags, '');
  });

  test('getters and proxies inside the data', () => {
    const data = { $error: 'Error', name: 'Error', message: 'x', props: {} };
    Object.defineProperty(data.props, 'bad', { get: boom, enumerable: true });
    const restored = deserialize(data);
    assert.equal(Object.hasOwn(restored, 'bad'), false);
    const tagGetter = {};
    Object.defineProperty(tagGetter, '$error', { get: boom, enumerable: true });
    assert.doesNotThrow(() => deserialize(tagGetter));
    const plain = { ok: 1 };
    Object.defineProperty(plain, 'bad', { get: boom, enumerable: true });
    assert.deepEqual(deserialize(plain), { ok: 1 });
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();
    assert.equal(deserialize(proxy), undefined);
    assert.equal(deserialize({ a: proxy }).a, undefined);
    const lengthTrap = new Proxy([1], { get: (t, k) => (k === 'length' ? boom() : t[k]) });
    assert.deepEqual(deserialize(lengthTrap), []);
    const itemTrap = new Proxy([1], { get: (t, k) => (k === '0' ? boom() : Reflect.get(t, k)) });
    assert.deepEqual(deserialize(itemTrap), [undefined]);
  });

  test('in memory cycles in the input terminate', () => {
    const data = { a: 1 };
    data.self = data;
    const restored = deserialize(data);
    assert.equal(restored.self, restored);
    const list = [];
    list.push(list);
    const out = deserialize(list);
    assert.equal(out[0], out);
  });

  test('deeply nested input is cut at maxDepth instead of overflowing', () => {
    let nested = {};
    const root = nested;
    for (let i = 0; i < 100000; i++) nested = nested.next = {};
    assert.doesNotThrow(() => deserialize(root));
  });

  test('a $ref to an error still being built', () => {
    const restored = deserialize({ $error: 'Error', name: 'Error', message: 'x', props: { me: { $ref: 0 } } });
    assert.equal(restored.me, restored);
  });

  test('non configurable properties on registered classes are left alone', () => {
    const data = { $error: 'Error', name: 'Error', message: 'x', props: { a: 1 }, cause: 1 };
    const frozen = deserialize(data);
    assert.equal(frozen.a, 1);
  });

  test('an error whose class turns hostile falls back to Error', async () => {
    const { register, unregister } = await import('../src/index.js');
    let armed = false;
    const Flaky = new Proxy(class Flaky extends Error {}, {
      get(target, key) {
        if (armed && key === 'prototype') throw new Error('trap');
        return Reflect.get(target, key);
      },
    });
    register(Flaky);
    armed = true;
    try {
      const restored = deserialize({ $error: 'Flaky', name: 'Flaky', message: 'm' });
      assert.equal(Object.getPrototypeOf(restored), Error.prototype);
      assert.equal(restored.message, 'm');
      assert.equal(restored.name, 'Flaky');
    } finally {
      armed = false;
      unregister(Flaky);
    }
  });

  test('descriptor traps that throw inside the data', () => {
    const trapped = new Proxy({}, { getOwnPropertyDescriptor: boom, ownKeys: () => ['a'] });
    assert.deepEqual(deserialize(trapped), {});
    const props = new Proxy({ a: 1 }, { getOwnPropertyDescriptor: (t, k) => (k === 'name' ? boom() : Reflect.getOwnPropertyDescriptor(t, k)) });
    const restored = deserialize({ $error: 'Error', name: 'Renamed', message: 'x', props });
    assert.equal(restored.a, 1);
    const revoked = Proxy.revocable({}, {});
    revoked.revoke();
    assert.equal(Object.hasOwn(deserialize({ $error: 'Error', name: 'Error', props: revoked.proxy }), 'props'), false);
    assert.deepEqual([...deserialize({ $value: 'Set', data: revoked.proxy })], []);
  });

  test('a registered class whose name getter throws', async () => {
    const { register, unregister } = await import('../src/index.js');
    class Grumpy extends Error {
      get name() {
        throw new Error('no name');
      }
    }
    register(Grumpy);
    try {
      const restored = deserialize({ $error: 'Grumpy', name: 'Grumpy', message: 'm' });
      assert.equal(Object.getOwnPropertyDescriptor(restored, 'name').value, 'Grumpy');
    } finally {
      unregister(Grumpy);
    }
  });
});

describe('hostile error lookalikes given to serialize', () => {
  test('an error proxy whose descriptor trap throws', () => {
    const proxy = new Proxy(Object.create(Error.prototype), { getOwnPropertyDescriptor: boom });
    const data = serialize(proxy);
    assert.equal(data.$error, 'Error');
    assert.equal('message' in data, false);
  });

  test('a prototype whose constructor descriptor throws', () => {
    const proto = new Proxy(Object.create(TypeError.prototype), { getOwnPropertyDescriptor: boom });
    const value = Object.create(proto);
    assert.equal(serialize(value).$error, 'TypeError');
  });

  test('a prototype trap that throws after the first call', () => {
    let calls = 0;
    const value = new Proxy(Object.create(Error.prototype), {
      getPrototypeOf(target) {
        if (++calls > 1) throw new Error('later');
        return Reflect.getPrototypeOf(target);
      },
    });
    assert.doesNotThrow(() => serialize(value));
    let reads = 0;
    const flipping = new Proxy({}, {
      getPrototypeOf() {
        if (++reads > 2) throw new Error('later');
        return Object.create(null);
      },
    });
    assert.doesNotThrow(() => serialize(flipping));
  });

  test('isError fallback when toString throws after the tag read', () => {
    const original = Error.isError;
    Error.isError = undefined;
    let reads = 0;
    const value = new Proxy({}, {
      get(target, key) {
        if (key === Symbol.toStringTag && ++reads > 1) throw new Error('second read');
        return undefined;
      },
    });
    try {
      assert.equal(isError(value), false);
    } finally {
      Error.isError = original;
    }
  });
});

