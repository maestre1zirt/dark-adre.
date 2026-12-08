import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, isWalkable, movePlayer } from '../src/engine/world.js';

test('generación determinista por semilla y casilla inicial válida', () => {
  const w1 = createWorld(42);
  const w2 = createWorld(42);
  assert.deepEqual(w1.tiles, w2.tiles);
  assert.deepEqual(w1.enemies, w2.enemies);
  assert.equal(w1.playerPos.x, 2);
  assert.equal(w1.playerPos.y, 13);
  assert.equal(isWalkable(w1, 2, 13), true);
  assert.equal(w1.enemies['12,3'], 'ruins_guardian');
});

test('niebla de guerra se revela alrededor del jugador y se atenúa al alejarse', () => {
  const w = createWorld(100);
  assert.equal(w.fog[13][2], 2);
  assert.equal(w.fog[0][0], 0);

  // Buscar una casilla adyacente transitable
  const neighbors = [
    [3, 13],
    [2, 12],
    [1, 13],
    [2, 14],
  ];
  const valid = neighbors.find(([nx, ny]) => isWalkable(w, nx, ny));
  assert.ok(valid, 'Debe existir al menos una casilla transitable junto al inicio');

  const res = movePlayer(w, valid[0], valid[1], false);
  assert.equal(res.moved, true);
  assert.equal(w.fog[valid[1]][valid[0]], 2);
});

test('bloquea movimientos no adyacentes o a terreno intransitable', () => {
  const w = createWorld(77);
  const far = movePlayer(w, 10, 10, false);
  assert.equal(far.moved, false);
  assert.equal(far.reason, 'not_adjacent');

  // Forzar un bosque adyacente para probar bloqueo
  w.tiles[13][3] = 'forest';
  const blocked = movePlayer(w, 3, 13, false);
  assert.equal(blocked.moved, false);
  assert.equal(blocked.reason, 'blocked');
});
