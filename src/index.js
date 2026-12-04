// faultferry: send errors across processes and bring them back whole.
//
// serialize() turns any thrown value into a plain JSON safe value and
// deserialize() rebuilds it. Errors travel as an envelope tagged with the
// "$error" key; values JSON cannot hold travel as "$value" records; shared
// and circular references travel as "$ref" records that point at the
// pre-order index of an earlier container; a plain object that happens to
// use one of those keys is wrapped in "$escape". Both directions walk the
// fields in the same fixed order, so reference indexes always line up.

const OBJECT_PROTO = Object.prototype;
const ARRAY_PROTO = Array.prototype;
const objectToString = OBJECT_PROTO.toString;
const getOwnDescriptor = Object.getOwnPropertyDescriptor;
const defineProperty = Object.defineProperty;
const getPrototypeOf = Object.getPrototypeOf;
const fnToString = Function.prototype.toString;

const TAGS = ['$error', '$value', '$ref', '$escape'];
// Own properties of an error that travel as dedicated envelope fields when
// they are non-enumerable (the way the constructors create them).
const SPECIAL = ['cause', 'errors', 'error', 'suppressed'];
const NATIVE_NAMES = [
  'Error',
  'TypeError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'EvalError',
  'URIError',
  'AggregateError',
  'SuppressedError',
  'DOMException',
];

/** @type {Map<string, Function>} name to native constructor of this realm */
const natives = new Map();
for (const name of NATIVE_NAMES) {
  const ctor = globalThis[name];
  if (typeof ctor === 'function') natives.set(name, ctor);
}

/** @type {Map<string, Function>} key to class, natives included */
const registry = new Map(natives);
/** @type {Map<Function, string>} class to key, natives included */
const registryKeys = new Map();
for (const [name, ctor] of natives) registryKeys.set(ctor, name);

/** Cache of the native base constructor used to build a registered class. */
const baseCache = new WeakMap();

function hasOwn(object, key) {
  try {
    return getOwnDescriptor(object, key) !== undefined;
  } catch {
    return false;
  }
}

function protoOf(value) {
  try {
    return getPrototypeOf(value);
  } catch {
    return null;
  }
}

function isObjectLike(value) {
  return value !== null && (typeof value === 'object' || typeof value === 'function');
}

function fallbackIsError(value) {
  if (!isObjectLike(value)) return false;
  let tag;
  try {
    tag = value[Symbol.toStringTag];
  } catch {
    return false;
  }
  if (typeof tag !== 'string') {
    // Without a string tag, Object.prototype.toString reports the internal
    // [[ErrorData]] slot directly, in any realm.
    try {
      return objectToString.call(value) === '[object Error]';
    } catch {
      return false;
    }
  }
  // A string tag hides the slot from toString. The structured clone
  // algorithm still sees it: only objects with [[ErrorData]] clone into
  // errors, everything else clones into a plain object or throws.
  if (typeof structuredClone !== 'function') return value instanceof Error;
  // DOMException is a platform object that clones into a DOMException; the
  // HTML standard gives it [[ErrorData]], so it counts as an error.
  try {
    const copy = structuredClone(value);
    return objectToString.call(copy) === '[object Error]' || isDomInstance(copy);
  } catch {
    return false;
  }
}

function isDomInstance(value) {
  const Dom = natives.get('DOMException');
  return Dom !== undefined && value instanceof Dom;
}

