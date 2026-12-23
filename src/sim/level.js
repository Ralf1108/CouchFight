// Prozedurale Raum-Erzeugung. Liefert nur Beschreibungen (Kacheln + Spawn-Listen),
// die game.js dann in den Spielzustand einbaut.
import { TILE, COLS, ROWS, W, H, T, FOE_APART, WEAPONS, UPGRADES, SHOP_PRICES, ENEMIES, PRACTICE, MAZE, SWARM, WAVES, TREASURE, DANCE, ROOMS_PER_FLOOR, SPECIALS, SECOND_SPECIAL, FLOORS, stageOf, FURNITURE, themeFor, diffOf, PLAYER_ENEMIES, PAIRS } from './data.js';
import { teamStats, openUpgrades } from './stats.js';
import { rand, randInt, pick } from './rng.js';

// Linke Spalte der zwei Kacheln breiten Tür in der oberen Wand: links, Mitte, rechts. Weiter außen läge sie unter der Anzeige.
const DOOR_MID = 14, DOOR_AT = [7, DOOR_MID, 21];
export const SPAWN = { x: W / 2, y: (ROWS - 2.5) * TILE };
const SPAWN_C = 15, SPAWN_R = ROWS - 3;

const idx = (c, r) => r * COLS + c;

// Welche Themen ein Lauf zeigt: je Ebene ein Bit, nur vom Seed abhängig.
export const altFor = seed => randInt({ rng: (seed ^ 0x2545F491) | 0 }, 0, (1 << PAIRS) - 1);

// Raumfolge einer Ebene. Hängt nur von Seed und Ebene ab, damit die Boss-Tür schon die nächste Ebene kennt.
export function planFloor(seed, floor, rooms = ROOMS_PER_FLOOR) {
  const order = { rng: seed | 0 }, rest = [...SPECIALS], perm = [];
  while (rest.length) perm.push(takeSpot(order, rest));  // je Lauf eine feste Reihenfolge: nie zweimal dasselbe hintereinander
  const r = { rng: (seed ^ Math.imul(floor, 0x9E3779B1)) | 0 };
  const plan = new Array(rooms).fill('combat');
  const at = randInt(r, floor === 1 ? 1 : 0, rooms - 1);   // der allererste Raum ist immer normal
  plan[at] = perm[(floor - 1) % perm.length];
  if (floor > 1 && rand(r) < SECOND_SPECIAL) plan[(at + randInt(r, 1, rooms - 1)) % rooms] = perm[(FLOORS + floor - 2) % perm.length];
  plan.splice(randInt(r, 1, rooms), 0, 'shop');
  plan.push('boss');
  return plan;
}
// Wie viele Gegner wegen der Schwierigkeit und der Spielerzahl zu n dazukommen. Sie tragen `summoned`, lassen also nichts fallen.
const MOST_ENEMIES = 4;                                  // höchstens so viel-mal so viele Gegner, sonst wird es zu voll (Netz, Handy)
export const crowd = s => 1 + PLAYER_ENEMIES * (s.players.filter(p => !p.gone).length - 1);
const more = (s, n) => { const d = diffOf(s).enemies; return Math.round(n * (Math.max(d, Math.min(MOST_ENEMIES, d * crowd(s))) - 1)); };
// Wievielter Raum der Ebene ist das? (Laden und Boss zählen nicht mit)
export const roomNumber = (plan, index) => plan.slice(0, index + 1).filter(t => t !== 'shop' && t !== 'boss').length;

// Wo die Tür in diesem Raum sitzt. Eigener Zufall aus Seed und Raum, damit die übrigen Würfe des Laufs gleich bleiben.
// Doppelgänger erscheinen oben in der Mitte neben der Tür, dort bleibt sie in der Mitte.
function doorCol(s, type) {
  if (type === 'double') return DOOR_MID;
  return pick({ rng: (s.seed ^ Math.imul(s.floor * 16 + s.roomIndex + 1, 0x85EBCA6B)) | 0 }, DOOR_AT);
}

