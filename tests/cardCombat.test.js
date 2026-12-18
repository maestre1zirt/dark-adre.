import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BIOME_CARD_POOLS,
  CAMPFIRE_BLESSINGS,
  CARD_OPPONENTS,
  CARD_RARITIES,
  CARD_SHOP_PACKS,
  CARD_SHOP_SINGLES,
  CARDS,
  FIELD_EFFECTS,
  WORLD_ENEMY_DECKS,
  getCardCatalogIds,
  getCardIllustrationStats,
  getHighestRarity,
  getOpponentDeck,
  getStarterDeckForClass,
  getWorldEnemyDeckProfile,
  rollBoosterPackCards,
  rollCardPackChoices,
} from '../src/data/cards.js';
import { ENEMIES } from '../src/data/enemies.js';
import {
  BASE_MAX_ENERGY,
  ENEMY_HAND_SIZE,
  HAND_SIZE,
  beginEnemyTurn,
  chooseNextEnemyCard,
  computeWorldCardRewards,
  createCardDuel,
  endPlayerTurn,
  finishEnemyTurn,
  getComboTier,
  getEffectiveCardPreview,
  getEnemyCardIntent,
  playCard,
  stepEnemyCardPlay,
} from '../src/engine/cardCombat.js';

const NO_CRIT_RNG = () => 0.99;

test('mazos iniciales de Berserker y Pícara tienen 12 cartas válidas y todas las categorías', () => {
  for (const classId of ['berserker', 'rogue']) {
    const deck = getStarterDeckForClass(classId);
    assert.equal(deck.length, 12);
    const types = new Set();
    for (const id of deck) {
      assert.ok(CARDS[id], `Carta desconocida en mazo ${classId}: ${id}`);
      types.add(CARDS[id].type);
    }
    assert.ok(types.has('attack'));
    assert.ok(types.has('defense'));
    assert.ok(types.has('tactic'));
    assert.ok(types.has('field'));
  }
});

test('createCardDuel inicializa mano de 5 cartas, 3/3 energía y campo neutral', () => {
  const duel = createCardDuel({
    classId: 'berserker',
    heroName: 'Freya',
    stats: { maxHp: 52, armor: 2, attack: 12, luck: 15 },
    opponentId: 'varek_practice',
    rng: NO_CRIT_RNG,
  });

  assert.equal(duel.status, 'active');
  assert.equal(duel.turn, 1);
  assert.equal(duel.energy, BASE_MAX_ENERGY);
  assert.equal(duel.maxEnergy, BASE_MAX_ENERGY);
  assert.equal(duel.hand.length, HAND_SIZE);
  assert.equal(duel.drawPile.length, 7);
  assert.equal(duel.discardPile.length, 0);
  assert.equal(duel.field.id, 'neutral');
  assert.equal(duel.enemy.hp, CARD_OPPONENTS.varek_practice.hp);
});

test('gasta energía correctamente, rechaza cartas caras e implementa ataques múltiples y perforantes', () => {
  const duel = createCardDuel({
    classId: 'rogue',
    stats: { maxHp: 46, armor: 1, attack: 10, luck: 10 },
    rng: NO_CRIT_RNG,
  });

  duel.hand = ['twin_slash', 'pierce_thrust', 'savage_cleave'];
  duel.enemy.shield = 6;
  duel.enemy.armor = 2;
  const startHp = duel.enemy.hp;

  // Estocada Perforante (1⚡, 7 daño) ignora Escudo y Armadura completos
  const pierceRes = playCard(duel, 1, { rng: NO_CRIT_RNG });
  assert.equal(pierceRes.played, true);
  assert.equal(duel.energy, 2);
  assert.equal(duel.enemy.shield, 6);
  assert.equal(duel.enemy.hp, startHp - 7);

  // Corte Doble (1⚡, 5 × 2 golpes) rompe escudo y golpea HP
  const twinRes = playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(twinRes.played, true);
  assert.equal(duel.energy, 1);
  assert.equal(duel.enemy.shield, 0);
  assert.ok(duel.enemy.hp < startHp - 7);

  // Hachazo Desgarrador cuesta 2⚡ pero solo queda 1⚡ -> rechazado
  const blockedRes = playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(blockedRes.played, false);
  assert.equal(duel.energy, 1);
});

