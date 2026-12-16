// Tanzfläche: Raster der Farbfelder und Lage der Feuerwand. Reine Rechnung, benutzt von Spiellogik, Bot und Darstellung.
import { DANCE, TILE, W, H } from './data.js';

const CW = DANCE.w / DANCE.cols, CH = DANCE.h / DANCE.rows;
export const DANCE_CELL = { w: CW, h: CH };

// Feld unter einem Punkt, -1 außerhalb des Rasters (oben an den Möbeln)
export function danceCell(x, y) {
  const c = Math.floor((x - DANCE.x) / CW), r = Math.floor((y - DANCE.y) / CH);
  return c >= 0 && c < DANCE.cols && r >= 0 && r < DANCE.rows ? r * DANCE.cols + c : -1;
}
export const cellCenter = i => ({ x: DANCE.x + (i % DANCE.cols + 0.5) * CW, y: DANCE.y + (Math.floor(i / DANCE.cols) + 0.5) * CH });

// Sicher steht, wer bei „Farbe" auf einem Feld der Farbe und bei „Zielfeld" auf dem Zielfeld steht.
export const safeAt = (d, x, y) => { const i = danceCell(x, y); return i >= 0 && (d.kind === 'color' ? Number(d.cells[i]) === d.target : i === d.target); };

// Feuerwand: Sie läuft quer zur Richtung a (in Achteldrehungen) über den ganzen Raum.
export const wallNormal = a => ({ x: Math.round(Math.cos(a * Math.PI / 4) * 1e6) / 1e6, y: Math.round(Math.sin(a * Math.PI / 4) * 1e6) / 1e6 });
const CORNERS = [[TILE, TILE], [W - TILE, TILE], [TILE, H - TILE], [W - TILE, H - TILE]];
export function wallSpan(a) {
  const n = wallNormal(a), v = CORNERS.map(([x, y]) => n.x * x + n.y * y);
  return { from: Math.min(...v), to: Math.max(...v) };
}
// Wo die Wände gerade stehen: Abstand entlang der Richtung. Vor dem Start warten sie am Rand.
export function wallLines(d) {
  const w = d.wall, go = d.phase === 'fire' ? (d.max - d.t) * w.v : 0;
  return Array.from({ length: w.n }, (_, k) => w.d0 + go - k * w.gap);
}
// Abstand eines Punktes zur nächsten Wand (positiv: die Wand kommt noch)
export function wallGap(d, x, y) {
  const n = wallNormal(d.wall.a), at = n.x * x + n.y * y;
  let best = Infinity;
  for (const l of wallLines(d)) if (Math.abs(at - l) < Math.abs(best)) best = at - l;
  return best;
}
