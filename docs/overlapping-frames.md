# Encode several pictures on an overlapping strip

Implement this for the classic binary 2×2 pull-tab. Accept the existing one to six sampled frames and a positive horizontal step in whole printed subpixels. This includes a step of one subpixel, where the 2×2 blocks from adjacent frames straddle one another. Keep full-window spacing as the initial setting and `register-demo` as the reusable test seed.

## Contract and scoring

Use the model and units in the [implementation plan](README.md). A proposed entry point is `solveOverlap({frames, width, height, step, keyFilm, keyMode, random})`. Return the ordinary `films, frameWidth, height, frameCount`, plus `frameOffsets` and per-frame quality. Solver code takes typed arrays as input. Sampling, DOM controls, canvas, and SVG belong in their existing modules.

1. Check that the input frames are binary, each has `W × H` entries, and `step` is an integer in `[1, 2W]`. Set `offset[f] = f × step` and allocate B at width `M = 2W + offset[last]`, height `2H`. A one-frame job has offset zero for any valid step.
2. Dispatch full-width layout and one-frame jobs directly to the existing encoder. For an overlapping job, have the caller obtain `keyFilm` by calling the existing classic `encode` with **one all-light frame** at the same dimensions, passing a newly initialized `seededRandom(seed)` or the existing unseeded random source. Pass its Film A verbatim into the solver. This preserves the existing permutation order and works with keys already printed. Generate A once per solve. Use the same random source for component choices after generating A, so no draw for the solver shifts the printed-key sequence.
3. Implement `scoreOverlay(A, B, frames, offsets)` independently of the optimizer. At each source pixel, OR the four A bits with their corresponding displaced B bits and sum the results. Call that count `k`. A light input asks for `k = 2` and a dark input asks for `k = 4`. Score `(k - target)²` per pixel with equal weight across pixels and frames. A midtone costs 1 and a reversal costs 4. Every A block has two opaque subpixels.
4. Report counts of exact, midtone, and reversed pixels for **each** stop, plus total squared error. The UI can say “184 of 225 pixels exact · 41 intermediate · 0 reversed” for the selected stop. Label a result exact only when recomposition of the emitted films scores zero across all stops. Between stops show the physical overlay. These quality numbers describe ideal alignment.

## Mode 1. Use my reusable key

Find the globally lowest score for the fixed A under one print constraint. Every complete, native 2×2 tile of B carries two opaque subpixels, counted from the strip's left edge. B may end in a single subpixel column. Print that column at its real width. At an odd offset the viewing grid crosses native tile boundaries.

Process one **source row** at a time. It occupies two subpixel rows on both films. Represent a vertical pair of dots as an integer `0…3`, with top dot in bit 0 and bottom dot in bit 1. The number of opaque dots for those four values is `pop = [0,1,1,2]`. For example, a column with only the top dot opaque is `1`.

Each source pixel charges a cost to just **two adjacent strip columns**. This makes a four-state dynamic program sufficient even when multiple frames overlap. The following pseudocode produces one band of B.

```text
Make cost[M-1][4][4], initially zero.
For each frame f and source column x:
    i = 2*x                             # column on A
    j = i + offset[f]                   # left column on B at this stop
    a0, a1 = packed A columns i, i+1 in this band
    target = 2 + 2*frames[f][y*W + x]
    For each L, R in 0..3 × 0..3:
        k = pop[a0 OR L] + pop[a1 OR R]
        cost[j][L][R] += (k - target)**2

previous = [0,0,0,0]                    # possible values at column 0
For j from 0 to M-2:
    next = [infinity,infinity,infinity,infinity]
    For R in 0..3, then L in 0..3:
        If j is even and pop[L] + pop[R] differs from 2: skip
        candidate = previous[L] + cost[j][L][R]
        If candidate < next[R]:
            next[R] = candidate
            parent[j][R] = L
    previous = next

Choose the lowest-index minimum in previous for strip column M-1.
Walk parent from M-2 down to 0 to recover the other columns.
Unpack the columns into the two rows of B.
```

Use ordinary numbers or a `Float64Array` for `previous` and `next` so they can represent infinity. The strict comparison and ascending iteration make ties reproducible. Every physical score term appears in exactly one adjacent-column cost. The previous column is the only information needed to decide the cost and legality of adding the next column. This proves optimality for **this key and this objective**. Time is proportional to `16 × H × (frameCount × W + M)`. Work one band at a time and reuse the cost and parent storage.

## Mode 2. Design both films

Try to recover exact classic light and dark blocks first. For light, corresponding dots on A and B agree. For dark, they are complements. The constraint uses XOR to design the films. The physical overlay and its scorer always use OR.

