import test from 'node:test';
import assert from 'node:assert/strict';
import { techniques, encode, seededRandom } from '../src/encoder.js';
import { demo, gridSize } from '../src/artwork.js';
import { printSheet } from '../src/print.js';

const weight = mask => mask.toString(2).replaceAll('0', '').length;

test('classic and threshold pairs have the intended contrast', () => {
  for (const [technique, expected] of [[techniques.classic, [2, 4]], [techniques.threshold, [3, 6]]]) {
    const [white, black] = [technique.masks(0), technique.masks(1)];
    for (let a = 0; a < white.length; a++) {
      assert.equal(weight(white[a]), weight(black[a]));
      for (let b = a + 1; b < white.length; b++) {
        assert.deepEqual([weight(white[a] | white[b]), weight(black[a] | black[b])], expected);
      }
    }
  }
});

test('all cover combinations preserve each cover and produce the intended overlay tones', () => {
  for (const [technique, coverWeight, light] of [[techniques.compact, 2, 3], [techniques.covers, 4, 5]]) {
    for (const a of [0, 1]) {
      for (const b of [0, 1]) {
        for (let tone = 0; tone < technique.levels; tone++) {
          const [left, right] = technique.masks(tone, [a, b]);
          assert.equal(weight(left), coverWeight + a);
          assert.equal(weight(right), coverWeight + b);
          assert.equal(weight(left | right), light + tone);
          assert.ok((left | right) < 2 ** (technique.kernel ** 2));
          const { films } = encode(technique, [[tone]], 1, 1, [[a], [b]], () => 0);
          const [fixed, moving] = films.map(film => film.data);
          assert.equal(fixed.reduce((sum, bit, index) => sum + (bit | moving[index]), 0), light + tone);
        }
      }
    }
  }
});

test('one fixed film decodes each of four distinct frames at its own stop', () => {
  const { width, height } = gridSize(30, 1, 2);
  const frames = demo(width, height, 2, 4);
  const model = encode(techniques.classic, frames, width, height);
  const [fixed, strip] = model.films;
  assert.equal(new Set(frames.map(frame => frame.join(''))).size, 4);
  assert.deepEqual([fixed.width, strip.width, model.height], [30, 120, 30]);
  frames.forEach((frame, frameIndex) => frame.forEach((tone, index) => {
    const x = index % width * 2;
    const y = Math.floor(index / width) * 2;
    let overlay = 0;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        const a = fixed.data[(y + dy) * fixed.width + x + dx];
        const b = strip.data[(y + dy) * strip.width + frameIndex * fixed.width + x + dx];
        overlay += a | b;
      }
    }
    assert.equal(overlay, tone ? 4 : 2);
  }));
});

test('print sheet uses physical units and turns wide strips to landscape', () => {
  const small = encode(techniques.classic, demo(15, 15, 2, 4), 15, 15);
  const sheet = printSheet(small, 1);
  assert.equal(sheet.landscape, false);
  assert.match(sheet.svg, /width="210mm" height="297mm"/);
  assert.match(sheet.svg, /50 mm/);
  assert.match(sheet.svg, /text-anchor="middle">4<\/text>/);

  const large = encode(techniques.classic, demo(20, 20, 2, 6), 20, 20);
  assert.equal(printSheet(large, 1).landscape, true);
  assert.match(printSheet(large, 1).svg, /width="297mm" height="210mm"/);
  const keySheet = printSheet(large, 1, { filmIndex: 0 });
  assert.equal(keySheet.landscape, false);
  assert.match(keySheet.svg, />Film A<\/text>/);
  assert.doesNotMatch(keySheet.svg, /Sliding strip B/);
  assert.doesNotMatch(keySheet.svg, /orientation-marks/);
  const stripSheet = printSheet(large, 1, { filmIndex: 1, orientationMarks: true });
  assert.equal(stripSheet.landscape, true);
  assert.match(stripSheet.svg, /Sliding strip B/);
  assert.doesNotMatch(stripSheet.svg, />Film A<\/text>/);
  assert.equal(stripSheet.svg.match(/class="orientation-marks"/g).length, 6);
  const markedKey = printSheet(large, 1, { filmIndex: 0, orientationMarks: true });
  const firstMarks = svg => svg.match(/<g class="orientation-marks">.*?<\/g>/)[0];
  assert.equal(firstMarks(markedKey.svg), firstMarks(stripSheet.svg));
  assert.match(firstMarks(markedKey.svg), /cx="13".*cx="14.5".*cx="51"/);
});

test('a seeded classic key stays identical across stills and multi-frame strips', () => {
  const light = [0, 0, 0, 0];
  const dark = [1, 1, 1, 1];
  const classic = (frames, seed) => encode(techniques.classic, frames, 2, 2, [], seededRandom(seed)).films;
  const [key, still] = classic([light], 'card test');
  const [stripKey, strip] = classic([dark, light], 'card test');
  assert.equal(key.data.join(''), '1111000010100101');
  assert.deepEqual(key, stripKey);
  assert.notDeepEqual(key, classic([light], 'another test')[0]);
  for (let row = 0; row < key.height; row++) {
    const keyRow = key.data.slice(row * key.width, (row + 1) * key.width);
    const stillRow = still.data.slice(row * still.width, (row + 1) * still.width);
    const darkRow = strip.data.slice(row * strip.width, row * strip.width + key.width);
    assert.deepEqual(keyRow, stillRow);
    assert.deepEqual(darkRow, keyRow.map(pixel => 1 - pixel));
  }
});
