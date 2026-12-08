import { CLASSES, getDefaultHeroName } from '../data/classes.js';
import { ITEMS } from '../data/items.js';
import {
  createCorruptionState,
  getMaxStepsForAdaptation,
  purifyCorruption,
} from './corruption.js';
import { createWorld, populateWorldEncounters } from './world.js';

export const STAT_POINT_GAINS = {
  maxHp: 4,
  armor: 1,
  attack: 1,
  luck: 3,
  adaptation: 1,
};

export function createEmptyStatPoints() {
  return {
    maxHp: 0,
    armor: 0,
    attack: 0,
    luck: 0,
    adaptation: 0,
  };
}

function normalizeStatPoints(saved) {
  const base = createEmptyStatPoints();
  if (!saved || typeof saved !== 'object') return base;
  for (const key of Object.keys(base)) {
    base[key] = Math.max(0, Math.floor(Number(saved[key]) || 0));
  }
  return base;
}

export function createMetaState(saved = null) {
  if (saved && typeof saved === 'object') {
    return {
      knowledge: typeof saved.knowledge === 'number' && saved.knowledge >= 0 ? saved.knowledge : 0,
      classLevels: {
        berserker: Math.max(1, Number(saved.classLevels?.berserker) || 1),
        rogue: Math.max(1, Number(saved.classLevels?.rogue) || 1),
      },
      unspentPoints: {
        berserker: Math.max(0, Math.floor(Number(saved.unspentPoints?.berserker) || 0)),
        rogue: Math.max(0, Math.floor(Number(saved.unspentPoints?.rogue) || 0)),
      },
      statPoints: {
        berserker: normalizeStatPoints(saved.statPoints?.berserker),
        rogue: normalizeStatPoints(saved.statPoints?.rogue),
      },
      victories: Math.max(0, Number(saved.victories) || 0),
      runs: Math.max(0, Number(saved.runs) || 0),
    };
  }
  return {
    knowledge: 0,
    classLevels: {
      berserker: 1,
      rogue: 1,
    },
    unspentPoints: {
      berserker: 0,
      rogue: 0,
    },
    statPoints: {
      berserker: createEmptyStatPoints(),
      rogue: createEmptyStatPoints(),
    },
    victories: 0,
    runs: 0,
  };
}

// Curva exigente: Nv1->2: 3, Nv2->3: 7, Nv3->4: 12, Nv4->5: 18, Nv5->6: 25
export function getUpgradeCost(level) {
  const lv = Math.max(1, level);
  return lv * 3 + Math.floor(((lv - 1) * lv) / 2);
}

export function upgradeClass(meta, classId) {
  const currentLevel = meta.classLevels[classId];
  if (!currentLevel || !CLASSES[classId]) {
    return { upgraded: false, reason: 'invalid_class' };
  }
  const cost = getUpgradeCost(currentLevel);
  if (meta.knowledge < cost) {
    return { upgraded: false, reason: 'insufficient_knowledge', cost };
  }
  meta.knowledge -= cost;
  meta.classLevels[classId] = currentLevel + 1;
  meta.unspentPoints[classId] = (meta.unspentPoints[classId] || 0) + 1;
  return {
    upgraded: true,
    newLevel: meta.classLevels[classId],
    unspentPoints: meta.unspentPoints[classId],
    cost,
  };
}

export function allocateStatPoint(meta, classId, statKey) {
  if (!CLASSES[classId]) {
    return { allocated: false, reason: 'invalid_class' };
  }
  if (!(statKey in STAT_POINT_GAINS)) {
    return { allocated: false, reason: 'invalid_stat' };
  }
  const available = meta.unspentPoints?.[classId] || 0;
  if (available <= 0) {
    return { allocated: false, reason: 'no_points' };
  }

  meta.unspentPoints[classId] = available - 1;
  if (!meta.statPoints[classId]) {
    meta.statPoints[classId] = createEmptyStatPoints();
  }
  meta.statPoints[classId][statKey] = (meta.statPoints[classId][statKey] || 0) + 1;

  return {
    allocated: true,
    statKey,
    pointsInStat: meta.statPoints[classId][statKey],
    remainingPoints: meta.unspentPoints[classId],
  };
}

export function computePlayerStats(classId, allocatedStats = {}, equipment = {}) {
  const cls = CLASSES[classId];
  if (!cls) throw new Error(`Clase desconocida: ${classId}`);

  const pts = normalizeStatPoints(allocatedStats);
  const stats = {
    maxHp: cls.baseStats.maxHp + pts.maxHp * STAT_POINT_GAINS.maxHp,
    armor: cls.baseStats.armor + pts.armor * STAT_POINT_GAINS.armor,
    attack: cls.baseStats.attack + pts.attack * STAT_POINT_GAINS.attack,
    luck: cls.baseStats.luck + pts.luck * STAT_POINT_GAINS.luck,
    adaptation: cls.baseStats.adaptation + pts.adaptation * STAT_POINT_GAINS.adaptation,
  };

  for (const itemId of Object.values(equipment)) {
    if (!itemId) continue;
    const item = ITEMS[itemId];
    if (!item || !item.stats) continue;
    if (item.stats.maxHp) stats.maxHp += item.stats.maxHp;
    if (item.stats.armor) stats.armor += item.stats.armor;
    if (item.stats.attack) stats.attack += item.stats.attack;
    if (item.stats.luck) stats.luck += item.stats.luck;
    if (item.stats.adaptation) stats.adaptation += item.stats.adaptation;
  }

  return stats;
}

