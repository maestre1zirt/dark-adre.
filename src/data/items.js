export const MAX_WEAPON_UPGRADE = 3;
export const WEAPON_UPGRADE_COSTS = [20, 40, 70];

export const RARITY_SELL_PRICES = {
  común: 8,
  'poco común': 14,
  raro: 24,
  épico: 38,
  maldito: 55,
};

export const POTION_SELL_PRICES = {
  regen_potion: 6,
  incense_flask: 7,
  crimson_elixir: 10,
};

export const WEAPON_UPGRADE_SELL_BONUS = [0, 10, 25, 45];

export const TAVERN_SHOP_STOCK = [
  { itemId: 'regen_potion', price: 15, category: 'Suministros' },
  { itemId: 'incense_flask', price: 18, category: 'Suministros' },
  { itemId: 'crimson_elixir', price: 24, category: 'Suministros' },
  { itemId: 'ash_dagger', price: 20, category: 'Armas' },
  { itemId: 'iron_mace', price: 22, category: 'Armas' },
  { itemId: 'watch_spear', price: 36, category: 'Armas' },
  { itemId: 'shadow_saber', price: 38, category: 'Armas' },
  { itemId: 'ash_axe', price: 58, category: 'Armas' },
  { itemId: 'leather_vest', price: 22, category: 'Equipo' },
  { itemId: 'dawn_ring', price: 35, category: 'Equipo' },
];

export const RARITY_META = {
  común: { id: 'common', label: 'COMÚN' },
  'poco común': { id: 'uncommon', label: 'POCO COMÚN' },
  raro: { id: 'rare', label: 'RARO' },
  épico: { id: 'epic', label: 'ÉPICO' },
  maldito: { id: 'cursed', label: 'MALDITO' },
};

export const WEAPON_IDS = [
  'rusty_sword',
  'ash_dagger',
  'iron_mace',
  'watch_spear',
  'shadow_saber',
  'ash_axe',
  'rust_greatsword',
  'mist_scythe',
  'ruin_halberd',
  'abyss_blade',
];

