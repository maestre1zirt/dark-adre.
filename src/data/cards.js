export const FIELD_EFFECTS = {
  neutral: {
    id: 'neutral',
    name: 'Mesa del Rescoldo',
    theme: 'neutral',
    icon: 'tavern_tile',
    art: 'assets/tavern-bg.jpg',
    durationTurns: 0,
    attackMult: 1,
    shieldMult: 1,
    shieldBonus: 0,
    playerTurnHeal: 0,
    bonusPoisonOnHit: 0,
    enemyAttackMult: 1,
    unshieldedPlayerPoison: 0,
    buffText: 'Sin alteraciones',
    nerfText: 'Ninguno',
    summary: 'Tablero equilibrado sin modificadores globales.',
  },
  hearth_ember: {
    id: 'hearth_ember',
    name: 'Hoguera del Rescoldo',
    theme: 'ember',
    icon: 'campfire',
    art: 'assets/cards/card-field-hearth.jpg',
    durationTurns: 3,
    attackMult: 1,
    shieldMult: 1,
    shieldBonus: 2,
    playerTurnHeal: 3,
    bonusPoisonOnHit: 0,
    enemyAttackMult: 1,
    unshieldedPlayerPoison: 0,
    buffText: '+2 Escudo al defender y +3 HP al fin del turno',
    nerfText: 'Sin penalización ofensiva',
    summary: 'El calor de la hoguera refuerza tu defensa y restaura vitalidad.',
  },
  crimson_mist: {
    id: 'crimson_mist',
    name: 'Niebla Carmesí',
    theme: 'crimson',
    icon: 'amulet_blood',
    art: 'assets/cards/card-field-crimson.jpg',
    durationTurns: 3,
    attackMult: 1.35,
    shieldMult: 0.75,
    shieldBonus: 0,
    playerTurnHeal: 0,
    bonusPoisonOnHit: 0,
    enemyAttackMult: 1.25,
    unshieldedPlayerPoison: 0,
    buffText: '+35% daño en tus ataques',
    nerfText: '-25% Escudo y +25% ATQ rival',
    summary: 'Bruma sangrienta: ambos bandos pegan más duro y defienden menos.',
  },
  iron_barrens: {
    id: 'iron_barrens',
    name: 'Páramo de Hierro',
    theme: 'iron',
    icon: 'rock_crag',
    art: 'assets/cards/card-field-iron.jpg',
    durationTurns: 3,
    attackMult: 0.8,
    shieldMult: 1,
    shieldBonus: 3,
    playerTurnHeal: 0,
    bonusPoisonOnHit: 0,
    enemyAttackMult: 0.85,
    unshieldedPlayerPoison: 0,
    buffText: '+3 Escudo al defender y -15% ATQ rival',
    nerfText: '-20% daño en tus ataques',
    summary: 'Terreno pétreo que premia el aguante y reduce el impacto.',
  },
  cursed_mire: {
    id: 'cursed_mire',
    name: 'Ciénaga Maldita',
    theme: 'mire',
    icon: 'ring_mist',
    art: 'assets/cards/card-field-mire.jpg',
    durationTurns: 3,
    attackMult: 1,
    shieldMult: 1,
    shieldBonus: 0,
    playerTurnHeal: 0,
    bonusPoisonOnHit: 2,
    enemyAttackMult: 0.85,
    unshieldedPlayerPoison: 2,
    buffText: 'Tus ataques suman Veneno (+2/2T) y -15% ATQ rival',
    nerfText: 'Recibir daño sin escudo te envenena',
    summary: 'Pantano tóxico que infecta cada herida expuesta.',
  },
};

export const CARD_RARITIES = {
  common: { id: 'common', label: 'COMÚN', rank: 1 },
  rare: { id: 'rare', label: 'RARA', rank: 2 },
  epic: { id: 'epic', label: 'ÉPICA', rank: 3 },
  mythic: { id: 'mythic', label: 'MÍTICA', rank: 4 },
};

export function getCardRarityInfo(rarityKey = 'common') {
  return CARD_RARITIES[rarityKey] || CARD_RARITIES.common;
}

