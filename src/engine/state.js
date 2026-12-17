import { AREA_KEYS, AREA_ORDER } from '../data/areas.js';
import { CARDS, getStarterDeckForClass, rollBoosterPackCards, rollCardPackChoices } from '../data/cards.js';
import { CLASSES, getDefaultHeroName } from '../data/classes.js';
import { getItemData, getItemSellPrice, getWeaponUpgradeInfo } from '../data/items.js';
import {
  createCorruptionState,
  getMaxStepsForAdaptation,
  purifyCorruption,
} from './corruption.js';
import { createWorld, populateWorldEncounters } from './world.js';

export const BACKPACK_SIZE = 12;
export const QUICK_POTION_SLOTS = 2;
export const EQUIPMENT_SLOTS = ['amulet', 'armor', 'weapon', 'ring'];
export const MIN_DECK_SIZE = 10;
export const MAX_DECK_SIZE = 16;
export const MAX_CARD_COPIES = 3;
export const SHRINE_PURGE_GOLD_REWARD = 18;
export const SHRINE_PURGE_KNOWLEDGE_REWARD = 1;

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

function normalizeKeysList(raw) {
  if (!Array.isArray(raw)) return [];
  const valid = new Set();
  for (const id of raw) {
    if (typeof id === 'string' && AREA_KEYS[id]) valid.add(id);
  }
  return [...valid];
}

function normalizeUnlockedAreas(raw) {
  const valid = new Set([1]);
  if (Array.isArray(raw)) {
    for (const id of raw) {
      const n = Number(id);
      if (AREA_ORDER.includes(n)) valid.add(n);
    }
  }
  return [...valid].sort((a, b) => a - b);
}

function countDeckCards(deck) {
  const counts = {};
  for (const id of deck) {
    if (!CARDS[id]) continue;
    counts[id] = (counts[id] || 0) + 1;
  }
  return counts;
}

function buildStarterCollection() {
  const counts = {};
  for (const classId of ['berserker', 'rogue']) {
    const classCounts = countDeckCards(getStarterDeckForClass(classId));
    for (const [id, n] of Object.entries(classCounts)) {
      counts[id] = Math.max(counts[id] || 0, n);
    }
  }
  return counts;
}

function normalizeClassDeck(rawDeck, classId) {
  if (!Array.isArray(rawDeck)) return getStarterDeckForClass(classId);
  const valid = rawDeck.filter((id) => typeof id === 'string' && Boolean(CARDS[id]));
  if (valid.length < MIN_DECK_SIZE) return getStarterDeckForClass(classId);
  return valid.slice(0, MAX_DECK_SIZE);
}

function normalizeCollectionAndDecks(savedCollection, savedDecks) {
  const classDecks = {
    berserker: normalizeClassDeck(savedDecks?.berserker, 'berserker'),
    rogue: normalizeClassDeck(savedDecks?.rogue, 'rogue'),
  };

  const collection = buildStarterCollection();
  if (savedCollection && typeof savedCollection === 'object') {
    for (const [id, rawVal] of Object.entries(savedCollection)) {
      if (!CARDS[id]) continue;
      const n = Math.min(9, Math.max(0, Math.floor(Number(rawVal) || 0)));
      if (n > 0) {
        collection[id] = Math.max(collection[id] || 0, n);
      }
    }
  }

  for (const classId of ['berserker', 'rogue']) {
    const deckCounts = countDeckCards(classDecks[classId]);
    for (const [id, n] of Object.entries(deckCounts)) {
      collection[id] = Math.min(9, Math.max(collection[id] || 0, n));
    }
  }

  return { cardCollection: collection, classDecks };
}

export function createMetaState(saved = null) {
  if (saved && typeof saved === 'object') {
    const { cardCollection, classDecks } = normalizeCollectionAndDecks(
      saved.cardCollection,
      saved.classDecks
    );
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
      keys: normalizeKeysList(saved.keys),
      unlockedAreas: normalizeUnlockedAreas(saved.unlockedAreas),
      defeatedBosses: Array.isArray(saved.defeatedBosses)
        ? [...new Set(saved.defeatedBosses.filter((id) => typeof id === 'string'))]
        : [],
      cardCollection,
      classDecks,
    };
  }
  const { cardCollection, classDecks } = normalizeCollectionAndDecks(null, null);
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
    keys: [],
    unlockedAreas: [1],
    defeatedBosses: [],
    cardCollection,
    classDecks,
  };
}

