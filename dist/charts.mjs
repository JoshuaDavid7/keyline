// Keyline chart kit: interactive, dependency-free charts rendered as HTML + SVG strings.
// Every chart has a hover / tap / keyboard tooltip. Text always uses text tokens; marks carry
// the validated series colors (--s1 … --s5, colorblind-checked in light and dark).
import { E, compact, ico } from './ui.mjs';

const registry = new Map();
let seq = 0;
const reg = data => {
  const id = `v${++seq}`;
  registry.set(id, data);
  if (registry.size > 300) registry.delete(registry.keys().next().value);
  return id;
};
const esc = v => E(String(v));
const SERIES = ['s1', 's2', 's3', 's4', 's5'];

/** Round an axis maximum up to a clean value and return evenly spaced ticks. */
function niceTicks(min, max, count = 4) {
  if (max === min) max = min + 1;
  const raw = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(+v.toFixed(10));
  return { lo, hi, ticks };
}

/** Monotone cubic interpolation (no overshoot) through points in a 0..1000 box. */
function monotonePath(pts) {
  const n = pts.length;
  if (n < 2) return n ? `M${pts[0][0]},${pts[0][1]}` : '';
  const dx = [], dy = [], m = [];
  for (let i = 0; i < n - 1; i++) { dx[i] = pts[i + 1][0] - pts[i][0]; dy[i] = pts[i + 1][1] - pts[i][1]; m[i] = dy[i] / dx[i]; }
  const t = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / m[i - 1] + (dx[i] + 2 * dx[i - 1]) / m[i]);
  t[n - 1] = m[n - 2];
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += ` C${pts[i][0] + h},${pts[i][1] + h * t[i]} ${pts[i + 1][0] - h},${pts[i + 1][1] - h * t[i + 1]} ${pts[i + 1][0]},${pts[i + 1][1]}`;
  }
  return d;
}

/**
 * Area / line chart with a crosshair tooltip.
 * series: [{ name, values, area?: bool, muted?: bool }] — colors follow array order (s1, s2, …).
 */
export function areaChart(labels, series, { height = 240, format = compact, title = '', legend = true, xEvery = 0, zero = true } = {}) {
  const all = series.flatMap(s => s.values).filter(Number.isFinite);
  // zero: false fits the axis to the data (for trend lines where the change matters more than the level).
  const spread = Math.max(...all) - Math.min(...all) || Math.abs(Math.max(...all)) * 0.1 || 1;
  const { lo, hi, ticks } = zero ? niceTicks(Math.min(0, ...all), Math.max(0, ...all)) : niceTicks(Math.min(...all) - spread * 0.25, Math.max(...all) + spread * 0.15);
  const n = labels.length;
  const X = i => (n === 1 ? 500 : (i / (n - 1)) * 1000);
  const Y = v => 1000 - ((v - lo) / (hi - lo)) * 1000;
  const pct = v => ((v - lo) / (hi - lo)) * 100;
  const id = reg({ type: 'x', labels, series: series.map((s, i) => ({ name: s.name, values: s.values, color: s.muted ? 'muted' : SERIES[i] })), format, lo, hi });
  const paths = series.map((s, i) => {
    const pts = s.values.map((v, j) => [X(j), Y(v)]);
    const line = monotonePath(pts);
    const cls = s.muted ? 'muted' : SERIES[i];
    const area = s.area ? `<path class="viz-area ${cls}" d="${line} L${X(n - 1)},${Y(Math.max(lo, 0))} L${X(0)},${Y(Math.max(lo, 0))} Z"/>` : '';
    return `${area}<path class="viz-line ${cls}" d="${line}" vector-effect="non-scaling-stroke"/>`;
  }).join('');
  const every = xEvery || Math.ceil(n / (n > 8 ? 6 : n));
  const xl = labels.map((l, i) => (i % every === 0 || i === n - 1) ? `<span style="left:${(X(i) / 10).toFixed(2)}%">${esc(l)}</span>` : '').join('');
  const ends = series.map((s, i) => `<i class="viz-end ${s.muted ? 'muted' : SERIES[i]}" style="left:${X(n - 1) / 10}%;bottom:${pct(s.values[n - 1])}%"></i>`).join('');
  return `<figure class="viz viz-x" data-viz="${id}" tabindex="0" role="img" aria-label="${esc(title || series.map(s => s.name).join(', '))}. Use arrow keys to read values.">
  <div class="viz-plot" style="height:${height}px">${ticks.map(tk => `<div class="viz-grid ${tk === 0 ? 'zero' : ''}" style="bottom:${pct(tk)}%"><span>${esc(compact(tk))}</span></div>`).join('')}
  <svg class="viz-svg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">${paths}</svg>${ends}
  <div class="viz-cross" hidden></div>${series.map((s, i) => `<i class="viz-dot ${s.muted ? 'muted' : SERIES[i]}" hidden></i>`).join('')}</div>
  <div class="viz-xaxis">${xl}</div>
  ${legend && series.length > 1 ? `<figcaption class="viz-legend">${series.map((s, i) => `<span><i class="key ${s.muted ? 'muted' : SERIES[i]} ${s.area ? 'rect' : ''}"></i>${esc(s.name)}</span>`).join('')}</figcaption>` : ''}</figure>`;
}