/**
 * Tells whether a value is a real error object (it has the internal
 * [[ErrorData]] slot), including errors from other realms such as iframes
 * and node:vm contexts. Uses the native Error.isError when available.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isError(value) {
  const native = Error.isError;
  if (typeof native === 'function') return native(value);
  return fallbackIsError(value);
}

function isDomException(value) {
  try {
    if (isDomInstance(value)) return true;
  } catch {
    return false;
  }
  try {
    return objectToString.call(value) === '[object DOMException]';
  } catch {
    return false;
  }
}

function inheritsError(value) {
  let proto = protoOf(value);
  for (let i = 0; proto !== null && i < 100; i++) {
    if (proto === Error.prototype) return true;
    proto = protoOf(proto);
  }
  return false;
}


function functionName(fn) {
  try {
    const name = fn.name;
    return typeof name === 'string' ? name : '';
  } catch {
    return '';
  }
}

// Function.prototype.toString never throws for callables, proxies included.
function isNativeFunction(fn) {
  return fnToString.call(fn).endsWith('{ [native code] }');
}

/** Finds the registry key of an error by walking its prototype chain. */
function classKeyOf(error, local) {
  let proto = protoOf(error);
  for (let i = 0; proto !== null && i < 100; i++) {
    let ctor;
    try {
      const desc = getOwnDescriptor(proto, 'constructor');
      ctor = desc && desc.value;
    } catch {
      ctor = undefined;
    }
    if (typeof ctor === 'function') {
      const key = (local && local.keys.get(ctor)) || registryKeys.get(ctor);
      if (key !== undefined) return key;
      // A native constructor from another realm (iframe, node:vm context).
      const name = functionName(ctor);
      if (natives.has(name) && (name === 'DOMException' || isNativeFunction(ctor))) return name;
    }
    proto = protoOf(proto);
  }
  return isDomException(error) ? 'DOMException' : 'Error';
}

function checkClass(ErrorClass, name, where) {
  if (typeof ErrorClass !== 'function' || !isObjectLike(ErrorClass.prototype)) {
    throw new TypeError(`${where}: expected an error class, got ${typeof ErrorClass}`);
  }
  const key = name === undefined ? functionName(ErrorClass) : name;
  if (typeof key !== 'string' || key === '') {
    throw new TypeError(`${where}: the class needs a non empty name`);
  }
  if (natives.has(key) && natives.get(key) !== ErrorClass) {
    throw new TypeError(`${where}: "${key}" is the name of a built in error`);
  }
  return key;
}

/**
 * Registers a custom error class so deserialize() can rebuild its
 * instances with the right prototype. Register the same classes on both
 * sides. Returns the class, so it also works as a decorator style helper.
 * @template {Function} T
 * @param {T} ErrorClass
 * @param {string} [name] key used on the wire, defaults to ErrorClass.name
 * @returns {T}
 */
export function register(ErrorClass, name) {
  const key = checkClass(ErrorClass, name, 'register');
  if (natives.has(key)) return ErrorClass;
  const previous = registry.get(key);
  if (previous !== undefined) registryKeys.delete(previous);
  const previousKey = registryKeys.get(ErrorClass);
  if (previousKey !== undefined) registry.delete(previousKey);
  registry.set(key, ErrorClass);
  registryKeys.set(ErrorClass, key);
  return ErrorClass;
}

/**
 * Removes a class registered with register(), by class or by key.
 * Built in errors cannot be removed.
 * @param {Function | string} classOrName
 * @returns {boolean} true when something was removed
 */
export function unregister(classOrName) {
  const key = typeof classOrName === 'string' ? classOrName : registryKeys.get(classOrName);
  if (key === undefined || natives.has(key) || !registry.has(key)) return false;
  registryKeys.delete(registry.get(key));
  registry.delete(key);
  return true;
}

function localRegistry(classes, where) {
  if (classes === undefined || classes === null) return undefined;
  const local = { byKey: new Map(), keys: new Map() };
  for (const entry of classes) {
    const key = checkClass(entry, undefined, where);
    local.byKey.set(key, entry);
    local.keys.set(entry, key);
  }
  return local;
}

function limit(value, fallback, name, where) {
  if (value === undefined) return fallback;
  if (typeof value !== 'number' || Number.isNaN(value) || value < 0) {
    throw new RangeError(`${where}: options.${name} must be a non negative number`);
  }
  return value;
}

function setKey(target, key, value) {
  if (key === '__proto__') {
    defineProperty(target, key, { value, writable: true, enumerable: true, configurable: true });
  } else {
    target[key] = value;
  }
}

function readDescriptor(object, desc) {
  if ('value' in desc) return desc.value;
  try {
    return desc.get === undefined ? undefined : desc.get.call(object);
  } catch {
    return undefined;
  }
}

function ownKeys(object) {
  try {
    return Object.keys(object);
  } catch {
    return [];
  }
}

const sizeGetter = (Ctor) => {
  const desc = Ctor && getOwnDescriptor(Ctor.prototype, 'size');
  return desc && desc.get;
};
const mapSize = sizeGetter(globalThis.Map);
const setSize = sizeGetter(globalThis.Set);
const dateTime = Date.prototype.getTime;
const regexpSource = getOwnDescriptor(RegExp.prototype, 'source').get;

