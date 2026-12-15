import { WORLD_BIOME_ORDER, WORLD_BIOMES, getAreaConfig, getBiomeAt } from '../data/areas.js';
import { ENEMIES } from '../data/enemies.js';
import { LOOT_TABLES } from '../data/items.js';

export const GRID_SIZE = 64;
export const WORLD_LAYOUT_VERSION = 2;
export const WAYSTONE_TRAVEL_COST = 0;
export const PURIFY_SHRINE_GOLD_COST = 0;
export const PURIFY_SHRINE_STEPS = 0;
export const SHRINE_GOLD_REWARD = 12;
export const SHRINE_HEAL_RATIO = 0.5;
export const WATCHTOWER_REVEAL_RADIUS = 10.5;
export const BASE_VISION_RADIUS = 3.8;

const WALKABLE_TYPES = new Set([
  'road',
  'meadow',
  'campfire',
  'ruins',
  'tavern',
  'watchtower',
  'waystone',
  'purify_shrine',
]);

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

export function getExplorationVisionRadius(adaptationStat = 0) {
  return Number((BASE_VISION_RADIUS + Math.min(2.6, Math.max(0, adaptationStat) * 0.35)).toFixed(2));
}

export function isWalkable(world, x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false;
  return WALKABLE_TYPES.has(world.tiles[y][x]);
}