export function getActiveDeck(meta, classId = 'berserker') {
  const safeClass = classId === 'rogue' ? 'rogue' : 'berserker';
  const deck = meta?.classDecks?.[safeClass];
  if (Array.isArray(deck) && deck.length >= MIN_DECK_SIZE) {
    return [...deck];
  }
  return getStarterDeckForClass(safeClass);
}

export function getCardCollectionCounts(meta) {
  if (!meta?.cardCollection || typeof meta.cardCollection !== 'object') {
    return buildStarterCollection();
  }
  return { ...meta.cardCollection };
}

export function addCardToCollection(meta, cardId, { autoAddToClassId = null } = {}) {
  if (!meta || !CARDS[cardId]) return { added: false, reason: 'invalid_card' };
  if (!meta.cardCollection || typeof meta.cardCollection !== 'object') {
    meta.cardCollection = buildStarterCollection();
  }
  const prevOwned = Math.max(0, Number(meta.cardCollection[cardId]) || 0);
  const nextOwned = Math.min(9, prevOwned + 1);
  meta.cardCollection[cardId] = nextOwned;

  let addedToDeck = false;
  if (autoAddToClassId) {
    const safeClass = autoAddToClassId === 'rogue' ? 'rogue' : 'berserker';
    if (!meta.classDecks) meta.classDecks = {};
    if (!Array.isArray(meta.classDecks[safeClass])) {
      meta.classDecks[safeClass] = getStarterDeckForClass(safeClass);
    }
    const deck = meta.classDecks[safeClass];
    const inDeckCount = deck.filter((id) => id === cardId).length;
    if (deck.length < MAX_DECK_SIZE && inDeckCount < MAX_CARD_COPIES && inDeckCount < nextOwned) {
      deck.push(cardId);
      addedToDeck = true;
    }
  }

  return {
    added: true,
    cardId,
    ownedCount: nextOwned,
    addedToDeck,
    deckSize: autoAddToClassId ? getActiveDeck(meta, autoAddToClassId).length : null,
  };
}

export function addCardToDeck(meta, classId, cardId) {
  if (!meta || !CARDS[cardId]) return { ok: false, reason: 'invalid_card' };
  const safeClass = classId === 'rogue' ? 'rogue' : 'berserker';
  if (!meta.classDecks) meta.classDecks = {};
  if (!Array.isArray(meta.classDecks[safeClass])) {
    meta.classDecks[safeClass] = getStarterDeckForClass(safeClass);
  }
  const deck = meta.classDecks[safeClass];
  if (deck.length >= MAX_DECK_SIZE) {
    return { ok: false, reason: 'deck_full', deckSize: deck.length };
  }
  const owned = Math.max(0, Number(meta.cardCollection?.[cardId]) || 0);
  const inDeck = deck.filter((id) => id === cardId).length;
  if (inDeck >= owned) {
    return { ok: false, reason: 'no_spare_copy', deckSize: deck.length };
  }
  if (inDeck >= MAX_CARD_COPIES) {
    return { ok: false, reason: 'max_copies', deckSize: deck.length };
  }
  deck.push(cardId);
  return { ok: true, deckSize: deck.length };
}

export function removeCardFromDeck(meta, classId, cardId) {
  if (!meta || !CARDS[cardId]) return { ok: false, reason: 'invalid_card' };
  const safeClass = classId === 'rogue' ? 'rogue' : 'berserker';
  if (!meta.classDecks) meta.classDecks = {};
  if (!Array.isArray(meta.classDecks[safeClass])) {
    meta.classDecks[safeClass] = getStarterDeckForClass(safeClass);
  }
  const deck = meta.classDecks[safeClass];
  if (deck.length <= MIN_DECK_SIZE) {
    return { ok: false, reason: 'deck_min_size', deckSize: deck.length };
  }
  const idx = deck.lastIndexOf(cardId);
  if (idx === -1) {
    return { ok: false, reason: 'not_in_deck', deckSize: deck.length };
  }
  deck.splice(idx, 1);
  return { ok: true, deckSize: deck.length };
}

