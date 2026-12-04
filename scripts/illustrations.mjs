// Hand written SVG illustrations for the website. Colors that change with
// the theme come from CSS custom properties (--il-*) set by the page, so
// the same markup is tuned for light and dark.

const CREAM = '#fff3e3';
const INK = '#2a1a12';

function beaverDefs(p) {
  return `
    <linearGradient id="${p}fur" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cf9563"/><stop offset=".55" stop-color="#a8693d"/><stop offset="1" stop-color="#7c4a28"/></linearGradient>
    <linearGradient id="${p}belly" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6d4a6"/><stop offset="1" stop-color="#dfa66c"/></linearGradient>
    <linearGradient id="${p}tail" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6b4026"/><stop offset="1" stop-color="#3b2213"/></linearGradient>
    <linearGradient id="${p}cap" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d2b22"/><stop offset="1" stop-color="#1b110c"/></linearGradient>
    <linearGradient id="${p}pole" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#f3c58c"/><stop offset="1" stop-color="#b9783f"/></linearGradient>
    <radialGradient id="${p}cheek"><stop offset="0" stop-color="#ff8a7a" stop-opacity=".55"/><stop offset="1" stop-color="#ff8a7a" stop-opacity="0"/></radialGradient>`;
}

// The beaver ferryman, 200 x 260 units, origin at the top left.
function beaver(p) {
  return `
  <g>
    <g transform="rotate(-24 46 214)">
      <ellipse cx="46" cy="214" rx="46" ry="19" fill="url(#${p}tail)"/>
      <path d="M14 206h64M10 214h72M14 222h64M30 198v32M46 196v36M62 198v32" stroke="#fff" stroke-opacity=".1" stroke-width="2"/>
    </g>
    <path d="M100 112c47 0 66 42 64 86-2 40-28 56-64 56s-64-16-66-56c-2-44 19-86 66-86z" fill="url(#${p}fur)"/>
    <ellipse cx="100" cy="196" rx="40" ry="46" fill="url(#${p}belly)"/>
    <path d="M70 168c8-10 22-14 30-14" stroke="#fff" stroke-opacity=".35" stroke-width="5" stroke-linecap="round" fill="none"/>
    <ellipse cx="74" cy="254" rx="20" ry="8" fill="#6e4123"/>
    <ellipse cx="126" cy="254" rx="20" ry="8" fill="#6e4123"/>
    <circle cx="54" cy="64" r="14" fill="url(#${p}fur)"/><circle cx="54" cy="64" r="7" fill="#7a4628"/>
    <circle cx="146" cy="64" r="14" fill="url(#${p}fur)"/><circle cx="146" cy="64" r="7" fill="#7a4628"/>
    <circle cx="100" cy="86" r="54" fill="url(#${p}fur)"/>
    <path d="M62 56c10-18 34-26 54-20" stroke="#fff" stroke-opacity=".28" stroke-width="6" stroke-linecap="round" fill="none"/>
    <ellipse cx="100" cy="108" rx="32" ry="23" fill="url(#${p}belly)"/>
    <ellipse cx="64" cy="102" rx="12" ry="8" fill="url(#${p}cheek)"/>
    <ellipse cx="136" cy="102" rx="12" ry="8" fill="url(#${p}cheek)"/>
    <ellipse cx="79" cy="78" rx="9.5" ry="11" fill="#fff"/><ellipse cx="121" cy="78" rx="9.5" ry="11" fill="#fff"/>
    <circle cx="82" cy="80" r="6" fill="${INK}"/><circle cx="124" cy="80" r="6" fill="${INK}"/>
    <circle cx="84.5" cy="77" r="2.2" fill="#fff"/><circle cx="126.5" cy="77" r="2.2" fill="#fff"/>
    <path d="M68 62q10-6 20-1M112 59q10-7 21 0" stroke="${INK}" stroke-width="3.2" stroke-linecap="round" fill="none"/>
    <ellipse cx="100" cy="96" rx="12" ry="8.5" fill="${INK}"/>
    <ellipse cx="96" cy="93" rx="4" ry="2.2" fill="#fff" fill-opacity=".55"/>
    <path d="M84 110q16 10 32 0" stroke="${INK}" stroke-width="3" stroke-linecap="round" fill="none"/>
    <rect x="92" y="112" width="16" height="15" rx="3.5" fill="${CREAM}"/><path d="M100 113v13" stroke="#d9b58c" stroke-width="1.5"/>
    <path d="M70 104l-20-3M70 110l-21 3M130 104l20-3M130 110l21 3" stroke="${INK}" stroke-opacity=".45" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="100" cy="47" rx="60" ry="10" fill="url(#${p}cap)"/>
    <path d="M52 46c2-30 94-30 96 0z" fill="url(#${p}cap)"/>
    <rect x="52" y="36" width="96" height="10" rx="3" fill="#e5484d"/>
    <path d="M64 24c12-8 40-10 56-4" stroke="#fff" stroke-opacity=".18" stroke-width="4" stroke-linecap="round" fill="none"/>
    <rect x="93" y="22" width="14" height="13" rx="2.5" fill="#e5484d" stroke="${CREAM}" stroke-width="1.5"/>
    <path d="M100 25v5M100 32.5v.5" stroke="${CREAM}" stroke-width="2" stroke-linecap="round"/>
  </g>`;
}

