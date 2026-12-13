// SID-Nachbau: Tonhöhe, Hüllkurve, vollständige Stücke, keine Übersteuerung.
import test from 'node:test';
import assert from 'node:assert/strict';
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
