// Builds the website in docs/ from site/template.html, one strings file per
// language (site/i18n/*.json), the library source (inlined so the page
// always runs the real code), site/highlight.js, site/app.js, the inlined
// glyphfox icons (site/icons.json) and the saved benchmark (site/bench.json).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { mascot } from './mascot.mjs';
import { heroScene, dockScene, chainSpot, stampSpot, shieldSpot, realmSpot, lostScene } from './illustrations.mjs';
import { strip } from './size.mjs';
import { highlight, escapeHtml } from '../site/highlight.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const BASE = 'https://kwy404.github.io/faultferry/';

const LANGS = [
  { code: 'en', html: 'en', hreflang: 'en', dir: '', label: 'English', short: 'EN' },
  { code: 'pt', html: 'pt-BR', hreflang: 'pt-BR', dir: 'pt/', label: 'Português (Brasil)', short: 'PT' },
  { code: 'es', html: 'es', hreflang: 'es', dir: 'es/', label: 'Español', short: 'ES' },
  { code: 'ja', html: 'ja', hreflang: 'ja', dir: 'ja/', label: '日本語', short: 'JA' },
];

const facts = JSON.parse(read('site/facts.json'));
const icons = JSON.parse(read('site/icons.json')).icons;
const bench = JSON.parse(read('site/bench.json'));
const template = read('site/template.html');
const en = JSON.parse(read('site/i18n/en.json'));

// ------------------------------------------------------------ library inline
const toScript = (source) => source.replace(/^export function /gm, 'function ');
const version = JSON.parse(read('package.json')).version;
const library = toScript(read('src/index.js'));
if (/^\s*export\b/m.test(library)) throw new Error('build-site: unsupported export in src/index.js');
const highlighter = toScript(read('site/highlight.js'));
const app = read('site/app.js');
const script = `// faultferry ${JSON.parse(read('package.json')).version}, inlined from src/index.js\n${library}\n${highlighter}\n${app}`;

const gzip = `${(gzipSync(strip(read('src/index.js')), { level: 9 }).length / 1024).toFixed(1)} kB`;

// ------------------------------------------------------------ code samples
const CODE = {
  worker: `// worker.js
import { serialize } from 'faultferry';

self.onmessage = async ({ data }) => {
  try {
    postMessage({ ok: true, value: await run(data) });
  } catch (error) {
    postMessage({ ok: false, error: serialize(error) });
  }
};

// main.js
import { deserialize } from 'faultferry';

worker.onmessage = ({ data }) => {
  if (!data.ok) throw deserialize(data.error); // same class, cause and stack
};`,
  http: `import { serialize, deserialize } from 'faultferry';

// server: never leak stack traces to clients
app.use((error, req, res, next) => {
  res.status(error.status ?? 500).json(serialize(error, { stack: false, maxDepth: 8 }));
});

// client
const response = await fetch('/api/orders', { method: 'POST', body });
if (!response.ok) throw deserialize(await response.json());`,
  ipc: `import { fork } from 'node:child_process';
import { serialize, deserialize } from 'faultferry';

// child.js
process.on('uncaughtException', (error) => {
  process.send({ type: 'crash', error: serialize(error) });
});

// parent.js
fork('child.js').on('message', (message) => {
  if (message.type === 'crash') {
    const error = deserialize(message.error);
    console.error(error.cause); // the whole cause chain, cycles included
  }
});`,
  classes: `import { register, serialize, deserialize } from 'faultferry';

export class HttpError extends Error {
  constructor(message, status, options) {
    super(message, options);
    this.name = 'HttpError';
    this.status = status;
  }
}

register(HttpError); // on both sides

const data = serialize(new HttpError('upstream down', 503, { cause: new TypeError('fetch failed') }));
const error = deserialize(data);

error instanceof HttpError; // true, the constructor was not called
error.cause instanceof TypeError; // true`,
};

const WIRE = `const cause = new RangeError('root');

JSON.stringify(new TypeError('boom', { cause }));
// '{}'

JSON.stringify(serialize(new TypeError('boom', { cause })));
// {"$error":"TypeError","name":"TypeError",
//  "message":"boom","stack":"...",
//  "cause":{"$error":"RangeError","name":"RangeError",
//    "message":"root","stack":"..."}}`;