export function isAdjacent(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

export function updateFog(world, pos = world.playerPos, visionRadius = BASE_VISION_RADIUS) {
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
  if (tiles[y][x] !== 'tavern' && tiles[y][x] !== 'ruins') {
    tiles[y][x] = 'road';
  }
  while (x !== to.x || y !== to.y) {
    const moveHorizontalFirst = x !== to.x && (y === to.y || rng() < 0.54);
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

function carveClearing(tiles, center, radius, width, height, rng) {
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const nx = center.x + dx;
      const ny = center.y + dy;
      if (nx <= 1 || ny <= 1 || nx >= width - 2 || ny >= height - 2) continue;
      if (Math.hypot(dx, dy) <= radius + (rng() < 0.35 ? 0.4 : -0.2)) {
        if (tiles[ny][nx] === 'forest' || tiles[ny][nx] === 'rock') {
          tiles[ny][nx] = 'meadow';
        }
      }
    }
  }
}

function defaultBossLairs(width, height, rng) {
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const j = (range) => Math.floor((rng() - 0.5) * 2 * range);
  return [
    {
      bossId: 'ruins_guardian',
      biomeId: 'ash_valley',
      x: clamp(Math.floor(width * 0.19) + j(2), 6, cx - 6),
      y: clamp(Math.floor(height * 0.21) + j(2), 6, cy - 6),
    },
    {
      bossId: 'hollow_knight',
      biomeId: 'shadow_mire',
      x: clamp(Math.floor(width * 0.81) + j(2), cx + 6, width - 7),
      y: clamp(Math.floor(height * 0.21) + j(2), 6, cy - 6),
    },
    {
      bossId: 'mist_lord',
      biomeId: 'abyss_citadel',
      x: clamp(Math.floor(width * 0.81) + j(2), cx + 6, width - 7),
      y: clamp(Math.floor(height * 0.79) + j(2), cy + 6, height - 7),
    },
  ];
}

function getEffectiveBossLairs(world) {
  if (Array.isArray(world.bossLairs) && world.bossLairs.length > 0) {
    return world.bossLairs;
  }
  const ruins = findTilesOfType(world, 'ruins');
  if (ruins.length > 0) {
    return ruins.map((pos, idx) => {
      const biome = getBiomeAt(pos.x, pos.y, world.width, world.height);
      const bossId =
        biome.bossId ||
        (idx === 0 ? 'ruins_guardian' : idx === 1 ? 'hollow_knight' : 'mist_lord');
      return { bossId, biomeId: biome.id, x: pos.x, y: pos.y };
    });
  }
  if (world.ruinsPos) {
    return [{ bossId: 'ruins_guardian', biomeId: 'ash_valley', x: world.ruinsPos.x, y: world.ruinsPos.y }];
  }
  return [];
}

export function populateWorldEncounters(world, encounterSeed = Date.now()) {
  const rng = createSeededRng(encounterSeed);
  const enemies = {};
  const chests = {};
  const events = {};

  world.playerPos = { ...world.spawnPos };
  world.usedCampfires = {};
  world.usedShrines = {};
  world.revealedChests = false;
  if (!world.unlockedWaystones || typeof world.unlockedWaystones !== 'object') {
    world.unlockedWaystones = {};
  }

  const bossLairs = getEffectiveBossLairs(world);
  const forbidden = new Set([
    key(world.tavernPos.x, world.tavernPos.y),
    key(world.spawnPos.x, world.spawnPos.y),
    key(world.ruinsPos.x, world.ruinsPos.y),
  ]);
  for (const lair of bossLairs) {
    forbidden.add(key(lair.x, lair.y));
  }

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

  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  // Enemigo inicial cercano (3-6 pasos de la Taberna) para acción rápida
  const nearIdx = candidates.findIndex((c) => c.distFromTavern >= 3 && c.distFromTavern <= 6 && c.type === 'road');
  if (nearIdx !== -1) {
    const first = candidates.splice(nearIdx, 1)[0];
    enemies[key(first.x, first.y)] = 'snake';
  }

  // Enemigos acordes al bioma en todo el continente abierto
  const targetEnemies = Math.min(34, Math.max(12, Math.floor(candidates.length * 0.04)));
  let enemyCount = 0;
  while (enemyCount < targetEnemies && candidates.length > 0) {
    const spot = candidates.pop();
    const biome = getBiomeAt(spot.x, spot.y, world.width, world.height);
    const pool = biome.enemyPool || ['snake', 'bandit'];
    enemies[key(spot.x, spot.y)] = pool[Math.floor(rng() * pool.length)];
    enemyCount += 1;
  }

  // Colocar los 3 Jefes en sus Ruinas
  for (const lair of bossLairs) {
    enemies[key(lair.x, lair.y)] = lair.bossId;
  }

  // Cofres escalados por bioma
  let chestCount = 0;
  while (chestCount < 16 && candidates.length > 0) {
    const spot = candidates.pop();
    const biome = getBiomeAt(spot.x, spot.y, world.width, world.height);
    const [minGold, maxGold] = biome.chestGoldRange || [10, 20];
    const chestPool = LOOT_TABLES[biome.chestLootTable] || LOOT_TABLES.chest;
    chests[key(spot.x, spot.y)] = {
      opened: false,
      gold: minGold + Math.floor(rng() * (maxGold - minGold + 1)),
      itemId: chestPool[Math.floor(rng() * chestPool.length)],
    };
    chestCount += 1;
  }

  // Eventos del camino (clásicos + eventos tácticos de cartas)
  const eventPool = [
    'blood_altar',
    'fallen_corpse',
    'dark_spring',
    'wandering_card_peddler',
    'card_swap_altar',
    'forgotten_grimoire',
  ];
  let eventCount = 0;
  while (eventCount < 12 && candidates.length > 0) {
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
  updateFog(world, world.playerPos, BASE_VISION_RADIUS);
  return world;
}

function findTilesOfType(world, type) {
  const found = [];
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      if (world.tiles[y][x] === type) {
        found.push({ x, y });
      }
    }
  }
  return found;
}

function getRegionIdealCenter(biomeId, width, height) {
  const q1x = Math.floor(width * 0.25);
  const q3x = Math.floor(width * 0.75);
  const q1y = Math.floor(height * 0.25);
  const q3y = Math.floor(height * 0.75);
  if (biomeId === 'ash_valley') return { x: q1x, y: q1y };
  if (biomeId === 'shadow_mire') return { x: q3x, y: q1y };
  if (biomeId === 'iron_barrens') return { x: q1x, y: q3y };
  return { x: q3x, y: q3y };
}

