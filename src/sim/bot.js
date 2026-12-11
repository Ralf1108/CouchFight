// Einfacher Bot: erzeugt Eingaben aus dem Spielzustand. Für Tests und den Demo-Modus (?demo=1).
import { W, TILE } from './data.js';
import { findInteractable } from './game.js';

export function botInput(s, p) {
  const inp = { mx: 0, my: 0, aim: p.aim, fire: false, dash: false, interact: false };
  if (!p.alive) return inp;
  let e = null, ed = Infinity;
  for (const x of s.enemies) {
    const d = Math.hypot(x.x - p.x, x.y - p.y);
    if (d < ed) { ed = d; e = x; }
  }
  const wob = Math.sin(s.tick / 40);
  if (e) {
    const dx = (e.x - p.x) / (ed || 1), dy = (e.y - p.y) / (ed || 1);
    inp.aim = Math.atan2(dy, dx); inp.fire = true;
    const k = ed < 75 ? -1 : ed > 115 ? 1 : 0;
    inp.mx = dx * k - dy * wob; inp.my = dy * k + dx * wob;
    inp.dash = ed < 30 && s.tick % 20 === 0;
    return inp;
  }
  // Raum leer: Beute holen, Truhe öffnen, Artefakte verkaufen, dann zur Tür
  let tx = W / 2, ty = 0, td = Infinity;
  const consider = (x, y) => { const d = Math.hypot(x - p.x, y - p.y); if (d < td) { td = d; tx = x; ty = y; } };
  for (const pk of s.pickups) if (!pk.price && pk.kind !== 'weapon') consider(pk.x, pk.y);
  for (const pr of s.props) {
    if (pr.kind === 'chest' && !pr.open && p.keys > 0) consider(pr.x, pr.y);
    if (pr.kind === 'merchant' && p.artifacts.length) consider(pr.x, pr.y);
  }
  if (td === Infinity && p.y > TILE * 4 && Math.abs(p.x - W / 2) > 6) ty = TILE * 3; // erst vor die Tür
  const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1;
  inp.mx = dx / d + wob * 0.3; inp.my = dy / d;
  const it = findInteractable(s, p);
  if (it && !(it.type === 'pickup' && (it.ref.kind === 'weapon' || it.ref.price))) inp.interact = s.tick % 2 === 0;
  return inp;
}
