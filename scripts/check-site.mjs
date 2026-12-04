// Validates the built website without a browser: every page parses into a
// balanced tag tree, the inlined module passes `node --check`, nothing is
// left unreplaced, external requests stay on the allow list, the metadata
// is present and the text follows the house rules (no em or en dashes).
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const root = new URL('../', import.meta.url);
const pages = ['docs/index.html', 'docs/pt/index.html', 'docs/es/index.html', 'docs/ja/index.html', 'docs/404.html'];
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW = new Set(['script', 'style', 'textarea', 'title']);
const ALLOWED_HOSTS = new Set(['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com']);
let failures = 0;
const fail = (page, message) => {
  failures++;
  console.error(`${page}: ${message}`);
};

function checkTags(page, html) {
  const stack = [];
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  let match;
  while ((match = re.exec(html))) {
    if (match[0].startsWith('<!--')) continue;
    const [, closing, rawName, attrs] = match;
    const name = rawName.toLowerCase();
    if (closing) {
      const open = stack.pop();
      if (open !== name) {
        fail(page, `expected </${open}> but found </${name}> near offset ${match.index}`);
        return;
      }
      continue;
    }
    if (VOID.has(name) || attrs.trim().endsWith('/')) continue;
    if (RAW.has(name)) {
      const end = html.toLowerCase().indexOf(`</${name}>`, re.lastIndex);
      if (end === -1) return fail(page, `unclosed <${name}>`);
      re.lastIndex = end;
    }
    stack.push(name);
  }
  if (stack.length) fail(page, `unclosed tags: ${stack.join(', ')}`);
}

const dir = mkdtempSync(join(tmpdir(), 'faultferry-site-'));
try {
  for (const page of pages) {
    const html = readFileSync(new URL(page, root), 'utf8');
    checkTags(page, html);
    if (/\{\{[@\w]/.test(html)) fail(page, 'unreplaced template placeholder');
    if (/[\u2013\u2014]/.test(html)) fail(page, 'contains an em or en dash');
    // Only tags that make the browser fetch something count as requests;
    // canonical and alternate links are metadata.
    for (const [tag] of html.matchAll(/<(?:script|img|link|source|iframe|video|audio)\b[^>]*>/g)) {
      if (/rel="(?:canonical|alternate)"/.test(tag)) continue;
      const url = /(?:src|href)="(https?:[^"]+)"/.exec(tag);
      if (!url) continue;
      const host = new URL(url[1].replace(/&amp;/g, '&')).host;
      if (!ALLOWED_HOSTS.has(host)) fail(page, `external request to ${host}`);
    }
    for (const [, url] of html.matchAll(/cdn\.jsdelivr\.net\/npm\/([^/"]+)/g)) {
      if (!/^(monsooncss@0\.2\.0|voodoojs@1\.1\.0)$/.test(url)) fail(page, `unpinned or unexpected jsDelivr package ${url}`);
    }
    if (page.endsWith('404.html')) continue;
    for (const needle of ['<meta name="description"', 'property="og:image"', 'name="twitter:card"', 'rel="canonical"', 'hreflang="x-default"', 'application/ld+json', 'Built with', 'MIT']) {
      if (!html.includes(needle) && !(needle === 'Built with' && /Monsoon/.test(html))) fail(page, `missing ${needle}`);
    }
    const module = /<script type="module">([\s\S]*?)<\/script>/.exec(html);
    if (!module) {
      fail(page, 'no inline module');
      continue;
    }
    const file = join(dir, `${page.replace(/[\\/]/g, '_')}.mjs`);
    writeFileSync(file, module[1]);
    try {
      execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
    } catch (error) {
      fail(page, `inline module has a syntax error: ${error.stderr}`);
    }
    const data = /<script type="application\/json" id="ff-data">([\s\S]*?)<\/script>/.exec(html);
    try {
      JSON.parse(data[1]);
    } catch {
      fail(page, 'ff-data is not valid JSON');
    }
    const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html);
    try {
      JSON.parse(ld[1]);
    } catch {
      fail(page, 'JSON-LD is not valid JSON');
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
if (failures) {
  console.error(`${failures} problem(s)`);
  process.exitCode = 1;
} else {
  console.log(`checked ${pages.length} pages: tags balanced, module syntax ok, requests on the allow list`);
}