export function resetDeckToStarter(meta, classId) {
  if (!meta) return { ok: false };
  const safeClass = classId === 'rogue' ? 'rogue' : 'berserker';
  if (!meta.classDecks) meta.classDecks = {};
  meta.classDecks[safeClass] = getStarterDeckForClass(safeClass);
  return { ok: true, deckSize: meta.classDecks[safeClass].length };
}

export function setActiveDeck(meta, classId, nextDeck) {
  if (!meta || !Array.isArray(nextDeck)) return { ok: false, reason: 'invalid_deck' };
  if (nextDeck.length < MIN_DECK_SIZE) {
    return { ok: false, reason: 'deck_min_size', deckSize: nextDeck.length };
  }
  if (nextDeck.length > MAX_DECK_SIZE) {
    return { ok: false, reason: 'deck_full', deckSize: nextDeck.length };
  }

  const counts = {};
  for (const cardId of nextDeck) {
    if (!CARDS[cardId]) return { ok: false, reason: 'invalid_card', cardId };
    counts[cardId] = (counts[cardId] || 0) + 1;
    if (counts[cardId] > MAX_CARD_COPIES) {
      return { ok: false, reason: 'max_copies', cardId };
    }
    const owned = Math.max(0, Number(meta.cardCollection?.[cardId]) || 0);
    if (counts[cardId] > owned) {
      return { ok: false, reason: 'no_spare_copy', cardId };
    }
  }

  const safeClass = classId === 'rogue' ? 'rogue' : 'berserker';
  if (!meta.classDecks) meta.classDecks = {};
  meta.classDecks[safeClass] = [...nextDeck];
  return { ok: true, deckSize: nextDeck.length };
}

export function transmuteCardInDeck(
  meta,
  classId,
  cardId,
  { mode = 'purge', replacementCardId = null, rng = Math.random } = {}
) {
  if (!meta || !CARDS[cardId]) return { ok: false, reason: 'invalid_card' };
  const safeClass = classId === 'rogue' ? 'rogue' : 'berserker';
  if (!meta.classDecks) meta.classDecks = {};
  if (!Array.isArray(meta.classDecks[safeClass])) {
    meta.classDecks[safeClass] = getStarterDeckForClass(safeClass);
  }
  const deck = meta.classDecks[safeClass];
  const idx = deck.lastIndexOf(cardId);
  if (idx === -1) {
    return { ok: false, reason: 'not_in_deck', deckSize: deck.length };
  }

  if (mode === 'purge') {
    if (deck.length <= MIN_DECK_SIZE) {
      return { ok: false, reason: 'deck_min_size', deckSize: deck.length };
    }
    deck.splice(idx, 1);
    return {
      ok: true,
      mode: 'purge',
      removedCardId: cardId,
      goldReward: SHRINE_PURGE_GOLD_REWARD,
      knowledgeReward: SHRINE_PURGE_KNOWLEDGE_REWARD,
      deckSize: deck.length,
    };
  }

  if (mode === 'transmute') {
    const remainingCounts = {};
    deck.forEach((id, i) => {
      if (i === idx || !CARDS[id]) return;
      remainingCounts[id] = (remainingCounts[id] || 0) + 1;
    });

    let targetId = null;
    if (
      replacementCardId &&
      CARDS[replacementCardId] &&
      replacementCardId !== cardId &&
      (remainingCounts[replacementCardId] || 0) < MAX_CARD_COPIES
    ) {
      targetId = replacementCardId;
    } else {
      let candidates = Object.keys(CARDS).filter(
        (id) => id !== cardId && (remainingCounts[id] || 0) < MAX_CARD_COPIES
      );
      if (candidates.length === 0) {
        candidates = Object.keys(CARDS).filter((id) => id !== cardId);
      }
      targetId = candidates[Math.floor(rng() * candidates.length)] || cardId;
    }

    deck[idx] = targetId;
    if (!meta.cardCollection || typeof meta.cardCollection !== 'object') {
      meta.cardCollection = buildStarterCollection();
    }
    const newCount = deck.filter((id) => id === targetId).length;
    meta.cardCollection[targetId] = Math.min(
      9,
      Math.max(Number(meta.cardCollection?.[targetId]) || 0, newCount)
    );

    return {
      ok: true,
      mode: 'transmute',
      removedCardId: cardId,
      addedCardId: targetId,
      deckSize: deck.length,
    };
  }

  return { ok: false, reason: 'invalid_mode', deckSize: deck.length };
}