export function getHighestRarity(cardIds = []) {
  let best = 'common';
  let bestRank = 0;
  for (const id of cardIds) {
    const card = CARDS[id];
    const info = getCardRarityInfo(card?.rarity || 'common');
    if (info.rank > bestRank) {
      bestRank = info.rank;
      best = info.id;
    }
  }
  return best;
}

export const CARDS = {
  // === ATAQUE ===
  strike: {
    id: 'strike',
    name: 'Tajo Firme',
    type: 'attack',
    typeLabel: 'ATAQUE',
    rarity: 'common',
    cost: 1,
    icon: 'sword',
    art: 'assets/cards/card-strike.jpg',
    baseDamage: 8,
    hits: 1,
    description: 'Inflige 8 de daño físico.',
  },
  twin_slash: {
    id: 'twin_slash',
    name: 'Corte Doble',
    type: 'attack',
    typeLabel: 'ATAQUE',
    rarity: 'common',
    cost: 1,
    icon: 'dagger',
    art: 'assets/cards/card-twin-slash.jpg',
    baseDamage: 5,
    hits: 2,
    description: 'Golpea 2 veces por 5 de daño cada golpe.',
  },
  pierce_thrust: {
    id: 'pierce_thrust',
    name: 'Estocada Perforante',
    type: 'attack',
    typeLabel: 'ATAQUE',
    rarity: 'common',
    cost: 1,
    icon: 'spear',
    art: 'assets/cards/card-pierce-thrust.jpg',
    baseDamage: 7,
    hits: 1,
    pierceShield: true,
    description: '7 de daño que ignora Escudo y Armadura.',
  },
  savage_cleave: {
    id: 'savage_cleave',
    name: 'Hachazo Desgarrador',
    type: 'attack',
    typeLabel: 'ATAQUE',
    rarity: 'rare',
    cost: 2,
    icon: 'axe',
    art: 'assets/cards/card-savage-cleave.jpg',
    baseDamage: 14,
    hits: 1,
    applyStatus: { type: 'bleed', dmg: 3, turns: 2 },
    description: '14 de daño y aplica Sangrado -3 (2T).',
  },
  venom_fang: {
    id: 'venom_fang',
    name: 'Hoja Ponzoñosa',
    type: 'attack',
    typeLabel: 'ATAQUE',
    rarity: 'rare',
    cost: 1,
    icon: 'potion_green',
    art: 'assets/cards/card-venom-fang.jpg',
    baseDamage: 6,
    hits: 1,
    applyStatus: { type: 'poison', dmg: 3, turns: 3 },
    description: '6 de daño y aplica Veneno -3 (3T).',
  },
  execution_edge: {
    id: 'execution_edge',
    name: 'Ejecución Brutal',
    type: 'attack',
    typeLabel: 'ATAQUE',
    rarity: 'mythic',
    cost: 2,
    icon: 'greatsword',
    art: 'assets/cards/card-execution-edge.jpg',
    baseDamage: 13,
    bonusDamageIfStatus: ['bleed', 'vuln'],
    bonusDamageAmount: 8,
    hits: 1,
    pierceShieldPct: 0.5,
    description: '13 daño (21 si Sangra/Vuln) y perfora 50% Escudo.',
  },
  shadow_ambush: {
    id: 'shadow_ambush',
    name: 'Emboscada Letal',
    type: 'attack',
    typeLabel: 'ATAQUE',
    rarity: 'epic',
    cost: 2,
    icon: 'abyss_blade',
    art: 'assets/cards/card-shadow-ambush.jpg',
    baseDamage: 11,
    bonusDamageIfStatus: ['poison', 'vuln'],
    bonusDamageAmount: 7,
    hits: 1,
    critBonus: 35,
    draw: 1,
    description: '11 daño (18 si Envenenado/Vuln), +35% Crítico y roba 1.',
  },

  // === DEFENSA / BLOQUEO ===
  iron_guard: {
    id: 'iron_guard',
    name: 'Guardia de Acero',
    type: 'defense',
    typeLabel: 'DEFENSA',
    rarity: 'common',
    cost: 1,
    icon: 'shield',
    art: 'assets/cards/card-iron-guard.jpg',
    shield: 8,
    description: 'Otorga +8 Escudo hasta tu próximo turno.',
  },
  bastion_wall: {
    id: 'bastion_wall',
    name: 'Muro de Hierro',
    type: 'defense',
    typeLabel: 'DEFENSA',
    rarity: 'epic',
    cost: 2,
    icon: 'armor_heavy',
    art: 'assets/cards/card-bastion-wall.jpg',
    shield: 13,
    gainArmor: 2,
    description: 'Otorga +13 Escudo y +2 Armadura en el duelo.',
  },
  riposte_stance: {
    id: 'riposte_stance',
    name: 'Parry y Réplica',
    type: 'defense',
    typeLabel: 'BLOQUEO',
    rarity: 'rare',
    cost: 1,
    icon: 'armor_warden',
    art: 'assets/cards/card-riposte-stance.jpg',
    shield: 6,
    riposte: 7,
    description: 'Otorga +6 Escudo y devuelve 7 de daño al recibir golpe.',
  },
  evasive_veil: {
    id: 'evasive_veil',
    name: 'Manto de Sombra',
    type: 'defense',
    typeLabel: 'BLOQUEO',
    rarity: 'rare',
    cost: 1,
    icon: 'armor_cloak',
    art: 'assets/cards/card-evasive-veil.jpg',
    shield: 7,
    draw: 1,
    description: 'Otorga +7 Escudo y roba 1 carta.',
  },

  // === TÁCTICA (BUFOS / NERFEOS / ENERGÍA) ===
  battle_fury: {
    id: 'battle_fury',
    name: 'Grito de Furia',
    type: 'tactic',
    typeLabel: 'TÁCTICA',
    rarity: 'rare',
    cost: 1,
    icon: 'crit',
    art: 'assets/cards/card-battle-fury.jpg',
    furyTurns: 2,
    draw: 1,
    description: 'Activa Furia +30% daño (2T) y roba 1 carta.',
  },
  hex_weakness: {
    id: 'hex_weakness',
    name: 'Maldición de Niebla',
    type: 'tactic',
    typeLabel: 'NERFEO',
    rarity: 'epic',
    cost: 1,
    icon: 'amulet_cursed',
    art: 'assets/cards/card-hex-weakness.jpg',
    enemyWeakTurns: 2,
    enemyVulnTurns: 2,
    description: 'Debilita (-30% ATQ) y vuelve Vulnerable (+30% daño) 2T.',
  },
  spark_surge: {
    id: 'spark_surge',
    name: 'Chispa Táctica',
    type: 'tactic',
    typeLabel: 'TÁCTICA',
    rarity: 'common',
    cost: 0,
    icon: 'energy',
    art: 'assets/cards/card-spark-surge.jpg',
    gainEnergy: 1,
    draw: 1,
    description: 'Gana +1 ⚡ de energía y roba 1 carta.',
  },
  blood_pact: {
    id: 'blood_pact',
    name: 'Pacto Carmesí',
    type: 'tactic',
    typeLabel: 'TÁCTICA',
    rarity: 'mythic',
    cost: 0,
    icon: 'potion_red',
    art: 'assets/cards/card-blood-pact.jpg',
    selfDamage: 3,
    gainEnergy: 2,
    draw: 1,
    description: 'Sacrifica 3 HP para ganar +2 ⚡ y robar 1 carta.',
  },

  // === CAMPO / MAPA ===
  field_hearth: {
    id: 'field_hearth',
    name: 'Campo: Hoguera',
    type: 'field',
    typeLabel: 'CAMPO',
    rarity: 'rare',
    cost: 1,
    icon: 'campfire',
    art: 'assets/cards/card-field-hearth.jpg',
    fieldId: 'hearth_ember',
    description: 'Cambia el mapa a Hoguera (3T): +2 Escudo y +3 HP/turno.',
  },
  field_crimson: {
    id: 'field_crimson',
    name: 'Campo: Niebla Carmesí',
    type: 'field',
    typeLabel: 'CAMPO',
    rarity: 'mythic',
    cost: 1,
    icon: 'amulet_blood',
    art: 'assets/cards/card-field-crimson.jpg',
    fieldId: 'crimson_mist',
    description: 'Cambia a Niebla Carmesí (3T): +35% ATQ, -25% Escudo.',
  },
  field_iron: {
    id: 'field_iron',
    name: 'Campo: Páramo Férreo',
    type: 'field',
    typeLabel: 'CAMPO',
    rarity: 'epic',
    cost: 1,
    icon: 'rock_crag',
    art: 'assets/cards/card-field-iron.jpg',
    fieldId: 'iron_barrens',
    description: 'Cambia a Páramo de Hierro (3T): +3 Escudo, -20% daño.',
  },
  field_mire: {
    id: 'field_mire',
    name: 'Campo: Ciénaga',
    type: 'field',
    typeLabel: 'CAMPO',
    rarity: 'epic',
    cost: 1,
    icon: 'ring_mist',
    art: 'assets/cards/card-field-mire.jpg',
    fieldId: 'cursed_mire',
    description: 'Cambia a Ciénaga Maldita (3T): ataques envenenan.',
  },
};