/** Vertical columns (≤ 24px thick, rounded data-end, square at the baseline), one series. */
export function columns(items, { height = 190, format = compact, title = '', highlight = -1, label = null } = {}) {
  if (!items.length) return '<p class="empty-cell">No data yet.</p>';
  const { lo, hi, ticks } = niceTicks(Math.min(0, ...items.map(i => i.value)), Math.max(0, ...items.map(i => i.value)), 3);
  const pct = v => ((v - lo) / (hi - lo)) * 100;
  const base = pct(0);
  // Phones can't fit a value over every one of many bars: keep the highlighted and the largest bar's value.
  const peak = items.reduce((b, it, i) => (Math.abs(it.value) > Math.abs(items[b].value) ? i : b), 0);
  return `<figure class="viz viz-cols ${items.length > 8 ? 'many' : ''}" role="group" aria-label="${esc(title)}"><div class="viz-plot" style="height:${height}px">${ticks.map(tk => `<div class="viz-grid ${tk === 0 ? 'zero' : ''}" style="bottom:${pct(tk)}%"><span>${esc(compact(tk))}</span></div>`).join('')}
  <div class="viz-col-row">${items.map((it, i) => { const top = pct(Math.max(0, it.value)), bot = pct(Math.min(0, it.value));
    return `<div class="viz-col-slot" tabindex="0" data-tip="${esc(JSON.stringify([it.label, format(it.value), it.note || '']))}" ${it.action ? `data-action="${esc(it.action)}" ${it.view ? `data-view="${esc(it.view)}"` : ''}` : ''}><span class="viz-col ${it.value < 0 ? 'neg' : ''} ${i === highlight ? 'hl' : ''}" style="bottom:${bot}%;height:${Math.max(top - bot, it.value ? 0.8 : 0)}%"></span>${it.value ? `<b class="viz-col-val ${it.value < 0 ? 'below' : ''} ${i === highlight || i === peak ? 'keep' : ''}" style="bottom:${it.value < 0 ? `calc(${bot}% - 18px)` : `calc(${top}% + 4px)`}">${esc((label || format)(it.value))}</b>` : ''}</div>`; }).join('')}</div>
  ${base > 0 && base < 100 ? `<div class="viz-grid zero" style="bottom:${base}%"></div>` : ''}</div>
  <div class="viz-col-labels">${items.map(it => `<span>${esc(it.label)}</span>`).join('')}</div></figure>`;
}

/** Horizontal bars with the value at the tip; negatives grow left from a zero baseline. */
export function hbars(items, { format = compact, title = '', share = false } = {}) {
  if (!items.length) return '<p class="empty-cell">No data yet.</p>';
  const max = Math.max(0, ...items.map(i => i.value)), min = Math.min(0, ...items.map(i => i.value));
  const span = max - min || 1, zero = (-min / span) * 100;
  const total = items.reduce((s, i) => s + Math.abs(i.value), 0) || 1;
  return `<div class="viz viz-hbars" role="list" aria-label="${esc(title)}">${items.map(it => {
    const w = (Math.abs(it.value) / span) * 100, left = it.value >= 0 ? zero : zero - w;
    return `<div class="viz-hrow" role="listitem" tabindex="0" data-tip="${esc(JSON.stringify([it.label, format(it.value), share ? `${Math.round(Math.abs(it.value) / total * 100)}% of total` : it.note || '']))}" ${it.action ? `data-action="${esc(it.action)}" data-id="${esc(it.id || '')}"` : ''}>
    <span class="viz-hlabel">${it.img ? `<img src="${esc(it.img)}" alt="">` : ''}<span>${esc(it.label)}</span></span>
    <span class="viz-htrack">${min < 0 ? `<i class="viz-hzero" style="left:${zero}%"></i>` : ''}<i class="viz-hbar ${it.value < 0 ? 'neg' : ''}" style="left:${left}%;width:${Math.max(w, it.value ? 0.6 : 0)}%"></i></span>
    <b class="viz-hval">${esc(format(it.value))}${share ? `<small>${Math.round(Math.abs(it.value) / total * 100)}%</small>` : ''}</b></div>`;
  }).join('')}</div>`;
}