export function recordBossDefeated(meta, bossId) {
  if (!meta || !bossId) return false;
  if (!Array.isArray(meta.defeatedBosses)) meta.defeatedBosses = [];
  if (meta.defeatedBosses.includes(bossId)) return false;
  meta.defeatedBosses.push(bossId);
  return true;
}

export function grantAreaKey(meta, keyId) {
  if (!meta || !AREA_KEYS[keyId]) return { granted: false, reason: 'unknown_key' };
  if (!Array.isArray(meta.keys)) meta.keys = [];
  if (meta.keys.includes(keyId)) return { granted: false, reason: 'already_owned', keyId };
  meta.keys.push(keyId);
  return { granted: true, keyId, keyName: AREA_KEYS[keyId].name };
}

export function unlockArea(meta, areaId) {
  const num = Number(areaId);
  if (!meta || !AREA_ORDER.includes(num)) return { unlocked: false, reason: 'invalid_area' };
  if (!Array.isArray(meta.unlockedAreas)) meta.unlockedAreas = [1];
  if (meta.unlockedAreas.includes(num)) return { unlocked: false, reason: 'already_unlocked', areaId: num };
  meta.unlockedAreas = normalizeUnlockedAreas([...meta.unlockedAreas, num]);
  return { unlocked: true, areaId: num };
}

// Curva equilibrada de Taberna: Nv1->2: 4, Nv2->3: 9, Nv3->4: 15, Nv4->5: 22, Nv5->6: 30, Nv6->7: 39
export function getUpgradeCost(level) {
  const lv = Math.max(1, level);
  return lv * 4 + Math.floor(((lv - 1) * lv) / 2);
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
    const item = getItemData(itemId);
    if (!item || !item.stats) continue;
    if (item.stats.maxHp) stats.maxHp += item.stats.maxHp;
    if (item.stats.armor) stats.armor += item.stats.armor;
    if (item.stats.attack) stats.attack += item.stats.attack;
    if (item.stats.luck) stats.luck += item.stats.luck;
    if (item.stats.adaptation) stats.adaptation += item.stats.adaptation;
  }

  stats.maxHp = Math.max(10, stats.maxHp);
  stats.armor = Math.max(0, stats.armor);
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

export function createInitialInventory() {
  return {
    gold: 15,
    equipment: {
      amulet: 'blood_amulet',
      armor: null,
      weapon: 'rusty_sword',
      ring: null,
    },
    backpack: Array.from({ length: BACKPACK_SIZE }, () => null),
    potions: ['regen_potion', 'incense_flask'],
  };
}

export function normalizeInventory(saved) {
  if (!saved || typeof saved !== 'object') {
    return createInitialInventory();
  }

  const gold =
    typeof saved.gold === 'number' && Number.isFinite(saved.gold) && saved.gold >= 0
      ? Math.floor(saved.gold)
      : 15;

  const equipment = {};
  for (const slotName of EQUIPMENT_SLOTS) {
    const candidate = saved.equipment?.[slotName];
    const item = typeof candidate === 'string' ? getItemData(candidate) : null;
    equipment[slotName] = item && item.type === slotName ? item.ref : null;
  }

  const backpack = Array.from({ length: BACKPACK_SIZE }, (_, idx) => {
    const candidate = Array.isArray(saved.backpack) ? saved.backpack[idx] : null;
    const item = typeof candidate === 'string' ? getItemData(candidate) : null;
    return item ? item.ref : null;
  });

  const potions = Array.from({ length: QUICK_POTION_SLOTS }, (_, idx) => {
    const candidate = Array.isArray(saved.potions) ? saved.potions[idx] : null;
    const item = typeof candidate === 'string' ? getItemData(candidate) : null;
    return item && item.type === 'potion' ? item.ref : null;
  });

  return {
    gold,
    equipment,
    backpack,
    potions,
  };
}

export function extractInventoryFromPlayer(player) {
  if (!player || typeof player !== 'object') {
    return createInitialInventory();
  }
  return normalizeInventory({
    gold: player.gold,
    equipment: player.equipment,
    backpack: player.backpack,
    potions: player.potions,
  });
}

export function countBackpackItems(backpack) {
  if (!Array.isArray(backpack)) return 0;
  return backpack.filter((id) => Boolean(id)).length;
}

