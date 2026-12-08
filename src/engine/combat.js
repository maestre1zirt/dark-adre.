import { ENEMIES } from '../data/enemies.js';
import { ITEMS, LOOT_TABLES } from '../data/items.js';

function applyShieldAndHp(target, rawDamage, ignoreArmor = false) {
  const effectiveArmor = ignoreArmor ? 0 : Math.max(0, target.armor || 0);
  const mitigated = Math.max(1, rawDamage - effectiveArmor);
  const shieldAbsorbed = Math.min(target.shield, mitigated);
  const remaining = mitigated - shieldAbsorbed;
  target.shield -= shieldAbsorbed;
  target.hp = Math.max(0, target.hp - remaining);

  return {
    mitigated,
    shieldAbsorbed,
    hpLost: remaining,
  };
}

export function createCombat(player, enemyId, night = false) {
  const template = ENEMIES[enemyId];
  if (!template) {
    throw new Error(`Enemigo desconocido: ${enemyId}`);
  }

  let scaledAttack = night ? Math.round(template.attack * 1.3) : template.attack;
  if (night && template.passiveType === 'night_ferocity') {
    scaledAttack += 2;
  }

  return {
    turn: 1,
    night,
    status: 'active',
    enemyAttackCount: 0,
    skillCooldown: 0,
    usedPotionThisTurn: false,
    enemy: {
      id: template.id,
      name: template.name,
      sprite: template.sprite,
      hp: template.hp,
      maxHp: template.hp,
      shield: template.shield,
      maxShield: template.shield,
      attack: scaledAttack,
      armor: template.armor,
      gold: template.gold,
      knowledge: template.knowledge,
      isBoss: template.isBoss,
      passiveType: template.passiveType,
      passive: template.passive,
    },
    playerBuffs: {
      tauntTurns: 0,
      dodgeNext: false,
      aegisReflect: false,
      regenTurns: 0,
      regenAmount: 0,
    },
    log: [
      night
        ? `¡Emboscada nocturna! Aparece ${template.name} (ataque aumentado a ${scaledAttack}).`
        : `¡Te enfrentas a ${template.name}!`,
    ],
    rewards: null,
    lastResult: null,
  };
}

function buildVictoryRewards(combat, player, rng) {
  const [minGold, maxGold] = combat.enemy.gold;
  const baseGold = minGold + Math.floor(rng() * (maxGold - minGold + 1));
  const gold = combat.night ? Math.round(baseGold * 1.35) : baseGold;

  let dropItemId = null;
  const dropChance = combat.enemy.isBoss ? 1 : combat.night ? 0.7 : 0.45;
  if (rng() < dropChance) {
    const pool = combat.enemy.isBoss
      ? LOOT_TABLES.boss
      : combat.night
        ? LOOT_TABLES.night
        : LOOT_TABLES.normal;
    dropItemId = pool[Math.floor(rng() * pool.length)];
  }

  let amuletHeal = 0;
  if (player.equipment?.amulet === 'blood_amulet' && player.hp > 0) {
    amuletHeal = Math.min(player.maxHp - player.hp, ITEMS.blood_amulet.stats.healOnWin);
    player.hp += amuletHeal;
  }

  return {
    gold,
    knowledge: combat.enemy.knowledge,
    itemId: dropItemId,
    amuletHeal,
    isBoss: combat.enemy.isBoss,
  };
}