function baseTiles(door = DOOR_MID) {
  const t = new Array(COLS * ROWS).fill(T.FLOOR);
  for (let c = 0; c < COLS; c++) { t[idx(c, 0)] = T.WALL; t[idx(c, ROWS - 1)] = T.WALL; }
  for (let r = 0; r < ROWS; r++) { t[idx(0, r)] = T.WALL; t[idx(COLS - 1, r)] = T.WALL; }
  t[idx(door, 0)] = t[idx(door + 1, 0)] = T.DOOR;
  return t;
}

// Bereiche, die frei bleiben müssen: Startplatz und Zugang zur Tür
function keepClear(c, r, door) {
  if (Math.abs(c - SPAWN_C) <= 3 && Math.abs(r - SPAWN_R) <= 2) return true;
  if (c >= door - 2 && c <= door + 3 && r <= 3) return true;
  return false;
}

// Möbel aufstellen: belegt die Kacheln und merkt sich das Stück für die Darstellung
function put(t, furni, kind, c0, r0) {
  const [w, h] = FURNITURE[kind];
  for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) t[idx(c, r)] = T.ROCK;
  furni.push([kind, c0, r0]);
}

// Zeile an der Rückwand, links und rechts der Tür. Die beiden wichtigsten Möbel des Themas stehen immer da.
function furnishWall(s, t, furni, theme, type, door) {
  const rest = theme.wall.slice(2), inner = type === 'double' ? 8 : 11;   // Doppelgänger erscheinen neben der Tür
  const first = theme.wall.slice(0, 2);
  if (rand(s) < 0.5) first.reverse();
  if (door !== DOOR_MID) {                               // Tür seitlich: eine lange Reihe zur anderen Ecke hin, das letzte Stück in die nahe Ecke
    const row = [...first], toRight = door < DOOR_MID;
    while (rest.length) row.push(takeSpot(s, rest));
    const corner = row.pop(), cw = FURNITURE[corner][0];
    let at = 3 + randInt(s, 0, 1);                       // Abstand zur Tür
    for (const kind of row) {
      const w = FURNITURE[kind][0], c = toRight ? door + 1 + at : door + 1 - at - w;
      if (c < 1 || c + w > COLS - 1) continue;
      put(t, furni, kind, c, 1);
      at += w + (theme.id === 'kitchen' ? 0 : randInt(s, 1, 3));
    }
    put(t, furni, corner, toRight ? 1 : COLS - 1 - cw, 1);
    return;
  }
  const left = [first[0]], right = [first[1]];
  while (rest.length) (left.length > right.length ? right : left).push(takeSpot(s, rest));
  const gap = () => (theme.id === 'kitchen' ? 0 : randInt(s, 1, 2));   // Küchenzeile ohne Lücken
  for (const side of [0, 1]) {                           // von der Tür nach außen: in den Ecken liegt die Anzeige darüber
    let at = COLS / 2 - 1 - inner + randInt(s, 0, 1);      // Abstand zur Raummitte
    for (const kind of side ? right : left) {
      const w = FURNITURE[kind][0];
      if (at + w > COLS / 2 - 1) continue;
      put(t, furni, kind, side ? COLS / 2 + at : COLS / 2 - at - w, 1);
      at += w + gap();
    }
  }
}

