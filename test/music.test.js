// Musik: Notentexte sind vollständig und lesbar, und jeder Raum bekommt das richtige Stück.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, parseTrack, musicFor, freqOf } from '../src/client/music.js';
import { SPECIALS, THEMES, ENEMIES } from '../src/sim/data.js';

test('jeder Spezialraum und jeder Endgegner hat ein eigenes Stück', () => {
  for (const id of [...SPECIALS, ...THEMES.map(t => t.boss)]) assert.ok(TRACKS[id], id);
  assert.equal(Math.round(freqOf('A4')), 440);
  assert.equal(Math.round(freqOf('C4')), 262);
});

test('alle Stimmen füllen ganze Takte', () => {
  for (const [id, tr] of Object.entries(TRACKS)) {
    const p = parseTrack(tr);
    p.voices.forEach(v => {
      v.n.split('|').forEach((b, i) => assert.equal(b.trim().split(/\s+/).length, tr.bar, `${id}, ${v.i}, Takt ${i + 1}`));
      assert.ok([1, 2, 4, 8, 16].includes(v.size / tr.bar), `${id}, ${v.i}: ${v.size / tr.bar} Takte`);
    });
    for (const beat of [p.drumSteps, p.calmSteps]) assert.equal(beat.length % tr.bar, 0, id + ' Schlagzeug');
    for (const d of [...p.drumSteps, ...p.calmSteps]) for (const c of d || []) assert.ok('kshotacb'.includes(c), id + ' ' + c);
  }
});

test('Auswahl folgt dem Spiel: Wut, Zeitdruck, zugefallene Tür, Ende', () => {
  const st = (type, room = {}, enemies = [], status = 'playing') => ({ status, tick: 0, enemies, room: { type, cleared: false, left: 0, ...room } });
  assert.equal(musicFor(null).id, null);
  assert.equal(musicFor('menu').id, 'menu');
  assert.deepEqual(musicFor(st('combat')), { id: 'level', fast: false, dull: false, calm: false });
  for (const type of ['combat', 'shop', 'boss', 'treasure', 'waves']) assert.deepEqual(musicFor(st(type, { cleared: true })), { id: 'level', fast: false, dull: false, calm: true }, type);
  assert.equal(musicFor(st('maze', { cleared: true })).id, 'maze');
  assert.equal(musicFor(st('ice')).id, 'ice');
  assert.equal(musicFor(st('ice', { cleared: true })).id, 'level');
  assert.deepEqual(musicFor(st('treasure', { cleared: true, left: 200 })), { id: 'treasure', fast: true, dull: false });
  assert.equal(musicFor(st('treasure')).id, 'locked');
  for (const t of THEMES) {
    assert.ok(ENEMIES[t.boss].boss);
    assert.equal(musicFor(st('boss', {}, [{ kind: t.boss, hp: 100, maxHp: 100 }])).fast, false);
    assert.deepEqual(musicFor(st('boss', {}, [{ kind: t.boss, hp: 40, maxHp: 100 }])), { id: t.boss, fast: true, dull: false });
  }
  assert.equal(musicFor(st('boss', {}, [{ kind: 'duck', hp: 1, maxHp: 9 }], 'gameover')).id, 'over');
  assert.equal(musicFor(st('combat', {}, [], 'won')).id, null);
  assert.equal(musicFor({ ...st('flicker'), tick: 300 }).dull, true);
});
