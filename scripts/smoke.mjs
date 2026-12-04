// Runtime agnostic smoke test for Bun, Deno and browsers' module loaders:
// no node:test, only the public API and plain checks.
import { serialize, deserialize, register, unregister, isError } from '../src/index.js';

let failures = 0;
function check(label, condition) {
  if (!condition) {
    failures++;
    console.error(`not ok - ${label}`);
  } else {
    console.log(`ok - ${label}`);
  }
}

const trip = (value) => deserialize(JSON.parse(JSON.stringify(serialize(value))));

class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}
register(HttpError);

const root = new RangeError('root');
const top = new HttpError('upstream failed', 502);
Object.defineProperty(top, 'cause', { value: root, writable: true, configurable: true });
const aggregate = new AggregateError([top, 'text', 7n], 'batch');
aggregate.self = aggregate;

const back = trip(aggregate);
check('AggregateError class', back instanceof AggregateError);
check('errors restored', back.errors.length === 3 && back.errors[2] === 7n);
check('custom class', back.errors[0] instanceof HttpError && back.errors[0].status === 502);
check('cause chain', back.errors[0].cause instanceof RangeError);
check('cycle', back.self === back);
check('stack kept', back.stack === aggregate.stack);
check('isError true', isError(back) && isError(new TypeError('x')));
check('isError false', !isError({ name: 'Error', message: 'x' }));
check('non error values', trip(undefined) === undefined && trip('s') === 's' && Number.isNaN(trip(NaN)));
if (typeof DOMException === 'function') {
  const dom = trip(new DOMException('stop', 'AbortError'));
  check('DOMException', dom instanceof DOMException && dom.name === 'AbortError' && dom.code === 20);
}
if (typeof SuppressedError === 'function') {
  const suppressed = trip(new SuppressedError(new Error('a'), new Error('b'), 'm'));
  check('SuppressedError', suppressed instanceof SuppressedError && suppressed.error.message === 'a');
}
check('unregister', unregister(HttpError));

if (failures > 0) {
  console.error(`${failures} check(s) failed`);
  if (typeof process !== 'undefined') process.exitCode = 1;
  else if (typeof Deno !== 'undefined') Deno.exit(1);
}
