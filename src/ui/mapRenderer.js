import { getAreaConfig, getBiomeAt } from '../data/areas.js';
import { ENEMIES } from '../data/enemies.js';
import { isAdjacent, isWalkable } from '../engine/world.js';
import { getSpriteCanvas } from './sprites.js';

const TILE_SIZE = 44;

function hash2d(x, y) {
  return ((x * 73856093) ^ (y * 19349663)) >>> 0;
}

function drawMossGround(ctx, x, y, px, py, pal, biomeId = 'ash_valley') {
  const h = hash2d(x, y);
  ctx.fillStyle = pal.groundBg;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

  // Dithering base del suelo PC-98
  ctx.fillStyle = pal.mossDots;
  for (let i = 0; i < 6; i += 1) {
    const dx = ((h >> (i * 3)) % 10) * 4 + 2;
    const dy = ((h >> (i * 5)) % 10) * 4 + 2;
    ctx.fillRect(px + dx, py + dy, 4, 2);
  }

  if (biomeId === 'shadow_mire') {
    if (h % 5 === 0) {
      ctx.fillStyle = '#153a39';
      ctx.fillRect(px + 10, py + 14, 18, 12);
      ctx.fillStyle = '#2c6862';
      ctx.fillRect(px + 13, py + 17, 10, 4);
    }
    const reedX = px + 8 + (h % 20);
    const reedY = py + 8 + ((h >> 4) % 18);
    ctx.fillStyle = pal.tuftMain;
    ctx.fillRect(reedX, reedY + 2, 2, 7);
    ctx.fillRect(reedX + 5, reedY, 2, 9);
    ctx.fillStyle = pal.tuftDry;
    ctx.fillRect(reedX + 5, reedY, 2, 2);
  } else if (biomeId === 'iron_barrens') {
    if (h % 4 === 0) {
      ctx.fillStyle = '#252b36';
      ctx.fillRect(px + 6, py + 8, 28, 2);
      ctx.fillRect(px + 6, py + 8, 2, 24);
      ctx.fillStyle = '#734b38';
      ctx.fillRect(px + 28, py + 10, 4, 3);
    }
    ctx.fillStyle = pal.tuftMain;
    ctx.fillRect(px + 10 + (h % 16), py + 24 + ((h >> 5) % 8), 5, 2);
    ctx.fillStyle = pal.tuftDry;
    ctx.fillRect(px + 22 + ((h >> 8) % 10), py + 14 + ((h >> 11) % 12), 4, 2);
  } else if (biomeId === 'abyss_citadel') {
    if (h % 6 === 0) {
      ctx.fillStyle = '#4a1826';
      ctx.fillRect(px + 10, py + 18, 18, 2);
      ctx.fillRect(px + 18, py + 12, 2, 14);
      ctx.fillStyle = '#a63345';
      ctx.fillRect(px + 15, py + 18, 6, 2);
    }
    ctx.fillStyle = pal.tuftMain;
    ctx.fillRect(px + 8 + (h % 18), py + 10 + ((h >> 4) % 16), 3, 3);
    ctx.fillStyle = '#993748';
    ctx.fillRect(px + 26 + ((h >> 8) % 10), py + 28 + ((h >> 12) % 8), 2, 2);
  } else {
    const tuftX = px + 6 + (h % 14);
    const tuftY = py + 8 + ((h >> 4) % 14);
    ctx.fillStyle = pal.tuftMain;
    ctx.fillRect(tuftX, tuftY + 2, 2, 6);
    ctx.fillRect(tuftX + 4, tuftY, 2, 8);
    ctx.fillRect(tuftX + 8, tuftY + 3, 2, 5);

    const dryX = px + 24 + ((h >> 8) % 10);
    const dryY = py + 24 + ((h >> 12) % 10);
    ctx.fillStyle = pal.tuftDry;
    ctx.fillRect(dryX, dryY + 2, 2, 5);
    ctx.fillRect(dryX + 4, dryY, 2, 7);
  }
}

