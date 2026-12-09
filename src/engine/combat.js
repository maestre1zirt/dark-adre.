import { getAreaConfig } from '../data/areas.js';
import { ENEMIES } from '../data/enemies.js';
import { ITEMS, LOOT_TABLES, getItemData } from '../data/items.js';
import { getCorruptionTier, purifyCorruption } from './corruption.js';

function applyDamage(target, rawDamage, ignoreArmor = false, armorPierceFlat = 0) {
  const effectiveArmor = ignoreArmor
    ? 0
    : Math.max(0, (target.armor || 0) - Math.max(0, armorPierceFlat));
  const mitigated = Math.max(1, rawDamage - effectiveArmor);
  const before = target.hp;
  target.hp = Math.max(0, target.hp - mitigated);

  return {
    mitigated,
    hpLost: before - target.hp,
  };
}

export function computeLootDropChance(luck = 0, corruptionTier = null, isBoss = false) {
  if (isBoss) return 1;
  const tierId = typeof corruptionTier === 'string' ? corruptionTier : corruptionTier?.id || 'lucid';
  const base = tierId === 'abyss' ? 0.72 : tierId === 'corrupted' ? 0.56 : 0.4;
  return Math.min(0.95, base + Math.max(0, luck) * 0.004);
}

export function getCombatStatusBadges(combat) {
  if (!combat) return { player: [], enemy: [] };

  const playerBadges = [];
  const enemyBadges = [];

  if (combat.playerBuffs?.tauntTurns > 0) {
    playerBadges.push({ label: `FURIA ${combat.playerBuffs.tauntTurns}T`, tone: 'warn' });
  }
  if (combat.playerBuffs?.regenTurns > 0) {
    playerBadges.push({
      label: `REGEN +${combat.playerBuffs.regenAmount} (${combat.playerBuffs.regenTurns}T)`,
      tone: 'heal',
    });
  }
  if (combat.playerBuffs?.dodgeNext) {
    playerBadges.push({ label: 'EVASIÓN 60%', tone: 'buff' });
  }
  if (combat.weaponBadge) {
    playerBadges.push({
      label: combat.weaponBadge,
      tone: combat.weaponCursed ? 'danger' : 'buff',
    });
  }
  if (Array.isArray(combat.gearBadges)) {
    for (const badge of combat.gearBadges) {
      playerBadges.push(badge);
    }
  }

  const enemy = combat.enemy;
  if (enemy) {
    const nextAttack = (combat.enemyAttackCount || 0) + 1;
    if (enemy.passiveType === 'pierce_every_2' && nextAttack % 2 === 0) {
      enemyBadges.push({ label: 'PRÓX. PERFORA', tone: 'danger' });
    }
    if (enemy.passiveType === 'heavy_every_3' && nextAttack % 3 === 0) {
      enemyBadges.push({ label: 'PRÓX. BRUTAL', tone: 'danger' });
    }
    if (enemy.passiveType === 'corrupt_steps_every_2' && nextAttack % 2 === 0) {
      enemyBadges.push({ label: 'PRÓX. -1 PASO', tone: 'danger' });
    }
    if (enemy.passiveType === 'drain_life') {
      enemyBadges.push({ label: 'DRENA +3 HP', tone: 'warn' });
    }
    if (enemy.passiveType === 'drain_and_heavy_3') {
      enemyBadges.push({ label: 'DRENA +4 HP', tone: 'warn' });
      if (nextAttack % 3 === 0) {
        enemyBadges.push({ label: 'PRÓX. BRUTAL', tone: 'danger' });
      }
    }
    if (enemy.passiveType === 'steal_gold') {
      enemyBadges.push({ label: 'ROBA ORO', tone: 'warn' });
    }
  }

  return { player: playerBadges, enemy: enemyBadges };
}