export const CARD_OPPONENTS = {
  varek_practice: {
    id: 'varek_practice',
    title: 'Práctica Gratis',
    name: 'Varek el Posadero',
    subtitle: 'Mesa de entrenamiento · Sin apuesta',
    portrait: 'assets/portrait-innkeeper.jpg',
    hp: 46,
    armor: 1,
    baseEnergy: 2,
    maxEnergy: 3,
    archetype: 'balanced',
    betGold: 0,
    rewardGold: 6,
    rewardKnowledge: 1,
    description: 'Ideal para probar energía, bloqueos y cartas de campo sin riesgo.',
    deck: [
      'strike',
      'strike',
      'pierce_thrust',
      'savage_cleave',
      'iron_guard',
      'iron_guard',
      'riposte_stance',
      'bastion_wall',
      'battle_fury',
      'spark_surge',
      'field_hearth',
      'field_iron',
    ],
    intents: [
      { id: 'jab', type: 'attack', icon: 'mace', label: 'Golpe de Jarra', damage: 7, tone: 'warn' },
      { id: 'bar_guard', type: 'attack_defend', icon: 'shield', label: 'Tablero Defensivo', damage: 5, shield: 7, tone: 'buff' },
      { id: 'hearth_shift', type: 'field', icon: 'campfire', label: 'Avivar Brasero', fieldId: 'hearth_ember', damage: 0, shield: 5, tone: 'field' },
      { id: 'heavy_mug', type: 'attack', icon: 'axe', label: 'Embestida de Barra', damage: 10, tone: 'danger' },
    ],
  },
  varek_wager: {
    id: 'varek_wager',
    title: 'Mesa de Apuestas',
    name: 'Varek el Veterano',
    subtitle: 'Apuesta 10 Oro · Premio 24 Oro',
    portrait: 'assets/portrait-innkeeper.jpg',
    hp: 62,
    armor: 2,
    baseEnergy: 3,
    maxEnergy: 3,
    archetype: 'fury',
    betGold: 10,
    rewardGold: 24,
    rewardKnowledge: 2,
    description: 'Varek juega en serio: alterna nieblas carmesíes, escudos y golpes pesados.',
    deck: [
      'strike',
      'savage_cleave',
      'savage_cleave',
      'execution_edge',
      'pierce_thrust',
      'iron_guard',
      'bastion_wall',
      'riposte_stance',
      'battle_fury',
      'spark_surge',
      'blood_pact',
      'field_crimson',
    ],
    intents: [
      { id: 'veteran_slash', type: 'attack_defend', icon: 'saber', label: 'Mandoble Curvo', damage: 9, shield: 6, tone: 'warn' },
      { id: 'crimson_field', type: 'field', icon: 'amulet_blood', label: 'Carta: Niebla Carmesí', fieldId: 'crimson_mist', damage: 6, tone: 'field' },
      { id: 'crushing_blow', type: 'attack', icon: 'greatsword', label: 'Golpe Demoledor', damage: 12, applyStatus: { type: 'bleed', dmg: 2, turns: 2 }, tone: 'danger' },
      { id: 'iron_stance', type: 'defend', icon: 'armor_heavy', label: 'Bastión de Taberna', shield: 11, applyPlayerStatus: { type: 'weak', turns: 1 }, tone: 'buff' },
    ],
  },
  mist_challenger: {
    id: 'mist_challenger',
    title: 'Sombra del Valle',
    name: 'Duelista Espectral',
    subtitle: 'Apuesta 20 Oro · Premio 46 Oro',
    portrait: 'assets/enemy-wraith.jpg',
    hp: 74,
    armor: 2,
    baseEnergy: 3,
    maxEnergy: 3,
    enrageEnergy: 4,
    archetype: 'venom',
    betGold: 20,
    rewardGold: 46,
    rewardKnowledge: 3,
    description: 'Retador oscuro de la taberna: invoca Ciénaga Maldita y drena vitalidad.',
    deck: [
      'twin_slash',
      'venom_fang',
      'venom_fang',
      'shadow_ambush',
      'pierce_thrust',
      'evasive_veil',
      'riposte_stance',
      'hex_weakness',
      'spark_surge',
      'blood_pact',
      'field_mire',
      'field_iron',
    ],
    intents: [
      { id: 'mire_field', type: 'field', icon: 'ring_mist', label: 'Carta: Ciénaga Maldita', fieldId: 'cursed_mire', damage: 6, tone: 'field' },
      { id: 'spectral_drain', type: 'attack', icon: 'scythe', label: 'Toque Drenante', damage: 11, drainHp: 4, tone: 'danger' },
      { id: 'cursed_hex', type: 'debuff', icon: 'amulet_cursed', label: 'Maldición Abisal', damage: 7, applyPlayerStatus: { type: 'vuln', turns: 2 }, tone: 'warn' },
      { id: 'iron_shift', type: 'field', icon: 'rock_crag', label: 'Carta: Páramo Férreo', fieldId: 'iron_barrens', shield: 10, damage: 7, tone: 'field' },
    ],
  },
};