function isRoadNeighbor(world, x, y) {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return false;
  const t = world.tiles[y][x];
  return (
    t === 'road' ||
    t === 'tavern' ||
    t === 'campfire' ||
    t === 'ruins' ||
    t === 'watchtower' ||
    t === 'waystone' ||
    t === 'purify_shrine' ||
    t === 'area_gate'
  );
}

function drawRoadTile(ctx, world, x, y, px, py, pal) {
  ctx.fillStyle = pal.groundBg;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

  const n = isRoadNeighbor(world, x, y - 1);
  const s = isRoadNeighbor(world, x, y + 1);
  const w = isRoadNeighbor(world, x - 1, y);
  const e = isRoadNeighbor(world, x + 1, y);

  const m = 8;
  ctx.fillStyle = pal.roadOuter;
  ctx.fillRect(px + m, py + m, TILE_SIZE - m * 2, TILE_SIZE - m * 2);
  if (n) ctx.fillRect(px + m, py, TILE_SIZE - m * 2, m);
  if (s) ctx.fillRect(px + m, py + TILE_SIZE - m, TILE_SIZE - m * 2, m);
  if (w) ctx.fillRect(px, py + m, m, TILE_SIZE - m * 2);
  if (e) ctx.fillRect(px + TILE_SIZE - m, py + m, m, TILE_SIZE - m * 2);

  ctx.fillStyle = pal.roadInner;
  ctx.fillRect(px + m + 3, py + m + 3, TILE_SIZE - (m + 3) * 2, TILE_SIZE - (m + 3) * 2);
  if (n) ctx.fillRect(px + m + 3, py, TILE_SIZE - (m + 3) * 2, m + 3);
  if (s) ctx.fillRect(px + m + 3, py + TILE_SIZE - m - 3, TILE_SIZE - (m + 3) * 2, m + 3);
  if (w) ctx.fillRect(px, py + m + 3, m + 3, TILE_SIZE - (m + 3) * 2);
  if (e) ctx.fillRect(px + TILE_SIZE - m - 3, py + m + 3, m + 3, TILE_SIZE - (m + 3) * 2);

  const h = hash2d(x, y);
  ctx.fillStyle = pal.roadStone;
  ctx.fillRect(px + 13 + (h % 6), py + 13, 6, 4);
  ctx.fillRect(px + 22, py + 24 + ((h >> 3) % 5), 7, 4);
  ctx.fillStyle = pal.roadCrack;
  ctx.fillRect(px + 15, py + 23, 5, 2);
  ctx.fillRect(px + 25, py + 15, 4, 2);
}

