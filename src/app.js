import { techniques, encode, seededRandom } from './encoder.js';
import { gridSize, demo, demoCover, decodeImage, sampleImage } from './artwork.js';
import { filmCanvas, paintOverlay } from './film.js';
import { printSheet, download } from './print.js';

const byId = id => document.getElementById(id);
const select = id => byId(id).value;
const canvas = byId('preview');
const state = {
  files: [], covers: [null, null], model: null, layers: [], view: 'stack',
  position: 0, pair: [0, 1], timer: null, sourceRequest: 0, coverRequests: [0, 0],
};
const sliders = [
  { id: 'x', label: 'Horizontal shift', min: -2, max: 2, step: 0.05, initial: 0, unit: ' mm' },
  { id: 'y', label: 'Vertical shift', min: -2, max: 2, step: 0.05, initial: 0, unit: ' mm' },
  { id: 'angle', label: 'Rotation', min: -5, max: 5, step: 0.1, initial: 0, unit: '°' },
  { id: 'stretch', label: 'Horizontal scale error', min: -5, max: 5, step: 0.1, initial: 0, unit: '%' },
  { id: 'toner', label: 'Toner opacity', min: 20, max: 100, step: 1, initial: 100, unit: '%' },
];
const tabs = [...document.querySelectorAll('[data-view]')];
const isCard = () => select('project') === 'card';

function status(message = '') {
  byId('status').hidden = !message;
  byId('status').textContent = message;
}

function render() {
  if (!state.model) return;
  const settings = Object.fromEntries(sliders.map(({ id, unit }) => {
    const value = Number(select(id));
    byId(id + '-value').textContent = value + unit;
    return [id, value];
  }));
  paintOverlay(canvas, state.model, state.layers, {
    ...settings, toner: settings.toner / 100, pitch: Number(select('pitch')),
    position: state.position, view: state.view, pair: state.pair,
  });
  tabs.forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.view === state.view));
  tabs[1].textContent = 'Film ' + 'ABC'[state.pair[0]];
  tabs[2].textContent = 'Film ' + 'ABC'[state.pair[1]];
}

function setPosition(position) {
  const max = state.model.frameCount - 1;
  state.position = Math.min(max, Math.max(0, position));
  byId('position').value = state.position;
  const closest = Math.round(state.position);
  const aligned = Math.abs(state.position - closest) < 0.002;
  byId('frame-reading').textContent = aligned ? `${closest + 1} / ${max + 1}` : 'Between stops';
  [...byId('stops').children].forEach((button, index) => {
    button.setAttribute('aria-pressed', aligned && index === closest);
  });
  render();
}

function stop() {
  clearInterval(state.timer);
  state.timer = null;
  byId('play').textContent = 'Play';
}

function configureProject() {
  const card = isCard();
  const prior = select('technique');
  byId('technique').replaceChildren(...Object.entries(techniques)
    .filter(([name]) => !card || name === 'classic')
    .map(([name, technique]) => new Option(technique.label, name)));
  if ([...byId('technique').options].some(opt => opt.value === prior)) byId('technique').value = prior;
  byId('source').multiple = card;
  byId('source-label').textContent = card ? 'Replace frames' : 'Upload hidden image';
  byId('file-description').textContent = card ? 'Up to six images, in filename order.' : 'The image is fitted to the square print window.';
  rebuild();
}

function rebuild() {
  stop();
  const technique = techniques[select('technique')];
  const pitch = Number(select('pitch'));
  const dither = byId('dither').checked;
  const { width, height } = gridSize(Number(select('window-mm')), pitch, technique.kernel);
  const count = isCard() ? Number(select('frames')) : 1;
  const frames = state.files.length
    ? state.files.map(image => sampleImage(image, width, height, technique.levels, dither))
    : demo(width, height, technique.levels, count);
  const covers = Array.from({ length: technique.covers }, (_, index) => state.covers[index]
    ? sampleImage(state.covers[index], width, height, 2, dither)
    : demoCover(width, height, index));
  const seed = select('seed');
  state.model = encode(technique, frames, width, height, covers, seed ? seededRandom(seed) : undefined);
  state.layers = state.model.films.map(filmCanvas);

  byId('frame-count').hidden = !isCard() || state.files.length > 0;
  byId('technique-note').textContent = technique.note;
  byId('covers').hidden = technique.covers === 0;
  byId('pair-picker').hidden = technique.shares !== 3;
  if (technique.shares !== 3) {
    state.pair = [0, 1];
    byId('pair').value = '01';
  }

  const size = value => String(Math.round(value * pitch * 100) / 100);
  const filmWidth = size(state.model.frameWidth);
  const strip = frames.length > 1 ? ` · ${size(state.model.films[1].width)} mm strip before pull tab` : '';
  byId('geometry').textContent = `${filmWidth} × ${size(state.model.height)} mm window${strip}`;
  byId('proof-detail').textContent = `${width} × ${height} source px · ${technique.kernel}×${technique.kernel} kernel`;
  byId('transport').hidden = frames.length === 1;
  canvas.dataset.still = String(frames.length === 1);
  byId('position').max = frames.length - 1;
  byId('stops').replaceChildren(...frames.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = index + 1;
    button.setAttribute('aria-label', `Frame ${index + 1}`);
    button.addEventListener('click', () => {
      stop();
      setPosition(index);
    });
    return button;
  }));

  byId('exports').replaceChildren(...state.layers.map((layer, index) => {
    const letter = 'ABC'[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `Film ${letter} PNG`;
    button.addEventListener('click', () => layer.toBlob(blob => {
      if (blob) download(blob, `register-film-${letter.toLowerCase()}.png`);
    }));
    return button;
  }));
  const printSelection = select('print-films');
  const options = [new Option('All films', ''), ...state.layers.map((_, index) =>
    new Option('Film ' + 'ABC'[index] + ' only', String(index)))];
  byId('print-films').replaceChildren(...options);
  if (options.some(option => option.value === printSelection)) byId('print-films').value = printSelection;
  setPosition(0);
}

