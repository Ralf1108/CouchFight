// Abgeleitete Werte eines Spielers aus Figur, Verschlechterungen (Nachteile) und Verbesserungen (Vorteile).
import { ARTIFACTS, UPGRADES, UPGRADE_MAX, LUCK_MAX, CHARACTERS, WEAPONS, BURN } from './data.js';

const MUL = ['speed', 'damage', 'fireRate', 'dashCd', 'sell', 'enemyBullet', 'priceMul', 'invuln', 'range', 'hitChance', 'enemySpeed', 'luck'];
const ADD = ['spread', 'maxHp', 'extraEnemies', 'extraShots', 'leech', 'shield', 'ram', 'pierce', 'bang', 'doorToll', 'coinWeight'];
const FLAG = ['noCoins', 'noHearts', 'slippery', 'revenge', 'noDash'];

// Wird sehr oft gefragt (jede Münze im Raum prüft jeden Spieler, jeder Gegnerschuss das Team): Das Ergebnis bleibt je Spieler
// gemerkt, bis sich Figur, Verschlechterungen, Verbesserungen oder Münzen (Volle Taschen) ändern. Liegt außerhalb des Zustands,
// der bleibt reines JSON. Eingefroren, damit niemand das gemeinsame Ergebnis verändert.
const known = new WeakMap();
export function playerStats(p) {
  const key = p.char + '|' + p.artifacts.join() + '|' + p.upgrades.join() + '|' + (p.coins || 0), hit = known.get(p);
  if (hit && hit.key === key) return hit.st;
  const st = Object.freeze(computeStats(p));
  known.set(p, { key, st });
  return st;
}
function computeStats(p) {
  const st = { vision: 0, coinDrain: 0, magnet: 1 };
  for (const k of MUL) st[k] = 1;
  for (const k of ADD) st[k] = 0;
  for (const k of FLAG) st[k] = false;
  st.maxHp = CHARACTERS[p.char].hp;
  const apply = m => {
    for (const k of MUL) if (m[k]) st[k] *= m[k];
    for (const k of ADD) if (m[k]) st[k] += m[k];
    for (const k of FLAG) if (m[k]) st[k] = true;
    if (m.magnet) st.magnet += m.magnet - 1;             // zählt zusammen: malgenommen reichte der Magnet durch den ganzen Raum
    if (m.vision) st.vision = st.vision ? Math.min(st.vision, m.vision) : m.vision;
    if (m.coinDrain) st.coinDrain = st.coinDrain ? Math.min(st.coinDrain, m.coinDrain) : m.coinDrain;
  };
  apply(CHARACTERS[p.char].mods);
  for (const a of p.artifacts) apply(ARTIFACTS[a].mods);
  for (const u of p.upgrades) apply(UPGRADES[u].mods);
  st.maxHp = Math.max(1, st.maxHp);
  if (st.coinWeight) st.speed *= Math.max(0.55, 1 - (p.coins || 0) * st.coinWeight);   // Volle Taschen: 100 Münzen bremsen um 40 %
  return st;
}

// Was eine Waffe in der Hand dieses Spielers leistet, samt Verschlechterungen und Verbesserungen.
// count: Geschosse je Abzug, dmg: Schaden je Geschoss, rate: Abzüge je Sekunde, range: Reichweite
export function weaponStats(p, id) {
  const w = WEAPONS[id], st = playerStats(p);
  return {
    count: (w.count + st.extraShots) * (w.burst || 1), dmg: w.dmg * st.damage,
    rate: 60 / Math.round(w.rate / st.fireRate),
    range: w.drag ? w.range : w.range * st.range,        // gebremste Geschosse kommen nicht weiter, sie liegen nur länger
  };
}

// Schaden pro Sekunde gegen EINEN Gegner aus der Nähe. Gezählt wird nur, was ihn dann auch trifft (der Test misst nach):
// rundum und in feste Richtungen eine Kugel, Bumerang hin und zurück, kreisende Schlüssel je dreimal, vom Ei drei Splitter.
export function weaponDps(p, id) {
  const w = WEAPONS[id], st = playerStats(p), n = w.count + st.extraShots, pause = Math.round(w.rate / st.fireRate);
  const hits = w.ring ? 1 : w.angles ? Math.ceil(n / w.angles.length) : w.orbit ? n * 3 : n * (w.burst || 1) * (w.boom ? 2 : 1);
  const dmg = hits * (w.dmg + (w.split ? 3 * WEAPONS[w.split].dmg : 0)) * st.damage + Math.floor(Math.min(w.burn || 0, pause) / BURN.every) * BURN.dmg;
  return dmg * 60 / pause;
}

// Was der Trödler jedem Spieler für die Verschlechterungen des Teams zahlt (ohne list: für alle getragenen).
// Ein Krämer im Team verbessert den Preis für alle.
export function sellValue(s, list = s.players[0].artifacts) {
  let sum = 0, sell = 1;
  for (const a of list) sum += ARTIFACTS[a].value;
  for (const p of s.players) if (!p.gone) sell = Math.max(sell, playerStats(p).sell);
  return Math.round(sum * sell);
}

// Hat der Spieler diese Verbesserung schon so oft, wie es geht?
export const upgradeMax = id => UPGRADES[id].max || UPGRADE_MAX;
export const maxedUpgrade = (p, id) => p.upgrades.filter(u => u === id).length >= upgradeMax(id);
// Verbesserungen, die noch jemand im Team brauchen kann
export const openUpgrades = s => Object.keys(UPGRADES).filter(id => s.players.some(p => !p.gone && !maxedUpgrade(p, id)));

// Was dieser Spieler für eine Ware im Laden zahlt (0 = liegt frei herum)
export function priceFor(p, pk) {
  return pk.price ? Math.round(pk.price * playerStats(p).priceMul) : 0;
}

// Verschlechterung-Wirkungen, die den ganzen Raum betreffen
export function teamStats(s) {
  // luck: Kleeblätter aller Spieler zählen zusammen (+20 % je Stück, höchstens LUCK_MAX), dann das Pech des Dreiblättrigen (trägt jeder)
  const t = { noHearts: false, revenge: false, enemyBullet: 1, extraEnemies: 0, enemySpeed: 1, luck: 1 };
  let bonus = 0;
  for (const p of s.players) if (!p.gone) for (const u of p.upgrades) bonus += (UPGRADES[u].mods.luck || 1) - 1;
  t.luck = Math.min(LUCK_MAX, 1 + bonus);
  for (const a of s.players[0]?.artifacts || []) t.luck *= ARTIFACTS[a].mods.luck || 1;
  for (const p of s.players) {
    const st = playerStats(p);
    if (st.noHearts) t.noHearts = true;
    if (st.revenge) t.revenge = true;
    t.enemyBullet = Math.max(t.enemyBullet, st.enemyBullet);
    t.enemySpeed = Math.max(t.enemySpeed, st.enemySpeed);
    t.extraEnemies = Math.max(t.extraEnemies, st.extraEnemies);   // alle tragen dieselben Verschlechterungen
  }
  return t;
}

// Was man im Vorbeigehen aufhebt: Lohnt es sich für diesen Spieler gerade? Sonst bleibt es liegen.
export function canTake(p, pk, st = playerStats(p)) {
  if (pk.kind === 'coin') return !st.noCoins;
  if (pk.kind === 'totem') return !p.totem;
  return pk.kind !== 'heart' || p.hp < st.maxHp;          // das goldene lohnt sich immer: Überschuss wird blau
}
