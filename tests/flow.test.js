import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombat, performPlayerAction } from '../src/engine/combat.js';
import {
  addItem,
  createMetaState,
  createRunState,
  equipFromBackpack,
  isRunNight,
  syncPlayerDerivedStats,
  upgradeClass,
} from '../src/engine/state.js';
import { advanceTime, restAtCampfire, spendEnergy } from '../src/engine/time.js';
import { clearTileEnemy, isWalkable, movePlayer } from '../src/engine/world.js';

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

test('flujo completo: mejora en taberna, exploración, combate, botín y hoguera', () => {
  const meta = createMetaState();
  const up = upgradeClass(meta, 'berserker');
  assert.equal(up.upgraded, true);
  assert.equal(meta.knowledge, 0);

  const run = createRunState(meta, 'berserker', 2026);
  const path = findPathToEnemy(run.world);
  assert.ok(path && path.length >= 1, 'Debe existir camino transitable hasta un enemigo');

  let encounterEnemyId = null;
  for (const step of path) {
    const res = movePlayer(run.world, step.x, step.y, isRunNight(run));
    assert.equal(res.moved, true);
    run.time = advanceTime(run.time, 1).time;
    run.time = spendEnergy(run.time, 4).time;
    run.player.energy = run.time.energy;
    if (res.encounterEnemyId) {
      encounterEnemyId = res.encounterEnemyId;
      break;
    }
  }

  assert.ok(encounterEnemyId, 'Debe encontrarse un enemigo en el camino');
  assert.ok(run.time.hour > 8);
  assert.ok(run.time.energy < 100);

  const combat = createCombat(run.player, encounterEnemyId, isRunNight(run));
  let guard = 0;
  while (combat.status === 'active' && guard < 20) {
    performPlayerAction(combat, run.player, 'quick', () => 0.25);
    guard += 1;
  }

  assert.equal(combat.status, 'victory');
  clearTileEnemy(run.world, run.world.playerPos.x, run.world.playerPos.y);
  assert.equal(run.world.enemies[`${run.world.playerPos.x},${run.world.playerPos.y}`], undefined);

  meta.knowledge += combat.rewards.knowledge;
  assert.ok(meta.knowledge >= 1);

  const rest = restAtCampfire(run.time, run.player);
  run.time = rest.time;
  run.player.energy = rest.time.energy;
  run.player.hp = Math.min(run.player.maxHp, run.player.hp + rest.hpHealed);
  run.player.shield = rest.shieldRestored;
  syncPlayerDerivedStats(run.player, false);
  assert.ok(run.player.energy > 50);

  const loot = addItem(run.player, 'dark_plate');
  assert.equal(loot.added, true);
  const eq = equipFromBackpack(run.player, loot.slot, false);
  assert.equal(eq.equipped, true);
  assert.equal(run.player.armor, 2);
});