export function createRunState(meta, classId, seedOrWorld = Date.now(), options = {}) {
  if (!CLASSES[classId]) throw new Error(`Clase desconocida: ${classId}`);
  const gender = options.gender === 'male' ? 'male' : 'female';
  const rawName = typeof options.heroName === 'string' ? options.heroName.trim().slice(0, 16) : '';
  const heroName = rawName || getDefaultHeroName(classId, gender);

  const level = meta.classLevels[classId] || 1;
  const statPoints = normalizeStatPoints(meta.statPoints?.[classId]);
  const inv = options.inventory ? normalizeInventory(options.inventory) : createInitialInventory();
  const stats = computePlayerStats(classId, statPoints, inv.equipment);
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
    const areaId = Number(options.areaId) || 1;
    world = createWorld(seed, options.encounterSeed ?? (seed ^ 0x9e3779b9), areaId);
  }

  return {
    classId,
    gender,
    heroName,
    level,
    areaId: world.areaId || 1,
    mode: 'explore',
    emote: 'normal',
    campfireBlessing: null,
    message: 'Exploras el Mundo Abierto de Dark Adre. Las Piedras de Senda permiten viaje rápido gratis.',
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
      gold: inv.gold,
      equipment: inv.equipment,
      backpack: inv.backpack,
      potions: inv.potions,
    },
  };
}

export function addItem(player, itemId) {
  const item = getItemData(itemId);
  if (!item) return { added: false, reason: 'unknown_item' };

  if (item.type === 'potion') {
    const slot = player.potions.findIndex((s) => s === null);
    if (slot !== -1) {
      player.potions[slot] = item.ref;
      return { added: true, container: 'potions', slot };
    }
  }

  const bagSlot = player.backpack.findIndex((s) => s === null);
  if (bagSlot !== -1) {
    player.backpack[bagSlot] = item.ref;
    return { added: true, container: 'backpack', slot: bagSlot };
  }

  return { added: false, reason: 'inventory_full' };
}

export function equipFromBackpack(target, bagIndex) {
  if (!target || !Array.isArray(target.backpack) || bagIndex < 0 || bagIndex >= target.backpack.length) {
    return { equipped: false, reason: 'invalid_slot' };
  }
  const itemId = target.backpack[bagIndex];
  if (!itemId) return { equipped: false, reason: 'empty_slot' };
  const item = getItemData(itemId);
  if (!item || item.type === 'potion') {
    return { equipped: false, reason: 'not_equippable' };
  }

  const slotName = item.type;
  const previous = target.equipment[slotName] || null;
  target.equipment[slotName] = item.ref;
  target.backpack[bagIndex] = previous;
  if (target.classId) {
    syncPlayerDerivedStats(target);
  }

  return { equipped: true, slotName, itemId: item.ref, swappedOut: previous };
}

export function unequipItem(target, slotName) {
  if (!target || !EQUIPMENT_SLOTS.includes(slotName)) {
    return { unequipped: false, reason: 'invalid_slot' };
  }
  const itemId = target.equipment?.[slotName];
  if (!itemId) {
    return { unequipped: false, reason: 'empty_slot' };
  }
  const bagIndex = target.backpack.findIndex((s) => s === null);
  if (bagIndex === -1) {
    return { unequipped: false, reason: 'backpack_full' };
  }

  target.equipment[slotName] = null;
  target.backpack[bagIndex] = itemId;
  if (target.classId) {
    syncPlayerDerivedStats(target);
  }

  return { unequipped: true, slotName, itemId, bagIndex };
}

export function movePotionToQuickSlot(target, bagIndex, quickSlotIndex) {
  if (
    !target ||
    !Array.isArray(target.backpack) ||
    !Array.isArray(target.potions) ||
    bagIndex < 0 ||
    bagIndex >= target.backpack.length ||
    quickSlotIndex < 0 ||
    quickSlotIndex >= target.potions.length
  ) {
    return { moved: false, reason: 'invalid_slot' };
  }

  const itemId = target.backpack[bagIndex];
  if (!itemId) return { moved: false, reason: 'empty_slot' };
  const item = getItemData(itemId);
  if (!item || item.type !== 'potion') {
    return { moved: false, reason: 'not_potion' };
  }

  const swappedOut = target.potions[quickSlotIndex] || null;
  target.potions[quickSlotIndex] = itemId;
  target.backpack[bagIndex] = swappedOut;

  return { moved: true, itemId, swappedOut, quickSlotIndex, bagIndex };
}

