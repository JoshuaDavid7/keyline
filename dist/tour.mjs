// First-run welcome slides. Shown once per browser; reopen any time from the sidebar or quick find.
import { $, ico } from './ui.mjs';

const KEY = 'keyline:toured';
const img = n => `assets/house-${n}.jpg`;

const SLIDES = [
  {
    eyebrow: 'Welcome to Keyline',
    title: 'Every real estate deal, in one place.',
    body: 'Keyline shows you the numbers behind a property, tells you what to offer, and keeps each deal moving until you own it. This tour takes about a minute.',
    visual: `<div class="tv-hero"><img src="${img(1)}" alt=""><span class="tv-chip c1"><small>Cash flow</small><b>$429/mo</b></span><span class="tv-chip c2"><small>Cash-on-cash</small><b>6.0%</b></span><span class="tv-chip c3"><small>10-year IRR</small><b>16.5%</b></span></div>`,
  },
  {
    eyebrow: 'Step 1 · Add a property',
    title: 'Add a property in 30 seconds.',
    body: 'Click <b>Add property</b> at the top right (or press <kbd>N</kbd>). Enter the address, price and expected rent. Keyline fills in starter costs that you can adjust later.',
    visual: `<div class="tv-form"><div class="tv-field wide"><small>Property address</small><span>248 Maple Grove</span></div><div class="tv-field"><small>Purchase price</small><span>$265,000</span></div><div class="tv-field"><small>Monthly rent</small><span>$2,850</span></div><div class="tv-field"><small>Strategy</small><span>Buy &amp; hold ▾</span></div><div class="tv-field"><small>Renovation</small><span>$12,000</span></div><div class="tv-btn">${ico('plus')}Create property</div></div>`,
  },
  {
    eyebrow: 'Step 2 · Deal lab',
    title: 'See right away whether the deal works.',
    body: 'The <b>Deal lab</b> analyzes the property as a long-term rental, a <b>BRRRR</b> (buy, rehab, rent, refinance, repeat) or a fix-and-flip. Change any number and every result updates as you type.',
    visual: `<div class="tv-lab"><div class="tv-seg"><span class="on">Buy &amp; hold</span><span>BRRRR</span><span>Fix &amp; flip</span></div><div class="tv-tiles"><div class="feat"><small>Monthly cash flow</small><b>$429</b></div><div><small>Cash-on-cash</small><b>6.0%</b></div><div><small>Cap rate</small><b>8.6%</b></div></div><div class="tv-ledger"><span>Net operating income</span><b>$22,721</b></div><div class="tv-ledger"><span>Annual debt service</span><b>−$15,867</b></div><div class="tv-ledger total"><span>Annual cash flow</span><b>$5,143</b></div></div>`,
  },
  {
    eyebrow: 'Step 3 · Decide',
    title: 'Know exactly what to offer.',
    body: 'Set the return you want and the <b>Offer calculator</b> works out your highest price. Before you commit, check the downside case, the 10-year projection and comparable sales.',
    visual: `<div class="tv-offer"><div class="tv-offer-card"><small>Minimum cash-on-cash</small><div class="tv-input">8 %</div><b>$243,000</b><em>$22,000 below asking</em></div><svg viewBox="0 0 200 122" class="tv-spark" aria-hidden="true"><polyline points="10,90 40,84 70,76 100,66 130,54 160,40 190,24" class="l1"/><polyline points="10,98 40,95 70,91 100,86 130,80 160,73 190,64" class="l2"/><text x="10" y="114">Equity and value grow over 10 years</text></svg></div>`,
  },
  {
    eyebrow: 'Step 4 · Track',
    title: 'Keep every deal moving.',
    body: 'Drag cards across the <b>Pipeline</b> as a deal progresses. Add <b>next actions</b> with due dates so nothing slips, and match properties to the investors you work with.',
    visual: `<div class="tv-kanban">${[['New lead', ['715 Linden Ln', '480 Birch Ave']], ['Analyzing', ['248 Maple Grove']], ['Offer', ['92 Hawthorn Ct']], ['Closed', ['53 Oakridge Dr']]].map(([h, cards], i) => `<div class="tv-col"><small>${h}</small>${cards.map(c => `<div class="tv-card ${i === 1 ? 'lift' : ''}">${c}</div>`).join('')}</div>`).join('')}<div class="tv-task">${ico('calendar')}<span>Verify the rent roll</span><em>Due today</em></div></div>`,
  },
  {
    eyebrow: 'Step 5 · Share & own',
    title: 'Share the deal, then track what you own.',
    body: 'Send a one-page <b>deal brief</b> to a partner or lender. After you close, the <b>Portfolio</b> compares what you forecast with what the property actually earns.',
    visual: `<div class="tv-share"><div class="tv-brief"><img src="${img(1)}" alt=""><b>248 Maple Grove</b><i></i><i></i><i class="s"></i><div class="tv-mini"><span>$429</span><span>6.0%</span><span>8.6%</span></div></div><div class="tv-port"><small>Actual vs forecast</small><b>+$471/mo</b><div class="tv-bars"><span style="height:46%"></span><span class="on" style="height:78%"></span></div><em>Forecast · Actual</em></div></div>`,
  },
  {
    eyebrow: 'You’re ready',
    title: 'Start with the examples or your own deal.',
    body: 'The sample workspace has six fictional properties to explore. What you enter is saved in this browser. Back it up from <b>Workspace &amp; data</b>. Press <kbd>⌘K</kbd> to find anything, and reopen this tour from the sidebar at any time.',
    visual: `<div class="tv-hero small"><img src="${img(3)}" alt=""></div>`,
    final: true,
  },
];

