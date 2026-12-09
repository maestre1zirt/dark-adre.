import { getAreaConfig } from '../data/areas.js';
import { ENEMIES } from '../data/enemies.js';
import { LOOT_TABLES } from '../data/items.js';

export const GRID_SIZE = 24;
export const WAYSTONE_TRAVEL_COST = 3;
export const PURIFY_SHRINE_GOLD_COST = 15;
export const PURIFY_SHRINE_STEPS = 15;
export const WATCHTOWER_REVEAL_RADIUS = 6.5;

const WALKABLE_TYPES = new Set([
  'road',
  'meadow',
  'campfire',
  'ruins',
  'tavern',
  'watchtower',
  'waystone',
  'purify_shrine',
  'area_gate',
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
  world.usedShrines = {};
  world.revealedChests = false;
  if (!world.unlockedWaystones || typeof world.unlockedWaystones !== 'object') {
    world.unlockedWaystones = {};
  }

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

  const area = getAreaConfig(world.areaId || 1);
  const [minChestGold, maxChestGold] = area.chestGoldRange || [9, 18];

  // Enemigo cercano garantizado (3-6 pasos de la Taberna) para acción rápida
  const nearIdx = candidates.findIndex((c) => c.distFromTavern >= 3 && c.distFromTavern <= 6 && c.type === 'road');
  if (nearIdx !== -1) {
    const first = candidates.splice(nearIdx, 1)[0];
    enemies[key(first.x, first.y)] = area.enemyPool[0] || 'snake';
  }

  const enemyPool = area.enemyPool;
  let enemyCount = 0;
  while (enemyCount < 9 && candidates.length > 0) {
    const spot = candidates.pop();
    enemies[key(spot.x, spot.y)] = enemyPool[enemyCount % enemyPool.length];
    enemyCount += 1;
  }

  // Jefe fijo en las Ruinas del área
  enemies[key(world.ruinsPos.x, world.ruinsPos.y)] = area.bossId;

  // Cofres aleatorios según área
  const chestPool = LOOT_TABLES[area.chestLootTable] || LOOT_TABLES.chest;
  let chestCount = 0;
  while (chestCount < 4 && candidates.length > 0) {
    const spot = candidates.pop();
    chests[key(spot.x, spot.y)] = {
      opened: false,
      gold: minChestGold + Math.floor(rng() * (maxChestGold - minChestGold + 1)),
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

function pickAndPlaceLandmarks(world, pool, placedAll, type, targetCount, minTavern, minSpacing) {
  const existing = findTilesOfType(world, type);
  let count = existing.length;
  const samePlaced = [...existing];

  const tryPass = (reqTavern, reqSpacing) => {
    for (let i = pool.length - 1; i >= 0 && count < targetCount; i -= 1) {
      const spot = pool[i];
      if (world.tiles[spot.y][spot.x] !== 'road') continue;
      const dTav = Math.abs(spot.x - world.tavernPos.x) + Math.abs(spot.y - world.tavernPos.y);
      const dRuins = Math.abs(spot.x - world.ruinsPos.x) + Math.abs(spot.y - world.ruinsPos.y);
      if (dTav < reqTavern || dRuins < 2) continue;

      const farFromSame = samePlaced.every(
        (p) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) >= reqSpacing
      );
      const farFromOthers = placedAll.every(
        (p) => Math.abs(p.x - spot.x) + Math.abs(p.y - spot.y) >= 2
      );
      if (!farFromSame || !farFromOthers) continue;

      world.tiles[spot.y][spot.x] = type;
      samePlaced.push(spot);
      placedAll.push(spot);
      pool.splice(i, 1);
      count += 1;
    }
  };

  tryPass(minTavern, minSpacing);
  if (count < targetCount) tryPass(Math.min(4, minTavern), Math.min(3, minSpacing));
  if (count < targetCount) tryPass(2, 1);
}

export function ensureWorldLandmarks(world, seed = world.seed || 1) {
  if (!world || !Array.isArray(world.tiles)) return world;
  if (!world.unlockedWaystones || typeof world.unlockedWaystones !== 'object') {
    world.unlockedWaystones = {};
  }
  if (!world.usedShrines || typeof world.usedShrines !== 'object') {
    world.usedShrines = {};
  }
  if (typeof world.revealedChests !== 'boolean') {
    world.revealedChests = false;
  }

  const forbidden = new Set([
    key(world.tavernPos.x, world.tavernPos.y),
    key(world.spawnPos.x, world.spawnPos.y),
    key(world.ruinsPos.x, world.ruinsPos.y),
  ]);

  const placedAll = [
    ...findTilesOfType(world, 'waystone'),
    ...findTilesOfType(world, 'purify_shrine'),
    ...findTilesOfType(world, 'watchtower'),
    ...findTilesOfType(world, 'campfire'),
    ...findTilesOfType(world, 'area_gate'),
  ];

  const pool = [];
  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const k = key(x, y);
      if (forbidden.has(k)) continue;
      if (world.tiles[y][x] === 'road') {
        pool.push({ x, y });
      }
    }
  }

  const rng = createSeededRng((seed ^ 0x51f15e) >>> 0);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  pickAndPlaceLandmarks(world, pool, placedAll, 'waystone', 2, 8, 7);
  pickAndPlaceLandmarks(world, pool, placedAll, 'purify_shrine', 2, 6, 5);
  pickAndPlaceLandmarks(world, pool, placedAll, 'watchtower', 2, 4, 5);

  const area = getAreaConfig(world.areaId || 1);
  if (area.nextAreaId && findTilesOfType(world, 'area_gate').length === 0) {
    const gateIdx =
      pool.findIndex((s) => {
        const dRuins = Math.abs(s.x - world.ruinsPos.x) + Math.abs(s.y - world.ruinsPos.y);
        const dTav = Math.abs(s.x - world.tavernPos.x) + Math.abs(s.y - world.tavernPos.y);
        return dRuins >= 2 && dRuins <= 5 && dTav >= 5;
      }) ?? -1;
    const pickedIdx = gateIdx !== -1 ? gateIdx : pool.length - 1;
    if (pickedIdx >= 0 && pool[pickedIdx]) {
      const spot = pool.splice(pickedIdx, 1)[0];
      world.tiles[spot.y][spot.x] = 'area_gate';
      placedAll.push(spot);
    }
  }

  return world;
}

export function createWorld(seed = Date.now(), encounterSeed = seed ^ 0x9e3779b9, areaId = 1) {
  const area = getAreaConfig(areaId);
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
    areaId: area.id,
    width,
    height,
    tiles,
    fog: Array.from({ length: height }, () => Array.from({ length: width }, () => 0)),
    tavernPos,
    spawnPos,
    ruinsPos,
    playerPos: { ...spawnPos },
    usedCampfires: {},
    unlockedWaystones: {},
    usedShrines: {},
    revealedChests: false,
    enemies: {},
    chests: {},
    events: {},
  };

  ensureWorldLandmarks(world, seed);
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
  const watchtowerReached = tile === 'watchtower';
  const waystoneReached = tile === 'waystone';
  const shrineAvailable = tile === 'purify_shrine' && !world.usedShrines?.[k];
  const shrineUsed = tile === 'purify_shrine' && Boolean(world.usedShrines?.[k]);
  const gateReached = tile === 'area_gate';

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
    gateReached,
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

  const area = getAreaConfig(world.areaId || 1);
  const ambushPool = area.ambushPool || ['ash_wolf', 'bandit'];
  const enemyId = ambushPool[Math.floor(rng() * ambushPool.length)];
  world.enemies[k] = enemyId;
  return enemyId;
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
  const newlyRevealed = revealFogRadius(world, { x, y }, WATCHTOWER_REVEAL_RADIUS);
  world.revealedChests = true;
  const unopenedChests = Object.values(world.chests || {}).filter((c) => c && !c.opened).length;
  return {
    newlyRevealed,
    unopenedChests,
    exploredPct: getExploredPercent(world),
  };
}

