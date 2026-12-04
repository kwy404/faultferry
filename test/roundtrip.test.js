import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { serialize, deserialize, register, unregister } from '../src/index.js';
import { snapshot } from './helpers.js';

const viaJson = (value, options) => deserialize(JSON.parse(JSON.stringify(serialize(value, options))), options);

function assertExact(value, options) {
  const restored = viaJson(value, options);
  assert.deepStrictEqual(snapshot(restored), snapshot(value));
  return restored;
}

describe('native error classes (ECMA-262 section 20.5)', () => {
  for (const Ctor of [Error, TypeError, RangeError, ReferenceError, SyntaxError, EvalError, URIError]) {
    test(Ctor.name, () => {
      const restored = assertExact(new Ctor('boom'));
      assert.ok(restored instanceof Ctor);
      assert.equal(restored.constructor, Ctor);
    });
  }

  test('an error without a message has no own message (20.5.1.1 step 3)', () => {
    const restored = assertExact(new Error());
    assert.equal(Object.hasOwn(restored, 'message'), false);
    assert.equal(restored.message, '');
  });

  test('the envelope is readable JSON', () => {
    const error = new TypeError('bad input');
    const data = serialize(error);
    assert.equal(data.$error, 'TypeError');
    assert.equal(data.name, 'TypeError');
    assert.equal(data.message, 'bad input');
    assert.equal(data.stack, error.stack);
    assert.deepEqual(Object.keys(data), ['$error', 'name', 'message', 'stack']);
  });

  test('stack is restored verbatim and removed when absent', () => {
    const error = new Error('x');
    assert.equal(viaJson(error).stack, error.stack);
    delete error.stack;
    const restored = assertExact(error);
    assert.equal(Object.hasOwn(restored, 'stack'), false);
  });

  test('a non string message and stack survive', () => {
    const error = new Error('x');
    Object.defineProperty(error, 'message', { value: 42, enumerable: false, writable: true, configurable: true });
    Object.defineProperty(error, 'stack', { value: { frames: 1 }, enumerable: false, writable: true, configurable: true });
    const restored = assertExact(error);
    assert.equal(restored.message, 42);
  });

  test('an own name is kept, enumerable or not', () => {
    const hidden = new Error('x');
    Object.defineProperty(hidden, 'name', { value: 'Hidden', enumerable: false, writable: true, configurable: true });
    assertExact(hidden);
    const visible = new Error('x');
    visible.name = 'Visible';
    assert.equal(viaJson(visible).name, 'Visible');
    assertExact(visible);
  });

  test('enumerable message and stack move to props', () => {
    const error = Object.assign(new Error(), { message: 'late' });
    assert.equal(serialize(error).props.message, 'late');
    assertExact(error);
  });
});

describe('cause (ECMA-262 section 20.5.8.1 InstallErrorCause)', () => {
  test('a cause chain', () => {
    const root = new RangeError('root');
    const mid = new TypeError('mid', { cause: root });
    const top = new Error('top', { cause: mid });
    const restored = assertExact(top);
    assert.ok(restored.cause instanceof TypeError);
    assert.ok(restored.cause.cause instanceof RangeError);
  });

  test('cause: undefined is different from no cause', () => {
    const restored = assertExact(new Error('x', { cause: undefined }));
    assert.equal(Object.hasOwn(restored, 'cause'), true);
    assert.equal(Object.hasOwn(viaJson(new Error('x')), 'cause'), false);
  });

  test('a cause assigned later is enumerable and stays enumerable', () => {
    const error = new Error('x');
    error.cause = 'later';
    const restored = assertExact(error);
    assert.equal(Object.getOwnPropertyDescriptor(restored, 'cause').enumerable, true);
  });

  test('non error causes', () => {
    for (const cause of ['text', 0, null, false, { code: 'E1' }, [1, 2], 10n, NaN]) {
      assertExact(new Error('x', { cause }));
    }
  });

  test('cycles: an error that is its own cause', () => {
    const error = new Error('loop');
    error.cause = error;
    const restored = assertExact(error);
    assert.equal(restored.cause, restored);
  });

  test('cycles: a two error loop through cause', () => {
    const a = new Error('a');
    const b = new Error('b', { cause: a });
    Object.defineProperty(a, 'cause', { value: b, enumerable: false, writable: true, configurable: true });
    const restored = assertExact(a);
    assert.equal(restored.cause.cause, restored);
    assert.deepEqual(serialize(a).cause.cause, { $ref: 0 });
  });

  test('shared references keep identity', () => {
    const shared = { id: 1 };
    const error = new Error('x', { cause: shared });
    error.again = shared;
    const restored = assertExact(error);
    assert.equal(restored.again, restored.cause);
  });
});

