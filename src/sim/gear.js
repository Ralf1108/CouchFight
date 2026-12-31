// Möbel mit Wirkung: was bereit ist, wo es steht und wie lange es wirkt. Die Wirkung selbst rechnet game.js.
// room.gear: { [Nummer in room.furni]: { cd, t } }. cd: Ticks bis wieder bereit (-1 = in diesem Raum nicht mehr), t: Ticks, die es noch wirkt.
import { TILE, FURNITURE, GEAR, GEAR_WAIT } from './data.js';

const USE_RANGE = 15;                                    // Abstand der Spielermitte zur Kante des Möbels

export const gearReady = (room, i) => !!GEAR[room.furni[i][0]] && !room.gear?.[i]?.cd;

// Mitte und Maße eines Möbels in Welt-Einheiten
export function gearSpot(room, i) {
  const [kind, c, r] = room.furni[i], [w, h] = FURNITURE[kind];
  return { id: 'g' + i, i, kind, x: (c + w / 2) * TILE, y: (r + h / 2) * TILE, w: w * TILE, h: h * TILE };
}

export const gearPress = kind => GEAR[kind].once === 'piece';   // kramen: mit „Benutzen“, alles andere geht von selbst an

// Nächstes bereites Möbel in Reichweite. press: nur die mit „Benutzen“ (true) oder nur die anderen (false)
export function findGear(room, x, y, press) {
  let best = null, bd = USE_RANGE;
  room.furni.forEach((f, i) => {
    if (!gearReady(room, i) || gearPress(f[0]) !== press) return;
    const g = gearSpot(room, i), d = Math.hypot(Math.max(0, Math.abs(x - g.x) - g.w / 2), Math.max(0, Math.abs(y - g.y) - g.h / 2));
    if (d < bd) { bd = d; best = g; }
  });
  return best;
}

// Ein Tick neben einem Möbel: p.standI ist seine Nummer (-1: keins), p.standT zählt bis GEAR_WAIT. Liefert das Möbel, wenn es so weit ist.
// Läuft beim Host und bei den Mitspielern (dort nur für die Anzeige). full: volle Herzen, dann wartet, was heilt.
export function standBy(room, p, full) {
  const g = p.alive ? findGear(room, p.x, p.y, false) : null, i = g ? g.i : -1;
  if (i !== p.standI) { p.standI = i; p.standT = 0; }
  if (!g) return null;
  p.standT = full && GEAR[g.kind].heal ? 0 : Math.min(GEAR_WAIT, p.standT + 1);
  return p.standT >= GEAR_WAIT ? g : null;
}

export function startGear(room, i) {
  const kind = room.furni[i][0], def = GEAR[kind];
  room.gear ||= {};
  room.gear[i] = { cd: def.once ? -1 : def.cd, t: def.time };
  if (def.once === 'kind') room.furni.forEach((f, k) => { if (f[0] === kind && k !== i) room.gear[k] = { cd: -1, t: 0 }; });
}

// Uhren weiterstellen. run(Nummer, Eintrag) läuft für jedes Möbel, das gerade wirkt.
export function tickGear(room, run) {
  for (const i in room.gear) {
    const g = room.gear[i];
    if (g.cd > 0 && --g.cd === 0) { delete room.gear[i]; continue; }
    if (g.t > 0) { g.t--; if (run) run(+i, g); }
  }
}
