// Wirkungen der Waffen und Verbesserungen
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, step, enemyBullet, spawnEnemy, updateBullets, spawnShot } from '../src/sim/game.js';
import { WEAPONS, UPGRADES, ENEMIES, T } from '../src/sim/data.js';
import { playerStats, teamStats, openUpgrades, weaponDps } from '../src/sim/stats.js';
import { createHost } from '../src/net/host.js';
import { createReplica } from '../src/net/replica.js';

// Leerer Raum, Spieler links in der Mitte, Gegner an festen Orten
function arena(weapon, enemies = [], upgrades = []) {
  const s = createGame({ seed: 3 }), p = s.players[0], proto = s.enemies[0];
  s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t));
  s.room.guaranteed = [];
  s.enemies = enemies.map((e, i) => ({ ...proto, still: false, id: 5000 + i, kind: 'splitter', r: ENEMIES.splitter.r, hp: 500, maxHp: 500, spawnT: 0, kx: 0, ky: 0, ...e }));
  p.x = 100; p.y = 136; p.weapon = weapon; p.upgrades = upgrades; p.invuln = 0;
  return { s, p };
}
const run = (s, n, inp = {}) => { for (let i = 0; i < n; i++) step(s, [{ aim: 0, ...inp }]); };
const fire = s => step(s, [{ aim: 0, fire: true }]);

test('Auswahl: 46 Waffen, 15 Verbesserungen, alle beschrieben', () => {
  const found = Object.values(WEAPONS).filter(w => !w.part);
  assert.equal(found.length, 46);
  assert.equal(Object.keys(UPGRADES).length, 15);
  for (const w of found) assert.ok(w.desc && w.how, w.name);
  for (const w of Object.values(WEAPONS)) if (w.part) assert.equal(w.price, 0, 'Splitter dürfen nie in Laden oder Truhe liegen');
});

test('Wechselgeld, Bierflaschen, Pommes und Handball: nur als Startwaffe, nie zu finden, nach dem Tausch für immer weg', () => {
  for (const [char, own] of [['viv', 'change'], ['franz', 'beer'], ['pommes', 'fries'], ['orki', 'handball'], ['klicki', 'mouse'], ['noanator', 'brick']]) {
    const s = createGame({ seed: 3, chars: [char] }), p = s.players[0];
    assert.equal(p.weapon, own); assert.equal(WEAPONS[own].price, 0);
    s.enemies = []; s.pickups = [{ id: 9001, kind: 'weapon', ref: 'smg', x: p.x, y: p.y, vx: 0, vy: 0 }];
    step(s, [{ interact: true }]);
    assert.equal(p.weapon, 'smg'); assert.ok(!s.pickups.some(k => k.kind === 'weapon'));
    step(s, [{}]);
    s.pickups = [{ id: 9002, kind: 'weapon', ref: 'twin', x: p.x, y: p.y, vx: 0, vy: 0 }];
    step(s, [{ interact: true }]);
    assert.equal(p.weapon, 'twin'); assert.ok(s.pickups.some(k => k.ref === 'smg'), 'andere Waffen fallen wie bisher zu Boden');
  }
  for (let seed = 1; seed <= 60; seed++) {
    const s = createGame({ seed, chars: ['viv', 'franz', 'pommes', 'orki'] });
    s.plan = ['combat', 'shop', 'combat', 'combat', 'boss']; s.enemies = []; s.room.cleared = true; s.players.forEach(p => { p.y = 0; }); step(s, []);
    assert.equal(s.room.type, 'shop'); assert.ok(s.pickups.every(k => k.kind !== 'weapon' || !WEAPONS[k.ref].own));
  }
});

test('Farbeimer: Klecks bleibt liegen, schadet dauernd, aber mehrere übereinander nicht mehr als einer', () => {
  const { s, p } = arena('paint', [{ x: 140, y: 136, hp: 1e6, maxHp: 1e6 }]), e = s.enemies[0], hold = () => Object.assign(e, { x: 140, y: 136, kx: 0, ky: 0 });
  s.bullets = [];
  spawnShot(s, p, 'paint', 128, 136, 0, 1, 1);
  for (const b of s.bullets) Object.assign(b, { x: 140, y: 136, vx: 0, vy: 0 });
  assert.equal(s.bullets.length, 3);
  for (let i = 0; i < 60; i++) { hold(); step(s, [{}]); }
  assert.equal(1e6 - e.hp, 4 * WEAPONS.paint.dmg);
  assert.equal(s.bullets.length, 3, 'Gegner lösen den Klecks nicht auf');
  Object.assign(e, { x: 300, y: 136 }); const hp = e.hp; e.still = true;
  for (let i = 0; i < 30; i++) { Object.assign(e, { x: 300, y: 136 }); step(s, [{}]); }
  assert.equal(e.hp, hp, 'außerhalb kein Schaden');
  for (let i = 0; i < 260; i++) { Object.assign(e, { x: 300, y: 136 }); step(s, [{}]); }
  assert.equal(s.bullets.filter(b => b.puddle).length, 0, 'nach fünf Sekunden weg');
});

