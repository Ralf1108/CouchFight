// Fadenkreuze zur Auswahl: gezeichnet als SVG, benutzt als Mauszeiger über dem Spielfeld.
// Jede Form wird zweimal gemalt, erst dunkel und dicker (Rand), dann farbig: So sieht man sie auf jedem Boden.
// Jede Form hat zwei Farben, außen und innen; der Spieler kann beide je Form ändern. Der dunkle Rand bleibt.
const SIZE = 48, C = SIZE / 2, DARK = '#10200f', GREEN = '#4dff5e', KEY = 'couchfight-fadenkreuz', COLORS = KEY + '-farben';
const two = (shape, w, col) => `<g stroke="${DARK}" stroke-width="${w + 3.4}">${shape}</g><g stroke="${col}" stroke-width="${w}">${shape}</g>`;
const dot = (r, col) => `<circle cx="${C}" cy="${C}" r="${r}" fill="${col}" stroke="${DARK}" stroke-width="1.3"/>`;
const ring = (r, extra = '') => `<circle cx="${C}" cy="${C}" r="${r}" ${extra}/>`;
const cross = (a, b) => `<path d="M${C} ${C - b}V${C - a}M${C} ${C + a}V${C + b}M${C - b} ${C}H${C - a}M${C + a} ${C}H${C + b}"/>`;

// Name, Vorgabe innen, Zeichnung aus (innen, außen). Außen ist die Vorgabe immer grün.
const SHAPES = [
  ['Klassiker', GREEN, (i, o) => two(ring(12) + cross(12, 21), 3.4, o) + dot(2.6, i)],
  ['Zielfernrohr', GREEN, (i, o) => two(ring(19), 3, o) + two(cross(5, 14), 4.4, i)],
  ['Volles Kreuz', GREEN, (i, o) => two(ring(19), 4, o) + two(cross(0, 12), 4, i)],
  ['Vier Bögen', GREEN, (i, o) => two(ring(17, 'stroke-dasharray="15.7 11" stroke-dashoffset="-5.5"') + cross(11, 21), 3.8, o) + dot(2.8, i)],
  ['Kontrast', '#ffffff', (i, o) => two(ring(19), 3.6, o) + two(cross(6, 13), 4, i) + dot(2.6, o)],
  ['Punkt im Ring', GREEN, (i, o) => two(ring(13), 3.2, o) + dot(4.4, i)],
  ['Doppelring', GREEN, (i, o) => two(ring(20), 3, o) + two(ring(9), 3, i)],
  ['Ecken', GREEN, (i, o) => two('<path d="M6 15V6H15M33 6H42V15M42 33V42H33M15 42H6V33" stroke-linejoin="round"/>', 3.8, o) + two(cross(0, 7), 3.4, i)],
  ['Raute', GREEN, (i, o) => two('<path d="M24 5L43 24L24 43L5 24Z" stroke-linejoin="round"/>', 3.4, o) + two(cross(0, 6), 3.4, i)],
  ['Pfeile', GREEN, (i, o) => two('<path d="M18 5L24 13L30 5M18 43L24 35L30 43M5 18L13 24L5 30M43 18L35 24L43 30" stroke-linejoin="round"/>', 3.8, o) + dot(3.6, i)],
];
const DEFAULT = 4;
export const CROSSHAIRS = SHAPES.map(([name, inner, draw]) => ({ name, inner, outer: GREEN, url: (i, o) => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" stroke-linecap="round">${draw(i, o)}</svg>`) }));

// Gespeicherte Farben: je Form [innen, außen]. Alles Unbrauchbare wird zur Vorgabe.
export function readColors(text) {
  let list = null;
  try { list = JSON.parse(text); } catch { /* kaputt */ }
  const ok = c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c);
  return CROSSHAIRS.map((d, i) => { const c = Array.isArray(list) && Array.isArray(list[i]) ? list[i] : []; return [ok(c[0]) ? c[0] : d.inner, ok(c[1]) ? c[1] : d.outer]; });
}

// Farbskala von Weiß über alle Farben bis Schwarz. t läuft von 0 (oben) bis 1 (unten).
export const SCALE = ['#ffffff', '#ff0000', '#ffff00', '#00ff00', '#00ffff', '#0000ff', '#ff00ff', '#000000'];
const rgb = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
export function scaleColor(t) {
  const p = Math.max(0, Math.min(1, t)) * (SCALE.length - 1), k = Math.min(SCALE.length - 2, Math.floor(p)), a = rgb(SCALE[k]), b = rgb(SCALE[k + 1]);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * (p - k)).toString(16).padStart(2, '0')).join('');
}
// Stelle auf der Skala, die einer Farbe am nächsten kommt
export function scalePos(color) {
  const c = rgb(color); let best = 0, dist = Infinity;
  for (let i = 0; i <= 200; i++) { const d = rgb(scaleColor(i / 200)).reduce((s, v, k) => s + (v - c[k]) ** 2, 0); if (d < dist) { dist = d; best = i / 200; } }
  return best;
}

