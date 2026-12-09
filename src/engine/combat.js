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

function applyDirectDamage(target, amount) {
  const dmg = Math.max(1, Math.round(amount));
  const before = target.hp;
  target.hp = Math.max(0, target.hp - dmg);
  return {
    mitigated: dmg,
    hpLost: before - target.hp,
  };
}

export function computeLootDropChance(luck = 0, corruptionTier = null, isBoss = false) {
  if (isBoss) return 1;
  const tierId = typeof corruptionTier === 'string' ? corruptionTier : corruptionTier?.id || 'lucid';
  const base = tierId === 'abyss' ? 0.72 : tierId === 'corrupted' ? 0.56 : 0.4;
  return Math.min(0.95, base + Math.max(0, luck) * 0.004);
}

export function getNextEnemyIntent(combat) {
  const enemy = combat?.enemy;
  if (!enemy) {
    return {
      id: 'basic',
      label: 'Ataque',
      mult: 1,
      tone: 'warn',
      estimatedDamage: 0,
      summary: '0 daño',
    };
  }

  const usePhase2 = Boolean(combat.bossPhase2 && Array.isArray(enemy.phase2Intents) && enemy.phase2Intents.length > 0);
  const pool = usePhase2
    ? enemy.phase2Intents
    : Array.isArray(enemy.intents) && enemy.intents.length > 0
      ? enemy.intents
      : [{ id: 'basic', label: 'Ataque', mult: 1, tone: 'warn' }];

  const counter = usePhase2 ? (combat.enemyPhaseAttackCount || 0) : (combat.enemyAttackCount || 0);
  const intent = pool[counter % pool.length];
  const estimatedDamage = Math.round((enemy.attack || 0) * (intent.mult || 1));

  const details = [`${estimatedDamage} daño`];
  if (intent.ignoreArmor) details.push('PERFORA ARM');
  if (intent.applyStatus?.type === 'poison') {
    details.push(`VENENO -${intent.applyStatus.dmg} (${intent.applyStatus.turns}T)`);
  } else if (intent.applyStatus?.type === 'bleed') {
    details.push(`SANGRADO -${intent.applyStatus.dmg} (${intent.applyStatus.turns}T)`);
  } else if (intent.applyStatus?.type === 'stun') {
    details.push('ATURDIR 1T');
  }
  if (intent.stealGold > 0) details.push(`ROBA ${intent.stealGold} ORO`);
  if (intent.corruptSteps > 0) details.push(`-${intent.corruptSteps} PASO`);
  if (intent.drainHp > 0) details.push(`DRENA +${intent.drainHp} HP`);

  return {
    ...intent,
    estimatedDamage,
    summary: details.join(' · '),
  };
}

