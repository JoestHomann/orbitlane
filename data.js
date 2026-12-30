// All content that the team may want to change lives here. Offers are SAMPLE DATA.
// Business model from the interim presentation (slide 8): one flat commission on every route.
const FEE = 5;          // percent
const MIN_FEE = 2500;   // USD, minimum for small orders. Still a placeholder in the speaker notes; 0 switches it off.
const TERMS_MONTHS = 12; // how long the brokerage terms apply to an introduced provider. Decided by the team, 29 December 2026.
const STUDY_PRICE = 4000; // USD, standard feasibility study: about 5 to 7 working days for one person. ASSUMPTION, test in the pilots.
const REPLY = 'Our target is a personal answer within two working days.'; // first answer, not a finished quote
const SEARCH_TIME = 'Providers have to answer too, so this usually takes longer than the first reply. Our target is ten working days.'; // ASSUMPTION
const ROUTES = {
  existing:  { n: 'Existing capability', plural: 'Existing capabilities',
               short: 'Use sensors, data or links already in orbit', text: 'Use a sensor, data stream or link for the time you need it. No hardware to build, no launch to wait for.',
               get: 'You use the instrument for an agreed time', out: ['Analysis beyond the listed items'] },
  hosted:    { n: 'Hosted payload', plural: 'Hosted payloads',
               short: 'Your payload on a mission that is flying anyway', text: 'Your chip, sensor or sample takes a free slot on a planned mission. The host supplies power, data and operations.',
               get: 'You use one slot on the satellite', out: ['Your own hardware', 'Transport to the host', 'Insurance of your hardware'] },
  dedicated: { n: 'Dedicated mission', plural: 'Dedicated missions',
               short: 'A full mission when nothing cheaper fits', text: 'A partner builds, launches and operates a complete satellite for you, from design to operations.',
               get: 'You use the whole satellite', out: ['Your payload itself', 'Insurance'] }
};
// alt = allowed orbit altitude in km (checked). days = default duration. words = used to recognise the category in free text.
const NEEDS = {
  chip:     { n: 'Test a chip or sensor in orbit', d: 'Prove that your part survives and works in space', own: true, days: 90, alt: [400, 600], orbit: '400 to 600 km, radiation and temperature changes', data: 'Test logs, about 50 MB per day', ex: 'I want to test this image sensor in low Earth orbit for six months.',
              words: ['image sensor:4', 'bildsensor:4', 'chip:3', 'semiconductor:3', 'halbleiter:3', 'detector:2', 'electronic:2', 'circuit:2', 'component:2', 'sensor:2', 'qualif:1', 'hardware:1', 'radiation:1'] },
  material: { n: 'Expose a material to space', d: 'Coatings, solar cells, polymers, adhesives', own: true, days: 90, alt: [150, 600], orbit: 'Below 600 km, outside, facing flight direction', data: 'Photos and temperatures, about 10 MB per day', ex: 'We want to see how our coating ages in space for four months.',
              words: ['coating:4', 'beschichtung:4', 'material:3', 'polymer:3', 'solar cell:4', 'solarzelle:4', 'adhesive:3', 'paint:3', 'foil:3', 'sample:2', 'atomic oxygen:3', 'ages:1', 'ageing:2', 'corrosion:2'] },
  thermal:  { n: 'Measure heat on the ground', d: 'Roofs, factories, fields, wildfires', own: false, days: 90, orbit: 'Sun-synchronous, thermal infrared instrument', data: 'Calibrated temperature maps', ex: 'We need surface temperatures of our industrial sites every week for one season.',
              words: ['surface temperature:4', 'heat loss:4', 'heat:3', 'wildfire:4', 'fire:2', 'temperature:2', 'thermal:2', 'wärme:3', 'temperatur:2', 'roof:2'] },
  image:    { n: 'Take images of a place', d: 'Optical or radar, once or regularly', own: false, days: 90, orbit: 'Sun-synchronous, imaging instrument', data: 'Image files with map coordinates', ex: 'We want to follow construction progress at a port, even when it is cloudy.',
              words: ['satellite image:4', 'satellitenbild:4', 'image:2', 'photo:3', 'picture:3', 'construction:2', 'port:1', 'harbour:2', 'harbor:2', 'radar:3', 'monitor:1', 'forest:2', 'crop:2'] },
  link:     { n: 'Send data through a satellite', d: 'Remote sensors, ships, machines', own: false, days: 90, orbit: 'Low Earth orbit with regular passes', data: 'Short messages or files', ex: 'Our water sensors stand where there is no mobile network.',
              words: ['mobile network:5', 'mobilfunk:5', 'iot:4', 'connectivity:4', 'connect:3', 'message:3', 'transmit:3', 'send data:4', 'no network:4', 'ship:1', 'remote:2'] },
  software: { n: 'Run our software in orbit', d: 'Try an algorithm on a flying computer', own: false, days: 60, orbit: 'Any low Earth orbit', data: 'Software upload and result files', ex: 'We want to test our cloud-detection model on a real satellite processor.',
              words: ['software:4', 'algorithm:4', 'algorithmus:4', 'processor:3', 'code:3', 'detection model:4', 'neural:3', 'machine learning:4', 'on board:1'] },
  other:    { n: 'Something else, or not sure', d: 'Describe it above and we search for a route by hand', own: false, days: 90 }
};
// Only asked for "Something else".
const HARDWARE = {
  yes:    { n: 'Yes',      d: 'we have a device or sample', spec: 'Yes, own hardware has to fly' },
  no:     { n: 'No',       d: 'we need data or a service',  spec: 'No own hardware' },
  unsure: { n: 'Not sure', d: 'we find out together', spec: 'Open, we check this with you' }
};
const SIZES = {
  palm:     { n: 'Fits in a palm',    d: 'a chip or small board', kg: 0.3, vol: '10 × 10 × 2 cm' },
  mug:      { n: 'Coffee mug',        d: 'a small instrument',    kg: 1.3, vol: '10 × 10 × 10 cm (1U)' },
  shoebox:  { n: 'Shoebox',           d: 'a complete payload',    kg: 6,   vol: '30 × 20 × 10 cm (6U)' },
  suitcase: { n: 'Cabin suitcase',    d: 'a large instrument',    kg: 30,  vol: '55 × 40 × 23 cm' }
};
const POWERS = {
  low:  { n: 'A bike light',      w: 2 },
  mid:  { n: 'A phone charger',   w: 10 },
  high: { n: 'A laptop',          w: 45 }
};
const EVERY = { once: 'Once', weekly: 'Every week', daily: 'Every day' };
// Positions of the budget slider in USD. Any other amount can be typed in.
const BUDGETS = [10000, 20000, 30000, 40000, 50000, 75000, 100000, 125000, 150000, 200000, 250000, 300000, 400000, 500000, 750000, 1000000, 1500000, 2000000, 3000000, 4000000, 6000000, 8000000];
// price = provider price in USD, lead = months until operation, days = days of use included, view = can the hardware see outside, tags = extra search words
const OFFERS = [
  { id:'e1', by:'P1', route:'existing', name:'Thermal infrared imaging', sum:'Weekly surface temperature maps from an instrument in operation.', uses:['thermal'], alt:510, inc:'97.4° SSO', kg:0, w:0, data:'60 m per pixel', every:'weekly', price:38400, lead:1, days:180, region:'Europe', incl:['Recordings of up to 12 sites','Calibrated temperature maps','Right to use the data inside your company'], tags:'camera fire wildfire roof factory temperature' },
  { id:'e2', by:'P2', route:'existing', name:'Thermal night passes', sum:'Finer pixels, taken at night, for heat-loss studies of single sites.', uses:['thermal'], alt:480, inc:'97.3° SSO', kg:0, w:0, data:'10 m per pixel', every:'weekly', price:71200, lead:2, days:120, region:'North America', incl:['Recordings of up to 4 sites','Recording at night','Heat-loss report per site'], tags:'camera fire roof building temperature' },
  { id:'e3', by:'P1', route:'existing', name:'Radar imaging through cloud', sum:'Images day and night in any weather, useful for ports and construction.', uses:['image'], alt:570, inc:'97.7° SSO', kg:0, w:0, data:'1 m per pixel', every:'daily', price:46800, lead:1, days:90, region:'Europe', incl:['40 images','Maps of changes between dates','Right to use the data inside your company'], tags:'camera photo picture satellite port ship' },
  { id:'e4', by:'P1', route:'existing', name:'Optical imaging', sum:'Colour and near-infrared images of any site on request.', uses:['image'], alt:500, inc:'97.4° SSO', kg:0, w:0, data:'3 m per pixel', every:'daily', price:18900, lead:1, days:90, region:'Europe', incl:['60 images','Free repeat if clouds cover the site','Files with map coordinates'], tags:'camera photo picture satellite farm forest' },
  { id:'e5', by:'P3', route:'existing', name:'Low-rate sensor link', sum:'Collects short messages from up to 500 ground devices.', uses:['link'], alt:550, inc:'97.6° SSO', kg:0, w:0, data:'256 bytes per message', every:'daily', price:21600, lead:2, days:365, region:'Europe', incl:['Radio modules for 20 test devices','Message delivery through a software interface (API)','Radio frequency use covered by the operator'], tags:'iot connect network water ship machine' },
  { id:'e6', by:'P4', route:'existing', name:'On-board computer time', sum:'Upload your software to a processor that already flies.', uses:['software'], alt:530, inc:'97.5° SSO', kg:0, w:0, data:'2 GB results per week', every:'weekly', price:27500, lead:2, days:60, region:'Europe', incl:['Identical computer on the ground for testing','20 hours of processor time','Result files and status data'], tags:'ai algorithm code processor' },
  { id:'h1', by:'P4', route:'hosted', name:'Board slot in a shared test unit', sum:'Your circuit board flies next to others in one powered, monitored box. The box is closed, so parts are tested without a view outside.', uses:['chip'], alt:525, inc:'97.5° SSO', kg:0.4, w:3, data:'100 MB per day', price:64500, lead:9, days:180, region:'Europe', incl:['Launch on the host satellite','Adapter kit for mounting and connection','Vibration test, and hot and cold test in vacuum','Daily test logs with radiation dose'], view:'No, closed box', tags:'semiconductor electronics pcb' },
  { id:'h2', by:'P4', route:'hosted', name:'1U payload slot', sum:'Space for a 10 cm cube, called 1U, on a satellite the size of a large suitcase. Power, data and pointing included.', uses:['chip','software','image'], alt:510, inc:'97.4° SSO', kg:1.5, w:12, data:'1 GB per day', price:214000, lead:12, days:365, region:'Europe', incl:['Launch on the host satellite','Description of all connections','Installation and acceptance test','One year of operations'], view:'Yes, towards Earth', tags:'cubesat camera electronics' },
  { id:'h3', by:'P5', route:'hosted', name:'Outside sample plate', sum:'Material samples on the outside, facing flight direction, photographed every day.', uses:['material'], alt:420, inc:'51.6°', kg:0.5, w:2, data:'40 MB per day', price:92300, lead:10, days:180, region:'North America', incl:['Launch to the host platform','Up to 16 samples of 25 mm','Daily photos and temperatures','Matching control samples on the ground'], view:'Yes, outside', tags:'coating polymer solar paint' },
  { id:'h4', by:'P6', route:'hosted', name:'VLEO exposure slot', sum:'Outside slot in very low Earth orbit (VLEO), below 300 km, where oxygen attacks surfaces most.', uses:['material','chip'], alt:290, inc:'96.6° SSO', kg:1.2, w:6, data:'200 MB per day', price:176000, lead:15, days:90, region:'Europe', incl:['Launch on the host satellite','Record of how much oxygen hit the sample','Adapter kit and air-drag check','Acceptance test with the host'], view:'Yes, outside', tags:'coating atomic oxygen polymer' },
  { id:'h5', by:'P7', route:'hosted', name:'6U payload bay', sum:'Room for a complete instrument of shoebox size, called 6U, on a small satellite.', uses:['chip','material','image','thermal','link'], alt:550, inc:'97.6° SSO', kg:8, w:45, data:'8 GB per day', price:748000, lead:18, days:365, region:'Europe', incl:['Launch on the host satellite','Mission planning for your instrument','Installation at the host’s site','One year of operations'], view:'Yes, can be chosen', tags:'camera instrument' },
  { id:'d1', by:'P7', route:'dedicated', name:'6U satellite, turnkey', sum:'Shoebox-size satellite (6U) with your payload on board, built and operated for you.', uses:['chip','material','image','thermal','link','software'], alt:500, inc:'Your choice', kg:4, w:20, data:'4 GB per day', price:1840000, lead:20, days:730, region:'Europe', incl:['Design, build and test','Launch','Help with the radio frequency licence','Two years of operations'], view:'Yes, can be chosen', tags:'cubesat mission' },
  { id:'d2', by:'P2', route:'dedicated', name:'Microsatellite, 80 kg class', sum:'For large instruments that need power, pointing and downlink.', uses:['chip','material','image','thermal','link'], alt:530, inc:'Your choice', kg:35, w:150, data:'60 GB per day', price:5350000, lead:28, days:1095, region:'North America', incl:['Mission design with your team','Launch','Own ground station time','Three years of operations'], view:'Yes, can be chosen', tags:'mission instrument' }
];
// Stages per kind of request: offer = quote for an offer, brief = matched by hand, study = feasibility study.
const STAGES = {
  offer: [
    ['Request received', 'We read your request. ' + REPLY],
    ['Feasibility check', 'We check orbit, connections and licences with the provider and ask you if something is missing. ' + SEARCH_TIME],
    ['Quote ready', 'The provider has answered. Look at the quote and decide.'],
    ['Order placed', 'You accepted the quote. You work with the provider directly and we stay your contact.'],
    ['In preparation', 'Installation, tests and licences are tracked here until operation starts.'],
    ['Results delivered', 'Your data and the final report are ready.']],
  brief: [
    ['Request received', 'We read your brief. ' + REPLY],
    ['Search for routes', 'We ask providers on all three routes whether they can do it. ' + SEARCH_TIME],
    ['Routes proposed', 'You get one or more routes with prices by email and choose if you want a quote. The demo ends here.']],
  study: [
    ['Request received', 'We read your brief and estimate the effort.'],
    ['Price named', 'You decide whether we start. Nothing is charged before you approve.'],
    ['Study running', 'We check orbit, connections, licences and cost.'],
    ['Report delivered', 'The report says whether your need can be met, by which route and at what cost.']]
};

