// Vector artwork: logo and the satellite whose coloured part shows what the customer gets.
const markSVG = `<svg class="mark" viewBox="62 60 442 446" aria-hidden="true"><g fill="var(--l1)"><path d="M78 336A214 214 0 0 1 388 94L384 102A200 200 0 0 0 97 329Z"/><path d="M150 443A213 213 0 0 0 495 285L488 285A203 203 0 0 1 167 434Z"/><circle cx="442" cy="126" r="26"/></g><g fill="var(--l2)"><path d="M182 381C300 345 455 265 482 205C490 187 484 177 473 167L479 163C498 177 500 197 492 216C465 280 320 360 183 386Z"/><circle cx="124" cy="388" r="36"/></g></svg>`;

// route: existing, hosted, dedicated or none (nothing coloured). say = false hides the drawing from screen readers.
function satellite(route, say = true) {
  const C = Math.cos(Math.PI / 6);
  const P = (x, y, z) => [(x - y) * C, (x + y) * 0.5 - z];
  const path = pts => 'M' + pts.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L') + 'Z';
  const poly = (pts, c) => `<path class="${c}" d="${path(pts)}"/>`;
  const line = (a, b, c) => `<path class="${c}" d="M${a.map(v => v.toFixed(1)).join(' ')}L${b.map(v => v.toFixed(1)).join(' ')}"/>`;
  const hull = pts => {
    pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = ps => { const h = []; for (const p of ps) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
    return [...half(pts), ...half([...pts].reverse())];
  };
  const disc = (x, y, z, r) => Array.from({ length: 40 }, (_, i) => P(x + r * Math.cos(i * Math.PI / 20), y, z + r * Math.sin(i * Math.PI / 20)));
  const box = (x0, y0, z0, x1, y1, z1, on) => {
    const k = on ? ' on' : '';
    return poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], 'f a' + k)
      + poly([P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)], 'f b' + k)
      + poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], 'f c' + k);
  };
  const all = route === 'dedicated', k = all ? ' on' : '';
  const wing = (a, b) => {
    let s = poly([P(a, 50, 28), P(b, 50, 28), P(b, 50, 108), P(a, 50, 108)], 'f p' + k);
    const n = 8; for (let i = 1; i < n; i++) { const x = a + (b - a) * i / n; s += line(P(x, 50, 28), P(x, 50, 108), 'g' + (i % 4 ? '' : ' s') + k); }
    for (const z of [48, 68, 88]) s += line(P(a, 50, z), P(b, 50, z), 'g' + k);
    return s;
  };
  let s = '';
  s += wing(-262, -26) + line(P(-26, 50, 68), P(0, 50, 68), 's');
  s += box(0, 0, 0, 100, 100, 136, all);
  // instrument barrel
  const on1 = route === 'existing' || all ? ' on' : '';
  const beam = route === 'existing' ? `<path class="beam" d="${path(hull([...disc(50, 128, 52, 25), ...disc(50, 330, 52, 92)]))}"/>` : '';
  s += poly(hull([...disc(50, 100, 52, 29), ...disc(50, 128, 52, 29)]), 'f b' + on1) + poly(disc(50, 128, 52, 29), 'f a' + on1) + poly(disc(50, 128, 52, 19), 'f c' + on1) + beam;
  // payload slot on the deck
  s += box(22, 22, 136, 78, 78, 176, route === 'hosted' || all);
  s += line(P(90, 12, 136), P(90, 12, 206), 's') + `<circle class="dot${k}" cx="${P(90, 12, 206)[0]}" cy="${P(90, 12, 206)[1]}" r="4"/>`;
  s += line(P(100, 50, 68), P(126, 50, 68), 's') + wing(126, 362);
  return `<svg class="sat" viewBox="-300 -215 610 425" ${say && ROUTES[route] ? `role="img" aria-label="Satellite drawing. ${ROUTES[route].get}."` : 'aria-hidden="true"'}>${s}</svg>`;
}
