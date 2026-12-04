// Hand drawn SVG for the website, in the style of an engraved nautical
// chart: ink lines over flat chart tints. Every color is a CSS custom
// property (--ch-*) set by the page for the day chart and the night chart.

const INK = 'var(--ch-ink)';

/** The ferry, centered on 0,0 and facing right, about 110 units wide. */
export function ferry() {
  return `<g class="ch-ferry-body">
    <path d="M-62 24c10-5 20 5 30 0s20 5 30 0" class="ch-wake"/>
    <path d="M-48 10h96l-9 13h-78z" fill="var(--ch-wood)" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>
    <path d="M-30 10v13M-10 10v13M10 10v13M30 10v13" stroke="${INK}" stroke-width="1.2" opacity=".55"/>
    <path d="M-44 8.5h88" stroke="${INK}" stroke-width="1.4"/>
    <g transform="translate(6 -24)">
      <rect width="32" height="33" fill="var(--ch-red)" stroke="${INK}" stroke-width="2.2"/>
      <path d="M0 9h32M0 24h32" stroke="${INK}" stroke-width="1" opacity=".45"/>
      <path d="M16 5v15" stroke="var(--ch-paper)" stroke-width="4.5" stroke-linecap="round"/>
      <circle cx="16" cy="26.5" r="2.6" fill="var(--ch-paper)"/>
    </g>
    <path d="M-2 -62l-26 92" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="-36" cy="4" rx="11" ry="5" transform="rotate(-24 -36 4)" fill="var(--ch-fur-dark)" stroke="${INK}" stroke-width="1.8"/>
    <path d="M-34 -8c-2-14 6-26 16-26s18 12 16 26c-1 12-8 17-16 17s-15-5-16-17z" fill="var(--ch-fur)" stroke="${INK}" stroke-width="2"/>
    <path d="M-25 -6c0-7 4-11 7-11s7 4 7 11-3 10-7 10-7-3-7-10z" fill="var(--ch-belly)"/>
    <circle cx="-25" cy="-46" r="4" fill="var(--ch-fur)" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="-9" cy="-46" r="4" fill="var(--ch-fur)" stroke="${INK}" stroke-width="1.6"/>
    <circle cx="-17" cy="-36" r="12" fill="var(--ch-fur)" stroke="${INK}" stroke-width="2"/>
    <ellipse cx="-14" cy="-31" rx="7" ry="5" fill="var(--ch-belly)"/>
    <circle cx="-21" cy="-38" r="1.7" fill="${INK}"/><circle cx="-11" cy="-38" r="1.7" fill="${INK}"/>
    <ellipse cx="-14" cy="-33" rx="2.6" ry="1.9" fill="${INK}"/>
    <rect x="-16.5" y="-29.5" width="5" height="4.5" rx="1" fill="#fffaf0" stroke="${INK}" stroke-width=".9"/>
    <path d="M-31 -44c2-12 26-12 28 0z" fill="${INK}"/>
    <path d="M-33 -44h32" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M-29 -47.5h24" stroke="var(--ch-red)" stroke-width="2.4"/>
    <ellipse cx="-4" cy="-12" rx="3.6" ry="3.2" fill="var(--ch-fur)" stroke="${INK}" stroke-width="1.4"/>
    <ellipse cx="-8" cy="4" rx="3.6" ry="3.2" fill="var(--ch-fur)" stroke="${INK}" stroke-width="1.4"/>
  </g>`;
}

