export const AREA_ORDER = [1, 2, 3];

export const AREA_KEYS = {
  ash_key: {
    id: 'ash_key',
    name: 'Llave de Ceniza',
    unlocksArea: 2,
    description: 'Abre para siempre el Portón hacia el Área 2: Ciénaga Sombría.',
  },
  abyss_key: {
    id: 'abyss_key',
    name: 'Llave Abisal',
    unlocksArea: 3,
    description: 'Abre para siempre el Portón hacia el Área 3: Ciudadela del Abismo.',
  },
};

export const AREAS = {
  1: {
    id: 1,
    name: 'Área 1 · Valle de Ceniza',
    shortName: 'ÁREA 1',
    recommendedLevel: 'Nv. 1–3',
    subtitle: 'Senderos musgosos y caminos antiguos en torno a El Último Rescoldo.',
    bossId: 'ruins_guardian',
    bossName: 'Guardián de las Ruinas',
    nextAreaId: 2,
    requiredKeyId: null,
    dropKeyId: 'ash_key',
    dropKeyName: 'Llave de Ceniza',
    enemyPool: ['snake', 'bandit', 'ash_wolf', 'wraith', 'bandit', 'ash_wolf', 'snake', 'wraith', 'bandit'],
    ambushPool: ['ash_wolf', 'bandit', 'wraith'],
    chestGoldRange: [9, 18],
    chestLootTable: 'chest',
    bossLootTable: 'boss_area1',
    palette: {
      groundBg: '#151214',
      mossDots: '#222c1f',
      tuftMain: '#334d2c',
      tuftDry: '#5c4a32',
      roadOuter: '#473026',
      roadInner: '#5e4233',
      roadStone: '#755847',
      roadCrack: '#311f19',
      miniRoad: '#7e5f4b',
      miniMeadow: '#2c3d28',
      miniForest: '#1a2b1d',
      miniRock: '#4c4950',
    },
  },
  2: {
    id: 2,
    name: 'Área 2 · Ciénaga Sombría',
    shortName: 'ÁREA 2',
    recommendedLevel: 'Nv. 3–5',
    subtitle: 'Pantano pútrido donde acechan cultistas y acechadores de élite.',
    bossId: 'hollow_knight',
    bossName: 'Caballero Hueco',
    nextAreaId: 3,
    requiredKeyId: 'ash_key',
    dropKeyId: 'abyss_key',
    dropKeyName: 'Llave Abisal',
    enemyPool: [
      'ash_wolf',
      'wraith',
      'mist_cultist',
      'mire_stalker',
      'mist_cultist',
      'mire_stalker',
      'wraith',
      'mist_cultist',
      'mire_stalker',
    ],
    ambushPool: ['mist_cultist', 'mire_stalker', 'wraith'],
    chestGoldRange: [16, 28],
    chestLootTable: 'chest_area2',
    bossLootTable: 'boss_area2',
    palette: {
      groundBg: '#101614',
      mossDots: '#1b2c27',
      tuftMain: '#2a4d42',
      tuftDry: '#4f5236',
      roadOuter: '#35322e',
      roadInner: '#47433d',
      roadStone: '#5d5952',
      roadCrack: '#221f1c',
      miniRoad: '#635c51',
      miniMeadow: '#213832',
      miniForest: '#152722',
      miniRock: '#42474b',
    },
  },
  3: {
    id: 3,
    name: 'Área 3 · Ciudadela del Abismo',
    shortName: 'ÁREA 3',
    recommendedLevel: 'Nv. 5–7',
    subtitle: 'Ruinas oscuras del confín donde aguarda el Señor de la Niebla.',
    bossId: 'mist_lord',
    bossName: 'Señor de la Niebla',
    nextAreaId: null,
    requiredKeyId: 'abyss_key',
    dropKeyId: null,
    dropKeyName: null,
    enemyPool: [
      'mist_cultist',
      'mire_stalker',
      'abyss_sentinel',
      'wraith',
      'abyss_sentinel',
      'mist_cultist',
      'abyss_sentinel',
      'mire_stalker',
      'abyss_sentinel',
    ],
    ambushPool: ['abyss_sentinel', 'mist_cultist', 'mire_stalker'],
    chestGoldRange: [24, 42],
    chestLootTable: 'chest_area3',
    bossLootTable: 'boss_area3',
    palette: {
      groundBg: '#150c11',
      mossDots: '#26141d',
      tuftMain: '#47202c',
      tuftDry: '#59333c',
      roadOuter: '#342129',
      roadInner: '#4a313a',
      roadStone: '#654650',
      roadCrack: '#1d1016',
      miniRoad: '#6e4955',
      miniMeadow: '#331a24',
      miniForest: '#241119',
      miniRock: '#4e3c45',
    },
  },
};

export function getAreaConfig(areaId = 1) {
  return AREAS[Number(areaId)] || AREAS[1];
}

export const WORLD_BIOME_ORDER = ['ash_valley', 'shadow_mire', 'iron_barrens', 'abyss_citadel'];