function brand(getter, value) {
  try {
    getter.call(value);
    return true;
  } catch {
    return false;
  }
}

class Encoder {
  constructor(options) {
    const where = 'serialize';
    const o = options == null ? {} : options;
    this.maxDepth = limit(o.maxDepth, 32, 'maxDepth', where);
    this.maxNodes = limit(o.maxNodes, 10000, 'maxNodes', where);
    this.maxLength = limit(o.maxLength, Infinity, 'maxLength', where);
    this.maxItems = limit(o.maxItems, Infinity, 'maxItems', where);
    this.stack = o.stack !== false;
    this.useToJSON = o.toJSON !== false;
    this.local = localRegistry(o.classes, where);
    this.seen = new Map();
    this.ids = 0;
  }

  string(value) {
    if (value.length <= this.maxLength) return value;
    return value.slice(0, this.maxLength) + '...';
  }

  open(value, depth) {
    if (depth >= this.maxDepth || this.ids >= this.maxNodes) return false;
    this.seen.set(value, this.ids++);
    return true;
  }

  value(value, depth, skipToJSON) {
    switch (typeof value) {
      case 'string':
        return this.string(value);
      case 'number':
        if (value === 0 && 1 / value < 0) return { $value: '-0' };
        return Number.isFinite(value) ? value : { $value: String(value) };
      case 'boolean':
        return value;
      case 'undefined':
        return { $value: 'undefined' };
      case 'bigint':
        return { $value: 'bigint', data: value.toString() };
      case 'symbol':
        return this.string(value.toString());
      case 'function':
        return `[Function: ${functionName(value) || 'anonymous'}]`;
    }
    if (value === null) return null;
    const ref = this.seen.get(value);
    if (ref !== undefined) return { $ref: ref };
    if (isError(value)) return this.error(value, depth);
    const proto = protoOf(value);
    if (proto !== OBJECT_PROTO && proto !== ARRAY_PROTO && proto !== null) {
      if (inheritsError(value) || isDomException(value)) return this.error(value, depth);
    }
    let tag;
    try {
      tag = objectToString.call(value);
    } catch {
      tag = '';
    }
    if (tag === '[object Date]' && brand(dateTime, value)) {
      const time = dateTime.call(value);
      return { $value: 'Date', data: Number.isNaN(time) ? null : new Date(time).toISOString() };
    }
    if (tag === '[object RegExp]' && brand(regexpSource, value)) {
      return { $value: 'RegExp', source: value.source, flags: value.flags };
    }
    if (tag === '[object Map]' && mapSize && brand(mapSize, value)) return this.collection(value, depth, 'Map');
    if (tag === '[object Set]' && setSize && brand(setSize, value)) return this.collection(value, depth, 'Set');
    let array;
    try {
      array = Array.isArray(value);
    } catch {
      array = false;
    }
    if (array) return this.array(value, depth);
    if (this.useToJSON && !skipToJSON) {
      let toJSON;
      try {
        toJSON = value.toJSON;
      } catch {
        toJSON = undefined;
      }
      if (typeof toJSON === 'function') {
        let result;
        try {
          result = toJSON.call(value, '');
        } catch {
          return this.object(value, depth);
        }
        return this.value(result, depth, true);
      }
    }
    return this.object(value, depth);
  }

  array(value, depth) {
    if (!this.open(value, depth)) return '[Array]';
    let length;
    try {
      length = value.length >>> 0;
    } catch {
      length = 0;
    }
    const count = Math.min(length, this.maxItems);
    const out = [];
    for (let i = 0; i < count; i++) {
      let item;
      try {
        item = value[i];
      } catch {
        item = undefined;
      }
      out.push(this.value(item, depth + 1));
    }
    return out;
  }

  object(value, depth) {
    if (!this.open(value, depth)) return '[Object]';
    const out = {};
    const keys = ownKeys(value);
    const count = Math.min(keys.length, this.maxItems);
    let escape = false;
    for (let i = 0; i < count; i++) {
      const key = keys[i];
      let item;
      try {
        item = value[key];
      } catch {
        continue;
      }
      if (!escape && key.charCodeAt(0) === 36 && TAGS.includes(key)) escape = true;
      setKey(out, key, this.value(item, depth + 1));
    }
    return escape ? { $escape: out } : out;
  }

