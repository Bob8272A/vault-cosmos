'use strict';
/* Cosmos: greeting dashboard, galaxy graph, grow timeline and brain morph for this vault. */
const { Plugin, ItemView, PluginSettingTab, Setting, Notice, requestUrl } = require('obsidian');

const VIEW_HOME = 'cosmos-home';
const TODO_FILE = 'To-do.md';
const VIEW_UNI = 'cosmos-universe';
const TAU = Math.PI * 2;
const DEFAULTS = { name: 'friend', openOnStartup: true, quality: 'high', exclude: '', journalFolder: 'Journal', weatherOn: true, mailOn: true, marketsOn: true, weatherPlace: 'New York', weatherLat: 40.7128, weatherLon: -74.006, weatherUnit: 'f' };
const QUALITY = { low: 4500, medium: 8500, high: 13000 };

/* ------------------------------------------------------------------ utils */
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rngFrom(seed) {
  let a = seed >>> 0;
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function gauss(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * r()); }
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function hsl2rgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255)];
}
const pad2 = n => String(n).padStart(2, '0');
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ymd = d => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const monthYear = ms => { const d = new Date(ms); return MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear(); };
function h(tag, o, parent) {
  const e = document.createElement(tag);
  if (o) {
    if (o.cls) e.className = o.cls;
    if (o.text != null) e.textContent = o.text;
    if (o.html != null) e.innerHTML = o.html;
    if (o.attr) for (const k in o.attr) e.setAttribute(k, o.attr[k]);
  }
  if (parent) parent.appendChild(e);
  return e;
}
const ICON = {
  spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z"/><path d="M19 3v3M20.5 4.5h-3M5 17v3M6.5 18.5h-3"/></svg>',
  galaxy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="2.2"/><path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9M6.5 6.5a7.8 7.8 0 0 0 0 11M17.5 17.5a7.8 7.8 0 0 0 0-11"/></svg>',
  brain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 3.5a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 1 5 3 3 0 0 0 6 .5v-11a2.5 2.5 0 0 0-2-2.5z"/><path d="M14.5 3.5a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-1 5 3 3 0 0 1-6 .5"/></svg>',
  notes: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5M9 13h7M9 17h5"/></svg>',
  journal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z"/><path d="M9 4v16M13 9h3"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M3.5 7l8.5 6 8.5-6"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5l12 7-12 7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>',
};

/* ---------------------------------------------------------------- weather */
function weatherText(code, day) {
  if (code === 0) return [day ? '☀️' : '🌙', 'Clear'];
  if (code === 1) return [day ? '🌤️' : '🌙', 'Mostly clear'];
  if (code === 2) return ['⛅', 'Partly cloudy'];
  if (code === 3) return ['☁️', 'Cloudy'];
  if (code === 45 || code === 48) return ['🌫️', 'Fog'];
  if (code >= 51 && code <= 57) return ['🌦️', 'Drizzle'];
  if (code >= 61 && code <= 67) return ['🌧️', 'Rain'];
  if (code >= 71 && code <= 77) return ['❄️', 'Snow'];
  if (code >= 80 && code <= 82) return ['🌧️', 'Showers'];
  if (code === 85 || code === 86) return ['🌨️', 'Snow showers'];
  if (code >= 95) return ['⛈️', 'Thunderstorm'];
  return ['🌡️', ''];
}

/* ------------------------------------------------------------------ model */
// Brain regions (side view, front of the brain on the left). Order = which folders get the biggest areas first.
const ANCHORS = [
  { x: -0.72, y: 0.16, hue: 352 }, { x: 0.14, y: 0.60, hue: 78 }, { x: -0.12, y: -0.32, hue: 268 }, { x: 0.78, y: 0.12, hue: 140 },
  { x: -0.38, y: 0.58, hue: 26 }, { x: 0.60, y: -0.50, hue: 188 }, { x: 0.16, y: 0.12, hue: 216 }, { x: 0.20, y: -1.10, hue: 312 },
  { x: -0.62, y: -0.18, hue: 50 }, { x: 0.52, y: 0.50, hue: 108 }, { x: -0.06, y: 0.36, hue: 240 }, { x: 0.44, y: -0.14, hue: 165 },
];
const CEREBELLUM = 5, STEM = 7;

