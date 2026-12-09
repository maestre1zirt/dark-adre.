import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countSavedSlots,
  createEmptySlots,
  deleteSlot,
  getSlotSummary,
  hasAnySavedSlot,
  loadFromSlot,
  parseSlots,
  saveToSlot,
} from '../src/engine/saveSlots.js';
import { BACKPACK_SIZE, createInitialInventory, createMetaState } from '../src/engine/state.js';
import { createWorld, getUnlockedWaystones, getWaystoneList, unlockWaystone } from '../src/engine/world.js';

test('createMetaState inicia limpio en 0 Conocimiento, Nv.1 y 0 Victorias', () => {
  const meta = createMetaState();
  assert.equal(meta.knowledge, 0);
  assert.equal(meta.victories, 0);
  assert.equal(meta.runs, 0);
  assert.deepEqual(meta.classLevels, { berserker: 1, rogue: 1 });
});

test('3 slots independientes preservan mundo persistente y carga aislada', () => {
  let slots = createEmptySlots();
  assert.equal(slots.length, 3);
  assert.equal(hasAnySavedSlot(slots), false);

  const world1 = createWorld(808, 101, 1);
  const world2 = createWorld(909, 202, 2);
  const stones1 = getWaystoneList(world1);
  unlockWaystone(world1, stones1[0].x, stones1[0].y);
  const meta1 = createMetaState({
    knowledge: 5,
    classLevels: { berserker: 3, rogue: 1 },
    unspentPoints: { berserker: 1, rogue: 0 },
    statPoints: { berserker: { maxHp: 0, armor: 0, attack: 0, luck: 0, adaptation: 1 } },
    victories: 2,
    keys: ['ash_key'],
    unlockedAreas: [1, 2],
  });
  const inv1 = createInitialInventory();
  inv1.gold = 77;
  inv1.equipment.weapon = 'ash_axe+2';
  inv1.backpack[0] = 'crimson_elixir';
  inv1.backpack[11] = 'abyss_blade+3';

  slots = saveToSlot(
    slots,
    0,
    {
      heroName: 'Torin',
      classId: 'berserker',
      gender: 'male',
      meta: meta1,
      world: world1,
      worlds: { 1: world1, 2: world2 },
      inventory: inv1,
    },
    '2026-12-08T13:30:00.000Z'
  );

  assert.equal(countSavedSlots(slots), 1);
  assert.equal(hasAnySavedSlot(slots), true);

  const loaded = loadFromSlot(slots, 0);
  assert.equal(loaded.heroName, 'Torin');
  assert.equal(loaded.meta.classLevels.berserker, 3);
  assert.equal(loaded.meta.unspentPoints.berserker, 1);
  assert.equal(loaded.meta.statPoints.berserker.adaptation, 1);
  assert.equal(loaded.inventory.gold, 77);
  assert.equal(loaded.inventory.equipment.weapon, 'ash_axe+2');
  assert.equal(loaded.inventory.backpack.length, BACKPACK_SIZE);
  assert.equal(loaded.inventory.backpack[0], 'crimson_elixir');
  assert.equal(loaded.inventory.backpack[11], 'abyss_blade+3');
  assert.deepEqual(loaded.world.tiles, world1.tiles);
  assert.equal(getUnlockedWaystones(loaded.world).length, 1);
  assert.ok(loaded.worlds[2]);
  assert.equal(loaded.worlds[2].areaId, 2);
  assert.deepEqual(loaded.meta.keys, ['ash_key']);
  assert.deepEqual(loaded.meta.unlockedAreas, [1, 2]);
  loaded.meta.knowledge = 999;
  loaded.inventory.gold = 0;
  assert.equal(slots[0].meta.knowledge, 5);
  assert.equal(slots[0].inventory.gold, 77);

  const summary = getSlotSummary(slots[0]);
  assert.ok(summary.exploredPct > 0);
  assert.equal(summary.gold, 77);
  assert.equal(summary.unlockedAreasCount, 2);
  assert.equal(summary.keysCount, 1);

  slots = deleteSlot(slots, 0);
  assert.equal(slots[0], null);
  assert.equal(countSavedSlots(slots), 0);
});

test('parseSlots rechaza datos corruptos o incompatibles', () => {
  const raw = JSON.stringify([
    {
      heroName: 'Kael',
      classId: 'rogue',
      gender: 'male',
      meta: { knowledge: 3, classLevels: { berserker: 1, rogue: 2 }, victories: 1 },
      savedAt: '2026-12-08T13:30:00.000Z',
    },
    { classId: 'guardian', heroName: 'Obsoleto', meta: {} },
    'basura',
  ]);

  const parsed = parseSlots(raw);
  assert.ok(parsed[0]);
  assert.equal(parsed[0].inventory.backpack.length, BACKPACK_SIZE);
  assert.equal(parsed[0].inventory.gold, 15);
  assert.equal(parsed[1], null);
  assert.equal(parsed[2], null);
});