// Checked provider profiles, shown before the name is known. SAMPLE DATA.
const PROVIDERS = {
  P1: { code: 'EU-01', since: 2016, sats: 14, orders: 212 },
  P2: { code: 'NA-01', since: 2013, sats: 9,  orders: 64 },
  P3: { code: 'EU-02', since: 2019, sats: 22, orders: 38 },
  P4: { code: 'EU-03', since: 2018, sats: 6,  orders: 41 },
  P5: { code: 'NA-02', since: 2015, sats: 1,  orders: 87 },
  P6: { code: 'EU-04', since: 2022, sats: 2,  orders: 5 },
  P7: { code: 'EU-05', since: 2012, sats: 11, orders: 29 }
};
// What we ask a provider for before a listing goes live.
const PROVIDER_CHECKS = ['Company register entry', 'Proof of earlier flights', 'Liability insurance'];

// Listing form for providers. Each capability asks its own questions; add, change or remove entries here.
// t: select, number, text or checks. opt: true makes a field optional.
const ORBITS = {
  sso:  { n: 'Sun-synchronous (SSO)', s: 'SSO', alt: [300, 1000], ph: 525 },
  leo:  { n: 'Low Earth orbit, other inclination', s: 'LEO', alt: [300, 2000], ph: 550 },
  vleo: { n: 'Very low Earth orbit (VLEO)', s: 'VLEO', alt: [150, 450], ph: 290 },
  meo:  { n: 'Medium Earth orbit (MEO)', s: 'MEO', alt: [2000, 35000], ph: 8000 },
  geo:  { n: 'Geostationary orbit (GEO)' },
  any:  { n: 'Customer can choose' }
};
const LISTING = {
  existing: { imaging: { n: 'Imaging or sensing', units: ['images per month', 'km² per month'], models: ['per image', 'per km²', 'per month'], fields: [
      { id: 'sensor', l: 'Type of sensor', t: 'select', o: ['Optical', 'Thermal infrared', 'Radar', 'Other'] },
      { id: 'res', l: 'Ground resolution in m', t: 'number', ph: 3 },
      { id: 'revisit', l: 'Same place again after', t: 'select', o: ['1 day or less', '2 to 3 days', '4 to 7 days', 'More than a week'] }] },
    link: { n: 'Data link', units: ['GB per day', 'messages per day'], models: ['per GB', 'per message', 'per month'], fields: [
      { id: 'band', l: 'Frequency band', t: 'select', o: ['UHF', 'S-band', 'X-band', 'Ka-band', 'Optical', 'Other'] },
      { id: 'rate', l: 'Data rate in Mbit/s', t: 'number', ph: 50 },
      { id: 'cover', l: 'Covered regions', t: 'text', ph: 'Europe, North Atlantic' }] },
    compute: { n: 'Computing on board', units: ['hours per month'], models: ['per hour', 'per month'], fields: [
      { id: 'proc', l: 'Processor and memory', t: 'text', ph: 'ARM, 8 GB RAM' },
      { id: 'soft', l: 'Accepted software', t: 'text', ph: 'Linux containers' }] },
    other: { n: 'Something else', units: ['hours per month', 'uses per month'], models: ['per hour', 'per use', 'per month'], fields: [
      { id: 'what', l: 'What can customers use?', t: 'text', ph: 'Radiation monitor' }] } },
  hosted: { slot: { n: '', units: ['free slots'], models: ['per slot', 'per kg', 'per month in orbit'], fields: [
      { id: 'kg', l: 'Mass per slot in kg', t: 'number', ph: 1.5 },
      { id: 'vol', l: 'Volume per slot', t: 'text', ph: '10 × 10 × 10 cm' },
      { id: 'w', l: 'Average power in W', t: 'number', ph: 12 },
      { id: 'gb', l: 'Data to ground in GB per day', t: 'number', ph: 1 },
      { id: 'months', l: 'Operation in months', t: 'number', ph: 12 },
      { id: 'point', l: 'Pointing', t: 'select', o: ['Towards Earth', 'Towards the Sun', 'Flight direction', 'Can be chosen', 'None'] },
      { id: 'peak', l: 'Peak power in W', t: 'number', ph: 25, opt: true },
      { id: 'iface', l: 'Connections', t: 'text', ph: 'CAN, 5 V and 12 V', opt: true },
      { id: 'due', l: 'Hardware due at your site', t: 'date', opt: true },
      { id: 'launch', l: 'Planned launch', t: 'date', opt: true }] } },
  dedicated: { mission: { n: '', units: ['missions per year'], models: ['per mission'], fields: [
      { id: 'kg', l: 'Largest payload in kg', t: 'number', ph: 4 },
      { id: 'w', l: 'Average power for the payload in W', t: 'number', ph: 20 },
      { id: 'months', l: 'Operation in months', t: 'number', ph: 24 },
      { id: 'lead', l: 'Months from order to launch', t: 'number', ph: 18 },
      { id: 'incl', l: 'Included in the price', t: 'checks', o: ['Design and build', 'Launch', 'Frequency filing', 'Operations', 'Insurance'], opt: true }] } }
};
const COUNTED = ['free slots', 'missions per year', 'images per month', 'messages per day', 'uses per month']; // whole numbers only
const WHOLE_ORDER = ['per slot', 'per mission'];   // price models where one unit is a complete order

