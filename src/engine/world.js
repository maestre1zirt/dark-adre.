import { LOOT_TABLES } from '../data/items.js';

export const GRID_SIZE = 16;

const WALKABLE_TYPES = new Set(['road', 'meadow', 'campfire', 'shrine', 'ruins']);

export function createSeededRng(seed = 12345) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function key(x, y) {
  return `${x},${y}`;
}

export function isWalkable(world, x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false;
  return WALKABLE_TYPES.has(world.tiles[y][x]);
}

export function isAdjacent(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

export function updateFog(world, pos = world.playerPos, night = false) {
  const radius = night ? 1.5 : 2.3;
  const fog = world.fog.map((row) => row.map((cell) => (cell === 2 ? 1 : cell)));

  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const dist = Math.hypot(x - pos.x, y - pos.y);
      if (dist <= radius) {
        fog[y][x] = 2;
      }
    }
  }

  world.fog = fog;
  return fog;
}

function carvePath(tiles, from, to, rng) {
  let { x, y } = from;
  tiles[y][x] = 'road';
  while (x !== to.x || y !== to.y) {
    const moveHorizontalFirst =
      x !== to.x && (y === to.y || rng() < 0.55);
    if (moveHorizontalFirst) {
      x += Math.sign(to.x - x);
    } else if (y !== to.y) {
      y += Math.sign(to.y - y);
    }
    tiles[y][x] = 'road';
  }
}

export function createWorld(seed = Date.now()) {
  const rng = createSeededRng(seed);
  const width = GRID_SIZE;
  const height = GRID_SIZE;

  const tiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => (rng() < 0.62 ? 'forest' : rng() < 0.78 ? 'meadow' : 'rock'))
  );

  const start = { x: 2, y: 13 };
  const midCamp = { x: 6, y: 10 };
  const shrineA = { x: 4, y: 6 };
  const shrineB = { x: 11, y: 11 };
  const northCamp = { x: 10, y: 6 };
  const ruins = { x: 12, y: 3 };

  carvePath(tiles, start, midCamp, rng);
  carvePath(tiles, midCamp, shrineA, rng);
  carvePath(tiles, midCamp, shrineB, rng);
  carvePath(tiles, midCamp, northCamp, rng);
  carvePath(tiles, northCamp, ruins, rng);

  // Open a small clearing around start and ruins
  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const sx = start.x + dx;
    const sy = start.y + dy;
    if (sx >= 0 && sy >= 0 && sx < width && sy < height && tiles[sy][sx] !== 'road') {
      tiles[sy][sx] = 'meadow';
    }
  }

  tiles[midCamp.y][midCamp.x] = 'campfire';
  tiles[northCamp.y][northCamp.x] = 'campfire';
  tiles[shrineA.y][shrineA.x] = 'shrine';
  tiles[shrineB.y][shrineB.x] = 'shrine';
  tiles[ruins.y][ruins.x] = 'ruins';

  // Ensure ruins entrance looks monumental with stone tiles adjacent when not road
  if (tiles[ruins.y][ruins.x - 1] === 'forest') tiles[ruins.y][ruins.x - 1] = 'meadow';

  const enemies = {};
  const chests = {};
  const used = new Set([
    key(start.x, start.y),
    key(midCamp.x, midCamp.y),
    key(northCamp.x, northCamp.y),
    key(shrineA.x, shrineA.y),
    key(shrineB.x, shrineB.y),
    key(ruins.x, ruins.y),
  ]);

  // Guaranteed nearby first enemy along the road from start
  const roadCandidates = [];
  const nearStartCandidates = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const k = key(x, y);
      if (used.has(k)) continue;
      if (tiles[y][x] === 'road' || tiles[y][x] === 'meadow') {
        const distFromStart = Math.abs(x - start.x) + Math.abs(y - start.y);
        if (distFromStart >= 2 && distFromStart <= 4 && tiles[y][x] === 'road') {
          nearStartCandidates.push({ x, y });
        } else if (distFromStart > 4) {
          roadCandidates.push({ x, y });
        }
      }
    }
  }

  if (nearStartCandidates.length > 0) {
    const firstSpot = nearStartCandidates[Math.floor(rng() * nearStartCandidates.length)];
    const k = key(firstSpot.x, firstSpot.y);
    enemies[k] = 'snake';
    used.add(k);
  }

  const enemyPool = ['snake', 'bandit', 'ash_wolf', 'wraith', 'bandit', 'ash_wolf'];
  let placed = 0;
  while (placed < 5 && roadCandidates.length > 0) {
    const idx = Math.floor(rng() * roadCandidates.length);
    const spot = roadCandidates.splice(idx, 1)[0];
    const k = key(spot.x, spot.y);
    if (!used.has(k)) {
      enemies[k] = enemyPool[placed % enemyPool.length];
      used.add(k);
      placed += 1;
    }
  }

  // Boss at ruins
  enemies[key(ruins.x, ruins.y)] = 'ruins_guardian';

  // Chests on shrines
  const chestTable = LOOT_TABLES.chest;
  chests[key(shrineA.x, shrineA.y)] = {
    opened: false,
    gold: 10 + Math.floor(rng() * 8),
    itemId: chestTable[Math.floor(rng() * chestTable.length)],
  };
  chests[key(shrineB.x, shrineB.y)] = {
    opened: false,
    gold: 12 + Math.floor(rng() * 10),
    itemId: chestTable[Math.floor(rng() * chestTable.length)],
  };

  const world = {
    seed,
    width,
    height,
    tiles,
    fog: Array.from({ length: height }, () => Array.from({ length: width }, () => 0)),
    playerPos: { ...start },
    ruinsPos: { ...ruins },
    enemies,
    chests,
    clearedTiles: {},
  };

  updateFog(world, world.playerPos, false);
  return world;
}

export function movePlayer(world, targetX, targetY, night = false) {
  if (!isAdjacent(world.playerPos, { x: targetX, y: targetY })) {
    return { moved: false, reason: 'not_adjacent' };
  }
  if (!isWalkable(world, targetX, targetY)) {
    return { moved: false, reason: 'blocked' };
  }

  world.playerPos = { x: targetX, y: targetY };
  updateFog(world, world.playerPos, night);

  const k = key(targetX, targetY);
  const tile = world.tiles[targetY][targetX];
  const encounterEnemyId = world.enemies[k] || null;
  let chestLoot = null;

  if (world.chests[k] && !world.chests[k].opened) {
    world.chests[k].opened = true;
    chestLoot = { ...world.chests[k] };
  }

  return {
    moved: true,
    tile,
    position: { ...world.playerPos },
    encounterEnemyId,
    chestLoot,
    enteredCampfire: tile === 'campfire',
    enteredRuins: tile === 'ruins',
  };
}

export function clearTileEnemy(world, x, y) {
  const k = key(x, y);
  if (world.enemies[k]) {
    delete world.enemies[k];
    world.clearedTiles[k] = true;
  }
}