const HOWTO = [
  ['howto_1', 'terminal', 'npm i faultferry', 'sh'],
  ['howto_2', 'arrow-right', `import { serialize } from 'faultferry';

try {
  await job();
} catch (error) {
  channel.send(JSON.stringify(serialize(error)));
}`, 'js'],
  ['howto_3', 'refresh', `import { deserialize } from 'faultferry';

channel.on('message', (text) => {
  throw deserialize(JSON.parse(text));
});`, 'js'],
];

function howto(t) {
  return HOWTO.map(([key, ico, code, langName], i) => {
    const body = langName === 'sh' ? `<span class="tk-punct">$</span> ${escapeHtml(code)}` : highlight(code, 'js');
    return `<article class="ff-card ff-step" data-reveal style="--i:${i}">
  <div class="ff-step-head"><span class="ff-tile ff-tile-${i}">${icon(ico)}</span><span class="ff-step-n">${i + 1}</span></div>
  <p>${escapeHtml(t[key])}</p>
  <div class="ff-win ff-step-win"><div class="ff-win-bar"><span class="ff-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="ff-win-title">${langName === 'sh' ? 'terminal' : i === 1 ? 'sender.js' : 'receiver.js'}</span><span class="ff-step-copy"><ff-copy text="${escapeHtml(code)}"></ff-copy></span></div><div class="ff-win-body"><pre class="ff-code"><code>${body}</code></pre></div></div>
</article>`;
  }).join('\n');
}

const API = [
  ['serialize(value, options?)', 'api_serialize'],
  ['deserialize(data, options?)', 'api_deserialize'],
  ['register(ErrorClass, name?)', 'api_register'],
  ['unregister(classOrName)', 'api_unregister'],
  ['isError(value)', 'api_isError'],
];

// ------------------------------------------------------------ rendering helpers
function icon(name) {
  const svg = icons[name];
  if (!svg) throw new Error(`build-site: missing icon ${name}, add it to scripts/icons.mjs`);
  return `<span class="ff-ico">${svg}</span>`;
}

const logo = `<svg viewBox="0 0 64 64" aria-hidden="true">${mascot}</svg>`;

