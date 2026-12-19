/**
 * Solitary Hashi (혼자쟁이 다리 잇기) - Deterministic Puzzle Engine
 *
 * 1,000 Verified Solvable Stages across 4 Chapters:
 *   Chapter 1 (1–200):    5×5  (6–9 islands, Beginner)
 *   Chapter 2 (201–450):  6×6  (9–13 islands, Easy)
 *   Chapter 3 (451–750):  7×7  (13–18 islands, Medium)
 *   Chapter 4 (751–1000): 8×8  (17–24 islands, Hard/Master)
 */

export const TOTAL_STAGES = 1000;

export const CHAPTERS = [
  { id: 1, key: 'ch_1_name', size: 5, start: 1, end: 200, minIslands: 6, maxIslands: 9, extraEdgeRatio: 0.25 },
  { id: 2, key: 'ch_2_name', size: 6, start: 201, end: 450, minIslands: 9, maxIslands: 13, extraEdgeRatio: 0.32 },
  { id: 3, key: 'ch_3_name', size: 7, start: 451, end: 750, minIslands: 13, maxIslands: 18, extraEdgeRatio: 0.38 },
  { id: 4, key: 'ch_4_name', size: 8, start: 751, end: 1000, minIslands: 17, maxIslands: 24, extraEdgeRatio: 0.44 },
];

export const FREE_TIERS = {
  5: { size: 5, minIslands: 6, maxIslands: 9, extraEdgeRatio: 0.25 },
  6: { size: 6, minIslands: 9, maxIslands: 13, extraEdgeRatio: 0.32 },
  7: { size: 7, minIslands: 13, maxIslands: 18, extraEdgeRatio: 0.38 },
  8: { size: 8, minIslands: 17, maxIslands: 24, extraEdgeRatio: 0.44 },
};

export function getChapterForStage(stageNum) {
  const s = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stageNum || 1)));
  return CHAPTERS.find((c) => s >= c.start && s <= c.end) || CHAPTERS[0];
}

/**
 * Deterministic 32-bit PRNG (mulberry32)
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function makeEdgeId(a, b) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DIRS = [
  [-1, 0, 'v'],
  [1, 0, 'v'],
  [0, -1, 'h'],
  [0, 1, 'h'],
];

/**
 * Check if (r, c) has any orthogonally adjacent island in grid.
 */
function hasOrthogonalAdjacentIsland(grid, size, r, c) {
  if (r > 0 && grid[r - 1][c] === 1) return true;
  if (r < size - 1 && grid[r + 1][c] === 1) return true;
  if (c > 0 && grid[r][c - 1] === 1) return true;
  if (c < size - 1 && grid[r][c + 1] === 1) return true;
  return false;
}

/**
 * Attempt to generate a single connected, non-crossing Hashi board.
 */
