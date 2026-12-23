# Food Blocks

Block Blast-style puzzle with a food spin. Drag food pieces onto an 8x8 grid.
Clear full rows or columns to serve the dishes you placed. Build combos for bonus points.
Game ends when no remaining piece fits.

## Run
Open `index.html` in a browser. Everything is local; no server or accounts needed.
(Browsers block `file://` for some tools; serve with `python3 -m http.server` if needed.)

## Test (headless logic)
    node test.js

## Files
- `logic.js`  pure game rules (placement, line clears, combo, serving, game over)
- `index.html` canvas UI + drag and drop
- `test.js`   13 node tests, including a 500-seed randomized soak

## Status
Test build. Original art (flat color cells). Dish names are generic food shapes, not copied from any product.