test('Schaden pro Sekunde: die angezeigte Zahl stimmt mit dem Spiel überein, auch mit Verbesserungen', () => {
  const measure = (id, upgrades) => {
    const d = id === 'keys' ? 32 : 18, { s, p } = arena(id, [{ x: 100 + d, y: 136, r: ENEMIES.crawler.r, hp: 1e6, maxHp: 1e6 }], upgrades), e = s.enemies[0];
    let sum = 0;
    for (let i = 0; i < 2100; i++) {
      Object.assign(p, { x: 100, y: 136, invuln: 99 }); Object.assign(e, { x: 100 + d, y: 136, kx: 0, ky: 0 });
      const hp = e.hp; step(s, [{ aim: 0, fire: true }]); if (i >= 300) sum += hp - e.hp;
    }
    return [sum / 30, weaponDps(p, id)];
  };
  for (const id of Object.keys(WEAPONS).filter(k => !WEAPONS[k].part)) for (const up of [[], ['sharp', 'rapid']]) {
    const [real, shown] = measure(id, up);
    assert.ok(Math.abs(real - shown) < Math.max(0.4, shown * 0.1), `${id} ${up}: gemessen ${real.toFixed(1)}, angezeigt ${shown.toFixed(1)}`);
  }
  const best = Object.keys(WEAPONS).filter(k => !WEAPONS[k].part).sort((a, b) => measure(b, [])[1] - measure(a, [])[1])[0];
  assert.equal(best, 'swat');
});

test('Laden: zwei Spalten Waffen, zwei Verbesserungen, dann zwei Herzen und ein Schlüssel; Auswahl zufällig, nichts doppelt', () => {
  const ids = Object.keys(UPGRADES), first = new Set(), keyAt = new Set();
  for (let seed = 1; seed < 80; seed++) {
    const s = createGame({ seed });
    if (seed % 2) s.players[0].upgrades = [...ids, 'shoes'];   // Turnschuhe zweimal, Magnetgürtel einmal: beide ausgereizt
    s.plan[1] = 'shop'; s.enemies = []; s.room.cleared = true; s.players.forEach(q => { q.y = 5; });
    step(s, [{}]);
    assert.equal(s.room.type, 'shop'); assert.equal(s.pickups.length, 15);
    assert.equal(new Set(s.pickups.map(p => p.x + '/' + p.y)).size, 15);
    assert.ok(s.pickups.every(p => p.price > 0));
    const cols = [...new Set(s.pickups.map(p => p.x))].sort((a, b) => a - b).map(x => s.pickups.filter(p => p.x === x).sort((a, b) => a.y - b.y).map(p => p.kind));
    assert.deepEqual(cols.slice(0, 4).map(c => c.join()), ['weapon,weapon,weapon', 'weapon,weapon,weapon', 'upgrade,upgrade,upgrade', 'upgrade,upgrade,upgrade']);
    assert.deepEqual([...cols[4]].sort(), ['heart', 'heart', 'key']); keyAt.add(cols[4].indexOf('key'));
    for (const kind of ['weapon', 'upgrade']) { const refs = s.pickups.filter(p => p.kind === kind).map(p => p.ref); assert.equal(new Set(refs).size, refs.length); }
    if (seed % 2) assert.ok(!s.pickups.some(p => p.ref === 'shoes' || p.ref === 'magnet'), 'Turnschuhe und Magnetgürtel sind ausgereizt');
    first.add(s.pickups[0].ref);
  }
  assert.ok(first.size > 15, 'immer andere Waffen'); assert.equal(keyAt.size, 3);
});

test('Klebespritze bremst, Chilistreuer brennt nach', () => {
  const a = arena('glue', [{ x: 150, y: 136 }]); fire(a.s); run(a.s, 20);
  assert.ok(a.s.enemies[0].slowT > 0);
  const b = arena('chili', [{ x: 150, y: 136 }]); fire(b.s); run(b.s, 30);
  const hp = b.s.enemies[0].hp; run(b.s, 60);
  assert.ok(b.s.enemies[0].hp < hp, 'verliert ohne weitere Treffer Leben');
});

test('Steckdosenblitz springt über, Bratpfanne stößt weg', () => {
  const a = arena('spark', [{ x: 150, y: 136 }, { x: 190, y: 160 }, { x: 230, y: 136 }]); fire(a.s); run(a.s, 12);
  assert.ok(a.s.enemies.every(e => e.hp < 500));
  const b = arena('pan', [{ x: 124, y: 136 }]); fire(b.s); run(b.s, 8);
  assert.ok(b.s.enemies[0].x > 132, 'steht bei ' + b.s.enemies[0].x);
});

