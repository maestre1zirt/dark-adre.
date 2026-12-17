import { CLASSES, getClassVariant, getDefaultHeroName, getHeroPortrait } from '../data/classes.js';
import { createMetaState, getActiveDeck, normalizeInventory } from './state.js';
import { getExploredPercent, restoreWorldMap, serializeWorldMap } from './world.js';

export const SLOT_COUNT = 3;
export const SLOTS_STORAGE_KEY = 'dark_adre_slots_v1';
export const LEGACY_STORAGE_KEYS = ['dark_adre_meta_v1', 'dark_adre_run_v1'];

export function createEmptySlots() {
  return Array.from({ length: SLOT_COUNT }, () => null);
}

export function validateSlotEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  if (!CLASSES[entry.classId]) return null;

  const gender = entry.gender === 'male' ? 'male' : 'female';
  const rawName = typeof entry.heroName === 'string' ? entry.heroName.trim().slice(0, 16) : '';
  const heroName = rawName || getDefaultHeroName(entry.classId, gender);

  if (!entry.meta || typeof entry.meta !== 'object') return null;
  const meta = createMetaState(entry.meta);
  if (meta.knowledge < 0 || meta.victories < 0 || meta.runs < 0) return null;

  const savedAt =
    typeof entry.savedAt === 'string' && !Number.isNaN(Date.parse(entry.savedAt))
      ? entry.savedAt
      : new Date(0).toISOString();

  const worlds = {};
  if (entry.worlds && typeof entry.worlds === 'object') {
    for (const [k, w] of Object.entries(entry.worlds)) {
      const restored = w ? restoreWorldMap(w) : null;
      if (restored) worlds[Number(k)] = restored;
    }
  }
  const legacyWorld = entry.world ? restoreWorldMap(entry.world) : null;
  if (legacyWorld && !worlds[legacyWorld.areaId || 1]) {
    worlds[legacyWorld.areaId || 1] = legacyWorld;
  }
  const world = worlds[1] || legacyWorld || Object.values(worlds)[0] || null;
  const inventory = normalizeInventory(entry.inventory);

  return {
    heroName,
    classId: entry.classId,
    gender,
    meta,
    world,
    worlds,
    inventory,
    savedAt,
  };
}

export function parseSlots(raw) {
  let parsed = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return createEmptySlots();
    }
  }
  if (!Array.isArray(parsed)) return createEmptySlots();

  return Array.from({ length: SLOT_COUNT }, (_, idx) => validateSlotEntry(parsed[idx] || null));
}

export function buildSlotEntry(
  { heroName, classId, gender, meta, world = null, worlds = null, inventory = null },
  nowIso = new Date().toISOString()
) {
  if (!CLASSES[classId]) throw new Error(`Clase desconocida: ${classId}`);
  const safeGender = gender === 'male' ? 'male' : 'female';
  const safeName =
    typeof heroName === 'string' && heroName.trim()
      ? heroName.trim().slice(0, 16)
      : getDefaultHeroName(classId, safeGender);

  const serializedWorlds = {};
  if (worlds && typeof worlds === 'object') {
    for (const [k, w] of Object.entries(worlds)) {
      const ser = w ? serializeWorldMap(w) : null;
      if (ser) serializedWorlds[Number(k)] = ser;
    }
  }
  const serializedPrimary = world ? serializeWorldMap(world) : null;
  if (serializedPrimary && !serializedWorlds[serializedPrimary.areaId || 1]) {
    serializedWorlds[serializedPrimary.areaId || 1] = serializedPrimary;
  }

  return {
    heroName: safeName,
    classId,
    gender: safeGender,
    meta: createMetaState(meta),
    world: serializedWorlds[1] || serializedPrimary || null,
    worlds: serializedWorlds,
    inventory: normalizeInventory(inventory),
    savedAt: nowIso,
  };
}

export function saveToSlot(slots, slotIndex, profile, nowIso = new Date().toISOString()) {
  if (slotIndex < 0 || slotIndex >= SLOT_COUNT) {
    throw new Error(`Ranura inválida: ${slotIndex}`);
  }
  const next = Array.isArray(slots) ? [...slots] : createEmptySlots();
  while (next.length < SLOT_COUNT) next.push(null);
  next[slotIndex] = buildSlotEntry(profile, nowIso);
  return next.slice(0, SLOT_COUNT);
}

export function loadFromSlot(slots, slotIndex) {
  if (!Array.isArray(slots) || slotIndex < 0 || slotIndex >= SLOT_COUNT) return null;
  return validateSlotEntry(slots[slotIndex]);
}

export function deleteSlot(slots, slotIndex) {
  if (!Array.isArray(slots) || slotIndex < 0 || slotIndex >= SLOT_COUNT) {
    return Array.isArray(slots) ? [...slots] : createEmptySlots();
  }
  const next = [...slots];
  next[slotIndex] = null;
  return next;
}

export function countSavedSlots(slots) {
  if (!Array.isArray(slots)) return 0;
  return slots.filter((s) => Boolean(validateSlotEntry(s))).length;
}

export function hasAnySavedSlot(slots) {
  return countSavedSlots(slots) > 0;
}

export function formatSavedDate(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '--/-- --:--';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} ${hh}:${min}`;
}

export function getSlotSummary(entry) {
  const valid = validateSlotEntry(entry);
  if (!valid) return null;
  const variant = getClassVariant(valid.classId, valid.gender);
  return {
    heroName: valid.heroName,
    classId: valid.classId,
    classTitle: variant.classTitle,
    gender: valid.gender,
    portrait: getHeroPortrait(valid.classId, valid.gender),
    level: valid.meta.classLevels[valid.classId] || 1,
    knowledge: valid.meta.knowledge,
    victories: valid.meta.victories,
    gold: valid.inventory.gold,
    deckSize: getActiveDeck(valid.meta, valid.classId).length,
    unlockedAreasCount: valid.meta.unlockedAreas.length,
    keysCount: valid.meta.keys.length,
    exploredPct: valid.world ? getExploredPercent(valid.world) : 0,
    savedAtLabel: formatSavedDate(valid.savedAt),
  };
}