function getEquippedGearTraits(player) {
  const result = {
    thornsDamage: 0,
    firstHitReduction: 0,
    healOnCrit: 0,
    goldBonusMult: 0,
    purifyOnWin: 0,
    selfDamageOnWin: 0,
    badges: [],
  };

  for (const slot of ['armor', 'amulet', 'ring']) {
    const item = getItemData(player.equipment?.[slot]);
    const trait = item?.gearTrait;
    if (!trait) continue;

    if (trait.thornsDamage) result.thornsDamage += trait.thornsDamage;
    if (trait.firstHitReduction) {
      result.firstHitReduction = Math.max(result.firstHitReduction, trait.firstHitReduction);
    }
    if (trait.healOnCrit) result.healOnCrit += trait.healOnCrit;
    if (trait.goldBonusMult) result.goldBonusMult += trait.goldBonusMult;
    if (trait.purifyOnWin) result.purifyOnWin += trait.purifyOnWin;
    if (trait.selfDamageOnWin) result.selfDamageOnWin += trait.selfDamageOnWin;
    if (trait.badge) {
      result.badges.push({
        label: trait.badge,
        tone: trait.cursed ? 'danger' : 'buff',
      });
    }
  }

  return result;
}

export function createCombat(player, enemyId, corruptionState = null) {
  const template = ENEMIES[enemyId];
  if (!template) {
    throw new Error(`Enemigo desconocido: ${enemyId}`);
  }

  const tier = getCorruptionTier(
    corruptionState || { stepsLeft: 40, maxSteps: 40 },
    player.adaptation || 0
  );
  const scaledHp = Math.round(template.hp * tier.enemyHpMult);
  let scaledAttack = Math.round(template.attack * tier.enemyAttackMult);

  if (tier.id !== 'lucid' && template.passiveType === 'corruption_ferocity') {
    scaledAttack += 2;
  }

  const weapon = getItemData(player.equipment?.weapon);
  const weaponTrait = weapon?.weaponTrait || {};
  const weaponBadge =
    weaponTrait.badge || (weapon?.upgradeLevel > 0 ? `FORJA +${weapon.upgradeLevel}` : null);
  const gearTraits = getEquippedGearTraits(player);

  return {
    turn: 1,
    eventSeq: 0,
    lastPopups: [],
    lastEnemyAnim: null,
    corruptionTier: tier.id,
    corruptionLabel: tier.label,
    accuracy: tier.accuracy,
    weaponAccuracyBonus: weaponTrait.accuracyBonus || 0,
    weaponBadge,
    weaponCursed: Boolean(weaponTrait.cursed),
    gearBadges: gearTraits.badges,
    playerDamageMult: tier.playerDamageMult,
    bonusKnowledge: tier.bonusKnowledge,
    goldMult: tier.goldMult,
    status: 'active',
    enemyAttackCount: 0,
    skillCooldown: 0,
    usedPotionThisTurn: false,
    enemy: {
      id: template.id,
      name: template.name,
      sprite: template.sprite,
      hp: scaledHp,
      maxHp: scaledHp,
      attack: scaledAttack,
      armor: template.armor,
      gold: template.gold,
      knowledge: template.knowledge,
      isBoss: template.isBoss,
      areaId: template.areaId || 1,
      dropsKey: template.dropsKey || null,
      isFinalBoss: Boolean(template.isFinalBoss),
      passiveType: template.passiveType,
      passive: template.passive,
    },
    playerBuffs: {
      tauntTurns: 0,
      dodgeNext: false,
      regenTurns: 0,
      regenAmount: 0,
    },
    log: [
      tier.id !== 'lucid'
        ? `¡Niebla ${tier.label.toLowerCase()}! Aparece ${template.name} (HP ${scaledHp}, ATQ ${scaledAttack}).`
        : `¡Te enfrentas a ${template.name}!`,
    ],
    rewards: null,
    lastResult: null,
  };
}