export const ITEMS = {
  regen_potion: {
    id: 'regen_potion',
    name: 'Poción de regeneración',
    type: 'potion',
    icon: 'potion_green',
    rarity: 'común',
    effect: { regenAmount: 4, regenTurns: 3 },
    description: 'Cura 4 HP al final de cada uno de los próximos 3 turnos.',
  },
  crimson_elixir: {
    id: 'crimson_elixir',
    name: 'Elixir carmesí',
    type: 'potion',
    icon: 'potion_red',
    rarity: 'poco común',
    effect: { instantHeal: 16 },
    description: 'Cura 16 HP al instante.',
  },
  incense_flask: {
    id: 'incense_flask',
    name: 'Frasco de incienso',
    type: 'potion',
    icon: 'potion_cyan',
    rarity: 'común',
    effect: { purifySteps: 8 },
    description: 'Purifica la niebla: recupera +8 pasos en el Reloj Corrupto.',
  },
  rusty_sword: {
    id: 'rusty_sword',
    name: 'Espada mellada',
    type: 'weapon',
    icon: 'sword',
    rarity: 'común',
    stats: { attack: 2 },
    description: '+2 de Ataque.',
  },
  ash_dagger: {
    id: 'ash_dagger',
    name: 'Daga de ceniza',
    type: 'weapon',
    icon: 'dagger',
    rarity: 'común',
    stats: { attack: 1, luck: 10 },
    description: '+1 de Ataque y +10% de Suerte.',
  },
  iron_mace: {
    id: 'iron_mace',
    name: 'Maza de hierro',
    type: 'weapon',
    icon: 'mace',
    rarity: 'común',
    stats: { attack: 3 },
    weaponTrait: { armorPierceFlat: 1, badge: 'PERFORA 1 ARM' },
    description: '+3 de Ataque. Ignora 1 de Armadura enemiga.',
  },
  watch_spear: {
    id: 'watch_spear',
    name: 'Lanza del vigía',
    type: 'weapon',
    icon: 'spear',
    rarity: 'poco común',
    stats: { attack: 3, armor: 1 },
    weaponTrait: { accuracyBonus: 5, badge: '+5% PREC.' },
    description: '+3 de Ataque, +1 de Armadura y +5% de Precisión.',
  },
  shadow_saber: {
    id: 'shadow_saber',
    name: 'Sable sombrío',
    type: 'weapon',
    icon: 'saber',
    rarity: 'poco común',
    stats: { attack: 3, luck: 12 },
    description: '+3 de Ataque y +12% de Suerte.',
  },
  ash_axe: {
    id: 'ash_axe',
    name: 'Hacha de ceniza',
    type: 'weapon',
    icon: 'axe',
    rarity: 'raro',
    stats: { attack: 5 },
    description: '+5 de Ataque.',
  },
  rust_greatsword: {
    id: 'rust_greatsword',
    name: 'Mandoble de óxido',
    type: 'weapon',
    icon: 'greatsword',
    rarity: 'raro',
    stats: { attack: 6, armor: -1 },
    description: '+6 de Ataque, -1 de Armadura.',
  },
  mist_scythe: {
    id: 'mist_scythe',
    name: 'Guadaña de niebla',
    type: 'weapon',
    icon: 'scythe',
    rarity: 'épico',
    stats: { attack: 5, adaptation: 1 },
    weaponTrait: { lifestealOnHit: 2, badge: 'DRENA +2 HP' },
    description: '+5 de Ataque, +1 Adaptación. Drena +2 HP al conectar un golpe.',
  },
  ruin_halberd: {
    id: 'ruin_halberd',
    name: 'Alabarda de ruina',
    type: 'weapon',
    icon: 'halberd',
    rarity: 'épico',
    stats: { attack: 6, armor: 1 },
    weaponTrait: { ignoreArmor: true, badge: 'PERFORA 100%' },
    description: '+6 de Ataque, +1 Armadura. Ignora 100% de la Armadura enemiga.',
  },
  abyss_blade: {
    id: 'abyss_blade',
    name: 'Filo del Abismo',
    type: 'weapon',
    icon: 'abyss_blade',
    rarity: 'maldito',
    stats: { attack: 8, luck: 10, adaptation: 1 },
    weaponTrait: { selfHpCostOnAttack: 2, badge: 'MALDITA -2 HP', cursed: true },
    description: '+8 de Ataque, +10% Suerte, +1 Adaptación. Maldición: cuesta -2 HP al atacar.',
  },
  leather_vest: {
    id: 'leather_vest',
    name: 'Jubón de cuero',
    type: 'armor',
    icon: 'armor_light',
    rarity: 'común',
    stats: { armor: 1, maxHp: 6 },
    description: '+1 de Armadura y +6 HP máx.',
  },
  dark_plate: {
    id: 'dark_plate',
    name: 'Coraza sombría',
    type: 'armor',
    icon: 'armor_heavy',
    rarity: 'raro',
    stats: { armor: 2, maxHp: 10 },
    description: '+2 de Armadura y +10 HP máx.',
  },
  blood_amulet: {
    id: 'blood_amulet',
    name: 'Amuleto de sangre',
    type: 'amulet',
    icon: 'amulet_blood',
    rarity: 'poco común',
    stats: { healOnWin: 3 },
    description: 'Recupera +3 HP al ganar cada combate.',
  },
  dawn_ring: {
    id: 'dawn_ring',
    name: 'Anillo del alba',
    type: 'ring',
    icon: 'ring_gold',
    rarity: 'poco común',
    stats: { luck: 10 },
    description: '+10% de Suerte (crítico y botín).',
  },
  frost_medallion: {
    id: 'frost_medallion',
    name: 'Medallón glacial',
    type: 'amulet',
    icon: 'amulet_frost',
    rarity: 'raro',
    stats: { armor: 1, luck: 3, adaptation: 1 },
    description: '+1 de Armadura, +3% de Suerte y +1 de Adaptación.',
  },
};

