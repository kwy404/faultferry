// Website islands, built with Voodoo.js components. scripts/build-site.mjs
// inlines this file after the faultferry source and site/highlight.js, so
// serialize, deserialize, register, isError and highlight are in scope.
/* global V, serialize, deserialize, register, isError, highlight, escapeHtml */

const DATA = JSON.parse(document.getElementById('ff-data').textContent);
const T = DATA.t;
const ICONS = DATA.icons;

// Runs after Voodoo.js has applied the current state change to the DOM.
const later = (fn) => setTimeout(fn, 0);

function store(key, value) {
  try {
    if (value === undefined) return localStorage.getItem(key);
    localStorage.setItem(key, value);
  } catch {
    // Private mode or storage disabled: the choice just is not remembered.
  }
  return null;
}

// ---------------------------------------------------------------- theme
V.component('ff-theme', {
  state: () => ({ dark: document.documentElement.dataset.theme === 'dark', t: T, icons: ICONS }),
  methods: {
    toggle() {
      this.dark = !this.dark;
      const mode = this.dark ? 'dark' : 'light';
      document.documentElement.dataset.theme = mode;
      document.documentElement.style.colorScheme = `only ${mode}`;
      const meta = document.querySelector('meta[name="color-scheme"]');
      if (meta) meta.content = `only ${mode}`;
      store('ff-theme', mode);
    },
  },
  template: `<button type="button" class="ff-switch ff-theme" role="switch" :aria-checked="dark ? 'true' : 'false'" :aria-label="t.theme_label" @click="toggle()">
    <span class="ff-switch-track"><span class="ff-switch-thumb"><span class="ff-ico" v-html="dark ? icons.moon : icons.sun"></span></span></span>
  </button>`,
});

// ---------------------------------------------------------------- language listbox
V.component('ff-lang', {
  state: () => ({
    open: false,
    active: Math.max(0, DATA.langs.findIndex((l) => l.code === DATA.lang)),
    langs: DATA.langs,
    current: DATA.langs.find((l) => l.code === DATA.lang),
    t: T,
    icons: ICONS,
  }),
  methods: {
    toggle() {
      if (this.open) this.close();
      else this.show();
    },
    show() {
      this.open = true;
      this.active = Math.max(0, this.langs.findIndex((l) => l.code === DATA.lang));
      later(() => this.$el.querySelector('[role="listbox"]').focus());
    },
    close(refocus = true) {
      this.open = false;
      if (refocus) later(() => this.$el.querySelector('button').focus());
    },
    choose(index) {
      const lang = this.langs[index];
      store('ff-lang', lang.code);
      if (lang.code === DATA.lang) {
        this.close();
        return;
      }
      location.href = lang.href;
    },
    onFocusOut(event) {
      if (this.open && !this.$el.contains(event.relatedTarget)) this.close(false);
    },
    onButtonKey(event) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        this.show();
      }
    },
    onListKey(event) {
      const last = this.langs.length - 1;
      const keys = {
        ArrowDown: () => (this.active = Math.min(last, this.active + 1)),
        ArrowUp: () => (this.active = Math.max(0, this.active - 1)),
        Home: () => (this.active = 0),
        End: () => (this.active = last),
        Enter: () => this.choose(this.active),
        ' ': () => this.choose(this.active),
        Escape: () => this.close(),
        Tab: () => this.close(false),
      };
      const action = keys[event.key];
      if (!action) return;
      if (event.key !== 'Tab') event.preventDefault();
      action();
    },
  },
  template: `<div class="ff-lang" @focusout="onFocusOut($event)">
    <button type="button" class="ff-chip" aria-haspopup="listbox" :aria-expanded="open ? 'true' : 'false'" :aria-label="t.nav_language + ': ' + current.label" @click="toggle()" @keydown="onButtonKey($event)">
      <span class="ff-ico" v-html="icons.globe"></span><span>{ current.short }</span><span class="ff-ico ff-chev" v-html="icons['chevron-down']"></span>
    </button>
    <ul class="ff-pop" role="listbox" tabindex="-1" v-show="open" :aria-label="t.nav_language" :aria-activedescendant="'ff-lang-' + langs[active].code" @keydown="onListKey($event)">
      <li v-for="(lang, i) in langs" :key="lang.code" :id="'ff-lang-' + lang.code" role="option" :aria-selected="lang.code === current.code ? 'true' : 'false'" :class="{ 'is-active': i === active }" :lang="lang.code" @click="choose(i)" @pointermove="active = i">
        <span>{ lang.label }</span><span class="ff-ico ff-tick" v-show="lang.code === current.code" v-html="icons.check"></span>
      </li>
    </ul>
  </div>`,
});