function buildVictoryRewards(combat, player, rng, gearTraits = getEquippedGearTraits(player)) {
  const [minGold, maxGold] = combat.enemy.gold;
  const baseGold = minGold + Math.floor(rng() * (maxGold - minGold + 1));
  const gold = Math.round(baseGold * (combat.goldMult || 1) * (1 + gearTraits.goldBonusMult));

  let dropItemId = null;
  const dropChance = computeLootDropChance(
    player.luck || 0,
    combat.corruptionTier,
    combat.enemy.isBoss
  );
  if (rng() < dropChance) {
    const bossPool =
      LOOT_TABLES[getAreaConfig(combat.enemy.areaId || 1).bossLootTable] || LOOT_TABLES.boss;
    const pool = combat.enemy.isBoss
      ? bossPool
      : combat.corruptionTier === 'abyss'
        ? LOOT_TABLES.abyss
        : combat.corruptionTier === 'corrupted'
          ? LOOT_TABLES.corrupted
          : LOOT_TABLES.normal;
    dropItemId = pool[Math.floor(rng() * pool.length)];
  }

  let amuletHeal = 0;
  if (player.equipment?.amulet === 'blood_amulet' && player.hp > 0) {
    amuletHeal = Math.min(player.maxHp - player.hp, ITEMS.blood_amulet.stats.healOnWin);
    player.hp += amuletHeal;
  }

  let amuletPenalty = 0;
  if (gearTraits.selfDamageOnWin > 0 && player.hp > 1) {
    amuletPenalty = Math.min(player.hp - 1, gearTraits.selfDamageOnWin);
    player.hp -= amuletPenalty;
  }

  return {
    gold,
    knowledge: combat.enemy.knowledge + (combat.bonusKnowledge || 0),
    itemId: dropItemId,
    amuletHeal,
    amuletPenalty,
    purifyOnWin: gearTraits.purifyOnWin || 0,
    isBoss: combat.enemy.isBoss,
    dropsKey: combat.enemy.dropsKey || null,
    isFinalBoss: Boolean(combat.enemy.isFinalBoss),
  };
}

function finalizeCombatVictory(combat, player, rng, gearTraits, popups, log) {
  combat.status = 'victory';
  combat.rewards = buildVictoryRewards(combat, player, rng, gearTraits);
  player.gold += combat.rewards.gold;
  if (combat.rewards.amuletHeal > 0) {
    popups.push({ target: 'player', kind: 'heal', text: `+${combat.rewards.amuletHeal} HP` });
  }
  if (combat.rewards.amuletPenalty > 0) {
    popups.push({ target: 'player', kind: 'damage', text: `-${combat.rewards.amuletPenalty} HP` });
    log.push(`Corazón maldito reclama -${combat.rewards.amuletPenalty} HP al vencer.`);
  }
  if (combat.rewards.purifyOnWin > 0) {
    popups.push({ target: 'player', kind: 'purify', text: `+${combat.rewards.purifyOnWin} PASOS` });
  }
  log.push(`¡Victoria! Obtienes +${combat.rewards.gold} oro y +${combat.rewards.knowledge} Conocimiento.`);
}