function crate(x, y, s = 1) {
  return `
  <g transform="translate(${x} ${y}) scale(${s})">
    <path d="M0 26 30 0h112l-30 26z" fill="url(#crTop)"/>
    <path d="M112 26 142 0v100l-30 26z" fill="url(#crSide)"/>
    <rect x="0" y="26" width="112" height="100" rx="5" fill="url(#crFront)"/>
    <path d="M6 52h100M6 100h100" stroke="#7a1c20" stroke-opacity=".35" stroke-width="3"/>
    <path d="M10 30v92M102 30v92" stroke="#fff" stroke-opacity=".14" stroke-width="3"/>
    <rect x="47" y="44" width="18" height="48" rx="9" fill="${CREAM}"/>
    <circle cx="56" cy="107" r="9.5" fill="${CREAM}"/>
    <path d="M4 30h104" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>
  </g>`;
}

const crateDefs = `
    <linearGradient id="crFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6f6a"/><stop offset="1" stop-color="#cf343c"/></linearGradient>
    <linearGradient id="crTop" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ff9a8c"/><stop offset="1" stop-color="#ff7a72"/></linearGradient>
    <linearGradient id="crSide" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b52a33"/><stop offset="1" stop-color="#861c24"/></linearGradient>`;

const woodDefs = `
    <linearGradient id="wdTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6c88f"/><stop offset="1" stop-color="#d69a5c"/></linearGradient>
    <linearGradient id="wdFront" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98a4b"/><stop offset="1" stop-color="#8f5a2c"/></linearGradient>
    <radialGradient id="wdEnd"><stop offset="0" stop-color="#f6cf9c"/><stop offset=".55" stop-color="#e0a868"/><stop offset="1" stop-color="#a8703a"/></radialGradient>
    <linearGradient id="waveA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--il-water1)"/><stop offset="1" style="stop-color:var(--il-water2)"/></linearGradient>`;

function raft(x, y, w) {
  let ends = '';
  for (let cx = x + 22; cx <= x + w - 18; cx += 32) {
    ends += `<circle cx="${cx}" cy="${y + 44}" r="15" fill="url(#wdEnd)"/><circle cx="${cx}" cy="${y + 44}" r="8" fill="none" stroke="#a8703a" stroke-opacity=".6" stroke-width="1.5"/><circle cx="${cx}" cy="${y + 44}" r="3" fill="#a8703a" fill-opacity=".6"/>`;
  }
  return `
  <g>
    <path d="M${x + 14} ${y}h${w - 28}l14 30h${-w}z" fill="url(#wdTop)"/>
    <path d="M${x + 60} ${y + 2}l-8 28M${x + 140} ${y + 2}l-4 28M${x + 220} ${y + 2}l0 28M${x + 300} ${y + 2}l4 28" stroke="#a8703a" stroke-opacity=".45" stroke-width="2"/>
    <rect x="${x}" y="${y + 28}" width="${w}" height="32" rx="12" fill="url(#wdFront)"/>
    ${ends}
    <rect x="${x + 96}" y="${y + 24}" width="10" height="38" rx="3" fill="#5c3a22"/>
    <rect x="${x + w - 110}" y="${y + 24}" width="10" height="38" rx="3" fill="#5c3a22"/>
  </g>`;
}

// A soft oval of water with ripples, so the scene has no hard edges.
function pond(cx, cy, rx) {
  return `
  <g class="il-pond">
    <ellipse cx="${cx}" cy="${cy + 8}" rx="${rx}" ry="${rx * 0.17}" fill="url(#waveA)" opacity=".35"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${rx * 0.88}" ry="${rx * 0.12}" fill="url(#waveA)" opacity=".85"/>
    <g fill="none" stroke="#fff" stroke-linecap="round" stroke-width="3" stroke-opacity=".55">
      <path class="il-ripple" d="M${cx - rx * 0.62} ${cy - 2}q30-10 60 0"/>
      <path class="il-ripple d2" d="M${cx + rx * 0.36} ${cy + 6}q24-8 48 0"/>
      <path class="il-ripple d3" d="M${cx - rx * 0.1} ${cy + 18}q20-7 40 0"/>
    </g>
  </g>`;
}

