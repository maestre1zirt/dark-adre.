import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_SIZE,
  createWorld,
  getExploredPercent,
  isWalkable,
  movePlayer,
  populateWorldEncounters,
  restoreWorldMap,
  serializeWorldMap,
} from '../src/engine/world.js';

test('mundo aleatorio 24x24 con Taberna física, spawn adyacente y Ruinas lejanas', () => {
  const w1 = createWorld(101);
  const w2 = createWorld(202);
  assert.equal(w1.width, GRID_SIZE);
  assert.equal(w1.height, 24);
  assert.notDeepEqual(w1.tiles, w2.tiles);

  assert.equal(w1.tiles[w1.tavernPos.y][w1.tavernPos.x], 'tavern');
  assert.equal(w1.tiles[w1.ruinsPos.y][w1.ruinsPos.x], 'ruins');
  assert.equal(w1.enemies[`${w1.ruinsPos.x},${w1.ruinsPos.y}`], 'ruins_guardian');
  assert.equal(isWalkable(w1, w1.spawnPos.x, w1.spawnPos.y), true);

  // Entrar caminando a la Taberna desde el spawn adyacente
  const enter = movePlayer(w1, w1.tavernPos.x, w1.tavernPos.y, 2.8);
  assert.equal(enter.moved, true);
  assert.equal(enter.enteredTavern, true);
});

test('populateWorldEncounters conserva terreno y niebla desbloqueada pero cambia enemigos/cofres/eventos', () => {
  const w = createWorld(333, 100);
  const tilesSnapshot = JSON.stringify(w.tiles);
  // Revelar una casilla extra manualmente
  w.fog[20][20] = 1;
  const firstEnemies = JSON.stringify(w.enemies);
  const firstEvents = JSON.stringify(w.events);

  populateWorldEncounters(w, 9999);
  assert.equal(JSON.stringify(w.tiles), tilesSnapshot);
  assert.equal(w.fog[20][20], 1);
  assert.notEqual(JSON.stringify(w.enemies), firstEnemies);
  assert.notEqual(JSON.stringify(w.events), firstEvents);
});

test('serializeWorldMap y restoreWorldMap preservan mapa desbloqueado', () => {
  const w = createWorld(444);
  const saved = serializeWorldMap(w);
  assert.ok(saved);
  assert.ok(getExploredPercent(saved) > 0);

  const restored = restoreWorldMap(saved);
  assert.ok(restored);
  assert.deepEqual(restored.tiles, w.tiles);
  assert.deepEqual(restored.tavernPos, w.tavernPos);
  assert.equal(getExploredPercent(restored), getExploredPercent(w));
});