/** A compass rose centered on 0,0 with a needle that the page can turn. */
export function compass(r = 62) {
  const points = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const long = i % 2 === 0;
    const len = long ? r : r * 0.62;
    const w = long ? r * 0.16 : r * 0.12;
    const tip = [Math.sin(a) * len, -Math.cos(a) * len];
    const l = [Math.sin(a - Math.PI / 2) * w, -Math.cos(a - Math.PI / 2) * w];
    const rr = [Math.sin(a + Math.PI / 2) * w, -Math.cos(a + Math.PI / 2) * w];
    const f = (n) => n.toFixed(1);
    points.push(`<path d="M0 0L${f(l[0])} ${f(l[1])}L${f(tip[0])} ${f(tip[1])}z" fill="${INK}"/><path d="M0 0L${f(rr[0])} ${f(rr[1])}L${f(tip[0])} ${f(tip[1])}z" fill="var(--ch-paper)" stroke="${INK}" stroke-width="1"/>`);
  }
  let ticks = '';
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI) / 36;
    const r1 = r + 6;
    const r2 = r + (i % 9 === 0 ? 14 : 10);
    ticks += `M${(Math.sin(a) * r1).toFixed(1)} ${(-Math.cos(a) * r1).toFixed(1)}L${(Math.sin(a) * r2).toFixed(1)} ${(-Math.cos(a) * r2).toFixed(1)}`;
  }
  return `<g class="ch-compass">
    <circle r="${r + 16}" fill="var(--ch-paper)" fill-opacity=".55" stroke="${INK}" stroke-width="1.2"/>
    <circle r="${r + 6}" fill="none" stroke="${INK}" stroke-width=".8"/>
    <path d="${ticks}" stroke="${INK}" stroke-width=".9"/>
    ${points.reverse().join('')}
    <text y="${-(r + 22)}" text-anchor="middle" class="ch-cardinal">N</text>
    <g class="ch-needle" data-needle="">
      <path d="M0 ${-r * 0.86}L${r * 0.07} 0L0 ${r * 0.3}L${-r * 0.07} 0z" fill="var(--ch-red)" stroke="${INK}" stroke-width="1"/>
    </g>
    <circle r="4" fill="var(--ch-paper)" stroke="${INK}" stroke-width="1.4"/>
  </g>`;
}

// Geometry of the hero chart, in a 1000 x 640 frame.
const HOME = [214, 318];
const PORTS = {
  worker: { at: [742, 132], label: [742, 92], route: 'M214 318C330 250 420 120 560 120S700 140 742 132' },
  child: { at: [898, 352], label: [880, 312], route: 'M214 318C360 330 470 380 620 360S840 330 898 352' },
  http: { at: [694, 526], label: [694, 576], route: 'M214 318C300 420 420 470 540 480S650 520 694 526' },
  queue: { at: [430, 566], label: [468, 610], route: 'M214 318C250 420 300 480 360 520S410 560 430 566' },
};

const WEST = 'M0 0H150C176 40 140 92 168 140C196 188 164 232 192 280C210 300 236 304 232 330C226 360 186 356 176 394C164 440 196 486 170 530C150 566 168 604 156 640H0Z';
const EAST = 'M1000 220C960 236 940 266 944 300C948 330 920 342 916 362C912 384 944 404 948 432C952 470 986 488 1000 500Z';
const ISLAND_N = 'M690 150C668 128 682 92 716 86C752 78 796 94 802 122C808 148 784 170 752 168C726 166 708 168 690 150Z';
const ISLAND_SE = 'M640 540C628 512 652 490 690 494C730 498 768 512 762 538C756 562 718 570 684 566C660 564 648 560 640 540Z';
const SOUTH = 'M300 640C320 610 362 600 404 590C440 582 470 586 500 604C526 620 548 630 560 640Z';

function contours(path, steps, origin) {
  return steps
    .map((s, i) => `<path d="${path}" class="ch-contour" style="--d:${i * 0.25}s" transform="translate(${origin[0]} ${origin[1]}) scale(${s}) translate(${-origin[0]} ${-origin[1]})"/>`)
    .join('');
}

const SOUNDINGS = [
  [300, 90, '12'], [380, 220, '18'], [470, 300, '23'], [560, 210, '31'], [610, 290, '27'], [520, 420, '19'],
  [820, 230, '14'], [860, 470, '9'], [620, 620, '8'], [300, 380, '7'], [400, 60, '16'], [880, 90, '22'],
  [780, 420, '25'], [330, 560, '6'], [560, 560, '11'], [920, 600, '13'],
];

