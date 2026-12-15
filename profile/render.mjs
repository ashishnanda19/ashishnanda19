// Draws every card twice (light + dark) into profile/cards/ and writes README.md (+ a local preview page).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { themes, rng, esc } from './lib/core.mjs';
import * as K from './lib/cards.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(here, 'config.json'), 'utf8'));
const [LIGHT, DARK] = themes(cfg);

/* ---------- data (real if fetched, otherwise clearly-labelled sample) ---------- */
function sampleData() {
  const r = rng('sample-calendar');
  const end = Date.UTC(2026, 11, 15);
  const calendar = [];
  let active = true;
  for (let i = 364; i >= 0; i--) {
    const dt = new Date(end - i * 864e5), wd = dt.getUTCDay();
    const p = wd === 0 || wd === 6 ? 0.45 : 0.85;
    active = i <= 3 || r() < (active ? p : p * 0.5);
    calendar.push({ date: dt.toISOString().slice(0, 10), count: active ? 1 + Math.floor(r() * r() * 14) : 0 });
  }
  return {
    sample: true, login: 'sample',
    commits: 412, pullRequests: 37, issues: 12, stars: 58, repos: 24,
    totalContributions: calendar.reduce((s, d) => s + d.count, 0), calendar,
    languages: [{ name: 'TypeScript', size: 380 }, { name: 'JavaScript', size: 270 }, { name: 'CSS', size: 150 }, { name: 'HTML', size: 100 }, { name: 'Python', size: 60 }, { name: 'Shell', size: 40 }],
  };
}
const dataFile = path.join(here, 'data', 'github.json');
const real = fs.existsSync(dataFile) ? JSON.parse(fs.readFileSync(dataFile, 'utf8')) : null;
const sample = !real || !real.calendar?.length;
const data = sample ? sampleData() : real;
if (sample) console.log('No fetched data found: stats, languages and streak use sample data (labelled on the cards).');

