// A small hand rolled highlighter for the JavaScript and JSON shown on the
// website. It returns HTML with <span class="tk-..."> tokens and escapes
// everything else. Used by scripts/build-site.mjs and inlined in the page.

const KEYWORDS = new Set([
  'await', 'async', 'break', 'case', 'catch', 'class', 'const', 'continue', 'default', 'delete', 'do', 'else',
  'export', 'extends', 'finally', 'for', 'from', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new',
  'of', 'return', 'static', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'void', 'while', 'yield',
]);
const LITERALS = new Set(['true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);

export function escapeHtml(text) {
  return text.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
}

const span = (kind, text) => `<span class="tk-${kind}">${escapeHtml(text)}</span>`;

export function highlight(code, lang) {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === '/' && next === '/' && lang !== 'json') {
      let end = code.indexOf('\n', i);
      if (end === -1) end = n;
      out += span('comment', code.slice(i, end));
      i = end;
      continue;
    }
    if (ch === '/' && next === '*' && lang !== 'json') {
      let end = code.indexOf('*/', i + 2);
      end = end === -1 ? n : end + 2;
      out += span('comment', code.slice(i, end));
      i = end;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      let j = i + 1;
      while (j < n && code[j] !== ch) {
        if (code[j] === '\\') j++;
        if (code[j] === '\n' && ch !== '`') break;
        j++;
      }
      const text = code.slice(i, j + 1);
      let k = j + 1;
      while (k < n && (code[k] === ' ' || code[k] === '\t')) k++;
      out += span(lang === 'json' && code[k] === ':' ? 'key' : 'string', text);
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(next || '') && lang === 'json')) {
      const match = /^-?(?:0x[0-9a-f]+|\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?n?)/i.exec(code.slice(i));
      out += span('number', match[0]);
      i += match[0].length;
      continue;
    }
    if (/[A-Za-z_$]/.test(ch)) {
      const match = /^[A-Za-z_$][\w$]*/.exec(code.slice(i));
      const word = match[0];
      let kind = '';
      if (KEYWORDS.has(word)) kind = 'keyword';
      else if (LITERALS.has(word)) kind = 'literal';
      else if (/^[A-Z]/.test(word)) kind = 'type';
      else if (code[i + word.length] === '(') kind = 'call';
      out += kind ? span(kind, word) : escapeHtml(word);
      i += word.length;
      continue;
    }
    if ('{}[]()'.includes(ch)) {
      out += span('punct', ch);
      i++;
      continue;
    }
    out += escapeHtml(ch);
    i++;
  }
  return out;
}
