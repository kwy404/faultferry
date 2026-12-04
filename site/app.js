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
      <span class="ff-dots" aria-hidden="true"><i></i><i></i><i></i></span>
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

// ---------------------------------------------------------------- hero live demo
// Each scenario builds a real error, sends it through serialize and
// JSON.stringify, parses and deserializes it, then checks what came back.
const HERO = [
  {
    file: 'http.js',
    source: `const error = new HttpError('checkout failed', 502, {
  cause: new TypeError('fetch failed'),
});

const wire = JSON.stringify(serialize(error));
const back = deserialize(JSON.parse(wire));`,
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
    file: 'batch.js',
    source: `const error = new AggregateError([
  new RangeError('quota exceeded'),
  new SyntaxError('bad row 17'),
], 'import failed');

const back = deserialize(JSON.parse(JSON.stringify(serialize(error))));`,
    make: () => new AggregateError([new RangeError('quota exceeded'), new SyntaxError('bad row 17')], 'import failed'),
    checks: (back) => [
      ['back instanceof AggregateError', back instanceof AggregateError],
      ['back.errors.length === 2', Array.isArray(back.errors) && back.errors.length === 2],
      ['back.errors[1] instanceof SyntaxError', !!back.errors && back.errors[1] instanceof SyntaxError],
    ],
  },
  {
    file: 'cycle.js',
    source: `const outer = new Error('job crashed');
const inner = new Error('worker died', { cause: outer });
outer.cause = inner; // a loop

const back = deserialize(JSON.parse(JSON.stringify(serialize(outer))));`,
    make() {
      const outer = new Error('job crashed');
      const inner = new Error('worker died', { cause: outer });
      outer.cause = inner;
      return outer;
    },
    checks: (back) => [
      ['back.cause.message === "worker died"', !!back.cause && back.cause.message === 'worker died'],
      ['back.cause.cause === back', !!back.cause && back.cause.cause === back],
      ['isError(back.cause)', isError(back.cause)],
    ],
  },
];

const gutterFor = (text) => text.split('\n').map((_, i) => i + 1).join('\n');

function runHero(index) {
  const scenario = HERO[index];
  const wire = JSON.stringify(serialize(scenario.make(), { stack: false }), null, 2);
  const back = deserialize(JSON.parse(wire));
  return {
    sourceHtml: highlight(scenario.source, 'js'),
    sourceGutter: gutterFor(scenario.source),
    wireHtml: highlight(wire, 'json'),
    wireGutter: gutterFor(wire),
    bytes: JSON.stringify(serialize(scenario.make(), { stack: false })).length,
    checks: scenario.checks(back).map(([label, ok]) => ({ label, ok })),
  };
}

V.component('ff-hero', {
  state: () => ({ files: HERO.map((s) => s.file), active: 0, icons: ICONS, t: T, ...runHero(0) }),
  mounted() {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) return;
    this.timer = setInterval(() => {
      if (document.hidden) return;
      this.show((this.active + 1) % HERO.length);
    }, 5200);
  },
  methods: {
    show(index) {
      this.active = index;
      Object.assign(this, runHero(index));
    },
    select(index, focus) {
      clearInterval(this.timer);
      this.show(index);
      if (focus) later(() => this.$el.querySelectorAll('[role="tab"]')[index].focus());
    },
    onKey(event) {
      const last = HERO.length - 1;
      const map = { ArrowRight: this.active === last ? 0 : this.active + 1, ArrowLeft: this.active === 0 ? last : this.active - 1, Home: 0, End: last };
      if (!(event.key in map)) return;
      event.preventDefault();
      this.select(map[event.key], true);
    },
  },
  template: `<div class="ff-hero-stack">
    <div class="ff-win ff-win-src">
      <div class="ff-win-bar">
        <span class="ff-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <div class="ff-tablist" role="tablist" :aria-label="t.hero_live" @keydown="onKey($event)">
          <button v-for="(file, i) in files" :key="file" type="button" role="tab" :id="'hero-tab-' + i" aria-controls="hero-panel" :aria-selected="i === active ? 'true' : 'false'" :tabindex="i === active ? '0' : '-1'" @click="select(i)">{ file }</button>
        </div>
      </div>
      <div class="ff-win-body" role="tabpanel" id="hero-panel" :aria-labelledby="'hero-tab-' + active" tabindex="0">
        <pre class="ff-lines" aria-hidden="true" v-text="sourceGutter"></pre>
        <pre class="ff-code"><code v-html="sourceHtml"></code></pre>
      </div>
    </div>
    <div class="ff-win ff-win-wire" aria-live="polite">
      <div class="ff-win-bar">
        <span class="ff-dots" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="ff-win-title">wire.json</span>
        <span class="ff-live"><i aria-hidden="true"></i>{ bytes } { t.play_bytes }</span>
      </div>
      <div class="ff-win-body">
        <pre class="ff-lines" aria-hidden="true" v-text="wireGutter"></pre>
        <pre class="ff-code"><code v-html="wireHtml"></code></pre>
      </div>
    </div>
    <div class="ff-hero-checks">
      <p class="ff-hero-checks-title"><span class="ff-ico" v-html="icons.sparkles"></span>{ t.hero_checks }</p>
      <ul class="ff-checks">
        <li v-for="(check, i) in checks" :key="active + '-' + i" :class="{ 'is-ok': check.ok, 'is-bad': !check.ok }"><span class="ff-ico" v-html="check.ok ? icons.check : icons.x"></span><code v-text="check.label"></code></li>
      </ul>
    </div>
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

// Gentle parallax on the hero stage.
const stage = document.querySelector('.ff-stage');
if (stage && !still) {
  stage.addEventListener('pointermove', (event) => {
    const rect = stage.getBoundingClientRect();
    stage.style.setProperty('--px', ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
    stage.style.setProperty('--py', ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
  });
  stage.addEventListener('pointerleave', () => {
    stage.style.setProperty('--px', '0');
    stage.style.setProperty('--py', '0');
  });
}