export const LOOT_TABLES = {
  normal: [
    'regen_potion',
    'crimson_elixir',
    'incense_flask',
    'rusty_sword',
    'ash_dagger',
    'iron_mace',
    'watch_spear',
    'shadow_saber',
    'leather_vest',
    'dawn_ring',
  ],
  corrupted: [
    'crimson_elixir',
    'incense_flask',
    'watch_spear',
    'shadow_saber',
    'ash_axe',
    'rust_greatsword',
    'dark_plate',
    'frost_medallion',
    'blood_amulet',
  ],
  abyss: [
    'crimson_elixir',
    'incense_flask',
    'ash_axe',
    'rust_greatsword',
    'mist_scythe',
    'ruin_halberd',
    'abyss_blade',
    'dark_plate',
    'frost_medallion',
  ],
  chest: [
    'watch_spear',
    'shadow_saber',
    'ash_axe',
    'rust_greatsword',
    'mist_scythe',
    'ruin_halberd',
    'dark_plate',
    'dawn_ring',
    'frost_medallion',
    'crimson_elixir',
    'incense_flask',
  ],
  boss: [
    'mist_scythe',
    'ruin_halberd',
    'abyss_blade',
    'ash_axe',
    'dark_plate',
    'frost_medallion',
  ],
};

export function parseItemRef(ref) {
  if (typeof ref !== 'string' || !ref) return null;
  const match = /^([a-z0-9_]+)(?:\+(\d+))?$/.exec(ref.trim());
  if (!match) return null;
  const baseId = match[1];
  const base = ITEMS[baseId];
  if (!base) return null;

  const level = match[2] !== undefined ? Number(match[2]) : 0;
  if (!Number.isInteger(level) || level < 0 || level > MAX_WEAPON_UPGRADE) return null;
  if (level > 0 && base.type !== 'weapon') return null;

  return { baseId, level };
}

export function formatItemRef(baseId, level = 0) {
  return level > 0 ? `${baseId}+${level}` : baseId;
}

export function getItemData(ref) {
  const parsed = parseItemRef(ref);
  if (!parsed) return null;

  const base = ITEMS[parsed.baseId];
  const level = parsed.level;
  const rarityInfo = RARITY_META[base.rarity] || RARITY_META.común;
  const stats = base.stats ? { ...base.stats } : undefined;
  if (stats && level > 0 && base.type === 'weapon') {
    stats.attack = (stats.attack || 0) + level;
  }

  return {
    ...base,
    ref: formatItemRef(parsed.baseId, level),
    id: parsed.baseId,
    upgradeLevel: level,
    name: level > 0 ? `${base.name} +${level}` : base.name,
    rarityKey: rarityInfo.id,
    rarityLabel: rarityInfo.label,
    stats,
    weaponTrait: base.weaponTrait ? { ...base.weaponTrait } : null,
    description: level > 0 ? `${base.description} (Forja +${level}: +${level} ATQ)` : base.description,
  };
}

export function getWeaponUpgradeInfo(ref) {
  const item = getItemData(ref);
  if (!item) {
    return { canUpgrade: false, reason: 'unknown_item' };
  }
  if (item.type !== 'weapon') {
    return { canUpgrade: false, reason: 'not_weapon' };
  }
  if (item.upgradeLevel >= MAX_WEAPON_UPGRADE) {
    return {
      canUpgrade: false,
      reason: 'max_level',
      currentLevel: item.upgradeLevel,
      maxLevel: MAX_WEAPON_UPGRADE,
      currentName: item.name,
    };
  }

  const nextLevel = item.upgradeLevel + 1;
  const cost = WEAPON_UPGRADE_COSTS[item.upgradeLevel];
  const nextRef = formatItemRef(item.id, nextLevel);
  const nextData = getItemData(nextRef);

  return {
    canUpgrade: true,
    reason: null,
    currentLevel: item.upgradeLevel,
    maxLevel: MAX_WEAPON_UPGRADE,
    nextLevel,
    cost,
    nextRef,
    currentName: item.name,
    nextName: nextData.name,
  };
}

export function getItemSellPrice(ref) {
  const item = getItemData(ref);
  if (!item) return 0;
  if (item.type === 'potion') {
    return POTION_SELL_PRICES[item.id] ?? 6;
  }
  const base = RARITY_SELL_PRICES[item.rarity] ?? 8;
  const forgeBonus = WEAPON_UPGRADE_SELL_BONUS[item.upgradeLevel] ?? 0;
  return base + forgeBonus;
}