byId('sliders').innerHTML = sliders.map(({ id, label, min, max, step, initial }) => `
  <div class="slider"><label for="${id}">${label}<output id="${id}-value" for="${id}"></output></label>
  <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${initial}"></div>`).join('');
sliders.forEach(({ id }) => byId(id).addEventListener('input', render));
byId('reset').addEventListener('click', () => {
  sliders.forEach(({ id, initial }) => { byId(id).value = initial; });
  render();
});

function restore() {
  state.sourceRequest++;
  state.files = [];
  state.covers.fill(null);
  state.coverRequests.forEach((value, index) => { state.coverRequests[index] = value + 1; });
  ['source', 'cover-a', 'cover-b'].forEach(id => { byId(id).value = ''; });
  status();
}

byId('project').addEventListener('change', () => {
  restore();
  state.view = 'stack';
  configureProject();
});
byId('demo').addEventListener('click', () => {
  restore();
  rebuild();
});
['technique', 'frames', 'window-mm', 'pitch', 'dither', 'seed'].forEach(id => byId(id).addEventListener('change', rebuild));
byId('seed').addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.isComposing) event.target.blur();
});
tabs.forEach(tab => tab.addEventListener('click', () => {
  state.view = tab.dataset.view;
  render();
}));
byId('pair').addEventListener('change', () => {
  state.pair = [...select('pair')].map(Number);
  render();
});

byId('source').addEventListener('change', async event => {
  const files = [...event.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!files.length) return;
  const request = ++state.sourceRequest;
  if (files.length > 6) {
    event.target.value = '';
    status('Choose up to six images. The current artwork is still loaded.');
    return;
  }
  status('Reading artwork…');
  try {
    const images = await Promise.all(files.map(decodeImage));
    if (request !== state.sourceRequest) return;
    state.files = images;
    status(`${images.length} ${images.length === 1 ? 'image' : 'frames'} loaded.`);
    rebuild();
  } catch {
    if (request !== state.sourceRequest) return;
    event.target.value = '';
    status('Could not read the selected artwork. Try PNG, JPEG or WebP.');
  }
});

['cover-a', 'cover-b'].forEach((id, index) => byId(id).addEventListener('change', async event => {
  const [file] = event.target.files;
  if (!file) return;
  const request = ++state.coverRequests[index];
  try {
    const image = await decodeImage(file);
    if (request !== state.coverRequests[index]) return;
    state.covers[index] = image;
    status();
    rebuild();
  } catch {
    if (request !== state.coverRequests[index]) return;
    event.target.value = '';
    status('Could not read the cover image. Try PNG, JPEG or WebP.');
  }
}));

byId('position').addEventListener('input', () => {
  stop();
  setPosition(Number(select('position')));
});
byId('play').addEventListener('click', () => {
  if (state.timer) {
    stop();
    return;
  }
  byId('play').textContent = 'Pause';
  state.timer = setInterval(() => setPosition((Math.round(state.position) + 1) % state.model.frameCount), 425);
});

let drag;
canvas.addEventListener('pointerdown', event => {
  if (state.model.frameCount === 1 || event.button !== 0) return;
  stop();
  drag = { x: event.clientX, position: state.position };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (drag) setPosition(drag.position + (drag.x - event.clientX) / canvas.clientWidth);
});
canvas.addEventListener('lostpointercapture', () => { drag = null; });
new ResizeObserver(render).observe(canvas);

function sheet() {
  const film = select('print-films');
  return printSheet(state.model, Number(select('pitch')), {
    filmIndex: film === '' ? null : Number(film),
    orientationMarks: byId('orientation-marks').checked,
  });
}
function preparePrint() {
  const { svg, landscape } = sheet();
  byId('page-style').textContent = `@page { size: A4 ${landscape ? 'landscape' : 'portrait'}; margin: 0; }`;
  byId('print-area').innerHTML = svg;
}
window.addEventListener('beforeprint', preparePrint);
byId('print').addEventListener('click', () => {
  preparePrint();
  window.print();
});
byId('svg-download').addEventListener('click', () => {
  const film = select('print-films');
  const name = film === '' ? 'register-print-sheet.svg' : 'register-print-film-' + 'abc'[Number(film)] + '.svg';
  download(new Blob([sheet().svg], { type: 'image/svg+xml' }), name);
});

configureProject();
