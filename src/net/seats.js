// Wer spielt mit? Jeder Browser meldet alle seine Spieler, der Host macht daraus eine gemeinsame Warteschlange. Ohne DOM.
// Ein Platz: { peer, id, char, out } – id ist die Nummer des Geräts in seinem Browser, out: selbst aus dem Spiel genommen.
// Es spielen die ersten vier, die nicht herausgenommen sind (playing). Wird einer frei, rückt der Nächste nach.
import { CHARACTERS } from '../sim/data.js';

export const MAX_SEATS = 4;
const same = (a, b) => a.peer === b.peer && a.id === b.id;

export const playing = seats => seats.filter(s => !s.out).slice(0, MAX_SEATS);
export const benched = seats => { const on = playing(seats); return seats.filter(s => !on.includes(s)); };
// Herausgenommene stehen hinten: Wer wieder mitspielen will, stellt sich damit von selbst hinten an
export const queued = seats => [...seats.filter(s => !s.out), ...seats.filter(s => s.out)];

// prev: bisherige Reihenfolge, peers: Mitglieder nach Beitritt, roster: Peer -> { players: [{ id, char, out }] }.
// Wer schon da war, behält seinen Platz, Neue kommen hinten an. Der Host spielt immer mit, er rechnet das Spiel.
export function mergeSeats(prev, peers, roster, host) {
  const now = peers.flatMap(peer => (roster.get(peer)?.players || []).map(p => ({ peer, id: p.id, char: p.char, out: !!p.out, ...(p.ready ? { ready: true } : {}) })));
  const kept = prev.map(s => ({ was: s.out, now: now.find(n => same(n, s)) })).filter(k => k.now);
  const seats = queued([...kept.filter(k => !k.was).map(k => k.now), ...now.filter(n => !prev.some(s => same(n, s))), ...kept.filter(k => k.was).map(k => k.now)]);
  const at = seats.findIndex(s => s.peer === host && !s.out);
  if (at >= MAX_SEATS) seats.unshift(...seats.splice(at, 1));
  return seats;
}

// Jede Figur nur einmal: Wählen zwei dieselbe, gilt sie für den, der weiter vorn steht. Der andere sieht „schon in Benutzung“.
export const clashes = seats => seats.map((s, i) => seats.findIndex(o => o.char === s.char) < i);

// Meldungen aus dem Netz prüfen
// key: feste Kennung des Spielers (Tab und Gerät), damit er nach einem Rausfliegen seine Figur zurückbekommt
const clean = p => ({ id: p.id, char: CHARACTERS[p.char] ? p.char : 'polster', out: !!p.out, ...(p.ready ? { ready: true } : {}), ...(typeof p.key === 'string' && p.key ? { key: p.key.slice(0, 40) } : {}) });
const listOf = (list, max) => (Array.isArray(list) ? list : []).slice(0, max).filter(p => p && Number.isInteger(p.id));
export const cleanPlayers = list => listOf(list, MAX_SEATS).filter((p, i, all) => all.findIndex(q => q.id === p.id) === i).map(clean);
export const cleanSeats = list => listOf(list, 32).filter(s => Number.isInteger(s.peer)).map(s => ({ peer: s.peer, ...clean(s) }));