test('cartas de defensa otorgan escudo, armadura permanente y contraataque (Réplica)', () => {
  const duel = createCardDuel({
    classId: 'berserker',
    stats: { maxHp: 52, armor: 1, attack: 10, luck: 10 },
    opponentId: 'varek_practice',
    rng: NO_CRIT_RNG,
  });

  duel.hand = ['bastion_wall', 'riposte_stance'];
  playCard(duel, 0, { rng: NO_CRIT_RNG }); // +13 esc, +2 ARM (2⚡)
  assert.equal(duel.player.shield, 13);
  assert.equal(duel.player.armor, 3);

  playCard(duel, 0, { rng: NO_CRIT_RNG }); // +6 esc, réplica 7 (1⚡)
  assert.equal(duel.player.shield, 19);
  assert.equal(duel.player.riposte, 7);

  const enemyHpBefore = duel.enemy.hp;
  const playerHpBefore = duel.player.hp;
  duel.enemy.hand = ['strike'];
  endPlayerTurn(duel, { rng: NO_CRIT_RNG }); // Varek ataca por 8 -> absorbido por escudo y recibe réplica

  assert.equal(duel.player.hp, playerHpBefore);
  assert.ok(duel.enemy.hp < enemyHpBefore);
  assert.equal(duel.turn, 2);
  assert.equal(duel.player.shield, 0);
  assert.equal(duel.energy, BASE_MAX_ENERGY);
  assert.equal(duel.hand.length, HAND_SIZE);
});

test('cartas tácticas aplican bufos, nerfeos, robo y ganancia de energía', () => {
  const duel = createCardDuel({
    classId: 'berserker',
    stats: { maxHp: 50, armor: 1, attack: 10, luck: 10 },
    rng: NO_CRIT_RNG,
  });

  duel.hand = ['battle_fury', 'hex_weakness', 'blood_pact', 'strike'];
  duel.drawPile = ['iron_guard', 'spark_surge', 'venom_fang'];

  playCard(duel, 0, { rng: NO_CRIT_RNG }); // Grito de Furia (+1 carta)
  assert.equal(duel.player.buffs.furyTurns, 2);
  assert.equal(duel.energy, 2);

  playCard(duel, 0, { rng: NO_CRIT_RNG }); // Maldición de Niebla (weak + vuln)
  assert.equal(duel.enemy.statuses.weakTurns, 2);
  assert.equal(duel.enemy.statuses.vulnTurns, 2);

  const intent = getEnemyCardIntent(duel);
  assert.ok(intent.effectiveDamage < duel.enemy.intents[0].damage);

  const preview = getEffectiveCardPreview(duel, 'strike');
  assert.equal(preview.damageTrend, 'buff');
  assert.ok(preview.damage > CARDS.strike.baseDamage);

  playCard(duel, 0, { rng: NO_CRIT_RNG }); // Pacto Carmesí: -3 HP, +2 ⚡, roba 1
  assert.equal(duel.player.hp, 47);
  assert.equal(duel.energy, 3);
});

