// Abgeleitete Werte eines Spielers aus Figur, Artefakten (Nachteile) und Verbesserungen (Vorteile).
import { ARTIFACTS, UPGRADES, CHARACTERS, WEAPONS } from './data.js';

const MUL = ['speed', 'damage', 'fireRate', 'dashCd', 'sell', 'enemyBullet', 'priceMul', 'invuln', 'range', 'magnet'];
const ADD = ['spread', 'maxHp', 'extraEnemies', 'extraShots', 'leech', 'shield', 'ram'];
const FLAG = ['noCoins', 'noHearts', 'slippery', 'revenge', 'noDash'];

export function playerStats(p) {
  const st = { vision: 0, coinDrain: 0 };
  for (const k of MUL) st[k] = 1;
  for (const k of ADD) st[k] = 0;
  for (const k of FLAG) st[k] = false;
  st.maxHp = CHARACTERS[p.char].hp;
  const apply = m => {
    for (const k of MUL) if (m[k]) st[k] *= m[k];
    for (const k of ADD) if (m[k]) st[k] += m[k];
    for (const k of FLAG) if (m[k]) st[k] = true;
    if (m.vision) st.vision = st.vision ? Math.min(st.vision, m.vision) : m.vision;
    if (m.coinDrain) st.coinDrain = st.coinDrain ? Math.min(st.coinDrain, m.coinDrain) : m.coinDrain;
  };
  apply(CHARACTERS[p.char].mods);
  for (const a of p.artifacts) apply(ARTIFACTS[a].mods);
  for (const u of p.upgrades) apply(UPGRADES[u].mods);
  st.maxHp = Math.max(1, st.maxHp);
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

// Was der Trödler für alle getragenen Artefakte zahlt
export function sellValue(p) {
  let sum = 0;
  for (const a of p.artifacts) sum += ARTIFACTS[a].value;
  return Math.round(sum * playerStats(p).sell);
}

// Was dieser Spieler für eine Ware im Laden zahlt (0 = liegt frei herum)
export function priceFor(p, pk) {
  return pk.price ? Math.round(pk.price * playerStats(p).priceMul) : 0;
}

// Artefakt-Wirkungen, die den ganzen Raum betreffen
export function teamStats(s) {
  const t = { noHearts: false, revenge: false, enemyBullet: 1, extraEnemies: 0 };
  for (const p of s.players) {
    const st = playerStats(p);
    if (st.noHearts) t.noHearts = true;
    if (st.revenge) t.revenge = true;
    t.enemyBullet = Math.max(t.enemyBullet, st.enemyBullet);
    t.extraEnemies += st.extraEnemies;
  }
  return t;
}
