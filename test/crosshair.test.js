// Fadenkreuz: Farben lesen und zeichnen
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROSSHAIRS, readColors } from '../src/client/crosshair.js';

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
