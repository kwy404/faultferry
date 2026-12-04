# Contributing

Thanks for taking the time to help. Bug reports, failing test cases and small
focused pull requests are all welcome.

## Setup

```sh
git clone https://github.com/kwy404/faultferry.git
cd faultferry
npm test
```

The package has no runtime dependencies and no dev dependencies. Node.js 18 or
newer is enough to build and test.

## Scripts

| script | what it does |
| --- | --- |
| `npm test` | Builds `dist/` and runs the `node:test` suites. |
| `npm run coverage` | Runs the tests with coverage. Keep it at 100% of lines. |
| `npm run bench` | Benchmarks against serialize-error and structuredClone (install serialize-error next to the repo first, see `bench/index.mjs`). |
| `npm run size` | Prints the raw and gzip size of the source. |
| `npm run site` | Builds the website in `docs/` and checks it. |
| `npm run serve` | Serves `docs/` locally. |

## Guidelines

- Keep the wire format stable. A change to it needs a major version and a note
  in the changelog.
- `serialize` and `deserialize` must never throw because of their input. Add a
  test in `test/hostile.test.js` for every new kind of hostile value.
- Every behavior change comes with a test. Run `npm run coverage` before
  opening a pull request.
- Keep the public types in `index.d.ts` in sync with the source.
- Website strings live in `site/i18n/*.json`. When you add a key, add it to
  every language; the build fails otherwise.
- Write plain prose in docs and comments.

## Reporting bugs

Open an issue with the smallest input that shows the problem, the output you
expected and the output you got, plus your runtime and version.

For security problems, follow [SECURITY.md](SECURITY.md) instead.