const sparkle = (x, y, s, cls = '') =>
  `<path class="il-spark ${cls}" d="M${x} ${y - s}q${s * 0.18} ${s * 0.82} ${s} ${s}q${-s * 0.82} ${s * 0.18} ${-s} ${s}q${-s * 0.18} ${-s * 0.82} ${-s} ${-s}q${s * 0.82} ${-s * 0.18} ${s} ${-s}z" style="fill:var(--il-spark)"/>`;

/** The hero scene: the ferryman poling a raft with the exclamation crate. */
export function heroScene() {
  return `<svg class="il-hero" viewBox="0 0 560 440" width="560" height="440" aria-hidden="true">
  <defs>${beaverDefs('hb')}${crateDefs}${woodDefs}
    <radialGradient id="heroGlow"><stop offset="0" style="stop-color:var(--il-glow)" stop-opacity=".9"/><stop offset="1" style="stop-color:var(--il-glow)" stop-opacity="0"/></radialGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="14" stdDeviation="12" flood-color="#2a1208" flood-opacity=".28"/></filter>
  </defs>
  <ellipse cx="290" cy="230" rx="250" ry="190" fill="url(#heroGlow)"/>
  ${sparkle(70, 90, 10)}${sparkle(500, 70, 14, 'd2')}${sparkle(470, 190, 7, 'd3')}${sparkle(120, 200, 6, 'd2')}
  <circle class="il-bubble" cx="440" cy="120" r="6" style="fill:var(--il-spark)" opacity=".5"/>
  <circle class="il-bubble d2" cx="96" cy="150" r="4" style="fill:var(--il-spark)" opacity=".5"/>
  <g class="il-bob" filter="url(#soft)">
    <path d="M318 30 262 420" stroke="url(#hbpole)" stroke-width="9" stroke-linecap="round"/>
    <g transform="translate(110 64)">${beaver('hb')}</g>
    <ellipse cx="300" cy="214" rx="13" ry="12" fill="url(#hbfur)"/>
    <ellipse cx="294" cy="262" rx="13" ry="12" fill="url(#hbfur)"/>
    ${crate(330, 190)}
    ${raft(70, 316, 420)}
  </g>
  ${pond(280, 392, 270)}
</svg>`;
}

/** Small scene for the closing call to action: the raft reaching a dock. */
export function dockScene() {
  return `<svg viewBox="0 0 420 260" width="420" height="260" aria-hidden="true">
  <defs>${beaverDefs('db')}${crateDefs}${woodDefs}
    <linearGradient id="dock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f5a2c"/><stop offset="1" stop-color="#5c3a22"/></linearGradient>
  </defs>
  <rect x="290" y="150" width="140" height="18" rx="4" fill="url(#dock)"/>
  <rect x="300" y="166" width="12" height="70" fill="#5c3a22"/><rect x="380" y="166" width="12" height="70" fill="#5c3a22"/>
  <path d="M352 150v-64" stroke="#5c3a22" stroke-width="6"/><path d="M352 88l34 12-34 12z" fill="#e5484d"/>
  <g class="il-bob">
    <path d="M178 40 150 250" stroke="url(#dbpole)" stroke-width="7" stroke-linecap="round"/>
    <g transform="translate(40 52) scale(.62)">${beaver('db')}</g>
    ${crate(184, 120, 0.62)}
    <g transform="translate(20 194) scale(.62)">${raft(0, 0, 400)}</g>
  </g>
  ${pond(190, 238, 200)}
  ${sparkle(330, 50, 9)}${sparkle(260, 30, 6, 'd2')}
</svg>`;
}

/** Cause chain loop: three links whose last one points back to the first. */
export function chainSpot() {
  return `<svg viewBox="0 0 220 150" width="220" height="150" aria-hidden="true" class="il-spot">
  <defs><linearGradient id="chA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff7a72"/><stop offset="1" stop-color="#e3ac6c"/></linearGradient></defs>
  <path class="il-dash" d="M182 104c22-42-6-88-58-90" fill="none" style="stroke:var(--il-water1)" stroke-width="3" stroke-dasharray="6 7" stroke-linecap="round"/>
  <path d="M120 6l12 9-13 7" fill="none" style="stroke:var(--il-water1)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="14" y="22" width="78" height="40" rx="20" fill="none" stroke="url(#chA)" stroke-width="10"/>
  <rect x="66" y="58" width="78" height="40" rx="20" fill="none" stroke="url(#chA)" stroke-width="10"/>
  <rect x="118" y="94" width="78" height="40" rx="20" fill="none" stroke="url(#chA)" stroke-width="10"/>
  <rect x="140" y="20" width="58" height="24" rx="8" style="fill:var(--il-chip)" stroke-opacity=".2" stroke="#000"/>
  <text x="169" y="36" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="12" style="fill:var(--il-chip-text)">$ref 0</text>
</svg>`;
}

