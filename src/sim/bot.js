// Einfacher Bot: erzeugt Eingaben aus dem Spielzustand. Für Tests und den Demo-Modus (?demo=1).
import { TILE, COLS, ROWS, T, isRun, HEARTS } from './data.js';
import { findInteractable, playerStats } from './game.js';
import { doorPos } from './level.js';
import { maxedUpgrade, canTake, weaponStats } from './stats.js';
import { danceCell, cellCenter, safeAt, wallGap, wallNormal } from './dance.js';

// Tanzfläche: aufs sichere Feld laufen, vor der Feuerwand ihr entgegen sprinten
function danceInput(s, p, inp) {
  const d = s.room.dance;
  if (d.kind === 'wall' && d.wall) {
    const gap = wallGap(d, p.x, p.y), n = wallNormal(d.wall.a);
    if (d.phase === 'fire' && gap > 0 && gap < 16 + d.wall.v * 2) { inp.mx = -n.x; inp.my = -n.y; inp.dash = !p.prevDash; }
    return inp;
  }
  if (d.phase !== 'warn' && d.phase !== 'fire') return inp;
  let best = null, bd = Infinity;
  for (let i = 0; i < d.cells.length; i++) {
    const c = cellCenter(i);
    if (!safeAt(d, c.x, c.y)) continue;
    const dist = Math.hypot(c.x - p.x, c.y - p.y);
    if (dist < bd) { bd = dist; best = c; }
  }
  if (best && (bd > 6 || !safeAt(d, p.x, p.y))) { inp.mx = (best.x - p.x) / (bd || 1); inp.my = (best.y - p.y) / (bd || 1); }
  return inp;
}

// Breitensuche auf dem Kachelraster: liefert die Richtung zum nächsten Wegpunkt Richtung Ziel.
function pathDir(s, p, tx, ty) {
  const t = s.room.tiles, free = i => t[i] === T.FLOOR || t[i] === T.DOOR_OPEN;
  const cell = (x, y) => Math.max(0, Math.min(ROWS - 1, Math.floor(y / TILE))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(x / TILE)));
  const start = cell(p.x, p.y), goal = cell(tx, ty);
  const direct = () => { const d = Math.hypot(tx - p.x, ty - p.y) || 1; return { x: (tx - p.x) / d, y: (ty - p.y) / d }; };
  if (start === goal) return direct();
  const next = new Int32Array(COLS * ROWS).fill(-1);   // next[i] = Nachbarkachel, die näher am Ziel liegt
  const queue = [goal]; next[goal] = goal;
  for (let q = 0; q < queue.length && next[start] < 0; q++) {
    const i = queue[q];
    for (const n of [i - 1, i + 1, i - COLS, i + COLS])
      if (n >= 0 && n < next.length && next[n] < 0 && (free(n) || n === start)) { next[n] = i; queue.push(n); }
  }
  if (next[start] < 0) return direct();
  const n = next[start], wx = (n % COLS + 0.5) * TILE, wy = (Math.floor(n / COLS) + 0.5) * TILE;
  const d = Math.hypot(wx - p.x, wy - p.y) || 1;
  return { x: (wx - p.x) / d, y: (wy - p.y) / d };
}

// Steht auf der geraden Linie ein Möbel oder eine Wand? Kartons zählen nicht, die zerschießt er.
function blocked(s, p, e) {
  for (let i = 1; i < 12; i++) {
    const x = p.x + (e.x - p.x) * i / 12, y = p.y + (e.y - p.y) * i / 12, t = s.room.tiles[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)];
    if (t === T.ROCK || t === T.WALL) return true;
  }
  return false;
}