test('Mine bleibt liegen und explodiert bei Berührung, Ei zerplatzt in Splitter', () => {
  const a = arena('mine'); fire(a.s); run(a.s, 100);
  assert.equal(a.s.bullets.length, 1);
  const m = a.s.bullets[0];
  a.s.enemies = [{ ...arena('mine', [{ x: m.x + 20, y: m.y }]).s.enemies[0] }];
  run(a.s, 60);
  assert.ok(a.s.enemies[0].hp < 500); assert.equal(a.s.bullets.length, 0);
  const b = arena('egg'); fire(b.s);
  let shells = 0;
  for (let i = 0; i < 80; i++) { run(b.s, 1); shells = Math.max(shells, b.s.bullets.filter(x => x.weapon === 'shell').length); }
  assert.equal(shells, 6);
});

test('Schlüsselbund trifft überall im Kreis, auch direkt an der Figur, und nicht darüber hinaus', () => {
  const dealt = d => {
    const { s, p } = arena('keys', [{ x: 200, y: 136 }]), e = s.enemies[0], from = e.hp;
    for (let i = 0; i < 260; i++) { p.x = 200 - d; p.y = 136; p.hp = 4; p.invuln = 60; e.x = 200; e.y = 136; step(s, [{ aim: 0, fire: true }]); }
    return from - e.hp;
  };
  for (const d of [0, 10, 20, 32]) assert.ok(dealt(d) >= 30, `Abstand ${d}: ${dealt(d)}`);
  assert.equal(dealt(60), 0);
});

test('Schlüsselbund kreist, Doppelföhn schießt in zwei Richtungen, Rakete beschleunigt', () => {
  const a = arena('keys'); fire(a.s); run(a.s, 40);
  assert.equal(a.s.bullets.length, 3);
  for (const b of a.s.bullets) assert.ok(Math.abs(Math.hypot(b.x - a.p.x, b.y - a.p.y) - 32) < 0.01);
  const d = arena('dual'); fire(d.s);
  assert.ok(d.s.bullets.some(b => b.vx > 0) && d.s.bullets.some(b => b.vx < 0));
  const r = arena('rocket'); fire(r.s); const v = r.s.bullets[0].vx; run(r.s, 25);
  assert.ok(r.s.bullets[0].vx > v * 3);
});

test('Federkern: Berührung und Schüsse prallen mit der angegebenen Chance ab, Lava nicht', () => {
  const rate = (n, shot) => {
    const { s, p } = arena('pistol', shot ? [{ x: 400, y: 60 }] : [{ x: 104, y: 136 }], new Array(n).fill('spring'));
    let dodged = 0, tries = 0;
    for (let i = 0; i < 4000; i++) {
      p.invuln = 0; p.hp = 4; p.x = 100; p.y = 136;
      s.enemies[0].x = shot ? 400 : 104; s.enemies[0].y = shot ? 60 : 136;
      s.bullets = shot ? [enemyBullet(9000 + i, 100, 136, 0, 1)] : [];
      step(s, [{ aim: 0 }]);
      const hit = s.events.some(e => e.t === 'hurt'), off = s.events.find(e => e.t === 'dodge');
      assert.ok(!(hit && off), 'nie beides');
      if (hit || off) tries++;
      if (off) { dodged++; assert.equal(p.hp, 4); assert.equal(off.shot, !!shot); assert.ok(p.invuln > 0, 'kurz geschützt, sonst zählt die nächste Berührung sofort'); if (shot) assert.ok(!s.bullets.some(b => b.id === 9000 + i)); }
    }
    assert.ok(tries > 3900);
    return dodged / tries;
  };
  for (const shot of [false, true]) {
    assert.equal(rate(0, shot), 0);
    assert.ok(Math.abs(rate(1, shot) - 0.2) < 0.03);
    assert.ok(Math.abs(rate(3, shot) - 0.488) < 0.03);       // 1 - 0,8³: mehrere wirken zusammen, nie 100 %
  }
  const { s, p } = arena('pistol', [{ x: 400, y: 60 }], new Array(20).fill('spring'));
  s.room.tiles = s.room.tiles.map(t => (t === T.FLOOR ? T.LAVA : t));
  step(s, [{ aim: 0 }]);
  assert.ok(s.events.some(e => e.t === 'hurt') && p.hp === 3, 'Lava trifft immer');
});