export function syncPlayerDerivedStats(player) {
  const stats = computePlayerStats(player.classId, player.statPoints, player.equipment);
  const hpDiff = stats.maxHp - player.maxHp;
  player.maxHp = stats.maxHp;
  player.hp = Math.min(player.maxHp, Math.max(1, player.hp + Math.max(0, hpDiff)));
  player.armor = stats.armor;
  player.attack = stats.attack;
  player.luck = stats.luck;
  player.adaptation = stats.adaptation;
  return player;
}

export function createRunState(meta, classId, seedOrWorld = Date.now(), options = {}) {
  if (!CLASSES[classId]) throw new Error(`Clase desconocida: ${classId}`);
  const gender = options.gender === 'male' ? 'male' : 'female';
  const rawName = typeof options.heroName === 'string' ? options.heroName.trim().slice(0, 16) : '';
  const heroName = rawName || getDefaultHeroName(classId, gender);

  const level = meta.classLevels[classId] || 1;
  const statPoints = normalizeStatPoints(meta.statPoints?.[classId]);
  const equipment = {
    amulet: 'blood_amulet',
    armor: null,
    weapon: 'rusty_sword',
    ring: null,
  };
  const stats = computePlayerStats(classId, statPoints, equipment);
  const corruption = createCorruptionState(getMaxStepsForAdaptation(stats.adaptation));

  let world;
  if (options.existingWorld) {
    world = populateWorldEncounters(
      options.existingWorld,
      options.encounterSeed ?? Date.now()
    );
  } else if (seedOrWorld && typeof seedOrWorld === 'object' && Array.isArray(seedOrWorld.tiles)) {
    world = populateWorldEncounters(seedOrWorld, options.encounterSeed ?? Date.now());
  } else {
    const seed = typeof seedOrWorld === 'number' ? seedOrWorld : Date.now();
    world = createWorld(seed, options.encounterSeed ?? (seed ^ 0x9e3779b9));
  }

  return {
    classId,
    gender,
    heroName,
    level,
    mode: 'explore',
    emote: 'normal',
    message: 'Sales de El Último Rescoldo. Regresa a la Taberna antes de que la niebla consuma tu reloj.',
    corruption,
    world,
    combat: null,
    player: {
      classId,
      gender,
      heroName,
      level,
      statPoints,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      armor: stats.armor,
      attack: stats.attack,
      luck: stats.luck,
      adaptation: stats.adaptation,
      gold: 15,
      equipment,
      backpack: [null, null, null],
      potions: ['regen_potion', 'incense_flask'],
    },
  };
}

export function addItem(player, itemId) {
  const item = ITEMS[itemId];
  if (!item) return { added: false, reason: 'unknown_item' };

  if (item.type === 'potion') {
    const slot = player.potions.findIndex((s) => s === null);
    if (slot !== -1) {
      player.potions[slot] = itemId;
      return { added: true, container: 'potions', slot };
    }
  }

  const bagSlot = player.backpack.findIndex((s) => s === null);
  if (bagSlot !== -1) {
    player.backpack[bagSlot] = itemId;
    return { added: true, container: 'backpack', slot: bagSlot };
  }

  return { added: false, reason: 'inventory_full' };
}

export function equipFromBackpack(player, bagIndex) {
  const itemId = player.backpack[bagIndex];
  if (!itemId) return { equipped: false, reason: 'empty_slot' };
  const item = ITEMS[itemId];
  if (!item || item.type === 'potion') {
    return { equipped: false, reason: 'not_equippable' };
  }

  const slotName = item.type;
  const previous = player.equipment[slotName] || null;
  player.equipment[slotName] = itemId;
  player.backpack[bagIndex] = previous;
  syncPlayerDerivedStats(player);

  return { equipped: true, slotName, itemId, swappedOut: previous };
}

export function usePotionOutsideCombat(run, slotIndex) {
  const itemId = run.player.potions[slotIndex];
  if (!itemId) return { used: false, reason: 'empty_slot' };
  const item = ITEMS[itemId];
  if (!item || item.type !== 'potion') return { used: false, reason: 'not_potion' };

  if (item.effect.instantHeal) {
    const healed = Math.min(run.player.maxHp - run.player.hp, item.effect.instantHeal);
    run.player.hp += healed;
    run.message = `Usaste ${item.name}: recuperas +${healed} HP.`;
  } else if (item.effect.regenAmount) {
    const immediate = item.effect.regenAmount * item.effect.regenTurns;
    const healed = Math.min(run.player.maxHp - run.player.hp, immediate);
    run.player.hp += healed;
    run.message = `Usaste ${item.name}: recuperas +${healed} HP.`;
  } else if (item.effect.purifySteps) {
    const purified = purifyCorruption(run.corruption, item.effect.purifySteps);
    run.corruption = purified.state;
    run.message = `Usaste ${item.name}: purificas la niebla (+${purified.stepsRestored} pasos).`;
  }

  run.player.potions[slotIndex] = null;
  run.emote = 'happy';
  return { used: true, itemId };
}