export function moveQuickSlotToBackpack(target, quickSlotIndex) {
  if (
    !target ||
    !Array.isArray(target.backpack) ||
    !Array.isArray(target.potions) ||
    quickSlotIndex < 0 ||
    quickSlotIndex >= target.potions.length
  ) {
    return { moved: false, reason: 'invalid_slot' };
  }

  const itemId = target.potions[quickSlotIndex];
  if (!itemId) return { moved: false, reason: 'empty_slot' };

  const emptyIdx = target.backpack.findIndex((s) => s === null);
  if (emptyIdx === -1) {
    return { moved: false, reason: 'backpack_full' };
  }

  target.backpack[emptyIdx] = itemId;
  target.potions[quickSlotIndex] = null;

  return { moved: true, itemId, bagIndex: emptyIdx, quickSlotIndex };
}

export function discardBackpackItem(target, bagIndex) {
  if (!target || !Array.isArray(target.backpack) || bagIndex < 0 || bagIndex >= target.backpack.length) {
    return { discarded: false, reason: 'invalid_slot' };
  }
  const itemId = target.backpack[bagIndex];
  if (!itemId) return { discarded: false, reason: 'empty_slot' };
  target.backpack[bagIndex] = null;
  return { discarded: true, itemId };
}

export function discardQuickPotion(target, quickSlotIndex) {
  if (!target || !Array.isArray(target.potions) || quickSlotIndex < 0 || quickSlotIndex >= target.potions.length) {
    return { discarded: false, reason: 'invalid_slot' };
  }
  const itemId = target.potions[quickSlotIndex];
  if (!itemId) return { discarded: false, reason: 'empty_slot' };
  target.potions[quickSlotIndex] = null;
  return { discarded: true, itemId };
}

export function upgradeWeaponInInventory(inventory, container, key) {
  if (!inventory || typeof inventory !== 'object') {
    return { upgraded: false, reason: 'invalid_inventory' };
  }

  let ref = null;
  if (container === 'equipment' && key === 'weapon') {
    ref = inventory.equipment?.weapon || null;
  } else if (container === 'backpack') {
    const idx = Number(key);
    if (!Number.isInteger(idx) || idx < 0 || !Array.isArray(inventory.backpack) || idx >= inventory.backpack.length) {
      return { upgraded: false, reason: 'invalid_slot' };
    }
    ref = inventory.backpack[idx];
  } else {
    return { upgraded: false, reason: 'invalid_slot' };
  }

  if (!ref) return { upgraded: false, reason: 'empty_slot' };
  const info = getWeaponUpgradeInfo(ref);
  if (!info.canUpgrade) {
    return { upgraded: false, reason: info.reason, info };
  }
  if ((inventory.gold || 0) < info.cost) {
    return { upgraded: false, reason: 'insufficient_gold', cost: info.cost };
  }

  inventory.gold -= info.cost;
  if (container === 'equipment') {
    inventory.equipment.weapon = info.nextRef;
  } else {
    inventory.backpack[Number(key)] = info.nextRef;
  }

  if (inventory.classId) {
    syncPlayerDerivedStats(inventory);
  }

  return {
    upgraded: true,
    prevRef: ref,
    nextRef: info.nextRef,
    newLevel: info.nextLevel,
    cost: info.cost,
    itemName: info.nextName,
  };
}

export function sellItemFromInventory(inventory, container, index) {
  if (!inventory || typeof inventory !== 'object') {
    return { sold: false, reason: 'invalid_inventory' };
  }
  if (container === 'equipment') {
    return { sold: false, reason: 'must_unequip_first' };
  }
  if (container !== 'backpack' && container !== 'potions') {
    return { sold: false, reason: 'invalid_container' };
  }

  const list = inventory[container];
  const idx = Number(index);
  if (!Array.isArray(list) || !Number.isInteger(idx) || idx < 0 || idx >= list.length) {
    return { sold: false, reason: 'invalid_slot' };
  }

  const ref = list[idx];
  if (!ref) return { sold: false, reason: 'empty_slot' };

  const item = getItemData(ref);
  if (!item) return { sold: false, reason: 'unknown_item' };

  const price = getItemSellPrice(ref);
  list[idx] = null;
  inventory.gold = (inventory.gold || 0) + price;

  return {
    sold: true,
    itemId: item.ref,
    itemName: item.name,
    price,
    newGold: inventory.gold,
  };
}

