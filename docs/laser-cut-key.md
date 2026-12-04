# Make Film A as a one-piece stencil

Use an opaque sheet with a solid outer rim. Cut **one centered circular hole in each clear subpixel of Film A**. Leave each opaque subpixel solid. Two adjacent clear subpixels get two individual holes with material between them. Each opening has a single closed contour, a measurable diameter, and no inside corners. This preserves the bit positions of the reusable printed key and accepts keys from the overlapping-frame solver.

The circles sit inside their cells. Along every cell boundary a strip of material runs into the next strip and ultimately into the rim. Even a checkerboard or a field of clear cells leaves one connected part with positive-width bridges. The loose pieces are the disks removed from the holes. Conventional stencil design also uses a surrounding frame and material-specific bridges to retain interior features. [Ponoko stencil design guide](https://help.ponoko.com/en/articles/4849326-designing-for-stencils)

A grid of long slots anchored at both ends is another practical one-piece geometry. For four interlaced frames, each clear slot can be one column wide with three opaque columns before the next slot. That exposes every fourth image column at a given stop and needs a matching interlaced B. The perforated key is the choice for Register's existing seeded dot patterns. [MIT FabObscura barrier geometry](https://hcie.csail.mit.edu/research/fabobscura/fabobscura.html)

## Physical dimensions

Use millimetres throughout. Treat the values below as a fabrication profile entered for one stock, thickness, and cutter. The example is an arithmetic fixture for software tests. Actual material limits come from a cut sample or the fabrication service. [Ponoko kerf and material guidance](https://help.ponoko.com/en/articles/4442594-how-much-material-does-the-laser-burn-away)

| Input | Meaning | Example |
| --- | --- | ---: |
| `p` | Printed subpixel pitch, shared with B | 1.00 mm |
| `w` | Minimum surviving web that holds during handling | 0.25 mm |
| `h` | Minimum finished hole diameter that opens reliably | 0.50 mm |
| `k` | Measured **full width** removed by an uncompensated cut | 0.10 mm |
| `e` | Allowance for finished-size and placement error. Model each edge as lying within `e/2` of its target | 0.05 mm |
| `r` | Finished rim width outside the active window on each side | 4.00 mm |

1. Pick the largest target hole diameter that leaves the requested web after error, `d = p - w - e`. The worst-case web between adjacent holes is `p - d - e`. The smallest expected hole is `d - e`.
2. Validate finite dimensions, positive `p,w,h,r`, and nonnegative `k,e`. Require `d - e ≥ h`, `d > k` for a positive circular toolpath, and `r - e/2 ≥ w` for a continuous rim. Use a small numerical tolerance for equality in mm, and require a genuinely positive toolpath. An infeasible profile should say which dimension failed and show the minimum pitch from the web/hole constraint, `p ≥ w + h + 2e`. Also check `p > w + e + k`. Explain that increasing pitch changes the print grid and can require a new key and strip.
3. Keep the existing pitch presets and allow a coarser custom pitch for physical keys. Pass it through `gridSize` and show the actual window size. A source pixel must fit inside the requested window. For example, a 1 mm minimum web and 1 mm minimum hole already need at least 2 mm pitch before allowance. The current preset list ends at 1.50 mm.
4. Put the optical origin at the upper-left corner of the active window viewed from the front. For every zero at subpixel `(x,y)` add a hole centered at `((x+0.5)p, (y+0.5)p)`. The finished outer rectangle runs from `(-r,-r)` to `(U*p+r,V*p+r)`, where `U,V` are the actual Film A dimensions. Every kept cell reaches the rim through the grid even at the largest allowed hole size.

For the example profile, `d = 0.70 mm`, the smallest expected diameter is 0.65 mm, and a web of at least 0.25 mm survives within the modelled tolerance. A 30 × 30 mm window has a 38 × 38 mm finished plate. A classic key at this pitch has 30 × 30 subpixels and **450 holes**.

## Cut SVG and registration

Put the geometry and vector export in `src/stencil.js`. Have `makeStencil(filmA, pitch, profile)` return validation errors or the finished outer bounds, hole centers, diameter, and measured kerf. Use that one geometric description for preview and export. Have `stencilCutSvg(geometry, compensation)` emit the actual-size SVG. The drawing code in `src/film.js` consumes the finished geometry in active-window coordinates.

- Provide the choice of compensation owner in the export setup. With **Register** compensating, draw each hole on a centerline circle of diameter `d - k` and put each outer cut line `k/2` outside its target edge. The tool uses zero additional offset. With **CAM/service** compensating, emit the finished contours at `d` and the target outer size. Apply the allowance exactly once. In the example the Register paths measure 0.60 mm across a hole and 38.10 mm across the outer outline. The material after cutting has the finished dimensions above. [LightBurn kerf offset guide](https://docs.lightburnsoftware.com/2.2/Guides/Test-KerfOffset/)
- Add **Cut Film A (SVG)** next to the print exports. Set explicit `width` and `height` in mm and a matching `viewBox` that contains the outer centerline. Emit one unfilled closed circle per hole and one unfilled closed outer contour, each exactly once. Group holes first and the outside last so the part can stay supported while the holes are cut. The operator can inspect contour order and scale in CAM. Use the existing print sheet for Film B, its pull tab, and its 50 mm scale.
- Preserve the optional two-left/one-right orientation pattern on the front rim, along with a center pointer that reaches the **outer top edge**. Supply the marks on a separate marking or engraving template at the same origin. The through-cut SVG contains only holes and perimeter. When a cut key is selected, extend B's top print margin beyond the rim and place its stop ticks there. An opaque rim covers anything printed directly behind it. At stop `f`, the pointer must line up with the tick at `(U/2 + frameOffsets[f]) × p` from B's origin. Reserve space above the ticks for labels and grow the print row and cut guide to match. Check both page dimensions at actual size when choosing A4 orientation. Report the required dimensions if the sheet exceeds both orientations.

## What the proof must show

In `src/film.js`, draw the sheet as opaque with transparent circular openings. Draw at display resolution, or use vector paths, so the circles are visible inside the magnified subpixels. For example, fill a separate key layer, punch out the holes there, and composite it with B. Clip the stack to the active window as today. For the individual key view, show the rim or a scaled part outline so the maker can check orientation. Actual-size SVG export always includes the full rim.

Use the **finished** hole diameter for the proof, in both compensation modes. In stencil mode apply the toner slider to printed films. The material of A stays opaque. Keep shift, rotation, horizontal scale mismatch, and continuous strip position active. Only Film A takes the physical material setting, including when previewing pairs in the three-film technique. Keep native matrix PNGs available as the logical data export.

The holes reduce the visible contrast. With opaque dark stock, opaque black toner, accurate alignment and white backing, each shared clear site exposes a disk of area `a = π(d/2)²`. A classic light block transmits `2a/(4p²)`, a one-dot error transmits `a/(4p²)`, and a dark block transmits zero. The example gives **19.2%, 9.6%, and 0%** open area. A printed ideal key yields 50%, 25%, and 0%. Show the ideal open-area span with the profile. All holes have the same area, so at exact stops the stencil scales the solver's optical error by a constant. Off the stops, draw the actual holes and displaced ink. Sheet flex, face reflectance, and the gap to the strip affect the physical result.

The inset buys some tolerance to lateral movement. With ideal square ink cells, a centered circular opening stays inside its cell for translations of up to `(p-d)/2` on each axis. That is 0.15 mm per axis in the example, or 0.125 mm allowing the specified edge error in A. Test the interior of a frame for this effect. The end of the strip can enter the window during movement, and rotation or stretch changes the displacement across the field.

## Acceptance tests and physical coupon

Put the numerical and contour tests in `tests/stencil.test.js` and run them with `npm test`. Check the proof and print workflow through the browser as described in the [implementation plan](README.md).

| Check | Expected result |
| --- | --- |
| Single clear cell and adjacent clear cells | Centers stay on the grid, one contour per opening. The example gives a 0.70 mm finished hole and a 0.60 mm compensated hole path. An all-opaque test film produces only the perimeter. |
| All-clear, checkerboard, and a solid center surrounded by clear cells | At worst-case hole size each complete cell boundary retains a web of width at least `w`. Independently rasterize small fixtures finely enough to resolve the web (e.g. at least eight samples across it). Flood-fill retained material from the rim using four edge neighbours. Every retained sample belongs to that component. |
| Narrow pitch, oversized kerf, undersized rim, or non-finite fields | Report the failing dimension and disable only the unusable cut export. Previous geometry cannot be downloaded as the new key. Restoring a feasible profile re-enables it. |
| Export and render the example profile in both compensation modes | Correct mm units, 450 inner contours, one perimeter, identical hole centers and identical preview in each mode. The nominal B print and its stop positions match the same A for different artwork in reusable-key mode. |
| Proof alternating dark and clear columns at the example dimensions | At nominal alignment the measured open fractions approach the analytical values within raster sampling error. A 0.10 mm horizontal shift keeps an interior hole inside its ink cell. At 0.25 mm it starts to see its opposite-colour neighbour. Toner opacity affects the printed layer. |

For a material trial, use the same generator on a small coupon with a rim, a 6 × 6 subpixel patch of adjacent holes, and a patch of the actual key pattern beside it. Cut a separate measurable square and keep its plug. On an uncompensated cut, half the difference between the opening width and plug width estimates the full kerf. Measure several openings and webs in both directions on the intended stock and thickness. Choose the profile from the holes that clear and the webs that survive flexing and sliding in the guide. Keep the measured dimensions and the coupon result with the profile. [LightBurn kerf measurement guide](https://docs.lightburnsoftware.com/2.2/Guides/Test-KerfOffset/)

For the card trial, check the B print's scale, put the marked face of the key towards the viewer, and place the strip close behind the key with a white backing. Test every stop, then introduce some side play and view at a slight angle. Record whether the star remains readable and whether the weakest webs stay attached. That is the physical acceptance test for the chosen material.
