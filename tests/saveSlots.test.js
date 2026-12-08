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
import { createMetaState } from '../src/engine/state.js';

test('createMetaState inicia limpio en 0 Conocimiento, Nv.1 y 0 Victorias', () => {
  const meta = createMetaState();
  assert.equal(meta.knowledge, 0);
  assert.equal(meta.victories, 0);
  assert.equal(meta.runs, 0);
  assert.deepEqual(meta.classLevels, { berserker: 1, rogue: 1 });
});

test('3 slots independientes: guardar, sobrescribir, cargar aislado y borrar', () => {
  let slots = createEmptySlots();
  assert.equal(slots.length, 3);
  assert.equal(hasAnySavedSlot(slots), false);

  const meta1 = createMetaState({ knowledge: 5, classLevels: { berserker: 3, rogue: 1 }, victories: 2 });
  slots = saveToSlot(slots, 0, {
    heroName: 'Torin',
    classId: 'berserker',
    gender: 'male',
    meta: meta1,
  }, '2026-12-08T13:30:00.000Z');

  const meta2 = createMetaState({ knowledge: 1, classLevels: { berserker: 1, rogue: 2 }, victories: 0 });
  slots = saveToSlot(slots, 2, {
    heroName: 'Vespera',
    classId: 'rogue',
    gender: 'female',
    meta: meta2,
  }, '2026-12-08T13:31:00.000Z');

  assert.equal(countSavedSlots(slots), 2);
  assert.equal(hasAnySavedSlot(slots), true);
  assert.equal(slots[1], null);

  // Cargar debe devolver copia aislada
  const loaded = loadFromSlot(slots, 0);
  assert.equal(loaded.heroName, 'Torin');
  assert.equal(loaded.meta.classLevels.berserker, 3);
  loaded.meta.knowledge = 999;
  assert.equal(slots[0].meta.knowledge, 5);

  // Sobrescribir slot 0
  slots = saveToSlot(slots, 0, {
    heroName: 'Freya',
    classId: 'berserker',
    gender: 'female',
    meta: createMetaState({ knowledge: 9, classLevels: { berserker: 4, rogue: 1 }, victories: 3 }),
  });
  assert.equal(slots[0].heroName, 'Freya');
  assert.equal(slots[2].heroName, 'Vespera');

  // Borrar solo slot 0
  slots = deleteSlot(slots, 0);
  assert.equal(slots[0], null);
  assert.equal(countSavedSlots(slots), 1);
});

test('parseSlots rechaza datos corruptos o incompatibles y getSlotSummary formatea resumen', () => {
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
  assert.equal(parsed[1], null);
  assert.equal(parsed[2], null);

  const summary = getSlotSummary(parsed[0]);
  assert.equal(summary.heroName, 'Kael');
  assert.equal(summary.classTitle, 'Pícaro');
  assert.equal(summary.level, 2);
  assert.equal(summary.knowledge, 3);
  assert.equal(summary.victories, 1);
  assert.equal(summary.portrait, 'assets/portrait-rogue-m.jpg');
});
