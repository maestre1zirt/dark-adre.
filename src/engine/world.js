import { LOOT_TABLES } from '../data/items.js';

export const GRID_SIZE = 24;

const WALKABLE_TYPES = new Set(['road', 'meadow', 'campfire', 'ruins', 'tavern']);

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

export function updateFog(world, pos = world.playerPos, visionRadius = 2.8) {
  const fog = world.fog.map((row) => row.map((cell) => (cell === 2 ? 1 : cell)));

  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const dist = Math.hypot(x - pos.x, y - pos.y);
      if (dist <= visionRadius) {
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
    const moveHorizontalFirst = x !== to.x && (y === to.y || rng() < 0.52);
    if (moveHorizontalFirst) {
      x += Math.sign(to.x - x);
    } else if (y !== to.y) {
      y += Math.sign(to.y - y);
    }
    if (tiles[y][x] !== 'tavern' && tiles[y][x] !== 'ruins') {
      tiles[y][x] = 'road';
    }
  }
}

function pickQuadrantPoint(quadrant, width, height, rng) {
  const pad = 3;
  const halfW = Math.floor(width / 2);
  const halfH = Math.floor(height / 2);
  const minX = quadrant % 2 === 0 ? pad : halfW + 2;
  const maxX = quadrant % 2 === 0 ? halfW - 3 : width - pad - 1;
  const minY = quadrant < 2 ? pad : halfH + 2;
  const maxY = quadrant < 2 ? halfH - 3 : height - pad - 1;
  return {
    x: minX + Math.floor(rng() * (maxX - minX + 1)),
    y: minY + Math.floor(rng() * (maxY - minY + 1)),
  };
}

export function populateWorldEncounters(world, encounterSeed = Date.now()) {
  const rng = createSeededRng(encounterSeed);
  const enemies = {};
  const chests = {};
  const events = {};

  world.playerPos = { ...world.spawnPos };
  world.usedCampfires = {};

  const forbidden = new Set([
    key(world.tavernPos.x, world.tavernPos.y),
    key(world.spawnPos.x, world.spawnPos.y),
    key(world.ruinsPos.x, world.ruinsPos.y),
  ]);

  const candidates = [];
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const k = key(x, y);
      if (forbidden.has(k)) continue;
      const type = world.tiles[y][x];
      if (type !== 'road' && type !== 'meadow') continue;
      const distFromTavern = Math.abs(x - world.tavernPos.x) + Math.abs(y - world.tavernPos.y);
      if (distFromTavern >= 3) {
        candidates.push({ x, y, type, distFromTavern });
      }
    }
  }

  // Barajar candidatos
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  // Enemigo cercano garantizado (3-6 pasos de la Taberna) para acción rápida
  const nearIdx = candidates.findIndex((c) => c.distFromTavern >= 3 && c.distFromTavern <= 6 && c.type === 'road');
  if (nearIdx !== -1) {
    const first = candidates.splice(nearIdx, 1)[0];
    enemies[key(first.x, first.y)] = 'snake';
  }

  const enemyPool = ['snake', 'bandit', 'ash_wolf', 'wraith', 'bandit', 'ash_wolf', 'snake', 'wraith', 'bandit'];
  let enemyCount = 0;
  while (enemyCount < 9 && candidates.length > 0) {
    const spot = candidates.pop();
    enemies[key(spot.x, spot.y)] = enemyPool[enemyCount % enemyPool.length];
    enemyCount += 1;
  }

  // Jefe fijo en las Ruinas
  enemies[key(world.ruinsPos.x, world.ruinsPos.y)] = 'ruins_guardian';

  // Cofres aleatorios
  const chestPool = LOOT_TABLES.chest;
  let chestCount = 0;
  while (chestCount < 4 && candidates.length > 0) {
    const spot = candidates.pop();
    chests[key(spot.x, spot.y)] = {
      opened: false,
      gold: 9 + Math.floor(rng() * 10),
      itemId: chestPool[Math.floor(rng() * chestPool.length)],
    };
    chestCount += 1;
  }

  // Eventos aleatorios
  const eventPool = ['blood_altar', 'fallen_corpse', 'dark_spring'];
  let eventCount = 0;
  while (eventCount < 4 && candidates.length > 0) {
    const spot = candidates.pop();
    events[key(spot.x, spot.y)] = {
      id: eventPool[Math.floor(rng() * eventPool.length)],
      resolved: false,
    };
    eventCount += 1;
  }

  world.enemies = enemies;
  world.chests = chests;
  world.events = events;
  updateFog(world, world.playerPos, 2.8);
  return world;
}