export function performPlayerAction(combat, player, actionType, rng = Math.random) {
  if (combat.status !== 'active') {
    return combat;
  }

  const log = [...combat.log];
  const enemy = combat.enemy;
  let strongPenalty = false;
  let playerAttackDamage = 0;
  let extraCrit = 0;
  let doesAttack = true;

  if (actionType === 'quick') {
    playerAttackDamage = player.attack;
    if (player.shield < player.maxShield) {
      player.shield = Math.min(player.maxShield, player.shield + 1);
      log.push('Ataque rápido: recuperas +1 de escudo.');
    }
  } else if (actionType === 'strong') {
    if (player.energy >= 6) {
      player.energy -= 6;
      playerAttackDamage = Math.round(player.attack * 1.45);
      strongPenalty = true;
    } else {
      playerAttackDamage = Math.round(player.attack * 1.2);
      strongPenalty = true;
      log.push('Sin energía suficiente: el golpe fuerte pierde potencia.');
    }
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
      extraCrit = 35;
      log.push('¡Golpe Sombrío! Te deslizas entre las sombras.');
    } else if (player.classId === 'guardian') {
      doesAttack = false;
      player.shield = player.maxShield + 4;
      combat.playerBuffs.aegisReflect = true;
      log.push('¡Égida! Escudo al máximo +4 y reflejas el 50% del golpe enemigo.');
    }
  } else {
    throw new Error(`Acción desconocida: ${actionType}`);
  }

  let playerDidCrit = false;
  let playerDealt = 0;

  if (doesAttack) {
    if (combat.playerBuffs.tauntTurns > 0) {
      playerAttackDamage = Math.round(playerAttackDamage * 1.4);
    }
    const critChance = Math.min(95, (player.crit || 0) + extraCrit) / 100;
    if (rng() < critChance) {
      playerDidCrit = true;
      playerAttackDamage = Math.round(playerAttackDamage * 1.6);
    }
    const hit = applyShieldAndHp(enemy, playerAttackDamage, false);
    playerDealt = hit.mitigated;
    log.push(
      `${playerDidCrit ? '¡CRÍTICO! ' : ''}Infliges ${hit.mitigated} de daño a ${enemy.name}${hit.shieldAbsorbed > 0 ? ` (${hit.shieldAbsorbed} al escudo)` : ''}.`
    );
  }

  if (enemy.hp <= 0) {
    combat.status = 'victory';
    combat.rewards = buildVictoryRewards(combat, player, rng);
    player.gold += combat.rewards.gold;
    log.push(`¡Victoria! Obtienes +${combat.rewards.gold} oro y +${combat.rewards.knowledge} Conocimiento.`);
    combat.log = log.slice(-10);
    combat.lastResult = { playerDidCrit, playerDealt, enemyDealt: 0, enemyHpLost: 0 };
    return combat;
  }

  // Enemy response
  combat.enemyAttackCount += 1;
  let enemyRaw = enemy.attack;
  let ignoreArmor = false;

  if (enemy.passiveType === 'pierce_every_2' && combat.enemyAttackCount % 2 === 0) {
    ignoreArmor = true;
    log.push(`¡${enemy.name} ataca los puntos débiles e ignora tu armadura!`);
  }
  if (enemy.passiveType === 'heavy_every_3' && combat.enemyAttackCount % 3 === 0) {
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

  const enemyHit = applyShieldAndHp(player, enemyRaw, ignoreArmor);
  log.push(
    `${enemy.name} contraataca por ${enemyHit.mitigated} de daño${enemyHit.shieldAbsorbed > 0 ? ` (${enemyHit.shieldAbsorbed} al escudo)` : ''}.`
  );

  if (enemy.passiveType === 'steal_gold' && enemyHit.hpLost > 0 && player.gold > 0) {
    const stolen = Math.min(3, player.gold);
    player.gold -= stolen;
    log.push(`${enemy.name} te roba ${stolen} de oro al herirte.`);
  }

  if (combat.playerBuffs.aegisReflect) {
    const reflected = Math.max(1, Math.round(enemyHit.mitigated * 0.5));
    const reflectHit = applyShieldAndHp(enemy, reflected, true);
    combat.playerBuffs.aegisReflect = false;
    log.push(`Tu Égida devuelve ${reflectHit.mitigated} de daño a ${enemy.name}.`);
    if (enemy.hp <= 0) {
      combat.status = 'victory';
      combat.rewards = buildVictoryRewards(combat, player, rng);
      player.gold += combat.rewards.gold;
      log.push(`¡Victoria! Obtienes +${combat.rewards.gold} oro y +${combat.rewards.knowledge} Conocimiento.`);
      combat.log = log.slice(-10);
      combat.lastResult = {
        playerDidCrit,
        playerDealt: playerDealt + reflectHit.mitigated,
        enemyDealt: enemyHit.mitigated,
        enemyHpLost: enemyHit.hpLost,
      };
      return combat;
    }
  }

  if (enemy.passiveType === 'regen_shield' && enemy.hp > 0) {
    const gained = Math.min(enemy.maxShield - enemy.shield, 2);
    if (gained > 0) {
      enemy.shield += gained;
      log.push(`${enemy.name} regenera +${gained} de escudo.`);
    }
  }

  // End-of-turn player regeneration
  if (player.hp > 0 && combat.playerBuffs.regenTurns > 0) {
    const healed = Math.min(player.maxHp - player.hp, combat.playerBuffs.regenAmount);
    player.hp += healed;
    combat.playerBuffs.regenTurns -= 1;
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
    log.push('Has caído en combate. Tus cenizas regresan a la taberna...');
  } else {
    combat.turn += 1;
    combat.usedPotionThisTurn = false;
  }

  combat.log = log.slice(-10);
  combat.lastResult = {
    playerDidCrit,
    playerDealt,
    enemyDealt: enemyHit.mitigated,
    enemyHpLost: enemyHit.hpLost,
  };
  return combat;
}

export function useCombatPotion(combat, player, itemId) {
  if (combat.status !== 'active') return { used: false, reason: 'inactive' };
  const item = ITEMS[itemId];
  if (!item || item.type !== 'potion') return { used: false, reason: 'not_potion' };

  const log = [...combat.log];
  if (item.effect.regenAmount) {
    combat.playerBuffs.regenAmount = item.effect.regenAmount;
    combat.playerBuffs.regenTurns = item.effect.regenTurns;
    log.push(`Bebes ${item.name}: curarás ${item.effect.regenAmount} HP por ${item.effect.regenTurns} turnos.`);
  } else if (item.effect.instantHeal) {
    const healed = Math.min(player.maxHp - player.hp, item.effect.instantHeal);
    player.hp += healed;
    log.push(`Bebes ${item.name}: recuperas +${healed} HP.`);
  } else if (item.effect.restoreEnergy) {
    const before = player.energy;
    player.energy = Math.min(player.maxEnergy, player.energy + item.effect.restoreEnergy);
    log.push(`Bebes ${item.name}: recuperas +${player.energy - before} de Energía.`);
  }

  combat.usedPotionThisTurn = true;
  combat.log = log.slice(-10);
  return { used: true };
}
