// Lexikon: Inhalte und kleine Spielszenen zu jedem Eintrag. Kein DOM (die Ansicht steht in lexikon-view.js).
// Die Szenen rechnet die echte Spiellogik: Was im Lexikon zu sehen ist, verhält sich wie im Spiel.
// Werte kommen aus data.js; nur Beschreibungen, die es dort nicht gibt, stehen hier.
import { TILE, COLS, W, H, T, WEAPONS, ARTIFACTS, UPGRADES, UPGRADE_MAX, ENEMIES, GEAR, FURNITURE, THEMES, altOf, CHARACTERS, MAZE, SWARM, WAVES, TREASURE, BELT, FLICKER, SHOP_PRICES, SPECIALS, MELEE, PIGGY, LOOT_LIFE, HEARTS, COINS, toughness, FLOORS, PLAYER_ENEMIES, BOSS_CROWD } from '../sim/data.js';
import { createGame, step, spawnEnemy, newPlayer, DASH_TICKS, DASH_CD } from '../sim/game.js';
import { weaponStats, weaponDps, playerStats } from '../sim/stats.js';
import { botInput } from '../sim/bot.js';
import { gearPress } from '../sim/gear.js';

const num = v => String(Math.round(v * 10) / 10).replace('.', ',');
const sec = ticks => num(ticks / 60);
const CX = W / 2, CY = H / 2;

// ---------------------------------------------------------------- Szenen

// Eine Szene: { s: Spielzustand, cam: { x, y, w, h }, tick(), labels?, meters? }. Seitenverhältnis immer 5:3.
const HALL = { small: [8, 5], big: [12, 7], boss: [16, 9] };   // freie Kacheln; außen herum Wand

