// SID-Nachbau: Tonhöhe, Hüllkurve, vollständige Stücke, keine Übersteuerung.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, parseTrack } from '../src/client/music.js';
import { arrange, C64_IDS } from '../src/client/c64.js';
import { createSid, createSidPlayer, parseVoice, SID_TRACKS, TRI, SAW, PULSE } from '../src/client/sid.js';

test('Tonhöhe stimmt bei jeder Wellenform', () => {
  for (const wave of [TRI, SAW, PULSE]) {
    const sid = createSid(44100), v = sid.voices[0];
    Object.assign(v, { freq: 440, wave, gate: true, rise: true, s: 15 });
    const x = Array.from({ length: 44100 }, () => sid.sample());
    let up = 0;
    for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) up++;
    assert.ok(Math.abs(up - 440) <= 2, `${wave}: ${up}`);
  }
});

test('Hüllkurve steigt, hält und klingt aus', () => {
  const sid = createSid(44100), v = sid.voices[0];
  Object.assign(v, { freq: 100, wave: TRI, gate: true, rise: true, a: 0, d: 5, s: 8, r: 5 });
  const run = ms => { for (let i = 0; i < ms * 44.1; i++) sid.sample(); };
  run(2.5); assert.ok(v.env > 240);
  run(400); assert.equal(v.env, 8 * 17);
  v.gate = false; run(400); assert.equal(v.env, 0);
});

test('Stücke: drei gleich lange Stimmen aus ganzen Takten, hörbar und ohne Übersteuern', () => {
  for (const [id, tr] of Object.entries(SID_TRACKS)) {
    assert.equal(tr.voices.length, 3);
    tr.voices.forEach((v, n) => v.split('|').forEach((b, i) => assert.equal(b.trim().split(/\s+/).length, tr.bar, `${id}, Stimme ${n + 1}, Takt ${i + 1}`)));
    assert.equal(new Set(tr.voices.map(v => parseVoice(v).length)).size, 1, id);
    const x = createSidPlayer(tr, 22050).render(new Float32Array(22050 * 8));
    const peak = x.reduce((m, y) => Math.max(m, Math.abs(y)), 0);
    assert.ok(peak > 0.2 && peak < 0.76, `${id}: ${peak}`);
  }
});

test('C64-Fassung: gibt es von jedem Stück, gleich lange Stimmen, hörbar, Tempo wie im Original', () => {
  assert.deepEqual([...C64_IDS].sort(), Object.keys(TRACKS).sort());
  for (const id of C64_IDS) {
    const t = parseTrack(TRACKS[id]), a = arrange(id, t);
    for (const set of [a.voices, a.rage, a.calm]) if (set) {
      assert.equal(set.length, 3, id);
      for (const v of set) { assert.equal(v.length, a.voices[0].length, id); for (const n of v) assert.ok(n === '-' || n === '.' || (n.ins.seq.length && n.note > 20 && n.note < 100), id); }
    }
    assert.equal(a.voices[0].length % t.bar, 0); assert.ok(a.voices[0].length >= 8 * t.bar, id);
    const bpm = 1500 / ((a.tempo[0] + a.tempo[1]) / (a.hz || 50));
    assert.ok(Math.abs(bpm / 50 - t.bpm) / t.bpm < 0.05, `${id}: ${bpm / 50} statt ${t.bpm}`);
    assert.equal(!!a.rage, t.voices.some(v => v.rage) && id !== 'washer', id);
    const x = createSidPlayer(a, 11025).render(new Float32Array(11025 * 4)), peak = x.reduce((m, y) => Math.max(m, Math.abs(y)), 0);
    assert.ok(peak > 0.2 && peak < 0.76, `${id}: ${peak}`);
  }
});