test('cartas de Campo cambian el escenario, aplican bufos/nerfeos globales y expiran tras 3 turnos', () => {
  const duel = createCardDuel({
    classId: 'berserker',
    stats: { maxHp: 50, armor: 1, attack: 10, luck: 10 },
    rng: NO_CRIT_RNG,
  });

  // 1) Niebla Carmesí: sube ataque y reduce escudos
  duel.hand = ['field_crimson', 'strike', 'iron_guard'];
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.field.id, 'crimson_mist');
  assert.equal(duel.field.turnsLeft, FIELD_EFFECTS.crimson_mist.durationTurns);

  const crimsonStrike = getEffectiveCardPreview(duel, 'strike');
  const crimsonShield = getEffectiveCardPreview(duel, 'iron_guard');
  assert.equal(crimsonStrike.damageTrend, 'buff');
  assert.equal(crimsonShield.shieldTrend, 'nerf');

  // 2) Páramo de Hierro: reemplaza campo, sube defensa y reduce ataque
  duel.hand = ['field_iron', 'strike', 'iron_guard'];
  duel.energy = 3;
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.field.id, 'iron_barrens');
  assert.equal(getEffectiveCardPreview(duel, 'strike').damageTrend, 'nerf');
  assert.equal(getEffectiveCardPreview(duel, 'iron_guard').shieldTrend, 'buff');

  // 3) Ciénaga Maldita: ataques aplican Veneno adicional
  duel.hand = ['field_mire', 'strike'];
  duel.energy = 3;
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.enemy.statuses.poisonTurns > 0);

  // 4) Hoguera del Rescoldo: cura +3 HP al final del turno y expira a neutral tras 3 turnos
  duel.hand = ['field_hearth'];
  duel.energy = 3;
  duel.player.hp = 40;
  duel.enemy.hand = ['iron_guard'];
  duel.enemy.drawPile = ['iron_guard', 'iron_guard', 'iron_guard', 'iron_guard', 'iron_guard'];
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  endPlayerTurn(duel, { rng: NO_CRIT_RNG });
  assert.equal(duel.player.hp, 43);
  assert.equal(duel.field.turnsLeft, 2);

  duel.enemy.hand = ['iron_guard'];
  endPlayerTurn(duel, { rng: NO_CRIT_RNG });
  assert.equal(duel.field.turnsLeft, 1);

  duel.enemy.hand = ['iron_guard'];
  endPlayerTurn(duel, { rng: NO_CRIT_RNG });
  assert.equal(duel.field.id, 'neutral');
});

test('baraja descarte automáticamente al vaciar pila de robo y resuelve victoria/derrota', () => {
  const duel = createCardDuel({
    classId: 'berserker',
    stats: { maxHp: 50, armor: 0, attack: 10, luck: 10 },
    rng: NO_CRIT_RNG,
  });

  duel.drawPile = ['strike'];
  duel.discardPile = ['iron_guard', 'twin_slash', 'venom_fang', 'spark_surge', 'battle_fury'];
  duel.hand = ['strike'];
  duel.enemy.hand = ['strike'];

  endPlayerTurn(duel, { rng: NO_CRIT_RNG });
  assert.equal(duel.hand.length, HAND_SIZE);
  assert.equal(duel.discardPile.length, 0);

  // Victoria al dejar enemigo en 0 HP
  duel.hand = ['execution_edge'];
  duel.energy = 3;
  duel.enemy.hp = 4;
  duel.enemy.shield = 0;
  duel.enemy.armor = 0;
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.status, 'victory');

  // Derrota cuando el rival mata al jugador
  const loseDuel = createCardDuel({ classId: 'rogue', stats: { maxHp: 46, armor: 0 }, rng: NO_CRIT_RNG });
  loseDuel.player.hp = 3;
  loseDuel.player.shield = 0;
  loseDuel.enemy.hand = ['execution_edge'];
  loseDuel.enemy.energy = 3;
  endPlayerTurn(loseDuel, { rng: NO_CRIT_RNG });
  assert.equal(loseDuel.status, 'defeat');
});

test('las 19 cartas y los 4 terrenos de Campo tienen arte PC-98 válido en disco', () => {
  for (const id of Object.keys(CARDS)) {
    assert.ok(CARDS[id]?.art, `Falta art en carta ${id}`);
  }
  for (const fid of ['neutral', 'hearth_ember', 'crimson_mist', 'iron_barrens', 'cursed_mire']) {
    assert.ok(FIELD_EFFECTS[fid]?.art, `Falta art en terreno ${fid}`);
  }

  for (const entry of [...Object.values(CARDS), ...Object.values(FIELD_EFFECTS)]) {
    if (!entry.art) continue;
    const fullPath = path.join(process.cwd(), entry.art);
    assert.ok(fs.existsSync(fullPath), `Archivo de arte faltante: ${entry.art}`);
    assert.ok(fs.statSync(fullPath).size > 0, `Archivo de arte vacío: ${entry.art}`);
  }
});