function placeOneLandmarkInRegion(world, biomeId, type, placedAll, rng, { minTavern = 9, clearRadius = 0 } = {}) {
  const existing = findTilesOfType(world, type).find(
    (p) => getBiomeAt(p.x, p.y, world.width, world.height).id === biomeId
  );
  if (existing) return existing;

  const bossLairs = getEffectiveBossLairs(world);
  const center = getRegionIdealCenter(biomeId, world.width, world.height);
  const cx = Math.floor(world.width / 2);
  const cy = Math.floor(world.height / 2);

  const candidates = [];
  for (let y = 3; y < world.height - 3; y += 1) {
    for (let x = 3; x < world.width - 3; x += 1) {
      if (Math.abs(x - cx) <= 3 && Math.abs(y - cy) <= 3) continue;
      if (getBiomeAt(x, y, world.width, world.height).id !== biomeId) continue;
      const t = world.tiles[y][x];
      if (t !== 'road' && t !== 'meadow') continue;

      const dTav = Math.abs(x - world.tavernPos.x) + Math.abs(y - world.tavernPos.y);
      if (dTav < minTavern) continue;

      const nearBoss = bossLairs.some((b) => Math.abs(x - b.x) + Math.abs(y - b.y) < 3);
      if (nearBoss) continue;

      const farFromOthers = placedAll.every((p) => Math.abs(p.x - x) + Math.abs(p.y - y) >= 5);
      if (!farFromOthers) continue;

      const distCenter = Math.hypot(x - center.x, y - center.y);
      candidates.push({ x, y, score: distCenter + rng() * 6 });
    }
  }

  candidates.sort((a, b) => a.score - b.score);
  const chosen = candidates[0];
  if (!chosen) return null;

  if (clearRadius > 0) {
    carveClearing(world.tiles, chosen, clearRadius, world.width, world.height, rng);
  }
  world.tiles[chosen.y][chosen.x] = type;
  placedAll.push(chosen);
  return chosen;
}

export function ensureWorldLandmarks(world, seed = world.seed || 1) {
  if (!world || !Array.isArray(world.tiles)) return world;
  if (!world.unlockedWaystones || typeof world.unlockedWaystones !== 'object') {
    world.unlockedWaystones = {};
  }
  if (!world.unlockedRegions || typeof world.unlockedRegions !== 'object') {
    world.unlockedRegions = {};
  }
  if (!world.usedShrines || typeof world.usedShrines !== 'object') {
    world.usedShrines = {};
  }
  if (typeof world.revealedChests !== 'boolean') {
    world.revealedChests = false;
  }

  const placedAll = [
    ...findTilesOfType(world, 'waystone'),
    ...findTilesOfType(world, 'purify_shrine'),
    ...findTilesOfType(world, 'watchtower'),
    ...findTilesOfType(world, 'campfire'),
  ];

  const rng = createSeededRng((seed ^ 0x51f15e) >>> 0);

  // Exactamente 1 Atalaya, 1 Piedra de Senda, 1 Santuario y 1 Hoguera por cada una de las 4 regiones
  for (const biomeId of WORLD_BIOME_ORDER) {
    placeOneLandmarkInRegion(world, biomeId, 'watchtower', placedAll, rng, {
      minTavern: 9,
      clearRadius: 2,
    });
    placeOneLandmarkInRegion(world, biomeId, 'waystone', placedAll, rng, {
      minTavern: 10,
      clearRadius: 1,
    });
    placeOneLandmarkInRegion(world, biomeId, 'purify_shrine', placedAll, rng, {
      minTavern: 10,
      clearRadius: 1,
    });
    placeOneLandmarkInRegion(world, biomeId, 'campfire', placedAll, rng, {
      minTavern: 8,
      clearRadius: 1,
    });
  }

  return world;
}