function scatter(s, t, furni, theme, rocks, crates, door) {
  let bag = [];
  for (let i = 0; i < rocks; i++) {
    if (!bag.length) bag = [...theme.free];
    const kind = takeSpot(s, bag), [w, h] = FURNITURE[kind];
    for (let k = 0; k < 12; k++) {                       // Platz mit einer Kachel Luft ringsum
      const c0 = randInt(s, 2, COLS - 2 - w), r0 = randInt(s, 3, ROWS - 3 - h);
      let ok = true;
      for (let r = r0 - 1; r <= r0 + h; r++) for (let c = c0 - 1; c <= c0 + w; c++)
        if (t[idx(c, r)] === T.ROCK || (r >= r0 && r < r0 + h && c >= c0 && c < c0 + w && keepClear(c, r, door))) ok = false;
      if (ok) { put(t, furni, kind, c0, r0); break; }
    }
  }
  for (let i = 0; i < crates; i++) {
    const c = randInt(s, 2, COLS - 3), r = randInt(s, 2, ROWS - 3);
    if (!keepClear(c, r, door) && t[idx(c, r)] === T.FLOOR) t[idx(c, r)] = T.CRATE;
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

// Schritte von jeder freien Kachel zur nächsten Startkachel (-1 = nicht erreichbar)
export function distField(tiles, starts) {
  const dist = new Array(COLS * ROWS).fill(-1), queue = [];
  for (const i of starts) if (dist[i] < 0) { dist[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q], c = i % COLS;
    for (const j of [c > 0 ? i - 1 : -1, c < COLS - 1 ? i + 1 : -1, i - COLS, i + COLS])
      if (j >= 0 && j < dist.length && dist[j] < 0 && (tiles[j] === T.FLOOR || tiles[j] === T.DOOR_OPEN)) { dist[j] = dist[i] + 1; queue.push(j); }
  }
  return dist;
}
export const tileIndex = (x, y) =>
  Math.max(0, Math.min(ROWS - 1, Math.floor(y / TILE))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(x / TILE)));
export const tileCenter = i => ({ x: (i % COLS + 0.5) * TILE, y: (Math.floor(i / COLS) + 0.5) * TILE });

// Mitte der Tür. side: true, wenn sie in der rechten Wand liegt (Labyrinth) und nicht oben.
export function doorPos(tiles) {
  let x = 0, y = 0, n = 0;
  tiles.forEach((t, i) => { if (t === T.DOOR || t === T.DOOR_OPEN) { const p = tileCenter(i); x += p.x; y += p.y; n++; } });
  return n ? { x: x / n, y: y / n, side: x / n > W - TILE } : { x: W / 2, y: TILE / 2, side: false };
}

// Labyrinth: 9 x 5 Zellen, Gänge zwei Kacheln breit (Randspalten und mittlere Zeile drei), Wände eine Kachel.
// Start in der linken Spalte, Ausgang in der rechten Wand.
const span = sizes => { let at = 1; return sizes.map(n => { const o = { at, n }; at += n + 1; return o; }); };
const MZ_C = span([3, 2, 2, 2, 2, 2, 2, 2, 3]), MZ_R = span([2, 2, 3, 2, 2]);

function carveMaze(s) {
  const nc = MZ_C.length, nr = MZ_R.length, t = new Array(COLS * ROWS).fill(T.WALL);
  const fill = (c0, cn, r0, rn) => { for (let r = r0; r < r0 + rn; r++) for (let c = c0; c < c0 + cn; c++) t[idx(c, r)] = T.FLOOR; };
  // Wand zwischen einer Zelle und ihrer rechten bzw. unteren Nachbarin öffnen
  const open = (c, r, right) => (right ? fill(MZ_C[c].at + MZ_C[c].n, 1, MZ_R[r].at, MZ_R[r].n) : fill(MZ_C[c].at, MZ_C[c].n, MZ_R[r].at + MZ_R[r].n, 1));
  for (const c of MZ_C) for (const r of MZ_R) fill(c.at, c.n, r.at, r.n);
  const seen = new Array(nc * nr).fill(false), stack = [[0, randInt(s, 0, nr - 1)]];
  seen[stack[0][1] * nc] = true;
  while (stack.length) {                                 // Tiefensuche: lange, gewundene Gänge
    const [c, r] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dc, dr]) => {
      const a = c + dc, b = r + dr;
      return a >= 0 && b >= 0 && a < nc && b < nr && !seen[b * nc + a];
    });
    if (!next.length) { stack.pop(); continue; }
    const [dc, dr] = pick(s, next);
    open(Math.min(c, c + dc), Math.min(r, r + dr), dc !== 0);
    seen[(r + dr) * nc + c + dc] = true;
    stack.push([c + dc, r + dr]);
  }
  for (let k = 0; k < 4; k++) {                          // ein paar Querverbindungen, damit man ausweichen kann
    if (rand(s) < 0.5) open(randInt(s, 1, nc - 3), randInt(s, 0, nr - 1), true);
    else open(randInt(s, 1, nc - 2), randInt(s, 0, nr - 2), false);
  }
  const sr = randInt(s, 0, nr - 2);                      // Startplatz: zwei Zellen übereinander, Platz für vier
  open(0, sr, false);
  const spawn = { x: (MZ_C[0].at + MZ_C[0].n / 2) * TILE, y: (MZ_R[sr].at + MZ_R[sr].n + 0.5) * TILE };
  const er = MZ_R[randInt(s, 0, nr - 1)];
  for (let r = er.at; r < er.at + er.n; r++) t[idx(COLS - 1, r)] = T.DOOR;
  return { tiles: t, spawn };
}