export function botInput(s, p) {
  const inp = { mx: 0, my: 0, aim: p.aim, fire: false, dash: false, interact: false };
  if (!p.alive) return inp;
  let e = null, ed = Infinity;
  for (const x of s.enemies) {
    const d = Math.hypot(x.x - p.x, x.y - p.y);
    if (d < ed) { ed = d; e = x; }
  }
  const wob = Math.sin(s.tick / 40);
  if (s.room.dance && s.room.dance.phase !== 'done') return danceInput(s, p, inp);
  if (isRun(s.room.type)) {                              // zum Ausgang durchschlagen, bei Bedarf über ein Herz
    const door = doorPos(s.room.tiles), low = p.hp < playerStats(p).maxHp && s.pickups.find(k => HEARTS[k.kind]);
    const d = low ? pathDir(s, p, low.x, low.y) : pathDir(s, p, door.x, door.y);
    inp.mx = d.x; inp.my = d.y;
    if (e && ed < 110) {
      inp.aim = Math.atan2(e.y - p.y, e.x - p.x); inp.fire = true;
      if (ed < 45 && e.spawnT <= 0 && s.room.type === 'maze') { inp.mx = -Math.cos(inp.aim); inp.my = -Math.sin(inp.aim); }
      inp.dash = ed < 30 && s.tick % 20 === 0 && s.room.type === 'maze';   // über Lava sprintet er nicht
    }
    return inp;
  }
  if (e) {
    const dx = (e.x - p.x) / (ed || 1), dy = (e.y - p.y) / (ed || 1);
    inp.aim = Math.atan2(dy, dx); inp.fire = true;
    const reach = Math.max(14 + e.r, Math.min(115, weaponStats(p, p.weapon).range * 0.75));   // so nah muss er mit seiner Waffe heran
    if (ed > reach || blocked(s, p, e)) { const d = pathDir(s, p, e.x, e.y); inp.mx = d.x; inp.my = d.y; }
    else { const k = ed < reach * 0.65 ? -1 : 0; inp.mx = dx * k - dy * wob; inp.my = dy * k + dx * wob; }
    // Nester brüten endlos nach: Er geht auf das nächste los, statt nur den Motten auszuweichen
    const far = o => Math.hypot(o.x - p.x, o.y - p.y), nest = s.enemies.filter(o => o.kind === 'nest').sort((a, b) => far(a) - far(b))[0];
    if (nest && e !== nest && (far(nest) > reach || blocked(s, p, nest))) { const d = pathDir(s, p, nest.x, nest.y); inp.mx = d.x; inp.my = d.y; }
    inp.dash = ed < 30 && s.tick % 20 === 0;
    if (ed < 90 && s.tick % 2 === 0) inp.interact = findInteractable(s, p)?.type === 'gear';   // Möbel am Weg benutzen
    return inp;
  }
  // Raum leer: Beute holen, Truhe öffnen, Verschlechterungen verkaufen, dann zur Tür
  const door = doorPos(s.room.tiles);
  let tx = door.x, ty = 0, td = Infinity;
  const consider = (x, y) => { const d = Math.hypot(x - p.x, y - p.y); if (d < td) { td = d; tx = x; ty = y; } };
  const st = playerStats(p);
  for (const pk of s.pickups) {
    if (pk.price || pk.kind === 'weapon') continue;
    if (!canTake(p, pk, st)) continue;                     // kann er nicht aufheben
    if (pk.kind === 'upgrade' && maxedUpgrade(p, pk.ref)) continue;
    consider(pk.x, pk.y);
  }
  for (const pr of s.props) {
    if (pr.kind === 'chest' && !pr.open && p.keys > 0) consider(pr.x, pr.y);
    if (pr.kind === 'merchant' && p.artifacts.length) consider(pr.x, pr.y);
  }
  if (td === Infinity && p.y < TILE * 2 && Math.abs(p.x - door.x) < TILE * 1.2) { inp.my = -1; inp.mx = (door.x - p.x) / 8; }   // letzter Schritt durch die Tür
  else { if (td === Infinity) ty = TILE * 1.5; const d = pathDir(s, p, tx, ty); inp.mx = d.x; inp.my = d.y; }
  const it = findInteractable(s, p);
  if (it && it.type !== 'gear' && !(it.type === 'pickup' && (it.ref.kind === 'weapon' || it.ref.price))) inp.interact = s.tick % 2 === 0;
  return inp;
}