/**
 * The hero chart. `labels` holds the translated port names and the home
 * port label; ids are prefixed later by the build.
 */
export function heroChart(labels) {
  let grid = '';
  for (let x = 100; x < 1000; x += 100) grid += `M${x} 0V640`;
  for (let y = 80; y < 640; y += 80) grid += `M0 ${y}H1000`;
  const routes = Object.entries(PORTS)
    .map(([id, p]) => `<path d="${p.route}" class="ch-route" data-route="${id}"/>`)
    .join('');
  const ports = Object.entries(PORTS)
    .map(([id, p]) => `<g class="ch-port" data-port="${id}">
      <circle cx="${p.at[0]}" cy="${p.at[1]}" r="11" class="ch-port-ring"/>
      <circle cx="${p.at[0]}" cy="${p.at[1]}" r="4.5" class="ch-port-dot"/>
      <text x="${p.label[0]}" y="${p.label[1]}" text-anchor="middle" class="ch-label">${labels[id]}</text>
    </g>`)
    .join('');
  const soundings = SOUNDINGS.map(([x, y, n]) => `<text x="${x}" y="${y}" class="ch-sounding">${n}</text>`).join('');
  return `<svg class="ch-chart" viewBox="0 0 1000 640" width="1000" height="640" aria-hidden="true">
  <defs>
    <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="var(--ch-hatch)" stroke-width="1.4"/></pattern>
    <radialGradient id="beam" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(176 214) scale(620)"><stop offset="0" stop-color="var(--ch-beam)" stop-opacity=".55"/><stop offset="1" stop-color="var(--ch-beam)" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1000" height="640" class="ch-sea"/>
  <path d="${grid}" class="ch-grid"/>
  <g class="ch-shallows">
    ${contours(WEST, [1.12, 1.24], [0, 320])}
    ${contours(EAST, [1.1, 1.2], [1000, 360])}
    ${contours(ISLAND_N, [1.3, 1.6, 1.95], [746, 128])}
    ${contours(ISLAND_SE, [1.3, 1.6], [700, 530])}
    ${contours(SOUTH, [1.18, 1.36], [430, 640])}
  </g>
  ${soundings}
  <g class="ch-land">
    <path d="${WEST}"/><path d="${EAST}"/><path d="${ISLAND_N}"/><path d="${ISLAND_SE}"/><path d="${SOUTH}"/>
  </g>
  <g class="ch-land-hatch" fill="url(#hatch)">
    <path d="${WEST}"/><path d="${EAST}"/><path d="${ISLAND_N}"/><path d="${ISLAND_SE}"/><path d="${SOUTH}"/>
  </g>
  <g class="ch-beam-group"><path d="M176 214L1000 40L1000 230Z" fill="url(#beam)" class="ch-beam"/></g>
  <g class="ch-lighthouse" transform="translate(176 214)">
    <path d="M-7 22L-4 -14H4L7 22Z" fill="var(--ch-paper)" stroke="${INK}" stroke-width="1.6"/>
    <path d="M-5.6 4H5.6M-6.4 13H6.4" stroke="var(--ch-red)" stroke-width="4"/>
    <rect x="-6" y="-22" width="12" height="8" fill="var(--ch-beam)" stroke="${INK}" stroke-width="1.4"/>
    <path d="M-8 -22L0 -30L8 -22Z" fill="${INK}"/>
  </g>
  ${routes}
  <g class="ch-port ch-home">
    <circle cx="${HOME[0]}" cy="${HOME[1]}" r="12" class="ch-port-ring"/>
    <path d="M${HOME[0] - 6} ${HOME[1]}h12M${HOME[0]} ${HOME[1] - 6}v12" stroke="var(--ch-red)" stroke-width="2.4"/>
    <text x="${HOME[0] - 20}" y="${HOME[1] + 40}" text-anchor="middle" class="ch-label ch-label-home">${labels.home}</text>
  </g>
  ${ports}
  <g transform="translate(450 236)" data-compass="">${compass(54)}</g>
  <g class="ch-ferry" data-ferry="" transform="translate(${HOME[0] + 34} ${HOME[1] - 8}) scale(.82)">${ferry()}</g>
  <g class="ch-scale" transform="translate(800 612)">
    <path d="M0 0H160" stroke="${INK}" stroke-width="1.2"/>
    <path d="M0 -4H40V4H0ZM80 -4H120V4H80Z" fill="${INK}"/><path d="M40 -4H80V4H40ZM120 -4H160V4H120Z" fill="var(--ch-paper)" stroke="${INK}" stroke-width=".8"/>
    <text x="0" y="-12" class="ch-sounding">0</text><text x="160" y="-12" text-anchor="end" class="ch-sounding">${labels.scale}</text>
  </g>
</svg>`;
}