/** Tall segmented bar: one whole split into parts, share printed inside when it fits, legend below. */
export function segBar(parts, { format = compact, title = '' } = {}) {
  const shown = parts.filter(p => p.value > 0);
  const total = shown.reduce((s, p) => s + p.value, 0) || 1;
  return `<div class="viz viz-seg" role="group" aria-label="${esc(title)}"><div class="viz-seg-bar">${shown.map(p => {
    const share = p.value / total * 100, i = parts.indexOf(p);
    return `<span class="viz-seg-part ${SERIES[i]}" style="flex-grow:${p.value}" tabindex="0" data-tip="${esc(JSON.stringify([p.label, format(p.value), `${share.toFixed(0)}% of ${title.toLowerCase() || 'total'}`]))}">${share >= 11 ? `<b>${share.toFixed(0)}%</b>` : ''}</span>`;
  }).join('')}</div>
  <div class="viz-seg-legend">${parts.map((p, i) => `<div class="${p.value > 0 ? '' : 'off'}"><i class="key rect ${SERIES[i]}"></i><span>${esc(p.label)}</span><b>${esc(format(p.value))}</b></div>`).join('')}</div></div>`;
}

/** 12-point style sparkline: de-emphasis line with the latest point in the accent. */
export function sparkline(values, { title = '' } = {}) {
  if (values.length < 2) return '';
  const min = Math.min(...values), max = Math.max(...values), r = max - min || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 1000, 900 - ((v - min) / r) * 800]);
  const line = monotonePath(pts);
  return `<span class="spark" role="img" aria-label="${esc(title)}"><svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><path class="spark-area" d="${line} L1000,1000 L0,1000 Z"/><path class="spark-line" d="${line}" vector-effect="non-scaling-stroke"/></svg><i style="bottom:${100 - pts.at(-1)[1] / 10}%"></i></span>`;
}

/**
 * Stat tile: label, value (counts up on page entry), sub line, optional icon chip, delta, sparkline and meter.
 * delta: { text, up: bool, good: bool } — arrow + words, so direction never relies on color alone.
 */
export function statTile({ label, value, sub = '', icon = '', tint = 1, count = null, fmt = 'money', delta = null, spark = null, progress = null, progressLabel = '', action = '', view = '', id = '' }) {
  const tag = action ? 'button' : 'div';
  const attrs = action ? `data-action="${esc(action)}"${view ? ` data-view="${esc(view)}"` : ''}${id ? ` data-id="${esc(id)}"` : ''}` : '';
  return `<${tag} class="kpi tint-${tint} ${action ? 'kpi-link' : ''}" ${attrs}>
  <div class="kpi-head">${icon ? `<span class="chip-icon t${tint}">${ico(icon)}</span>` : ''}<span class="kpi-label">${label}</span></div>
  <div class="kpi-main"><div class="kpi-value" ${count != null ? `data-count="${count}" data-fmt="${fmt}"` : ''}>${value}</div>${spark || ''}</div>
  ${delta ? `<div class="delta ${delta.good ? 'good' : 'bad'}">${delta.up ? '▲' : '▼'} ${esc(delta.text)}</div>` : ''}
  ${sub ? `<div class="kpi-sub">${sub}</div>` : ''}
  ${progress != null ? `<div class="meter" role="meter" aria-valuenow="${Math.round(progress)}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(progressLabel)}"><span style="width:${progress}%"></span></div><div class="kpi-sub">${progressLabel}</div>` : ''}</${tag}>`;
}

// ---------------------------------------------------------------------------
// Interaction layer: one tooltip element, delegated pointer + keyboard handlers.
// ---------------------------------------------------------------------------
let tip;
function tooltip() {
  if (!tip) { tip = document.createElement('div'); tip.className = 'viz-tip'; tip.setAttribute('role', 'status'); tip.hidden = true; document.body.append(tip); }
  return tip;
}
function place(x, y) {
  const t = tooltip();
  t.hidden = false;
  const r = t.getBoundingClientRect(), pad = 12;
  let left = x + 14, top = y - r.height - 14;
  if (left + r.width > innerWidth - pad) left = x - r.width - 14;
  if (left < pad) left = pad;
  if (top < pad) top = y + 18;
  t.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
}
function fill(title, rows) {
  const t = tooltip();
  t.replaceChildren();
  const h = document.createElement('div'); h.className = 'viz-tip-title'; h.textContent = title; t.append(h);
  for (const [color, value, name] of rows) {
    const row = document.createElement('div'); row.className = 'viz-tip-row';
    if (color) { const k = document.createElement('i'); k.className = `key ${color}`; row.append(k); }
    const b = document.createElement('b'); b.textContent = value; row.append(b);
    if (name) { const s = document.createElement('span'); s.textContent = name; row.append(s); }
    t.append(row);
  }
}
const hide = () => { if (tip) tip.hidden = true; document.querySelectorAll('.viz-x').forEach(clearCross); };
function clearCross(fig) { fig.querySelector('.viz-cross')?.setAttribute('hidden', ''); fig.querySelectorAll('.viz-dot').forEach(d => d.setAttribute('hidden', '')); }