/* ---------- photo -> 40x40 brightness grid (-1 = plain background) ---------- */
const PLACEHOLDER = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400" fill="#e6e6e6"/>
<path d="M40 400c10-90 70-120 160-120s150 30 160 120z" fill="#555"/><rect x="170" y="230" width="60" height="70" fill="#a8a8a8"/>
<ellipse cx="200" cy="170" rx="68" ry="82" fill="#c4c4c4"/><path d="M128 160c-6-80 40-110 76-110s84 28 68 112c-14-36-30-58-72-58s-62 22-72 56z" fill="#2c2c2c"/>
<ellipse cx="174" cy="176" rx="9" ry="5" fill="#333"/><ellipse cx="226" cy="176" rx="9" ry="5" fill="#333"/><path d="M178 222q22 14 44 0" stroke="#444" stroke-width="5" fill="none" stroke-linecap="round"/></svg>`;

async function faceGrid() {
  const file = cfg.photo ? path.resolve(root, cfg.photo) : '';
  const has = file && fs.existsSync(file);
  if (!has) console.log(`No photo at "${cfg.photo}": using a placeholder silhouette. Add your photo there and re-run.`);
  let img = sharp(has ? file : Buffer.from(PLACEHOLDER)).rotate().flatten({ background: '#ffffff' });
  let fit = { fit: 'cover', position: sharp.strategy.attention };
  if (cfg.photoCrop) { // {x,y,size} as fractions of the image: crop to your face
    const buf = await img.toBuffer(), m = await sharp(buf).metadata();
    const s = Math.round(cfg.photoCrop.size * Math.min(m.width, m.height));
    img = sharp(buf).extract({ left: Math.max(0, Math.round(cfg.photoCrop.x * m.width - s / 2)), top: Math.max(0, Math.round(cfg.photoCrop.y * m.height - s / 2)), width: s, height: s });
    fit = { fit: 'cover' };
  }
  const { data: px, info } = await img.resize(40, 40, fit).greyscale().raw().toBuffer({ resolveWithObject: true });
  const L = Array.from({ length: 1600 }, (_, i) => px[i * info.channels]);
  // plain background = flood fill from the border through similar brightness
  const border = [];
  for (let i = 0; i < 40; i++) border.push(L[i], L[1560 + i], L[i * 40], L[i * 40 + 39]);
  const ref = border.sort((a, b) => a - b)[border.length >> 1];
  const bg = new Uint8Array(1600), q = [];
  const seed = (i) => { if (!bg[i] && Math.abs(L[i] - ref) <= 40) { bg[i] = 1; q.push(i); } };
  for (let i = 0; i < 40; i++) { seed(i); seed(1560 + i); seed(i * 40); seed(i * 40 + 39); }
  while (q.length) {
    const i = q.pop(), x = i % 40, y = (i / 40) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, j = ny * 40 + nx;
      if (nx < 0 || ny < 0 || nx > 39 || ny > 39 || bg[j]) continue;
      if (Math.abs(L[j] - L[i]) <= 12 && Math.abs(L[j] - ref) <= 40) { bg[j] = 1; q.push(j); }
    }
  }
  const fg = L.filter((_, i) => !bg[i]).sort((a, b) => a - b);
  const lo = fg[Math.floor(fg.length * 0.02)] ?? 0, hi = fg[Math.floor(fg.length * 0.98)] ?? 255;
  return L.map((v, i) => (bg[i] ? -1 : Math.min(1, Math.max(0, (v - lo) / Math.max(1, hi - lo)))));
}

/* ---------- build ---------- */
const face = await faceGrid();
const specs = []; // {id, build(theme), width, href?}
const add = (id, build, width, href) => specs.push({ id, build, width, href });
add('header', (t) => K.header(cfg, t, face), '100%');
add('intro', (t) => K.intro(cfg, t), '100%');
add('about', (t) => K.about(cfg, t), '100%');
add('stack', (t) => K.stack(cfg, t), '100%');
add('stats', (t) => K.stats(cfg, t, data, sample), '49%');
add('languages', (t) => K.languages(cfg, t, data, sample), '49%');
add('streak', (t) => K.streak(cfg, t, data, sample), '100%');
add('projects-heading', (t) => K.projectsHeading(cfg, t), '100%');
cfg.projects.slice(0, 8).forEach((p, i) => add(`project-${i + 1}`, (t) => K.project(cfg, t, p, i), '49%', p.url));
cfg.links.slice(0, 12).forEach((l, i) => add(`link-${i + 1}`, (t) => K.link(cfg, t, l, i), '23%', l.url));
add('footer', (t) => K.footer(cfg, t), '100%');

const outDir = path.join(here, 'cards');
fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });
for (const s of specs) {
  const [l, d] = [LIGHT, DARK].map((t) => s.build(t));
  s.alt = l.alt;
  for (const [t, card] of [[LIGHT, l], [DARK, d]]) {
    const svg = await card.toSvg();
    fs.writeFileSync(path.join(outDir, `${s.id}-${t.name}.svg`), svg);
  }
}
console.log(`Rendered ${specs.length * 2} SVGs into profile/cards/`);

/* ---------- README + preview ---------- */
function layout(mode, prefix) {
  const img = (s, theme) => `<img src="${prefix}profile/cards/${s.id}-${theme}.svg" alt="${esc(s.alt)}" width="${s.width}">`;
  const pic = (s) => mode === 'picture'
    ? `<picture><source media="(prefers-color-scheme: dark)" srcset="${prefix}profile/cards/${s.id}-dark.svg">${img(s, 'light')}</picture>`
    : img(s, mode);
  return specs.map((s) => (s.href ? `<a href="${esc(s.href)}">${pic(s)}</a>` : pic(s))).join('\n');
}
fs.writeFileSync(path.join(root, 'README.md'), `<div align="center">\n${layout('picture', '')}\n</div>\n`);
console.log('Wrote README.md');

if (!process.env.CI) {
  const pv = path.join(root, 'preview');
  fs.mkdirSync(pv, { recursive: true });
  const panel = (mode, bg, fg) => `<section style="background:${bg};color:${fg}"><h2>${mode} mode</h2><div class="md"><div align="center">\n${layout(mode, '../')}\n</div></div></section>`;
  fs.writeFileSync(path.join(pv, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Profile README preview</title>
<style>body{margin:0;font:14px -apple-system,system-ui,sans-serif}section{padding:24px 0}h2{margin:0 0 16px;text-align:center;font-size:14px;opacity:.6;text-transform:uppercase;letter-spacing:.08em}
.md{width:888px;max-width:100%;margin:0 auto;text-align:center}.md img{vertical-align:middle;max-width:100%}.md a{text-decoration:none}</style>
${panel('light', '#ffffff', '#1f2328')}${panel('dark', '#0d1117', '#e6edf3')}`);
  console.log('Wrote preview/index.html');
}
