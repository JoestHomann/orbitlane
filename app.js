{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = v => '$' + Math.round(v).toLocaleString('en-US');
const main = $('#main'), order = ['existing', 'hosted', 'dedicated'];

/* ---------- state, kept in this browser only ---------- */
const KEY = 'orbitlane-prototype-1';
const fresh = () => ({ need: '', text: '', size: 'palm', power: 'low', every: 'weekly', days: 90, budget: 3, start: 18, region: 'Any' });
let S = { brief: fresh(), done: false, compare: [], requests: [], listings: 0 };
try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.brief) S = { ...S, ...o, brief: { ...fresh(), ...o.brief } }; } catch (e) {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
let cur = location.hash.slice(1) || 'home', step = 1, searching = false, timer = 0, sent = null;

/* ---------- matching ---------- */
const commission = price => Math.max(price * FEE / 100, MIN_FEE);
const feeNote = price => price * FEE / 100 < MIN_FEE ? 'minimum fee' : `${FEE}%`;
const total = o => o.price + commission(o.price);
const own = b => !!NEEDS[b.need]?.own;
const inMonths = n => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + n); return d.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };
const rank = { once: 0, weekly: 1, daily: 2 };
function checks(o, b) {
  const c = [];
  if (own(b)) {
    if (o.route === 'existing') return [{ k: 'Hardware', ok: false, t: 'Your own hardware has to fly' }];
    c.push({ k: 'Mass', ok: o.kg >= SIZES[b.size].kg, t: `${o.kg} kg available, you need ${SIZES[b.size].kg} kg` });
    c.push({ k: 'Power', ok: o.w >= POWERS[b.power].w, t: `${o.w} W available, you need ${POWERS[b.power].w} W` });
  } else if (o.route === 'existing') {
    c.push({ k: 'How often', ok: rank[o.every] >= rank[b.every], t: `${EVERY[o.every]} possible, you asked for ${EVERY[b.every].toLowerCase()}` });
  }
  c.push({ k: 'Time in orbit', ok: o.days >= b.days, t: `${o.days} days included, you need ${b.days}` });
  c.push({ k: 'Start', ok: o.lead <= b.start, t: `Ready in ${o.lead} ${o.lead === 1 ? 'month' : 'months'}, you allow ${b.start}` });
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
function spec(b) {
  const n = NEEDS[b.need]; if (!n) return [];
  const r = [[n.n, 'Orbit', n.orbit]];
  if (own(b)) {
    r.push([SIZES[b.size].n, 'Mass and volume', `Up to ${SIZES[b.size].kg} kg, ${SIZES[b.size].vol}`]);
    r.push([POWERS[b.power].n, 'Power', `${POWERS[b.power].w} W on average`]);
  } else r.push([EVERY[b.every], 'Revisit', { once: 'Single acquisition', weekly: '7 days or better', daily: '24 hours or better' }[b.every]]);
  r.push([`${b.days} days of use`, 'Operating time', `${b.days} days after commissioning`]);
  r.push(['What you get back', 'Data', n.data]);
  r.push([`Within ${b.start} months`, 'Operation from', `${inMonths(b.start)} at the latest`]);
  r.push([`Up to ${usd(BUDGETS[b.budget])}`, 'Cost ceiling', 'Total, commission included']);
  if (b.region !== 'Any') r.push([`Provider in ${b.region}`, 'Provider region', b.region]);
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

<section class="wrap pad now"><div><h2>10x cheaper launches. More capacity than ever.</h2>
  <div class="bars" role="img" aria-label="Launch cost per kilogram: about 20,000 dollars earlier, under 2,000 dollars today"><div><span>Earlier</span><i style="width:100%"></i><b>about $20,000 per kg</b></div><div><span>Today</span><i class="hi" style="width:10%"></i><b>under $2,000 per kg</b></div></div></div>
  <dl class="facts"><div><dt>10,000+</dt><dd>active satellites in orbit, about 70% of them private</dd></div><div><dt>133</dt><dd>first-time operators launched a small satellite in 2025</dd></div></dl>
  <p class="note src">Sources: Fraunhofer IPA, Start-up Workshop, lecture 1, 2026 (launch cost, active satellites); BryceTech, Smallsats by the Numbers, 2026 (first-time operators).</p></section>

<section class="lav"><div class="wrap pad split end"><div><h2>Fill free capacity without cold calls</h2><p>List an instrument, a payload slot or a complete mission. We send you customers whose requirements are already checked.</p></div><a class="btn line" href="#providers">List your capacity</a></div></section>`],

brief: () => {
  const b = S.brief, isOwn = own(b);
  const st = {
    1: `<fieldset><legend><h1>What do you want to get done?</h1></legend>${radios('need', Object.entries(NEEDS).map(([k, n]) => [k, n.n, n.d]), b.need, 'two')}<p class="err" id="need-e" hidden></p></fieldset>
        ${field('text', 'Describe it in your own words (optional)', `<textarea id="text" rows="3" maxlength="600" placeholder="${esc(NEEDS[b.need]?.ex || 'What do you want to prove, measure or send?')}">${esc(b.text)}</textarea>`, 'An engineer reads this. No technical terms needed.')}`,
    2: isOwn ? `<h1>What has to fly?</h1><fieldset><legend>How big is it?</legend>${radios('size', Object.entries(SIZES).map(([k, s]) => [k, s.n, s.d]), b.size, 'two')}</fieldset>
        <fieldset><legend>How much power does it draw, roughly?</legend>${radios('power', Object.entries(POWERS).map(([k, p]) => [k, p.n, `about ${p.w} W`]), b.power, 'three')}</fieldset>${daysField(b)}`
      : `<h1>How often do you need it?</h1><p class="info">Good news: nothing has to be built or launched for this. We look at satellites already in orbit first.</p><fieldset><legend>Repeat</legend>${radios('every', Object.entries(EVERY).map(([k, n]) => [k, n]), b.every, 'three')}</fieldset>${daysField(b)}`,
    3: `<h1>What are your limits?</h1>${field('budget', `Budget, all included: <output id="budget-o">${usd(BUDGETS[b.budget])}</output>`, `<input type="range" id="budget" min="0" max="${BUDGETS.length - 1}" value="${b.budget}">`)}
        ${field('start', `Has to work in orbit within: <output id="start-o">${b.start} months</output>`, `<input type="range" id="start" min="1" max="36" value="${b.start}">`)}
        <fieldset><legend>Where should the provider be based?</legend>${radios('region', [['Any', 'No preference'], ['Europe', 'Europe'], ['North America', 'North America']], b.region, 'three')}</fieldset>`
  }[step];
  return ['Find a capability', `<div class="wrap brief"><form id="brief" novalidate>${lane(step)}${st}
    <div class="go">${step > 1 ? '<button type="button" class="btn line" data-back>Back</button>' : ''}<button class="btn">${step < 3 ? 'Continue' : 'Show offers'}</button></div></form>
    <aside id="side" aria-label="Your brief as requirements">${side()}</aside></div>`];
},

results: () => {
  const b = S.brief;
  if (!S.done || !b.need) return ['No brief yet', empty('There is nothing to compare yet', 'Answer three short questions and we show which routes fit.', '#brief', 'Start a brief')];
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
  return ['Your offers', `<div class="wrap pad res">${lane(4)}<h1>${head}</h1><p class="sub">${NEEDS[b.need].n}, up to ${usd(BUDGETS[b.budget])}, within ${b.start} months. <a href="#brief">Change the brief</a></p>
  <ol class="verd">${order.map(r => { const v = verdict(r); return `<li class="${v.ok ? 'ok' : 'no'}">${satellite(r)}<div><p>${ROUTES[r].n}</p><h2>${v.h}</h2><span>${v.t}</span></div></li>`; }).join('')}</ol>
  ${fits.length ? `<div class="lhead"><h2>Offers that fit</h2><label for="sort">Sort by <select id="sort"><option value="price">Lowest total</option><option value="lead">Earliest start</option></select></label></div><div id="list">${fits.map((m, i) => offerRow(m.o, '', i ? '' : 'Lowest total')).join('')}</div>`
    : `<div class="fix"><h2>Ways forward</h2>${relax(b)}<p>Or let us look for you: in a paid feasibility study, an engineer checks whether and how your need can be met.</p><a class="btn line" href="#request-study">Ask for a feasibility study</a></div>`}
  ${near.length ? `<details class="near" ${fits.length ? '' : 'open'}><summary>${near.length} more ${near.length === 1 ? 'offer misses' : 'offers miss'} at least one limit</summary>${near.map(m => offerRow(m.o, `<p class="miss">${m.miss.map(x => x.t).join('<br>')}</p>`)).join('')}</details>` : ''}
  <p class="note">Sample data. Totals include our commission.</p></div>`];
},

capabilities: () => ['Capabilities', `<div class="wrap pad"><h1>Capabilities on offer</h1><p class="sub">Every offer uses the same units, so you can compare a data service with a payload slot. Not sure what you need? <a href="#brief">Describe it instead</a>.</p>
  <form class="filters" id="filters"><div class="field"><label for="q">Search</label><input id="q" type="search" placeholder="radar, 1U, coating" autocomplete="off"></div>
  <div class="field"><label for="fr">Route</label><select id="fr"><option value="">All routes</option>${order.map(r => `<option value="${r}">${ROUTES[r].plural}</option>`).join('')}</select></div>
  <div class="field"><label for="fn">Need</label><select id="fn"><option value="">All needs</option>${Object.entries(NEEDS).map(([k, n]) => `<option value="${k}">${n.n}</option>`).join('')}</select></div>
  <div class="field"><label for="fs">Sort by</label><select id="fs"><option value="price">Lowest total</option><option value="lead">Earliest start</option><option value="alt">Lowest orbit</option></select></div></form>
  <p id="count" class="count" aria-live="polite"></p><div id="list"></div><p class="note">Sample data. Totals include our commission.</p></div>`],

offer: id => {
  const o = OFFERS.find(x => x.id === id); if (!o) return pages.missing();
  const r = ROUTES[o.route], b = S.brief, c = S.done && b.need ? (o.uses.includes(b.need) ? checks(o, b) : [{ k: 'Need', ok: false, t: `Not made for “${NEEDS[b.need].n}”` }]) : null;
  const hw = o.route !== 'existing';
  return [o.name, `<div class="wrap pad"><a class="back" href="${S.done ? '#results' : '#capabilities'}">${S.done ? 'Back to your offers' : 'All capabilities'}</a>
  <div class="det"><div><p class="kind">${r.n}</p><h1>${o.name}</h1><p class="sub">${o.sum}</p><figure>${satellite(o.route)}<figcaption>${r.get}. That is the coloured part.</figcaption></figure>
  <h2>Technical data</h2><table class="spec"><tbody>${[['Orbit', `${o.alt} km, ${o.inc}`], hw && ['Payload mass', `up to ${o.kg} kg`], hw && ['Power', `${o.w} W on average`], [hw ? 'Data to ground' : 'Output', o.data], ['Time in orbit included', `${o.days} days`], ['Ready in', `${o.lead} ${o.lead === 1 ? 'month' : 'months'}`], ['Provider', `Operator in ${o.region}. You see the name once the agreement is signed.`]].filter(Boolean).map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>
  <h2>Included</h2><ul class="incl">${o.incl.map(x => `<li>${x}</li>`).join('')}</ul></div>
  <aside class="buy"><table><tbody><tr><th scope="row">Provider price</th><td>${usd(o.price)}</td></tr><tr><th scope="row">orbitlane commission, ${feeNote(o.price)}</th><td>${usd(commission(o.price))}</td></tr><tr class="sum"><th scope="row">Total</th><td>${usd(total(o))}</td></tr></tbody></table>
  <a class="btn" href="#request-${o.id}">Request a quote</a><p class="small">Free and not binding. The final price comes with the quote.</p>${cmpBox(o)}
  ${c ? `<h2>Against your brief</h2><ul class="chk">${c.map(x => `<li class="${x.ok ? 'y' : 'n'}"><b>${x.k}: ${x.ok ? 'fits' : 'does not fit'}</b><span>${x.t}</span></li>`).join('')}</ul>` : `<p class="small">Want to know if this fits? <a href="#brief">Fill in a short brief</a> and we check it.</p>`}</aside></div><p class="note">Sample data.</p></div>`];
},

compare: () => {
  const os = S.compare.map(i => OFFERS.find(o => o.id === i)).filter(Boolean);
  if (os.length < 2) return ['Compare', empty('Pick at least two offers', 'Tick “Compare” on two or three offers and they appear here side by side.', S.done ? '#results' : '#capabilities', 'Go to offers')];
  const low = f => Math.min(...os.map(f)), high = f => Math.max(...os.map(f));
  const rows = [['Route', o => ROUTES[o.route].n], ['Provider price', o => usd(o.price)], ['Commission', o => `${usd(commission(o.price))} (${feeNote(o.price)})`], ['Total', o => usd(total(o)), o => total(o) === low(total)], ['Total per day of use', o => usd(total(o) / o.days), o => total(o) / o.days === low(x => total(x) / x.days)], ['Ready in', o => `${o.lead} months`.replace(/^1 months/, '1 month'), o => o.lead === low(x => x.lead)], ['Time in orbit', o => `${o.days} days`, o => o.days === high(x => x.days)], ['Orbit', o => `${o.alt} km, ${o.inc}`], ['Payload mass', o => o.kg ? `${o.kg} kg` : 'No own hardware'], ['Power', o => o.w ? `${o.w} W` : 'Not needed'], ['Data', o => o.data], ['Provider region', o => o.region]];
  return ['Compare', `<div class="wrap pad"><a class="back" href="${S.done ? '#results' : '#capabilities'}">Back to offers</a><h1>Side by side, in the same units</h1><p class="sub">The best value in a row is marked.</p>
  <div class="scroll"><table class="side"><thead><tr><td></td>${os.map(o => `<th scope="col">${satellite(o.route)}<a href="#offer-${o.id}">${o.name}</a></th>`).join('')}</tr></thead><tbody>${rows.map(([k, f, best]) => `<tr><th scope="row">${k}</th>${os.map(o => `<td${best && best(o) && !os.every(best) ? ' class="best"' : ''}>${f(o)}</td>`).join('')}</tr>`).join('')}
  <tr><td></td>${os.map(o => `<td><a class="btn small" href="#request-${o.id}">Request a quote</a><button class="link" data-drop="${o.id}">Remove</button></td>`).join('')}</tr></tbody></table></div><p class="note">Sample data.</p></div>`];
},

request: id => {
  const o = OFFERS.find(x => x.id === id), study = id === 'study'; if (!o && !study) return pages.missing();
  const b = S.brief;
  return ['Request a quote', `<div class="wrap pad narrow"><a class="back" href="${study ? '#results' : '#offer-' + id}">Back</a><h1>${study ? 'Ask for a feasibility study' : 'Request a quote'}</h1><p class="sub">${study ? 'We check whether and how your need can be met. This is a paid service. We tell you the price before we start.' : `${o.name}, ${usd(total(o))} in total. Free and not binding.`}</p>
  <form id="req" data-id="${id}" novalidate><div class="pair">${field('name', 'Your name', '<input id="name" autocomplete="name">')}${field('org', 'Company or institute', '<input id="org" autocomplete="organization">')}</div>
  ${field('mail', 'Work email', '<input id="mail" type="email" autocomplete="email">')}${field('msg', 'Anything the engineer should know? (optional)', `<textarea id="msg" rows="4" maxlength="800">${esc(b.text)}</textarea>`)}
  ${S.done && b.need ? `<details><summary>Your brief goes along with this request</summary><table class="spec"><tbody>${spec(b).map(r => `<tr><th scope="row">${r[1]}</th><td>${r[2]}</td></tr>`).join('')}</tbody></table></details>` : ''}
  <button class="btn">Send request</button><p class="note">Prototype: nothing is sent. The request is only stored in this browser.</p></form></div>`];
},

requests: () => {
  if (!S.requests.length) return ['My requests', empty('No requests yet', 'Once you ask for a quote, you follow it here from the first check to the results.', '#brief', 'Find a capability')];
  return ['My requests', `<div class="wrap pad"><h1>${sent ? 'Thank you, we have your request' : 'My requests'}</h1><p class="sub">${sent ? 'This is where you follow it from here on.' : 'From the first check to the results.'}</p>${S.requests.map(r => {
    const o = OFFERS.find(x => x.id === r.id), last = r.stage === STAGES.length - 1;
    return `<article class="req" id="r-${r.no}"><header><div><p class="kind">Request ${r.no}, ${esc(r.date)}</p><h2>${o ? o.name : 'Feasibility study'}</h2><p>${esc(r.org)}</p></div>${o ? `<b>${usd(total(o))}</b>` : ''}</header>
    <ol class="stages">${STAGES.map(([t], i) => `<li class="${i < r.stage ? 'past' : i === r.stage ? 'cur' : ''}" ${i === r.stage ? 'aria-current="step"' : ''}><span>${t}</span></li>`).join('')}</ol>
    <p class="msg"><b>${STAGES[r.stage][0]}.</b> ${STAGES[r.stage][1]}${o && r.stage >= 3 ? ` Provider: sample operator, ${o.region}.` : ''}</p>
    <div class="go">${last ? '' : `<button class="btn small line" data-next="${r.no}">Demo: skip to next stage</button>`}<button class="link" data-del="${r.no}">Delete request</button></div></article>`; }).join('')}</div>`];
},

providers: () => ['Providers', `<div class="wrap pad sup"><div><h1>Fill your capacity without cold calls</h1><p class="sub">Sell unused capacity on your satellites and missions, with no sales effort of your own. We bring customers whose requirements are already translated into mass, power, orbit and data.</p>
  <form id="list-form" novalidate><fieldset><legend>What can you offer?</legend>${radios('kind', order.map(r => [r, ROUTES[r].n, { existing: 'time on an instrument or link', hosted: 'a free payload slot', dedicated: 'complete missions' }[r]]), 'hosted', 'three')}</fieldset>
  ${field('title', 'Name of the offer', '<input id="title" maxlength="60" placeholder="2U slot with pointing">')}<div class="pair">${field('alt', 'Orbit altitude in km', '<input id="alt" type="number" inputmode="numeric" min="150" max="2000" placeholder="525">')}${field('avail', 'Available in months', '<input id="avail" type="number" inputmode="numeric" min="0" max="60" placeholder="9">')}</div>
  <div class="pair">${field('price', 'Your price in USD', '<input id="price" type="number" inputmode="numeric" min="1" placeholder="180000">')}${field('smail', 'Work email', '<input id="smail" type="email" autocomplete="email">')}</div><button class="btn">Submit for review</button></form></div>
  <aside class="pre"><h2>How customers will see it</h2><div id="preview"></div><ul class="plain"><li>Listing is free. Our ${FEE}% commission is added to your price and only due when a deal is closed.${MIN_FEE ? ` For small orders, a minimum of ${usd(MIN_FEE)} applies.` : ''}</li><li>Your company name stays hidden until the customer signs the brokerage agreement.</li><li>An engineer checks every listing before it goes live.</li></ul></aside></div>`],

companies: () => ['For companies', `<div class="wrap pad"><div class="entry"><h1>The whole market in one view</h1><p class="sub">Compare costs, providers and routes to orbit without building up space expertise first. We handle the deal from the first question to the contract.</p><a class="btn" href="#brief">Describe your need</a></div>
  <div class="ent"><section><h2>Quotes you can put next to each other</h2><p>Providers quote in different orbits, data sheets and price models. We convert every quote into the same items: total cost, cost per day of use, start date, mass, power and data.</p></section>
  <section><h2>A check before you commit</h2><p>For complex needs we offer a paid feasibility study. An engineer checks your requirements before you spend money on hardware or a slot.</p></section>
  <section><h2>Paperwork followed through</h2><p>Export control, frequency licences and insurance differ per project. We track them with the provider and show the status under My requests.</p></section>
  <section><h2>A ranking you can audit</h2><p>We always check the cheapest route first and list by total cost. Our commission is the same on every route, so we gain nothing by steering you towards one. We own no satellites.</p></section></div></div>
  <section class="dark"><div class="wrap pad"><div class="split"><h2>One commission: ${FEE}% on every route</h2><p>Shown as its own line in every quote.${MIN_FEE ? ` Small orders carry a minimum fee of ${usd(MIN_FEE)}.` : ''}</p></div><table class="lanes"><thead><tr><th scope="col">Order value</th><th scope="col">Commission</th><th scope="col">You pay</th></tr></thead><tbody>${[20000, 200000, 2000000].map(p => `<tr><th scope="row">${usd(p)}</th><td>${usd(commission(p))} (${feeNote(p)})</td><td>${usd(p + commission(p))}</td></tr>`).join('')}</tbody></table><p class="note">Example values. Commission and minimum fee are model assumptions that we test in the pilots.</p></div></section>`],

missing: () => ['Page not found', empty('This page does not exist', 'The link may be old.', '#home', 'Go to the start page')]
};
const empty = (h, p, l, t) => `<div class="wrap pad empty">${satellite('hosted')}<div><h1>${h}</h1><p class="sub">${p}</p><a class="btn" href="${l}">${t}</a></div></div>`;
const daysField = b => field('days', `How long should it run? <output id="days-o">${b.days} days</output>`, `<input type="range" id="days" min="10" max="365" step="5" value="${b.days}">`);
function lane(n) {
  const L = ['Need', 'Details', 'Limits', 'Offers'], pt = t => [20 + 560 * t, 62 - 200 * t * (1 - t)];
  return `<div class="lane" role="img" aria-label="Step ${n} of 4: ${L[n - 1]}"><svg viewBox="0 0 600 92"><path d="M20 62Q300 -38 580 62"/>${L.map((l, i) => { const [x, y] = pt(i / 3); return `<circle cx="${x}" cy="${y}" r="${i + 1 === n ? 9 : 4.5}" class="${i + 1 === n ? 'cur' : i + 1 < n ? 'past' : ''}"/><text x="${x}" y="${y + 27}" text-anchor="${i === 0 ? 'start' : i === 3 ? 'end' : 'middle'}" dx="${i === 0 ? -12 : i === 3 ? 12 : 0}" class="${i + 1 === n ? 'cur' : ''}">${l}</text>`; }).join('')}</svg></div>`;
}
function side() {
  const b = S.brief; if (!b.need) return `<h2>What providers will read</h2><p>Choose a goal and your words turn into technical requirements here.</p>`;
  const rows = spec(b).slice(0, step === 1 ? 1 : step === 2 ? -2 - (b.region !== 'Any') : 99), n = match(b).fits.length;
  return `<h2>What providers will read</h2><dl>${rows.map(r => `<div><dt>${r[1]}</dt><dd>${r[2]}</dd><small>from: ${r[0]}</small></div>`).join('')}</dl>${step === 3 ? `<p class="n"><b>${n}</b> ${n === 1 ? 'offer fits' : 'offers fit'} right now</p>` : ''}`;
}
function relax(b) {
  const out = [], i = BUDGETS.findIndex((v, i) => i > b.budget && match({ ...b, budget: i }).fits.length);
  if (i > 0) out.push(`<button class="btn small" data-relax='{"budget":${i}}'>Raise the budget to ${usd(BUDGETS[i])}</button>`);
  const m = Array.from({ length: 36 }, (_, i) => i + 1).find(v => v > b.start && match({ ...b, start: v }).fits.length);
  if (m) out.push(`<button class="btn small" data-relax='{"start":${m}}'>Allow ${m} months</button>`);
  if (b.region !== 'Any' && match({ ...b, region: 'Any' }).fits.length) out.push(`<button class="btn small" data-relax='{"region":"Any"}'>Accept any region</button>`);
  if (!out.length) out.push(`<button class="btn small" data-relax='{"budget":${BUDGETS.length - 1},"start":36,"region":"Any","days":${Math.min(b.days, 90)}}'>Open up all limits</button>`);
  return `<div class="go">${out.join('')}</div>`;
}

/* ---------- drawing ---------- */
function tray() {
  const t = $('#tray'), n = S.compare.length, h = cur;
  t.hidden = !n || /^(compare|request|brief|home|providers|companies)/.test(h);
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
function preview() {
  const v = i => $('#' + i).value, r = $('[name=kind]:checked').value, p = +v('price');
  $('#preview').innerHTML = `<div class="card">${satellite(r)}<p class="kind">${ROUTES[r].n}</p><h3>${esc(v('title') || 'Name of your offer')}</h3><dl><div><dt>Total</dt><dd>${p > 0 ? usd(p + commission(p)) : 'Open'}</dd></div><div><dt>Ready in</dt><dd>${v('avail') ? esc(v('avail')) + ' mo' : 'Open'}</dd></div><div><dt>Orbit</dt><dd>${v('alt') ? esc(v('alt')) + ' km' : 'Open'}</dd></div></dl><p class="small">Total includes our commission${p > 0 ? ` (${feeNote(p)})` : ''}.</p></div>`;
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
  if (p === 'providers') preview();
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
  if ('back' in d) { step--; draw(); }
  if (d.relax) { Object.assign(S.brief, JSON.parse(d.relax)); save(); draw(); }
  if ('reset' in d) { $('#filters').reset(); list(); $('#q').focus(); }
  if ('clear' in d) { S.compare = []; save(); $$('[data-cmp]').forEach(c => c.checked = false); tray(); }
  if (d.drop) { S.compare = S.compare.filter(x => x !== d.drop); save(); draw(); }
  if (d.next) { const r = S.requests.find(r => r.no == d.next); r.stage++; save(); draw(false); ($(`[data-next="${r.no}"]`) || main).focus({ preventScroll: true }); $('#live').textContent = STAGES[r.stage][0]; }
  if (d.del) { S.requests = S.requests.filter(r => r.no != d.del); sent = null; save(); draw(); }
});
document.addEventListener('keydown', e => {
  if (!e.target.matches?.('[role=tab]')) return; const i = order.indexOf(e.target.dataset.route), k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
  e.preventDefault(); const r = order[(i + k + 3) % 3]; panel(r); $('#t-' + r).focus();
});
document.addEventListener('input', e => {
  const t = e.target, b = S.brief;
  if (t.closest('#brief')) {
    const k = t.name || t.id; b[k] = t.type === 'range' ? +t.value : t.value; save();
    if (k === 'need') { need('need', true); $('#text').placeholder = NEEDS[b.need].ex; }
    if (k === 'budget') $('#budget-o').textContent = usd(BUDGETS[b.budget]);
    if (k === 'start') $('#start-o').textContent = `${b.start} ${b.start === 1 ? 'month' : 'months'}`;
    if (k === 'days') $('#days-o').textContent = `${b.days} days`;
    if (k !== 'text') $('#side').innerHTML = side();
  }
  if (t.closest('#filters')) list();
  if (t.closest('#list-form')) preview();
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
    if (step === 1 && !need('need', !!S.brief.need, 'Please choose one goal. The closest one is fine.')) { $('#need-chip').focus(); return; }
    if (step < 3) { step++; draw(); return; }
    S.done = true; searching = true; save(); go('results'); timer = setTimeout(() => { searching = false; draw(); }, 1500);
  }
  if (f.id === 'req') {
    const ok = [need('name', !!v('name'), 'Please enter your name.'), need('org', !!v('org'), 'Please enter your company or institute.'), need('mail', mailOk(v('mail')), 'Please enter an email address like name@company.com.')].every(Boolean);
    if (!ok) return first();
    const no = Math.max(1040, ...S.requests.map(r => r.no)) + 1;
    S.requests.unshift({ no, id: f.dataset.id, org: v('org'), date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), stage: 0 }); sent = no; save(); go('requests');
  }
  if (f.id === 'list-form') {
    const ok = [need('title', !!v('title'), 'Please name the offer.'), need('alt', +v('alt') >= 150 && +v('alt') <= 2000, 'Enter an altitude between 150 and 2,000 km.'), need('avail', v('avail') !== '' && +v('avail') >= 0, 'Enter the number of months, 0 for now.'), need('price', +v('price') > 0, 'Enter a price above zero.'), need('smail', mailOk(v('smail')), 'Please enter an email address like name@company.com.')].every(Boolean);
    if (!ok) return first();
    const t = v('title'); f.outerHTML = `<div class="fix" tabindex="-1" id="thx"><h2>Thank you. “${esc(t)}” is in review</h2><p>An engineer checks the data and contacts you before the listing goes live.</p><p class="note">Prototype: nothing was sent.</p><a class="btn small line" href="#capabilities">See other offers</a></div>`; $('#thx').focus();
  }
});

$$('.brand').forEach(b => b.innerHTML = markSVG + '<span>orbitlane</span>');
draw(false);
}
