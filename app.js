{
Object.hasOwn ??= (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const main = $('#main'), order = ['existing', 'hosted', 'dedicated'];
const say = t => { const l = $('#live'); l.textContent = ''; setTimeout(() => l.textContent = t, 30); };   // for screen readers

/* ---------- dates, as local YYYY-MM-DD ---------- */
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addD = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
const addM = (s, n) => { const d = at(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
const fmt = s => s ? at(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'open';
const span = b => b.from && b.to ? Math.round((at(b.to) - at(b.from)) / 864e5) + 1 : 0;
const isDate = s => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(at(s));

/* ---------- state, kept in this browser only ----------
   edit  = the brief being filled in
   brief = the brief that was submitted; results, offers and compare only read this one */
const KEY = 'orbitlane-prototype-2';
const period0 = days => { const from = addM(today(), 3); return { from, to: addD(from, days - 1) }; };
const fresh = () => ({ need: '', text: '', read: '', got: [], hw: '', size: '', power: '', every: 'weekly', days: 90, budget: 250000, start: 18, region: 'Any', touched: false, ...period0(90) });
const blank = () => ({ edit: fresh(), brief: null, compare: [], requests: [], listings: [], draft: { kind: 'hosted' }, me: {}, filters: { q: '', r: '', n: '', s: 'price' }, origin: '' });
const typeOf = r => r.id === 'brief' || r.id === 'study' ? r.id : 'offer';
function cleanBrief(o) {
  const b = { ...fresh(), ...(o || {}) }, f = fresh(), T = today();
  for (const [k, set] of [['need', NEEDS], ['size', SIZES], ['power', POWERS], ['every', EVERY], ['hw', HARDWARE]]) if (!Object.hasOwn(set, b[k])) b[k] = f[k];
  for (const [k, lo, hi] of [['days', 10, 365], ['budget', 1000, 1e9], ['start', 1, 36]]) if (!(b[k] >= lo && b[k] <= hi)) b[k] = f[k];
  if (!['Any', 'Europe', 'North America'].includes(b.region)) b.region = 'Any';
  if (!(isDate(b.from) && isDate(b.to) && b.from >= T && b.to >= b.from)) Object.assign(b, period0(NEEDS[b.need]?.days || 90));
  b.text = String(b.text ?? '').slice(0, 600); if (!Array.isArray(b.got)) b.got = [];
  return b;
}
function load(raw) {
  const s = blank(); let o; try { o = JSON.parse(raw); } catch (e) {}
  if (!o || typeof o !== 'object') return s;
  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {}, arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
  s.edit = cleanBrief(o.edit); s.brief = o.brief && Object.hasOwn(NEEDS, o.brief.need) ? cleanBrief(o.brief) : null;
  if (s.brief && NEEDS[s.brief.need].own && !(s.brief.size && s.brief.power)) s.brief = null;
  s.compare = Array.isArray(o.compare) ? [...new Set(o.compare)].filter(id => OFFERS.some(x => x.id === id)).slice(0, 3) : [];
  s.requests = arr(o.requests).filter(r => r.no && (OFFERS.some(x => x.id === r.id) || ['brief', 'study'].includes(r.id))).map(r => ({ ...r, stage: Math.max(0, Math.min(STAGES[typeOf(r)].length - 1, r.stage | 0)) }));
  s.listings = arr(o.listings); s.draft = { kind: 'hosted', ...obj(o.draft) }; if (!Object.hasOwn(LISTING, s.draft.kind)) s.draft.kind = 'hosted';
  s.me = obj(o.me); s.filters = { ...s.filters, ...obj(o.filters) }; s.origin = String(o.origin || '');
  return s;
}
let S = blank();
try { S = load(localStorage.getItem(KEY)); localStorage.removeItem('orbitlane-prototype-1'); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let cur = location.hash.slice(1) || 'home', step = 1, searching = false, timer = 0, sent = null, gone = null, tried = false;

/* ---------- price and matching ---------- */
const commission = price => Math.max(price * FEE / 100, MIN_FEE);
const feeNote = price => price * FEE / 100 < MIN_FEE ? 'minimum fee' : `${FEE}%`;
const feeText = `${FEE}%${MIN_FEE ? `, at least ${usd(MIN_FEE)}` : ''}`;
const total = o => o.price + commission(o.price);
const byId = id => OFFERS.find(o => o.id === id);
const own = b => !!NEEDS[b.need]?.own;
const free = b => b.need === 'other';                 // no category: we match the brief by hand
const once = b => !own(b) && !free(b) && b.every === 'once';
const active = () => S.brief && !free(S.brief) ? S.brief : null;   // submitted brief that can be matched
const inMonths = n => at(addM(today(), n)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
// Own hardware: duration in days plus a deadline in months. Everything else: a window (once) or a period (weekly, daily).
const term = b => own(b) ? { days: b.days, by: addM(today(), b.start) } : once(b) ? { days: 1, by: b.to } : { days: span(b), by: b.from };
const when = b => own(b) ? `in orbit within ${plural(b.start, 'month')}, for ${b.days} days` : `${once(b) ? 'between' : 'from'} ${fmt(b.from)} ${once(b) ? 'and' : 'to'} ${fmt(b.to)}`;
const rank = { once: 0, weekly: 1, daily: 2 };
function checks(o, b) {
  if (!o.uses.includes(b.need)) return [{ k: 'Need', ok: false, t: `Not made for “${NEEDS[b.need].n}”` }];
  if (own(b) && o.route === 'existing') return [{ k: 'Hardware', ok: false, t: 'Your own hardware has to fly' }];
  const c = [], { days, by } = term(b), ready = addM(today(), o.lead), alt = NEEDS[b.need].alt;
  if (own(b)) {
    c.push({ k: 'Mass', ok: o.kg >= SIZES[b.size].kg, t: `${o.kg} kg possible, you need ${SIZES[b.size].kg} kg` });
    c.push({ k: 'Power', ok: o.w >= POWERS[b.power].w, t: `${o.w} W available, you need ${POWERS[b.power].w} W` });
  } else if (o.route === 'existing') {
    c.push({ k: 'How often', ok: rank[o.every] >= rank[b.every], t: `${EVERY[o.every]} possible, you asked for ${EVERY[b.every].toLowerCase()}` });
  }
  if (alt) c.push({ k: 'Orbit', ok: o.alt >= alt[0] && o.alt <= alt[1], t: `${o.alt} km, your need calls for ${alt[0]} to ${alt[1]} km` });
  if (!once(b)) c.push({ k: 'Duration', ok: o.days >= days, t: `${o.days} days included, you need ${days}` });
  c.push({ k: 'Start', ok: ready <= by, t: own(b) ? `Ready in ${plural(o.lead, 'month')}, you allow ${b.start}` : `Ready from ${fmt(ready)}, ${once(b) ? 'your window ends' : 'you want to start'} ${fmt(by)}` });
  c.push({ k: 'Budget', ok: total(o) <= b.budget, t: `${usd(total(o))} in total, your limit is ${usd(b.budget)}` });
  if (b.region !== 'Any') c.push({ k: 'Region', ok: o.region === b.region, t: `Provider in ${o.region}, you asked for ${b.region}` });
  return c;
}
const misses = (o, b) => checks(o, b).filter(x => !x.ok);
function match(b) {
  const list = OFFERS.filter(o => o.uses.includes(b.need)).map(o => ({ o, miss: misses(o, b) }));
  const inRegion = m => m.miss.some(x => x.k === 'Region') ? 1 : 0;
  return {
    fits: list.filter(m => !m.miss.length).sort((a, z) => total(a.o) - total(z.o)),
    near: list.filter(m => m.miss.length && m.miss[0].k !== 'Hardware').sort((a, z) => inRegion(a) - inRegion(z) || a.miss.length - z.miss.length || total(a.o) - total(z.o))
  };
}
// Smallest change to the brief that makes one offer fit, or null if it cannot be made to fit.
function change(o, b) {
  const miss = misses(o, b).map(x => x.k), p = {}, say = [], ready = addM(today(), o.lead);
  if (miss.some(k => ['Need', 'Hardware', 'Mass', 'Power', 'Orbit'].includes(k))) return null;
  if (miss.includes('How often')) { p.every = o.every; say.push(`${EVERY[o.every].toLowerCase()} instead of ${EVERY[b.every].toLowerCase()}`); }
  if (own(b)) {
    if (miss.includes('Duration')) { p.days = o.days; say.push(`${o.days} days instead of ${b.days}`); }
    if (miss.includes('Start')) { p.start = o.lead; say.push(`${o.lead} months until start instead of ${b.start}`); }
  } else if (once(b)) {
    if (miss.includes('Start')) { p.to = ready; say.push(`a window until ${fmt(ready)}`); }
  } else {
    const days = Math.min(span(b), o.days), from = b.from > ready ? b.from : ready;
    if (miss.includes('Duration')) say.push(`${days} days instead of ${span(b)}`);
    if (miss.includes('Start')) say.push(`a start on ${fmt(from)}`);
    if (miss.includes('Duration') || miss.includes('Start')) Object.assign(p, { from, to: addD(from, days - 1) });
  }
  if (miss.includes('Budget')) { p.budget = Math.ceil(total(o) / 1000) * 1000; say.push(`a budget of ${usd(p.budget)}`); }
  if (miss.includes('Region')) { p.region = 'Any'; say.push(`a provider in ${o.region}`); }
  if (p.start > 36 || (p.to && p.to > addM(today(), 36)) || misses(o, { ...b, ...p }).length) return null;
  return { o, p, say, region: !!p.region };
}
function ways(b) {
  const all = match(b).near.map(m => change(m.o, b)).filter(Boolean).sort((a, z) => a.region - z.region || a.say.length - z.say.length || total(a.o) - total(z.o));
  const keep = all.filter(w => !w.region).slice(0, 2), give = all.filter(w => w.region).sort((a, z) => a.say.length - z.say.length || total(a.o) - total(z.o)).slice(0, b.region === 'Any' ? 0 : 1);
  return b.region === 'Any' ? all.slice(0, 3) : [...keep, ...give];
}
// [customer's words, requirement, value, brief step it comes from]
function spec(b) {
  const n = NEEDS[b.need]; if (!n) return [];
  const r = [];
  if (!free(b)) r.push([n.n, 'Orbit', n.orbit, 1]);
  if (b.text.trim()) r.push(['', 'In your words', b.text.trim(), 1]);
  if (free(b)) {
    r.push(['', 'Own hardware', HARDWARE[b.hw]?.spec || 'Not answered yet', 2], ['', 'Preferred period', `${fmt(b.from)} to ${fmt(b.to)}`, 2]);
  } else if (own(b)) {
    if (b.size) r.push([SIZES[b.size].n, 'Mass and volume', `Up to ${SIZES[b.size].kg} kg, ${SIZES[b.size].vol}`, 2]);
    if (b.power) r.push([POWERS[b.power].n, 'Power', `${POWERS[b.power].w} W on average`, 2]);
    r.push(['', 'Duration', `${b.days} days of operation`, 2]);
  } else {
    r.push([EVERY[b.every], 'How often', { once: 'A single recording', weekly: '7 days apart or less', daily: '24 hours apart or less' }[b.every], 2]);
    r.push(['', once(b) ? 'Possible dates' : 'Duration', once(b) ? `Any day from ${fmt(b.from)} to ${fmt(b.to)}` : `${fmt(b.from)} to ${fmt(b.to)}${span(b) > 0 ? `, ${plural(span(b), 'day')}` : ''}`, 2]);
  }
  if (!free(b)) r.push(['', 'Data', n.data, 2]);
  if (own(b)) r.push([`Within ${plural(b.start, 'month')}`, 'In orbit from', `${inMonths(b.start)} at the latest`, 3]);
  r.push(['', 'Budget', `${usd(b.budget)} in total, commission included`, 3]);
  if (b.region !== 'Any') r.push(['', 'Provider region', b.region, 3]);
  return r;
}

/* ---------- reading the free text ---------- */
function guess(text) {                                 // category that the words point to, or ''
  const t = text.toLowerCase(), sc = Object.entries(NEEDS).filter(([, n]) => n.words).map(([k, n]) => [k, n.words.reduce((a, w) => { const [x, p] = w.split(':'); return a + (new RegExp('(^|[^a-zäöü])' + x).test(t) ? +p : 0); }, 0)]).sort((a, b) => b[1] - a[1]);
  return sc[0][1] >= 2 && sc[0][1] > sc[1][1] ? sc[0][0] : '';
}
const WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
function readText(b) {                                 // takes over mass, power, duration and budget if they are written down
  if (b.text === b.read) return; b.read = b.text; b.got = [];
  const t = b.text.toLowerCase(), num = s => +s.replace(',', '.'), N = '(\\d+(?:[.,]\\d+)?)';
  let m;
  if (own(b)) {
    if ((m = t.match(new RegExp(N + '\\s*(kg|kilograms?|g|grams?)\\b')))) { const kg = num(m[1]) / (/^g/.test(m[2]) ? 1000 : 1), s = Object.keys(SIZES).find(k => SIZES[k].kg >= kg); b.size = s || 'suitcase'; b.got.push(m[0]); }
    if ((m = t.match(new RegExp(N + '\\s*(w|watts?)\\b')))) { const p = Object.keys(POWERS).find(k => POWERS[k].w >= num(m[1])); b.power = p || 'high'; b.got.push(m[0].replace(/w$/, 'W')); }
  }
  if ((m = t.match(new RegExp('(?:^|[^\\w.,])(?:(within|in|every|next|last|after|by|than)\\s+)?((\\d+|' + Object.keys(WORDS).join('|') + ')[\\s-]*(day|week|month|year)s?)\\b'))) && !m[1]) {   // “within 12 months” is a deadline, not a duration
    const d = (WORDS[m[3]] || +m[3]) * { day: 1, week: 7, month: 30, year: 365 }[m[4]];
    if (own(b)) b.days = Math.max(10, Math.min(365, Math.round(d / 5) * 5)); else if (d > 0 && d < 900) b.to = addD(b.from, d - 1);
    b.touched = true; b.got.push(m[2]);
  }
  if ((m = t.match(/(?:\$|usd\s?)\s?(\d[\d.,]*\d|\d)\s*(k|m|million|thousand)?\b/) || t.match(/(\d[\d.,]*\d|\d)\s*(k|m|million|thousand)?\s*(?:usd|dollars?|\$)/))) {
    const big = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6 }[m[2]], v = big ? num(m[1]) * big : +m[1].replace(/[.,]/g, '');
    if (v >= 1000 && v <= 1e9) { b.budget = v; b.got.push(usd(v)); }
  }
}
const gotNote = b => b.got.length ? `<p class="info">Taken from your text: ${b.got.map(esc).join(', ')}. Please check it here and in the next step.</p>` : '';

/* ---------- small parts ---------- */
const field = (id, label, input, help = '', cls = '') => `<div class="field ${cls}"><label for="${id}">${label}</label>${input}${help ? `<small>${help}</small>` : ''}<p class="err" id="${id}-e" hidden></p></div>`;
const radios = (name, opts, val, cls = '') => `<div class="opts ${cls}">${opts.map(([v, n, d]) => `<label class="opt"><input type="radio" name="${name}" id="${name}-${v}" value="${v}" ${v === val ? 'checked' : ''}><span><b>${n}</b>${d ? `<em>${d}</em>` : ''}</span></label>`).join('')}</div>`;
const slider = (id, min, max, step, val, text, lo, hi) => `<input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" aria-valuetext="${text}"><span class="ends" aria-hidden="true"><i>${lo}</i><i>${hi}</i></span>`;
const rowsTable = (rows, cls = '') => `<table class="spec ${cls}"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
const cmpBox = o => `<label class="cmp"><input type="checkbox" data-cmp="${o.id}" ${S.compare.includes(o.id) ? 'checked' : ''}> Compare<span class="sr"> ${o.name}</span></label>`;
const offerRow = (o, h = 'h3', extra = '', tag = '') => `<article class="offer">
  <a class="thumb" href="#offer-${o.id}" tabindex="-1" aria-hidden="true">${satellite(o.route, false)}</a>
  <div class="what"><p class="kind">${ROUTES[o.route].n}${tag ? ` <mark>${tag}</mark>` : ''}</p><${h}><a href="#offer-${o.id}">${o.name}</a></${h}><p>${o.sum}</p>${extra}</div>
  <dl><div><dt>Total</dt><dd>${usd(total(o))}</dd></div><div><dt>Ready in</dt><dd>${o.lead} mo</dd></div><div><dt>Duration</dt><dd>${o.days} days</dd></div></dl>
  <div class="act"><a class="btn small line" href="#offer-${o.id}">View offer<span class="sr">: ${o.name}</span></a>${cmpBox(o)}</div></article>`;
const empty = (h, p, l, t, top = '') => `<div class="wrap pad">${top}<div class="empty">${satellite('none', false)}<div><h1>${h}</h1><p class="sub">${p}</p><a class="btn" href="${l}">${t}</a></div></div></div>`;
const mail = IMPRINT.find(x => x.mail && !x.planned)?.v;
const pilot = mail ? `<p class="pilot">Want to be one of our first pilot customers? Write to <a href="mailto:${esc(mail)}">${esc(mail)}</a>.</p>` : '';

// Progress along the orbit. Finished steps are links.
function lane(n) {
  const L = [['Need', 'brief'], ['Details', 'brief-2'], ['Limits', 'brief-3'], ['Offers', '']], X = [3.33, 34.4, 65.6, 96.67], Y = [62, 17.6, 17.6, 62];
  return `<div class="lane" role="navigation" aria-label="Progress"><div class="arc"><svg viewBox="0 0 600 70" preserveAspectRatio="none" aria-hidden="true"><path d="M20 62Q300 -38 580 62"/></svg><ol>${L.map(([l, h], i) => `<li class="${i + 1 === n ? 'cur' : i + 1 < n ? 'past' : ''}" style="left:${X[i]}%;top:${Y[i] / .7}%" ${i + 1 === n ? 'aria-current="step"' : ''}>${i + 1 < n ? `<a href="#${h}" ${n === 4 ? 'data-edit' : ''}>${l}</a>` : `<span>${l}</span>`}</li>`).join('')}</ol></div></div>`;
}
const period = b => `<fieldset><legend>${once(b) ? 'Which dates would work?' : 'For which period?'}${once(b) ? '' : ` <output id="span-o">${span(b) > 0 ? plural(span(b), 'day') : ''}</output>`}</legend><div class="pair">
  ${field('from', once(b) ? 'Earliest date' : 'First day', `<input type="date" id="from" min="${today()}" max="${addM(today(), 36)}" value="${b.from}">`)}${field('to', once(b) ? 'Latest date' : 'Last day', `<input type="date" id="to" min="${today()}" max="${addM(today(), 36)}" value="${b.to}">`)}</div>
  ${once(b) ? '<p class="small">It happens once, on any day in this window. A wider window leaves more offers to choose from.</p>' : ''}</fieldset>`;
const stopOf = v => { let i = 0; BUDGETS.forEach((x, j) => { if (Math.abs(x - v) < Math.abs(BUDGETS[i] - v)) i = j; }); return i; };
function fitCount(b) {
  if (free(b)) return 'We match this brief by hand.';
  const n = match(b).fits.length; return n ? `<b>${n}</b> ${n === 1 ? 'offer fits' : 'offers fit'} right now` : 'No offer fits right now. We show you the nearest ones.';
}
const goLabel = b => { if (step < 3 || free(b)) return 'Continue'; const n = match(b).fits.length; return n ? `Show ${plural(n, 'offer')}` : 'Show nearest offers'; };
function side() {
  const b = S.edit, rows = spec(b).filter(r => r[3] <= step);
  return `<h2>What providers will read</h2>${rows.length ? `<dl>${rows.map(r => `<div><dt>${r[1]}</dt><dd>${esc(r[2])}${r[0] ? `<small>from: ${r[0]}</small>` : ''}</dd></div>`).join('')}</dl>` : '<p>Describe your need and it turns into technical requirements here.</p>'}<p class="small">Providers see this without your name until you ask for a quote.</p>`;
}

/* ---------- comparison table, also used as an example on "For buyers" ---------- */
function compareTable(os, b, full = true) {
  const fits = o => !b || !misses(o, b).length, ok = os.filter(fits), needDays = b && !once(b) ? term(b).days : 0;
  const useDays = o => needDays ? Math.min(needDays, o.days) : o.days, perDay = o => total(o) / useDays(o);
  const low = f => o => fits(o) && ok.length > 1 && f(o) === Math.min(...ok.map(f)) && ok.some(x => f(x) !== f(o));
  const high = f => low(o => -f(o)), P = o => PROVIDERS[o.by], same = os.every(o => o.route === os[0].route);
  const rows = [
    b && ['Your brief', o => { const m = misses(o, b); return m.length ? `<span class="bad">Misses: ${m.map(x => x.k.toLowerCase()).join(', ')}</span>` : 'Fits your selections'; }],
    ['Route', o => ROUTES[o.route].n], full && ['Provider price', o => usd(o.price)], full && ['Commission', o => `${usd(commission(o.price))} (${feeNote(o.price)})`],
    ['Total', o => usd(total(o)), low(total)], [needDays ? 'Total per day you need' : 'Total per day included', o => usd(perDay(o)), low(perDay)],
    ['Ready in', o => plural(o.lead, 'month'), low(o => o.lead)], ['Duration included', o => `${o.days} days`, high(o => o.days)],
    ['Orbit', o => `${o.alt} km, ${o.inc}<small>${orbitNote(o)}</small>`], ['Your hardware', o => o.kg ? `Up to ${o.kg} kg and ${o.w} W` : 'Not needed'],
    full && ['View outside', o => o.view || 'Not relevant'], full && ['Data', o => o.data], ['Included', o => o.incl.join('<br>')], full && ['Not included', o => ROUTES[o.route].out.join('<br>')],
    full && ['Provider', o => `${P(o).code}, ${o.region}<small>${P(o).orders} customer orders flown, ${plural(reviewsOf(o.by).length, 'review')}</small>`]
  ].filter(Boolean);
  return `<div class="scroll"><table class="side n${os.length}"><thead><tr><td></td>${os.map(o => `<th scope="col">${same ? '' : satellite(o.route, false)}<a href="#offer-${o.id}">${o.name}</a></th>`).join('')}</tr></thead><tbody>${rows.map(([k, f, best]) => `<tr><th scope="row">${k}</th>${os.map(o => `<td${best && best(o) ? ' class="best"' : ''}>${f(o)}</td>`).join('')}</tr>`).join('')}
  ${full ? `<tr class="acts"><td></td>${os.map(o => `<td><a class="btn small" href="#request-${o.id}">Request a quote<span class="sr"> for ${o.name}</span></a><button class="link" data-drop="${o.id}">Remove<span class="sr"> ${o.name}</span></button></td>`).join('')}</tr>` : ''}</tbody></table></div>`;
}
const stars = n => `<span class="stars" role="img" aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
const reviewsOf = by => S.requests.filter(r => r.review && byId(r.id)?.by === by);
const signed = r => r.review.show === 'name' ? `${esc(r.org)}, order ${r.no}` : 'Verified customer';
function profile(o) {
  const p = PROVIDERS[o.by], rs = reviewsOf(o.by);
  return `<h2 id="provider">Provider ${p.code}</h2><p>Sample profile. You see the name with your quote, before you decide.</p>${rowsTable([['Based in', o.region], ['In operation since', p.since], ['Satellites in orbit', p.sats], ['Customer orders flown', p.orders], ['Documents we ask for before a listing goes live', PROVIDER_CHECKS.join('<br>')]])}
  <h3 class="revh">Reviews</h3>${rs.length ? rs.map(r => `<blockquote class="rev">${stars(r.review.n)}${r.review.t ? `<p>${esc(r.review.t)}</p>` : ''}<footer>${signed(r)}</footer></blockquote>`).join('') : '<p>No reviews yet. Only customers with a completed order through orbitlane can write one.</p>'}`;
}

/* ---------- pages ---------- */
const pages = {
home: () => ['Describe your need. We find the route.', `
<section class="hero"><img class="earth" src="assets/earth.webp" alt="" width="1800" height="1800">
  <svg class="orbits" viewBox="0 0 1000 800" aria-hidden="true"><path d="M230 800C300 380 620 60 1010 70"/><path d="M300 800C350 610 450 430 660 430"/><circle class="m1" r="9"/><circle class="m2" r="7"/><path d="M850 150v44M828 172h44M150 700v44M128 722h44"/></svg>
  <div class="wrap"><div class="lead"><h1>Describe your need.<br>We find the route.</h1>
  <p>For chip and sensor makers and research groups that need to test in orbit. We compare three routes and broker the cheapest fit.</p>
  <a class="btn" href="#brief">Find a capability</a>
  <p class="try">Or start from an example: <button data-ex="chip">test a sensor</button><button data-ex="material">expose a coating</button><button data-ex="thermal">map heat loss</button></p></div></div></section>

<section class="wrap pad who"><div class="split"><h2>Describe the need. We handle the rest.</h2><p>Without a space team, you ask scattered providers one by one and get answers you can’t compare. We take over everything after the first step.</p></div>
  <table class="lanes"><thead><tr><th scope="col">Step</th><th scope="col">Today</th><th scope="col">With orbitlane</th></tr></thead><tbody>
  ${['Describe the need', 'Translate it into specs', 'Compare routes and providers', 'Broker the deal'].map((t, i) => `<tr><th scope="row">${t}</th><td><i class="you"></i>You</td><td>${i ? '<i class="us"></i>orbitlane' : '<i class="you"></i>You'}</td></tr>`).join('')}</tbody></table>${pilot}</section>

<section class="dark"><div class="wrap pad"><div class="split"><h2>Three routes to orbit. One commission.</h2><p>${feeText}, on every brokered deal, whichever route fits. We check the cheapest route first. The coloured part of the satellite is what you pay for.</p></div>
  <div class="routes"><div role="tablist" aria-label="Routes to orbit" class="tabs">${order.map((r, i) => `<button role="tab" id="t-${r}" aria-controls="rpanel" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-route="${r}"><b>${ROUTES[r].n}</b><span>${ROUTES[r].short}</span></button>`).join('')}</div>
  <div id="rpanel" role="tabpanel" aria-labelledby="t-existing"></div></div></div></section>

<section class="wrap pad now"><div><h2>Launch got ten times cheaper. Finding the right offer did not.</h2>
  <div class="bars" role="img" aria-label="Launch cost per kilogram to low Earth orbit: about 18,500 dollars on average from 1970 to 2000, about 1,400 dollars on a Falcon Heavy in 2018"><div><span>1970–2000</span><i style="width:100%"></i><b>$18,500 per kg on average</b></div><div><span>2018</span><i class="hi" style="width:7.6%"></i><b>$1,400 per kg on a Falcon Heavy</b></div></div></div>
  <dl class="facts"><div><dt>10,000+</dt><dd>active satellites in orbit, about 70% of them private</dd></div><div><dt>133</dt><dd>first-time operators launched a small satellite in 2025</dd></div></dl>
  <p class="note src">Sources: launch cost to low Earth orbit: H. W. Jones, NASA Ames, <a href="https://ntrs.nasa.gov/citations/20200001093">ICES-2018-81</a> and <a href="https://ntrs.nasa.gov/api/citations/20200001091/downloads/20200001091.pdf">NTRS 20200001091</a>. Active satellites: Fraunhofer IPA, Start-up Workshop, lecture 1, 2026. First-time operators: BryceTech, Smallsats by the Numbers, 2026.</p></section>

<section class="lav"><div class="wrap pad split end"><div><h2>Fill free capacity without cold calls</h2><p>List an instrument, a payload slot or a complete mission. We send you customers whose requirements are already checked.</p></div><a class="btn line" href="#providers">List your capacity</a></div></section>`],

brief: () => {
  const b = S.edit, T = { 1: 'Need', 2: 'Details', 3: 'Limits' };
  const st = {
    1: () => `<h1>What do you want to get done?</h1>${field('text', 'Describe it in your own words', `<textarea id="text" rows="4" maxlength="600" placeholder="${esc(NEEDS[b.need]?.ex || 'What do you want to prove, measure or send?')}">${esc(b.text)}</textarea>`, 'No technical terms needed.')}<div id="ask" role="status"></div>
        <fieldset><legend>Which comes closest?</legend><p class="hint">This lets us show matching offers right away.</p>${radios('need', Object.entries(NEEDS).map(([k, n]) => [k, n.n, n.d]), b.need, 'two needs')}</fieldset>`,
    2: () => gotNote(b) + (free(b) ? `<h1>Two more questions</h1><fieldset><legend>Does your own hardware have to fly?</legend>${radios('hw', Object.entries(HARDWARE).map(([k, x]) => [k, x.n, x.d]), b.hw, 'three')}<p class="err" id="hw-e" hidden></p></fieldset><div id="period">${period(b)}</div>`
      : own(b) ? `<h1>What has to fly?</h1><fieldset><legend>How big is it?</legend>${radios('size', Object.entries(SIZES).map(([k, s]) => [k, s.n, `${s.d}, up to ${s.kg} kg`]), b.size, 'two')}<p class="err" id="size-e" hidden></p></fieldset>
        <fieldset><legend>How much power does it draw, roughly?</legend>${radios('power', Object.entries(POWERS).map(([k, p]) => [k, p.n, `about ${p.w} W`]), b.power, 'three')}<p class="err" id="power-e" hidden></p></fieldset>${field('days', `How long should it run? <output id="days-o">${b.days} days</output>`, slider('days', 10, 365, 5, b.days, `${b.days} days`, '10 days', '1 year'))}`
      : `<h1>How often, and when?</h1><p class="info">Nothing has to be built or launched for this. We look at satellites already in orbit first.</p><fieldset><legend>Repeat</legend>${radios('every', Object.entries(EVERY), b.every, 'three')}</fieldset><div id="period">${period(b)}</div>`),
    3: () => `<h1>What are your limits?</h1>${field('budget', 'Budget in USD, all included', `<input type="number" id="budget" inputmode="numeric" min="1000" step="1000" value="${b.budget}">`, '', 'tight')}<div class="field"><label class="sr" for="budget-s">Budget slider</label>${slider('budget-s', 0, BUDGETS.length - 1, 1, stopOf(b.budget), usd(b.budget), usd(BUDGETS[0]), usd(BUDGETS[BUDGETS.length - 1]))}<p class="n" id="fit" role="status">${fitCount(b)}</p></div>
        ${own(b) ? field('start', `Has to work in orbit within: <output id="start-o">${plural(b.start, 'month')}</output>`, slider('start', 1, 36, 1, b.start, plural(b.start, 'month'), '1 month', '3 years')) : ''}
        <fieldset><legend>Where should the provider be based?</legend>${radios('region', [['Any', 'No preference'], ['Europe', 'Europe'], ['North America', 'North America']], b.region, 'three')}</fieldset>`
  }[step]();
  return [`${T[step]}, step ${step} of 4`, `<div class="wrap brief"><form id="brief" novalidate>${lane(step)}${st}
    <div class="go">${step > 1 ? `<a class="btn line" href="#${step === 2 ? 'brief' : 'brief-2'}">Back</a>` : ''}<button class="btn" id="next">${goLabel(b)}</button>${step === 1 && (b.need || b.text) ? '<button type="button" class="link" data-new>Start over</button>' : ''}</div></form>
    <aside id="side" aria-label="Your brief as requirements">${side()}</aside></div>`];
},

results: () => {
  const b = S.brief;
  if (!b) return ['No brief yet', empty('There is nothing to compare yet', 'Answer three short questions and we show which routes fit.', '#brief', 'Start a brief')];
  if (free(b)) return ['Your brief', `<div class="wrap pad">${lane(4)}<h1>We search for a route by hand</h1><p class="sub">Check your brief, then send it. ${REPLY}</p>${rowsTable(spec(b).map(r => [r[1], esc(r[2])]), 'legal')}<div class="go"><a class="btn" href="#request-brief">Continue to contact details</a><a class="btn line" href="#brief" data-edit>Change the brief</a></div></div>`];
  if (searching) return ['Checking routes', `<div class="wrap pad">${lane(4)}<h1>Checking routes, cheapest first</h1><div class="skel" aria-hidden="true">${order.map(r => `<div><span></span><p>${ROUTES[r].plural}</p><i></i><i></i></div>`).join('')}</div></div>`];
  const { fits, near } = match(b), best = fits[0], w = fits.length ? [] : ways(b);
  const verdict = r => {
    const f = fits.filter(m => m.o.route === r), nr = near.filter(m => m.o.route === r);
    if (f.length) return { ok: 1, h: `${f.length} ${f.length === 1 ? 'offer fits' : 'offers fit'}`, t: `From ${usd(total(f[0].o))}, earliest start in ${plural(Math.min(...f.map(m => m.o.lead)), 'month')}.` };
    if (own(b) && r === 'existing') return { h: 'Ruled out', t: 'Your own hardware has to fly, so an instrument already in orbit can’t do it.' };
    if (nr.length) return { h: 'Outside your limits', t: `Nearest: ${nr[0].o.name}. ${nr[0].miss.map(x => x.t).slice(0, 2).join('. ')}.` };
    return { h: 'Not offered', t: 'No sample offer on this route covers your need.' };
  };
  return ['Your offers', `<div class="wrap pad res">${lane(4)}<h1 id="rh">${headline(b)}</h1><p class="sub">${NEEDS[b.need].n}, up to ${usd(b.budget)}, ${when(b)}${b.region === 'Any' ? '' : `, provider in ${b.region}`}.</p>
  ${best ? `<p class="pick"><a class="btn small" href="#offer-${best.o.id}">View this offer</a></p>` : ''}<p class="edit">Change: <a href="#brief" data-edit>need</a><a href="#brief-2" data-edit>details</a><a href="#brief-3" data-edit>budget and limits</a></p>
  <ol class="verd">${order.map(r => { const v = verdict(r); return `<li class="${v.ok ? 'ok' : 'no'}">${satellite(r, false)}<div><p>${ROUTES[r].n}</p><h2>${v.h}</h2><span>${v.t}</span></div></li>`; }).join('')}</ol>
  ${best ? `<div class="lhead"><h2 id="lh" tabindex="-1">Offers that fit your selections</h2><label for="sort">Sort by <select id="sort"><option value="price">Lowest total</option><option value="lead">Earliest start</option></select></label></div><div id="list">${fits.map((m, i) => offerRow(m.o, 'h3', '', i ? '' : 'Lowest total')).join('')}</div><p class="small basis">Matched on your selections. We read your own words before any quote.</p>`
    : `<div class="fix"><h2>Ways forward</h2>${w.length ? `<ul class="ways">${w.map((x, i) => `<li><div><b>Accept ${x.say.join(', and ')}</b><span>Then “${x.o.name}” fits for ${usd(total(x.o))}.</span></div><button class="btn small" data-way="${i}">Apply<span class="sr"> change for ${x.o.name}</span></button></li>`).join('')}</ul>` : '<p>No small change makes one of the sample offers fit.</p>'}<p>Or let us check it: in a paid feasibility study we find out whether and how your need can be met.</p><a class="btn line" href="#request-study">Ask for a feasibility study</a></div>`}
  ${near.length ? `<details class="near" ${best ? '' : 'open'}><summary>${near.length}${best ? ' more' : ''} ${near.length === 1 ? 'offer misses' : 'offers miss'} at least one limit</summary>${near.map(m => offerRow(m.o, 'h3', `<p class="miss">${m.miss.map(x => x.t).join('<br>')}</p>`)).join('')}</details>` : ''}</div>`];
},

capabilities: () => {
  const F = S.filters, opt = (v, t, s) => `<option value="${v}" ${v === s ? 'selected' : ''}>${t}</option>`;
  return ['Browse offers', `<div class="wrap pad"><h1>Browse offers</h1><p class="sub">Every offer uses the same units, so you can compare a data service with a payload slot. Not sure what you need? <a href="#brief">Describe it instead</a>.</p>
  <form class="filters" id="filters"><div class="field"><label for="q">Search</label><input id="q" type="search" placeholder="camera, 1U, coating" autocomplete="off" value="${esc(F.q)}"></div>
  <div class="field"><label for="fr">Route</label><select id="fr">${opt('', 'All routes', F.r)}${order.map(r => opt(r, ROUTES[r].plural, F.r)).join('')}</select></div>
  <div class="field"><label for="fn">Need</label><select id="fn">${opt('', 'All needs', F.n)}${Object.entries(NEEDS).filter(([k]) => k !== 'other').map(([k, n]) => opt(k, n.n, F.n)).join('')}</select></div>
  <div class="field"><label for="fs">Sort by</label><select id="fs">${opt('price', 'Lowest total', F.s)}${opt('lead', 'Earliest start', F.s)}${opt('alt', 'Lowest orbit', F.s)}</select></div></form>
  <p id="count" class="count" tabindex="-1" aria-live="polite"></p><div id="list"></div></div>`];
},

offer: id => {
  const o = byId(id); if (!o) return pages.missing();
  const r = ROUTES[o.route], b = active(), hw = o.route !== 'existing', c = b ? checks(o, b) : null, req = S.requests.find(x => x.id === o.id && !x.closed);
  const back = { capabilities: ['#capabilities', 'Back to browsing'], compare: ['#compare', 'Back to the comparison'], requests: ['#requests', 'Back to my requests'], results: ['#results', 'Back to your offers'] }[S.origin] || (b ? ['#results', 'Back to your offers'] : ['#capabilities', 'Browse all offers']);
  return [o.name, `<div class="wrap pad"><a class="back" href="${back[0]}">${back[1]}</a>
  <div class="det"><div class="dhead"><p class="kind">${r.n}</p><h1>${o.name}</h1><p class="sub">${o.sum}</p></div>
  <aside class="buy" aria-label="Price and request"><table><tbody><tr><th scope="row">Provider price</th><td>${usd(o.price)}</td></tr><tr><th scope="row">orbitlane commission, ${feeNote(o.price)}</th><td>${usd(commission(o.price))}</td></tr><tr class="sum"><th scope="row">Total</th><td>${usd(total(o))}</td></tr></tbody></table>
  <a class="btn" href="#request-${o.id}">Request a quote</a><p class="small">${req ? `You already asked for this offer: <a href="#requests">request ${req.no}</a>.` : 'Free and not binding. The final price comes with the quote.'}</p>${cmpBox(o)}
  ${c ? `<h2>Against your brief</h2><ul class="chk">${c.map(x => `<li class="${x.ok ? 'y' : 'n'}"><b>${x.k}: ${x.ok ? 'fits' : 'does not fit'}</b><span>${x.t}</span></li>`).join('')}</ul><p class="small">Checked on your selections. We read your own words before any quote.</p>` : S.brief ? '<p class="small">Request a quote and we check this offer against your brief.</p>' : `<p class="small">Want to know if this fits? <a href="#brief">Fill in a short brief</a> and we check it.</p>`}</aside>
  <div class="dbody"><figure>${satellite(o.route)}<figcaption>${r.get}. That is the coloured part.</figcaption></figure>
  <h2>Technical data</h2>${rowsTable([['Duration included', `${o.days} days`], ['Ready in', plural(o.lead, 'month')], ['Orbit', `${o.alt} km, ${o.inc}<small>${orbitNote(o)}</small>`], hw && ['Your hardware', `Up to ${o.kg} kg`], hw && ['Power', `${o.w} W on average`], hw && ['View outside', o.view], [hw ? 'Data to the ground' : 'Output', o.data]].filter(Boolean))}
  <div class="pair io"><div><h2>Included</h2><ul class="incl">${o.incl.map(x => `<li>${x}</li>`).join('')}</ul></div><div><h2>Not included</h2><ul class="incl">${r.out.map(x => `<li>${x}</li>`).join('')}</ul></div></div>${profile(o)}</div></div></div>`];
},

compare: () => {
  const os = S.compare.map(byId).filter(Boolean), b = active(), l = b ? '#results' : '#capabilities';
  if (os.length < 2) return ['Compare', empty('Pick at least two offers', 'Tick “Compare” on two or three offers and they appear here side by side.', l, 'Go to offers')];
  return ['Compare', `<div class="wrap pad"><a class="back" href="${l}">Back to offers</a><h1>Side by side, in the same units</h1><p class="sub">${b ? 'Checked against your brief. Only offers that fit can be marked as best.' : 'The best value in a row is marked.'}</p>${compareTable(os, b)}</div>`];
},

request: id => {
  const o = byId(id), study = id === 'study', byHand = id === 'brief', b = S.brief, me = S.me; if (!o && !study && !byHand) return pages.missing();
  if (!o && !b) return ['No brief yet', empty('We need your brief first', 'Tell us in three short steps what you want to get done.', '#brief', 'Start a brief')];
  const m = o && active() ? misses(o, b) : [], dup = o && S.requests.find(r => r.id === id && !r.closed);
  const inp = (i, extra, max) => `<input id="${i}" ${extra} maxlength="${max}" value="${esc(me[i])}">`;
  return [study ? 'Feasibility study' : 'Request a quote', `<div class="wrap pad narrow"><a class="back" href="${o ? '#offer-' + id : '#results'}">Back</a><h1>${study ? 'Ask for a feasibility study' : byHand ? 'Where can we reach you?' : 'Request a quote'}</h1><p class="sub">${byHand ? 'We read your brief and reply with matching routes. Free and not binding.' : study ? 'We check whether and how your need can be met. This is a paid service: we name the price first, and you decide.' : `${o.name}, ${usd(total(o))} in total. Free and not binding.`}</p>
  ${dup ? `<p class="info">You already asked for this offer: <a href="#requests">request ${dup.no}</a>. You can still send another one.</p>` : ''}${m.length ? `<p class="info warn">This offer misses your brief: ${m.map(x => x.t).join('. ')}. We will look for a way.</p>` : ''}
  <form id="req" data-id="${id}" novalidate><div class="pair">${field('name', 'Your name', inp('name', 'autocomplete="name"', 80))}${field('org', 'Company or institute', inp('org', 'autocomplete="organization"', 80))}</div>
  ${field('mail', 'Work email', inp('mail', 'type="email" autocomplete="email"', 120))}${byHand ? '' : field('msg', 'Anything else we should know? (optional)', '<textarea id="msg" rows="4" maxlength="800"></textarea>')}
  ${b ? `<details><summary>Your brief goes along with this request</summary>${rowsTable(spec(b).map(r => [r[1], esc(r[2])]))}</details>` : ''}
  <button class="btn">Send request</button><p class="note">Prototype: nothing is sent. The request is only stored in this browser.</p></form></div>`];
},

requests: () => {
  const undo = gone ? `<p class="info undo">Request ${gone.r.no} deleted. <button class="link" data-undo>Undo</button></p>` : '';
  if (!S.requests.length) return ['My requests', empty('No requests yet', 'Once you ask for a quote, you follow it here from the first check to the results.', '#brief', 'Find a capability', undo)];
  return ['My requests', `<div class="wrap pad"><h1>${sent ? 'Thank you, we have your request' : 'My requests'}</h1><p class="sub">${sent ? 'This is where you follow it from here on.' : 'From the first check to the results.'}</p>${undo}${S.requests.map(requestCard).join('')}</div>`];
},

providers: () => ['For providers', `<div class="wrap pad"><h1>Fill your capacity without cold calls</h1><p class="sub">Sell unused capacity on your satellites and missions. We bring customers whose requirements are already translated into mass, power, orbit and data.</p>
  <ul class="terms"><li><b>Listing is free</b>You set your price. We add ${feeText}. It is only due when a deal is closed.</li><li><b>Your name stays with us at first</b>Customers see your profile without the name. The name appears with your quote, once they have accepted the brokerage terms.</li><li><b>We check, customers review</b>We ask for ${PROVIDER_CHECKS.map(x => x.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')}. After each completed order, the customer can review you.</li></ul>
  ${S.listings.length ? `<h2 class="lst" id="mine" tabindex="-1">My listings</h2><ul class="mine">${S.listings.map(l => `<li><b>${esc(l.title)}</b><span>${esc(l.kind)}, sent ${esc(l.date)}</span><mark>In review</mark><button class="link" data-unlist="${l.no}">Withdraw<span class="sr"> ${esc(l.title)}</span></button></li>`).join('')}</ul>` : ''}
  <details class="quick"><summary>Short on time? Two fields are enough</summary><form id="quick-form" novalidate>${field('qk', 'What is free?', '<textarea id="qk" rows="3" maxlength="600" placeholder="Three 1U slots on our next satellite, launch in autumn 2027"></textarea>', 'We ask for the rest in a short call.')}${field('qmail', 'Work email', `<input id="qmail" type="email" autocomplete="email" maxlength="120" value="${esc(S.me.mail)}">`)}<button class="btn small">Send</button></form></details>
  <div class="sup"><form id="list-form" novalidate><fieldset><legend>What can you offer?</legend>${radios('kind', order.map(r => [r, ROUTES[r].n, { existing: 'time on an instrument or link', hosted: 'a free payload slot', dedicated: 'complete missions' }[r]]), S.draft.kind, 'three')}</fieldset>
  <div id="dyn"></div><button class="btn">Submit for review</button><p class="note">Prototype: nothing is sent.</p></form>
  <aside class="pre" aria-label="Preview"><h2>How customers will see it</h2><div id="preview"></div></aside></div></div>`],

buyers: () => ['For buyers', `<div class="wrap pad"><div class="entry"><h1>Three routes in one view</h1><p class="sub">Compare costs, providers and routes to orbit without building up space expertise first. orbitlane is in its pilot phase: we broker the first orders by hand.</p><a class="btn" href="#brief">Describe your need</a>${pilot}</div>
  <h2 class="proof">Quotes you can put next to each other</h2><p class="lead2">Providers quote in different orbits, data sheets and price models. We convert them into the same items. An example for a chip test:</p>${compareTable([byId('h1'), byId('h2')], null, false)}
  <div class="ent"><section><h2>A check before you commit</h2><p>For complex needs we offer a paid feasibility study before you spend money on hardware or a slot. It is priced separately from the commission.</p></section>
  <section><h2>Paperwork in one place</h2><p>Export control, frequency licences and insurance differ per project. We ask the provider for them and show the status under My requests.</p></section>
  <section><h2>A ranking you can check</h2><p>A larger order pays us more. That is why every result starts with the lowest total, shows all three routes and says why a route was ruled out.</p></section>
  <section><h2>Providers with a record</h2><p>Before a listing goes live, we ask for ${PROVIDER_CHECKS.map(x => x.toLowerCase()).join(', ').replace(/, ([^,]*)$/, ' and $1')}. Only customers with delivered results can write a review.</p></section></div></div>
  <section class="dark"><div class="wrap pad"><div class="split"><h2>One commission: ${FEE}% on every route</h2><p>Shown as its own line in every quote.${MIN_FEE ? ` Small orders carry a minimum fee of ${usd(MIN_FEE)}.` : ''}</p></div><table class="lanes"><thead><tr><th scope="col">Order value</th><th scope="col">Commission</th><th scope="col">You pay</th></tr></thead><tbody>${[20000, 200000, 2000000].map(p => `<tr><th scope="row">${usd(p)}</th><td>${usd(commission(p))} (${feeNote(p)})</td><td>${usd(p + commission(p))}</td></tr>`).join('')}</tbody></table><p class="note">Commission and minimum fee are assumptions that we test in the pilots.</p></div></section>`],

imprint: () => ['Impressum', `<div class="wrap pad narrow"><h1>Impressum</h1><p class="sub">Information according to Section 5 DDG (German Digital Services Act).</p>${rowsTable(IMPRINT.filter(x => x.v || x.req).map(x => [x.l, x.v ? (x.tel ? `<a href="tel:${x.v.replace(/[^+\d]/g, '')}">${esc(x.v)}</a>` : esc(x.v)) + (x.planned ? '<small>Planned address, not active yet. Please do not write to it.</small>' : '') : '<mark class="gap">Still missing</mark>']), 'legal')}
  <h2>About this website</h2><p>orbitlane is a student project from the start-up workshop “Start-Up Workshop in der Luft- und Raumfahrttechnik”. This website is a clickable prototype. It offers no real services: all offers, providers and prices are sample data and no contract can be concluded here.</p></div>`],

privacy: () => ['Privacy', `<div class="wrap pad narrow legaltext"><h1>Privacy</h1><p class="sub">This prototype sends nothing you enter to us.</p>
  <h2>What you type in</h2><p>Your brief, contact details, requests, reviews and listings are stored only in this browser (local storage) so that the demo keeps working when you reload. We cannot see them. You can delete them at any time.</p><div class="go" id="wipe"><button class="btn small line" data-wipe="ask">Delete everything stored here</button></div><p id="wiped" class="small" role="status" tabindex="-1"></p>
  <h2>Cookies and tracking</h2><p>There are none. Fonts and images come with the website itself.</p>
  <h2>Hosting</h2><p>If you open this website on GitHub Pages, GitHub (GitHub, Inc., USA) processes technical access data such as your IP address in order to deliver the pages. See the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>.</p>
  <h2>Contact</h2><p>${IMPRINT.some(x => x.req && !x.v) ? 'The people responsible are named in the <a href="#imprint">Impressum</a>. The team adds the postal address before this website is advertised publicly.' : 'The people responsible and their contact details are in the <a href="#imprint">Impressum</a>.'}</p></div>`],

missing: () => ['Page not found', empty('This page does not exist', 'The link may be old.', '#home', 'Go to the start page')]
};
const headline = b => { const f = match(b).fits[0]; return f ? `The cheapest fit is ${{ existing: 'already in orbit', hosted: 'a slot on someone else’s satellite', dedicated: 'a mission of your own' }[f.o.route]}: ${usd(total(f.o))}` : 'Nothing fits all your limits yet'; };

/* ---------- one request ---------- */
function requestCard(r) {
  const o = byId(r.id), type = typeOf(r), st = STAGES[type], last = r.stage === st.length - 1, quote = type === 'offer' && r.stage === 2, price = type === 'study' && r.stage === 1;
  const act = r.closed ? '' : quote ? quoteCard(r, o) : price ? `<div class="quote"><p><b>Example price: ${usd(STUDY_PRICE)}</b></p><div class="go"><button class="btn small" data-yes="${r.no}">Approve and start</button><button class="btn small line" data-no="${r.no}">Decline</button></div></div>` : '';
  return `<article class="req" id="r-${r.no}" tabindex="-1" aria-label="Request ${r.no}"><header><div><p class="kind">Request ${r.no}, ${esc(r.date)}</p><h2>${o ? `<a href="#offer-${o.id}">${o.name}</a>` : type === 'brief' ? 'Your brief, matched by hand' : 'Feasibility study'}</h2><p>${esc(r.org)}</p></div>${o ? `<b>${usd(total(o))}</b>` : ''}</header>
    <ol class="stages c${st.length}">${st.map(([t], i) => `<li class="${i < r.stage ? 'past' : i === r.stage ? 'cur' : ''}" ${i === r.stage ? 'aria-current="step"' : ''}><span>${t}</span></li>`).join('')}</ol>
    <p class="msg">${r.closed ? '<b>Declined.</b> You turned this down. Nothing was ordered and nothing is charged.' : `<b>${st[r.stage][0]}.</b> ${st[r.stage][1]}${o && r.stage > 2 ? ` Provider: Sample operator ${PROVIDERS[o.by].code}, ${o.region}.` : ''}`}</p>${act}${o && last ? review(r) : ''}
    ${r.sent ? `<details><summary>What you sent</summary>${r.sent.msg ? `<p class="said">${esc(r.sent.msg)}</p>` : ''}${r.sent.rows?.length ? rowsTable(r.sent.rows.map(([k, v]) => [esc(k), esc(v)])) : '<p>No brief was attached.</p>'}</details>` : ''}
    <div class="go">${last || quote || price || r.closed ? '' : `<button class="btn small line" data-next="${r.no}">Demo: skip to next stage</button>`}<button class="link" data-del="${r.no}">Delete request<span class="sr"> ${r.no}</span></button></div></article>`;
}
function quoteCard(r, o) {
  const p = PROVIDERS[o.by];
  return `<div class="quote"><div class="pair"><div><h3>Quote, valid until ${fmt(addD(today(), 30))}</h3>${rowsTable([['Provider price', usd(o.price)], [`Commission, ${feeNote(o.price)}`, usd(commission(o.price))], ['Total', `<b>${usd(total(o))}</b>`]])}</div>
  <div><h3>Provider ${p.code}</h3>${rowsTable([['Name', r.named ? `Sample operator ${p.code}` : 'Hidden until you accept the terms'], ['Based in', o.region], ['Customer orders flown', p.orders]])}<p class="small"><a href="#offer-${o.id}">Full profile and offer</a></p></div></div>
  ${r.named ? `<div class="go"><button class="btn small" data-yes="${r.no}">Accept quote</button><button class="btn small line" data-no="${r.no}">Decline</button></div>`
    : `<form data-terms="${r.no}" novalidate><label class="tick"><input type="checkbox" id="terms${r.no}"> <span>I accept the brokerage terms: I don’t have to buy. If I buy from this provider for this request within ${TERMS_MONTHS} months, the order goes through orbitlane. Providers I already work with are excluded.</span></label><p class="err" id="terms${r.no}-e" hidden></p><div class="go"><button class="btn small">Show the provider’s name</button><button type="button" class="btn small line" data-no="${r.no}">Decline</button></div></form>`}</div>`;
}
function review(r) {
  if (r.review) return `<div class="rev">${stars(r.review.n)}${r.review.t ? `<p>${esc(r.review.t)}</p>` : ''}<footer>Your review, shown as “${signed(r)}” on the <a href="#offer-${r.id}">offer page</a></footer></div>`;
  return `<form class="revf" data-review="${r.no}" novalidate><fieldset><legend>How was the provider?</legend>${radios('rate' + r.no, [['5', 'Very good'], ['4', 'Good'], ['3', 'Okay'], ['2', 'Poor'], ['1', 'Very poor']], '', 'five')}<p class="err" id="rate${r.no}-e" hidden></p></fieldset>${field('rt' + r.no, 'What should other customers know? (optional)', `<textarea id="rt${r.no}" rows="3" maxlength="500"></textarea>`)}
  <fieldset><legend>Publish as</legend>${radios('as' + r.no, [['anon', 'Verified customer', 'your company is not named'], ['name', esc(r.org), 'everyone can see this name']], 'anon', 'two')}</fieldset><button class="btn small">Publish review</button></form>`;
}

/* ---------- listing form: the questions depend on the capability, see LISTING in data.js ---------- */
const D = () => S.draft[S.draft.kind] ??= {};            // every kind keeps its own answers
function listing() {
  const L = D(), kind = S.draft.kind, subs = LISTING[kind], sub = Object.hasOwn(subs, L.sub) ? L.sub : Object.keys(subs)[0], T = subs[sub];
  const orbit = Object.hasOwn(ORBITS, L.orbit) ? L.orbit : 'sso', alt = ORBITS[orbit].alt, pick = (id, o) => o.includes(L[id]) ? L[id] : o[0];
  const unit = pick('unit', T.units), model = pick('model', T.models);
  const groups = [
    ['The offer', [
      Object.keys(subs).length > 1 && { id: 'sub', l: 'What kind of capability?', t: 'select', o: Object.entries(subs).map(([k, s]) => [k, s.n]), v: sub, wide: true },
      { id: 'title', l: 'Name of the offer', t: 'text', ph: { existing: 'Thermal images at night', hosted: '1U slot with pointing', dedicated: '6U satellite, turnkey' }[kind], wide: true, max: 60 },
      { id: 'cap', l: 'How much is free?', t: 'number', int: COUNTED.includes(unit), ph: { existing: 40, hosted: 2, dedicated: 3 }[kind] },
      { id: 'unit', l: 'Unit', t: 'select', o: T.units, v: unit },
      { id: 'avail', l: 'Available from', t: 'date' }, { id: 'until', l: 'Available until', t: 'date', opt: true }]],
    ['Orbit', [
      { id: 'orbit', l: 'Which orbit?', t: 'select', o: Object.entries(ORBITS).map(([k, o]) => [k, o.n]), v: orbit, wide: !alt },
      alt && { id: 'alt', l: 'Altitude in km', t: 'number', ph: ORBITS[orbit].ph, lo: alt[0], hi: alt[1] }]],
    ['Technical data', T.fields],
    ['Price', [
      { id: 'model', l: 'Price model', t: 'select', o: T.models, v: model, wide: true },
      { id: 'low', l: `Lowest price in USD, ${model}`, t: 'number', ph: 'from' }, { id: 'high', l: `Highest price in USD, ${model}`, t: 'number', ph: 'to', opt: true, help: 'Leave empty for a fixed price.' },
      { id: 'levels', l: 'What is included, and what does the higher price add?', t: 'area', wide: true, opt: true, ph: 'From: slot, launch, basic data. To: plus pointing and daily support.', help: 'Customers see this next to the price.' }]],
    ['About you', [
      { id: 'org', l: 'Company', t: 'text', max: 80, me: true, help: 'Not shown to customers before the quote.' }, { id: 'mail', l: 'Work email', t: 'email', me: true, max: 120 },
      { id: 'notes', l: 'Anything else we should know?', t: 'area', opt: true, wide: true }]]
  ].map(([n, f]) => [n, f.filter(Boolean)]);
  return { L, kind, T, orbit, alt, unit, model, groups, fields: groups.flatMap(g => g[1]) };
}
function listForm() {
  const { L, groups } = listing();
  $('#dyn').innerHTML = groups.map(([n, fs]) => `<fieldset class="grp"><legend>${n}</legend><div class="pair">${fs.map(f => {
    const id = 'l-' + f.id, val = (f.me ? S.me : L)[f.id], v = esc(val ?? ''), lab = f.l + (f.opt ? ' (optional)' : '');
    if (f.t === 'checks') return `<div class="field wide"><p class="lab" id="${id}">${lab}</p><div class="ticks" role="group" aria-labelledby="${id}">${f.o.map((o, i) => `<label class="tick"><input type="checkbox" data-check="${f.id}" value="${o}" id="${id}-${i}" ${(val || []).includes(o) ? 'checked' : ''}> <span>${o}</span></label>`).join('')}</div></div>`;
    const el = f.t === 'select' ? `<select id="${id}">${f.o.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${k}" ${k === (f.v ?? val) ? 'selected' : ''}>${t}</option>`; }).join('')}</select>`
      : f.t === 'area' ? `<textarea id="${id}" rows="3" maxlength="600" placeholder="${esc(f.ph ?? '')}">${v}</textarea>`
      : `<input id="${id}" type="${f.t}" value="${v}" ${f.t === 'number' ? `inputmode="decimal" step="${f.int ? 1 : 'any'}" min="0"` : ''} ${f.t === 'date' ? `min="${today()}"` : ''} ${f.t === 'email' ? 'autocomplete="email"' : ''} maxlength="${f.max || 80}" placeholder="${esc(f.ph ?? '')}">`;
    return field(id, lab, el, f.help, f.wide ? 'wide' : '');
  }).join('')}</div></fieldset>`).join('');
  if (tried) checkListing();
}
function checkListing() {
  const { L, fields } = listing(), T = today();
  return fields.map(f => {
    if (f.t === 'select' || f.t === 'checks') return true;
    const x = String((f.me ? S.me : L)[f.id] ?? '').trim(), id = 'l-' + f.id;
    if (!x) return need(id, !!f.opt, `Please fill in: ${f.l}.`);
    if (f.id === 'high') return need(id, +x >= +L.low, 'The highest price is below the lowest one.');
    if (f.id === 'until') return need(id, x >= (L.avail || T), 'This date is before the start.');
    if (f.t === 'number') return need(id, +x > 0 && +x < 1e10 && (!f.int || Number.isInteger(+x)) && (!f.lo || (+x >= f.lo && +x <= f.hi)), f.lo ? `For this orbit, enter ${f.lo.toLocaleString('en-US')} to ${f.hi.toLocaleString('en-US')} km.` : f.int ? 'Please enter a whole number above zero.' : 'Please enter a number above zero.');
    if (f.t === 'date') return need(id, x >= T, 'Please choose today or a later date.');
    if (f.t === 'email') return need(id, mailOk(x), 'Please enter an email address like name@company.com.');
    return need(id, true);
  }).every(Boolean);
}
const money = v => v < 100 ? '$' + v.toFixed(2).replace(/\.00$/, '') : usd(v);
function preview() {
  const g = listing(), L = g.L, lo = +L.low, hi = +L.high, whole = WHOLE_ORDER.includes(g.model), gross = p => money(p + (whole ? commission(p) : p * FEE / 100)), none = '–', O = ORBITS[g.orbit];
  const rows = g.T.fields.map(f => [f.l, f.t === 'checks' ? (L[f.id] || []).join(', ') : f.t === 'select' ? L[f.id] || f.o[0] : f.t === 'date' ? L[f.id] && fmt(L[f.id]) : L[f.id]]).filter(r => r[1]);
  $('#preview').innerHTML = `<div class="card"><p class="kind">${ROUTES[g.kind].n}${g.T.n ? `, ${g.T.n.toLowerCase()}` : ''}</p><h3>${esc(L.title || 'Name of your offer')}</h3>
  <dl><div><dt>Price ${g.model}</dt><dd>${lo > 0 ? `${gross(lo)}${hi > lo ? ` to ${gross(hi)}` : ''}` : none}</dd></div><div><dt>Capacity</dt><dd>${+L.cap > 0 ? esc(L.cap) + ' ' + g.unit : none}</dd></div><div><dt>Orbit</dt><dd>${g.alt ? `${+L.alt > 0 ? esc(L.alt) + ' km, ' : ''}${O.s}` : O.n}</dd></div><div><dt>From</dt><dd>${L.avail ? fmt(L.avail) : none}</dd></div></dl>
  ${L.levels ? `<p class="lev">${esc(L.levels)}</p>` : ''}${rows.length ? rowsTable(rows.map(([k, v]) => [k, esc(v)])) : ''}<p class="small">Price includes our commission of ${feeText}${whole ? '' : ' per order'}.</p></div>`;
}

/* ---------- drawing ---------- */
const page = () => cur.split('-')[0];
function tray() {
  const t = $('#tray'), n = S.compare.length, on = n && !searching && (['capabilities', 'offer'].includes(page()) || (page() === 'results' && active()));
  t.hidden = !on; document.documentElement.classList.toggle('trayed', !!on);
  t.innerHTML = `<span>${n} of 3 selected</span><div><button class="link" data-clear>Clear<span class="sr"> comparison</span></button>${n > 1 ? '<a class="btn small" href="#compare">Compare</a>' : '<span>Pick one more</span>'}</div>`;
}
function panel(r) {
  const os = OFFERS.filter(o => o.route === r), lo = os.reduce((a, o) => total(o) < total(a) ? o : a);
  $('#rpanel').innerHTML = `${satellite(r)}<div class="rtext"><p>${ROUTES[r].text}</p><dl><div><dt>From</dt><dd>${usd(total(lo))}</dd></div><div><dt>Earliest start</dt><dd>${plural(Math.min(...os.map(o => o.lead)), 'month')}</dd></div></dl><a href="#capabilities" data-see="${r}">See ${ROUTES[r].plural.toLowerCase()}</a><p class="note">Sample prices, commission included</p></div>`;
  $('#rpanel').setAttribute('aria-labelledby', 't-' + r);
  $$('[data-route]').forEach(t => { const on = t.dataset.route === r; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
}
function list() {
  const { q, r, n, s } = S.filters, words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const hay = o => [o.name, o.sum, o.data, o.tags, ...o.incl, ROUTES[o.route].n, ...o.uses.map(u => NEEDS[u].n)].join(' ').toLowerCase();
  const os = OFFERS.filter(o => (!r || o.route === r) && (!n || o.uses.includes(n)) && words.every(w => hay(o).includes(w))).sort((a, b) => s === 'lead' || s === 'alt' ? a[s] - b[s] : total(a) - total(b));
  $('#count').textContent = plural(os.length, 'offer');
  $('#list').innerHTML = os.map(o => offerRow(o, 'h2')).join('') || `<div class="fix"><h2>No offer matches these filters</h2><p>Remove a filter, or describe what you need and we search beyond the list.</p><div class="go"><button class="btn small line" data-reset>Clear filters</button><a class="btn small" href="#brief">Describe your need</a></div></div>`;
}
function menu(open) { $('#nav').classList.toggle('open', open); $('#menu').setAttribute('aria-expanded', open); $('#menu').textContent = open ? 'Close' : 'Menu'; }
function draw(focus = true) {
  const [p, id] = cur.split('-'), [title, html] = (Object.hasOwn(pages, p) ? pages[p] : pages.missing)(id);
  main.innerHTML = html; document.title = p === 'home' ? 'orbitlane prototype' : `${title} | orbitlane`;
  $$('#nav a').forEach(a => a.getAttribute('href') === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#navreq').textContent = 'My requests' + (S.requests.length ? ` (${S.requests.length})` : '');
  menu(false);
  if (p === 'home') panel('existing');
  if (p === 'capabilities') list();
  if (p === 'providers') { listForm(); preview(); }
  tray();
  if (focus) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
// The current page is kept in `cur`, so links also work in viewers that block address changes.
function enter(focus = true) {
  if (cur === 'companies') cur = 'buyers';
  const p = page();
  if (p === 'brief') {
    const b = S.edit; step = Math.min(3, Math.max(1, +cur.split('-')[1] || 1));
    if (step > 1 && !b.need) step = 1;
    if (step > 2 && ((own(b) && !(b.size && b.power)) || (free(b) && !b.hw))) step = 2;
  }
  if (p !== 'requests') { sent = null; gone = null; }
  if (p !== 'providers') tried = false;
  if (p !== 'results') { clearTimeout(timer); searching = false; }
  draw(focus);
}
function go(h) {
  if (h.startsWith('offer-') && ['capabilities', 'results', 'compare', 'requests'].includes(page())) { S.origin = page(); save(); }
  cur = h; try { location.hash = h; } catch (e) {} enter();
}
addEventListener('hashchange', () => { const h = location.hash.slice(1) || 'home'; if (h !== cur && h !== 'main') { cur = h; enter(); } });
// Another tab changed or deleted the stored data: follow it instead of writing old data back.
addEventListener('storage', e => { if (e.key !== KEY && e.key !== null) return; S = load(e.newValue); if (!['brief', 'request', 'providers'].includes(page())) draw(false); });

/* ---------- validation ---------- */
function need(id, ok, msg) {
  const e = $(`#${id}-e`), i = $('#' + id), box = i || $(`[name="${id}"]`)?.closest('fieldset'); if (!e) return ok;
  e.hidden = ok; e.textContent = ok ? '' : msg;
  if (box) { ok ? box.removeAttribute('aria-describedby') : box.setAttribute('aria-describedby', id + '-e'); if (i) i.setAttribute('aria-invalid', !ok); }
  if (!ok && !i) say(msg);
  return ok;
}
const pickOne = (name, ok, msg) => { if (!need(name, ok, msg)) { $(`[name="${name}"]`).focus(); return false; } return true; };
const mailOk = v => /^[^\s@.]+(\.[^\s@.]+)*@[^\s@.]+(\.[^\s@.]+)+$/.test(v);
const first = () => $('[aria-invalid=true]')?.focus();

/* ---------- events ---------- */
const req = no => S.requests.find(r => r.no == no);
const toCard = (no, t) => { ($(`#r-${no} [data-next], #r-${no} .quote button, #r-${no}`) || main).focus({ preventScroll: true }); say(t); };
function setNeed(k) {
  const b = S.edit;
  if (Object.values(NEEDS).some(n => n.ex && n.ex === b.text)) { b.text = ''; if ($('#text')) $('#text').value = ''; }   // an untouched example belongs to the old goal
  b.need = k; if (!b.touched) { b.days = NEEDS[k].days; Object.assign(b, period0(NEEDS[k].days)); } b.read = '';
}
document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return; const d = t.dataset;
  if (t.id === 'menu') return menu(!$('#nav').classList.contains('open'));
  if (t.matches('.skip')) { e.preventDefault(); main.focus(); return; }
  if (d.ex) { S.edit = { ...fresh(), need: d.ex, text: NEEDS[d.ex].ex, size: 'palm', power: 'low', days: NEEDS[d.ex].days }; save(); return go('brief'); }
  if (d.route) panel(d.route);
  if (d.see) { S.filters = { q: '', r: d.see, n: '', s: 'price' }; save(); }
  if ('edit' in d && S.brief) { S.edit = { ...S.brief }; save(); }
  if (d.take) { if (d.take === 'other' && S.edit.text.trim().length < 10) { $('#ask').innerHTML = ''; need('text', false, 'Please describe your need in a sentence or two, so we can work with it.'); return first(); } setNeed(d.take); readText(S.edit); save(); return go('brief-2'); }
  if ('new' in d) { S.edit = fresh(); save(); draw(); return say('Brief cleared.'); }
  const to = t.getAttribute('href');
  if (to && to[0] === '#' && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); return go(to.slice(1)); }
  if (d.wipe === 'ask') { $('#wipe').innerHTML = '<span>Delete it all? This cannot be undone.</span><button class="btn small" data-wipe="yes">Yes, delete</button><button class="btn small line" data-wipe="no">Keep it</button>'; $('[data-wipe=no]').focus(); }
  if (d.wipe === 'no') { draw(false); $('[data-wipe]').focus({ preventScroll: true }); }
  if (d.wipe === 'yes') { try { localStorage.removeItem(KEY); } catch (e) {} S = blank(); draw(false); $('#wiped').textContent = 'Done. Nothing is stored any more.'; $('#wiped').focus({ preventScroll: true }); }
  if (d.way) { const w = ways(S.brief)[+d.way]; S.brief = { ...S.brief, ...w.p }; S.edit = { ...S.brief }; save(); draw(); say(headline(S.brief)); }
  if ('reset' in d) { S.filters = { q: '', r: '', n: '', s: 'price' }; save(); draw(false); $('#q').focus(); }
  if ('clear' in d) { S.compare = []; save(); $$('[data-cmp]').forEach(c => c.checked = false); tray(); ($('#count') || $('#lh') || main).focus({ preventScroll: true }); say('Comparison cleared.'); }
  if (d.drop) { S.compare = S.compare.filter(x => x !== d.drop); save(); draw(); }
  if (d.next) { const r = req(d.next); r.stage++; sent = null; save(); draw(false); toCard(r.no, STAGES[typeOf(r)][r.stage][0]); }
  if (d.yes) { const r = req(d.yes); r.stage++; save(); draw(false); toCard(r.no, STAGES[typeOf(r)][r.stage][0]); }
  if (d.no) { const r = req(d.no); r.closed = true; save(); draw(false); toCard(r.no, 'Declined.'); }
  if (d.del) { const i = S.requests.findIndex(r => r.no == d.del); gone = { i, r: S.requests[i] }; S.requests.splice(i, 1); sent = null; save(); draw(false); scrollTo(0, 0); $('[data-undo]').focus({ preventScroll: true }); say(`Request ${gone.r.no} deleted.`); }
  if ('undo' in d) { S.requests.splice(gone.i, 0, gone.r); const no = gone.r.no; gone = null; save(); draw(false); $('#r-' + no).focus(); say(`Request ${no} restored.`); }
  if (d.unlist) { S.listings = S.listings.filter(l => l.no != d.unlist); save(); draw(false); ($('#mine') || main).focus({ preventScroll: true }); say('Listing withdrawn.'); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#nav').classList.contains('open')) { menu(false); $('#menu').focus(); return; }
  if (!e.target.matches?.('[role=tab]')) return;
  const i = order.indexOf(e.target.dataset.route), n = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i + 2, ArrowLeft: i + 2, Home: 0, End: 2 }[e.key]; if (n === undefined) return;
  e.preventDefault(); const r = order[n % 3]; panel(r); $('#t-' + r).focus();
});
document.addEventListener('focusin', e => {            // never leave the focus hidden behind the comparison bar
  const t = $('#tray'); if (t.hidden || t.contains(e.target)) return;
  const a = e.target.getBoundingClientRect(), b = t.getBoundingClientRect(); if (a.height && a.height < innerHeight / 2 && a.bottom > b.top && b.bottom <= innerHeight + 1) scrollBy(0, a.bottom - b.top + 12);
});
document.addEventListener('input', e => {
  const t = e.target, b = S.edit, err = document.getElementById((t.type === 'radio' ? t.name : t.id) + '-e');
  if (err && !err.hidden) need(err.id.slice(0, -2), true);
  if (t.closest('#brief')) {
    const k = t.name || t.id;
    if (k === 'need') { setNeed(t.value); $('#text').placeholder = NEEDS[b.need].ex || 'What do you want to prove, measure or send?'; need('text', true); $('#ask').innerHTML = ''; }
    else if (k === 'budget-s') { b.budget = BUDGETS[+t.value]; $('#budget').value = b.budget; need('budget', true); }
    else if (k === 'budget') { if (+t.value >= 1000) { b.budget = Math.min(1e9, Math.round(+t.value)); $('#budget-s').value = stopOf(b.budget); } }
    else b[k] = t.type === 'range' ? +t.value : t.value;
    if (k === 'text') $('#ask').innerHTML = '';
    if (['days', 'from', 'to'].includes(k)) b.touched = true;
    if (k === 'start') { $('#start-o').textContent = plural(b.start, 'month'); t.setAttribute('aria-valuetext', plural(b.start, 'month')); }
    if (k === 'days') { $('#days-o').textContent = `${b.days} days`; t.setAttribute('aria-valuetext', `${b.days} days`); }
    if (k.startsWith('budget')) $('#budget-s').setAttribute('aria-valuetext', usd(b.budget));
    if (k === 'every') $('#period').innerHTML = period(b);
    if ((k === 'from' || k === 'to') && $('#span-o')) $('#span-o').textContent = span(b) > 0 ? plural(span(b), 'day') : '';
    if (step === 3) { $('#fit').innerHTML = fitCount(b); $('#next').textContent = goLabel(b); }
    save(); $('#side').innerHTML = side();
  }
  if (t.closest('#filters')) { S.filters = { q: $('#q').value, r: $('#fr').value, n: $('#fn').value, s: $('#fs').value }; save(); list(); }
  if (['name', 'org', 'mail'].includes(t.id)) { S.me[t.id] = t.value; save(); }
  if (t.id === 'qmail') { S.me.mail = t.value; save(); }
  if (t.closest('#list-form')) {
    const k = t.name || t.id.slice(2);
    if (k === 'kind') S.draft.kind = t.value;
    else if (t.dataset.check) D()[t.dataset.check] = $$(`[data-check=${t.dataset.check}]:checked`).map(x => x.value);
    else if (k === 'org' || k === 'mail') S.me[k] = t.value;
    else { D()[k] = t.value; if (k === 'sub') Object.assign(D(), { cap: '', low: '', high: '' }); if (k === 'model') Object.assign(D(), { low: '', high: '' }); }   // a price per slot is not a price per kg
    if (['kind', 'sub', 'orbit', 'model', 'unit'].includes(k)) { if (k === 'kind') tried = false; listForm(); $('#' + t.id).focus(); }
    save(); preview();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.cmp) {
    const id = t.dataset.cmp;
    if (t.checked && S.compare.length === 3) { t.checked = false; say('You can compare three offers at most.'); $('#tray span').textContent = 'Three at most. Untick one first.'; return; }
    S.compare = t.checked ? [...S.compare, id] : S.compare.filter(x => x !== id); save(); tray(); say(`${S.compare.length} of 3 selected.${S.compare.length > 1 ? ' The Compare link is at the end of the page.' : ''}`);
  }
  if (t.id === 'sort') $('#list').innerHTML = match(S.brief).fits.sort((a, b) => t.value === 'lead' ? a.o.lead - b.o.lead : total(a.o) - total(b.o)).map((m, i) => offerRow(m.o, 'h3', '', i ? '' : t.value === 'lead' ? 'Earliest start' : 'Lowest total')).join('');
});
const stamp = () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function submitBrief() {
  const b = S.edit, text = b.text.trim(), T = today(), end = addM(T, 36);
  if (step === 1) {
    if (!b.need && !text) { need('text', false, 'Describe your need here, or pick the closest option below.'); return first(); }
    if (!b.need) {                                     // never decide silently: suggest a category or ask
      const g = guess(text), hand = '<button type="button" class="btn small line" data-take="other">No, search by hand</button>';
      $('#ask').innerHTML = `<div class="ask">${g ? `<p><b>This sounds like: ${NEEDS[g].n}.</b> Is that right?</p><div class="go"><button type="button" class="btn small" data-take="${g}">Yes, show matching offers</button>${hand}</div>` : `<p><b>We are not sure which category fits.</b> Pick the closest one below to see offers now, or let us search by hand.</p><div class="go">${hand.replace('No, search', 'Search')}</div>`}</div>`;
      return $('#ask button').focus();
    }
    if (free(b) && text.length < 10) { need('text', false, 'Please describe your need in a sentence or two, so we can work with it.'); return first(); }
    readText(b); save(); return go('brief-2');
  }
  if (step === 2) {
    if (own(b)) { if (!pickOne('size', !!b.size, 'Please choose the closest size.') || !pickOne('power', !!b.power, 'Please choose the closest power level.')) return; }
    else {
      if (free(b) && !pickOne('hw', !!b.hw, 'Please choose one. “Not sure” is fine.')) return;
      const ok = [need('from', b.from >= T && b.from <= end, 'Please choose a date from today up to three years ahead.'), need('to', !!b.to && b.to >= b.from && b.to <= end, b.to && b.to < b.from ? 'This date is before the first one.' : 'Please choose a date up to three years ahead.')].every(Boolean);
      if (!ok) return first();
    }
    return go('brief-3');
  }
  if (!need('budget', +$('#budget').value >= 1000, 'Please enter at least $1,000.')) return first();
  if (!own(b) && !(b.from >= T && b.to >= b.from)) return go('brief-2');
  if (S.brief && S.brief.need !== b.need) S.compare = [];
  S.brief = { ...b }; searching = !free(b); save(); go('results');
  if (searching) timer = setTimeout(() => { searching = false; draw(); say(headline(S.brief)); }, 1200);
}
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, v = i => $('#' + i).value.trim();
  if (f.id === 'brief') return submitBrief();
  if (f.id === 'req') {
    const ok = [need('name', !!v('name'), 'Please enter your name.'), need('org', !!v('org'), 'Please enter your company or institute.'), need('mail', mailOk(v('mail')), 'Please enter an email address like name@company.com.')].every(Boolean);
    if (!ok) return first();
    const no = Math.max(1040, ...S.requests.map(r => r.no)) + 1;
    S.requests.unshift({ no, id: f.dataset.id, org: v('org'), date: stamp(), stage: 0, sent: { msg: $('#msg') ? v('msg') : '', rows: S.brief ? spec(S.brief).map(r => [r[1], r[2]]) : [] } }); sent = no; save(); return go('requests');
  }
  if (f.dataset.terms) {
    const no = f.dataset.terms; if (!need('terms' + no, $('#terms' + no).checked, 'Please accept the terms to see the name.')) return first();
    req(no).named = true; save(); draw(false); toCard(no, 'The provider’s name is shown.');
  }
  if (f.dataset.review) {
    const no = f.dataset.review, n = $(`[name=rate${no}]:checked`); if (!pickOne('rate' + no, !!n, 'Please choose a rating.')) return;
    req(no).review = { n: +n.value, t: v('rt' + no), show: $(`[name=as${no}]:checked`).value }; save(); draw(false); $('#r-' + no).focus({ preventScroll: true }); say('Review published.');
  }
  const listed = (title, kind) => { const no = Date.now(); S.listings.unshift({ no, title, kind, date: stamp() }); tried = false; save(); draw(); $('#mine').focus(); say('Thank you. Your listing is in review.'); };
  if (f.id === 'quick-form') {
    if (![need('qk', v('qk').length >= 5, 'Please tell us in a few words what is free.'), need('qmail', mailOk(v('qmail')), 'Please enter an email address like name@company.com.')].every(Boolean)) return first();
    listed(v('qk').slice(0, 60), 'Short message');
  }
  if (f.id === 'list-form') { tried = true; if (!checkListing()) return first(); const g = listing(), t = g.L.title.trim(); delete S.draft[g.kind]; listed(t, ROUTES[g.kind].n); }
});

$$('.brand').forEach(b => b.innerHTML = markSVG + '<span>orbitlane</span>');
if (cur === 'main') cur = 'home';
enter(false);
}