function buildHashiBoard(size, targetIslands, extraEdgeRatio, rng) {
  // grid values: 0 = water, 1 = island, 2 = h-bridge, 3 = v-bridge
  const grid = Array.from({ length: size }, () => new Uint8Array(size));
  const islands = [];
  const solutionCounts = {}; // edgeId -> 1 | 2

  // Pick initial seed island near center
  const r0 = Math.floor(rng() * size);
  const c0 = Math.floor(rng() * size);
  grid[r0][c0] = 1;
  islands.push({ id: 0, r: r0, c: c0, target: 0 });

  // Grow spanning tree of islands
  let stall = 0;
  const maxStall = targetIslands * 18;
  while (islands.length < targetIslands && stall < maxStall) {
    // Slightly prefer newer islands so graph spreads nicely
    const pickIdx =
      rng() < 0.65
        ? Math.floor(rng() * islands.length)
        : Math.max(0, islands.length - 1 - Math.floor(rng() * Math.min(4, islands.length)));
    const u = islands[pickIdx];

    const dirs = shuffleInPlace([...DIRS], rng);
    let placed = false;

    for (const [dr, dc, dir] of dirs) {
      const candidates = [];
      let dist = 1;
      while (true) {
        const nr = u.r + dr * dist;
        const nc = u.c + dc * dist;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) break;
        if (grid[nr][nc] !== 0) break; // blocked by island or bridge
        if (dist >= 2 && !hasOrthogonalAdjacentIsland(grid, size, nr, nc)) {
          candidates.push({ r: nr, c: nc, dist });
        }
        dist++;
      }

      if (candidates.length > 0) {
        // Prefer shorter distances (2 or 3) to maximize packing and natural Hashi feel
        candidates.sort((a, b) => a.dist - b.dist);
        const choice =
          candidates.length === 1 || rng() < 0.72
            ? candidates[0]
            : candidates[Math.floor(rng() * Math.min(candidates.length, 3))];

        const newId = islands.length;
        grid[choice.r][choice.c] = 1;
        islands.push({ id: newId, r: choice.r, c: choice.c, target: 0 });

        // Mark intermediate bridge cells
        const bridgeCode = dir === 'h' ? 2 : 3;
        for (let step = 1; step < choice.dist; step++) {
          grid[u.r + dr * step][u.c + dc * step] = bridgeCode;
        }

        const count = rng() < 0.45 ? 2 : 1;
        solutionCounts[makeEdgeId(u.id, newId)] = count;
        placed = true;
        break;
      }
    }

    if (placed) {
      stall = 0;
    } else {
      stall++;
    }
  }

  // Add extra non-crossing cycle edges
  const extraCandidates = [];
  for (let i = 0; i < islands.length; i++) {
    const a = islands[i];
    // Scan right
    for (let c = a.c + 1; c < size; c++) {
      if (grid[a.r][c] === 1) {
        const b = islands.find((isl) => isl.r === a.r && isl.c === c);
        if (b && c - a.c >= 2) {
          const eid = makeEdgeId(a.id, b.id);
          if (!solutionCounts[eid]) {
            extraCandidates.push({ a: a.id, b: b.id, dir: 'h', r1: a.r, c1: a.c, r2: b.r, c2: b.c });
          }
        }
        break;
      }
      if (grid[a.r][c] !== 0) break;
    }
    // Scan down
    for (let r = a.r + 1; r < size; r++) {
      if (grid[r][a.c] === 1) {
        const b = islands.find((isl) => isl.r === r && isl.c === a.c);
        if (b && r - a.r >= 2) {
          const eid = makeEdgeId(a.id, b.id);
          if (!solutionCounts[eid]) {
            extraCandidates.push({ a: a.id, b: b.id, dir: 'v', r1: a.r, c1: a.c, r2: b.r, c2: b.c });
          }
        }
        break;
      }
      if (grid[r][a.c] !== 0) break;
    }
  }

  shuffleInPlace(extraCandidates, rng);
  const maxExtras = Math.max(1, Math.round(extraCandidates.length * extraEdgeRatio));
  let addedExtras = 0;
  for (const cand of extraCandidates) {
    if (addedExtras >= maxExtras) break;
    // Re-verify intermediate cells are still water (0)
    let clear = true;
    if (cand.dir === 'h') {
      for (let c = cand.c1 + 1; c < cand.c2; c++) {
        if (grid[cand.r1][c] !== 0) {
          clear = false;
          break;
        }
      }
      if (clear) {
        for (let c = cand.c1 + 1; c < cand.c2; c++) grid[cand.r1][c] = 2;
      }
    } else {
      for (let r = cand.r1 + 1; r < cand.r2; r++) {
        if (grid[r][cand.c1] !== 0) {
          clear = false;
          break;
        }
      }
      if (clear) {
        for (let r = cand.r1 + 1; r < cand.r2; r++) grid[r][cand.c1] = 3;
      }
    }
    if (clear) {
      solutionCounts[makeEdgeId(cand.a, cand.b)] = rng() < 0.42 ? 2 : 1;
      addedExtras++;
    }
  }

  // Sort islands by (r, c) for deterministic clean IDs, remapping solutionCounts
  const oldToNew = new Map();
  const sortedIslands = [...islands].sort((p, q) => (p.r !== q.r ? p.r - q.r : p.c - q.c));
  sortedIslands.forEach((isl, idx) => {
    oldToNew.set(isl.id, idx);
    isl.id = idx;
    isl.target = 0;
  });

  const mappedSolution = {};
  for (const [eid, cnt] of Object.entries(solutionCounts)) {
    const [oa, ob] = eid.split('-').map(Number);
    const na = oldToNew.get(oa);
    const nb = oldToNew.get(ob);
    const newEid = makeEdgeId(na, nb);
    mappedSolution[newEid] = cnt;
    sortedIslands[na].target += cnt;
    sortedIslands[nb].target += cnt;
  }

  return {
    islands: sortedIslands,
    solutionCounts: mappedSolution,
  };
}

/**
 * Compute all orthogonal visible neighbor pairs (possibleEdges) and crossing adjacency map.
 */