test('cada tipo de carta registra VFX, SFX específicos y actualiza lastTableCard y lastOpponentAction', () => {
  const duel = createCardDuel({ classId: 'berserker', stats: { maxHp: 52, attack: 10, armor: 1 }, rng: NO_CRIT_RNG });

  duel.hand = ['twin_slash', 'pierce_thrust', 'riposte_stance', 'battle_fury', 'hex_weakness', 'spark_surge', 'field_hearth'];
  duel.drawPile = ['strike', 'iron_guard', 'strike', 'strike', 'strike', 'strike', 'strike'];
  duel.energy = 10;

  // Ataque doble
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastEnemyVfx.includes('slash_twin'));
  assert.ok(duel.lastArenaVfx.includes('cast_attack'));
  assert.ok(duel.lastSfx.includes('card_twin'));
  assert.equal(duel.lastTableCard?.owner, 'player');
  assert.equal(duel.lastTableCard?.id, 'twin_slash');

  // Estocada perforante
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastEnemyVfx.includes('slash_pierce'));
  assert.ok(duel.lastSfx.includes('card_pierce'));

  // Defensa con réplica
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastPlayerVfx.includes('shield_barrier'));
  assert.ok(duel.lastPlayerVfx.includes('riposte_aura'));
  assert.ok(duel.lastArenaVfx.includes('cast_defense'));

  // Táctica Furia
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastPlayerVfx.includes('fury_aura'));
  assert.ok(duel.lastArenaVfx.includes('cast_tactic'));

  // Táctica Maldición
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastEnemyVfx.includes('hex_curse'));
  assert.ok(duel.lastSfx.includes('card_hex'));

  // Táctica Energía
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastPlayerVfx.includes('energy_spark'));
  assert.ok(duel.lastSfx.includes('card_energy'));

  // Carta de Campo
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastArenaVfx.includes('field_shift'));
  assert.ok(duel.lastArenaVfx.includes('field_wave_ember'));
  assert.ok(duel.lastSfx.includes('field_shift'));

  // Al terminar turno, el oponente registra su jugada visible en lastOpponentAction y lastTableCard
  endPlayerTurn(duel, { rng: NO_CRIT_RNG });
  assert.ok(duel.lastSfx.includes('enemy_card_reveal'));
  assert.equal(duel.lastOpponentAction?.owner, 'enemy');
  assert.equal(duel.lastTableCard?.owner, 'enemy');
  assert.ok(duel.lastTableCard?.name);
  assert.ok(duel.lastTableCard?.outcome);
});

test('getCardCatalogIds y getCardIllustrationStats devuelven las 19 cartas ordenadas y conteo exacto de artes', () => {
  const catalogIds = getCardCatalogIds();
  assert.equal(catalogIds.length, 19);
  assert.equal(new Set(catalogIds).size, 19);

  const types = catalogIds.map((id) => CARDS[id].type);
  const firstDefense = types.indexOf('defense');
  const firstTactic = types.indexOf('tactic');
  const firstField = types.indexOf('field');
  assert.ok(firstDefense > 0 && firstTactic > firstDefense && firstField > firstTactic);

  const stats = getCardIllustrationStats();
  assert.deepEqual(stats, { total: 19, illustrated: 19, pending: 0 });
});