function drawTerrainTile(ctx, type, x, y, px, py, world, tick, area, options = {}) {
  const pal = area.palette;
  const biomeId = area.id || 'ash_valley';
  if (type === 'road') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
  } else if (type === 'meadow') {
    drawMossGround(ctx, x, y, px, py, pal, biomeId);
  } else if (type === 'forest') {
    drawMossGround(ctx, x, y, px, py, pal, biomeId);
    ctx.fillStyle = 'rgba(7, 4, 6, 0.55)';
    ctx.fillRect(px + 8, py + 32, 28, 7);
    const variant = hash2d(x, y) % 5;
    let spriteKey = variant === 0 ? 'tree_dead' : variant % 2 === 0 ? 'tree_b' : 'tree_a';
    if (biomeId === 'shadow_mire') {
      spriteKey = variant === 0 ? 'tree_dead' : 'tree_mire';
    } else if (biomeId === 'iron_barrens') {
      spriteKey = variant === 0 ? 'tree_dead' : 'pillar_iron';
    } else if (biomeId === 'abyss_citadel') {
      spriteKey = 'pillar_abyss';
    }
    ctx.drawImage(getSpriteCanvas(spriteKey), px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  } else if (type === 'rock') {
    drawMossGround(ctx, x, y, px, py, pal, biomeId);
    let rockKey = 'rock_crag';
    if (biomeId === 'shadow_mire') rockKey = 'rock_mire';
    else if (biomeId === 'iron_barrens') rockKey = 'rock_iron';
    else if (biomeId === 'abyss_citadel') rockKey = 'rock_abyss';
    ctx.drawImage(getSpriteCanvas(rockKey), px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
  } else if (type === 'tavern') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
    if (tick % 2 === 0) {
      ctx.fillStyle = 'rgba(235, 165, 68, 0.2)';
      ctx.fillRect(px + 8, py + 14, 28, 24);
    }
    ctx.drawImage(getSpriteCanvas('tavern_tile'), px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  } else if (type === 'campfire') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
    const used = Boolean(world.usedCampfires?.[`${x},${y}`]);
    if (!used && tick % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 175, 72, 0.25)';
      ctx.fillRect(px + 11, py + 9, 22, 22);
    }
    ctx.drawImage(
      getSpriteCanvas(used ? 'campfire_ash' : 'campfire'),
      px + 5,
      py + 5,
      TILE_SIZE - 10,
      TILE_SIZE - 10
    );
  } else if (type === 'ruins') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
    ctx.fillStyle = '#332b31';
    ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.fillStyle = '#6c6873';
    ctx.fillRect(px + 6, py + 6, TILE_SIZE - 12, 8);
    ctx.fillRect(px + 6, py + 6, 8, TILE_SIZE - 12);
    ctx.fillRect(px + TILE_SIZE - 14, py + 6, 8, TILE_SIZE - 12);
    ctx.fillStyle = '#8b5e28';
    ctx.fillRect(px + 16, py + 14, 12, 18);
    ctx.fillStyle = '#b93c3c';
    ctx.fillRect(px + 9, py + 31, 4, 7);
    ctx.fillRect(px + 20, py + 31, 4, 7);
    ctx.fillRect(px + 31, py + 31, 4, 7);
  } else if (type === 'watchtower') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
    if (tick % 2 === 0) {
      ctx.fillStyle = 'rgba(242, 208, 107, 0.22)';
      ctx.fillRect(px + 10, py + 4, 24, 14);
    }
    ctx.drawImage(getSpriteCanvas('watchtower'), px + 3, py + 2, TILE_SIZE - 6, TILE_SIZE - 4);
  } else if (type === 'waystone') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
    const unlocked = Boolean(world.unlockedWaystones?.[`${x},${y}`]);
    if (unlocked && tick % 2 === 0) {
      ctx.fillStyle = 'rgba(87, 181, 191, 0.24)';
      ctx.fillRect(px + 9, py + 6, 26, 30);
    }
    ctx.drawImage(
      getSpriteCanvas(unlocked ? 'waystone_on' : 'waystone_off'),
      px + 4,
      py + 3,
      TILE_SIZE - 8,
      TILE_SIZE - 6
    );
  } else if (type === 'purify_shrine') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
    const used = Boolean(world.usedShrines?.[`${x},${y}`]);
    if (!used && tick % 2 === 0) {
      ctx.fillStyle = 'rgba(216, 244, 255, 0.2)';
      ctx.fillRect(px + 10, py + 6, 24, 28);
    }
    ctx.drawImage(
      getSpriteCanvas(used ? 'shrine_used' : 'shrine_active'),
      px + 4,
      py + 3,
      TILE_SIZE - 8,
      TILE_SIZE - 6
    );
  } else if (type === 'area_gate') {
    drawRoadTile(ctx, world, x, y, px, py, pal);
    const nextUnlocked =
      area.nextAreaId && Array.isArray(options.unlockedAreas)
        ? options.unlockedAreas.includes(area.nextAreaId)
        : false;
    if (nextUnlocked && tick % 2 === 0) {
      ctx.fillStyle = 'rgba(87, 217, 230, 0.24)';
      ctx.fillRect(px + 8, py + 4, 28, 34);
    }
    ctx.drawImage(
      getSpriteCanvas(nextUnlocked ? 'gate_open' : 'gate_locked'),
      px + 3,
      py + 2,
      TILE_SIZE - 6,
      TILE_SIZE - 4
    );
  }

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
}