export function performPlayerAction(combat, player, actionType, rng = Math.random) {
  if (combat.status !== 'active') {
    return combat;
  }

  const log = [...combat.log];
  const popups = [];
  const enemy = combat.enemy;
  let strongPenalty = false;
  let playerAttackDamage = 0;
  let extraLuck = 0;
  let accuracyBonus = 0;

  if (actionType === 'quick') {
    playerAttackDamage = player.attack;
    extraLuck = 5;
    accuracyBonus = 10;
  } else if (actionType === 'strong') {
    playerAttackDamage = Math.round(player.attack * 1.45);
    accuracyBonus = -10;
    strongPenalty = true;
  } else if (actionType === 'skill') {
    if (combat.skillCooldown > 0) {
      log.push(`Habilidad en recarga (${combat.skillCooldown} turno(s) restantes).`);
      combat.log = log.slice(-10);
      return combat;
    }
    combat.skillCooldown = 2;

    if (player.classId === 'berserker') {
      combat.playerBuffs.tauntTurns = 2;
      playerAttackDamage = Math.round(player.attack * 1.15);
      log.push('¡Provocar! Desatas tu furia (+40% daño infligido, +25% recibido).');
    } else if (player.classId === 'rogue') {
      combat.playerBuffs.dodgeNext = true;
      playerAttackDamage = Math.round(player.attack * 1.15);
      extraLuck = 35;
      accuracyBonus = 10;
      log.push('¡Golpe Sombrío! Te deslizas entre las sombras (+35% Suerte).');
    } else {
      throw new Error(`Clase sin habilidad soportada: ${player.classId}`);
    }
  } else {
    throw new Error(`Acción desconocida: ${actionType}`);
  }

  const weapon = getItemData(player.equipment?.weapon);
  const weaponTrait = weapon?.weaponTrait || {};
  const gearTraits = getEquippedGearTraits(player);
  const effectiveAccuracy = Math.max(
    25,
    Math.min(100, (combat.accuracy ?? 100) + accuracyBonus + (weaponTrait.accuracyBonus || 0))
  );

  if (weaponTrait.selfHpCostOnAttack > 0 && player.hp > 1) {
    const bloodCost = Math.min(player.hp - 1, weaponTrait.selfHpCostOnAttack);
    player.hp -= bloodCost;
    popups.push({ target: 'player', kind: 'damage', text: `-${bloodCost} HP` });
    log.push(`${weapon.name} reclama -${bloodCost} HP por la maldición abisal.`);
  }

  const hitSuccess = rng() < effectiveAccuracy / 100;

  let playerDidCrit = false;
  let playerDealt = 0;
  let enemyAnim = 'hit';

  if (!hitSuccess) {
    enemyAnim = 'miss';
    popups.push({ target: 'enemy', kind: 'miss', text: 'FALLO' });
    log.push(`¡La niebla nubla tu vista (${effectiveAccuracy}% prec.)! Fallas el ataque.`);
  } else {
    playerAttackDamage = Math.round(playerAttackDamage * (combat.playerDamageMult || 1));
    if (combat.playerBuffs.tauntTurns > 0) {
      playerAttackDamage = Math.round(playerAttackDamage * 1.4);
    }

    const critChance = Math.min(95, (player.luck || 0) + extraLuck) / 100;
    if (rng() < critChance) {
      playerDidCrit = true;
      playerAttackDamage = Math.round(playerAttackDamage * 1.6);
    }

    const hit = applyDamage(
      enemy,
      playerAttackDamage,
      Boolean(weaponTrait.ignoreArmor),
      weaponTrait.armorPierceFlat || 0
    );
    playerDealt = hit.mitigated;
    enemyAnim = playerDidCrit ? 'crit' : 'hit';
    popups.push({
      target: 'enemy',
      kind: playerDidCrit ? 'crit' : 'damage',
      text: playerDidCrit ? `¡CRÍTICO! -${hit.mitigated}` : `-${hit.mitigated}`,
    });
    log.push(`${playerDidCrit ? '¡CRÍTICO! ' : ''}Infliges ${hit.mitigated} de daño a ${enemy.name}.`);

    if (weaponTrait.lifestealOnHit > 0 && player.hp > 0 && player.hp < player.maxHp) {
      const drained = Math.min(player.maxHp - player.hp, weaponTrait.lifestealOnHit);
      player.hp += drained;
      popups.push({ target: 'player', kind: 'heal', text: `+${drained} HP` });
      log.push(`${weapon.name} drena +${drained} HP.`);
    }

    if (playerDidCrit && gearTraits.healOnCrit > 0 && player.hp > 0 && player.hp < player.maxHp) {
      const critHeal = Math.min(player.maxHp - player.hp, gearTraits.healOnCrit);
      player.hp += critHeal;
      popups.push({ target: 'player', kind: 'heal', text: `+${critHeal} HP` });
      log.push(`Anillo vampírico absorbe +${critHeal} HP con tu crítico.`);
    }
  }

  if (enemy.hp <= 0) {
    finalizeCombatVictory(combat, player, rng, gearTraits, popups, log);
    combat.eventSeq += 1;
    combat.lastPopups = popups;
    combat.lastEnemyAnim = enemyAnim;
    combat.log = log.slice(-10);
    combat.lastResult = {
      playerDidCrit,
      playerMissed: !hitSuccess,
      playerDealt,
      enemyDealt: 0,
      enemyHpLost: 0,
      enemyAnim,
      popups,
    };
    return combat;
  }

  // Respuesta del enemigo
  combat.enemyAttackCount += 1;
  let enemyRaw = enemy.attack;
  let ignoreArmor = false;

  if (enemy.passiveType === 'pierce_every_2' && combat.enemyAttackCount % 2 === 0) {
    ignoreArmor = true;
    log.push(`¡${enemy.name} ataca los puntos débiles e ignora tu Armadura!`);
  }
  if (
    (enemy.passiveType === 'heavy_every_3' || enemy.passiveType === 'drain_and_heavy_3') &&
    combat.enemyAttackCount % 3 === 0
  ) {
    enemyRaw = Math.round(enemyRaw * 1.5);
    log.push(`¡${enemy.name} descarga un golpe brutal!`);
  }
  if (strongPenalty) {
    enemyRaw = Math.round(enemyRaw * 1.15);
  }
  if (combat.playerBuffs.tauntTurns > 0) {
    enemyRaw = Math.round(enemyRaw * 1.25);
  }
  if (combat.playerBuffs.dodgeNext) {
    enemyRaw = Math.max(1, Math.round(enemyRaw * 0.4));
    combat.playerBuffs.dodgeNext = false;
  }
  if (combat.enemyAttackCount === 1 && gearTraits.firstHitReduction > 0) {
    enemyRaw = Math.max(1, Math.round(enemyRaw * (1 - gearTraits.firstHitReduction)));
    log.push('Relicario de ceniza amortigua el primer golpe enemigo (-40%).');
  }

  const enemyHit = applyDamage(player, enemyRaw, ignoreArmor);
  popups.push({ target: 'player', kind: 'damage', text: `-${enemyHit.mitigated}` });
  log.push(`${enemy.name} contraataca por ${enemyHit.mitigated} de daño.`);

  if (gearTraits.thornsDamage > 0 && enemyHit.mitigated > 0 && enemy.hp > 0) {
    const thornsHit = applyDamage(enemy, gearTraits.thornsDamage, true);
    popups.push({ target: 'enemy', kind: 'damage', text: `-${thornsHit.mitigated}` });
    log.push(`Espinas devuelven ${thornsHit.mitigated} de daño a ${enemy.name}.`);
  }

  if (enemy.passiveType === 'steal_gold' && enemyHit.hpLost > 0 && player.gold > 0) {
    const stolen = Math.min(3, player.gold);
    player.gold -= stolen;
    popups.push({ target: 'player', kind: 'gold', text: `-${stolen} ORO` });
    log.push(`${enemy.name} te roba ${stolen} de oro al herirte.`);
  }

  let corruptionDrain = 0;
  if (
    enemy.passiveType === 'corrupt_steps_every_2' &&
    combat.enemyAttackCount % 2 === 0 &&
    enemyHit.hpLost > 0
  ) {
    corruptionDrain = 1;
    popups.push({ target: 'player', kind: 'purify', text: '-1 PASO' });
    log.push(`${enemy.name} corrompe tu reloj (-1 paso).`);
  }

  if (
    (enemy.passiveType === 'drain_life' || enemy.passiveType === 'drain_and_heavy_3') &&
    enemy.hp > 0 &&
    enemy.hp < enemy.maxHp
  ) {
    const drainAmt = enemy.passiveType === 'drain_and_heavy_3' ? 4 : 3;
    const drained = Math.min(enemy.maxHp - enemy.hp, drainAmt);
    enemy.hp += drained;
    popups.push({ target: 'enemy', kind: 'heal', text: `+${drained} HP` });
    log.push(`${enemy.name} absorbe vitalidad y recupera +${drained} HP.`);
  }

  if (player.hp > 0 && combat.playerBuffs.regenTurns > 0) {
    const healed = Math.min(player.maxHp - player.hp, combat.playerBuffs.regenAmount);
    player.hp += healed;
    combat.playerBuffs.regenTurns -= 1;
    if (healed > 0) {
      popups.push({ target: 'player', kind: 'heal', text: `+${healed} HP` });
    }
    log.push(`Regeneración: recuperas +${healed} HP.`);
  }

  if (combat.playerBuffs.tauntTurns > 0) {
    combat.playerBuffs.tauntTurns -= 1;
  }
  if (combat.skillCooldown > 0 && actionType !== 'skill') {
    combat.skillCooldown -= 1;
  }

  if (player.hp <= 0) {
    combat.status = 'defeat';
    log.push('Has caído en combate. La niebla reclama tu destino para siempre...');
  } else if (enemy.hp <= 0) {
    finalizeCombatVictory(combat, player, rng, gearTraits, popups, log);
  } else {
    combat.turn += 1;
    combat.usedPotionThisTurn = false;
  }

  combat.eventSeq += 1;
  combat.lastPopups = popups;
  combat.lastEnemyAnim = enemyAnim;
  combat.log = log.slice(-10);
  combat.lastResult = {
    playerDidCrit,
    playerMissed: !hitSuccess,
    playerDealt,
    enemyDealt: enemyHit.mitigated,
    enemyHpLost: enemyHit.hpLost,
    corruptionDrain,
    enemyAnim,
    popups,
  };
  return combat;
}

