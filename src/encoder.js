import { frameOffsets } from './layout.js';

function coverMasks(total, [a, b]) {
  const overlap = a + b - total;
  const first = (1 << a) - 1;
  const second = ((1 << overlap) - 1) | (((1 << (b - overlap)) - 1) << a);
  return [first, second];
}

export const techniques = {
  classic: {
    label: 'Classic · 2×2', kernel: 2, shares: 2, covers: 0, levels: 2,
    note: 'Two noise patterns. Strongest black-and-white reveal.',
    masks: (tone) => [0b0011, tone ? 0b1100 : 0b0011],
  },
  compact: {
    label: 'Two covers · 2×2', kernel: 2, shares: 2, covers: 2, levels: 2,
    note: 'Two visible designs using two or three dots per film. A subtler reveal in a smaller block.',
    masks: (tone, covers) => coverMasks(3 + tone, covers.map(value => 2 + value)),
  },
  covers: {
    label: 'Two covers · 3×3', kernel: 3, shares: 2, covers: 2, levels: 4,
    note: 'Two visible designs on the individual films. The stack can show four shades.',
    masks: (tone, covers) => coverMasks(5 + tone, covers.map(value => 4 + value)),
  },
  threshold: {
    label: 'Any two of three · 3×3', kernel: 3, shares: 3, covers: 0, levels: 2,
    note: 'Print three noise patterns. Any pair reveals the same image.',
    masks: (tone) => tone ? [0b111, 0b111000, 0b111000000] : [0b111, 0b111, 0b111],
  },
};

const pool = new Uint32Array(4096);
let cursor = pool.length;
function sampleBelow(limit, nextWord) {
  const cutoff = 2 ** 32 - (2 ** 32 % limit);
  let sample;
  do {
    sample = nextWord();
  } while (sample >= cutoff);
  return sample % limit;
}

function cryptoWord() {
  if (cursor === pool.length) {
    crypto.getRandomValues(pool);
    cursor = 0;
  }
  return pool[cursor++];
}

export function randomBelow(limit) {
  return sampleBelow(limit, cryptoWord);
}

export function seededRandom(seed) {
  // FNV-1a over UTF-8, followed by Mulberry32. Keep this mapping stable for printed keys.
  let state = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(seed)) {
    state = Math.imul(state ^ byte, 0x01000193);
  }
  function nextWord() {
    state = (state + 0x6d2b79f5) | 0;
    let word = Math.imul(state ^ (state >>> 15), state | 1);
    word ^= word + Math.imul(word ^ (word >>> 7), word | 61);
    return (word ^ (word >>> 14)) >>> 0;
  }
  return limit => sampleBelow(limit, nextWord);
}

export function encode(technique, frames, width, height, covers = [], random = randomBelow) {
  const { kernel, shares: count } = technique;
  const frameWidth = width * kernel;
  const filmHeight = height * kernel;
  const films = Array.from({ length: count }, (_, share) => {
    const filmWidth = share === 0 ? frameWidth : frameWidth * frames.length;
    return { width: filmWidth, height: filmHeight, data: new Uint8Array(filmWidth * filmHeight) };
  });
  const slots = Array.from({ length: kernel ** 2 }, (_, index) => index);
  // Reuse the fixed film's permutation at this location for each frame.
  for (let pixel = 0; pixel < width * height; pixel++) {
    for (let index = slots.length - 1; index > 0; index--) {
      const pick = random(index + 1);
      [slots[index], slots[pick]] = [slots[pick], slots[index]];
    }
    const x = pixel % width * kernel;
    const y = Math.floor(pixel / width) * kernel;
    const coverBits = covers.map(cover => cover[pixel]);
    frames.forEach((frame, frameIndex) => {
      const masks = technique.masks(frame[pixel], coverBits);
      films.forEach((film, share) => {
        if (share === 0 && frameIndex > 0) return;
        const startX = x + (share === 0 ? 0 : frameIndex * frameWidth);
        slots.forEach((slot, bit) => {
          const row = y + Math.floor(slot / kernel);
          const column = startX + slot % kernel;
          film.data[row * film.width + column] = (masks[share] >> bit) & 1;
        });
      });
    });
  }
  return { films, frameWidth, frameCount: frames.length, height: filmHeight, frameOffsets: frameOffsets(frames.length, frameWidth) };
}