  collection(value, depth, kind) {
    if (!this.open(value, depth)) return `[${kind}]`;
    const data = [];
    let count = 0;
    try {
      for (const entry of value) {
        if (count++ >= this.maxItems) break;
        data.push(
          kind === 'Map'
            ? [this.value(entry[0], depth + 1), this.value(entry[1], depth + 1)]
            : this.value(entry, depth + 1),
        );
      }
    } catch {
      // A hostile iterator stops the copy, what was read so far is kept.
    }
    return { $value: kind, data };
  }

  read(error, key) {
    try {
      return error[key];
    } catch {
      return undefined;
    }
  }

  error(error, depth) {
    const key = classKeyOf(error, this.local);
    const shallow = !this.open(error, depth) && this.seen.set(error, this.ids++);
    const dom = key === 'DOMException' || isDomException(error);
    const out = { $error: key };
    const name = this.read(error, 'name');
    out.name = this.value(name === undefined ? 'Error' : name, depth + 1);
    let desc;
    try {
      desc = getOwnDescriptor(error, 'message');
    } catch {
      desc = undefined;
    }
    if (dom) out.message = this.value(this.read(error, 'message'), depth + 1);
    else if (desc !== undefined && !desc.enumerable) out.message = this.value(readDescriptor(error, desc), depth + 1);
    if (shallow) return out;

    if (this.stack) {
      let own;
      try {
        own = getOwnDescriptor(error, 'stack');
      } catch {
        own = undefined;
      }
      if (own === undefined || !own.enumerable) {
        const stack = own === undefined ? this.read(error, 'stack') : readDescriptor(error, own);
        if (stack !== undefined) out.stack = this.value(stack, depth + 1);
      }
    }
    if (dom) {
      const code = this.read(error, 'code');
      if (typeof code === 'number') out.code = code;
    }
    for (const special of SPECIAL) {
      let own;
      try {
        own = getOwnDescriptor(error, special);
      } catch {
        own = undefined;
      }
      if (own !== undefined && !own.enumerable) out[special] = this.value(readDescriptor(error, own), depth + 1);
    }

    let source = error;
    if (this.useToJSON) {
      const toJSON = this.read(error, 'toJSON');
      if (typeof toJSON === 'function') {
        try {
          const result = toJSON.call(error, '');
          if (isObjectLike(result) && result !== error) source = result;
        } catch {
          // Fall back to the own properties.
        }
      }
    }
    const keys = ownKeys(source);
    const count = Math.min(keys.length, this.maxItems);
    let props;
    for (let i = 0; i < count; i++) {
      const prop = keys[i];
      if (prop === 'stack' && !this.stack) continue;
      let item;
      try {
        item = source[prop];
      } catch {
        continue;
      }
      if (props === undefined) props = {};
      setKey(props, prop, this.value(item, depth + 1));
    }
    if (props !== undefined) out.props = props;
    return out;
  }
}

/**
 * @typedef {object} SerializeOptions
 * @property {number} [maxDepth] nesting limit, deeper containers become
 *   "[Object]", "[Array]", "[Map]" or "[Set]" and deeper errors keep only
 *   class, name and message (default 32)
 * @property {number} [maxNodes] total number of containers and errors
 *   copied before the same truncation applies (default 10000)
 * @property {number} [maxLength] longest string kept, longer strings are cut
 *   and end with "..." (default Infinity)
 * @property {number} [maxItems] most array items, object keys and
 *   collection entries copied per container (default Infinity)
 * @property {boolean} [stack] include stack traces (default true)
 * @property {boolean} [toJSON] honor toJSON() methods (default true)
 * @property {Function[]} [classes] extra error classes for this call only
 */

/**
 * Converts any value (usually something that was thrown) into a plain value
 * that JSON.stringify, postMessage and structuredClone accept, keeping
 * everything deserialize() needs to rebuild it. Never throws on hostile
 * input; it only throws a RangeError or TypeError for invalid options.
 * @param {unknown} value
 * @param {SerializeOptions} [options]
 * @returns {unknown}
 */
