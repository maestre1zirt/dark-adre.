import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_ORDER, getClassVariant, getHeroPortrait } from '../src/data/classes.js';
import { WORLD_EVENTS, resolveEventChoice } from '../src/data/events.js';
import {
  addItem,
  allocateStatPoint,
  computePlayerStats,
  createMetaState,
  createRunState,
  equipFromBackpack,
  getUpgradeCost,
  upgradeClass,
  usePotionOutsideCombat,
} from '../src/engine/state.js';
import { advanceCorruption } from '../src/engine/corruption.js';

test('solo existen 2 clases (berserker y rogue) con Adaptación inicial 0', () => {
  assert.deepEqual(CLASS_ORDER, ['berserker', 'rogue']);
  assert.equal(getClassVariant('rogue', 'female').classTitle, 'Pícara');
  assert.equal(getClassVariant('rogue', 'male').classTitle, 'Pícaro');
  assert.equal(getHeroPortrait('berserker', 'male'), 'assets/portrait-berserker-m.jpg');
  assert.equal(getHeroPortrait('rogue', 'male'), 'assets/portrait-rogue-m.jpg');

  const base = computePlayerStats('berserker', {}, {});
  assert.equal(base.adaptation, 0);
});

test('curva exigente de nivel otorga +1 punto y asignación manual en las 5 estadísticas', () => {
  assert.equal(getUpgradeCost(1), 3);
  assert.equal(getUpgradeCost(2), 7);
  assert.equal(getUpgradeCost(3), 12);
  assert.equal(getUpgradeCost(4), 18);

  const meta = createMetaState({ knowledge: 10 });
  const up1 = upgradeClass(meta, 'berserker'); // cuesta 3 -> quedan 7
  assert.equal(up1.upgraded, true);
  assert.equal(up1.newLevel, 2);
  assert.equal(up1.unspentPoints, 1);

  const up2 = upgradeClass(meta, 'berserker'); // cuesta 7 -> quedan 0
  assert.equal(up2.upgraded, true);
  assert.equal(up2.newLevel, 3);
  assert.equal(meta.unspentPoints.berserker, 2);

  // Asignar +1 a Adaptación y +1 a Ataque
  const a1 = allocateStatPoint(meta, 'berserker', 'adaptation');
  assert.equal(a1.allocated, true);
  assert.equal(a1.remainingPoints, 1);

  const a2 = allocateStatPoint(meta, 'berserker', 'attack');
  assert.equal(a2.allocated, true);
  assert.equal(a2.remainingPoints, 0);

  // Intentar asignar sin puntos falla
  const fail = allocateStatPoint(meta, 'berserker', 'maxHp');
  assert.equal(fail.allocated, false);
  assert.equal(fail.reason, 'no_points');

  const stats = computePlayerStats('berserker', meta.statPoints.berserker, {});
  assert.deepEqual(stats, {
    maxHp: 52,
    armor: 2,
    attack: 12, // 11 + 1
    luck: 15,
    adaptation: 1,
  });

  // La partida arranca con 40 + 1*3 = 43 pasos en el Reloj Corrupto
  const run = createRunState(meta, 'berserker', 99);
  assert.equal(run.corruption.maxSteps, 43);
  assert.equal(run.corruption.stepsLeft, 43);
});

test('createRunState guarda sexo/nombre y equipar/poción funcionan con 5 estadísticas', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'rogue', 42, { gender: 'male', heroName: 'Aldric' });
  assert.equal(run.gender, 'male');
  assert.equal(run.heroName, 'Aldric');
  assert.equal(run.player.adaptation, 0);

  run.corruption = advanceCorruption(run.corruption, 15).state; // 25/40 quedan
  const used = usePotionOutsideCombat(run, 1);
  assert.equal(used.used, true);
  assert.equal(run.corruption.stepsLeft, 33);

  const added = addItem(run.player, 'frost_medallion'); // +1 arm, +3 sue, +1 adapt
  assert.equal(added.added, true);
  const equipped = equipFromBackpack(run.player, added.slot);
  assert.equal(equipped.equipped, true);
  assert.equal(run.player.adaptation, 1);
});

test('eventos aleatorios del valle aplican sus consecuencias correctamente', () => {
  assert.ok(WORLD_EVENTS.blood_altar);
  const meta = createMetaState();
  const run = createRunState(meta, 'berserker', 77);
  const msg = resolveEventChoice('blood_altar', 0, run, meta);
  assert.ok(msg.includes('+12 Oro'));
  assert.equal(meta.knowledge, 1);
  assert.equal(run.player.hp, 46);
});