test('Zweitlauf, Kissenpanzer, Herzdieb, Rempler, Magnetgürtel', () => {
  const a = arena('pistol', [], ['extra', 'extra']); fire(a.s);
  assert.equal(a.s.bullets.length, 3);

  const b = arena('pistol', [{ x: 104, y: 136 }], ['pillow']); b.p.shield = 1; const hp = b.p.hp;
  run(b.s, 1);
  assert.equal(b.p.hp, hp); assert.equal(b.p.shield, 0);
  b.p.invuln = 0; run(b.s, 1);
  assert.equal(b.p.hp, hp - 1);

  const c = arena('pistol', [{ x: 130, y: 136, hp: 1, kind: 'crawler' }, { x: 400, y: 60 }], ['leech']); c.p.hp = 2; c.p.leechN = 14;
  fire(c.s); run(c.s, 10);
  assert.equal(c.p.hp, 3);

  const d = arena('pistol', [{ x: 125, y: 136 }], ['ram']);
  step(d.s, [{ aim: 0, mx: 1, dash: true }]); run(d.s, 6);
  assert.equal(d.s.enemies[0].hp, 495, 'ein Treffer je Sprint');

  const coin = { id: 9000, kind: 'coin', x: 180, y: 136, vx: 0, vy: 0 };
  const e = arena('pistol', [{ x: 400, y: 60 }], ['magnet']); e.s.pickups = [{ ...coin }]; run(e.s, 1);
  const f = arena('pistol', [{ x: 400, y: 60 }]); f.s.pickups = [{ ...coin }]; run(f.s, 1);
  assert.ok(e.s.pickups[0].x < 180); assert.equal(f.s.pickups[0].x, 180);
});

test('Jede Waffe fliegt beim Mitspieler wie beim Host, auch mit Zweitlauf', () => {
  for (const id of Object.keys(WEAPONS).filter(w => !WEAPONS[w].part)) {
    const { s, p } = arena(id, [], ['extra']), host = createHost(s);
    s.enemies = [{ ...arena(id, [{ x: 440, y: 40 }]).s.enemies[0], spawnT: 9999 }];
    const r = createReplica({ chars: ['polster'], localPid: 0 });
    host.resync(); host.collect(); r.apply(host.snapshot());
    let before = new Map();                             // Host einen Tick früher: so weit hinkt die Kopie hier nach
    for (let t = 0; t < 70; t++) {
      step(s, [{ aim: 0.3, fire: t === 0 }]); host.collect(); r.apply(host.snapshot());
      const mine = new Map(r.state.bullets.filter(b => !b.dead).map(b => [b.id, b])), now = new Map(s.bullets.map(b => [b.id, { ...b }]));
      for (const [k, b] of now) if (before.has(k)) assert.ok(mine.has(k), `${id} Tick ${t}: ${b.weapon} fehlt beim Mitspieler`);
      for (const [k, b] of mine) {
        const h = before.get(k) || now.get(k);
        assert.ok(h, `${id} Tick ${t}: ${b.weapon} gibt es nur beim Mitspieler`);
        assert.equal(b.weapon, h.weapon);
        assert.ok(Math.hypot(b.x - h.x, b.y - h.y) < 10, `${id} Tick ${t}: ${Math.hypot(b.x - h.x, b.y - h.y).toFixed(1)} daneben`);
      }
      r.tick({});
      before = now;
    }
    assert.equal(p.alive, true);
  }
});

test('Waffenvergleich rechnet Verbesserungen ein, und sie bleiben beim Waffenwechsel', async () => {
  const { weaponStats } = await import('../src/sim/stats.js');
  const s = createGame({ seed: 4 }), p = s.players[0];
  const plain = weaponStats(p, 'rocket');
  p.upgrades.push('sharp', 'scope', 'extra');
  const geared = weaponStats(p, 'rocket');
  assert.equal(geared.count, plain.count + 1);
  assert.ok(geared.dmg > plain.dmg && geared.range > plain.range);
  s.enemies = [];
  s.pickups.push({ id: 999, kind: 'weapon', ref: 'rocket', x: p.x, y: p.y, vx: 0, vy: 0 });
  step(s, [{ interact: true }]);
  assert.equal(p.weapon, 'rocket');
  assert.deepEqual(p.upgrades, ['sharp', 'scope', 'extra']);
});

test('Zweitlauf gibt dem Ei mehr Splitter, Fernrohr der Mine einen größeren Knall', () => {
  const shells = ups => {
    const s = createGame({ seed: 4 }), p = s.players[0];
    s.room.tiles = s.room.tiles.map(t => (t === T.ROCK || t === T.CRATE ? T.FLOOR : t));
    s.enemies = []; p.weapon = 'egg'; p.upgrades = ups; p.x = 100; p.y = 150; p.aim = 0; p.cooldown = 0;
    step(s, [{ aim: p.aim, fire: true }]);
    const eggs = s.bullets.filter(b => b.weapon === 'egg').length;
    for (let i = 0; i < 80 && !s.bullets.some(b => b.weapon === 'shell'); i++) step(s, [{ aim: p.aim }]);
    return { eggs, shells: s.bullets.filter(b => b.weapon === 'shell').length };
  };
  assert.deepEqual(shells([]), { eggs: 1, shells: 6 });
  const more = shells(['extra']);
  assert.equal(more.eggs, 2);
  assert.ok(more.shells >= 8, 'Splitter: ' + more.shells);
  const blast = ups => {
    const s = createGame({ seed: 4 }), p = s.players[0];
    s.enemies = []; p.weapon = 'mine'; p.upgrades = ups; p.cooldown = 0;
    step(s, [{ aim: 0, fire: true }]);
    return s.bullets.find(b => b.weapon === 'mine').explode;
  };
  assert.equal(blast([]), WEAPONS.mine.explode);
  assert.ok(Math.abs(blast(['scope']) - WEAPONS.mine.explode * 1.3) < 0.01);
});

