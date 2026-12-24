// Booking flow engine. Steps (owner's order, 2026-12-07), with no payment step:
//   Your details -> About your call (skipped for a listed ?from= landing label) -> Pick a time -> Confirm (price screen,
//   acknowledgement, Turnstile, Book) -> Booked. Steps are named, not numbered, because the second one may be skipped.
// Talks to /api/booking/slots and /api/booking/create. Keeps everything in memory only: nothing is stored in the browser.
// track('booking_confirmed') fires only after the server has said the booking is confirmed.
import { track } from '../lib/track';
import { tagsFromSearch } from '../data/bookingTags';
import type { BookingPageView } from '../data/bookingSources';

interface Question { id: string; label: string; help?: string; type: 'text' | 'textarea' | 'select'; required: boolean; maxLength: number; options?: string[] }
interface Copy {
  stepLabels: Record<'details' | 'issue' | 'time' | 'confirm', string>;
  intro: string;
  questions: { heading: string; lead: string };
  details: { heading: string; lead: string };
  promo: { heading: string; normalPrice: string; promoLabel: string; total: string; body: string; bodyNoPrice: string; acknowledge: string; acknowledgeError: string };
  time: { heading: string; lead: string; empty: string };
  confirmed: { heading: string; emailSent: string; emailNotSent: string };
  errors: Record<'unavailable' | 'slotTaken' | 'tooMany' | 'check' | 'robot' | 'busy', string>;
}
interface Data { copy: Copy; questions: Question[]; sources: string[]; views: Record<string, BookingPageView>; siteKey: string; email: string; draft: boolean }
type Step = 'details' | 'issue' | 'time' | 'confirm' | 'done';
interface Day { date: string; slots: string[] }
interface Slots { timeZone: string; slotMinutes: number; days: Day[] }
interface Confirmed { start: string; end: string; meetUrl: string | null; emailed: boolean; replay: boolean }

declare global {
  interface Window {
    turnstile?: { render(el: HTMLElement, opts: Record<string, unknown>): string; reset(id?: string): void; remove(id?: string): void };
  }
}

const dataEl = document.getElementById('bk-data');
const app = document.getElementById('bk-app');

