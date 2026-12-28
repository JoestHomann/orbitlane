// All content that the team may want to change lives here. Offers are SAMPLE DATA.
const ROUTES = {
  existing:  { n: 'Existing capability', plural: 'Existing capabilities', fee: 'Commission 8 to 15%',
               short: 'Use what is already flying', text: 'Rent time on a sensor, data stream or link that is already in orbit. No hardware to build, no launch to wait for.',
               get: 'You use the instrument for an agreed time' },
  hosted:    { n: 'Hosted payload', plural: 'Hosted payloads', fee: 'Commission 10%',
               short: 'Put your hardware on someone else’s satellite', text: 'Your chip, sensor or sample takes a free slot on a mission that is going up anyway. The host supplies power, data and operations.',
               get: 'You use one slot on the satellite' },
  dedicated: { n: 'Dedicated mission', plural: 'Dedicated missions', fee: 'Commission 5%',
               short: 'Fly a satellite of your own', text: 'A partner builds, launches and operates a complete satellite for you. We only suggest it when nothing cheaper does the job.',
               get: 'You use the whole satellite' }
};
const NEEDS = {
  chip:     { n: 'Test a chip or sensor in orbit', d: 'Prove that your part survives and works in space', own: true,  orbit: '400 to 600 km, radiation and thermal cycling', data: 'Test logs, about 50 MB per day', ex: 'We make a temperature sensor chip and need proof that it works in orbit before our customer will buy it.' },
  material: { n: 'Expose a material to space', d: 'Coatings, solar cells, polymers, adhesives', own: true, orbit: 'Below 600 km, outside face towards flight direction', data: 'Photos and temperatures, about 10 MB per day', ex: 'We want to see how our coating ages under atomic oxygen and UV.' },
  thermal:  { n: 'Measure heat on the ground', d: 'Roofs, factories, fields, wildfires', own: false, orbit: 'Sun-synchronous, thermal infrared instrument', data: 'Calibrated temperature maps', ex: 'We need surface temperatures of our industrial sites every week for one season.' },
  image:    { n: 'Take images of a place', d: 'Optical or radar, once or regularly', own: false, orbit: 'Sun-synchronous, imaging instrument', data: 'Georeferenced image files', ex: 'We want to follow construction progress at a port, even when it is cloudy.' },
  link:     { n: 'Send data through a satellite', d: 'Remote sensors, ships, machines', own: false, orbit: 'Low Earth orbit with regular passes', data: 'Short messages or file downlink', ex: 'Our water sensors stand where there is no mobile network.' },
  software: { n: 'Run our software in orbit', d: 'Try an algorithm on a flying computer', own: false, orbit: 'Any low Earth orbit', data: 'Container upload and result files', ex: 'We want to test our cloud-detection model on a real satellite processor.' }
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
// price = supplier price in USD, fee = orbitlane commission in %, lead = months until operation, days = days of use included
const OFFERS = [
  { id:'e1', route:'existing', name:'Thermal infrared imaging', sum:'Weekly surface temperature maps from an instrument in operation.', uses:['thermal'], alt:510, inc:'97.4° SSO', kg:0, w:0, data:'60 m per pixel', every:'weekly', price:38400, fee:15, lead:1, days:180, region:'Europe', incl:['Tasking for up to 12 sites','Calibrated temperature maps','Data licence for internal use'] },
  { id:'e2', route:'existing', name:'Thermal night passes', sum:'Finer pixels, taken at night, for heat-loss studies of single sites.', uses:['thermal'], alt:480, inc:'97.3° SSO', kg:0, w:0, data:'10 m per pixel', every:'weekly', price:71200, fee:15, lead:2, days:120, region:'North America', incl:['Tasking for up to 4 sites','Night acquisition','Heat-loss report per site'] },
  { id:'e3', route:'existing', name:'Radar imaging through cloud', sum:'Images day and night in any weather, useful for ports and construction.', uses:['image'], alt:570, inc:'97.7° SSO', kg:0, w:0, data:'1 m per pixel', every:'daily', price:46800, fee:15, lead:1, days:90, region:'Europe', incl:['40 image acquisitions','Change maps between dates','Data licence for internal use'] },
  { id:'e4', route:'existing', name:'Optical imaging', sum:'Colour and near-infrared images of any site on request.', uses:['image'], alt:500, inc:'97.4° SSO', kg:0, w:0, data:'3 m per pixel', every:'daily', price:18900, fee:15, lead:1, days:90, region:'Europe', incl:['60 image acquisitions','Cloud-free guarantee per image','Georeferenced files'] },
  { id:'e5', route:'existing', name:'Low-rate sensor link', sum:'Collects short messages from up to 500 ground devices.', uses:['link'], alt:550, inc:'97.6° SSO', kg:0, w:0, data:'256 bytes per message', every:'daily', price:21600, fee:8, lead:2, days:365, region:'Europe', incl:['Radio modules for 20 test devices','Message delivery by API','Frequency use covered by the operator'] },
  { id:'e6', route:'existing', name:'On-board computer time', sum:'Upload your software to a processor that already flies.', uses:['software'], alt:530, inc:'97.5° SSO', kg:0, w:0, data:'2 GB results per week', every:'weekly', price:27500, fee:10, lead:2, days:60, region:'Europe', incl:['Ground twin for testing before upload','20 hours of processor time','Result files and telemetry'] },
  { id:'h1', route:'hosted', name:'Board slot in a shared test unit', sum:'Your circuit board flies next to others in one powered, monitored box.', uses:['chip'], alt:525, inc:'97.5° SSO', kg:0.4, w:3, data:'100 MB per day', price:64500, fee:10, lead:9, days:180, region:'Europe', incl:['Mechanical and electrical interface kit','Vibration and thermal vacuum test','Daily test logs with radiation dose'] },
  { id:'h2', route:'hosted', name:'1U payload slot', sum:'A 10 cm cube on a 12U satellite, with power, data and pointing.', uses:['chip','software','image'], alt:510, inc:'97.4° SSO', kg:1.5, w:12, data:'1 GB per day', price:214000, fee:10, lead:12, days:365, region:'Europe', incl:['Interface control document','Integration and acceptance test','One year of operations'] },
  { id:'h3', route:'hosted', name:'Outside sample plate', sum:'Material samples on the ram face, photographed every day.', uses:['material'], alt:420, inc:'51.6°', kg:0.5, w:2, data:'40 MB per day', price:92300, fee:10, lead:10, days:180, region:'North America', incl:['Up to 16 samples of 25 mm','Daily photos and temperatures','Matching control samples on the ground'] },
  { id:'h4', route:'hosted', name:'VLEO exposure slot', sum:'Ram-facing slot below 300 km, where atomic oxygen is strongest.', uses:['material','chip'], alt:290, inc:'96.6° SSO', kg:1.2, w:6, data:'200 MB per day', price:176000, fee:10, lead:15, days:90, region:'Europe', incl:['Atomic oxygen flux record','Interface kit and drag check','Acceptance test with the host'] },
  { id:'h5', route:'hosted', name:'6U payload bay', sum:'Room for a complete instrument on a microsatellite.', uses:['chip','material','image','thermal','link'], alt:550, inc:'97.6° SSO', kg:8, w:45, data:'8 GB per day', price:748000, fee:10, lead:18, days:365, region:'Europe', incl:['Mission analysis for your instrument','Integration at the host’s site','One year of operations'] },
  { id:'d1', route:'dedicated', name:'6U satellite, turnkey', sum:'Small satellite with your payload on board, built and operated for you.', uses:['chip','material','image','thermal','link','software'], alt:500, inc:'Your choice', kg:4, w:20, data:'4 GB per day', price:1840000, fee:5, lead:20, days:730, region:'Europe', incl:['Design, build and test','Launch and frequency filing support','Two years of operations'] },
  { id:'d2', route:'dedicated', name:'Microsatellite, 80 kg class', sum:'For large instruments that need power, pointing and downlink.', uses:['chip','material','image','thermal','link'], alt:530, inc:'Your choice', kg:35, w:150, data:'60 GB per day', price:5350000, fee:5, lead:28, days:1095, region:'North America', incl:['Mission design with your team','Dedicated ground station time','Three years of operations'] }
];
const STAGES = [
  ['Request received', 'An orbitlane engineer reads your brief within two working days.'],
  ['Feasibility checked', 'We confirm orbit, interfaces and licences, and ask you if something is missing.'],
  ['Quotes ready', 'Suppliers have answered. All quotes use the same units and the same cost items.'],
  ['Agreement signed', 'You now see the supplier’s name and work with them directly. We stay your contact.'],
  ['In preparation', 'Integration, tests and licences are tracked here until operation starts.'],
  ['Results delivered', 'Your data and the final report are ready.']
];
