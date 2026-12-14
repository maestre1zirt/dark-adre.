import test from 'node:test';
import assert from 'node:assert/strict';
import { getBiomeAt } from '../src/data/areas.js';
import { ENEMIES } from '../src/data/enemies.js';
import { computeWorldCardRewards, createCardDuel, endPlayerTurn, playCard } from '../src/engine/cardCombat.js';
import {
  addItem,
  allocateStatPoint,
  createMetaState,
  createRunState,
  equipFromBackpack,
  recordBossDefeated,
  upgradeClass,
} from '../src/engine/state.js';
import {
  clearTileEnemy,
  getExplorationVisionRadius,
  isWalkable,
  movePlayer,
  populateWorldEncounters,
} from '../src/engine/world.js';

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

test('flujo completo: mundo abierto 64x64 sin corrupción, encuentro con cartas, botín y regreso seguro', () => {
  const meta = createMetaState({ knowledge: 4 });
  assert.equal(upgradeClass(meta, 'berserker').upgraded, true);
  assert.equal(allocateStatPoint(meta, 'berserker', 'adaptation').allocated, true);

  const run = createRunState(meta, 'berserker', 2026, { gender: 'male', heroName: 'Torin' });
  assert.equal(run.world.width, 64);
  assert.equal(run.world.height, 64);

  const path = findPathToEnemy(run.world);
  assert.ok(path && path.length >= 1);

  const visionRadius = getExplorationVisionRadius(run.player.adaptation);
  assert.ok(visionRadius >= 4);

  let encounterEnemyId = null;
  for (const step of path) {
    const res = movePlayer(run.world, step.x, step.y, visionRadius);
    assert.equal(res.moved, true);
    if (res.encounterEnemyId) {
      encounterEnemyId = res.encounterEnemyId;
      break;
    }
  }

  assert.ok(encounterEnemyId);
  const biome = getBiomeAt(run.world.playerPos.x, run.world.playerPos.y, run.world.width, run.world.height);
  const duel = createCardDuel({
    classId: run.classId,
    heroName: run.player.heroName,
    gender: run.gender,
    stats: run.player,
    worldEnemy: {
      ...ENEMIES[encounterEnemyId],
      id: encounterEnemyId,
      biomeId: biome.id,
      biomeName: biome.name,
      startFieldId: biome.fieldId,
    },
    currentPlayerHp: run.player.hp,
  });

  assert.equal(duel.isWorldCombat, true);
  duel.enemy.hp = 6;
  duel.enemy.armor = 0;
  duel.hand = ['savage_cleave', 'strike', 'iron_guard'];
  duel.energy = 3;
  playCard(duel, 0, { rng: () => 0.9 });
  if (duel.status === 'active') {
    endPlayerTurn(duel, { rng: () => 0.9 });
  }
  assert.equal(duel.status, 'victory');

  clearTileEnemy(run.world, run.world.playerPos.x, run.world.playerPos.y);
  const rewards = computeWorldCardRewards(encounterEnemyId, biome.id, run.player, () => 0.4);
  run.player.gold += rewards.gold;
  meta.knowledge += rewards.knowledge;
  assert.ok(rewards.gold > 0);
  assert.ok(meta.knowledge >= 1);
  assert.equal(recordBossDefeated(meta, 'ruins_guardian'), true);
  assert.equal(meta.defeatedBosses.length, 1);

  // Reingresar al mismo mundo conserva terreno y niebla pero reubica encuentros
  const prevTiles = JSON.stringify(run.world.tiles);
  populateWorldEncounters(run.world, 999);
  assert.equal(JSON.stringify(run.world.tiles), prevTiles);

  const loot = addItem(run.player, 'dark_plate');
  assert.equal(loot.added, true);
  assert.equal(equipFromBackpack(run.player, loot.slot).equipped, true);
});