export function serialize(value, options) {
  const encoder = new Encoder(options);
  try {
    return encoder.value(value, 0);
    /* node:coverage disable */
  } catch {
    // Last resort guard, every read above is already protected.
    return { $error: 'Error', name: 'Error', message: 'faultferry: value could not be serialized' };
  }
  /* node:coverage enable */
}

function isPlainRecord(value) {
  if (!isObjectLike(value) || typeof value === 'function') return false;
  try {
    return !Array.isArray(value);
  } catch {
    return false;
  }
}

function field(record, key) {
  try {
    const desc = getOwnDescriptor(record, key);
    return desc === undefined ? undefined : desc;
  } catch {
    return undefined;
  }
}

function nativeBase(Class) {
  const cached = baseCache.get(Class);
  if (cached !== undefined) return cached;
  let base = Error;
  let current = Class;
  for (let i = 0; typeof current === 'function' && i < 100; i++) {
    const key = registryKeys.get(current);
    if (key !== undefined && natives.get(key) === current) {
      base = current;
      break;
    }
    current = protoOf(current);
  }
  baseCache.set(Class, base);
  return base;
}

function define(target, key, value) {
  try {
    defineProperty(target, key, { value, writable: true, enumerable: false, configurable: true });
    /* node:coverage disable */
  } catch {
    // Non configurable property on an exotic error, keep what is there.
  }
  /* node:coverage enable */
}

class Decoder {
  constructor(options) {
    const where = 'deserialize';
    const o = options == null ? {} : options;
    this.maxDepth = limit(o.maxDepth, 256, 'maxDepth', where);
    this.local = localRegistry(o.classes, where);
    this.refs = [];
    this.inputs = new Map();
  }

  value(data, depth) {
    if (!isObjectLike(data)) return data;
    if (typeof data === 'function') return undefined;
    const known = this.inputs.get(data);
    if (known !== undefined) return known;
    if (depth > this.maxDepth) return undefined;
    let array;
    try {
      array = Array.isArray(data);
    } catch {
      return undefined;
    }
    if (array) {
      const out = [];
      this.refs.push(out);
      this.inputs.set(data, out);
      let length;
      try {
        length = data.length;
      } catch {
        length = 0;
      }
      for (let i = 0; i < length; i++) {
        let item;
        try {
          item = data[i];
        } catch {
          item = undefined;
        }
        out.push(this.value(item, depth + 1));
      }
      return out;
    }
    let tag;
    if ((tag = field(data, '$ref'))) {
      const index = tag.value;
      return Number.isInteger(index) && index >= 0 && index < this.refs.length ? this.refs[index] : undefined;
    }
    if ((tag = field(data, '$error'))) return this.error(data, tag.value, depth);
    if ((tag = field(data, '$value'))) return this.special(data, tag.value, depth);
    if ((tag = field(data, '$escape'))) {
      return isPlainRecord(tag.value) ? this.object(tag.value, depth) : undefined;
    }
    return this.object(data, depth);
  }

  object(data, depth) {
    const out = {};
    this.refs.push(out);
    this.inputs.set(data, out);
    for (const key of ownKeys(data)) {
      let item;
      try {
        item = data[key];
      } catch {
        continue;
      }
      setKey(out, key, this.value(item, depth + 1));
    }
    return out;
  }

  special(data, kind, depth) {
    const payload = field(data, 'data');
    const raw = payload && payload.value;
    switch (kind) {
      case 'undefined':
        return undefined;
      case 'NaN':
        return NaN;
      case 'Infinity':
        return Infinity;
      case '-Infinity':
        return -Infinity;
      case '-0':
        return -0;
      case 'bigint':
        try {
          return BigInt(raw);
        } catch {
          return undefined;
        }
      case 'Date':
        return new Date(typeof raw === 'string' ? raw : NaN);
      case 'RegExp': {
        const source = field(data, 'source');
        const flags = field(data, 'flags');
        try {
          return new RegExp(String(source && source.value), flags && typeof flags.value === 'string' ? flags.value : '');
        } catch {
          return undefined;
        }
      }
      case 'Map':
      case 'Set': {
        const out = kind === 'Map' ? new Map() : new Set();
        this.refs.push(out);
        this.inputs.set(data, out);
        let items;
        try {
          items = Array.isArray(raw) ? raw : [];
        } catch {
          items = [];
        }
        for (const item of items) {
          if (kind === 'Set') {
            out.add(this.value(item, depth + 1));
          } else if (Array.isArray(item)) {
            const k = this.value(item[0], depth + 1);
            out.set(k, this.value(item[1], depth + 1));
          }
        }
        return out;
      }
      default:
        return undefined;
    }
  }