export function createWorld(seed = Date.now(), encounterSeed = seed ^ 0x9e3779b9, areaId = 1) {
  const rng = createSeededRng(seed);
  const width = GRID_SIZE;
  const height = GRID_SIZE;
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  // Terreno despejado: llanura abierta transitable con borde natural de roca/bosque
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (__, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        return rng() < 0.55 ? 'rock' : 'forest';
      }
      return 'meadow';
    })
  );

  // Arboledas / formaciones orgánicas dispersas (~18% de obstáculos totales para dejar explanadas amplias)
  const clusterCount = 26;
  for (let c = 0; c < clusterCount; c += 1) {
    const gx = 4 + Math.floor(rng() * (width - 8));
    const gy = 4 + Math.floor(rng() * (height - 8));
    if (Math.hypot(gx - cx, gy - cy) < 7) continue;
    const type = rng() < 0.62 ? 'forest' : 'rock';
    const radius = 1 + Math.floor(rng() * 2);
    for (let dy = -radius; dy <= radius; dy += 1) {
      for (let dx = -radius; dx <= radius; dx += 1) {
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx <= 2 || ny <= 2 || nx >= width - 3 || ny >= height - 3) continue;
        if (Math.hypot(nx - cx, ny - cy) < 6) continue;
        if (Math.hypot(dx, dy) <= radius + 0.2 && rng() < 0.62) {
          tiles[ny][nx] = type;
        }
      }
    }
  }

  for (let y = 2; y < height - 2; y += 1) {
    for (let x = 2; x < width - 2; x += 1) {
      if (Math.hypot(x - cx, y - cy) < 6) continue;
      if (tiles[y][x] === 'meadow' && rng() < 0.065) {
        tiles[y][x] = rng() < 0.65 ? 'forest' : 'rock';
      }
    }
  }

  const tavernPos = { x: cx, y: cy };
  const bossLairs = defaultBossLairs(width, height, rng);
  const ruinsPos = { x: bossLairs[0].x, y: bossLairs[0].y };

  // Caminos principales conectando la Taberna con los 4 biomas, las 3 guaridas de jefe y un anillo exterior
  const regionHubs = WORLD_BIOME_ORDER.map((id) => getRegionIdealCenter(id, width, height));
  for (const hub of regionHubs) {
    carvePath(tiles, tavernPos, hub, rng);
    carveClearing(tiles, hub, 3, width, height, rng);
  }
  carvePath(tiles, regionHubs[0], regionHubs[1], rng);
  carvePath(tiles, regionHubs[1], regionHubs[3], rng);
  carvePath(tiles, regionHubs[3], regionHubs[2], rng);
  carvePath(tiles, regionHubs[2], regionHubs[0], rng);

  for (const lair of bossLairs) {
    carvePath(tiles, tavernPos, lair, rng);
    carveClearing(tiles, lair, 3, width, height, rng);
  }

  // Gran explanada central alrededor de El Último Rescoldo
  carveClearing(tiles, tavernPos, 4, width, height, rng);

  tiles[tavernPos.y][tavernPos.x] = 'tavern';
  for (const lair of bossLairs) {
    tiles[lair.y][lair.x] = 'ruins';
  }

  const spawnPos = { x: tavernPos.x, y: Math.min(height - 2, tavernPos.y + 1) };
  if (tiles[spawnPos.y][spawnPos.x] !== 'road') {
    tiles[spawnPos.y][spawnPos.x] = 'road';
  }

  const world = {
    seed,
    areaId: Number(areaId) || 1,
    worldVersion: WORLD_LAYOUT_VERSION,
    isOpenWorld: true,
    width,
    height,
    tiles,
    fog: Array.from({ length: height }, () => Array.from({ length: width }, () => 0)),
    tavernPos,
    spawnPos,
    ruinsPos,
    bossLairs,
    playerPos: { ...spawnPos },
    usedCampfires: {},
    unlockedWaystones: {},
    unlockedRegions: {},
    usedShrines: {},
    revealedChests: false,
    enemies: {},
    chests: {},
    events: {},
  };

  ensureWorldLandmarks(world, seed);
  updateFog(world, tavernPos, 4.2);
  populateWorldEncounters(world, encounterSeed);
  return world;
}

export function movePlayer(world, targetX, targetY, visionRadius = BASE_VISION_RADIUS) {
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
  const watchtowerReached = tile === 'watchtower';
  const waystoneReached = tile === 'waystone';
  const shrineAvailable = tile === 'purify_shrine' && !world.usedShrines?.[k];
  const shrineUsed = tile === 'purify_shrine' && Boolean(world.usedShrines?.[k]);

  return {
    moved: true,
    tile,
    position: { ...world.playerPos },
    enteredTavern,
    encounterEnemyId,
    chestLoot,
    campfireAvailable,
    watchtowerReached,
    waystoneReached,
    shrineAvailable,
    shrineUsed,
    gateReached: false,
    eventId,
  };
}