export function buyShopItem(inventory, itemId, price) {
  if (!inventory || typeof inventory !== 'object') {
    return { bought: false, reason: 'invalid_inventory' };
  }
  const item = getItemData(itemId);
  if (!item) return { bought: false, reason: 'unknown_item' };
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return { bought: false, reason: 'invalid_price' };
  }

  if ((inventory.gold || 0) < price) {
    return { bought: false, reason: 'insufficient_gold', cost: price };
  }

  const added = addItem(inventory, item.ref);
  if (!added.added) {
    return { bought: false, reason: 'inventory_full' };
  }

  inventory.gold -= price;
  return {
    bought: true,
    itemId: item.ref,
    itemName: item.name,
    price,
    container: added.container,
    slot: added.slot,
    newGold: inventory.gold,
  };
}

export function buyCardSingle(
  inventory,
  meta,
  classId,
  cardId,
  price,
  { autoAddToDeck = true } = {}
) {
  if (!inventory || typeof inventory !== 'object' || !meta) {
    return { bought: false, reason: 'invalid_state' };
  }
  const card = CARDS[cardId];
  if (!card) return { bought: false, reason: 'unknown_card' };
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return { bought: false, reason: 'invalid_price' };
  }
  if ((inventory.gold || 0) < price) {
    return { bought: false, reason: 'insufficient_gold', cost: price };
  }
  const prevOwned = Math.max(0, Number(meta.cardCollection?.[cardId]) || 0);
  if (prevOwned >= 9) {
    return { bought: false, reason: 'max_owned' };
  }

  inventory.gold -= price;
  const colRes = addCardToCollection(meta, cardId, {
    autoAddToClassId: autoAddToDeck ? classId : null,
  });

  return {
    bought: true,
    cardId,
    cardName: card.name,
    price,
    newGold: inventory.gold,
    ownedCount: colRes.ownedCount,
    addedToDeck: colRes.addedToDeck,
    deckSize: colRes.deckSize,
  };
}

export function buyCardPack(inventory, poolKeyOrPack, price, rng = Math.random) {
  if (!inventory || typeof inventory !== 'object') {
    return { bought: false, reason: 'invalid_inventory' };
  }
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) {
    return { bought: false, reason: 'invalid_price' };
  }
  if ((inventory.gold || 0) < price) {
    return { bought: false, reason: 'insufficient_gold', cost: price };
  }

  inventory.gold -= price;
  const isBoosterObj =
    poolKeyOrPack && typeof poolKeyOrPack === 'object' && poolKeyOrPack.weights;
  const cardIds = isBoosterObj
    ? rollBoosterPackCards(poolKeyOrPack, 3, rng)
    : rollCardPackChoices(poolKeyOrPack, 3, rng);
  return {
    bought: true,
    poolKey: isBoosterObj ? poolKeyOrPack.id : poolKeyOrPack,
    price,
    newGold: inventory.gold,
    cardIds,
  };
}

function isValidSlotLoc(target, loc) {
  if (!target || !loc || typeof loc !== 'object') return false;
  if (loc.container === 'equipment') {
    return EQUIPMENT_SLOTS.includes(loc.key) && target.equipment && typeof target.equipment === 'object';
  }
  if (loc.container === 'backpack') {
    const idx = Number(loc.key);
    return Number.isInteger(idx) && Array.isArray(target.backpack) && idx >= 0 && idx < target.backpack.length;
  }
  if (loc.container === 'potions') {
    const idx = Number(loc.key);
    return Number.isInteger(idx) && Array.isArray(target.potions) && idx >= 0 && idx < target.potions.length;
  }
  return false;
}

function readSlotRef(target, loc) {
  if (!isValidSlotLoc(target, loc)) return undefined;
  if (loc.container === 'equipment') return target.equipment[loc.key] || null;
  return target[loc.container][Number(loc.key)] || null;
}