// ---------------------------------------------------------------- copy button
V.component('ff-copy', {
  props: { text: { type: 'string', default: '' }, label: { type: 'string', default: '' } },
  state: () => ({ done: false, t: T, icons: ICONS }),
  methods: {
    async copy() {
      try {
        await navigator.clipboard.writeText(this.text);
      } catch {
        const area = document.createElement('textarea');
        area.value = this.text;
        document.body.append(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
      this.done = true;
      setTimeout(() => (this.done = false), 1600);
    },
  },
  template: `<button type="button" class="ff-copy" :aria-label="label || t.copy" @click="copy()">
    <span class="ff-ico" v-html="done ? icons.check : icons.copy"></span><span class="ff-copy-text" aria-live="polite">{ done ? t.copied : t.copy }</span>
  </button>`,
});

// ---------------------------------------------------------------- code tabs
V.component('ff-tabs', {
  state: () => ({ tabs: DATA.code, active: 0 }),
  methods: {
    select(index, focus) {
      this.active = index;
      if (focus) later(() => this.$el.querySelectorAll('[role="tab"]')[index].focus());
    },
    onKey(event) {
      const last = this.tabs.length - 1;
      const map = { ArrowRight: this.active === last ? 0 : this.active + 1, ArrowLeft: this.active === 0 ? last : this.active - 1, Home: 0, End: last };
      if (!(event.key in map)) return;
      event.preventDefault();
      this.select(map[event.key], true);
    },
  },
  template: `<div class="ff-win ff-tabs">
    <div class="ff-win-bar">
      <div class="ff-tablist" role="tablist" aria-orientation="horizontal" @keydown="onKey($event)">
        <button v-for="(tab, i) in tabs" :key="tab.id" type="button" role="tab" :id="'tab-' + tab.id" :aria-controls="'panel-' + tab.id" :aria-selected="i === active ? 'true' : 'false'" :tabindex="i === active ? '0' : '-1'" @click="select(i)">{ tab.label }</button>
      </div>
    </div>
    <div class="ff-win-body" role="tabpanel" :id="'panel-' + tabs[active].id" :aria-labelledby="'tab-' + tabs[active].id" tabindex="0">
      <pre class="ff-lines" aria-hidden="true" v-text="tabs[active].gutter"></pre>
      <pre class="ff-code"><code v-html="tabs[active].html"></code></pre>
    </div>
  </div>`,
});

// ---------------------------------------------------------------- FAQ accordion
V.component('ff-faq', {
  state: () => ({ items: DATA.faq, open: [0], icons: ICONS }),
  methods: {
    toggle(index) {
      this.open = this.open.includes(index) ? this.open.filter((i) => i !== index) : [...this.open, index];
    },
    onKey(event, index) {
      const buttons = this.$el.querySelectorAll('.ff-faq-q');
      const last = buttons.length - 1;
      const map = { ArrowDown: Math.min(last, index + 1), ArrowUp: Math.max(0, index - 1), Home: 0, End: last };
      if (!(event.key in map)) return;
      event.preventDefault();
      buttons[map[event.key]].focus();
    },
  },
  template: `<div class="ff-faq">
    <div v-for="(item, i) in items" :key="i" class="ff-faq-item ff-glass" :class="{ 'is-open': open.includes(i) }">
      <h3><button type="button" class="ff-faq-q" :id="'faq-q-' + i" :aria-controls="'faq-a-' + i" :aria-expanded="open.includes(i) ? 'true' : 'false'" @click="toggle(i)" @keydown="onKey($event, i)">
        <span>{ item.q }</span><span class="ff-ico ff-chev" v-html="icons['chevron-down']"></span>
      </button></h3>
      <div class="ff-faq-a" role="region" :id="'faq-a-' + i" :aria-labelledby="'faq-q-' + i" v-show="open.includes(i)"><p>{ item.a }</p></div>
    </div>
  </div>`,
});

// ---------------------------------------------------------------- playground
class HttpError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}
register(HttpError);

const CLASSES = ['Error', 'TypeError', 'RangeError', 'AggregateError', 'HttpError', 'DOMException'];
const CAUSES = [
  ['RangeError', 'retry budget exhausted'],
  ['TypeError', 'socket hang up'],
  ['SyntaxError', 'unexpected token in upstream reply'],
  ['Error', 'DNS lookup failed'],
];

function makeError(kind, message, children) {
  if (kind === 'AggregateError') {
    const members = Array.from({ length: children }, (_, i) =>
      i % 2 ? new RangeError(`item ${i + 1} out of range`) : Object.assign(new TypeError(`item ${i + 1} rejected`), { sku: `A-${100 + i}` }),
    );
    return new AggregateError(members, message);
  }
  if (kind === 'HttpError') return new HttpError(message, 503);
  if (kind === 'DOMException') return new DOMException(message, 'TimeoutError');
  return new globalThis[kind](message);
}

function setCause(target, cause) {
  Object.defineProperty(target, 'cause', { value: cause, writable: true, enumerable: false, configurable: true });
}

function short(value) {
  if (typeof value === 'string') return JSON.stringify(value.length > 60 ? value.slice(0, 57) + '...' : value);
  if (typeof value === 'bigint') return `${value}n`;
  if (value === undefined) return 'undefined';
  if (typeof value === 'number' || typeof value === 'boolean' || value === null) return String(value);
  if (isError(value)) return `${value.constructor && value.constructor.name}: ${value.message}`;
  try {
    const text = JSON.stringify(value);
    return text.length > 60 ? text.slice(0, 57) + '...' : text;
  } catch {
    return Object.prototype.toString.call(value);
  }
}

function describe(error) {
  const rows = [];
  const seen = new Map();
  const walk = (value, depth, label) => {
    if (rows.length > 60) return;
    if (!isError(value)) {
      rows.push({ depth, label, text: short(value), kind: 'value' });
      return;
    }
    if (seen.has(value)) {
      rows.push({ depth, label, text: `${T.play_tree_cycle} #${seen.get(value)}`, kind: 'cycle' });
      return;
    }
    seen.set(value, seen.size + 1);
    const ctor = value.constructor && value.constructor.name;
    rows.push({ depth, label, text: `#${seen.get(value)} ${ctor}`, sub: `${value.name}: ${value.message}`, kind: 'error' });
    for (const key of Object.keys(value)) rows.push({ depth: depth + 1, label: key, text: short(value[key]), kind: 'prop' });
    if (Array.isArray(value.errors) && Object.hasOwn(value, 'errors')) {
      value.errors.forEach((member, i) => walk(member, depth + 1, `${T.play_tree_errors}[${i}]`));
    }
    if (Object.hasOwn(value, 'cause')) walk(value.cause, depth + 1, T.play_tree_cause);
  };
  walk(error, 0, '');
  return rows;
}

function chainEnd(error) {
  const seen = new Set();
  let current = error;
  while (current && Object.hasOwn(current, 'cause') && isError(current.cause) && !seen.has(current.cause)) {
    seen.add(current);
    current = current.cause;
  }
  return current;
}

function summary(value) {
  if (!isError(value)) return { cls: typeof value, name: '', cause: 0, errors: '', props: '', stack: false };
  let depth = 0;
  const seen = new Set([value]);
  for (let c = value.cause; isError(c) && !seen.has(c); c = c.cause) {
    seen.add(c);
    depth++;
  }
  return {
    cls: value.constructor ? value.constructor.name : '?',
    name: String(value.name),
    cause: depth,
    errors: Array.isArray(value.errors) ? String(value.errors.length) : '',
    props: Object.keys(value).join(', '),
    stack: typeof value.stack === 'string',
  };
}

V.component('ff-playground', {
  state: () => ({
    t: T,
    icons: ICONS,
    classes: CLASSES,
    cls: 'HttpError',
    message: T.play_message_default,
    depth: 2,
    children: 3,
    cycle: true,
    props: true,
    stack: false,
    json: '',
    jsonHtml: '',
    lines: [1],
    invalid: false,
    bytes: 0,
    tree: [],
    checks: [],
    compare: [],
    sailing: false,
  }),
  mounted() {
    this.original = null;
    this.ferry();
  },
  methods: {
    build() {
      const top = makeError(this.cls, this.message, this.children);
      let current = top;
      for (let i = 0; i < this.depth; i++) {
        const [kind, text] = CAUSES[i % CAUSES.length];
        const next = new globalThis[kind](text);
        setCause(current, next);
        current = next;
      }
      if (this.props) {
        Object.assign(top, { retryable: true, meta: { attempt: 3, region: 'eu-west-1', elapsedMs: 30012 } });
        if (this.cls !== 'HttpError') top.status = 504;
      }
      if (this.cycle) setCause(current, top);
      return top;
    },
    ferry() {
      this.original = this.build();
      const data = serialize(this.original, { stack: this.stack });
      this.setJson(JSON.stringify(data, null, 2));
      this.sailing = false;
      requestAnimationFrame(() => (this.sailing = true));
    },
    setJson(text) {
      this.json = text;
      this.jsonHtml = highlight(text, 'json') + '\n';
      this.lines = Array.from({ length: text.split('\n').length }, (_, i) => i + 1);
      this.bytes = new TextEncoder().encode(text).length;
      let parsed;
      try {
        parsed = JSON.parse(text);
        this.invalid = false;
      } catch {
        this.invalid = true;
        return;
      }
      this.inspect(deserialize(parsed));
    },
    edit(event) {
      this.setJson(event.target.value);
    },
    sync(event) {
      const area = event.target;
      const box = area.parentElement;
      box.querySelector('.ff-hl').scrollTop = area.scrollTop;
      box.querySelector('.ff-hl').scrollLeft = area.scrollLeft;
      box.parentElement.querySelector('.ff-gutter').scrollTop = area.scrollTop;
    },
    inspect(restored) {
      const original = this.original;
      this.tree = describe(restored);
      const checks = [];
      const ctor = original.constructor;
      checks.push({ label: `restored instanceof ${ctor.name}`, ok: restored instanceof ctor });
      checks.push({ label: 'isError(restored)', ok: isError(restored) });
      checks.push({ label: `restored.message === ${JSON.stringify(original.message)}`, ok: isError(restored) && restored.message === original.message });
      if (this.depth > 0) {
        const kind = CAUSES[0][0];
        checks.push({ label: `restored.cause instanceof ${kind}`, ok: isError(restored) && restored.cause instanceof globalThis[kind] });
      }
      if (this.cycle) {
        checks.push({ label: 'chainEnd(restored).cause === restored', ok: isError(restored) && chainEnd(restored).cause === restored });
      }
      if (this.cls === 'AggregateError') {
        checks.push({ label: `restored.errors.length === ${this.children}`, ok: isError(restored) && Array.isArray(restored.errors) && restored.errors.length === this.children });
      }
      if (this.cls === 'DOMException') checks.push({ label: 'restored.code === 23', ok: restored && restored.code === 23 });
      if (this.props || this.cls === 'HttpError') {
        const status = this.cls === 'HttpError' ? 503 : 504;
        checks.push({ label: `restored.status === ${status}`, ok: restored && restored.status === status });
      }
      if (this.stack) checks.push({ label: 'restored.stack === original.stack', ok: restored && restored.stack === original.stack });
      checks.push({ label: 'serialize(restored) gives the same JSON', ok: JSON.stringify(serialize(restored, { stack: this.stack }), null, 2) === this.json });
      this.checks = checks;

      const ours = summary(restored);
      let native;
      try {
        native = summary(structuredClone(original));
      } catch (error) {
        native = { cls: `${error.name}: ${error.message}`, name: '', cause: '', errors: '', props: '', stack: '' };
      }
      const rows = [
        ['constructor', ours.cls, native.cls],
        ['name', ours.name, native.name],
        ['cause depth', String(ours.cause), String(native.cause)],
        ['own props', ours.props || '-', native.props || '-'],
      ];
      if (this.cls === 'AggregateError') rows.push(['errors.length', ours.errors || '-', native.errors || '-']);
      this.compare = rows.map(([label, a, b]) => ({ label, a, b, same: a === b }));
    },
    reset() {
      Object.assign(this, { cls: 'HttpError', message: T.play_message_default, depth: 2, children: 3, cycle: true, props: true, stack: false });
      this.ferry();
    },
    setMessage(event) {
      this.message = event.target.value;
      this.ferry();
    },
    pick(kind) {
      this.cls = kind;
      this.ferry();
    },
    onRadioKey(event) {
      const index = this.classes.indexOf(this.cls);
      const last = this.classes.length - 1;
      const map = { ArrowRight: index === last ? 0 : index + 1, ArrowDown: index === last ? 0 : index + 1, ArrowLeft: index === 0 ? last : index - 1, ArrowUp: index === 0 ? last : index - 1, Home: 0, End: last };
      if (!(event.key in map)) return;
      event.preventDefault();
      this.pick(this.classes[map[event.key]]);
      later(() => this.$el.querySelector('[role="radio"][aria-checked="true"]').focus());
    },
    flip(key) {
      this[key] = !this[key];
      this.ferry();
    },
    setRange(key, value, min, max) {
      const next = Math.min(max, Math.max(min, Math.round(value)));
      if (next !== this[key]) {
        this[key] = next;
        this.ferry();
      }
    },
    onSliderKey(event, key, min, max) {
      const map = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 2, PageDown: -2 };
      if (event.key === 'Home') this.setRange(key, min, min, max);
      else if (event.key === 'End') this.setRange(key, max, min, max);
      else if (event.key in map) this.setRange(key, this[key] + map[event.key], min, max);
      else return;
      event.preventDefault();
    },
    drag(event, key, min, max) {
      const track = event.currentTarget;
      const update = (e) => {
        const rect = track.getBoundingClientRect();
        this.setRange(key, min + ((e.clientX - rect.left) / rect.width) * (max - min), min, max);
      };
      update(event);
      track.focus();
      const move = (e) => update(e);
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    },
  },
  template: `<div class="ff-play">
    <div class="ff-play-controls ff-glass">
      <div class="ff-field">
        <span class="ff-label" id="pg-class">{ t.play_class }</span>
        <div class="ff-seg" role="radiogroup" aria-labelledby="pg-class" @keydown="onRadioKey($event)">
          <button v-for="kind in classes" :key="kind" type="button" role="radio" :aria-checked="kind === cls ? 'true' : 'false'" :tabindex="kind === cls ? '0' : '-1'" @click="pick(kind)">{ kind }</button>
        </div>
      </div>
      <label class="ff-field">
        <span class="ff-label">{ t.play_message }</span>
        <input class="ff-input" type="text" spellcheck="false" .value="message" @input="setMessage($event)">
      </label>
      <div class="ff-field">
        <span class="ff-label" id="pg-depth">{ t.play_depth }: <strong>{ depth }</strong></span>
        <div class="ff-slider" role="slider" tabindex="0" aria-labelledby="pg-depth" aria-valuemin="0" aria-valuemax="4" :aria-valuenow="depth" @keydown="onSliderKey($event, 'depth', 0, 4)" @pointerdown.prevent="drag($event, 'depth', 0, 4)">
          <span class="ff-slider-fill" :style="{ width: (depth / 4 * 100) + '%' }"></span><span class="ff-slider-thumb" :style="{ left: (depth / 4 * 100) + '%' }"></span>
        </div>
      </div>
      <div class="ff-field" :class="{ 'is-off': cls !== 'AggregateError' }">
        <span class="ff-label" id="pg-children">{ t.play_children }: <strong>{ children }</strong></span>
        <div class="ff-slider" role="slider" tabindex="0" aria-labelledby="pg-children" aria-valuemin="0" aria-valuemax="6" :aria-valuenow="children" :aria-disabled="cls !== 'AggregateError' ? 'true' : 'false'" @keydown="onSliderKey($event, 'children', 0, 6)" @pointerdown.prevent="drag($event, 'children', 0, 6)">
          <span class="ff-slider-fill" :style="{ width: (children / 6 * 100) + '%' }"></span><span class="ff-slider-thumb" :style="{ left: (children / 6 * 100) + '%' }"></span>
        </div>
      </div>
      <button type="button" class="ff-toggle" role="switch" :aria-checked="cycle ? 'true' : 'false'" @click="flip('cycle')"><span class="ff-switch-track"><span class="ff-switch-thumb"></span></span><span>{ t.play_cycle }</span></button>
      <button type="button" class="ff-toggle" role="switch" :aria-checked="props ? 'true' : 'false'" @click="flip('props')"><span class="ff-switch-track"><span class="ff-switch-thumb"></span></span><span>{ t.play_props }</span></button>
      <button type="button" class="ff-toggle" role="switch" :aria-checked="stack ? 'true' : 'false'" @click="flip('stack')"><span class="ff-switch-track"><span class="ff-switch-thumb"></span></span><span>{ t.play_stack }</span></button>
      <div class="ff-actions">
        <button type="button" class="btn btn-primary ff-btn" @click="ferry()"><span class="ff-ico" v-html="icons.ship"></span>{ t.play_send }</button>
        <button type="button" class="btn btn-ghost ff-btn" @click="reset()"><span class="ff-ico" v-html="icons.refresh"></span>{ t.play_reset }</button>
      </div>
      <div class="ff-river" aria-hidden="true"><div class="ff-raft" :class="{ 'is-sailing': sailing }"><span class="ff-crate">!</span></div></div>
    </div>
    <div class="ff-play-out">
      <div class="ff-panel ff-glass">
        <div class="ff-panel-head"><h3>{ t.play_json }</h3><span class="ff-meta">{ bytes } { t.play_bytes }</span></div>
        <p class="ff-hint">{ t.play_json_hint }</p>
        <div class="ff-editor" :class="{ 'is-invalid': invalid }">
          <div class="ff-gutter" aria-hidden="true"><span v-for="n in lines" :key="n" v-text="n"></span></div>
          <div class="ff-editor-box">
            <pre class="ff-hl ff-code" aria-hidden="true"><code v-html="jsonHtml"></code></pre>
            <textarea class="ff-area" spellcheck="false" autocomplete="off" autocapitalize="off" :aria-label="t.play_json" .value="json" @input="edit($event)" @scroll="sync($event)"></textarea>
          </div>
        </div>
        <p class="ff-warn" v-show="invalid" role="status"><span class="ff-ico" v-html="icons['triangle-alert']"></span>{ t.play_invalid }</p>
      </div>
      <div class="ff-grid2">
        <div class="ff-panel ff-glass">
          <h3>{ t.play_restored }</h3>
          <ul class="ff-tree">
            <li v-for="(row, i) in tree" :key="i" :class="'is-' + row.kind" :style="{ paddingLeft: (row.depth * 16) + 'px' }"><span class="ff-tree-label" v-show="row.label">{ row.label }</span> <span class="ff-tree-text">{ row.text }</span> <span class="ff-tree-sub" v-show="row.sub">{ row.sub }</span></li>
          </ul>
        </div>
        <div class="ff-panel ff-glass">
          <h3>{ t.play_checks }</h3>
          <ul class="ff-checks">
            <li v-for="(check, i) in checks" :key="i" :class="{ 'is-ok': check.ok, 'is-bad': !check.ok }"><span class="ff-ico" v-html="check.ok ? icons.check : icons.x"></span><code v-text="check.label"></code></li>
          </ul>
        </div>
      </div>
      <div class="ff-panel ff-glass">
        <h3>{ t.play_native }</h3>
        <div class="ff-table-wrap">
          <table class="ff-table">
            <thead><tr><th scope="col"></th><th scope="col">faultferry</th><th scope="col">structuredClone</th></tr></thead>
            <tbody><tr v-for="row in compare" :key="row.label"><th scope="row"><code v-text="row.label"></code></th><td>{ row.a }</td><td :class="{ 'is-diff': !row.same }">{ row.b }</td></tr></tbody>
          </table>
        </div>
      </div>
    </div>
  </div>`,
});

