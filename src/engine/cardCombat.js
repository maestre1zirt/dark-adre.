import { getBiomeConfig } from '../data/areas.js';
import {
  getCampfireBlessing,
  getCardData,
  getCardOpponent,
  getFieldConfig,
  getOpponentDeck,
  getStarterDeckForClass,
  getWorldEnemyDeckProfile,
  rollCardPackChoices,
} from '../data/cards.js';
import { ENEMIES } from '../data/enemies.js';
import { LOOT_TABLES } from '../data/items.js';

export const BASE_MAX_ENERGY = 3;
export const HAND_SIZE = 5;
export const MAX_HAND_SIZE = 8;
export const ENEMY_HAND_SIZE = 5;

export function getComboTier(comboCount) {
  if ((comboCount || 0) < 2) return 0;
  if (comboCount >= 5) return 5;
  return comboCount;
}

export function shuffleCards(list, rng = Math.random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function appendLog(duel, msg) {
  duel.log = [...duel.log.slice(-6), msg];
}

function pushPopup(duel, target, text, kind = 'normal') {
  duel.lastPopups.push({ target, text, kind });
}

function addVfx(duel, vfx) {
  if (vfx && !duel.lastVfx.includes(vfx)) {
    duel.lastVfx.push(vfx);
  }
}

function addPlayerVfx(duel, vfx) {
  if (!vfx) return;
  if (!duel.lastPlayerVfx) duel.lastPlayerVfx = [];
  if (!duel.lastPlayerVfx.includes(vfx)) duel.lastPlayerVfx.push(vfx);
  addVfx(duel, vfx);
}

function addEnemyVfx(duel, vfx) {
  if (!vfx) return;
  if (!duel.lastEnemyVfx) duel.lastEnemyVfx = [];
  if (!duel.lastEnemyVfx.includes(vfx)) duel.lastEnemyVfx.push(vfx);
  addVfx(duel, vfx);
}

function addArenaVfx(duel, vfx) {
  if (!vfx) return;
  if (!duel.lastArenaVfx) duel.lastArenaVfx = [];
  if (!duel.lastArenaVfx.includes(vfx)) duel.lastArenaVfx.push(vfx);
  addVfx(duel, vfx);
}

function addSfx(duel, sfx) {
  if (sfx && !duel.lastSfx.includes(sfx)) {
    duel.lastSfx.push(sfx);
  }
}

function applyShieldThenArmorDamage(target, rawDamage, { pierceShield = false, pierceShieldPct = 0 } = {}) {
  let dmg = Math.max(0, Math.round(rawDamage));
  let shieldBlocked = 0;

  if (!pierceShield && (target.shield || 0) > 0 && dmg > 0) {
    const usableShield = pierceShieldPct > 0
      ? Math.max(0, Math.floor(target.shield * (1 - pierceShieldPct)))
      : target.shield;
    shieldBlocked = Math.min(usableShield, dmg);
    target.shield = Math.max(0, target.shield - shieldBlocked);
    dmg = Math.max(0, dmg - shieldBlocked);
  }

  let effectiveArmor = pierceShield ? 0 : Math.max(0, target.armor || 0);
  if (!pierceShield && pierceShieldPct > 0 && effectiveArmor > 0) {
    effectiveArmor = Math.max(0, effectiveArmor - Math.ceil(effectiveArmor * pierceShieldPct));
  }

  if (dmg <= 0) {
    return {
      hpLost: 0,
      shieldBlocked,
      totalDealt: 0,
    };
  }

  const finalDamage = Math.max(1, dmg - effectiveArmor);
  const before = target.hp;
  target.hp = Math.max(0, target.hp - finalDamage);
  return {
    hpLost: before - target.hp,
    shieldBlocked,
    totalDealt: finalDamage,
  };
}

function applyDirectDamage(target, amount) {
  const dmg = Math.max(1, Math.round(amount));
  const before = target.hp;
  target.hp = Math.max(0, target.hp - dmg);
  return before - target.hp;
}

function applyActorStatus(actor, statusSpec) {
  if (!actor || !statusSpec) return;
  const st = actor.statuses;
  if (statusSpec.type === 'poison') {
    st.poisonTurns = Math.max(st.poisonTurns, statusSpec.turns || 2);
    st.poisonDmg = Math.max(st.poisonDmg, statusSpec.dmg || 2);
  } else if (statusSpec.type === 'bleed') {
    st.bleedTurns = Math.max(st.bleedTurns, statusSpec.turns || 2);
    st.bleedDmg = Math.max(st.bleedDmg, statusSpec.dmg || 2);
  } else if (statusSpec.type === 'weak') {
    st.weakTurns = Math.max(st.weakTurns, statusSpec.turns || 2);
  } else if (statusSpec.type === 'vuln') {
    st.vulnTurns = Math.max(st.vulnTurns, statusSpec.turns || 2);
  }
}

function checkTargetConditionBonus(target, card) {
  if (!Array.isArray(card.bonusDamageIfStatus) || !card.bonusDamageAmount) return 0;
  const st = target?.statuses || {};
  const matches = card.bonusDamageIfStatus.some((key) => {
    if (key === 'bleed') return st.bleedTurns > 0;
    if (key === 'poison') return st.poisonTurns > 0;
    if (key === 'vuln') return st.vulnTurns > 0;
    return false;
  });
  return matches ? card.bonusDamageAmount : 0;
}

function drawCardsInto(hand, drawPile, discardPile, count = 1, rng = Math.random) {
  let drawn = 0;
  for (let i = 0; i < count; i += 1) {
    if (hand.length >= MAX_HAND_SIZE) break;
    if (drawPile.length === 0) {
      if (discardPile.length === 0) break;
      const reshuffled = shuffleCards(discardPile, rng);
      drawPile.push(...reshuffled);
      discardPile.length = 0;
    }
    const nextCard = drawPile.pop();
    if (nextCard) {
      hand.push(nextCard);
      drawn += 1;
    }
  }
  return drawn;
}

export function drawCards(duel, count = 1, rng = Math.random) {
  return drawCardsInto(duel.hand, duel.drawPile, duel.discardPile, count, rng);
}

export function drawEnemyCards(duel, count = 1, rng = Math.random) {
  const enemy = duel.enemy;
  const drawn = drawCardsInto(enemy.hand, enemy.drawPile, enemy.discardPile, count, rng);
  enemy.handCount = enemy.hand.length;
  return drawn;
}

export function getEffectiveCardPreview(duel, cardId) {
  const card = getCardData(cardId);
  if (!card) return null;
  const field = getFieldConfig(duel.field?.id);
  const player = duel.player;
  const enemy = duel.enemy;

  const playable =
    duel.status === 'active' &&
    duel.turnPhase !== 'enemy' &&
    duel.energy >= card.cost &&
    (!card.selfDamage || player.hp > 1);

  if (card.type === 'attack') {
    const basePerHit = (card.baseDamage || 0) + (player.attackBonus || 0) + checkTargetConditionBonus(enemy, card);
    let dmg = basePerHit * (field.attackMult || 1);
    if ((player.buffs?.furyTurns || 0) > 0) dmg *= 1.3;
    if ((player.statuses?.weakTurns || 0) > 0) dmg *= 0.7;
    if ((enemy.statuses?.vulnTurns || 0) > 0) dmg *= 1.3;
    const rounded = Math.max(1, Math.round(dmg));
    const netMult =
      (field.attackMult || 1) *
      ((player.buffs?.furyTurns || 0) > 0 ? 1.3 : 1) *
      ((player.statuses?.weakTurns || 0) > 0 ? 0.7 : 1) *
      ((enemy.statuses?.vulnTurns || 0) > 0 ? 1.3 : 1);
    return {
      card,
      playable,
      damage: rounded,
      hits: card.hits || 1,
      shield: 0,
      damageTrend: netMult > 1.05 ? 'buff' : netMult < 0.95 ? 'nerf' : 'normal',
      shieldTrend: 'normal',
    };
  }

  if (card.type === 'defense') {
    const rawShield = (card.shield || 0) + (field.shieldBonus || 0);
    const shield = Math.max(1, Math.round(rawShield * (field.shieldMult || 1)));
    return {
      card,
      playable,
      damage: 0,
      hits: 0,
      shield,
      damageTrend: 'normal',
      shieldTrend: shield > card.shield ? 'buff' : shield < card.shield ? 'nerf' : 'normal',
    };
  }

  return {
    card,
    playable,
    damage: 0,
    hits: 0,
    shield: 0,
    damageTrend: 'normal',
    shieldTrend: 'normal',
  };
}

export function getEnemyCardIntent(duel) {
  const enemy = duel.enemy;
  const field = getFieldConfig(duel.field?.id);
  const raw = enemy.intents[enemy.intentIndex % enemy.intents.length];
  let dmg = raw.damage || 0;
  if (dmg > 0) {
    dmg *= field.enemyAttackMult || 1;
    if ((enemy.statuses?.weakTurns || 0) > 0) dmg *= 0.7;
    if ((duel.player.statuses?.vulnTurns || 0) > 0) dmg *= 1.3;
    dmg = Math.max(1, Math.round(dmg));
  }
  const shield = raw.shield ? Math.max(1, Math.round(raw.shield * (field.shieldMult || 1))) : 0;
  const parts = [];
  if (dmg > 0) parts.push(`${dmg} daño`);
  if (shield > 0) parts.push(`+${shield} Escudo`);
  if (raw.fieldId) parts.push(`Campo: ${getFieldConfig(raw.fieldId).name}`);
  if (raw.applyStatus?.type === 'bleed') parts.push(`Sangrado -${raw.applyStatus.dmg}`);
  if (raw.applyPlayerStatus?.type === 'weak') parts.push('Debilita');
  if (raw.applyPlayerStatus?.type === 'vuln') parts.push('Vulnerable');
  if (raw.drainHp > 0) parts.push(`Drena +${raw.drainHp} HP`);

  return {
    ...raw,
    effectiveDamage: dmg,
    effectiveShield: shield,
    summary: parts.join(' · ') || 'Prepara jugada',
  };
}

export function computeWorldCardRewards(enemyId, biomeId = 'ash_valley', player = {}, rng = Math.random) {
  const spec = ENEMIES[enemyId] || ENEMIES.bandit;
  const biome = getBiomeConfig(biomeId);
  const [minGold, maxGold] = spec.gold || [5, 10];
  const exploreBonus = Math.floor((player.adaptation || 0) * 0.8);
  const gold = minGold + Math.floor(rng() * (maxGold - minGold + 1)) + exploreBonus;
  const knowledge = spec.knowledge || 1;
  const dropChance = spec.isBoss
    ? 1
    : Math.min(0.88, 0.45 + Math.max(0, player.luck || 15) * 0.004 + Math.max(0, player.adaptation || 0) * 0.02);
  let itemId = null;
  if (rng() < dropChance) {
    const tableName = spec.isBoss ? biome.bossLootTable || 'boss_area1' : biome.chestLootTable || 'chest';
    const pool = LOOT_TABLES[tableName] || LOOT_TABLES.chest;
    itemId = pool[Math.floor(rng() * pool.length)] || null;
  }
  return {
    gold,
    knowledge,
    itemId,
    cardPack: rollCardPackChoices(spec.isBoss ? 'boss' : biomeId, 3, rng),
    isBoss: Boolean(spec.isBoss),
    isFinalBoss: Boolean(spec.isFinalBoss),
    dropsKey: spec.dropsKey || null,
  };
}

export function createCardDuel({
  classId = 'berserker',
  heroName = 'Aventurero',
  gender = 'female',
  stats = {},
  opponentId = 'varek_practice',
  playerDeck = null,
  worldEnemy = null,
  currentPlayerHp = null,
  campfireBlessing = null,
  rng = Math.random,
} = {}) {
  const isWorldCombat = Boolean(worldEnemy);
  const opp = worldEnemy
    ? (() => {
        const spec = ENEMIES[worldEnemy.enemyId || worldEnemy.id] || ENEMIES.bandit;
        const deckProf = getWorldEnemyDeckProfile(spec.id);
        const biome = getBiomeConfig(worldEnemy.biomeId || 'ash_valley');
        return {
          id: spec.id,
          title: `${biome.shortName} · ${spec.isBoss ? 'JEFE' : 'ENCUENTRO'}`,
          name: spec.name,
          portrait: spec.portrait,
          hp: spec.hp,
          armor: spec.armor || 0,
          baseEnergy: deckProf.baseEnergy || 2,
          maxEnergy: deckProf.maxEnergy || 3,
          enrageEnergy: deckProf.enrageEnergy || 0,
          attackBonus: deckProf.attackBonus || 0,
          luck: deckProf.luck || 12,
          deck: deckProf.deck,
          isBoss: Boolean(spec.isBoss),
          isFinalBoss: Boolean(spec.isFinalBoss),
          startFieldId: worldEnemy.startFieldId || biome.defaultFieldId || 'neutral',
          biomeId: biome.id,
          rewards: worldEnemy.rewards || computeWorldCardRewards(spec.id, biome.id, stats, rng),
          betGold: 0,
          rewardGold: 0,
          rewardKnowledge: spec.knowledge || 1,
          intents: spec.intents || [],
        };
      })()
    : getCardOpponent(opponentId);

  const customDeck = Array.isArray(playerDeck)
    ? playerDeck.filter((id) => Boolean(getCardData(id)))
    : [];
  const starterDeck = customDeck.length > 0 ? customDeck : getStarterDeckForClass(classId);
  const drawPile = shuffleCards(starterDeck, rng);
  const enemyDeck = isWorldCombat ? [...(opp.deck || [])] : getOpponentDeck(opp.id);
  const enemyDrawPile = shuffleCards(enemyDeck, rng);
  const maxHp = Math.max(46, Number(stats.maxHp) || 50);
  const initialHp =
    currentPlayerHp !== null && currentPlayerHp !== undefined
      ? Math.max(1, Math.min(maxHp, Number(currentPlayerHp) || maxHp))
      : maxHp;
  const enemyBaseEnergy = opp.baseEnergy || BASE_MAX_ENERGY;
  const enemyMaxEnergy = opp.maxEnergy || enemyBaseEnergy;
  const startFieldId = opp.startFieldId || 'neutral';
  const startFieldCfg = getFieldConfig(startFieldId);
  const blessingSpec =
    typeof campfireBlessing === 'string' ? getCampfireBlessing(campfireBlessing) : campfireBlessing || null;

  const duel = {
    isWorldCombat,
    worldEnemyId: isWorldCombat ? opp.id : null,
    isBoss: Boolean(opp.isBoss),
    isFinalBoss: Boolean(opp.isFinalBoss),
    biomeId: opp.biomeId || null,
    rewards: opp.rewards || null,
    opponentId: opp.id,
    opponentTitle: opp.title,
    betGold: opp.betGold || 0,
    rewardGold: opp.rewardGold || 0,
    rewardKnowledge: opp.rewardKnowledge || 1,
    classId,
    heroName,
    gender,
    turn: 1,
    turnPhase: 'player',
    energy: BASE_MAX_ENERGY,
    maxEnergy: BASE_MAX_ENERGY,
    status: 'active',
    seq: 0,
    playerComboCount: 0,
    enemyComboCount: 0,
    lastComboCount: 0,
    lastComboSynergy: '',
    field: {
      id: startFieldCfg.id,
      turnsLeft: startFieldCfg.id !== 'neutral' ? 99 : 0,
      owner: startFieldCfg.id !== 'neutral' ? 'world' : null,
    },
    player: {
      name: heroName,
      maxHp,
      hp: initialHp,
      armor: Number(stats.armor) || 1,
      attackBonus: Math.max(0, Math.floor(((Number(stats.attack) || 11) - 10) / 2)),
      luck: Number(stats.luck) || 15,
      shield: 0,
      riposte: 0,
      statuses: {
        poisonTurns: 0,
        poisonDmg: 0,
        bleedTurns: 0,
        bleedDmg: 0,
        weakTurns: 0,
        vulnTurns: 0,
      },
      buffs: {
        furyTurns: 0,
      },
    },
    enemy: {
      id: opp.id,
      name: opp.name,
      portrait: opp.portrait,
      maxHp: opp.hp,
      hp: opp.hp,
      armor: opp.armor || 0,
      attackBonus:
        opp.attackBonus !== undefined
          ? opp.attackBonus
          : opp.id === 'varek_practice'
            ? 0
            : opp.id === 'varek_wager'
              ? 1
              : 2,
      luck:
        opp.luck !== undefined
          ? opp.luck
          : opp.id === 'varek_practice'
            ? 8
            : opp.id === 'varek_wager'
              ? 14
              : 18,
      shield: 0,
      riposte: 0,
      energy: enemyBaseEnergy,
      baseEnergy: enemyBaseEnergy,
      maxEnergy: enemyMaxEnergy,
      enrageEnergy: opp.enrageEnergy || 0,
      enragedTriggered: false,
      archetype: opp.archetype || 'balanced',
      drawPile: enemyDrawPile,
      hand: [],
      discardPile: [],
      handCount: 0,
      maxHand: ENEMY_HAND_SIZE,
      intents: opp.intents,
      intentIndex: 0,
      statuses: {
        poisonTurns: 0,
        poisonDmg: 0,
        bleedTurns: 0,
        bleedDmg: 0,
        weakTurns: 0,
        vulnTurns: 0,
      },
      buffs: {
        furyTurns: 0,
      },
    },
    drawPile,
    hand: [],
    discardPile: [],
    lastVfx: [],
    lastPlayerVfx: [],
    lastEnemyVfx: [],
    lastArenaVfx: [],
    lastPopups: [],
    lastSfx: [],
    lastPlayerAnim: '',
    lastEnemyAnim: '',
    lastActionType: 'deal',
    lastDrawnCount: 0,
    lastSourceHandIndex: -1,
    lastSourceHandCount: 0,
    lastEnemyHandRefilled: false,
    lastPlayedCard: null,
    lastOpponentAction: null,
    lastTableCard: null,
    activeBlessing: blessingSpec ? { ...blessingSpec } : null,
    log: [`Empieza el duelo táctico contra ${opp.name}.`],
  };

  if (blessingSpec) {
    if (blessingSpec.bonusEnergy > 0) duel.energy += blessingSpec.bonusEnergy;
    if (blessingSpec.bonusShield > 0) duel.player.shield += blessingSpec.bonusShield;
    if (blessingSpec.furyTurns > 0) {
      duel.player.buffs.furyTurns = Math.max(duel.player.buffs.furyTurns, blessingSpec.furyTurns);
    }
    duel.log.push(`Bendición de Hoguera: ${blessingSpec.name} (${blessingSpec.shortLabel}).`);
  }

  const initialHandSize = HAND_SIZE + (blessingSpec?.bonusDraw || 0);
  duel.lastDrawnCount = drawCards(duel, initialHandSize, rng);
  drawEnemyCards(duel, ENEMY_HAND_SIZE, rng);
  return duel;
}

function addRoleVfx(duel, role, vfx) {
  if (role === 'player') addPlayerVfx(duel, vfx);
  else addEnemyVfx(duel, vfx);
}

function setRoleAnim(duel, role, anim) {
  if (role === 'player') duel.lastPlayerAnim = anim;
  else duel.lastEnemyAnim = anim;
}

function resolvePlayedCard(duel, { actorRole, card, sourceSlotOffset = 0, comboCount = 1, rng = Math.random }) {
  const isPlayer = actorRole === 'player';
  const actor = isPlayer ? duel.player : duel.enemy;
  const defender = isPlayer ? duel.enemy : duel.player;
  const defenderRole = isPlayer ? 'enemy' : 'player';
  const field = getFieldConfig(duel.field.id);
  let synergyTag = '';

  if (card.type === 'field' && card.fieldId) {
    const nextField = getFieldConfig(card.fieldId);
    duel.field = {
      id: nextField.id,
      turnsLeft: nextField.durationTurns || 3,
      owner: actorRole,
    };
    addSfx(duel, 'field_shift');
    addArenaVfx(duel, 'field_shift');
    addArenaVfx(duel, `field_wave_${nextField.theme}`);
    addArenaVfx(duel, `arena_fx_${card.id}`);
    pushPopup(duel, actorRole, nextField.name.toUpperCase(), 'buff');
    if (comboCount >= 2) synergyTag = '¡CAMBIO TÁCTICO!';
    duel.lastTableCard = {
      owner: actorRole,
      actorName: actor.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: isPlayer ? card.typeLabel : 'CAMPO RIVAL',
      icon: card.icon,
      art: card.art || nextField.art || null,
      outcome: `Terreno: ${nextField.name} (${duel.field.turnsLeft}T)`,
      sourceSlotOffset,
      comboCount,
      synergyTag,
    };
    appendLog(
      duel,
      isPlayer
        ? `Cambiaste el campo a ${nextField.name} (${duel.field.turnsLeft}T).`
        : `${actor.name} cambió el campo a ${nextField.name} (${duel.field.turnsLeft}T).`
    );
  } else if (card.type === 'attack') {
    const hits = card.hits || 1;
    let totalHpLost = 0;
    let totalShieldBroken = 0;
    let didCrit = false;
    let hadConditionSynergy = false;

    for (let h = 0; h < hits; h += 1) {
      if (defender.hp <= 0) break;
      const bonus = checkTargetConditionBonus(defender, card);
      if (bonus > 0) hadConditionSynergy = true;
      const fieldAtkMult = isPlayer ? (field.attackMult || 1) : (field.enemyAttackMult || 1);
      let raw = ((card.baseDamage || 0) + (actor.attackBonus || 0) + bonus) * fieldAtkMult;
      if ((actor.buffs?.furyTurns || 0) > 0) raw *= 1.3;
      if ((actor.statuses?.weakTurns || 0) > 0) raw *= 0.7;
      if ((defender.statuses?.vulnTurns || 0) > 0) raw *= 1.3;

      const critChance = Math.min(85, Math.max(5, Math.round((actor.luck || 12) * 0.55) + (card.critBonus || 0)));
      const hitCrit = rng() * 100 < critChance;
      if (hitCrit) {
        raw *= 1.5;
        didCrit = true;
      }

      const dmgRes = applyShieldThenArmorDamage(defender, raw, {
        pierceShield: Boolean(card.pierceShield),
        pierceShieldPct: card.pierceShieldPct || 0,
      });
      totalHpLost += dmgRes.hpLost;
      totalShieldBroken += dmgRes.shieldBlocked;
      if (dmgRes.hpLost > 0) {
        pushPopup(
          duel,
          defenderRole,
          hitCrit ? `¡CRÍTICO! -${dmgRes.hpLost}` : `-${dmgRes.hpLost}`,
          hitCrit ? 'crit' : 'damage'
        );
      } else if (dmgRes.shieldBlocked > 0) {
        pushPopup(duel, defenderRole, `BLOQUEADO (${dmgRes.shieldBlocked})`, 'shield');
      }
    }

    const outcomeParts = totalHpLost > 0 ? [`-${totalHpLost} HP`] : [];
    if (totalShieldBroken > 0) outcomeParts.push(`-${totalShieldBroken} Esc.`);
    if (outcomeParts.length === 0) outcomeParts.push('0 daño');
    if (didCrit) outcomeParts.push('¡CRÍTICO!');

    if (card.applyStatus && defender.hp > 0) {
      applyActorStatus(defender, card.applyStatus);
      const tag = card.applyStatus.type === 'poison' ? 'VENENO' : 'SANGRADO';
      pushPopup(duel, defenderRole, tag, card.applyStatus.type);
      addRoleVfx(duel, defenderRole, card.applyStatus.type === 'poison' ? 'status_poison' : 'status_bleed');
      addSfx(duel, card.applyStatus.type);
      outcomeParts.push(card.applyStatus.type === 'poison' ? `Veneno -${card.applyStatus.dmg}` : `Sangrado -${card.applyStatus.dmg}`);
    }

    if (isPlayer && (field.bonusPoisonOnHit || 0) > 0 && defender.hp > 0) {
      applyActorStatus(defender, { type: 'poison', dmg: field.bonusPoisonOnHit, turns: 2 });
      pushPopup(duel, defenderRole, 'CIÉNAGA +VENENO', 'poison');
      addRoleVfx(duel, defenderRole, 'status_poison');
      outcomeParts.push('Ciénaga +Veneno');
    } else if (
      !isPlayer &&
      (field.unshieldedPlayerPoison || 0) > 0 &&
      totalShieldBroken === 0 &&
      totalHpLost > 0 &&
      defender.hp > 0
    ) {
      applyActorStatus(defender, { type: 'poison', dmg: field.unshieldedPlayerPoison, turns: 2 });
      pushPopup(duel, defenderRole, 'VENENO (Ciénaga)', 'poison');
      addRoleVfx(duel, defenderRole, 'status_poison');
      outcomeParts.push('Ciénaga +Veneno');
    }

    if ((defender.riposte || 0) > 0 && defender.hp > 0 && actor.hp > 0) {
      const counter = applyShieldThenArmorDamage(actor, defender.riposte);
      const dmgC = counter.hpLost || counter.shieldBlocked;
      pushPopup(duel, actorRole, isPlayer ? `RÉPLICA RIVAL -${dmgC}` : `RÉPLICA -${dmgC}`, 'crit');
      setRoleAnim(duel, actorRole, 'hit');
      addRoleVfx(duel, actorRole, 'riposte_counter');
      addSfx(duel, 'riposte');
      outcomeParts.push(`Réplica -${dmgC}`);
    }

    if (card.draw) {
      const drawn = isPlayer ? drawCards(duel, card.draw, rng) : drawEnemyCards(duel, card.draw, rng);
      if (isPlayer) duel.lastDrawnCount += drawn;
      outcomeParts.push(`Roba ${card.draw}`);
    }

    if (totalHpLost === 0 && totalShieldBroken > 0) {
      setRoleAnim(duel, defenderRole, 'shield');
    } else {
      setRoleAnim(duel, defenderRole, didCrit ? 'crit' : 'hit');
    }
    const attackVfx = didCrit
      ? 'crit_burst'
      : hits > 1
        ? 'slash_twin'
        : card.pierceShield || card.pierceShieldPct
          ? 'slash_pierce'
          : card.cost >= 2
            ? 'slash_strong'
            : 'slash_quick';
    addRoleVfx(duel, defenderRole, attackVfx);
    addRoleVfx(duel, defenderRole, `card_fx_${card.id}`);
    if (totalShieldBroken > 0) {
      addRoleVfx(duel, defenderRole, 'shield_break');
    }
    if (!isPlayer && totalHpLost > 0) {
      addPlayerVfx(duel, 'player_hurt');
      addSfx(duel, 'player_hit');
    }
    addArenaVfx(duel, 'cast_attack');
    addArenaVfx(duel, `arena_fx_${card.id}`);
    addArenaVfx(duel, `arena_dir_${actorRole}`);
    addSfx(
      duel,
      didCrit
        ? 'crit'
        : hits > 1
          ? 'card_twin'
          : card.pierceShield || card.pierceShieldPct
            ? 'card_pierce'
            : card.cost >= 2
              ? 'attack_strong'
              : 'card_slash'
    );

    if (hadConditionSynergy) synergyTag = '¡SINERGIA!';
    else if ((card.pierceShield || card.pierceShieldPct) && totalHpLost > 0) synergyTag = '¡PERFORA!';
    else if ((actor.buffs?.furyTurns || 0) > 0) synergyTag = '¡FURIA!';
    else if (comboCount >= 3) synergyTag = '¡COMBO ÉPICO!';

    duel.lastTableCard = {
      owner: actorRole,
      actorName: actor.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: isPlayer ? card.typeLabel : 'ATAQUE RIVAL',
      icon: card.icon,
      art: card.art || null,
      outcome: outcomeParts.join(' · '),
      sourceSlotOffset,
      comboCount,
      synergyTag,
    };
    appendLog(
      duel,
      `${isPlayer ? 'Jugaste' : `${actor.name} jugó`} ${card.name}: -${totalHpLost} HP${totalShieldBroken > 0 ? ` (-${totalShieldBroken} Esc.)` : ''}${didCrit ? ' ¡CRÍTICO!' : ''}.`
    );
  } else if (card.type === 'defense') {
    const shieldGain = Math.max(1, Math.round(((card.shield || 0) + (field.shieldBonus || 0)) * (field.shieldMult || 1)));
    actor.shield += shieldGain;
    pushPopup(duel, actorRole, `+${shieldGain} ESCUDO`, 'shield');
    setRoleAnim(duel, actorRole, 'shield');
    addRoleVfx(duel, actorRole, 'shield_barrier');
    addRoleVfx(duel, actorRole, `card_fx_${card.id}`);
    addSfx(duel, 'card_shield');
    const outcomeParts = [`+${shieldGain} Escudo`];
    if (card.gainArmor) {
      actor.armor += card.gainArmor;
      pushPopup(duel, actorRole, `+${card.gainArmor} ARM`, 'buff');
      addRoleVfx(duel, actorRole, 'armor_fortify');
      addSfx(duel, 'equip');
      outcomeParts.push(`+${card.gainArmor} ARM`);
    }
    if (card.riposte) {
      actor.riposte += card.riposte;
      pushPopup(duel, actorRole, `RÉPLICA ${actor.riposte}`, 'buff');
      addRoleVfx(duel, actorRole, 'riposte_aura');
      addSfx(duel, 'riposte');
      outcomeParts.push(`Réplica ${actor.riposte}`);
    }
    if (card.draw) {
      const drawn = isPlayer ? drawCards(duel, card.draw, rng) : drawEnemyCards(duel, card.draw, rng);
      if (isPlayer) duel.lastDrawnCount += drawn;
      outcomeParts.push(`Roba ${card.draw}`);
    }
    addArenaVfx(duel, 'cast_defense');
    if (comboCount >= 2 && card.riposte) synergyTag = '¡CONTRAATAQUE!';
    duel.lastTableCard = {
      owner: actorRole,
      actorName: actor.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: isPlayer ? card.typeLabel : 'DEFENSA RIVAL',
      icon: card.icon,
      art: card.art || null,
      outcome: outcomeParts.join(' · '),
      sourceSlotOffset,
      comboCount,
      synergyTag,
    };
    appendLog(
      duel,
      `${isPlayer ? 'Jugaste' : `${actor.name} jugó`} ${card.name}: +${shieldGain} Escudo${card.riposte ? ` y Réplica ${actor.riposte}` : ''}.`
    );
  } else if (card.type === 'tactic') {
    const outcomeParts = [];
    if (card.selfDamage) {
      const taken = Math.min(actor.hp - 1, card.selfDamage);
      actor.hp -= taken;
      pushPopup(duel, actorRole, `-${taken} HP`, 'damage');
      setRoleAnim(duel, actorRole, 'hit');
      addRoleVfx(duel, actorRole, 'blood_pact');
      addSfx(duel, 'bleed');
      outcomeParts.push(`-${taken} HP`);
    }
    if (card.furyTurns) {
      if (!actor.buffs) actor.buffs = { furyTurns: 0 };
      actor.buffs.furyTurns = Math.max(actor.buffs.furyTurns, card.furyTurns);
      pushPopup(duel, actorRole, 'FURIA +30%', 'buff');
      setRoleAnim(duel, actorRole, 'buff');
      addRoleVfx(duel, actorRole, 'fury_aura');
      addSfx(duel, 'skill');
      outcomeParts.push(`Furia +30% (${card.furyTurns}T)`);
    }
    if (card.enemyWeakTurns) {
      applyActorStatus(defender, { type: 'weak', turns: card.enemyWeakTurns });
      pushPopup(duel, defenderRole, 'DEBILITADO', 'warn');
      setRoleAnim(duel, defenderRole, 'hit');
      addRoleVfx(duel, defenderRole, 'hex_curse');
      addSfx(duel, 'card_hex');
      outcomeParts.push('Debilita -30%');
    }
    if (card.enemyVulnTurns) {
      applyActorStatus(defender, { type: 'vuln', turns: card.enemyVulnTurns });
      pushPopup(duel, defenderRole, 'VULNERABLE', 'vuln');
      setRoleAnim(duel, defenderRole, 'hit');
      addRoleVfx(duel, defenderRole, 'hex_curse');
      addSfx(duel, 'card_hex');
      outcomeParts.push('Vulnerable +30%');
    }
    if (card.gainEnergy) {
      if (isPlayer) duel.energy += card.gainEnergy;
      else duel.enemy.energy += card.gainEnergy;
      pushPopup(duel, actorRole, `+${card.gainEnergy} ⚡`, 'buff');
      addRoleVfx(duel, actorRole, 'energy_spark');
      addSfx(duel, 'card_energy');
      outcomeParts.push(`+${card.gainEnergy} ⚡`);
    }
    if (card.draw) {
      const drawn = isPlayer ? drawCards(duel, card.draw, rng) : drawEnemyCards(duel, card.draw, rng);
      if (isPlayer) duel.lastDrawnCount += drawn;
      outcomeParts.push(`Roba ${card.draw}`);
    }
    addArenaVfx(duel, 'cast_tactic');
    if (card.enemyWeakTurns || card.enemyVulnTurns) {
      addRoleVfx(duel, defenderRole, `card_fx_${card.id}`);
    }
    if (card.furyTurns || card.gainEnergy || card.selfDamage) {
      addRoleVfx(duel, actorRole, `card_fx_${card.id}`);
    }
    if (card.gainEnergy) synergyTag = '¡IMPULSO!';
    else if (card.furyTurns) synergyTag = '¡PREPARACIÓN!';
    else if (card.enemyVulnTurns) synergyTag = '¡MALDICIÓN!';
    duel.lastTableCard = {
      owner: actorRole,
      actorName: actor.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: isPlayer ? card.typeLabel : 'TÁCTICA RIVAL',
      icon: card.icon,
      art: card.art || null,
      outcome: outcomeParts.join(' · ') || card.description,
      sourceSlotOffset,
      comboCount,
      synergyTag,
    };
    appendLog(duel, `${isPlayer ? 'Jugaste' : `${actor.name} jugó`} ${card.name}.`);
  }

  const comboTier = getComboTier(comboCount);
  if (duel.lastTableCard) {
    duel.lastTableCard.comboTier = comboTier;
  }
  if (comboTier >= 2) {
    addArenaVfx(duel, `combo_tier_${comboTier}`);
    addArenaVfx(duel, `combo_owner_${actorRole}`);
  }
  duel.lastComboSynergy = synergyTag;
}

export function playCard(duel, handIndex, { rng = Math.random } = {}) {
  if (!duel || duel.status !== 'active') {
    return { played: false, reason: 'Duelo finalizado.' };
  }
  if (duel.turnPhase === 'enemy') {
    return { played: false, reason: 'Es el turno del rival.' };
  }
  if (handIndex < 0 || handIndex >= duel.hand.length) {
    return { played: false, reason: 'Carta inválida.' };
  }

  const cardId = duel.hand[handIndex];
  const card = getCardData(cardId);
  if (!card) {
    return { played: false, reason: 'Carta desconocida.' };
  }
  if (duel.energy < card.cost) {
    return { played: false, reason: 'Sin energía suficiente.' };
  }
  if (card.selfDamage && duel.player.hp <= 1) {
    return { played: false, reason: 'HP demasiado bajo para este pacto.' };
  }

  const prevHandLen = duel.hand.length;
  const sourceSlotOffset =
    prevHandLen > 1
      ? Number(((handIndex - (prevHandLen - 1) / 2) / ((prevHandLen - 1) / 2)).toFixed(2))
      : 0;

  duel.seq += 1;
  duel.lastVfx = [];
  duel.lastPlayerVfx = [];
  duel.lastEnemyVfx = [];
  duel.lastArenaVfx = [];
  duel.lastPopups = [];
  duel.lastSfx = [];
  duel.lastPlayerAnim = '';
  duel.lastEnemyAnim = '';
  duel.lastActionType = 'player_play';
  duel.lastDrawnCount = 0;
  duel.lastSourceHandIndex = handIndex;
  duel.lastSourceHandCount = prevHandLen;
  duel.lastEnemyHandRefilled = false;
  duel.playerComboCount = (duel.playerComboCount || 0) + 1;
  duel.lastComboCount = duel.playerComboCount;
  duel.lastPlayedCard = { id: card.id, name: card.name, type: card.type, typeLabel: card.typeLabel };

  addSfx(duel, 'card_whoosh');
  duel.energy = Math.max(0, duel.energy - card.cost);
  duel.hand.splice(handIndex, 1);
  duel.discardPile.push(cardId);

  resolvePlayedCard(duel, {
    actorRole: 'player',
    card,
    sourceSlotOffset,
    comboCount: duel.playerComboCount,
    rng,
  });

  const playerComboTier = getComboTier(duel.playerComboCount);
  if (playerComboTier >= 2) {
    addSfx(duel, `combo_tier_${playerComboTier}`);
  }
  if (duel.lastDrawnCount > 0) {
    addSfx(duel, 'card_draw');
  }

  if (duel.enemy.hp <= 0) {
    duel.enemy.hp = 0;
    duel.status = 'victory';
    addSfx(duel, 'victory');
    appendLog(duel, `¡Victoria en la mesa contra ${duel.enemy.name}!`);
  } else if (duel.player.hp <= 0) {
    duel.player.hp = 0;
    duel.status = 'defeat';
    addSfx(duel, 'defeat');
    appendLog(duel, `Has caído ante la réplica de ${duel.enemy.name}.`);
  }

  return { played: true, cardId };
}

function estimateEnemyCardHpDamage(duel, card) {
  if (!card || card.type !== 'attack') return 0;
  const enemy = duel.enemy;
  const player = duel.player;
  const field = getFieldConfig(duel.field?.id);
  const hits = card.hits || 1;
  const bonus = checkTargetConditionBonus(player, card);
  let perHit = ((card.baseDamage || 0) + (enemy.attackBonus || 0) + bonus) * (field.enemyAttackMult || 1);
  if ((enemy.buffs?.furyTurns || 0) > 0) perHit *= 1.3;
  if ((enemy.statuses?.weakTurns || 0) > 0) perHit *= 0.7;
  if ((player.statuses?.vulnTurns || 0) > 0) perHit *= 1.3;

  const usableShield = card.pierceShield
    ? 0
    : card.pierceShieldPct > 0
      ? Math.floor((player.shield || 0) * (1 - card.pierceShieldPct))
      : player.shield || 0;
  const effectiveArmor = card.pierceShield
    ? 0
    : card.pierceShieldPct > 0
      ? Math.max(0, (player.armor || 0) - Math.ceil((player.armor || 0) * card.pierceShieldPct))
      : Math.max(0, player.armor || 0);

  let remainingShield = usableShield;
  let hpLost = 0;
  for (let h = 0; h < hits; h += 1) {
    const blocked = Math.min(remainingShield, Math.round(perHit));
    remainingShield -= blocked;
    const leftover = Math.max(0, Math.round(perHit) - blocked);
    if (leftover > 0) {
      hpLost += Math.max(1, leftover - effectiveArmor);
    }
  }
  return hpLost;
}

export function chooseNextEnemyCard(duel) {
  if (!duel || duel.status !== 'active') return -1;
  const enemy = duel.enemy;
  const player = duel.player;
  const hand = enemy.hand || [];
  if (hand.length === 0) return -1;

  const enemyHpRatio = enemy.hp / Math.max(1, enemy.maxHp);
  const enemyUnderDot = (enemy.statuses?.poisonTurns || 0) > 0 || (enemy.statuses?.bleedTurns || 0) > 0;
  const enemyIsFragile = enemyHpRatio <= 0.45 || enemyUnderDot || (enemy.statuses?.vulnTurns || 0) > 0;
  const playerHasStatus =
    (player.statuses?.bleedTurns || 0) > 0 ||
    (player.statuses?.poisonTurns || 0) > 0 ||
    (player.statuses?.vulnTurns || 0) > 0;
  const playerShield = player.shield || 0;

  const hasAttackWithBudget = (budget, skipIdx) =>
    hand.some((id, idx) => {
      if (idx === skipIdx) return false;
      const c = getCardData(id);
      return c && c.type === 'attack' && c.cost <= budget;
    });

  const hasCardInHand = (cardId, skipIdx, maxBudget) =>
    hand.some((id, idx) => {
      if (idx === skipIdx || id !== cardId) return false;
      const c = getCardData(id);
      return c && c.cost <= maxBudget;
    });

  let bestIdx = -1;
  let bestScore = 0;

  for (let i = 0; i < hand.length; i += 1) {
    const card = getCardData(hand[i]);
    if (!card || card.cost > (enemy.energy || 0)) continue;
    if (card.selfDamage && enemy.hp <= card.selfDamage + 1) continue;

    let score = 0;
    const remainingBudget = (enemy.energy || 0) - card.cost;

    if (card.type === 'attack') {
      const estHpDmg = estimateEnemyCardHpDamage(duel, card);
      if (estHpDmg >= player.hp) {
        score = 500 + estHpDmg;
      } else {
        score = 62 + estHpDmg * 2.5;
        if (card.applyStatus) score += 16;
        if (card.draw) score += 12;
        if ((enemy.buffs?.furyTurns || 0) > 0 || (player.statuses?.vulnTurns || 0) > 0) {
          score += 18;
        }
        if (playerShield >= 6) {
          if (card.pierceShield) score += 65;
          else if (card.pierceShieldPct) score += 42;
          else if (estHpDmg === 0) score -= 22;
        }
        // Secuencia táctica: aplicar Veneno/Sangrado antes de Emboscada Letal
        if (!playerHasStatus && card.applyStatus && hasCardInHand('shadow_ambush', i, remainingBudget)) {
          score += 55;
        }
        if (card.id === 'shadow_ambush') {
          if (playerHasStatus) {
            score += 75;
          } else if (
            hand.some((id, idx) => {
              if (idx === i) return false;
              const other = getCardData(id);
              return other && (other.applyStatus || other.enemyVulnTurns) && other.cost <= remainingBudget + 1 && other.cost + card.cost <= (enemy.energy || 0);
            })
          ) {
            score -= 40;
          }
        }
        if (enemyIsFragile && (enemy.shield || 0) === 0 && estHpDmg < player.hp) {
          score -= 18;
        }
      }
    } else if (card.type === 'defense') {
      const shieldBonus = (enemy.shield || 0) < 12 ? 1 : 0.35;
      score = (enemyIsFragile ? 105 : 64) * shieldBonus;
      if (card.gainArmor) score += 16;
      if (card.riposte) score += 14;
      if (card.id === 'bastion_wall' && enemyIsFragile) score += 14;
      if ((enemy.shield || 0) >= 14) score -= 45;
    } else if (card.type === 'tactic') {
      if (card.id === 'spark_surge') {
        score = 165;
      } else if (card.id === 'blood_pact') {
        score = enemy.hp > 14 && enemyHpRatio > 0.35 && hand.length >= 2 ? 128 : -50;
      } else if (card.furyTurns) {
        score =
          (enemy.buffs?.furyTurns || 0) === 0 && hasAttackWithBudget(remainingBudget, i)
            ? 144
            : 28;
      } else if (card.enemyWeakTurns || card.enemyVulnTurns) {
        const alreadyVuln = (player.statuses?.vulnTurns || 0) > 0;
        const canFollowUp = hasAttackWithBudget(remainingBudget, i);
        score = canFollowUp && !alreadyVuln ? 138 : alreadyVuln ? 36 : 74;
      }
    } else if (card.type === 'field' && card.fieldId) {
      if (duel.field?.id === card.fieldId && (duel.field?.turnsLeft || 0) >= 2) {
        score = -40;
      } else if (card.fieldId === 'crimson_mist' || card.fieldId === 'cursed_mire') {
        score = hasAttackWithBudget(remainingBudget, i) ? 136 : 78;
      } else if (card.fieldId === 'hearth_ember' || card.fieldId === 'iron_barrens') {
        score = enemyIsFragile ? 116 : 74;
      } else {
        score = 72;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}

export function beginEnemyTurn(duel, { rng = Math.random } = {}) {
  if (!duel || duel.status !== 'active') return { active: false, status: duel?.status };

  const player = duel.player;
  const enemy = duel.enemy;
  const currentField = getFieldConfig(duel.field.id);

  duel.seq += 1;
  duel.lastVfx = [];
  duel.lastPlayerVfx = [];
  duel.lastEnemyVfx = [];
  duel.lastArenaVfx = [];
  duel.lastPopups = [];
  duel.lastSfx = [];
  duel.lastPlayerAnim = '';
  duel.lastEnemyAnim = '';
  duel.lastActionType = 'enemy_prep';
  duel.lastDrawnCount = 0;
  duel.lastSourceHandIndex = -1;
  duel.lastSourceHandCount = 0;
  duel.lastEnemyHandRefilled = false;
  duel.lastPlayedCard = null;
  duel.lastComboSynergy = '';

  if ((currentField.playerTurnHeal || 0) > 0 && player.hp < player.maxHp) {
    const healed = Math.min(player.maxHp - player.hp, currentField.playerTurnHeal);
    player.hp += healed;
    pushPopup(duel, 'player', `+${healed} HP (Hoguera)`, 'heal');
    addPlayerVfx(duel, 'heal_ember');
    addSfx(duel, 'campfire');
  }

  while (duel.hand.length > 0) {
    duel.discardPile.push(duel.hand.pop());
  }

  if (enemy.statuses.poisonTurns > 0 && enemy.hp > 0) {
    const pLost = applyDirectDamage(enemy, enemy.statuses.poisonDmg || 2);
    enemy.statuses.poisonTurns -= 1;
    pushPopup(duel, 'enemy', `VENENO -${pLost}`, 'poison');
    addEnemyVfx(duel, 'status_poison');
    addSfx(duel, 'poison');
  }
  if (enemy.statuses.bleedTurns > 0 && enemy.hp > 0) {
    const bLost = applyDirectDamage(enemy, enemy.statuses.bleedDmg || 2);
    enemy.statuses.bleedTurns -= 1;
    pushPopup(duel, 'enemy', `SANGRADO -${bLost}`, 'bleed');
    addEnemyVfx(duel, 'status_bleed');
    addSfx(duel, 'bleed');
  }

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    duel.status = 'victory';
    duel.turnPhase = 'ended';
    addSfx(duel, 'victory');
    appendLog(duel, `${enemy.name} sucumbió a los efectos.`);
    return { active: false, status: 'victory' };
  }

  duel.turnPhase = 'enemy';
  duel.enemyComboCount = 0;
  duel.lastComboCount = 0;
  enemy.shield = 0;
  enemy.riposte = 0;

  let turnMaxEnergy =
    enemy.id === 'varek_practice'
      ? duel.turn >= 2
        ? 3
        : enemy.baseEnergy || 2
      : enemy.maxEnergy || BASE_MAX_ENERGY;

  if ((enemy.enrageEnergy || 0) > 0 && enemy.hp <= Math.floor(enemy.maxHp * 0.5)) {
    turnMaxEnergy = enemy.enrageEnergy;
    if (!enemy.enragedTriggered) {
      enemy.enragedTriggered = true;
      pushPopup(duel, 'enemy', `¡FASE OSCURA +${enemy.enrageEnergy}⚡!`, 'warn');
    }
  }
  enemy.maxEnergy = turnMaxEnergy;
  enemy.energy = turnMaxEnergy;

  if (!Array.isArray(enemy.hand)) enemy.hand = [];
  if (!Array.isArray(enemy.drawPile)) enemy.drawPile = shuffleCards(getOpponentDeck(enemy.id), rng);
  if (!Array.isArray(enemy.discardPile)) enemy.discardPile = [];
  if (enemy.hand.length === 0) {
    drawEnemyCards(duel, ENEMY_HAND_SIZE, rng);
  }
  enemy.handCount = enemy.hand.length;

  return { active: true, status: 'active' };
}

export function stepEnemyCardPlay(duel, { rng = Math.random } = {}) {
  if (!duel || duel.status !== 'active' || duel.turnPhase !== 'enemy') {
    return { played: false };
  }

  const pickIdx = chooseNextEnemyCard(duel);
  if (pickIdx < 0) {
    return { played: false };
  }

  const enemy = duel.enemy;
  const cardId = enemy.hand[pickIdx];
  const card = getCardData(cardId);
  if (!card) {
    return { played: false };
  }

  duel.seq += 1;
  duel.lastVfx = [];
  duel.lastPlayerVfx = [];
  duel.lastEnemyVfx = [];
  duel.lastArenaVfx = [];
  duel.lastPopups = [];
  duel.lastSfx = [];
  duel.lastPlayerAnim = '';
  duel.lastEnemyAnim = '';
  duel.lastActionType = 'enemy_play';
  duel.lastDrawnCount = 0;
  duel.lastEnemyHandRefilled = false;
  duel.enemyComboCount = (duel.enemyComboCount || 0) + 1;
  duel.lastComboCount = duel.enemyComboCount;

  addSfx(duel, 'card_whoosh');
  addSfx(duel, 'enemy_card_reveal');

  enemy.energy = Math.max(0, (enemy.energy || 0) - card.cost);
  enemy.hand.splice(pickIdx, 1);
  enemy.discardPile.push(cardId);
  enemy.handCount = enemy.hand.length;

  resolvePlayedCard(duel, {
    actorRole: 'enemy',
    card,
    sourceSlotOffset: 0,
    comboCount: duel.enemyComboCount,
    rng,
  });

  duel.lastOpponentAction = duel.lastTableCard;

  const enemyComboTier = getComboTier(duel.enemyComboCount);
  if (enemyComboTier >= 2) {
    addSfx(duel, `combo_tier_${enemyComboTier}`);
  }

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    duel.status = 'victory';
    duel.turnPhase = 'ended';
    addSfx(duel, 'victory');
    appendLog(duel, `¡${enemy.name} cayó ante tu contraataque!`);
  } else if (duel.player.hp <= 0) {
    duel.player.hp = 0;
    duel.status = 'defeat';
    duel.turnPhase = 'ended';
    addSfx(duel, 'defeat');
    appendLog(duel, `Has caído en la mesa ante ${enemy.name}.`);
  }

  return {
    played: true,
    cardId,
    comboCount: duel.enemyComboCount,
    status: duel.status,
  };
}

export function finishEnemyTurn(duel, { rng = Math.random, preserveTurnFeedback = false } = {}) {
  if (!duel || duel.status !== 'active') {
    return { ended: true, status: duel?.status };
  }

  const player = duel.player;
  const enemy = duel.enemy;

  duel.seq += 1;
  if (!preserveTurnFeedback) {
    duel.lastVfx = [];
    duel.lastPlayerVfx = [];
    duel.lastEnemyVfx = [];
    duel.lastArenaVfx = [];
    duel.lastPopups = [];
    duel.lastSfx = [];
    duel.lastPlayerAnim = '';
    duel.lastEnemyAnim = '';
  }

  while (enemy.hand.length > 0) {
    enemy.discardPile.push(enemy.hand.pop());
  }
  drawEnemyCards(duel, ENEMY_HAND_SIZE, rng);
  duel.lastEnemyHandRefilled = true;

  if (player.statuses.poisonTurns > 0 && player.hp > 0) {
    const pLost = applyDirectDamage(player, player.statuses.poisonDmg || 2);
    player.statuses.poisonTurns -= 1;
    pushPopup(duel, 'player', `VENENO -${pLost}`, 'poison');
  }
  if (player.statuses.bleedTurns > 0 && player.hp > 0) {
    const bLost = applyDirectDamage(player, player.statuses.bleedDmg || 2);
    player.statuses.bleedTurns -= 1;
    pushPopup(duel, 'player', `SANGRADO -${bLost}`, 'bleed');
  }

  if (player.hp <= 0) {
    player.hp = 0;
    duel.status = 'defeat';
    duel.turnPhase = 'ended';
    addSfx(duel, 'defeat');
    appendLog(duel, `Has caído en la mesa ante ${enemy.name}.`);
    return { ended: true, status: 'defeat' };
  }

  duel.turn += 1;
  if (duel.field.id !== 'neutral' && duel.field.owner !== 'world') {
    duel.field.turnsLeft -= 1;
    if (duel.field.turnsLeft <= 0) {
      duel.field = { id: 'neutral', turnsLeft: 0, owner: null };
      appendLog(duel, 'El campo volvió a la Mesa del Rescoldo.');
    }
  }
  if (player.buffs.furyTurns > 0) player.buffs.furyTurns -= 1;
  if ((enemy.buffs?.furyTurns || 0) > 0) enemy.buffs.furyTurns -= 1;
  if (player.statuses.weakTurns > 0) player.statuses.weakTurns -= 1;
  if (player.statuses.vulnTurns > 0) player.statuses.vulnTurns -= 1;
  if (enemy.statuses.weakTurns > 0) enemy.statuses.weakTurns -= 1;
  if (enemy.statuses.vulnTurns > 0) enemy.statuses.vulnTurns -= 1;

  player.shield = 0;
  player.riposte = 0;
  duel.playerComboCount = 0;
  duel.lastComboCount = 0;
  duel.lastComboSynergy = '';
  duel.turnPhase = 'player';
  duel.lastActionType = 'deal';
  duel.energy = duel.maxEnergy;
  duel.lastDrawnCount = drawCards(duel, HAND_SIZE, rng);
  addSfx(duel, 'card_draw');

  return { ended: true, status: 'active' };
}

export function endPlayerTurn(duel, { rng = Math.random } = {}) {
  if (!duel || duel.status !== 'active') return { ended: false };

  const startRes = beginEnemyTurn(duel, { rng });
  if (!startRes.active) {
    return { ended: true, status: startRes.status };
  }

  const combinedSfx = [...duel.lastSfx];
  const combinedVfx = [...duel.lastVfx];
  const combinedPopups = [...duel.lastPopups];

  let playedAny = false;
  for (let steps = 0; steps < 8 && duel.status === 'active'; steps += 1) {
    const stepRes = stepEnemyCardPlay(duel, { rng });
    if (!stepRes.played) break;
    playedAny = true;
    for (const s of duel.lastSfx) {
      if (!combinedSfx.includes(s)) combinedSfx.push(s);
    }
    for (const v of duel.lastVfx) {
      if (!combinedVfx.includes(v)) combinedVfx.push(v);
    }
    combinedPopups.push(...duel.lastPopups);
  }

  if (playedAny) {
    duel.lastSfx = combinedSfx;
    duel.lastVfx = combinedVfx;
    duel.lastPopups = combinedPopups;
  }

  if (duel.status !== 'active') {
    return { ended: true, status: duel.status };
  }

  return finishEnemyTurn(duel, { rng, preserveTurnFeedback: playedAny });
}

export function getCardDuelBadges(duel) {
  const player = [];
  const enemy = [];
  if (!duel) return { player, enemy };

  const ps = duel.player.statuses;
  if (duel.player.buffs.furyTurns > 0) player.push({ label: `FURIA +30% (${duel.player.buffs.furyTurns}T)`, tone: 'warn' });
  if (duel.player.riposte > 0) player.push({ label: `RÉPLICA ${duel.player.riposte}`, tone: 'buff' });
  if (ps.weakTurns > 0) player.push({ label: `DÉBIL -30% (${ps.weakTurns}T)`, tone: 'warn' });
  if (ps.vulnTurns > 0) player.push({ label: `VULNERABLE (${ps.vulnTurns}T)`, tone: 'vuln' });
  if (ps.poisonTurns > 0) player.push({ label: `VENENO -${ps.poisonDmg} (${ps.poisonTurns}T)`, tone: 'poison' });
  if (ps.bleedTurns > 0) player.push({ label: `SANGRADO -${ps.bleedDmg} (${ps.bleedTurns}T)`, tone: 'bleed' });

  const es = duel.enemy.statuses;
  if ((duel.enemy.buffs?.furyTurns || 0) > 0) enemy.push({ label: `FURIA +30% (${duel.enemy.buffs.furyTurns}T)`, tone: 'warn' });
  if ((duel.enemy.riposte || 0) > 0) enemy.push({ label: `RÉPLICA ${duel.enemy.riposte}`, tone: 'buff' });
  if (es.vulnTurns > 0) enemy.push({ label: `VULNERABLE +30% (${es.vulnTurns}T)`, tone: 'vuln' });
  if (es.weakTurns > 0) enemy.push({ label: `DEBILITADO -30% (${es.weakTurns}T)`, tone: 'buff' });
  if (es.poisonTurns > 0) enemy.push({ label: `VENENO -${es.poisonDmg} (${es.poisonTurns}T)`, tone: 'poison' });
  if (es.bleedTurns > 0) enemy.push({ label: `SANGRADO -${es.bleedDmg} (${es.bleedTurns}T)`, tone: 'bleed' });

  return { player, enemy };
}
