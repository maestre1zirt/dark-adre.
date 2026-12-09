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
  { itemId: 'leather_vest', price: 22, category: 'Armaduras' },
  { itemId: 'scout_cloak', price: 24, category: 'Armaduras' },
  { itemId: 'ash_chainmail', price: 38, category: 'Armaduras' },
  { itemId: 'bone_talisman', price: 20, category: 'Amuletos' },
  { itemId: 'incense_collar', price: 36, category: 'Amuletos' },
  { itemId: 'copper_band', price: 20, category: 'Anillos' },
  { itemId: 'dawn_ring', price: 35, category: 'Anillos' },
  { itemId: 'looter_ring', price: 38, category: 'Anillos' },
  { itemId: 'mist_seal', price: 56, category: 'Anillos' },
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

export const ARMOR_IDS = [
  'leather_vest',
  'scout_cloak',
  'ash_chainmail',
  'dark_plate',
  'warden_plate',
  'abyss_mantle',
];

export const AMULET_IDS = [
  'bone_talisman',
  'blood_amulet',
  'incense_collar',
  'frost_medallion',
  'ash_reliquary',
  'cursed_heart',
];

export const RING_IDS = [
  'copper_band',
  'dawn_ring',
  'looter_ring',
  'mist_seal',
  'vampiric_ring',
  'abyss_band',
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
  scout_cloak: {
    id: 'scout_cloak',
    name: 'Capa de explorador',
    type: 'armor',
    icon: 'armor_cloak',
    rarity: 'común',
    stats: { maxHp: 4, luck: 8, adaptation: 1 },
    description: '+4 HP máx., +8% Suerte y +1 Adaptación.',
  },
  ash_chainmail: {
    id: 'ash_chainmail',
    name: 'Cota de ceniza',
    type: 'armor',
    icon: 'armor_chain',
    rarity: 'poco común',
    stats: { armor: 2, maxHp: 6 },
    description: '+2 de Armadura y +6 HP máx.',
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
  warden_plate: {
    id: 'warden_plate',
    name: 'Placa del Vigía',
    type: 'armor',
    icon: 'armor_warden',
    rarity: 'épico',
    stats: { armor: 3, maxHp: 14 },
    gearTrait: { thornsDamage: 2, badge: 'ESPINAS 2' },
    description: '+3 Armadura, +14 HP máx. Espinas: devuelve 2 de daño al atacante.',
  },
  abyss_mantle: {
    id: 'abyss_mantle',
    name: 'Manto del Abismo',
    type: 'armor',
    icon: 'armor_abyss',
    rarity: 'maldito',
    stats: { armor: 1, attack: 3, adaptation: 2, maxHp: -4 },
    gearTrait: { cursed: true, badge: 'MANTO ABISAL' },
    description: '+1 Armadura, +3 Ataque, +2 Adaptación, -4 HP máx.',
  },
  bone_talisman: {
    id: 'bone_talisman',
    name: 'Talismán de hueso',
    type: 'amulet',
    icon: 'amulet_bone',
    rarity: 'común',
    stats: { maxHp: 5, armor: 1 },
    description: '+5 HP máx. y +1 de Armadura.',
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
  incense_collar: {
    id: 'incense_collar',
    name: 'Collar de incienso',
    type: 'amulet',
    icon: 'amulet_incense',
    rarity: 'poco común',
    stats: { adaptation: 1 },
    gearTrait: { purifyOnWin: 2, badge: 'PURIF. +2p' },
    description: '+1 Adaptación. Purifica +2 pasos de niebla al ganar combate.',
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
  ash_reliquary: {
    id: 'ash_reliquary',
    name: 'Relicario de ceniza',
    type: 'amulet',
    icon: 'amulet_ash',
    rarity: 'épico',
    stats: { maxHp: 8, armor: 1 },
    gearTrait: { firstHitReduction: 0.4, badge: '1.ER GOLPE -40%' },
    description: '+8 HP máx., +1 Armadura. Reduce 40% del primer ataque enemigo.',
  },
  cursed_heart: {
    id: 'cursed_heart',
    name: 'Corazón maldito',
    type: 'amulet',
    icon: 'amulet_cursed',
    rarity: 'maldito',
    stats: { attack: 4, luck: 10 },
    gearTrait: { selfDamageOnWin: 3, cursed: true, badge: 'MALD. -3 HP' },
    description: '+4 Ataque, +10% Suerte. Maldición: pierdes 3 HP al ganar combate.',
  },
  copper_band: {
    id: 'copper_band',
    name: 'Aro de cobre',
    type: 'ring',
    icon: 'ring_copper',
    rarity: 'común',
    stats: { attack: 1, luck: 4 },
    description: '+1 de Ataque y +4% de Suerte.',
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
  looter_ring: {
    id: 'looter_ring',
    name: 'Sortija del saqueador',
    type: 'ring',
    icon: 'ring_greed',
    rarity: 'poco común',
    stats: { luck: 6 },
    gearTrait: { goldBonusMult: 0.35, badge: '+35% ORO' },
    description: '+6% Suerte y +35% de Oro extra al derrotar enemigos.',
  },
  mist_seal: {
    id: 'mist_seal',
    name: 'Sello de la bruma',
    type: 'ring',
    icon: 'ring_mist',
    rarity: 'raro',
    stats: { adaptation: 2, maxHp: 4 },
    description: '+2 Adaptación (+6 pasos máx.) y +4 HP máx.',
  },
  vampiric_ring: {
    id: 'vampiric_ring',
    name: 'Anillo vampírico',
    type: 'ring',
    icon: 'ring_vamp',
    rarity: 'épico',
    stats: { attack: 2 },
    gearTrait: { healOnCrit: 4, badge: 'CRÍT. +4 HP' },
    description: '+2 Ataque. Cada golpe CRÍTICO te cura +4 HP.',
  },
  abyss_band: {
    id: 'abyss_band',
    name: 'Argolla abisal',
    type: 'ring',
    icon: 'ring_abyss',
    rarity: 'maldito',
    stats: { attack: 3, luck: 15, armor: -1 },
    gearTrait: { cursed: true, badge: 'ARGOLLA ABISAL' },
    description: '+3 Ataque, +15% Suerte, -1 Armadura.',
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
    'scout_cloak',
    'ash_chainmail',
    'bone_talisman',
    'incense_collar',
    'copper_band',
    'dawn_ring',
    'looter_ring',
  ],
  corrupted: [
    'crimson_elixir',
    'incense_flask',
    'watch_spear',
    'shadow_saber',
    'ash_axe',
    'rust_greatsword',
    'ash_chainmail',
    'dark_plate',
    'blood_amulet',
    'incense_collar',
    'frost_medallion',
    'looter_ring',
    'mist_seal',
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
    'warden_plate',
    'abyss_mantle',
    'frost_medallion',
    'ash_reliquary',
    'cursed_heart',
    'mist_seal',
    'vampiric_ring',
    'abyss_band',
  ],
  chest: [
    'watch_spear',
    'shadow_saber',
    'ash_axe',
    'rust_greatsword',
    'mist_scythe',
    'ruin_halberd',
    'ash_chainmail',
    'dark_plate',
    'warden_plate',
    'incense_collar',
    'frost_medallion',
    'ash_reliquary',
    'dawn_ring',
    'looter_ring',
    'mist_seal',
    'vampiric_ring',
    'crimson_elixir',
    'incense_flask',
  ],
  boss: [
    'mist_scythe',
    'ruin_halberd',
    'abyss_blade',
    'warden_plate',
    'abyss_mantle',
    'ash_reliquary',
    'cursed_heart',
    'vampiric_ring',
    'abyss_band',
    'ash_axe',
    'dark_plate',
    'frost_medallion',
  ],
  chest_area2: [
    'ash_axe',
    'rust_greatsword',
    'mist_scythe',
    'ruin_halberd',
    'dark_plate',
    'warden_plate',
    'frost_medallion',
    'ash_reliquary',
    'mist_seal',
    'vampiric_ring',
    'crimson_elixir',
    'incense_flask',
  ],
  chest_area3: [
    'mist_scythe',
    'ruin_halberd',
    'abyss_blade',
    'warden_plate',
    'abyss_mantle',
    'ash_reliquary',
    'cursed_heart',
    'vampiric_ring',
    'abyss_band',
    'crimson_elixir',
    'incense_flask',
  ],
  boss_area1: [
    'ash_axe',
    'rust_greatsword',
    'mist_scythe',
    'ruin_halberd',
    'dark_plate',
    'frost_medallion',
    'mist_seal',
  ],
  boss_area2: [
    'mist_scythe',
    'ruin_halberd',
    'abyss_blade',
    'warden_plate',
    'ash_reliquary',
    'vampiric_ring',
  ],
  boss_area3: [
    'abyss_blade',
    'abyss_mantle',
    'cursed_heart',
    'abyss_band',
    'warden_plate',
    'ruin_halberd',
    'vampiric_ring',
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
    gearTrait: base.gearTrait ? { ...base.gearTrait } : null,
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

const COMPARE_STATS = [
  { key: 'maxHp', label: 'VIDA', suffix: '' },
  { key: 'armor', label: 'ARM', suffix: '' },
  { key: 'attack', label: 'ATQ', suffix: '' },
  { key: 'luck', label: 'SUE', suffix: '%' },
  { key: 'adaptation', label: 'ADAPT', suffix: '' },
];

export function compareEquipmentItem(candidateRef, equippedRef = null) {
  const candidate = getItemData(candidateRef);
  if (!candidate || candidate.type === 'potion') return null;

  const rawEquipped = equippedRef ? getItemData(equippedRef) : null;
  const equipped = rawEquipped && rawEquipped.type === candidate.type ? rawEquipped : null;

  const deltas = [];
  for (const stat of COMPARE_STATS) {
    const candVal = candidate.stats?.[stat.key] || 0;
    const eqVal = equipped?.stats?.[stat.key] || 0;
    const delta = candVal - eqVal;
    if (delta !== 0) {
      deltas.push({
        key: stat.key,
        label: stat.label,
        suffix: stat.suffix,
        delta,
        sign: delta > 0 ? '+' : '',
      });
    }
  }

  return {
    candidateName: candidate.name,
    equippedName: equipped ? equipped.name : null,
    sameItem: Boolean(equipped && equipped.ref === candidate.ref),
    deltas,
  };
}
