// Fadenkreuz: Farben lesen und zeichnen
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROSSHAIRS, readColors, SCALE, scaleColor, scalePos } from '../src/client/crosshair.js';

test('Fadenkreuz: gespeicherte Farben je Form, Unbrauchbares wird zur Vorgabe', () => {
  const std = CROSSHAIRS.map(c => [c.inner, c.outer]);
  for (const bad of [null, '', 'x{', '5', '{"a":1}', '[["rot","url(x)"],7]']) assert.deepEqual(readColors(bad), std, String(bad));
  const got = readColors('[null,["#112233","#AABBCC"],["#ff0000"]]');
  assert.deepEqual(got[0], std[0]); assert.deepEqual(got[1], ['#112233', '#AABBCC']); assert.deepEqual(got[2], ['#ff0000', std[2][1]]);
});

test('Fadenkreuz: jede Form zeigt beide Farben', () => {
  for (const c of CROSSHAIRS) {
    const svg = decodeURIComponent(c.url('#123456', '#abcdef'));
    assert.ok(svg.includes('#123456') && svg.includes('#abcdef'), c.name);
  }
});

test('Fadenkreuz: Farbskala läuft von Weiß über alle Farben bis Schwarz', () => {
  assert.equal(scaleColor(-1), '#ffffff'); assert.equal(scaleColor(0), '#ffffff'); assert.equal(scaleColor(1), '#000000'); assert.equal(scaleColor(2), '#000000');
  SCALE.forEach((c, i) => { const t = i / (SCALE.length - 1); assert.equal(scaleColor(t), c); assert.ok(Math.abs(scalePos(c) - t) < 0.01, c); });
  for (let t = 0; t <= 1; t += 0.01) assert.match(scaleColor(t), /^#[0-9a-f]{6}$/);
});