export function maybeTriggerFogAmbush() {
  return null;
}

export function markCampfireUsed(world, x, y) {
  world.usedCampfires[key(x, y)] = true;
}

export function markShrineUsed(world, x, y) {
  if (!world.usedShrines) world.usedShrines = {};
  world.usedShrines[key(x, y)] = true;
}

export function revealFogRadius(world, center, radius = WATCHTOWER_REVEAL_RADIUS) {
  if (!world || !Array.isArray(world.fog)) return 0;
  let newlyRevealed = 0;
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      if (Math.hypot(x - center.x, y - center.y) <= radius) {
        if (world.fog[y][x] === 0) {
          world.fog[y][x] = 1;
          newlyRevealed += 1;
        }
      }
    }
  }
  return newlyRevealed;
}

export function activateWatchtower(world, x, y) {
  if (!world.unlockedRegions || typeof world.unlockedRegions !== 'object') {
    world.unlockedRegions = {};
  }
  const biome = getBiomeAt(x, y, world.width, world.height);
  const newlyUnlocked = !world.unlockedRegions[biome.id];
  world.unlockedRegions[biome.id] = true;

  let newlyRevealed = 0;
  for (let ty = 0; ty < world.height; ty += 1) {
    for (let tx = 0; tx < world.width; tx += 1) {
      if (getBiomeAt(tx, ty, world.width, world.height).id === biome.id) {
        if (world.fog[ty][tx] === 0) {
          world.fog[ty][tx] = 1;
          newlyRevealed += 1;
        }
      }
    }
  }
  newlyRevealed += revealFogRadius(world, { x, y }, 6);

  let regionUnopenedChests = 0;
  let unopenedChests = 0;
  for (const [k, chest] of Object.entries(world.chests || {})) {
    if (!chest || chest.opened) continue;
    unopenedChests += 1;
    const [cx, cy] = k.split(',').map(Number);
    if (getBiomeAt(cx, cy, world.width, world.height).id === biome.id) {
      regionUnopenedChests += 1;
    }
  }

  return {
    biomeId: biome.id,
    biomeName: biome.name,
    newlyUnlocked,
    newlyRevealed,
    regionUnopenedChests,
    unopenedChests,
    unlockedRegionCount: Object.keys(world.unlockedRegions).length,
    totalRegions: WORLD_BIOME_ORDER.length,
    exploredPct: getExploredPercent(world),
  };
}

export function getWaystoneList(world) {
  if (!world || !Array.isArray(world.tiles)) return [];
  const stones = findTilesOfType(world, 'waystone');
  stones.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
  const seenBiomes = {};
  return stones.map((pos) => {
    const k = key(pos.x, pos.y);
    const biome = getBiomeAt(pos.x, pos.y, world.width, world.height);
    seenBiomes[biome.id] = (seenBiomes[biome.id] || 0) + 1;
    const suffix = seenBiomes[biome.id] > 1 ? ` #${seenBiomes[biome.id]}` : '';
    return {
      key: k,
      x: pos.x,
      y: pos.y,
      biomeId: biome.id,
      label: `Senda · ${biome.name}${suffix}`,
      unlocked: Boolean(world.unlockedWaystones?.[k]),
    };
  });
}

export function getUnlockedWaystones(world) {
  return getWaystoneList(world).filter((w) => w.unlocked);
}

export function unlockWaystone(world, x, y) {
  if (!world.unlockedWaystones) world.unlockedWaystones = {};
  const k = key(x, y);
  const newlyUnlocked = !world.unlockedWaystones[k];
  world.unlockedWaystones[k] = true;
  const info = getWaystoneList(world).find((w) => w.key === k);
  return {
    newlyUnlocked,
    key: k,
    x,
    y,
    label: info ? info.label : 'Piedra de Senda',
  };
}

