import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAMPFIRE_PURIFY_STEPS,
  MAX_CORRUPTION_STEPS,
  advanceCorruption,
  createCorruptionState,
  getCorruptionPercent,
  getCorruptionTier,
  purifyCorruption,
  restAtWorldCampfire,
} from '../src/engine/corruption.js';

test('tramos de Corrupción (Lúcido -> Corrompido -> Abismo -> Devorado)', () => {
  const c0 = createCorruptionState();
  assert.equal(c0.stepsLeft, MAX_CORRUPTION_STEPS);
  assert.equal(getCorruptionPercent(c0), 0);
  assert.equal(getCorruptionTier(c0).id, 'lucid');
  assert.equal(getCorruptionTier(c0).accuracy, 100);

  // 16 pasos consumidos -> 24/40 quedan -> 40% corrupción (corrupted)
  const mid = advanceCorruption(c0, 16);
  assert.equal(mid.percent, 40);
  assert.equal(mid.tier.id, 'corrupted');
  assert.equal(mid.tier.accuracy, 85);
  assert.equal(mid.tier.bonusKnowledge, 1);
  assert.equal(mid.permadeath, false);

  // 30 pasos consumidos -> 10/40 quedan -> 75% corrupción (abyss)
  const deep = advanceCorruption(c0, 30);
  assert.equal(deep.percent, 75);
  assert.equal(deep.tier.id, 'abyss');
  assert.equal(deep.tier.accuracy, 70);
  assert.equal(deep.hpDrain, 30);
  assert.equal(deep.permadeath, false);

  // 0 pasos restantes -> muerte permanente
  const dead = advanceCorruption(c0, 40);
  assert.equal(dead.state.stepsLeft, 0);
  assert.equal(dead.permadeath, true);
  assert.equal(dead.tier.id, 'consumed');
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