function buildModel(app, settings) {
  const ex = (settings.exclude || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
  const rootName = app.vault.getName();
  const files = app.vault.getMarkdownFiles().filter(f => {
    const top = f.path.includes('/') ? f.path.split('/')[0] : '';
    return !ex.includes(top.toLowerCase());
  });
  const byPath = new Map(), groupMap = new Map(), notes = [];
  for (const f of files) {
    const top = f.path.includes('/') ? f.path.split('/')[0] : rootName;
    const cache = app.metadataCache.getFileCache(f) || {};
    const n = { file: f, path: f.path, name: f.basename, top, ctime: f.stat.ctime, mtime: f.stat.mtime, degree: 0,
      headings: (cache.headings || []).length, status: cache.frontmatter && cache.frontmatter.status };
    notes.push(n); byPath.set(f.path, n);
    if (!groupMap.has(top)) groupMap.set(top, { name: top, notes: [] });
    groupMap.get(top).notes.push(n);
  }
  const links = [], seen = new Set(), resolved = app.metadataCache.resolvedLinks || {};
  for (const src in resolved) {
    const a = byPath.get(src); if (!a) continue;
    for (const dst in resolved[src]) {
      const b = byPath.get(dst); if (!b || a === b) continue;
      const key = src < dst ? src + '|' + dst : dst + '|' + src;
      if (seen.has(key)) continue; seen.add(key);
      links.push([a, b]); a.degree++; b.degree++;
    }
  }
  let unwritten = 0; const un = app.metadataCache.unresolvedLinks || {}, us = new Set();
  for (const s in un) for (const d in un[s]) us.add(d);
  unwritten = us.size;
  const groups = [...groupMap.values()].sort((a, b) => b.notes.length - a.notes.length || a.name.localeCompare(b.name));
  groups.forEach((g, i) => {
    g.idx = i;
    const r = rngFrom(hashStr('a' + g.name));
    g.anchor = i < ANCHORS.length ? ANCHORS[i] : { x: -0.8 + r() * 1.6, y: -0.3 + r() * 0.9, hue: (i * 47 + 20) % 360 };
    g.rgb = hsl2rgb(g.anchor.hue, 0.95, 0.62);
    g.notes.sort((a, b) => b.degree - a.degree || a.name.localeCompare(b.name));
    g.notes.forEach(n => { n.g = i; });
  });
  const born = notes.slice().sort((a, b) => a.ctime - b.ctime || a.path.localeCompare(b.path));
  born.forEach((n, i) => { n.born = i; });
  return { notes, groups, links, born, unwritten, rootName };
}

/* ------------------------------------------------------- brain point cloud */
const fold = (x, y, z) => Math.abs(Math.sin(11 * x + 2.6 * Math.sin(9 * y) + 2 * Math.sin(7 * z)) + Math.sin(10 * y + 2.6 * Math.sin(8 * z) + 2 * Math.sin(9 * x))) / 2;
function brainPoint(r, out) {
  for (;;) {
    const pick = r();
    let x, y, z, part = 0;
    if (pick < 0.66) {                       // cerebrum
      const u = r() * 2 - 1, th = r() * TAU, s = Math.sqrt(1 - u * u);
      const shell = r() < 0.74 ? 1 : 0.5 + 0.5 * Math.cbrt(r());
      x = s * Math.cos(th) * 1.05 * shell; y = u * (u < 0 ? 0.44 : 0.76) * shell; z = s * Math.sin(th) * 0.70 * shell;
      y *= 1 - 0.16 * x * x; y += 0.06 * x * (x < 0 ? -1 : 0.4) * 0.5;
      const f = fold(x, y, z);
      if (r() > 0.16 + 0.84 * Math.pow(f, 0.85)) continue;
      const k = 1 + 0.035 * (f - 0.5); x *= k; y *= k; z *= k;
      z += (z < 0 ? -1 : 1) * 0.035;
    } else if (pick < 0.75) {                // temporal lobes
      const u = r() * 2 - 1, th = r() * TAU, s = Math.sqrt(1 - u * u), side = r() < 0.5 ? -1 : 1;
      x = -0.12 + s * Math.cos(th) * 0.52; y = -0.36 + u * 0.2; z = side * 0.40 + s * Math.sin(th) * 0.27;
      if (r() > 0.2 + 0.8 * fold(x, y, z)) continue;
    } else if (pick < 0.87) {                // cerebellum
      const u = r() * 2 - 1, th = r() * TAU, s = Math.sqrt(1 - u * u), sh = r() < 0.7 ? 1 : Math.cbrt(r());
      x = 0.60 + s * Math.cos(th) * 0.34 * sh; y = -0.50 + u * 0.23 * sh; z = s * Math.sin(th) * 0.5 * sh;
      if (r() > 0.15 + 0.85 * Math.abs(Math.sin(34 * y + 5 * x))) continue;
      part = 1;
    } else {                                 // brain stem / spinal cord
      let t = Math.pow(r(), 0.85); if (r() < 0.75) t = Math.round(t * 70) / 70;
      const rad = (0.115 * (1 - 0.62 * t) + 0.012) * (r() < 0.8 ? 1 : Math.sqrt(r())), a = r() * TAU;
      x = 0.2 + 0.09 * Math.sin(t * 6) - 0.05 * t + rad * Math.cos(a); y = -0.42 - 1.45 * t; z = rad * Math.sin(a);
      part = 2;
    }
    out.x = x * 0.92; out.y = (y + 0.5) * 0.92; out.z = z * 0.92; out.ax = x; out.ay = y; out.part = part;
    return out;
  }
}

/* --------------------------------------------------------------- renderer */
class Cosmos {
  constructor(canvas, model, opts) {
    this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.opts = Object.assign({ particles: 9000, interactive: true, center: [0.5, 0.5], scale: 1 }, opts || {});
    this.mode = 0; this.modeT = 0; this.time = 0;
    this.yaw = 0; this.pitch = 0; this.spin = 0; this.held = false; this.zoom = 1; this.zoomT = 1;
    this.tx = 0; this.ty = 0; this.tz = 0; this.focus = -1;
    this.grow = 1; this.growing = false; this.growPaused = false; this.growDur = 12;
    this.hover = null; this.hoverG = -1; this.clean = false; this.query = '';
    this.W = 1; this.H = 1; this.dpr = 1;
    this.setModel(model);
  }

  setModel(model) {
    this.model = model;
    const groups = model.groups, K = Math.max(1, groups.length), N = this.opts.particles;
    const rng = rngFrom(hashStr('cosmos-v1'));
    // galaxy layout
    groups.forEach((g, i) => {
      const r = rngFrom(hashStr('g' + g.name));
      // spread folders over a sphere so the cloud has depth from every angle
      const a = i * 2.39996 + 0.6, u = i === 0 ? 0 : 1 - 2 * (i - 0.5) / Math.max(1, K - 1), rad = i === 0 ? 0.08 : 0.9 + 0.35 * r(), q = Math.sqrt(Math.max(0, 1 - u * u));
      g.cx = Math.cos(a) * q * rad * 1.2; g.cy = u * rad * 0.82; g.cz = Math.sin(a) * q * rad * 1.2;
      g.R = 0.2 + 0.075 * Math.sqrt(g.notes.length);
      const tx = (r() - 0.5) * 1.7, tz = r() * TAU;
      g.rot = [Math.cos(tx), Math.sin(tx), Math.cos(tz), Math.sin(tz)];
      g.arms = 2 + (r() * 2 | 0); g.frac = 1;
      g.bsum = [0, 0, 0]; g.bn = 0; g.cand = [];
    });
    const tilt = (g, lx, ly, lz) => {
      const [cx, sx, cz, sz] = g.rot;
      const y1 = ly * cx - lz * sx, z1 = ly * sx + lz * cx;
      return [g.cx + lx * cz - y1 * sz, g.cy + lx * sz + y1 * cz, g.cz + z1];
    };
    const gp = this.gp = new Float32Array(N * 3), bp = this.bp = new Float32Array(N * 3), sw = this.sw = new Float32Array(N * 3);
    const delay = this.delay = new Float32Array(N), rank = this.rank = new Float32Array(N), reg = this.reg = new Uint16Array(N), psz = this.psz = new Uint8Array(N);
    const lists = []; for (let i = 0; i < K * 4; i++) lists.push([]);
    const o = {};
    for (let i = 0; i < N; i++) {
      brainPoint(rng, o);
      let best = 0;
      if (groups.length) {
        if (o.part === 2 && K > STEM) best = STEM;
        else if (o.part === 1 && K > CEREBELLUM) best = CEREBELLUM;
        else {
          let bd = 1e9;
          for (let k = 0; k < K; k++) {
            if (k === STEM && K > STEM) continue;
            const a = groups[k].anchor, d = (a.x - o.ax) * (a.x - o.ax) + (a.y - o.ay) * (a.y - o.ay);
            if (d < bd) { bd = d; best = k; }
          }
        }
      }
      const g = groups[best] || { cx: 0, cy: 0, cz: 0, R: 0.5, rot: [1, 0, 1, 0], arms: 2, bsum: [0, 0, 0], bn: 0, cand: [] };
      bp[i * 3] = o.x; bp[i * 3 + 1] = o.y; bp[i * 3 + 2] = o.z;
      g.bsum[0] += o.x; g.bsum[1] += o.y; g.bsum[2] += o.z; g.bn++;
      if (o.z > 0.1 && g.cand.length < 400) g.cand.push([o.x, o.y, o.z]);
      // galaxy position inside this folder's cluster
      const t = rng(), R = g.R; let lx, ly, lz;
      if (t < 0.24) { const q = Math.pow(rng(), 0.7), ang = (rng() * g.arms | 0) * TAU / g.arms + q * 5.4 + gauss(rng) * 0.22, rr = R * 1.3 * q + gauss(rng) * 0.02; lx = rr * Math.cos(ang); ly = rr * Math.sin(ang); lz = gauss(rng) * 0.2 * R; }
      else if (t < 0.56) { lx = gauss(rng) * R * 0.34; ly = gauss(rng) * R * 0.34; lz = gauss(rng) * R * 0.34; }
      else if (t < 0.93) { lx = gauss(rng) * R * 0.9; ly = gauss(rng) * R * 0.9; lz = gauss(rng) * R * 0.9; }
      else { const rr = R * (rng() < 0.5 ? 1.5 : 1.95), ang = rng() * TAU * 0.7 + g.rot[3]; lx = rr * Math.cos(ang); ly = rr * Math.sin(ang); lz = 0; }
      const p = tilt(g, lx, ly, lz);
      gp[i * 3] = p[0]; gp[i * 3 + 1] = p[1]; gp[i * 3 + 2] = p[2];
      sw[i * 3] = gauss(rng) * 0.22; sw[i * 3 + 1] = gauss(rng) * 0.22; sw[i * 3 + 2] = gauss(rng) * 0.22;
      delay[i] = rng(); rank[i] = rng(); reg[i] = best; psz[i] = rng() < 0.12 ? 2 : 1;
      const lv = rng(); lists[best * 4 + (lv < 0.07 ? 3 : lv < 0.3 ? 2 : lv < 0.65 ? 1 : 0)].push(i);
    }
    this.buckets = lists.map(l => Int32Array.from(l));
    // stars
    const stars = this.stars = []; const srng = rngFrom(hashStr('stars'));
    groups.forEach(g => {
      g.bc = g.bn ? [g.bsum[0] / g.bn, g.bsum[1] / g.bn, g.bsum[2] / g.bn] : [0, 0, 0];
      const n = g.notes.length, chosen = [];
      g.notes.forEach((note, j) => {
        let lx = 0, ly = 0, lz = 0;
        if (j > 0) { const a = j * 2.39996 + g.rot[3], rr = g.R * (0.38 + 0.62 * Math.sqrt(j / n)); lx = rr * Math.cos(a); ly = rr * Math.sin(a); lz = (srng() - 0.5) * g.R * 1.3; }
        const p = tilt(g, lx, ly, lz);
        // brain spot: farthest-point pick among this region's front-facing particles
        let b = g.bc.slice(); b[2] = Math.max(b[2], 0.3);
        if (g.cand.length) {
          let bi = 0, bd = -1;
          for (let c = 0; c < g.cand.length; c++) {
            const q = g.cand[c]; let md = 1e9;
            if (!chosen.length) md = -((q[0] - g.bc[0]) ** 2 + (q[1] - g.bc[1]) ** 2);
            for (const ch of chosen) { const d = (q[0] - ch[0]) ** 2 + (q[1] - ch[1]) ** 2; if (d < md) md = d; }
            if (md > bd) { bd = md; bi = c; }
          }
          b = g.cand[bi]; chosen.push(b);
        }
        stars.push({ note, g: g.idx, gx: p[0], gy: p[1], gz: p[2], bx: b[0], by: b[1], bz: b[2] + 0.02, size: 4.2 + 1.9 * Math.sqrt(note.degree), ph: srng() * TAU, delay: srng(), vis: 1, sx: 0, sy: 0, sr: 0, hub: j === 0 });
        note.star = stars[stars.length - 1];
      });
      // label spots
      const dx = g.bc[0], dy = g.bc[1] - 0.45, dl = Math.hypot(dx, dy) || 1;
      g.blab = [g.bc[0] + dx / dl * 0.34, g.bc[1] + dy / dl * 0.3, 0.6];
      g.glab = [g.cx, g.cy - g.R * 1.25 - 0.07, g.cz];
    });
    this.links = model.links.map(([a, b]) => [a.star, b.star]).filter(l => l[0] && l[1]);
    this.sprites = groups.map(g => this.makeSprite(g.rgb, true));
    this.blobs = groups.map(g => this.makeSprite(g.rgb, false));
    this.bg = null;
  }

  makeSprite(rgb, core) {
    const c = document.createElement('canvas'); c.width = c.height = 96;
    const x = c.getContext('2d'), gr = x.createRadialGradient(48, 48, 0, 48, 48, 48), col = a => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a})`;
    if (core) { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.1, 'rgba(255,255,255,.95)'); gr.addColorStop(0.22, col(0.7)); gr.addColorStop(0.5, col(0.2)); gr.addColorStop(1, col(0)); }
    else { gr.addColorStop(0, col(0.55)); gr.addColorStop(0.45, col(0.18)); gr.addColorStop(1, col(0)); }
    x.fillStyle = gr; x.fillRect(0, 0, 96, 96); return c;
  }

  resize(w, hgt, dpr) {
    this.W = Math.max(1, Math.round(w * dpr)); this.H = Math.max(1, Math.round(hgt * dpr)); this.dpr = dpr;
    this.canvas.width = this.W; this.canvas.height = this.H; this.bg = null;
  }

  makeBg() {
    const c = document.createElement('canvas'); c.width = this.W; c.height = this.H;
    const x = c.getContext('2d'), W = this.W, H = this.H, r = rngFrom(77);
    x.fillStyle = '#04050b'; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.7);
    g.addColorStop(0, 'rgba(38,30,84,.38)'); g.addColorStop(0.5, 'rgba(14,16,44,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const n = Math.round(W * H / 5200);
    for (let i = 0; i < n; i++) {
      const s = r() < 0.06 ? 2 : 1; x.fillStyle = `rgba(${200 + r() * 55 | 0},${200 + r() * 55 | 0},255,${0.12 + r() * 0.5})`;
      x.fillRect(r() * W, r() * H, s * this.dpr, s * this.dpr);
    }
    x.strokeStyle = 'rgba(160,170,255,.05)'; x.lineWidth = this.dpr;
    for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(W * (0.2 + r() * 0.6), H * (0.2 + r() * 0.6), W * (0.12 + r() * 0.25), H * (0.08 + r() * 0.2), r() * 3, r() * 3, r() * 3 + 2.4); x.stroke(); }
    this.bg = c;
  }

  setMode(m, instant) { this.modeT = m; if (instant) this.mode = m; this.setFocus(-1); }
  setFocus(i) { this.focus = i; this.zoomT = i < 0 ? 1 : 2.1; }
  startGrow() { this.grow = 0; this.growing = true; this.growPaused = false; this.model.groups.forEach(g => { g.frac = 0; }); this.stars.forEach(s => { s.vis = 0; }); }
  stopGrow() { this.growing = false; this.grow = 1; }
  shownNotes() { return this.grow >= 1 ? this.model.notes.length : Math.floor(this.grow * this.model.notes.length + 0.0001); }

  frame(dt) {
    dt = Math.min(dt, 0.05); this.time += dt;
    const sp = dt / 2.9; this.mode += clamp(this.modeT - this.mode, -sp, sp);
    const k = Math.min(1, dt * 3.2); this.zoom += (this.zoomT - this.zoom) * k;
    if (this.growing && !this.growPaused) { this.grow += dt / this.growDur; if (this.grow >= 1) { this.grow = 1; this.growing = false; if (this.opts.onGrowEnd) this.opts.onGrowEnd(); } }
    // slow turntable in galaxy view; eases off while pointing at a note or dragging
    if (this.modeT < 0.5 && !this.held) { this.spin += dt * 0.07 * (this.hover ? 0.12 : 1); if (this.mode < 0.001 && this.spin > Math.PI) this.spin -= TAU; }
    const m = this.mode, fg = this.focus >= 0 ? this.model.groups[this.focus] : null, me = ease(m);
    const ftx = fg ? fg.cx + (fg.bc[0] - fg.cx) * me : 0, fty = fg ? fg.cy + (fg.bc[1] - fg.cy) * me : 0, ftz = fg ? fg.cz + (fg.bc[2] - fg.cz) * me : 0;
    this.tx += (ftx - this.tx) * k; this.ty += (fty - this.ty) * k; this.tz += (ftz - this.tz) * k;
    // per-folder visibility while the timeline plays
    const shown = this.shownNotes(), total = this.model.notes.length;
    this.model.groups.forEach(g => { let c = 0; for (const n of g.notes) if (n.born < shown) c++; const f = g.notes.length ? c / g.notes.length : 1; g.frac += (f - g.frac) * Math.min(1, dt * 2.5); if (shown >= total && g.frac > 0.995) g.frac = 1; });
    for (const s of this.stars) { const t = s.note.born < shown ? 1 : 0; s.vis += (t - s.vis) * Math.min(1, dt * 5); }
    this.draw();
  }

  draw() {
    const ctx = this.ctx, W = this.W, H = this.H, dpr = this.dpr, t = this.time, m = this.mode, groups = this.model.groups, K = groups.length;
    if (!this.bg) this.makeBg();
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.drawImage(this.bg, 0, 0);
    const mE = ease(m), yaw = this.yaw + this.spin * (1 - mE) + 0.2 * Math.sin(t * 0.17) * mE, pitch = this.pitch + 0.07 * Math.sin(t * 0.13 + 1);
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), D = 6;
    const S = Math.min(W / 4.3, H / 2.9) * this.zoom * this.opts.scale, CX = W * this.opts.center[0], CY = H * this.opts.center[1];
    const rot = (x, y, z) => { const xr = x * cy + z * sy, z1 = -x * sy + z * cy; return [xr, y * cp - z1 * sp, y * sp + z1 * cp]; };
    const T = rot(this.tx, this.ty, this.tz);
    const proj = (x, y, z) => { const xr = x * cy + z * sy, z1 = -x * sy + z * cy, yr = y * cp - z1 * sp, zr = y * sp + z1 * cp, p = D / (D - (zr - T[2])); return [CX + (xr - T[0]) * S * p, CY - (yr - T[1]) * S * p, p]; };
    this.S = S;
    ctx.globalCompositeOperation = 'lighter';
    // nebula glow behind each folder
    for (let i = 0; i < K; i++) {
      const g = groups[i], e = ease(m), p = proj(g.cx + (g.bc[0] - g.cx) * e, g.cy + (g.bc[1] - g.cy) * e, g.cz + (g.bc[2] - g.cz) * e);
      const r = (g.R * 2.6 * (1 - e) + 0.5 * e) * S * p[2];
      ctx.globalAlpha = (0.3 - 0.16 * e) * g.frac; ctx.drawImage(this.blobs[i], p[0] - r, p[1] - r, r * 2, r * 2);
      g.sx = p[0]; g.sy = p[1]; g.sr = g.R * 1.25 * S * p[2];
    }
    // dust
    const gp = this.gp, bp = this.bp, sw = this.sw, delay = this.delay, rank = this.rank, psz = this.psz;
    const mm = m * 1.6, pure = m <= 0 ? gp : m >= 1 ? bp : null, shim = Math.floor(t * 1.3);
    const AL = [0.36, 0.6, 0.92, 1], Tx = T[0], Ty = T[1], Tz = T[2];
    for (let b = 0; b < this.buckets.length; b++) {
      const list = this.buckets[b]; if (!list.length) continue;
      const gi = b >> 2, lv = b & 3, g = groups[gi], rgb = g ? g.rgb : [200, 200, 255], fr = g ? g.frac : 1;
      if (fr <= 0.001) continue;
      const a = lv === 3 ? 0.9 : AL[(lv + shim + gi) % 3];
      ctx.fillStyle = lv === 3 ? 'rgb(255,255,255)' : `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`; ctx.globalAlpha = a;
      for (let j = 0; j < list.length; j++) {
        const i = list[j], i3 = i * 3;
        if (fr < 1 && rank[i] > fr) continue;
        let x, y, z;
        if (pure) { x = pure[i3]; y = pure[i3 + 1]; z = pure[i3 + 2]; }
        else {
          const e = ease(clamp(mm - delay[i] * 0.6, 0, 1)), w = Math.sin(Math.PI * e);
          x = gp[i3] + (bp[i3] - gp[i3]) * e + sw[i3] * w; y = gp[i3 + 1] + (bp[i3 + 1] - gp[i3 + 1]) * e + sw[i3 + 1] * w; z = gp[i3 + 2] + (bp[i3 + 2] - gp[i3 + 2]) * e + sw[i3 + 2] * w;
        }
        const xr = x * cy + z * sy, z1 = -x * sy + z * cy, yr = y * cp - z1 * sp, zr = y * sp + z1 * cp, p = D / (D - (zr - Tz));
        const s = psz[i] * dpr * p;
        ctx.fillRect(CX + (xr - Tx) * S * p, CY - (yr - Ty) * S * p, s, s);
      }
    }
    // stars: positions
    const q = this.query;
    for (const s of this.stars) {
      const e = ease(clamp(mm - s.delay * 0.6, 0, 1));
      const p = proj(s.gx + (s.bx - s.gx) * e, s.gy + (s.by - s.gy) * e, s.gz + (s.bz - s.gz) * e);
      s.sx = p[0]; s.sy = p[1]; s.sr = s.size * dpr * p[2] * Math.sqrt(this.zoom) * this.opts.scale;
      s.match = !q || s.note.name.toLowerCase().includes(q);
    }
    // links
    ctx.lineWidth = dpr;
    const line = (a, b, rgb, al) => {
      const v = Math.min(a.vis, b.vis) * (q && !(a.match && b.match) ? 0.2 : 1); if (v < 0.02) return;
      const mx = (a.sx + b.sx) / 2, my = (a.sy + b.sy) / 2, dx = b.sx - a.sx, dy = b.sy - a.sy;
      ctx.globalAlpha = al * v; ctx.strokeStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      ctx.beginPath(); ctx.moveTo(a.sx, a.sy); ctx.quadraticCurveTo(mx - dy * 0.1, my + dx * 0.1, b.sx, b.sy); ctx.stroke();
    };
    for (const g of groups) { const hub = g.notes[0] && g.notes[0].star; if (!hub) continue; for (let j = 1; j < g.notes.length; j++) line(hub, g.notes[j].star, g.rgb, 0.16); }
    for (const [a, b] of this.links) { const hot = this.hover && (this.hover === a || this.hover === b); line(a, b, hot ? [255, 255, 255] : groups[a.g].rgb, hot ? 0.75 : 0.3); }
    // stars: glow
    for (const s of this.stars) {
      if (s.vis < 0.02) continue;
      const tw = 0.86 + 0.14 * Math.sin(t * 2.1 + s.ph), r = s.sr * 3.6 * tw * (0.5 + 0.5 * s.vis) * (s === this.hover ? 1.35 : 1);
      ctx.globalAlpha = s.vis * (s.match ? 1 : 0.18);
      ctx.drawImage(this.sprites[s.g], s.sx - r, s.sy - r, r * 2, r * 2);
      const nh = Math.min(s.note.headings, 10);
      if (nh && s.match) { ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.75 * s.vis; for (let j = 0; j < nh; j++) { const a = j * TAU / nh + t * 0.25 + s.ph, rr = s.sr * (1.9 + 0.5 * (j % 2)); ctx.fillRect(s.sx + Math.cos(a) * rr, s.sy + Math.sin(a) * rr * 0.8, dpr * 1.3, dpr * 1.3); } }
    }
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    if (this.clean || this.opts.noLabels) return;
    // labels
    const few = this.model.notes.length <= 60;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = `${11 * dpr}px ui-sans-serif, "Segoe UI", system-ui, sans-serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    for (const s of this.stars) {
      let a = s === this.hover ? 1 : s.g === this.focus ? 0.92 : this.focus >= 0 ? 0.12 : few ? 0.6 : 0;
      if (q) a = s.match ? 1 : 0.06;
      a *= s.vis; if (a < 0.03) continue;
      ctx.globalAlpha = a; ctx.fillStyle = '#e9eaf6'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 4 * dpr;
      ctx.fillText(s.note.name, s.sx + s.sr * 1.1 + 5 * dpr, s.sy + 1);
    }
    ctx.shadowBlur = 0;
    ctx.font = `600 ${10 * dpr}px ui-monospace, "JetBrains Mono", "Cascadia Mono", Consolas, monospace`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = (2.2 * dpr) + 'px';
    ctx.textAlign = 'center';
    for (const g of groups) {
      const e = ease(m), p = proj(g.glab[0] + (g.blab[0] - g.glab[0]) * e, g.glab[1] + (g.blab[1] - g.glab[1]) * e, g.glab[2] + (g.blab[2] - g.glab[2]) * e);
      const a = (g.idx === this.hoverG || g.idx === this.focus ? 1 : this.focus >= 0 ? 0.25 : 0.72) * g.frac; if (a < 0.03) continue;
      const txt = g.name.toUpperCase(), w = ctx.measureText(txt).width;
      ctx.globalAlpha = a; ctx.fillStyle = `rgb(${g.rgb[0]},${g.rgb[1]},${g.rgb[2]})`;
      ctx.beginPath(); ctx.arc(p[0] - w / 2 - 8 * dpr, p[1], 2.2 * dpr, 0, TAU); ctx.fill();
      ctx.fillStyle = '#dfe2f5'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 4 * dpr; ctx.fillText(txt, p[0], p[1] + 1); ctx.shadowBlur = 0;
      g.lx = p[0]; g.ly = p[1]; g.lw = w;
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }

  // x,y in canvas pixels
  pick(x, y) {
    let best = null, bd = 18 * this.dpr;
    for (const s of this.stars) { if (s.vis < 0.5) continue; const d = Math.hypot(s.sx - x, s.sy - y) - s.sr; if (d < bd) { bd = d; best = s; } }
    let g = -1;
    if (best) g = best.g;
    else {
      let gd = 1e9;
      for (const gr of this.model.groups) {
        if (gr.lx != null && Math.abs(x - gr.lx) < gr.lw / 2 + 14 * this.dpr && Math.abs(y - gr.ly) < 10 * this.dpr) { g = gr.idx; break; }
        const d = Math.hypot(gr.sx - x, gr.sy - y); if (d < gr.sr * (1 + this.mode * 0.2) && d < gd) { gd = d; g = gr.idx; }
      }
    }
    this.hover = best; this.hoverG = g; return { star: best, group: g };
  }
}

