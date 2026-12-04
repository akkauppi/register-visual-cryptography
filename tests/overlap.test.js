import test from 'node:test';
import assert from 'node:assert/strict';
import { techniques, encode, seededRandom } from '../src/encoder.js';
import { demo } from '../src/artwork.js';
import { solveOverlap, scoreOverlay } from '../src/overlap.js';
import { printSheet } from '../src/print.js';

const makeFilm = columns => ({
  width: columns.length, height: 2,
  data: Uint8Array.from([...columns.map(v => v & 1), ...columns.map(v => v >> 1)]),
});

test('strip optimizer matches exhaustive legal strips at odd and even steps', () => {
  const keyFilm = makeFilm([1, 1, 1, 1]);
  for (const step of [1, 2]) {
    const length = 4 + step;
    const legal = [];
    for (let pattern = 0; pattern < 4 ** length; pattern++) {
      const col = Array.from({ length }, (_, x) => (pattern >> (2 * x)) & 3);
      if (col.some((v, x) => x % 2 && [0, 1, 1, 2][v] + [0, 1, 1, 2][col[x - 1]] !== 2)) continue;
      legal.push(makeFilm(col));
    }
    for (let bits = 0; bits < 16; bits++) {
      const frames = [Uint8Array.of(bits & 1, (bits >> 1) & 1), Uint8Array.of((bits >> 2) & 1, bits >> 3)];
      const args = { width: 2, height: 1, keyFilm, frames, step, random: seededRandom('test') };
      const fixed = solveOverlap({ ...args, keyMode: 'reuse' });
      const designed = solveOverlap({ ...args, keyMode: 'design' });
      const minimum = Math.min(...legal.map(strip => scoreOverlay(keyFilm, strip, frames, [0, step]).score));
      assert.equal(fixed.quality.score, minimum);
      assert.deepEqual(fixed.films[0], keyFilm);
      assert.equal(designed.quality.score, 0);
    }
  }
});

test('demo overlap fits the documented scores and prints the actual stops', () => {
  const width = 15, height = 15, step = 10;
  const frames = demo(width, height, 2, 4);
  const random = seededRandom('register-demo');
  const keyFilm = encode(techniques.classic, [frames[0]], width, height, [], random).films[0];
  const args = { frames, width, height, step, keyFilm, random };
  const fixed = solveOverlap({ ...args, keyMode: 'reuse' });
  const designed = solveOverlap({ ...args, keyMode: 'design' });
  assert.equal(fixed.quality.score, 417);
  assert.equal(designed.quality.score, 75);
  assert.equal(designed.conflicts.length, 5);
  assert.equal(fixed.films[1].width, 60);
  assert.deepEqual(fixed.frameOffsets, [0, 10, 20, 30]);
  const { svg } = printSheet(fixed, 1, { filmIndex: 1, stencilRim: 4, orientationMarks: true });
  assert.deepEqual([...svg.matchAll(/<text x="(\d+)" y="\d+" text-anchor="middle">[1-4]<\/text>/g)]
    .map(match => Number(match[1]) - 12), [15, 25, 35, 45]);
  assert.equal(svg.match(/class="orientation-marks"/g).length, 1);
});

test('a contradictory parity cycle returns a measured best fit', () => {
  const frames = [Uint8Array.of(0, 0), Uint8Array.of(0, 0), Uint8Array.of(1, 0)];
  const keyFilm = makeFilm([1, 1, 1, 1]);
  const args = { frames, width: 2, height: 1, step: 2, keyFilm, random: seededRandom('test') };
  const fixed = solveOverlap({ ...args, keyMode: 'reuse' });
  const designed = solveOverlap({ ...args, keyMode: 'design' });
  assert.equal(designed.conflicts.length, 1);
  assert.ok(designed.quality.score > 0 && designed.quality.score <= fixed.quality.score);
});