let index = 0;

function seen() { try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked */ } }

export function maybeShowTour() {
  let done = false;
  try { done = !!localStorage.getItem(KEY); } catch { done = false; }
  if (!done) tour();
}

export function tour(start = 0) {
  index = start;
  const d = $('#tour');
  draw();
  if (!d.open) d.showModal();
  d.oncancel = e => { e.preventDefault(); finish(); };
  d.onclick = e => {
    const b = e.target.closest('[data-tour]');
    if (!b) return;
    const act = b.dataset.tour;
    if (act === 'next') go(index + 1);
    else if (act === 'back') go(index - 1);
    else if (act === 'dot') go(Number(b.dataset.i));
    else if (act === 'skip') finish();
    else if (act === 'explore') finish();
    else if (act === 'add') { finish(); document.querySelector('[data-action="new-property"]')?.click(); }
  };
  let x0 = null;
  d.ontouchstart = e => { x0 = e.touches[0].clientX; };
  d.ontouchend = e => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) go(index + (dx < 0 ? 1 : -1));
  };
  d.onkeydown = e => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(index + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(index - 1); }
  };
}

function go(i) {
  if (i >= SLIDES.length) return finish();
  index = Math.max(0, i);
  draw();
}

function finish() { seen(); $('#tour').close(); }

function draw() {
  const s = SLIDES[index], last = index === SLIDES.length - 1;
  $('#tour').innerHTML = `<div class="tour" aria-roledescription="carousel"><div class="tour-visual">${s.visual}</div>
  <div class="tour-copy"><div class="tour-top"><span class="eyebrow">${s.eyebrow}</span><button class="text-button tour-skip" data-tour="skip">${last ? 'Close' : 'Skip tour'}</button></div>
  <h2 id="tour-title">${s.title}</h2><p>${s.body}</p>
  <div class="tour-nav"><div class="tour-dots" role="tablist">${SLIDES.map((_, i) => `<button role="tab" aria-label="Slide ${i + 1} of ${SLIDES.length}" aria-selected="${i === index}" class="${i === index ? 'on' : ''}" data-tour="dot" data-i="${i}"></button>`).join('')}</div>
  <div class="button-row">${index && !s.final ? `<button class="button" data-tour="back">Back</button>` : ''}${s.final ? `<button class="button" data-tour="explore">Explore examples</button><button class="button primary" data-tour="add">${ico('plus')}Add my first property</button>` : `<button class="button primary" data-tour="next">${index ? 'Next' : 'Show me around'}${ico('arrow')}</button>`}</div></div>
  <p class="tour-count micro muted">${index + 1} of ${SLIDES.length}<span class="hide-sm"> · use ← → keys</span></p></div></div>`;
  $('#tour').setAttribute('aria-labelledby', 'tour-title');
  $('#tour [data-tour="next"], #tour [data-tour="add"]')?.focus();
}