test('Nahkampf trifft nur aus der Nähe, der Pömpel zieht heran', () => {
  for (const id of ['broom', 'swat', 'pin', 'mop', 'iron']) {
    const hit = dist => {
      const { s } = arena(id, [{ x: 100 + dist, y: 150 }]);
      const hp = s.enemies[0].hp;
      fire(s); run(s, 20);
      return !s.enemies.length || s.enemies[0].hp < hp;
    };
    assert.ok(hit(24), id + ' trifft aus der Nähe nicht');
    assert.ok(!hit(110), id + ' trifft aus der Ferne');
  }
  const { s } = arena('plunger', [{ x: 190, y: 150 }]);
  s.enemies[0].speed = 0;
  fire(s); run(s, 40);
  assert.ok(s.enemies[0].x < 180, 'Gegner steht bei ' + s.enemies[0].x);
});

test('Neue Skills: Bohrspitze, Knallkissen, Turnschuhe, Volle Taschen, Türzoll, Aufgedrehte Brut, Schwere Tasche', () => {
  const two = ups => {
    const { s } = arena('pistol', [{ x: 150, y: 136 }, { x: 180, y: 136 }], ups);
    fire(s); run(s, 40);
    return s.enemies.filter(e => e.hp < 500).length;
  };
  assert.equal(two([]), 1);
  assert.equal(two(['drill']), 2);
  const { s, p } = arena('pistol', [{ x: 104, y: 136 }], ['bang']);
  run(s, 30);
  assert.ok(p.hp < 4, 'nicht verletzt');
  assert.ok(s.enemies[0].hp < 500, 'Knallkissen trifft nicht');
  const st = (o) => playerStats({ char: 'polster', artifacts: [], upgrades: [], coins: 0, ...o });
  assert.ok(Math.abs(st({ upgrades: ['shoes'] }).dashCd - 0.6) < 1e-9);
  assert.equal(st({ artifacts: ['satchel'] }).dashCd, 2);
  assert.equal(st({ artifacts: ['pockets'] }).speed, 1);
  assert.ok(Math.abs(st({ artifacts: ['pockets'], coins: 100 }).speed - 0.6) < 1e-9);
  assert.ok(Math.abs(st({ artifacts: ['pockets'], coins: 900 }).speed - 0.55) < 1e-9);
  const t = createGame({ seed: 5, chars: ['polster', 'polster'] });
  t.players[0].artifacts = ['toll', 'hyper']; t.players[0].coins = 12; t.players[1].coins = 3;
  assert.equal(teamStats(t).enemySpeed, 1.25);
  t.enemies = []; t.room.left = 0; t.plan[1] = 'combat';   // im Laden würde der Türzoll gleich mitverkauft
  for (let i = 0; i < 400 && t.roomIndex === 0; i++) { for (const q of t.players) { q.x = 240; q.y = 0; } step(t, [{}, {}]); }
  assert.equal(t.roomIndex, 1);
  assert.equal(t.players[0].coins, 7);
  assert.equal(t.players[1].coins, 3);
});

test('Verbesserungen: jede wirkt zweimal (außer Magnetgürtel), ein drittes Mal gibt es nicht', () => {
  const ids = Object.keys(UPGRADES).filter(id => !UPGRADES[id].max), { s, p } = arena('pistol');
  for (const id of ids) {
    p.upgrades = [id]; p.coins = 100; const one = JSON.stringify(playerStats(p));
    s.pickups = [{ id: 9000 + s.tick, kind: 'upgrade', ref: id, price: 30, x: p.x, y: p.y, vx: 0, vy: 0 }];
    step(s, [{ aim: 0 }]); step(s, [{ aim: 0, interact: true }]);
    assert.deepEqual(p.upgrades, [id, id]); assert.equal(p.coins, 70, id);
    assert.notEqual(JSON.stringify(playerStats(p)), one, id);
    s.pickups = [{ id: 9500 + s.tick, kind: 'upgrade', ref: id, price: 30, x: p.x, y: p.y, vx: 0, vy: 0 }];
    step(s, [{ aim: 0 }]); step(s, [{ aim: 0, interact: true }]);
    assert.deepEqual(p.upgrades, [id, id], id + ': kein drittes Mal'); assert.equal(p.coins, 70, id);
  }
  assert.equal(UPGRADES.magnet.max, 1);
});

