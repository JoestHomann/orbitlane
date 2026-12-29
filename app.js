{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const main = $('#main'), order = ['existing', 'hosted', 'dedicated'];

/* ---------- state, kept in this browser only ---------- */
const KEY = 'orbitlane-prototype-1';
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => iso(new Date());
const addD = (s, n) => { const d = at(s); d.setDate(d.getDate() + n); return iso(d); };
const addM = (s, n) => { const d = at(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
const fmt = s => s ? at(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'date missing';
const span = b => b.from && b.to ? Math.round((at(b.to) - at(b.from)) / 864e5) + 1 : NaN;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const period0 = () => { const from = addM(today(), 3); return { from, to: addD(from, 89) }; };
const fresh = () => ({ need: '', text: '', hw: '', size: 'palm', power: 'low', every: 'weekly', days: 90, budget: 3, start: 18, region: 'Any', ...period0() });
let S = { brief: fresh(), done: false, compare: [], requests: [], draft: {} };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.brief) S = { ...S, ...o, brief: { ...fresh(), ...o.brief } }; if (!(S.brief.from >= today() && S.brief.to >= S.brief.from)) Object.assign(S.brief, period0()); } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let cur = location.hash.slice(1) || 'home', step = 1, searching = false, timer = 0, sent = null;

/* ---------- matching ---------- */
const commission = price => Math.max(price * FEE / 100, MIN_FEE);
const feeNote = price => price * FEE / 100 < MIN_FEE ? 'minimum fee' : `${FEE}%`;
const total = o => o.price + commission(o.price);
const own = b => !!NEEDS[b.need]?.own;
const free = b => b.need === 'other';                 // no category fits: an engineer matches the brief by hand
const once = b => !own(b) && !free(b) && b.every === 'once';
const inMonths = n => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };
// Own hardware: run time in days plus a deadline in months. Everything else: a window (once) or a period (weekly, daily).
const term = b => own(b) ? { days: b.days, by: addM(today(), b.start) } : once(b) ? { days: 1, by: b.to } : { days: span(b), by: b.from };
const when = b => own(b) ? `within ${plural(b.start, 'month')}` : `${once(b) ? 'between' : 'from'} ${fmt(b.from)} ${once(b) ? 'and' : 'to'} ${fmt(b.to)}`;
const rank = { once: 0, weekly: 1, daily: 2 };
function checks(o, b) {
  const c = [], { days, by } = term(b), ready = addM(today(), o.lead);
  if (own(b)) {
    if (o.route === 'existing') return [{ k: 'Hardware', ok: false, t: 'Your own hardware has to fly' }];
    c.push({ k: 'Mass', ok: o.kg >= SIZES[b.size].kg, t: `${o.kg} kg available, you need ${SIZES[b.size].kg} kg` });
    c.push({ k: 'Power', ok: o.w >= POWERS[b.power].w, t: `${o.w} W available, you need ${POWERS[b.power].w} W` });
  } else if (o.route === 'existing') {
    c.push({ k: 'How often', ok: rank[o.every] >= rank[b.every], t: `${EVERY[o.every]} possible, you asked for ${EVERY[b.every].toLowerCase()}` });
  }
  if (!once(b)) c.push({ k: 'Duration', ok: o.days >= days, t: `${o.days} days included, you need ${days}` });
  c.push({ k: 'Start', ok: ready <= by, t: own(b) ? `Ready in ${plural(o.lead, 'month')}, you allow ${b.start}` : `Ready from ${fmt(ready)}, ${once(b) ? 'your window ends' : 'you want to start'} ${fmt(by)}` });
  c.push({ k: 'Budget', ok: total(o) <= BUDGETS[b.budget], t: `${usd(total(o))} in total, your limit is ${usd(BUDGETS[b.budget])}` });
  if (b.region !== 'Any') c.push({ k: 'Region', ok: o.region === b.region, t: `Provider in ${o.region}` });
  return c;
}
function match(b) {
  const list = OFFERS.filter(o => o.uses.includes(b.need)).map(o => { const c = checks(o, b); return { o, c, miss: c.filter(x => !x.ok) }; });
  const fits = list.filter(m => !m.miss.length).sort((a, z) => total(a.o) - total(z.o));
  const near = list.filter(m => m.miss.length && !(own(b) && m.o.route === 'existing')).sort((a, z) => a.miss.length - z.miss.length || total(a.o) - total(z.o));
  return { fits, near };
}
// [customer's words, requirement, value, brief step it comes from]
function spec(b) {
  const n = NEEDS[b.need]; if (!n) return [];
  const r = free(b) ? [['Your own words', 'Need', b.text.trim() || 'Not described yet', 1]] : [[n.n, 'Orbit', n.orbit, 1]];
  if (free(b)) {
    r.push(['Your answer', 'Own hardware', HARDWARE[b.hw]?.spec || 'Not answered yet', 2], ['Your period', 'Preferred period', `${fmt(b.from)} to ${fmt(b.to)}`, 2]);
  } else if (own(b)) {
    r.push([SIZES[b.size].n, 'Mass and volume', `Up to ${SIZES[b.size].kg} kg, ${SIZES[b.size].vol}`, 2]);
    r.push([POWERS[b.power].n, 'Power', `${POWERS[b.power].w} W on average`, 2]);
    r.push([`${b.days} days of use`, 'Operating time', `${b.days} days after commissioning`, 2]);
  } else {
    r.push([EVERY[b.every], 'Revisit', { once: 'Single acquisition', weekly: '7 days or better', daily: '24 hours or better' }[b.every], 2]);
    r.push(once(b) ? ['Your window', 'Acquisition window', `Any day from ${fmt(b.from)} to ${fmt(b.to)}`, 2] : ['Your period', 'Operating period', `${fmt(b.from)} to ${fmt(b.to)}${span(b) > 0 ? `, ${plural(span(b), 'day')}` : ''}`, 2]);
  }
  if (!free(b)) r.push(['What you get back', 'Data', n.data, 2]);
  if (own(b)) r.push([`Within ${plural(b.start, 'month')}`, 'Operation from', `${inMonths(b.start)} at the latest`, 3]);
  r.push([`Up to ${usd(BUDGETS[b.budget])}`, 'Cost ceiling', `${usd(BUDGETS[b.budget])} in total, commission included`, 3]);
  if (b.region !== 'Any') r.push([`Provider in ${b.region}`, 'Provider region', b.region, 3]);
  return r;
}

/* ---------- small parts ---------- */
const field = (id, label, input, help = '') => `<div class="field"><label for="${id}">${label}</label>${input}${help ? `<small>${help}</small>` : ''}<p class="err" id="${id}-e" hidden></p></div>`;
const radios = (name, opts, val, cls = '') => `<div class="opts ${cls}">${opts.map(([v, n, d]) => `<label class="opt"><input type="radio" name="${name}" id="${name}-${v}" value="${v}" ${v === val ? 'checked' : ''}><span><b>${n}</b>${d ? `<em>${d}</em>` : ''}</span></label>`).join('')}</div>`;
const cmpBox = o => `<label class="cmp"><input type="checkbox" data-cmp="${o.id}" ${S.compare.includes(o.id) ? 'checked' : ''}> Compare<span class="sr"> ${o.name}</span></label>`;
const offerRow = (o, extra = '', tag = '') => `<article class="offer">
  <a class="thumb" href="#offer-${o.id}" tabindex="-1" aria-hidden="true">${satellite(o.route)}</a>
  <div class="what"><p class="kind">${ROUTES[o.route].n}${tag ? ` <mark>${tag}</mark>` : ''}</p><h3><a href="#offer-${o.id}">${o.name}</a></h3><p>${o.sum}</p>${extra}</div>
  <dl><div><dt>Total</dt><dd>${usd(total(o))}</dd></div><div><dt>Ready in</dt><dd>${o.lead} mo</dd></div><div><dt>Orbit</dt><dd>${o.alt} km</dd></div></dl>
  <div class="act"><a class="btn small line" href="#offer-${o.id}">View offer</a>${cmpBox(o)}</div></article>`;

/* ---------- pages ---------- */
const pages = {
home: () => ['Describe your need. We find the route.', `
<section class="hero"><img class="earth" src="assets/earth.webp" alt="" width="1800" height="1800">
  <svg class="orbits" viewBox="0 0 1000 800" aria-hidden="true"><path id="o1" d="M230 800C300 380 620 60 1010 70"/><path id="o2" d="M300 800C350 610 450 430 660 430"/><circle class="m1" r="9"/><circle class="m2" r="7"/><path d="M850 150v44M828 172h44M150 700v44M128 722h44"/></svg>
  <div class="wrap"><div class="lead"><h1>Describe your need.<br>We find the route.</h1>
  <p>Satellite data, capacity and missions through one platform. We compare every route to orbit and broker the cheapest fit.</p>
  <a class="btn" href="#brief">Find a capability</a>
  <p class="try">Or start from an example: <button data-ex="chip">test a sensor</button><button data-ex="thermal">map heat loss</button><button data-ex="link">connect remote sensors</button></p></div></div></section>

<section class="wrap pad who"><div class="split"><h2>Describe the need. We handle the rest.</h2><p>Hardware teams that want to test in orbit spend months asking scattered providers and still have no comparable offer. We take over everything after the first step.</p></div>
  <table class="lanes"><thead><tr><th scope="col">Step</th><th scope="col">Today</th><th scope="col">With orbitlane</th></tr></thead><tbody>
  ${['Describe the need', 'Translate it into specs', 'Compare routes and providers', 'Broker the deal'].map((t, i) => `<tr><th scope="row">${t}</th><td><i class="you"></i>You</td><td>${i ? '<i class="us"></i>orbitlane' : '<i class="you"></i>You'}</td></tr>`).join('')}</tbody></table></section>

<section class="dark"><div class="wrap pad"><div class="split"><h2>Three routes to orbit. One commission.</h2><p>${FEE}% on every brokered deal, whichever route fits. We check the cheapest route first. The coloured part of the satellite is what you pay for.</p></div>
  <div class="routes"><div role="tablist" aria-label="Routes to orbit" class="tabs">${order.map((r, i) => `<button role="tab" id="t-${r}" aria-controls="rpanel" aria-selected="${!i}" tabindex="${i ? -1 : 0}" data-route="${r}"><b>${ROUTES[r].n}</b><span>${ROUTES[r].short}</span></button>`).join('')}</div>
  <div id="rpanel" role="tabpanel" aria-labelledby="t-existing"></div></div></div></section>

<section class="wrap pad now"><div><h2>Launch got ten times cheaper. Finding the right offer did not.</h2>
  <div class="bars" role="img" aria-label="Launch cost per kilogram to low Earth orbit: about 18,500 dollars on average from 1970 to 2000, about 1,400 dollars on a Falcon Heavy in 2018"><div><span>1970–2000</span><i style="width:100%"></i><b>$18,500 per kg on average</b></div><div><span>2018</span><i class="hi" style="width:7.6%"></i><b>$1,400 per kg on a Falcon Heavy</b></div></div></div>
  <dl class="facts"><div><dt>10,000+</dt><dd>active satellites in orbit, about 70% of them private</dd></div><div><dt>133</dt><dd>first-time operators launched a small satellite in 2025</dd></div></dl>
  <p class="note src">Sources: launch cost to low Earth orbit: H. W. Jones, NASA Ames, <a href="https://ntrs.nasa.gov/citations/20200001093">ICES-2018-81</a> and <a href="https://ntrs.nasa.gov/api/citations/20200001091/downloads/20200001091.pdf">NTRS 20200001091</a>. Active satellites: Fraunhofer IPA, Start-up Workshop, lecture 1, 2026. First-time operators: BryceTech, Smallsats by the Numbers, 2026.</p></section>

<section class="lav"><div class="wrap pad split end"><div><h2>Fill free capacity without cold calls</h2><p>List an instrument, a payload slot or a complete mission. We send you customers whose requirements are already checked.</p></div><a class="btn line" href="#providers">List your capacity</a></div></section>`],

brief: () => {
  const b = S.brief, isOwn = own(b);
  const st = {
    1: `<h1>What do you want to get done?</h1>${field('text', 'Describe it in your own words', `<textarea id="text" rows="4" maxlength="600" placeholder="${esc(NEEDS[b.need]?.ex || 'What do you want to prove, measure or send?')}">${esc(b.text)}</textarea>`, 'An engineer reads this. No technical terms needed.')}
        <fieldset><legend>Which comes closest?</legend><p class="hint">This lets us show matching offers right away.</p>${radios('need', Object.entries(NEEDS).map(([k, n]) => [k, n.n, n.d]), b.need, 'two needs')}<p class="err" id="need-e" hidden></p></fieldset>`,
    2: free(b) ? `<h1>Two more questions</h1><fieldset><legend>Does your own hardware have to fly?</legend>${radios('hw', Object.entries(HARDWARE).map(([k, x]) => [k, x.n, x.d]), b.hw, 'three')}<p class="err" id="hw-e" hidden></p></fieldset><div id="period">${period(b)}</div>` : isOwn ? `<h1>What has to fly?</h1><fieldset><legend>How big is it?</legend>${radios('size', Object.entries(SIZES).map(([k, s]) => [k, s.n, s.d]), b.size, 'two')}</fieldset>
        <fieldset><legend>How much power does it draw, roughly?</legend>${radios('power', Object.entries(POWERS).map(([k, p]) => [k, p.n, `about ${p.w} W`]), b.power, 'three')}</fieldset>${daysField(b)}`
      : `<h1>How often, and when?</h1><p class="info">Good news: nothing has to be built or launched for this. We look at satellites already in orbit first.</p><fieldset><legend>Repeat</legend>${radios('every', Object.entries(EVERY).map(([k, n]) => [k, n]), b.every, 'three')}</fieldset><div id="period">${period(b)}</div>`,
    3: `<h1>What are your limits?</h1>${field('budget', `Budget, all included: <output id="budget-o">${usd(BUDGETS[b.budget])}</output>`, `<input type="range" id="budget" min="0" max="${BUDGETS.length - 1}" value="${b.budget}">`)}
        ${isOwn ? field('start', `Has to work in orbit within: <output id="start-o">${b.start} months</output>`, `<input type="range" id="start" min="1" max="36" value="${b.start}">`) : ''}
        <fieldset><legend>Where should the provider be based?</legend>${radios('region', [['Any', 'No preference'], ['Europe', 'Europe'], ['North America', 'North America']], b.region, 'three')}</fieldset>`
  }[step];
  return ['Find a capability', `<div class="wrap brief"><form id="brief" novalidate>${lane(step)}${st}
    <div class="go">${step > 1 ? '<button type="button" class="btn line" data-back>Back</button>' : ''}<button class="btn">${step < 3 || free(b) ? 'Continue' : 'Show offers'}</button></div></form>
    <aside id="side" aria-label="Your brief as requirements">${side()}</aside></div>`];
},

results: () => {
  const b = S.brief;
  if (!S.done || !b.need) return ['No brief yet', empty('There is nothing to compare yet', 'Answer three short questions and we show which routes fit.', '#brief', 'Start a brief')];
  if (free(b)) return ['Your brief', `<div class="wrap pad">${lane(4)}<h1>This one goes to an engineer</h1><p class="sub">Your need fits none of our standard categories, so we search for matching routes by hand. You get an answer within two working days.</p><table class="spec legal"><tbody>${spec(b).map(r => `<tr><th scope="row">${r[1]}</th><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table><div class="go"><a class="btn" href="#request-brief">Send my brief</a><a class="btn line" href="#brief">Change the brief</a></div></div>`];
  if (searching) return ['Checking routes', `<div class="wrap pad">${lane(4)}<h1>Checking routes, cheapest first</h1><div class="skel" aria-hidden="true">${order.map(r => `<div><span></span><p>${ROUTES[r].plural}</p><i></i><i></i></div>`).join('')}</div></div>`];
  const { fits, near } = match(b), best = fits[0];
  const verdict = r => {
    const f = fits.filter(m => m.o.route === r), all = near.filter(m => m.o.route === r);
    if (f.length) return { ok: 1, h: `${f.length} ${f.length === 1 ? 'offer fits' : 'offers fit'}`, t: `From ${usd(total(f[0].o))}, ready in ${Math.min(...f.map(m => m.o.lead))} months or less`.replace(/ready in (\d+) months or less/, (_, n) => `earliest start in ${n} ${n === '1' ? 'month' : 'months'}`) };
    if (own(b) && r === 'existing') return { h: 'Ruled out', t: 'Your own hardware has to fly, so an instrument already in orbit can’t do it.' };
    if (all.length) return { h: 'Outside your limits', t: all[0].miss.map(x => x.t).slice(0, 2).join('. ') + '.' };
    return { h: 'Not offered', t: 'No provider in our sample offers this for your need.' };
  };
  const head = best ? `The cheapest fit is ${best.o.route === 'existing' ? 'already in orbit' : best.o.route === 'hosted' ? 'a slot on someone else’s satellite' : 'a mission of your own'}: ${usd(total(best.o))}` : 'Nothing fits all your limits yet';
  return ['Your offers', `<div class="wrap pad res">${lane(4)}<h1>${head}</h1><p class="sub">${NEEDS[b.need].n}, up to ${usd(BUDGETS[b.budget])}, ${when(b)}. <a href="#brief">Change the brief</a></p>
  <ol class="verd">${order.map(r => { const v = verdict(r); return `<li class="${v.ok ? 'ok' : 'no'}">${satellite(r)}<div><p>${ROUTES[r].n}</p><h2>${v.h}</h2><span>${v.t}</span></div></li>`; }).join('')}</ol>
  ${fits.length ? `<div class="lhead"><h2>Offers that fit</h2><label for="sort">Sort by <select id="sort"><option value="price">Lowest total</option><option value="lead">Earliest start</option></select></label></div><div id="list">${fits.map((m, i) => offerRow(m.o, '', i ? '' : 'Lowest total')).join('')}</div>`
    : `<div class="fix"><h2>Ways forward</h2>${relax(b)}<p>Or let us look for you: in a paid feasibility study, an engineer checks whether and how your need can be met.</p><a class="btn line" href="#request-study">Ask for a feasibility study</a></div>`}
  ${near.length ? `<details class="near" ${fits.length ? '' : 'open'}><summary>${near.length} more ${near.length === 1 ? 'offer misses' : 'offers miss'} at least one limit</summary>${near.map(m => offerRow(m.o, `<p class="miss">${m.miss.map(x => x.t).join('<br>')}</p>`)).join('')}</details>` : ''}
  <p class="note">Sample data. Totals include our commission.</p></div>`];
},

capabilities: () => ['Capabilities', `<div class="wrap pad"><h1>Capabilities on offer</h1><p class="sub">Every offer uses the same units, so you can compare a data service with a payload slot. Not sure what you need? <a href="#brief">Describe it instead</a>.</p>
  <form class="filters" id="filters"><div class="field"><label for="q">Search</label><input id="q" type="search" placeholder="radar, 1U, coating" autocomplete="off"></div>
  <div class="field"><label for="fr">Route</label><select id="fr"><option value="">All routes</option>${order.map(r => `<option value="${r}">${ROUTES[r].plural}</option>`).join('')}</select></div>
  <div class="field"><label for="fn">Need</label><select id="fn"><option value="">All needs</option>${Object.entries(NEEDS).filter(([k]) => k !== 'other').map(([k, n]) => `<option value="${k}">${n.n}</option>`).join('')}</select></div>
  <div class="field"><label for="fs">Sort by</label><select id="fs"><option value="price">Lowest total</option><option value="lead">Earliest start</option><option value="alt">Lowest orbit</option></select></div></form>
  <p id="count" class="count" aria-live="polite"></p><div id="list"></div><p class="note">Sample data. Totals include our commission.</p></div>`],

offer: id => {
  const o = OFFERS.find(x => x.id === id); if (!o) return pages.missing();
  const r = ROUTES[o.route], b = S.brief, c = S.done && b.need && !free(b) ? (o.uses.includes(b.need) ? checks(o, b) : [{ k: 'Need', ok: false, t: `Not made for “${NEEDS[b.need].n}”` }]) : null;
  const hw = o.route !== 'existing';
  return [o.name, `<div class="wrap pad"><a class="back" href="${S.done && !free(S.brief) ? '#results' : '#capabilities'}">${S.done && !free(S.brief) ? 'Back to your offers' : 'All capabilities'}</a>
  <div class="det"><div><p class="kind">${r.n}</p><h1>${o.name}</h1><p class="sub">${o.sum}</p><figure>${satellite(o.route)}<figcaption>${r.get}. That is the coloured part.</figcaption></figure>
  <h2>Technical data</h2><table class="spec"><tbody>${[['Orbit', `${o.alt} km, ${o.inc}`], hw && ['Payload mass', `up to ${o.kg} kg`], hw && ['Power', `${o.w} W on average`], [hw ? 'Data to ground' : 'Output', o.data], ['Time in orbit included', `${o.days} days`], ['Ready in', `${o.lead} ${o.lead === 1 ? 'month' : 'months'}`]].filter(Boolean).map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>
  <h2>Included</h2><ul class="incl">${o.incl.map(x => `<li>${x}</li>`).join('')}</ul>${profile(o)}</div>
  <aside class="buy"><table><tbody><tr><th scope="row">Provider price</th><td>${usd(o.price)}</td></tr><tr><th scope="row">orbitlane commission, ${feeNote(o.price)}</th><td>${usd(commission(o.price))}</td></tr><tr class="sum"><th scope="row">Total</th><td>${usd(total(o))}</td></tr></tbody></table>
  <a class="btn" href="#request-${o.id}">Request a quote</a><p class="small">Free and not binding. The final price comes with the quote.</p>${cmpBox(o)}
  ${c ? `<h2>Against your brief</h2><ul class="chk">${c.map(x => `<li class="${x.ok ? 'y' : 'n'}"><b>${x.k}: ${x.ok ? 'fits' : 'does not fit'}</b><span>${x.t}</span></li>`).join('')}</ul>` : S.done && free(b) ? '<p class="small">Request a quote and an engineer checks this offer against your brief.</p>' : `<p class="small">Want to know if this fits? <a href="#brief">Fill in a short brief</a> and we check it.</p>`}</aside></div><p class="note">Sample data.</p></div>`];
},

compare: () => {
  const os = S.compare.map(i => OFFERS.find(o => o.id === i)).filter(Boolean);
  if (os.length < 2) return ['Compare', empty('Pick at least two offers', 'Tick “Compare” on two or three offers and they appear here side by side.', S.done && !free(S.brief) ? '#results' : '#capabilities', 'Go to offers')];
  const low = f => Math.min(...os.map(f)), high = f => Math.max(...os.map(f));
  const rows = [['Route', o => ROUTES[o.route].n], ['Provider price', o => usd(o.price)], ['Commission', o => `${usd(commission(o.price))} (${feeNote(o.price)})`], ['Total', o => usd(total(o)), o => total(o) === low(total)], ['Total per day of use', o => usd(total(o) / o.days), o => total(o) / o.days === low(x => total(x) / x.days)], ['Ready in', o => `${o.lead} months`.replace(/^1 months/, '1 month'), o => o.lead === low(x => x.lead)], ['Time in orbit', o => `${o.days} days`, o => o.days === high(x => x.days)], ['Orbit', o => `${o.alt} km, ${o.inc}`], ['Payload mass', o => o.kg ? `${o.kg} kg` : 'No own hardware'], ['Power', o => o.w ? `${o.w} W` : 'Not needed'], ['Data', o => o.data], ['Provider region', o => o.region]];
  return ['Compare', `<div class="wrap pad"><a class="back" href="${S.done && !free(S.brief) ? '#results' : '#capabilities'}">Back to offers</a><h1>Side by side, in the same units</h1><p class="sub">The best value in a row is marked.</p>
  <div class="scroll"><table class="side"><thead><tr><td></td>${os.map(o => `<th scope="col">${satellite(o.route)}<a href="#offer-${o.id}">${o.name}</a></th>`).join('')}</tr></thead><tbody>${rows.map(([k, f, best]) => `<tr><th scope="row">${k}</th>${os.map(o => `<td${best && best(o) && !os.every(best) ? ' class="best"' : ''}>${f(o)}</td>`).join('')}</tr>`).join('')}
  <tr><td></td>${os.map(o => `<td><a class="btn small" href="#request-${o.id}">Request a quote</a><button class="link" data-drop="${o.id}">Remove</button></td>`).join('')}</tr></tbody></table></div><p class="note">Sample data.</p></div>`];
},

request: id => {
  const o = OFFERS.find(x => x.id === id), study = id === 'study', byHand = id === 'brief'; if (!o && !study && !byHand) return pages.missing();
  const b = S.brief;
  return ['Request a quote', `<div class="wrap pad narrow"><a class="back" href="${o ? '#offer-' + id : '#results'}">Back</a><h1>${study ? 'Ask for a feasibility study' : byHand ? 'Send your brief to an engineer' : 'Request a quote'}</h1><p class="sub">${byHand ? 'An engineer reads your brief and replies with matching routes. Free and not binding.' : study ? 'We check whether and how your need can be met. This is a paid service. We tell you the price before we start.' : `${o.name}, ${usd(total(o))} in total. Free and not binding.`}</p>
  <form id="req" data-id="${id}" novalidate><div class="pair">${field('name', 'Your name', '<input id="name" autocomplete="name">')}${field('org', 'Company or institute', '<input id="org" autocomplete="organization">')}</div>
  ${field('mail', 'Work email', '<input id="mail" type="email" autocomplete="email">')}${field('msg', byHand ? 'Your need' : 'Anything the engineer should know? (optional)', `<textarea id="msg" rows="4" maxlength="800">${esc(b.text)}</textarea>`)}
  ${study ? '' : `<div class="field"><label class="tick"><input type="checkbox" id="terms"> <span>I accept the brokerage terms: if I buy from a provider that orbitlane introduced to me, the order goes through orbitlane.</span></label><small>That is why we can show you the provider’s name with the quote, before you sign anything.</small><p class="err" id="terms-e" hidden></p></div>`}
  ${S.done && b.need ? `<details><summary>Your brief goes along with this request</summary><table class="spec"><tbody>${spec(b).map(r => `<tr><th scope="row">${r[1]}</th><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></details>` : ''}
  <button class="btn">Send request</button><p class="note">Prototype: nothing is sent. The request is only stored in this browser.</p></form></div>`];
},

requests: () => {
  if (!S.requests.length) return ['My requests', empty('No requests yet', 'Once you ask for a quote, you follow it here from the first check to the results.', '#brief', 'Find a capability')];
  return ['My requests', `<div class="wrap pad"><h1>${sent ? 'Thank you, we have your request' : 'My requests'}</h1><p class="sub">${sent ? 'This is where you follow it from here on.' : 'From the first check to the results.'}</p>${S.requests.map(r => {
    const o = OFFERS.find(x => x.id === r.id), last = r.stage === STAGES.length - 1;
    return `<article class="req" id="r-${r.no}"><header><div><p class="kind">Request ${r.no}, ${esc(r.date)}</p><h2>${o ? o.name : r.id === 'brief' ? 'Your brief, matched by hand' : 'Feasibility study'}</h2><p>${esc(r.org)}</p>${r.text ? `<p class="said">${esc(r.text)}</p>` : ''}</div>${o ? `<b>${usd(total(o))}</b>` : ''}</header>
    <ol class="stages">${STAGES.map(([t], i) => `<li class="${i < r.stage ? 'past' : i === r.stage ? 'cur' : ''}" ${i === r.stage ? 'aria-current="step"' : ''}><span>${t}</span></li>`).join('')}</ol>
    <p class="msg"><b>${STAGES[r.stage][0]}.</b> ${STAGES[r.stage][1]}${o && r.stage >= 2 ? ` Provider: Sample operator ${PROVIDERS[o.by].code}, ${o.region}.` : ''}</p>${o && last ? review(r) : ''}
    <div class="go">${last ? '' : `<button class="btn small line" data-next="${r.no}">Demo: skip to next stage</button>`}<button class="link" data-del="${r.no}">Delete request</button></div></article>`; }).join('')}</div>`];
},

providers: () => ['Providers', `<div class="wrap pad sup"><div><h1>Fill your capacity without cold calls</h1><p class="sub">Sell unused capacity on your satellites and missions, with no sales effort of your own. We bring customers whose requirements are already translated into mass, power, orbit and data.</p>
  <form id="list-form" novalidate><fieldset><legend>What can you offer?</legend>${radios('kind', order.map(r => [r, ROUTES[r].n, { existing: 'time on an instrument or link', hosted: 'a free payload slot', dedicated: 'complete missions' }[r]]), S.draft.kind || 'hosted', 'three')}</fieldset>
  <div id="dyn"></div><button class="btn">Submit for review</button></form></div>
  <aside class="pre"><h2>How customers will see it</h2><div id="preview"></div><ul class="plain"><li>Listing is free. Our ${FEE}% commission is added to your price and only due when a deal is closed.${MIN_FEE ? ` For small orders, a minimum of ${usd(MIN_FEE)} applies.` : ''}</li><li>Customers first see your checked profile without the name. The name appears with your quote, once they have accepted the brokerage terms.</li><li>After each completed order, the customer can review you.</li><li>An engineer checks every listing before it goes live.</li></ul></aside></div>`],

companies: () => ['For companies', `<div class="wrap pad"><div class="entry"><h1>The whole market in one view</h1><p class="sub">Compare costs, providers and routes to orbit without building up space expertise first. We handle the deal from the first question to the contract.</p><a class="btn" href="#brief">Describe your need</a></div>
  <div class="ent"><section><h2>Quotes you can put next to each other</h2><p>Providers quote in different orbits, data sheets and price models. We convert every quote into the same items: total cost, cost per day of use, start date, mass, power and data.</p></section>
  <section><h2>A check before you commit</h2><p>For complex needs we offer a paid feasibility study. An engineer checks your requirements before you spend money on hardware or a slot. The study is priced separately from the commission.</p></section>
  <section><h2>Paperwork followed through</h2><p>Export control, frequency licences and insurance differ per project. We track them with the provider and show the status under My requests.</p></section>
  <section><h2>A ranking you can audit</h2><p>We always check the cheapest route first and list by total cost. Our commission is the same on every route, so we gain nothing by steering you towards one. We own no satellites.</p></section>
  <section><h2>Providers we have checked</h2><p>We check company register, earlier flights and insurance before a listing goes live. You see that profile with every offer, and the provider’s name with the quote, before you sign.</p></section>
  <section><h2>Reviews from completed orders only</h2><p>A review can only be written by a customer whose results have been delivered. Providers cannot remove it.</p></section></div></div>
  <section class="dark"><div class="wrap pad"><div class="split"><h2>One commission: ${FEE}% on every route</h2><p>Shown as its own line in every quote.${MIN_FEE ? ` Small orders carry a minimum fee of ${usd(MIN_FEE)}.` : ''}</p></div><table class="lanes"><thead><tr><th scope="col">Order value</th><th scope="col">Commission</th><th scope="col">You pay</th></tr></thead><tbody>${[20000, 200000, 2000000].map(p => `<tr><th scope="row">${usd(p)}</th><td>${usd(commission(p))} (${feeNote(p)})</td><td>${usd(p + commission(p))}</td></tr>`).join('')}</tbody></table><p class="note">Example values. Commission and minimum fee are model assumptions that we test in the pilots.</p></div></section>`],

imprint: () => ['Impressum', `<div class="wrap pad narrow"><h1>Impressum</h1><p class="sub">Information according to Section 5 DDG (German Digital Services Act).</p><table class="spec legal"><tbody>${IMPRINT.filter(x => x.v || x.req).map(x => `<tr><th scope="row">${x.l}</th><td>${x.v ? esc(x.v) : '<mark class="gap">Still missing</mark>'}</td></tr>`).join('')}</tbody></table>
  <h2>About this website</h2><p>orbitlane is a student project from the start-up workshop “Start-Up Workshop in der Luft- und Raumfahrttechnik”. This website is a clickable prototype. It offers no real services: all offers, providers and prices are sample data and no contract can be concluded here.</p></div>`],

privacy: () => ['Privacy', `<div class="wrap pad narrow legaltext"><h1>Privacy</h1><p class="sub">This prototype sends nothing you enter to us.</p>
  <h2>What you type in</h2><p>Your brief, requests, reviews and listing drafts, including names and email addresses, are stored only in this browser (local storage) so that the demo keeps working when you reload. We cannot see them. You can delete them at any time.</p><button class="btn small line" data-wipe>Delete everything stored here</button><p id="wiped" class="small" role="status"></p>
  <h2>Cookies and tracking</h2><p>There are none. Fonts and images come with the website itself.</p>
  <h2>Hosting</h2><p>If you open this website on GitHub Pages, GitHub (GitHub, Inc., USA) processes technical access data such as your IP address in order to deliver the pages. See the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>.</p>
  <h2>Contact</h2><p>The responsible person is named in the <a href="#imprint">Impressum</a>.</p></div>`],

missing: () => ['Page not found', empty('This page does not exist', 'The link may be old.', '#home', 'Go to the start page')]
};
const stars = n => `<span class="stars" role="img" aria-label="${n} out of 5">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= Math.round(n) ? 'on' : ''}"></i>`).join('')}</span>`;
const reviewsOf = by => S.requests.filter(r => r.review && OFFERS.find(o => o.id === r.id)?.by === by);
function profile(o) {
  const p = PROVIDERS[o.by], rs = reviewsOf(o.by);
  return `<h2>Provider ${p.code}</h2><p>Checked by orbitlane. You see the name with your quote, before you sign.</p><table class="spec"><tbody><tr><th scope="row">Based in</th><td>${o.region}</td></tr><tr><th scope="row">In operation since</th><td>${p.since}</td></tr><tr><th scope="row">Satellites in orbit</th><td>${p.sats}</td></tr><tr><th scope="row">Customer orders flown</th><td>${p.orders}</td></tr><tr><th scope="row">Checked documents</th><td>${PROVIDER_CHECKS.join('<br>')}</td></tr></tbody></table>
  <h3 class="revh">Reviews</h3>${rs.length ? rs.map(r => `<blockquote class="rev">${stars(r.review.n)}${r.review.t ? `<p>${esc(r.review.t)}</p>` : ''}<footer>${esc(r.org)}, order ${r.no}</footer></blockquote>`).join('') : '<p>No reviews yet. Only customers with a completed order through orbitlane can write one.</p>'}`;
}
function review(r) {
  if (r.review) return `<div class="rev">${stars(r.review.n)}${r.review.t ? `<p>${esc(r.review.t)}</p>` : ''}<footer>Your review, visible on the <a href="#offer-${r.id}">offer page</a></footer></div>`;
  return `<form class="revf" data-review="${r.no}" novalidate><fieldset><legend>How was the provider?</legend>${radios('rate' + r.no, [['5', 'Very good'], ['4', 'Good'], ['3', 'Okay'], ['2', 'Poor'], ['1', 'Very poor']], '', 'five')}<p class="err" id="rate${r.no}-e" hidden></p></fieldset>${field('rt' + r.no, 'What should other customers know? (optional)', `<textarea id="rt${r.no}" rows="3" maxlength="500"></textarea>`)}<button class="btn small">Publish review</button></form>`;
}
const empty = (h, p, l, t) => `<div class="wrap pad empty">${satellite('hosted')}<div><h1>${h}</h1><p class="sub">${p}</p><a class="btn" href="${l}">${t}</a></div></div>`;
const period = b => `<fieldset><legend>${once(b) ? 'Which dates would work?' : 'For which period?'}${once(b) ? '' : ` <output id="span-o">${span(b) > 0 ? plural(span(b), 'day') : ''}</output>`}</legend><div class="pair">
  ${field('from', once(b) ? 'Earliest date' : 'First day', `<input type="date" id="from" min="${today()}" max="${addM(today(), 36)}" value="${b.from}">`)}${field('to', once(b) ? 'Latest date' : 'Last day', `<input type="date" id="to" min="${today()}" max="${addM(today(), 36)}" value="${b.to}">`)}</div>
  ${once(b) ? '<p class="small">It happens once, on any day in this window. A wider window leaves more offers to choose from.</p>' : ''}</fieldset>`;
const daysField = b => field('days', `How long should it run? <output id="days-o">${b.days} days</output>`, `<input type="range" id="days" min="10" max="365" step="5" value="${b.days}">`);
function lane(n) {
  const L = ['Need', 'Details', 'Limits', 'Offers'], pt = t => [20 + 560 * t, 62 - 200 * t * (1 - t)];
  return `<div class="lane" role="img" aria-label="Step ${n} of 4: ${L[n - 1]}"><svg viewBox="0 0 600 92"><path d="M20 62Q300 -38 580 62"/>${L.map((l, i) => { const [x, y] = pt(i / 3); return `<circle cx="${x}" cy="${y}" r="${i + 1 === n ? 9 : 4.5}" class="${i + 1 === n ? 'cur' : i + 1 < n ? 'past' : ''}"/><text x="${x}" y="${y + 27}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}" dx="${i === 0 ? -12 : i === 3 ? 12 : 0}" class="${i + 1 === n ? 'cur' : ''}">${l}</text>`; }).join('')}</svg></div>`;
}
function side() {
  const b = S.brief; if (!b.need) return `<h2>What providers will read</h2><p>Describe your need and it turns into technical requirements here.</p>`;
  const rows = spec(b).filter(r => r[3] <= step), n = match(b).fits.length;
  return `<h2>What providers will read</h2><dl>${rows.map(r => `<div><dt>${r[1]}</dt><dd>${esc(r[2])}</dd><small>from: ${r[0]}</small></div>`).join('')}</dl>${step === 3 && free(b) ? '<p class="n">An engineer matches this brief by hand.</p>' : step === 3 ? `<p class="n"><b>${n}</b> ${n === 1 ? 'offer fits' : 'offers fit'} right now</p>` : ''}`;
}
function relax(b) {
  const out = [], T = today(), fits = p => match({ ...b, ...p }).fits.length;
  const add = (p, t) => out.push(`<button class="btn small" data-relax='${JSON.stringify(p)}'>${t}</button>`);
  const i = BUDGETS.findIndex((v, i) => i > b.budget && fits({ budget: i }));
  if (i > 0) add({ budget: i }, `Raise the budget to ${usd(BUDGETS[i])}`);
  const { days, by } = term(b);
  const later = m => own(b) ? { start: m } : once(b) ? { to: addM(T, m) } : { from: addM(T, m), to: addD(addM(T, m), days - 1) };
  const m = Array.from({ length: 36 }, (_, i) => i + 1).find(m => addM(T, m) > by && (own(b) || later(m).to <= addM(T, 36)) && fits(later(m)));
  if (m) add(later(m), own(b) ? `Allow ${m} months` : once(b) ? `Extend the window to ${fmt(addM(T, m))}` : `Start on ${fmt(addM(T, m))}`);
  const shorter = n => own(b) ? { days: n } : { to: addD(b.from, n - 1) };
  const n = once(b) ? 0 : [365, 180, 120, 90, 60].find(n => n < days && fits(shorter(n)));
  if (n) add(shorter(n), `Shorten it to ${n} days`);
  if (b.region !== 'Any' && fits({ region: 'Any' })) add({ region: 'Any' }, 'Accept any region');
  if (!out.length) add({ budget: BUDGETS.length - 1, region: 'Any', ...(own(b) ? { start: 36, days: Math.min(b.days, 90) } : once(b) ? { to: addM(T, 36) } : { from: addM(T, 28), to: addD(addM(T, 28), 89) }) }, 'Open up all limits');
  return `<div class="go">${out.join('')}</div>`;
}

/* ---------- drawing ---------- */
function tray() {
  const t = $('#tray'), n = S.compare.length, h = cur;
  t.hidden = !n || /^(compare|request|brief|home|providers|companies|imprint|privacy)/.test(h);
  t.innerHTML = `<span>${n} of 3 selected</span><div><button class="link" data-clear>Clear</button>${n > 1 ? '<a class="btn small" href="#compare">Compare</a>' : '<span>Pick one more</span>'}</div>`;
}
function panel(r) {
  const os = OFFERS.filter(o => o.route === r), lo = os.reduce((a, o) => total(o) < total(a) ? o : a);
  $('#rpanel').innerHTML = `${satellite(r)}<div class="rtext"><p>${ROUTES[r].text}</p><dl><div><dt>From</dt><dd>${usd(total(lo))}</dd></div><div><dt>Earliest start</dt><dd>${Math.min(...os.map(o => o.lead))} mo</dd></div></dl><a href="#capabilities" data-see="${r}">See ${ROUTES[r].plural.toLowerCase()}</a><p class="note">Sample prices</p></div>`;
  $('#rpanel').setAttribute('aria-labelledby', 't-' + r);
  $$('[data-route]').forEach(t => { const on = t.dataset.route === r; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; });
}
let preset = '';
function list() {
  const q = $('#q').value.trim().toLowerCase(), r = $('#fr').value, n = $('#fn').value, s = $('#fs').value;
  const os = OFFERS.filter(o => (!r || o.route === r) && (!n || o.uses.includes(n)) && (!q || [o.name, o.sum, o.data, ...o.incl, ROUTES[o.route].n, ...o.uses.map(u => NEEDS[u].n)].join(' ').toLowerCase().includes(q))).sort((a, b) => s === 'price' ? total(a) - total(b) : a[s] - b[s]);
  $('#count').textContent = `${os.length} ${os.length === 1 ? 'offer' : 'offers'}`;
  $('#list').innerHTML = os.map(o => offerRow(o)).join('') || `<div class="fix"><h2>No offer matches these filters</h2><p>Remove a filter, or describe what you need and we search beyond the list.</p><div class="go"><button class="btn small line" data-reset>Clear filters</button><a class="btn small" href="#brief">Describe your need</a></div></div>`;
}
/* listing form: the questions depend on the capability, see LISTING in data.js */
function listing() {
  const L = S.draft, kind = L.kind || 'hosted', subs = LISTING[kind], sub = subs[L.sub] ? L.sub : Object.keys(subs)[0], T = subs[sub];
  const orbit = ORBITS[L.orbit] ? L.orbit : 'sso', alt = ORBITS[orbit].alt, pick = (id, o) => o.includes(L[id]) ? L[id] : o[0];
  const unit = pick('unit', T.units), model = pick('model', T.models);
  const groups = [
    ['The offer', [
      Object.keys(subs).length > 1 && { id: 'sub', l: 'What kind of capability?', t: 'select', o: Object.entries(subs).map(([k, s]) => [k, s.n]), v: sub, wide: true },
      { id: 'title', l: 'Name of the offer', t: 'text', ph: { existing: 'Thermal images at night', hosted: '1U slot with pointing', dedicated: '6U satellite, turnkey' }[kind], wide: true, max: 60 },
      { id: 'cap', l: 'How much is free?', t: 'number', ph: { existing: 40, hosted: 2, dedicated: 3 }[kind] },
      { id: 'unit', l: 'Unit', t: 'select', o: T.units, v: unit },
      { id: 'avail', l: 'Available from', t: 'date' },
      { id: 'until', l: 'Available until', t: 'date', opt: true }]],
    ['Orbit', [
      { id: 'orbit', l: 'Which orbit?', t: 'select', o: Object.entries(ORBITS).map(([k, o]) => [k, o.n]), v: orbit, wide: !alt },
      alt && { id: 'alt', l: 'Altitude in km', t: 'number', ph: ORBITS[orbit].ph, lo: alt[0], hi: alt[1] }]],
    ['Technical data', T.fields],
    ['Price', [
      { id: 'model', l: 'Price model', t: 'select', o: T.models, v: model, wide: true },
      { id: 'low', l: `Lowest price in USD, ${model}`, t: 'number', ph: 'from' },
      { id: 'high', l: `Highest price in USD, ${model}`, t: 'number', ph: 'to', opt: true, help: 'Leave empty for a fixed price.' }]],
    ['About you', [
      { id: 'notes', l: 'Anything else customers or we should know?', t: 'area', opt: true, wide: true },
      { id: 'smail', l: 'Work email', t: 'email', wide: true }]]
  ].map(([n, f]) => [n, f.filter(Boolean)]);
  return { kind, T, orbit, alt, unit, model, groups, fields: groups.flatMap(g => g[1]) };
}
function listForm() {
  const L = S.draft;
  $('#dyn').innerHTML = listing().groups.map(([n, fs]) => `<fieldset class="grp"><legend>${n}</legend><div class="pair">${fs.map(f => {
    const id = 'l-' + f.id, v = esc(L[f.id] ?? ''), lab = f.l + (f.opt ? ' (optional)' : '');
    if (f.t === 'checks') return `<div class="field wide"><p class="lab" id="${id}">${lab}</p><div class="ticks" role="group" aria-labelledby="${id}">${f.o.map((o, i) => `<label class="tick"><input type="checkbox" data-check="${f.id}" value="${o}" id="${id}-${i}" ${(L[f.id] || []).includes(o) ? 'checked' : ''}> <span>${o}</span></label>`).join('')}</div></div>`;
    const el = f.t === 'select' ? `<select id="${id}">${f.o.map(o => { const [k, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${k}" ${k === (f.v ?? L[f.id]) ? 'selected' : ''}>${t}</option>`; }).join('')}</select>`
      : f.t === 'area' ? `<textarea id="${id}" rows="3" maxlength="800">${v}</textarea>`
      : `<input id="${id}" type="${f.t}" value="${v}" ${f.t === 'number' ? 'inputmode="decimal" step="any" min="0"' : ''} ${f.t === 'date' ? `min="${today()}"` : ''} ${f.t === 'email' ? 'autocomplete="email"' : ''} ${f.max ? `maxlength="${f.max}"` : ''} placeholder="${esc(f.ph ?? '')}">`;
    return field(id, lab, el, f.help).replace('class="field"', `class="field${f.wide ? ' wide' : ''}"`);
  }).join('')}</div></fieldset>`).join('');
}
const money = v => v < 100 ? '$' + v.toFixed(2).replace(/\.00$/, '') : usd(v);
function preview() {
  const L = S.draft, g = listing(), lo = +L.low, hi = +L.high, whole = WHOLE_ORDER.includes(g.model);
  const gross = p => money(p + (whole ? commission(p) : p * FEE / 100));
  const price = lo > 0 ? `${gross(lo)}${hi > lo ? ` to ${gross(hi)}` : ''}` : 'Open';
  const rows = g.T.fields.map(f => [f.l, f.t === 'checks' ? (L[f.id] || []).join(', ') : f.t === 'select' ? L[f.id] || f.o[0] : L[f.id]]).filter(r => r[1]);
  $('#preview').innerHTML = `<div class="card">${satellite(g.kind)}<p class="kind">${ROUTES[g.kind].n}${g.T.n ? `, ${g.T.n.toLowerCase()}` : ''}</p><h3>${esc(L.title || 'Name of your offer')}</h3>
  <dl><div><dt>Price ${g.model}</dt><dd>${price}</dd></div><div><dt>Capacity</dt><dd>${+L.cap > 0 ? esc(L.cap) + ' ' + g.unit : 'Open'}</dd></div><div><dt>Orbit</dt><dd>${g.alt ? (+L.alt > 0 ? esc(L.alt) + ' km' : 'Open') : ORBITS[g.orbit].n}</dd></div><div><dt>From</dt><dd>${L.avail ? fmt(L.avail) : 'Open'}</dd></div></dl>
  ${rows.length ? `<table class="spec"><tbody>${rows.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join('')}</tbody></table>` : ''}<p class="small">Price includes our ${FEE}% commission.${MIN_FEE ? ` Minimum fee per order: ${usd(MIN_FEE)}.` : ''}</p></div>`;
}
function draw(focus = true) {
  const [p, id] = cur.split('-');
  const [title, html] = (Object.prototype.hasOwnProperty.call(pages, p) ? pages[p] : pages.missing)(id);
  main.innerHTML = html; document.title = p === 'home' ? 'orbitlane prototype' : `${title} | orbitlane`;
  $$('#nav a').forEach(a => a.getAttribute('href') === '#' + p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#navreq').textContent = 'My requests' + (S.requests.length ? ` (${S.requests.length})` : '');
  $('#nav').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false');
  if (p === 'home') panel('existing');
  if (p === 'capabilities') { if (preset) $('#fr').value = preset; preset = ''; list(); }
  if (p === 'providers') { listForm(); preview(); }
  tray();
  if (focus) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
// The current page is kept in `cur`, so links also work in viewers that block address changes.
function enter() {
  if (cur !== 'requests') sent = null;
  if (cur === 'brief') step = 1;
  if (cur !== 'results') { clearTimeout(timer); searching = false; }
  draw();
}
function go(h) { cur = h; try { location.hash = h; } catch (e) {} enter(); }
addEventListener('hashchange', () => { const h = location.hash.slice(1) || 'home'; if (h !== cur && h !== 'main') { cur = h; enter(); } });

/* ---------- validation ---------- */
function need(id, ok, msg) {
  const e = $(`#${id}-e`), i = $('#' + id); e.hidden = ok; e.textContent = ok ? '' : msg;
  if (i) { i.setAttribute('aria-invalid', !ok); ok ? i.removeAttribute('aria-describedby') : i.setAttribute('aria-describedby', id + '-e'); }
  return ok;
}
const mailOk = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const first = () => $('[aria-invalid=true]')?.focus();

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button,a'); if (!t) return; const d = t.dataset;
  if (t.id === 'menu') { const o = $('#nav').classList.toggle('open'); t.setAttribute('aria-expanded', o); }
  if (t.matches('.skip')) { e.preventDefault(); main.focus(); return; }
  if (d.ex) { S.brief = { ...fresh(), need: d.ex, text: NEEDS[d.ex].ex, days: d.ex === 'chip' ? 180 : 90 }; S.done = false; save(); go('brief'); }
  if (d.route) panel(d.route);
  if (d.see) preset = d.see;
  const to = t.getAttribute('href');
  if (to && to[0] === '#' && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); go(to.slice(1)); return; }
  if ('wipe' in d) { try { localStorage.removeItem(KEY); } catch (e) {} S = { brief: fresh(), done: false, compare: [], requests: [], draft: {} }; $('#navreq').textContent = 'My requests'; $('#wiped').textContent = 'Done. Nothing is stored any more.'; }
  if ('back' in d) { step--; draw(); }
  if (d.relax) { Object.assign(S.brief, JSON.parse(d.relax)); save(); draw(); }
  if ('reset' in d) { $('#filters').reset(); list(); $('#q').focus(); }
  if ('clear' in d) { S.compare = []; save(); $$('[data-cmp]').forEach(c => c.checked = false); tray(); }
  if (d.drop) { S.compare = S.compare.filter(x => x !== d.drop); save(); draw(); }
  if (d.next) { const r = S.requests.find(r => r.no == d.next); r.stage++; sent = null; save(); draw(false); ($(`[data-next="${r.no}"]`) || main).focus({ preventScroll: true }); $('#live').textContent = STAGES[r.stage][0]; }
  if (d.del) { S.requests = S.requests.filter(r => r.no != d.del); sent = null; save(); draw(); }
});
document.addEventListener('keydown', e => {
  if (!e.target.matches?.('[role=tab]')) return; const i = order.indexOf(e.target.dataset.route), k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
  e.preventDefault(); const r = order[(i + k + 3) % 3]; panel(r); $('#t-' + r).focus();
});
document.addEventListener('input', e => {
  const t = e.target, b = S.brief, err = $('#' + (t.type === 'radio' ? t.name : t.id) + '-e');
  if (err && !err.hidden) need(err.id.slice(0, -2), true);
  if (t.closest('#brief')) {
    const k = t.name || t.id; b[k] = t.type === 'range' ? +t.value : t.value; save();
    if (k === 'need') {
      if (Object.values(NEEDS).some(n => n.ex && n.ex === b.text)) { b.text = $('#text').value = ''; save(); }   // an untouched example belongs to the old goal
      $('#text').placeholder = NEEDS[b.need].ex || 'What do you want to prove, measure or send?'; need('text', true); need('need', true);
    }
    if (k === 'budget') $('#budget-o').textContent = usd(BUDGETS[b.budget]);
    if (k === 'start') $('#start-o').textContent = `${b.start} ${b.start === 1 ? 'month' : 'months'}`;
    if (k === 'days') $('#days-o').textContent = `${b.days} days`;
    if (k === 'every') $('#period').innerHTML = period(b);
    if ((k === 'from' || k === 'to') && $('#span-o')) $('#span-o').textContent = span(b) > 0 ? plural(span(b), 'day') : '';
    if (k !== 'text' || free(b)) $('#side').innerHTML = side();
  }
  if (t.closest('#filters')) list();
  if (t.closest('#list-form')) {
    const L = S.draft, k = t.name || t.id.slice(2);
    if (t.dataset.check) L[t.dataset.check] = $$(`[data-check=${t.dataset.check}]:checked`).map(x => x.value); else L[k] = t.value;
    if (['kind', 'sub', 'orbit', 'model'].includes(k)) { listForm(); $('#' + t.id).focus(); }
    save(); preview();
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.cmp) {
    const id = t.dataset.cmp;
    if (t.checked && S.compare.length === 3) { t.checked = false; $('#live').textContent = 'You can compare three offers at most.'; $('#tray span').textContent = 'Three at most. Untick one first.'; return; }
    S.compare = t.checked ? [...S.compare, id] : S.compare.filter(x => x !== id); save(); tray();
  }
  if (t.id === 'sort') $('#list').innerHTML = match(S.brief).fits.sort((a, b) => t.value === 'lead' ? a.o.lead - b.o.lead : total(a.o) - total(b.o)).map((m, i) => offerRow(m.o, '', i ? '' : t.value === 'lead' ? 'Earliest start' : 'Lowest total')).join('');
});
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target, v = i => $('#' + i).value.trim();
  if (f.id === 'brief') {
    if (step === 1) {
      const b = S.brief, text = b.text.trim();
      if (!b.need && !text) { need('text', false, 'Describe your need here, or pick the closest option below.'); return first(); }
      if (!b.need) { b.need = 'other'; save(); }
      if (free(b) && text.length < 10) { need('text', false, 'Please describe your need in a sentence or two, so an engineer can work with it.'); return first(); }
    }
    if (step === 2 && !own(S.brief)) {
      const b = S.brief, T = today(), end = addM(T, 36);
      const ok = [need('from', b.from >= T && b.from <= end, 'Please choose a date from today up to three years ahead.'), need('to', !!b.to && b.to >= b.from && b.to <= end, b.to && b.to < b.from ? 'This date is before the first one.' : 'Please choose a date up to three years ahead.')].every(Boolean);
      if (free(b) && !need('hw', !!b.hw, 'Please choose one. “Not sure” is fine.')) { $('#hw-yes').focus(); return; }
      if (!ok) return first();
    }
    if (step < 3) { step++; draw(); return; }
    if (free(S.brief)) { S.done = true; save(); go('results'); return; }
    S.done = true; searching = true; save(); go('results'); timer = setTimeout(() => { searching = false; draw(); }, 1500);
  }
  if (f.id === 'req') {
    const ok = [need('name', !!v('name'), 'Please enter your name.'), need('org', !!v('org'), 'Please enter your company or institute.'), need('mail', mailOk(v('mail')), 'Please enter an email address like name@company.com.'), !$('#terms') || need('terms', $('#terms').checked, 'Please accept the brokerage terms to get a quote.')].every(Boolean);
    if (!ok) return first();
    if ($('#msg') && f.dataset.id === 'brief' && !need('msg', v('msg').length >= 10, 'Please describe your need in a sentence or two.')) return first();
    const no = Math.max(1040, ...S.requests.map(r => r.no)) + 1;
    S.requests.unshift({ no, id: f.dataset.id, text: f.dataset.id === 'brief' ? v('msg') : '', org: v('org'), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), stage: 0 }); sent = no; save(); go('requests');
  }
  if (f.dataset.review) {
    const no = f.dataset.review, r = S.requests.find(r => r.no == no), n = $(`[name=rate${no}]:checked`);
    if (!need('rate' + no, !!n, 'Please choose a rating.')) { $(`#rate${no}-5`).focus(); return; }
    r.review = { n: +n.value, t: v('rt' + no) }; save(); draw(false); $('#live').textContent = 'Review saved.';
  }
  if (f.id === 'list-form') {
    const L = S.draft, g = listing(), T = today();
    const ok = g.fields.map(f => {
      if (f.t === 'select' || f.t === 'checks') return true;
      const x = String(L[f.id] ?? '').trim(), id = 'l-' + f.id;
      if (f.id === 'high') return need(id, !x || +x >= +L.low, 'The highest price is below the lowest one.');
      if (f.id === 'until') return need(id, !x || x >= (L.avail || T), 'This date is before the start.');
      if (!x) return need(id, !!f.opt, 'Please fill this in.');
      if (f.t === 'number') return need(id, +x > 0 && (!f.lo || (+x >= f.lo && +x <= f.hi)), f.lo ? `For this orbit, enter ${f.lo.toLocaleString('en-US')} to ${f.hi.toLocaleString('en-US')} km.` : 'Please enter a number above zero.');
      if (f.t === 'date') return need(id, x >= T, 'Please choose today or a later date.');
      if (f.t === 'email') return need(id, mailOk(x), 'Please enter an email address like name@company.com.');
      return need(id, true);
    }).every(Boolean);
    if (!ok) return first();
    const t = L.title.trim(); S.draft = { kind: g.kind }; save(); f.outerHTML = `<div class="fix" tabindex="-1" id="thx"><h2>Thank you. “${esc(t)}” is in review</h2><p>An engineer checks the data and contacts you before the listing goes live.</p><p class="note">Prototype: nothing was sent.</p><a class="btn small line" href="#capabilities">See other offers</a></div>`; $('#thx').focus();
  }
});

$$('.brand').forEach(b => b.innerHTML = markSVG + '<span>orbitlane</span>');
draw(false);
}
