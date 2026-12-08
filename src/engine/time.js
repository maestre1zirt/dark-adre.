export function createTimeState() {
  return {
    day: 1,
    maxDays: 10,
    hour: 8,
    energy: 100,
    maxEnergy: 100,
  };
}

export function isNight(hour) {
  return hour >= 20 || hour < 6;
}

export function formatHour(hour) {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  return `${String(normalized).padStart(2, '0')}:00`;
}

export function advanceTime(timeState, hours) {
  const totalHours = timeState.hour + hours;
  const daysPassed = Math.floor(totalHours / 24);
  const nextHour = ((totalHours % 24) + 24) % 24;
  const nextDay = timeState.day + daysPassed;

  const time = {
    ...timeState,
    day: nextDay,
    hour: nextHour,
  };

  return {
    time,
    daysPassed,
    expired: nextDay > timeState.maxDays,
  };
}

export function spendEnergy(timeState, amount) {
  const nextEnergy = Math.max(0, Math.min(timeState.maxEnergy, timeState.energy - amount));
  const time = {
    ...timeState,
    energy: nextEnergy,
  };
  return {
    time,
    exhausted: nextEnergy === 0,
  };
}

export function restoreEnergy(timeState, amount) {
  const nextEnergy = Math.max(0, Math.min(timeState.maxEnergy, timeState.energy + amount));
  return {
    ...timeState,
    energy: nextEnergy,
  };
}

export function restAtCampfire(timeState, playerStats) {
  const { time: timeAdvanced, daysPassed, expired } = advanceTime(timeState, 4);
  const energyBefore = timeAdvanced.energy;
  const time = restoreEnergy(timeAdvanced, 45);
  const energyRestored = time.energy - energyBefore;
  const hpHealed = Math.max(6, Math.round(playerStats.maxHp * 0.25));
  const shieldRestored = playerStats.maxShield;

  return {
    time,
    daysPassed,
    expired,
    energyRestored,
    hpHealed,
    shieldRestored,
  };
}
