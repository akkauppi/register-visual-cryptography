# Implementation plan for overlapping frames and a laser-cut key

The code references use Register revision `d15b0a1`. Build a pull-tab that can move less than one window width per frame, then let the user fabricate Film A as one piece of opaque sheet. Film B stays printable on paper or transparency. These are proposed features. The two specifications below contain the algorithms, fixtures, and acceptance tests.

1. [Overlapping frames and the encoding solver](overlapping-frames.md)
2. [Geometry and export for a laser-cut key](laser-cut-key.md)

## What the card maker gets

For a 30 mm window and four frames, the current 30 mm step needs a 120 mm image strip and a 90 mm pull. A 10 mm step needs a 60 mm strip and a 30 mm pull. Both strips also need the existing pull tab. At a short step, several poses use the same ink on the strip. The preview must show what those marks actually reveal at each stop.

Offer two choices for overlapping frames. **Use my reusable key** keeps the existing seeded Film A and fits a new strip to it. **Design both films** lets the solver change A as well. A key made in the second mode belongs to that set of frames. The physical key option works with either result. It places small holes at the clear positions of A and leaves solid material connecting them to a rim.

## Shared coordinates

| Quantity | Unit and meaning |
| --- | --- |
| `W, H` | Source image columns and rows after `gridSize` and sampling |
| `U, V` | Film A dimensions in subpixels. For classic 2×2, `U = 2W` and `V = 2H` |
| `p` | Millimetres per subpixel on the finished print |
| `frameOffsets[f]` | Strip column under the **left** window edge at stop `f`, in subpixels |
| `M` | Strip width in subpixels, `U + frameOffsets[last]` |

Use the existing top-left origin, row-major film data, and `1 = opaque`. A point `(x,y)` on A looks at `(x + frameOffsets[f], y)` on B. Increasing the stop moves B left. Edges are finite. The strip spans the full window at both end stops.

## Implementation order

| Step | Files and work | Check before continuing |
| --- | --- | --- |
| 1. Make displacement explicit | Add `frameOffsets` to the model returned by `src/encoder.js`. Add small shared layout functions for offsets and conversions between frame position and strip displacement. Use them in `src/film.js`, `src/app.js`, and `src/print.js`. | Existing stills have `[0]`. Existing strips have `[0, U, 2U, …]`. The five current tests, including the seeded key fixture, pass. |
| 2. Fit B to an existing A | Implement the fixed-key algorithm and its independent overlay scorer in `src/overlap.js`. Add the step control to the classic pull-tab and show per-stop quality. | The known optimum and one-subpixel fixtures in the solver specification pass. At full-width spacing both films match the current encoder byte for byte with the same seed. |
| 3. Design A and B together | Add the parity solver and bounded best-fit refinement in the same module. Connect the explicit key choice in `src/app.js`. | Arbitrary two-frame fixtures reconstruct exactly. The contradictory three-frame fixture exercises the best-fit path and reports the measured result. |
| 4. Construct the cut key | Implement the pure geometry and SVG functions in `src/stencil.js`. Draw the finished stencil in the proof and add a separate cut SVG export for Film A. | The hole count, dimensions, connected-material test, and optical coverage fixture in the stencil specification pass. |
| 5. Exercise the combination | Wire the physical print margins, cursor marks, and exports. Add the user-facing workflow to the root README when the features ship. | A printed strip and its cut-key template share an origin, step, and scale. The same operations work with uploaded frames and the built-in card. |

The stencil geometry takes an ordinary Film A as input, so it can also be developed against a current still or full-width strip. Keep the existing browser-only ES module architecture. The proposed solvers operate on small integer arrays and fit the current image sizes.

## Preview and print details common to both features

- Keep the workbench on one page. Show step size and key choice in the pull-tab controls and material dimensions under a compact stencil setup. Display **actual** window, strip length, stop spacing, and total travel in mm using the sampled grid.
- Let the user pick uniform steps of `s = 1…U` whole subpixels. Present the physical value `s × p`. A single frame has one stop. Fractional positions during dragging and registration testing still draw continuous physical motion.
- In `paintOverlay`, replace `settings.position * width` with the interpolated subpixel offset between the two adjacent stops. For drag, convert CSS pixels to subpixels using the displayed window width, then convert the new displacement back to frame position. With a 30 mm window and 10 mm steps, dragging left by one third of the displayed window advances one stop. Clamp at both ends.
- Place strip registration ticks at `(U/2 + frameOffsets[f]) × p` from the strip's image origin. Keep the pointer at `U × p/2` on A. At dense spacing draw every tick and thin out the **labels** until they fit. In compact mode one asymmetric set of orientation marks can identify the home position. Keep the repeated marks on the ordinary full-width strip.
- Changing the simulated shift, rotation, stretch, toner, or physical key view redraws the proof from the current films. Changing artwork, encoding geometry, or key strategy runs an encode. Printouts always use nominal registration.

## Final walkthrough

Run `npm test` and serve the app with `npm start`. Load the four-frame demo and repeat with uploaded images. Select 1 mm subpixels, a 30 mm window, and a 10 mm step. Check that the proof, drag, playback, PNG width, printed ticks at 15/25/35/45 mm, and 60 mm strip agree. Switch between key strategies, change the seed, and confirm the printed-key option regenerates the same A for different artwork. Check still images, a one-image upload, cover modes, and B + C in the three-film mode after returning from the new controls.

Print the separate B sheet at actual size, check its 50 mm scale, and try the stencil coupon described in the geometry specification. Record digital reconstruction and physical readability separately. A mathematically exact stop can still look dim through a perforated sheet.
