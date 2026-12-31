// Mitspieler-Seite des Netz-Mehrspielers: hält eine Kopie des Spielzustands, die aus den Schnappschüssen
// des Hosts entsteht. Die Kopie hat dieselbe Form wie der echte Zustand, deshalb zeichnet render.js sie
// unverändert. Zwischen zwei Schnappschüssen läuft sie selbst weiter:
//   - eigene Figuren (eine je Spieler an diesem Gerät): sofort bewegen (Vorhersage) und später mit dem Stand des Hosts abgleichen
//   - andere Figuren, Gegner, Beute: weich auf den zuletzt gemeldeten Ort zugleiten
//   - Geschosse: aus den Schuss-Ereignissen selbst fliegen lassen
// Ohne DOM, läuft auch in Node.
import { COLS, ROWS, TILE, T, ENEMIES, GEAR, COMBO, COUNTDOWN } from '../sim/data.js';
import { newPlayer, movePlayer, spawnShot, enemyBullet, updateBullets } from '../sim/game.js';
import { startGear, standBy, tickGear } from '../sim/gear.js';
import { playerStats } from '../sim/stats.js';

import { decodeSnapshot, quantInput } from './codec.js';

const SMOOTH = 0.35;
const newer = (a, b) => { const d = (a - b) & 0xFFFF; return d > 0 && d < 0x8000; };   // 16-Bit-Zähler mit Überlauf