function showIndex(fig, i, x, y) {
  const data = registry.get(fig.dataset.viz);
  if (!data) return;
  const n = data.labels.length;
  i = Math.max(0, Math.min(n - 1, i));
  fig.dataset.idx = i;
  const plot = fig.querySelector('.viz-plot');
  const left = n === 1 ? 50 : (i / (n - 1)) * 100;
  const cross = fig.querySelector('.viz-cross');
  cross.hidden = false; cross.style.left = `${left}%`;
  const { lo, hi } = data;
  fig.querySelectorAll('.viz-dot').forEach((d, k) => { const v = data.series[k].values[i]; d.hidden = false; d.style.left = `${left}%`; d.style.bottom = `${((v - lo) / (hi - lo)) * 100}%`; });
  fill(data.labels[i], data.series.map(s => [s.color, data.format(s.values[i]), s.name]));
  const r = plot.getBoundingClientRect();
  place(x ?? r.left + (left / 100) * r.width, y ?? r.top + 20);
}

export function initCharts() {
  const onPoint = e => {
    const fig = e.target.closest?.('.viz-x');
    if (fig) {
      const r = fig.querySelector('.viz-plot').getBoundingClientRect();
      const n = registry.get(fig.dataset.viz)?.labels.length || 1;
      showIndex(fig, Math.round(((e.clientX - r.left) / r.width) * (n - 1)), e.clientX, e.clientY);
      return;
    }
    const mark = e.target.closest?.('[data-tip]');
    if (mark) { const [title, value, note] = JSON.parse(mark.dataset.tip); fill(title, [['', value, note]]); place(e.clientX, e.clientY); mark.classList.add('hover'); return; }
    if (tip && !tip.hidden) hide();
  };
  document.addEventListener('pointermove', onPoint, { passive: true });
  document.addEventListener('pointerdown', onPoint, { passive: true });
  document.addEventListener('pointerout', e => { const m = e.target.closest?.('[data-tip]'); if (m && !m.contains(e.relatedTarget)) m.classList.remove('hover'); if (!e.relatedTarget) hide(); });
  document.addEventListener('scroll', hide, { passive: true, capture: true });
  document.addEventListener('focusin', e => {
    const fig = e.target.closest?.('.viz-x');
    if (fig && e.target === fig) { const n = registry.get(fig.dataset.viz)?.labels.length || 1; showIndex(fig, +(fig.dataset.idx ?? n - 1)); return; }
    const mark = e.target.closest?.('[data-tip]');
    if (mark) { const [title, value, note] = JSON.parse(mark.dataset.tip); fill(title, [['', value, note]]); const r = mark.getBoundingClientRect(); place(r.left + r.width / 2, r.top); }
  });
  document.addEventListener('focusout', e => { if (e.target.closest?.('.viz-x, [data-tip]')) hide(); });
  document.addEventListener('keydown', e => {
    const fig = document.activeElement?.closest?.('.viz-x');
    if (!fig || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const n = registry.get(fig.dataset.viz)?.labels.length || 1, cur = +(fig.dataset.idx ?? n - 1);
    showIndex(fig, e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : cur + (e.key === 'ArrowRight' ? 1 : -1));
  });
}

// ---------------------------------------------------------------------------
// Entrance motion: numbers count up and charts reveal, only when a page is opened.
// ---------------------------------------------------------------------------
export function enter(root) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter');
  clearTimeout(enter.t); enter.t = setTimeout(() => root.classList.remove('enter'), 1400);
  root.querySelectorAll('[data-count]').forEach(el => {
    const target = +el.dataset.count, fmt = el.dataset.fmt, text = el.innerHTML, start = performance.now(), dur = 750;
    if (!Number.isFinite(target) || target === 0) return;
    const show = v => (fmt === 'money' ? '$' + Math.round(v).toLocaleString('en-US') : Math.round(v).toLocaleString('en-US'));
    const step = now => { const k = Math.max(0, Math.min(1, (now - start) / dur)) /* the first frame's clock can be slightly before start */, e = 1 - Math.pow(1 - k, 3); if (k < 1) { el.textContent = (target < 0 ? '-' : '') + show(Math.abs(target) * e); requestAnimationFrame(step); } else el.innerHTML = text; };
    requestAnimationFrame(step);
  });
}
