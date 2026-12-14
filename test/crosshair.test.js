// Fadenkreuz: Formen
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROSSHAIRS } from '../src/client/crosshair.js';

test('Fadenkreuz: zehn verschiedene Formen als SVG', () => {
  assert.equal(CROSSHAIRS.length, 10);
  assert.equal(new Set(CROSSHAIRS.map(c => c.url)).size, 10);
  for (const c of CROSSHAIRS) { const svg = decodeURIComponent(c.url); assert.ok(svg.includes('<svg') && svg.includes('#4dff5e') && !svg.includes('undefined'), c.name); }
});
