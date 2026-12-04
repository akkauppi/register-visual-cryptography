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

export function paintOverlay(canvas, model, layers, settings) {
  const bounds = canvas.getBoundingClientRect();
  const density = Math.min(devicePixelRatio || 1, 3);
  canvas.width = Math.max(1, Math.round(bounds.width * density));
  canvas.height = Math.max(1, Math.round(bounds.height * density));
  const ctx = canvas.getContext('2d');
  const scale = Math.min(canvas.width / model.frameWidth, canvas.height / model.height);
  const width = model.frameWidth;
  const height = model.height;
  ctx.imageSmoothingEnabled = false;
  ctx.translate((canvas.width - width * scale) / 2, (canvas.height - height * scale) / 2);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  ctx.rect(0, 0, width, height);
  ctx.clip();
  ctx.globalAlpha = settings.toner;
  const [fixed, moving] = settings.pair;
  if (settings.view !== 'moving') ctx.drawImage(layers[fixed], 0, 0);
  if (settings.view !== 'fixed') {
    ctx.translate(width / 2 + settings.x / settings.pitch, height / 2 + settings.y / settings.pitch);
    ctx.rotate(settings.angle * Math.PI / 180);
    ctx.scale(1 + settings.stretch / 100, 1);
    ctx.translate(-width / 2 - settings.position * width, -height / 2);
    ctx.drawImage(layers[moving], 0, 0);
  }
}