export const CARD_OPPONENT_ORDER = ['varek_practice', 'varek_wager', 'mist_challenger'];

export function getCardData(cardId) {
  return CARDS[cardId] || null;
}

export function getFieldConfig(fieldId) {
  return FIELD_EFFECTS[fieldId] || FIELD_EFFECTS.neutral;
}

export function getCardOpponent(opponentId) {
  return CARD_OPPONENTS[opponentId] || CARD_OPPONENTS.varek_practice;
}

export function getOpponentDeck(opponentId) {
  const opp = getCardOpponent(opponentId);
  return [...(opp.deck || [])];
}

export function getStarterDeckForClass(classId) {
  if (classId === 'rogue') {
    return [
      'twin_slash',
      'twin_slash',
      'venom_fang',
      'venom_fang',
      'pierce_thrust',
      'shadow_ambush',
      'evasive_veil',
      'riposte_stance',
      'hex_weakness',
      'spark_surge',
      'field_mire',
      'field_crimson',
    ];
  }
  return [
    'strike',
    'strike',
    'savage_cleave',
    'execution_edge',
    'pierce_thrust',
    'iron_guard',
    'iron_guard',
    'bastion_wall',
    'riposte_stance',
    'battle_fury',
    'blood_pact',
    'field_hearth',
    'field_crimson',
  ].slice(0, 12);
}

