# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## 0.1.1 - 2026-12-04

Fixed: the npm page shows the English README (translations moved to i18n/)

## [0.1.0] - 2026-12-04

### Added

- `serialize(value, options)` and `deserialize(data, options)` with an exact
  round trip for name, message, stack, cause (with cycles and shared
  references), AggregateError, SuppressedError, DOMException, own enumerable
  properties and thrown values that are not errors.
- `register(ErrorClass, name)` and `unregister(classOrName)` for custom error
  classes, plus a per call `classes` option.
- `isError(value)`, using the native `Error.isError` when present and a cross
  realm fallback otherwise.
- Limits: `maxDepth`, `maxNodes`, `maxLength` and `maxItems`; `stack: false`;
  `toJSON` support.
- ESM source, CommonJS build, hand written TypeScript types.
- Website with a live playground in English, Portuguese, Spanish and Japanese.