export function createWorld(seed = Date.now(), encounterSeed = seed ^ 0x9e3779b9) {
  const rng = createSeededRng(seed);
  const width = GRID_SIZE;
  const height = GRID_SIZE;

  const tiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => (rng() < 0.7 ? 'forest' : rng() < 0.85 ? 'rock' : 'meadow'))
  );

  // Taberna y Ruinas en cuadrantes diagonalmente opuestos
  const tavernQuadrant = Math.floor(rng() * 4);
  const ruinsQuadrant = 3 - tavernQuadrant;
  const tavernPos = pickQuadrantPoint(tavernQuadrant, width, height, rng);
  const ruinsPos = pickQuadrantPoint(ruinsQuadrant, width, height, rng);

  // Puntos intermedios aleatorios para crear red de caminos orgánicos
  const waypoints = Array.from({ length: 4 }, () => ({
    x: 4 + Math.floor(rng() * (width - 8)),
    y: 4 + Math.floor(rng() * (height - 8)),
  }));

  carvePath(tiles, tavernPos, waypoints[0], rng);
  carvePath(tiles, waypoints[0], waypoints[1], rng);
  carvePath(tiles, waypoints[1], ruinsPos, rng);
  carvePath(tiles, tavernPos, waypoints[2], rng);
  carvePath(tiles, waypoints[2], waypoints[3], rng);
  carvePath(tiles, waypoints[3], ruinsPos, rng);
  carvePath(tiles, waypoints[0], waypoints[2], rng);

  // Claros naturales alrededor de caminos y Taberna
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (tiles[y][x] === 'road') {
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
          const nx = x + dx;
          const ny = y + dy;
          if (tiles[ny][nx] !== 'road' && rng() < 0.28) {
            tiles[ny][nx] = 'meadow';
          }
        }
      }
    }
  }

  tiles[tavernPos.y][tavernPos.x] = 'tavern';
  tiles[ruinsPos.y][ruinsPos.x] = 'ruins';

  // Elegir spawn justo junto a la puerta de la Taberna
  let spawnPos = null;
  for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
    const sx = tavernPos.x + dx;
    const sy = tavernPos.y + dy;
    if (sx >= 0 && sy >= 0 && sx < width && sy < height && tiles[sy][sx] === 'road') {
      spawnPos = { x: sx, y: sy };
      break;
    }
  }
  if (!spawnPos) {
    const sx = Math.min(width - 2, tavernPos.x + 1);
    const sy = tavernPos.y;
    tiles[sy][sx] = 'road';
    spawnPos = { x: sx, y: sy };
  }

  // Colocar 3 hogueras físicas en el valle
  let campfiresPlaced = 0;
  for (const wp of waypoints) {
    if (campfiresPlaced >= 3) break;
    const distTavern = Math.abs(wp.x - tavernPos.x) + Math.abs(wp.y - tavernPos.y);
    const distRuins = Math.abs(wp.x - ruinsPos.x) + Math.abs(wp.y - ruinsPos.y);
    if (distTavern >= 5 && distRuins >= 4) {
      tiles[wp.y][wp.x] = 'campfire';
      campfiresPlaced += 1;
    }
  }

  const world = {
    seed,
    width,
    height,
    tiles,
    fog: Array.from({ length: height }, () => Array.from({ length: width }, () => 0)),
    tavernPos,
    spawnPos,
    ruinsPos,
    playerPos: { ...spawnPos },
    usedCampfires: {},
    enemies: {},
    chests: {},
    events: {},
  };

  updateFog(world, tavernPos, 2.4);
  populateWorldEncounters(world, encounterSeed);
  return world;
}