/** International code flag patterns, drawn as small 30 x 22 icons. */
const FLAGS = {
  A: '<path d="M0 0H15V22H0Z" fill="#fff"/><path d="M15 0H30L22 11L30 22H15Z" fill="#1f4e8c"/>',
  B: '<path d="M0 0H30L22 11L30 22H0Z" fill="#c2362c"/>',
  C: '<path d="M0 0H30V22H0Z" fill="#1f4e8c"/><path d="M0 4.4H30V17.6H0Z" fill="#fff"/><path d="M0 8.8H30V13.2H0Z" fill="#c2362c"/>',
  D: '<path d="M0 0H30V22H0Z" fill="#e3b03a"/><path d="M0 5.5H30V16.5H0Z" fill="#1f4e8c"/>',
  E: '<path d="M0 0H30V11H0Z" fill="#1f4e8c"/><path d="M0 11H30V22H0Z" fill="#c2362c"/>',
  F: '<path d="M0 0H30V22H0Z" fill="#fff"/><path d="M15 2L28 11L15 20L2 11Z" fill="#c2362c"/>',
  G: '<path d="M0 0H30V22H0Z" fill="#e3b03a"/><path d="M5 0H10V22H5ZM15 0H20V22H15ZM25 0H30V22H25Z" fill="#1f4e8c"/>',
  H: '<path d="M0 0H15V22H0Z" fill="#fff"/><path d="M15 0H30V22H15Z" fill="#c2362c"/>',
  J: '<path d="M0 0H30V22H0Z" fill="#1f4e8c"/><path d="M0 7.3H30V14.7H0Z" fill="#fff"/>',
  K: '<path d="M0 0H15V22H0Z" fill="#e3b03a"/><path d="M15 0H30V22H15Z" fill="#1f4e8c"/>',
  L: '<path d="M0 0H30V22H0Z" fill="#e3b03a"/><path d="M15 0H30V11H15ZM0 11H15V22H0Z" fill="#1c2a39"/>',
  T: '<path d="M0 0H10V22H0Z" fill="#c2362c"/><path d="M10 0H20V22H10Z" fill="#fff"/><path d="M20 0H30V22H20Z" fill="#1f4e8c"/>',
};

export function flag(letter) {
  return `<svg class="ch-flag" viewBox="-1 -1 34 24" width="34" height="24" aria-hidden="true"><path d="M-0.5 -0.5V23" stroke="${INK}" stroke-width="1.2"/>${FLAGS[letter]}<path d="M0 0H30V22H0Z" fill="none" stroke="${INK}" stroke-width="1" opacity=".55"/></svg>`;
}