// Impressum. Fill in the real details here; empty required entries are shown as missing on the page.
// Once the email is filled in, the website also shows a contact line for pilot customers.
const IMPRINT = [
  { l: 'Responsible for this website', v: 'Simon Papst, Juri Afifi and Joest Homann', req: true },
  { l: 'Street and number', v: 'Billertstraße 15', req: true },
  { l: 'Postcode, city and country', v: '70569 Stuttgart, Germany', req: true },
  { l: 'Represented by (companies only)', v: '' },
  // orbitlane.com, .de and .space are taken; orbitlane.eu had no DNS entry on 29 December 2026. As long as `planned` is set, the
  // address is shown as planned and not linked. Register the domain, set up the mailbox, then remove `planned`.
  { l: 'Email', v: 'info@orbitlane.eu', req: true, mail: true, planned: true },
  { l: 'Phone', v: '+49 1573 8188560', req: true, tel: true },
  { l: 'Commercial register and number (if registered)', v: '' },
  { l: 'VAT ID (if you have one)', v: '' }
];

// Plain words for technical terms on offer and compare pages.
const orbitNote = o => o.inc.includes('SSO') ? 'Sun-synchronous (SSO): passes each place at the same local time of day.' + (o.alt < 450 ? ' Very low, so it needs more care against air drag.' : '')
  : o.inc === 'Your choice' ? 'Altitude is an example, the orbit is chosen for your mission.' : 'Tilted orbit, similar to the space station’s. Covers everything between 51.6° north and south.';