For each two-row band, create a graph with one node per A subpixel column and one per B subpixel column. For each frame `f` and column `i` on A, connect `A[i]` to `B[i + offset[f]]` with label `frames[f][y*W + floor(i/2)]`. The two top dots must satisfy `bitA XOR bitB = label`.

1. Visit nodes in stable column order, A then B. At each unvisited root choose a top bit from the seeded random source. Traverse the component in a queue. Across an edge with label `t`, assign the neighbouring bit `current XOR t`. If an assigned neighbour demands another value, the band contains a contradictory cycle. Record the frame and source position of the conflict.
2. For a consistent band, set each bottom dot to the complement of the top dot in its column. Every pair of adjacent columns then contains two opaque dots on each film. The stack has two opaque dots per source pixel for light and four for dark. With two distinct stops on a finite strip, the graph consists of paths. Travelling two edges along a path advances by the offset difference, so a cycle cannot close. This gives an exact construction for **any two binary frames**, including at a one-subpixel step.
3. Three or more stops can create contradictory cycles. This rules out the exact match/complement assignment for that band. Keep the bands already solved and fit the conflicting bands to the same optical score. Begin each conflicting band with the reusable A and its optimal B from mode 1.
4. With B held fixed, update each 2×2 tile of A independently. Try the six masks with two bits set, `[3,5,6,9,10,12]`, using bit order top left, top right, bottom left, bottom right. Evaluate that pixel's squared error across every frame at its true offset. Begin with the current mask and update only on a strict improvement, breaking other ties by the list order. Refit B using the four-state program. Keep the new pair only when its band score falls. Stop at zero, no improvement, or eight passes per band. This gives a bounded best fit and can always retain the initial pair.

Score the assembled films directly. A nonzero result should be labelled **Best fit** and allow the maker to try a longer step or export what is visible. The alternating search reports the best pair it found. Show “Print a new Film A for these frames” in this mode. The seed reproduces the same job, but a change of artwork can change the key. Custom keys can expose relationships between pixels in one film. Describe this mode as a printable optical effect.

## Fixtures and acceptance tests

| Case | Expected result |
| --- | --- |
| One source row, `W=2`, A has packed columns `[1,1,1,1]`, frames `[0,0]` and `[1,1]`, offsets `[0,2]` | Fixed A gives overlay counts `[2,3]` and `[3,4]`. Minimum squared error is 2. Designing both gives zero. |
| `W=1`, A columns `[1,1]`, frames `[0]` and `[1]`, offsets `[0,1]` | B is three columns wide. Minimum fixed-key score is 1. The specified tie order gives counts 2 and 3. Designing both gives zero. |
| `W=2`, frames `[0,0]`, `[0,0]`, `[1,0]`, offsets `[0,2,4]` | The parity cycle through A columns 0 and 2 and B columns 2 and 4 has exactly one dark edge. Detect the contradiction, return a labelled fit, and verify its score from the films. |
| Different source rows, non-square input, single frame, six frames, full-width step | Respect input row strides, exact end-stop coverage, output dimensions, and existing full-width film bytes. A new picture or step in reusable-key mode leaves A byte-identical at the same seed and grid. |

Use a tiny independent oracle in `tests/overlap.test.js`. At `W=2, H=1`, enumerate legal B columns for steps 1 and 2, score the physical overlays, and compare the optimum with the dynamic program for all 16 binary two-frame inputs. For designed keys, check every one of those two-frame inputs at both stops. For the refinement, assert that a fit scores at least as well as its fixed-key starting point. Run the existing orientation-mark and print-selection tests alongside these.

A reference calculation on the current four-frame tree demo gives a larger regression fixture. Use `register-demo`, a 30 mm window, 1 mm subpixels, and the tie order above. Counts are **exact / midtone / reversed**, across 900 source pixels at the four stops.

| Step | Travel | Image strip | Use reusable A | Design both films |
| ---: | ---: | ---: | ---: | ---: |
| 1 mm | 3 mm | 33 mm | 279 / 618 / 3 | 808 / 92 / 0 |
| 10 mm | 30 mm | 60 mm | 483 / 417 / 0 | 825 / 75 / 0 |
| 30 mm | 90 mm | 120 mm | 900 / 0 / 0 | 900 / 0 / 0 |

At the 10 mm step the fixed-key optimum scores 417. Designing both films solves ten of the fifteen source rows by parity, then the bounded search on the five remaining rows brings the score to 75. These are digital results for this artwork and the specified search. Printing adds the physical effects covered in the [stencil specification](laser-cut-key.md).