/** Chart buoys for the tide table: kept (green cone), lost (red can), partial (yellow spar). */
export function buoy(kind) {
  const top = {
    yes: '<path d="M10 2L16 12H4Z" fill="var(--ch-green)" stroke="var(--ch-ink)" stroke-width="1.2"/>',
    no: '<path d="M4.5 3H15.5V12H4.5Z" fill="var(--ch-red)" stroke="var(--ch-ink)" stroke-width="1.2"/>',
    mid: '<path d="M5 2L15 12M15 2L5 12" stroke="var(--ch-ink)" stroke-width="2"/><path d="M7 12H13" stroke="var(--ch-ink)" stroke-width="1.2"/>',
  }[kind];
  const body = kind === 'mid' ? 'var(--ch-yellow)' : kind === 'yes' ? 'var(--ch-green)' : 'var(--ch-red)';
  return `<svg class="ch-buoy" viewBox="0 0 20 26" width="20" height="26" aria-hidden="true">${top}<path d="M10 12V15" stroke="var(--ch-ink)" stroke-width="1.4"/><path d="M5 15H15L13 22H7Z" fill="${body}" stroke="var(--ch-ink)" stroke-width="1.2"/><path d="M2 23.5Q6 21.5 10 23.5T18 23.5" fill="none" stroke="var(--ch-ink)" stroke-width="1" opacity=".6"/></svg>`;
}

/** A lighthouse on a headland with the ferry arriving, for the closing band. */
export function harbor() {
  return `<svg class="ch-harbor" viewBox="0 0 520 300" width="520" height="300" aria-hidden="true">
  <rect width="520" height="300" class="ch-sea"/>
  <path d="M0 210C40 200 70 206 100 214" class="ch-contour" style="--d:0s"/>
  <path d="M520 150C460 150 420 170 400 200C384 224 350 236 330 300H520Z" class="ch-land-shape"/>
  <path d="M520 128C452 128 404 150 380 186C360 214 330 228 306 300" class="ch-contour" style="--d:.2s"/>
  <path d="M520 106C444 106 388 130 360 170C336 204 300 222 282 300" class="ch-contour" style="--d:.4s"/>
  <g class="ch-beam-group"><path d="M446 94L0 20L0 150Z" fill="var(--ch-beam)" opacity=".28" class="ch-beam ch-beam-small"/></g>
  <g transform="translate(446 150)">
    <path d="M-14 0L-9 -60H9L14 0Z" fill="var(--ch-paper)" stroke="${INK}" stroke-width="2"/>
    <path d="M-12.4 -18H12.4M-11 -38H11" stroke="var(--ch-red)" stroke-width="7"/>
    <rect x="-11" y="-74" width="22" height="14" fill="var(--ch-beam)" stroke="${INK}" stroke-width="2"/>
    <path d="M-15 -74L0 -88L15 -74Z" fill="${INK}"/>
    <path d="M-20 0H20" stroke="${INK}" stroke-width="2"/>
  </g>
  <path d="M40 252c14-6 28 6 42 0s28 6 42 0 28 6 42 0" class="ch-wave"/>
  <path d="M160 282c14-6 28 6 42 0s28 6 42 0" class="ch-wave"/>
  <g class="ch-bob" transform="translate(236 236) scale(1.25)">${ferry()}</g>
  <text x="24" y="40" class="ch-sounding">14</text><text x="120" y="120" class="ch-sounding">21</text><text x="64" y="186" class="ch-sounding">9</text>
</svg>`;
}

/** 404: the crate drifts alone, off the chart. */
export function adrift() {
  return `<svg class="ch-adrift" viewBox="0 0 360 220" width="360" height="220" aria-hidden="true">
  <rect width="360" height="220" class="ch-sea"/>
  <path d="M0 40H360M0 120H360M0 200H360M90 0V220M180 0V220M270 0V220" class="ch-grid"/>
  <text x="40" y="70" class="ch-sounding">?</text><text x="300" y="60" class="ch-sounding">?</text><text x="250" y="190" class="ch-sounding">?</text>
  <g class="ch-bob" transform="translate(180 120) rotate(-12)">
    <rect x="-26" y="-28" width="52" height="54" fill="var(--ch-red)" stroke="${INK}" stroke-width="2.4"/>
    <path d="M0 -20V2" stroke="var(--ch-paper)" stroke-width="7" stroke-linecap="round"/>
    <circle cx="0" cy="13" r="4" fill="var(--ch-paper)"/>
  </g>
  <path d="M110 160c14-6 28 6 42 0s28 6 42 0 28 6 42 0" class="ch-wave"/>
</svg>`;
}
