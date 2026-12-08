export const MAX_CORRUPTION_STEPS = 40;
export const CAMPFIRE_PURIFY_STEPS = 12;
export const COMBAT_CORRUPTION_COST = 2;
export const INCENSE_PURIFY_STEPS = 8;
export const ADAPTATION_STEPS_PER_POINT = 3;
export const ADAPTATION_ACCURACY_PER_POINT = 2;

export function getMaxStepsForAdaptation(adaptation = 0) {
  return MAX_CORRUPTION_STEPS + Math.max(0, adaptation) * ADAPTATION_STEPS_PER_POINT;
}

export function createCorruptionState(maxSteps = MAX_CORRUPTION_STEPS) {
  return {
    stepsLeft: maxSteps,
    maxSteps,
    totalStepsTaken: 0,
  };
}

export function syncCorruptionMaxSteps(state, adaptation = 0) {
  const targetMax = getMaxStepsForAdaptation(adaptation);
  const diff = targetMax - state.maxSteps;
  const nextStepsLeft = Math.max(
    1,
    Math.min(targetMax, diff > 0 ? state.stepsLeft + diff : state.stepsLeft)
  );
  return {
    ...state,
    maxSteps: targetMax,
    stepsLeft: nextStepsLeft,
  };
}

export function getCorruptionPercent(state) {
  if (!state || !state.maxSteps) return 0;
  const used = state.maxSteps - Math.max(0, state.stepsLeft);
  return Math.max(0, Math.min(100, Math.round((used / state.maxSteps) * 100)));
}

function getDrainInterval(tierId, adaptation = 0) {
  const adapt = Math.max(0, adaptation);
  if (tierId === 'corrupted') {
    if (adapt >= 6) return 0; // Inmune al drenaje en niebla corrompida
    if (adapt >= 3) return 3;
    return 2;
  }
  if (tierId === 'abyss' || tierId === 'consumed') {
    if (adapt >= 6) return 3;
    if (adapt >= 3) return 2;
    return 1;
  }
  return 0;
}

export function getCorruptionTier(state, adaptation = 0) {
  const adapt = Math.max(0, adaptation);
  const accBonus = adapt * ADAPTATION_ACCURACY_PER_POINT;

  if (!state || state.stepsLeft <= 0) {
    return {
      id: 'consumed',
      label: 'DEVORADO',
      accuracy: 0,
      playerDamageMult: 1,
      enemyAttackMult: 1.4,
      enemyHpMult: 1.3,
      bonusKnowledge: 2,
      goldMult: 1.75,
      drainInterval: 1,
      extraSpawnChance: 0,
      visionRadius: 1.5,
    };
  }

  const percent = getCorruptionPercent(state);
  if (percent >= 70) {
    return {
      id: 'abyss',
      label: 'ABISMO',
      accuracy: Math.min(100, 70 + accBonus),
      playerDamageMult: 1.25,
      enemyAttackMult: 1.4,
      enemyHpMult: 1.3,
      bonusKnowledge: 2,
      goldMult: 1.75,
      drainInterval: getDrainInterval('abyss', adapt),
      extraSpawnChance: 0.22,
      visionRadius: 2.0,
    };
  }
  if (percent >= 35) {
    return {
      id: 'corrupted',
      label: 'CORROMPIDO',
      accuracy: Math.min(100, 85 + accBonus),
      playerDamageMult: 1.15,
      enemyAttackMult: 1.2,
      enemyHpMult: 1.15,
      bonusKnowledge: 1,
      goldMult: 1.35,
      drainInterval: getDrainInterval('corrupted', adapt),
      extraSpawnChance: 0.08,
      visionRadius: 2.4,
    };
  }
  return {
    id: 'lucid',
    label: 'LÚCIDO',
    accuracy: 100,
    playerDamageMult: 1.0,
    enemyAttackMult: 1.0,
    enemyHpMult: 1.0,
    bonusKnowledge: 0,
    goldMult: 1.0,
    drainInterval: 0,
    extraSpawnChance: 0,
    visionRadius: 2.8,
  };
}

export function advanceCorruption(state, steps = 1, adaptation = 0) {
  const prevTotal = state.totalStepsTaken || 0;
  const nextStepsLeft = Math.max(0, state.stepsLeft - steps);
  const nextTotal = prevTotal + steps;
  const nextState = {
    ...state,
    stepsLeft: nextStepsLeft,
    totalStepsTaken: nextTotal,
  };

  const percent = getCorruptionPercent(nextState);
  const tier = getCorruptionTier(nextState, adaptation);
  let hpDrain = 0;

  if (tier.drainInterval > 0) {
    for (let s = prevTotal + 1; s <= nextTotal; s += 1) {
      if (s % tier.drainInterval === 0) hpDrain += 1;
    }
  }

  return {
    state: nextState,
    percent,
    tier,
    hpDrain,
    permadeath: nextStepsLeft <= 0,
  };
}

export function purifyCorruption(state, restoreSteps) {
  const nextStepsLeft = Math.min(state.maxSteps, state.stepsLeft + Math.max(0, restoreSteps));
  const nextState = {
    ...state,
    stepsLeft: nextStepsLeft,
  };
  return {
    state: nextState,
    stepsRestored: nextStepsLeft - state.stepsLeft,
  };
}

export function restAtWorldCampfire(corruptionState, playerStats) {
  const purified = purifyCorruption(corruptionState, CAMPFIRE_PURIFY_STEPS);
  const hpHealed = Math.max(8, Math.round(playerStats.maxHp * 0.35));
  return {
    corruption: purified.state,
    stepsRestored: purified.stepsRestored,
    hpHealed,
  };
}
