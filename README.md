<p align="center"><a href="https://github.com/sponsors/kwy404"><img src="https://img.shields.io/badge/Sponsor-kwy404-EA4AAA?style=for-the-badge&logo=githubsponsors&logoColor=white" alt="Sponsor kwy404 on GitHub"></a></p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/banner-dark.svg">
  <img alt="faultferry: send errors across processes and bring them back whole" src="assets/banner-light.svg" width="100%">
</picture>

**English** | [Português (Brasil)](i18n/README.pt.md) | [Español](i18n/README.es.md) | [日本語](i18n/README.ja.md)

[![CI](https://github.com/kwy404/faultferry/actions/workflows/ci.yml/badge.svg)](https://github.com/kwy404/faultferry/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/faultferry.svg)](https://www.npmjs.com/package/faultferry)
[![gzip size](https://img.shields.io/badge/gzip-4.7%20kB-e5484d.svg)](#size)
[![dependencies](https://img.shields.io/badge/dependencies-0-2f9e6e.svg)](package.json)
[![types](https://img.shields.io/badge/types-included-3aa6b9.svg)](index.d.ts)
[![license](https://img.shields.io/badge/license-MIT-a0673f.svg)](LICENSE)

**Serialize JavaScript errors to plain JSON and deserialize them back, exactly.** faultferry keeps the class, message, stack, cause chain (with cycles), AggregateError, SuppressedError, DOMException, custom error classes and thrown non errors, so you can send errors across processes and bring them back whole.

`JSON.stringify(new Error('boom'))` gives you `{}`. Workers, child processes, HTTP and message queues move data, not errors, so the class, the cause chain and every custom field get lost on the way. faultferry turns any thrown value into plain JSON and rebuilds it on the other side: same class, message, stack, cause chain (cycles included), AggregateError members, SuppressedError fields, DOMException name and code, and own properties. It never throws on hostile input and has zero dependencies.

Website and live playground: https://kwy404.github.io/faultferry/

## Install

```sh
npm i faultferry
```

ESM and CommonJS builds, hand written TypeScript types, Node.js 18 or newer, Bun, Deno and modern browsers.

## Quick start

```js
import { serialize, deserialize, register } from 'faultferry';

class HttpError extends Error {
  constructor(message, status, options) {
    super(message, options);
    this.name = 'HttpError';
    this.status = status;
  }
}
register(HttpError); // on both sides

const error = new HttpError('checkout failed', 502, { cause: new TypeError('fetch failed') });

const wire = JSON.stringify(serialize(error));
const back = deserialize(JSON.parse(wire));

back instanceof HttpError; // true
back.status; // 502
back.cause instanceof TypeError; // true
back.stack === error.stack; // true
```

Across a worker:

```js
// worker.js
self.onmessage = async ({ data }) => {
  try {
    postMessage({ ok: true, value: await run(data) });
  } catch (error) {
    postMessage({ ok: false, error: serialize(error) });
  }
};

// main.js
worker.onmessage = ({ data }) => {
  if (!data.ok) throw deserialize(data.error);
};
```

From a server to a browser, without leaking stack traces:

```js
app.use((error, req, res, next) => {
  res.status(error.status ?? 500).json(serialize(error, { stack: false, maxDepth: 8 }));
});
```

## API

### `serialize(value, options?)`

Converts any value, usually something that was thrown, into a plain value that `JSON.stringify`, `postMessage` and `structuredClone` accept. Never throws on hostile input.

| option | default | meaning |
| --- | --- | --- |
| `maxDepth` | `32` | Nesting limit. Deeper containers become `"[Object]"`, `"[Array]"`, `"[Map]"` or `"[Set]"`; deeper errors keep only class, name and message. |
| `maxNodes` | `10000` | Total containers and errors copied before the same truncation applies. |
| `maxLength` | `Infinity` | Longest string kept. Longer strings are cut and end with `...`. |
| `maxItems` | `Infinity` | Most array items, object keys and Map or Set entries copied per container. |
| `stack` | `true` | Include stack traces. Pass `false` before sending errors to untrusted clients. |
| `toJSON` | `true` | Honor `toJSON()` methods. On an error, the returned object replaces the own enumerable properties. |
| `classes` | `[]` | Extra error classes recognized for this call only. |

A negative or non numeric limit throws a `RangeError`; anything in `classes` that is not a named class throws a `TypeError`. Those are programming mistakes, not input problems.

### `deserialize(data, options?)`

Rebuilds a value produced by `serialize()`. Errors come back as real error objects with the right prototype. Constructors are never called, so required constructor arguments do not matter. Unknown classes come back as the closest known class (usually `Error`) with the original `name`. Never throws on hostile input.

| option | default | meaning |
| --- | --- | --- |
| `maxDepth` | `256` | Nesting limit. Deeper values become `undefined`. Keep it at least as high as the serializer's `maxDepth`. |
| `classes` | `[]` | Extra error classes recognized for this call only. |

### `register(ErrorClass, name?)`

Registers a custom error class under `name` (default: the class name) so `deserialize()` can rebuild its instances. Returns the class. Register the same classes on both sides. Built in errors are always known: `Error`, `TypeError`, `RangeError`, `ReferenceError`, `SyntaxError`, `EvalError`, `URIError`, `AggregateError`, `SuppressedError` (where it exists) and `DOMException`.

### `unregister(classOrName)`

Removes a registered class, by class or by name. Returns `true` when something was removed.

### `isError(value)`

`true` for real error objects, the ones with the internal `[[ErrorData]]` slot, including errors from other realms such as `node:vm` contexts and iframes. It uses the native [`Error.isError`](https://tc39.es/proposal-is-error/) when the runtime has it. The fallback checks `Object.prototype.toString` when the value has no own string `Symbol.toStringTag`, and otherwise asks `structuredClone`, which only clones real errors as errors. Objects that merely inherit from `Error.prototype` are not errors.

## The wire format

An error becomes an object with `$error` (the registry key), `name`, `message`, `stack` and only the fields it actually had:

```json
{
  "$error": "HttpError",
  "name": "HttpError",
  "message": "checkout failed",
  "stack": "HttpError: checkout failed\n    at ...",
  "cause": { "$error": "TypeError", "name": "TypeError", "message": "fetch failed", "stack": "..." },
  "props": { "name": "HttpError", "status": 502 }
}
```

- `cause`, `errors` (AggregateError), `error` and `suppressed` (SuppressedError) are written only when they are own properties of the error.
- `props` holds the own enumerable properties, or the result of `toJSON()`.
- `code` is written for DOMException for readability; the name decides the code on the way back.
- Values JSON cannot represent become small records: `{ "$value": "undefined" }`, `NaN`, `Infinity`, `-Infinity`, `-0`, `bigint`, `Date`, `RegExp`, `Map` and `Set`.
- Cycles and shared references become `{ "$ref": n }`, where `n` is the position of the target container in a depth first walk. They come back with the same identity.
- A plain object whose keys collide with these tags is wrapped in `{ "$escape": ... }`, so data never turns into an error by accident.
- Functions become `"[Function: name]"` and symbols become `"Symbol(description)"`.

## Behavior notes

- Own enumerable properties come back enumerable; `message`, `stack`, `cause`, `errors`, `error` and `suppressed` come back non enumerable, as the language creates them ([ECMA-262 InstallErrorCause](https://tc39.es/ecma262/#sec-installerrorcause), [AggregateError](https://tc39.es/ecma262/#sec-aggregate-error-objects)).
- An error that never had a stack comes back without one; the restored error never gets a fresh stack from the place where `deserialize` ran.
- Throwing getters, revoked proxies and prototype traps are skipped, never followed by an exception. A `message` getter that throws becomes a missing message.
- `__proto__` keys are stored and restored as plain data with `Object.defineProperty`, so they cannot change a prototype.
- A thrown string comes back as the same string. Nothing is wrapped in a fake error.

## Compared with structuredClone

Checked on Node 24 by `test/structured-clone.test.js`.

| After a round trip | faultferry | structuredClone |
| --- | --- | --- |
| Output | JSON safe value, any transport | Only structured clone channels, no text |
| Custom class instance | Same class (registered) | Plain `Error` |
| AggregateError `errors` | Kept | Lost, comes back as `Error` |
| SuppressedError | Kept | Lost |
| Own properties (`status`, `code`) | Kept | Dropped |
| Circular cause | Kept | Kept |
| DOMException name and code | Kept | Kept |
| Function in a cause or prop | Becomes `"[Function: name]"` | Throws `DataCloneError` |
| Proxy anywhere in the graph | Read safely or skipped | Throws `DataCloneError` |
| `message` getter that throws | Skipped | Throws |

## Why not serialize-error?

serialize-error is the long standing package for this job. faultferry makes different choices, all checked against serialize-error 13.1.0 on Node 24 in a scratch folder:

- A circular cause becomes the string `"[Circular]"` there; here it is restored as the same object.
- Shared references are duplicated there; here they keep their identity.
- DOMException comes back as a plain Error with `name` and `code` there; here it is a DOMException.
- SuppressedError `error` and `suppressed` are lost there; here they are kept.
- Thrown strings are wrapped in `NonError` there; here they stay strings. `undefined` is dropped, `NaN` becomes `null`, BigInt becomes `"10n"` and Date becomes a string there; here they come back as the same values.
- An own property getter that throws, or a revoked proxy, makes serialize-error throw; faultferry never throws on input.
- Custom classes need `addKnownErrorConstructor` there and `register` here; both work.

serialize-error has a much larger user base and a longer track record. If its output format already fits your system, it is a fine choice.

## Benchmarks

`npm run bench`, operations per second, median of five runs, higher is better. Node 24.16.0, AMD Ryzen 7 7800X3D, Windows x64, 2026-12-04.

| case | faultferry serialize | serialize-error serialize | faultferry deserialize | serialize-error deserialize | structuredClone (no JSON) |
| --- | ---: | ---: | ---: | ---: | ---: |
| simple TypeError | 1.65M | 893k | 548k | 143k | 697k |
| cause chain x6 | 319k | 160k | 98k | 10k | 193k |
| error with props | 821k | 426k | 313k | 121k | 757k |
| AggregateError x20 | 68k | 40k | 22k | 3k | 638k |

Serialize includes `JSON.stringify`; deserialize includes `JSON.parse`. structuredClone produces no JSON and drops the AggregateError members, which is why it is so fast in that case. serialize-error is installed only for the benchmark and is not a dependency.

## Size

4.7 kB gzip with comments and whitespace stripped (7.0 kB gzip as published, with JSDoc). `npm run size` prints the numbers. Zero runtime dependencies, `sideEffects: false`.

## Compatibility

Node.js 18 or newer (tested on 18, 20, 22 and 24 in CI, on Linux, Windows and macOS), Bun and Deno (smoke tests in CI), modern browsers, Web Workers and Service Workers. `SuppressedError` support turns on where the runtime has it.

## FAQ

**Why does `JSON.stringify(error)` return `{}`?** `message`, `stack` and `cause` are own properties that are not enumerable, and `JSON.stringify` only writes enumerable ones. `serialize(error)` copies those fields into a plain object first, and `deserialize` turns that object back into a real error.

**Is it safe to deserialize data from the network?** `deserialize` never calls constructors or getters from the data, never changes prototypes and treats `__proto__` keys as plain data. It only builds classes you registered. Pass `stack: false` when you serialize for untrusted clients.

**What happens to an unregistered custom class?** It travels as its closest known ancestor and keeps its name, so an unregistered `HttpError` comes back as an `Error` named `HttpError` with all its properties.

**Does it work with errors from `node:vm` or iframes?** Yes. Native classes from another realm are recognized by name, and `isError` checks the internal error slot instead of `instanceof`.

**Can I use it with `postMessage` without JSON?** Yes. The output of `serialize` is a plain value, so it can go through `postMessage` or `structuredClone` directly.

## Website

The website in `docs/` is built by `scripts/build-site.mjs` from `site/`. Built with [Monsoon](https://github.com/kwy404/monsoon), [Voodoo.js](https://github.com/kwy404/Voodoo.js) and [glyphfox](https://github.com/kwy404/glyphfox). Run `npm run site` and `npm run serve` to preview it.

## License

[MIT](LICENSE), Alexandre Kohler.
