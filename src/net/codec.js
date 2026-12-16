// Binärformat für den Netz-Mehrspieler. Ohne DOM, läuft auch in Node.
//   Mitspieler -> Host:  Eingaben (5 Bytes je Tick)
//   Host -> alle:        Schnappschuss (Spieler, Gegner, Gefahrenfelder, bei Bedarf Beute) plus die Ereignisse
//                        seit dem letzten: Schüsse (12 Bytes), Gegnerschüsse (9), Treffer (2), Rest als JSON
// Geschosse stehen nicht im Schnappschuss: Jeder berechnet sie aus den Schuss-Ereignissen selbst.
import { ENEMIES, WEAPONS, ARTIFACTS, UPGRADES } from '../sim/data.js';

// Teil der Raumkennung: Stände mit unterschiedlichem Format treffen sich nicht im selben Raum.
// Bei jeder Änderung an diesem Format oder an den Listen unten hochzählen.
export const NET_VERSION = 24;
export const MSG_INPUT = 1, MSG_SNAP = 2;

const KINDS = Object.keys(ENEMIES), WEAPON_IDS = Object.keys(WEAPONS);
const ART_IDS = Object.keys(ARTIFACTS), UP_IDS = Object.keys(UPGRADES);
const PICKUPS = ['coin', 'heart', 'key', 'artifact', 'weapon', 'upgrade', 'goldheart', 'blueheart', 'totem'];
const MODES = ['idle', 'wind', 'charge', 'rest', 'spiral', 'mortar', 'leap', 'spray'];   // höchstens 8 (drei Bits)
const REFS = { artifact: ART_IDS, weapon: WEAPON_IDS, upgrade: UP_IDS };
const TAU = Math.PI * 2;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pos = v => clamp(Math.round(v * 8), 0, 65535);                  // Ort: 1/8 Einheit
const ang8 = a => Math.round((((a % TAU) + TAU) % TAU) / TAU * 256) & 255;
const unang8 = v => (v / 256) * TAU;
const ang16 = a => clamp(Math.round(Math.atan2(Math.sin(a), Math.cos(a)) * 10000), -32768, 32767);

class Writer {
  constructor() { this.b = new Uint8Array(1024); this.dv = new DataView(this.b.buffer); this.o = 0; }
  need(n) {
    if (this.o + n <= this.b.length) return;
    const nb = new Uint8Array(Math.max(this.b.length * 2, this.o + n));
    nb.set(this.b); this.b = nb; this.dv = new DataView(nb.buffer);
  }
  u8(v) { this.need(1); this.b[this.o++] = v & 255; }
  i8(v) { this.need(1); this.dv.setInt8(this.o++, clamp(Math.round(v), -128, 127)); }
  u16(v) { this.need(2); this.dv.setUint16(this.o, v & 65535); this.o += 2; }
  i16(v) { this.need(2); this.dv.setInt16(this.o, v); this.o += 2; }
  bytes(a) { this.need(a.length); this.b.set(a, this.o); this.o += a.length; }
  done() { return this.b.slice(0, this.o); }
}
class Reader {
  constructor(b) { this.b = b; this.dv = new DataView(b.buffer, b.byteOffset, b.byteLength); this.o = 0; }
  u8() { return this.b[this.o++]; }
  i8() { return this.dv.getInt8(this.o++); }
  u16() { const v = this.dv.getUint16(this.o); this.o += 2; return v; }
  i16() { const v = this.dv.getInt16(this.o); this.o += 2; return v; }
  bytes(n) { const a = this.b.subarray(this.o, this.o + n); this.o += n; return a; }
}

// ---------------------------------------------------------------- Eingaben

// Eingabe so runden, wie sie übertragen wird. Der Mitspieler rechnet seine Vorhersage mit den gerundeten
// Werten, damit sie zur Rechnung des Hosts passt.
export function quantInput(i) {
  let mx = +i.mx || 0, my = +i.my || 0;
  const l = Math.hypot(mx, my);
  if (l > 1) { mx /= l; my /= l; }
  return {
    mx: Math.round(mx * 127) / 127, my: Math.round(my * 127) / 127,
    aim: ang16(Number.isFinite(i.aim) ? i.aim : 0) / 10000,
    fire: !!i.fire, dash: !!i.dash, interact: !!i.interact,
  };
}