export function useCombatPotion(combat, player, itemId, corruptionState = null) {
  if (combat.status !== 'active') return { used: false, reason: 'inactive' };
  const item = ITEMS[itemId];
  if (!item || item.type !== 'potion') return { used: false, reason: 'not_potion' };

  const log = [...combat.log];
  const popups = [];
  let updatedCorruption = corruptionState;

  if (item.effect.regenAmount) {
    combat.playerBuffs.regenAmount = item.effect.regenAmount;
    combat.playerBuffs.regenTurns = item.effect.regenTurns;
    popups.push({ target: 'player', kind: 'heal', text: `REGEN ${item.effect.regenTurns}T` });
    log.push(`Bebes ${item.name}: curarás ${item.effect.regenAmount} HP por ${item.effect.regenTurns} turnos.`);
  } else if (item.effect.instantHeal) {
    const healed = Math.min(player.maxHp - player.hp, item.effect.instantHeal);
    player.hp += healed;
    popups.push({ target: 'player', kind: 'heal', text: `+${healed} HP` });
    log.push(`Bebes ${item.name}: recuperas +${healed} HP.`);
  } else if (item.effect.purifySteps && corruptionState) {
    const purified = purifyCorruption(corruptionState, item.effect.purifySteps);
    updatedCorruption = purified.state;
    const tier = getCorruptionTier(updatedCorruption, player.adaptation || 0);
    combat.corruptionTier = tier.id;
    combat.corruptionLabel = tier.label;
    combat.accuracy = tier.accuracy;
    combat.playerDamageMult = tier.playerDamageMult;
    popups.push({ target: 'player', kind: 'purify', text: `+${purified.stepsRestored} PASOS` });
    log.push(`Usas ${item.name}: purificas la niebla (+${purified.stepsRestored} pasos).`);
  }

  combat.usedPotionThisTurn = true;
  combat.eventSeq += 1;
  combat.lastPopups = popups;
  combat.lastEnemyAnim = null;
  combat.log = log.slice(-10);
  return { used: true, corruption: updatedCorruption, popups };
}
