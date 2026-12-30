// Netz-Mehrspieler ohne Browser und ohne Relay: Host und Mitspieler tauschen ihre Bytes direkt aus.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, removePlayer, addPlayer, freeSlot, playerStats, freeChar, uniqueChars } from '../src/sim/game.js';
import { botInput } from '../src/sim/bot.js';
import { createHost, packState, unpackState } from '../src/net/host.js';
import { createReplica } from '../src/net/replica.js';
import { mergeSeats, playing, benched, clashes, cleanPlayers, cleanSeats } from '../src/net/seats.js';
import { encodeInputs, inputPid, decodeInputs, encodeSnapshot, decodeSnapshot, quantInput } from '../src/net/codec.js';
import { roomId, sha256, checkProof, solveProof } from '../src/net/blindswitchClient/connect.js';

// Spielt eine Runde: Spieler 0 ist der Host, die übrigen sind Mitspieler mit eigener Kopie.
// delay: Verzögerung je Richtung in Ticks (3 Ticks = 50 ms).
function session({ seed = 5, chars = ['polster', 'flitzi'], ticks = 1500, delay = 3, floor = 1, onTick }) {
  const state = createGame({ seed, chars, floor });
  const host = createHost(state);
  host.collect();
  const reps = chars.map((c, i) => (i === 0 ? null : createReplica({ chars, localPid: i })));
  const toHost = [], toClients = [];
  const out = chars.map(() => []);
  let bytesDown = 0, bytesUp = 0, maxErr = 0;
  for (let t = 0; t < ticks; t++) {
    while (toHost.length && toHost[0].at <= t) { const m = toHost.shift(); host.pushInputs(m.pid, m.bytes); }
    while (toClients.length && toClients[0].at <= t) { const m = toClients.shift(); for (const r of reps) if (r) r.apply(m.bytes); }
    reps.forEach((r, i) => {
      if (!r) return;
      out[i].push(r.tick(botInput(r.state, r.state.players[i])));
      if (out[i].length >= 2) { const bytes = encodeInputs(out[i]); out[i] = []; bytesUp += bytes.length + 4; toHost.push({ at: t + delay, pid: i, bytes }); }
    });
    step(state, state.players.map((p, i) => (i === 0 ? botInput(state, p) : host.inputFor(i))));
    host.collect();
    if (t % 3 === 0) { const bytes = host.snapshot(); bytesDown += (bytes.length + 4) * (chars.length - 1); toClients.push({ at: t + delay, bytes }); }
    reps.forEach((r, i) => {       // Vorhersage der eigenen Figur gegen den echten Stand (sie ist dem Host um die Laufzeit voraus)
      if (t > 10 && r && state.players[i].alive && r.state.players[i].alive && r.state.roomIndex === state.roomIndex)
        maxErr = Math.max(maxErr, Math.hypot(r.state.players[i].x - state.players[i].x, r.state.players[i].y - state.players[i].y));
    });
    if (onTick) onTick(t, state, reps);
  }
  // nachlaufen lassen, bis alles angekommen ist
  for (let t = ticks; t < ticks + delay + 4; t++)
    while (toClients.length && toClients[0].at <= t) { const m = toClients.shift(); for (const r of reps) if (r) r.apply(m.bytes); }
  return { state, reps, bytesDown, bytesUp, maxErr, seconds: ticks / 60 };
}

test('Eingaben und Schnappschuss überstehen Hin- und Rückweg', () => {
  const list = [{ seq: 65535, inp: quantInput({ mx: 0.5, my: -1, aim: 2.5, fire: true }) }, { seq: 0, inp: quantInput({ aim: -3.1, dash: true, interact: true }) }];
  const back = decodeInputs(encodeInputs(list));
  assert.deepEqual(back, list.map(x => ({ seq: x.seq, inp: x.inp })));

  const s = createGame({ seed: 3, chars: ['brummer', 'kraemer'] });
  for (let i = 0; i < 200; i++) step(s, s.players.map(p => botInput(s, p)));
  s.pickups.push({ id: 900, kind: 'artifact', ref: 'lead', x: 50, y: 50, fade: true }, { id: 901, kind: 'coin', x: 50, y: 50 });
  const m = decodeSnapshot(encodeSnapshot(s, { acks: [7, 9], pickups: true, shots: [], ebullets: [], removals: [3], events: [{ t: 'x' }] }));
  assert.equal(m.players.length, 2);
  assert.equal(m.players[1].ack, 9);
  assert.equal(m.players[0].weapon, 'shotgun');
  assert.ok(Math.abs(m.players[0].x - s.players[0].x) < 0.07);
  assert.equal(m.enemies.length, s.enemies.length);
  assert.deepEqual(m.enemies.map(e => e.kind), s.enemies.map(e => e.kind));
  assert.equal(m.pickups.length, s.pickups.length);
  assert.deepEqual(m.pickups.slice(-2).map(k => [k.kind, k.fade]), [['artifact', true], ['coin', false]]);
  assert.deepEqual(m.removals, [3]);
  assert.deepEqual(m.events, [{ t: 'x' }]);
});

