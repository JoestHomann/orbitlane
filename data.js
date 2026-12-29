// All content that the team may want to change lives here. Offers are SAMPLE DATA.
// Business model from the interim presentation (slide 8): one flat commission on every route.
const FEE = 5;          // percent
const MIN_FEE = 2500;   // USD, minimum for small orders. Still a placeholder in the speaker notes; 0 switches it off.
const ROUTES = {
  existing:  { n: 'Existing capability', plural: 'Existing capabilities',
               short: 'Use sensors, data or links already in orbit', text: 'Use a sensor, data stream or link for the time you need it. No hardware to build, no launch to wait for.',
               get: 'You use the instrument for an agreed time' },
  hosted:    { n: 'Hosted payload', plural: 'Hosted payloads',
               short: 'Your payload on a mission that is flying anyway', text: 'Your chip, sensor or sample takes a free slot on a planned mission. The host supplies power, data and operations.',
               get: 'You use one slot on the satellite' },
  dedicated: { n: 'Dedicated mission', plural: 'Dedicated missions',
               short: 'A full mission when nothing cheaper fits', text: 'A partner builds, launches and operates a complete satellite for you, from design to operations.',
               get: 'You use the whole satellite' }
};
const NEEDS = {
  chip:     { n: 'Test a chip or sensor in orbit', d: 'Prove that your part survives and works in space', own: true,  orbit: '400 to 600 km, radiation and thermal cycling', data: 'Test logs, about 50 MB per day', ex: 'I want to test this image sensor in low Earth orbit for six months.' },
  material: { n: 'Expose a material to space', d: 'Coatings, solar cells, polymers, adhesives', own: true, orbit: 'Below 600 km, outside face towards flight direction', data: 'Photos and temperatures, about 10 MB per day', ex: 'We want to see how our coating ages under atomic oxygen and UV.' },
  thermal:  { n: 'Measure heat on the ground', d: 'Roofs, factories, fields, wildfires', own: false, orbit: 'Sun-synchronous, thermal infrared instrument', data: 'Calibrated temperature maps', ex: 'We need surface temperatures of our industrial sites every week for one season.' },
  image:    { n: 'Take images of a place', d: 'Optical or radar, once or regularly', own: false, orbit: 'Sun-synchronous, imaging instrument', data: 'Georeferenced image files', ex: 'We want to follow construction progress at a port, even when it is cloudy.' },
  link:     { n: 'Send data through a satellite', d: 'Remote sensors, ships, machines', own: false, orbit: 'Low Earth orbit with regular passes', data: 'Short messages or file downlink', ex: 'Our water sensors stand where there is no mobile network.' },
  software: { n: 'Run our software in orbit', d: 'Try an algorithm on a flying computer', own: false, orbit: 'Any low Earth orbit', data: 'Container upload and result files', ex: 'We want to test our cloud-detection model on a real satellite processor.' },
  other:    { n: 'Something else, or not sure', d: 'Describe it above and an engineer finds the route for you', own: false }
};
// Only asked for "Something else".
const HARDWARE = {
  yes:    { n: 'Yes',      d: 'we have a device or sample', spec: 'Yes, own hardware has to fly' },
  no:     { n: 'No',       d: 'we need data or a service',  spec: 'No own hardware' },
  unsure: { n: 'Not sure', d: 'we find out together',                spec: 'Open, to be checked by an engineer' }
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
const BUDGETS = [25000, 50000, 100000, 250000, 500000, 1000000, 3000000, 6000000];
// price = provider price in USD, lead = months until operation, days = days of use included
const OFFERS = [
  { id:'e1', by:'P1', route:'existing', name:'Thermal infrared imaging', sum:'Weekly surface temperature maps from an instrument in operation.', uses:['thermal'], alt:510, inc:'97.4° SSO', kg:0, w:0, data:'60 m per pixel', every:'weekly', price:38400, lead:1, days:180, region:'Europe', incl:['Tasking for up to 12 sites','Calibrated temperature maps','Data licence for internal use'] },
  { id:'e2', by:'P2', route:'existing', name:'Thermal night passes', sum:'Finer pixels, taken at night, for heat-loss studies of single sites.', uses:['thermal'], alt:480, inc:'97.3° SSO', kg:0, w:0, data:'10 m per pixel', every:'weekly', price:71200, lead:2, days:120, region:'North America', incl:['Tasking for up to 4 sites','Night acquisition','Heat-loss report per site'] },
  { id:'e3', by:'P1', route:'existing', name:'Radar imaging through cloud', sum:'Images day and night in any weather, useful for ports and construction.', uses:['image'], alt:570, inc:'97.7° SSO', kg:0, w:0, data:'1 m per pixel', every:'daily', price:46800, lead:1, days:90, region:'Europe', incl:['40 image acquisitions','Change maps between dates','Data licence for internal use'] },
  { id:'e4', by:'P1', route:'existing', name:'Optical imaging', sum:'Colour and near-infrared images of any site on request.', uses:['image'], alt:500, inc:'97.4° SSO', kg:0, w:0, data:'3 m per pixel', every:'daily', price:18900, lead:1, days:90, region:'Europe', incl:['60 image acquisitions','Cloud-free guarantee per image','Georeferenced files'] },
  { id:'e5', by:'P3', route:'existing', name:'Low-rate sensor link', sum:'Collects short messages from up to 500 ground devices.', uses:['link'], alt:550, inc:'97.6° SSO', kg:0, w:0, data:'256 bytes per message', every:'daily', price:21600, lead:2, days:365, region:'Europe', incl:['Radio modules for 20 test devices','Message delivery by API','Frequency use covered by the operator'] },
  { id:'e6', by:'P4', route:'existing', name:'On-board computer time', sum:'Upload your software to a processor that already flies.', uses:['software'], alt:530, inc:'97.5° SSO', kg:0, w:0, data:'2 GB results per week', every:'weekly', price:27500, lead:2, days:60, region:'Europe', incl:['Ground twin for testing before upload','20 hours of processor time','Result files and telemetry'] },
  { id:'h1', by:'P4', route:'hosted', name:'Board slot in a shared test unit', sum:'Your circuit board flies next to others in one powered, monitored box.', uses:['chip'], alt:525, inc:'97.5° SSO', kg:0.4, w:3, data:'100 MB per day', price:64500, lead:9, days:180, region:'Europe', incl:['Mechanical and electrical interface kit','Vibration and thermal vacuum test','Daily test logs with radiation dose'] },
  { id:'h2', by:'P4', route:'hosted', name:'1U payload slot', sum:'A 10 cm cube on a 12U satellite, with power, data and pointing.', uses:['chip','software','image'], alt:510, inc:'97.4° SSO', kg:1.5, w:12, data:'1 GB per day', price:214000, lead:12, days:365, region:'Europe', incl:['Interface control document','Integration and acceptance test','One year of operations'] },
  { id:'h3', by:'P5', route:'hosted', name:'Outside sample plate', sum:'Material samples on the ram face, photographed every day.', uses:['material'], alt:420, inc:'51.6°', kg:0.5, w:2, data:'40 MB per day', price:92300, lead:10, days:180, region:'North America', incl:['Up to 16 samples of 25 mm','Daily photos and temperatures','Matching control samples on the ground'] },
  { id:'h4', by:'P6', route:'hosted', name:'VLEO exposure slot', sum:'Ram-facing slot below 300 km, where atomic oxygen is strongest.', uses:['material','chip'], alt:290, inc:'96.6° SSO', kg:1.2, w:6, data:'200 MB per day', price:176000, lead:15, days:90, region:'Europe', incl:['Atomic oxygen flux record','Interface kit and drag check','Acceptance test with the host'] },
  { id:'h5', by:'P7', route:'hosted', name:'6U payload bay', sum:'Room for a complete instrument on a microsatellite.', uses:['chip','material','image','thermal','link'], alt:550, inc:'97.6° SSO', kg:8, w:45, data:'8 GB per day', price:748000, lead:18, days:365, region:'Europe', incl:['Mission analysis for your instrument','Integration at the host’s site','One year of operations'] },
  { id:'d1', by:'P7', route:'dedicated', name:'6U satellite, turnkey', sum:'Small satellite with your payload on board, built and operated for you.', uses:['chip','material','image','thermal','link','software'], alt:500, inc:'Your choice', kg:4, w:20, data:'4 GB per day', price:1840000, lead:20, days:730, region:'Europe', incl:['Design, build and test','Launch and frequency filing support','Two years of operations'] },
  { id:'d2', by:'P2', route:'dedicated', name:'Microsatellite, 80 kg class', sum:'For large instruments that need power, pointing and downlink.', uses:['chip','material','image','thermal','link'], alt:530, inc:'Your choice', kg:35, w:150, data:'60 GB per day', price:5350000, lead:28, days:1095, region:'North America', incl:['Mission design with your team','Dedicated ground station time','Three years of operations'] }
];
const STAGES = [
  ['Request received', 'An orbitlane engineer reads your brief within two working days.'],
  ['Feasibility checked', 'We confirm orbit, interfaces and licences, and ask you if something is missing.'],
  ['Quotes ready', 'Providers have answered in the same units and cost items. You now see the provider’s name and full profile, before you sign anything.'],
  ['Agreement signed', 'The order is placed. You work with the provider directly and we stay your contact.'],
  ['In preparation', 'Integration, tests and licences are tracked here until operation starts.'],
  ['Results delivered', 'Your data and the final report are ready.']
];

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
const PROVIDER_CHECKS = ['Company register entry', 'Proof of earlier flights', 'Liability insurance'];

// Listing form for providers. Each capability asks its own questions; add, change or remove entries here.
// t: select, number, text or checks. opt: true makes a field optional.
const ORBITS = {
  sso:  { n: 'Sun-synchronous (SSO)', alt: [300, 1000], ph: 525 },
  leo:  { n: 'Low Earth orbit, other inclination', alt: [300, 2000], ph: 550 },
  vleo: { n: 'Very low Earth orbit (VLEO)', alt: [150, 450], ph: 290 },
  meo:  { n: 'Medium Earth orbit (MEO)', alt: [2000, 35000], ph: 8000 },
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
      { id: 'point', l: 'Pointing', t: 'select', o: ['Towards Earth', 'Towards the Sun', 'Flight direction', 'Can be chosen', 'None'] }] } },
  dedicated: { mission: { n: '', units: ['missions per year'], models: ['per mission'], fields: [
      { id: 'kg', l: 'Largest payload in kg', t: 'number', ph: 4 },
      { id: 'w', l: 'Average power for the payload in W', t: 'number', ph: 20 },
      { id: 'months', l: 'Operation in months', t: 'number', ph: 24 },
      { id: 'lead', l: 'Months from order to launch', t: 'number', ph: 18 },
      { id: 'incl', l: 'Included in the price', t: 'checks', o: ['Design and build', 'Launch', 'Frequency filing', 'Operations', 'Insurance'], opt: true }] } }
};
const WHOLE_ORDER = ['per slot', 'per mission'];   // price models where one unit is a complete order

// Impressum. Fill in the real details here; empty required entries are shown as missing on the page.
const IMPRINT = [
  { l: 'Name of the responsible person or company', v: '', req: true },
  { l: 'Street and number', v: '', req: true },
  { l: 'Postcode, city and country', v: '', req: true },
  { l: 'Represented by (companies only)', v: '' },
  { l: 'Email', v: '', req: true },
  { l: 'Phone or another fast way to reach you', v: '', req: true },
  { l: 'Commercial register and number (if registered)', v: '' },
  { l: 'VAT ID (if you have one)', v: '' }
];