const CARD_CATALOG_TYPE_ORDER = ['attack', 'defense', 'tactic', 'field'];

export function getCardCatalogIds() {
  const cards = Object.values(CARDS);
  const ordered = [];
  for (const type of CARD_CATALOG_TYPE_ORDER) {
    for (const card of cards) {
      if (card.type === type) ordered.push(card.id);
    }
  }
  return ordered;
}

export function getCardIllustrationStats() {
  const cards = Object.values(CARDS);
  const total = cards.length;
  const illustrated = cards.filter((c) => Boolean(c.art)).length;
  return { total, illustrated, pending: total - illustrated };
}

export const WORLD_ENEMY_DECKS = {
  snake: {
    baseEnergy: 2,
    maxEnergy: 2,
    attackBonus: 0,
    luck: 8,
    deck: [
      'venom_fang',
      'venom_fang',
      'pierce_thrust',
      'twin_slash',
      'strike',
      'evasive_veil',
      'evasive_veil',
      'riposte_stance',
      'hex_weakness',
      'spark_surge',
      'field_mire',
      'strike',
    ],
  },
  bandit: {
    baseEnergy: 2,
    maxEnergy: 3,
    attackBonus: 0,
    luck: 12,
    deck: [
      'twin_slash',
      'twin_slash',
      'strike',
      'savage_cleave',
      'pierce_thrust',
      'iron_guard',
      'evasive_veil',
      'riposte_stance',
      'battle_fury',
      'spark_surge',
      'strike',
      'iron_guard',
    ],
  },
  ash_wolf: {
    baseEnergy: 2,
    maxEnergy: 3,
    attackBonus: 1,
    luck: 12,
    deck: [
      'strike',
      'twin_slash',
      'savage_cleave',
      'savage_cleave',
      'shadow_ambush',
      'iron_guard',
      'evasive_veil',
      'battle_fury',
      'battle_fury',
      'spark_surge',
      'field_crimson',
      'strike',
    ],
  },
  wraith: {
    baseEnergy: 3,
    maxEnergy: 3,
    attackBonus: 1,
    luck: 14,
    deck: [
      'venom_fang',
      'pierce_thrust',
      'shadow_ambush',
      'twin_slash',
      'evasive_veil',
      'evasive_veil',
      'riposte_stance',
      'hex_weakness',
      'hex_weakness',
      'spark_surge',
      'blood_pact',
      'field_mire',
    ],
  },
  mist_cultist: {
    baseEnergy: 3,
    maxEnergy: 3,
    attackBonus: 1,
    luck: 14,
    deck: [
      'venom_fang',
      'venom_fang',
      'pierce_thrust',
      'shadow_ambush',
      'iron_guard',
      'evasive_veil',
      'hex_weakness',
      'hex_weakness',
      'spark_surge',
      'blood_pact',
      'field_mire',
      'field_crimson',
    ],
  },
  mire_stalker: {
    baseEnergy: 3,
    maxEnergy: 3,
    attackBonus: 2,
    luck: 16,
    deck: [
      'twin_slash',
      'venom_fang',
      'venom_fang',
      'pierce_thrust',
      'shadow_ambush',
      'shadow_ambush',
      'evasive_veil',
      'riposte_stance',
      'hex_weakness',
      'spark_surge',
      'field_mire',
      'savage_cleave',
    ],
  },
  abyss_sentinel: {
    baseEnergy: 3,
    maxEnergy: 3,
    attackBonus: 2,
    luck: 16,
    deck: [
      'savage_cleave',
      'execution_edge',
      'execution_edge',
      'pierce_thrust',
      'iron_guard',
      'bastion_wall',
      'bastion_wall',
      'riposte_stance',
      'battle_fury',
      'hex_weakness',
      'field_iron',
      'field_crimson',
    ],
  },
  ruins_guardian: {
    baseEnergy: 3,
    maxEnergy: 3,
    enrageEnergy: 4,
    attackBonus: 1,
    luck: 12,
    deck: [
      'strike',
      'savage_cleave',
      'savage_cleave',
      'execution_edge',
      'pierce_thrust',
      'bastion_wall',
      'bastion_wall',
      'iron_guard',
      'riposte_stance',
      'battle_fury',
      'field_iron',
      'field_hearth',
    ],
  },
  hollow_knight: {
    baseEnergy: 3,
    maxEnergy: 3,
    enrageEnergy: 4,
    attackBonus: 2,
    luck: 16,
    deck: [
      'savage_cleave',
      'execution_edge',
      'execution_edge',
      'pierce_thrust',
      'pierce_thrust',
      'bastion_wall',
      'riposte_stance',
      'riposte_stance',
      'battle_fury',
      'hex_weakness',
      'field_iron',
      'field_crimson',
    ],
  },
  mist_lord: {
    baseEnergy: 3,
    maxEnergy: 3,
    enrageEnergy: 4,
    attackBonus: 3,
    luck: 20,
    deck: [
      'venom_fang',
      'savage_cleave',
      'execution_edge',
      'shadow_ambush',
      'pierce_thrust',
      'bastion_wall',
      'evasive_veil',
      'riposte_stance',
      'battle_fury',
      'hex_weakness',
      'field_crimson',
      'field_mire',
    ],
  },
};