// ---------------------------------------------------------------- hero voyage
// Each port of call builds a real error, sends it through serialize and
// JSON.stringify, then parses and deserializes it and checks what arrived.
const VOYAGES = [
  {
    id: 'worker',
    flag: 'K',
    send: 'postMessage({ error: serialize(error) })',
    make() {
      const error = new HttpError('checkout failed', 502);
      Object.defineProperty(error, 'cause', { value: new TypeError('fetch failed'), writable: true, configurable: true });
      return error;
    },
    checks: (back) => [
      ['back instanceof HttpError', back instanceof HttpError],
      ['back.status === 502', back.status === 502],
      ['back.cause instanceof TypeError', back.cause instanceof TypeError],
    ],
  },
  {
    id: 'child',
    flag: 'D',
    send: 'process.send(serialize(error))',
    make() {
      const outer = new Error('job crashed');
      outer.cause = new Error('worker died', { cause: outer });
      return outer;
    },
    checks: (back) => [
      ['back.cause.message === "worker died"', !!back.cause && back.cause.message === 'worker died'],
      ['back.cause.cause === back', !!back.cause && back.cause.cause === back],
      ['isError(back.cause)', isError(back.cause)],
    ],
  },
  {
    id: 'http',
    flag: 'H',
    send: 'res.json(serialize(error, { stack: false }))',
    make: () => Object.assign(new TypeError('socket hang up'), { code: 'ECONNRESET', retryable: true }),
    checks: (back) => [
      ['back instanceof TypeError', back instanceof TypeError],
      ['back.code === "ECONNRESET"', back.code === 'ECONNRESET'],
      ['back.stack === undefined', back.stack === undefined],
    ],
  },
  {
    id: 'queue',
    flag: 'J',
    send: 'queue.publish(JSON.stringify(serialize(error)))',
    make: () => new AggregateError([new RangeError('quota exceeded'), new SyntaxError('bad row 17')], 'import failed'),
    checks: (back) => [
      ['back instanceof AggregateError', back instanceof AggregateError],
      ['back.errors.length === 2', Array.isArray(back.errors) && back.errors.length === 2],
      ['back.errors[1] instanceof SyntaxError', !!back.errors && back.errors[1] instanceof SyntaxError],
    ],
  },
];