test('Turnschuhe: höchstens zwei je Spieler, danach bietet sie niemand mehr an', () => {
  const { s, p } = arena('pistol'), offer = price => { s.pickups = [{ id: 9000 + s.tick, kind: 'upgrade', ref: 'shoes', price, x: p.x, y: p.y, vx: 0, vy: 0 }]; step(s, [{ aim: 0 }]); step(s, [{ aim: 0, interact: true }]); return s.events; };
  p.coins = 100; offer(25); offer(25);
  assert.deepEqual(p.upgrades, ['shoes', 'shoes']);
  for (const price of [25, 0]) assert.ok(offer(price).some(e => e.t === 'msg' && e.code === 'maxed'));
  assert.equal(p.upgrades.length, 2); assert.equal(p.coins, 50); assert.equal(s.pickups.length, 1);
  assert.ok(!openUpgrades(s).includes('shoes'));
  const t = createGame({ seed: 8, chars: ['polster', 'flitzi'] }); t.players[0].upgrades = ['shoes', 'shoes'];
  assert.ok(openUpgrades(t).includes('shoes'), 'dem zweiten Spieler fehlen sie noch');
});

test('Rempler: jeder weitere schadet mehr und stößt weiter weg', () => {
  const run = n => {
    const { s, p } = arena('pistol'); p.upgrades = Array(n).fill('ram'); p.x = 150; p.y = 136; s.pickups = [];
    const e = spawnEnemy(s, 'spitter', 175, 136, { spawnT: 0, hp: 500, maxHp: 500 });
    step(s, [{ mx: 1, my: 0, aim: 0, dash: true }]);
    for (let i = 0; i < 8; i++) step(s, [{ mx: 1, my: 0, aim: 0, dash: true }]);
    return { hurt: 500 - e.hp, x: e.x };
  };
  const a = run(1), b = run(2), c = run(3);
  assert.deepEqual([a.hurt, b.hurt, c.hurt], [5, 10, 15]);
  assert.ok(b.x > a.x + 3 && c.x > b.x + 3, [a.x, b.x, c.x].join(' '));
});

test('Magnet: 2,5-fach heißt 105 Einheiten, beim Sparfuchs zählen Figur und Gürtel zusammen', () => {
  const st = (char, upgrades) => playerStats({ char, artifacts: [], upgrades, coins: 0 }).magnet;
  assert.equal(st('polster', []), 1); assert.equal(st('polster', ['magnet']), 2.5);
  assert.equal(st('fuchs', []), 2); assert.equal(st('fuchs', ['magnet']), 3.5);
  for (const [dist, moves] of [[104, true], [106, false]]) {
    const { s, p } = arena('pistol', [{ x: 440, y: 60 }], ['magnet']);
    s.pickups = [{ id: 1, kind: 'coin', x: p.x + dist, y: p.y, vx: 0, vy: 0 }];
    run(s, 1);
    assert.equal(s.pickups[0].x < p.x + dist, moves, 'Abstand ' + dist);
  }
});

test('Seelenschussbogen: prallt einmal ab, explodiert bei der zweiten Berührung und heilt ein halbes Herz', () => {
  const booms = [], watch = (s, n) => { for (let i = 0; i < n; i++) { step(s, [{ aim: 0 }]); booms.push(...s.events.filter(e => e.t === 'explode')); } };
  const a = arena('soul', [{ x: 60, y: 136, t: 9999 }]); fire(a.s);   // Gegner hinter der Figur: hält nur den Raum offen
  assert.equal(a.s.bullets.length, 3);
  watch(a.s, 103); assert.equal(booms.length, 0, 'erste Wand: noch kein Knall');
  assert.ok(a.s.bullets.length === 3 && a.s.bullets.every(b => b.bounce === 0));

  // Gegner zweimal berührt: erst Treffer, dann Explosion am nächsten Gegner, die Figur steht im Umkreis
  const heal = (hp, far, empty) => {
    const { s, p } = arena('soul', empty ? [{ x: 400, y: 60 }] : [{ x: 122, y: 136 }, { x: 128, y: 136 }]);
    p.hp = hp; if (far) s.enemies.forEach(e => { e.x += 80; });
    p.invuln = 9999; s.enemies.forEach(e => { e.slowT = 0; });
    const ev = []; step(s, [{ aim: 0, fire: true }]);
    for (let i = 0; i < 40; i++) { step(s, [{ aim: 0 }]); ev.push(...s.events); }
    return { hp: p.hp, heals: ev.filter(e => e.t === 'heal').length, booms: ev.filter(e => e.t === 'explode').length };
  };
  assert.deepEqual({ ...heal(2), booms: 0 }, { hp: 2.5, heals: 1, booms: 0 });   // drei Pfeile, aber nur eine Heilung
  assert.equal(heal(4).heals, 0, 'volle Herzen');
  assert.equal(heal(2, true).hp, 2, 'zu weit weg');

  // an der Wand ohne Gegner im Umkreis: Knall, aber keine Heilung
  const w = arena('soul', [{ x: 400, y: 60 }]); w.p.x = 26; w.p.y = 30; w.p.hp = 2; w.p.invuln = 9999;
  let n = 0; step(w.s, [{ aim: -2.4, fire: true }]);
  for (let i = 0; i < 160; i++) { w.s.enemies.forEach(e => { e.x = 400; e.y = 200; }); step(w.s, [{ aim: 0 }]); n += w.s.events.filter(e => e.t === 'explode').length; }
  assert.ok(n >= 1); assert.equal(w.p.hp, 2);
});