export function getWorldEnemyDeckProfile(enemyId) {
  return WORLD_ENEMY_DECKS[enemyId] || WORLD_ENEMY_DECKS.bandit;
}

export const BIOME_CARD_POOLS = {
  ash_valley: [
    'strike',
    'twin_slash',
    'pierce_thrust',
    'savage_cleave',
    'iron_guard',
    'riposte_stance',
    'battle_fury',
    'spark_surge',
    'field_hearth',
  ],
  shadow_mire: [
    'twin_slash',
    'venom_fang',
    'shadow_ambush',
    'evasive_veil',
    'hex_weakness',
    'spark_surge',
    'blood_pact',
    'field_mire',
  ],
  iron_barrens: [
    'pierce_thrust',
    'savage_cleave',
    'execution_edge',
    'iron_guard',
    'bastion_wall',
    'riposte_stance',
    'battle_fury',
    'field_iron',
  ],
  abyss_citadel: [
    'execution_edge',
    'shadow_ambush',
    'venom_fang',
    'bastion_wall',
    'evasive_veil',
    'hex_weakness',
    'blood_pact',
    'field_crimson',
    'field_mire',
  ],
  watchtower: [
    'spark_surge',
    'battle_fury',
    'hex_weakness',
    'evasive_veil',
    'riposte_stance',
    'field_hearth',
    'field_crimson',
    'field_iron',
    'field_mire',
  ],
  boss: [
    'execution_edge',
    'shadow_ambush',
    'bastion_wall',
    'blood_pact',
    'hex_weakness',
    'battle_fury',
    'field_crimson',
    'field_iron',
    'field_mire',
  ],
};