export function renderWorldCanvas(
  canvas,
  world,
  _corruptionTierId = 'lucid',
  hoverTile = null,
  tick = 0,
  options = {}
) {
  const fallbackArea = getAreaConfig(world.areaId || 1);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#0c0608';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const viewCols = Math.ceil(canvas.width / TILE_SIZE);
  const viewRows = Math.ceil(canvas.height / TILE_SIZE);
  const camX = Math.round(world.playerPos.x * TILE_SIZE - canvas.width / 2 + TILE_SIZE / 2);
  const camY = Math.round(world.playerPos.y * TILE_SIZE - canvas.height / 2 + TILE_SIZE / 2);

  const startCol = Math.max(0, Math.floor(camX / TILE_SIZE));
  const endCol = Math.min(world.width - 1, startCol + viewCols + 1);
  const startRow = Math.max(0, Math.floor(camY / TILE_SIZE));
  const endRow = Math.min(world.height - 1, startRow + viewRows + 1);

  for (let y = startRow; y <= endRow; y += 1) {
    for (let x = startCol; x <= endCol; x += 1) {
      const fogState = world.fog[y][x];
      if (fogState === 0) continue;

      const px = x * TILE_SIZE - camX;
      const py = y * TILE_SIZE - camY;
      const tileBiome = getBiomeAt(x, y, world.width, world.height) || fallbackArea;
      drawTerrainTile(ctx, world.tiles[y][x], x, y, px, py, world, tick, tileBiome, options);

      const k = `${x},${y}`;
      const chest = world.chests?.[k];
      if (chest && fogState >= 1) {
        ctx.drawImage(
          getSpriteCanvas(chest.opened ? 'chest_open' : 'chest_closed'),
          px + 7,
          py + 8,
          TILE_SIZE - 14,
          TILE_SIZE - 14
        );
      }

      const ev = world.events?.[k];
      if (ev && !ev.resolved && fogState === 2) {
        ctx.drawImage(getSpriteCanvas('event_sigil'), px + 8, py + 8, TILE_SIZE - 16, TILE_SIZE - 16);
      }

      const enemyId = world.enemies[k];
      if (enemyId && fogState === 2) {
        const spriteKey = ENEMIES[enemyId]?.sprite || 'enemy_snake';
        ctx.drawImage(getSpriteCanvas(spriteKey), px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
      }

      if (fogState === 1) {
        ctx.fillStyle = 'rgba(10, 5, 8, 0.56)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  if (hoverTile && isAdjacent(world.playerPos, hoverTile) && isWalkable(world, hoverTile.x, hoverTile.y)) {
    const hx = hoverTile.x * TILE_SIZE - camX;
    const hy = hoverTile.y * TILE_SIZE - camY;
    ctx.strokeStyle = '#e7c468';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx + 2, hy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }

  const playerPx = world.playerPos.x * TILE_SIZE - camX;
  const playerPy = world.playerPos.y * TILE_SIZE - camY;
  ctx.strokeStyle = '#d9a74a';
  ctx.lineWidth = 2;
  ctx.strokeRect(playerPx + 1, playerPy + 1, TILE_SIZE - 2, TILE_SIZE - 2);
  ctx.drawImage(getSpriteCanvas('hero'), playerPx + 5, playerPy + 5, TILE_SIZE - 10, TILE_SIZE - 10);

  return { camX, camY, tileSize: TILE_SIZE };
}

export function screenToTile(canvas, clientX, clientY, world) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const cx = (clientX - rect.left) * scaleX;
  const cy = (clientY - rect.top) * scaleY;

  const camX = Math.round(world.playerPos.x * TILE_SIZE - canvas.width / 2 + TILE_SIZE / 2);
  const camY = Math.round(world.playerPos.y * TILE_SIZE - canvas.height / 2 + TILE_SIZE / 2);

  return {
    x: Math.floor((cx + camX) / TILE_SIZE),
    y: Math.floor((cy + camY) / TILE_SIZE),
  };
}

export function screenToMinimapTile(canvas, clientX, clientY, world) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return { x: -1, y: -1 };
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const cx = (clientX - rect.left) * scaleX;
  const cy = (clientY - rect.top) * scaleY;
  const cell = Math.floor(canvas.width / world.width);
  return {
    x: Math.floor(cx / cell),
    y: Math.floor(cy / cell),
  };
}

export function renderMinimap(canvas, world) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const cell = Math.max(1, Math.floor(canvas.width / world.width));

  ctx.fillStyle = '#0d0609';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const fog = world.fog[y][x];
      if (fog === 0) continue;

      const biome = getBiomeAt(x, y, world.width, world.height);
      const pal = biome.palette;
      const type = world.tiles[y][x];
      const k = `${x},${y}`;
      let color = '#241d20';
      if (type === 'road') color = pal.miniRoad;
      else if (type === 'meadow') color = pal.miniMeadow;
      else if (type === 'forest') color = pal.miniForest;
      else if (type === 'rock') color = pal.miniRock;
      else if (type === 'tavern') color = '#f2b84b';
      else if (type === 'campfire') color = world.usedCampfires?.[k] ? '#665b58' : '#e07a34';
      else if (type === 'ruins') color = '#b93c3c';
      else if (type === 'watchtower') color = world.unlockedRegions?.[biome.id] ? '#8fd47e' : '#ffe082';
      else if (type === 'waystone') color = world.unlockedWaystones?.[k] ? '#57d9e6' : '#7a8c99';
      else if (type === 'purify_shrine') color = world.usedShrines?.[k] ? '#666670' : '#d8f4ff';

      ctx.fillStyle = color;
      ctx.fillRect(x * cell, y * cell, cell, cell);

      if (fog === 1) {
        ctx.fillStyle = 'rgba(13, 6, 9, 0.35)';
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }

      if (world.chests?.[k] && !world.chests[k].opened) {
        ctx.fillStyle = '#f2d06b';
        ctx.fillRect(x * cell, y * cell, Math.max(2, cell), Math.max(2, cell));
      }
      if (fog === 2 && world.events?.[k] && !world.events[k].resolved) {
        ctx.fillStyle = '#b87bbd';
        ctx.fillRect(x * cell, y * cell, Math.max(2, cell), Math.max(2, cell));
      }
      if (fog === 2 && world.enemies[k]) {
        ctx.fillStyle = '#e25a5a';
        ctx.fillRect(x * cell, y * cell, Math.max(2, cell), Math.max(2, cell));
      }
    }
  }

  if (world.revealedChests) {
    for (const [k, chest] of Object.entries(world.chests || {})) {
      if (!chest || chest.opened) continue;
      const [cx, cy] = k.split(',').map(Number);
      if (world.fog[cy]?.[cx] === 0) {
        ctx.fillStyle = '#ffe082';
        ctx.fillRect(cx * cell, cy * cell, Math.max(2, cell), Math.max(2, cell));
      }
    }
  }

  const midX = Math.floor(world.width / 2) * cell;
  const midY = Math.floor(world.height / 2) * cell;
  ctx.fillStyle = 'rgba(222, 194, 166, 0.08)';
  ctx.fillRect(midX, 0, 1, canvas.height);
  ctx.fillRect(0, midY, canvas.width, 1);

  ctx.fillStyle = '#fff4d6';
  ctx.fillRect(world.playerPos.x * cell, world.playerPos.y * cell, Math.max(2, cell), Math.max(2, cell));
}
