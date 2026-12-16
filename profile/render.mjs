// Dessine chaque carte (claire et sombre) dans profile/cards/ et écrit README.md
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import * as icons from 'simple-icons';
import subsetFont from 'subset-font';

const at = (p) => new URL(p, import.meta.url);
const cfg = JSON.parse(await readFile(at('./config.json')));
const real = existsSync(at('./data/github.json'));
const data = real ? JSON.parse(await readFile(at('./data/github.json'))) : sampleData();
const fontFile = (w) => readFile(at(`../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-${w}-normal.woff2`));
const fonts = { 400: await fontFile(400), 700: await fontFile(700) };

// ---------- outils ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r1 = (n) => Math.round(n * 100) / 100;
function rng(seed) { let a = seed; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; }; }
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a, b, t) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, '0')).join('');
const ramp7 = (p) => Array.from({ length: 7 }, (_, i) => { const x = 1 + (i / 6) * 3, k = Math.min(3, Math.floor(x)); return mix(p.squares[k], p.squares[k + 1], x - k); });
const sq = (x, y, s, fill, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(s)}" height="${r1(s)}" rx="${r1(s * 0.2)}" fill="${fill}"${extra}/>`;
const delay = (d) => ` style="animation-delay:${r1(d)}s"`;
const fmt = (n) => new Intl.NumberFormat('fr-FR').format(n).replace(/\s/g, ' ');
const dateFr = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const wrap = (s, n) => s.split(' ').reduce((l, w) => { if ((l.at(-1) + ' ' + w).trim().length > n) l.push(w); else l[l.length - 1] = (l.at(-1) + ' ' + w).trim(); return l; }, ['']);

function sampleData() {
  const rand = rng(7), days = [], end = Date.now();
  for (let i = 364; i >= 0; i--) { const level = rand() < 0.5 ? 0 : Math.ceil(rand() * 4); days.push({ date: new Date(end - i * 864e5).toISOString().slice(0, 10), count: level * 2, level }); }
  return { commits: 120, prs: 8, issues: 5, stars: 12, repos: 9, languages: { JavaScript: 60, CSS: 25, HTML: 15 }, days };
}