test('mano del rival (abanico), descuento por turno, recarga y metadatos de lanzamiento/robo 3D', () => {
  const duel = createCardDuel({
    classId: 'rogue',
    heroName: 'Kael',
    stats: { maxHp: 46, attack: 11, armor: 1 },
    opponentId: 'varek_practice',
    rng: NO_CRIT_RNG,
  });

  assert.equal(duel.enemy.handCount, ENEMY_HAND_SIZE);
  assert.equal(duel.lastActionType, 'deal');
  assert.equal(duel.lastDrawnCount, HAND_SIZE);

  // Jugar carta con robo suma whoosh, sourceSlotOffset y lastDrawnCount
  duel.hand = ['strike', 'spark_surge', 'iron_guard'];
  duel.drawPile = ['strike', 'twin_slash', 'strike', 'strike', 'strike', 'strike'];
  duel.energy = 3;

  playCard(duel, 1, { rng: NO_CRIT_RNG });
  assert.equal(duel.lastActionType, 'player_play');
  assert.ok(duel.lastSfx.includes('card_whoosh'));
  assert.ok(duel.lastSfx.includes('card_draw'));
  assert.equal(typeof duel.lastTableCard?.sourceSlotOffset, 'number');
  assert.equal(duel.lastDrawnCount, 1);

  // Durante el turno enemigo paso a paso (con 3⚡ desde Turno 2): cada carta jugada descuenta 1 carta de su mano en abanico
  duel.turn = 2;
  duel.enemy.hand = ['strike', 'iron_guard', 'pierce_thrust', 'field_hearth', 'savage_cleave'];
  beginEnemyTurn(duel, { rng: NO_CRIT_RNG });
  assert.equal(duel.turnPhase, 'enemy');
  assert.equal(duel.enemy.handCount, ENEMY_HAND_SIZE);

  const step1 = stepEnemyCardPlay(duel, { rng: NO_CRIT_RNG });
  assert.equal(step1.played, true);
  assert.equal(duel.lastActionType, 'enemy_play');
  assert.ok(duel.lastSfx.includes('card_whoosh'));
  assert.ok(duel.lastSfx.includes('enemy_card_reveal'));
  assert.equal(duel.enemy.handCount, ENEMY_HAND_SIZE - 1);

  const step2 = stepEnemyCardPlay(duel, { rng: NO_CRIT_RNG });
  assert.equal(step2.played, true);
  assert.equal(duel.enemy.handCount, ENEMY_HAND_SIZE - 2);
  assert.equal(duel.enemyComboCount, 2);
  assert.ok(duel.lastSfx.includes('combo_tier_2'));
  assert.ok(duel.lastArenaVfx.includes('combo_tier_2'));
  assert.ok(duel.lastArenaVfx.includes('combo_owner_enemy'));

  // Al cerrar el turno rival se reparten nuevas 5 cartas a ambos
  finishEnemyTurn(duel, { rng: NO_CRIT_RNG });
  assert.equal(duel.turnPhase, 'player');
  assert.equal(duel.enemy.handCount, ENEMY_HAND_SIZE);
  assert.equal(duel.lastEnemyHandRefilled, true);
  assert.equal(duel.lastDrawnCount, HAND_SIZE);
});

test('todos los rivales tienen mazo real de 12 cartas válidas del catálogo', () => {
  for (const oppId of ['varek_practice', 'varek_wager', 'mist_challenger']) {
    const deck = getOpponentDeck(oppId);
    assert.equal(deck.length, 12, `Mazo inválido para ${oppId}`);
    for (const cardId of deck) {
      assert.ok(CARDS[cardId], `Carta desconocida ${cardId} en mazo de ${oppId}`);
    }
  }
});

test('IA táctica justa prioriza combos en orden, defensa en peligro y perforación contra escudo', () => {
  const duel = createCardDuel({
    classId: 'berserker',
    stats: { maxHp: 52, armor: 1 },
    opponentId: 'varek_wager',
    rng: NO_CRIT_RNG,
  });

  // 1) Secuencia bufo -> ataque (Grito de Furia antes que Tajo Firme)
  duel.enemy.energy = 3;
  duel.enemy.hand = ['strike', 'battle_fury'];
  assert.equal(duel.enemy.hand[chooseNextEnemyCard(duel)], 'battle_fury');

  // 2) Secuencia estado -> remate (Hoja Ponzoñosa antes que Emboscada Letal si hay energía para ambas)
  duel.enemy.energy = 3;
  duel.enemy.hand = ['shadow_ambush', 'venom_fang'];
  assert.equal(duel.enemy.hand[chooseNextEnemyCard(duel)], 'venom_fang');
  duel.player.statuses.poisonTurns = 2;
  assert.equal(duel.enemy.hand[chooseNextEnemyCard(duel)], 'shadow_ambush');

  // 3) Contrajuego contra escudo alto del jugador: perfora escudo en lugar de golpe normal
  duel.player.statuses.poisonTurns = 0;
  duel.player.shield = 12;
  duel.enemy.energy = 3;
  duel.enemy.hand = ['strike', 'pierce_thrust'];
  assert.equal(duel.enemy.hand[chooseNextEnemyCard(duel)], 'pierce_thrust');

  // 4) Supervivencia defensiva cuando el rival tiene poca vida (< 45%)
  duel.player.shield = 0;
  duel.enemy.hp = Math.floor(duel.enemy.maxHp * 0.3);
  duel.enemy.shield = 0;
  duel.enemy.energy = 3;
  duel.enemy.hand = ['strike', 'bastion_wall'];
  assert.equal(duel.enemy.hand[chooseNextEnemyCard(duel)], 'bastion_wall');
});

