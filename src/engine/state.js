import { CLASSES, getClassVariant, getDefaultHeroName } from '../data/classes.js';
import { ITEMS } from '../data/items.js';
import { createTimeState, formatHour, isNight } from './time.js';
import { createWorld } from './world.js';

export function createMetaState(saved = null) {
  if (saved && typeof saved === 'object') {
    return {
      knowledge: typeof saved.knowledge === 'number' ? saved.knowledge : 2,
      classLevels: {
        berserker: saved.classLevels?.berserker || 1,
        rogue: saved.classLevels?.rogue || 1,
      },
      victories: saved.victories || 0,
      runs: saved.runs || 0,
    };
  }
  return {
    knowledge: 2,
    classLevels: {
      berserker: 1,
      rogue: 1,
    },
    victories: 0,
    runs: 0,
  };
}

export function getUpgradeCost(level) {
  return level * 2;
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
  return {
    upgraded: true,
    newLevel: meta.classLevels[classId],
    cost,
  };
}

export function computePlayerStats(classId, level, equipment = {}, exhausted = false) {
  const cls = CLASSES[classId];
  if (!cls) throw new Error(`Clase desconocida: ${classId}`);

  const extraLevels = Math.max(0, level - 1);
  const stats = {
    maxHp: cls.baseStats.maxHp + cls.perLevel.maxHp * extraLevels,
    armor: cls.baseStats.armor + cls.perLevel.armor * extraLevels,
    attack: cls.baseStats.attack + cls.perLevel.attack * extraLevels,
    luck: cls.baseStats.luck + cls.perLevel.luck * extraLevels,
  };

  for (const itemId of Object.values(equipment)) {
    if (!itemId) continue;
    const item = ITEMS[itemId];
    if (!item || !item.stats) continue;
    if (item.stats.maxHp) stats.maxHp += item.stats.maxHp;
    if (item.stats.armor) stats.armor += item.stats.armor;
    if (item.stats.attack) stats.attack += item.stats.attack;
    if (item.stats.luck) stats.luck += item.stats.luck;
  }

  if (exhausted) {
    stats.attack = Math.max(1, stats.attack - 2);
  }

  return stats;
}

export function syncPlayerDerivedStats(player, exhausted = false) {
  const stats = computePlayerStats(player.classId, player.level, player.equipment, exhausted);
  const hpDiff = stats.maxHp - player.maxHp;
  player.maxHp = stats.maxHp;
  player.hp = Math.min(player.maxHp, Math.max(1, player.hp + Math.max(0, hpDiff)));
  player.armor = stats.armor;
  player.attack = stats.attack;
  player.luck = stats.luck;
  return player;
}

export function createRunState(meta, classId, seed = Date.now(), options = {}) {
  if (!CLASSES[classId]) throw new Error(`Clase desconocida: ${classId}`);
  const gender = options.gender === 'male' ? 'male' : 'female';
  const rawName = typeof options.heroName === 'string' ? options.heroName.trim().slice(0, 16) : '';
  const heroName = rawName || getDefaultHeroName(classId, gender);

  const level = meta.classLevels[classId] || 1;
  const equipment = {
    amulet: 'blood_amulet',
    armor: null,
    weapon: 'rusty_sword',
    ring: null,
  };
  const stats = computePlayerStats(classId, level, equipment, false);
  const time = createTimeState();
  const world = createWorld(seed);

  return {
    classId,
    gender,
    heroName,
    level,
    mode: 'explore', // 'explore' | 'combat' | 'victory' | 'defeat'
    emote: 'normal', // 'normal' | 'alert' | 'happy' | 'hurt'
    message: 'Explora el sendero hasta las Ruinas del Norte y derrota al Guardián.',
    time,
    world,
    combat: null,
    player: {
      classId,
      gender,
      heroName,
      level,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      armor: stats.armor,
      attack: stats.attack,
      luck: stats.luck,
      gold: 15,
      energy: time.energy,
      maxEnergy: time.maxEnergy,
      equipment,
      backpack: [null, null, null],
      potions: ['regen_potion', null],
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

export function equipFromBackpack(player, bagIndex, exhausted = false) {
  const itemId = player.backpack[bagIndex];
  if (!itemId) return { equipped: false, reason: 'empty_slot' };
  const item = ITEMS[itemId];
  if (!item || item.type === 'potion') {
    return { equipped: false, reason: 'not_equippable' };
  }

  const slotName = item.type; // weapon | armor | amulet | ring
  const previous = player.equipment[slotName] || null;
  player.equipment[slotName] = itemId;
  player.backpack[bagIndex] = previous;
  syncPlayerDerivedStats(player, exhausted);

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
  } else if (item.effect.restoreEnergy) {
    const before = run.time.energy;
    run.time.energy = Math.min(run.time.maxEnergy, run.time.energy + item.effect.restoreEnergy);
    run.player.energy = run.time.energy;
    syncPlayerDerivedStats(run.player, run.time.energy === 0);
    run.message = `Usaste ${item.name}: recuperas +${run.time.energy - before} de Energía.`;
  }

  run.player.potions[slotIndex] = null;
  run.emote = 'happy';
  return { used: true, itemId };
}

export function isRunNight(run) {
  return isNight(run.time.hour);
}

export function serializeRunState(run) {
  if (!run || (run.mode !== 'explore' && run.mode !== 'combat')) {
    return null;
  }
  return JSON.parse(JSON.stringify(run));
}

export function restoreRunState(saved) {
  if (!saved || typeof saved !== 'object') return null;
  if (!CLASSES[saved.classId]) return null;
  if (saved.mode !== 'explore' && saved.mode !== 'combat') return null;
  if (
    !saved.world ||
    !Array.isArray(saved.world.tiles) ||
    !Array.isArray(saved.world.fog) ||
    !saved.world.playerPos ||
    typeof saved.world.playerPos.x !== 'number' ||
    typeof saved.world.playerPos.y !== 'number'
  ) {
    return null;
  }
  if (!saved.time || typeof saved.time.day !== 'number' || typeof saved.time.hour !== 'number') {
    return null;
  }
  if (
    !saved.player ||
    typeof saved.player.hp !== 'number' ||
    saved.player.hp <= 0 ||
    typeof saved.player.luck !== 'number'
  ) {
    return null;
  }
  if (saved.mode === 'combat' && (!saved.combat || saved.combat.status !== 'active')) {
    return null;
  }

  const restored = JSON.parse(JSON.stringify(saved));
  restored.gender = restored.gender === 'male' ? 'male' : 'female';
  restored.player.gender = restored.gender;
  restored.heroName =
    typeof restored.heroName === 'string' && restored.heroName.trim()
      ? restored.heroName.trim()
      : getDefaultHeroName(restored.classId, restored.gender);
  restored.player.heroName = restored.heroName;

  syncPlayerDerivedStats(restored.player, restored.time.energy === 0);
  return restored;
}

export function getRunSummary(run) {
  if (!run || !CLASSES[run.classId] || !run.time || !run.player) return null;
  const variant = getClassVariant(run.classId, run.gender);
  return {
    classId: run.classId,
    classTitle: variant.classTitle,
    gender: run.gender || 'female',
    heroName: run.heroName || variant.defaultName,
    level: run.level || run.player.level || 1,
    day: run.time.day,
    maxDays: run.time.maxDays,
    hourFormatted: formatHour(run.time.hour),
    hp: run.player.hp,
    maxHp: run.player.maxHp,
  };
}