/* ----------------------------------------------------------- shared view */
class CosmosBase extends ItemView {
  constructor(leaf, plugin) { super(leaf); this.plugin = plugin; this.raf = 0; this.last = 0; }
  startLoop(fn) {
    const tick = ts => { this.raf = requestAnimationFrame(tick); const dt = this.last ? (ts - this.last) / 1000 : 0.016; this.last = ts; if (this.contentEl.offsetParent !== null) fn(dt); };
    this.raf = requestAnimationFrame(tick);
  }
  watch(canvas, wrap, cosmos) {
    const fit = () => { const r = wrap.getBoundingClientRect(); if (r.width > 4 && r.height > 4) cosmos.resize(r.width, r.height, Math.min(window.devicePixelRatio || 1, 1.5)); };
    this.ro = new ResizeObserver(fit); this.ro.observe(wrap); fit();
  }
  watchVault(fn) {
    let timer = 0; const go = () => { clearTimeout(timer); timer = setTimeout(fn, 600); };
    this.registerEvent(this.app.metadataCache.on('resolved', go));
    this.registerEvent(this.app.vault.on('create', go)); this.registerEvent(this.app.vault.on('delete', go)); this.registerEvent(this.app.vault.on('rename', go));
  }
  async onClose() { cancelAnimationFrame(this.raf); if (this.ro) this.ro.disconnect(); if (this.cleanup) this.cleanup(); }
  typing(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
}

/* --------------------------------------------------------- universe view */
class UniverseView extends CosmosBase {
  getViewType() { return VIEW_UNI; }
  getDisplayText() { return 'Universe'; }
  getIcon() { return 'sparkles'; }

