// Spiellogik – komplett unabhängig von Darstellung und Eingabegeräten.
//   createGame({seed, players})  -> state (reines JSON, serialisierbar)
//   step(state, inputs)          -> ein fester Tick (1/60 s); inputs[i] gehört zu players[i]
// state.events enthält die Ereignisse des letzten Ticks (für Partikel, Ton, Meldungen).
import { TILE, COLS, ROWS, W, H, T, WEAPONS, SOUL, ARTIFACTS, UPGRADES, ENEMIES, MELEE, PRACTICE, COUCH, CHARACTERS, MAZE, SWARM, WAVES, TREASURE, DANCE, BELT, isRun, themeFor, FLOORS, PAIRS, stageOf, rise, toughness, GEAR, MAGNET, COMBO, COUNTDOWN, FOE_APART, SPECIALS, coinOf, PIGGY, LOOT_LIFE, HEARTS, GOLD_HEART, BLUE_HEART, BURN, PUDDLE, AUTO_TAKE, REVIVE_SAFE, diffOf, NEST, BOSS_CROWD } from './data.js';
import { findGear, gearSpot, startGear, standBy, tickGear } from './gear.js';
import { playerStats, sellValue, priceFor, teamStats, maxedUpgrade, openUpgrades, canTake } from './stats.js';
import { rand, randInt, pick } from './rng.js';
import { danceCell, cellCenter, safeAt, wallNormal, wallSpan, wallLines } from './dance.js';
import { generateRoom, SPAWN, distField, tileIndex, tileCenter, doorPos, runPool, planFloor, roomNumber, beltDir } from './level.js';

const CHEST_SWARM_WAIT = 80;                             // Ticks, bis die Knallmotten aus der Truhe losfliegen
export const DASH_TICKS = 9, DASH_CD = 55;               // Sprint: Dauer und Ladezeit in Ticks
const PLAYER_SPEED = 1.7, DASH_SPEED = 5, INVULN = 60;
const INTERACT_RANGE = 22;
const WEAPON_RANGE = 11;      // freie Waffen am Boden: nur, wer darauf steht – sonst tauscht man sie aus Versehen
const WEAPON_DROP = 20;       // so weit hinter dem Spieler landet die alte Waffe (außerhalb von WEAPON_RANGE)

export { playerStats, sellValue, priceFor };

// chars: Figur je Spieler (Schlüssel aus CHARACTERS). floor: Start-Ebene (zum Testen der Themen).
// diff: Schwierigkeit (Platz in DIFFS). alt: welches der beiden Themen einer Stufe zuerst kommt (je Stufe ein Bit, siehe themeFor).
// couch: Ultra Couch Mode, siehe COUCH.
export function createGame({ seed = 1, players = 1, chars = null, floor = 1, alt = 0, diff = 0, couch = false, countdown = false } = {}) {
  chars = chars || new Array(players).fill('polster');
  const s = {
    tick: 0, seed, rng: seed | 0, nextId: 1,
    floor: Math.max(1, floor | 0), alt: alt & ((1 << PAIRS) - 1), roomIndex: 0, diff, couch: !!couch, countdown: !!countdown, status: 'playing', overTick: 0,
    room: null, players: [], enemies: [], bullets: [], pickups: [], props: [], hazards: [], events: [],
    stats: {
      kills: 0, rooms: 0, bosses: 0, ticks: 0,
      // je Spieler: Siege, Schaden, Schüsse, kassierte Treffer, ausgeknockt, Münzen, aufgehobene Verschlechterungen
      players: chars.map(() => ({ kills: 0, dmg: 0, shots: 0, hits: 0, downs: 0, coins: 0, arts: 0 })),
    },
  };
  s.plan = planFloor(s.seed, s.floor, diffOf(s).rooms);
  chars.forEach((c, i) => s.players.push(newPlayer(i, c)));
  enterRoom(s);
  return s;
}

// artifacts: gehören dem ganzen Team. Jeder Spieler führt dieselbe Liste, so genügt playerStats(p) für alle Werte.
export function newPlayer(i, c) {
  const char = CHARACTERS[c] ? c : 'polster', def = CHARACTERS[char];
  return {
    id: i, char, x: 0, y: 0, vx: 0, vy: 0, r: 6, hp: def.hp, alive: true, gone: false, aim: -Math.PI / 2, moving: false,
    weapon: def.weapon, cooldown: 0, burstLeft: 0, burstT: 0, dashT: 0, dashCd: 0, dashDx: 0, dashDy: 0, invuln: 0,
    coins: def.coins || 0, keys: def.keys || 0, artifacts: [], upgrades: [], shield: 0, blue: 0, totem: 0, kills: 0, combo: [], rush: 0, leechN: 0, ramHit: [], soulT: 0, prevDash: false, prevInteract: false, standI: -1, standT: 0, kept: null, boost: 0,
  };
}

// Ein Spieler hat das Spiel verlassen (Netz): Er zählt nicht mehr mit und steht auch im nächsten Raum nicht wieder auf.
export function removePlayer(s, pid) {
  const p = s.players[pid];
  if (!p || p.gone) return;
  p.gone = true;
  p.backHp = p.alive ? p.hp : 1;                          // falls er gleich wieder einsteigt (rejoinPlayer)
  if (p.alive) { p.alive = false; p.hp = 0; s.events.push({ t: 'pdie', pid: p.id, x: p.x, y: p.y }); }
  if (s.status === 'playing' && !s.players.some(q => q.alive)) endRun(s, 'gameover');
}

// Wer kurz rausgeflogen ist und wieder einsteigt, bekommt seine alte Figur mit allem zurück: Waffe, Verbesserungen, Münzen,
// Schlüssel, Kills und die Herzen, die er beim Gehen hatte. Die Verschlechterungen sind die aktuellen des Teams.
// now: in der Bereit-Runde gleich neben den anderen, sonst ab dem nächsten Raum (wie ein Neuer).
export function rejoinPlayer(s, pid, now = false) {
  const p = s.players[pid], mate = s.players.find(q => q !== p && !q.gone);
  if (!p || !p.gone) return null;
  p.gone = false;
  if (mate) p.artifacts = [...mate.artifacts];
  if (now && mate) {
    const x = mate.x + 18;
    p.y = mate.y; p.x = solid(tileAt(s, x + p.r, p.y), false) ? mate.x : x;
    p.alive = true; p.hp = Math.max(1, p.backHp || 1); p.invuln = INVULN; p.backHp = 0;
  } else { p.alive = false; p.hp = 0; p.joining = true; }
  return p;
}

// Platz für jemanden, der mitten im Lauf dazukommt: zuerst einer, den ein anderer verlassen hat. -1: alles besetzt.
export function freeSlot(s, max = 4) {
  if (s.status !== 'playing') return -1;
  const i = s.players.findIndex(p => p.gone);
  return i >= 0 ? i : s.players.length < max ? s.players.length : -1;
}

// Jede Figur gibt es nur einmal: diese, oder die nächste in Blätterrichtung, die nicht in taken steht.
export function freeChar(char, taken, dir = 1) {
  const ids = Object.keys(CHARACTERS), n = ids.length;
  let i = Math.max(0, ids.indexOf(char));
  for (let k = 0; k < n && taken.includes(ids[i]); k++) i = (i + dir + n) % n;
  return ids[i];
}
// Wünsche der Reihe nach erfüllen: Bei gleicher Wahl behält sie, wer weiter vorn steht.
export const uniqueChars = wishes => wishes.reduce((out, c) => [...out, freeChar(c, out)], []);

// Setzt einen neuen Spieler auf diesen Platz. Er schaut zu (joining) und steht im nächsten Raum mit vollen Herzen da.
// Als Starthilfe bekommt er so viele zufällige Verbesserungen, wie das Team im Schnitt hat, und ein paar Münzen.
// now: noch vor dem Start (Bereit-Runde), dann steht er sofort neben den anderen.
export function addPlayer(s, char, pid, now = false) {
  const team = s.players.filter((p, i) => i !== pid && !p.gone && !p.joining), p = newPlayer(pid, char);
  p.artifacts = [...s.players[0].artifacts];               // gehören dem ganzen Team, also auch ihm
  s.players[pid] = p;
  s.stats.players[pid] = { kills: 0, dmg: 0, shots: 0, hits: 0, downs: 0, coins: 0, arts: 0 };
  if (now && team.length) {
    const last = team.reduce((a, q) => (q.x > a.x ? q : a)), x = last.x + 18;   // rechts neben den äußersten
    p.y = last.y; p.x = solid(tileAt(s, x + p.r, p.y), false) ? last.x : x;
    p.hp = playerStats(p).maxHp; p.shield = playerStats(p).shield; p.invuln = INVULN;
    lendWeapon(s, p);                                      // Bereit-Runde vor einem Raum mit geliehenen Waffen
  } else {
    const rest = Object.keys(UPGRADES);
    for (let n = team.length ? Math.round(team.reduce((a, q) => a + q.upgrades.length, 0) / team.length) : 0; n > 0 && rest.length; n--)
      p.upgrades.push(rest.splice(randInt(s, 0, rest.length - 1), 1)[0]);
    p.coins += 10 + 5 * s.floor;
    p.alive = false; p.hp = 0; p.joining = true;
  }
  return p;
}

// Ende des Laufs: 'gameover' oder 'won'. Das Ereignis trägt die Statistik auch zu den Mitspielern.
export function endRun(s, status) {
  s.status = status; s.overTick = s.tick; s.stats.ticks = s.tick;
  for (const q of s.stats.players) q.dmg = Math.round(q.dmg);
  s.events.push({ t: status, stats: s.stats });
}

// Nächstes Objekt, mit dem der Spieler interagieren kann (auch vom Renderer für Tooltips genutzt)
export function findInteractable(s, p) {
  let best = null, bd = INTERACT_RANGE;
  for (const pk of s.pickups) {
    if (pk.dead) continue;                                 // hat in diesem Tick schon ein anderer genommen
    const auto = !pk.price && AUTO_TAKE.includes(pk.kind);
    if (auto) continue;
    const d = Math.hypot(pk.x - p.x, pk.y - p.y);
    if (pk.kind === 'weapon' && !pk.price && d >= WEAPON_RANGE) continue;
    if (d < bd) { bd = d; best = { type: 'pickup', ref: pk }; }
  }
  for (const pr of s.props) {
    if (pr.kind === 'chest' && pr.open) continue;
    const d = Math.hypot(pr.x - p.x, pr.y - p.y) - 4;
    if (d < bd) { bd = d; best = { type: 'prop', ref: pr }; }
  }
  if (best) return best;                                 // Beute und Truhen gehen vor
  const g = findGear(s.room, p.x, p.y, true);
  return g && { type: 'gear', ref: g };
}

// ---------------------------------------------------------------- Räume

// Kissenschlacht: alle dieselbe Waffe. Handgemenge: jeder eine zufällige Nahkampfwaffe, möglichst keine doppelt.
// Die eigene Waffe wartet in p.kept, bis der nächste Raum beginnt.
function lendWeapon(s, p) {
  let lend = s.room.weapon;
  if (s.room.type === 'brawl') {
    const free = MELEE.filter(id => !s.players.some(q => q !== p && q.kept && q.weapon === id));
    lend = pick(s, free.length ? free : MELEE);
  }
  if (lend) { p.kept = p.weapon; p.weapon = lend; }
}

function enterRoom(s) {
  for (const p of s.players) if (p.kept) { p.weapon = p.kept; p.kept = null; }   // nach Kissenschlacht und Handgemenge: eigene Waffe zurück
  for (const p of s.players) p.coins = Math.max(0, p.coins - playerStats(p).doorToll);   // Türzoll
  const g = generateRoom(s);
  const run = isRun(g.type), at = g.spawn || SPAWN;
  s.room = { type: g.type, theme: g.theme, tiles: g.tiles, furni: g.furni, gear: {}, cleared: g.type === 'shop' || g.type === 'treasure' || run, guaranteed: g.guaranteed,
    nr: roomNumber(s.plan, s.roomIndex), next: s.plan[s.roomIndex + 1] || (s.floor >= FLOORS ? 'win' : planFloor(s.seed, s.floor + 1, diffOf(s).rooms)[0]), left: g.left || 0 };
  if (g.type === 'swarm') s.room.spawnT = 60;
  if (g.type === 'waves') Object.assign(s.room, { waves: g.waves, wave: 0, from: '', spawnT: WAVES.pause });
  if (g.type === 'belt') Object.assign(s.room, { belt: randInt(s, 0, 3), beltT: BELT.every });
  if (g.dance) s.room.dance = g.dance;
  if (g.weapon) s.room.weapon = g.weapon;
  for (const p of s.players) lendWeapon(s, p);
  if (run) Object.assign(s.room, { spawnT: MAZE.spawnEvery, heartT: MAZE.heartEvery, hearts: 0, spawned: 0 });
  s.enemies = []; s.bullets = []; s.pickups = []; s.props = []; s.hazards = [];
  for (const q of g.enemies) {
    const e = spawnEnemy(s, q.kind, q.x, q.y, q.extra);
    if (e.dup) (s.room.doubles ||= {})[e.id & 0xFFFF] = e.dup;   // Aussehen für Renderer und Mitspieler
  }
  for (const p of g.props) s.props.push({ id: s.nextId++, ...p });
  for (const p of g.pickups) s.pickups.push({ id: s.nextId++, vx: 0, vy: 0, ...p });
  if (s.room.cleared) openDoor(s);
  const n = s.players.length;
  s.players.forEach((p, i) => {
    const off = (i - (n - 1) / 2) * (g.gap || 18);            // nebeneinander, bei Start am linken Rand untereinander
    p.x = at.x + (run ? 0 : off); p.y = at.y + (run ? off : 0);
    if (!p.alive && !p.gone) { p.alive = true; p.hp = p.joining ? (p.backHp || playerStats(p).maxHp) : 1; p.joining = false; p.backHp = 0; }   // Koop: Gefallene kommen im nächsten Raum zurück, Neue steigen ein
    if (run) Object.assign(p, freeSpot(s, p, s.players.slice(0, i)));
    p.invuln = INVULN; p.dashT = 0; p.cooldown = 0; p.burstLeft = 0; p.vx = 0; p.vy = 0;
    p.shield = playerStats(p).shield; p.ramHit = [];          // Kissenpanzer lädt je Raum neu
  });
  s.events.push({ t: 'room', type: g.type, theme: g.theme, floor: s.floor, index: s.roomIndex, nr: s.room.nr, weapon: s.room.weapon });
  if (g.type === 'shop') {                                   // im Laden: Verschlechterungen gleich verkaufen, niemand muss zum Trödler laufen (nach dem Raum-Ereignis, das die Meldungen leert)
    const owner = s.players.find(p => p.artifacts.length), pr = s.props.find(q => q.kind === 'merchant');
    if (owner && pr) sellAll(s, owner, pr, true);
  }
  const special = SPECIALS.includes(g.type), from = special ? COUNTDOWN.special : COUNTDOWN.from;
  if (s.countdown && (!s.room.cleared || special)) { s.room.count = COUNTDOWN.step * from; s.events.push({ t: 'count', n: from }); }   // 2, 1, los (Spezialräume ab 4)
}