// el: Canvas, der den Mauszeiger bekommt. box: Knöpfe „Innen“, „Außen“ und „Vorgabe“. pop: Fläche mit der Farbskala, die sie öffnen
export function createCrosshair(el, box, pop) {
  let at = DEFAULT, colors = readColors(null);
  const save = (key, v) => { try { localStorage.setItem(key, v); } catch { /* kein Speicher */ } };
  try { const v = localStorage.getItem(KEY); if (v !== null && CROSSHAIRS[v]) at = Number(v); colors = readColors(localStorage.getItem(COLORS)); } catch { /* kein Speicher */ }
  const images = [], [inner, outer, reset] = box.querySelectorAll('button'), bar = pop.firstElementChild, mark = bar.firstElementChild;
  let part = -1, pos = 0;                                    // part: offene Skala (0 innen, 1 außen, -1 zu)
  const load = i => { const img = new Image(); img.onload = () => { images[i] = img; }; img.src = CROSSHAIRS[i].url(...colors[i]); images[i] ||= img; };   // das alte Bild bleibt, bis das neue da ist
  const show = () => {
    el.style.cursor = `url("${CROSSHAIRS[at].url(...colors[at])}") ${C} ${C}, crosshair`;
    [inner, outer].forEach((b, k) => { b.firstElementChild.style.background = colors[at][k]; });
    reset.disabled = colors[at][0] === CROSSHAIRS[at].inner && colors[at][1] === CROSSHAIRS[at].outer;
  };
  const paint = (i, o) => { colors[at] = [i, o]; load(at); show(); save(COLORS, JSON.stringify(colors)); };
  // Farbskala: ziehen oder klicken, Mausrad, Pfeile hoch/runter. Daneben klicken, Enter oder Esc schließt sie.
  bar.style.background = `linear-gradient(${SCALE.join()})`;
  const move = t => {
    pos = Math.max(0, Math.min(1, t));
    const c = colors[at].slice(); c[part] = scaleColor(pos); paint(...c); place();
  };
  const place = () => { mark.style.top = pos * 100 + '%'; mark.style.background = colors[at][part]; };
  const close = () => { part = -1; pop.hidden = true; };
  const open = k => {
    if (part === k) return close();
    part = k; pos = scalePos(colors[at][k]); pop.hidden = false;
    const r = [inner, outer][k].getBoundingClientRect(), h = Math.min(260, r.top - 26);
    Object.assign(bar.style, { left: r.left + r.width / 2 - 22 + 'px', top: r.top - h - 14 + 'px', height: h + 'px' });
    place();
  };
  [inner, outer].forEach((b, k) => b.addEventListener('click', () => { b.blur(); open(k); }));
  const drag = e => { const r = bar.getBoundingClientRect(); move((e.clientY - r.top) / r.height); };
  bar.addEventListener('pointerdown', e => { bar.setPointerCapture(e.pointerId); drag(e); });
  bar.addEventListener('pointermove', e => { if (bar.hasPointerCapture(e.pointerId)) drag(e); });
  let beside = false;                                        // erst beim Loslassen schließen, sonst trifft derselbe Klick das Spielfeld darunter
  pop.addEventListener('pointerdown', e => { beside = e.target === pop; });
  pop.addEventListener('click', () => { if (beside) close(); });
  pop.addEventListener('wheel', e => { e.preventDefault(); move(pos + Math.sign(e.deltaY) * 0.02); }, { passive: false });
  addEventListener('resize', close);
  addEventListener('keydown', e => {                         // solange sie offen ist, gehören diese Tasten ihr
    const step = { ArrowUp: -0.02, KeyW: -0.02, ArrowDown: 0.02, KeyS: 0.02 }[e.code];
    if (part < 0 || !(step || ['Escape', 'Enter', 'Space'].includes(e.code))) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (step) move(pos + step); else close();
  }, true);
  reset.addEventListener('click', () => { reset.blur(); close(); paint(CROSSHAIRS[at].inner, CROSSHAIRS[at].outer); });
  CROSSHAIRS.forEach((_, i) => load(i));
  show();
  return {
    images,
    get index() { return at; },
    close,
    turn(dir) { close(); at = (at + dir + CROSSHAIRS.length) % CROSSHAIRS.length; show(); save(KEY, at); },
  };
}