test('Goldenes Herz: heilt drei, der Überschuss wird blau, und kommt beim Mitspieler an', () => {
  const { s, p } = arena('pistol', [{ x: 400, y: 60 }]), gold = () => s.pickups.filter(k => k.kind === 'goldheart').length;
  const put = () => { s.pickups = [{ id: 9001, kind: 'goldheart', x: p.x, y: p.y, vx: 0, vy: 0, price: 0 }]; run(s, 6); };
  for (const [hp, blue] of [[1, 0], [2, 1], [2.5, 1], [3, 2], [4, 3]]) {
    p.hp = hp; p.blue = 0; put();
    assert.deepEqual([p.hp, p.blue, gold()], [4, blue, 0], `bei ${hp} Herzen`);
  }
  const chars = ['polster', 'flitzi'], g = createGame({ seed: 3, chars }), host = createHost(g), rep = createReplica({ chars, localPid: 1 });
  g.pickups.push({ id: 9002, kind: 'goldheart', x: 200, y: 100, vx: 0, vy: 0, price: 0 }); host.collect(); rep.apply(host.snapshot());
  assert.ok(rep.state.pickups.some(k => k.kind === 'goldheart'));
});

test('Blaues Herz: unbegrenzt sammelbar, fängt je einen ganzen Treffer ab, auch auf Unmöglich', () => {
  const { s, p } = arena('pistol', [{ x: 400, y: 60 }]); s.diff = 3;
  for (let i = 0; i < 7; i++) s.pickups.push({ id: 9001 + i, kind: 'blueheart', x: p.x, y: p.y, vx: 0, vy: 0, price: 0 });
  run(s, 12); assert.equal(p.blue, 7); assert.equal(p.hp, 4);
  const hit = () => { p.invuln = 0; s.bullets.push(enemyBullet(9100, p.x + 8, p.y, Math.PI, 1)); run(s, 6); };
  hit(); assert.equal(p.blue, 6); assert.equal(p.hp, 4);
  p.shield = 1; hit(); assert.equal(p.shield, 0); assert.equal(p.blue, 6);   // erst der Kissenpanzer, der lädt wieder
  p.blue = 0; hit(); assert.equal(p.hp, 1);
});

test('Totem: höchstens eines, belebt einmal mit vollen Herzen, danach ist Schluss', () => {
  const { s, p } = arena('pistol', [{ x: 400, y: 60 }]), die = () => { p.hp = 1; p.invuln = 0; s.bullets.push(enemyBullet(9100, p.x + 8, p.y, Math.PI, 1)); run(s, 6); };
  for (const id of [9001, 9002]) s.pickups.push({ id, kind: 'totem', x: p.x, y: p.y, vx: 0, vy: 0, price: 0 });
  run(s, 12); assert.equal(p.totem, 1); assert.equal(s.pickups.filter(k => k.kind === 'totem').length, 1);
  s.pickups = []; die();
  assert.ok(p.alive); assert.equal(p.hp, 4); assert.equal(p.totem, 0); assert.ok(p.invuln > 100); assert.equal(s.status, 'playing');
  die(); assert.ok(!p.alive); assert.equal(s.status, 'gameover');
});

test('Blaue Herzen, Totem und blinkende Beute kommen beim Mitspieler an', () => {
  const chars = ['polster', 'flitzi'], g = createGame({ seed: 3, chars }), host = createHost(g), rep = createReplica({ chars, localPid: 1 });
  g.players[0].blue = 12; g.players[1].totem = 1;
  g.pickups = ['blueheart', 'totem', 'coin'].map((kind, i) => ({ id: 9002 + i, kind, x: 200, y: 100, vx: 0, vy: 0, price: 0, fade: kind === 'coin' }));
  host.collect(); rep.apply(host.snapshot());
  assert.deepEqual(rep.state.players.map(p => [p.blue, p.totem]), [[12, 0], [0, 1]]);
  assert.deepEqual(rep.state.pickups.map(k => [k.kind, !!k.fade]), [['blueheart', false], ['totem', false], ['coin', true]]);
});