// Der Trödler kauft alle Verschlechterungen des Teams. auto: gleich beim Betreten des Ladens (dann merkt sich der Raum, was verkauft
// wurde, für den Hinweis am Trödler). Wer lebt, bekommt den vollen Betrag.
function sellAll(s, p, pr, auto) {
  const sum = sellValue(s), team = s.players.filter(q => !q.gone && q.alive), arts = [...p.artifacts];
  s.events.push({ t: 'sell', pid: p.id, count: arts.length, coins: sum, team: team.length, x: pr.x, y: pr.y, auto });
  for (const q of team) q.coins += sum;
  const sold = s.room.sold ||= { arts: [], coins: 0 };
  sold.arts.push(...arts); sold.coins += sum;
  // Preis-Verschlechterungen (Wucherzins) wirken in diesem Laden weiter, sonst wäre Verkaufen ein Ausweg ohne Nachteil:
  // Ihr Aufschlag wandert fest in die Preise der Ware, die noch daliegt.
  const markup = arts.reduce((m, a) => m * (ARTIFACTS[a].mods.priceMul || 1), 1);
  if (markup !== 1) for (const pk of s.pickups) if (pk.price) pk.price = Math.round(pk.price * markup);
  for (const q of s.players) {                         // das Herz vom Glasherz kommt gefüllt zurück
    const before = playerStats(q).maxHp;
    q.artifacts = [];
    if (q.alive) q.hp += playerStats(q).maxHp - before;
  }
}

// Nächster Platz, an dem die Figur nicht in der Wand oder in der Lava steckt und niemandem auf den Füßen steht.
// Die Startinsel kann für vier Spieler untereinander zu klein sein.
function freeSpot(s, p, others = [], fly = 'walk') {
  let best = null, bd = Infinity;
  for (let dy = -48; dy <= 48; dy += 3) for (let dx = -48; dx <= 48; dx += 3) {
    const x = p.x + dx, y = p.y + dy, d = Math.hypot(dx, dy);
    if (d < bd && !collides(s, x, y, p.r, fly) && others.every(o => Math.hypot(o.x - x, o.y - y) >= 12)) { bd = d; best = { x, y }; }
  }
  return best || { x: p.x, y: p.y };
}

function openDoor(s) {
  s.room.tiles = s.room.tiles.map(t => (t === T.DOOR ? T.DOOR_OPEN : t));
}

export function spawnEnemy(s, kind, x, y, extra) {
  const def = ENEMIES[kind], rim = TILE + def.r + 0.5;
  x = Math.max(rim, Math.min(W - rim, x)); y = Math.max(rim, Math.min(H - rim, y));   // wer am Rand schlüpft, darf nicht in der Wand feststecken
  // nie im Möbel oder in der Wand: Dort käme er nicht heraus und kein Geschoss an ihn heran, die Tür bliebe für immer zu
  const fly = def.flying ? true : 'walk';
  if (collides(s, x, y, def.r, fly)) ({ x, y } = freeSpot(s, { x, y, r: def.r }, [], fly));
  const hp = Math.round(def.hp * toughness(s.floor) * (def.boss ? diffOf(s).boss * bossCrowd(s) : 1));
  const e = {
    id: s.nextId++, kind, x, y, hx: x, hy: y, wx: x, wy: y, roam: 0, back: false, r: def.r, hp, maxHp: hp, spawnT: 50, flash: 0,
    cd: randInt(s, 40, 100), cd2: 70, cd3: 240, mode: 'idle', t: 0, dx: 0, dy: 0,
    phase: rand(s) * 6.28, strafe: rand(s) < 0.5 ? 1 : -1, stuck: 0, detour: 0, next: 'spiral', ang: 0, n: 0, summoned: false, dead: false, ...extra,
  };
  s.enemies.push(e);
  return e;
}

// ---------------------------------------------------------------- Kollision

// flying: true = fliegt, false = Spieler und Geschosse, 'walk' = Bodengegner (meiden Lava)
function solid(tile, flying) {
  if (tile === T.WALL || tile === T.DOOR) return true;
  if (tile === T.LAVA) return flying === 'walk';
  if (tile === T.ROCK || tile === T.CRATE) return flying !== true;
  return false;
}
function tileAt(s, x, y) {
  const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return T.WALL;
  return s.room.tiles[r * COLS + c];
}
function collides(s, x, y, rad, flying) {
  const c0 = Math.floor((x - rad) / TILE), c1 = Math.floor((x + rad) / TILE);
  const r0 = Math.floor((y - rad) / TILE), r1 = Math.floor((y + rad) / TILE);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
    if (!solid(s.room.tiles[r * COLS + c], flying)) continue;
    const nx = Math.max(c * TILE, Math.min(x, (c + 1) * TILE));
    const ny = Math.max(r * TILE, Math.min(y, (r + 1) * TILE));
    if ((x - nx) ** 2 + (y - ny) ** 2 < rad * rad) return true;
  }
  return false;
}
function moveCircle(s, e, dx, dy, flying) {
  if (!flying && !e.char) flying = 'walk';
  let hit = false;
  if (!collides(s, e.x + dx, e.y, e.r, flying)) e.x += dx; else hit = true;
  if (!collides(s, e.x, e.y + dy, e.r, flying)) e.y += dy; else hit = true;
  return hit;
}

// ---------------------------------------------------------------- Spieler

function cleanInput(i, p) {
  i = i || {};
  let mx = +i.mx || 0, my = +i.my || 0;
  const l = Math.hypot(mx, my);
  if (l > 1) { mx /= l; my /= l; }
  return { mx, my, aim: Number.isFinite(i.aim) ? i.aim : p.aim, fire: !!i.fire, dash: !!i.dash, interact: !!i.interact };
}

// Bewegung und Sprint eines Spielers für einen Tick. Eigene Funktion, weil Mitspieler im Netz damit ihre
// eigene Figur vorhersagen: gleiche Rechnung wie beim Host, nur früher.
export function movePlayer(s, p, raw) {
  const inp = cleanInput(raw, p), st = playerStats(p);
  if (p.dashCd > 0) p.dashCd--;
  p.aim = inp.aim;
  if (p.dashT > 0) {
    p.dashT--;
    const v = DASH_SPEED * st.dashLen / 2;               // weiter heißt schneller, nicht länger unverwundbar; zwei halbe Schritte, damit er dicht an Wände kommt
    for (let k = 0; k < 2; k++) moveCircle(s, p, p.dashDx * v, p.dashDy * v, false);
  } else {
    if (inp.dash && !p.prevDash && p.dashCd <= 0 && !st.noDash) {
      const l = Math.hypot(inp.mx, inp.my);
      p.dashDx = l > 0.2 ? inp.mx / l : Math.cos(p.aim);
      p.dashDy = l > 0.2 ? inp.my / l : Math.sin(p.aim);
      p.dashT = DASH_TICKS; p.dashCd = Math.round(DASH_CD * st.dashCd);
      s.events.push({ t: 'dash', x: p.x, y: p.y, pid: p.id });
    }
    // Rutschsocken und Rutschpartie: die Geschwindigkeit folgt der Eingabe nur träge
    const k = st.slippery ? 0.045 : s.room.type === 'ice' ? 0.06 : 1;
    const v = PLAYER_SPEED * st.speed * (p.rush > 0 ? COMBO.speed : 1);   // rush: Kombo
    p.vx += (inp.mx * v - p.vx) * k;
    p.vy += (inp.my * v - p.vy) * k;
    moveCircle(s, p, p.vx, p.vy, false);
    if (s.room.type === 'belt') { const b = beltDir(s.room, p.x, p.y); moveCircle(s, p, b.x * BELT.push, b.y * BELT.push, false); }
    const mg = s.enemies.find(e => e.kind === 'magnet' && e.mode === 'wind' && !e.dead && e.spawnT <= 0);
    if (mg) {                                              // Magnet-Magnus zieht heran; im Sprint zieht nichts
      const d = Math.hypot(mg.x - p.x, mg.y - p.y) || 1, f = (mg.hp < mg.maxHp / 2 ? MAGNET.rage : MAGNET.pull) * (s.couch ? 0.5 : 1);
      if (d > mg.r + p.r + 2) moveCircle(s, p, (mg.x - p.x) / d * f, (mg.y - p.y) / d * f, false);
    }
  }
  p.moving = Math.hypot(inp.mx, inp.my) > 0.1;
  p.prevDash = inp.dash;
  return inp;
}

function updatePlayer(s, p, raw) {
  if (!p.alive) return false;
  const st = playerStats(p);
  if (p.invuln > 0) p.invuln--;
  if (p.cooldown > 0) p.cooldown--;
  if (p.boost > 0) p.boost--;
  if (p.rush > 0) p.rush--;
  if (p.soulT > 0) p.soulT--;
  if (st.coinDrain && s.tick % st.coinDrain === 0 && p.coins > 0) {
    p.coins--;
    s.events.push({ t: 'drain', pid: p.id, x: p.x, y: p.y });
  }
  const inp = movePlayer(s, p, raw);
  if (p.dashT <= 0 && tileAt(s, p.x, p.y) === T.LAVA) { hurtPlayer(s, p, 1); if (!p.alive) return false; }
  if (st.ram) {                                          // Rempler: Sprint trifft jeden Gegner einmal
    if (p.dashT <= 0) p.ramHit = [];
    else for (const e of s.enemies) {
      if (e.dead || e.spawnT > 0 || p.ramHit.includes(e.id) || Math.hypot(e.x - p.x, e.y - p.y) > e.r + p.r + 3) continue;
      p.ramHit.push(e.id);
      s.events.push({ t: 'hit', x: e.x, y: e.y });
      pushEnemy(e, p.dashDx, p.dashDy, Math.min(9, 1.5 + 0.3 * st.ram));   // jeder weitere Rempler (je 5) stößt halb so viel weiter
      damageEnemy(s, e, st.ram * st.damage, p.id);
    }
  }

  const w = WEAPONS[p.weapon];
  if (inp.fire && p.cooldown <= 0 && p.dashT <= 0) {
    shoot(s, p, w);
    s.stats.players[p.id].shots++;
    p.cooldown = Math.round(w.rate / st.fireRate / (p.boost > 0 ? 2 : 1));   // boost: Werkbank
    p.burstLeft = (w.burst || 1) - 1; p.burstT = 4;      // Salve: die restlichen Schüsse folgen von selbst
  } else if (p.burstLeft > 0 && --p.burstT <= 0) {
    shoot(s, p, w);
    p.burstLeft--; p.burstT = 4;
  }

  if (inp.interact && !p.prevInteract) {
    const it = findInteractable(s, p);
    if (it) interact(s, p, it);
  }
  p.prevInteract = inp.interact;
  const by = !s.room.count && standBy(s.room, p, p.hp >= st.maxHp);   // eine Sekunde daneben gestanden
  if (by) useGear(s, p, by);

  return atDoor(s, p);
}

// Steht der Spieler an der offenen Tür? Weiter geht es erst, wenn alle lebenden Spieler dort stehen.
// Es zählt nicht nur die Tür selbst, sondern ein Feld davor: bis DOOR_ZONE.depth von der Wand weg und
// DOOR_ZONE.side über jede Seite der Tür hinaus. So müssen sich zu viert nicht alle in die Öffnung drängen.
export const DOOR_ZONE = { depth: TILE * 2.5, side: TILE };
export function atDoor(s, p) {
  if (!p.alive || !s.room.cleared) return false;
  if (p.y < TILE * 0.8 || p.x > W - TILE * 0.8) return true;   // in der Öffnung selbst (die Wand lässt sonst niemanden so weit)
  const d = doorPos(s.room.tiles);
  return d.side
    ? p.x > W - DOOR_ZONE.depth && Math.abs(p.y - d.y) < doorHalf(s.room.tiles, true) + DOOR_ZONE.side
    : p.y < DOOR_ZONE.depth && Math.abs(p.x - d.x) < doorHalf(s.room.tiles, false) + DOOR_ZONE.side;
}
// halbe Breite der Türöffnung (zwei Kacheln oben, zwei oder drei rechts im Labyrinth und auf der Lava)
function doorHalf(tiles, side) {
  let n = 0;
  for (const t of tiles) if (t === T.DOOR || t === T.DOOR_OPEN) n++;
  return (n || 2) * TILE / 2;
}

// Baut die Geschosse eines Schusses. Die Streuung kommt aus dem kleinen Zufallswert seed und nicht aus dem
// Zufall des Spiels: So genügt im Netz eine kurze Nachricht (Ort, Winkel, seed), und Host und Mitspieler
// bauen daraus dieselben Geschosse. Geschoss-Nummern sind 16 Bit breit.
export function spawnShot(s, p, weaponId, x, y, aim, seed, first) {
  const w = WEAPONS[weaponId], st = playerStats(p), r = { rng: seed | 0 };
  const n = shotCount(w, st);
  const life = Math.max(4, Math.round((w.life || w.range / w.speed) * (w.orbit ? 1 : st.range)));
  for (let i = 0; i < n; i++) {
    let a = aim;
    if (w.ring || w.orbit) a += (i / n) * 6.2832;
    else {
      a += (rand(r) - 0.5) * (w.spread + st.spread);
      if (w.angles) a += w.angles[i % w.angles.length];
      if (w.fan && i < w.count) a += (i - (w.count - 1) / 2) * w.fan;   // gleichmäßiger Fächer
      const k = i - w.count;                             // zusätzliche Geschosse (Zweitlauf) fliegen schräg daneben
      if (k >= 0) a += (k % 2 ? -0.16 : 0.16) * (Math.floor(k / 2) + 1);
    }
    const sp = w.jitter ? w.speed * (1 - rand(r) * w.jitter) : w.speed;
    const side = w.parallel ? (i - (w.count - 1) / 2) * w.parallel : 0;
    const dir = w.ring || w.angles || w.orbit ? a : aim, off = w.orbit ? w.orbit * st.range : w.part ? 2 : 8;
    s.bullets.push({
      id: (first + i) & 0xFFFF, owner: 'p', pid: p.id, weapon: weaponId,
      x: x + Math.cos(dir) * off - Math.sin(dir) * side, y: y + Math.sin(dir) * off + Math.cos(dir) * side,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
      r: w.size, dmg: w.dmg * st.damage, life: w.boom ? life * 2 : life, age: 0, half: w.boom ? life : 0,
      bounce: w.bounce || 0, explode: (w.explode || 0) * (w.drag ? st.range : 1), pierce: (w.pierce || 0) + st.pierce, hit: [],   // liegen bleibende Minen: Reichweite vergrößert den Knall
      wave: w.wave || 0, homing: w.homing || 0, boom: !!w.boom, back: false, dead: false,
      accel: w.accel || 0, drag: w.drag || 0, grow: w.grow || 0, orbit: w.orbit ? w.orbit * st.range : 0, ang: a,
      slow: w.slow || 0, burn: w.burn || 0, chain: w.chain || 0, knock: w.knock || 0, split: w.split || '', soul: !!w.soul, puddle: !!w.puddle,
    });
  }
}
// Splitter (part) bekommen je zusätzlichem Geschoss zwei Stück mehr: Das Ei zerplatzt dann in acht statt sechs.
const shotCount = (w, st) => w.count + (w.part ? 2 : 1) * st.extraShots;