const gutterFor = (text) => text.split('\n').map((_, i) => i + 1).join('\n');

function runVoyage(index) {
  const voyage = VOYAGES[index];
  const text = JSON.stringify(serialize(voyage.make(), { stack: false }));
  const back = deserialize(JSON.parse(text));
  const pretty = JSON.stringify(JSON.parse(text), null, 2);
  return {
    send: voyage.send,
    wireHtml: highlight(pretty, 'json'),
    gutter: gutterFor(pretty),
    bytes: text.length,
    checks: voyage.checks(back).map(([label, ok]) => ({ label, ok })),
  };
}

const MOTION = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let sailTimer = 0;

// Moves the ferry along a route path. Uses timers rather than animation
// frames so a background tab still ends with the ferry in port.
function sail(id) {
  const chart = document.querySelector('.ch-chart');
  if (!chart) return;
  const ferryEl = chart.querySelector('[data-ferry]');
  const route = chart.querySelector(`[data-route="${id}"]`);
  chart.querySelectorAll('[data-route], [data-port]').forEach((el) => {
    el.classList.toggle('is-active', el.dataset.route === id || el.dataset.port === id);
  });
  if (!ferryEl || !route) return;
  const total = route.getTotalLength();
  // The raft leaves just off the throw site and moors short of the port, so
  // neither marker nor label hides under it.
  const place = (t) => {
    const len = 30 + (total - 84) * t;
    const at = route.getPointAtLength(len);
    const ahead = route.getPointAtLength(Math.min(total, len + 2));
    const behind = route.getPointAtLength(Math.max(0, len - 2));
    const angle = Math.max(-22, Math.min(22, (Math.atan2(ahead.y - behind.y, ahead.x - behind.x) * 180) / Math.PI));
    ferryEl.setAttribute('transform', `translate(${at.x.toFixed(1)} ${(at.y - 6).toFixed(1)}) rotate(${angle.toFixed(1)}) scale(.82)`);
  };
  clearTimeout(sailTimer);
  if (!MOTION) {
    place(1);
    return;
  }
  const start = Date.now();
  const duration = 2200;
  const step = () => {
    const p = Math.min(1, (Date.now() - start) / duration);
    place(p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
    if (p < 1) sailTimer = setTimeout(step, 16);
  };
  step();
}

V.component('ff-voyage', {
  state: () => ({
    t: T,
    icons: ICONS,
    voyages: VOYAGES.map((v) => ({ id: v.id, label: T[`port_${v.id}`], flag: DATA.flags[v.flag] })),
    active: 0,
    ...runVoyage(0),
  }),
  mounted() {
    later(() => sail(VOYAGES[0].id));
  },
  methods: {
    select(index, focus) {
      this.active = index;
      Object.assign(this, runVoyage(index));
      sail(VOYAGES[index].id);
      if (focus) later(() => this.$el.querySelectorAll('[role="radio"]')[index].focus());
    },
    onKey(event) {
      const last = VOYAGES.length - 1;
      const next = this.active === last ? 0 : this.active + 1;
      const prev = this.active === 0 ? last : this.active - 1;
      const map = { ArrowRight: next, ArrowDown: next, ArrowLeft: prev, ArrowUp: prev, Home: 0, End: last };
      if (!(event.key in map)) return;
      event.preventDefault();
      this.select(map[event.key], true);
    },
  },
  template: `<div class="ff-voyage">
    <div class="ff-ports" role="radiogroup" :aria-label="t.hero_pick" @keydown="onKey($event)">
      <span class="ff-ports-label" aria-hidden="true">{ t.hero_pick }</span>
      <button v-for="(v, i) in voyages" :key="v.id" type="button" role="radio" :aria-checked="i === active ? 'true' : 'false'" :tabindex="i === active ? '0' : '-1'" @click="select(i)"><span class="ff-flagbox" v-html="v.flag"></span><span>{ v.label }</span></button>
    </div>
    <section class="ff-manifest" :aria-label="t.hero_manifest" aria-live="polite">
      <div class="ff-sheet-head"><span>{ t.hero_manifest }</span><span class="ff-sheet-meta">{ bytes } { t.play_bytes }</span></div>
      <p class="ff-route-line"><span>{ t.hero_route }</span> <code v-text="send"></code></p>
      <div class="ff-sheet-body"><pre class="ff-lines" aria-hidden="true" v-text="gutter"></pre><pre class="ff-code"><code v-html="wireHtml"></code></pre></div>
    </section>
    <section class="ff-log" :aria-label="t.hero_log">
      <div class="ff-sheet-head"><span>{ t.hero_log }</span><span class="ff-sheet-meta">{ t.hero_checks }</span></div>
      <ul class="ff-checks">
        <li v-for="(check, i) in checks" :key="active + '-' + i" :class="{ 'is-ok': check.ok, 'is-bad': !check.ok }"><span class="ff-ico" v-html="check.ok ? icons.check : icons.x"></span><code v-text="check.label"></code></li>
      </ul>
    </section>
  </div>`,
});

// ---------------------------------------------------------------- plain page behavior (not controls)
const reveal = document.querySelectorAll('[data-reveal]');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  reveal.forEach((el) => observer.observe(el));
} else {
  reveal.forEach((el) => el.classList.add('is-in'));
}

