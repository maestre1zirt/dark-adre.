export const MAX_CORRUPTION_STEPS = 40;
export const CAMPFIRE_PURIFY_STEPS = 12;
export const COMBAT_CORRUPTION_COST = 2;
export const INCENSE_PURIFY_STEPS = 8;

export function createCorruptionState(maxSteps = MAX_CORRUPTION_STEPS) {
  return {
    stepsLeft: maxSteps,
    maxSteps,
    totalStepsTaken: 0,
  };
}

export function getCorruptionPercent(state) {
  if (!state || !state.maxSteps) return 0;
  const used = state.maxSteps - Math.max(0, state.stepsLeft);
  return Math.max(0, Math.min(100, Math.round((used / state.maxSteps) * 100)));
}

export function getCorruptionTier(state) {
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
      stepHpDrain: 1,
      extraSpawnChance: 0,
      visionRadius: 1.5,
    };
  }

  const percent = getCorruptionPercent(state);
  if (percent >= 70) {
    return {
      id: 'abyss',
      label: 'ABISMO',
      accuracy: 70,
      playerDamageMult: 1.25,
      enemyAttackMult: 1.4,
      enemyHpMult: 1.3,
      bonusKnowledge: 2,
      goldMult: 1.75,
      stepHpDrain: 1,
      extraSpawnChance: 0.22,
      visionRadius: 2.0,
    };
  }
  if (percent >= 35) {
    return {
      id: 'corrupted',
      label: 'CORROMPIDO',
      accuracy: 85,
      playerDamageMult: 1.15,
      enemyAttackMult: 1.2,
      enemyHpMult: 1.15,
      bonusKnowledge: 1,
      goldMult: 1.35,
      stepHpDrain: 0.5,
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
    stepHpDrain: 0,
    extraSpawnChance: 0,
    visionRadius: 2.8,
  };
}

export function advanceCorruption(state, steps = 1) {
  const nextStepsLeft = Math.max(0, state.stepsLeft - steps);
  const nextTotal = (state.totalStepsTaken || 0) + steps;
  const nextState = {
    ...state,
    stepsLeft: nextStepsLeft,
    totalStepsTaken: nextTotal,
  };

  const percent = getCorruptionPercent(nextState);
  const tier = getCorruptionTier(nextState);
  let hpDrain = 0;
  if (tier.id === 'abyss') {
    hpDrain = steps;
  } else if (tier.id === 'corrupted') {
    hpDrain = nextTotal % 2 === 0 ? 1 : 0;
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