function shoot(s, p, w) {
  fireShot(s, p, p.weapon, p.x, p.y, p.aim, shotCount(w, playerStats(p)));
}
function fireShot(s, p, weapon, x, y, aim, n) {
  const seed = randInt(s, 0, 65535), first = s.nextId & 0xFFFF;
  s.nextId += n;
  spawnShot(s, p, weapon, x, y, aim, seed, first);
  s.events.push({ t: 'shot', pid: p.id, x, y, weapon, aim, seed, first });
}

function interact(s, p, it) {
  const msg = code => s.events.push({ t: 'msg', pid: p.id, code, x: p.x, y: p.y });
  if (it.type === 'gear') return useGear(s, p, it.ref);
  if (it.type === 'prop') {
    const pr = it.ref;
    if (pr.kind === 'chest') {
      if (p.keys <= 0) return msg('nokey');
      p.keys--; pr.open = true;
      openChest(s, pr, luckOf(s, p.id));
    } else if (pr.kind === 'merchant') {
      if (!p.artifacts.length) return msg('noart');
      sellAll(s, p, pr, false);
    }
    return;
  }
  const pk = it.ref;
  const st = playerStats(p);
  if (HEARTS[pk.kind] && p.hp >= st.maxHp) return msg('hpfull');
  if (pk.kind === 'upgrade' && maxedUpgrade(p, pk.ref)) return msg('maxed');
  const price = priceFor(p, pk);
  if (price) {
    if (p.coins < price) return msg('poor');
    p.coins -= price;
  }
  if (pk.kind === 'artifact') {
    s.stats.players[p.id].arts++;
    for (const q of s.players) {                         // der Nachteil trifft alle
      q.artifacts.push(pk.ref);
      q.hp = Math.min(q.hp, playerStats(q).maxHp);
    }
  } else if (pk.kind === 'weapon') {
    // die alte Waffe fällt hinter den Spieler, damit der nächste Druck auf „Benutzen" nicht gleich zurücktauscht
    const clamp = (v, max) => Math.max(TILE * 1.5, Math.min(max - TILE * 1.5, v));
    // Wechselgeld und Bierflaschen sind danach für immer weg
    if (!WEAPONS[p.weapon].own) s.pickups.push({ id: s.nextId++, kind: 'weapon', ref: p.weapon, x: clamp(p.x - Math.cos(p.aim) * WEAPON_DROP, W), y: clamp(p.y - Math.sin(p.aim) * WEAPON_DROP, H), vx: 0, vy: 0 });
    p.weapon = pk.ref; p.cooldown = 10;
  } else if (pk.kind === 'upgrade') {
    p.upgrades.push(pk.ref);
    if (UPGRADES[pk.ref].mods.maxHp) p.hp += UPGRADES[pk.ref].mods.maxHp;
    if (UPGRADES[pk.ref].mods.shield) p.shield += UPGRADES[pk.ref].mods.shield;
  } else if (HEARTS[pk.kind]) p.hp = Math.min(st.maxHp, p.hp + HEARTS[pk.kind]);
  else if (pk.kind === 'key') p.keys++;
  pk.dead = true;
  s.events.push({ t: 'pickup', pid: p.id, kind: pk.kind, ref: pk.ref, bought: !!pk.price, team: s.players.filter(q => !q.gone).length, x: pk.x, y: pk.y });
}

// ---------------------------------------------------------------- Möbel benutzen

const inReach = (s, g, range) => s.enemies.filter(e => !e.dead && e.spawnT <= 0 && Math.hypot(e.x - g.x, e.y - g.y) < range + e.r);
const gearDmg = (s, def) => def.dmg * toughness(s.floor);   // wächst wie das Leben der Gegner
const away = (g, e) => { const d = Math.hypot(e.x - g.x, e.y - g.y) || 1; return { x: (e.x - g.x) / d, y: (e.y - g.y) / d }; };

// Startet ein Möbel: sofortige Wirkung hier, alles Andauernde in runGear
function useGear(s, p, g) {
  const def = GEAR[g.kind], fx = def.like || g.kind;
  startGear(s.room, g.i);
  s.room.gear[g.i].pid = p.id;
  s.events.push({ t: 'use', pid: p.id, i: g.i, kind: g.kind, x: g.x, y: g.y });
  if (def.heal) { p.hp = Math.min(playerStats(p).maxHp, p.hp + def.heal); return; }
  if (def.boost) { p.boost = def.boost; return; }
  if (fx === 'tv') for (const e of s.enemies) e.slowT = Math.max(e.slowT || 0, def.time);
  else if (fx === 'fridge') for (const e of inReach(s, g, def.range)) { e.slowT = Math.max(e.slowT || 0, 360); damageEnemy(s, e, gearDmg(s, def), p.id); }
  else if (fx === 'boiler') for (const e of inReach(s, g, def.range)) { const d = away(g, e); pushEnemy(e, d.x, d.y, 9); damageEnemy(s, e, gearDmg(s, def), p.id); }
  else if (fx === 'sofa' || fx === 'loveseat') {
    const l = luckOf(s, p.id);
    for (let k = lucky(s, randInt(s, 3, 6), l); k > 0; k--) drop(s, 'coin', g.x, g.y + g.h / 2 + 5);
    if (rand(s) < 0.2 * l && !teamStats(s).noHearts) drop(s, 'heart', g.x, g.y + g.h / 2 + 5, {}, false, l);
  }
}

// Ein Tick eines Möbels, das gerade wirkt. Trifft nur Gegner, nie Mitspieler.
function runGear(s, i, st) {
  const g = gearSpot(s.room, i), def = GEAR[g.kind], fx = def.like || g.kind, age = def.time - st.t;
  const burn = e => { e.burnT = Math.max(e.burnT || 0, 80); e.burnPid = st.pid; damageEnemy(s, e, gearDmg(s, def), st.pid); };
  if (fx === 'stove') { if (age % 12 === 0) for (const e of inReach(s, g, def.range)) burn(e); }
  else if (fx === 'hearth') {                        // nach unten in den Raum
    if (age % 10 === 0) for (const e of s.enemies)
      if (!e.dead && e.spawnT <= 0 && Math.abs(e.x - g.x) < 24 + e.r && e.y > g.y && e.y < g.y + def.range) burn(e);
  } else if (fx === 'toilet') {
    for (const e of inReach(s, g, def.range * Math.min(1, age / 50))) {
      const d = away(g, e);
      pushEnemy(e, d.x, d.y, 0.16); e.slowT = Math.max(e.slowT || 0, 30);
      if (age % 40 === 0) damageEnemy(s, e, gearDmg(s, def), st.pid);
    }
  } else if (fx === 'shower') {
    for (const b of s.bullets) if (b.owner === 'e' && !b.dead && Math.hypot(b.x - g.x, b.y - g.y) < def.range) { b.dead = true; s.events.push({ t: 'bx', id: b.id }, { t: 'spark', x: b.x, y: b.y }); }
  } else if (fx === 'barrel' && st.t === 0) explode(s, g.x, g.y, def.range, gearDmg(s, def), 'p', st.pid);
}

// Truhe: Glück oder Pech
// Eine Truhe kostet einen Schlüssel, also lohnt sie sich immer: Münzen gibt es in jedem Fall, dazu den Hauptgewinn.
function openChest(s, pr, l = 1) {
  const coins = (a, b) => { for (let i = lucky(s, randInt(s, a, b), l); i > 0; i--) drop(s, 'coin', pr.x, pr.y); };
  // Glück macht die Falle seltener (Pech häufiger), die übrigen Gewinne teilen sich den Rest im alten Verhältnis
  const trap = Math.min(0.5, 0.12 / l), roll = rand(s) * 0.88 / (1 - trap);
  let result;
  if (roll < 0.4) {
    const ids = Object.keys(WEAPONS).filter(id => WEAPONS[id].price > 0);
    drop(s, 'weapon', pr.x, pr.y + 12, { ref: pick(s, ids) }, true); coins(6, 10); result = 'weapon';
  } else if (roll < 0.7) {
    dropUpgrade(s, pr.x, pr.y + 12, true); coins(6, 10); result = 'upgrade';
  } else if (roll < 0.88) {
    coins(18, 24); drop(s, 'heart', pr.x, pr.y + 12, {}, true, l); result = 'coins';
  } else {                                               // Falle – aber mit Beute
    for (let i = 0; i < 5; i++)                          // schlüpfen erst nach gut einer Sekunde: Zeit zum Weglaufen
      spawnEnemy(s, 'buzzer', pr.x + (rand(s) - 0.5) * 36, pr.y + (rand(s) - 0.5) * 36, { summoned: true, spawnT: CHEST_SWARM_WAIT });
    coins(12, 16); result = 'swarm';
  }
  s.events.push({ t: 'chest', x: pr.x, y: pr.y, result });
}

// from: was den Spieler trifft (Ort, bei Schüssen auch shot). Ohne from (Lava) hilft der Federkern nicht.
function hurtPlayer(s, p, dmg, from) {
  if (!p.alive || p.invuln > 0 || p.dashT > 0) return false;
  const st = playerStats(p);
  if (from) dmg *= diffOf(s).dmg;
  p.invuln = Math.round(INVULN * st.invuln);             // auch nach dem Abprallen: Berührung prüft jeden Tick neu
  if (from && st.hitChance < 1 && rand(s) >= st.hitChance) {
    s.events.push({ t: 'dodge', pid: p.id, x: p.x, y: p.y, a: Math.round(Math.atan2(from.y - p.y, from.x - p.x) * 100) / 100, shot: !!from.shot });
    return true;
  }
  if (p.shield > 0) {                                    // Kissenpanzer fängt den Treffer ab
    p.shield--;
    s.events.push({ t: 'shield', pid: p.id, x: p.x, y: p.y });
    return true;
  }
  if (p.blue > 0) {                                      // ein blaues Herz schluckt den ganzen Treffer, egal wie stark
    p.blue--;
    s.events.push({ t: 'blue', pid: p.id, x: p.x, y: p.y });
    return true;
  }
  p.hp -= dmg; s.stats.players[p.id].hits++;
  if (st.bang) explode(s, p.x, p.y, 36, st.bang * st.damage, 'p', p.id);   // Knallkissen
  s.events.push({ t: 'hurt', pid: p.id, x: p.x, y: p.y });
  if (p.hp <= 0 && p.totem) {                            // das Totem holt einmal zurück, an Ort und Stelle
    p.totem = 0; p.hp = st.maxHp; p.invuln = REVIVE_SAFE;
    s.events.push({ t: 'revive', pid: p.id, x: p.x, y: p.y });
  }
  if (p.hp <= 0) {
    p.hp = 0; p.alive = false; s.stats.players[p.id].downs++;
    s.events.push({ t: 'pdie', pid: p.id, x: p.x, y: p.y });
    if (!s.players.some(q => q.alive)) endRun(s, 'gameover');
  }
  return true;
}

