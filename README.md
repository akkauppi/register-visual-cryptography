# Register

A browser workbench for making printable visual cryptography films and pull-tab cards. It runs locally in the browser and has no runtime dependencies.

[Open Register](https://akkauppi.github.io/register-visual-cryptography/)

## Run locally

Run `npm start` with Python 3 and Node.js installed, then open <http://127.0.0.1:4173/>. Run `npm test` with Node.js 20 or later.

## Make the Christmas card

1. Open **Christmas pull-tab**. The built-in four-frame sequence shows a star moving toward a tree. To use your own frames, select up to six images. Number the filenames in playback order.
2. Start with a 30 mm window and 1 mm subpixels. Use the registration controls to see how alignment and toner opacity affect the window. The preview applies the errors to the selected pair of films. The exports contain the original geometry.
3. Choose **Print sheet** or download the print SVG. Print at actual size, with headers and footers off. Measure the 50 mm calibration line before cutting. For film, use laser-rated transparencies supported by your printer and follow its media instructions.
4. Cut around film A and strip B. Make a square window in the card, fix film A behind it, and sandwich strip B between two straight cardstock guides. Place white card behind the films. Align the numbered strip marks in turn with the center mark on film A, and transfer those stop positions to the tab or card edge if the original marks are hidden.
5. The 30 mm four-frame default needs 90 mm of travel between the first and fourth stops and a 120 mm image strip before the tab. Test the guide with the actual materials before sealing the card.

PNG exports preserve the subpixel matrix at its native resolution, with transparent clear areas. Use the SVG or print sheet when physical sizing matters. Paper, printer drivers, and film can shift or scale artwork even at the same print settings.

## Shorter pull and laser-cut keys

Choose **Frame spacing** below **Full window** to share part of the strip between stops. **Use my reusable key** keeps Film A compatible with a key already printed at the same seed and geometry. **Design both films** can improve the reveal and requires a new A. Check each stop's readout for exact, intermediate, and reversed pixels. At 1 mm subpixels, the four-frame demo with 10 mm spacing needs a 60 mm strip and 30 mm of travel.

Enable **Use a laser-cut key** to proof circular holes in an opaque sheet. Enter the dimensions verified on a sample of your stock. The initial values are an example profile. Download **Cut Film A (SVG)** for the through cuts and use **Marking template (SVG)** to mark the front. Apply kerf compensation in Register or in CAM according to the selected option. Select **Film B only** and print at actual size. Line up the pointer on A with the numbered ticks on B, which are positioned beyond the rim. Place white backing behind the strip.

## Still images

- **Classic** uses 2×2 blocks. Its overlay has two or four black subpixels per block.
- **Two covers · 2×2** uses two or three black subpixels per film and three or four in the stack.
- **Two covers · 3×3** uses four or five black subpixels per film and five to eight in the stack, yielding four tones. Both cover modes include a replaceable star and crescent.
- **Any two of three** uses 3×3 blocks. Any pair yields three or six black subpixels per block.

## Reuse a printed key

1. Keep the default `register-demo` seed or enter your own. Select **Film A only** under **Include in print sheet** and print it on transparency film.
2. Load new artwork with the same seed, technique, window, and subpixel size. In either cover mode, also keep cover A and its dithering setting the same.
3. Switch to **Film B only** and print the new image or strip to overlay with the original film A.

Enable **Add orientation marks** on both printouts if you want an orientation check. Match the two dots at upper left and the single dot at upper right. The dots sit outside the window and repeat at every stop on the strip.

The default seed is public, and seeded patterns are intended for print tests. Reusing the same key can reveal relationships between different images. For private still-image shares, clear the seed to use fresh browser cryptographic randomness and generate a new pair for each image. The pull-tab inherently reuses the fixed film across its positions, so comparisons along the strip can reveal which pixels changed between frames.

## Architecture

- [encoder.js](src/encoder.js) contains the technique registry, subpixel masks, and film generation. A technique supplies its kernel, share count, cover count, tone count, and a function that maps a source pixel and cover bits to one bitmask per film. A fresh uniform permutation per source pixel randomizes the subpixel locations across films.
- [artwork.js](src/artwork.js) handles source sizing, image sampling, dithering, and built-in artwork.
- [film.js](src/film.js) renders the underlying film matrices and applies registration errors during the live preview.
- [print.js](src/print.js) lays out vector artwork in millimetres and adds cut guides, alignment marks, and a scale check.
- [app.js](src/app.js) connects project settings, uploads, playback, and export to those modules.

Animation currently uses the classic technique. A multi-frame technique must deliberately support reusing its fixed-film mask across frames. The proof models offset, rotation, horizontal scale mismatch, and uniform toner opacity. Physical results also depend on film flatness, the guide, and the printer.

The [implementation plan](docs/README.md) covers overlapping frame positions and a one-piece laser-cut key.

## GitHub Pages

Push this repository to GitHub. Under the repository’s **Settings → Pages**, select **Deploy from a branch** and choose **main** and **/ (root)**. Assets use relative paths, so the app also works under a project URL. The `.nojekyll` file enables direct static serving.

MIT licensed.