  async onOpen() {
    const root = this.contentEl; root.innerHTML = ''; root.classList.add('cosmos-root', 'cosmos-uni'); root.tabIndex = -1;
    const wrap = h('div', { cls: 'cosmos-stage' }, root), canvas = h('canvas', null, wrap);
    this.model = buildModel(this.app, this.plugin.settings);
    const c = this.cosmos = new Cosmos(canvas, this.model, { particles: QUALITY[this.plugin.settings.quality] || 9000, onGrowEnd: () => this.endGrow() });
    if (this.pendingMode != null) { c.setMode(this.pendingMode, true); this.pendingMode = null; }
    this.watch(canvas, wrap, c);

    const hud = this.hud = h('div', { cls: 'cosmos-hud' }, root);
    const tl = h('div', { cls: 'cosmos-topleft' }, hud);
    const homeBtn = h('button', { cls: 'cosmos-iconbtn', html: ICON.home, attr: { 'aria-label': 'Home' } }, tl);
    homeBtn.onclick = () => this.plugin.openHome();
    this.titleEl = h('span', { cls: 'cosmos-title' }, tl);
    const tr = h('div', { cls: 'cosmos-topright' }, hud);
    const sb = h('button', { cls: 'cosmos-iconbtn', html: ICON.search, attr: { 'aria-label': 'Search' } }, tr); sb.onclick = () => this.openSearch();
    this.modeBtn = h('button', { cls: 'cosmos-pill' }, tr); this.modeBtn.onclick = () => this.morph();
    this.recBtn = h('button', { cls: 'cosmos-pill cosmos-rec', html: '<i></i><span>Record</span>' }, tr); this.recBtn.onclick = () => this.toggleRecord();
    h('div', { cls: 'cosmos-hints', html: 'Click a region &nbsp;<kbd>space</kbd> morph &nbsp;<kbd>G</kbd> watch it grow &nbsp;<kbd>R</kbd> record &nbsp;<kbd>C</kbd> clean view &nbsp;<kbd>/</kbd> search' }, hud);
    this.countEl = h('div', { cls: 'cosmos-count' }, hud);
    // timeline
    const bar = this.bar = h('div', { cls: 'cosmos-timeline' }, hud);
    this.playBtn = h('button', { cls: 'cosmos-play', html: ICON.pause }, bar);
    this.playBtn.onclick = () => { c.growPaused = !c.growPaused; this.playBtn.innerHTML = c.growPaused ? ICON.play : ICON.pause; };
    this.tlLabel = h('span', { cls: 'cosmos-tl-label' }, bar);
    const track = h('div', { cls: 'cosmos-tl-track' }, bar); this.tlFill = h('div', { cls: 'cosmos-tl-fill' }, track);
    track.onclick = e => { const r = track.getBoundingClientRect(); c.grow = clamp((e.clientX - r.left) / r.width, 0, 0.999); c.growing = true; };
    this.tlCount = h('span', { cls: 'cosmos-tl-count' }, bar);
    const x = h('button', { cls: 'cosmos-tl-x', text: '×' }, bar); x.onclick = () => { c.stopGrow(); this.endGrow(); };
    // search
    const sw = this.searchEl = h('div', { cls: 'cosmos-search' }, hud);
    this.searchIn = h('input', { attr: { type: 'text', placeholder: 'Search your universe…', spellcheck: 'false' } }, sw);
    this.searchRes = h('div', { cls: 'cosmos-search-res' }, sw);
    this.searchIn.oninput = () => this.runSearch();
    this.searchIn.onkeydown = e => {
      if (e.key === 'Escape') { this.closeSearch(); e.stopPropagation(); }
      if (e.key === 'Enter') { const s = c.stars.find(s => s.match); if (c.query && s) { this.closeSearch(); this.plugin.openNote(s.note.file); } }
    };
    this.refreshHud();

    // input
    let down = null, moved = false;
    const pos = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * c.W / r.width, (e.clientY - r.top) * c.H / r.height]; };
    this.registerDomEvent(canvas, 'pointerdown', e => { root.focus({ preventScroll: true }); down = [e.clientX, e.clientY, c.yaw, c.pitch]; c.held = true; moved = false; canvas.setPointerCapture(e.pointerId); });
    this.registerDomEvent(canvas, 'pointermove', e => {
      if (down) { const dx = e.clientX - down[0], dy = e.clientY - down[1]; if (Math.abs(dx) + Math.abs(dy) > 5) moved = true; if (moved) { c.yaw = down[2] + dx * 0.006; c.pitch = clamp(down[3] + dy * 0.006, -1.2, 1.2); } return; }
      const p = pos(e), hit = c.pick(p[0], p[1]); canvas.style.cursor = hit.star || hit.group >= 0 ? 'pointer' : 'grab';
    });
    this.registerDomEvent(canvas, 'pointerup', e => {
      const was = down; down = null; c.held = false; if (!was || moved) return;
      const p = pos(e), hit = c.pick(p[0], p[1]);
      if (hit.star) this.plugin.openNote(hit.star.note.file);
      else if (hit.group >= 0 && hit.group !== c.focus) c.setFocus(hit.group);
      else c.setFocus(-1);
    });
    this.registerDomEvent(canvas, 'pointerleave', () => { c.hover = null; c.hoverG = -1; });
    this.registerDomEvent(canvas, 'wheel', e => { e.preventDefault(); c.zoomT = clamp(c.zoomT * Math.exp(-e.deltaY * 0.0012), 0.5, 6); }, { passive: false });
    this.registerDomEvent(root, 'keydown', e => {
      if (this.typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(); let used = true;
      if (k === ' ') this.morph(); else if (k === 'g') this.startGrow(); else if (k === 'r') this.toggleRecord();
      else if (k === 'c') { c.clean = !c.clean; root.classList.toggle('is-clean', c.clean); }
      else if (k === '/') this.openSearch(); else if (k === 'escape') { if (c.growing) { c.stopGrow(); this.endGrow(); } c.setFocus(-1); c.zoomT = 1; c.yaw = 0; c.pitch = 0; }
      else if (k === '1') this.plugin.openHome(); else if (k === '2') c.setMode(0); else if (k === '3') c.setMode(1);
      else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); this.refreshHud(); }
    });
    this.registerEvent(this.app.workspace.on('active-leaf-change', leaf => { if (leaf === this.leaf) root.focus({ preventScroll: true }); }));
    this.watchVault(() => { const mode = c.modeT; this.model = buildModel(this.app, this.plugin.settings); c.setModel(this.model); c.setMode(mode, true); this.refreshHud(); });
    this.startLoop(dt => {
      c.frame(dt);
      if (c.growing || this.bar.classList.contains('is-on')) {
        const n = c.shownNotes(), last = this.model.born[Math.max(0, n - 1)];
        this.tlFill.style.width = (c.grow * 100).toFixed(1) + '%'; this.tlCount.textContent = n + ' notes'; if (last) this.tlLabel.textContent = monthYear(last.ctime);
      }
    });
    setTimeout(() => root.focus({ preventScroll: true }), 50);
    this.cleanup = () => { if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop(); };
  }

  showMode(m, instant) { if (this.cosmos) { this.cosmos.setMode(m, instant); this.refreshHud(); } else this.pendingMode = m; }
  morph() { const c = this.cosmos; c.setMode(c.modeT > 0.5 ? 0 : 1); this.refreshHud(); }
  refreshHud() {
    const c = this.cosmos, brain = c.modeT > 0.5;
    this.titleEl.textContent = brain ? 'BRAIN' : 'UNIVERSE';
    this.modeBtn.innerHTML = (brain ? ICON.galaxy : ICON.brain) + '<span>' + (brain ? 'Galaxy' : 'Brain') + '</span>';
    this.countEl.innerHTML = `<b>${this.model.notes.length}</b> notes<br><b>${this.model.links.length}</b> links`;
  }
  startGrow() { this.cosmos.startGrow(); this.bar.classList.add('is-on'); this.playBtn.innerHTML = ICON.pause; }
  endGrow() { setTimeout(() => { if (!this.cosmos.growing) this.bar.classList.remove('is-on'); }, 1800); }
  openSearch() { this.searchEl.classList.add('is-on'); this.searchIn.value = ''; this.runSearch(); setTimeout(() => this.searchIn.focus(), 0); }
  closeSearch() { this.searchEl.classList.remove('is-on'); this.cosmos.query = ''; this.contentEl.focus({ preventScroll: true }); }
  runSearch() {
    const q = this.searchIn.value.trim().toLowerCase(); this.cosmos.query = q; this.searchRes.innerHTML = '';
    if (!q) return;
    this.model.notes.filter(n => n.name.toLowerCase().includes(q)).slice(0, 6).forEach(n => {
      const g = this.model.groups[n.g], r = h('div', { cls: 'cosmos-search-item' }, this.searchRes);
      h('i', { attr: { style: `background:rgb(${g.rgb.join(',')})` } }, r); h('span', { text: n.name }, r); h('em', { text: g.name }, r);
      r.onclick = () => { this.closeSearch(); this.plugin.openNote(n.file); };
    });
  }
  async toggleRecord() {
    if (this.recorder && this.recorder.state !== 'inactive') { this.recorder.stop(); return; }
    try {
      const stream = this.cosmos.canvas.captureStream(30), chunks = [];
      const type = ['video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
      const rec = this.recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6 });
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = async () => {
        this.recBtn.classList.remove('is-on'); this.recBtn.querySelector('span').textContent = 'Record';
        const buf = await new Blob(chunks, { type: 'video/webm' }).arrayBuffer(), d = new Date();
        const dir = 'Attachments', path = `${dir}/cosmos-${ymd(d)}-${pad2(d.getHours())}${pad2(d.getMinutes())}${pad2(d.getSeconds())}.webm`;
        if (!this.app.vault.getAbstractFileByPath(dir)) await this.app.vault.createFolder(dir).catch(() => {});
        await this.app.vault.createBinary(path, buf); new Notice('Recording saved to ' + path);
      };
      rec.start(); this.recBtn.classList.add('is-on'); this.recBtn.querySelector('span').textContent = 'Stop';
    } catch (err) { new Notice('Recording is not available here.'); console.error(err); }
  }
}