// Gegner für Labyrinth und Lava: leichte und mittlere des Themas, die durch die Gänge passen
export const runPool = s => [...themeFor(s.floor, s.alt).pool[0], ...themeFor(s.floor, s.alt).pool[1], ...(s.plan[s.roomIndex] === 'lava' ? ['buzzer', 'buzzer'] : [])]
  .filter(k => ENEMIES[k].r <= 7);

// Der Boden ist Lava: 6 x 4 Inseln (3 x 3 Kacheln). Schmale Stege verbinden alle miteinander, wer sprintet,
// kommt auch quer über die Lava. Start links, Ausgang rechts.
function generateLava(s, room) {
  const nc = 6, nr = 4, t = baseTiles().map(v => (v === T.FLOOR ? T.LAVA : T.WALL));
  const cx = c => 1 + c * 5, cy = r => 1 + r * 4;
  const fill = (c0, cn, r0, rn) => { for (let r = r0; r < r0 + rn; r++) for (let c = c0; c < c0 + cn; c++) t[idx(c, r)] = T.FLOOR; };
  for (let c = 0; c < nc; c++) for (let r = 0; r < nr; r++) fill(cx(c), 3, cy(r), 3);
  const bridge = (c, r, right) => { const o = randInt(s, 0, 1); if (right) fill(cx(c) + 3, 2, cy(r) + o, 2); else fill(cx(c) + o, 2, cy(r) + 3, 1); };
  const sr = randInt(s, 0, nr - 1), seen = new Set([sr * nc]), edge = [[0, sr]];
  while (edge.length) {                                  // zufälliger Baum über alle Inseln
    const k = edge.length - 1, [c, r] = edge[k];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => c + a >= 0 && c + a < nc && r + b >= 0 && r + b < nr && !seen.has((r + b) * nc + c + a));
    if (!next.length) { edge.pop(); continue; }
    const [a, b] = pick(s, next);
    bridge(Math.min(c, c + a), Math.min(r, r + b), a !== 0);
    seen.add((r + b) * nc + c + a); edge.push([c + a, r + b]);
  }
  const er = cy(pick(s, [0, 1, 2, 3].filter(r => Math.abs(r - sr) >= 2)));   // nie einfach geradeaus
  for (let r = er; r < er + 3; r++) t[idx(COLS - 1, r)] = T.DOOR;
  room.tiles = t; room.gap = 14;
  room.spawn = { x: (cx(0) + 1.5) * TILE, y: (cy(sr) + 1.5) * TILE };
  const isles = [];
  for (let c = 2; c < nc; c++) for (let r = 0; r < nr; r++) isles.push({ x: (cx(c) + 1.5) * TILE, y: (cy(r) + 1.5) * TILE });   // nicht auf den beiden Inselreihen am Start
  const few = 2 + stageOf(s.floor) + teamStats(s).extraEnemies;
  const far = [...isles];
  for (let k = 0; k < few + more(s, few); k++) {         // sind die Inseln knapp (4 bleiben für Münzen), teilen sich Gegner eine
    const at = isles.length > 4 ? takeSpot(s, isles) : pick(s, far);
    room.enemies.push({ kind: pick(s, runPool(s)), x: at.x + (isles.length > 4 ? 0 : randInt(s, -8, 8)), y: at.y, extra: { summoned: k >= few } });
  }
  for (let k = 0; k < 4; k++) {
    const p = takeSpot(s, isles);
    if (p) for (const o of [-5, 5]) room.pickups.push({ kind: 'coin', x: p.x + o, y: p.y });
  }
  return room;
}

