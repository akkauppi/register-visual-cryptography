import { inkRuns } from './film.js';
import { frameOffsets } from './layout.js';

export function printSheet(model, pitch, { filmIndex = null, orientationMarks = false, stencilRim = 0 } = {}) {
  const margin = 12;
  const films = model.films.map((film, index) => ({ film, index }))
    .filter(({ index }) => filmIndex === null || filmIndex === index);
  const widest = Math.max(...films.map(({ film }) => film.width * pitch + (film.width > model.frameWidth ? 12 : 0)));
  const windowHeight = model.height * pitch;
  const top = films.map(({ index }) => index === 1 && stencilRim ? stencilRim + 8 : 6);
  let bottom = 27;
  const origins = top.map(space => {
    const y = bottom + space;
    bottom = y + windowHeight + 14;
    return y;
  });
  const requiredHeight = bottom + 12;
  const requiredWidth = widest + 2 * margin;
  const landscape = requiredWidth > 210 || requiredHeight > 297;
  if (requiredWidth > (landscape ? 297 : 210) || requiredHeight > (landscape ? 210 : 297)) {
    return { error: `Print needs ${Math.ceil(requiredWidth)} × ${Math.ceil(requiredHeight)} mm. Select one film or reduce the dimensions.` };
  }
  const pageWidth = landscape ? 297 : 210;
  const pageHeight = landscape ? 210 : 297;
  const windowWidth = model.frameWidth * pitch;
  const offsets = model.frameOffsets ?? frameOffsets(model.frameCount, model.frameWidth);
  const rows = films.map(({ film, index }, rowIndex) => {
    const y = origins[rowIndex];
    const markY = index === 1 ? y - stencilRim : y;
    const width = film.width * pitch;
    const isStrip = film.width > model.frameWidth;
    const path = [];
    inkRuns(film, (x, row, length) => path.push(`M${x} ${row}h${length}v1h-${length}z`));
    const stops = isStrip ? offsets : [0];
    const labelEvery = isStrip ? Math.max(1, Math.ceil(3.5 / (offsets[1] * pitch))) : 1;
    const compact = isStrip && offsets[1] < model.frameWidth;
    const marks = stops.map((offset, frame) => {
      const start = margin + offset * pitch;
      const x = start + windowWidth / 2;
      const dots = orientationMarks && (!compact || frame === 0) ? `<g class="orientation-marks">${[start + 1, start + 2.5, start + windowWidth - 1].map(cx =>
        `<circle cx="${cx}" cy="${markY - 2.5}" r=".3"/>`).join('')}</g>` : '';
      const label = frame % labelEvery === 0
        ? `<text x="${x}" y="${markY - 3}" text-anchor="middle">${isStrip ? frame + 1 : '▲'}</text>` : '';
      return `<path d="M${x} ${markY - 2}v2" stroke="#000" stroke-width=".25"/>${label}${dots}`;
    }).join('');
    return `<text x="${margin}" y="${y - top[rowIndex] - 2}">${isStrip ? 'Sliding strip B' : 'Film ' + 'ABC'[index]}</text>
      <rect x="${margin - 1}" y="${y - top[rowIndex]}" width="${width + 2 + (isStrip ? 12 : 0)}" height="${windowHeight + top[rowIndex] + 2}" fill="none" stroke="#666" stroke-width=".2" stroke-dasharray="1 1"/>
      ${marks}
      <path d="${path.join('')}" transform="translate(${margin} ${y}) scale(${pitch})" shape-rendering="crispEdges"/>
      ${isStrip ? `<text x="${margin + width + 2}" y="${y + windowHeight / 2}">TAB</text>` : ''}`;
  }).join('');
  return {
    landscape,
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${pageWidth}mm" height="${pageHeight}mm" viewBox="0 0 ${pageWidth} ${pageHeight}" font-family="sans-serif" font-size="2.6">
    <text x="12" y="12" font-size="4" font-weight="bold">REGISTER / Print sheet</text>
    <text x="12" y="17">Print at actual size. Check the 50 mm scale, then cut along the dashed lines.</text>
    ${orientationMarks ? '<text x="12" y="21">Match the two dots at upper left and one dot at upper right on both films.</text>' : ''}
    ${rows}
    <path d="M12 ${pageHeight - 14}h50m-50 -2v4m50 -4v4" stroke="#000" stroke-width=".25" fill="none"/>
    <text x="37" y="${pageHeight - 16}" text-anchor="middle">50 mm</text>
    </svg>`,
  };
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
