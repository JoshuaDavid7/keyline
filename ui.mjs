// Shared UI helpers: escaping, formatting, icons, toasts, dialogs, downloads and small SVG charts.
export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const E = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const money = n => (n == null || !Number.isFinite(n) ? '—' : usd.format(n));
export const compact = n => (n == null || !Number.isFinite(n) ? '—' : (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : Math.abs(n) >= 1e3 ? `$${Math.round(n / 1e3)}K` : money(n)));
export const pct = (n, d = 1) => (n == null || !Number.isFinite(n) ? '—' : `${n.toFixed(d)}%`);
export const count = n => new Intl.NumberFormat('en-US').format(n);
export const initials = n => String(n || '?').split(/\s+/).map(v => v[0]).slice(0, 2).join('').toUpperCase();
export const today = () => new Date().toISOString().slice(0, 10);
export const fmtDate = d => (d ? new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: d.slice(0, 4) === today().slice(0, 4) ? undefined : 'numeric' }) : '');
export const ago = iso => {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (!Number.isFinite(s)) return '';
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};
export const tone = v => (v == null ? '' : v >= 0 ? 'positive' : 'negative');

const icons = {grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',building:'<path d="M4 21V8l8-5 8 5v13M2 21h20M9 21v-5h6v5M8 8v2m8-2v2M8 12v1m8-1v1"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',flask:'<path d="M8 3h8M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M7 15h10"/>',pipeline:'<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="10" rx="1"/><rect x="17" y="4" width="4" height="13" rx="1"/>',people:'<circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 5a3 3 0 0 1 0 6M18 15a5 5 0 0 1 3 4v2"/>',book:'<path d="M12 5v16M3 4q5-1 9 1 4-2 9-1v15q-5-1-9 2-4-3-9-2z"/>',plus:'<path d="M12 5v14M5 12h14"/>',check:'<path d="m5 12 4 4 10-10"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',bookmark:'<path d="M6 3h12v18l-6-4-6 4z"/>',bed:'<path d="M3 18v3M21 18v3M3 10v8h18v-8M3 14h18M5 10V6h14v4M7 10h3m4 0h3"/>',bath:'<path d="M3 12h18v3q0 4-4 4H7q-4 0-4-4zM6 12V5a2 2 0 0 1 4 0M6 19v2m12-2v2"/>',size:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 4v4M4 8h4m8 12v-4m4 0h-4"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',shield:'<path d="m12 3 8 3v6q0 6-8 10-8-4-8-10V6zM8 12l3 3 5-6"/>',chart:'<path d="M4 3v18h17M8 16v-5m5 5V7m5 9v-7"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',spark:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',edit:'<path d="m14 4 6 6M4 20l5-1L21 7a2 2 0 0 0-4-4L5 15z"/>',key:'<circle cx="8" cy="8" r="4"/><path d="m11 11 10 10m-5-5 3-3m-6 0 3-3"/>'};
Object.assign(icons, {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  tasks: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="m3 6 1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
  compare: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/><path d="M6 9h1m-1 4h1m10-4h1m-1 4h1"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4 2 4"/><circle cx="16.5" cy="13.5" r="1.3"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M4 16v5h16v-5"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/>',
  print: '<path d="M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h4"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4m8-4v4"/>',
  command: '<path d="M9 6a3 3 0 1 0-3 3h12a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3z"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M4.9 4.9 7 7m10 10 2.1 2.1M2 12h3m14 0h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>',
  warn: '<path d="M12 3 2 20h20zM12 10v4m0 3v.5"/>',
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  doc: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5M8.5 13.5l2.2 2.2 4.8-4.8"/>',
});
export const ico = name => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.grid}</svg>`;

export function toast(message, action) {
  const el = $('#toast');
  el.innerHTML = `<span>${E(message)}</span>${action ? `<button class="toast-action" data-action="${E(action.action)}">${E(action.label)}</button>` : ''}`;
  el.classList.add('visible');
  el.style.pointerEvents = action ? 'auto' : 'none';
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.classList.remove('visible'); el.style.pointerEvents = 'none'; }, action ? 7000 : 3600);
}

/** Phone layout (bottom tab bar, sheets, card lists). Matches the CSS breakpoint. */
export const isMobile = () => window.matchMedia('(max-width: 820px)').matches;

export function modal(title, html, wide = false) {
  const d = $('#dialog');
  d.classList.toggle('wide', wide);
  d.innerHTML = `<div class="sheet-handle" aria-hidden="true"></div><div class="dialog-head"><h2>${E(title)}</h2><button class="icon-button" data-action="close" aria-label="Close">${ico('close')}</button></div><div class="dialog-body">${html}</div>`;
  if (!d.open) d.showModal();
  // On phones, don't pop the keyboard up before the person has read the sheet.
  if (!isMobile()) d.querySelector('input:not([type=hidden]),select,textarea')?.focus();
  else d.querySelector('.dialog-body').scrollTop = 0;
}
export const closeModal = () => $('#dialog').open && $('#dialog').close();

/** True when Keyline runs inside another page's frame (e.g. a shared link), where downloads, printing and pop-ups are blocked. */
export const EMBEDDED = (() => { try { return window.self !== window.top; } catch { return true; } })();

/** In-page confirmation (browser confirm() is blocked when embedded). Resolves true/false. */
export function ask(message, { confirm = 'Continue', danger = false, title = 'Are you sure?' } = {}) {
  const d = $('#confirm-dialog');
  d.innerHTML = `<h2>${E(title)}</h2><p>${E(message)}</p><div class="dialog-actions"><button class="button" value="no" type="button">Cancel</button><button class="button ${danger ? 'danger-fill' : 'primary'}" value="yes" type="button">${E(confirm)}</button></div>`;
  return new Promise(resolve => {
    const done = ok => { d.close(); resolve(ok); };
    d.querySelectorAll('button').forEach(b => { b.onclick = () => done(b.value === 'yes'); });
    d.oncancel = e => { e.preventDefault(); done(false); };
    d.showModal();
    if (!isMobile()) d.querySelector('[value=yes]').focus();
  });
}

export function download(content, name, type = 'text/plain') {
  if (EMBEDDED && typeof content === 'string') return copyDialog(content, name);
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Where files can't be downloaded, show the content with a Copy button instead. */
function copyDialog(content, name) {
  modal(`Copy ${name}`, `<p class="small muted">Downloads are blocked in this shared view. Copy the text below and paste it into a file named <b>${E(name)}</b>, or open Keyline directly in a browser to download.</p><textarea id="copy-text" class="field copy-text" readonly>${E(content)}</textarea><div class="dialog-actions"><button class="button" data-action="close">Close</button><button class="button primary" id="copy-btn" type="button">${ico('copy')}Copy to clipboard</button></div>`);
  $('#copy-btn').onclick = async () => {
    const t = $('#copy-text');
    try { await navigator.clipboard.writeText(content); toast('Copied to clipboard.'); }
    catch { t.focus(); t.select(); toast('Press ⌘C / Ctrl+C to copy the selected text.'); }
  };
}

/** Downscale an uploaded image to a JPEG data URL so it fits comfortably in browser storage. */
export function imageToDataUrl(file, max = 960) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Choose an image file.'));
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
    img.src = url;
  });
}

// ---------- Charts (inline SVG, no dependencies) ----------

/** Vertical bars. items: [{label, value, tone?}] */
export function barChart(items, { height = 180, format = compact } = {}) {
  if (!items.length) return '<div class="empty small">No data yet.</div>';
  const w = 100 / items.length;
  const max = Math.max(1, ...items.map(i => Math.abs(i.value)));
  const hasNeg = items.some(i => i.value < 0);
  const zero = hasNeg ? 50 : 100;
  const scale = hasNeg ? 50 : 100;
  return `<div class="vchart" style="height:${height}px">${items.map(i => {
    const h = Math.abs(i.value) / max * scale * 0.86;
    const top = i.value >= 0 ? zero - h : zero;
    return `<div class="vbar-col" style="width:${w}%" title="${E(i.label)}: ${E(format(i.value))}"><div class="vbar ${i.value < 0 ? 'neg' : ''} ${i.tone || ''}" style="top:${top}%;height:${Math.max(h, 0.6)}%"></div><span class="vbar-val" style="top:calc(${i.value >= 0 ? top : top + h}% ${i.value >= 0 ? '- 18px' : '+ 4px'})">${E(format(i.value))}</span><span class="vbar-label">${E(i.label)}</span></div>`;
  }).join('')}${hasNeg ? '<div class="vchart-zero"></div>' : ''}</div>`;
}

/** Multi-series line chart. series: [{name, values:[...], cls}] with shared x labels. */
export function lineChart(labels, series, { height = 220, format = compact } = {}) {
  const W = 640, H = height, pad = { l: 58, r: 14, t: 14, b: 26 };
  const all = series.flatMap(s => s.values);
  let min = Math.min(0, ...all), max = Math.max(1, ...all);
  if (max === min) max = min + 1;
  const x = i => pad.l + (labels.length === 1 ? 0 : i / (labels.length - 1)) * (W - pad.l - pad.r);
  const y = v => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => min + t * (max - min));
  const grid = ticks.map(t => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${pad.l - 8}" y="${y(t) + 4}" text-anchor="end">${E(format(t))}</text>`).join('');
  const step = Math.ceil(labels.length / 10);
  const xl = labels.map((l, i) => (i % step === 0 || i === labels.length - 1 ? `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${E(l)}</text>` : '')).join('');
  const lines = series.map(s => `<polyline class="${s.cls}" points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>${s.values.map((v, i) => `<circle class="${s.cls}" cx="${x(i)}" cy="${y(v)}" r="3"><title>${E(s.name)} · ${E(labels[i])}: ${E(format(v))}</title></circle>`).join('')}`).join('');
  return `<figure class="linechart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${E(series.map(s => s.name).join(', '))} by ${E('year')}">${grid}${min < 0 ? `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(0)}" y2="${y(0)}" class="zero"/>` : ''}${xl}${lines}</svg><figcaption>${series.map(s => `<span><i class="${s.cls}"></i>${E(s.name)}</span>`).join('')}</figcaption></figure>`;
}

/** Ring gauge for a 0-100 share. */
export function ring(value, label) {
  const v = Math.max(0, Math.min(100, value ?? 0)), r = 30, c = 2 * Math.PI * r;
  return `<div class="ring"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="${r}" class="ring-track"/><circle cx="40" cy="40" r="${r}" class="ring-fill" stroke-dasharray="${c * v / 100} ${c}"/></svg><div><b>${value == null ? '—' : Math.round(v) + '%'}</b><small>${E(label)}</small></div></div>`;
}
