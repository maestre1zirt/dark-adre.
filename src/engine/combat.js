import { getAreaConfig } from '../data/areas.js';
import { ENEMIES } from '../data/enemies.js';
import { ITEMS, LOOT_TABLES, getItemData } from '../data/items.js';
import { getCorruptionTier, purifyCorruption } from './corruption.js';

export const MAX_MOMENTUM = 3;

const FOG_TIER_DESC = {
  corrupted: 'corrompida',
  abyss: 'del abismo',
  consumed: 'devoradora',
};

function ensurePlayerStatuses(combat) {
  if (!combat.playerStatuses) {
    combat.playerStatuses = {
      poisonTurns: 0,
      poisonDmg: 0,
      bleedTurns: 0,
      bleedDmg: 0,
      stunnedTurns: 0,
    };
  }
  return combat.playerStatuses;
}

function ensureEnemyStatuses(combat) {
  if (!combat.enemyStatuses) {
    combat.enemyStatuses = {
      poisonTurns: 0,
      poisonDmg: 0,
      bleedTurns: 0,
      bleedDmg: 0,
      vulnerableTurns: 0,
      brokenTurns: 0,
      brokenSkipAttack: false,
    };
  }
  return combat.enemyStatuses;
}

function applyDamage(target, rawDamage, ignoreArmor = false, armorPierceFlat = 0, armorPiercePct = 0) {
  let effectiveArmor = ignoreArmor ? 0 : Math.max(0, target.armor || 0);
  if (!ignoreArmor && armorPiercePct > 0 && effectiveArmor > 0) {
    effectiveArmor = Math.max(0, effectiveArmor - Math.ceil(effectiveArmor * armorPiercePct));
  }
  if (!ignoreArmor && armorPierceFlat > 0) {
    effectiveArmor = Math.max(0, effectiveArmor - armorPierceFlat);
  }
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

  const enemyStatuses = combat.enemyStatuses || {};
  if ((enemyStatuses.brokenTurns || 0) > 0) {
    return {
      id: 'broken',
      label: 'QUEBRADO',
      mult: 0,
      tone: 'broken',
      estimatedDamage: 0,
      isBroken: true,
      summary: enemyStatuses.brokenSkipAttack
        ? 'ATAQUE CANCELADO · +40% DAÑO'
        : 'GUARDIA ROTA · +40% DAÑO',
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
  const enemyStatuses = combat.enemyStatuses || {};
  if (enemy) {
    if (combat.bossPhase2) {
      enemyBadges.push({
        label: `FASE II · ${enemy.phase2Title || 'DESATADO'}`,
        tone: 'danger',
      });
    }
    if ((enemyStatuses.brokenTurns || 0) > 0) {
      enemyBadges.push({ label: '¡QUEBRADO! +40%', tone: 'broken' });
    }
    if ((enemyStatuses.vulnerableTurns || 0) > 0) {
      enemyBadges.push({
        label: `VULNERABLE +30% (${enemyStatuses.vulnerableTurns}T)`,
        tone: 'vuln',
      });
    }
    if ((enemyStatuses.poisonTurns || 0) > 0) {
      enemyBadges.push({
        label: `VENENO -${enemyStatuses.poisonDmg} (${enemyStatuses.poisonTurns}T)`,
        tone: 'poison',
      });
    }
    if ((enemyStatuses.bleedTurns || 0) > 0) {
      enemyBadges.push({
        label: `SANGRADO -${enemyStatuses.bleedDmg} (${enemyStatuses.bleedTurns}T)`,
        tone: 'bleed',
      });
    }

    const nextIntent = getNextEnemyIntent(combat);
    if (!nextIntent.isBroken) {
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
  const maxPosture = template.posture || (template.isBoss ? 5 : 3);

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
    momentum: 0,
    maxMomentum: MAX_MOMENTUM,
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
      posture: maxPosture,
      maxPosture,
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
    enemyStatuses: {
      poisonTurns: 0,
      poisonDmg: 0,
      bleedTurns: 0,
      bleedDmg: 0,
      vulnerableTurns: 0,
      brokenTurns: 0,
      brokenSkipAttack: false,
    },
    log: [
      tier.id !== 'lucid'
        ? `¡Niebla ${FOG_TIER_DESC[tier.id] || tier.label.toLowerCase()}! Aparece ${template.name} (HP ${scaledHp}, ATQ ${scaledAttack}).`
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

function gainMomentum(combat, amount, popups, label = null) {
  if (amount <= 0) return 0;
  const maxMom = combat.maxMomentum || MAX_MOMENTUM;
  const before = combat.momentum || 0;
  const after = Math.min(maxMom, before + amount);
  combat.momentum = after;
  const gained = after - before;
  if (gained > 0) {
    popups.push({
      target: 'player',
      kind: 'momentum',
      text: label || `+${gained} ⚡`,
    });
  }
  return gained;
}

function applyEnemyPostureDamage(combat, amount, popups, log, vfx) {
  const enemy = combat.enemy;
  const enemyStatuses = ensureEnemyStatuses(combat);
  if (!enemy || enemy.hp <= 0 || amount <= 0 || enemyStatuses.brokenTurns > 0) {
    return false;
  }

  enemy.posture = Math.max(0, (enemy.posture || 0) - amount);
  popups.push({ target: 'enemy', kind: 'posture', text: `-${amount} ⛨` });

  if (enemy.posture <= 0) {
    enemyStatuses.brokenTurns = 1;
    enemyStatuses.brokenSkipAttack = true;
    vfx.push('stagger_break');
    popups.push({ target: 'enemy', kind: 'break', text: '¡QUEBRADO!' });
    log.push(`¡QUIEBRE DE GUARDIA! ${enemy.name} pierde su postura (+40% daño y ataque cancelado).`);
    return true;
  }
  return false;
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

function buildBlockedResult(extra = {}) {
  return {
    playerDidCrit: false,
    playerMissed: false,
    playerDealt: 0,
    enemyDealt: 0,
    enemyHpLost: 0,
    corruptionDrain: 0,
    appliedStatus: null,
    enemyAppliedStatuses: [],
    triggeredPhase2: false,
    triggeredBreak: false,
    didRiposte: false,
    riposteDealt: 0,
    gainedMomentum: 0,
    usedFinisher: false,
    defended: false,
    enemyAnim: null,
    vfx: [],
    popups: [],
    ...extra,
  };
}

function applyEnemyDotTicks(combat, enemy, popups, log, vfx) {
  const enemyStatuses = ensureEnemyStatuses(combat);
  let triggeredPhase2 = false;

  if (enemy.hp > 0 && enemyStatuses.bleedTurns > 0) {
    const bleedDmg = Math.max(1, enemyStatuses.bleedDmg || 3);
    applyDirectDamage(enemy, bleedDmg);
    enemyStatuses.bleedTurns -= 1;
    if (enemyStatuses.bleedTurns <= 0) enemyStatuses.bleedDmg = 0;
    vfx.push('status_bleed');
    popups.push({ target: 'enemy', kind: 'bleed', text: `SANGRADO -${bleedDmg}` });
    log.push(`${enemy.name} sangra al moverse (-${bleedDmg} HP).`);
    if (checkBossPhase2Transition(combat, popups, log, vfx)) {
      triggeredPhase2 = true;
    }
  }

  if (enemy.hp > 0 && enemyStatuses.poisonTurns > 0) {
    const poisonDmg = Math.max(1, enemyStatuses.poisonDmg || 3);
    applyDirectDamage(enemy, poisonDmg);
    enemyStatuses.poisonTurns -= 1;
    if (enemyStatuses.poisonTurns <= 0) enemyStatuses.poisonDmg = 0;
    vfx.push('status_poison');
    popups.push({ target: 'enemy', kind: 'poison', text: `VENENO -${poisonDmg}` });
    log.push(`El veneno consume a ${enemy.name} (-${poisonDmg} HP).`);
    if (checkBossPhase2Transition(combat, popups, log, vfx)) {
      triggeredPhase2 = true;
    }
  }

  return triggeredPhase2;
}

export function performPlayerAction(combat, player, actionType, rng = Math.random) {
  if (combat.status !== 'active') {
    return combat;
  }

  const playerStatuses = ensurePlayerStatuses(combat);
  const enemyStatuses = ensureEnemyStatuses(combat);
  const log = [...combat.log];
  const popups = [];
  const vfx = [];
  const enemy = combat.enemy;
  const wasStunnedAtStart = (playerStatuses.stunnedTurns || 0) > 0;

  if (wasStunnedAtStart && actionType !== 'defend') {
    log.push('¡Estás aturdido! Usa [3] GUARDIA / PARRY (-55% daño) o [6] POCIÓN.');
    combat.log = log.slice(-10);
    combat.lastResult = buildBlockedResult({ blockedByStun: true });
    return combat;
  }

  const momentumRequired = actionType === 'finisher' ? 2 : actionType === 'skill' ? 1 : 0;
  if (momentumRequired > 0 && (combat.momentum || 0) < momentumRequired) {
    log.push(`Necesitas ${momentumRequired} ⚡ de Impulso (tienes ${combat.momentum || 0} ⚡).`);
    combat.log = log.slice(-10);
    combat.lastResult = buildBlockedResult({ blockedByMomentum: true });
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
  let postureDamage = 0;
  let armorPiercePct = 0;
  let playerDidCrit = false;
  let playerMissed = false;
  let playerDealt = 0;
  let didRiposte = false;
  let riposteDealt = 0;
  let gainedMomentum = 0;
  let usedFinisher = false;
  let enemyAnim = null;
  let triggeredPhase2 = false;
  let brokeThisTurn = false;
  let appliedVulnerableThisTurn = false;
  const enemyAppliedStatuses = [];

  if (actionType === 'defend') {
    defendingThisTurn = true;
    vfx.push('defend_guard');
    popups.push({ target: 'player', kind: 'buff', text: 'GUARDIA -55%' });
    gainedMomentum += gainMomentum(combat, 1, popups);
    log.push('Alzas tu guardia (-55% daño, bloqueas estados, +1 ⚡ y preparas contraataque).');
  } else {
    if (momentumRequired > 0) {
      combat.momentum = Math.max(0, (combat.momentum || 0) - momentumRequired);
    }

    if (actionType === 'quick') {
      playerAttackDamage = player.attack;
      extraLuck = 5;
      accuracyBonus = 10;
      postureDamage = 1;
      gainedMomentum += gainMomentum(combat, 1, popups);
    } else if (actionType === 'strong') {
      playerAttackDamage = Math.round(player.attack * 1.4);
      accuracyBonus = -10;
      strongPenalty = true;
      postureDamage = 2;
    } else if (actionType === 'skill') {
      postureDamage = 1;
      if (player.classId === 'berserker') {
        combat.playerBuffs.tauntTurns = 2;
        playerAttackDamage = Math.round(player.attack * 1.1);
        log.push('¡Tajo Desgarrador! Desatas Furia (2T: +30% daño / +20% recibido).');
      } else if (player.classId === 'rogue') {
        combat.playerBuffs.dodgeNext = true;
        playerAttackDamage = player.attack;
        extraLuck = 15;
        accuracyBonus = 15;
        log.push('¡Paso Venenoso! Esquivas 60% y aplicas Veneno + Vulnerable.');
      } else {
        throw new Error(`Clase sin habilidad soportada: ${player.classId}`);
      }
    } else if (actionType === 'finisher') {
      usedFinisher = true;
      postureDamage = 2;
      if (player.classId === 'berserker') {
        const hasSynergy = enemyStatuses.bleedTurns > 0 || enemyStatuses.brokenTurns > 0;
        playerAttackDamage = Math.round(player.attack * (hasSynergy ? 2.4 : 1.85));
        armorPiercePct = 0.5;
        log.push(
          hasSynergy
            ? '¡Ejecución Brutal sobre herida abierta (2.4× daño y perfora 50% ARM)!'
            : '¡Ejecución Brutal (1.85× daño y perfora 50% ARM)!'
        );
      } else if (player.classId === 'rogue') {
        const hasSynergy =
          enemyStatuses.poisonTurns > 0 ||
          enemyStatuses.vulnerableTurns > 0 ||
          enemyStatuses.brokenTurns > 0;
        playerAttackDamage = Math.round(player.attack * 1.55 * (hasSynergy ? 1.4 : 1));
        extraLuck = 45;
        accuracyBonus = 15;
        log.push(
          hasSynergy
            ? '¡Asesinar en la Sombra! Golpe letal amplificado (+40% daño, +45% Suerte).'
            : '¡Asesinar! Golpe letal desde las sombras (+45% Suerte).'
        );
      } else {
        throw new Error(`Clase sin remate soportado: ${player.classId}`);
      }
    } else {
      throw new Error(`Acción desconocida: ${actionType}`);
    }

    // Sangrado del jugador activa su daño al ejecutar acción ofensiva
    if (playerStatuses.bleedTurns > 0) {
      const bleedDmg = Math.max(1, playerStatuses.bleedDmg || 2);
      applyDirectDamage(player, bleedDmg);
      playerStatuses.bleedTurns -= 1;
      if (playerStatuses.bleedTurns <= 0) {
        playerStatuses.bleedDmg = 0;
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
        combat.lastResult = buildBlockedResult({ gainedMomentum, usedFinisher, vfx, popups });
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
        playerAttackDamage = Math.round(playerAttackDamage * 1.3);
      }
      if (enemyStatuses.vulnerableTurns > 0) {
        playerAttackDamage = Math.round(playerAttackDamage * 1.3);
      }
      if (enemyStatuses.brokenTurns > 0) {
        playerAttackDamage = Math.round(playerAttackDamage * 1.4);
      }

      const critChance = Math.min(95, (player.luck || 0) + extraLuck) / 100;
      if (rng() < critChance) {
        playerDidCrit = true;
        playerAttackDamage = Math.round(playerAttackDamage * 1.6);
        gainedMomentum += gainMomentum(combat, 1, popups, '+1 ⚡ CRÍTICO');
      }

      const hit = applyDamage(
        enemy,
        playerAttackDamage,
        Boolean(weaponTrait.ignoreArmor),
        weaponTrait.armorPierceFlat || 0,
        armorPiercePct
      );
      playerDealt = hit.mitigated;
      enemyAnim = playerDidCrit ? 'crit' : 'hit';

      if (playerDidCrit) {
        vfx.push('crit_burst');
      }
      if (actionType === 'finisher') {
        vfx.push(player.classId === 'berserker' ? 'finisher_berserker' : 'finisher_rogue');
      } else if (actionType === 'skill') {
        vfx.push(player.classId === 'berserker' ? 'skill_berserker' : 'skill_rogue');
      } else if (actionType === 'strong') {
        vfx.push('slash_strong');
      } else if (!playerDidCrit) {
        vfx.push('slash_quick');
      }

      popups.push({
        target: 'enemy',
        kind: playerDidCrit ? 'crit' : 'damage',
        text: playerDidCrit ? `¡CRÍTICO! -${hit.mitigated}` : `-${hit.mitigated}`,
      });
      log.push(`${playerDidCrit ? '¡CRÍTICO! ' : ''}Infliges ${hit.mitigated} de daño a ${enemy.name}.`);

      if (actionType === 'skill' && enemy.hp > 0) {
        if (player.classId === 'berserker') {
          const bleedDmg = Math.max(3, Math.round((player.attack || 10) * 0.35));
          enemyStatuses.bleedTurns = Math.max(enemyStatuses.bleedTurns, 3);
          enemyStatuses.bleedDmg = Math.max(enemyStatuses.bleedDmg, bleedDmg);
          enemyAppliedStatuses.push('bleed');
          vfx.push('status_bleed');
          popups.push({ target: 'enemy', kind: 'bleed', text: `SANGRADO -${bleedDmg} (3T)` });
        } else if (player.classId === 'rogue') {
          const poisonDmg = Math.max(3, Math.round((player.attack || 10) * 0.35));
          enemyStatuses.poisonTurns = Math.max(enemyStatuses.poisonTurns, 3);
          enemyStatuses.poisonDmg = Math.max(enemyStatuses.poisonDmg, poisonDmg);
          enemyStatuses.vulnerableTurns = Math.max(enemyStatuses.vulnerableTurns, 2);
          appliedVulnerableThisTurn = true;
          enemyAppliedStatuses.push('poison', 'vulnerable');
          vfx.push('status_poison', 'status_vulnerable');
          popups.push({ target: 'enemy', kind: 'poison', text: `VENENO -${poisonDmg} (3T)` });
          popups.push({ target: 'enemy', kind: 'vulnerable', text: 'VULNERABLE +30%' });
        }
      }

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

      if (enemy.hp > 0 && postureDamage > 0) {
        if (applyEnemyPostureDamage(combat, postureDamage, popups, log, vfx)) {
          brokeThisTurn = true;
          enemyAnim = 'break';
        }
      }
    }

    if (enemy.hp <= 0) {
      finalizeCombatVictory(combat, player, rng, gearTraits, popups, log);
      combat.eventSeq += 1;
      combat.lastPopups = popups;
      combat.lastEnemyAnim = enemyAnim;
      combat.lastVfx = vfx;
      combat.log = log.slice(-10);
      combat.lastResult = buildBlockedResult({
        playerDidCrit,
        playerMissed,
        playerDealt,
        enemyAppliedStatuses,
        gainedMomentum,
        usedFinisher,
        enemyAnim,
        vfx,
        popups,
      });
      return combat;
    }

    if (checkBossPhase2Transition(combat, popups, log, vfx)) {
      triggeredPhase2 = true;
    }
  }

  // Respuesta del enemigo o cancelación si acaba de ser Quebrado
  let enemyHit = { mitigated: 0, hpLost: 0 };
  let corruptionDrain = 0;
  let appliedStatus = null;
  let skipEnemyAttack = false;

  if (brokeThisTurn) {
    skipEnemyAttack = true;
    enemyStatuses.brokenSkipAttack = false;
    log.push(`¡${enemy.name} queda quebrado y no puede atacar este turno!`);
  } else if (enemyStatuses.brokenTurns > 0) {
    if (enemyStatuses.brokenSkipAttack) {
      skipEnemyAttack = true;
      log.push(`¡${enemy.name} sigue quebrado y pierde su ataque!`);
    } else {
      log.push(`${enemy.name} recupera su postura.`);
    }
    enemyStatuses.brokenTurns = 0;
    enemyStatuses.brokenSkipAttack = false;
    enemy.posture = enemy.maxPosture;
  }

  if (!skipEnemyAttack) {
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
      enemyRaw = Math.round(enemyRaw * 1.2);
    }
    if (combat.playerBuffs.dodgeNext) {
      enemyRaw = Math.max(1, Math.round(enemyRaw * 0.4));
      combat.playerBuffs.dodgeNext = false;
    }
    if (defendingThisTurn) {
      enemyRaw = Math.max(1, Math.round(enemyRaw * 0.45));
    }
    if (combat.enemyAttackCount === 1 && gearTraits.firstHitReduction > 0) {
      enemyRaw = Math.max(1, Math.round(enemyRaw * (1 - gearTraits.firstHitReduction)));
      log.push('Relicario de ceniza amortigua el primer golpe enemigo (-40%).');
    }

    enemyHit = applyDamage(player, enemyRaw, ignoreArmor);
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
      if (defendingThisTurn) {
        log.push('¡Tu guardia impide que te roben oro!');
      } else {
        const stolen = Math.min(intent.stealGold, player.gold);
        player.gold -= stolen;
        popups.push({ target: 'player', kind: 'gold', text: `-${stolen} ORO` });
        log.push(`${enemy.name} te roba ${stolen} de oro al herirte.`);
      }
    }

    if (intent.corruptSteps > 0 && enemyHit.hpLost > 0) {
      if (defendingThisTurn) {
        log.push('¡Tu guardia resiste el drenaje del reloj!');
      } else {
        corruptionDrain = intent.corruptSteps;
        popups.push({ target: 'player', kind: 'purify', text: `-${corruptionDrain} PASO` });
        log.push(`${enemy.name} corrompe tu reloj (-${corruptionDrain} paso).`);
      }
    }

    if (intent.drainHp > 0 && enemy.hp > 0 && enemy.hp < enemy.maxHp) {
      const drained = Math.min(enemy.maxHp - enemy.hp, intent.drainHp);
      enemy.hp += drained;
      popups.push({ target: 'enemy', kind: 'heal', text: `+${drained} HP` });
      log.push(`${enemy.name} absorbe vitalidad y recupera +${drained} HP.`);
    }

    if (intent.applyStatus && enemyHit.hpLost > 0 && player.hp > 0) {
      const st = intent.applyStatus;
      if (st.type === 'poison') {
        if (defendingThisTurn) {
          log.push('¡Bloqueas el veneno con tu guardia!');
        } else {
          playerStatuses.poisonTurns = Math.max(playerStatuses.poisonTurns, st.turns);
          playerStatuses.poisonDmg = Math.max(playerStatuses.poisonDmg, st.dmg);
          appliedStatus = 'poison';
          vfx.push('status_poison');
          popups.push({ target: 'player', kind: 'poison', text: `VENENO ${st.turns}T` });
          log.push(`¡${enemy.name} te envenena (-${st.dmg} HP durante ${st.turns} turnos)!`);
        }
      } else if (st.type === 'bleed') {
        if (defendingThisTurn) {
          log.push('¡Bloqueas el tajo con tu guardia y evitas el Sangrado!');
        } else {
          playerStatuses.bleedTurns = Math.max(playerStatuses.bleedTurns, st.turns);
          playerStatuses.bleedDmg = Math.max(playerStatuses.bleedDmg, st.dmg);
          appliedStatus = 'bleed';
          vfx.push('status_bleed');
          popups.push({ target: 'player', kind: 'bleed', text: `SANGRADO ${st.turns}T` });
          log.push(`¡Sufres Sangrado (-${st.dmg} HP al atacar por ${st.turns} turnos)!`);
        }
      } else if (st.type === 'stun') {
        if (defendingThisTurn) {
          log.push('¡Bloqueas el impacto con tu guardia y evitas el Aturdimiento!');
        } else {
          playerStatuses.stunnedTurns = Math.max(playerStatuses.stunnedTurns, st.turns);
          appliedStatus = 'stun';
          vfx.push('status_stun');
          popups.push({ target: 'player', kind: 'stun', text: '¡ATURDIDO!' });
          log.push(`¡${enemy.name} te aturde (1T)! Solo podrás usar Guardia o Poción.`);
        }
      }
    }

    // Contraataque al defender (si no empezó el turno aturdido)
    if (defendingThisTurn && !wasStunnedAtStart && player.hp > 0 && enemy.hp > 0) {
      let riposteRaw = Math.round(player.attack * 0.65 * (combat.playerDamageMult || 1));
      if (enemyStatuses.vulnerableTurns > 0) {
        riposteRaw = Math.round(riposteRaw * 1.3);
      }
      if (enemyStatuses.brokenTurns > 0) {
        riposteRaw = Math.round(riposteRaw * 1.4);
      }
      const riposteHit = applyDamage(
        enemy,
        riposteRaw,
        Boolean(weaponTrait.ignoreArmor),
        weaponTrait.armorPierceFlat || 0
      );
      didRiposte = true;
      riposteDealt = riposteHit.mitigated;
      enemyAnim = 'riposte';
      vfx.push('riposte_counter');
      popups.push({ target: 'enemy', kind: 'riposte', text: `¡CONTRAATAQUE! -${riposteHit.mitigated}` });
      log.push(`¡Contraataque preciso! Devuelves ${riposteHit.mitigated} de daño a ${enemy.name}.`);

      if (enemy.hp > 0) {
        const ripostePosture = (intent.mult || 1) >= 1.4 || intent.ignoreArmor ? 2 : 1;
        if (applyEnemyPostureDamage(combat, ripostePosture, popups, log, vfx)) {
          brokeThisTurn = true;
          enemyAnim = 'break';
        }
      }
      if (checkBossPhase2Transition(combat, popups, log, vfx)) {
        triggeredPhase2 = true;
      }
    }
  }

  if (wasStunnedAtStart && playerStatuses.stunnedTurns > 0) {
    playerStatuses.stunnedTurns = Math.max(0, playerStatuses.stunnedTurns - 1);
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

  if (player.hp > 0 && playerStatuses.poisonTurns > 0) {
    const poisonDmg = Math.max(1, playerStatuses.poisonDmg || 2);
    applyDirectDamage(player, poisonDmg);
    playerStatuses.poisonTurns -= 1;
    if (playerStatuses.poisonTurns <= 0) {
      playerStatuses.poisonDmg = 0;
    }
    vfx.push('status_poison');
    popups.push({ target: 'player', kind: 'poison', text: `VENENO -${poisonDmg}` });
    log.push(`El veneno recorre tus venas (-${poisonDmg} HP).`);
  }

  if (player.hp > 0 && enemy.hp > 0) {
    if (applyEnemyDotTicks(combat, enemy, popups, log, vfx)) {
      triggeredPhase2 = true;
    }
  }

  if (!appliedVulnerableThisTurn && enemyStatuses.vulnerableTurns > 0) {
    enemyStatuses.vulnerableTurns = Math.max(0, enemyStatuses.vulnerableTurns - 1);
  }

  if (combat.playerBuffs.tauntTurns > 0) {
    combat.playerBuffs.tauntTurns -= 1;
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
    enemyAppliedStatuses,
    triggeredPhase2,
    triggeredBreak: brokeThisTurn,
    didRiposte,
    riposteDealt,
    gainedMomentum,
    usedFinisher,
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

  const playerStatuses = ensurePlayerStatuses(combat);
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
    if (playerStatuses.poisonTurns > 0) {
      playerStatuses.poisonTurns = 0;
      playerStatuses.poisonDmg = 0;
      cleansedStatus = 'poison';
      popups.push({ target: 'player', kind: 'purify', text: 'SIN VENENO' });
      log.push(`${item.name} disipa el Veneno de tus venas.`);
    } else if (playerStatuses.bleedTurns > 0) {
      playerStatuses.bleedTurns = 0;
      playerStatuses.bleedDmg = 0;
      cleansedStatus = 'bleed';
      popups.push({ target: 'player', kind: 'purify', text: 'SIN SANGRADO' });
      log.push(`${item.name} cauteriza el Sangrado.`);
    } else if (playerStatuses.stunnedTurns > 0) {
      playerStatuses.stunnedTurns = 0;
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
