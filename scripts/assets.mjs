// Writes the brand SVGs (logo, favicon, banners, social card) from one
// mascot definition: a geometric beaver ferryman poling a small raft that
// carries a red exclamation crate. Run: node scripts/assets.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { C, mascot } from './mascot.mjs';

const root = new URL('../', import.meta.url);

const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64" role="img" aria-label="faultferry logo: a beaver ferryman on a raft with a red exclamation crate">${mascot}</svg>
`;

const font = `font-family="ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif"`;

function banner({ width, height, dark, scale, mx, my, tx, nameSize, tagSize, tagline }) {
  const bg1 = dark ? '#120e0b' : '#fbf6ee';
  const bg2 = dark ? '#221813' : '#f2e4d2';
  const text = dark ? '#f6ece1' : '#2a1a12';
  const muted = dark ? '#c9b6a4' : '#6b5442';
  const grid = dark ? '#ffffff' : '#2a1a12';
  const water = dark ? '#3a6e7a' : '#8ec5cf';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="faultferry: ${tagline}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${bg1}"/>
      <stop offset="1" stop-color="${bg2}"/>
    </linearGradient>
    <radialGradient id="glow" cx=".2" cy=".55" r=".5">
      <stop offset="0" stop-color="${C.crate}" stop-opacity="${dark ? 0.22 : 0.14}"/>
      <stop offset="1" stop-color="${C.crate}" stop-opacity="0"/>
    </radialGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M40 0H0v40" fill="none" stroke="${grid}" stroke-opacity="${dark ? 0.05 : 0.06}"/>
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="url(#bg)"/>
  <rect width="${width}" height="${height}" fill="url(#grid)"/>
  <rect width="${width}" height="${height}" fill="url(#glow)"/>
  <g fill="none" stroke="${water}" stroke-width="4" stroke-linecap="round" opacity=".7">
    <path d="M${mx - 40} ${my + 60 * scale}q30-14 60 0t60 0 60 0 60 0 60 0"/>
    <path d="M${mx + 10} ${my + 66 * scale}q30-14 60 0t60 0 60 0"/>
  </g>
  <g transform="translate(${mx} ${my}) scale(${scale})">${mascot}</g>
  <text x="${tx}" y="${height / 2 + nameSize * 0.12}" ${font} font-size="${nameSize}" font-weight="800" letter-spacing="-2" fill="${text}">fault<tspan fill="${C.crate}">ferry</tspan></text>
  <text x="${tx + 4}" y="${height / 2 + nameSize * 0.12 + tagSize * 1.9}" ${font} font-size="${tagSize}" fill="${muted}">${tagline}</text>
</svg>
`;
}

const tagline = 'Send errors across processes and bring them back whole.';
mkdirSync(new URL('assets/', root), { recursive: true });
mkdirSync(new URL('docs/', root), { recursive: true });
writeFileSync(new URL('assets/logo.svg', root), logo);
writeFileSync(new URL('docs/favicon.svg', root), logo);
const bannerSpec = { width: 1280, height: 400, scale: 4.4, mx: 90, my: 50, tx: 450, nameSize: 112, tagSize: 30, tagline };
writeFileSync(new URL('assets/banner-light.svg', root), banner({ ...bannerSpec, dark: false }));
writeFileSync(new URL('assets/banner-dark.svg', root), banner({ ...bannerSpec, dark: true }));
writeFileSync(
  new URL('docs/og.svg', root),
  banner({ width: 1200, height: 630, dark: true, scale: 5.6, mx: 70, my: 120, tx: 470, nameSize: 112, tagSize: 27, tagline }),
);
console.log('wrote assets/logo.svg, assets/banner-light.svg, assets/banner-dark.svg, docs/og.svg, docs/favicon.svg');