function buildTopology(size, islands) {
  const posMap = Array.from({ length: size }, () => new Int16Array(size).fill(-1));
  for (const isl of islands) {
    posMap[isl.r][isl.c] = isl.id;
  }

  const possibleEdges = [];
  const edgeMap = {};
  const incidentEdges = Array.from({ length: islands.length }, () => []);

  for (const a of islands) {
    // Look right
    for (let c = a.c + 1; c < size; c++) {
      const otherId = posMap[a.r][c];
      if (otherId !== -1) {
        const b = islands[otherId];
        const id = makeEdgeId(a.id, b.id);
        const edge = {
          id,
          a: Math.min(a.id, b.id),
          b: Math.max(a.id, b.id),
          dir: 'h',
          r1: a.r,
          c1: a.c,
          r2: b.r,
          c2: b.c,
        };
        possibleEdges.push(edge);
        edgeMap[id] = edge;
        incidentEdges[edge.a].push(id);
        incidentEdges[edge.b].push(id);
        break;
      }
    }
    // Look down
    for (let r = a.r + 1; r < size; r++) {
      const otherId = posMap[r][a.c];
      if (otherId !== -1) {
        const b = islands[otherId];
        const id = makeEdgeId(a.id, b.id);
        const edge = {
          id,
          a: Math.min(a.id, b.id),
          b: Math.max(a.id, b.id),
          dir: 'v',
          r1: a.r,
          c1: a.c,
          r2: b.r,
          c2: b.c,
        };
        possibleEdges.push(edge);
        edgeMap[id] = edge;
        incidentEdges[edge.a].push(id);
        incidentEdges[edge.b].push(id);
        break;
      }
    }
  }

  // Precompute crossings between horizontal and vertical possible edges
  const crossings = {};
  for (const e of possibleEdges) crossings[e.id] = [];

  for (let i = 0; i < possibleEdges.length; i++) {
    const e1 = possibleEdges[i];
    if (e1.dir !== 'h') continue;
    for (let j = 0; j < possibleEdges.length; j++) {
      const e2 = possibleEdges[j];
      if (e2.dir !== 'v') continue;
      if (e2.r1 < e1.r1 && e1.r1 < e2.r2 && e1.c1 < e2.c1 && e2.c1 < e1.c2) {
        crossings[e1.id].push(e2.id);
        crossings[e2.id].push(e1.id);
      }
    }
  }

  return { possibleEdges, edgeMap, incidentEdges, crossings };
}

/**
 * Core deterministic puzzle generator with retry to hit target island range.
 */
function generatePuzzleCore({ mode, size, minIslands, maxIslands, extraEdgeRatio, seed, stageNum = null, dateKey = null }) {
  const baseRng = mulberry32(seed);
  const desiredCount = minIslands + Math.floor(baseRng() * (maxIslands - minIslands + 1));

  let best = null;
  for (let attempt = 0; attempt < 24; attempt++) {
    const rng = mulberry32((seed + attempt * 0x9e3779b9) >>> 0);
    const candidate = buildHashiBoard(size, desiredCount, extraEdgeRatio, rng);
    if (!best || candidate.islands.length > best.islands.length) {
      best = candidate;
    }
    if (candidate.islands.length >= minIslands) {
      best = candidate;
      break;
    }
  }

  const topology = buildTopology(size, best.islands);

  return {
    mode,
    stageNum,
    dateKey,
    size,
    seed,
    islands: best.islands,
    solutionCounts: best.solutionCounts,
    possibleEdges: topology.possibleEdges,
    edgeMap: topology.edgeMap,
    incidentEdges: topology.incidentEdges,
    crossings: topology.crossings,
  };
}

export function generateStagePuzzle(stageNum) {
  const s = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stageNum || 1)));
  const ch = getChapterForStage(s);
  const span = Math.max(1, ch.end - ch.start);
  const progress = (s - ch.start) / span;
  const targetMin = Math.min(ch.maxIslands, ch.minIslands + Math.floor(progress * (ch.maxIslands - ch.minIslands) * 0.55));
  const seed = hashString(`SOLITARY_HASHI_STAGE_V1_${s}`);

  return generatePuzzleCore({
    mode: 'stage',
    stageNum: s,
    size: ch.size,
    minIslands: targetMin,
    maxIslands: ch.maxIslands,
    extraEdgeRatio: ch.extraEdgeRatio,
    seed,
  });
}

export function generateDailyPuzzle(dateKey) {
  const key = dateKey || getTodayDateKey();
  const seed = hashString(`SOLITARY_HASHI_DAILY_V1_${key}`);
  const dayOfWeek = new Date(`${key}T12:00:00`).getDay();
  // Fri/Sat/Sun -> 7x7, Mon-Thu -> 6x6
  const tier = dayOfWeek === 0 || dayOfWeek === 5 || dayOfWeek === 6 ? FREE_TIERS[7] : FREE_TIERS[6];

  return generatePuzzleCore({
    mode: 'daily',
    dateKey: key,
    size: tier.size,
    minIslands: tier.minIslands,
    maxIslands: tier.maxIslands,
    extraEdgeRatio: tier.extraEdgeRatio,
    seed,
  });
}

