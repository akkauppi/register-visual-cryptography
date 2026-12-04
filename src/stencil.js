export function makeStencil(film, pitch, { web, hole, kerf, error, rim }) {
  if (![pitch, web, hole, kerf, error, rim].every(Number.isFinite) ||
      Math.min(pitch, web, hole, rim) <= 0 || Math.min(kerf, error) < 0) {
    return { error: 'Enter positive web, hole and rim sizes and nonnegative kerf and tolerance.' };
  }
  const diameter = pitch - web - error;
  if (diameter - error + 1e-9 < hole) {
    return { error: `Hole and web need a subpixel pitch of at least ${(web + hole + 2 * error).toFixed(3)} mm.` };
  }
  if (diameter - kerf <= 1e-9) return { error: 'Kerf must be smaller than the target hole diameter.' };
  if (rim - error / 2 + 1e-9 < web) return { error: 'The rim after tolerance must be at least as wide as the minimum web.' };
  const holes = [];
  film.data.forEach((ink, i) => {
    if (!ink) holes.push({ x: (i % film.width + 0.5) * pitch, y: (Math.floor(i / film.width) + 0.5) * pitch });
  });
  return { width: film.width * pitch, height: film.height * pitch, diameter, rim, kerf, holes };
}

const mm = value => String(Number(value.toFixed(8)));

function stencilSvg(bounds, content) {
  const { x, y, width, height } = bounds;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${mm(width)}mm" height="${mm(height)}mm" viewBox="${[x, y, width, height].map(mm).join(' ')}">${content}</svg>`;
}

function boundsFor({ rim, width, height }, extra = 0) {
  const border = rim + extra;
  return { x: -border, y: -border, width: width + 2 * border, height: height + 2 * border };
}

export function stencilCutSvg(geometry, compensation) {
  const kerf = compensation === 'register' ? geometry.kerf : 0;
  const bounds = boundsFor(geometry, kerf / 2);
  const { x, y, width, height } = bounds;
  const circles = geometry.holes.map(({ x, y }) =>
    `<circle cx="${mm(x)}" cy="${mm(y)}" r="${mm((geometry.diameter - kerf) / 2)}"/>`).join('');
  return stencilSvg(bounds, `<g fill="none" stroke="black" stroke-width=".05"><g id="holes">${circles}</g><rect id="perimeter" x="${mm(x)}" y="${mm(y)}" width="${mm(width)}" height="${mm(height)}"/></g>`);
}

export function stencilMarksSvg(geometry, orientationMarks, compensation) {
  const { rim, width } = geometry;
  const dots = orientationMarks ? [1, 2.5, width - 1].map(x =>
    `<circle cx="${mm(x)}" cy="${mm(-rim / 2)}" r=".3"/>`).join('') : '';
  const extra = compensation === 'register' ? geometry.kerf / 2 : 0;
  return stencilSvg(boundsFor(geometry, extra),
    `<path d="M${mm(width / 2)} ${mm(-rim)}v${mm(Math.min(2, rim))}" stroke="black" stroke-width=".25"/>${dots}`);
}
