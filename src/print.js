import { inkRuns } from './film.js';

export function printSheet(model, pitch, { filmIndex = null, orientationMarks = false } = {}) {
  const margin = 12;
  const films = model.films.map((film, index) => ({ film, index }))
    .filter(({ index }) => filmIndex === null || filmIndex === index);
  const widest = Math.max(...films.map(({ film }) => film.width * pitch + (film.width > model.frameWidth ? 12 : 0)));
  const landscape = widest > 210 - margin * 2;
  const pageWidth = landscape ? 297 : 210;
  const pageHeight = landscape ? 210 : 297;
  const windowWidth = model.frameWidth * pitch;
  const windowHeight = model.height * pitch;
  const rows = films.map(({ film, index }, rowIndex) => {
    const y = 30 + rowIndex * (windowHeight + 20);
    const width = film.width * pitch;
    const isStrip = film.width > model.frameWidth;
    const path = [];
    inkRuns(film, (x, row, length) => path.push(`M${x} ${row}h${length}v1h-${length}z`));
    const marks = Array.from({ length: isStrip ? model.frameCount : 1 }, (_, frame) => {
      const x = margin + (frame + 0.5) * windowWidth;
      const start = margin + frame * windowWidth;
      const dots = orientationMarks ? `<g class="orientation-marks">${[start + 1, start + 2.5, start + windowWidth - 1].map(cx =>
        `<circle cx="${cx}" cy="${y - 2.5}" r=".3"/>`).join('')}</g>` : '';
      return `<path d="M${x} ${y - 2}v2" stroke="#000" stroke-width=".25"/><text x="${x}" y="${y - 3}" text-anchor="middle">${isStrip ? frame + 1 : '▲'}</text>${dots}`;
    }).join('');
    return `<text x="${margin}" y="${y - 8}">${isStrip ? 'Sliding strip B' : 'Film ' + 'ABC'[index]}</text>
      <rect x="${margin - 1}" y="${y - 6}" width="${width + 2 + (isStrip ? 12 : 0)}" height="${windowHeight + 8}" fill="none" stroke="#666" stroke-width=".2" stroke-dasharray="1 1"/>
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