test('réplica simétrica: el enemigo puede activar Furia y devolver daño por Réplica', () => {
  const duel = createCardDuel({
    classId: 'rogue',
    stats: { maxHp: 50, armor: 0, attack: 10 },
    opponentId: 'varek_wager',
    rng: NO_CRIT_RNG,
  });

  duel.player.armor = 0;
  duel.enemy.riposte = 6;
  duel.hand = ['twin_slash'];
  const playerHpBefore = duel.player.hp;
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.player.hp, playerHpBefore - 6);
  assert.ok(duel.lastSfx.includes('riposte'));
});

test('sistema progresivo de combos (niveles 2 a 5) emite rayos VFX y audio FM escalonados', () => {
  assert.equal(getComboTier(0), 0);
  assert.equal(getComboTier(1), 0);
  assert.equal(getComboTier(2), 2);
  assert.equal(getComboTier(3), 3);
  assert.equal(getComboTier(4), 4);
  assert.equal(getComboTier(5), 5);
  assert.equal(getComboTier(7), 5);

  const duel = createCardDuel({
    classId: 'berserker',
    stats: { maxHp: 52, armor: 1, attack: 10 },
    opponentId: 'mist_challenger',
    rng: NO_CRIT_RNG,
  });

  duel.enemy.hp = 99;
  duel.enemy.maxHp = 99;
  duel.hand = ['spark_surge', 'spark_surge', 'strike', 'strike', 'strike'];
  duel.drawPile = ['iron_guard', 'iron_guard', 'iron_guard'];
  duel.energy = 3;

  // Carta 1: aún no hay combo tier
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.lastTableCard.comboTier, 0);

  // Carta 2 -> Nivel 2
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.lastTableCard.comboTier, 2);
  assert.ok(duel.lastArenaVfx.includes('combo_tier_2'));
  assert.ok(duel.lastArenaVfx.includes('combo_owner_player'));
  assert.ok(duel.lastSfx.includes('combo_tier_2'));

  // Carta 3 -> Nivel 3 (Descarga de rayo)
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.lastTableCard.comboTier, 3);
  assert.ok(duel.lastArenaVfx.includes('combo_tier_3'));
  assert.ok(duel.lastSfx.includes('combo_tier_3'));

  // Carta 4 -> Nivel 4 (Tormenta Arcana)
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.lastTableCard.comboTier, 4);
  assert.ok(duel.lastArenaVfx.includes('combo_tier_4'));
  assert.ok(duel.lastSfx.includes('combo_tier_4'));

  // Carta 5 -> Nivel 5 (Sobrecarga)
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.lastTableCard.comboTier, 5);
  assert.ok(duel.lastArenaVfx.includes('combo_tier_5'));
  assert.ok(duel.lastSfx.includes('combo_tier_5'));
});