export function teleportPlayer(world, destPos, visionRadius = BASE_VISION_RADIUS) {
  if (!world || !destPos) return false;
  world.playerPos = { x: destPos.x, y: destPos.y };
  updateFog(world, world.playerPos, visionRadius);
  return true;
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

export function getNearestBossObjective(world, defeatedBosses = []) {
  const lairs = getEffectiveBossLairs(world);
  const pending = lairs.filter((l) => !defeatedBosses.includes(l.bossId));
  const pool = pending.length > 0 ? pending : lairs;
  if (pool.length === 0 || !world?.playerPos) return null;
  let best = pool[0];
  let bestDist = Infinity;
  for (const lair of pool) {
    const d = Math.hypot(lair.x - world.playerPos.x, lair.y - world.playerPos.y);
    if (d < bestDist) {
      bestDist = d;
      best = lair;
    }
  }
  const boss = ENEMIES[best.bossId];
  const biome = WORLD_BIOMES[best.biomeId] || getBiomeAt(best.x, best.y, world.width, world.height);
  return {
    bossId: best.bossId,
    bossName: boss?.name || 'Jefe',
    biomeName: biome.name,
    x: best.x,
    y: best.y,
    dist: Math.round(bestDist),
    allCleared: pending.length === 0,
  };
}

export function inspectMinimapTile(world, x, y) {
  if (!world || x < 0 || y < 0 || x >= world.width || y >= world.height) return null;
  const k = key(x, y);
  const fog = world.fog?.[y]?.[x] || 0;
  const chest = world.chests?.[k];
  const coords = `${x},${y}`;

  if (fog === 0) {
    if (world.revealedChests && chest && !chest.opened) {
      return {
        title: 'COFRE DETECTADO',
        subtitle: `Marcado por la Atalaya (${coords})`,
        coords,
      };
    }
    return null;
  }

  const biome = getBiomeAt(x, y, world.width, world.height);
  if (world.playerPos?.x === x && world.playerPos?.y === y) {
    return { title: 'TU POSICIÓN', subtitle: `${biome.shortName} · ${coords}`, coords };
  }

  if (fog === 2 && world.enemies?.[k]) {
    const enemy = ENEMIES[world.enemies[k]];
    return {
      title: enemy ? enemy.name.toUpperCase() : 'ENEMIGO',
      subtitle: `${enemy?.isBoss ? 'Jefe de bioma' : biome.shortName} (${coords})`,
      coords,
    };
  }

  if (chest && !chest.opened) {
    return { title: 'COFRE CERRADO', subtitle: `Botín de ${biome.name} (${coords})`, coords };
  }

  if (fog === 2 && world.events?.[k] && !world.events[k].resolved) {
    return { title: 'EVENTO DEL CAMINO', subtitle: `${biome.shortName} (${coords})`, coords };
  }

  const type = world.tiles[y][x];
  if (type === 'tavern') return { title: 'TABERNA', subtitle: `El Último Rescoldo · Seguro (${coords})`, coords };
  if (type === 'ruins') {
    const lair = getEffectiveBossLairs(world).find((l) => l.x === x && l.y === y);
    const bossName = lair ? ENEMIES[lair.bossId]?.name || biome.bossName : biome.bossName || 'Jefe de zona';
    return { title: 'RUINAS DEL JEFE', subtitle: `Guarida: ${bossName} (${coords})`, coords };
  }
  if (type === 'watchtower') {
    const unlocked = Boolean(world.unlockedRegions?.[biome.id]);
    return {
      title: `ATALAYA · ${biome.shortName}`,
      subtitle: `${unlocked ? 'Región revelada por completo' : 'Actívala para revelar toda esta región'} (${coords})`,
      coords,
    };
  }
  if (type === 'waystone') {
    const info = getWaystoneList(world).find((w) => w.key === k);
    return {
      title: (info?.label || 'PIEDRA DE SENDA').toUpperCase(),
      subtitle: `${info?.unlocked ? 'Activa · Viaje rápido gratis' : 'Apagada · Písala para activar'} (${coords})`,
      coords,
    };
  }
  if (type === 'purify_shrine') {
    const used = Boolean(world.usedShrines?.[k]);
    return {
      title: 'SANTUARIO DE BENDICIÓN',
      subtitle: `${used ? 'Ya activado en esta expedición' : 'Restaura +50% HP y +12 Oro'} (${coords})`,
      coords,
    };
  }
  if (type === 'campfire') {
    const used = Boolean(world.usedCampfires?.[k]);
    return {
      title: 'HOGUERA',
      subtitle: `${used ? 'Cenizas frías' : 'Cura 100% HP'} (${coords})`,
      coords,
    };
  }

  const terrainNames = {
    road: 'Sendero',
    meadow: 'Claro',
    forest: 'Bosque denso',
    rock: 'Risco intransitable',
  };
  return {
    title: terrainNames[type] || 'TERRENO',
    subtitle: `${biome.shortName} (${coords})`,
    coords,
  };
}

export function serializeWorldMap(world) {
  if (!world || !Array.isArray(world.tiles) || !Array.isArray(world.fog)) return null;
  const unlockedWaystones = {};
  for (const [k, v] of Object.entries(world.unlockedWaystones || {})) {
    if (v === true && /^\d+,\d+$/.test(k)) {
      unlockedWaystones[k] = true;
    }
  }
  const unlockedRegions = {};
  for (const [rid, v] of Object.entries(world.unlockedRegions || {})) {
    if (v === true && WORLD_BIOME_ORDER.includes(rid)) {
      unlockedRegions[rid] = true;
    }
  }
  return {
    seed: world.seed,
    areaId: Number(world.areaId) || 1,
    worldVersion: Number(world.worldVersion) || WORLD_LAYOUT_VERSION,
    isOpenWorld: true,
    width: world.width,
    height: world.height,
    tiles: world.tiles.map((row) => [...row]),
    fog: world.fog.map((row) => row.map((c) => (c > 0 ? 1 : 0))),
    tavernPos: { ...world.tavernPos },
    spawnPos: { ...world.spawnPos },
    ruinsPos: { ...world.ruinsPos },
    bossLairs: Array.isArray(world.bossLairs) ? world.bossLairs.map((b) => ({ ...b })) : [],
    unlockedWaystones,
    unlockedRegions,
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

  const unlockedWaystones = {};
  if (saved.unlockedWaystones && typeof saved.unlockedWaystones === 'object') {
    for (const [k, v] of Object.entries(saved.unlockedWaystones)) {
      if (v === true && /^\d+,\d+$/.test(k)) {
        unlockedWaystones[k] = true;
      }
    }
  }
  const unlockedRegions = {};
  if (saved.unlockedRegions && typeof saved.unlockedRegions === 'object') {
    for (const [rid, v] of Object.entries(saved.unlockedRegions)) {
      if (v === true && WORLD_BIOME_ORDER.includes(rid)) {
        unlockedRegions[rid] = true;
      }
    }
  }

  const world = {
    seed: saved.seed || 1,
    areaId: Number(saved.areaId) || 1,
    worldVersion: Number(saved.worldVersion) || 1,
    isOpenWorld: true,
    width: GRID_SIZE,
    height: GRID_SIZE,
    tiles: saved.tiles.map((row) => [...row]),
    fog: saved.fog.map((row) => row.map((c) => (c > 0 ? 1 : 0))),
    tavernPos: { ...saved.tavernPos },
    spawnPos: { ...saved.spawnPos },
    ruinsPos: { ...saved.ruinsPos },
    bossLairs: Array.isArray(saved.bossLairs) && saved.bossLairs.length > 0 ? saved.bossLairs.map((b) => ({ ...b })) : null,
    playerPos: { ...saved.spawnPos },
    usedCampfires: {},
    unlockedWaystones,
    unlockedRegions,
    usedShrines: {},
    revealedChests: false,
    enemies: {},
    chests: {},
    events: {},
  };

  ensureWorldLandmarks(world, world.seed);
  if (!world.bossLairs) {
    world.bossLairs = getEffectiveBossLairs(world);
  }
  return world;
}
