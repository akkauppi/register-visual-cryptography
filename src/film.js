import { frameOffsets, stripOffset } from './layout.js';

export function inkRuns(film, visit) {
  for (let y = 0; y < film.height; y++) {
    let x = 0;
    while (x < film.width) {
      if (!film.data[y * film.width + x]) {
        x++;
        continue;
      }
      const start = x;
      while (x < film.width && film.data[y * film.width + x]) x++;
      visit(start, y, x - start);
    }
  }
}

export function filmCanvas(film) {
  const canvas = document.createElement('canvas');
  canvas.width = film.width;
  canvas.height = film.height;
  const ctx = canvas.getContext('2d');
  inkRuns(film, (x, y, width) => ctx.fillRect(x, y, width, 1));
  return canvas;
}

function drawStencil(ctx, geometry, pitch, width, height, includeRim) {
  const rim = includeRim ? geometry.rim / pitch : 0;
  const radius = geometry.diameter / (2 * pitch);
  ctx.beginPath();
  ctx.rect(-rim, -rim, width + 2 * rim, height + 2 * rim);
  for (const { x, y } of geometry.holes) {
    ctx.moveTo(x / pitch + radius, y / pitch);
    ctx.arc(x / pitch, y / pitch, radius, 0, 2 * Math.PI);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'black';
  ctx.fill('evenodd');
}

export function paintOverlay(canvas, model, layers, settings) {
  const bounds = canvas.getBoundingClientRect();
  const density = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.max(1, Math.round(bounds.width * density));
  canvas.height = Math.max(1, Math.round(bounds.height * density));
  const ctx = canvas.getContext('2d');
  const width = model.frameWidth;
  const height = model.height;
  const [fixed, moving] = settings.pair;
  const stencil = fixed === 0 ? settings.stencil : null;
  const keyView = stencil && settings.view === 'fixed';
  const rim = keyView ? stencil.rim / settings.pitch : 0;
  const scale = Math.min(canvas.width / (width + 2 * rim), canvas.height / (height + 2 * rim));
  ctx.imageSmoothingEnabled = false;
  ctx.translate((canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  if (!keyView) {
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.clip();
  }
  ctx.globalAlpha = settings.toner;
  if (settings.view !== 'moving' && !stencil) ctx.drawImage(layers[fixed], 0, 0);
  if (settings.view !== 'fixed') {
    const offsets = model.frameOffsets ?? frameOffsets(model.frameCount, width);
    ctx.save();
    ctx.translate(width / 2 + settings.x / settings.pitch, height / 2 + settings.y / settings.pitch);
    ctx.rotate(settings.angle * Math.PI / 180);
    ctx.scale(1 + settings.stretch / 100, 1);
    ctx.translate(-width / 2 - stripOffset(offsets, settings.position), -height / 2);
    ctx.drawImage(layers[moving], 0, 0);
    ctx.restore();
  }
  if (stencil && settings.view !== 'moving') {
    drawStencil(ctx, stencil, settings.pitch, width, height, keyView);
    if (keyView) {
      ctx.fillStyle = 'white';
      ctx.fillRect(width / 2 - 0.125 / settings.pitch, -rim, 0.25 / settings.pitch,
        Math.min(rim, 2 / settings.pitch));
      if (settings.orientationMarks) {
        ctx.beginPath();
        for (const x of [1, 2.5, stencil.width - 1]) {
          ctx.moveTo((x + 0.3) / settings.pitch, -rim / 2);
          ctx.arc(x / settings.pitch, -rim / 2, 0.3 / settings.pitch, 0, 2 * Math.PI);
        }
        ctx.fill();
      }
    }
  }
}
