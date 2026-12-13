// Abgeleitete Werte eines Spielers aus Figur, Artefakten (Nachteile) und Verbesserungen (Vorteile).
import { ARTIFACTS, UPGRADES, CHARACTERS, WEAPONS } from './data.js';

const MUL = ['speed', 'damage', 'fireRate', 'dashCd', 'sell', 'enemyBullet', 'priceMul', 'invuln', 'range', 'hitChance', 'enemySpeed'];
const ADD = ['spread', 'maxHp', 'extraEnemies', 'extraShots', 'leech', 'shield', 'ram', 'pierce', 'bang', 'doorToll', 'coinWeight'];
const FLAG = ['noCoins', 'noHearts', 'slippery', 'revenge', 'noDash'];

export function playerStats(p) {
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

// Was eine Waffe in der Hand dieses Spielers leistet, samt Artefakten und Verbesserungen.
// count: Geschosse je Abzug, dmg: Schaden je Geschoss, rate: Abzüge je Sekunde, range: Reichweite
export function weaponStats(p, id) {
  const w = WEAPONS[id], st = playerStats(p);
  return {
    count: (w.count + st.extraShots) * (w.burst || 1), dmg: w.dmg * st.damage,
    rate: 60 / Math.round(w.rate / st.fireRate),
    range: w.drag ? w.range : w.range * st.range,        // gebremste Geschosse kommen nicht weiter, sie liegen nur länger
  };
}

// Was der Trödler jedem Spieler für die Artefakte des Teams zahlt (ohne list: für alle getragenen).
// Ein Krämer im Team verbessert den Preis für alle.
export function sellValue(s, list = s.players[0].artifacts) {
  let sum = 0, sell = 1;
  for (const a of list) sum += ARTIFACTS[a].value;
  for (const p of s.players) if (!p.gone) sell = Math.max(sell, playerStats(p).sell);
  return Math.round(sum * sell);
}

// Hat der Spieler schon, und ein zweites Mal brächte nichts (`once` in UPGRADES). Alle anderen darf er mehrmals haben.
export const ownsUpgrade = (p, id) => !!UPGRADES[id].once && p.upgrades.includes(id);
// Verbesserungen, die noch jemand im Team brauchen kann. Was am Boden liegt, zählt schon als vergeben.
export function openUpgrades(s) {
  const team = s.players.filter(p => !p.gone);
  return Object.keys(UPGRADES).filter(id =>
    team.filter(p => !ownsUpgrade(p, id)).length > s.pickups.filter(k => k.kind === 'upgrade' && k.ref === id && !k.dead).length);
}

// Was dieser Spieler für eine Ware im Laden zahlt (0 = liegt frei herum)
export function priceFor(p, pk) {
  return pk.price ? Math.round(pk.price * playerStats(p).priceMul) : 0;
}

// Artefakt-Wirkungen, die den ganzen Raum betreffen
export function teamStats(s) {
  const t = { noHearts: false, revenge: false, enemyBullet: 1, extraEnemies: 0, enemySpeed: 1 };
  for (const p of s.players) {
    const st = playerStats(p);
    if (st.noHearts) t.noHearts = true;
    if (st.revenge) t.revenge = true;
    t.enemyBullet = Math.max(t.enemyBullet, st.enemyBullet);
    t.enemySpeed = Math.max(t.enemySpeed, st.enemySpeed);
    t.extraEnemies = Math.max(t.extraEnemies, st.extraEnemies);   // alle tragen dieselben Artefakte
  }
  return t;
}