function nearestPlayer(s, x, y) {
  let best = null, bd = Infinity;
  for (const p of s.players) {
    if (!p.alive) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

// ---------------------------------------------------------------- Beute

// Glück (Kleeblätter) des Spielers, der die Beute herausholt: Der vierblättrige gehört ihm allein, der dreiblättrige (Verschlechterung)
// trägt jeder. Ohne Verursacher zählt nur die Verschlechterung.
function luckOf(s, pid) {
  const p = s.players.find(q => q.id === pid);
  if (p) return playerStats(p).luck;
  let l = 1;
  for (const a of s.players[0]?.artifacts || []) l *= ARTIFACTS[a].mods.luck || 1;
  return l;
}
// n Stück Beute werden n * l, der Bruchteil wird ausgewürfelt (ohne Kleeblatt kein Würfel mehr als sonst)
function lucky(s, n, l) {
  const x = n * l, whole = Math.floor(x);
  return x > whole && rand(s) < x - whole ? whole + 1 : whole;
}
function drop(s, kind, x, y, extra, still, l = 1) {
  if (kind === 'heart') { const r = rand(s); kind = r < GOLD_HEART * l ? 'goldheart' : r < (GOLD_HEART + BLUE_HEART) * l ? 'blueheart' : 'heart'; }
  const a = rand(s) * 6.28, v = still ? 0 : 0.6 + rand(s) * 1.4;
  const pk = { id: s.nextId++, kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, ...extra };
  if (LOOT_LIFE[kind]) pk.life = LOOT_LIFE[kind].time;
  s.pickups.push(pk);
}

const dropUpgrade = (s, x, y, still) => drop(s, 'upgrade', x, y, { ref: pick(s, openUpgrades(s)) }, still);

function randomArtifact(s) {
  const held = new Set(s.players[0].artifacts);
  for (const pk of s.pickups) if (pk.kind === 'artifact') held.add(pk.ref);
  const all = Object.keys(ARTIFACTS);
  const free = all.filter(a => !held.has(a));
  return pick(s, free.length ? free : all);
}

// Steht fest: von Natur aus (Nest, Pfefferstreuer) oder als Übungsgegner im ersten Raum
const stands = e => ENEMIES[e.kind].fixed || e.still;

// Rückstoß: klingt in updateEnemies() über ein paar Ticks aus. Bosse stehen fest.
function pushEnemy(e, dx, dy, k) {
  if (ENEMIES[e.kind].boss || stands(e)) return;
  e.kx = (e.kx || 0) + dx * k; e.ky = (e.ky || 0) + dy * k;
}

// pid: Spieler, dem der Treffer gehört (für den Herzdieb)
function damageEnemy(s, e, dmg, pid) {
  if (e.dead) return;
  const own = s.stats.players[pid];
  if (own) own.dmg += Math.min(dmg, e.hp);
  e.hp -= dmg; e.flash = 6;
  if (e.hp > 0) return;
  if (own) own.kills++;
  killEnemy(s, e, false, pid);
  const p = s.players[pid];
  if (p) p.kills = (p.kills || 0) + 1;                     // für die Anzeige oben links (stats gibt es online erst am Ende)
  if (p) combo(s, p);
  if (!p || !p.alive) return;
  const st = playerStats(p);
  if (st.leech && ++p.leechN >= 15 / st.leech && p.hp < st.maxHp) {
    p.leechN = 0; healPlayer(s, p, 1);
  }
}

// Kombo: Die letzten Kills merkt sich die Figur als Ticks. Sind es genug in kurzer Zeit, läuft sie eine Weile schneller und leuchtet.
// Danach zählt es von vorn; eine neue Kombo während der alten verlängert sie wieder auf die volle Zeit.
export function combo(s, p) {
  p.combo = (p.combo || []).filter(t => s.tick - t < COMBO.window);
  p.combo.push(s.tick);
  if (p.combo.length < COMBO.kills) return;
  p.combo = []; p.rush = COMBO.time;
  s.events.push({ t: 'combo', pid: p.id, x: p.x, y: p.y });
}

// Herzen gibt es auch halb (Seelenschussbogen), deshalb überall auf das Höchstmaß begrenzen
function healPlayer(s, p, n) {
  const full = playerStats(p).maxHp, got = Math.min(n, full - p.hp);
  if (got <= 0) return;
  p.hp += got;
  s.events.push({ t: 'heal', pid: p.id, x: p.x, y: p.y, n: got });
}

// pid: wer ihn besiegt hat (für das Glück der Kleeblätter)
function killEnemy(s, e, noLoot, pid) {
  e.dead = true;
  s.stats.kills++;
  s.events.push({ t: 'die', kind: e.kind, x: e.x, y: e.y });
  const def = ENEMIES[e.kind], team = teamStats(s);
  if (e.kind === 'splitter')                     // Teigklops zerfällt in zwei Krümel
    for (const o of [-6, 6]) spawnEnemy(s, 'crumb', e.x + o, e.y, { spawnT: 12, summoned: e.summoned });
  if (e.kind === 'pile')                         // im Wäscheberg stecken zwei Socken
    for (const o of [-7, 7]) spawnEnemy(s, 'sock', e.x + o, e.y, { spawnT: 14, summoned: e.summoned });
  if (e.kind === 'bubble') {                     // Seifenblase platzt in sechs Spritzer
    const off = rand(s) * 6.28;
    for (let k = 0; k < 6; k++) enemyShot(s, e, off + k * 1.0472, 1.4);
  }
  if (e.kind === 'piggy' && !noLoot) dropUpgrade(s, e.x, e.y);
  if (team.revenge && !def.boss) {               // Verschlechterung "Zornige Brut"
    const off = rand(s) * 6.28;
    for (let k = 0; k < 4; k++) enemyShot(s, e, off + k * 1.5708, 1.5);
  }
  const g = s.room.guaranteed;
  const remaining = s.enemies.filter(x => !x.dead).length;
  if (g.length && remaining < g.length) {
    const kind = g.pop();
    if (kind === 'upgrade') dropUpgrade(s, e.x, e.y);
    else drop(s, kind, e.x, e.y, kind === 'artifact' ? { ref: randomArtifact(s) } : {});
  }
  if (noLoot || e.summoned) return;
  const l = luckOf(s, pid);
  for (let i = lucky(s, randInt(s, def.coins[0], def.coins[1]), l); i > 0; i--) drop(s, 'coin', e.x, e.y);
  if (def.boss) {
    s.stats.bosses++;
    dropUpgrade(s, e.x, e.y);
    drop(s, 'artifact', e.x, e.y, { ref: randomArtifact(s) });
    drop(s, 'heart', e.x, e.y); drop(s, 'heart', e.x, e.y);
    return;
  }
  const roll = rand(s), hp = 0.07 * l, key = hp + 0.03 * l, art = key + 0.04;   // Glück macht Herz, Schlüssel und Totem häufiger
  if (roll < hp) { if (!team.noHearts) drop(s, 'heart', e.x, e.y, {}, false, l); }
  else if (roll < key) drop(s, 'key', e.x, e.y);
  else if (roll < art) drop(s, 'artifact', e.x, e.y, { ref: randomArtifact(s) });
  else if (roll < art + 0.01 * l && s.players.some(p => !p.gone && !p.totem)) drop(s, 'totem', e.x, e.y);
}

// Explosion eines Geschosses. Seelenpfeile heilen dabei jeden Spieler im Umkreis, aber nur, wenn es auch einen Gegner
// trifft: Sonst könnte man sich im leeren Raum an der Wand gesund schießen.
function blast(s, b) {
  if (!b.soul) return explode(s, b.x, b.y, b.explode, b.dmg, b.owner, b.pid);
  const near = o => Math.hypot(o.x - b.x, o.y - b.y) < b.explode + o.r;
  const feeds = s.enemies.some(e => !e.dead && e.spawnT <= 0 && near(e));
  explode(s, b.x, b.y, b.explode, b.dmg, b.owner, b.pid, true);
  s.events.push({ t: 'bx', id: b.id });                  // die Kopie beim Mitspieler kennt die Berührungen mit Gegnern nicht
  if (feeds) for (const p of s.players) if (p.alive && !p.soulT && p.hp < playerStats(p).maxHp && near(p)) { p.soulT = SOUL.wait; healPlayer(s, p, SOUL.heal); }
}

function explode(s, x, y, rad, dmg, owner, pid, soul) {
  s.events.push(soul ? { t: 'explode', x, y, r: rad, soul } : { t: 'explode', x, y, r: rad });
  if (owner === 'p') {
    for (const e of s.enemies) if (!e.dead && e.spawnT <= 0 && Math.hypot(e.x - x, e.y - y) < rad + e.r) damageEnemy(s, e, dmg, pid);
  } else {
    for (const p of s.players) if (p.alive && Math.hypot(p.x - x, p.y - y) < rad + p.r) hurtPlayer(s, p, dmg, { x, y });
  }
}

// ---------------------------------------------------------------- Gegner

// Endgegner zu mehreren: mehr Leben je weiterem Spieler (wer das Spiel verlassen hat, zählt nicht)
export const bossCrowd = s => 1 + BOSS_CROWD.hp * Math.max(0, s.players.filter(p => !p.gone).length - 1);
// Nebenangriff: Wen der Boss gerade nicht verfolgt, den beschießt er regelmäßig mit einem kleinen Fächer.
// Der Takt hängt an der Uhr und der Gegner-Nummer, so braucht es kein neues Feld im Zustand.
function sideAttack(s, e, tg) {
  const others = s.players.filter(p => p.alive && p !== tg);
  if (!others.length) return;
  const every = e.hp < e.maxHp / 2 ? BOSS_CROWD.rage : BOSS_CROWD.every;
  if ((s.tick + e.id) % every >= (s.couch ? 2 : 1)) return;      // im Ultra Couch Mode handeln Gegner nur jeden zweiten Tick
  for (const q of others) {
    const a = Math.atan2(q.y - e.y, q.x - e.x);
    for (let k = 0; k < BOSS_CROWD.shots; k++) enemyShot(s, e, a + (k - (BOSS_CROWD.shots - 1) / 2) * BOSS_CROWD.spread, BOSS_CROWD.speed);
  }
}

function enemyShot(s, e, ang, speed) {
  speed *= teamStats(s).enemyBullet * (s.couch ? COUCH.shot : 1);
  const id = s.nextId++ & 0xFFFF;
  s.bullets.push(enemyBullet(id, e.x, e.y, ang, speed));
  s.events.push({ t: 'eb', id, x: e.x, y: e.y, a: ang, v: speed });
}
export function enemyBullet(id, x, y, ang, speed) {
  return {
    id, owner: 'e', x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    r: 3, dmg: 1, life: Math.round(470 / speed), age: 0, bounce: 0, explode: 0, dead: false,
  };
}

// Bodengegner laufen auf ihr Ziel zu. Kommen sie nicht voran (Möbel-Ecke),
// weichen sie eine Weile seitlich aus.
function chase(s, e, dx, dy, sp) {
  const ox = e.x, oy = e.y;
  if (e.detour > 0) {
    e.detour--;
    moveCircle(s, e, (-dy * e.strafe + dx * 0.2) * sp, (dx * e.strafe + dy * 0.2) * sp, false);
    if (Math.hypot(e.x - ox, e.y - oy) < sp * 0.3) { e.strafe = -e.strafe; }
    return;
  }
  moveCircle(s, e, dx * sp, dy * sp, false);
  if (Math.hypot(e.x - ox, e.y - oy) < sp * 0.3) {
    if (++e.stuck > 10) { e.stuck = 0; e.detour = randInt(s, 30, 60); if (rand(s) < 0.5) e.strafe = -e.strafe; }
  } else if (e.stuck > 0) e.stuck--;
}

// Freie Bahn für einen Kreis mit Radius r? Geprüft werden zwei parallele Linien.
function clearWay(s, x, y, x2, y2, r, flying) {
  const d = Math.hypot(x2 - x, y2 - y) || 1, ux = (x2 - x) / d, uy = (y2 - y) / d;
  for (let k = 0; k <= d; k += 5)
    for (const o of [-r, r]) if (solid(tileAt(s, x + ux * k - uy * o, y + uy * k + ux * o), flying)) return false;
  return true;
}

// Abstand jeder Kachel zum nächsten lebenden Spieler
const playerField = s => distField(s.room.tiles, s.players.filter(p => p.alive).map(p => tileIndex(p.x, p.y)));

// Mottenalarm: Schwärme bis zum Ablauf der Zeit, dann verschwinden alle und es gibt eine Belohnung
function updateSwarm(s) {
  const r = s.room;
  if (r.type !== 'swarm' || r.left <= 0) return;
  const n = s.players.filter(p => p.alive).length;
  if (--r.left <= 0) {
    for (const e of s.enemies) { e.dead = true; s.events.push({ t: 'die', kind: e.kind, x: e.x, y: e.y }); }
    for (let k = SWARM.coins + 2 * s.players.length; k > 0; k--) drop(s, 'coin', W / 2, 5 * TILE);
    drop(s, 'artifact', W / 2, 5 * TILE, { ref: randomArtifact(s) });
    return;
  }
  if (--r.spawnT > 0) return;
  r.spawnT = Math.round(Math.max(SWARM.everyMin, SWARM.every - (s.floor - 1) * 2 - (n - 1) * 6) / diffOf(s).enemies);
  if (r.left < 90 || s.enemies.length >= (SWARM.maxAlive + (n - 1) * 3) * diffOf(s).enemies) return;
  const pool = ['buzzer', ...themeFor(s.floor, s.alt).pool[0].filter(k => k !== 'splitter')];
  for (let k = 0; k < 8; k++) {                          // vom Rand, aber nicht direkt neben einem Spieler
    const side = randInt(s, 0, 3), a = rand(s);
    const x = side === 0 ? TILE * 2 : side === 1 ? W - TILE * 2 : TILE * 2 + a * (W - TILE * 4);
    const y = side === 2 ? TILE * 3 : side === 3 ? H - TILE * 2 : TILE * 3 + a * (H - TILE * 5);   // oben stehen Möbel an der Wand
    if (s.players.some(p => p.alive && Math.hypot(p.x - x, p.y - y) < FOE_APART.swarm)) continue;
    spawnEnemy(s, pick(s, pool), x, y, { summoned: true });
    return;
  }
}

// Ungebetene Gäste: Ist eine Welle besiegt, kommt nach kurzer Pause die nächste, jede von woanders, die letzte von überall.
const moreWaves = r => r.type === 'waves' && r.wave < r.waves;
const EDGES = {                                            // am Rand, oben unterhalb der Möbel
  left: (c, r) => c <= 2 && r >= 3, right: (c, r) => c >= COLS - 3 && r >= 3, top: (c, r) => r === 3 || r === 4, bottom: (c, r) => r >= ROWS - 3,
};
EDGES.sides = (c, r) => EDGES.left(c, r) || EDGES.right(c, r);
EDGES.all = (c, r) => EDGES.sides(c, r) || r === 3 || EDGES.bottom(c, r);
function updateWaves(s) {
  const r = s.room;
  if (r.cleared || !moreWaves(r) || s.enemies.length || --r.spawnT > 0) return;
  r.spawnT = WAVES.pause; r.wave++;
  const last = r.wave === r.waves, alive = s.players.filter(p => p.alive), theme = themeFor(s.floor, s.alt);
  r.from = last ? 'all' : pick(s, Object.keys(EDGES).filter(k => k !== r.from && k !== 'all'));
  if (last) r.guaranteed = ['upgrade'];
  const pool = [...theme.pool[0], ...(r.wave > 1 ? theme.pool[1] : []), ...(last || (s.floor > 4 && r.wave > 2) ? theme.pool[2] : [])];
  const few = WAVES.size + r.wave - 1 + Math.floor(s.floor / 3) + (alive.length - 1) + teamStats(s).extraEnemies;
  const n = Math.round(few * diffOf(s).enemies), near = playerField(s);
  const far = (i, d) => { const c = tileCenter(i); return alive.every(p => Math.hypot(p.x - c.x, p.y - c.y) > d); };
  const spots = (ok, d = WAVES.apart) => r.tiles.flatMap((t, i) => (t === T.FLOOR && near[i] >= 0 && far(i, d) && ok(i % COLS, Math.floor(i / COLS)) ? [i] : []));
  let free = [];
  for (let k = 0; k < n; k++) {
    if (!free.length) free = spots(EDGES[r.from]);         // mehr Gegner als Plätze: von vorn
    if (!free.length) free = spots(() => true);
    if (!free.length) free = spots(() => true, WAVES.apart * 0.6);   // alle stehen in der Mitte: lieber etwas näher als gar nicht
    if (!free.length) break;
    const c = tileCenter(free.splice(randInt(s, 0, free.length - 1), 1)[0]);
    spawnEnemy(s, pick(s, pool), c.x, c.y, { spawnT: 55 + randInt(s, 0, 40), summoned: k >= WAVES.loot });
  }
  s.events.push({ t: 'wave', n: r.wave, from: r.from });
}

// Schatzkammer: Münzregen bei offener Tür. Wer zu lange bleibt, wird mit Gegnern eingeschlossen.
function updateTreasure(s) {
  const r = s.room;
  if (r.type !== 'treasure' || r.left <= 0) return;
  if (--r.left > 0) {
    if (r.left % TREASURE.every === 0) drop(s, 'coin', TILE * (2 + rand(s) * (COLS - 4)), TILE * (2.5 + rand(s) * (ROWS - 5)), {}, true);
    return;
  }
  r.cleared = false;
  r.tiles = r.tiles.map(t => (t === T.DOOR_OPEN ? T.DOOR : t));
  for (const p of s.players) if (p.y < TILE + p.r) p.y = TILE + p.r + 0.5;   // niemand bleibt in der Tür stecken
  s.events.push({ t: 'lock' });
  const pool = themeFor(s.floor, s.alt).pool.flat(), alive = s.players.filter(p => p.alive);
  let n = Math.round((7 + s.floor + (alive.length - 1) * 2) * diffOf(s).enemies);
  for (let k = 0; k < 200 && n > 0; k++) {
    const x = TILE * (2 + rand(s) * (COLS - 4)), y = TILE * (3 + rand(s) * (ROWS - 5.5));
    if (alive.some(p => Math.hypot(p.x - x, p.y - y) < FOE_APART.treasure)) continue;
    spawnEnemy(s, pick(s, pool), x, y, { summoned: true });
    n--;
  }
}

// Tanzfläche: Runde um Runde Farbe, Zielfeld oder Feuerwand. Wer im Feuer steht, verliert ein Herz (Sprint schützt wie sonst auch).
const moreDance = r => !!r.dance && r.dance.phase !== 'done';
function danceHits(d, p) {
  if (d.kind !== 'wall') return !safeAt(d, p.x, p.y);
  const n = wallNormal(d.wall.a), at = n.x * p.x + n.y * p.y;
  return wallLines(d).some(l => Math.abs(at - l) < DANCE.wallHalf + p.r * 0.5);
}
function updateDance(s) {
  const r = s.room, d = r.dance;
  if (!moreDance(r)) return;
  if (d.phase === 'fire') for (const p of s.players) if (p.alive && danceHits(d, p)) hurtPlayer(s, p, 1);   // ohne Angreifer: wie Lava
  if (s.status !== 'playing' || (s.couch && s.tick & 1) || --d.t > 0) return;   // Ultra Couch Mode: alles halb so schnell
  if (d.phase === 'warn') {
    d.phase = 'fire';
    d.t = d.max = d.kind === 'wall' ? Math.ceil((wallSpan(d.wall.a).to - d.wall.d0 + DANCE.wallHalf * 3 + (d.wall.n - 1) * d.wall.gap) / d.wall.v) : DANCE.fire;
  } else if (d.phase === 'fire' && d.round >= d.rounds) {
    d.phase = 'done'; d.t = 0;
    const x = W / 2, y = DANCE.y + DANCE.h / 2;
    for (let k = DANCE.coins + 2 * s.players.length; k > 0; k--) drop(s, 'coin', x, y);
    dropUpgrade(s, x, y + 12, true);
  } else if (d.phase === 'fire') { d.phase = 'pause'; d.t = d.max = DANCE.pause; }
  else nextDance(s, d);
  s.events.push({ t: 'dance', d: { ...d, wall: d.wall && { ...d.wall } } });
}
// Nächste Runde würfeln. Jedes Ziel liegt so, dass jeder Lebende es in der Zeit zu Fuß schafft (mit Luft).
function nextDance(s, d) {
  d.round++; d.phase = 'warn'; d.wall = null; d.target = -1;
  const kinds = ['color', 'spot', 'wall'];
  d.kind = d.round <= 3 ? kinds[d.round - 1] : pick(s, kinds.filter(k => k !== d.kind));
  const warn = Math.max(DANCE.warnMin, DANCE.warn - (s.floor - 1) * 7 - s.diff * 10 - d.round * 3);
  const alive = s.players.filter(p => p.alive), reach = warn * 1.7 * 0.6, all = DANCE.cols * DANCE.rows;
  const far = i => { const c = cellCenter(i); return Math.max(0, ...alive.map(p => Math.hypot(p.x - c.x, p.y - c.y))); };
  const paint = () => { let c = ''; for (let i = 0; i < all; i++) c += randInt(s, 0, DANCE.colors - 1); return c; };
  d.t = d.max = warn;
  if (d.kind === 'color') {
    for (let k = 0; k < 30; k++) {
      d.cells = paint(); d.target = randInt(s, 0, DANCE.colors - 1);
      const mine = [...d.cells].flatMap((c, i) => (Number(c) === d.target ? [i] : []));
      const near = p => mine.some(i => { const c = cellCenter(i); return Math.hypot(p.x - c.x, p.y - c.y) < reach; });
      if (mine.length >= 3 && mine.length <= 10 && alive.every(near)) break;
    }
  } else if (d.kind === 'spot') {
    d.cells = paint();
    const under = new Set(alive.map(p => danceCell(p.x, p.y)));
    const ok = Array.from({ length: all }, (_, i) => i).filter(i => !under.has(i) && far(i) < reach);
    d.target = ok.length ? pick(s, ok) : Array.from({ length: all }, (_, i) => i).sort((a, b) => far(a) - far(b))[0];
  } else {
    const a = randInt(s, 0, 7), n = s.floor >= DANCE.twoFrom ? 2 : 1;
    const v = Math.min(DANCE.wallMax, DANCE.wallSpeed + (s.floor - 1) * 0.13 + s.diff * 0.12);
    d.wall = { a, d0: Math.round(wallSpan(a).from - DANCE.wallHalf * 2), v: Math.round(v * 100) / 100, n, gap: DANCE.gap };
    d.t = d.max = DANCE.wallWarn;
  }
}

// Fließband: Richtung wechselt regelmäßig
function updateBelt(s) {
  const r = s.room;
  if (r.type !== 'belt' || --r.beltT > 0) return;
  r.beltT = BELT.every; r.belt = (r.belt + randInt(s, 1, 3)) % 4;
  s.events.push({ t: 'belt', v: r.belt });
}

// Der Doppelgänger schießt das Muster seiner Waffe, mit langsameren Kugeln
function doubleShot(s, e, aim) {
  const w = WEAPONS[e.dup.weapon], n = Math.min(w.count, 6), v = Math.max(1.2, Math.min(1.9, w.speed * 0.4));
  const wild = (rand(s) - 0.5) * 0.5;                      // er zielt nicht perfekt
  for (let i = 0; i < n; i++) {
    let a = aim + wild;
    if (w.ring || w.orbit) a += (i / n) * 6.2832;
    else if (w.angles) a += w.angles[i % w.angles.length];
    else if (n > 1) a += ((i + 0.5) / n - 0.5) * Math.max(0.25, w.spread);
    enemyShot(s, e, a, v);
  }
  s.events.push({ t: 'eshot', x: e.x, y: e.y });
}

// Labyrinth und Lava: laufend neue Gegner, ab und zu ein Herz
function updateRun(s) {
  const r = s.room;
  if (!isRun(r.type)) return;
  const spot = ok => {
    const c = [];
    r.tiles.forEach((t, i) => { if (t === T.FLOOR && ok(i)) c.push(i); });
    return c.length ? tileCenter(pick(s, c)) : null;
  };
  if (--r.spawnT <= 0) {
    const n = s.players.filter(p => p.alive).length, maze = r.type === 'maze';
    r.spawnT = Math.round(Math.max(MAZE.spawnMin, MAZE.spawnEvery - Math.round(rise(s.floor) * 15) - (n - 1) * 25) / diffOf(s).enemies);
    const near = playerField(s), door = doorPos(r.tiles), exit = distField(r.tiles, [tileIndex(door.x, door.y)]);
    if (maze && n) {                                       // wer weit hinter allen Spielern liegt und nicht zu sehen ist, macht Platz für neue
      const alive = s.players.filter(p => p.alive), last = Math.max(...alive.map(p => exit[tileIndex(p.x, p.y)]));
      s.enemies = s.enemies.filter(e => {
        const i = tileIndex(e.x, e.y);
        return near[i] < MAZE.forget || exit[i] < last || alive.some(p => Math.hypot(p.x - e.x, p.y - e.y) < MAZE.vision * 2);
      });
    }
    if (s.enemies.length < (MAZE.maxAlive + stageOf(s.floor) - 1 + (n - 1) * 2) * diffOf(s).enemies) {
      const way = Math.min(...near.map((d, i) => (d < 0 ? Infinity : d + exit[i])));
      const free = i => { const c = tileCenter(i); return !maze || s.enemies.every(e => Math.hypot(e.hx - c.x, e.hy - c.y) > MAZE.apart); };
      const inRange = i => near[i] >= 7 && near[i] <= 18 && free(i);   // im Labyrinth nie zwei Reviere übereinander
      // meistens auf dem Weg zum Ausgang, sonst irgendwo in der Nähe
      const p = (rand(s) < 0.6 && spot(i => inRange(i) && near[i] + exit[i] <= way + 2)) || spot(inRange) || spot(i => near[i] >= 7 && free(i));
      if (p) spawnEnemy(s, pick(s, runPool(s)), p.x, p.y, { summoned: ++r.spawned > MAZE.lootKills });
    }
  }
  if (--r.heartT <= 0) {
    r.heartT = MAZE.heartEvery;
    if (r.hearts < MAZE.maxHearts && rand(s) < MAZE.heartChance) {
      const near = playerField(s), p = spot(i => near[i] >= 5);
      if (p) { r.hearts++; drop(s, 'heart', p.x, p.y, {}, true); s.events.push({ t: 'newheart', x: p.x, y: p.y }); }
    }
  }
}

// Labyrinth: Jeder Gegner hat ein Revier um seinen Startpunkt. Kommt ein Spieler hinein, greift er an, sonst streift er
// umher. Läuft er beim Verfolgen hinaus, kehrt er erst um. So wird man nie von allen auf einmal gejagt.
// Liefert null (angreifen) oder die Richtung, in die er stattdessen läuft.
function homeWalk(s, e, tg, way) {
  const far = Math.hypot(e.x - e.hx, e.y - e.hy);
  if (far > MAZE.home) e.back = true; else if (far < MAZE.home * 0.4) e.back = false;
  if (!e.back && way >= 0 && way <= MAZE.calm && Math.hypot(tg.x - e.hx, tg.y - e.hy) <= MAZE.home) return null;
  if (--e.roam <= 0) {                       // neues Ziel in der Nähe des Startpunkts
    e.roam = randInt(s, 70, 160);
    e.wx = e.hx + (rand(s) - 0.5) * MAZE.home; e.wy = e.hy + (rand(s) - 0.5) * MAZE.home;
  }
  let tx = e.back ? e.hx : e.wx, ty = e.back ? e.hy : e.wy;
  if (e.back && !clearWay(s, e.x, e.y, tx, ty, e.r - 1, 'walk')) {   // um die Ecke: durch die Gänge zurück
    const f = distField(s.room.tiles, [tileIndex(e.hx, e.hy)]), i = tileIndex(e.x, e.y);
    const to = [i - 1, i + 1, i - COLS, i + COLS].find(j => f[j] >= 0 && f[j] < f[i]);
    if (to !== undefined) ({ x: tx, y: ty } = tileCenter(to));
  }
  const l = Math.hypot(tx - e.x, ty - e.y);
  return l < 3 ? { x: 0, y: 0 } : { x: (tx - e.x) / l, y: (ty - e.y) / l };
}

function updateEnemies(s) {
  const haste = teamStats(s).enemySpeed;                 // Aufgedrehte Brut
  const field = isRun(s.room.type) ? playerField(s) : null;
  const went = [];                                       // Ultra Couch Mode: wer in diesem Tick handelt, und von wo
  for (let i = 0; i < s.enemies.length; i++) {
    const e = s.enemies[i];
    if (e.dead) continue;
    if (e.flash > 0) e.flash--;
    if (e.spawnT > 0) { e.spawnT--; continue; }
    const def = ENEMIES[e.kind];
    if (e.burnT > 0 && --e.burnT % BURN.every === 0) { damageEnemy(s, e, BURN.dmg, e.burnPid); if (e.dead) continue; }
    if (e.slowT > 0) e.slowT--;
    if (e.kx || e.ky) {
      moveCircle(s, e, e.kx, e.ky, !!def.flying);
      e.kx *= 0.75; e.ky *= 0.75;
      if (Math.abs(e.kx) + Math.abs(e.ky) < 0.1) { e.kx = 0; e.ky = 0; }
    }
    if (s.couch) {                                       // jeder zweite Tick vollendet nur den Schritt aus dem vorigen
      if (e.gox || e.goy) { e.x += e.gox; e.y += e.goy; e.gox = 0; e.goy = 0; }
      if (s.tick & 1) continue;
      went.push({ e, x: e.x, y: e.y });
    }
    const tg = nearestPlayer(s, e.x, e.y);
    if (!tg) continue;
    if (def.boss) sideAttack(s, e, tg);
    let dx = tg.x - e.x, dy = tg.y - e.y;
    let d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    const walk = ENEMIES[e.kind].flying ? true : 'walk';
    const stay = s.room.type === 'maze' ? homeWalk(s, e, tg, field[tileIndex(e.x, e.y)]) : null;
    if (stay) { dx = stay.x; dy = stay.y; d = 999; }
    else if (field && d > 20 && !clearWay(s, e.x, e.y, tg.x, tg.y, e.r - 1, walk)) {   // den Gängen bzw. Stegen folgen
      const blind = !clearWay(s, e.x, e.y, tg.x, tg.y, 2, false);
      const i = tileIndex(e.x, e.y);
      let to = -1;
      for (const j of [i - 1, i + 1, i - COLS, i + COLS]) if (field[j] >= 0 && field[j] < field[i]) { to = j; break; }
      if (to >= 0) {
        const c = tileCenter(to), l = Math.hypot(c.x - e.x, c.y - e.y) || 1;
        dx = (c.x - e.x) / l; dy = (c.y - e.y) / l;
      }
      if (blind) d = 999;                                  // sieht niemanden: nicht schießen
    }
    const slow = e.slowT > 0 ? (def.boss ? 0.8 : 0.45) : 1;      // festgeklebt
    const sp = def.speed * haste * slow * (stay && !e.back ? 0.5 : 1), fly = !!def.flying;
    e.phase += 0.12;
    if (s.room.type === 'belt' && !fly) { const b = beltDir(s.room, e.x, e.y); moveCircle(s, e, b.x * BELT.push, b.y * BELT.push, fly); }

    if (e.kind === 'crawler' || e.kind === 'crumb') {
      const wob = Math.sin(e.phase) * 0.5;
      chase(s, e, dx - dy * wob, dy + dx * wob, sp);
    } else if (e.kind === 'buzzer') {
      const wob = Math.sin(e.phase * 1.7) * 0.9;
      moveCircle(s, e, (dx - dy * wob) * sp, (dy + dx * wob) * sp, fly);
      if (d < e.r + tg.r + 3) { explode(s, e.x, e.y, 18, 1, 'e'); killEnemy(s, e, true); continue; }
    } else if (e.kind === 'nest') {                      // steht fest und brütet Knallmotten aus, bis es zerstört ist
      if (--e.cd <= 0) {
        const n = s.players.filter(p => p.alive).length;
        e.cd = Math.max(90, NEST.every - Math.round(rise(s.floor) * 15));
        if (s.enemies.filter(x => !x.dead && x.kind === 'buzzer').length < NEST.max + (n - 1) * 2) {
          const a = rand(s) * 6.28;
          spawnEnemy(s, 'buzzer', e.x + Math.cos(a) * 12, e.y + Math.sin(a) * 12, { summoned: true, spawnT: 20 });
          e.mode = 'wind'; e.t = 14;                       // wackelt kurz
        }
      }
      if (e.mode === 'wind' && --e.t <= 0) e.mode = 'idle';
    } else if (e.kind === 'spook') {                     // verblasst, huscht neben einen Spieler und schießt einen Fächer
      if (e.mode === 'leap') {
        e.x += e.lx; e.y += e.ly;
        if (--e.t <= 0) {
          e.x = Math.max(TILE * 2, Math.min(W - TILE * 2, e.x)); e.y = Math.max(TILE * 2, Math.min(H - TILE * 2, e.y));   // ein Rückstoß im Sprung kann ihn abdrängen
          if (collides(s, e.x, e.y, e.r, true)) Object.assign(e, freeSpot(s, e, [], true));
          const a = Math.atan2(tg.y - e.y, tg.x - e.x);
          for (const o of [-0.3, 0, 0.3]) enemyShot(s, e, a + o, 1.6);
          s.events.push({ t: 'eshot', x: e.x, y: e.y });
          e.mode = 'idle'; e.cd = randInt(s, 110, 170);
        }
      } else {
        const wob = Math.sin(e.phase * 0.8) * 0.8;
        moveCircle(s, e, (dx * 0.5 - dy * wob) * sp, (dy * 0.5 + dx * wob) * sp, fly);
        if (--e.cd <= 0) {
          const a = rand(s) * 6.28;
          const tx = Math.max(TILE * 2, Math.min(W - TILE * 2, tg.x + Math.cos(a) * 58)), ty = Math.max(TILE * 2.5, Math.min(H - TILE * 2, tg.y + Math.sin(a) * 58));
          const to = collides(s, tx, ty, e.r, true) ? freeSpot(s, { x: tx, y: ty, r: e.r }, [], true) : { x: tx, y: ty };   // im Labyrinth nicht in die Wand
          e.mode = 'leap'; e.t = 46; e.lx = (to.x - e.x) / 46; e.ly = (to.y - e.y) / 46;
        }
      }
    } else if (e.kind === 'bubble') {                    // treibt gemächlich heran
      const wob = Math.sin(e.phase * 0.5) * 1.1;
      moveCircle(s, e, (dx - dy * wob) * sp, (dy + dx * wob) * sp, fly);
    } else if (e.kind === 'shaker') {                    // steht fest: Pause, dann eine drehende Doppelspur
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = randInt(s, 30, 110); e.ang = rand(s) * 6.28; }
      if (e.mode === 'rest') { if (e.t <= 0) { e.mode = 'spiral'; e.t = 96; e.n = rand(s) < 0.5 ? 1 : -1; } }
      else {
        if (e.t % 8 === 0) {
          for (const o of [0, Math.PI]) enemyShot(s, e, e.ang + o, 1.45);
          e.ang += 0.34 * e.n;
          if (e.t % 24 === 0) s.events.push({ t: 'eshot', x: e.x, y: e.y });
        }
        if (e.t <= 0) { e.mode = 'rest'; e.t = Math.max(60, 110 - (s.floor - 1) * 6); }
      }
    } else if (e.kind === 'sock') {                      // hüpft: ducken, dann ein Satz auf den Spieler zu
      if (e.mode === 'idle') {
        chase(s, e, dx, dy, sp);
        if (--e.cd <= 0 && d < 150) { e.mode = 'wind'; e.t = 20; }
      } else if (e.mode === 'wind') {
        e.dx = dx; e.dy = dy;
        if (--e.t <= 0) { e.mode = 'charge'; e.t = 18; }
      } else {
        const hit = moveCircle(s, e, e.dx * 2.6 * slow, e.dy * 2.6 * slow, fly);
        if (--e.t <= 0 || hit) { e.mode = 'idle'; e.cd = randInt(s, 35, 60); }
      }
    } else if (e.kind === 'pile') {                      // schleppt sich heran und wirft Sockenknäuel
      chase(s, e, dx, dy, sp);
      if (e.mode === 'mortar' && --e.t <= 0) e.mode = 'idle';
      if (--e.cd2 <= 0 && d < 220) {
        e.cd2 = randInt(s, 120, 160); e.mode = 'mortar'; e.t = 16;
        s.hazards.push({ id: s.nextId++, x: tg.x, y: tg.y, r: 16, t: 60, max: 60 });
        s.events.push({ t: 'eshot', x: e.x, y: e.y });
      }
    } else if (e.kind === 'piggy') {                     // flieht, verliert bei Treffern Münzen und türmt nach einer Weile
      e.life = (e.life ?? PIGGY.time) - 1;
      const lost = Math.floor((1 - e.hp / e.maxHp) * PIGGY.coins);
      while (e.n < lost) { e.n++; drop(s, 'coin', e.x, e.y); }
      if (e.life <= 0) { e.dead = true; s.events.push({ t: 'die', kind: e.kind, x: e.x, y: e.y }); continue; }
      e.mode = e.life < PIGGY.hurry ? 'rest' : 'idle';     // blinkt, bevor es weg ist
      const cx = W / 2 - e.x, cy = H / 2 - e.y, cl = Math.hypot(cx, cy) || 1, edge = Math.min(1, cl / 120);
      let fx = -dx + (-dy * e.strafe) * 0.7 + (cx / cl) * edge * 0.9, fy = -dy + (dx * e.strafe) * 0.7 + (cy / cl) * edge * 0.9;
      const fl = Math.hypot(fx, fy) || 1, run = d < 130 ? sp : sp * 0.35;
      e.dx = fx / fl; e.dy = fy / fl;
      if (moveCircle(s, e, e.dx * run, e.dy * run, fly) && --e.cd <= 0) { e.strafe = -e.strafe; e.cd = 25; }
    } else if (e.still) {                                // Übungsraum: bleibt stehen und schießt ab und zu einen langsamen Stachel
      if (--e.cd <= 0) {
        enemyShot(s, e, Math.atan2(dy, dx), PRACTICE.shot);
        e.cd = randInt(s, ...PRACTICE.every);
        s.events.push({ t: 'eshot', x: e.x, y: e.y });
      }
    } else if (e.kind === 'spitter') {
      let fx = 0, fy = 0;
      if (d > 120) { chase(s, e, dx, dy, sp); }
      else if (d < 70) { fx = -dx; fy = -dy; }
      else { fx = -dy * e.strafe; fy = dx * e.strafe; }
      if (moveCircle(s, e, fx * sp, fy * sp, fly) && rand(s) < 0.05) e.strafe = -e.strafe;
      if (--e.cd <= 0 && d < 240) {
        enemyShot(s, e, Math.atan2(dy, dx), 1.8);
        e.cd = randInt(s, 80, 130);
        s.events.push({ t: 'eshot', x: e.x, y: e.y });
      }
    } else if (e.kind === 'charger') {
      if (e.mode === 'idle') {
        chase(s, e, dx, dy, sp);
        if (--e.cd <= 0 && d < 170) { e.mode = 'wind'; e.t = 32; e.dx = dx; e.dy = dy; }
      } else if (e.mode === 'wind') {
        e.dx = dx; e.dy = dy;
        if (--e.t <= 0) { e.mode = 'charge'; e.t = 34; }
      } else {
        const hit = moveCircle(s, e, e.dx * 3 * slow, e.dy * 3 * slow, fly);
        if (--e.t <= 0 || hit) { e.mode = 'idle'; e.cd = 70; }
      }
    } else if (e.kind === 'double') {                    // kämpft wie ein Spieler: Abstand halten, schießen, sprinten
      if (e.t > 0) { e.t--; e.mode = 'charge'; moveCircle(s, e, e.kdx * 4, e.kdy * 4, fly); }
      else {
        e.mode = 'idle';
        const see = clearWay(s, e.x, e.y, tg.x, tg.y, 2, false);
        if (!see || d > 135) chase(s, e, dx, dy, sp);
        else {
          const k = d < 75 ? -0.8 : 0, hit = moveCircle(s, e, (dx * k - dy * e.strafe) * sp, (dy * k + dx * e.strafe) * sp, fly);
          if (hit ? rand(s) < 0.1 : rand(s) < 0.01) e.strafe = -e.strafe;
        }
        if (--e.cd2 <= 0) {                                // Sprint zur Seite
          e.cd2 = randInt(s, 130, 220); e.t = 9;
          e.kdx = -dy * e.strafe; e.kdy = dx * e.strafe;
        }
        if (--e.cd <= 0 && see) {
          const w = WEAPONS[e.dup.weapon];
          doubleShot(s, e, Math.atan2(dy, dx));
          e.salvo = e.salvo > 0 ? e.salvo - 1 : Math.min(3, w.burst || 1) - 1;
          const many = s.enemies.filter(q => q.dup && !q.dead).length;   // mehrere Kopien schießen seltener
          e.cd = e.salvo > 0 ? 8 : Math.round(Math.max(75, Math.min(140, w.rate * 3)) * (1 + 0.45 * (many - 1)));
        }
      }
      e.dx = dx; e.dy = dy;
    } else if (e.kind === 'splitter') {
      chase(s, e, dx, dy, sp);
    } else if (e.kind === 'popper') {                    // hüpft ruckartig, platzt regelmäßig in sechs Körner
      if (e.t > 0) { e.t--; moveCircle(s, e, e.dx * sp, e.dy * sp, fly); }
      else if (--e.cd <= 0) {
        const a = Math.atan2(dy, dx) + (rand(s) - 0.5) * 1.8;
        e.dx = Math.cos(a); e.dy = Math.sin(a); e.t = 18; e.cd = randInt(s, 45, 85);
      }
      if (--e.cd2 <= 0 && d < 260) {
        const off = rand(s) * 6.28;
        for (let k = 0; k < 6; k++) enemyShot(s, e, off + k * 1.0472, 1.4);
        e.cd2 = randInt(s, 110, 160);
        s.events.push({ t: 'eshot', x: e.x, y: e.y });
      }
    } else if (e.kind === 'toaster') {                   // Boss der Küche: Spirale, dann Toast-Hagel
      const rage = e.hp < e.maxHp / 2;
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 50; }
      if (e.mode === 'rest') {
        moveCircle(s, e, dx * sp * (rage ? 1.6 : 1), dy * sp * (rage ? 1.6 : 1), fly);
        if (e.t <= 0) {
          e.mode = e.next; e.next = e.mode === 'spiral' ? 'mortar' : 'spiral';
          e.t = e.mode === 'spiral' ? 150 : 100; e.ang = rand(s) * 6.28;
        }
      } else if (e.mode === 'spiral') {
        if (e.t % 6 === 0) {
          const arms = rage ? 3 : 2;
          for (let k = 0; k < arms; k++) enemyShot(s, e, e.ang + (k / arms) * 6.2832, 1.6);
          e.ang += 0.27;
          if (e.t % 24 === 0) s.events.push({ t: 'eshot', x: e.x, y: e.y });
        }
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 45 : 80; }
      } else {
        if (e.t % (rage ? 11 : 18) === 0) {
          const alive = s.players.filter(p => p.alive), q = pick(s, alive);
          const hx = Math.max(TILE * 1.5, Math.min(W - TILE * 1.5, q.x + (rand(s) - 0.5) * 56));
          const hy = Math.max(TILE * 1.5, Math.min(H - TILE * 1.5, q.y + (rand(s) - 0.5) * 56));
          s.hazards.push({ id: s.nextId++, x: hx, y: hy, r: 20, t: 55, max: 55 });
          s.events.push({ t: 'mortar', x: e.x, y: e.y });
        }
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 45 : 80; }
      }
    } else if (e.kind === 'duck') {                      // Boss des Badezimmers: Sprünge mit Platscher, dann Wasserstrahl
      const rage = e.hp < e.maxHp / 2;
      const leap = () => {                                 // landet dort, wo der Spieler jetzt steht
        const tx = Math.max(TILE * 2.5, Math.min(W - TILE * 2.5, tg.x)), ty = Math.max(TILE * 2.5, Math.min(H - TILE * 2.5, tg.y));
        e.mode = 'leap'; e.t = 50; e.lx = (tx - e.x) / 50; e.ly = (ty - e.y) / 50; e.dx = dx; e.dy = dy;
        s.hazards.push({ id: s.nextId++, x: tx, y: ty, r: 24, t: 50, max: 50 });
      };
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 50; e.next = 'leap'; }
      if (e.mode === 'rest') {
        moveCircle(s, e, dx * sp, dy * sp, fly);
        if (e.t <= 0) {
          if (e.next === 'leap') { e.next = 'spray'; e.n = rage ? 3 : 2; leap(); }
          else { e.next = 'leap'; e.mode = 'spray'; e.t = 120; e.strafe = -e.strafe; e.ang = Math.atan2(dy, dx) - e.strafe * 0.9; }
        }
      } else if (e.mode === 'leap') {
        e.x += e.lx; e.y += e.ly;
        if (e.t <= 0) {
          const n = rage ? 12 : 9, off = rand(s) * 6.28;
          for (let k = 0; k < n; k++) enemyShot(s, e, off + (k / n) * 6.2832, 1.5);
          if (--e.n > 0) leap(); else { e.mode = 'rest'; e.t = rage ? 55 : 85; }
        }
      } else {
        e.ang += e.strafe * 0.015;
        e.dx = Math.cos(e.ang); e.dy = Math.sin(e.ang);
        if (e.t % 6 === 0) enemyShot(s, e, e.ang, 2.2);
        if (rage && e.t % 6 === 3) enemyShot(s, e, e.ang + Math.PI, 2.2);
        if (e.t % 24 === 0) s.events.push({ t: 'eshot', x: e.x, y: e.y });
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 45 : 75; }
      }
    } else if (e.kind === 'washer') {                    // Boss des Kellers: rast durch den Raum und prallt ab, dann Schleudern
      const rage = e.hp < e.maxHp / 2;
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 50; e.next = 'charge'; }
      if (e.mode === 'rest') {
        moveCircle(s, e, dx * sp, dy * sp, fly);
        if (e.t <= 0) {
          if (e.next === 'charge') { e.next = 'spiral'; e.mode = 'wind'; e.t = 50; }
          else {
            e.next = 'charge'; e.mode = 'spiral'; e.t = 170; e.ang = rand(s) * 6.28;
            if (rage && s.enemies.filter(q => !q.dead).length < 6)
              for (const o of [-24, 24]) spawnEnemy(s, 'crawler', Math.max(24, Math.min(W - 24, e.x + o)), e.y, { summoned: true, spawnT: 35 });
          }
        }
      } else if (e.mode === 'wind') {
        e.dx = dx; e.dy = dy;
        if (e.t <= 0) { e.mode = 'charge'; e.n = rage ? 4 : 3; e.t = 200; }
      } else if (e.mode === 'charge') {
        const v = rage ? 3.5 : 2.9, hx = moveCircle(s, e, e.dx * v, 0, fly), hy = moveCircle(s, e, 0, e.dy * v, fly);
        if (hx) e.dx = -e.dx;
        if (hy) e.dy = -e.dy;
        if (hx || hy) {
          const off = rand(s) * 6.28;
          for (let k = 0; k < 7; k++) enemyShot(s, e, off + (k / 7) * 6.2832, 1.4);
          s.events.push({ t: 'eshot', x: e.x, y: e.y });
          e.n--;
        }
        if (e.n <= 0 || e.t <= 0) { e.mode = 'rest'; e.t = rage ? 60 : 90; }
      } else {
        if (e.t % 8 === 0) {                               // dreht erst links-, dann rechtsherum
          const arms = rage ? 4 : 3;
          for (let k = 0; k < arms; k++) enemyShot(s, e, e.ang + (k / arms) * 6.2832, 1.5);
          e.ang += e.t > 85 ? 0.2 : -0.2;
          if (e.t % 24 === 0) s.events.push({ t: 'eshot', x: e.x, y: e.y });
        }
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 50 : 80; }
      }
    } else if (e.kind === 'teddy') {                     // Boss des Kinderzimmers: Anlauf mit Bauchklatscher, dann Bauklotz-Regen
      const rage = e.hp < e.maxHp / 2;
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 50; e.next = 'charge'; }
      if (e.mode === 'rest') {
        moveCircle(s, e, dx * sp, dy * sp, fly);
        if (e.t <= 0) {
          if (e.next === 'charge') { e.next = 'mortar'; e.mode = 'wind'; e.t = rage ? 32 : 45; e.n = rage ? 2 : 1; }
          else { e.next = 'charge'; e.mode = 'mortar'; e.t = 110; }
        }
      } else if (e.mode === 'wind') {
        e.dx = dx; e.dy = dy;
        if (e.t <= 0) { e.mode = 'charge'; e.t = 75; }
      } else if (e.mode === 'charge') {
        const v = rage ? 3.6 : 3, hx = moveCircle(s, e, e.dx * v, 0, fly), hy = moveCircle(s, e, 0, e.dy * v, fly);
        if (hx || hy || e.t <= 0) {                        // prallt auf: Kranz aus Stofffetzen
          const n = rage ? 14 : 10, off = rand(s) * 6.28;
          for (let k = 0; k < n; k++) enemyShot(s, e, off + (k / n) * 6.2832, 1.5);
          s.events.push({ t: 'eshot', x: e.x, y: e.y });
          if (--e.n > 0) { e.mode = 'wind'; e.t = 30; } else { e.mode = 'rest'; e.t = rage ? 55 : 85; }
        }
      } else {
        if (e.t % (rage ? 12 : 20) === 0) {
          const q = pick(s, s.players.filter(p => p.alive));
          const hx = Math.max(TILE * 1.5, Math.min(W - TILE * 1.5, q.x + (rand(s) - 0.5) * 50));
          const hy = Math.max(TILE * 1.5, Math.min(H - TILE * 1.5, q.y + (rand(s) - 0.5) * 50));
          s.hazards.push({ id: s.nextId++, x: hx, y: hy, r: 18, t: 55, max: 55 });
          s.events.push({ t: 'mortar', x: e.x, y: e.y });
        }
        if (rage && e.t % 40 === 20) { const a = Math.atan2(dy, dx); for (const o of [-0.3, 0, 0.3]) enemyShot(s, e, a + o, 1.9); }
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 45 : 80; }
      }
    } else if (e.kind === 'gnome') {                     // Boss des Gartens: pflanzt Knallpilze, dann wirft er im Laufen Fächer
      const rage = e.hp < e.maxHp / 2;
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 50; e.next = 'mortar'; }
      if (e.mode === 'rest') {
        moveCircle(s, e, dx * sp, dy * sp, fly);
        if (e.t <= 0) {
          if (e.next === 'mortar') {                       // Pilze im Kreis um einen Spieler, sie platzen der Reihe nach
            e.next = 'spray'; e.mode = 'mortar'; e.t = 60;
            const q = pick(s, s.players.filter(p => p.alive)), n = rage ? 7 : 5, off = rand(s) * 6.28;
            for (let k = 0; k < n; k++) {
              const a = off + (k / n) * 6.2832, t = 80 + k * 9;
              s.hazards.push({ id: s.nextId++, t, max: t, r: 22,
                x: Math.max(TILE * 1.5, Math.min(W - TILE * 1.5, q.x + Math.cos(a) * 44)), y: Math.max(TILE * 1.5, Math.min(H - TILE * 1.5, q.y + Math.sin(a) * 44)) });
            }
            s.events.push({ t: 'mortar', x: e.x, y: e.y });
          } else { e.next = 'mortar'; e.mode = 'spray'; e.t = 150; e.strafe = -e.strafe; }
        }
      } else if (e.mode === 'mortar') {
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 40 : 70; }
      } else {
        moveCircle(s, e, -dy * sp * 1.8 * e.strafe, dx * sp * 1.8 * e.strafe, fly);   // läuft seitlich um den Spieler
        e.dx = dx; e.dy = dy;
        if (e.t % (rage ? 22 : 30) === 0) {
          const a = Math.atan2(dy, dx), n = rage ? 5 : 3;
          for (let k = 0; k < n; k++) enemyShot(s, e, a + (k - (n - 1) / 2) * 0.24, 2);
          s.events.push({ t: 'eshot', x: e.x, y: e.y });
        }
        if (rage && e.t === 75 && s.enemies.filter(q => !q.dead).length < 6)
          for (const o of [-22, 22]) spawnEnemy(s, 'buzzer', Math.max(24, Math.min(W - 24, e.x + o)), e.y, { summoned: true, spawnT: 30 });
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 45 : 75; }
      }
    } else if (e.kind === 'ghost') {                     // Boss des Dachbodens: verschwindet, taucht neben einem Spieler auf, dann Spuk-Spirale
      const rage = e.hp < e.maxHp / 2;
      const hop = () => {
        const q = pick(s, s.players.filter(p => p.alive)), a = rand(s) * 6.28;
        const tx = Math.max(TILE * 2.5, Math.min(W - TILE * 2.5, q.x + Math.cos(a) * 62)), ty = Math.max(TILE * 2.5, Math.min(H - TILE * 2.5, q.y + Math.sin(a) * 62));
        e.mode = 'leap'; e.t = 40; e.lx = (tx - e.x) / 40; e.ly = (ty - e.y) / 40;
      };
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 50; e.next = 'leap'; }
      if (e.mode === 'rest') {
        moveCircle(s, e, dx * sp, dy * sp, fly);
        if (e.t <= 0) {
          if (e.next === 'leap') { e.next = 'spiral'; e.n = rage ? 3 : 2; hop(); }
          else { e.next = 'leap'; e.mode = 'spiral'; e.t = 160; e.ang = rand(s) * 6.28; }
        }
      } else if (e.mode === 'leap') {
        e.x += e.lx; e.y += e.ly;
        if (e.t <= 0) {
          const n = rage ? 14 : 10, off = rand(s) * 6.28, a = Math.atan2(tg.y - e.y, tg.x - e.x);
          for (let k = 0; k < n; k++) enemyShot(s, e, off + (k / n) * 6.2832, 1.4);
          for (const o of [-0.2, 0.2]) enemyShot(s, e, a + o, 2);
          s.events.push({ t: 'eshot', x: e.x, y: e.y });
          if (--e.n > 0) hop(); else { e.mode = 'rest'; e.t = rage ? 50 : 80; }
        }
      } else {
        moveCircle(s, e, dx * sp * 0.6, dy * sp * 0.6, fly);
        if (e.t === 80) e.strafe = -e.strafe;              // dreht zur Halbzeit um
        if (e.t % 7 === 0) {
          const arms = rage ? 5 : 4;
          for (let k = 0; k < arms; k++) enemyShot(s, e, e.ang + (k / arms) * 6.2832, 1.3);
          e.ang += 0.19 * e.strafe;
          if (e.t % 28 === 0) s.events.push({ t: 'eshot', x: e.x, y: e.y });
        }
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 50 : 80; }
      }
    } else if (e.kind === 'magnet') {                    // Boss der Garage: zieht alle heran und stampft, dann Schraubensalven
      const rage = e.hp < e.maxHp / 2;
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 50; e.next = 'wind'; }
      if (e.mode === 'rest') {
        moveCircle(s, e, dx * sp, dy * sp, fly);
        if (e.t <= 0) {
          if (e.next === 'wind') { e.next = 'spray'; e.mode = 'wind'; e.t = rage ? 110 : 90; }
          else { e.next = 'wind'; e.mode = 'spray'; e.t = 130; }
        }
      } else if (e.mode === 'wind') {                      // das Heranziehen rechnet movePlayer (auch beim Mitspieler)
        if (e.t <= 0) {
          explode(s, e.x, e.y, 44, 1, 'e');
          const n = rage ? 14 : 8, off = rand(s) * 6.28;
          for (let k = 0; k < n; k++) enemyShot(s, e, off + (k / n) * 6.2832, 1.6);
          e.mode = 'rest'; e.t = rage ? 45 : 75;
        }
      } else {
        e.dx = dx; e.dy = dy;
        if (e.t % (rage ? 20 : 28) < 9 && e.t % 3 === 0) enemyShot(s, e, Math.atan2(dy, dx) + (rand(s) - 0.5) * 0.16, 2.4);
        if (e.t % 28 === 0) s.events.push({ t: 'eshot', x: e.x, y: e.y });
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 45 : 75; }
      }
    } else if (e.kind === 'fishhead') {                  // Boss der Unterwasserwelt: zielt (rote Linie), schießt durch den Raum, dann Blasenfächer
      const rage = e.hp < e.maxHp / 2;
      e.t--;
      if (e.mode === 'idle') { e.mode = 'rest'; e.t = 60; e.next = 'charge'; }
      if (e.mode === 'rest') {
        moveCircle(s, e, (dx * 0.6 - dy * e.strafe) * sp, (dy * 0.6 + dx * e.strafe) * sp, fly);   // umkreist die Spieler
        e.dx = dx; e.dy = dy;                              // schaut sie dabei an (geht so auch an die Mitspieler online)
        if (e.t <= 0) {
          if (e.next === 'charge') { e.next = 'spiral'; e.n = rage ? 2 : 1; e.mode = 'charge'; e.t = 36; e.dx = dx; e.dy = dy; }
          else { e.next = 'charge'; e.mode = 'spiral'; e.t = 120; e.ang = Math.atan2(dy, dx); }
        }
      } else if (e.mode === 'charge') {                       // Richtung steht fest, er zittert und holt Luft
        if (e.t <= 0) { e.mode = 'spray'; e.t = rage ? 46 : 40; }
      } else if (e.mode === 'spray') {
        const hit = moveCircle(s, e, e.dx * 3.1, e.dy * 3.1, fly);
        if (hit || e.t <= 0) {
          const n = rage ? 14 : 10, off = rand(s) * 6.28;
          for (let k = 0; k < n; k++) enemyShot(s, e, off + (k / n) * 6.2832, 1.5);
          s.events.push({ t: 'eshot', x: e.x, y: e.y });
          if (--e.n > 0) { e.mode = 'charge'; e.t = 28; e.dx = dx; e.dy = dy; }
          else { e.mode = 'rest'; e.t = rage ? 45 : 70; e.strafe = -e.strafe || 1; }
        }
      } else {                                             // Blasenfächer, schwenkt langsam zum Ziel
        moveCircle(s, e, dx * sp * 0.4, dy * sp * 0.4, fly);
        const want = Math.atan2(dy, dx); e.ang += Math.atan2(Math.sin(want - e.ang), Math.cos(want - e.ang)) * 0.08;
        if (e.t % 12 === 0) {
          const arms = rage ? 5 : 3;
          for (let k = 0; k < arms; k++) enemyShot(s, e, e.ang + (k - (arms - 1) / 2) * 0.32 + Math.sin(e.t / 9) * 0.12, 1.25);
          if (e.t % 36 === 0) s.events.push({ t: 'eshot', x: e.x, y: e.y });
        }
        if (e.t <= 0) { e.mode = 'rest'; e.t = rage ? 45 : 70; }
      }
    } else if (e.kind === 'boss') {
      const rage = e.hp < e.maxHp / 2;
      moveCircle(s, e, dx * sp * (rage ? 1.5 : 1), dy * sp * (rage ? 1.5 : 1), fly);
      if (--e.cd <= 0) {
        const n = rage ? 16 : 12, off = rand(s) * 6.28;
        for (let k = 0; k < n; k++) enemyShot(s, e, off + (k / n) * 6.283, 1.5);
        e.cd = rage ? 85 : 115;
        s.events.push({ t: 'eshot', x: e.x, y: e.y });
      }
      if (--e.cd2 <= 0) {
        const a = Math.atan2(dy, dx);
        for (const o of [-0.25, 0, 0.25]) enemyShot(s, e, a + o, 2.1);
        e.cd2 = rage ? 55 : 75;
      }
      if (--e.cd3 <= 0) {
        if (s.enemies.filter(x => !x.dead).length < 7)
          for (let k = 0; k < 2; k++)
            spawnEnemy(s, 'buzzer', e.x + (k ? 22 : -22), e.y + 10, { summoned: true, spawnT: 25 });
        e.cd3 = 330;
      }
    }

    if (e.mode === 'leap' && e.t > 6 && e.t < 46) continue;   // in der Luft: berührt niemanden
    for (const p of s.players)
      if (p.alive && Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r - 1) hurtPlayer(s, p, 1, e);
  }

  for (const { e, x, y } of went) {                      // den Schritt auf zwei Ticks verteilen, sonst ruckelt es; Sprünge an einen anderen Ort nicht
    const gx = (e.x - x) / 2, gy = (e.y - y) / 2;
    if (Math.hypot(gx, gy) < 6) { e.x -= gx; e.y -= gy; e.gox = gx; e.goy = gy; }
  }

  // Gegner schieben sich gegenseitig auseinander
  for (let i = 0; i < s.enemies.length; i++) {
    const a = s.enemies[i];
    if (a.dead || a.spawnT > 0) continue;
    for (let j = i + 1; j < s.enemies.length; j++) {
      const b = s.enemies[j];
      if (b.dead || b.spawnT > 0) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), min = a.r + b.r;
      if (d >= min || d < 0.001) continue;
      const fa = stands(a), fb = stands(b);   // wer fest steht, weicht nicht: der andere geht den ganzen Weg
      if (fa && fb) continue;
      const push = (min - d) / (fa || fb ? 1 : 2), ux = dx / d, uy = dy / d;
      if (!fa) moveCircle(s, a, -ux * push, -uy * push, !!ENEMIES[a.kind].flying);
      if (!fb) moveCircle(s, b, ux * push, uy * push, !!ENEMIES[b.kind].flying);
    }
  }
}