// Gives every id inside an inline SVG a prefix, so several illustrations can
// share one page without clashing gradient ids.
function scope(svg, prefix) {
  return svg
    .replace(/\bid="([\w-]+)"/g, `id="${prefix}-$1"`)
    .replace(/url\(#([\w-]+)\)/g, `url(#${prefix}-$1)`)
    .replace(/aria-labelledby="([\w-]+)"/g, `aria-labelledby="${prefix}-$1"`);
}

function compareTable(t) {
  const cell = (kind, ico, text) => `<span class="ff-cell ff-${kind}"><span class="ff-mark">${icon(ico)}</span>${escapeHtml(text)}</span>`;
  const Y = (text = t.cmp_yes) => cell('yes', 'check', text);
  const N = (text = t.cmp_no) => cell('no', 'x', text);
  const M = (text) => cell('mid', 'triangle-alert', text);
  const rows = [
    [t.cmp_custom, Y(), M(t.cmp_custom_se), N()],
    [t.cmp_aggregate, Y(), Y(), N()],
    [t.cmp_suppressed, Y(), N(), N()],
    [t.cmp_dom, Y(), M(t.cmp_dom_se), Y()],
    [t.cmp_cycle, Y(), M(t.cmp_cycle_se), Y()],
    [t.cmp_props, Y(), Y(), N()],
    [t.cmp_values, Y(), M(t.cmp_values_se), Y()],
    [t.cmp_nonerror, Y(), M(t.cmp_nonerror_se), Y(t.cmp_nonerror_sc)],
    [t.cmp_hostile, Y(t.cmp_hostile_ff), N(t.cmp_hostile_se), N(t.cmp_hostile_sc)],
    [t.cmp_json, Y(), Y(), N()],
  ];
  const head = `<thead><tr><th scope="col">${escapeHtml(t.cmp_feature)}</th><th scope="col" class="ff-us"><span class="ff-us-badge">${logo}faultferry</span></th><th scope="col">serialize-error 13.1.0</th><th scope="col">structuredClone</th></tr></thead>`;
  const body = rows
    .map(([label, a, b, c]) => `<tr><th scope="row">${escapeHtml(label)}</th><td class="ff-us">${a}</td><td>${b}</td><td>${c}</td></tr>`)
    .join('');
  return `<table class="ff-table ff-cmp">${head}<tbody>${body}</tbody></table>`;
}

const fmt = (ops) => (ops >= 1e6 ? `${(ops / 1e6).toFixed(2)}M` : `${Math.round(ops / 1e3)}k`);

function chart(title, series) {
  const max = Math.max(...bench.rows.flatMap((row) => series.map((s) => row[s.key] || 0)));
  let delay = 0;
  const groups = bench.rows
    .map((row) => {
      const bars = series
        .filter((s) => row[s.key] !== undefined)
        .map((s) => {
          const value = row[s.key];
          const width = Math.max(1.5, (100 * value) / max).toFixed(1);
          delay += 60;
          return `<div class="ff-brow"><span class="ff-sr">${escapeHtml(s.label)}</span><span class="ff-btrack"><span class="ff-bar" style="--w:${width}%;--c:${s.color};--d:${delay}ms"></span></span><span class="ff-bval">${fmt(value)}</span></div>`;
        })
        .join('');
      return `<div class="ff-bgroup"><div class="ff-bcase">${escapeHtml(row.case)}</div>${bars}</div>`;
    })
    .join('');
  const legend = series.map((s) => `<li><i style="background:${s.color}"></i>${escapeHtml(s.label)}</li>`).join('');
  return `<figure class="ff-card ff-bench" data-reveal><figcaption><h3>${escapeHtml(title)}</h3><ul class="ff-legend">${legend}</ul></figcaption>${groups}</figure>`;
}

function benchCharts(t) {
  return (
    chart(t.bench_ser, [
      { key: 'faultferry serialize + stringify', label: 'faultferry', color: 'var(--b1)' },
      { key: 'serialize-error + stringify', label: 'serialize-error', color: 'var(--b2)' },
      { key: 'structuredClone (no JSON)', label: 'structuredClone (no JSON)', color: 'var(--b3)' },
    ]) +
    chart(t.bench_de, [
      { key: 'faultferry parse + deserialize', label: 'faultferry', color: 'var(--b1)' },
      { key: 'serialize-error parse + deserialize', label: 'serialize-error', color: 'var(--b2)' },
    ])
  );
}

function speedup() {
  let min = Infinity;
  for (const row of bench.rows) {
    min = Math.min(min, row['faultferry serialize + stringify'] / row['serialize-error + stringify']);
    min = Math.min(min, row['faultferry parse + deserialize'] / row['serialize-error parse + deserialize']);
  }
  return (Math.floor(min * 10) / 10).toFixed(1);
}

function apiCards(t) {
  const icons = ['arrow-right', 'refresh', 'key', 'x', 'shield'];
  return API.map(
    ([signature, key], i) =>
      `<article class="ff-card ff-api" data-reveal style="--i:${i}"><div class="ff-api-head"><span class="ff-tile ff-tile-${i % 4}">${icon(icons[i])}</span><code>${highlight(signature, 'js')}</code></div><p>${escapeHtml(t[key])}</p></article>`,
  ).join('');
}

function builtWith(text) {
  const links = {
    Monsoon: 'https://github.com/kwy404/monsoon',
    'Voodoo.js': 'https://github.com/kwy404/Voodoo.js',
    glyphfox: 'https://github.com/kwy404/glyphfox',
  };
  let html = escapeHtml(text);
  for (const [name, href] of Object.entries(links)) {
    if (!html.includes(name)) throw new Error(`build-site: footer_built must name ${name}`);
    html = html.replace(name, `<a href="${href}">${name}</a>`);
  }
  return html;
}

const gutter = (text) => text.split('\n').map((_, i) => i + 1).join('\n');

const jsonForScript = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

// ------------------------------------------------------------ pages
function page(lang) {
  const strings = JSON.parse(read(`site/i18n/${lang.code}.json`));
  const missing = Object.keys(en).filter((key) => !(key in strings));
  if (missing.length) throw new Error(`build-site: ${lang.code}.json is missing ${missing.join(', ')}`);
  const t = strings;
  const rootPath = lang.dir ? '../' : '';
  const url = BASE + lang.dir;
  const alternates = LANGS.map((l) => `<link rel="alternate" hreflang="${l.hreflang}" href="${BASE + l.dir}">`)
    .concat(`<link rel="alternate" hreflang="x-default" href="${BASE}">`)
    .join('\n');
  const redirect = lang.code === 'en'
    ? `if (!lang) { var nav = (navigator.languages && navigator.languages[0]) || navigator.language || ''; var code = nav.slice(0, 2).toLowerCase(); if (code === 'pt' || code === 'es' || code === 'ja') location.replace(code + '/'); }`
    : '';
  const faq = [7, 1, 2, 3, 4, 5, 6].map((n) => ({ q: t[`faq_${n}_q`], a: t[`faq_${n}_a`] }));
  const data = {
    lang: lang.code,
    t: Object.fromEntries(Object.entries(t).filter(([key]) => /^(play_|hero_live|hero_checks|copy|copied|theme_label|nav_language)/.test(key))),
    icons,
    langs: LANGS.map((l) => ({ code: l.code, label: l.label, short: l.short, href: rootPath + l.dir || './' })),
    code: [
      { id: 'worker', label: t.code_worker, html: highlight(CODE.worker, 'js'), gutter: gutter(CODE.worker) },
      { id: 'http', label: t.code_http, html: highlight(CODE.http, 'js'), gutter: gutter(CODE.http) },
      { id: 'ipc', label: t.code_ipc, html: highlight(CODE.ipc, 'js'), gutter: gutter(CODE.ipc) },
      { id: 'classes', label: t.code_classes, html: highlight(CODE.classes, 'js'), gutter: gutter(CODE.classes) },
    ],
    faq,
  };
  const graph = [
    {
      '@type': 'SoftwareSourceCode',
      name: 'faultferry',
      description: t.description,
      url,
      codeRepository: 'https://github.com/kwy404/faultferry',
      programmingLanguage: 'JavaScript',
      runtimePlatform: ['Node.js', 'Bun', 'Deno', 'Web browsers'],
      license: 'https://opensource.org/licenses/MIT',
      version,
      inLanguage: lang.hreflang,
      author: { '@type': 'Person', name: 'Alexandre Kohler', url: 'https://github.com/kwy404' },
    },
    {
      '@type': 'FAQPage',
      inLanguage: lang.hreflang,
      mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
    },
  ];
  if (lang.dir) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'faultferry', item: BASE },
        { '@type': 'ListItem', position: 2, name: lang.label, item: url },
      ],
    });
  }
  const jsonld = { '@context': 'https://schema.org', '@graph': graph };
  const values = {
    url,
    base: BASE,
    root: rootPath,
    home: rootPath || './',
    alternates,
    redirect,
    fontextra: lang.code === 'ja' ? '&amp;family=Noto+Sans+JP:wght@400;500;700' : '',
    bodyfont: lang.code === 'ja' ? "'Noto Sans JP', " : '',
    jsonld: jsonForScript(jsonld),
    data: jsonForScript(data),
    script,
    logo,
    heroScene: scope(heroScene(), 'hs'),
    dockScene: scope(dockScene(), 'ds'),
    spotChain: scope(chainSpot(), 'sc'),
    spotStamp: scope(stampSpot(), 'st'),
    spotShield: scope(shieldSpot(), 'sh'),
    spotRealm: scope(realmSpot(), 'sr'),
    wire: highlight(WIRE, 'js'),
    wireGutter: gutter(WIRE),
    howto: howto(t),
    langLinks: LANGS.map((l) => `<li><a href="${rootPath + l.dir || './'}" hreflang="${l.hreflang}" lang="${l.html}">${escapeHtml(l.label)}</a></li>`).join(''),
    api: apiCards(t),
    compare: compareTable(t),
    bench: benchCharts(t),
    benchmeta: escapeHtml(`Node ${bench.meta.node.replace(/^v/, '')}, ${bench.meta.cpu}, ${bench.meta.platform}, ${bench.meta.date}.`),
    version,
    gzip,
    gzipNum: gzip.replace(' kB', ''),
    tests: String(facts.tests),
    speedup: speedup(),
  };
  let html = template.replace(/\{\{@icon:([\w-]+)\}\}/g, (_, name) => icon(name));
  html = html.replace(/\{\{@(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`build-site: unknown value @${key}`);
    return values[key];
  });
  html = html.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (key === 'footer_built_html') return builtWith(t.footer_built);
    if (key === 'lang') return lang.html;
    if (!(key in t)) throw new Error(`build-site: unknown string ${key}`);
    return escapeHtml(t[key]);
  });
  return html;
}