export function movePlayer(world, targetX, targetY, visionRadius = 2.8) {
  if (!isAdjacent(world.playerPos, { x: targetX, y: targetY })) {
    return { moved: false, reason: 'not_adjacent' };
  }
  if (!isWalkable(world, targetX, targetY)) {
    return { moved: false, reason: 'blocked' };
  }

  world.playerPos = { x: targetX, y: targetY };
  updateFog(world, world.playerPos, visionRadius);

  const k = key(targetX, targetY);
  const tile = world.tiles[targetY][targetX];
  const enteredTavern = tile === 'tavern';
  const encounterEnemyId = world.enemies[k] || null;
  let chestLoot = null;
  let eventId = null;

  if (world.chests[k] && !world.chests[k].opened) {
    world.chests[k].opened = true;
    chestLoot = { ...world.chests[k] };
  }

  if (!encounterEnemyId && world.events[k] && !world.events[k].resolved) {
    eventId = world.events[k].id;
  }

  const campfireAvailable = tile === 'campfire' && !world.usedCampfires[k];

  return {
    moved: true,
    tile,
    position: { ...world.playerPos },
    enteredTavern,
    encounterEnemyId,
    chestLoot,
    campfireAvailable,
    eventId,
  };
}

export function maybeTriggerFogAmbush(world, tier, rng = Math.random) {
  if (!tier || tier.extraSpawnChance <= 0) return null;
  const { x, y } = world.playerPos;
  const tile = world.tiles[y][x];
  if (tile !== 'road' && tile !== 'meadow') return null;

  const k = key(x, y);
  if (world.enemies[k] || world.events[k]) return null;
  if (rng() >= tier.extraSpawnChance) return null;

  const ambushPool = tier.id === 'abyss' ? ['wraith', 'ash_wolf', 'bandit'] : ['ash_wolf', 'bandit'];
  const enemyId = ambushPool[Math.floor(rng() * ambushPool.length)];
  world.enemies[k] = enemyId;
  return enemyId;
}

export function markCampfireUsed(world, x, y) {
  world.usedCampfires[key(x, y)] = true;
}

export function markEventResolved(world, x, y) {
  const k = key(x, y);
  if (world.events[k]) {
    world.events[k].resolved = true;
  }
}

export function clearTileEnemy(world, x, y) {
  delete world.enemies[key(x, y)];
}

export function getExploredPercent(world) {
  if (!world || !Array.isArray(world.fog)) return 0;
  let total = 0;
  let seen = 0;
  for (const row of world.fog) {
    for (const cell of row) {
      total += 1;
      if (cell > 0) seen += 1;
    }
  }
  return total > 0 ? Math.round((seen / total) * 100) : 0;
}

export function serializeWorldMap(world) {
  if (!world || !Array.isArray(world.tiles) || !Array.isArray(world.fog)) return null;
  return {
    seed: world.seed,
    width: world.width,
    height: world.height,
    tiles: world.tiles.map((row) => [...row]),
    fog: world.fog.map((row) => row.map((c) => (c > 0 ? 1 : 0))),
    tavernPos: { ...world.tavernPos },
    spawnPos: { ...world.spawnPos },
    ruinsPos: { ...world.ruinsPos },
  };
}

export function restoreWorldMap(saved) {
  if (
    !saved ||
    typeof saved !== 'object' ||
    !Array.isArray(saved.tiles) ||
    !Array.isArray(saved.fog) ||
    saved.tiles.length !== GRID_SIZE ||
    saved.fog.length !== GRID_SIZE ||
    !saved.tavernPos ||
    !saved.spawnPos ||
    !saved.ruinsPos
  ) {
    return null;
  }

  return {
    seed: saved.seed || 1,
    width: GRID_SIZE,
    height: GRID_SIZE,
    tiles: saved.tiles.map((row) => [...row]),
    fog: saved.fog.map((row) => row.map((c) => (c > 0 ? 1 : 0))),
    tavernPos: { ...saved.tavernPos },
    spawnPos: { ...saved.spawnPos },
    ruinsPos: { ...saved.ruinsPos },
    playerPos: { ...saved.spawnPos },
    usedCampfires: {},
    enemies: {},
    chests: {},
    events: {},
  };
}