test('Kopie des Mitspielers folgt dem Host: Raum, Gegner, Inventar, Figuren', () => {
  const { state, reps, maxErr } = session({ seed: 5, ticks: 2398 });   // endet genau auf einem Schnappschuss (jeder dritte Tick)
  const r = reps[1].state;
  assert.ok(state.stats.rooms >= 1, 'der Lauf sollte mindestens einen Raum schaffen');
  assert.equal(r.floor, state.floor);
  assert.equal(r.roomIndex, state.roomIndex);
  assert.equal(r.room.type, state.room.type);
  assert.deepEqual(r.room.tiles, state.room.tiles);
  assert.equal(r.enemies.length, state.enemies.length);
  assert.equal(r.pickups.length, state.pickups.length);
  assert.equal(r.status, state.status);
  state.players.forEach((p, i) => {
    const q = r.players[i];
    assert.equal(q.hp, p.hp); assert.equal(q.coins, p.coins); assert.equal(q.keys, p.keys); assert.equal(q.weapon, p.weapon);
    assert.deepEqual(q.artifacts, p.artifacts); assert.deepEqual(q.upgrades, p.upgrades);
    assert.equal(q.alive, p.alive);
  });
  // die fremde Figur (der Host) steht bis auf die Glättung am gemeldeten Ort
  assert.ok(Math.hypot(r.players[0].x - state.players[0].x, r.players[0].y - state.players[0].y) < 12);
  assert.ok(maxErr < 20, `Vorhersage weicht bis zu ${maxErr.toFixed(1)} Einheiten ab`);
});

test('Geschosse entstehen beim Mitspieler aus dem Schuss-Ereignis genauso wie beim Host', () => {
  // gleiche Nachricht -> gleiche Geschosse (Streuung kommt aus dem Zufallswert, nicht aus dem Spielzufall)
  const a = createGame({ seed: 1, chars: ['brummer'] }), b = createReplica({ chars: ['brummer'], localPid: 0 });
  a.bullets = [];
  step(a, [{ aim: 1, fire: true }]);
  const ev = a.events.find(e => e.t === 'shot');
  const host = createHost(a); host.collect();
  b.apply(host.snapshot());
  const pa = a.bullets.filter(x => x.owner === 'p'), pb = b.state.bullets.filter(x => x.owner === 'p');
  assert.equal(pb.length, 5);
  assert.equal(ev.seed >= 0 && ev.seed < 65536, true);
  pa.forEach((x, i) => {
    assert.ok(Math.abs(Math.atan2(x.vy, x.vx) - Math.atan2(pb[i].vy, pb[i].vx)) < 0.001, 'Winkel der Kugel ' + i);
    assert.equal(x.id, pb[i].id);
  });
});

test('Host geht: der Nächste übernimmt den Stand, die übrigen Kopien folgen ihm', () => {
  const chars = ['polster', 'flitzi', 'brummer'];
  const { state, reps } = session({ seed: 7, chars, ticks: 900 });
  const text = packState(state);
  assert.ok(text.length < 15000, 'passt in eine Nachricht des Relays');
  const s = unpackState(text), host = createHost(s), rep = reps[2];
  assert.equal(s.roomIndex, state.roomIndex); assert.equal(s.rng, state.rng); assert.deepEqual(s.plan, state.plan);
  assert.deepEqual(s.room.tiles, state.room.tiles);
  removePlayer(s, 0); host.collect(); host.resync();       // Platz 0 ist weg, Platz 1 rechnet jetzt
  rep.rehost(); rep.apply(host.snapshot());
  let out = [];
  for (let t = 0; t < 900 && s.status === 'playing'; t++) {
    out.push(rep.tick(botInput(rep.state, rep.state.players[2])));
    if (out.length >= 2) { host.pushInputs(2, encodeInputs(out)); out = []; }
    step(s, s.players.map((p, i) => (i === 1 ? botInput(s, p) : host.inputFor(i))));
    host.collect();
    if (t % 3 === 0) rep.apply(host.snapshot());
  }
  rep.apply(host.snapshot());
  assert.ok(s.players[0].gone && rep.state.players[0].gone);
  assert.equal(rep.state.roomIndex, s.roomIndex);
  assert.equal(rep.state.enemies.length, s.enemies.length);
  assert.deepEqual(rep.state.players.map(p => p.hp), s.players.map(p => p.hp));
  assert.ok(Math.hypot(rep.state.players[2].x - s.players[2].x, rep.state.players[2].y - s.players[2].y) < 25);
});