export function rollCardPackChoices(poolKey = 'ash_valley', count = 3, rng = Math.random) {
  const basePool = BIOME_CARD_POOLS[poolKey] || BIOME_CARD_POOLS.ash_valley;
  const uniquePool = [...new Set(basePool)].filter((id) => Boolean(CARDS[id]));
  const fullFallback = Object.keys(CARDS).filter((id) => !uniquePool.includes(id));

  const shuffle = (arr) => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const picked = shuffle(uniquePool).slice(0, count);
  if (picked.length < count) {
    for (const extraId of shuffle(fullFallback)) {
      if (picked.length >= count) break;
      picked.push(extraId);
    }
  }
  return picked;
}

export const CAMPFIRE_BLESSINGS = {
  ember_spark: {
    id: 'ember_spark',
    name: 'BRASA DE ENERGÍA',
    shortLabel: '+1⚡ T1',
    desc: 'Empiezas tu próximo duelo con +1 Energía adicional en el Turno 1.',
    bonusEnergy: 1,
  },
  ember_aegis: {
    id: 'ember_aegis',
    name: 'ÉGIDA DE CENIZA',
    shortLabel: '+6 ESC',
    desc: 'Empiezas tu próximo duelo con +6 de Escudo inicial.',
    bonusShield: 6,
  },
  ember_fury: {
    id: 'ember_fury',
    name: 'LLAMA DE FURIA',
    shortLabel: 'FURIA 2T',
    desc: 'Empiezas tu próximo duelo con Furia (+30% daño) durante 2 turnos.',
    furyTurns: 2,
  },
  ember_focus: {
    id: 'ember_focus',
    name: 'VISIÓN DEL RESCOLDO',
    shortLabel: '+1 CARTA',
    desc: 'Robas +1 carta extra en tu mano inicial del próximo duelo.',
    bonusDraw: 1,
  },
};

export function getCampfireBlessing(id) {
  return CAMPFIRE_BLESSINGS[id] || null;
}