function writeSlotRef(target, loc, ref) {
  if (!isValidSlotLoc(target, loc)) return;
  if (loc.container === 'equipment') {
    target.equipment[loc.key] = ref || null;
  } else {
    target[loc.container][Number(loc.key)] = ref || null;
  }
}

export function canDropInventorySlot(target, from, to) {
  if (!isValidSlotLoc(target, from) || !isValidSlotLoc(target, to)) {
    return { ok: false, reason: 'invalid_slot' };
  }
  if (from.container === to.container && String(from.key) === String(to.key)) {
    return { ok: false, reason: 'same_slot' };
  }

  const sourceRef = readSlotRef(target, from);
  const sourceItem = sourceRef ? getItemData(sourceRef) : null;
  if (!sourceItem) {
    return { ok: false, reason: 'empty_source' };
  }

  const destRef = readSlotRef(target, to);
  const destItem = destRef ? getItemData(destRef) : null;

  if (to.container === 'equipment') {
    if (from.container === 'potions' || sourceItem.type !== to.key) {
      return { ok: false, reason: 'type_mismatch' };
    }
    return { ok: true };
  }

  if (to.container === 'potions') {
    if (sourceItem.type !== 'potion') {
      return { ok: false, reason: 'not_potion' };
    }
    return { ok: true };
  }

  // Destino: backpack
  if (from.container === 'equipment' && destItem && destItem.type !== from.key) {
    return { ok: false, reason: 'type_mismatch' };
  }
  if (from.container === 'potions' && destItem && destItem.type !== 'potion') {
    return { ok: false, reason: 'not_potion' };
  }

  return { ok: true };
}

export function moveInventorySlot(target, from, to) {
  const check = canDropInventorySlot(target, from, to);
  if (!check.ok) {
    return { moved: false, reason: check.reason };
  }

  const sourceRef = readSlotRef(target, from);
  const destRef = readSlotRef(target, to);

  writeSlotRef(target, to, sourceRef);
  writeSlotRef(target, from, destRef);

  const equipmentChanged = from.container === 'equipment' || to.container === 'equipment';
  if (equipmentChanged && target.classId) {
    syncPlayerDerivedStats(target);
  }

  return {
    moved: true,
    from,
    to,
    itemId: sourceRef,
    swappedId: destRef || null,
    equipmentChanged,
  };
}

const SORT_TYPE_ORDER = {
  weapon: 0,
  armor: 1,
  amulet: 2,
  ring: 3,
  potion: 4,
};

const SORT_RARITY_ORDER = {
  cursed: 0,
  epic: 1,
  rare: 2,
  uncommon: 3,
  common: 4,
};

export function sortBackpack(target) {
  if (!target || !Array.isArray(target.backpack)) {
    return { sorted: false, reason: 'invalid_inventory' };
  }

  const items = target.backpack.filter((ref) => Boolean(getItemData(ref)));
  items.sort((refA, refB) => {
    const a = getItemData(refA);
    const b = getItemData(refB);
    const typeDiff = (SORT_TYPE_ORDER[a.type] ?? 9) - (SORT_TYPE_ORDER[b.type] ?? 9);
    if (typeDiff !== 0) return typeDiff;
    const rarityDiff =
      (SORT_RARITY_ORDER[a.rarityKey] ?? 9) - (SORT_RARITY_ORDER[b.rarityKey] ?? 9);
    if (rarityDiff !== 0) return rarityDiff;
    const lvlDiff = (b.upgradeLevel || 0) - (a.upgradeLevel || 0);
    if (lvlDiff !== 0) return lvlDiff;
    return a.name.localeCompare(b.name, 'es');
  });

  const size = target.backpack.length || BACKPACK_SIZE;
  target.backpack = Array.from({ length: size }, (_, idx) => items[idx] || null);
  return { sorted: true, count: items.length };
}

export function usePotionOutsideCombat(run, slotIndex, source = 'potions') {
  const container = source === 'backpack' ? run.player.backpack : run.player.potions;
  if (!Array.isArray(container) || slotIndex < 0 || slotIndex >= container.length) {
    return { used: false, reason: 'invalid_slot' };
  }
  const itemId = container[slotIndex];
  if (!itemId) return { used: false, reason: 'empty_slot' };
  const item = getItemData(itemId);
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

  container[slotIndex] = null;
  run.emote = 'happy';
  return { used: true, itemId };
}