/** A class badge stamped onto a wire record. */
export function stampSpot() {
  return `<svg viewBox="0 0 220 150" width="220" height="150" aria-hidden="true" class="il-spot">
  <rect x="22" y="18" width="128" height="112" rx="14" style="fill:var(--il-chip)" stroke="#000" stroke-opacity=".08"/>
  <rect x="38" y="38" width="70" height="8" rx="4" style="fill:var(--il-line)"/><rect x="38" y="56" width="96" height="8" rx="4" style="fill:var(--il-line)"/>
  <rect x="38" y="74" width="54" height="8" rx="4" style="fill:var(--il-line)"/><rect x="38" y="92" width="84" height="8" rx="4" style="fill:var(--il-line)"/>
  <g class="il-stamp" transform="rotate(-14 150 82)">
    <circle cx="150" cy="82" r="44" fill="none" stroke="#e5484d" stroke-width="5"/>
    <circle cx="150" cy="82" r="35" fill="#e5484d" fill-opacity=".12" stroke="#e5484d" stroke-width="2" stroke-dasharray="4 4"/>
    <text x="150" y="78" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-weight="700" font-size="13" fill="#e5484d">HttpError</text>
    <text x="150" y="96" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="10" fill="#e5484d">registered</text>
  </g>
</svg>`;
}

/** A shield deflecting broken shards (throwing getters, revoked proxies). */
export function shieldSpot() {
  return `<svg viewBox="0 0 220 150" width="220" height="150" aria-hidden="true" class="il-spot">
  <defs><linearGradient id="shG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5fd0e0"/><stop offset="1" stop-color="#1f7f93"/></linearGradient></defs>
  <path d="M110 12l52 18v40c0 36-24 60-52 72-28-12-52-36-52-72V30z" fill="url(#shG)"/>
  <path d="M110 22l42 15v33c0 30-19 50-42 60" fill="#fff" fill-opacity=".16"/>
  <path d="M88 76l15 15 30-32" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
  <g class="il-shard"><path d="M22 40l18-6-6 18z" fill="#e5484d"/><path d="M30 92l14 2-9 11z" fill="#e3ac6c"/></g>
  <g class="il-shard d2"><path d="M188 46l14 10-17 4z" fill="#e3ac6c"/><path d="M180 108l18-2-8 14z" fill="#e5484d"/></g>
</svg>`;
}

/** Two realms bridged: an error from a node:vm context recognized here. */
export function realmSpot() {
  return `<svg viewBox="0 0 220 150" width="220" height="150" aria-hidden="true" class="il-spot">
  <circle cx="62" cy="76" r="46" style="fill:var(--il-chip)" stroke="#000" stroke-opacity=".08"/>
  <circle cx="158" cy="76" r="46" style="fill:var(--il-chip)" stroke="#000" stroke-opacity=".08"/>
  <text x="62" y="58" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="11" style="fill:var(--il-chip-text)">node:vm</text>
  <text x="158" y="58" text-anchor="middle" font-family="Geist Mono, ui-monospace, monospace" font-size="11" style="fill:var(--il-chip-text)">this realm</text>
  <rect x="40" y="70" width="44" height="34" rx="6" fill="#e5484d"/><path d="M62 76v14M62 96v1" stroke="${CREAM}" stroke-width="4" stroke-linecap="round"/>
  <rect x="136" y="70" width="44" height="34" rx="6" fill="#e5484d"/><path d="M146 87l9 9 17-18" stroke="${CREAM}" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <path class="il-dash" d="M88 88h40" style="stroke:var(--il-water1)" stroke-width="4" stroke-dasharray="5 6" stroke-linecap="round"/>
  <path d="M124 81l8 7-8 7" fill="none" style="stroke:var(--il-water1)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}

/** 404: an unclaimed crate drifting with a message in a bottle. */
export function lostScene() {
  return `<svg viewBox="0 0 360 240" width="360" height="240" aria-hidden="true">
  <defs>${crateDefs}${woodDefs}</defs>
  <g class="il-bob">
    <g transform="rotate(-10 180 120)">${crate(120, 60, 0.85)}</g>
    <g transform="rotate(28 286 150)"><rect x="262" y="140" width="52" height="20" rx="10" fill="#7fd4e2" fill-opacity=".75"/><rect x="310" y="144" width="12" height="12" rx="3" fill="#a8703a"/><rect x="272" y="146" width="26" height="8" rx="2" fill="${CREAM}"/></g>
  </g>
  ${pond(180, 190, 160)}
  ${sparkle(60, 50, 9)}${sparkle(300, 40, 7, 'd2')}
</svg>`;
}
