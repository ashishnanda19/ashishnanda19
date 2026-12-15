// The nine cards. Each builder returns a Card; render.mjs turns it into light/dark SVGs.
import crypto from 'node:crypto';
import { Card, rng, wrap, trunc, fmtNum, iconSvg, mix, n, CW } from './core.mjs';
import { layoutWord } from './pixelfont.mjs';

const accent = (t) => t.ramp[3];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmtDate = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${MONTHS[m - 1]} ${d}, ${y}`; };
const title = (c, str) => c.add(c.text(36, 62, str, { size: 26, weight: 700, fill: accent(c.t) }));

/* ============ 1. Header ============ */
export function header(cfg, t, face) {
  const W = 1280, H = 420;
  const c = new Card({ id: 'header', w: W, h: H, theme: t, T: 12, sweepAt: 4.4,
    alt: `${cfg.name}: ${cfg.role}, ${cfg.location}. Profile photo drawn as a grid of squares next to the name in pixel letters.` });

  // photo as 40x40 rounded squares in 7 shades (flipped between light and dark so it still reads as a face)
  const P = 9, S = 7.4, FX = 30, FY = 30;
  for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) {
    const b = face[y * 40 + x];
    const fill = b < 0 ? t.ramp[0] : t.shades[t.name === 'dark' ? Math.round(b * 6) : 6 - Math.round(b * 6)];
    c.add(c.rect(FX + x * P, FY + y * P, S, S, fill, { rx: 1.8, cls: c.a('pop', 0.1 + (x + y) * 0.014) }));
  }

  // name on a contribution-style grid
  const COLS = 47, ROWS = 12, PITCH = 17, SQ = 14, GX = 440, GY = 34;
  const word = layoutWord(cfg.name.slice(0, 8));
  const offC = Math.floor((COLS - word.width) / 2), offR = Math.floor((ROWS - 7) / 2);
  const r = rng(cfg.username + ':header');
  const sweep = t.name === 'dark' ? mix(t.ramp[4], '#FFFFFF', 0.75) : t.ramp[2];
  for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
    const u = r();
    const lvl = u < 0.55 ? 0 : u < 0.8 ? 1 : 2; // keep the background quiet so the name stands out
    c.add(c.rect(GX + col * PITCH, GY + row * PITCH, SQ, SQ, t.ramp[lvl], { rx: 3, cls: c.a('pop', 0.4 + (col + row) * 0.02) }));
  }
  for (const [cx, cy] of word.cells) {
    const col = cx + offC, row = cy + offR;
    const x = GX + col * PITCH, y = GY + row * PITCH;
    c.add(c.rect(x, y, SQ, SQ, t.ramp[4], { rx: 3, cls: c.a('lit', 1.8 + col * 0.04) }));
    c.add(c.rect(x, y, SQ, SQ, sweep, { rx: 3, cls: c.a('sweep', col * 0.045), extra: 'opacity="0"' }));
  }

  // role + location
  const maxChars = Math.floor(800 / (26 * CW));
  const lines = wrap(cfg.role, maxChars, 3);
  let y = GY + ROWS * PITCH + 56;
  lines.forEach((l, i) => c.add(c.text(GX, y + i * 36, l, { size: 26, weight: 700, cls: c.a('fade', 3.2 + i * 0.15) })));
  y += (lines.length - 1) * 36 + 44;
  c.add(c.rect(GX, y - 14, 14, 14, accent(t), { rx: 3, cls: c.a('pop', 3.5) }));
  c.add(c.text(GX + 26, y, cfg.location, { size: 21, fill: t.muted, cls: c.a('fade', 3.6) }));
  return c;
}

/* ============ 1b. Intro ============ */
export function intro(cfg, t) {
  const i = cfg.intro, doing = i.doing.slice(0, 5);
  const h = 286 + doing.length * 38;
  const c = new Card({ id: 'intro', w: 1280, h, theme: t, T: 11,
    alt: `${i.greeting} ${i.headline}. ${i.tagline} What I do: ${doing.join(' ')}` });
  c.add(c.text(40, 84, i.greeting, { size: 44, weight: 700, fill: accent(t), cls: c.a('fade', 0.2) }));
  c.add(c.text(40, 132, i.headline, { size: 24, weight: 700, cls: c.a('fade', 0.5) }));
  wrap(i.tagline, 100, 2).forEach((l, k) => c.add(c.text(40, 168 + k * 28, l, { size: 20, fill: t.muted, cls: c.a('fade', 0.7 + k * 0.1) })));
  c.add(c.text(40, 236, '> What I do ?', { size: 24, weight: 700, fill: accent(t), cls: c.a('fade', 1.0) }));
  doing.forEach((d, k) => {
    const y = 280 + k * 38, dl = 1.3 + k * 0.25;
    c.add(c.rect(40, y - 14, 14, 14, t.ramp[k % 3 + 2], { rx: 3, cls: c.a('pop', dl) }));
    c.add(c.text(70, y, trunc(d, 90), { size: 21, cls: c.a('fade', dl) }));
  });
  const r = rng(cfg.username + ':intro');
  for (let a = 0; a < 4; a++) for (let b = 0; b < 12; b++) {
    const u = r(), lvl = u < 0.3 ? 0 : u < 0.55 ? 1 : u < 0.78 ? 2 : u < 0.92 ? 3 : 4;
    c.add(c.rect(1280 - 40 - 12 * 24 + b * 24, 28 + a * 24, 20, 20, t.ramp[lvl], { rx: 4, cls: c.a('pop', 0.3 + (a + b) * 0.07) }));
  }
  return c;
}

/* ============ 2. About (git log --graph) ============ */
export function about(cfg, t) {
  const items = cfg.about.slice(0, 6);
  const y0 = 140, rowH = 62, h = y0 + (items.length - 1) * rowH + 66;
  const c = new Card({ id: 'about', w: 1280, h, theme: t, T: 12, growPct: Math.max(1, ((items.length - 1) * 0.7 / 12) * 100),
    alt: 'About me as a git log graph, newest first: ' + items.map((i) => `${i.message} (${i.date})`).join('; ') });
  const sz = 22, cw = sz * CW, X = 64;
  c.add(c.text(40, 72, '$', { size: sz, weight: 700, fill: accent(t), cls: c.a('fade', 0.2) }));
  c.add(c.text(40 + cw * 2, 72, 'git log --graph --oneline --decorate', { size: sz, fill: t.muted, cls: c.a('fade', 0.3) }));
  if (items.length > 1) c.add(c.rect(X - 1, y0, 2, (items.length - 1) * rowH, t.ramp[2], { cls: c.a('grow', 0.9) }));
  const dateMax = Math.max(...items.map((i) => i.date.length));
  items.forEach((it, i) => {
    const cy = y0 + i * rowH, d = 0.9 + i * 0.7;
    const hash = crypto.createHash('sha1').update(it.message).digest('hex').slice(0, 7);
    const head = i === 0;
    c.add(`<circle cx="${X}" cy="${cy}" r="9" fill="${head ? accent(t) : t.card}" stroke="${accent(t)}" stroke-width="3" class="${c.a('pop', d)}"/>`);
    let x = 100;
    const parts = [c.text(x, cy + 7, hash, { size: sz, fill: accent(t) })];
    x += (7 + 1) * cw;
    if (head) { parts.push(c.text(x, cy + 7, '(HEAD -> main)', { size: sz, weight: 700, fill: t.ramp[4] })); x += (14 + 1) * cw; }
    const max = Math.floor((1240 - dateMax * cw - 40 - x) / cw);
    parts.push(c.text(x, cy + 7, trunc(it.message, max), { size: sz }));
    parts.push(c.text(1240, cy + 7, it.date, { size: sz, fill: t.muted, anchor: 'end' }));
    c.add(`<g class="${c.a('fade', d + 0.1)}">${parts.join('')}</g>`);
  });
  return c;
}

/* ============ 3. Stack ============ */
export function stack(cfg, t) {
  const items = cfg.stack.slice(0, 32);
  const rows = Math.ceil(items.length / 8), TW = 139, G = 12, X0 = 40, Y0 = 92;
  const h = Y0 + rows * TW + (rows - 1) * G + 40;
  const c = new Card({ id: 'stack', w: 1280, h, theme: t, T: 13,
    alt: 'Tech stack: ' + items.map((i) => i.name).join(', ') });
  title(c, '~/stack');
  items.forEach((it, i) => {
    const x = X0 + (i % 8) * (TW + G), y = Y0 + Math.floor(i / 8) * (TW + G);
    const g = [
      c.rect(x, y, TW, TW, t.ramp[0], { rx: 14, extra: `stroke="${t.border}" stroke-width="2"` }),
      iconSvg(it.icon, x + TW / 2 - 24, y + 28, 48, t.text),
      c.text(x + TW / 2, y + 108, trunc(it.name, 12), { size: 18, weight: 700, anchor: 'middle' }),
    ];
    c.add(`<g class="${c.a('flip', 0.3 + i * 0.12)}">${g.join('')}</g>`);
  });
  return c;
}

/* ============ 4. Stats ============ */
export function stats(cfg, t, d, sample) {
  const c = new Card({ id: 'stats', w: 630, h: 410, theme: t, T: 11,
    alt: `GitHub stats: ${d.commits} commits, ${d.pullRequests} pull requests, ${d.issues} issues in the last 12 months; ${d.stars} stars and ${d.repos} repositories in total${sample ? ' (sample data)' : ''}.` });
  title(c, '~/stats');
  if (sample) c.sampleLabel();
  const vals = [['Commits', d.commits, '12 months'], ['PRs', d.pullRequests, '12 months'], ['Issues', d.issues, '12 months'], ['Stars', d.stars, 'total'], ['Repos', d.repos, 'total']];
  const max = Math.max(...vals.map((v) => v[1]), 1);
  const base = 330, slot = (630 - 72) / 5;
  c.add(c.rect(36, base + 8, 558, 2, t.border));
  vals.forEach(([label, v, sub], i) => {
    const cx = 36 + slot * (i + 0.5);
    const rows = v <= 0 ? 0 : max <= 1 ? 1 : 1 + Math.round((Math.log(v) / Math.log(max)) * 9); // log scale
    const t0 = 0.3 + i * 0.25;
    for (let j = 0; j < rows; j++) {
      const y = base - 18 - j * 22, fill = t.ramp[1 + Math.min(3, Math.floor(j / 2.5))];
      const g = [0, 1, 2].map((k) => c.rect(cx - 31 + k * 22, y, 18, 18, fill, { rx: 4 })).join('');
      c.add(`<g class="${c.a('drop', t0 + j * 0.09)}">${g}</g>`);
    }
    if (rows === 0) c.add(c.rect(cx - 9, base - 18, 18, 18, t.ramp[0], { rx: 4, cls: c.a('pop', t0) }));
    const top = base - 18 - Math.max(rows - 1, 0) * 22;
    c.add(c.text(cx, top - 12, fmtNum(v), { size: 24, weight: 700, anchor: 'middle', cls: c.a('fade', t0 + rows * 0.09 + 0.15) }));
    c.add(c.text(cx, base + 36, label, { size: 17, weight: 700, anchor: 'middle', cls: c.a('fade', t0) }));
    c.add(c.text(cx, base + 56, sub, { size: 13, fill: t.muted, anchor: 'middle', cls: c.a('fade', t0) }));
  });
  return c;
}

/* ============ 5. Languages ============ */
export function languages(cfg, t, d, sample) {
  const total = d.languages.reduce((s, l) => s + l.size, 0) || 1;
  const top = d.languages.slice(0, 5);
  const rest = total - top.reduce((s, l) => s + l.size, 0);
  const parts = top.map((l) => ({ name: l.name === 'Jupyter Notebook' ? 'Jupyter' : l.name, size: l.size }));
  if (rest > 0) parts.push({ name: 'Other', size: rest });
  // largest-remainder rounding so the 100 squares add up exactly
  parts.forEach((p) => { p.exact = (p.size / total) * 100; p.sq = Math.floor(p.exact); });
  let left = 100 - parts.reduce((s, p) => s + p.sq, 0);
  [...parts].sort((a, b) => (b.exact - b.sq) - (a.exact - a.sq)).slice(0, left).forEach((p) => p.sq++);
  const idx = [6, 4, 3, 2, 1];
  parts.forEach((p, i) => { p.color = p.name === 'Other' && i === parts.length - 1 ? mix(t.card, t.muted, 0.4) : t.shades[idx[i]]; });

  const c = new Card({ id: 'languages', w: 630, h: 410, theme: t, T: 12,
    alt: 'Top languages: ' + parts.map((p) => `${p.name} ${p.exact.toFixed(1)}%`).join(', ') + (sample ? ' (sample data)' : '') + '.' });
  title(c, '~/languages');
  if (sample) c.sampleLabel();
  const X0 = 36, Y0 = 92, SQ = 25, PITCH = 30;
  let k = 0;
  parts.forEach((p) => { for (let i = 0; i < p.sq; i++, k++) {
    c.add(c.rect(X0 + (k % 10) * PITCH, Y0 + Math.floor(k / 10) * PITCH, SQ, SQ, p.color, { rx: 5, cls: c.a('pop', 0.3 + k * 0.028) }));
  } });
  parts.forEach((p, i) => {
    const y = 128 + i * 40, dl = 0.6 + i * 0.4;
    c.add(c.rect(366, y - 15, 16, 16, p.color, { rx: 4, cls: c.a('pop', dl) }));
    c.add(c.text(392, y, trunc(p.name, 12), { size: 18, weight: 700, cls: c.a('fade', dl) }));
    c.add(c.text(594, y, p.exact.toFixed(1) + '%', { size: 18, fill: t.muted, anchor: 'end', cls: c.a('fade', dl) }));
  });
  c.add(c.text(366, 372, '1 square = 1%', { size: 14, fill: t.muted, cls: c.a('fade', 3.2) }));
  return c;
}

/* ============ 6. Streak ============ */
export function computeStreaks(days) {
  let best = { len: 0, s: 0, e: -1 }, run = 0;
  days.forEach((dd, i) => {
    run = dd.count > 0 ? run + 1 : 0;
    if (run > 0 && run >= best.len) best = { len: run, s: i - run + 1, e: i };
  });
  let e = days.length - 1;
  if (e >= 0 && days[e].count === 0) e--; // today may not have happened yet
  let s = e;
  while (s >= 0 && days[s].count > 0) s--;
  const cur = e >= 0 && days[e].count > 0 ? { len: e - s, s: s + 1, e } : { len: 0, s: 0, e: -1 };
  return { best, cur };
}

export function streak(cfg, t, d, sample) {
  const days = d.calendar, { best, cur } = computeStreaks(days);
  const total = d.totalContributions ?? days.reduce((s, x) => s + x.count, 0);
  const range = (a, b) => (b < a ? 'no active streak' : `${fmtDate(days[a].date)} – ${fmtDate(days[b].date)}`);
  const c = new Card({ id: 'streak', w: 1280, h: 350, theme: t, T: 14,
    alt: `Contribution graph for the last year. ${total} contributions, current streak ${cur.len} days, longest streak ${best.len} days${sample ? ' (sample data)' : ''}.` });
  title(c, '~/streak');
  if (sample) c.add(c.text(900, 62, 'Sample data', { size: 15, fill: t.muted, anchor: 'end' }));

  const dow0 = new Date(days[0].date + 'T00:00:00Z').getUTCDay();
  const cols = Math.ceil((days.length + dow0) / 7);
  const pitch = Math.min(16, Math.floor(860 / cols)), cell = pitch - 3, X0 = 40, Y0 = 129;
  const max = Math.max(...days.map((x) => x.count), 1);
  const pos = (i) => { const col = Math.floor((i + dow0) / 7), row = (i + dow0) % 7; return [X0 + col * pitch, Y0 + row * pitch, col]; };
  let lastLabel = -9, lastMonth = -1;
  days.forEach((dd, i) => {
    const [x, y, col] = pos(i);
    const lvl = dd.count === 0 ? 0 : Math.min(4, Math.ceil((dd.count / max) * 4));
    c.add(c.rect(x, y, cell, cell, t.ramp[lvl], { rx: 3, cls: c.a('pop', 0.2 + col * 0.025) }));
    const m = Number(dd.date.slice(5, 7)) - 1;
    if (m !== lastMonth && (i === 0 || Number(dd.date.slice(8)) <= 7) && col - lastLabel >= 3) {
      c.add(c.text(x, Y0 - 12, MONTHS[m], { size: 14, fill: t.muted, cls: c.a('fade', 0.4) }));
      lastLabel = col; lastMonth = m;
    }
  });
  // longest streak lights up one day at a time
  const step = Math.min(0.08, 3 / Math.max(best.len, 1));
  for (let i = best.s; i <= best.e; i++) {
    const [x, y] = pos(i);
    c.add(c.rect(x + 0.75, y + 0.75, cell - 1.5, cell - 1.5, t.ramp[4], { rx: 2.5, cls: c.a('lit', 2.2 + (i - best.s) * step), extra: `stroke="${t.text}" stroke-width="1.5"` }));
  }
  // legend
  const ly = Y0 + 7 * pitch + 24;
  c.add(c.text(X0, ly + 11, 'Less', { size: 14, fill: t.muted }));
  for (let i = 0; i < 5; i++) c.add(c.rect(X0 + 44 + i * 18, ly, 14, 14, t.ramp[i], { rx: 3 }));
  c.add(c.text(X0 + 44 + 5 * 18 + 6, ly + 11, 'More', { size: 14, fill: t.muted }));

  const SX = 940, blocks = [
    ['Total contributions', String(total), `${fmtDate(days[0].date)} – ${fmtDate(days[days.length - 1].date)}`],
    ['Current streak', `${cur.len} days`, range(cur.s, cur.e)],
    ['Longest streak', `${best.len} days`, range(best.s, best.e)],
  ];
  blocks.forEach(([label, num, dates], i) => {
    const y = 56 + i * 96, dl = 0.5 + i * 0.4;
    c.add(c.text(SX, y + 24, label, { size: 17, fill: t.muted, cls: c.a('fade', dl) }));
    c.add(c.text(SX, y + 62, num, { size: 38, weight: 700, fill: accent(t), cls: c.a('fade', dl + 0.1) }));
    c.add(c.text(SX, y + 84, dates, { size: 14, fill: t.muted, cls: c.a('fade', dl + 0.2) }));
  });
  return c;
}

/* ============ 7. Projects ============ */
export function projectsHeading(cfg, t) {
  const c = new Card({ id: 'projects-heading', w: 1280, h: 130, theme: t, T: 10,
    alt: 'Projects: a few things I have built. Click a card to open the repository.' });
  c.add(c.text(40, 70, 'Projects', { size: 40, weight: 700, fill: accent(t), cls: c.a('fade', 0.2) }));
  c.add(c.text(40, 104, 'A few things I have built. Click a card to open the repo.', { size: 19, fill: t.muted, cls: c.a('fade', 0.5) }));
  const r = rng(cfg.username + ':projects');
  for (let i = 0; i < 4; i++) for (let j = 0; j < 12; j++) {
    const u = r(), lvl = u < 0.3 ? 0 : u < 0.55 ? 1 : u < 0.78 ? 2 : u < 0.92 ? 3 : 4;
    c.add(c.rect(1280 - 40 - 12 * 24 + j * 24, 24 + i * 24, 20, 20, t.ramp[lvl], { rx: 4, cls: c.a('pop', 0.3 + (i + j) * 0.07) }));
  }
  return c;
}

const LANG_COLORS = { JavaScript: '#F1E05A', TypeScript: '#3178C6', HTML: '#E34C26', CSS: '#563D7C', Python: '#3572A5', Java: '#B07219', Go: '#00ADD8', Rust: '#DEA584', 'C++': '#F34B7D', C: '#555555', Ruby: '#701516', PHP: '#4F5D95', Swift: '#F05138', Kotlin: '#A97BFF', Shell: '#89E051', Vue: '#41B883', Svelte: '#FF3E00', Dart: '#00B4AB' };

export function project(cfg, t, p, i) {
  const W = 630, H = 250;
  const c = new Card({ id: `project-${i + 1}`, w: W, h: H, theme: t, T: 10,
    alt: `${p.name}: ${p.description} Language: ${p.language}. Tags: ${p.tags.join(', ')}.` });
  const d0 = 0.2 + i * 0.1;
  c.add(c.text(36, 66, trunc(p.title || p.name, 24), { size: 26, weight: 700, fill: accent(t), cls: c.a('fade', d0) }));
  const r = rng(cfg.username + ':' + p.name);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 6; x++) {
    const u = r(), lvl = u < 0.35 ? 0 : u < 0.6 ? 1 : u < 0.8 ? 2 : u < 0.93 ? 3 : 4;
    c.add(c.rect(W - 36 - 6 * 15 + x * 15, 38 + y * 15, 11, 11, t.ramp[lvl], { rx: 3, cls: c.a('pop', d0 + (x + y) * 0.08) }));
  }
  wrap(p.description, Math.floor((W - 72) / (19 * CW)), 3).forEach((l, k) =>
    c.add(c.text(36, 112 + k * 28, l, { size: 19, cls: c.a('fade', d0 + 0.3 + k * 0.15) })));
  const by = 214, dl = d0 + 1.0;
  const lc = LANG_COLORS[p.language] || accent(t);
  c.add(c.rect(36, by - 12, 14, 14, lc, { rx: 4, cls: c.a('pop', dl) }));
  c.add(c.text(58, by, p.language, { size: 17, fill: t.muted, cls: c.a('fade', dl) }));
  let x = 58 + p.language.length * 17 * CW + 24;
  p.tags.slice(0, 3).forEach((tag, k) => {
    const w = tag.length * 15 * CW + 22;
    if (x + w > W - 30) return;
    c.add(`<g class="${c.a('pop', dl + 0.2 + k * 0.15)}">${c.rect(x, by - 21, w, 30, t.ramp[0], { rx: 8, extra: `stroke="${t.border}" stroke-width="1.5"` })}${c.text(x + w / 2, by - 1, tag, { size: 15, anchor: 'middle' })}</g>`);
    x += w + 10;
  });
  return c;
}

/* ============ 8. Links ============ */
export function link(cfg, t, l, i) {
  const c = new Card({ id: `link-${i + 1}`, w: 300, h: 96, theme: t, T: 10, alt: `${l.label}: ${l.handle}` });
  const d0 = 0.2 + i * 0.12;
  c.add(`<g class="${c.a('pop', d0)}">${c.rect(22, 24, 48, 48, t.ramp[0], { rx: 12, extra: `stroke="${t.border}" stroke-width="2"` })}${iconSvg(l.icon, 33, 35, 26, t.text)}</g>`);
  c.add(c.text(86, 46, trunc(l.label, 14), { size: 22, weight: 700, cls: c.a('fade', d0 + 0.2) }));
  c.add(c.text(86, 70, trunc(l.handle || '', 19), { size: 15, fill: t.muted, cls: c.a('fade', d0 + 0.35) }));
  for (let k = 0; k < 3; k++) c.add(c.rect(266, 30 + k * 14, 10, 10, t.ramp[k + 1], { rx: 3, cls: c.a('pop', d0 + 0.5 + k * 0.15) }));
  return c;
}

/* ============ 9. Footer ============ */
export function footer(cfg, t) {
  const c = new Card({ id: 'footer', w: 1280, h: 220, theme: t, T: 11, alt: 'git push origin main: Everything up-to-date.' });
  const cmd = '$ git push origin main', size = 28, cw = size * CW;
  [...cmd].forEach((ch, i) => { if (ch !== ' ') c.add(c.text(40 + i * cw, 76, ch, { size, weight: i === 0 ? 700 : 400, fill: i === 0 ? accent(t) : t.text, cls: c.a('lit', 0.3 + i * 0.06) })); });
  const N = 40;
  for (let i = 0; i < N; i++) c.add(c.rect(40 + i * 30, 108, 24, 24, t.shades[Math.min(6, Math.floor((i / N) * 7))], { rx: 5, cls: c.a('pop', 1.8 + i * 0.04) }));
  c.add(c.text(40, 190, 'Everything up-to-date', { size: 28, weight: 700, fill: accent(t), cls: c.a('fade', 3.9) }));
  return c;
}