test('todos los monstruos y jefes del mundo abierto tienen mazos de 12 cartas y campo regional persistente', () => {
  for (const enemyId of Object.keys(ENEMIES)) {
    const profile = getWorldEnemyDeckProfile(enemyId);
    assert.ok(WORLD_ENEMY_DECKS[enemyId], `Falta perfil de mazo para ${enemyId}`);
    assert.equal(profile.deck.length, 12, `Mazo inválido para ${enemyId}`);
    for (const cardId of profile.deck) {
      assert.ok(CARDS[cardId], `Carta desconocida ${cardId} para ${enemyId}`);
    }
  }

  const duel = createCardDuel({
    classId: 'berserker',
    heroName: 'Torin',
    stats: { maxHp: 52, armor: 2, attack: 9, luck: 5 },
    worldEnemy: {
      ...ENEMIES.wraith,
      id: 'wraith',
      biomeId: 'shadow_mire',
      biomeName: 'Ciénaga Sombría',
      startFieldId: 'cursed_mire',
    },
    currentPlayerHp: 31,
    rng: NO_CRIT_RNG,
  });

  assert.equal(duel.isWorldCombat, true);
  assert.equal(duel.player.hp, 31);
  assert.equal(duel.field.id, 'cursed_mire');
  assert.equal(duel.field.owner, 'world');

  // El campo del bioma persiste tras cerrar el turno rival
  endPlayerTurn(duel, { rng: NO_CRIT_RNG });
  assert.equal(duel.field.id, 'cursed_mire');
  assert.equal(duel.field.owner, 'world');

  // Sobreescribir con carta de Campo sí dura 3 turnos
  duel.hand = ['field_hearth'];
  duel.energy = 3;
  playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(duel.field.id, 'hearth_ember');
  assert.equal(duel.field.owner, 'player');
  assert.equal(duel.field.turnsLeft, 3);

  const bossRewards = computeWorldCardRewards('mist_lord', 'abyss_citadel', { luck: 5 }, () => 0.1);
  assert.equal(bossRewards.isBoss, true);
  assert.ok(bossRewards.gold > 0);
  assert.ok(bossRewards.knowledge >= 3);
  assert.ok(bossRewards.itemId);
  assert.ok(Array.isArray(bossRewards.cardPack));
  assert.equal(bossRewards.cardPack.length, 3);
});

test('BIOME_CARD_POOLS y rollCardPackChoices devuelven 3 cartas válidas únicas por pool', () => {
  const expectedPools = ['ash_valley', 'shadow_mire', 'iron_barrens', 'abyss_citadel', 'watchtower', 'boss'];
  for (const poolKey of expectedPools) {
    assert.ok(Array.isArray(BIOME_CARD_POOLS[poolKey]), `Falta pool ${poolKey}`);
    const choices = rollCardPackChoices(poolKey, 3, () => 0.37);
    assert.equal(choices.length, 3, `Pool ${poolKey} debe generar 3 cartas`);
    assert.equal(new Set(choices).size, 3, `Pool ${poolKey} debe generar cartas únicas`);
    for (const cardId of choices) {
      assert.ok(CARDS[cardId], `Carta inválida ${cardId} en pool ${poolKey}`);
    }
  }
});

test('createCardDuel usa playerDeck personalizado y resuelve enemy.id de mundo correctamente', () => {
  const customDeck = ['field_hearth', 'field_hearth', 'field_hearth', 'strike', 'strike', 'strike', 'guard', 'guard', 'guard', 'fury_cry'];
  // Verificar usando IDs reales del catálogo para evitar suposiciones si alguno cambia
  const catalogIds = getCardCatalogIds();
  const safeDeck = Array.from({ length: 10 }, () => catalogIds[0]);
  const worldEnemy = { id: 'hollow_knight', biomeId: 'shadow_mire', isBoss: false };

  const duel = createCardDuel({
    classId: 'berserker',
    gender: 'female',
    heroName: 'Freya',
    meta: { equipment: {}, upgrades: { berserker: 1 } },
    worldEnemy,
    playerDeck: safeDeck,
  });

  assert.equal(duel.enemy.id, 'hollow_knight');
  assert.ok(ENEMIES.hollow_knight.hp > ENEMIES.bandit.hp);
  assert.ok(duel.enemy.maxHp >= ENEMIES.hollow_knight.hp);
  assert.equal(duel.enemy.hp, duel.enemy.maxHp);
  assert.equal(duel.hand.length + duel.drawPile.length, safeDeck.length);
  for (const id of [...duel.hand, ...duel.drawPile]) {
    assert.equal(id, safeDeck[0]);
  }
});

