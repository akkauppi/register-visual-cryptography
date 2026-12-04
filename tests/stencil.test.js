import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStencil, stencilCutSvg, stencilMarksSvg } from '../src/stencil.js';

const profile = { web: 0.25, hole: 0.5, kerf: 0.1, error: 0.05, rim: 4 };
const film = { width: 2, height: 2, data: Uint8Array.of(0, 0, 0, 1) };

test('circular openings and both compensation modes use millimetres and a shared origin', () => {
  const stencil = makeStencil(film, 1, profile);
  assert.ok(Math.abs(stencil.diameter - 0.7) < 1e-9);
  assert.deepEqual(stencil.holes, [{ x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }, { x: 0.5, y: 1.5 }]);
  const compensated = stencilCutSvg(stencil, 'register');
  const nominal = stencilCutSvg(stencil, 'cam');
  assert.match(compensated, /width="10.1mm".*viewBox="-4.05 -4.05 10.1 10.1"/);
  assert.match(nominal, /width="10mm".*viewBox="-4 -4 10 10"/);
  assert.equal(compensated.match(/r="0.3"/g).length, 3);
  assert.equal(nominal.match(/r="0.35"/g).length, 3);
  assert.match(stencilMarksSvg(stencil, false, 'register'), /viewBox="-4.05 -4.05 10.1 10.1".*M1 -4v2/);
});

test('the geometry retains the requested web and rejects infeasible profiles', () => {
  const stencil = makeStencil(film, 1, profile);
  assert.ok(1 - stencil.diameter - profile.error >= profile.web - 1e-9);
  assert.match(makeStencil(film, 0.5, profile).error, /pitch/);
  assert.match(makeStencil(film, 1, { ...profile, rim: 0.1 }).error, /rim/);
  assert.match(makeStencil(film, 1, { ...profile, kerf: 0.9 }).error, /Kerf/);
  assert.match(makeStencil(film, 1, { ...profile, hole: NaN }).error, /positive/);
});

test('dense holes leave one edge-connected retained part at the largest expected diameter', () => {
  const scale = 40;
  for (const data of [
    new Uint8Array(9),
    Uint8Array.of(0, 1, 0, 1, 0, 1, 0, 1, 0),
    Uint8Array.of(0, 0, 0, 0, 1, 0, 0, 0, 0),
  ]) {
    const stencil = makeStencil({ width: 3, height: 3, data }, 1, profile);
    const side = (3 + 2 * profile.rim) * scale;
    const radius = (stencil.diameter + profile.error) / 2;
    const retained = new Uint8Array(side ** 2);
    for (let y = 0; y < side; y++) {
      for (let x = 0; x < side; x++) {
        const px = (x + 0.5) / scale - profile.rim;
        const py = (y + 0.5) / scale - profile.rim;
        retained[y * side + x] = Number(!stencil.holes.some(hole =>
          (px - hole.x) ** 2 + (py - hole.y) ** 2 <= radius ** 2));
      }
    }
    const queue = [0];
    retained[0] = 0;
    for (let i = 0; i < queue.length; i++) {
      const index = queue[i];
      const neighbours = [index - side, index + side];
      if (index % side) neighbours.push(index - 1);
      if (index % side < side - 1) neighbours.push(index + 1);
      for (const next of neighbours) {
        if (!retained[next]) continue;
        retained[next] = 0;
        queue.push(next);
      }
    }
    assert.equal(retained.some(Boolean), false);
  }
});