// list: [{ seq, inp }], aufeinanderfolgende Ticks
// pid: für welche Figur (ein Browser kann mehrere spielen)
export const inputPid = bytes => bytes[1];
export function encodeInputs(list, pid = 0) {
  const w = new Writer();
  w.u8(MSG_INPUT); w.u8(pid); w.u8(list.length); w.u16(list[0].seq);
  for (const { inp } of list) {
    w.i8(inp.mx * 127); w.i8(inp.my * 127); w.i16(Math.round(inp.aim * 10000));
    w.u8((inp.fire ? 1 : 0) | (inp.dash ? 2 : 0) | (inp.interact ? 4 : 0));
  }
  return w.done();
}
export function decodeInputs(bytes) {
  const r = new Reader(bytes);
  if (r.u8() !== MSG_INPUT) return [];
  r.u8();                                                  // Platz, siehe inputPid
  const n = r.u8(), first = r.u16(), out = [];
  if (bytes.length < 5 + n * 5) return [];
  for (let k = 0; k < n; k++) {
    const mx = r.i8() / 127, my = r.i8() / 127, aim = r.i16() / 10000, b = r.u8();
    out.push({ seq: (first + k) & 65535, inp: { mx, my, aim, fire: !!(b & 1), dash: !!(b & 2), interact: !!(b & 4) } });
  }
  return out;
}

// ---------------------------------------------------------------- Schnappschuss

// net: { acks[], shots[], ebullets[], removals[], events[], pickups: true|false }
export function encodeSnapshot(s, net) {
  const w = new Writer();
  w.u8(MSG_SNAP); w.u16(s.tick);
  w.u8((s.room.cleared ? 1 : 0) | (s.status === 'gameover' ? 2 : 0) | (net.pickups ? 4 : 0));
  w.u8(s.floor); w.u8(s.roomIndex);

  w.u8(s.players.length);
  s.players.forEach((p, i) => {                                  // 23 Bytes je Spieler
    w.u16(pos(p.x)); w.u16(pos(p.y)); w.u8(ang8(p.aim)); w.u8(clamp(p.hp * 2, 0, 255));   // halbe Herzen
    w.u8((p.alive ? 1 : 0) | (p.moving ? 2 : 0) | (p.gone ? 4 : 0) | (p.shield > 0 ? 8 : 0) | (p.totem ? 16 : 0));
    w.u8(clamp(p.blue, 0, 255));
    w.i8(p.vx * 40); w.i8(p.vy * 40);
    w.u8(clamp(p.dashT, 0, 255)); w.u8(clamp(p.dashCd, 0, 255)); w.u8(ang8(Math.atan2(p.dashDy, p.dashDx)));
    w.u8(clamp(p.invuln, 0, 255)); w.u8(clamp(p.cooldown, 0, 255));
    w.u16(clamp(p.kills || 0, 0, 65535)); w.u16(clamp(p.coins, 0, 65535)); w.u8(clamp(p.keys, 0, 255)); w.u8(WEAPON_IDS.indexOf(p.weapon));
    w.u16(net.acks[i] || 0);
  });

  const en = s.enemies.slice(0, 255);
  w.u8(en.length);
  for (const e of en) {                                          // 12 Bytes je Gegner
    w.u16(e.id); w.u8(KINDS.indexOf(e.kind)); w.u16(pos(e.x)); w.u16(pos(e.y));
    w.u8(clamp(Math.ceil((e.hp / e.maxHp) * 255), 0, 255)); w.u8(clamp(e.spawnT, 0, 255));
    w.u8(Math.max(0, MODES.indexOf(e.mode)) | (e.flash > 0 ? 8 : 0) | (e.slowT > 0 ? 16 : 0) | (e.burnT > 0 ? 32 : 0));
    w.u8(clamp(e.t, 0, 255)); w.u8(ang8(Math.atan2(e.dy, e.dx)));
  }

  const hz = s.hazards.slice(0, 255);
  w.u8(hz.length);
  for (const h of hz) { w.u16(pos(h.x)); w.u16(pos(h.y)); w.u8(h.r); w.u8(clamp(h.t, 0, 255)); w.u8(h.max); }

  if (net.pickups) {                                             // 10 Bytes je Beutestück, nur wenn sich etwas bewegt hat
    const pk = s.pickups.slice(0, 255);
    w.u8(pk.length);
    for (const p of pk) {
      w.u16(p.id); w.u8(PICKUPS.indexOf(p.kind) | (p.fade ? 128 : 0));   // 128: blinkt, verschwindet gleich
      w.u8(REFS[p.kind] ? REFS[p.kind].indexOf(p.ref) : 255); w.u16(clamp(p.price || 0, 0, 65535));   // nach dem Verkauf mit Wucherzins auch über 255
      w.u16(pos(p.x)); w.u16(pos(p.y));
    }
  }

  const sh = net.shots.slice(0, 255);
  w.u8(sh.length);
  for (const e of sh) {                                          // Schuss: wer, womit, wo, wohin, Zufallswert
    w.u8(e.pid); w.u8(WEAPON_IDS.indexOf(e.weapon)); w.u16(pos(e.x)); w.u16(pos(e.y));
    w.i16(ang16(e.aim)); w.u16(e.seed); w.u16(e.first);
  }
  const eb = net.ebullets.slice(0, 255);
  w.u8(eb.length);
  for (const e of eb) { w.u16(e.id); w.u16(pos(e.x)); w.u16(pos(e.y)); w.i16(ang16(e.a)); w.u8(clamp(Math.round(e.v * 40), 1, 255)); }
  const rm = net.removals.slice(0, 255);
  w.u8(rm.length);
  for (const id of rm) w.u16(id);

  const json = net.events.length ? new TextEncoder().encode(JSON.stringify(net.events)) : new Uint8Array(0);
  w.u16(json.length); w.bytes(json);
  return w.done();
}