if (dataEl && app) {
  const { copy, questions, sources, views, siteKey, email: supportEmail, draft } = JSON.parse(dataEl.textContent || '{}') as Data;
  const mailto = `mailto:${supportEmail}?subject=Book%20a%20call`;
  // The landing page the visitor came from, only if it is a listed label. Anything else in the address is dropped here.
  const fromParam = new URLSearchParams(location.search).get('from') ?? '';
  const from = sources.includes(fromParam) ? fromParam : '';
  // Some landing pages change the words around the booking (bookingSources.ts, "page"). The page is built once for everyone, so it happens here.
  const view = from ? views[from] : undefined;
  if (view) {
    const intro = document.getElementById('bk-intro');
    if (intro) intro.textContent = view.intro;
    if (view.hideGovernmentTips) document.getElementById('bk-gov-tips')?.remove();
  }
  // Campaign tags from the address (bookingTags.ts). A tagged visitor, by label or by tag, is not asked the question.
  const utm = tagsFromSearch(location.search);
  const tagged = Boolean(from) || Object.keys(utm).length > 0;
  const steps: Exclude<Step, 'done'>[] = tagged ? ['details', 'time', 'confirm'] : ['details', 'issue', 'time', 'confirm'];
  const prev = (step: Step): Step => steps[Math.max(0, steps.indexOf(step as Exclude<Step, 'done'>) - 1)];

  const S = {
    step: 'details' as Step,
    answers: {} as Record<string, string>,
    name: '', email: '', company: '', website: '', ack: false,
    slots: null as Slots | null,
    page: -1, // which group of days the calendar shows; -1 = choose on first draw
    slot: '',
    token: '',
    // Random key for this booking, kept in memory only. It is sent with every attempt so a retry finds its own booking.
    retryKey: '',
    busy: false,
    tracked: false,
    confirmed: null as Confirmed | null,
    errors: {} as Record<string, string>,
    alert: '',
    slotsError: false,
  };
  let widgetId = '';

  const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
  const $ = <T extends HTMLElement>(sel: string) => app.querySelector<T>(sel);
  const err = (key: string) => (S.errors[key] ? `<p class="bk-err" id="e-${key}">${esc(S.errors[key])}</p>` : `<p class="bk-err" id="e-${key}"></p>`);
  const inv = (key: string) => (S.errors[key] ? ` aria-invalid="true" aria-describedby="e-${key}"` : '');

  const stepsHtml = () => {
    const at = steps.indexOf(S.step as Exclude<Step, 'done'>);
    return `<ol class="bk-steps" aria-label="Progress">${steps
      .map((name, i) => `<li${i === at ? ' aria-current="step"' : ''}${i < at ? ' data-done="true"' : ''}><span aria-hidden="true">${i < at ? '&#10003;' : i + 1}</span>${esc(copy.stepLabels[name])}</li>`)
      .join('')}</ol>`;
  };
  const alertHtml = () => (S.alert ? `<div class="bk-alert" role="alert">${esc(S.alert)} <a href="${mailto}">${esc(supportEmail)}</a></div>` : '');
  const alertPlain = () => (S.alert ? `<div class="bk-alert" role="alert">${esc(S.alert)}</div>` : '');
  const draftHtml = () => (draft ? `<p class="bk-draft">Draft: the wording and questions in this booking flow are placeholders while it is tested.</p>` : '');

  function show(html: string) {
    app!.innerHTML = `<div class="bk-screen">${draftHtml()}${S.step !== 'done' ? stepsHtml() : ''}${html}</div>`;
    const h = $<HTMLElement>('h3.bk-h');
    if (h) { h.tabIndex = -1; h.focus({ preventScroll: false }); }
  }

  /* ---------- About your call (questions) ---------- */
  function fieldHtml(q: Question): string {
    const id = `q_${q.id}`;
    const value = S.answers[q.id] ?? '';
    const label = `<label for="${id}">${esc(q.label)}${q.required ? '' : ' <span class="bk-help">(optional)</span>'}${q.help ? `<span class="bk-help">${esc(q.help)}</span>` : ''}</label>`;
    let control = '';
    if (q.type === 'textarea') control = `<textarea id="${id}" maxlength="${q.maxLength}"${inv(id)}>${esc(value)}</textarea>`;
    else if (q.type === 'select') control = `<select id="${id}"${inv(id)}><option value="">Choose one</option>${(q.options ?? []).map((o) => `<option${o === value ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else control = `<input type="text" id="${id}" maxlength="${q.maxLength}" value="${esc(value)}"${inv(id)}>`;
    return `<div class="bk-field">${label}${control}${err(id)}</div>`;
  }

  function renderQuestions() {
    show(`
      <h3 class="bk-h" style="font-size:1.5rem">${esc(copy.questions.heading)}</h3>
      <p class="bk-lead">${esc(copy.questions.lead)}</p>
      <form id="bk-f0" novalidate>${questions.map(fieldHtml).join('')}
        <div class="bk-row"><button type="button" class="btn-secondary" id="bk-back">Back</button><button type="submit" class="btn-primary">Pick a time</button></div>
      </form>`);
    $('#bk-back')!.addEventListener('click', () => { readQuestions(); S.errors = {}; S.step = 'details'; renderDetails(); });
    $<HTMLFormElement>('#bk-f0')!.addEventListener('submit', (e) => {
      e.preventDefault();
      S.errors = {};
      readQuestions();
      for (const q of questions) if (q.required && !S.answers[q.id]) S.errors[`q_${q.id}`] = 'This question needs an answer.';
      if (Object.keys(S.errors).length) { renderQuestions(); focusFirstError(); return; }
      S.step = 'time'; S.alert = ''; void renderTime();
    });
  }
  function readQuestions() {
    for (const q of questions) {
      const el = $<HTMLInputElement>(`#q_${q.id}`);
      if (el) S.answers[q.id] = el.value.trim();
    }
  }

  /* ---------- Your details ---------- */
  function renderDetails() {
    show(`
      <h3 class="bk-h" style="font-size:1.5rem">${esc(copy.details.heading)}</h3>
      <p class="bk-lead">${esc(copy.details.lead)}</p>
      <form id="bk-f1" novalidate>
        <div class="bk-field"><label for="d-name">Your name</label><input type="text" id="d-name" autocomplete="name" maxlength="120" value="${esc(S.name)}"${inv('name')}>${err('name')}</div>
        <div class="bk-field"><label for="d-email">Email address</label><input type="email" id="d-email" autocomplete="email" maxlength="254" value="${esc(S.email)}"${inv('email')}>${err('email')}</div>
        <div class="bk-field"><label for="d-company">Company <span class="bk-help">(optional)</span></label><input type="text" id="d-company" autocomplete="organization" maxlength="160" value="${esc(S.company)}"></div>
        <div class="bk-hp" aria-hidden="true"><label for="d-web">Leave this empty</label><input type="text" id="d-web" tabindex="-1" autocomplete="off" value="${esc(S.website)}"></div>
        <p class="bk-small">We use these details to book and run the call. See our <a href="/privacy/">privacy policy</a>.</p>
        <div class="bk-row"><button type="submit" class="btn-primary">Next</button></div>
      </form>`);
    $<HTMLFormElement>('#bk-f1')!.addEventListener('submit', (e) => {
      e.preventDefault();
      readDetails();
      S.errors = {};
      if (!S.name) S.errors.name = 'Enter your name.';
      if (!/^[^\s@<>",;()\\]+@[^\s@<>",;()\\]+\.[^\s@<>",;()\\]{2,}$/.test(S.email) || S.email.includes('..')) S.errors.email = 'Enter a valid email address.';
      if (Object.keys(S.errors).length) { renderDetails(); focusFirstError(); return; }
      S.alert = '';
      if (tagged) { S.step = 'time'; void renderTime(); } else { S.step = 'issue'; renderQuestions(); }
    });
  }
  function readDetails() {
    S.name = ($<HTMLInputElement>('#d-name')?.value ?? S.name).trim();
    S.email = ($<HTMLInputElement>('#d-email')?.value ?? S.email).trim();
    S.company = ($<HTMLInputElement>('#d-company')?.value ?? S.company).trim();
    S.website = $<HTMLInputElement>('#d-web')?.value ?? S.website;
  }

  /* ---------- Pick a time ---------- */
  const zone = () => S.slots?.timeZone ?? 'America/Toronto';
  const fmt = {
    day: (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone(), weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(iso)),
    dayLong: (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone(), weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(iso)),
    time: (iso: string, tz?: string) => new Intl.DateTimeFormat('en-CA', { timeZone: tz ?? zone(), hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)).replace(/\s?([ap])\.?m\.?/i, (_m, x: string) => ` ${x.toLowerCase()}.m.`),
  };
  const visitorZone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { return zone(); } };
  const labelFor = (iso: string) => {
    const mine = visitorZone();
    const main = `${fmt.dayLong(iso)}, ${fmt.time(iso)} Eastern Time`;
    return mine !== zone() && new Intl.DateTimeFormat('en-CA', { timeZone: mine, timeZoneName: 'short' }).format(new Date(iso)) ? `${main} (${fmt.time(iso, mine)} your time)` : main;
  };

  async function renderTime() {
    show(`<h3 class="bk-h" style="font-size:1.5rem">${esc(copy.time.heading)}</h3><p class="bk-lead">${esc(copy.time.lead)}</p><p id="bk-load" class="bk-small">Loading open times...</p>`);
    if (!S.slots || S.slotsError) await loadSlots();
    drawTime();
  }

  async function loadSlots() {
    S.slotsError = false;
    try {
      const res = await fetch('/api/booking/slots', { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(String(res.status));
      S.slots = (await res.json()) as Slots;
      if (S.slot && !S.slots.days.some((d) => d.slots.includes(S.slot))) S.slot = '';
    } catch {
      S.slotsError = true;
    }
  }

  function drawTime() {
    if (S.slotsError || !S.slots) {
      S.alert = copy.errors.unavailable;
      show(`<h3 class="bk-h" style="font-size:1.5rem">${esc(copy.time.heading)}</h3>${alertHtml()}<div class="bk-row"><button type="button" class="btn-secondary" id="bk-back">Back</button><button type="button" class="btn-primary" id="bk-retry">Try again</button></div>`);
      $('#bk-back')!.addEventListener('click', goBackFromTime);
      $('#bk-retry')!.addEventListener('click', () => { S.alert = ''; void renderTime(); });
      return;
    }
    const days = S.slots.days;
    if (days.length === 0) {
      show(`<h3 class="bk-h" style="font-size:1.5rem">${esc(copy.time.heading)}</h3><p>${esc(copy.time.empty)}</p><div class="bk-row"><a class="btn-primary" href="${mailto}">Email to book a call</a></div>`);
      return;
    }
    show(`
      <h3 class="bk-h" style="font-size:1.5rem">${esc(copy.time.heading)}</h3>
      <p class="bk-lead">${esc(copy.time.lead)}</p>
      ${alertPlain()}
      <div id="bk-cal"></div>
      <p class="bk-chosen" id="bk-chosen">${S.slot ? esc(labelFor(S.slot)) : ''}</p>
      ${err('slot')}
      <div class="bk-row"><button type="button" class="btn-secondary" id="bk-back">Back</button><button type="button" class="btn-primary" id="bk-next">Next</button></div>`);
    drawCalendar();
    $('#bk-back')!.addEventListener('click', goBackFromTime);
    $('#bk-next')!.addEventListener('click', () => {
      if (!S.slot) { $('#e-slot')!.textContent = 'Pick a time.'; return; }
      S.alert = ''; S.errors = {}; S.step = 'confirm'; renderConfirm();
    });
  }
  function goBackFromTime() {
    S.alert = ''; S.errors = {}; S.step = prev('time');
    if (S.step === 'issue') renderQuestions(); else renderDetails();
  }

  /* ---------- Confirm: the price screen, then Book ---------- */
  function renderConfirm() {
    const p = copy.promo;
    show(`
      <h3 class="bk-h" style="font-size:1.5rem">${esc(p.heading)}</h3>
      ${alertPlain()}
      <p class="bk-when">${esc(labelFor(S.slot))}</p>
      <div class="bk-promo">
        ${view?.hideNormalPrice ? '' : `<div><s>${esc(p.normalPrice)}</s><strong>${esc(p.promoLabel)}</strong></div>`}
        <p><strong>${esc(p.total)}</strong></p>
        <p>${esc(view?.hideNormalPrice ? p.bodyNoPrice : p.body)}</p>
        <label class="bk-check" for="d-ack"><input type="checkbox" id="d-ack"${S.ack ? ' checked' : ''}${inv('ackPromo')}><span>${esc(p.acknowledge)}</span></label>
        ${err('ackPromo')}
      </div>
      <div id="bk-ts" class="bk-turnstile"></div>
      ${err('turnstile')}
      <div class="bk-row"><button type="button" class="btn-secondary" id="bk-back">Back</button><button type="button" class="btn-primary" id="bk-book">Book this time</button></div>`);
    $<HTMLInputElement>('#d-ack')!.addEventListener('change', (e) => { S.ack = (e.target as HTMLInputElement).checked; });
    $('#bk-back')!.addEventListener('click', () => { S.alert = ''; S.errors = {}; S.step = 'time'; drawTime(); });
    $('#bk-book')!.addEventListener('click', () => void submit());
    mountTurnstile();
  }

  /* Calendar view: one column per business day, times listed down each column, like a page of a desk calendar.
     Wide screens show a working week (the first page starts on the first open day); narrow screens show 3 or 2 days. */
  const DAY_MS = 86_400_000;
  const ymdMs = (ymd: string) => Date.parse(`${ymd}T12:00:00Z`);
  const colHead = (ymd: string, style: 'short' | 'long') =>
    new Intl.DateTimeFormat('en-CA', style === 'short' ? { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' } : { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }).format(ymdMs(ymd));
  const perPage = () => { const w = app!.clientWidth; return w >= 560 ? 5 : w >= 380 ? 3 : 2; };
  function calendarPages(): { date: string; slots: string[] }[][] {
    const days = S.slots?.days ?? [];
    if (!days.length) return [];
    const open = new Map(days.map((d) => [d.date, d.slots]));
    const all: { date: string; slots: string[] }[] = [];
    // Every weekday between the first and last open day, so a fully booked day shows as an empty column, as on a calendar.
    for (let t = ymdMs(days[0].date); t <= ymdMs(days[days.length - 1].date); t += DAY_MS) {
      const wd = new Date(t).getUTCDay();
      if (wd === 0 || wd === 6) continue;
      const date = new Date(t).toISOString().slice(0, 10);
      all.push({ date, slots: open.get(date) ?? [] });
    }
    const n = perPage();
    const pages: { date: string; slots: string[] }[][] = [];
    for (const d of all) {
      const last = pages[pages.length - 1];
      const newWeek = n === 5 && last && new Date(ymdMs(d.date)).getUTCDay() === 1;
      if (!last || last.length >= n || newWeek) pages.push([d]); else last.push(d);
    }
    return pages;
  }
  let lastPerPage = 0;
  function drawCalendar() {
    const host = $<HTMLElement>('#bk-cal');
    if (!host) return;
    const pages = calendarPages();
    lastPerPage = perPage();
    if (S.page < 0 || S.page >= pages.length) {
      const withSlot = S.slot ? pages.findIndex((p) => p.some((d) => d.slots.includes(S.slot))) : -1;
      S.page = withSlot >= 0 ? withSlot : 0;
    }
    const page = pages[S.page] ?? [];
    const range = page.length ? `${colHead(page[0].date, 'short')} to ${colHead(page[page.length - 1].date, 'short')}` : '';
    host.innerHTML = `
      <div class="bk-cal-nav">
        <button type="button" class="btn-secondary bk-cal-prev" ${S.page === 0 ? 'disabled' : ''} aria-label="Earlier days">&larr; Earlier</button>
        <p class="bk-cal-range" aria-live="polite">${esc(range)}</p>
        <button type="button" class="btn-secondary bk-cal-next" ${S.page >= pages.length - 1 ? 'disabled' : ''} aria-label="Later days">Later &rarr;</button>
      </div>
      <div class="bk-cal" style="--bk-cols:${lastPerPage}">
        ${page.map((d) => `
          <div class="bk-col" role="group" aria-label="${esc(colHead(d.date, 'long'))}">
            <p class="bk-col-head"><span>${esc(colHead(d.date, 'short').split(',')[0])}</span>${esc(colHead(d.date, 'short').split(', ').slice(1).join(', '))}</p>
            ${d.slots.length ? `<ul class="bk-col-times">${d.slots.map((s) => `<li><button type="button" class="bk-time" data-slot="${s}" aria-pressed="${s === S.slot}" aria-label="${esc(colHead(d.date, 'long'))}, ${esc(fmt.time(s))}">${esc(fmt.time(s))}</button></li>`).join('')}</ul>` : `<p class="bk-col-none">No open times</p>`}
          </div>`).join('')}
      </div>`;
    host.querySelector<HTMLButtonElement>('.bk-cal-prev')!.addEventListener('click', () => { S.page -= 1; drawCalendar(); });
    host.querySelector<HTMLButtonElement>('.bk-cal-next')!.addEventListener('click', () => { S.page += 1; drawCalendar(); });
    host.querySelectorAll<HTMLButtonElement>('.bk-time').forEach((b) =>
      b.addEventListener('click', () => {
        S.slot = b.dataset.slot!; S.errors = {};
        host.querySelectorAll<HTMLButtonElement>('.bk-time').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        $('#bk-chosen')!.textContent = labelFor(S.slot);
        $('#e-slot')!.textContent = '';
      }));
  }
  // A phone turned sideways (or a wider or narrower window) changes how many days fit: redraw, keeping the chosen time in view.
  // Watches the booking box itself. (No CSS class names in this comment: the site's stylesheet scans source text.)
  let sizeTimer = 0;
  new ResizeObserver(() => {
    clearTimeout(sizeTimer);
    sizeTimer = window.setTimeout(() => { if (S.step === 'time' && $('#bk-cal') && perPage() !== lastPerPage) { S.page = -1; drawCalendar(); } }, 150);
  }).observe(app);

  function mountTurnstile() {
    const host = $<HTMLElement>('#bk-ts');
    if (!host) return;
    const render = () => {
      if (!window.turnstile || !host.isConnected) return;
      S.token = '';
      widgetId = window.turnstile.render(host, {
        sitekey: siteKey,
        callback: (t: string) => { S.token = t; S.errors.turnstile = ''; const e = $('#e-turnstile'); if (e) e.textContent = ''; },
        'expired-callback': () => { S.token = ''; },
        'error-callback': () => { S.token = ''; },
      });
    };
    if (window.turnstile) { render(); return; }
    if (!document.getElementById('bk-ts-script')) {
      const s = document.createElement('script');
      s.id = 'bk-ts-script';
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.onload = render;
      s.onerror = () => { S.alert = copy.errors.unavailable; };
      document.head.appendChild(s);
    } else {
      document.getElementById('bk-ts-script')!.addEventListener('load', render, { once: true });
    }
  }

  function resetTurnstile() { S.token = ''; try { window.turnstile?.reset(widgetId || undefined); } catch { /* the widget is gone */ } }

  async function submit() {
    if (S.busy) return;
    S.errors = {};
    $('#e-ackPromo')!.textContent = ''; $('#e-turnstile')!.textContent = '';
    S.ack = $<HTMLInputElement>('#d-ack')?.checked ?? S.ack;
    if (!S.ack) { $('#e-ackPromo')!.textContent = copy.promo.acknowledgeError; $<HTMLInputElement>('#d-ack')?.focus(); return; }
    if (!S.token) { $('#e-turnstile')!.textContent = copy.errors.robot; return; }
    const btn = $<HTMLButtonElement>('#bk-book')!;
    if (!S.retryKey) { const b = crypto.getRandomValues(new Uint8Array(16)); S.retryKey = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
    S.busy = true; btn.disabled = true; btn.textContent = 'Booking...';
    let status = 0;
    let out: Record<string, any> = {};
    try {
      const res = await fetch('/api/booking/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ name: S.name, email: S.email, company: S.company, answers: tagged ? {} : S.answers, from, utm, slot: S.slot, ackPromo: S.ack, turnstileToken: S.token, website: S.website, retryKey: S.retryKey }),
      });
      status = res.status;
      out = await res.json().catch(() => ({}));
    } catch {
      status = 0;
    }
    S.busy = false;

    if (status === 200 && out.ok) {
      S.confirmed = out as unknown as Confirmed;
      S.retryKey = ''; // a booking made later on this page is a new booking
      S.step = 'done';
      renderDone();
      if (!S.tracked) {
        S.tracked = true;
        // from is a listed label or empty, and utm holds only tags that passed bookingTags.ts: never raw address text.
        // The tags say which campaign and email version produced the booking. track() sends nothing without consent.
        track('booking_confirmed', { lang: 'en', hours_ahead: Math.max(0, Math.round((Date.parse(S.confirmed.start) - Date.now()) / 3_600_000)), from: from || 'none', ...utm });
      }
      return;
    }

    resetTurnstile();
    if (status === 400 && out.error === 'invalid' && out.fields) {
      S.errors = out.fields;
      const keys = Object.keys(out.fields);
      S.alert = copy.errors.check;
      if (keys.some((k) => ['name', 'email'].includes(k))) { S.step = 'details'; renderDetails(); }
      else if (keys.some((k) => k.startsWith('q_')) && !tagged) { S.step = 'issue'; renderQuestions(); }
      else if (keys.includes('slot')) { S.step = 'time'; S.slot = ''; void renderTime(); }
      else renderConfirm();
      focusFirstError();
      return;
    }
    if (status === 409 && out.error === 'slot_unavailable') { S.alert = copy.errors.slotTaken; S.slot = ''; S.step = 'time'; S.page = -1; await loadSlots(); drawTime(); return; }
    if (status === 409 && out.error === 'in_progress') S.alert = copy.errors.busy;
    else if (status === 429) S.alert = copy.errors.tooMany;
    else if (status === 400 && out.error === 'turnstile_failed') S.alert = copy.errors.robot;
    else S.alert = copy.errors.unavailable;
    renderConfirm();
  }

  /* ---------- Step 4: booked ---------- */
  function renderDone() {
    const c = S.confirmed!;
    show(`
      <div class="bk-done">
        <h3 class="bk-h" style="font-size:1.5rem">${esc(copy.confirmed.heading)}</h3>
        <p class="bk-when">${esc(labelFor(c.start))}</p>
        ${c.meetUrl ? `<p>Video link: <a href="${esc(c.meetUrl)}" rel="noopener">${esc(c.meetUrl)}</a></p>` : ''}
        <p>${esc(c.emailed ? copy.confirmed.emailSent : copy.confirmed.emailNotSent)}</p>
        <p class="bk-small">Need to change the time? Reply to the confirmation email or write to <a href="${mailto}">${esc(supportEmail)}</a>.</p>
      </div>`);
  }

  function focusFirstError() {
    const bad = app!.querySelector<HTMLElement>('[aria-invalid="true"]');
    bad?.focus();
  }

  /* ---------- Start ---------- */
  if (!siteKey) {
    // No Turnstile key in this build: the server would refuse every booking, so do not pretend it works.
    S.alert = copy.errors.unavailable;
    app.innerHTML = `${draftHtml()}<p>${esc(copy.intro)}</p>${alertHtml()}`;
  } else {
    renderDetails();
  }
}