function hall(size, { chars = ['polster'], theme = 'living', seed = 7 } = {}) {
  const [c, r] = HALL[size], s = createGame({ seed, chars });
  s.room.tiles = s.room.tiles.map((t, i) => {
    const x = i % COLS, y = Math.floor(i / COLS);
    if (x >= 15 - c / 2 && x < 15 + c / 2 && y >= 8 - (r - 1) / 2 && y <= 8 + (r - 1) / 2) return T.FLOOR;
    return t === T.DOOR ? t : T.WALL;
  });
  Object.assign(s.room, { theme, type: 'combat', furni: [], cleared: false, left: Infinity, guaranteed: [] });   // left: der Raum endet nie; keine Beute
  s.enemies = []; s.pickups = []; s.props = [];
  for (const p of s.players) { p.x = CX; p.y = CY; p.invuln = 0; }
  const w = (c + 1) * TILE, h = w * 0.6;
  return { s, cam: { x: CX - w / 2, y: CY - h / 2, w, h }, half: c * TILE / 2, halfH: r * TILE / 2, theme };
}
const heal = s => { for (const p of s.players) p.hp = playerStats(p).maxHp; };
const add = (s, kind, x, y, extra) => {
  const e = spawnEnemy(s, kind, x, y, { summoned: true, spawnT: 18, ...extra });
  if (e.dup) (s.room.doubles ||= {})[e.id & 0xFFFF] = e.dup;
  return e;
};
const nearest = (s, p) => s.enemies.reduce((b, e) => (!b || Math.hypot(e.x - p.x, e.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? e : b), null);
const aimAt = (s, p) => { const e = nearest(s, p); return e ? Math.atan2(e.y - p.y, e.x - p.x) : 0; };
// Läuft eine Ellipse um die Mitte, damit Gegner etwas zum Verfolgen haben
const round = (p, t, rx, ry, pace = 55) => {
  const x = CX + Math.cos(t / pace) * rx - p.x, y = CY + Math.sin(t / pace) * ry - p.y, l = Math.max(12, Math.hypot(x, y));
  return { mx: x / l, my: y / l };
};

const AROUND = ['ring', 'keys', 'dual', 'mop', 'cuckoo'];                  // Gegner von beiden Seiten
const IN_LINE = ['needle', 'boom', 'mega', 'plate', 'flame', 'wave', 'laser'];   // hintereinander, zeigt den Durchschlag
// Auch für die Vorschau im Waffenschild (render.js): setup richtet die Figur ein, etwa mit Verbesserungen.
export function weaponScene(id, setup, line) {
  const w = WEAPONS[id], far = w.range >= 200 || w.bounce || w.orbit, sc = hall(far ? 'big' : 'small'), { s, half } = sc, p = s.players[0];
  const around = AROUND.includes(id);
  p.weapon = id; if (!around) p.x = CX - half + 14;
  if (id === 'soul') p.x = CX + half - 46;                // nah an der Wand: dann steht die Figur im Umkreis der Explosion
  if (setup) setup(p);
  let wait = 0, dodge = 0, side = 1;
  sc.tick = () => {
    heal(s);
    if (id === 'soul') p.hp -= 0.5;                      // damit man die Heilung sieht
    if (!s.enemies.length && --wait <= 0) {
      const right = CX + half - 12;
      if (around) [[-1, -0.5], [1, 0.5], [1, -0.6], [-1, 0.6]].forEach(([a, b]) => add(s, 'crawler', CX + a * (half - 12), CY + b * 30));
      else if (line || IN_LINE.includes(id)) for (const k of [0, 1, 2]) add(s, 'crawler', right - k * 17, CY);
      else if (id === 'plunger') for (const k of [-1, 1]) add(s, 'spitter', right, CY + k * 16);   // hält Abstand: so sieht man das Heranziehen
      else for (const k of [-1, 0, 1]) add(s, 'crawler', right - Math.abs(k) * 10, CY + k * 20);
      wait = 40;
    }
    let aim = aimAt(s, p);
    if (id === 'homing') aim += Math.sin(s.tick / 40) * 0.8;   // absichtlich daneben: die Kugel lenkt selbst
    if (id === 'bouncer') aim = 0.75;
    const e = nearest(s, p);
    if (e && Math.hypot(e.x - p.x, e.y - p.y) < 12 && dodge < -30) { dodge = 30; side = p.x < CX ? 1 : -1; }   // sitzt sie auf der Figur, geht jeder Schuss daneben: zur anderen Seite laufen
    const run = id === 'keys' ? round(p, s.tick * 1.5, half - 34, 32) : id === 'soul' ? { mx: Math.max(-1, Math.min(1, (CX + half - 46 - p.x) / 8)) } : --dodge > 0 ? { mx: side } : {};   // die Schlüssel kreisen weiter außen: hier wird gelaufen
    step(s, [{ ...run, aim, fire: s.enemies.some(e => e.spawnT <= 0) }]);
  };
  return sc;
}

const GROUP = { crumb: 3, crawler: 2, buzzer: 2 };
function monsterScene(kind, theme, setup) {
  const sc = hall(kind === 'spitter' || kind === 'double' ? 'big' : 'small', { theme }), { s, half, halfH } = sc, p = s.players[0];
  p.x = CX - half + 20;
  const shoots = kind === 'splitter' || kind === 'double';
  if (setup) setup(p);
  let wait = 0;
  sc.tick = () => {
    heal(s);
    if (!s.enemies.length && --wait <= 0) {
      for (let k = 0; k < (GROUP[kind] || 1); k++)
        add(s, kind, CX + (p.x < CX ? 1 : -1) * (half - 16), CY + (k - (GROUP[kind] || 1) / 2 + 0.5) * 18, kind === 'double' ? { dup: { pid: 0, char: 'polster', weapon: 'pistol' } } : {});
      wait = 45;
    }
    step(s, [{ ...round(p, s.tick, half - 22, halfH - 14, half / 2), aim: aimAt(s, p), fire: shoots && s.tick % 90 < 60 && s.enemies.some(e => e.spawnT <= 0) }]);
  };
  return sc;
}

function bossScene(kind, theme) {
  const sc = hall('boss', { theme: theme.id }), { s } = sc, p = s.players[0];
  p.y = CY + 45;
  const e = add(s, kind, CX, CY - 30);
  sc.tick = () => {
    heal(s);
    if (s.tick % 1800 === 900) e.hp = Math.round(e.maxHp * 0.45);   // zweite Hälfte: so kämpft er mit weniger als halbem Leben
    if (s.tick % 1800 === 0) e.hp = e.maxHp;
    step(s, [{ ...round(p, s.tick, 95, 48), aim: aimAt(s, p) }]);
  };
  return sc;
}

// Vergleich: oben eine Figur ohne, unten dieselbe mit der Verschlechterung oder der Verbesserung
const give = (p, id) => { (ARTIFACTS[id] ? p.artifacts : p.upgrades).push(id); };
function compareScene(id, what, setup) {
  const reachTest = { breath: 144, scope: 126 }[id];         // Abstand der Zielscheibe, den nur eine der beiden Figuren schafft
  const sc = hall(reachTest ? 'big' : 'small', { chars: ['polster', 'polster'] }), { s, half } = sc, dir = [1, 1];
  if (id === 'scope') for (const p of s.players) p.weapon = 'shotgun';
  give(s.players[1], id);
  if (setup) setup(s.players[1]);
  const left = CX - half + 12, right = CX + half - 12, lane = [CY - 20, CY + 20];
  s.players.forEach((p, i) => { p.x = left; p.y = lane[i]; });
  sc.labels = [{ x: CX, y: CY - 35, text: 'ohne' }, { x: CX, y: CY + 5, text: 'mit' }];
  const count = [0, 0];                                      // Sprints: jede sprintet, sobald sie wieder kann; Zähler und Ladebalken zeigen den Unterschied
  if (what === 'dash') sc.meters = [{}, {}];
  sc.tick = () => {
    heal(s);
    if (what === 'dash' && s.tick % 600 === 0) count.fill(0);
    if (what === 'shoot') lane.forEach((y, i) => {          // Zielscheiben: bleiben stehen, damit man den Unterschied sieht
      if (!s.enemies.some(e => e.lane === i)) add(s, 'crawler', reachTest ? left + reachTest : CX + 34, y, { lane: i, hp: 12, maxHp: 12 });
    });
    if (what === 'coins' && s.tick % 60 === 0 && s.pickups.length < 14)
      for (const y of lane) s.pickups.push({ id: s.nextId++, kind: 'coin', x: CX + ((s.tick / 60 * 37) % 90) - 45, y, vx: 0, vy: 0 });
    step(s, s.players.map((p, i) => {
      if (what === 'shoot') return { aim: 0, fire: true };
      if (p.x > right) dir[i] = -1; else if (p.x < left) dir[i] = 1;
      return { mx: dir[i], my: Math.max(-1, Math.min(1, (lane[i] - p.y) / 8)), aim: dir[i] > 0 ? 0 : Math.PI, dash: what === 'dash' && p.dashCd <= 1 && !p.prevDash };
    }));
    if (what === 'dash') s.players.forEach((p, i) => {
      const st = playerStats(p);
      if (p.dashT === DASH_TICKS) count[i]++;
      sc.labels[i].text = `${i ? 'mit' : 'ohne'}: ${count[i]} ${count[i] === 1 ? 'Sprint' : 'Sprints'}`;
      sc.meters[i] = { x: p.x, y: p.y + 11, k: st.noDash ? 0 : 1 - p.dashCd / Math.round(DASH_CD * st.dashCd) };
    });
    for (const e of s.enemies) { e.x = e.hx; e.y = e.hy; }
  };
  return sc;
}

function coinsScene(id) {                                    // Magnetgürtel: Münzen fliegen von weit her
  const sc = hall('big'), { s } = sc, p = s.players[0];
  give(p, id);
  sc.tick = () => {
    if (s.tick % 40 === 0) { const a = s.tick * 0.7; s.pickups.push({ id: s.nextId++, kind: 'coin', x: CX + Math.cos(a) * 80, y: CY + Math.sin(a) * 42, vx: 0, vy: 0 }); }
    step(s, [{ ...round(p, s.tick, 34, 16), aim: 0 }]);
  };
  return sc;
}

function ramScene(id) {
  const sc = monsterScene('crawler', 'living', p => give(p, id)), { s } = sc, p = s.players[0];
  const tick = sc.tick; let cool = 60;
  sc.tick = () => {
    const e = nearest(s, p), d = e ? Math.hypot(e.x - p.x, e.y - p.y) : 999;
    if (--cool > 0 || d > 40 || e.spawnT > 0) return tick();
    heal(s); cool = 70;
    step(s, [{ mx: (e.x - p.x) / d, my: (e.y - p.y) / d, aim: aimAt(s, p), dash: true }]);
  };
  return sc;
}

function pillowScene(id) {
  const sc = monsterScene('crawler', 'living', p => give(p, id)), { s } = sc, tick = sc.tick;
  s.players[0].shield = 1;
  sc.tick = () => { if (s.tick % 240 === 0) s.players[0].shield = 1; tick(); };   // im Spiel lädt er erst im nächsten Raum neu
  return sc;
}

function springScene(id) {                                   // vierfach, damit man das Abprallen oft genug sieht
  const sc = monsterScene('popper', 'kitchen', p => { for (let k = 0; k < 4; k++) give(p, id); });
  sc.labels = [{ x: CX, y: CY + 35, text: '4 × gesammelt' }];
  return sc;
}

// Ein echter Raum, in dem der Test-Bot spielt. Die Kamera folgt ihm, bei view 'all' ist der ganze Raum zu sehen,
// bei 'pan' fährt sie langsam an der Rückwand entlang und zeigt die Einrichtung.
function roomScene(type, floor = 1, view = 'follow', seed = 11, alt = 0) {
  const sc = { cam: view === 'pan' ? { x: 0, y: 0, w: 220, h: 132 } : { x: 0, y: 0, w: 300, h: 180 }, pan: view === 'pan' };
  let at = 0;
  let start = 0;
  const fresh = () => {
    const s = createGame({ seed: seed + start++, floor, alt });
    if (s.room.type !== type) {
      s.plan = ['combat', type, 'combat', 'shop', 'boss'];
      s.roomIndex = 0; s.room.type = 'combat'; s.room.cleared = true; s.room.left = 0; s.enemies = []; s.players[0].y = 0;
      step(s, []);
    }
    if (type === 'shop') { s.players[0].artifacts = ['lead']; s.players[0].coins = 60; }
    s.events = [];
    sc.s = s; sc.index = s.roomIndex;
  };
  const follow = () => {
    const c = sc.cam, p = sc.s.players[0];
    if (view === 'pan') { c.x = (W - c.w) * (0.5 - 0.5 * Math.cos(at++ / 260)); return; }
    if (view === 'all') return Object.assign(c, { x: 0, y: (H - W * 0.6) / 2, w: W, h: W * 0.6 });
    c.x = Math.max(0, Math.min(W - c.w, p.x - c.w / 2)); c.y = Math.max(0, Math.min(H - c.h, p.y - c.h / 2));
  };
  sc.tick = () => {
    heal(sc.s);
    step(sc.s, [botInput(sc.s, sc.s.players[0])]);
    if (sc.s.roomIndex !== sc.index || sc.s.status !== 'playing' || sc.s.tick > 2400) fresh();
    follow();
  };
  fresh(); follow();
  return sc;
}

// Ein Möbel an der Rückwand einer kleinen Halle. Die Figur läuft davor herum und benutzt es, sobald es bereit ist.
function gearScene(kind, theme) {
  const sc = hall('big', { theme, seed: 3 }), { s, half } = sc, p = s.players[0], [w] = FURNITURE[kind], def = GEAR[kind];
  const col = 15 - Math.ceil(w / 2), fx = def.like || kind, row = fx === 'barrel' || def.once ? 7 : 5, gx = (col + w / 2) * TILE, front = (row + FURNITURE[kind][1]) * TILE + 7;
  for (let y = 0; y < FURNITURE[kind][1]; y++) for (let x = 0; x < w; x++) s.room.tiles[(row + y) * COLS + col + x] = T.ROCK;
  s.room.furni = [[kind, col, row]]; s.room.gear = {};
  p.x = gx; p.y = front; p.weapon = 'pistol';
  if (row === 5) sc.cam.y -= 10;                           // Möbel an der Wand ragen nach oben
  let wait = 0, idle = 0;
  sc.tick = () => {
    const g = s.room.gear[0];
    if (def.heal) p.hp = g ? p.hp : 2; else heal(s);
    p.invuln = 2;
    if (!def.once && !s.enemies.length && --wait <= 0) {
      for (const k of [-1, -0.45, 0.45, 1]) add(s, fx === 'shower' ? 'spitter' : 'crawler', Math.max(CX - half + 12, Math.min(CX + half - 12, gx + k * 80)), CY + 38, fx === 'shower' ? { hp: 60, maxHp: 60 } : {});
      wait = 60;
    }
    idle = g && g.t <= 0 ? idle + 1 : 0;
    if (idle > (def.boost ? 420 : 150)) { s.room.gear = {}; s.pickups = []; idle = 0; }   // im Spiel dauert das Nachladen länger
    const close = s.enemies.some(e => e.spawnT <= 0 && Math.hypot(e.x - gx, e.y - s.room.furni[0][2] * TILE) < 75);
    if (!(close || fx === 'shower' || def.heal || def.boost)) p.standT = 0;   // erst angehen, wenn sich Gegner nähern
    step(s, [{ mx: Math.max(-1, Math.min(1, (gx - p.x) / 8)), my: Math.max(-1, Math.min(1, (front - p.y) / 8)), aim: s.enemies.length ? aimAt(s, p) : Math.PI / 2,
      fire: !!def.boost || (fx === 'tv' && !!g), interact: s.tick % 60 === 30 && !g && def.once === 'piece' }]);
  };
  return sc;
}

// ---------------------------------------------------------------- Inhalte

const starters = id => Object.values(CHARACTERS).filter(c => c.weapon === id).map(c => c.name);
const POLSTER = { char: 'polster', artifacts: [], upgrades: [] };

function weaponEntry(id) {
  const w = WEAPONS[id], st = weaponStats(POLSTER, id), start = starters(id);
  return {
    id, name: w.name, text: w.how, scene: () => weaponScene(id),
    facts: [['Schaden', st.count > 1 ? `${st.count} × ${num(st.dmg)}` : num(st.dmg)], ['Schüsse/s', num(st.rate)], ['Reichweite', Math.round(st.range)], ['Schaden/s', num(weaponDps(POLSTER, id))]],
    tags: [...(start.length ? [{ text: 'Startwaffe: ' + start.join(', '), tone: 'blue' }] : []), ...(w.price ? [{ text: w.price + ' Münzen', tone: 'gold' }] : []), ...(w.own ? [{ text: 'Nicht zu kaufen', tone: 'gold' }] : [])],
  };
}

// Figuren: jede schießt in einer kleinen Halle mit ihrer Startwaffe. Werte ohne Verbesserungen, Schaden und Tempo im Vergleich zu Polster.
const heroScene = id => weaponScene(CHARACTERS[id].weapon, p => { const x = p.x, y = p.y; Object.assign(p, newPlayer(0, id), { x, y }); });
function heroEntry(id) {
  const c = CHARACTERS[id], st = playerStats({ ...POLSTER, char: id }), rel = v => (v === 1 ? 'normal' : (v > 1 ? '+' : '−') + Math.round(Math.abs(v - 1) * 100) + '\u00a0%');
  return { id, name: c.name, text: c.desc.replaceAll(' %', '\u00a0%'), scene: () => heroScene(id),
    facts: [['Herzen', c.hp], ['Tempo', rel(st.speed)], ['Schaden', rel(st.damage)]],
    tags: [{ text: 'Startwaffe: ' + WEAPONS[c.weapon].name, tone: 'blue' }, ...(c.coins ? [{ text: c.coins + ' Münzen', tone: 'gold' }] : []), ...(c.keys ? [{ text: '1 Schlüssel', tone: 'gold' }] : [])] };
}

const compare = what => id => compareScene(id, what);
const badge = b => () => ({ badge: b, tick() {} });
const SKILL_SCENE = {
  lead: compare('run'), dull: compare('shoot'), bag: compare('coins'), glass: badge({ icon: 'heart', text: '−1' }), shake: compare('shoot'),
  fog: id => monsterScene('spitter', 'living', p => give(p, id)), slow: compare('shoot'), curse: badge({ icon: 'heart', cross: true }),
  socks: compare('run'), brood: id => weaponScene('pistol', p => give(p, id)), cramp: compare('dash'),
  breeze: id => monsterScene('spitter', 'cellar', p => give(p, id)), usury: badge({ icon: 'coin', text: '× 2' }), skin: badge({ icon: 'shield', cross: true }),
  breath: compare('shoot'), moth: badge({ icon: 'coin', text: '−1' }), lure: badge({ icon: 'enemy', text: '+2' }),
  satchel: compare('dash'), pockets: id => compareScene(id, 'run', p => { p.coins = 90; }), toll: badge({ icon: 'coin', text: '−5' }),
  hyper: id => monsterScene('crawler', 'living', p => give(p, id)),
  clover: badge({ icon: 'coins', text: '+20' }), trefoil: badge({ icon: 'coins', text: '−50' }),
  drill: id => weaponScene('pistol', p => give(p, id), true), bang: id => monsterScene('crawler', 'living', p => { give(p, id); p.weapon = 'swat'; }), shoes: compare('dash'),
  swift: compare('run'), sharp: compare('shoot'), heart: badge({ icon: 'heart', text: '+1' }), rapid: compare('shoot'), scope: compare('shoot'),
  extra: compare('shoot'), leech: badge({ icon: 'enemy', text: '× 15', then: 'heart' }), magnet: coinsScene, pillow: pillowScene, ram: ramScene,
  spring: springScene,
};
// Fundstücke: was man im Vorbeigehen aufhebt (die Kennung ist zugleich das Sinnbild im Renderer)
const FINDS = [
  ['coins', 'Münzen', `Je zwei Ebenen eine edlere Sorte, die mehr zählt: ${COINS.map((c, i) => `${c.name.replace('münze', '')} auf Ebene ${i * 2 + 1}–${i < COINS.length - 1 ? i * 2 + 2 : FLOORS} (${c.value})`).join(', ')}. Zu mehreren gehören sie allen: Wer eine aufhebt, bringt sie jedem, der gerade lebt. Ausgeben kann jeder seine eigenen beim Händler. Fallen gelassene verschwinden nach ${LOOT_LIFE.coin.time / 60} Sekunden.`, { icon: 'coin', text: '1–4' }],
  ['redheart', 'Herz', 'Heilt ein Herz. Bei vollen Herzen bleibt es liegen.', { icon: 'heart', text: '+1' }],
  ['goldheart', 'Goldenes Herz', `Selten. Heilt ${HEARTS.goldheart} Herzen auf einmal. Was über deine vollen Herzen hinausgeht, bekommst du als blaue Herzen.`, { icon: 'goldheart', text: '+' + HEARTS.goldheart }],
  ['blueheart', 'Blaues Herz', 'Kommt hinter deine normalen Herzen und fängt einen ganzen Treffer ab, dann ist es weg. Du kannst beliebig viele sammeln, heilen lassen sie sich nicht.', { icon: 'blueheart', then: 'shield' }],
  ['totem', 'Totem', 'Sehr selten. Wirst du ausgeknockt, stehst du sofort mit vollen Herzen wieder auf und bist kurz unverwundbar. Du kannst nur eines tragen.', { icon: 'totem', then: 'heart' }],
].map(([id, name, text, b]) => ({ id, icon: 'find', name, text, scene: badge(b), facts: [], tags: [] }));
const skillEntry = (id, def, tag) => ({ id, icon: ARTIFACTS[id] ? 'artifact' : 'upgrade', name: def.name, text: def.desc.replaceAll(' %', '\u00a0%') + '.', scene: () => SKILL_SCENE[id](id), facts: [], tags: [tag] });

const MONSTER_TEXT = {
  crawler: 'Krabbelt in Schlangenlinien auf dich zu. Einzeln harmlos, im Rudel lästig. Rückwärts laufen und schießen.',
  buzzer: 'Fliegt über Möbel hinweg und explodiert, sobald sie dich erreicht. Schon ein Treffer oder zwei erledigen sie – lass sie nicht heran.',
  spitter: 'Hält Abstand und schießt Stacheln auf dich. Nie lange stehen bleiben, hinter Möbeln bist du sicher.',
  charger: 'Kündigt sich mit einer roten Linie an und rast dann geradeaus. Zur Seite ausweichen und danach zuschlagen.',
  splitter: 'Langsam und zäh. Besiegst du ihn, zerfällt er in zwei flinke Teigkrümel.',
  crumb: 'Klein und schnell, dafür hält er kaum etwas aus.',
  popper: 'Hüpft ruckartig umher und platzt regelmäßig in sechs Körner rundum. Aus der Ferne sind die Lücken größer.',
  double: 'Eine dunkle Kopie von dir, mit deinem Charakter und deiner Waffe. Hält Abstand und sprintet zur Seite, zielt aber nicht ganz genau.',
  nest: 'Steht fest und brütet immer neue Knallmotten aus. Lässt sich nicht wegschieben. Zerstöre es zuerst, sonst nimmt der Schwarm kein Ende.',
  spook: 'Schwebt herum, verblasst und taucht dicht neben dir wieder auf, dann schießt es einen Dreierfächer. Solange es blass ist, berührt es dich nicht.',
  bubble: 'Treibt langsam auf dich zu. Platzt sie, fliegen sechs Spritzer rundum – also lieber aus der Ferne zerschießen.',
  shaker: 'Steht fest und streut nach jeder Pause eine drehende Doppelspur aus Pfefferkörnern. Lauf mit der Drehung und greif in der Pause an.',
  sock: 'Duckt sich kurz und springt dann mit einem Satz auf dich zu. Einen Schritt zur Seite, und sie landet daneben.',
  pile: 'Langsam und zäh. Wirft Sockenknäuel auf den markierten Kreis und entlässt zwei Stinkesocken, wenn er besiegt ist.',
  piggy: 'Greift nicht an, sondern flieht vor dir. Bei Treffern fallen Münzen heraus, besiegt lässt es eine Verbesserung fallen. Nach kurzer Zeit blinkt es und türmt.',
};
const TONE = { home: 'blue', loot: 'gold' };
const coins = def => `${def.coins[0]}–${def.coins[1]} Münzen`;
function monsterEntry(id) {
  const def = ENEMIES[id], home = THEMES.filter(t => t.pool.flat().includes(id));
  const special = { double: 'double', nest: 'nest', spook: 'haunt', bubble: 'bubble', shaker: 'pepper', sock: 'laundry', pile: 'laundry', piggy: 'piggy' }[id];
  const where = [special && 'Spezialraum ' + ROOM_TEXT[special][0], home.length === THEMES.length ? 'überall' : home.map(t => t.name).join(', ')].filter(Boolean).join(', ') || 'beim Teigklops';
  return { id, name: def.name, text: MONSTER_TEXT[id], scene: () => monsterScene(id, home.length ? home[0].id : 'living'),
    facts: [['Leben', def.hp], ['Tempo', def.speed < 0.7 ? 'langsam' : def.speed < 1.1 ? 'mittel' : 'schnell']], tags: [{ text: where, tone: TONE.home }, { text: coins(def), tone: TONE.loot }] };
}

const BOSS_TEXT = {
  boss: 'Schießt Kugelkränze und Dreierschüsse auf dich und ruft Knallmotten zu Hilfe. Such die Lücken im Kranz, die Möbel geben Deckung.',
  toaster: 'Wechselt zwischen einer drehenden Kugelspirale und Toast-Hagel. Lauf mit der Spirale im Kreis und verlass die markierten Felder, bevor es einschlägt.',
  duck: 'Springt dorthin, wo du gerade stehst, und spritzt beim Landen Kugeln rundum. Danach schwenkt er einen Wasserstrahl. Bleib in Bewegung.',
  washer: 'Rast an der roten Linie entlang durch den Raum und prallt von den Wänden ab. Danach schleudert er Kugelarme, erst in die eine, dann in die andere Richtung.',
};
Object.assign(BOSS_TEXT, {
  teddy: 'Nimmt an der roten Linie Anlauf und wirft sich quer durch den Raum, beim Aufprall fliegen Fetzen rundum. Danach regnet es Bauklötze auf die roten Kreise.',
  gnome: 'Pflanzt einen Kreis aus Knallpilzen um einen Spieler, die der Reihe nach platzen: raus aus dem Kreis. Danach läuft er seitlich um dich herum und wirft Fächer.',
  ghost: 'Verblasst, taucht dicht neben einem Spieler wieder auf und schießt einen Kranz. Solange er blass ist, tut seine Berührung nicht weh; treffen kannst du ihn trotzdem. Danach dreht er eine Spuk-Spirale, die zur Halbzeit die Richtung wechselt.',
  magnet: 'Zieht alle Spieler zu sich heran und stampft dann auf: Lauf dagegen an oder sprinte, im Sprint zieht nichts. Danach schießt er schnelle Schraubensalven auf dich.',
  fishhead: 'Schwimmt um euch herum, zielt dann mit einer roten Linie und schießt quer durch den Raum, über alle Möbel hinweg. Wo er anhält, spritzt ein Kugelkranz. Danach bläst er langsame Blasenfächer hinter dir her.',
});
const BOSS_RAGE = {
  teddy: 'nimmt er zweimal Anlauf und wirft beim Bauklotz-Regen auch Dreierschüsse.', gnome: 'pflanzt er sieben Pilze, wirft Fünferfächer und ruft Knallmotten.',
  ghost: 'taucht er dreimal auf und dreht fünf Arme.', magnet: 'zieht er stärker und länger, und nach dem Stampfer fliegt ein dichter Kranz.',
  fishhead: 'schießt er zweimal hintereinander los, und seine Blasenfächer haben fünf statt drei Arme.',
  boss: 'wird er schneller und schießt dichtere Kränze.', toaster: 'dreht er drei Arme und der Hagel fällt dichter.',
  duck: 'springt er dreimal und spritzt auch nach hinten.', washer: 'prallt er öfter ab, hat vier Arme und ruft Staubmäuse.',
};
const bossEntry = (t, i) => {
  const def = ENEMIES[t.boss];
  return { id: t.boss, name: def.name, text: `${BOSS_TEXT[t.boss]} Unter halbem Leben ${BOSS_RAGE[t.boss]}`, scene: () => bossScene(t.boss, t),
    facts: [['Leben', t.last ? `${Math.round(def.hp * toughness(t.floor))}` : `${Math.round(def.hp * toughness(t.floor))}–${Math.round(def.hp * toughness(t.floor + 1))}`]], tags: [{ text: t.last ? `Ebene ${t.floor}: ${t.name}` : `Ebene ${t.floor} oder ${t.floor + 1}: ${t.name}`, tone: TONE.home }, { text: coins(def), tone: TONE.loot }] };
};

const THEME_TEXT = {
  living: 'Hier geht es los, zwischen Sofa, Fernseher, Kamin und Bücherregal. Es warten Staubmäuse, dazu Kakteen und Saugroboter.',
  kitchen: 'Herd, Spüle, Kühlschrank und gedeckte Tische. Teig und platzender Mais: Hier fliegt viel durch die Luft.',
  bath: 'Toilette, Badewanne, Dusche und Wäscheständer. Von allem etwas: schnelle Krümel und Knallmotten zwischen schießenden Gegnern.',
  cellar: 'Heizkessel, Werkbank, Weinregal und Einmachgläser. Kommt als Ebene 7 oder 8, kurz vor dem Schluss, mit sehr zähen Gegnern.',
};
Object.assign(THEME_TEXT, {
  kids: 'Hochbett, Spielzeugkiste, Bauklötze und Schaukelpferd. Gehört zu den ersten beiden Ebenen: flinke Krümel, hüpfender Mais und springende Stinkesocken zwischen dem Spielzeug.',
  garden: 'Grill, Rasensprenger, Planschbecken und Liegestühle. Draußen fliegt viel: Knallmotten, Seifenblasen und die Stacheln der Kakteen.',
  attic: 'Überseekoffer, Grammofon, Kleiderschrank und Umzugskartons. Staubig, eng gestellt und mit Gegnern aller Art, darunter Staubgespenster, die neben dir auftauchen.',
  garage: 'Werkbank, Kompressor, eine alte Rostlaube und Benzinkanister. Kommt als Ebene 7 oder 8, kurz vor dem Schluss, mit sehr zähen Gegnern.',
  sea: 'Die letzte Ebene, immer als neunte: Sand, Korallen, Seetang, ein Schiffswrack und eine Riesenmuschel, die heilt. Seifenblasen treiben zwischen den zähesten Gegnern des Laufs.',
});
export const ROOM_TEXT = {
  combat: ['Kampfraum', `Besiege alle Gegner, dann öffnet sich die Tür. Weiter geht es, wenn alle Spieler an der Tür stehen; direkt davor reicht. Kleine Sachen wie Kartons, Mehlsäcke oder Klopapier kannst du zerschießen, Truhen brauchen einen Schlüssel. Heb Münzen schnell auf: Sie verschwinden nach ${sec(LOOT_LIFE.coin.time)} Sekunden.`],
  shop: ['Trödelladen', `Einmal je Ebene. Links liegen sechs Waffen, in der Mitte sechs Verbesserungen, jedes Mal andere. Rechts gibt es zwei Herzen (je ${SHOP_PRICES.heart} Münzen) und einen Schlüssel (${SHOP_PRICES.key}). Der Händler kauft dem Team gleich beim Betreten alle Verschlechterungen ab: Jeder, der lebt, bekommt den vollen Betrag. An der Lampe steht danach, was er gekauft hat.`],
  maze: ['Labyrinth', `Im Dunkeln siehst du nur dein Umfeld. Finde den Ausgang auf der rechten Seite. Jeder Gegner bewacht sein Revier und lässt dich in Ruhe, wenn du Abstand hältst. Höchstens ${MAZE.maxHearts} Herzen tauchen unterwegs auf.`],
  lava: ['Der Boden ist Lava', 'Bleib auf den Inseln und Stegen. Mit dem Sprint kommst du über die Lava, wer darin steht, verliert ein Herz. Der Ausgang rechts ist offen.'],
  ice: ['Rutschpartie', 'Frisch gewischt: Du rutschst nach, die Gegner nicht. Dafür steht hier immer eine Truhe.'],
  swarm: ['Mottenalarm', `Halte ${sec(SWARM.time)} Sekunden durch, während immer neue Gegner kommen. Zur Belohnung gibt es viele Münzen und eine Verschlechterung zum Verkaufen.`],
  treasure: ['Schatzkammer', `${sec(TREASURE.time)} Sekunden lang regnet es Münzen. Geht rechtzeitig alle durch die Tür – sonst fällt sie zu und ihr sitzt mit Gegnern fest.`],
  belt: ['Fließband', `Der Boden schiebt dich und die Gegner, jede zweite Bahn andersherum. Alle ${sec(BELT.every)} Sekunden wechselt die Richtung. Im Sprint schiebt dich nichts.`],
  pillow: ['Kissenschlacht', 'Alle Spieler bekommen für diesen Raum dieselbe zufällige Waffe. Der letzte Gegner lässt sicher eine Verschlechterung fallen.'],
  flicker: ['Wackelkontakt', `Alle ${sec(FLICKER.period)} Sekunden geht das Licht aus, dann siehst du nur noch dein Umfeld. Merk dir, wo die Gegner stehen.`],
  double: ['Doppelgänger', 'Je Spieler eine dunkle Kopie mit seinem Charakter und seiner Waffe. Die letzte lässt sicher eine Verbesserung fallen.'],
  nest: ['Mottennester', 'Drei oder vier Nester brüten laufend Knallmotten aus. Erst wenn alle Nester zerstört sind, hört der Nachschub auf. Am Ende gibt es sicher eine Verschlechterung.'],
  haunt: ['Geisterstunde', 'Ein Raum voller Staubgespenster, die verblassen und neben dir wieder auftauchen. Bleib in Bewegung. Am Ende gibt es sicher eine Verschlechterung.'],
  bubble: ['Schaumparty', 'Viele Seifenblasen treiben auf dich zu, und jede platzt in sechs Spritzer. Zerschieß sie, solange sie weit weg sind. Am Ende gibt es sicher eine Verbesserung.'],
  pepper: ['Pfefferregen', 'Pfefferstreuer stehen fest im Raum und streuen drehende Kugelspuren. Nutze die Pausen und die Möbel als Deckung. Am Ende gibt es sicher eine Verbesserung.'],
  laundry: ['Waschtag', 'Wäscheberge werfen Sockenknäuel, Stinkesocken springen dich an. Aus jedem besiegten Wäscheberg hüpfen zwei weitere Socken. Am Ende gibt es sicher eine Verschlechterung.'],
  piggy: ['Schweinejagd', `Ein Sparschwein flieht vor dir. Jeder Treffer schüttelt Münzen heraus, besiegt lässt es eine Verbesserung fallen. Nach ${sec(PIGGY.time)} Sekunden türmt es. Der Raum ist geschafft, wenn die übrigen Gegner besiegt sind.`],
  waves: ['Ungebetene Gäste', `Gegner kommen in ${WAVES.min} bis ${WAVES.max + 1} Wellen, jede größer und von einer anderen Seite, die letzte von allen Seiten. Oben steht, welche gerade läuft. Ist eine besiegt, bleibt kurz Zeit zum Einsammeln. Am Ende gibt es sicher eine Verbesserung.`],
  dance: ['Tanzfläche', 'Keine Gegner, dafür Runden auf bunten Feldern. Mal heißt es „Auf Grün!“, mal leuchtet ein einzelnes Feld: Steh nach zwei, drei Sekunden darauf, sonst brennt es unter dir. Dazwischen saust eine Feuerwand durch den Raum, über die du sprintest. Jeder Treffer kostet ein Herz. Am Ende gibt es Münzen und sicher eine Verbesserung.'],
  brawl: ['Handgemenge', 'Jeder bekommt für diesen Raum eine zufällige Nahkampfwaffe, vom Nudelholz bis zur Fliegenklatsche. Schießen geht nicht: Lauf an den Kugeln vorbei und hau zu. Danach hast du deine eigene Waffe wieder. Am Ende gibt es sicher eine Verbesserung.'],
};
const roomEntry = (type, floor) => ({ id: type, name: ROOM_TEXT[type][0], text: ROOM_TEXT[type][1], scene: () => roomScene(type, floor, type === 'shop' || type === 'lava' ? 'all' : 'follow'), facts: [], tags: [] });
const BY_FLOOR = [...THEMES].sort((a, b) => a.floor - b.floor || a.alt - b.alt);
const themeEntry = (t, i) => ({ id: t.id, name: t.name, text: THEME_TEXT[t.id], scene: () => roomScene('combat', t.floor, 'pan', 20 + i, altOf(t)), facts: [],
  tags: [{ text: t.last ? `Ebene ${t.floor}, immer zuletzt` : `Ebene ${t.floor} oder ${t.floor + 1}`, tone: 'blue' }, { text: 'Endgegner: ' + ENEMIES[t.boss].name, tone: 'red' }] });

const gearHome = kind => THEMES.find(t => [...t.wall, ...t.free, ...t.bossSet.map(b => b[0])].includes(kind));
const gearEntry = kind => {
  const def = GEAR[kind], t = gearHome(kind);
  // Sinnbild vor dem Namen für Möbel, die heilen (Herz) oder Münzen geben (Münzen): auf einen Blick zu sehen
  const mark = def.heal ? 'redheart' : def.once === 'piece' ? 'coins' : null;
  return { id: kind, name: `${def.name}: ${def.does}`, text: def.desc + '.', scene: () => gearScene(kind, t.id), facts: [], ...(mark && { icon: 'find', iconId: mark }),
    tags: [{ text: t.name, tone: 'blue' }, { text: gearPress(kind) ? 'mit „Benutzen“' : 'geht von selbst an', tone: 'green' }, { text: def.once ? 'einmal je Raum' : `alle ${sec(def.cd)} s`, tone: 'gold' }] };
};

// Knöpfe über den Waffen. Jede Waffe steht in genau einer Gruppe (prüft der Test); „Fernkampf" fasst die letzten drei zusammen.
const STRAIGHT = ['pistol', 'smg', 'twin', 'burst', 'needle', 'bubble', 'tacker', 'laser'];
const SPREAD = ['shotgun', 'flame', 'ring', 'confetti', 'chili', 'dual', 'mega', 'marble', 'cuckoo', 'change', 'fries'];
const TRICK = ['bouncer', 'cannon', 'wave', 'homing', 'boom', 'rocket', 'mine', 'glue', 'spark', 'egg', 'plate', 'plunger', 'hose', 'sparkler', 'soul', 'beer', 'handball', 'mouse', 'brick', 'paint'];
const WEAPON_FILTERS = [
  { id: 'nahkampf', name: 'Nahkampf', hint: 'Schläge direkt um dich herum. Viel Wucht, aber du musst nah ran.', ids: MELEE },
  { id: 'fernkampf', name: 'Fernkampf', hint: 'Alles, was schießt, spritzt oder fliegt.', ids: [...STRAIGHT, ...SPREAD, ...TRICK] },
  { id: 'geradeaus', name: 'Geradeaus', hint: 'Schusswaffen, die genau dorthin schießen, wo du hinzielst.', ids: STRAIGHT, sub: true },
  { id: 'streuung', name: 'Streuung', hint: 'Schusswaffen, die in die Breite oder in mehrere Richtungen gehen. Gut gegen viele Gegner.', ids: SPREAD, sub: true },
  { id: 'spezial', name: 'Spezial', hint: 'Schusswaffen mit Trick: Sie lenken, prallen ab, explodieren, bremsen Gegner oder bleiben liegen.', ids: TRICK, sub: true },
];

// Kategorien aus ganzen Abschnitten: Name → die Überschriften, die dazugehören
const bySection = (sections, cats) => cats.map(([id, name, ...titles]) => ({ id, name, ids: sections.filter(s => titles.includes(s.title)).flatMap(s => s.entries.map(e => e.id)) }));
const of = (data, skip = () => false) => Object.keys(data).filter(id => !skip(data[id]));
export const PAGES = [
  { id: 'charaktere', name: 'Charaktere', sub: 'Wen du spielen kannst', cover: 'smutje', sections: [
    { intro: 'Vor dem Start wählt jeder seinen Charakter. Sie unterscheiden sich in Herzen, Startwaffe und einer Besonderheit. Die Farbe hängt vom Spielerplatz ab.', entries: of(CHARACTERS).map(heroEntry) }] },
  { id: 'waffen', name: 'Waffen', sub: 'Womit du kämpfst', cover: 'rocket', filters: WEAPON_FILTERS, sections: [
    { intro: 'Du trägst immer eine Waffe. Neue gibt es beim Händler und in Truhen. Zur Reichweite: Ein Raum ist 480 breit. Schaden/s gilt für einen einzelnen Gegner aus der Nähe; wer rundum oder durch Gegner hindurch trifft, schafft gegen Gruppen mehr.', entries: of(WEAPONS, w => w.part).map(weaponEntry) }] },
  { id: 'faehigkeiten', name: 'Fähigkeiten', sub: 'Verbesserungen, Verschlech\u00adterungen und Fundstücke', cover: 'extra', sections: [
    { title: 'Verbesserungen', intro: `Helfen dir bis zum Ende des Laufs. Jede kannst du bis zu ${UPGRADE_MAX}× haben, dann summiert sich die Wirkung (${Object.values(UPGRADES).filter(u => u.max).map(u => u.name + ' nur ' + u.max + '×').join(', ')}). Es gibt sie beim Händler, in Truhen und vom Endgegner.`,
      entries: of(UPGRADES).map(id => skillEntry(id, UPGRADES[id], { text: UPGRADES[id].price + ' Münzen', tone: 'green' })) },
    { title: 'Verschlechterungen', intro: `Schwächen das ganze Team, solange ihr sie tragt. Beim Händler werden sie zu Geld, und zwar für jeden Spieler, der lebt. Liegt eine am Boden, bleibt sie dort, bis jemand sie aufhebt.`,
      entries: of(ARTIFACTS).map(id => skillEntry(id, ARTIFACTS[id], { text: 'bringt ' + ARTIFACTS[id].value + ' Münzen', tone: 'purple' })) },
    { title: 'Fundstücke', intro: 'Meist lassen Gegner sie fallen. Du hebst sie im Vorbeigehen auf. Herzen und Totem gehören nur dir, Münzen bekommen alle, die leben.', entries: FINDS }] },
  { id: 'monster', name: 'Monster', sub: 'Wer dir im Weg steht', cover: 'crawler', sections: [
    { intro: `Mit jeder Ebene halten alle mehr aus. Die Werte gelten für Ebene 1 und die Schwierigkeit Leicht. Je weiterer Spieler kommen ${Math.round(PLAYER_ENEMIES * 100)} % mehr Gegner, die aber nichts fallen lassen.`, entries: of(ENEMIES, e => e.boss).map(monsterEntry) }] },
  { id: 'bosse', name: 'Endgegner', sub: 'Am Ende jeder Ebene', cover: 'duck', sections: [
    { intro: `Jede Ebene endet mit einem Endgegner. In einem Lauf triffst du auf alle neun; sind sie besiegt, hast du gewonnen. Je zwei tauschen von Lauf zu Lauf die Reihenfolge, der Fischkopf wartet immer zuletzt. Zu mehreren halten sie mehr aus (${Math.round(BOSS_CROWD.hp * 100)} % je weiterem Spieler) und schießen zwischendurch auch auf alle, die sie gerade nicht verfolgen.`, entries: BY_FLOOR.map(bossEntry) }] },
  { id: 'level', name: 'Level', sub: 'Ebenen und Räume', cover: 'lava', sections: [
    { title: 'Ebenen', intro: 'Ein Lauf führt durch alle neun Ebenen, jede mit drei Räumen (auf Schwer vier, auf Unmöglich fünf), einem Laden und einem Endgegner. Je zwei benachbarte tauschen von Lauf zu Lauf die Reihenfolge, die Unterwasserwelt kommt immer zuletzt. Das Schild über der Tür zeigt, was dahinter wartet.', entries: BY_FLOOR.map(themeEntry) },
    { title: 'Räume', entries: ['combat', 'shop'].map(t => roomEntry(t, 1)) },
    { title: 'Spezialräume', intro: 'Mindestens einer in jeder Ebene, in einem Lauf nie derselbe zweimal.',
      entries: SPECIALS.map((t, i) => roomEntry(t, 1 + i % 4)) },
    { title: 'Möbel mit Wirkung', intro: 'Was leuchtet, hilft dir: Bleib eine Sekunde daneben stehen, dann geht es von selbst an. Nur in Sofas und Kisten kramst du mit „Benutzen“ (Taste E, am Gamepad deine Taste dafür). Mitspieler werden dabei nie verletzt.', entries: of(GEAR, g => g === GEAR.loveseat).map(gearEntry) }] },
];
const addFilters = (id, cats) => { const p = PAGES.find(q => q.id === id); p.filters = bySection(p.sections, cats); };
addFilters('faehigkeiten', [['verbesserungen', 'Verbesserungen', 'Verbesserungen'], ['verschlechterungen', 'Verschlechterungen', 'Verschlechterungen'], ['fundstuecke', 'Fundstücke', 'Fundstücke']]);
addFilters('level', [['ebenen', 'Ebenen', 'Ebenen'], ['raeume', 'Räume', 'Räume', 'Spezialräume'], ['moebel', 'Möbel', 'Möbel mit Wirkung']]);
export const entriesOf = page => page.sections.flatMap(s => s.entries);