export const WORLD_BIOMES = {
  ash_valley: {
    id: 'ash_valley',
    areaId: 1,
    name: 'Valle de Ceniza',
    shortName: 'VALLE DE CENIZA',
    recommendedLevel: 'Nv. 1–3',
    defaultFieldId: 'neutral',
    bossId: 'ruins_guardian',
    bossName: 'Guardián de las Ruinas',
    enemyPool: ['snake', 'bandit', 'ash_wolf', 'bandit', 'snake', 'ash_wolf'],
    chestGoldRange: [10, 20],
    chestLootTable: 'chest',
    bossLootTable: 'boss_area1',
    palette: {
      groundBg: '#161213',
      mossDots: '#252a1d',
      tuftMain: '#3c522c',
      tuftDry: '#6a5233',
      roadOuter: '#4a3226',
      roadInner: '#634535',
      roadStone: '#7b5d49',
      roadCrack: '#311f18',
      miniRoad: '#84634c',
      miniMeadow: '#2f3f28',
      miniForest: '#1c2c1c',
      miniRock: '#524e54',
    },
  },
  shadow_mire: {
    id: 'shadow_mire',
    areaId: 2,
    name: 'Ciénaga Sombría',
    shortName: 'CIÉNAGA SOMBRÍA',
    recommendedLevel: 'Nv. 3–5',
    defaultFieldId: 'cursed_mire',
    bossId: 'hollow_knight',
    bossName: 'Caballero Hueco',
    enemyPool: ['snake', 'mist_cultist', 'mire_stalker', 'wraith', 'mist_cultist', 'mire_stalker'],
    chestGoldRange: [18, 30],
    chestLootTable: 'chest_area2',
    bossLootTable: 'boss_area2',
    palette: {
      groundBg: '#0d1715',
      mossDots: '#172e29',
      tuftMain: '#285446',
      tuftDry: '#475c3d',
      roadOuter: '#2d332d',
      roadInner: '#3f473d',
      roadStone: '#535e52',
      roadCrack: '#19211b',
      miniRoad: '#586655',
      miniMeadow: '#1c3b34',
      miniForest: '#112620',
      miniRock: '#394a48',
    },
  },
  iron_barrens: {
    id: 'iron_barrens',
    areaId: 2,
    name: 'Páramo de Hierro',
    shortName: 'PÁRAMO DE HIERRO',
    recommendedLevel: 'Nv. 4–6',
    defaultFieldId: 'iron_barrens',
    bossId: null,
    bossName: null,
    enemyPool: ['bandit', 'ash_wolf', 'wraith', 'mist_cultist', 'mire_stalker'],
    chestGoldRange: [20, 34],
    chestLootTable: 'chest_area2',
    bossLootTable: 'boss_area2',
    palette: {
      groundBg: '#12141a',
      mossDots: '#1e2430',
      tuftMain: '#38465a',
      tuftDry: '#6c513e',
      roadOuter: '#393330',
      roadInner: '#524944',
      roadStone: '#6f665f',
      roadCrack: '#241f1c',
      miniRoad: '#766c65',
      miniMeadow: '#293240',
      miniForest: '#1c222d',
      miniRock: '#5b6372',
    },
  },
  abyss_citadel: {
    id: 'abyss_citadel',
    areaId: 3,
    name: 'Ciudadela del Abismo',
    shortName: 'CIUDADELA ABISAL',
    recommendedLevel: 'Nv. 5–7',
    defaultFieldId: 'crimson_mist',
    bossId: 'mist_lord',
    bossName: 'Señor de la Niebla',
    enemyPool: ['abyss_sentinel', 'mist_cultist', 'mire_stalker', 'wraith', 'abyss_sentinel'],
    chestGoldRange: [26, 44],
    chestLootTable: 'chest_area3',
    bossLootTable: 'boss_area3',
    palette: {
      groundBg: '#160b11',
      mossDots: '#28131d',
      tuftMain: '#52202e',
      tuftDry: '#6b353e',
      roadOuter: '#371e28',
      roadInner: '#4e2c39',
      roadStone: '#6b404e',
      roadCrack: '#1d0d14',
      miniRoad: '#764555',
      miniMeadow: '#361824',
      miniForest: '#240f18',
      miniRock: '#563945',
    },
  },
};

export function getBiomeConfig(biomeId = 'ash_valley') {
  return WORLD_BIOMES[biomeId] || WORLD_BIOMES.ash_valley;
}

export function getBiomeAt(x, y, width = 64, height = 64) {
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  if (Math.abs(x - cx) <= 3 && Math.abs(y - cy) <= 3) {
    return WORLD_BIOMES.ash_valley;
  }
  if (x < cx && y < cy) {
    return WORLD_BIOMES.ash_valley;
  }
  if (x >= cx && y < cy) {
    return WORLD_BIOMES.shadow_mire;
  }
  if (x < cx && y >= cy) {
    return WORLD_BIOMES.iron_barrens;
  }
  return WORLD_BIOMES.abyss_citadel;
}
