/** Any value JSON can represent. serialize() always returns one. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * The envelope serialize() writes for an error. Fields other than `$error`
 * and `name` are present only when the original error had them.
 */
export interface SerializedError {
  /** Registry key of the class used to rebuild the error, such as "TypeError". */
  $error: string;
  /** The value of `error.name` (own or inherited), encoded. */
  name: JsonValue;
  /** Own non-enumerable `message` (always present for DOMException). */
  message?: JsonValue;
  /** The stack trace, unless `stack: false` was passed. */
  stack?: JsonValue;
  /** DOMException legacy code, for readability only. */
  code?: number;
  /** Own non-enumerable `cause`. */
  cause?: JsonValue;
  /** Own non-enumerable `errors` (AggregateError). */
  errors?: JsonValue;
  /** Own non-enumerable `error` (SuppressedError). */
  error?: JsonValue;
  /** Own non-enumerable `suppressed` (SuppressedError). */
  suppressed?: JsonValue;
  /** Own enumerable properties, or the result of `toJSON()`. */
  props?: { [key: string]: JsonValue };
}

/** Any class whose instances are errors, such as `class HttpError extends Error {}`. */
export type ErrorClass = abstract new (...args: any[]) => unknown;

export interface SerializeOptions {
  /**
   * Nesting limit. Deeper containers become "[Object]", "[Array]", "[Map]"
   * or "[Set]" and deeper errors keep only class, name and message.
   * @default 32
   */
  maxDepth?: number;
  /**
   * Total number of containers and errors copied before the same
   * truncation applies.
   * @default 10000
   */
  maxNodes?: number;
  /**
   * Longest string kept. Longer strings are cut and end with "...".
   * @default Infinity
   */
  maxLength?: number;
  /**
   * Most array items, object keys and Map or Set entries copied per container.
   * @default Infinity
   */
  maxItems?: number;
  /**
   * Include stack traces. Pass false before sending errors to untrusted clients.
   * @default true
   */
  stack?: boolean;
  /**
   * Honor `toJSON()` methods. On an error, the returned object replaces the
   * own enumerable properties.
   * @default true
   */
  toJSON?: boolean;
  /** Extra error classes recognized for this call only. */
  classes?: readonly ErrorClass[];
}

export interface DeserializeOptions {
  /**
   * Nesting limit. Deeper values become undefined. Keep it at least as high
   * as the serializer's maxDepth.
   * @default 256
   */
  maxDepth?: number;
  /** Extra error classes recognized for this call only. */
  classes?: readonly ErrorClass[];
}

/**
 * Converts any value, usually something that was thrown, into a plain value
 * that JSON.stringify, postMessage and structuredClone accept. Never throws
 * on hostile input.
 * @throws {RangeError} when a numeric option is negative or not a number
 * @throws {TypeError} when `classes` contains something that is not a named class
 */
export declare function serialize(value: unknown, options?: SerializeOptions): JsonValue;

/**
 * Rebuilds a value produced by serialize(). Errors come back as real error
 * objects with the right prototype. Unknown classes fall back to Error with
 * the original name. Never throws on hostile input.
 * @throws {RangeError} when `maxDepth` is negative or not a number
 * @throws {TypeError} when `classes` contains something that is not a named class
 */
export declare function deserialize<T = unknown>(data: unknown, options?: DeserializeOptions): T;

/**
 * Registers a custom error class under `name` (default: the class name) so
 * deserialize() can rebuild its instances. Constructors are never called.
 * Returns the class.
 * @throws {TypeError} when the class is not a function, has no name, or the
 *   name belongs to a built in error
 */
export declare function register<T extends ErrorClass>(ErrorClass: T, name?: string): T;

/**
 * Removes a class registered with register(), by class or by key.
 * Returns true when something was removed. Built in errors stay.
 */
export declare function unregister(classOrName: ErrorClass | string): boolean;

/**
 * True for real error objects (with the internal [[ErrorData]] slot),
 * including errors from other realms such as node:vm contexts and iframes.
 * Uses the native Error.isError when present.
 */
export declare function isError(value: unknown): value is Error;