// ---------------------------------------------------------------- Geschosse

// Abstand eines Gegners zum Geschoss. Schlüsselbund: Die ganze Kette von der Figur bis zum Schlüssel trifft, nicht nur sein Ende
function reach(s, b, e) {
  if (!b.orbit) return Math.hypot(e.x - b.x, e.y - b.y);
  const o = s.players[b.pid], dx = b.x - o.x, dy = b.y - o.y, k = Math.max(0, Math.min(1, ((e.x - o.x) * dx + (e.y - o.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(e.x - o.x - dx * k, e.y - o.y - dy * k);
}

// Treffer eines Spieler-Geschosses samt Wirkungen
function hitEnemy(s, b, e) {
  s.events.push({ t: 'hit', x: b.orbit ? e.x : b.x, y: b.orbit ? e.y : b.y });
  b.hit.push(e.id);
  if (b.explode && !(b.soul && b.bounce > 0)) return blast(s, b);   // Seelenpfeil: die erste Berührung ist nur ein Treffer
  const ex = e.x, ey = e.y;
  if (b.slow) e.slowT = b.slow;
  if (b.burn) { e.burnT = b.burn; e.burnPid = b.pid; }
  if (b.knock) {
    const o = b.orbit ? s.players[b.pid] : null, dx = o ? ex - o.x : b.vx, dy = o ? ey - o.y : b.vy, l = Math.hypot(dx, dy) || 1;
    pushEnemy(e, dx / l, dy / l, b.knock);
  }
  damageEnemy(s, e, b.dmg, b.pid);
  let fx = ex, fy = ey;                                  // Blitz springt von Gegner zu Gegner
  for (let k = 0; k < b.chain; k++) {
    let next = null, nd = 75;
    for (const q of s.enemies) {
      if (q.dead || q.spawnT > 0 || b.hit.includes(q.id)) continue;
      const d = Math.hypot(q.x - fx, q.y - fy);
      if (d < nd) { nd = d; next = q; }
    }
    if (!next) break;
    b.hit.push(next.id);
    s.events.push({ t: 'zap', x: Math.round(fx), y: Math.round(fy), x2: Math.round(next.x), y2: Math.round(next.y) });
    fx = next.x; fy = next.y;
    damageEnemy(s, next, b.dmg * 0.7, b.pid);
  }
}

// Geschoss zerplatzt in Splitter. Die Splitter sind ein eigener Schuss und gehen so auch ins Netz.
function splitBullet(s, b) {
  const p = s.players[b.pid];
  fireShot(s, p, b.split, b.x, b.y, Math.atan2(b.vy, b.vx), shotCount(WEAPONS[b.split], playerStats(p)));
}

// Farbklecks: rutscht ein Stück, bleibt liegen (auch vor Wänden und Möbeln) und schadet jedem Gegner darin. Die Pause gilt je Gegner,
// nicht je Klecks: Viele Kleckse übereinander wären sonst mit Abstand die stärkste Waffe.
function updatePuddle(s, b, rep) {
  b.vx *= b.drag; b.vy *= b.drag;
  if (solid(tileAt(s, b.x + b.vx, b.y + b.vy), false)) b.vx = b.vy = 0;
  b.x += b.vx; b.y += b.vy;
  if (!rep) for (const e of s.enemies) {
    if (e.dead || e.spawnT > 0 || e.paintT > s.tick || Math.hypot(e.x - b.x, e.y - b.y) > b.r + e.r * 0.5) continue;
    e.paintT = s.tick + PUDDLE.every;
    damageEnemy(s, e, b.dmg, b.pid);
  }
  if (--b.life <= 0) b.dead = true;
}

// rep (state.replica): Kopie beim Mitspieler. Dort fliegen Geschosse nur; Treffer, Schaden und zerbrochene
// Kartons entscheidet der Host und meldet sie.
export function updateBullets(s) {
  const rep = !!s.replica;
  for (const b of s.bullets) {
    if (b.dead) continue;
    b.age++;
    if (b.puddle) { updatePuddle(s, b, rep); continue; }
    if (b.grow) b.r += b.grow;
    if (b.drag) { b.vx *= b.drag; b.vy *= b.drag; }
    if (b.accel && Math.hypot(b.vx, b.vy) < 6) { b.vx *= b.accel; b.vy *= b.accel; }
    const sp = Math.hypot(b.vx, b.vy) || 1;
    if (b.homing) {                                      // dreht sich zum nächsten Gegner
      let tg = null, td = 150;
      for (const e of s.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        const d = Math.hypot(e.x - b.x, e.y - b.y);
        if (d < td) { td = d; tg = e; }
      }
      if (tg) {
        const cur = Math.atan2(b.vy, b.vx);
        let diff = Math.atan2(tg.y - b.y, tg.x - b.x) - cur;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        const a = cur + Math.max(-b.homing, Math.min(b.homing, diff));
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
      }
    }
    if (b.boom && !b.back && b.life <= b.half) { b.back = true; b.hit = []; }
    if (b.back) {                                        // Bumerang fliegt zum Werfer zurück
      const o = s.players[b.pid];
      const dx = o.x - b.x, dy = o.y - b.y, d = Math.hypot(dx, dy) || 1;
      if (d < 9) { b.dead = true; continue; }
      b.vx = (dx / d) * sp; b.vy = (dy / d) * sp;
    }
    if (b.orbit) {                                       // kreist um den Spieler, Wände stören nicht
      const o = s.players[b.pid];
      if (!o.alive) { b.dead = true; continue; }
      b.ang += 0.12;
      b.x = o.x + Math.cos(b.ang) * b.orbit; b.y = o.y + Math.sin(b.ang) * b.orbit;
      if (b.age % 24 === 0) b.hit = [];                  // darf denselben Gegner wieder treffen
    } else {
      let nx = b.x + b.vx, ny = b.y + b.vy;
      if (b.wave) {                                        // Schlangenlinie quer zur Flugrichtung
        const off = Math.cos(b.age * 0.42) * b.wave;
        nx += (-b.vy / sp) * off; ny += (b.vx / sp) * off;
      }
      const tile = tileAt(s, nx, ny);
      if (solid(tile, false)) {
        if (tile === T.CRATE && b.owner === 'p' && !rep) {
          const c = Math.floor(nx / TILE), r = Math.floor(ny / TILE);
          s.room.tiles[r * COLS + c] = T.FLOOR;
          s.events.push({ t: 'crate', x: (c + 0.5) * TILE, y: (r + 0.5) * TILE });
          if (rand(s) < 0.35 * luckOf(s, b.pid)) drop(s, 'coin', (c + 0.5) * TILE, (r + 0.5) * TILE);
        }
        if (b.boom && !b.back) { b.back = true; b.hit = []; b.life = Math.max(b.life, b.half); continue; }
        if (b.bounce > 0) {
          b.bounce--; b.hit = [];
          const hx = solid(tileAt(s, nx, b.y), false), hy = solid(tileAt(s, b.x, ny), false);
          if (hx) b.vx = -b.vx;
          if (hy) b.vy = -b.vy;
          if (!hx && !hy) { b.vx = -b.vx; b.vy = -b.vy; }
          s.events.push({ t: 'spark', x: b.x, y: b.y });
          continue;
        }
        b.dead = true;
        if (b.explode) { if (!rep) blast(s, b); }
        else s.events.push({ t: 'spark', x: b.x, y: b.y });
        if (b.split && !rep) splitBullet(s, b);
        continue;
      }
      b.x = nx; b.y = ny;
    }
    if (rep) { if (--b.life <= 0) b.dead = true; continue; }
    if (b.owner === 'p') {
      for (const e of s.enemies) {
        if (e.dead || e.spawnT > 0) continue;
        if (reach(s, b, e) < e.r + b.r && !b.hit.includes(e.id)) {
          hitEnemy(s, b, e);
          if (b.soul && b.bounce > 0) { b.bounce--; continue; }
          if (b.pierce > 0) { b.pierce--; continue; }
          b.dead = true;
          s.events.push({ t: 'bx', id: b.id });
          if (b.split) splitBullet(s, b);
          break;
        }
      }
    } else {
      for (const p of s.players)
        if (p.alive && Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r - 1 && hurtPlayer(s, p, b.dmg, { x: b.x, y: b.y, shot: true })) { b.dead = true; s.events.push({ t: 'bx', id: b.id }); break; }
    }
    if (!b.dead && --b.life <= 0) {
      b.dead = true;
      if (b.explode) blast(s, b);
      if (b.split) splitBullet(s, b);
    }
  }
}

// ---------------------------------------------------------------- Gefahrenfelder

// Angekündigte Einschläge: nach Ablauf der Zeit explodiert das Feld.
function updateHazards(s) {
  if (s.couch && s.tick & 1) return;                     // im Takt der Gegner: Der Kreis endet, wenn sie landen
  for (const h of s.hazards) if (--h.t <= 0) explode(s, h.x, h.y, h.r, 1, 'e');
  s.hazards = s.hazards.filter(h => h.t > 0);
}

// ---------------------------------------------------------------- Aufsammeln

function updatePickups(s) {
  for (const pk of s.pickups) {
    if (pk.dead) continue;
    if (pk.vx || pk.vy) {
      if (solid(tileAt(s, pk.x + pk.vx, pk.y), false)) pk.vx = -pk.vx * 0.5;
      if (solid(tileAt(s, pk.x, pk.y + pk.vy), false)) pk.vy = -pk.vy * 0.5;
      pk.x += pk.vx; pk.y += pk.vy;
      pk.vx *= 0.9; pk.vy *= 0.9;
      if (Math.abs(pk.vx) + Math.abs(pk.vy) < 0.05) { pk.vx = 0; pk.vy = 0; }
    }
    if (pk.life > 0) { pk.life--; pk.fade = pk.life < LOOT_LIFE[pk.kind].fade; }
    if (!pickupPulled(s, pk) && pk.life === 0) pk.dead = true;
  }
}

// Magnet und automatisches Aufheben. Liefert true, solange jemand das Stück heranzieht: Dann verschwindet es nicht.
function pickupPulled(s, pk) {
  if (pk.price || !AUTO_TAKE.includes(pk.kind)) return false;
  for (const p of s.players) {
    if (!p.alive) continue;
    const st = playerStats(p);
    if (!canTake(p, pk, st)) continue;
    const dx = p.x - pk.x, dy = p.y - pk.y, d = Math.hypot(dx, dy) || 1;
    if (d < p.r + 5) {
      let got = null;
      if (pk.kind === 'coin') { const v = coinOf(s.floor).value; for (const q of s.players) if (q.alive && !q.gone) q.coins += v; s.stats.players[p.id].coins += v; }   // Kupfer 1 bis Rubin 4; jeder lebende Spieler bekommt sie, die Statistik zählt sie dem Sammler
      else if (HEARTS[pk.kind]) {
        const heal = Math.min(HEARTS[pk.kind], st.maxHp - p.hp);
        p.hp += heal;
        if (pk.kind === 'goldheart') { got = { heal, blue: Math.floor(HEARTS.goldheart - heal) }; p.blue += got.blue; }   // was nicht mehr passt, wird blau
      } else if (pk.kind === 'blueheart') p.blue++;
      else if (pk.kind === 'totem') p.totem = 1;
      else p.keys++;
      pk.dead = true;
      s.events.push({ t: 'pickup', pid: p.id, kind: pk.kind, x: pk.x, y: pk.y, ...got });
      return true;
    }
    if (d < 42 * st.magnet) { pk.x += (dx / d) * 2.2; pk.y += (dy / d) * 2.2; return true; } // Magnet
  }
  return false;
}

// ---------------------------------------------------------------- Tick

export function step(s, inputs = []) {
  s.events = [];
  if (s.status !== 'playing') return s;
  s.tick++;
  if (s.room.count > 0) {                                 // Countdown: alle stehen still, man kann nur zielen (umschauen)
    const n = --s.room.count;
    for (const p of s.players) updatePlayer(s, p, inputs[p.id] && { ...inputs[p.id], mx: 0, my: 0, dash: false, fire: false, interact: false });
    if (n % COUNTDOWN.step === 0) s.events.push({ t: 'count', n: n / COUNTDOWN.step });
    return s;
  }
  let waiting = 0;
  for (const p of s.players) if (updatePlayer(s, p, inputs[p.id])) waiting++;
  const advance = waiting > 0 && waiting >= s.players.filter(p => p.alive).length;   // Gefallene kommen so mit
  updateRun(s);
  updateSwarm(s);
  updateWaves(s);
  updateTreasure(s);
  updateBelt(s);
  updateDance(s);
  updateEnemies(s);
  updateBullets(s);
  updateHazards(s);
  tickGear(s.room, (i, g) => runGear(s, i, g));
  updatePickups(s);
  s.enemies = s.enemies.filter(e => !e.dead);
  s.bullets = s.bullets.filter(b => !b.dead);
  s.pickups = s.pickups.filter(p => !p.dead);

  if (!s.room.cleared && s.enemies.length === 0 && s.room.left <= 0 && !moreWaves(s.room) && !moreDance(s.room)) {
    s.room.cleared = true; s.stats.rooms++;
    openDoor(s);
    s.events.push({ t: 'clear', type: s.room.type, next: s.room.next });
  }
  if (advance && s.status === 'playing') {
    if (isRun(s.room.type) || (s.room.type === 'treasure' && s.room.left > 0)) s.stats.rooms++;
    if (s.room.next === 'win') { endRun(s, 'won'); return s; }
    s.roomIndex++;
    if (s.roomIndex >= s.plan.length) { s.roomIndex = 0; s.floor++; s.plan = planFloor(s.seed, s.floor, diffOf(s).rooms); }
    enterRoom(s);
  }
  return s;
}
