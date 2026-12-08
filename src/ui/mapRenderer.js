import { ENEMIES } from '../data/enemies.js';
import { isAdjacent, isWalkable } from '../engine/world.js';
import { getSpriteCanvas } from './sprites.js';

const TILE_SIZE = 44;

function drawTerrainTile(ctx, type, x, y, px, py, world, tick) {
  // Base background
  if (type === 'road') {
    ctx.fillStyle = '#5c3f2e';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#4a3123';
    if ((x + y) % 2 === 0) {
      ctx.fillRect(px + 10, py + 12, 8, 3);
      ctx.fillRect(px + 24, py + 28, 10, 3);
    } else {
      ctx.fillRect(px + 14, py + 22, 12, 3);
    }
  } else if (type === 'meadow') {
    ctx.fillStyle = '#1b1d18';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#2d5830';
    ctx.fillRect(px + 10, py + 14, 3, 7);
    ctx.fillRect(px + 15, py + 12, 3, 9);
    ctx.fillRect(px + 28, py + 26, 3, 7);
    ctx.fillRect(px + 33, py + 24, 3, 9);
  } else if (type === 'forest') {
    ctx.fillStyle = '#141715';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    // Layered pixel pine tree
    ctx.fillStyle = '#5a3a26';
    ctx.fillRect(px + 19, py + 31, 6, 8);
    ctx.fillStyle = '#1f5b2c';
    ctx.fillRect(px + 14, py + 10, 16, 6);
    ctx.fillRect(px + 10, py + 17, 24, 7);
    ctx.fillRect(px + 7, py + 24, 30, 8);
    ctx.fillStyle = '#33833f';
    ctx.fillRect(px + 17, py + 7, 10, 5);
    ctx.fillRect(px + 13, py + 16, 18, 4);
    ctx.fillRect(px + 10, py + 23, 24, 4);
  } else if (type === 'rock') {
    ctx.fillStyle = '#181417';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = '#5c5b62';
    ctx.fillRect(px + 9, py + 16, 26, 18);
    ctx.fillRect(px + 13, py + 11, 18, 6);
    ctx.fillStyle = '#85848e';
    ctx.fillRect(px + 14, py + 12, 12, 5);
    ctx.fillRect(px + 11, py + 18, 8, 6);
  } else if (type === 'campfire') {
    ctx.fillStyle = '#4e3528';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.drawImage(getSpriteCanvas('campfire'), px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
    if (tick % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 195, 92, 0.25)';
      ctx.fillRect(px + 14, py + 10, 16, 16);
    }
  } else if (type === 'shrine') {
    ctx.fillStyle = '#3c2a24';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    const key = `${x},${y}`;
    const chest = world.chests[key];
    ctx.fillStyle = '#7b747a';
    ctx.fillRect(px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
    ctx.fillStyle = chest && chest.opened ? '#3f3538' : '#b8883b';
    ctx.fillRect(px + 12, py + 16, 20, 14);
    ctx.fillStyle = chest && chest.opened ? '#574a4d' : '#f2c864';
    ctx.fillRect(px + 19, py + 20, 6, 4);
  } else if (type === 'ruins') {
    ctx.fillStyle = '#595860';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    // Stone fortress entrance with golden doorway & red banners
    ctx.fillStyle = '#38343a';
    ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    ctx.fillStyle = '#7e7d88';
    ctx.fillRect(px + 6, py + 6, TILE_SIZE - 12, 8);
    ctx.fillRect(px + 6, py + 6, 8, TILE_SIZE - 12);
    ctx.fillRect(px + TILE_SIZE - 14, py + 6, 8, TILE_SIZE - 12);
    ctx.fillStyle = '#996e2c';
    ctx.fillRect(px + 16, py + 14, 12, 18);
    ctx.fillStyle = '#b93c3c';
    ctx.fillRect(px + 9, py + 31, 4, 7);
    ctx.fillRect(px + 20, py + 31, 4, 7);
    ctx.fillRect(px + 31, py + 31, 4, 7);
  }

  // Subtle tile grid line
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE_SIZE - 1, TILE_SIZE - 1);
}

export function renderWorldCanvas(canvas, world, night, hoverTile = null, tick = 0) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#0e070a';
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
      drawTerrainTile(ctx, world.tiles[y][x], x, y, px, py, world, tick);

      const enemyId = world.enemies[`${x},${y}`];
      if (enemyId && fogState === 2) {
        const spriteKey = ENEMIES[enemyId]?.sprite || 'enemy_snake';
        ctx.drawImage(getSpriteCanvas(spriteKey), px + 6, py + 6, TILE_SIZE - 12, TILE_SIZE - 12);
      }

      // Dim seen-but-not-currently-visible tiles
      if (fogState === 1) {
        ctx.fillStyle = 'rgba(12, 6, 10, 0.58)';
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  // Highlight clickable adjacent hover tile
  if (hoverTile && isAdjacent(world.playerPos, hoverTile) && isWalkable(world, hoverTile.x, hoverTile.y)) {
    const hx = hoverTile.x * TILE_SIZE - camX;
    const hy = hoverTile.y * TILE_SIZE - camY;
    ctx.strokeStyle = '#e7c468';
    ctx.lineWidth = 2;
    ctx.strokeRect(hx + 2, hy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }

  // Draw player hero with golden square outline
  const playerPx = world.playerPos.x * TILE_SIZE - camX;
  const playerPy = world.playerPos.y * TILE_SIZE - camY;
  ctx.strokeStyle = '#d9a74a';
  ctx.lineWidth = 2;
  ctx.strokeRect(playerPx + 1, playerPy + 1, TILE_SIZE - 2, TILE_SIZE - 2);
  ctx.drawImage(getSpriteCanvas('hero'), playerPx + 5, playerPy + 5, TILE_SIZE - 10, TILE_SIZE - 10);

  if (night) {
    ctx.fillStyle = 'rgba(20, 26, 62, 0.22)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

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

export function renderMinimap(canvas, world) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const cell = Math.floor(canvas.width / world.width);

  ctx.fillStyle = '#0d0609';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < world.height; y += 1) {
    for (let x = 0; x < world.width; x += 1) {
      const fog = world.fog[y][x];
      if (fog === 0) continue;

      const type = world.tiles[y][x];
      let color = '#2a2224';
      if (type === 'road') color = '#8d6e5a';
      else if (type === 'meadow') color = '#394c33';
      else if (type === 'forest') color = '#1f3622';
      else if (type === 'rock') color = '#4c4950';
      else if (type === 'campfire') color = '#d67436';
      else if (type === 'shrine') color = '#d9b54f';
      else if (type === 'ruins') color = '#b93c3c';

      ctx.fillStyle = color;
      ctx.fillRect(x * cell, y * cell, cell, cell);

      if (fog === 1) {
        ctx.fillStyle = 'rgba(13, 6, 9, 0.45)';
        ctx.fillRect(x * cell, y * cell, cell, cell);
      }

      if (fog === 2 && world.enemies[`${x},${y}`]) {
        ctx.fillStyle = '#e25a5a';
        ctx.fillRect(x * cell + 2, y * cell + 2, cell - 4, cell - 4);
      }
    }
  }

  // Player marker
  ctx.fillStyle = '#ffe58f';
  ctx.fillRect(world.playerPos.x * cell + 1, world.playerPos.y * cell + 1, cell - 2, cell - 2);
}
