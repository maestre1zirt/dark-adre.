import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombat, performPlayerAction } from '../src/engine/combat.js';
import { advanceCorruption, restAtWorldCampfire } from '../src/engine/corruption.js';
import {
  addItem,
  allocateStatPoint,
  createMetaState,
  createRunState,
  equipFromBackpack,
  upgradeClass,
} from '../src/engine/state.js';
import { clearTileEnemy, isWalkable, movePlayer, populateWorldEncounters } from '../src/engine/world.js';

function findPathToEnemy(world) {
  const start = world.playerPos;
  const queue = [[start]];
  const visited = new Set([`${start.x},${start.y}`]);

  while (queue.length > 0) {
    const path = queue.shift();
    const curr = path[path.length - 1];
    if (path.length > 1 && world.enemies[`${curr.x},${curr.y}`]) {
      return path.slice(1);
    }
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      const k = `${nx},${ny}`;
      if (!visited.has(k) && isWalkable(world, nx, ny)) {
        visited.add(k);
        queue.push([...path, { x: nx, y: ny }]);
      }
    }
  }
  return null;
}

test('flujo completo: mundo 24x24 persistente, reloj corrupto, combate, hoguera y regreso a Taberna', () => {
  const meta = createMetaState({ knowledge: 3 });
  assert.equal(upgradeClass(meta, 'berserker').upgraded, true);
  assert.equal(allocateStatPoint(meta, 'berserker', 'adaptation').allocated, true);

  const run = createRunState(meta, 'berserker', 2026, { gender: 'male', heroName: 'Torin' });
  assert.equal(run.corruption.maxSteps, 43);
  const path = findPathToEnemy(run.world);
  assert.ok(path && path.length >= 1);

  let encounterEnemyId = null;
  for (const step of path) {
    const res = movePlayer(run.world, step.x, step.y, 2.8);
    assert.equal(res.moved, true);
    run.corruption = advanceCorruption(run.corruption, 1).state;
    if (res.encounterEnemyId) {
      encounterEnemyId = res.encounterEnemyId;
      break;
    }
  }

  assert.ok(encounterEnemyId);
  assert.ok(run.corruption.stepsLeft < 43);

  const combat = createCombat(run.player, encounterEnemyId, run.corruption);
  let guard = 0;
  while (combat.status === 'active' && guard < 20) {
    performPlayerAction(combat, run.player, 'quick', () => 0.25);
    guard += 1;
  }

  assert.equal(combat.status, 'victory');
  clearTileEnemy(run.world, run.world.playerPos.x, run.world.playerPos.y);
  meta.knowledge += combat.rewards.knowledge;
  assert.ok(meta.knowledge >= 1);

  const rest = restAtWorldCampfire(run.corruption, run.player);
  run.corruption = rest.corruption;
  assert.ok(rest.stepsRestored > 0);

  // Reingresar al mismo mundo conserva terreno y niebla pero reubica encuentros
  const prevTiles = JSON.stringify(run.world.tiles);
  populateWorldEncounters(run.world, 999);
  assert.equal(JSON.stringify(run.world.tiles), prevTiles);

  const loot = addItem(run.player, 'dark_plate');
  assert.equal(loot.added, true);
  assert.equal(equipFromBackpack(run.player, loot.slot).equipped, true);
});
