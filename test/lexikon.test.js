// Lexikon: vollständig, und jede Szene läuft
import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGES, entriesOf } from '../src/client/lexikon.js';
import { createIcons } from '../src/client/icons.js';
import { WEAPONS, ARTIFACTS, UPGRADES, ENEMIES, SPECIALS, THEMES, CHARACTERS } from '../src/sim/data.js';

test('Lexikon: jeder Charakter, jede Waffe, jede Fähigkeit, jeder Gegner und jeder Raum hat einen Eintrag', () => {
  const ids = Object.fromEntries(PAGES.map(p => [p.id, entriesOf(p).map(e => e.id)]));
  assert.deepEqual(ids.charaktere, Object.keys(CHARACTERS));
  assert.deepEqual(ids.waffen, Object.keys(WEAPONS).filter(id => !WEAPONS[id].part));
  assert.deepEqual([...ids.faehigkeiten].sort(), [...Object.keys(UPGRADES), ...Object.keys(ARTIFACTS), 'coins', 'redheart', 'goldheart', 'blueheart', 'totem'].sort());
  assert.deepEqual([...ids.monster, ...ids.bosse].sort(), Object.keys(ENEMIES).sort());
  for (const id of [...SPECIALS, ...THEMES.map(t => t.id), 'combat', 'shop']) assert.ok(ids.level.includes(id), id);
  for (const p of PAGES) {
    assert.ok(ids[p.id].includes(p.cover), p.cover);
    for (const e of entriesOf(p)) {
      assert.ok(e.name && e.text.length > 10, e.id);
      assert.ok(!/undefined|NaN/.test(JSON.stringify([e.text, e.facts, e.tags])), e.id);
    }
  }
});

test('Lexikon: jede Waffe steht in genau einer Kategorie', () => {
  const page = PAGES.find(p => p.id === 'waffen'), by = Object.fromEntries(page.filters.map(f => [f.id, f.ids])), all = entriesOf(page).map(e => e.id).sort();
  assert.deepEqual([...by.nahkampf, ...by.geradeaus, ...by.streuung, ...by.spezial].sort(), all);
  assert.deepEqual([...by.nahkampf, ...by.fernkampf].sort(), all);
});

test('Lexikon: Fähigkeiten und Level sind ganz auf ihre Kategorien verteilt', () => {
  for (const id of ['faehigkeiten', 'level']) {
    const page = PAGES.find(p => p.id === id), all = entriesOf(page).map(e => e.id);
    assert.equal(new Set(all).size, all.length, 'Kennungen doppelt');   // gefiltert wird nach Kennung
    assert.deepEqual(page.filters.flatMap(f => f.ids), all);
  }
});

test('Sprint-Vergleich: Turnschuhe öfter, Schwere Tasche seltener, Wadenkrampf gar nicht', () => {
  const sprints = id => {
    const sc = entriesOf(PAGES.find(p => p.id === 'faehigkeiten')).find(e => e.id === id).scene();
    for (let i = 0; i < 590; i++) sc.tick();
    return sc.labels.map(l => +l.text.match(/\d+/)[0]);
  };
  const [a, shoes] = sprints('shoes'), [b, bag] = sprints('satchel'), [c, cramp] = sprints('cramp');
  assert.ok(a >= 9 && a === b && b === c);
  assert.ok(shoes > a * 1.5, `${shoes} gegen ${a}`); assert.ok(bag < a * 0.6); assert.equal(cramp, 0);
});

test('Jede Verschlechterung hat ein eigenes Sinnbild', () => {
  assert.deepEqual(createIcons({}, {}).faults.sort(), Object.keys(ARTIFACTS).sort());
});

test('Lexikon: jede Szene läuft 40 Sekunden, ohne stehen zu bleiben', () => {
  for (const p of PAGES) for (const e of entriesOf(p)) {
    const sc = e.scene();
    if (sc.badge) continue;
    let shots = 0, die = 0, seen = 0;
    for (let i = 0; i < 2400; i++) {
      sc.tick();
      assert.equal(sc.s.status, 'playing', e.id);
      assert.ok(Math.abs(sc.cam.w / sc.cam.h - 5 / 3) < 0.01, e.id);
      if (sc.s.bullets.length) shots++;
      if (sc.s.enemies.length) seen++;
      die += sc.s.events.filter(q => q.t === 'die').length;
      if (p.id === 'waffen' || p.id === 'monster' || p.id === 'bosse') assert.equal(sc.s.pickups.filter(k => k.kind !== 'coin').length, 0, `${e.id}: Beute liegt herum`);
      const h = sc.s.players[0];
      if (!sc.pan) assert.ok(h.x > sc.cam.x && h.x < sc.cam.x + sc.cam.w && h.y > sc.cam.y - 1 && h.y < sc.cam.y + sc.cam.h, `${e.id}: Figur außerhalb des Bildes`);
      assert.ok(sc.s.bullets.length < 400 && sc.s.pickups.length < 60, e.id);
    }
    if (p.id === 'waffen') assert.ok(shots > 200 && die >= 3, `${e.id}: Schüsse ${shots}, besiegt ${die}`);
    if (p.id === 'monster' || p.id === 'bosse') assert.ok(seen > 1200, `${e.id}: zu selten zu sehen (${seen})`);
  }
});