export function createReplica({ chars, localPid, locals = [localPid] }) {
  const s = {
    replica: true, tick: 0, seed: 0, rng: 1, nextId: 1, floor: 1, roomIndex: 0, status: 'playing', overTick: 0,
    room: { type: 'combat', theme: 'living', tiles: new Array(COLS * ROWS).fill(T.WALL), furni: [], gear: {}, cleared: false, guaranteed: [], nr: 1, next: 'combat', left: 0 },
    players: chars.map((c, i) => newPlayer(i, c)),
    enemies: [], bullets: [], pickups: [], props: [], hazards: [], events: [], stats: { kills: 0, rooms: 0, bosses: 0, ticks: 0, players: [] },
  };
  const own = new Map(locals.map(pid => [pid, { unacked: [], ackedDash: false }]));   // eigene Figuren: Eingaben, die der Host noch nicht bestätigt hat
  let seq = 0, incoming = [];
  let gotRoom = false, jump = true, mismatch = 0;

  function applyEvent(e) {
    if (e.t === 'room') {
      s.floor = e.floor; s.diff = e.diff; s.couch = !!e.couch; s.roomIndex = e.index;
      s.room = { type: e.type, theme: e.theme, tiles: Array.from(e.tiles, Number), furni: e.furni || [], gear: e.gear || {}, cleared: !!e.cleared, guaranteed: [], nr: e.nr, next: e.next, left: e.left, wave: e.wave, waves: e.waves, from: e.from, belt: e.belt, dance: e.dance, count: e.count, weapon: e.weapon, doubles: e.doubles, sold: e.sold };
      s.props = e.props.map(p => ({ ...p }));
      s.enemies = []; s.bullets = []; s.pickups = []; s.hazards = [];
      gotRoom = true; jump = true;                          // neue Startplätze: nicht hingleiten, sondern springen
    } else if (e.t === 'crate') {
      s.room.tiles[Math.floor(e.y / TILE) * COLS + Math.floor(e.x / TILE)] = T.FLOOR;
    } else if (e.t === 'clear') {
      s.room.cleared = true;
      s.room.tiles = s.room.tiles.map(t => (t === T.DOOR ? T.DOOR_OPEN : t));
    } else if (e.t === 'lock') {                            // Schatzkammer fällt zu
      s.room.cleared = false; s.room.left = 0;
      s.room.tiles = s.room.tiles.map(t => (t === T.DOOR_OPEN ? T.DOOR : t));
    } else if (e.t === 'use') {                             // Möbel benutzt: läuft hier nur fürs Bild mit
      if (s.room.furni[e.i]) startGear(s.room, e.i);
      if (s.players[e.pid] && GEAR[e.kind]?.boost) s.players[e.pid].boost = GEAR[e.kind].boost;
    } else if (e.t === 'combo') {                          // Kombo: läuft hier mit, damit die Vorhersage das Tempo kennt
      if (s.players[e.pid]) s.players[e.pid].rush = COMBO.time;
    } else if (e.t === 'belt') {
      s.room.belt = e.v;
    } else if (e.t === 'count') {                          // Countdown am Raumanfang
      s.room.count = e.n * COUNTDOWN.step;
    } else if (e.t === 'dance') {                          // Tanzfläche: neue Runde oder neuer Abschnitt
      s.room.dance = e.d;
    } else if (e.t === 'wave') {
      s.room.wave = e.n; s.room.from = e.from;
    } else if (e.t === 'chest') {
      for (const pr of s.props) if (pr.kind === 'chest' && Math.hypot(pr.x - e.x, pr.y - e.y) < 4) pr.open = true;
    } else if (e.t === 'inv') {
      const p = s.players[e.pid];
      if (p) { p.artifacts = e.artifacts; p.upgrades = e.upgrades; }
      return;
    } else if (e.t === 'gameover' || e.t === 'won') {
      s.status = e.t; s.stats = e.stats;
    } else if (e.t === 'dash' && own.has(e.pid)) return; // hat die Vorhersage schon gezeigt
    incoming.push(e);
  }

  // Eigene Figur: Stand des Hosts übernehmen und alle Eingaben, die der Host noch nicht verrechnet hat, erneut anwenden.
  function reconcile(p, d, o) {
    while (o.unacked.length && !newer(o.unacked[0].seq, d.ack)) o.ackedDash = o.unacked.shift().inp.dash;
    const cx = p.x, cy = p.y;
    p.x = d.x; p.y = d.y; p.vx = d.vx; p.vy = d.vy;
    p.dashT = d.dashT; p.dashCd = d.dashCd; p.dashDx = Math.cos(d.dashAng); p.dashDy = Math.sin(d.dashAng);
    p.prevDash = o.ackedDash;
    const keep = s.events;
    s.events = [];                                           // die Wiederholung soll keine Effekte auslösen
    for (const u of o.unacked) movePlayer(s, p, u.inp);
    s.events = keep;
    const dx = p.x - cx, dy = p.y - cy, dist = Math.hypot(dx, dy);
    if (jump || dist > 48) return;                           // weit daneben: springen
    if (dist < 1.5) { p.x = cx; p.y = cy; }                  // kaum Abweichung: nicht zittern
    else { p.x = cx + dx * SMOOTH; p.y = cy + dy * SMOOTH; } // sonst weich nachziehen
  }

  // Schnappschuss des Hosts einarbeiten
  function apply(bytes) {
    const m = decodeSnapshot(bytes);
    if (!m) return;
    for (const e of m.shots) {
      const p = s.players[e.pid];
      if (!p || !e.weapon) continue;
      spawnShot(s, p, e.weapon, e.x, e.y, e.aim, e.seed, e.first);
      incoming.push({ t: 'shot', pid: e.pid, x: e.x, y: e.y, weapon: e.weapon });
    }
    for (const e of m.ebullets) s.bullets.push(enemyBullet(e.id, e.x, e.y, e.a, e.v));
    for (const id of m.removals) {
      const b = s.bullets.find(b => b.id === id && !b.dead);
      if (b) { b.dead = true; incoming.push({ t: 'hit', x: b.x, y: b.y }); }
    }
    for (const e of m.events) applyEvent(e);
    if (!gotRoom) { mismatch++; return; }                    // ohne Raum lässt sich nichts einordnen

    s.tick = m.tick;
    s.room.cleared = m.cleared;
    if (m.gameover) s.status = 'gameover';
    mismatch = (m.floor !== s.floor || m.roomIndex !== s.roomIndex) ? mismatch + 1 : 0;

    m.players.forEach((d, i) => {
      const p = s.players[i];
      if (!p) return;
      if (d.alive) p.joining = false;
      p.hp = d.hp; p.alive = d.alive; p.gone = d.gone; p.kills = d.kills; p.coins = d.coins; p.keys = d.keys; p.weapon = d.weapon; p.shield = d.shield; p.blue = d.blue; p.totem = d.totem;
      p.invuln = d.invuln; p.cooldown = d.cooldown;
      if (own.has(i)) { if (d.alive) reconcile(p, d, own.get(i)); return; }
      p.tx = d.x; p.ty = d.y; p.aim = d.aim; p.moving = d.moving; p.dashT = d.dashT; p.dashCd = d.dashCd;
      if (jump || Math.hypot(d.x - p.x, d.y - p.y) > 60) { p.x = d.x; p.y = d.y; }
    });

    const byId = new Map(s.enemies.map(e => [e.id, e]));
    s.enemies = m.enemies.filter(d => ENEMIES[d.kind]).map(d => {
      let e = byId.get(d.id);
      if (!e) e = { id: d.id, kind: d.kind, x: d.x, y: d.y, r: ENEMIES[d.kind].r, maxHp: 255, flash: 0, dead: false };
      e.tx = d.x; e.ty = d.y; e.hp = d.hp; e.spawnT = d.spawnT; e.mode = d.mode; e.t = d.t; e.slowT = d.slowT; e.burnT = d.burnT;
      e.dx = Math.cos(d.dir); e.dy = Math.sin(d.dir);
      if (d.flash) e.flash = 6;
      return e;
    });

    s.hazards = m.hazards;
    if (m.pickups) {
      const old = new Map(s.pickups.map(p => [p.id, p]));
      s.pickups = m.pickups.map(d => {
        const p = old.get(d.id) || { ...d, vx: 0, vy: 0 };
        p.tx = d.x; p.ty = d.y; p.fade = d.fade;
        return p;
      });
    }
    jump = false;
  }

  // Ein Tick der Kopie. Liefert die Eingabe mit Nummer, die an den Host geht. Bei mehreren eigenen Figuren sind beides Listen in der Folge von locals.
  function tick(raw) {
    s.events = incoming; incoming = [];
    s.tick++;
    seq = (seq + 1) & 0xFFFF;
    const sent = locals.map((pid, i) => {
      const r0 = (Array.isArray(raw) ? raw[i] : raw) || {}, still = s.room && s.room.count > 0;   // Countdown: nur zielen
      const inp = quantInput(still ? { ...r0, mx: 0, my: 0, dash: false, fire: false, interact: false } : r0), { unacked } = own.get(pid), me = s.players[pid];
      unacked.push({ seq, inp });
      if (unacked.length > 120) unacked.shift();
      if (me && me.alive && gotRoom && s.status === 'playing') movePlayer(s, me, inp);
      return { seq, inp };
    });

    for (const p of s.players) {
      if (p.invuln > 0) p.invuln--;
      if (p.cooldown > 0) p.cooldown--;
      if (p.boost > 0) p.boost--;
      if (p.rush > 0) p.rush--;
      if (gotRoom && s.status === 'playing' && !s.room.count) standBy(s.room, p, p.hp >= playerStats(p).maxHp);   // nur die Anzeige, auslösen darf der Host
      if (!own.has(p.id) && p.tx !== undefined) { p.x += (p.tx - p.x) * SMOOTH; p.y += (p.ty - p.y) * SMOOTH; }
    }
    for (const e of s.enemies) {
      e.x += (e.tx - e.x) * SMOOTH; e.y += (e.ty - e.y) * SMOOTH;
      if (e.spawnT > 0) e.spawnT--;
      if (e.flash > 0) e.flash--;
      if (e.t > 0 && !(s.couch && s.tick & 1)) e.t--;
    }
    for (const p of s.pickups) if (p.tx !== undefined) { p.x += (p.tx - p.x) * SMOOTH; p.y += (p.ty - p.y) * SMOOTH; }
    for (const h of s.hazards) if (h.t > 1 && !(s.couch && s.tick & 1)) h.t--;
    if (s.room.left > 0 && s.status === 'playing') s.room.left--;   // Uhr des Mottenalarms
    if (s.room.count > 0) s.room.count--;
    const d = s.room.dance;                                  // Uhr der Tanzfläche: läuft mit, bis der Host den nächsten Abschnitt meldet
    if (d && d.t > 1 && s.status === 'playing' && !(s.couch && s.tick & 1)) d.t--;
    tickGear(s.room);
    updateBullets(s);
    s.bullets = s.bullets.filter(b => !b.dead);
    return Array.isArray(raw) ? sent : sent[0];
  }

  // Jemand ist dazugekommen (now: noch in der Bereit-Runde). Inventar und Ort kommen mit dem nächsten Schnappschuss.
  function addPlayer(pid, char, now) {
    const p = s.players[pid] = newPlayer(pid, char);
    p.artifacts = [...s.players[0].artifacts];
    if (!now) { p.alive = false; p.hp = 0; p.joining = true; }
  }

  // Ein anderer Mitspieler ist jetzt der Host: Er zählt die Eingaben von vorn und schickt den Raum neu.
  function rehost() { seq = 0; for (const o of own.values()) o.unacked = []; mismatch = 0; }

  return {
    state: s, apply, tick, rehost, addPlayer,
    // true, wenn die Kopie seit einer Weile nicht zum Host passt (verlorene Nachricht): dann neu anfordern
    get lost() { return mismatch > 20; },
    resetLost() { mismatch = 0; },
  };
}