export function generateFreePuzzle(size = 6, customSeed = null) {
  const validSize = FREE_TIERS[size] ? size : 6;
  const tier = FREE_TIERS[validSize];
  const seed =
    customSeed != null
      ? customSeed >>> 0
      : ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);

  return generatePuzzleCore({
    mode: 'free',
    size: tier.size,
    minIslands: tier.minIslands,
    maxIslands: tier.maxIslands,
    extraEdgeRatio: tier.extraEdgeRatio,
    seed,
  });
}

export function createEmptyBridges() {
  return {};
}

/**
 * Find any active bridge that crosses edgeId.
 */
export function getCrossingActiveEdges(puzzle, bridgeCounts, edgeId) {
  const crossList = puzzle.crossings[edgeId] || [];
  const active = [];
  for (const otherId of crossList) {
    if ((bridgeCounts[otherId] || 0) > 0) {
      active.push(otherId);
    }
  }
  return active;
}

/**
 * Evaluate live board state against all 3 Hashi rules.
 * Accepts ANY valid non-crossing, connected solution matching all island numbers!
 */
export function evaluateBoard(puzzle, bridgeCounts) {
  const n = puzzle.islands.length;
  const counts = new Int8Array(n);
  let totalBridges = 0;

  for (const edge of puzzle.possibleEdges) {
    const c = bridgeCounts[edge.id] || 0;
    if (c > 0) {
      counts[edge.a] += c;
      counts[edge.b] += c;
      totalBridges += c;
    }
  }

  const satisfiedIslands = new Set();
  const overloadedIslands = new Set();
  let allNumbersMatched = true;

  for (const isl of puzzle.islands) {
    const cur = counts[isl.id];
    if (cur === isl.target) {
      satisfiedIslands.add(isl.id);
    } else {
      allNumbersMatched = false;
      if (cur > isl.target) {
        overloadedIslands.add(isl.id);
      }
    }
  }

  // Check crossings
  let hasCrossings = false;
  for (const edge of puzzle.possibleEdges) {
    if ((bridgeCounts[edge.id] || 0) > 0) {
      for (const otherId of puzzle.crossings[edge.id]) {
        if ((bridgeCounts[otherId] || 0) > 0) {
          hasCrossings = true;
          break;
        }
      }
    }
    if (hasCrossings) break;
  }

  // BFS connectivity check
  const visited = new Uint8Array(n);
  let visitedCount = 0;
  if (n > 0) {
    const queue = [0];
    visited[0] = 1;
    let head = 0;
    while (head < queue.length) {
      const u = queue[head++];
      visitedCount++;
      for (const eid of puzzle.incidentEdges[u]) {
        if ((bridgeCounts[eid] || 0) > 0) {
          const e = puzzle.edgeMap[eid];
          const v = e.a === u ? e.b : e.a;
          if (!visited[v]) {
            visited[v] = 1;
            queue.push(v);
          }
        }
      }
    }
  }

  const allConnected = n > 0 && visitedCount === n;
  const solved = allNumbersMatched && !hasCrossings && allConnected;

  return {
    counts,
    totalBridges,
    satisfiedIslands,
    overloadedIslands,
    allNumbersMatched,
    hasCrossings,
    allConnected,
    visitedCount,
    solved,
  };
}

/**
 * Smart Hint: compares current player bridges with the guaranteed solution.
 * 1. Fixes any incorrect/excess bridge first.
 * 2. Adds or upgrades a missing solution bridge (clearing any blocking crossing bridge first).
 */
export function findSmartHint(puzzle, bridgeCounts) {
  const sol = puzzle.solutionCounts;

  // Step 1: Remove or reduce any bridge that exceeds the solution count
  for (const edge of puzzle.possibleEdges) {
    const cur = bridgeCounts[edge.id] || 0;
    const target = sol[edge.id] || 0;
    if (cur > target) {
      return {
        edgeId: edge.id,
        targetCount: target,
        a: edge.a,
        b: edge.b,
        action: 'fix',
      };
    }
  }

  // Step 2: Find a solution edge that is currently under-built
  let best = null;
  for (const edge of puzzle.possibleEdges) {
    const cur = bridgeCounts[edge.id] || 0;
    const target = sol[edge.id] || 0;
    if (cur < target) {
      const blockers = getCrossingActiveEdges(puzzle, bridgeCounts, edge.id);
      if (blockers.length > 0) {
        return {
          edgeId: blockers[0],
          targetCount: sol[blockers[0]] || 0,
          a: puzzle.edgeMap[blockers[0]].a,
          b: puzzle.edgeMap[blockers[0]].b,
          action: 'fix',
        };
      }
      // Prefer edges attached to islands with higher target or already partially satisfied
      const score = puzzle.islands[edge.a].target + puzzle.islands[edge.b].target;
      if (!best || score > best.score) {
        best = {
          edgeId: edge.id,
          targetCount: target,
          a: edge.a,
          b: edge.b,
          action: 'build',
          score,
        };
      }
    }
  }

  return best;
}
