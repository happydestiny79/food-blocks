// Headless tests for Food Blocks logic. Run: node test.js
const assert = require('assert');
const FB = require('./logic.js');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('PASS', name); }
  catch (e) { console.log('FAIL', name, '\n  ', e.message); process.exitCode = 1; }
}

test('grid is 8x8 and empty', () => {
  const g = FB.emptyGrid();
  assert.strictEqual(g.length, 8);
  g.forEach((row) => { assert.strictEqual(row.length, 8); assert.ok(row.every((v) => v === null)); });
});

test('fits rejects out-of-bounds and overlaps', () => {
  const g = FB.emptyGrid();
  const bread = FB.PIECES.find((p) => p.name === 'Breadstick');
  assert.ok(FB.fits(g, bread.cells, 0, 0));
  assert.ok(!FB.fits(g, bread.cells, 0, 6)); // would run past col 7
  assert.ok(!FB.fits(g, bread.cells, -1, 0));
  g[0][1] = 'x';
  assert.ok(!FB.fits(g, bread.cells, 0, 0));
});

test('place puts the piece on the grid and consumes tray slot', () => {
  const g = FB.createGame(42);
  const piece = g.tray[0];
  const res = FB.place(g, 0, 0, 0);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(g.grid[0][0].split('|')[1], piece.name);
  assert.strictEqual(res.points >= piece.cells.length, true);
});

test('invalid placement is rejected without changing state', () => {
  const g = FB.createGame(42);
  FB.place(g, 0, 0, 0);
  const before = JSON.stringify(g.grid);
  const res = FB.place(g, 1, 0, 0);
  assert.strictEqual(res.ok, false);
  assert.strictEqual(JSON.stringify(g.grid), before);
});

test('full row clears and serves the dish', () => {
  const g = FB.createGame(1);
  g.tray = [FB.PIECES[0] && { ...FB.PIECES[0], cells: [[0, 0]] }, null, null];
  // Pre-fill row 0 cols 0-6 with Sushi Rolls (dish = Sushi Roll)
  const sushi = FB.PIECES.find((p) => p.name === 'Sushi Roll');
  for (let c = 0; c < 7; c++) g.grid[0][c] = sushi.color + '|Sushi Roll';
  g.tray = [{ ...FB.PIECES[0], cells: [[0, 0]] }, null, null];
  const res = FB.place(g, 0, 0, 7);
  assert.strictEqual(res.lines, 1);
  assert.ok(g.grid[0].every((v) => v === null), 'row should be cleared');
  assert.ok(g.served['Sushi Roll'] >= 1, 'a Sushi Roll should be served');
});

test('full column clears', () => {
  const g = FB.emptyGrid();
  for (let r = 0; r < 7; r++) g[r][3] = 'c|Dumpling';
  const { rows, cols } = FB.findClears(g.map((row, r) => row.map((v, c) => (c === 3 && r === 7 ? 'c|Dumpling' : v))));
  assert.deepStrictEqual(rows, []);
  assert.deepStrictEqual(cols, [3]);
});

test('combo increases on consecutive clears and resets on a miss', () => {
  const g = FB.createGame(7);
  const dumpling = { ...FB.PIECES[0], cells: [[0, 0]] };
  // Row 0: clear by placing last cell
  for (let c = 0; c < 7; c++) g.grid[0][c] = 'c|Dumpling';
  g.tray = [dumpling, null, null];
  FB.place(g, 0, 0, 7);
  assert.strictEqual(g.combo, 1);
  // Miss: place somewhere not completing a line
  g.tray = [dumpling, null, null];
  FB.place(g, 0, 7, 7);
  assert.strictEqual(g.combo, 0);
});

test('tray refills after all three pieces are used', () => {
  const g = FB.createGame(99);
  FB.place(g, 0, 0, 0);
  FB.place(g, 1, 0, 2);
  FB.place(g, 2, 2, 0);
  assert.ok(g.tray.every((p) => p !== null), 'tray should be refilled with 3 pieces');
});

test('game over when no remaining piece fits anywhere', () => {
  const g = FB.createGame(5);
  // Fill grid except (7,7). Dumpling only fits there; one piece left in tray is a Breadstick.
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) g.grid[r][c] = 'c|Dumpling';
  g.grid[7][7] = null;
  g.tray = [{ ...FB.PIECES[0], cells: [[0, 0]] }, { ...FB.PIECES[2] }, null];
  const res = FB.place(g, 0, 7, 7);
  // Placing the dumpling completes row 7 and col 7 - grid is then empty-ish; ensure no false game over
  assert.strictEqual(res.ok, true);
  assert.strictEqual(g.over, false);
});

test('game over is detected when the remaining piece has no room', () => {
  const g = FB.createGame(5);
  // Checkerboard fill: no row or column can ever be full, and every hole is isolated,
  // so a 4-cell Sushi Roll has nowhere to go once the dumpling is placed.
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if ((r + c) % 2 === 0) g.grid[r][c] = 'c|Dumpling';
  g.tray = [{ ...FB.PIECES[0], cells: [[0, 0]] }, { ...FB.PIECES[6] }, null];
  const res = FB.place(g, 0, 0, 1);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.over, true, 'should be game over: Sushi Roll cannot fit');
  assert.strictEqual(g.over, true);
  assert.strictEqual(FB.place(g, 1, 0, 0).ok, false, 'no moves after game over');
});

test('game continues when the remaining piece still fits', () => {
  const g = FB.createGame(5);
  for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) g.grid[r][c] = 'c|Dumpling';
  // Holes (3,3)-(3,6). Dumpling fills (3,3); three holes remain in a row,
  // so the Breadstick still fits at (3,4)-(3,6). Game must continue.
  g.grid[3][3] = null; g.grid[3][4] = null; g.grid[3][5] = null; g.grid[3][6] = null;
  g.tray = [{ ...FB.PIECES[0], cells: [[0, 0]] }, { ...FB.PIECES[2] }, null];
  const res = FB.place(g, 0, 3, 3);
  assert.strictEqual(res.ok, true);
  assert.strictEqual(g.over, false, 'Breadstick still fits at (3,4)-(3,6)');
  assert.strictEqual(FB.fits(g.grid, g.tray[1].cells, 3, 4), true);
});

test('deterministic with same seed', () => {
  const a = FB.createGame(123), b = FB.createGame(123);
  assert.deepStrictEqual(a.tray.map((p) => p.name), b.tray.map((p) => p.name));
});

test('randomized soak: 500 seeded games never corrupt the grid', () => {
  for (let s = 1; s <= 500; s++) {
    const g = FB.createGame(s);
    const rand = FB.rng(s * 31);
    let guard = 0;
    while (!g.over && guard++ < 400) {
      const idx = g.tray.findIndex((p) => p !== null);
      if (idx < 0) break;
      const spots = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (FB.fits(g.grid, g.tray[idx].cells, r, c)) spots.push([r, c]);
      if (spots.length === 0) { continue; }
      const [r, c] = spots[Math.floor(rand() * spots.length)];
      const res = FB.place(g, idx, r, c);
      assert.strictEqual(res.ok, true, `seed ${s}: valid spot rejected`);
      g.grid.forEach((row) => row.forEach((v) => {
        assert.ok(v === null || (typeof v === 'string' && v.includes('|')), `seed ${s}: bad cell`);
      }));
    }
    assert.ok(g.score >= 0);
  }
});

console.log(`\n${passed} passed`);
