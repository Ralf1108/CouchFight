// Prozedurale Raum-Erzeugung. Liefert nur Beschreibungen (Kacheln + Spawn-Listen),
// die game.js dann in den Spielzustand einbaut.
import { TILE, COLS, ROWS, W, H, T, FLOOR_PLAN, WEAPONS, UPGRADES, SHOP_PRICES, themeFor } from './data.js';
import { teamStats } from './stats.js';
import { rand, randInt, pick } from './rng.js';

export const DOOR_COLS = [14, 15];
export const SPAWN = { x: W / 2, y: (ROWS - 2.5) * TILE };
const SPAWN_C = 15, SPAWN_R = ROWS - 3;

const idx = (c, r) => r * COLS + c;

function baseTiles() {
  const t = new Array(COLS * ROWS).fill(T.FLOOR);
  for (let c = 0; c < COLS; c++) { t[idx(c, 0)] = T.WALL; t[idx(c, ROWS - 1)] = T.WALL; }
  for (let r = 0; r < ROWS; r++) { t[idx(0, r)] = T.WALL; t[idx(COLS - 1, r)] = T.WALL; }
  for (const c of DOOR_COLS) t[idx(c, 0)] = T.DOOR;
  return t;
}

// Bereiche, die frei bleiben müssen: Startplatz und Zugang zur Tür
function keepClear(c, r) {
  if (Math.abs(c - SPAWN_C) <= 3 && Math.abs(r - SPAWN_R) <= 2) return true;
  if (c >= 12 && c <= 17 && r <= 3) return true;
  return false;
}

function scatter(s, t, rocks, crates) {
  for (let i = 0; i < rocks; i++) {
    const c0 = randInt(s, 2, COLS - 5), r0 = randInt(s, 3, ROWS - 5);
    const w = randInt(s, 1, 3), h = randInt(s, 1, 2);
    for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++)
      if (!keepClear(c, r)) t[idx(c, r)] = T.ROCK;
  }
  for (let i = 0; i < crates; i++) {
    const c = randInt(s, 2, COLS - 3), r = randInt(s, 2, ROWS - 3);
    if (!keepClear(c, r) && t[idx(c, r)] === T.FLOOR) t[idx(c, r)] = T.CRATE;
  }
}

// Flood-Fill ab Startpunkt über freie Bodenkacheln
function reachable(t) {
  const seen = new Array(COLS * ROWS).fill(false);
  const stack = [idx(SPAWN_C, SPAWN_R)];
  seen[stack[0]] = true;
  while (stack.length) {
    const i = stack.pop(), c = i % COLS, r = (i - c) / COLS;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS) continue;
      const j = idx(nc, nr);
      if (!seen[j] && t[j] === T.FLOOR) { seen[j] = true; stack.push(j); }
    }
  }
  return seen;
}

function freeSpots(t, seen, minDist) {
  const out = [];
  for (let r = 2; r < ROWS - 2; r++) for (let c = 2; c < COLS - 2; c++) {
    if (!seen[idx(c, r)]) continue;
    const x = (c + 0.5) * TILE, y = (r + 0.5) * TILE;
    if (Math.hypot(x - SPAWN.x, y - SPAWN.y) >= minDist) out.push({ x, y });
  }
  return out;
}

function takeSpot(s, spots) {
  const i = Math.floor(rand(s) * spots.length);
  return spots.splice(i, 1)[0];
}

export function generateRoom(s) {
  const type = FLOOR_PLAN[s.roomIndex];
  const theme = themeFor(s.floor);
  const room = { type, theme: theme.id, tiles: null, enemies: [], props: [], pickups: [], guaranteed: [] };

  if (type === 'shop') {
    room.tiles = baseTiles();
    room.props.push({ kind: 'merchant', x: 6.5 * TILE, y: 8.25 * TILE });
    const weaponIds = Object.keys(WEAPONS).filter(id => WEAPONS[id].price > 0);
    const four = ids => { const rest = [...ids]; return [0, 1, 2, 3].map(() => takeSpot(s, rest)); };   // vier verschiedene
    const rows = [                                       // oben Waffen und Herz, unten Verbesserungen und Schlüssel
      [...four(weaponIds).map(ref => ({ kind: 'weapon', ref, price: WEAPONS[ref].price })), { kind: 'heart', price: SHOP_PRICES.heart }],
      [...four(Object.keys(UPGRADES)).map(ref => ({ kind: 'upgrade', ref, price: UPGRADES[ref].price })), { kind: 'key', price: SHOP_PRICES.key }],
    ];
    rows.forEach((row, r) => row.forEach((it, i) => room.pickups.push({ ...it, x: (10.5 + i * 3.3) * TILE, y: (6.25 + r * 3.5) * TILE })));
    return room;
  }

  // Kampf-/Bossraum: so lange würfeln, bis Tür erreichbar und der Raum nicht zerstückelt ist
  let tiles, seen;
  for (let attempt = 0; attempt < 20; attempt++) {
    tiles = baseTiles();
    if (attempt < 19) {
      if (type === 'combat') scatter(s, tiles, randInt(s, 3, 6), randInt(s, 4, 9));
      else for (const [c, r] of theme.bossRocks) tiles[idx(c, r)] = T.ROCK;
    }
    seen = reachable(tiles);
    let floor = 0, ok = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === T.FLOOR) { floor++; if (seen[i]) ok++; }
    if (seen[idx(DOOR_COLS[0], 1)] && ok >= floor * 0.9) break;
  }
  room.tiles = tiles;
  const spots = freeSpots(tiles, seen, 100);

  if (type === 'boss') {
    room.enemies.push({ kind: theme.boss, x: W / 2, y: 5 * TILE });
    return room;
  }

  const progress = (s.floor - 1) * FLOOR_PLAN.length + s.roomIndex;
  // Gegnerauswahl des Themas: leichte sofort, die übrigen ab Raum 2 bzw. dem letzten Kampfraum
  const stage = s.roomIndex + (s.floor > 2 ? 9 : 0);
  const pool = [...theme.pool[0]];
  if (stage >= 1) pool.push(...theme.pool[1]);
  if (stage >= 3) pool.push(...theme.pool[2]);
  const count = 5 + Math.min(s.roomIndex, 4) + (s.floor - 1) * 2 + teamStats(s).extraEnemies;
  for (let i = 0; i < count && spots.length; i++) {
    const p = takeSpot(s, spots);
    room.enemies.push({ kind: pick(s, pool), x: p.x, y: p.y });
  }
  // Der allererste Raum zeigt garantiert Artefakt + Schlüssel, der zweite eine Truhe
  if (progress === 0) room.guaranteed = ['artifact', 'key'];
  else if (rand(s) < 0.5) room.guaranteed = ['artifact'];
  if ((progress === 1 || rand(s) < 0.4) && spots.length) {
    const p = takeSpot(s, spots);
    room.props.push({ kind: 'chest', x: p.x, y: p.y, open: false });
  }
  return room;
}
