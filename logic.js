// Food Blocks - pure game logic (no DOM). Works in browser and Node.
(function (root) {
  const SIZE = 8;

  // Food pieces: name, color, cells as [row, col] offsets.
  const PIECES = [
    { name: 'Dumpling', color: '#f4d35e', cells: [[0, 0]] },
    { name: 'Hot Dog', color: '#e76f51', cells: [[0, 0], [0, 1]] },
    { name: 'Breadstick', color: '#d4a373', cells: [[0, 0], [0, 1], [0, 2]] },
    { name: 'Pizza Slice', color: '#ffb703', cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
    { name: 'Taco', color: '#90be6d', cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },
    { name: 'Pie Wedge', color: '#c77dff', cells: [[0, 0], [0, 1], [0, 2], [1, 1]] },
    { name: 'Sushi Roll', color: '#2a9d8f', cells: [[0, 0], [0, 1], [0, 2], [0, 3]] },
  ];

  // Seeded RNG (mulberry32) so tests are reproducible.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyGrid() {
    return Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  }

  function randomPiece(rand) {
    const p = PIECES[Math.floor(rand() * PIECES.length)];
    return { name: p.name, color: p.color, cells: p.cells };
  }

  function createGame(seed = Date.now()) {
    const rand = rng(seed);
    const g = {
      rand,
      grid: emptyGrid(),
      tray: [randomPiece(rand), randomPiece(rand), randomPiece(rand)],
      score: 0,
      served: {}, // dish name -> count
      combo: 0,
      over: false,
    };
    return g;
  }

  function fits(grid, cells, r, c) {
    return cells.every(([dr, dc]) => {
      const rr = r + dr, cc = c + dc;
      return rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE && grid[rr][cc] === null;
    });
  }

  function canPlaceAnywhere(grid, piece) {
    for (let r = 0; r < SIZE; r++)
      for (let c = 0; c < SIZE; c++)
        if (fits(grid, piece.cells, r, c)) return true;
    return false;
  }

  // Full rows and columns, as sets of cell keys "r,c".
  function findClears(grid) {
    const rows = [], cols = [];
    for (let r = 0; r < SIZE; r++) if (grid[r].every((v) => v !== null)) rows.push(r);
    for (let c = 0; c < SIZE; c++) {
      let full = true;
      for (let r = 0; r < SIZE; r++) if (grid[r][c] === null) { full = false; break; }
      if (full) cols.push(c);
    }
    return { rows, cols };
  }

  // Place tray piece at index onto grid at (r,c). Returns {ok, ...}.
  function place(g, trayIndex, r, c) {
    if (g.over) return { ok: false, reason: 'game over' };
    const piece = g.tray[trayIndex];
    if (!piece) return { ok: false, reason: 'no piece' };
    if (!fits(g.grid, piece.cells, r, c)) return { ok: false, reason: 'does not fit' };

    piece.cells.forEach(([dr, dc]) => { g.grid[r + dr][c + dc] = piece.color + '|' + piece.name; });
    g.tray[trayIndex] = null;
    const placedCount = piece.cells.length;

    // Clear full lines. Each cleared cell serves the dish it belonged to.
    const { rows, cols } = findClears(g.grid);
    const clearSet = new Set();
    rows.forEach((rr) => { for (let cc = 0; cc < SIZE; cc++) clearSet.add(rr + ',' + cc); });
    cols.forEach((cc) => { for (let rr = 0; rr < SIZE; rr++) clearSet.add(rr + ',' + cc); });
    const lines = rows.length + cols.length;
    const served = {};
    clearSet.forEach((k) => {
      const [rr, cc] = k.split(',').map(Number);
      const tag = g.grid[rr][cc];
      if (tag) {
        const dish = tag.split('|')[1];
        served[dish] = (served[dish] || 0) + 1;
      }
      g.grid[rr][cc] = null;
    });
    // Dish count = cells served / that dish's cell count, rounded down to at least 1 per line touched.
    Object.keys(served).forEach((dish) => {
      const p = PIECES.find((x) => x.name === dish);
      const n = Math.max(1, Math.floor(served[dish] / p.cells.length));
      g.served[dish] = (g.served[dish] || 0) + n;
    });

    let points = placedCount;
    if (lines > 0) {
      g.combo += 1;
      points += lines * 10 * g.combo;
    } else {
      g.combo = 0;
    }
    g.score += points;

    // Refill the tray when all three pieces are used.
    if (g.tray.every((p) => p === null)) {
      g.tray = [randomPiece(g.rand), randomPiece(g.rand), randomPiece(g.rand)];
    }

    // Game over if no remaining tray piece fits anywhere.
    const remaining = g.tray.filter(Boolean);
    if (!remaining.some((p) => canPlaceAnywhere(g.grid, p))) g.over = true;

    return { ok: true, points, lines, served, over: g.over };
  }

  const api = {
    SIZE, PIECES, createGame, place, fits, canPlaceAnywhere, findClears, rng, emptyGrid,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FoodBlocks = api;
})(typeof self !== 'undefined' ? self : this);