describe('AggregateError (ECMA-262 section 20.5.7)', () => {
  test('errors are restored as a non-enumerable own array', () => {
    const inner = [new TypeError('a'), 'plain', 3];
    const restored = assertExact(new AggregateError(inner, 'many'));
    assert.ok(restored instanceof AggregateError);
    assert.equal(restored.errors.length, 3);
    assert.ok(restored.errors[0] instanceof TypeError);
    assert.equal(Object.getOwnPropertyDescriptor(restored, 'errors').enumerable, false);
  });

  test('nested aggregates with a cause and no message', () => {
    const deep = new AggregateError([new AggregateError([new Error('leaf')])], undefined, { cause: 'why' });
    assertExact(deep);
  });

  test('an aggregate without errors keeps none', () => {
    const error = new AggregateError([], 'x');
    delete error.errors;
    const restored = assertExact(error);
    assert.equal(Object.hasOwn(restored, 'errors'), false);
  });
});

describe('SuppressedError (explicit resource management proposal)', { skip: typeof SuppressedError !== 'function' }, () => {
  test('error and suppressed are restored', () => {
    const error = new SuppressedError(new TypeError('dispose'), new RangeError('body'), 'both failed');
    const restored = assertExact(error);
    assert.ok(restored instanceof SuppressedError);
    assert.ok(restored.error instanceof TypeError);
    assert.ok(restored.suppressed instanceof RangeError);
  });

  test('missing fields stay missing', () => {
    const error = new SuppressedError(1, 2);
    delete error.error;
    delete error.suppressed;
    assertExact(error);
  });
});

describe('DOMException (WebIDL section 3.14)', () => {
  test('name, message and legacy code', () => {
    const error = new DOMException('stopped', 'AbortError');
    const data = serialize(error);
    assert.equal(data.$error, 'DOMException');
    assert.equal(data.name, 'AbortError');
    assert.equal(data.code, 20);
    const restored = assertExact(error);
    assert.ok(restored instanceof DOMException);
    assert.equal(restored.code, 20);
  });

  test('a name without a legacy code', () => {
    const restored = assertExact(new DOMException('m', 'NotAllowedError'));
    assert.equal(restored.code, 0);
  });

  test('a DOMException as a cause', () => {
    const error = new Error('fetch failed', { cause: new DOMException('timed out', 'TimeoutError') });
    const restored = assertExact(error);
    assert.equal(restored.cause.code, 23);
  });

  test('AbortSignal reasons', () => {
    const controller = new AbortController();
    controller.abort();
    const restored = assertExact(controller.signal.reason);
    assert.equal(restored.name, 'AbortError');
  });
});

describe('own enumerable properties', () => {
  test('node system errors keep errno, code, syscall and path', async () => {
    const { readFile } = await import('node:fs/promises');
    const error = await readFile('/definitely/not/here').catch((e) => e);
    const restored = assertExact(error);
    assert.equal(restored.code, 'ENOENT');
  });

  test('nested values of many kinds', () => {
    const error = new Error('x');
    Object.assign(error, {
      str: 's',
      num: 1.5,
      neg: -0,
      inf: -Infinity,
      nan: NaN,
      big: 12345678901234567890n,
      undef: undefined,
      nil: null,
      bool: true,
      date: new Date(Date.UTC(2026, 0, 2)),
      invalid: new Date(NaN),
      regexp: /a+b/giu,
      map: new Map([[{ k: 1 }, new Set([1, 'two'])]]),
      list: [1, [2, [3]]],
      nested: { deep: { deeper: new TypeError('inner') } },
    });
    assertExact(error);
  });

  test('__proto__ keys never pollute prototypes', () => {
    const payload = JSON.parse('{"__proto__": {"polluted": true}, "ok": 1}');
    const error = Object.assign(new Error('x'), { data: payload });
    Object.defineProperty(error, '__proto__', { value: { evil: 1 }, enumerable: true, writable: true, configurable: true });
    const restored = assertExact(error);
    assert.equal(Object.getPrototypeOf(restored), Error.prototype);
    assert.equal({}.polluted, undefined);
    assert.equal(Object.getPrototypeOf(restored.data), Object.prototype);
    const plain = viaJson(payload);
    assert.equal(Object.getPrototypeOf(plain), Object.prototype);
    assert.deepEqual(Object.keys(plain), ['__proto__', 'ok']);
  });

  test('objects that look like envelopes are escaped', () => {
    for (const value of [{ $error: 'TypeError' }, { $value: 'undefined' }, { $ref: 0 }, { $escape: {} }, { a: { $ref: 0 } }]) {
      assert.deepStrictEqual(viaJson(value), value);
    }
  });

  test('functions and symbols become descriptive strings', () => {
    function handler() {}
    const data = serialize({ handler, anon: (() => () => {})(), sym: Symbol('s') });
    assert.deepEqual(data, { handler: '[Function: handler]', anon: '[Function: anonymous]', sym: 'Symbol(s)' });
  });

  test('class instances become plain objects', () => {
    class Point {
      constructor() {
        this.x = 1;
      }
    }
    const restored = viaJson(new Point());
    assert.deepEqual(restored, { x: 1 });
  });

  test('sparse arrays fill holes with undefined', () => {
    // eslint-disable-next-line no-sparse-arrays
    assert.deepStrictEqual(viaJson([1, , 3]), [1, undefined, 3]);
  });
});