export function decodeSnapshot(bytes) {
  const r = new Reader(bytes);
  if (r.u8() !== MSG_SNAP) return null;
  const m = { tick: r.u16() };
  const flags = r.u8();
  m.cleared = !!(flags & 1); m.gameover = !!(flags & 2);
  m.floor = r.u8(); m.roomIndex = r.u8();

  m.players = [];
  for (let n = r.u8(); n > 0; n--) {
    const p = { x: r.u16() / 8, y: r.u16() / 8, aim: unang8(r.u8()), hp: r.u8() / 2 };
    const f = r.u8();
    p.alive = !!(f & 1); p.moving = !!(f & 2); p.gone = !!(f & 4); p.shield = f & 8 ? 1 : 0; p.totem = f & 16 ? 1 : 0;
    p.blue = r.u8();
    p.vx = r.i8() / 40; p.vy = r.i8() / 40;
    p.dashT = r.u8(); p.dashCd = r.u8(); p.dashAng = unang8(r.u8());
    p.invuln = r.u8(); p.cooldown = r.u8();
    p.kills = r.u16(); p.coins = r.u16(); p.keys = r.u8(); p.weapon = WEAPON_IDS[r.u8()] || 'pistol';
    p.ack = r.u16();
    m.players.push(p);
  }
  m.enemies = [];
  for (let n = r.u8(); n > 0; n--) {
    const e = { id: r.u16(), kind: KINDS[r.u8()], x: r.u16() / 8, y: r.u16() / 8, hp: r.u8(), spawnT: r.u8() };
    const f = r.u8();
    e.mode = MODES[f & 7] || 'idle'; e.flash = !!(f & 8); e.slowT = f & 16 ? 1 : 0; e.burnT = f & 32 ? 1 : 0;
    e.t = r.u8(); e.dir = unang8(r.u8());
    m.enemies.push(e);
  }
  m.hazards = [];
  for (let n = r.u8(); n > 0; n--) m.hazards.push({ x: r.u16() / 8, y: r.u16() / 8, r: r.u8(), t: r.u8(), max: r.u8() });
  m.pickups = null;
  if (flags & 4) {
    m.pickups = [];
    for (let n = r.u8(); n > 0; n--) {
      const id = r.u16(), k = r.u8(), kind = PICKUPS[k & 127], ref = r.u8(), price = r.u16();
      m.pickups.push({ id, kind, fade: !!(k & 128), ref: REFS[kind] ? REFS[kind][ref] : undefined, price, x: r.u16() / 8, y: r.u16() / 8 });
    }
  }
  m.shots = [];
  for (let n = r.u8(); n > 0; n--)
    m.shots.push({ pid: r.u8(), weapon: WEAPON_IDS[r.u8()], x: r.u16() / 8, y: r.u16() / 8, aim: r.i16() / 10000, seed: r.u16(), first: r.u16() });
  m.ebullets = [];
  for (let n = r.u8(); n > 0; n--)
    m.ebullets.push({ id: r.u16(), x: r.u16() / 8, y: r.u16() / 8, a: r.i16() / 10000, v: r.u8() / 40 });
  m.removals = [];
  for (let n = r.u8(); n > 0; n--) m.removals.push(r.u16());
  const len = r.u16();
  m.events = len ? JSON.parse(new TextDecoder().decode(r.bytes(len))) : [];
  return m;
}