export const CARD_SHOP_PACKS = [
  {
    id: 'pack_apprentice',
    poolKey: 'ash_valley',
    tier: 'bronze',
    name: 'Sobre del Aprendiz',
    desc: '3 cartas aleatorias. Ideal para ampliar tu colección.',
    price: 15,
    tag: '3 CARTAS · COMÚN / RARA',
    weights: { common: 0.56, rare: 0.30, epic: 0.11, mythic: 0.03 },
    guaranteedMinRarity: 'common',
  },
  {
    id: 'pack_veteran',
    poolKey: 'shadow_mire',
    tier: 'silver',
    name: 'Sobre del Veterano',
    desc: '3 cartas aleatorias con al menos 1 Rara o superior.',
    price: 24,
    tag: '3 CARTAS · 1+ RARA',
    weights: { common: 0.34, rare: 0.40, epic: 0.20, mythic: 0.06 },
    guaranteedMinRarity: 'rare',
  },
  {
    id: 'pack_elite',
    poolKey: 'iron_barrens',
    tier: 'amethyst',
    name: 'Sobre de la Élite',
    desc: '3 cartas de alto rango con al menos 1 Épica garantizada.',
    price: 36,
    tag: '3 CARTAS · 1+ ÉPICA',
    weights: { common: 0.18, rare: 0.38, epic: 0.32, mythic: 0.12 },
    guaranteedMinRarity: 'epic',
  },
  {
    id: 'pack_mythic',
    poolKey: 'abyss_citadel',
    tier: 'crimson',
    name: 'Sobre Mítico del Rescoldo',
    desc: '3 cartas selectas con altísima probabilidad Mítica.',
    price: 50,
    tag: '3 CARTAS · ÉPICA / MÍTICA',
    weights: { common: 0.08, rare: 0.27, epic: 0.40, mythic: 0.25 },
    guaranteedMinRarity: 'epic',
  },
];

export function rollBoosterPackCards(packOrId = 'pack_apprentice', count = 3, rng = Math.random) {
  const spec =
    typeof packOrId === 'string'
      ? CARD_SHOP_PACKS.find((p) => p.id === packOrId) || CARD_SHOP_PACKS[0]
      : packOrId || CARD_SHOP_PACKS[0];
  const weights = spec.weights || { common: 0.56, rare: 0.3, epic: 0.11, mythic: 0.03 };
  const minRarity = spec.guaranteedMinRarity || 'common';
  const minRank = getCardRarityInfo(minRarity).rank;

  const byRarity = { common: [], rare: [], epic: [], mythic: [] };
  for (const card of Object.values(CARDS)) {
    const r = byRarity[card.rarity] ? card.rarity : 'common';
    byRarity[r].push(card.id);
  }

  const pickRarityKey = (allowBelowMin = true) => {
    const entries = Object.entries(weights).filter(([rKey]) => {
      if (!byRarity[rKey] || byRarity[rKey].length === 0) return false;
      return allowBelowMin || getCardRarityInfo(rKey).rank >= minRank;
    });
    const total = entries.reduce((acc, [, w]) => acc + Math.max(0, w), 0);
    if (total <= 0) return minRarity;
    let roll = rng() * total;
    for (const [rKey, w] of entries) {
      roll -= Math.max(0, w);
      if (roll <= 0) return rKey;
    }
    return entries[entries.length - 1][0];
  };

  const picked = [];
  for (let i = 0; i < count; i += 1) {
    const mustHitMin =
      i === count - 1 &&
      !picked.some((id) => getCardRarityInfo(CARDS[id]?.rarity).rank >= minRank);
    const chosenRarity = pickRarityKey(!mustHitMin);
    const allEligible = byRarity[chosenRarity]?.length ? byRarity[chosenRarity] : Object.keys(CARDS);
    const fresh = allEligible.filter((id) => !picked.includes(id));
    const pool = fresh.length > 0 ? fresh : allEligible;
    const cardId = pool[Math.floor(rng() * pool.length)] || Object.keys(CARDS)[0];
    picked.push(cardId);
  }

  return picked.sort(
    (a, b) => getCardRarityInfo(CARDS[a]?.rarity).rank - getCardRarityInfo(CARDS[b]?.rarity).rank
  );
}

export const CARD_SHOP_SINGLES = [
  { cardId: 'spark_surge', price: 16 },
  { cardId: 'battle_fury', price: 18 },
  { cardId: 'hex_weakness', price: 20 },
  { cardId: 'blood_pact', price: 22 },
  { cardId: 'execution_edge', price: 24 },
  { cardId: 'field_crimson', price: 26 },
];
