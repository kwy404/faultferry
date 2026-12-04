# Security policy

## Supported versions

Only the latest release receives fixes.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's
[security advisory form](https://github.com/kwy404/faultferry/security/advisories/new)
instead of a public issue. Include a minimal input that reproduces the problem.
You should get an answer within a week.

## Threat model

`deserialize` is designed to accept data from untrusted sources:

- It never calls constructors, getters, setters or `toJSON` methods found in
  the data. Errors are created with `Reflect.construct` on the registered
  class's native base and filled with `Object.defineProperty`.
- `__proto__`, `constructor` and `prototype` keys are stored as plain own data
  properties. They can never change the prototype of a restored object.
- Only classes you registered (or passed in `classes`) and the built in error
  classes can be created. Unknown names fall back to `Error`.
- `maxDepth` bounds recursion, and malformed input becomes `undefined` or a
  plain value instead of an exception.

`serialize` is designed to accept hostile values: throwing getters, revoked
proxies and prototype traps are skipped, and `maxDepth`, `maxNodes`,
`maxLength` and `maxItems` bound the size of the output.

## Leaking information

Stack traces and custom properties can contain file paths, internal hostnames
or user data. When you send errors to clients you do not trust, pass
`stack: false` and consider removing sensitive properties before calling
`serialize`, or give your error classes a `toJSON()` that returns only what is
safe to share.