function notFound() {
  const t = en;
  return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>404 | faultferry</title>
<meta name="robots" content="noindex">
<link rel="icon" href="/faultferry/favicon.svg" type="image/svg+xml">
<script>
  (function () {
    var theme = null;
    try { theme = localStorage.getItem('ff-theme'); } catch (e) {}
    if (theme !== 'light' && theme !== 'dark') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
  })();
</script>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/monsooncss@0.2.0/dist/monsoon.min.css">
<style>
  :root, [data-theme="light"] { --seed: #e5484d; --bg: #fbf6ee; --text: #22150e; --muted: #6a5546; --g1: rgb(255 150 110 / .45); --g2: rgb(92 200 214 / .35); --il-water1: #63c6d6; --il-water2: #2b8ea2; --il-spark: #e9a04f; color-scheme: light; }
  [data-theme="dark"] { --bg: #110b08; --text: #f7ede3; --muted: #c3ad9a; --g1: rgb(229 72 77 / .3); --g2: rgb(36 140 160 / .3); --il-water1: #3aa6b9; --il-water2: #12404b; --il-spark: #ffcf8a; color-scheme: dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: radial-gradient(circle at 25% 20%, var(--g1), transparent 45%), radial-gradient(circle at 80% 80%, var(--g2), transparent 45%), var(--bg); color: var(--text); font-family: ui-sans-serif, system-ui, sans-serif; text-align: center; }
  main { padding: 24px; }
  svg { width: min(360px, 86vw); height: auto; overflow: visible; }
  .il-bob { animation: bob 6s ease-in-out infinite; }
  @keyframes bob { 50% { transform: translate(10px, -8px) rotate(2deg); } }
  .il-spark { transform-box: fill-box; transform-origin: center; animation: tw 3s ease-in-out infinite; }
  @keyframes tw { 50% { transform: scale(.6); opacity: .5; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
  h1 { font-size: clamp(2rem, 6vw, 3.4rem); margin: 18px 0 8px; letter-spacing: -0.03em; }
  p { color: var(--muted); }
  :focus-visible { outline: 3px solid #e5484d; outline-offset: 3px; }
</style>
</head>
<body>
<main>
  ${scope(lostScene(), 'nf')}
  <h1>${escapeHtml(t.notfound_title)}</h1>
  <p>${escapeHtml(t.notfound_body)}</p>
  <p style="margin-top: 26px"><a class="btn btn-primary" href="/faultferry/">${escapeHtml(t.notfound_home)}</a></p>
</main>
</body>
</html>
`;
}

for (const lang of LANGS) {
  const dir = new URL(`docs/${lang.dir}`, root);
  mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('index.html', dir), page(lang));
}
writeFileSync(new URL('docs/404.html', root), notFound());
writeFileSync(new URL('docs/.nojekyll', root), '');
writeFileSync(new URL('docs/robots.txt', root), `User-agent: *\nAllow: /\n\nSitemap: ${BASE}sitemap.xml\n`);
const links = LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${BASE + l.dir}"/>`).join('\n');
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LANGS.map((l) => `  <url>\n    <loc>${BASE + l.dir}</loc>\n    <lastmod>${facts.updated}</lastmod>\n${links}\n    <xhtml:link rel="alternate" hreflang="x-default" href="${BASE}"/>\n  </url>`).join('\n')}
</urlset>
`;
writeFileSync(new URL('docs/sitemap.xml', root), sitemap);
console.log(`built docs/ for ${LANGS.map((l) => l.code).join(', ')} (library ${gzip} gzip)`);