/* -------------------------------------------------------- dashboard view */
class HomeView extends CosmosBase {
  getViewType() { return VIEW_HOME; }
  getDisplayText() { return 'Home'; }
  getIcon() { return 'home'; }

  async onOpen() {
    const root = this.contentEl; root.innerHTML = ''; root.classList.add('cosmos-root', 'cosmos-home'); root.tabIndex = -1;
    const sky = h('div', { cls: 'cosmos-sky' }, root), canvas = h('canvas', null, sky);
    this.model = buildModel(this.app, this.plugin.settings);
    const c = this.cosmos = new Cosmos(canvas, this.model, { particles: 5000, interactive: false, center: [0.7, 0.36], scale: 1.05, noLabels: true });
    this.watch(canvas, sky, c);
    this.page = h('div', { cls: 'cosmos-page' }, root);
    this.render();
    this.registerDomEvent(root, 'keydown', e => {
      if (this.typing(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(); let used = true;
      if (k === '2') this.plugin.openUniverse(0); else if (k === '3') this.plugin.openUniverse(1); else if (k === '4') this.plugin.openJournal();
      else if (k === '/') this.plugin.cmd('switcher:open'); else if (k === 'n') this.plugin.cmd('file-explorer:new-file');
      else if (k === 'c') this.capture && this.capture.focus(); else used = false;
      if (used) { e.preventDefault(); e.stopPropagation(); }
    });
    this.registerEvent(this.app.workspace.on('active-leaf-change', leaf => { if (leaf === this.leaf) root.focus({ preventScroll: true }); }));
    this.watchVault(() => { this.model = buildModel(this.app, this.plugin.settings); c.setModel(this.model); if (document.activeElement !== this.capture && document.activeElement !== this.todoIn) this.render(); });
    this.startLoop(dt => c.frame(dt));
    this.registerInterval(window.setInterval(() => { if (document.activeElement !== this.capture && document.activeElement !== this.todoIn) this.render(); }, 15 * 60 * 1000));
    setTimeout(() => root.focus({ preventScroll: true }), 50);
  }

  render() {
    const p = this.page, M = this.model, S = this.plugin.settings, now = new Date(), hr = now.getHours();
    p.innerHTML = '';
    const part = hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 18 ? 'Good afternoon' : 'Good evening';
    const week = Date.now() - 7 * 864e5, fresh = M.notes.filter(n => n.ctime > week).length;
    const head = h('div', { cls: 'cosmos-head' }, p);
    const dl = h('div', { cls: 'cosmos-date' }, head); h('span', { text: `${DAYS[now.getDay()]}, ${MONTHS[now.getMonth()]} ${now.getDate()}` }, dl);
    const wx = h('span', { cls: 'cosmos-weather' }, dl);
    if (S.weatherOn) this.plugin.getWeather().then(w => {
      if (!w) return;
      wx.innerHTML = ''; h('i', { text: w.icon }, wx); h('b', { text: `${w.temp}°${w.unit}` }, wx); h('span', { text: w.text }, wx);
      h('em', { text: `H ${w.hi}°  L ${w.lo}°` + (w.rain >= 20 ? `  ·  ${w.rain}% rain` : '') + `  ·  ${w.place}` }, wx);
      wx.setAttribute('title', `Feels like ${w.feels}°${w.unit}, wind ${w.wind} mph`);
    });
    if (S.mailOn) {
      const ml = h('button', { cls: 'cosmos-mail', attr: { 'aria-label': 'Open Gmail' } }, dl);
      this.plugin.getMail().then(m => {
        if (!m) { ml.remove(); return; }
        const at = new Date(m.at), hh = at.getHours() % 12 || 12, stamp = `${hh}:${pad2(at.getMinutes())} ${at.getHours() < 12 ? 'AM' : 'PM'}`, old = Date.now() - m.at > 3 * 3600e3;
        h('i', { html: ICON.mail }, ml); h('b', { text: m.unread.toLocaleString() }, ml); h('span', { text: 'unread' }, ml);
        const bits = []; if (m.primary != null) bits.push(`${m.primary.toLocaleString()} in Primary`); if (old) bits.push(`as of ${stamp}`);
        if (bits.length) h('em', { text: bits.join('  ·  ') }, ml);
        ml.setAttribute('title', `Gmail inbox, checked ${stamp}` + (m.important != null ? ` · ${m.important} important` : ''));
        ml.onclick = () => window.open('https://mail.google.com/mail/u/0/#inbox');
      });
    }
    h('h1', { cls: 'cosmos-greet', text: `${part}${S.name ? ', ' + S.name : ''}.` }, head);
    h('div', { cls: 'cosmos-sub', html: `<b>${M.notes.length}</b> notes &nbsp;·&nbsp; <b>${M.links.length}</b> links &nbsp;·&nbsp; <b>${fresh}</b> new this week` }, head);
    const cap = h('div', { cls: 'cosmos-capture' }, head); h('span', { cls: 'cosmos-ico', html: ICON.spark }, cap);
    const inp = this.capture = h('input', { attr: { type: 'text', placeholder: 'Capture a thought – it goes into today\'s note', spellcheck: 'false' } }, cap);
    h('kbd', { text: '↵' }, cap);
    inp.onkeydown = async e => { if (e.key === 'Enter' && inp.value.trim()) { const v = inp.value.trim(); inp.value = ''; await this.plugin.captureThought(v); } if (e.key === 'Escape') this.contentEl.focus(); };

    const nav = h('div', { cls: 'cosmos-nav' }, p);
    const card = (icon, title, sub, fn) => { const e = h('button', { cls: 'cosmos-card cosmos-navcard' }, nav); h('span', { cls: 'cosmos-ico', html: icon }, e); h('b', { text: title }, e); h('small', { text: sub }, e); e.onclick = fn; };
    const journal = M.groups.find(g => g.name === S.journalFolder);
    card(ICON.galaxy, 'Universe', `${M.groups.length} galaxies`, () => this.plugin.openUniverse(0));
    card(ICON.brain, 'Brain', `${M.groups.length} regions`, () => this.plugin.openUniverse(1));
    card(ICON.notes, 'Notes', `${M.notes.length} notes`, () => this.plugin.cmd('switcher:open'));
    card(ICON.journal, 'Journal', `${journal ? journal.notes.length : 0} entries`, () => this.plugin.openJournal());

    if (S.mailOn) {
      const slot = h('div', { cls: 'cosmos-slot' }, p);
      this.plugin.getUrgent().then(u => {
        if (!u) return;
        const cd = h('div', { cls: 'cosmos-card cosmos-urgent' }, slot), hd = h('div', { cls: 'cosmos-cardhead' }, cd);
        h('div', { cls: 'cosmos-label', text: 'Needs a reply' }, hd);
        const at = new Date(u.at), hh = at.getHours() % 12 || 12;
        h('div', { cls: 'cosmos-meta', text: `${u.items.length} urgent  ·  checked ${hh}:${pad2(at.getMinutes())} ${at.getHours() < 12 ? 'AM' : 'PM'}` }, hd);
        u.items.forEach(it => {
          const r = h('div', { cls: 'cosmos-item cosmos-urgent-item' }, cd); h('i', null, r);
          const t = h('div', { cls: 'cosmos-urgent-text' }, r); h('span', { text: it.subject }, t); h('small', { text: it.why ? `${it.from}  ·  ${it.why}` : it.from }, t);
          r.onclick = () => window.open(it.url);
        });
      });
    }
    if (S.marketsOn) {
      const slot = h('div', { cls: 'cosmos-slot' }, p);
      this.plugin.getMarkets().then(mk => {
        if (!mk) return;
        const fmt = v => (v >= 0 ? '+' : '\u2212') + Math.abs(v).toFixed(1) + '%', cl = v => v >= 0 ? 'up' : 'down';
        const cd = h('div', { cls: 'cosmos-card cosmos-markets' }, slot), hd = h('div', { cls: 'cosmos-cardhead' }, cd);
        h('div', { cls: 'cosmos-label', text: 'Markets' }, hd);
        h('div', { cls: 'cosmos-meta', text: mk.asof ? `${mk.asof}  \u00b7  ${mk.session}` : mk.session }, hd);
        if (mk.summary) h('p', { cls: 'cosmos-mk-sum', text: mk.summary }, cd);
        const grid = h('div', { cls: 'cosmos-mk-grid' }, cd);
        mk.indices.forEach(ix => {
          const t = h('div', { cls: 'cosmos-mk-tile' }, grid);
          h('small', { text: ix.name }, t); h('b', { text: ix.value }, t);
          h('span', { cls: cl(ix.pct), text: fmt(ix.pct) }, t);
          if (ix.wk != null) h('em', { text: `${fmt(ix.wk)} this week` }, t);
        });
        if (mk.movers.length) {
          h('div', { cls: 'cosmos-label cosmos-mk-sub', text: 'Unusual moves' }, cd);
          mk.movers.forEach(m => {
            const r = h('div', { cls: 'cosmos-mk-row' }, cd);
            h('b', { text: m.sym }, r); h('span', { text: m.why }, r); h('em', { cls: cl(m.pct), text: fmt(m.pct) }, r);
          });
        }
      });
    }
    const row = h('div', { cls: 'cosmos-row' }, p);
    const today = h('div', { cls: 'cosmos-card' }, row); h('div', { cls: 'cosmos-label', text: 'Today' }, today);
    const act = M.notes.filter(n => n.status === 'active' && n.top !== 'Templates');
    h('p', { cls: 'cosmos-quote', text: act.length ? `${act.length} active project${act.length > 1 ? 's' : ''}. Which one moves forward today?` : 'What do you want to move forward today?' }, today);
    const btns = h('div', { cls: 'cosmos-btns' }, today);
    const b1 = h('button', { cls: 'cosmos-btn', text: 'Open journal' }, btns); b1.onclick = () => this.plugin.openJournal();
    const b2 = h('button', { cls: 'cosmos-btn', text: 'New note' }, btns); b2.onclick = () => this.plugin.cmd('file-explorer:new-file');
    const list = (parent, label, notes, meta) => {
      const cd = h('div', { cls: 'cosmos-card' }, parent); h('div', { cls: 'cosmos-label', text: label }, cd);
      if (!notes.length) h('p', { cls: 'cosmos-empty', text: 'Nothing here yet.' }, cd);
      notes.forEach(n => { const g = M.groups[n.g], r = h('div', { cls: 'cosmos-item' }, cd); h('i', { attr: { style: `background:rgb(${g.rgb.join(',')});box-shadow:0 0 8px rgb(${g.rgb.join(',')})` } }, r); h('span', { text: n.name }, r); h('em', { text: meta(n, g) }, r); r.onclick = () => this.plugin.openNote(n.file); });
    };
    list(row, 'Active projects', act.slice(0, 6), (n, g) => g.name);
    this.todoCard(row);

    const row2 = h('div', { cls: 'cosmos-row cosmos-row2' }, p);
    const st = h('div', { cls: 'cosmos-card cosmos-stats' }, row2); h('div', { cls: 'cosmos-label', text: 'Your vault' }, st);
    const sg = h('div', { cls: 'cosmos-statgrid' }, st);
    const stat = (label, val) => { const e = h('div', null, sg); h('small', { text: label }, e); return h('b', { text: String(val) }, e); };
    stat('Notes', M.notes.length); stat('Links', M.links.length); const words = stat('Words', '…'); stat('Unwritten', M.unwritten);
    this.plugin.countWords(M.notes).then(n => { words.textContent = n.toLocaleString(); });

    const gal = h('div', { cls: 'cosmos-card cosmos-galaxies' }, p); h('div', { cls: 'cosmos-label', text: 'Galaxies' }, gal);
    const chips = h('div', { cls: 'cosmos-chips' }, gal);
    M.groups.forEach(g => { const ch = h('button', { cls: 'cosmos-chip' }, chips); h('i', { attr: { style: `background:rgb(${g.rgb.join(',')});box-shadow:0 0 10px rgb(${g.rgb.join(',')})` } }, ch); h('span', { text: g.name }, ch); h('em', { text: String(g.notes.length) }, ch); ch.onclick = () => this.plugin.openUniverse(0, g.idx); });
    h('div', { cls: 'cosmos-foot', html: '<kbd>1</kbd>–<kbd>4</kbd> switch views &nbsp; <kbd>/</kbd> search &nbsp; <kbd>N</kbd> new note &nbsp; <kbd>C</kbd> capture' }, p);
  }
  todoCard(parent) {
    const cd = h('div', { cls: 'cosmos-card cosmos-todo' }, parent), hd = h('div', { cls: 'cosmos-cardhead' }, cd);
    h('div', { cls: 'cosmos-label', text: 'To-do' }, hd);
    this.todoMeta = h('div', { cls: 'cosmos-meta' }, hd);
    this.todoBody = h('div', { cls: 'cosmos-todo-body' }, cd);
    const inp = this.todoIn = h('input', { cls: 'cosmos-todo-in', attr: { type: 'text', placeholder: 'Add a to-do and press Enter' } }, cd);
    inp.onkeydown = async e => {
      e.stopPropagation();
      if (e.key === 'Enter' && inp.value.trim()) { const v = inp.value.trim(); inp.value = ''; await this.plugin.addTodo(v); this.refreshTodo(); }
      if (e.key === 'Escape') this.contentEl.focus();
    };
    if (!this._todoEv) { this._todoEv = true; this.registerEvent(this.app.vault.on('modify', f => { if (f && f.path === TODO_FILE) this.refreshTodo(); })); }
    this.refreshTodo();
  }
  async refreshTodo() {
    const body = this.todoBody; if (!body || !body.isConnected) return;
    const items = await this.plugin.readTodos(); if (!body.isConnected) return;
    body.innerHTML = '';
    const open = items.filter(t => !t.done), done = items.filter(t => t.done), today = ymd(new Date());
    this.todoMeta.textContent = open.length ? `${open.length} open` : 'all clear';
    if (!open.length) h('p', { cls: 'cosmos-empty', text: 'Nothing to do. Add one below.' }, body);
    const row = t => {
      const r = h('div', { cls: 'cosmos-todo-item' + (t.done ? ' is-done' : '') }, body);
      h('span', { cls: 'cosmos-ck' }, r); h('span', { cls: 'cosmos-todo-text', text: t.text }, r);
      if (t.due) { const d = new Date(t.due + 'T12:00:00'); h('em', { cls: 'cosmos-todo-due' + (t.done ? '' : t.due < today ? ' overdue' : t.due === today ? ' soon' : ''), text: t.due === today ? 'Today' : MONTHS[d.getMonth()].slice(0, 3) + ' ' + d.getDate() }, r); }
      const x = h('span', { cls: 'cosmos-todo-x', text: '\u00d7', attr: { title: 'Delete' } }, r);
      r.onclick = async e => { await this.plugin.editTodo(t.raw, e.target === x ? 'delete' : 'toggle'); this.refreshTodo(); };
    };
    open.slice(0, 8).forEach(row);
    if (open.length > 8) h('p', { cls: 'cosmos-more', text: `+${open.length - 8} more in To-do.md` }, body);
    if (done.length) { h('div', { cls: 'cosmos-todo-sub', text: 'Done' }, body); done.slice(-3).reverse().forEach(row); }
  }
  ago(ms) { const s = (Date.now() - ms) / 1000; return s < 90 ? 'just now' : s < 3600 ? Math.round(s / 60) + 'm ago' : s < 86400 ? Math.round(s / 3600) + 'h ago' : s < 86400 * 30 ? Math.round(s / 86400) + 'd ago' : monthYear(ms); }
}

/* ----------------------------------------------------------------- plugin */
class CosmosPlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.registerView(VIEW_HOME, leaf => new HomeView(leaf, this));
    this.registerView(VIEW_UNI, leaf => new UniverseView(leaf, this));
    this.addRibbonIcon('home', 'Cosmos: Home', () => this.openHome());
    this.addRibbonIcon('sparkles', 'Cosmos: Universe', () => this.openUniverse(0));
    this.addCommand({ id: 'open-home', name: 'Open home dashboard', callback: () => this.openHome() });
    this.addCommand({ id: 'open-universe', name: 'Open universe (galaxy)', callback: () => this.openUniverse(0) });
    this.addCommand({ id: 'open-brain', name: 'Open brain', callback: () => this.openUniverse(1) });
    this.addCommand({ id: 'open-journal', name: "Open today's journal note", callback: () => this.openJournal() });
    this.addSettingTab(new CosmosSettings(this.app, this));
    this.app.workspace.onLayoutReady(() => { if (this.settings.openOnStartup && !this.app.workspace.getLeavesOfType(VIEW_HOME).length) this.openHome(); });
  }
  async saveSettings() { await this.saveData(this.settings); }
  async show(type) {
    const ws = this.app.workspace; let leaf = ws.getLeavesOfType(type)[0];
    if (!leaf) { leaf = ws.getLeaf('tab'); await leaf.setViewState({ type, active: true }); }
    ws.revealLeaf(leaf); ws.setActiveLeaf(leaf, { focus: true }); return leaf;
  }
  async openHome() { const leaf = await this.show(VIEW_HOME); if (leaf.view && leaf.view.contentEl) leaf.view.contentEl.focus({ preventScroll: true }); }
  async openUniverse(mode, focus) {
    const existed = this.app.workspace.getLeavesOfType(VIEW_UNI).length > 0, leaf = await this.show(VIEW_UNI), v = leaf.view;
    if (v && v.showMode) { v.showMode(mode, !existed); if (focus != null && v.cosmos) v.cosmos.setFocus(focus); if (v.contentEl) v.contentEl.focus({ preventScroll: true }); }
  }
  openNote(file) { return this.app.workspace.getLeaf('tab').openFile(file); }
  cmd(id) { try { this.app.commands.executeCommandById(id); } catch (e) { console.error(e); } }
  async todayNote() {
    const dir = this.settings.journalFolder || 'Journal', d = new Date(), path = `${dir}/${ymd(d)}.md`, v = this.app.vault;
    if (!v.getAbstractFileByPath(dir)) await v.createFolder(dir).catch(() => {});
    let f = v.getAbstractFileByPath(path);
    if (!f) f = await v.create(path, `---\ntype: journal\ntags: [journal]\n---\n# ${DAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}\n\n## Captured\n`);
    return f;
  }
  async openJournal() { const f = await this.todayNote(); await this.openNote(f); }
  async captureThought(text) {
    const f = await this.todayNote(), d = new Date();
    await this.app.vault.append(f, `- ${pad2(d.getHours())}:${pad2(d.getMinutes())} ${text}\n`);
    new Notice("Captured in today's note");
  }
  async getWeather() {
    const s = this.settings, key = `${s.weatherLat},${s.weatherLon},${s.weatherUnit}`;
    if (this.wx && this.wx.key === key && Date.now() - this.wx.at < 14 * 60 * 1000) return this.wx.data;
    try {
      const u = s.weatherUnit === 'c' ? 'celsius' : 'fahrenheit';
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${s.weatherLat}&longitude=${s.weatherLon}&current=temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=${u}&wind_speed_unit=mph&timezone=auto&forecast_days=1`;
      const j = (await requestUrl({ url })).json, c = j.current, d = j.daily, t = weatherText(c.weather_code, c.is_day);
      const data = { icon: t[0], text: t[1], temp: Math.round(c.temperature_2m), feels: Math.round(c.apparent_temperature), wind: Math.round(c.wind_speed_10m),
        hi: Math.round(d.temperature_2m_max[0]), lo: Math.round(d.temperature_2m_min[0]), rain: d.precipitation_probability_max[0] || 0, unit: s.weatherUnit === 'c' ? 'C' : 'F', place: s.weatherPlace };
      this.wx = { key, at: Date.now(), data }; return data;
    } catch (e) { console.error('Cosmos weather', e); return this.wx ? this.wx.data : null; }
  }
  async setWeatherPlace(name) {
    const j = (await requestUrl({ url: `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json` })).json;
    if (!j.results || !j.results.length) throw new Error('not found');
    const r = j.results[0], s = this.settings; s.weatherPlace = r.name; s.weatherLat = r.latitude; s.weatherLon = r.longitude; this.wx = null; await this.saveSettings();
    return [r.name, r.admin1, r.country].filter(Boolean).join(', ');
  }
  async getMail() {
    const a = this.app.vault.adapter, dir = this.manifest.dir || `${this.app.vault.configDir}/plugins/${this.manifest.id}`, p = dir + '/mail.json';
    try {
      if (!(await a.exists(p))) return null;
      const j = JSON.parse(await a.read(p));
      return typeof j.unread === 'number' && j.at ? j : null;
    } catch (e) { console.error('Cosmos mail', e); return null; }
  }
  async getUrgent() {
    const a = this.app.vault.adapter, dir = this.manifest.dir || `${this.app.vault.configDir}/plugins/${this.manifest.id}`, p = dir + '/urgent.json';
    try {
      if (!(await a.exists(p))) return null;
      const j = JSON.parse(await a.read(p));
      if (!j || !j.at || !Array.isArray(j.items)) return null;
      const clip = (v, n) => String(v == null ? '' : v).slice(0, n);
      const items = j.items.slice(0, 6).map(it => ({ from: clip(it.from, 60), subject: clip(it.subject, 110) || '(no subject)', why: clip(it.why, 80),
        url: /^https:\/\/mail\.google\.com\//.test(String(it.url)) ? String(it.url) : 'https://mail.google.com/mail/u/0/#inbox' }));
      return items.length ? { at: j.at, items } : null;
    } catch (e) { console.error('Cosmos urgent', e); return null; }
  }
  async getMarkets() {
    const a = this.app.vault.adapter, dir = this.manifest.dir || `${this.app.vault.configDir}/plugins/${this.manifest.id}`, p = dir + '/markets.json';
    try {
      if (!(await a.exists(p))) return null;
      const j = JSON.parse(await a.read(p));
      if (!j || !j.at || !Array.isArray(j.indices)) return null;
      const clip = (v, n) => String(v == null ? '' : v).slice(0, n), num = v => (typeof v === 'number' && isFinite(v) ? v : null);
      const indices = j.indices.slice(0, 4).filter(x => num(x.pct) != null).map(x => ({ name: clip(x.name, 14), value: clip(x.value, 12), pct: x.pct, wk: num(x.wk) }));
      const movers = (Array.isArray(j.movers) ? j.movers : []).slice(0, 5).filter(x => num(x.pct) != null).map(x => ({ sym: clip(x.sym, 6), why: clip(x.why, 80), pct: x.pct }));
      return indices.length ? { at: j.at, asof: clip(j.asof, 24), session: j.session === 'open' ? 'live' : 'closed', summary: clip(j.summary, 140), indices, movers } : null;
    } catch (e) { console.error('Cosmos markets', e); return null; }
  }
  async readTodos() {
    const a = this.app.vault.adapter;
    try {
      if (!(await a.exists(TODO_FILE))) return [];
      const out = [];
      (await a.read(TODO_FILE)).split(/\r?\n/).forEach(line => {
        const m = /^\s*[-*] \[( |x|X)\]\s+(.+?)\s*$/.exec(line); if (!m) return;
        const dm = /\u{1F4C5}\s*(\d{4}-\d{2}-\d{2})/u.exec(m[2]);
        out.push({ raw: line, done: m[1] !== ' ', text: m[2].replace(/\u{1F4C5}\s*\d{4}-\d{2}-\d{2}/u, '').trim().slice(0, 140), due: dm ? dm[1] : null });
      });
      return out;
    } catch (e) { console.error('Cosmos todo', e); return []; }
  }
  async editTodo(raw, op) {
    const a = this.app.vault.adapter;
    try {
      const lines = (await a.read(TODO_FILE)).split(/\r?\n/), i = lines.indexOf(raw); if (i < 0) return;
      if (op === 'delete') lines.splice(i, 1); else lines[i] = lines[i].replace(/\[( |x|X)\]/, (m, c) => c === ' ' ? '[x]' : '[ ]');
      await a.write(TODO_FILE, lines.join('\n'));
    } catch (e) { console.error('Cosmos todo', e); }
  }
  async addTodo(text) {
    const a = this.app.vault.adapter; text = String(text).replace(/\s+/g, ' ').trim(); if (!text) return;
    try {
      let t = (await a.exists(TODO_FILE)) ? await a.read(TODO_FILE) : '# To-do\n\n';
      if (!t.endsWith('\n')) t += '\n';
      await a.write(TODO_FILE, t + `- [ ] ${text}\n`);
    } catch (e) { console.error('Cosmos todo', e); }
  }
  async countWords(notes) {
    let n = 0;
    for (const note of notes) { try { const t = await this.app.vault.cachedRead(note.file); const m = t.replace(/^---[\s\S]*?---/, '').match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu); if (m) n += m.length; } catch (e) { /* skip */ } }
    return n;
  }
}

class CosmosSettings extends PluginSettingTab {
  constructor(app, plugin) { super(app, plugin); this.plugin = plugin; }
  display() {
    const el = this.containerEl, s = this.plugin.settings; el.innerHTML = '';
    const save = () => this.plugin.saveSettings();
    new Setting(el).setName('Your name').setDesc('Shown in the greeting on the home dashboard.').addText(t => t.setValue(s.name).onChange(v => { s.name = v.trim(); save(); }));
    new Setting(el).setName('Open home on startup').addToggle(t => t.setValue(s.openOnStartup).onChange(v => { s.openOnStartup = v; save(); }));
    new Setting(el).setName('Star dust quality').setDesc('Lower this if the universe feels slow. Reopen the view to apply.').addDropdown(d => d.addOption('low', 'Low').addOption('medium', 'Medium').addOption('high', 'High').setValue(s.quality).onChange(v => { s.quality = v; save(); }));
    new Setting(el).setName('Show weather').addToggle(t => t.setValue(s.weatherOn).onChange(v => { s.weatherOn = v; save(); }));
    new Setting(el).setName('Show markets').setDesc('Reads markets.json in this plugin\'s folder, which Claude keeps updated.').addToggle(t => t.setValue(s.marketsOn).onChange(v => { s.marketsOn = v; save(); }));
    new Setting(el).setName('Show unread email count').setDesc('Reads mail.json in this plugin\'s folder, which Claude keeps updated from Gmail.').addToggle(t => t.setValue(s.mailOn).onChange(v => { s.mailOn = v; save(); }));
    let place = s.weatherPlace;
    new Setting(el).setName('Weather city').setDesc('Type a city, then press Look up. Reopen Home to see it.').addText(t => t.setValue(s.weatherPlace).onChange(v => { place = v.trim(); }))
      .addButton(b => b.setButtonText('Look up').onClick(async () => { try { new Notice('Weather set to ' + await this.plugin.setWeatherPlace(place)); } catch (e) { new Notice('Could not find that city.'); } }));
    new Setting(el).setName('Temperature unit').addDropdown(d => d.addOption('f', 'Fahrenheit').addOption('c', 'Celsius').setValue(s.weatherUnit).onChange(v => { s.weatherUnit = v; save(); }));
    new Setting(el).setName('Journal folder').addText(t => t.setValue(s.journalFolder).onChange(v => { s.journalFolder = v.trim() || 'Journal'; save(); }));
    new Setting(el).setName('Hidden folders').setDesc('Comma-separated top-level folders to leave out of the universe.').addText(t => t.setValue(s.exclude).onChange(v => { s.exclude = v; save(); }));
  }
}

module.exports = CosmosPlugin;
