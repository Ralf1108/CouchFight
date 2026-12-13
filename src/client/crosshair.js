// Fadenkreuze zur Auswahl: gezeichnet als SVG, benutzt als Mauszeiger über dem Spielfeld.
// Jede Form wird zweimal gemalt, erst dunkel und dicker (Rand), dann farbig: So sieht man sie auf jedem Boden.
const SIZE = 48, C = SIZE / 2, DARK = '#10200f', GREEN = '#4dff5e', KEY = 'couchfight-fadenkreuz';
const two = (shape, w, col = GREEN) => `<g stroke="${DARK}" stroke-width="${w + 3.4}">${shape}</g><g stroke="${col}" stroke-width="${w}">${shape}</g>`;
const dot = r => `<circle cx="${C}" cy="${C}" r="${r}" fill="${GREEN}" stroke="${DARK}" stroke-width="1.3"/>`;
const ring = (r, extra = '') => `<circle cx="${C}" cy="${C}" r="${r}" ${extra}/>`;
const cross = (a, b) => `<path d="M${C} ${C - b}V${C - a}M${C} ${C + a}V${C + b}M${C - b} ${C}H${C - a}M${C + a} ${C}H${C + b}"/>`;

const SHAPES = [
  ['Klassiker', two(ring(12) + cross(12, 21), 3.4) + dot(2.6)],
  ['Zielfernrohr', two(ring(19), 3) + two(cross(5, 14), 4.4)],
  ['Volles Kreuz', two(ring(19) + cross(0, 12), 4)],
  ['Vier Bögen', two(ring(17, 'stroke-dasharray="15.7 11" stroke-dashoffset="-5.5"') + cross(11, 21), 3.8) + dot(2.8)],
  ['Grün mit Weiß', two(ring(19), 3.6) + two(cross(6, 13), 4, '#fff') + dot(2.6)],
];
const DEFAULT = 4;
export const CROSSHAIRS = SHAPES.map(([name, body]) => ({ name, url: 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}" fill="none" stroke-linecap="round">${body}</svg>`) }));

export function createCrosshair(el) {
  let at = DEFAULT;
  const show = () => { el.style.cursor = `url("${CROSSHAIRS[at].url}") ${C} ${C}, crosshair`; };
  try { const v = localStorage.getItem(KEY); if (v !== null && CROSSHAIRS[v]) at = Number(v); } catch { /* kein Speicher */ }
  show();
  const images = CROSSHAIRS.map(c => { const i = new Image(); i.src = c.url; return i; });
  return {
    images,
    get index() { return at; },
    set(i) { if (!CROSSHAIRS[i]) return; at = i; show(); try { localStorage.setItem(KEY, i); } catch { /* kein Speicher */ } },
  };
}