export function getWaystoneList(world) {
  if (!world || !Array.isArray(world.tiles)) return [];
  const stones = findTilesOfType(world, 'waystone');
  stones.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
  return stones.map((pos, idx) => {
    const k = key(pos.x, pos.y);
    return {
      key: k,
      x: pos.x,
      y: pos.y,
      label: stones.length === 2 ? (idx === 0 ? 'Piedra Norte' : 'Piedra Sur') : `Piedra ${idx + 1}`,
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

export function teleportPlayer(world, destPos, visionRadius = 2.8) {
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

export function inspectMinimapTile(world, x, y, meta = null) {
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

  const area = getAreaConfig(world.areaId || 1);
  if (world.playerPos?.x === x && world.playerPos?.y === y) {
    return { title: 'TU POSICIÓN', subtitle: `${area.shortName} · ${coords}`, coords };
  }

  if (fog === 2 && world.enemies?.[k]) {
    const enemy = ENEMIES[world.enemies[k]];
    return {
      title: enemy ? enemy.name.toUpperCase() : 'ENEMIGO',
      subtitle: `${enemy?.isBoss ? 'Jefe de zona' : 'Enemigo visible'} (${coords})`,
      coords,
    };
  }

  if (chest && !chest.opened) {
    return { title: 'COFRE CERRADO', subtitle: `Botín de zona (${coords})`, coords };
  }

  if (fog === 2 && world.events?.[k] && !world.events[k].resolved) {
    return { title: 'EVENTO DEL CAMINO', subtitle: `Encuentro aleatorio (${coords})`, coords };
  }

  const type = world.tiles[y][x];
  if (type === 'tavern') return { title: 'TABERNA', subtitle: `El Último Rescoldo · Seguro (${coords})`, coords };
  if (type === 'ruins') return { title: 'RUINAS DEL JEFE', subtitle: `Custodia: ${area.bossName} (${coords})`, coords };
  if (type === 'area_gate') {
    const nextArea = area.nextAreaId ? getAreaConfig(area.nextAreaId) : null;
    const isOpen = area.nextAreaId ? Boolean(meta?.unlockedAreas?.includes(area.nextAreaId)) : false;
    return {
      title: isOpen ? 'PORTÓN ABIERTO' : 'PORTÓN SELLADO',
      subtitle: nextArea
        ? `${isOpen ? 'Paso hacia' : `Requiere ${area.dropKeyName} →`} ${nextArea.shortName} (${coords})`
        : coords,
      coords,
    };
  }
  if (type === 'watchtower') return { title: 'ATALAYA', subtitle: `Revela mapa y cofres (${coords})`, coords };
  if (type === 'waystone') {
    const info = getWaystoneList(world).find((w) => w.key === k);
    return {
      title: (info?.label || 'PIEDRA DE SENDA').toUpperCase(),
      subtitle: `${info?.unlocked ? 'Activa · Viaje rápido (3 pasos)' : 'Apagada · Písala para activar'} (${coords})`,
      coords,
    };
  }
  if (type === 'purify_shrine') {
    const used = Boolean(world.usedShrines?.[k]);
    return {
      title: 'OBELISCO PURIFICADOR',
      subtitle: `${used ? 'Ya usado en esta salida' : '15 Oro → +15 pasos'} (${coords})`,
      coords,
    };
  }
  if (type === 'campfire') {
    const used = Boolean(world.usedCampfires?.[k]);
    return {
      title: 'HOGUERA',
      subtitle: `${used ? 'Cenizas frías' : 'Cura HP y purifica pasos'} (${coords})`,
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
    subtitle: `${area.shortName} (${coords})`,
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
  return {
    seed: world.seed,
    areaId: Number(world.areaId) || 1,
    width: world.width,
    height: world.height,
    tiles: world.tiles.map((row) => [...row]),
    fog: world.fog.map((row) => row.map((c) => (c > 0 ? 1 : 0))),
    tavernPos: { ...world.tavernPos },
    spawnPos: { ...world.spawnPos },
    ruinsPos: { ...world.ruinsPos },
    unlockedWaystones,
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

  const world = {
    seed: saved.seed || 1,
    areaId: Number(saved.areaId) || 1,
    width: GRID_SIZE,
    height: GRID_SIZE,
    tiles: saved.tiles.map((row) => [...row]),
    fog: saved.fog.map((row) => row.map((c) => (c > 0 ? 1 : 0))),
    tavernPos: { ...saved.tavernPos },
    spawnPos: { ...saved.spawnPos },
    ruinsPos: { ...saved.ruinsPos },
    playerPos: { ...saved.spawnPos },
    usedCampfires: {},
    unlockedWaystones,
    usedShrines: {},
    revealedChests: false,
    enemies: {},
    chests: {},
    events: {},
  };

  ensureWorldLandmarks(world, world.seed);
  return world;
}
