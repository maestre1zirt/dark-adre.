import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPFIRE_PURIFY_STEPS,
  MAX_CORRUPTION_STEPS,
  advanceCorruption,
  createCorruptionState,
  getCorruptionPercent,
  getCorruptionTier,
  getMaxStepsForAdaptation,
  purifyCorruption,
  restAtWorldCampfire,
  syncCorruptionMaxSteps,
} from '../src/engine/corruption.js';

test('tramos de Corrupción (Lúcido -> Corrompido -> Abismo -> Devorado)', () => {
  const c0 = createCorruptionState();
  assert.equal(c0.stepsLeft, MAX_CORRUPTION_STEPS);
  assert.equal(getCorruptionPercent(c0), 0);
  assert.equal(getCorruptionTier(c0, 0).id, 'lucid');
  assert.equal(getCorruptionTier(c0, 0).accuracy, 100);

  const mid = advanceCorruption(c0, 16, 0);
  assert.equal(mid.percent, 40);
  assert.equal(mid.tier.id, 'corrupted');
  assert.equal(mid.tier.accuracy, 85);
  assert.equal(mid.tier.bonusKnowledge, 1);

  const deep = advanceCorruption(c0, 30, 0);
  assert.equal(deep.percent, 75);
  assert.equal(deep.tier.id, 'abyss');
  assert.equal(deep.tier.accuracy, 70);
  assert.equal(deep.hpDrain, 30);

  const dead = advanceCorruption(c0, 40, 0);
  assert.equal(dead.state.stepsLeft, 0);
  assert.equal(dead.permadeath, true);
  assert.equal(dead.tier.id, 'consumed');
});

test('Adaptación incrementa pasos máximos, mejora precisión y mitiga drenaje de HP en niebla', () => {
  assert.equal(getMaxStepsForAdaptation(0), 40);
  assert.equal(getMaxStepsForAdaptation(3), 49);
  assert.equal(getMaxStepsForAdaptation(6), 58);

  // Al equipar Medallón glacial (+1 Adaptación), sincroniza maxSteps de 40 -> 43
  const synced = syncCorruptionMaxSteps(createCorruptionState(), 1);
  assert.equal(synced.maxSteps, 43);
  assert.equal(synced.stepsLeft, 43);

  // Con Adaptación 4: precisión en Abismo sube de 70% -> 78% y drenaje en Abismo baja a cada 2 pasos
  const abyssBase = advanceCorruption(createCorruptionState(), 30, 0);
  assert.equal(abyssBase.tier.accuracy, 70);

  const abyssAdapt4 = getCorruptionTier(abyssBase.state, 4);
  assert.equal(abyssAdapt4.accuracy, 78);
  assert.equal(abyssAdapt4.drainInterval, 2);

  // Con Adaptación 6: inmune al drenaje en CORROMPIDO y en ABISMO solo 1 HP cada 3 pasos
  const corruptedAdapt6 = advanceCorruption(createCorruptionState(), 16, 6);
  assert.equal(corruptedAdapt6.tier.id, 'corrupted');
  assert.equal(corruptedAdapt6.hpDrain, 0);
  assert.equal(corruptedAdapt6.tier.accuracy, 97);
});

test('purificación por hoguera del mundo e incienso no exceden máximo', () => {
  const adv = advanceCorruption(createCorruptionState(), 20);
  const rest = restAtWorldCampfire(adv.state, { maxHp: 52 });
  assert.equal(rest.stepsRestored, CAMPFIRE_PURIFY_STEPS);
  assert.equal(rest.corruption.stepsLeft, 32);
  assert.equal(rest.hpHealed, 18);

  const over = purifyCorruption(rest.corruption, 30);
  assert.equal(over.state.stepsLeft, MAX_CORRUPTION_STEPS);
  assert.equal(over.stepsRestored, 8);
});