  lookup(key) {
    if (typeof key === 'string') {
      const local = this.local && this.local.byKey.get(key);
      if (local !== undefined) return local;
      const known = registry.get(key);
      if (known !== undefined) return known;
    }
    return Error;
  }

  error(data, key, depth) {
    const Class = this.lookup(key);
    const id = this.refs.length;
    this.refs.push(undefined);
    const nameField = field(data, 'name');
    const name = nameField && this.value(nameField.value, depth + 1);
    const messageField = field(data, 'message');
    const message = messageField && this.value(messageField.value, depth + 1);
    const base = nativeBase(Class);
    const textMessage = typeof message === 'string' ? message : undefined;
    let error;
    // The restored error gets its stack from the data, so skip capturing a
    // fresh one (the most expensive part of constructing an error in V8).
    const limit = Error.stackTraceLimit;
    if (typeof limit === 'number') Error.stackTraceLimit = 0;
    try {
      if (base === natives.get('AggregateError')) error = Reflect.construct(base, [[], textMessage], Class);
      else if (base === natives.get('SuppressedError')) {
        error = Reflect.construct(base, [undefined, undefined, textMessage], Class);
      } else if (base === natives.get('DOMException')) {
        error = Reflect.construct(base, [textMessage, typeof name === 'string' ? name : 'Error'], Class);
      } else error = Reflect.construct(base, [textMessage], Class);
    } catch {
      error = new Error(textMessage);
    } finally {
      if (typeof limit === 'number') Error.stackTraceLimit = limit;
    }
    this.refs[id] = error;
    this.inputs.set(data, error);
    if (messageField && textMessage === undefined) define(error, 'message', message);

    const propsField = field(data, 'props');
    const props = propsField && isPlainRecord(propsField.value) ? propsField.value : undefined;
    if (nameField && !(props && hasOwn(props, 'name'))) {
      let current;
      try {
        current = error.name;
      } catch {
        current = undefined;
      }
      if (current !== name) define(error, 'name', name);
    }

    const stackField = field(data, 'stack');
    if (stackField) define(error, 'stack', this.value(stackField.value, depth + 1));
    else {
      try {
        delete error.stack;
        /* node:coverage disable */
      } catch {
        // Ignore, some engines keep a non configurable stack.
      }
      /* node:coverage enable */
    }
    for (const special of SPECIAL) {
      const entry = field(data, special);
      if (entry) define(error, special, this.value(entry.value, depth + 1));
      else if (hasOwn(error, special)) {
        try {
          delete error[special];
          /* node:coverage disable */
        } catch {
          // Constructors only create configurable properties.
        }
        /* node:coverage enable */
      }
    }
    if (props) {
      for (const prop of ownKeys(props)) {
        let item;
        try {
          item = props[prop];
        } catch {
          continue;
        }
        try {
          defineProperty(error, prop, {
            value: this.value(item, depth + 1),
            writable: true,
            enumerable: true,
            configurable: true,
          });
        } catch {
          // Non configurable property, leave it.
        }
      }
    }
    return error;
  }
}

/**
 * @typedef {object} DeserializeOptions
 * @property {number} [maxDepth] nesting limit, deeper values become
 *   undefined (default 256)
 * @property {Function[]} [classes] extra error classes for this call only
 */

/**
 * Rebuilds a value produced by serialize(): errors come back as real error
 * objects with the right prototype, name, message, stack, cause, errors and
 * own properties. Unknown error classes fall back to Error with the original
 * name. Never throws on hostile input.
 * @param {unknown} data
 * @param {DeserializeOptions} [options]
 * @returns {unknown}
 */
export function deserialize(data, options) {
  const decoder = new Decoder(options);
  try {
    return decoder.value(data, 0);
    /* node:coverage disable */
  } catch {
    // Last resort guard, every read above is already protected.
    return undefined;
  }
  /* node:coverage enable */
}