function generateMaze(s, room) {
  let best = null, bestLen = -1;
  for (let k = 0; k < 20 && bestLen < MAZE.minPath; k++) {   // zu kurze Wege verwerfen
    const m = carveMaze(s), d = doorPos(m.tiles);
    m.dist = distField(m.tiles, [tileIndex(m.spawn.x, m.spawn.y)]);
    const len = m.dist[tileIndex(d.x - TILE, d.y)];
    if (len > bestLen) { best = m; bestLen = len; }
  }
  room.tiles = best.tiles; room.spawn = best.spawn;
  const spots = [], ends = [];
  best.tiles.forEach((t, i) => { if (t === T.FLOOR && best.dist[i] >= 13) spots.push(tileCenter(i)); });   // mindestens 13 Kacheln Weg vom Start
  const pool = runPool(s);
  const few = MAZE.startEnemies + stageOf(s.floor) - 1 + teamStats(s).extraEnemies;
  for (let k = 0; k < few + more(s, few) && spots.length; k++)
    room.enemies.push({ kind: pick(s, pool), ...takeSpot(s, spots), extra: { summoned: k >= few } });
  // Sackgassen: Zellen mit nur einem Zugang. In drei davon liegen Münzen.
  MZ_C.forEach((c, ci) => MZ_R.forEach((r, ri) => {
    const free = (a, b) => best.tiles[idx(a, b)] !== T.WALL;
    const ways = free(c.at - 1, r.at) + free(c.at + c.n, r.at) + free(c.at, r.at - 1) + free(c.at, r.at + r.n);
    if (ways === 1 && ci > 0) ends.push({ x: (c.at + c.n / 2) * TILE, y: (r.at + r.n / 2) * TILE });
  }));
  for (let k = 0; k < 3 && ends.length; k++) {
    const p = takeSpot(s, ends);
    for (const o of [-7, 0, 7]) room.pickups.push({ kind: 'coin', x: p.x + o, y: p.y + (o ? 3 : -4) });
  }
  return room;
}

function takeSpot(s, spots) {
  const i = Math.floor(rand(s) * spots.length);
  return spots.splice(i, 1)[0];
}

// Fließband: Schubrichtung an dieser Stelle. room.belt: 0/1 waagerechte Bahnen, 2/3 senkrechte, jeweils abwechselnd.
export function beltDir(room, x, y) {
  const v = room.belt, along = v < 2, lane = Math.floor(((along ? y : x) / TILE - 1) / (along ? 3 : 4));
  const d = (lane + v) % 2 ? -1 : 1;
  return along ? { x: d, y: 0 } : { x: 0, y: d };
}