test('Spielstand für den Nachfolger bleibt auch mit Unmengen Beute klein genug', () => {
  const s = createGame({ seed: 1, players: 4 });
  for (let i = 0; i < 400; i++) s.pickups.push({ id: 5000 + i, kind: 'coin', x: 100, y: 100, vx: 0, vy: 0 });
  assert.ok(packState(s).length < 15000);
});

test('Datenmenge bleibt klein', () => {
  const two = session({ seed: 7, chars: ['polster', 'flitzi'], ticks: 1800 });
  const four = session({ seed: 7, chars: ['polster', 'flitzi', 'brummer', 'kraemer'], ticks: 1800 });
  const kb = (b, s) => b / s / 1024;
  const d2 = kb(two.bytesDown, two.seconds), d4 = kb(four.bytesDown, four.seconds), up = kb(two.bytesUp, two.seconds);
  console.log(`    Host sendet: 2 Spieler ${d2.toFixed(1)} kB/s, 4 Spieler ${d4.toFixed(1)} kB/s (gezählt je Empfänger); Mitspieler sendet ${up.toFixed(2)} kB/s`);
  assert.ok(d4 < 32, 'der Host muss klar unter den 64 kB/s des Relays bleiben');
  assert.ok(up < 1);
});

test('Küche mit vier Spielern läuft, ein Spieler darf gehen', () => {
  const { state, reps } = session({ seed: 4, chars: ['polster', 'flitzi', 'brummer', 'kraemer'], floor: 3, ticks: 1500, onTick(t, s) { if (t === 300) removePlayer(s, 2); } });
  assert.equal(state.players[2].gone, true);
  assert.equal(reps[1].state.players[2].gone, true);
  assert.equal(reps[1].state.room.theme, 'kitchen');
  assert.equal(reps[3].state.roomIndex, state.roomIndex);
});

