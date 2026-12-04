export function gridSize(windowWidth, pitch, kernel, ratio = 1) {
  const width = Math.max(1, Math.floor(windowWidth / (pitch * kernel) + 1e-8));
  return { width, height: Math.max(1, Math.round(width / ratio)) };
}

function star(x, y, centerX, centerY, radius) {
  const dx = x - centerX;
  const dy = y - centerY;
  return Math.abs(dx) + Math.abs(dy) < radius ||
    (Math.abs(dx) < radius / 4 && Math.abs(dy) < radius * 1.4) ||
    (Math.abs(dy) < radius / 4 && Math.abs(dx) < radius * 1.4);
}

export function demo(width, height, levels, count) {
  return Array.from({ length: count }, (_, frame) => Uint8Array.from({ length: width * height }, (_, i) => {
    const x = (i % width + 0.5) / width;
    const y = (Math.floor(i / width) + 0.5) / height;
    const progress = count === 1 ? 1 : frame / (count - 1);
    const tree = [0.39, 0.48, 0.57].some(top => y >= top && y < top + 0.25 && Math.abs(x - 0.52) < (y - top) * 1.11);
    const trunk = Math.abs(x - 0.52) < 0.075 && y >= 0.79 && y < 0.91;
    const ornament = star(x, y, 0.17 + progress * 0.35, 0.15 + progress * 0.135, 0.082);
    return tree || trunk || ornament ? levels - 1 : 0;
  }));
}

export function demoCover(width, height, index) {
  return Uint8Array.from({ length: width * height }, (_, i) => {
    const x = (i % width + 0.5) / width;
    const y = (Math.floor(i / width) + 0.5) / height;
    if (index === 0) return Number(star(x, y, 0.5, 0.5, 0.33));
    return Number(Math.hypot(x - 0.49, y - 0.54) < 0.32 && Math.hypot(x - 0.65, y - 0.41) > 0.27);
  });
}

export async function decodeImage(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function sampleImage(image, width, height, levels, dither) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  ctx.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
  const { data } = ctx.getImageData(0, 0, width, height);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  return Uint8Array.from({ length: width * height }, (_, i) => {
    const gray = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255;
    const offset = dither ? (bayer[(Math.floor(i / width) % 4) * 4 + i % width % 4] + 0.5) / 16 : 0.5;
    return Math.min(levels - 1, Math.floor((1 - gray) * (levels - 1) + offset));
  });
}
