// Shared helpers: theme, card builder (CSS-keyframe animation + embedded font), icons, text utils.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';
import * as simpleIcons from 'simple-icons';

const require = createRequire(import.meta.url);

/* ---------- small utils ---------- */
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const n = (v) => Math.round(v * 100) / 100;
export const CW = 0.6; // JetBrains Mono advance = 0.6em
export const trunc = (s, max) => (s.length > max ? s.slice(0, Math.max(0, max - 1)) + '…' : s);

export function wrap(str, max, maxLines = 99) {
  const words = String(str).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if ((cur + ' ' + w).length <= max) cur += ' ' + w;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = trunc(kept[maxLines - 1] + ' …', max);
    return kept.map((l) => trunc(l, max));
  }
  return lines.map((l) => trunc(l, max));
}

export function fmtNum(v) {
  if (v < 1000) return String(v);
  if (v < 10000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  if (v < 1e6) return Math.round(v / 1000) + 'k';
  return (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
}

/** Deterministic PRNG so re-rendering never changes the output. */
export function rng(seed) {
  let a = parseInt(crypto.createHash('md5').update(String(seed)).digest('hex').slice(0, 8), 16) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- colour ---------- */
const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgb2hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mix = (a, b, t) => { const x = hex2rgb(a), y = hex2rgb(b); return rgb2hex(x.map((v, i) => v + (y[i] - v) * t)); };

/** 7 shades of the accent, interpolated from the 4 non-empty steps of the ramp. */
export function shades7(ramp) {
  const stops = ramp.slice(1);
  return Array.from({ length: 7 }, (_, i) => {
    const t = (i / 6) * (stops.length - 1);
    const a = Math.floor(t), b = Math.min(a + 1, stops.length - 1);
    return mix(stops[a], stops[b], t - a);
  });
}

export function themes(cfg) {
  return ['light', 'dark'].map((name) => {
    const t = { name, ...cfg.colors[name] };
    t.shades = shades7(t.ramp);
    return t;
  });
}

/* ---------- icons ---------- */
const bySlug = new Map(Object.values(simpleIcons).filter((i) => i && i.slug && i.path).map((i) => [i.slug, i]));
const LINE = {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 7.5l8.5 6 8.5-6"/>',
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10.5V16M8 7.6v.1M12 16v-5.5M12 12.8c0-1.5 1.1-2.4 2.4-2.4S17 11.3 17 12.8V16"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  database: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  cloud: '<path d="M7 18a4 4 0 01-.5-8 5.5 5.5 0 0110.6-1A4.5 4.5 0 0117 18z"/>',
  code: '<path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
};
export const hasBrandIcon = (slug) => bySlug.has(slug);
export function iconSvg(slug, x, y, size, color) {
  const i = bySlug.get(slug);
  if (i) return `<path transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})" fill="${color}" d="${i.path}"/>`;
  const line = LINE[slug] || LINE.code;
  if (!LINE[slug]) console.warn(`  ! no simple-icons logo for "${slug}", using a line icon`);
  return `<g transform="translate(${n(x)} ${n(y)}) scale(${n(size / 24)})" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${line}</g>`;
}

/* ---------- font ---------- */
const fontDir = path.join(path.dirname(require.resolve('@fontsource/jetbrains-mono/package.json')), 'files');
const fontCache = new Map();
async function fontFace(weight, chars) {
  const key = weight + ':' + chars;
  if (!fontCache.has(key)) {
    const src = fs.readFileSync(path.join(fontDir, `jetbrains-mono-latin-${weight}-normal.woff`));
    const sub = await subsetFont(src, chars, { targetFormat: 'woff2' });
    fontCache.set(key, `@font-face{font-family:'JB';font-weight:${weight};src:url(data:font/woff2;base64,${Buffer.from(sub).toString('base64')}) format('woff2')}`);
  }
  return fontCache.get(key);
}

/* ---------- animation kinds (all loop on one period T; build -> hold -> clear) ---------- */
const OUT = '84%'; // hold until here, clear by 90%
const EASE_IN = 'animation-timing-function:ease-in';
const KINDS = {
  pop: () => `0%{opacity:0;transform:scale(0);animation-timing-function:cubic-bezier(.34,1.56,.64,1)}4%{opacity:1;transform:scale(1)}${OUT}{opacity:1;transform:scale(1);${EASE_IN}}90%,100%{opacity:0;transform:scale(0)}`,
  fade: () => `0%{opacity:0;transform:translateY(8px);animation-timing-function:ease-out}5%{opacity:1;transform:translateY(0)}${OUT}{opacity:1;transform:translateY(0);${EASE_IN}}90%,100%{opacity:0;transform:translateY(-6px)}`,
  drop: () => `0%{opacity:0;transform:translateY(-70px);animation-timing-function:cubic-bezier(.3,.9,.4,1)}5%{opacity:1;transform:translateY(0)}${OUT}{opacity:1;transform:translateY(0);${EASE_IN}}90%,100%{opacity:0;transform:translateY(0)}`,
  flip: () => `0%{opacity:0;transform:scaleX(0);animation-timing-function:cubic-bezier(.3,1.3,.5,1)}5%{opacity:1;transform:scaleX(1)}${OUT}{opacity:1;transform:scaleX(1);${EASE_IN}}90%,100%{opacity:0;transform:scaleX(0)}`,
  lit: () => `0%{opacity:0}3%{opacity:1}${OUT}{opacity:1}90%,100%{opacity:0}`,
  grow: (c) => `0%{opacity:1;transform:scaleY(0);animation-timing-function:linear}${n(c.growPct)}%{opacity:1;transform:scaleY(1)}${OUT}{opacity:1;transform:scaleY(1)}90%,100%{opacity:0;transform:scaleY(1)}`,
  sweep: (c) => { const s = (c.sweepAt / c.T) * 100; return `0%,${n(s)}%{opacity:0}${n(s + 1.4)}%{opacity:.85}${n(s + 5.5)}%{opacity:0}100%{opacity:0}`; },
};

export class Card {
  constructor({ id, w, h, theme, T = 12, alt, growPct = 25, sweepAt = 4 }) {
    Object.assign(this, { id, w, h, t: theme, T, alt, growPct, sweepAt });
    this.body = [];
    this.chars = new Set();
    this.weights = new Set();
    this.delays = new Set();
    this.kinds = new Set();
  }
  add(...s) { this.body.push(...s); return this; }
  /** class attribute value for an animated element: kind + delay seconds */
  a(kind, sec = 0) {
    this.kinds.add(kind);
    const ms = Math.round(sec * 100);
    this.delays.add(ms);
    return `${kind} d${ms}`;
  }
  text(x, y, str, { size = 20, weight = 400, fill = this.t.text, anchor = 'start', cls = '' } = {}) {
    str = String(str);
    for (const ch of str) this.chars.add(ch);
    this.weights.add(weight);
    return `<text x="${n(x)}" y="${n(y)}" font-size="${size}"${weight !== 400 ? ` font-weight="${weight}"` : ''} fill="${fill}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}${cls ? ` class="${cls}"` : ''}>${esc(str)}</text>`;
  }
  rect(x, y, w, h, fill, { rx = 0, cls = '', extra = '' } = {}) {
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${rx ? ` rx="${rx}"` : ''} fill="${fill}"${cls ? ` class="${cls}"` : ''}${extra ? ' ' + extra : ''}/>`;
  }
  /** small "Sample data" label, top right */
  sampleLabel() {
    this.add(this.text(this.w - 36, 62, 'Sample data', { size: 15, fill: this.t.muted, anchor: 'end' }));
  }
  async toSvg() {
    const chars = [...this.chars].join('') || ' ';
    const faces = await Promise.all([...this.weights].sort().map((wt) => fontFace(wt, chars)));
    const kindCss = [...this.kinds]
      .map((k) => `.${k}{animation-name:${k}}@keyframes ${k}{${KINDS[k](this)}}`)
      .join('');
    const delayCss = [...this.delays].sort((a, b) => a - b).map((d) => `.d${d}{animation-delay:${d / 100}s}`).join('');
    const css =
      `text{font-family:'JB',ui-monospace,Menlo,Consolas,monospace}` + faces.join('') +
      `.pop,.fade,.drop,.flip,.grow,.lit,.sweep{transform-box:fill-box;transform-origin:center}.grow{transform-origin:50% 0}` +
      `@media (prefers-reduced-motion:no-preference){` +
      `.pop,.fade,.drop,.flip,.grow,.lit,.sweep{animation-duration:${this.T}s;animation-iteration-count:infinite;animation-fill-mode:both}` +
      kindCss + delayCss + `}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${this.w}" height="${this.h}" viewBox="0 0 ${this.w} ${this.h}" role="img" aria-label="${esc(this.alt)}">` +
      `<title>${esc(this.alt)}</title><style>${css}</style>` +
      `<rect x="1" y="1" width="${this.w - 2}" height="${this.h - 2}" rx="18" fill="${this.t.card}" stroke="${this.t.border}" stroke-width="2"/>` +
      this.body.join('') + `</svg>\n`;
  }
}