export function generateRoom(s) {
  const type = s.plan[s.roomIndex], door = doorCol(s, type);
  const theme = themeFor(s.floor, s.alt);
  const room = { type, theme: theme.id, tiles: null, furni: [], enemies: [], props: [], pickups: [], guaranteed: [] };

  if (type === 'shop') {
    room.tiles = baseTiles(door);
    furnishWall(s, room.tiles, room.furni, theme, type, door);
    room.props.push({ kind: 'merchant', x: 6.5 * TILE, y: 8.5 * TILE });
    // Fünf Spalten zu drei Plätzen: zwei Waffen, zwei Verbesserungen, dann zwei Herzen und ein Schlüssel (der liegt jedes Mal woanders).
    // Welche Waffen und Verbesserungen, ist zufällig, keine doppelt; was dem Team nichts mehr bringt, fehlt.
    const rest = { weapon: Object.keys(WEAPONS).filter(id => WEAPONS[id].price > 0), upgrade: openUpgrades(s) };
    const keyRow = randInt(s, 0, 2);
    for (let k = 0; k < 15; k++) {
      const col = k % 5, want = col < 2 ? 'weapon' : col < 4 ? 'upgrade' : Math.floor(k / 5) === keyRow ? 'key' : 'heart';
      const kind = want === 'upgrade' && !rest.upgrade.length ? 'weapon' : want, ref = rest[kind] && takeSpot(s, rest[kind]);
      room.pickups.push({ kind, ref, price: ref ? (kind === 'weapon' ? WEAPONS : UPGRADES)[ref].price : SHOP_PRICES[kind], x: (10.5 + (k % 5) * 3.3) * TILE, y: (5.1 + Math.floor(k / 5) * 3.2) * TILE });
    }
    return room;
  }

  if (type === 'maze') return generateMaze(s, room);
  if (type === 'lava') return generateLava(s, room);
  if (type === 'swarm' || type === 'waves') {            // freie Fläche mit etwas Deckung, Gegner kommen laufend
    room.tiles = baseTiles(door);
    furnishWall(s, room.tiles, room.furni, theme, type, door);
    for (const piece of theme.bossSet) put(room.tiles, room.furni, ...piece);
    if (type === 'swarm') room.left = SWARM.time;
    else room.waves = randInt(s, WAVES.min, WAVES.max) + (s.floor > 4 ? 1 : 0);
    return room;
  }

  if (type === 'dance') {                                // Tanzfläche: frei, nur die Möbel an der Rückwand
    room.tiles = baseTiles(door);
    furnishWall(s, room.tiles, room.furni, theme, type, door);
    let cells = '';
    for (let i = 0; i < DANCE.cols * DANCE.rows; i++) cells += randInt(s, 0, DANCE.colors - 1);
    room.dance = { round: 0, rounds: DANCE.rounds + Math.floor(s.floor / 2), kind: '', phase: 'pause', t: DANCE.start, max: DANCE.start, cells, target: -1, wall: null };
    return room;
  }

  if (type === 'treasure') {
    room.tiles = baseTiles(door);
    furnishWall(s, room.tiles, room.furni, theme, type, door);
    room.left = TREASURE.time;
    const free = freeSpots(room.tiles, reachable(room.tiles), 60);
    for (let k = 0; k < 8; k++) room.pickups.push({ kind: 'coin', ...takeSpot(s, free) });
    return room;
  }

  // Kampf-/Bossraum: so lange würfeln, bis Tür erreichbar und der Raum nicht zerstückelt ist
  let tiles, seen;
  for (let attempt = 0; attempt < 20; attempt++) {
    tiles = baseTiles(door); room.furni = [];
    if (type === 'boss') for (const piece of theme.bossSet) put(tiles, room.furni, ...piece);   // Rückwand frei: die Endgegner brauchen Platz
    else if (attempt < 19) {
      furnishWall(s, tiles, room.furni, theme, type, door);
      if (type === 'combat' || type === 'pillow' || type === 'brawl' || type === 'flicker') scatter(s, tiles, room.furni, theme, randInt(s, 4, 6), randInt(s, 4, 9), door);
      else scatter(s, tiles, room.furni, theme, randInt(s, 2, 3), randInt(s, 3, 6), door);
    }
    seen = reachable(tiles);
    let floor = 0, ok = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] === T.FLOOR) { floor++; if (seen[i]) ok++; }
    if (seen[idx(door, 1)] && ok >= floor * 0.9) break;
  }
  room.tiles = tiles;
  const spots = freeSpots(tiles, seen, FOE_APART.room);

  if (type === 'boss') {
    room.enemies.push({ kind: theme.boss, x: W / 2, y: 5 * TILE });
    return room;
  }

  if (type === 'double') {                               // je Spieler eine Kopie mit seiner Figur und Waffe
    const ps = s.players.filter(p => !p.gone);
    for (let row = 0; row < Math.floor(diffOf(s).enemies); row++)   // ab „Schwer" mehrere Reihen
      ps.forEach((p, i) => room.enemies.push({ kind: 'double', x: W / 2 + (i - (ps.length - 1) / 2) * 60 + (row % 2) * 30, y: (1.55 + row * 1.5) * TILE, extra: { summoned: row > 0, dup: { pid: p.id, char: p.char, weapon: p.weapon } } }));
    room.guaranteed = ['upgrade'];
    return room;
  }
  if (type === 'pillow') room.weapon = pick(s, Object.keys(WEAPONS).filter(id => WEAPONS[id].price > 0));

  // Spezialräume mit eigenen Gegnern: feste Besetzung, dazu ein paar leichte aus dem Thema
  const cast = {
    nest:    [['nest', s.floor > 4 ? 4 : 3], [null, 2]],
    haunt:   [['spook', 5 + stageOf(s.floor)]],
    bubble:  [['bubble', 9 + s.floor]],
    pepper:  [['shaker', s.floor > 4 ? 4 : 3], [null, 3]],
    laundry: [['pile', s.floor > 4 ? 3 : 2], ['sock', 3 + stageOf(s.floor)]],
    piggy:   [[null, 3 + stageOf(s.floor)]],
  }[type];
  if (cast) {
    const extra = teamStats(s).extraEnemies;
    if (type === 'piggy') room.enemies.push({ kind: 'piggy', x: W / 2, y: 4.5 * TILE });
    cast.forEach(([kind, n], k) => {
      const few = n + (k === cast.length - 1 ? extra : 0), plus = more(s, few);
      for (let i = 0; i < few + (kind && ENEMIES[kind].fixed ? Math.round(plus / 2) : plus) && spots.length; i++) {   // feststehende nur halb so viele mehr
        const p = takeSpot(s, spots);
        room.enemies.push({ kind: kind || pick(s, theme.pool[0]), x: p.x, y: p.y, extra: { summoned: i >= few } });
      }
    });
    room.guaranteed = type === 'piggy' ? ['key'] : type === 'pepper' || type === 'bubble' ? ['upgrade'] : ['artifact'];
    return room;
  }

  const nth = roomNumber(s.plan, s.roomIndex), depth = [0, 1, 3][nth - 1] ?? 3;
  const first = s.floor === 1 ? s.plan.slice(0, s.roomIndex).filter(t => t === 'combat').length : -1;   // wievielter Kampfraum des Laufs
  // Gegnerauswahl des Themas: leichte sofort, die mittleren ab Raum 2, die schweren in Raum 3
  const stage = depth + (s.floor > 4 ? 9 : 0);
  const pool = [...theme.pool[0]];
  if (stage >= 1) pool.push(...theme.pool[1]);
  if (stage >= 3) pool.push(...theme.pool[2]);
  const count = 5 + depth + s.floor - 1 + teamStats(s).extraEnemies;
  if (s.floor === 1 && s.roomIndex === 0 && type === 'combat') {   // Übungsraum, auf jeder Stufe mit stehenden Gegnern
    for (let i = 0, n = count + more(s, count); i < n; i++) {
      const far = spots.filter(q => Math.hypot(q.x - SPAWN.x, q.y - SPAWN.y) >= PRACTICE.apart && room.enemies.every(e => e.x !== q.x || e.y !== q.y));
      const loose = far.filter(q => room.enemies.every(e => Math.hypot(e.x - q.x, e.y - q.y) >= PRACTICE.gap));
      const p = loose.length ? pick(s, loose) : far.length ? pick(s, far) : null;
      if (p) room.enemies.push({ kind: PRACTICE.kind, x: p.x, y: p.y, extra: { still: true, cd: randInt(s, 60, PRACTICE.every[1]), summoned: i >= count } });
    }
    room.guaranteed = ['artifact', 'key'];                 // so sieht man die Mechanik sofort
    return room;
  }
  for (let i = 0; i < count && spots.length; i++) {
    const p = takeSpot(s, spots);
    room.enemies.push({ kind: pick(s, pool), x: p.x, y: p.y });
  }
  // Der zweite Kampfraum zeigt garantiert eine Truhe
  if (type === 'brawl') room.guaranteed = ['upgrade'];
  else if (type === 'pillow' || rand(s) < 0.5) room.guaranteed = ['artifact'];
  if (type !== 'pillow' && type !== 'brawl' && ((first === 1 && type === 'combat') || type === 'ice' || rand(s) < 0.4) && spots.length) {
    const p = takeSpot(s, spots);
    room.props.push({ kind: 'chest', x: p.x, y: p.y, open: false });
  }
  for (let i = more(s, count); i > 0 && spots.length; i--) {   // zuletzt, damit der Raum selbst auf jeder Stufe gleich ist
    const p = takeSpot(s, spots);
    room.enemies.push({ kind: pick(s, pool), x: p.x, y: p.y, extra: { summoned: true } });
  }
  return room;
}