// Une carte : fond, police réduite aux lettres utilisées, boucle d'animation.
class Card {
  constructor(p, w, h, loop = 12) { Object.assign(this, { p, w, h, loop, body: '', css: '', defs: '', chars: { 400: '', 700: '' } }); }
  add(s) { this.body += s; return this; }
  text(x, y, s, { size = 20, weight = 400, fill = this.p.text, anchor = 'start', cls = '', d } = {}) {
    this.chars[weight] += s;
    return `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}" font-weight="${weight}" fill="${fill}"${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}${cls ? ` class="${cls}"` : ''}${d === undefined ? '' : delay(d)}>${esc(s)}</text>`;
  }
  title(s) { return this.add(sq(36, 34, 14, this.p.squares[3]) + this.text(62, 48, s, { size: 20, weight: 700 })); }
  sample() { return real ? this : this.add(this.text(this.w - 32, 46, 'Données d\'exemple', { size: 15, fill: this.p.muted, anchor: 'end' })); }
  async svg(label) {
    let face = '';
    for (const w of [400, 700]) if (this.chars[w]) {
      const b = await subsetFont(fonts[w], [...new Set(this.chars[w])].join(''), { targetFormat: 'woff2' });
      face += `@font-face{font-family:JB;font-weight:${w};src:url(data:font/woff2;base64,${b.toString('base64')}) format("woff2")}`;
    }
    const T = `${this.loop}s`;
    const css = `${face}text{font-family:JB,ui-monospace,monospace}
.pop,.drop,.flip,.sq{transform-box:fill-box;transform-origin:center}
.fade{animation:fade ${T} ease-out infinite both}.pop{animation:pop ${T} ease-out infinite both}.drop{animation:drop ${T} cubic-bezier(.3,.9,.4,1) infinite both}.flip{animation:flip ${T} ease-out infinite both}
@keyframes fade{0%,94%,100%{opacity:0}4%,89%{opacity:1}}
@keyframes pop{0%,94%,100%{opacity:0;transform:scale(0)}3%{opacity:1;transform:scale(1.18)}5%,90%{opacity:1;transform:none}}
@keyframes drop{0%,94%,100%{opacity:0;transform:translateY(-90px)}5%{opacity:1;transform:none}89%{opacity:1;transform:none}}
@keyframes flip{0%,94%,100%{opacity:0;transform:scaleX(0)}5%,90%{opacity:1;transform:none}}
${this.css}@media(prefers-reduced-motion:reduce){*{animation:none!important}}`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${this.w} ${this.h}" width="${this.w}" height="${this.h}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title><style>${css}</style><defs>${this.defs}</defs><rect x="1" y="1" width="${this.w - 2}" height="${this.h - 2}" rx="18" fill="${this.p.card}" stroke="${this.p.border}" stroke-width="2"/>${this.body}</svg>`;
  }
}

// ---------- icônes ----------
const LINE = {
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M7.5 10.5v6M7.5 7.2v.1M11.5 16.5v-6M11.5 13c0-3.2 5-3.4 5 0v3.5"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.500 6 8.500-6"/>',
  code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5"/>',
};
const icon = (name, x, y, s, color) => {
  const t = `transform="translate(${r1(x)} ${r1(y)}) scale(${r1(s / 24)})"`;
  return icons[name] ? `<path ${t} fill="${color}" d="${icons[name].path}"/>`
    : `<g ${t} fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${LINE[name] ?? LINE.code}</g>`;
};

// ---------- portrait 40x40 : null = fond vide, sinon luminance 0..1 ----------
const GRID = at('./portrait.json');
async function portrait() {
  const N = 40, a = cfg.avatar, file = at('./' + a.file);
  if (!existsSync(file)) {
    // la photo reste en local : seul portrait.json (la grille de carrés) est publié
    if (existsSync(GRID)) return JSON.parse(await readFile(GRID));
    const rand = rng(11);
    return Array.from({ length: N * N }, (_, i) => {
      const x = i % N, y = Math.floor(i / N);
      return a.fallback[Math.floor(y / 8)][Math.floor(x / 8)] === '1' ? Math.min(1, 0.4 + (x + y) / 190 + rand() * 0.3) : null;
    });
  }
  let img = sharp(await readFile(file)).rotate();
  if (a.crop) img = img.extract(a.crop); // { left, top, width, height } en pixels
  // détourage en haute résolution (K pixels par carré), pour éviter un halo de fond autour des cheveux
  const K = 12, M = N * K;
  const { data: px, info } = await img.resize(M, M, { fit: 'cover', position: 'attention' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const bg = [0, 1, 2].map((c) => Array.from({ length: M }, (_, x) => px[x * ch + c]).sort((m, n) => m - n)[Math.floor(M * 0.75)]);
  const dist = (i) => Math.hypot(px[i * ch] - bg[0], px[i * ch + 1] - bg[1], px[i * ch + 2] - bg[2]);
  const empty = new Uint8Array(M * M), todo = [];
  for (let k = 0; k < M; k++) todo.push(k, k * M, k * M + M - 1);
  while (todo.length) {
    const i = todo.pop();
    if (i < 0 || i >= M * M || empty[i] || dist(i) > 60) continue;
    empty[i] = 1;
    if (i % M) todo.push(i - 1);
    if (i % M < M - 1) todo.push(i + 1);
    todo.push(i - M, i + M);
  }
  const cells = Array.from({ length: N * N }, (_, n) => {
    const l = [];
    for (let y = 0; y < K; y++) for (let x = 0; x < K; x++) {
      const i = (Math.floor(n / N) * K + y) * M + (n % N) * K + x;
      if (!empty[i]) l.push(0.299 * px[i * ch] + 0.587 * px[i * ch + 1] + 0.114 * px[i * ch + 2]);
    }
    if (l.length < K * K * 0.45) return null;
    l.sort((m, o) => m - o);
    // on appuie un peu les traits sombres pour garder les yeux et la bouche
    return 0.6 * l[l.length >> 1] + 0.4 * l[Math.floor(l.length * 0.2)];
  });
  const kept = cells.filter((v) => v !== null).sort((m, n) => m - n);
  const lo = kept[Math.floor(kept.length * 0.03)] ?? 0, hi = kept[Math.floor(kept.length * 0.97)] ?? 255;
  const grid = cells.map((v) => (v === null ? null : r1(Math.max(0, Math.min(1, (v - lo) / (hi - lo || 1))))));
  await writeFile(GRID, JSON.stringify(grid));
  return grid;
}
const face = await portrait();
const isPhoto = existsSync(GRID);

const GLYPHS = { A: '01110 10001 10001 11111 10001 10001 10001', B: '11110 10001 10001 11110 10001 10001 11110', C: '01110 10001 10000 10000 10000 10001 01110', D: '11110 10001 10001 10001 10001 10001 11110', E: '11111 10000 10000 11110 10000 10000 11111', F: '11111 10000 10000 11110 10000 10000 10000', G: '01110 10001 10000 10111 10001 10001 01110', H: '10001 10001 10001 11111 10001 10001 10001', I: '11111 00100 00100 00100 00100 00100 11111', J: '00111 00010 00010 00010 00010 10010 01100', K: '10001 10010 10100 11000 10100 10010 10001', L: '10000 10000 10000 10000 10000 10000 11111', M: '10001 11011 10101 10101 10001 10001 10001', N: '10001 11001 10101 10011 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', P: '11110 10001 10001 11110 10000 10000 10000', Q: '01110 10001 10001 10001 10101 10010 01101', R: '11110 10001 10001 11110 10100 10010 10001', S: '01111 10000 10000 01110 00001 00001 11110', T: '11111 00100 00100 00100 00100 00100 00100', U: '10001 10001 10001 10001 10001 10001 01110', V: '10001 10001 10001 10001 10001 01010 00100', W: '10001 10001 10001 10101 10101 11011 10001', X: '10001 10001 01010 00100 01010 10001 10001', Y: '10001 10001 01010 00100 00100 00100 00100', Z: '11111 00001 00010 00100 01000 10000 11111', 0: '01110 10001 10011 10101 11001 10001 01110', 1: '00100 01100 00100 00100 00100 00100 01110' };

// ---------- cartes ----------
function header(p, dark) {
  const c = new Card(p, 1280, 420, 13), shades = ramp7(p), rand = rng(42);
  const diag = {};
  face.forEach((v, i) => {
    const x = i % 40, y = Math.floor(i / 40), t = isPhoto && !dark ? 1 - (v ?? 0) : v;
    (diag[Math.floor((x + y) / 2)] ??= []).push(sq(40 + x * 8.5, 40 + y * 8.5, 7.1, v === null ? p.squares[0] : shades[Math.round(t * 6)], v === null ? ' opacity=".55"' : ''));
  });
  for (const [k, list] of Object.entries(diag)) c.add(`<g class="fade"${delay(k * 0.045)}>${list.join('')}</g>`);
  const name = [...cfg.name.toUpperCase()], cols = name.length * 6 + 1, X = 430, S = Math.min(18.6, 810 / cols), Y = 62;
  let base = '', noise = '', lit = '', clip = '';
  for (let x = 0; x < cols; x++) for (let y = 0; y < 11; y++) {
    const l = Math.floor((x - 1) / 6), gx = (x - 1) % 6, gy = y - 2;
    const on = x > 0 && gx < 5 && gy >= 0 && gy < 7 && GLYPHS[name[l]]?.split(' ')[gy][gx] === '1';
    const px = X + x * S, py = Y + y * S, s = S * 0.84;
    base += sq(px, py, s, p.squares[0]);
    const n = rand();
    if (n > 0.4) noise += sq(px, py, s, p.squares[n > 0.9 ? 4 : n > 0.78 ? 3 : n > 0.6 ? 2 : 1]);
    if (on) { lit += sq(px, py, s, p.squares[rand() > 0.3 ? 3 : dark ? 4 : 4], ` class="pop"${delay(1 + x * 0.045 + rand() * 0.15)}`); clip += sq(px, py, s, '#fff'); }
  }
  c.defs = `<clipPath id="n">${clip}</clipPath><linearGradient id="g"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".75"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  c.css = `.noise{opacity:0;animation:noise 13s linear infinite}@keyframes noise{0%,8%{opacity:1}24%,96%{opacity:0}100%{opacity:1}}.sweep{animation:sweep 13s ease-in-out infinite both}@keyframes sweep{0%,32%{transform:translateX(0)}48%,100%{transform:translateX(1150px)}}`;
  c.add(`${base}<g class="noise">${noise}</g>${lit}<g clip-path="url(#n)"><rect class="sweep" x="${X - 240}" y="${Y}" width="200" height="${r1(11 * S)}" fill="url(#g)"/></g>`);
  c.add(c.text(X, 322, cfg.role, { size: 25, weight: 700, cls: 'fade', d: 1.8 }));
  c.add(`<g class="fade"${delay(2.1)}>${sq(X, 347, 13, p.squares[3])}${c.text(X + 24, 360, cfg.location, { size: 20, fill: p.muted })}</g>`);
  return c.svg(`${cfg.name}. ${cfg.role}. ${cfg.location}`);
}

function about(p) {
  const n = cfg.about.length, c = new Card(p, 1280, 100 + n * 54, 12).title('git log --graph');
  const y0 = 106, len = (n - 1) * 54;
  c.css = `.line{stroke-dasharray:${len};animation:line 12s linear infinite both}@keyframes line{0%{stroke-dashoffset:${len}}${r1((n * 0.4 / 12) * 100)}%,90%{stroke-dashoffset:0;opacity:1}94%{stroke-dashoffset:0;opacity:0}95%,100%{stroke-dashoffset:${len};opacity:0}}`;
  c.add(`<path class="line" d="M52 ${y0}v${len}" stroke="${p.squares[2]}" stroke-width="4" fill="none"/>`);
  cfg.about.forEach((a, i) => {
    const y = y0 + i * 54, d = i * 0.4, h = createHash('sha1').update(a.message).digest('hex').slice(0, 7);
    let x = 190, row = c.text(86, y + 7, h, { size: 20, fill: p.squares[3] });
    if (!i) { row += c.text(x, y + 7, '(HEAD -> main)', { size: 20, weight: 700, fill: p.squares[4] }); x += 186; }
    row += c.text(x, y + 7, a.message, { size: 20 }) + c.text(1240, y + 7, a.date, { size: 18, fill: p.muted, anchor: 'end' });
    c.add(sq(42, y - 10, 20, p.squares[i ? 3 : 4], ` class="pop"${delay(d)}`) + `<g class="fade"${delay(d + 0.1)}>${row}</g>`);
  });
  return c.svg('À propos. ' + cfg.about.map((a) => `${a.message} (${a.date})`).join('. '));
}

function stack(p) {
  const rows = Math.ceil(cfg.stack.length / 8), c = new Card(p, 1280, 92 + rows * 154, 12).title('stack');
  cfg.stack.forEach((t, i) => {
    const x = 36 + (i % 8) * 152.6, y = 76 + Math.floor(i / 8) * 154;
    c.add(`<g class="flip"${delay(i * 0.16)}><rect x="${r1(x)}" y="${y}" width="140" height="140" rx="16" fill="${p.squares[0]}"/>${icon(t.icon, x + 46, y + 30, 48, p.squares[3])}${c.text(x + 70, y + 115, t.name, { size: 17, weight: 700, anchor: 'middle' })}</g>`);
  });
  return c.svg('Stack : ' + cfg.stack.map((t) => t.name).join(', '));
}

const STATS = [['commits', data.commits], ['PR', data.prs], ['issues', data.issues], ['étoiles', data.stars], ['dépôts', data.repos]];
function stats(p) {
  const c = new Card(p, 630, 400, 12).title('stats').sample(), max = Math.max(30, ...STATS.map((s) => s[1]));
  STATS.forEach(([label, v], i) => {
    const n = v ? Math.max(1, Math.round((8 * Math.log(v + 1)) / Math.log(max + 1))) : 0, cx = 85 + i * 115;
    c.add(`<rect x="${cx - 37}" y="316" width="74" height="24" rx="5" fill="none" stroke="${p.border}" stroke-width="2"/>`);
    for (let k = 0; k < n; k++) c.add(`<rect class="drop"${delay(i * 0.25 + k * 0.13)} x="${cx - 37}" y="${316 - k * 28}" width="74" height="24" rx="5" fill="${p.squares[k === n - 1 ? 4 : k > n / 2 ? 3 : 2]}"/>`);
    c.add(c.text(cx, 304 - Math.max(0, n - 1) * 28, fmt(v), { size: 24, weight: 700, anchor: 'middle', cls: 'fade', d: i * 0.25 + n * 0.13 }) + c.text(cx, 372, label, { size: 17, fill: p.muted, anchor: 'middle' }));
  });
  return c.svg('Stats : ' + STATS.map(([l, v]) => `${v} ${l}`).join(', '));
}

function langShares() {
  const total = Object.values(data.languages).reduce((a, b) => a + b, 0);
  if (!total) return [];
  const all = Object.entries(data.languages).sort((a, b) => b[1] - a[1]);
  const main = all.filter(([, v], i) => i < 4 && v / total >= 0.01), rest = total - main.reduce((a, l) => a + l[1], 0);
  const list = (rest ? [...main, ['Autres', rest]] : main).map(([name, v]) => ({ name, pct: (v / total) * 100, n: Math.floor((v / total) * 100) }));
  let left = 100 - list.reduce((a, l) => a + l.n, 0);
  for (const l of [...list].sort((a, b) => (b.pct % 1) - (a.pct % 1))) if (left-- > 0) l.n++;
  return list;
}
const langs = langShares();
function languages(p) {
  const c = new Card(p, 630, 400, 12).title('langages').sample();
  const colors = [p.squares[3], p.squares[4], p.squares[2], p.squares[1], p.muted];
  const cells = langs.flatMap((l, i) => Array(l.n).fill(i === langs.length - 1 && l.name === 'Autres' ? p.muted : colors[i]));
  for (let i = 0; i < 100; i++) {
    const x = 40 + (i % 10) * 29, y = 80 + Math.floor(i / 10) * 29;
    c.add(sq(x, y, 25, p.squares[0]) + (cells[i] ? sq(x, y, 25, cells[i], ` class="pop"${delay(i * 0.028)}`) : ''));
  }
  langs.forEach((l, i) => {
    const y = 112 + i * 52, d = langs.slice(0, i).reduce((a, b) => a + b.n, 0) * 0.028;
    c.add(`<g class="fade"${delay(d)}>${sq(366, y - 15, 18, l.name === 'Autres' ? p.muted : colors[i])}${c.text(396, y, l.name, { size: 19, weight: 700 })}${c.text(592, y, l.pct < 1 ? '<1 %' : `${Math.round(l.pct)} %`, { size: 19, fill: p.muted, anchor: 'end' })}</g>`);
  });
  return c.svg('Langages : ' + langs.map((l) => `${l.name} ${l.pct < 1 ? 'moins de 1' : Math.round(l.pct)} %`).join(', '));
}

function streaks() {
  let run = [], best = [];
  for (const d of data.days) { run = d.count ? [...run, d] : []; if (run.length && run.length >= best.length) best = run; }
  // la journée en cours ne casse pas la série tant qu'elle n'est pas finie
  let cur = [], i = data.days.length - 1;
  if (i >= 0 && !data.days[i].count) i--;
  for (; i >= 0 && data.days[i].count; i--) cur.unshift(data.days[i]);
  return { best, cur, total: data.days.reduce((a, d) => a + d.count, 0) };
}
const S = streaks();
const span = (l) => (!l.length ? 'à relancer' : l.length === 1 ? dateFr(l[0].date) : `${dateFr(l[0].date)} - ${dateFr(l.at(-1).date)}`);
const jours = (n) => `${n} jour${n > 1 ? 's' : ''}`;
function streak(p) {
  const c = new Card(p, 1280, 290, 13).title('contributions').sample();
  const first = new Date(data.days[0].date + 'T12:00:00Z').getUTCDay(), X = 40, Y = 112, st = 17.2, col = {};
  const pos = (i) => [X + Math.floor((i + first) / 7) * st, Y + ((i + first) % 7) * st];
  const inBest = new Map(S.best.map((d, k) => [d.date, k]));
  let glow = '', month = '', lastX = -99;
  data.days.forEach((d, i) => {
    const [x, y] = pos(i);
    (col[Math.floor((i + first) / 7)] ??= []).push(sq(x, y, 14, p.squares[d.level]));
    const m = new Date(d.date + 'T12:00:00Z').toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' });
    if (d.date.endsWith('-01') && x - lastX > 50) { month += c.text(x, Y - 12, m, { size: 14, fill: p.muted }); lastX = x; }
    if (inBest.has(d.date)) glow += `<rect class="pop"${delay(2 + inBest.get(d.date) * Math.min(0.4, 3 / S.best.length))} x="${r1(x - 1.5)}" y="${r1(y - 1.5)}" width="17" height="17" rx="4" fill="${p.squares[4]}" stroke="${p.text}" stroke-width="2"/>`;
  });
  c.add(month);
  for (const [k, l] of Object.entries(col)) c.add(`<g class="fade"${delay(k * 0.032)}>${l.join('')}</g>`);
  c.add(glow);
  [[fmt(S.total), 'contributions sur un an'], [jours(S.cur.length), `en cours : ${span(S.cur)}`], [jours(S.best.length), `record : ${span(S.best)}`]].forEach(([v, l], i) => {
    const y = 88 + i * 68;
    c.add(`<g class="fade"${delay(0.8 + i * 0.4)}>${c.text(990, y, v, { size: 27, weight: 700, fill: i === 2 ? p.squares[3] : p.text })}${c.text(990, y + 23, l, { size: 15, fill: p.muted })}</g>`);
  });
  return c.svg(`${S.total} contributions sur un an, série en cours ${jours(S.cur.length)}, plus longue série ${jours(S.best.length)}`);
}

function heading(p) {
  const c = new Card(p, 1280, 82, 12).title('projets'), rand = rng(5);
  for (let i = 0; i < 46; i++) c.add(sq(424 + i * 17.8, 34, 14, p.squares[Math.floor(rand() * 5)], ` class="pop"${delay(i * 0.04)}`));
  return c.svg('Projets');
}
const project = (pr) => (p) => {
  const c = new Card(p, 630, 236, 12);
  [0, 1, 2, 3].forEach((i) => c.add(sq(36 + (i % 2) * 15, 34 + (i >> 1) * 15, 12, p.squares[[3, 2, 1, 4][i]], ` class="pop"${delay(i * 0.12)}`)));
  c.add(c.text(80, 57, pr.name, { size: 25, weight: 700 }));
  wrap(pr.description, 44).slice(0, 3).forEach((l, i) => c.add(c.text(36, 104 + i * 29, l, { size: 20, fill: p.muted, cls: 'fade', d: 0.4 + i * 0.2 })));
  c.add(sq(36, 189, 14, p.squares[3]) + c.text(60, 202, pr.language, { size: 17 }));
  let x = 594;
  [...pr.tags].reverse().forEach((t, i) => { const w = t.length * 9.6 + 24; x -= w; c.add(`<g class="fade"${delay(1 + i * 0.15)}><rect x="${r1(x)}" y="182" width="${r1(w)}" height="30" rx="8" fill="${p.squares[0]}"/>${c.text(x + w / 2, 202, t, { size: 16, anchor: 'middle' })}</g>`); x -= 8; });
  return c.svg(`${pr.name} : ${pr.description}`);
};
const link = (l) => (p) => {
  const c = new Card(p, 300, 84, 12), w = l.label.length * 13.2 + 44, x = (300 - w) / 2;
  return c.add(`<g class="fade">${icon(l.icon, x, 27, 30, p.squares[3])}${c.text(x + 44, 50, l.label, { size: 22, weight: 700 })}</g>`).svg(l.label);
};
function footer(p) {
  const c = new Card(p, 1280, 150, 11);
  c.add(c.text(40, 52, '$', { size: 21, weight: 700, fill: p.squares[3] }) + c.text(64, 52, 'git push origin main', { size: 21 }));
  for (let i = 0; i < 60; i++) c.add(sq(40 + i * 20.1, 74, 16, p.squares[0]) + sq(40 + i * 20.1, 74, 16, p.squares[i > 53 ? 4 : i > 26 ? 3 : 2], ` class="pop"${delay(0.2 + i * 0.04)}`));
  return c.add(c.text(40, 124, 'Everything up-to-date', { size: 19, fill: p.muted, cls: 'fade', d: 2.7 })).svg('git push origin main. Everything up-to-date');
}

// ---------- écriture ----------
const links = cfg.links.filter((l) => l.url);
const cards = { header, about, stack, stats, languages, streak, projects: heading, footer };
cfg.projects.forEach((pr) => { cards[`project-${pr.name}`] = project(pr); });
links.forEach((l) => { cards[`link-${l.label.toLowerCase()}`] = link(l); });
await rm(at('./cards/'), { recursive: true, force: true });
await mkdir(at('./cards/'), { recursive: true });
const alts = {}, versions = {};
for (const [name, draw] of Object.entries(cards)) for (const mode of ['light', 'dark']) {
  const svg = await draw(cfg.palette[mode], mode === 'dark');
  alts[name] = svg.match(/aria-label="([^"]*)"/)[1];
  versions[`${name}-${mode}`] = createHash('sha1').update(svg).digest('hex').slice(0, 8);
  await writeFile(at(`./cards/${name}-${mode}.svg`), svg);
}
// ?v=... change avec le dessin : le navigateur ne ressort jamais une ancienne image du cache
const src = (f) => `profile/cards/${f}.svg?v=${versions[f]}`;
const pic = (n, w) => `<picture><source media="(prefers-color-scheme: dark)" srcset="${src(`${n}-dark`)}"><img src="${src(`${n}-light`)}" width="${w}" alt="${alts[n]}"></picture>`;
const a = (url, s) => `<a href="${esc(url)}">${s}</a>`;
const pr = cfg.projects.map((x) => a(x.url ?? `https://github.com/${cfg.username}/${x.name}`, pic(`project-${x.name}`, '49%')));
const pairs = []; for (let i = 0; i < pr.length; i += 2) pairs.push(pr.slice(i, i + 2).join('\n'));
const row = (s) => `<p align="center">\n${s}\n</p>`;
await writeFile(at('../README.md'), `<!-- Généré par profile/render.mjs : modifier profile/config.json, pas ce fichier -->\n` + [
  ...['header', 'about', 'stack'].map((n) => row(pic(n, '100%'))), row(pic('stats', '49%') + '\n' + pic('languages', '49%')),
  row(pic('streak', '100%')), row(pic('projects', '100%')), ...pairs.map(row),
  links.length ? row(links.map((l) => a(l.url, pic(`link-${l.label.toLowerCase()}`, '23%'))).join('\n')) : '', row(pic('footer', '100%')),
].filter(Boolean).join('\n') + '\n');
console.log(`${Object.keys(cards).length} cartes x 2${real ? '' : ' (données d\'exemple)'}`);
