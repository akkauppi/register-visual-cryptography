import { frameOffsets } from './layout.js';

const pop = [0, 1, 1, 2];
const tiles = [3, 5, 6, 9, 10, 12].map(mask => [
  (mask & 1) | ((mask >> 1) & 2),
  ((mask >> 1) & 1) | ((mask >> 2) & 2),
]);

function columns(film, row) {
  return Uint8Array.from({ length: film.width }, (_, x) =>
    film.data[row * 2 * film.width + x] | (film.data[(row * 2 + 1) * film.width + x] << 1));
}

function writeColumns(film, row, values) {
  values.forEach((value, x) => {
    film.data[row * 2 * film.width + x] = value & 1;
    film.data[(row * 2 + 1) * film.width + x] = value >> 1;
  });
}

function fitStrip(key, targets, offsets, length) {
  const cost = new Int32Array((length - 1) * 16);
  targets.forEach((row, f) => row.forEach((tone, x) => {
    const i = 2 * x;
    const edge = (i + offsets[f]) * 16;
    for (let left = 0; left < 4; left++) {
      for (let right = 0; right < 4; right++) {
        const ink = pop[key[i] | left] + pop[key[i + 1] | right];
        cost[edge + 4 * left + right] += (ink - 2 - 2 * tone) ** 2;
      }
    }
  }));

  const parent = new Uint8Array((length - 1) * 4);
  let previous = [0, 0, 0, 0];
  for (let j = 0; j < length - 1; j++) {
    const next = [Infinity, Infinity, Infinity, Infinity];
    for (let right = 0; right < 4; right++) {
      for (let left = 0; left < 4; left++) {
        if (j % 2 === 0 && pop[left] + pop[right] !== 2) continue;
        const candidate = previous[left] + cost[16 * j + 4 * left + right];
        if (candidate < next[right]) {
          next[right] = candidate;
          parent[4 * j + right] = left;
        }
      }
    }
    previous = next;
  }
  const score = Math.min(...previous);
  const strip = new Uint8Array(length);
  strip[length - 1] = previous.indexOf(score);
  for (let j = length - 2; j >= 0; j--) strip[j] = parent[4 * j + strip[j + 1]];
  return { key, strip, score };
}

function exactBand(targets, offsets, width, length, random) {
  const edges = Array.from({ length: width + length }, () => []);
  targets.forEach((row, frame) => {
    for (let i = 0; i < width; i++) {
      const j = width + i + offsets[frame];
      const tone = row[i >> 1];
      edges[i].push([j, tone, frame, i >> 1]);
      edges[j].push([i, tone, frame, i >> 1]);
    }
  });
  const values = new Int8Array(edges.length).fill(-1);
  for (let root = 0; root < edges.length; root++) {
    if (values[root] !== -1) continue;
    values[root] = random(2);
    const queue = [root];
    for (let head = 0; head < queue.length; head++) {
      const node = queue[head];
      for (const [other, tone, frame, x] of edges[node]) {
        const bit = values[node] ^ tone;
        if (values[other] === -1) {
          values[other] = bit;
          queue.push(other);
        } else if (values[other] !== bit) {
          return { conflict: { frame, x } };
        }
      }
    }
  }
  const packed = Uint8Array.from(values, bit => bit ? 1 : 2);
  return { key: packed.slice(0, width), strip: packed.slice(width) };
}

function refineKey({ key, strip }, targets, offsets) {
  const next = key.slice();
  for (let i = 0; i < key.length; i += 2) {
    const loss = (left, right) => targets.reduce((sum, row, f) => {
      const j = i + offsets[f];
      return sum + (pop[left | strip[j]] + pop[right | strip[j + 1]] - 2 - 2 * row[i >> 1]) ** 2;
    }, 0);
    let best = loss(key[i], key[i + 1]);
    for (const [left, right] of tiles) {
      const score = loss(left, right);
      if (score < best) {
        best = score;
        next[i] = left;
        next[i + 1] = right;
      }
    }
  }
  return next;
}

export function scoreOverlay(key, strip, frames, offsets) {
  const counts = frames.map((frame, f) => {
    const result = { exact: 0, midtone: 0, reversed: 0 };
    const sourceWidth = key.width / 2;
    frame.forEach((tone, i) => {
      const x = 2 * (i % sourceWidth);
      const y = 2 * Math.floor(i / sourceWidth);
      let ink = 0;
      for (let dy = 0; dy < 2; dy++) {
        for (let dx = 0; dx < 2; dx++) {
          ink += key.data[(y + dy) * key.width + x + dx] |
            strip.data[(y + dy) * strip.width + x + dx + offsets[f]];
        }
      }
      result[['exact', 'midtone', 'reversed'][Math.abs(ink - 2 - 2 * tone)]]++;
    });
    return result;
  });
  return { counts, score: counts.reduce((sum, row) => sum + row.midtone + 4 * row.reversed, 0) };
}

export function solveOverlap({ frames, width, height, step, keyFilm, keyMode, random }) {
  const frameWidth = 2 * width;
  if (!Number.isInteger(step) || step < 1 || step > frameWidth || frames.length < 1 ||
      frames.length > 6 || frames.some(frame => frame.length !== width * height ||
        frame.some(tone => tone !== 0 && tone !== 1))) {
    throw new RangeError('Expected one to six binary frames and a whole-subpixel step within the window.');
  }
  const offsets = frameOffsets(frames.length, step);
  const length = frameWidth + offsets.at(-1);
  const key = { ...keyFilm, data: keyFilm.data.slice() };
  const strip = { width: length, height: key.height, data: new Uint8Array(length * key.height) };
  const conflicts = [];
  for (let y = 0; y < height; y++) {
    const targets = frames.map(frame => frame.subarray(y * width, (y + 1) * width));
    const exact = keyMode === 'design' ? exactBand(targets, offsets, frameWidth, length, random) : null;
    if (exact?.key) {
      writeColumns(key, y, exact.key);
      writeColumns(strip, y, exact.strip);
      continue;
    }
    let best = fitStrip(columns(key, y), targets, offsets, length);
    if (exact?.conflict) {
      conflicts.push({ ...exact.conflict, y });
      for (let pass = 0; pass < 8 && best.score; pass++) {
        const next = fitStrip(refineKey(best, targets, offsets), targets, offsets, length);
        if (next.score >= best.score) break;
        best = next;
      }
    }
    writeColumns(key, y, best.key);
    writeColumns(strip, y, best.strip);
  }
  return { films: [key, strip], frameWidth, height: key.height, frameCount: frames.length,
    frameOffsets: offsets, quality: scoreOverlay(key, strip, frames, offsets), conflicts };
}