test('CAMPFIRE_BLESSINGS aplican bonos en createCardDuel y Tienda de Cartas referencia datos válidos', () => {
  const sparkDuel = createCardDuel({ campfireBlessing: 'ember_spark', rng: NO_CRIT_RNG });
  assert.equal(sparkDuel.energy, BASE_MAX_ENERGY + 1);
  assert.equal(sparkDuel.activeBlessing.id, 'ember_spark');

  const aegisDuel = createCardDuel({ campfireBlessing: 'ember_aegis', rng: NO_CRIT_RNG });
  assert.equal(aegisDuel.player.shield, 6);

  const furyDuel = createCardDuel({ campfireBlessing: 'ember_fury', rng: NO_CRIT_RNG });
  assert.equal(furyDuel.player.buffs.furyTurns, 2);

  const focusDuel = createCardDuel({ campfireBlessing: 'ember_focus', rng: NO_CRIT_RNG });
  assert.equal(focusDuel.hand.length, HAND_SIZE + 1);

  assert.equal(Object.keys(CAMPFIRE_BLESSINGS).length, 4);
  assert.ok(CARD_SHOP_PACKS.length >= 4);
  for (const pack of CARD_SHOP_PACKS) {
    assert.ok(BIOME_CARD_POOLS[pack.poolKey], `Pool inválido en pack ${pack.id}`);
    assert.ok(pack.price > 0);
  }
  assert.ok(CARD_SHOP_SINGLES.length >= 6);
  for (const single of CARD_SHOP_SINGLES) {
    assert.ok(CARDS[single.cardId], `Carta suelta inválida ${single.cardId}`);
    assert.ok(single.price > 0);
  }
});

test('CARD_RARITIES, getHighestRarity y rollBoosterPackCards respetan rarezas y mínimos garantizados', () => {
  const catalogIds = getCardCatalogIds();
  for (const cid of catalogIds) {
    const rarity = CARDS[cid].rarity;
    assert.ok(CARD_RARITIES[rarity], `Rareza inválida ${rarity} en ${cid}`);
  }

  assert.equal(getHighestRarity(['strike', 'savage_cleave']), 'rare');
  assert.equal(getHighestRarity(['strike', 'execution_edge', 'bastion_wall']), 'mythic');

  for (const pack of CARD_SHOP_PACKS) {
    const cards = rollBoosterPackCards(pack, 3, () => 0.12);
    assert.equal(cards.length, 3);
    const minRank = CARD_RARITIES[pack.guaranteedMinRarity || 'common'].rank;
    const bestRank = CARD_RARITIES[getHighestRarity(cards)].rank;
    assert.ok(bestRank >= minRank, `Pack ${pack.id} no cumplió rareza mínima`);
    for (const id of cards) {
      assert.ok(CARDS[id], `Carta inválida ${id} en booster ${pack.id}`);
    }
  }
});


test('efectos especiales únicos por carta (card_fx_*, arena_fx_*) y rotura de escudo (shield_break)', () => {
  const duel = createCardDuel({ opponentId: 'varek_practice', rng: NO_CRIT_RNG });
  duel.hand = ['twin_slash', 'iron_guard', 'battle_fury'];
  duel.energy = 3;
  duel.enemy.shield = 4;

  const resAtk = playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(resAtk.played, true);
  assert.ok(duel.lastEnemyVfx.includes('card_fx_twin_slash'));
  assert.ok(duel.lastEnemyVfx.includes('shield_break'));
  assert.ok(duel.lastArenaVfx.includes('arena_fx_twin_slash'));
  assert.ok(duel.lastArenaVfx.includes('arena_dir_player'));

  const resDef = playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(resDef.played, true);
  assert.ok(duel.lastPlayerVfx.includes('card_fx_iron_guard'));

  const resTac = playCard(duel, 0, { rng: NO_CRIT_RNG });
  assert.equal(resTac.played, true);
  assert.ok(duel.lastPlayerVfx.includes('card_fx_battle_fury'));
});