export function getCombatStatusBadges(combat) {
  if (!combat) return { player: [], enemy: [] };

  const playerBadges = [];
  const enemyBadges = [];

  const statuses = combat.playerStatuses || {};
  if (statuses.poisonTurns > 0) {
    playerBadges.push({
      label: `VENENO -${statuses.poisonDmg} (${statuses.poisonTurns}T)`,
      tone: 'poison',
    });
  }
  if (statuses.bleedTurns > 0) {
    playerBadges.push({
      label: `SANGRADO -${statuses.bleedDmg} (${statuses.bleedTurns}T)`,
      tone: 'bleed',
    });
  }
  if (statuses.stunnedTurns > 0) {
    playerBadges.push({
      label: `ATURDIDO (${statuses.stunnedTurns}T)`,
      tone: 'stun',
    });
  }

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
    if (combat.bossPhase2) {
      enemyBadges.push({
        label: `FASE II · ${enemy.phase2Title || 'DESATADO'}`,
        tone: 'danger',
      });
    }

    const nextIntent = getNextEnemyIntent(combat);
    if (nextIntent.ignoreArmor) {
      enemyBadges.push({ label: 'PRÓX. PERFORA', tone: 'danger' });
    }
    if ((nextIntent.mult || 1) >= 1.4) {
      enemyBadges.push({ label: 'PRÓX. BRUTAL', tone: 'danger' });
    }
    if (nextIntent.corruptSteps > 0) {
      enemyBadges.push({ label: 'PRÓX. -1 PASO', tone: 'danger' });
    }
    if (nextIntent.applyStatus?.type === 'poison') {
      enemyBadges.push({ label: 'PRÓX. VENENO', tone: 'poison' });
    } else if (nextIntent.applyStatus?.type === 'bleed') {
      enemyBadges.push({ label: 'PRÓX. SANGRADO', tone: 'bleed' });
    } else if (nextIntent.applyStatus?.type === 'stun') {
      enemyBadges.push({ label: 'PRÓX. ATURDE', tone: 'stun' });
    }
    if (nextIntent.drainHp > 0) {
      enemyBadges.push({ label: `DRENA +${nextIntent.drainHp} HP`, tone: 'warn' });
    }
    if (nextIntent.stealGold > 0) {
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
    lastVfx: [],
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
    bossPhase2: false,
    enemyAttackCount: 0,
    enemyPhaseAttackCount: 0,
    skillCooldown: 0,
    usedPotionThisTurn: false,
    enemy: {
      id: template.id,
      name: template.name,
      sprite: template.sprite,
      portrait: template.portrait || null,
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
      phase2Title: template.phase2Title || 'DESATADO',
      phase2BonusAtk: template.phase2BonusAtk || 2,
      intents: Array.isArray(template.intents) ? template.intents : [],
      phase2Intents: Array.isArray(template.phase2Intents) ? template.phase2Intents : [],
    },
    playerBuffs: {
      tauntTurns: 0,
      dodgeNext: false,
      regenTurns: 0,
      regenAmount: 0,
    },
    playerStatuses: {
      poisonTurns: 0,
      poisonDmg: 0,
      bleedTurns: 0,
      bleedDmg: 0,
      stunnedTurns: 0,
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

function checkBossPhase2Transition(combat, popups, log, vfx) {
  const enemy = combat.enemy;
  if (!enemy?.isBoss || combat.bossPhase2 || enemy.hp <= 0) {
    return false;
  }
  if (enemy.hp > Math.floor(enemy.maxHp * 0.5)) {
    return false;
  }

  combat.bossPhase2 = true;
  combat.enemyPhaseAttackCount = 0;
  const bonusAtk = enemy.phase2BonusAtk || 2;
  enemy.attack += bonusAtk;

  const title = enemy.phase2Title || 'DESATADO';
  vfx.push('boss_phase2');
  popups.push({ target: 'enemy', kind: 'phase2', text: `¡FASE II! ${title}` });
  log.push(`¡${enemy.name} desata su FASE II (${title})! (+${bonusAtk} ATQ y ataques letales).`);
  return true;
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

  if (!combat.playerStatuses) {
    combat.playerStatuses = {
      poisonTurns: 0,
      poisonDmg: 0,
      bleedTurns: 0,
      bleedDmg: 0,
      stunnedTurns: 0,
    };
  }

  const log = [...combat.log];
  const popups = [];
  const vfx = [];
  const enemy = combat.enemy;
  const wasStunnedAtStart = (combat.playerStatuses.stunnedTurns || 0) > 0;

  if (wasStunnedAtStart && actionType !== 'defend') {
    log.push('¡Estás aturdido! Usa [2] DEFENDER (-50% daño) o [3] POCIÓN.');
    combat.log = log.slice(-10);
    combat.lastResult = {
      blockedByStun: true,
      vfx: [],
      popups: [],
    };
    return combat;
  }

  const weapon = getItemData(player.equipment?.weapon);
  const weaponTrait = weapon?.weaponTrait || {};
  const gearTraits = getEquippedGearTraits(player);

  let defendingThisTurn = false;
  let strongPenalty = false;
  let playerAttackDamage = 0;
  let extraLuck = 0;
  let accuracyBonus = 0;
  let playerDidCrit = false;
  let playerMissed = false;
  let playerDealt = 0;
  let enemyAnim = null;
  let triggeredPhase2 = false;

  if (actionType === 'defend') {
    defendingThisTurn = true;
    vfx.push('defend_guard');
    popups.push({ target: 'player', kind: 'buff', text: 'DEFENSA -50%' });
    log.push('Adoptas postura defensiva: reduces 50% del próximo ataque y evitas aturdirte.');
  } else {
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

    // Sangrado activa su daño al ejecutar una acción ofensiva
    if (combat.playerStatuses.bleedTurns > 0) {
      const bleedDmg = Math.max(1, combat.playerStatuses.bleedDmg || 2);
      applyDirectDamage(player, bleedDmg);
      combat.playerStatuses.bleedTurns -= 1;
      if (combat.playerStatuses.bleedTurns <= 0) {
        combat.playerStatuses.bleedDmg = 0;
      }
      vfx.push('status_bleed');
      popups.push({ target: 'player', kind: 'bleed', text: `SANGRADO -${bleedDmg}` });
      log.push(`Tu herida abierta sangra al atacar (-${bleedDmg} HP).`);

      if (player.hp <= 0) {
        combat.status = 'defeat';
        log.push('Has caído desangrado en combate...');
        combat.eventSeq += 1;
        combat.lastPopups = popups;
        combat.lastEnemyAnim = null;
        combat.lastVfx = vfx;
        combat.log = log.slice(-10);
        combat.lastResult = {
          playerDidCrit: false,
          playerMissed: false,
          playerDealt: 0,
          enemyDealt: 0,
          enemyHpLost: 0,
          appliedStatus: null,
          triggeredPhase2: false,
          defended: false,
          vfx,
          popups,
        };
        return combat;
      }
    }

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
    playerMissed = !hitSuccess;

    if (!hitSuccess) {
      enemyAnim = 'miss';
      vfx.push('miss_evade');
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

      if (playerDidCrit) {
        vfx.push('crit_burst');
      } else if (actionType === 'skill') {
        vfx.push(player.classId === 'berserker' ? 'skill_berserker' : 'skill_rogue');
      } else if (actionType === 'strong') {
        vfx.push('slash_strong');
      } else {
        vfx.push('slash_quick');
      }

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
      combat.lastVfx = vfx;
      combat.log = log.slice(-10);
      combat.lastResult = {
        playerDidCrit,
        playerMissed,
        playerDealt,
        enemyDealt: 0,
        enemyHpLost: 0,
        corruptionDrain: 0,
        appliedStatus: null,
        triggeredPhase2: false,
        defended: false,
        enemyAnim,
        vfx,
        popups,
      };
      return combat;
    }

    if (checkBossPhase2Transition(combat, popups, log, vfx)) {
      triggeredPhase2 = true;
    }
  }

  // Respuesta del enemigo según su intención telegrafiada
  const intent = getNextEnemyIntent(combat);
  combat.enemyAttackCount += 1;
  if (combat.bossPhase2) {
    combat.enemyPhaseAttackCount = (combat.enemyPhaseAttackCount || 0) + 1;
  }

  let enemyRaw = Math.round(enemy.attack * (intent.mult || 1));
  const ignoreArmor = Boolean(intent.ignoreArmor);

  if (ignoreArmor) {
    log.push(`¡${enemy.name} usa ${intent.label} e ignora tu Armadura!`);
  } else if ((intent.mult || 1) >= 1.4) {
    log.push(`¡${enemy.name} descarga ${intent.label}!`);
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
  if (defendingThisTurn) {
    enemyRaw = Math.max(1, Math.round(enemyRaw * 0.5));
  }
  if (combat.enemyAttackCount === 1 && gearTraits.firstHitReduction > 0) {
    enemyRaw = Math.max(1, Math.round(enemyRaw * (1 - gearTraits.firstHitReduction)));
    log.push('Relicario de ceniza amortigua el primer golpe enemigo (-40%).');
  }

  const enemyHit = applyDamage(player, enemyRaw, ignoreArmor);
  if (!defendingThisTurn) {
    vfx.push('player_hurt');
  }
  popups.push({ target: 'player', kind: 'damage', text: `-${enemyHit.mitigated}` });
  log.push(`${enemy.name} ejecuta ${intent.label} por ${enemyHit.mitigated} de daño.`);

  if (gearTraits.thornsDamage > 0 && enemyHit.mitigated > 0 && enemy.hp > 0) {
    const thornsHit = applyDamage(enemy, gearTraits.thornsDamage, true);
    popups.push({ target: 'enemy', kind: 'damage', text: `-${thornsHit.mitigated}` });
    log.push(`Espinas devuelven ${thornsHit.mitigated} de daño a ${enemy.name}.`);
    if (checkBossPhase2Transition(combat, popups, log, vfx)) {
      triggeredPhase2 = true;
    }
  }

  if (intent.stealGold > 0 && enemyHit.hpLost > 0 && player.gold > 0) {
    const stolen = Math.min(intent.stealGold, player.gold);
    player.gold -= stolen;
    popups.push({ target: 'player', kind: 'gold', text: `-${stolen} ORO` });
    log.push(`${enemy.name} te roba ${stolen} de oro al herirte.`);
  }

  let corruptionDrain = 0;
  if (intent.corruptSteps > 0 && enemyHit.hpLost > 0) {
    corruptionDrain = intent.corruptSteps;
    popups.push({ target: 'player', kind: 'purify', text: `-${corruptionDrain} PASO` });
    log.push(`${enemy.name} corrompe tu reloj (-${corruptionDrain} paso).`);
  }

  if (intent.drainHp > 0 && enemy.hp > 0 && enemy.hp < enemy.maxHp) {
    const drained = Math.min(enemy.maxHp - enemy.hp, intent.drainHp);
    enemy.hp += drained;
    popups.push({ target: 'enemy', kind: 'heal', text: `+${drained} HP` });
    log.push(`${enemy.name} absorbe vitalidad y recupera +${drained} HP.`);
  }

  let appliedStatus = null;
  if (intent.applyStatus && enemyHit.hpLost > 0 && player.hp > 0) {
    const st = intent.applyStatus;
    if (st.type === 'poison') {
      combat.playerStatuses.poisonTurns = Math.max(combat.playerStatuses.poisonTurns, st.turns);
      combat.playerStatuses.poisonDmg = Math.max(combat.playerStatuses.poisonDmg, st.dmg);
      appliedStatus = 'poison';
      vfx.push('status_poison');
      popups.push({ target: 'player', kind: 'poison', text: `VENENO ${st.turns}T` });
      log.push(`¡${enemy.name} te envenena (-${st.dmg} HP durante ${st.turns} turnos)!`);
    } else if (st.type === 'bleed') {
      combat.playerStatuses.bleedTurns = Math.max(combat.playerStatuses.bleedTurns, st.turns);
      combat.playerStatuses.bleedDmg = Math.max(combat.playerStatuses.bleedDmg, st.dmg);
      appliedStatus = 'bleed';
      vfx.push('status_bleed');
      popups.push({ target: 'player', kind: 'bleed', text: `SANGRADO ${st.turns}T` });
      log.push(`¡Sufres Sangrado (-${st.dmg} HP al atacar por ${st.turns} turnos)!`);
    } else if (st.type === 'stun') {
      if (defendingThisTurn) {
        log.push('¡Bloqueas el impacto con tu defensa y evitas el Aturdimiento!');
      } else {
        combat.playerStatuses.stunnedTurns = Math.max(combat.playerStatuses.stunnedTurns, st.turns);
        appliedStatus = 'stun';
        vfx.push('status_stun');
        popups.push({ target: 'player', kind: 'stun', text: '¡ATURDIDO!' });
        log.push(`¡${enemy.name} te aturde (1T)! Solo podrás Defender o usar Poción.`);
      }
    }
  }

  if (wasStunnedAtStart && combat.playerStatuses.stunnedTurns > 0) {
    combat.playerStatuses.stunnedTurns = Math.max(0, combat.playerStatuses.stunnedTurns - 1);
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

  if (player.hp > 0 && combat.playerStatuses.poisonTurns > 0) {
    const poisonDmg = Math.max(1, combat.playerStatuses.poisonDmg || 2);
    applyDirectDamage(player, poisonDmg);
    combat.playerStatuses.poisonTurns -= 1;
    if (combat.playerStatuses.poisonTurns <= 0) {
      combat.playerStatuses.poisonDmg = 0;
    }
    vfx.push('status_poison');
    popups.push({ target: 'player', kind: 'poison', text: `VENENO -${poisonDmg}` });
    log.push(`El veneno recorre tus venas (-${poisonDmg} HP).`);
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
  combat.lastVfx = vfx;
  combat.log = log.slice(-10);
  combat.lastResult = {
    playerDidCrit,
    playerMissed,
    playerDealt,
    enemyDealt: enemyHit.mitigated,
    enemyHpLost: enemyHit.hpLost,
    corruptionDrain,
    appliedStatus,
    triggeredPhase2,
    defended: defendingThisTurn,
    enemyAnim,
    vfx,
    popups,
  };
  return combat;
}

export function useCombatPotion(combat, player, itemId, corruptionState = null) {
  if (combat.status !== 'active') return { used: false, reason: 'inactive' };
  const item = ITEMS[itemId];
  if (!item || item.type !== 'potion') return { used: false, reason: 'not_potion' };

  if (!combat.playerStatuses) {
    combat.playerStatuses = {
      poisonTurns: 0,
      poisonDmg: 0,
      bleedTurns: 0,
      bleedDmg: 0,
      stunnedTurns: 0,
    };
  }

  const log = [...combat.log];
  const popups = [];
  const vfx = ['heal_aura'];
  let updatedCorruption = corruptionState;
  let cleansedStatus = null;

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
  } else if (item.effect.purifySteps) {
    if (corruptionState) {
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
    if (combat.playerStatuses.poisonTurns > 0) {
      combat.playerStatuses.poisonTurns = 0;
      combat.playerStatuses.poisonDmg = 0;
      cleansedStatus = 'poison';
      popups.push({ target: 'player', kind: 'purify', text: 'SIN VENENO' });
      log.push(`${item.name} disipa el Veneno de tus venas.`);
    } else if (combat.playerStatuses.bleedTurns > 0) {
      combat.playerStatuses.bleedTurns = 0;
      combat.playerStatuses.bleedDmg = 0;
      cleansedStatus = 'bleed';
      popups.push({ target: 'player', kind: 'purify', text: 'SIN SANGRADO' });
      log.push(`${item.name} cauteriza el Sangrado.`);
    } else if (combat.playerStatuses.stunnedTurns > 0) {
      combat.playerStatuses.stunnedTurns = 0;
      cleansedStatus = 'stun';
      popups.push({ target: 'player', kind: 'purify', text: 'DESPEJADO' });
      log.push(`${item.name} despeja el Aturdimiento.`);
    }
  }

  combat.usedPotionThisTurn = true;
  combat.eventSeq += 1;
  combat.lastPopups = popups;
  combat.lastEnemyAnim = null;
  combat.lastVfx = vfx;
  combat.log = log.slice(-10);
  return { used: true, corruption: updatedCorruption, cleansedStatus, popups, vfx };
}