test('Raumkennung und Rechenaufgabe des Relays', async () => {
  assert.equal(Buffer.from(sha256(new TextEncoder().encode('abc'))).toString('hex'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.match(roomId('CouchFight', 'x'), /^[0-9a-f]{32}$/);
  assert.notEqual(roomId('CouchFight', 'x'), roomId('CouchFight', 'y'));
  const n = await new Promise(res => solveProof('00112233445566778899aabbccddeeff', 10, res));
  assert.ok(checkProof('00112233445566778899aabbccddeeff', 10, n));
  assert.ok(!checkProof('00112233445566778899aabbccddeeff', 30, n));
});

test('Einsteigen mitten im Lauf: Zuschauer bis zum nächsten Raum, dann mit Starthilfe dabei, alle Kopien stimmen', () => {
  const chars = ['polster', 'flitzi'], s = createGame({ seed: 5, chars, floor: 3 }), host = createHost(s);
  const first = createReplica({ chars, localPid: 1 });
  const sync = (...reps) => { host.collect(); const b = host.snapshot(); for (const r of reps) r.apply(b); };
  sync(first);
  for (const p of s.players) p.upgrades = ['ram', 'sharp', 'heart'];
  assert.equal(freeSlot(s), 2);
  const add = (pid, char) => {
    addPlayer(s, char, pid); host.addSlot(pid);
    const rep = createReplica({ chars: s.players.map(p => p.char), localPid: pid });
    rep.apply(host.welcome());
    return rep;
  };
  const late = add(2, 'brummer'); first.addPlayer(2, 'brummer');
  const p = s.players[2];
  assert.equal(p.alive, false); assert.equal(p.upgrades.length, 3); assert.equal(new Set(p.upgrades).size, 3); assert.equal(p.coins, 25);
  for (let i = 0; i < 30; i++) { step(s, []); sync(first, late); }
  assert.equal(late.state.room.type, s.room.type); assert.deepEqual(late.state.room.tiles, s.room.tiles);
  assert.equal(late.state.players[2].alive, false); assert.equal(first.state.players[2].alive, false);
  assert.deepEqual(late.state.players[0].upgrades, s.players[0].upgrades);
  // durch die Tür genügen die beiden Lebenden
  const next = () => { s.enemies = []; s.room.cleared = true; s.room.left = 0; s.players.forEach(q => { if (q.alive) { q.invuln = 99; q.y = 0; } }); const i = s.roomIndex; step(s, []); assert.notEqual(s.roomIndex, i); sync(first, late); };
  next();
  assert.equal(p.alive, true); assert.equal(p.joining, false); assert.equal(p.hp, playerStats(p).maxHp);
  for (const r of [first, late]) { assert.equal(r.state.players[2].alive, true); assert.deepEqual(r.state.players[2].upgrades, p.upgrades); }
  // seine Eingaben kommen an
  const x = p.x;
  for (let i = 0; i < 12; i++) { host.pushInputs(2, encodeInputs([late.tick({ mx: 1, my: 0, aim: 0 })])); step(s, s.players.map((q, k) => (k === 2 ? host.inputFor(2) : {}))); sync(first, late); }
  assert.ok(p.x > x + 5);
  // der verlassene Platz wird wieder vergeben, auch wenn es Platz 0 ist; voll heißt voll
  removePlayer(s, 0); assert.equal(freeSlot(s), 0);
  add(0, 'flora'); assert.equal(s.players[0].char, 'flora'); assert.equal(s.players[0].gone, false);
  add(3, 'funki'); assert.equal(freeSlot(s), -1);
  // Host-Wechsel: der Wartende ist im vollen Stand enthalten
  const copy = unpackState(packState(s));
  assert.equal(copy.players[3].joining, true);
  copy.enemies = []; copy.room.cleared = true; copy.room.left = 0; copy.players.forEach(q => { if (q.alive) q.y = 0; }); step(copy, []);
  assert.equal(copy.players[3].alive, true);
});

test('Einsteigen in der Bereit-Runde: steht sofort neben den anderen; Verschlechterungen des Teams gelten auch für Neue', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const s = createGame({ seed, chars: ['polster'] });
    const p = addPlayer(s, 'flitzi', 1, true);
    assert.ok(p.alive && p.hp === 3 && p.upgrades.length === 0 && p.coins === 0);
    const x = p.x, y = p.y; step(s, [{}, { mx: 0, my: -1 }]); assert.ok(p.y < y, 'Seed ' + seed);
    s.players.forEach(q => { q.artifacts = ['lead'].concat(q.artifacts); });
    removePlayer(s, 0);
    assert.deepEqual(addPlayer(s, 'polster', 0).artifacts, p.artifacts);
  }
});

test('Jede Figur nur einmal: Blättern überspringt vergebene, gleiche Wünsche werden aufgelöst', () => {
  assert.equal(freeChar('polster', []), 'polster');
  assert.equal(freeChar('polster', ['polster', 'flitzi']), 'brummer');
  assert.equal(freeChar('polster', ['polster', 'noanator'], -1), 'klicki');   // rückwärts über den Anfang hinaus
  assert.deepEqual(uniqueChars(['viv', 'viv', 'franz', 'viv']), ['viv', 'franz', 'pommes', 'orki']);
  assert.deepEqual(uniqueChars(['funki', 'flora']), ['funki', 'flora']);
  assert.equal(new Set(uniqueChars(Array(8).fill('polster'))).size, 8);
});

test('Warteschlange: höchstens vier spielen, wer zuerst da war bleibt, wird einer frei rückt der Nächste nach', () => {
  const roster = new Map(), set = (peer, ...list) => roster.set(peer, { players: list.map(([id, char, out]) => ({ id, char, out })) });
  const names = list => list.map(s => `${s.peer}.${s.id}`).join(' ');
  set(1, [1, 'polster'], [2, 'flitzi'], [3, 'viv']);
  let seats = mergeSeats([], [1], roster, 1);
  set(2, [1, 'polster'], [2, 'franz'], [3, 'flora']);       // 3 + 3
  seats = mergeSeats(seats, [1, 2], roster, 1);
  assert.equal(names(playing(seats)), '1.1 1.2 1.3 2.1');
  assert.equal(names(benched(seats)), '2.2 2.3');
  assert.deepEqual(clashes(seats), [false, false, false, true, false, false], 'die zweite Polster ist schon in Benutzung, die erste behält sie');
  set(1, [1, 'polster'], [2, 'flitzi', true], [3, 'viv']);  // einer geht heraus: der Nächste rückt nach
  seats = mergeSeats(seats, [1, 2], roster, 1);
  assert.equal(names(playing(seats)), '1.1 1.3 2.1 2.2');
  assert.equal(names(benched(seats)), '2.3 1.2');
  set(1, [1, 'polster'], [2, 'flitzi'], [3, 'viv']);        // und stellt sich wieder hinten an
  seats = mergeSeats(seats, [1, 2], roster, 1);
  assert.equal(names(benched(seats)), '2.3 1.2');
  seats = mergeSeats(seats, [2], roster, 2);                // Browser 1 ist weg
  assert.equal(names(playing(seats)), '2.1 2.2 2.3');
  const full = [1, 2, 3, 4].map(id => ({ peer: 1, id, char: 'polster', out: false }));
  set(1, [1, 'polster'], [2, 'polster'], [3, 'polster'], [4, 'polster']);
  assert.ok(playing(mergeSeats(full, [2, 1], roster, 2)).some(s => s.peer === 2), 'der Host spielt immer mit');
  assert.deepEqual(cleanPlayers([{ id: 1, char: 'gibtsnicht' }, { id: 1, char: 'viv' }, null, { id: 'x' }]), [{ id: 1, char: 'polster', out: false }]);
  assert.deepEqual(cleanSeats('quatsch'), []);
});