document.addEventListener('pointermove', (event) => {
  const card = event.target.closest && event.target.closest('.ff-glow');
  if (!card) return;
  const rect = card.getBoundingClientRect();
  card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
  card.style.setProperty('--my', `${event.clientY - rect.top}px`);
});

// Header condenses once the page scrolls.
const header = document.querySelector('.ff-header');
const onScroll = () => header && header.classList.toggle('is-condensed', window.scrollY > 24);
window.addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Number counters: the final value is already in the markup, so nothing is
// lost when animations never run (reduced motion, background tabs).
const counters = document.querySelectorAll('[data-count]');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('IntersectionObserver' in window && !still) {
  const countObserver = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      countObserver.unobserve(entry.target);
      const el = entry.target;
      const end = Number(el.dataset.count);
      const decimals = Number(el.dataset.dec || 0);
      const start = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - start) / 1300);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (end * eased).toFixed(decimals);
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.4 });
  counters.forEach((el) => countObserver.observe(el));
}

// The compass needle turns toward the pointer while it is over the chart.
const chartEl = document.querySelector('.ch-chart');
const needle = chartEl && chartEl.querySelector('[data-needle]');
const rose = chartEl && chartEl.querySelector('[data-compass]');
if (chartEl && needle && rose && MOTION) {
  chartEl.addEventListener('pointermove', (event) => {
    const box = rose.getBoundingClientRect();
    const angle = (Math.atan2(event.clientX - (box.left + box.width / 2), -(event.clientY - (box.top + box.height / 2))) * 180) / Math.PI;
    needle.style.transform = `rotate(${angle.toFixed(1)}deg)`;
  });
  chartEl.addEventListener('pointerleave', () => {
    needle.style.transform = '';
  });
}
