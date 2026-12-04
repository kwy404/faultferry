// Shared test helpers: an exact structural snapshot used to compare an
// original value with its restored copy, and a seeded random generator.

const nativeIsError = (value) => {
  const objectToString = Object.prototype.toString;
  return objectToString.call(value) === '[object Error]';
};

function readSafe(object, key) {
  try {
    return object[key];
  } catch {
    return '<threw>';
  }
}

/**
 * Builds a comparable description of a value: prototypes by reference,
 * every own string keyed property with its enumerable flag, error internals
 * (name, message, code) and identity (shared and circular references).
 */
export function snapshot(value, options = {}, seen = new Map()) {
  if (value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    return { primitive: value };
  }
  if (seen.has(value)) return { ref: seen.get(value) };
  const id = seen.size;
  seen.set(value, id);
  const out = { id, proto: Object.getPrototypeOf(value) };
  if (Error.isError ? Error.isError(value) : nativeIsError(value)) out.errorData = true;
  if (value instanceof Error || out.errorData || value instanceof DOMException) {
    out.name = snapshot(readSafe(value, 'name'), options, seen);
    out.message = snapshot(readSafe(value, 'message'), options, seen);
    if (value instanceof DOMException) out.code = value.code;
  }
  if (value instanceof Map) out.entries = [...value].map(([k, v]) => [snapshot(k, options, seen), snapshot(v, options, seen)]);
  if (value instanceof Set) out.entries = [...value].map((v) => snapshot(v, options, seen));
  if (value instanceof Date) out.time = value.getTime();
  if (value instanceof RegExp) out.regexp = String(value);
  const props = {};
  for (const key of Object.getOwnPropertyNames(value)) {
    if (key === 'stack' && options.ignoreStack) continue;
    const desc = Object.getOwnPropertyDescriptor(value, key);
    // defineProperty, so a key named __proto__ stays an own property of the
    // snapshot instead of replacing its prototype.
    Object.defineProperty(props, key, {
      value: { enumerable: desc.enumerable, value: snapshot(readSafe(value, key), options, seen) },
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  out.props = props;
  return out;
}

/** mulberry32, a tiny seeded PRNG so randomized tests are reproducible. */
export function rng(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