describe('thrown values that are not errors', () => {
  for (const value of ['message', 42, -0, NaN, Infinity, true, null, undefined, 7n, { reason: 'x' }, [1, 2]]) {
    test(`round trip of ${typeof value} ${String(value)}`, () => {
      assert.deepStrictEqual(snapshot(viaJson(value)), snapshot(value));
    });
  }

  test('strings and numbers travel unchanged', () => {
    assert.equal(serialize('plain'), 'plain');
    assert.equal(serialize(3), 3);
    assert.equal(serialize(null), null);
    assert.deepEqual(serialize(undefined), { $value: 'undefined' });
  });
});

describe('custom classes', () => {
  class HttpError extends Error {
    constructor(message, status) {
      super(message);
      this.name = 'HttpError';
      this.status = status;
    }
  }
  class NotFound extends HttpError {
    constructor(message) {
      super(message, 404);
      throw new Error('constructors are never called by deserialize');
    }
  }
  class ProtoNamed extends TypeError {}
  ProtoNamed.prototype.name = 'ProtoNamed';

  test('registered classes come back with their prototype', () => {
    register(HttpError);
    try {
      const restored = assertExact(new HttpError('down', 503));
      assert.ok(restored instanceof HttpError);
      assert.equal(restored.status, 503);
    } finally {
      unregister(HttpError);
    }
  });

  test('constructors are not invoked', () => {
    register(HttpError);
    register(NotFound);
    try {
      const error = Reflect.construct(HttpError, ['missing', 404], NotFound);
      const restored = assertExact(error);
      assert.ok(restored instanceof NotFound);
      assert.equal(serialize(error).$error, 'NotFound');
    } finally {
      unregister(NotFound);
      unregister('HttpError');
    }
  });

  test('unregistered classes fall back to the nearest known ancestor and keep the name', () => {
    const data = serialize(new ProtoNamed('x'));
    assert.equal(data.$error, 'TypeError');
    assert.equal(data.name, 'ProtoNamed');
    const restored = deserialize(data);
    assert.ok(restored instanceof TypeError);
    assert.equal(restored.name, 'ProtoNamed');
    assert.equal(Object.getOwnPropertyDescriptor(restored, 'name').enumerable, false);
  });

  test('per call classes', () => {
    const data = serialize(new ProtoNamed('x'), { classes: [ProtoNamed] });
    assert.equal(data.$error, 'ProtoNamed');
    assert.ok(deserialize(data, { classes: [ProtoNamed] }) instanceof ProtoNamed);
    const fallback = deserialize(data);
    assert.equal(Object.getPrototypeOf(fallback), Error.prototype);
    assert.equal(fallback.name, 'ProtoNamed');
  });

  test('custom wire names', () => {
    register(ProtoNamed, 'app.ProtoNamed');
    try {
      const data = serialize(new ProtoNamed('x'));
      assert.equal(data.$error, 'app.ProtoNamed');
      assertExact(new ProtoNamed('x'));
      register(ProtoNamed, 'app.Renamed');
      assert.equal(serialize(new ProtoNamed('x')).$error, 'app.Renamed');
      assert.equal(unregister('app.ProtoNamed'), false);
    } finally {
      unregister(ProtoNamed);
    }
  });

  test('a later class replaces an earlier one with the same key', () => {
    class A extends Error {}
    const B = class A extends Error {};
    register(A);
    register(B);
    try {
      assert.ok(deserialize(serialize(new B('x'))) instanceof B);
      assert.equal(serialize(new A('x')).$error, 'Error');
    } finally {
      unregister(B);
    }
  });

  test('classes extending AggregateError and DOMException', () => {
    class Batch extends AggregateError {}
    class Gone extends DOMException {}
    register(Batch);
    register(Gone);
    try {
      assertExact(new Batch([new Error('a')], 'batch'));
      const restored = assertExact(new Gone('m', 'NotFoundError'));
      assert.equal(restored.code, 8);
    } finally {
      unregister(Batch);
      unregister(Gone);
    }
  });

  test('a class that does not extend Error still builds a real error', () => {
    class Odd {}
    register(Odd);
    try {
      const restored = deserialize({ $error: 'Odd', name: 'Odd', message: 'm' });
      assert.ok(restored instanceof Odd);
      assert.equal(Object.prototype.toString.call(restored), '[object Error]');
    } finally {
      unregister(Odd);
    }
  });

  test('register validation errors', () => {
    assert.throws(() => register(null), { name: 'TypeError', message: 'register: expected an error class, got object' });
    assert.throws(() => register(() => {}), { name: 'TypeError', message: /expected an error class/ });
    assert.throws(() => register(class extends Error {}), { message: 'register: the class needs a non empty name' });
    assert.throws(() => register(class TypeError2 extends Error {}, 'TypeError'), {
      message: 'register: "TypeError" is the name of a built in error',
    });
    assert.equal(register(TypeError), TypeError);
    assert.equal(unregister(TypeError), false);
    assert.equal(unregister('nothing'), false);
    assert.throws(() => serialize(1, { classes: [1] }), { message: 'serialize: expected an error class, got number' });
  });
});