test('Zwei Spieler an einem Browser: beide Figuren folgen ihren eigenen Eingaben', () => {
  const chars = ['polster', 'flitzi', 'brummer'], state = createGame({ seed: 5, chars }), host = createHost(state);
  host.collect();
  const rep = createReplica({ chars, locals: [1, 2] });
  rep.apply(host.snapshot());
  const toHost = [], toClient = [];
  let out = [], err = 0;
  for (let t = 0; t < 1200 && state.status === 'playing'; t++) {
    for (const p of state.players) p.hp = 4;
    while (toHost.length && toHost[0].at <= t) { const b = toHost.shift().b; host.pushInputs(inputPid(b), b); }
    while (toClient.length && toClient[0].at <= t) rep.apply(toClient.shift().b);
    out.push(rep.tick([1, 2].map(i => botInput(rep.state, rep.state.players[i]))));
    if (out.length >= 2) { [1, 2].forEach((pid, k) => toHost.push({ at: t + 3, b: encodeInputs(out.map(o => o[k]), pid) })); out = []; }
    step(state, state.players.map((p, i) => (i ? host.inputFor(i) : botInput(state, p))));
    host.collect();
    if (t % 3 === 0) toClient.push({ at: t + 3, b: host.snapshot() });
    if (t > 60 && rep.state.roomIndex === state.roomIndex) for (const i of [1, 2]) err = Math.max(err, Math.hypot(rep.state.players[i].x - state.players[i].x, rep.state.players[i].y - state.players[i].y));
  }
  assert.ok(Math.hypot(state.players[1].x - state.players[2].x, state.players[1].y - state.players[2].y) > 1);
  assert.ok(err < 90, `beide nah am Host (${err.toFixed(1)})`);
  assert.equal(rep.state.roomIndex, state.roomIndex);
});

test('Mitspieler verstummt: Seine Figur bleibt nach einer halben Sekunde stehen und schießt nicht weiter', () => {
  const host = createHost(createGame({ seed: 5, chars: ['polster', 'flitzi'] })), inp = quantInput({ mx: 1, my: 0, aim: 1, fire: true });
  host.pushInputs(1, encodeInputs([{ seq: 1, inp }], 1));
  assert.equal(host.inputFor(1).mx, 1);
  for (let i = 0; i < 20; i++) assert.equal(host.inputFor(1).fire, true, 'ein kurzer Aussetzer ändert nichts');
  for (let i = 0; i < 20; i++) host.inputFor(1);
  const still = host.inputFor(1);
  assert.deepEqual([still.mx, still.fire], [0, false]);
  assert.equal(still.aim, inp.aim, 'die Blickrichtung bleibt');
  host.pushInputs(1, encodeInputs([{ seq: 2, inp }], 1));
  assert.equal(host.inputFor(1).fire, true, 'und weiter geht es');
});

test('Preise im Laden kommen auch über 255 Münzen richtig an (Wucherzins nach dem Verkauf)', async () => {
  const { createGame } = await import('../src/sim/game.js');
  const { createHost } = await import('../src/net/host.js');
  const { createReplica } = await import('../src/net/replica.js');
  const s = createGame({ seed: 5, players: 2 });
  s.pickups.push({ id: s.nextId++, kind: 'weapon', ref: 'shotgun', price: 440, x: 100, y: 100, vx: 0, vy: 0 });
  const host = createHost(s), rep = createReplica({ chars: s.players.map(p => p.char), localPid: 1 });
  rep.apply(host.welcome());
  assert.equal(rep.state.pickups.find(p => p.kind === 'weapon' && p.ref === 'shotgun').price, 440);
});