test('Halbe Herzen: ein Treffer lässt ein halbes übrig, ein Herz füllt nie über voll, der Mitspieler sieht sie', () => {
  const { s, p } = arena('pistol', [{ x: 400, y: 60 }]);
  p.hp = 1.5; s.bullets.push(enemyBullet(9000, p.x + 8, p.y, Math.PI, 1)); run(s, 6);
  assert.equal(p.hp, 0.5); assert.ok(p.alive);
  p.hp = 3.5; s.pickups.push({ id: 9001, kind: 'heart', x: p.x, y: p.y, vx: 0, vy: 0, price: 0 }); run(s, 6);
  assert.equal(p.hp, 4);
  const chars = ['polster', 'flitzi'], g = createGame({ seed: 3, chars }), host = createHost(g), rep = createReplica({ chars, localPid: 1 });
  g.players[0].hp = 2.5; host.collect(); rep.apply(host.snapshot());
  assert.equal(rep.state.players[0].hp, 2.5);
});

test('Seelenschussbogen: beim Mitspieler fliegt kein Pfeil weiter, der beim Host schon explodiert ist', () => {
  const chars = ['polster', 'flitzi'], g = createGame({ seed: 3, chars }), host = createHost(g), rep = createReplica({ chars, localPid: 1 });
  g.players[0].weapon = 'soul';
  host.collect(); rep.apply(host.snapshot());
  let booms = 0, ghosts = 0, max = 0;
  for (let i = 0; i < 900; i++) {
    g.players.forEach(p => { p.invuln = 99; }); g.enemies.forEach(e => { e.hp = e.maxHp; });
    step(g, [{ aim: i / 60, fire: true }, {}]); host.collect(); booms += g.events.filter(e => e.t === 'explode' && e.soul).length;
    rep.tick({}); if (i % 3 === 2) rep.apply(host.snapshot());
    const live = new Set(g.bullets.filter(b => b.owner === 'p' && !b.dead).map(b => b.id)), over = rep.state.bullets.filter(b => b.owner === 'p' && !b.dead && !live.has(b.id)).length;
    ghosts = over ? ghosts + 1 : 0; max = Math.max(max, ghosts);
  }
  assert.ok(booms > 30, `${booms} Explosionen`);
  assert.ok(max < 8, `Geisterpfeil ${max} Ticks lang`);
});

test('Kleeblätter: der vierblättrige bringt dem, der ihn hat, mehr Münzen und Herzen, der dreiblättrige allen weniger', () => {
  const loot = (up, art, other = []) => {
    const s = createGame({ seed: 5, chars: ['polster', 'flitzi'] }), p = s.players[0];
    p.upgrades = up; s.players[1].upgrades = other; s.players.forEach(q => { q.artifacts = art; }); p.hp = 1;          // nicht voll, damit Herzen liegen bleiben
    let coins = 0, good = 0;
    for (let i = 0; i < 400; i++) {
      s.enemies = []; s.pickups = []; s.bullets = [];
      spawnEnemy(s, 'crawler', p.x + 60, p.y, { spawnT: 0 }); const e = s.enemies.at(-1); e.hp = 0.01;
      s.bullets.push({ id: 9e4 + i, owner: 'p', pid: 0, x: e.x - 4, y: e.y, vx: 2, vy: 0, r: 3, dmg: 5, life: 30, age: 0, bounce: 0, explode: 0, pierce: 0, dead: false, hit: [] });
      updateBullets(s);
      coins += s.pickups.filter(k => k.kind === 'coin').length;
      good += s.pickups.filter(k => /heart|key|totem/.test(k.kind)).length;
    }
    return { coins, good };
  };
  const none = loot([], []), one = loot(['clover'], []), two = loot(['clover', 'clover'], []), bad = loot([], ['trefoil']), mate = loot([], [], ['clover', 'clover']);
  assert.deepEqual(mate, none, 'der Klee des Mitspielers hilft nicht, wenn ich treffe');
  assert.ok(one.coins > none.coins * 1.1 && two.coins > one.coins * 1.1, `${none.coins} ${one.coins} ${two.coins}`);
  assert.ok(bad.coins < none.coins * 0.6, `${bad.coins} gegen ${none.coins}`);
  assert.ok(two.good > none.good && bad.good < none.good, `${bad.good} ${none.good} ${two.good}`);
  assert.ok(Math.abs(playerStats({ char: 'polster', artifacts: ['trefoil'], upgrades: ['clover'], coins: 0 }).luck - 0.6) < 1e-9, 'Klee und Pech zusammen');
});
