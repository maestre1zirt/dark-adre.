import {
  getCardData,
  getCardOpponent,
  getFieldConfig,
  getStarterDeckForClass,
} from '../data/cards.js';

export const BASE_MAX_ENERGY = 3;
export const HAND_SIZE = 5;
export const MAX_HAND_SIZE = 8;
export const ENEMY_HAND_SIZE = 4;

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

function setEnemyStatus(enemy, statusSpec) {
  if (!statusSpec) return;
  const st = enemy.statuses;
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

function setPlayerStatus(player, statusSpec) {
  if (!statusSpec) return;
  const st = player.statuses;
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

function checkEnemyConditionBonus(enemy, card) {
  if (!Array.isArray(card.bonusDamageIfStatus) || !card.bonusDamageAmount) return 0;
  const st = enemy.statuses || {};
  const matches = card.bonusDamageIfStatus.some((key) => {
    if (key === 'bleed') return st.bleedTurns > 0;
    if (key === 'poison') return st.poisonTurns > 0;
    if (key === 'vuln') return st.vulnTurns > 0;
    return false;
  });
  return matches ? card.bonusDamageAmount : 0;
}

export function drawCards(duel, count = 1, rng = Math.random) {
  let drawn = 0;
  for (let i = 0; i < count; i += 1) {
    if (duel.hand.length >= MAX_HAND_SIZE) break;
    if (duel.drawPile.length === 0) {
      if (duel.discardPile.length === 0) break;
      duel.drawPile = shuffleCards(duel.discardPile, rng);
      duel.discardPile = [];
    }
    const nextCard = duel.drawPile.pop();
    if (nextCard) {
      duel.hand.push(nextCard);
      drawn += 1;
    }
  }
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
    duel.energy >= card.cost &&
    (!card.selfDamage || player.hp > 1);

  if (card.type === 'attack') {
    const basePerHit = (card.baseDamage || 0) + (player.attackBonus || 0) + checkEnemyConditionBonus(enemy, card);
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

export function createCardDuel({
  classId = 'berserker',
  heroName = 'Aventurero',
  gender = 'female',
  stats = {},
  opponentId = 'varek_practice',
  rng = Math.random,
} = {}) {
  const opp = getCardOpponent(opponentId);
  const starterDeck = getStarterDeckForClass(classId);
  const drawPile = shuffleCards(starterDeck, rng);
  const maxHp = Math.max(46, Number(stats.maxHp) || 50);

  const duel = {
    opponentId: opp.id,
    opponentTitle: opp.title,
    betGold: opp.betGold || 0,
    rewardGold: opp.rewardGold || 0,
    rewardKnowledge: opp.rewardKnowledge || 1,
    classId,
    heroName,
    gender,
    turn: 1,
    energy: BASE_MAX_ENERGY,
    maxEnergy: BASE_MAX_ENERGY,
    status: 'active',
    seq: 0,
    field: {
      id: 'neutral',
      turnsLeft: 0,
      owner: null,
    },
    player: {
      name: heroName,
      maxHp,
      hp: maxHp,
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
      shield: 0,
      handCount: ENEMY_HAND_SIZE,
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
    log: [`Empieza el duelo táctico contra ${opp.name}.`],
  };

  duel.lastDrawnCount = drawCards(duel, HAND_SIZE, rng);
  return duel;
}

export function playCard(duel, handIndex, { rng = Math.random } = {}) {
  if (!duel || duel.status !== 'active') {
    return { played: false, reason: 'Duelo finalizado.' };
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
  duel.lastPlayedCard = { id: card.id, name: card.name, type: card.type, typeLabel: card.typeLabel };
  addSfx(duel, 'card_whoosh');
  duel.energy = Math.max(0, duel.energy - card.cost);
  duel.hand.splice(handIndex, 1);
  duel.discardPile.push(cardId);

  const player = duel.player;
  const enemy = duel.enemy;
  const field = getFieldConfig(duel.field.id);

  if (card.type === 'field' && card.fieldId) {
    const nextField = getFieldConfig(card.fieldId);
    duel.field = {
      id: nextField.id,
      turnsLeft: nextField.durationTurns || 3,
      owner: 'player',
    };
    addSfx(duel, 'field_shift');
    addArenaVfx(duel, 'field_shift');
    addArenaVfx(duel, `field_wave_${nextField.theme}`);
    pushPopup(duel, 'player', nextField.name.toUpperCase(), 'buff');
    duel.lastTableCard = {
      owner: 'player',
      actorName: player.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: card.typeLabel,
      icon: card.icon,
      art: card.art || nextField.art || null,
      outcome: `Terreno: ${nextField.name} (${duel.field.turnsLeft}T)`,
    };
    appendLog(duel, `Cambiaste el campo a ${nextField.name} (${duel.field.turnsLeft}T).`);
  } else if (card.type === 'attack') {
    const hits = card.hits || 1;
    let totalHpLost = 0;
    let totalShieldBroken = 0;
    let didCrit = false;

    for (let h = 0; h < hits; h += 1) {
      if (enemy.hp <= 0) break;
      const bonus = checkEnemyConditionBonus(enemy, card);
      let raw = ((card.baseDamage || 0) + (player.attackBonus || 0) + bonus) * (field.attackMult || 1);
      if ((player.buffs.furyTurns || 0) > 0) raw *= 1.3;
      if ((player.statuses.weakTurns || 0) > 0) raw *= 0.7;
      if ((enemy.statuses.vulnTurns || 0) > 0) raw *= 1.3;

      const critChance = Math.min(85, Math.max(5, Math.round((player.luck || 15) * 0.55) + (card.critBonus || 0)));
      const hitCrit = rng() * 100 < critChance;
      if (hitCrit) {
        raw *= 1.5;
        didCrit = true;
      }

      const dmgRes = applyShieldThenArmorDamage(enemy, raw, {
        pierceShield: Boolean(card.pierceShield),
        pierceShieldPct: card.pierceShieldPct || 0,
      });
      totalHpLost += dmgRes.hpLost;
      totalShieldBroken += dmgRes.shieldBlocked;
      pushPopup(
        duel,
        'enemy',
        hitCrit ? `¡CRÍTICO! -${dmgRes.hpLost}` : `-${dmgRes.hpLost}`,
        hitCrit ? 'crit' : 'damage'
      );
    }

    const outcomeParts = [`-${totalHpLost} HP`];
    if (totalShieldBroken > 0) outcomeParts.push(`-${totalShieldBroken} Esc.`);
    if (didCrit) outcomeParts.push('¡CRÍTICO!');

    if (card.applyStatus && enemy.hp > 0) {
      setEnemyStatus(enemy, card.applyStatus);
      const tag = card.applyStatus.type === 'poison' ? 'VENENO' : 'SANGRADO';
      pushPopup(duel, 'enemy', tag, card.applyStatus.type);
      addEnemyVfx(duel, card.applyStatus.type === 'poison' ? 'status_poison' : 'status_bleed');
      addSfx(duel, card.applyStatus.type);
      outcomeParts.push(card.applyStatus.type === 'poison' ? `Veneno -${card.applyStatus.dmg}` : `Sangrado -${card.applyStatus.dmg}`);
    }

    if ((field.bonusPoisonOnHit || 0) > 0 && enemy.hp > 0) {
      setEnemyStatus(enemy, { type: 'poison', dmg: field.bonusPoisonOnHit, turns: 2 });
      pushPopup(duel, 'enemy', `CIÉNAGA +VENENO`, 'poison');
      addEnemyVfx(duel, 'status_poison');
      outcomeParts.push(`Ciénaga +Veneno`);
    }

    if (card.draw) {
      duel.lastDrawnCount += drawCards(duel, card.draw, rng);
      outcomeParts.push(`Roba ${card.draw}`);
    }

    duel.lastEnemyAnim = didCrit ? 'crit' : 'hit';
    const attackVfx = didCrit
      ? 'crit_burst'
      : hits > 1
        ? 'slash_twin'
        : card.pierceShield || card.pierceShieldPct
          ? 'slash_pierce'
          : card.cost >= 2
            ? 'slash_strong'
            : 'slash_quick';
    addEnemyVfx(duel, attackVfx);
    addArenaVfx(duel, 'cast_attack');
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
    duel.lastTableCard = {
      owner: 'player',
      actorName: player.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: card.typeLabel,
      icon: card.icon,
      art: card.art || null,
      outcome: outcomeParts.join(' · '),
    };
    appendLog(
      duel,
      `Jugaste ${card.name}: -${totalHpLost} HP${totalShieldBroken > 0 ? ` (-${totalShieldBroken} Esc.)` : ''}${didCrit ? ' ¡CRÍTICO!' : ''}.`
    );
  } else if (card.type === 'defense') {
    const shieldGain = Math.max(1, Math.round(((card.shield || 0) + (field.shieldBonus || 0)) * (field.shieldMult || 1)));
    player.shield += shieldGain;
    pushPopup(duel, 'player', `+${shieldGain} ESCUDO`, 'shield');
    duel.lastPlayerAnim = 'shield';
    addPlayerVfx(duel, 'shield_barrier');
    addSfx(duel, 'card_shield');
    const outcomeParts = [`+${shieldGain} Escudo`];
    if (card.gainArmor) {
      player.armor += card.gainArmor;
      pushPopup(duel, 'player', `+${card.gainArmor} ARM`, 'buff');
      addPlayerVfx(duel, 'armor_fortify');
      addSfx(duel, 'equip');
      outcomeParts.push(`+${card.gainArmor} ARM`);
    }
    if (card.riposte) {
      player.riposte += card.riposte;
      pushPopup(duel, 'player', `RÉPLICA ${player.riposte}`, 'buff');
      addPlayerVfx(duel, 'riposte_aura');
      addSfx(duel, 'riposte');
      outcomeParts.push(`Réplica ${player.riposte}`);
    }
    if (card.draw) {
      duel.lastDrawnCount += drawCards(duel, card.draw, rng);
      outcomeParts.push(`Roba ${card.draw}`);
    }
    addArenaVfx(duel, 'cast_defense');
    duel.lastTableCard = {
      owner: 'player',
      actorName: player.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: card.typeLabel,
      icon: card.icon,
      art: card.art || null,
      outcome: outcomeParts.join(' · '),
    };
    appendLog(duel, `Jugaste ${card.name}: +${shieldGain} Escudo${card.riposte ? ` y Réplica ${card.riposte}` : ''}.`);
  } else if (card.type === 'tactic') {
    const outcomeParts = [];
    if (card.selfDamage) {
      const taken = Math.min(player.hp - 1, card.selfDamage);
      player.hp -= taken;
      pushPopup(duel, 'player', `-${taken} HP`, 'damage');
      duel.lastPlayerAnim = 'hit';
      addPlayerVfx(duel, 'blood_pact');
      addSfx(duel, 'bleed');
      outcomeParts.push(`-${taken} HP`);
    }
    if (card.furyTurns) {
      player.buffs.furyTurns = Math.max(player.buffs.furyTurns, card.furyTurns);
      pushPopup(duel, 'player', `FURIA +30%`, 'buff');
      duel.lastPlayerAnim = 'buff';
      addPlayerVfx(duel, 'fury_aura');
      addSfx(duel, 'skill');
      outcomeParts.push(`Furia +30% (${card.furyTurns}T)`);
    }
    if (card.enemyWeakTurns) {
      setEnemyStatus(enemy, { type: 'weak', turns: card.enemyWeakTurns });
      pushPopup(duel, 'enemy', `DEBILITADO`, 'warn');
      duel.lastEnemyAnim = 'hit';
      addEnemyVfx(duel, 'hex_curse');
      addSfx(duel, 'card_hex');
      outcomeParts.push('Debilita -30%');
    }
    if (card.enemyVulnTurns) {
      setEnemyStatus(enemy, { type: 'vuln', turns: card.enemyVulnTurns });
      pushPopup(duel, 'enemy', `VULNERABLE`, 'vuln');
      duel.lastEnemyAnim = 'hit';
      addEnemyVfx(duel, 'hex_curse');
      addSfx(duel, 'card_hex');
      outcomeParts.push('Vulnerable +30%');
    }
    if (card.gainEnergy) {
      duel.energy += card.gainEnergy;
      pushPopup(duel, 'player', `+${card.gainEnergy} ⚡`, 'buff');
      addPlayerVfx(duel, 'energy_spark');
      addSfx(duel, 'card_energy');
      outcomeParts.push(`+${card.gainEnergy} ⚡`);
    }
    if (card.draw) {
      duel.lastDrawnCount += drawCards(duel, card.draw, rng);
      outcomeParts.push(`Roba ${card.draw}`);
    }
    addArenaVfx(duel, 'cast_tactic');
    duel.lastTableCard = {
      owner: 'player',
      actorName: player.name,
      id: card.id,
      name: card.name,
      type: card.type,
      typeLabel: card.typeLabel,
      icon: card.icon,
      art: card.art || null,
      outcome: outcomeParts.join(' · ') || card.description,
    };
    appendLog(duel, `Jugaste ${card.name}.`);
  }

  if (duel.lastTableCard) {
    duel.lastTableCard.sourceSlotOffset = sourceSlotOffset;
  }
  if (duel.lastDrawnCount > 0) {
    addSfx(duel, 'card_draw');
  }

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    duel.status = 'victory';
    addSfx(duel, 'victory');
    appendLog(duel, `¡Victoria en la mesa contra ${enemy.name}!`);
  }

  return { played: true, cardId };
}

export function endPlayerTurn(duel, { rng = Math.random } = {}) {
  if (!duel || duel.status !== 'active') return { ended: false };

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
  duel.lastSourceHandIndex = -1;
  duel.lastSourceHandCount = 0;
  duel.lastEnemyHandRefilled = false;
  duel.lastPlayedCard = null;

  const player = duel.player;
  const enemy = duel.enemy;
  const currentField = getFieldConfig(duel.field.id);

  // Curación al final del turno del jugador (ej. Hoguera del Rescoldo)
  if ((currentField.playerTurnHeal || 0) > 0 && player.hp < player.maxHp) {
    const healed = Math.min(player.maxHp - player.hp, currentField.playerTurnHeal);
    player.hp += healed;
    pushPopup(duel, 'player', `+${healed} HP (Hoguera)`, 'heal');
    addPlayerVfx(duel, 'heal_ember');
    addSfx(duel, 'campfire');
  }

  // Descartar mano restante
  while (duel.hand.length > 0) {
    duel.discardPile.push(duel.hand.pop());
  }

  // Estados de daño sobre el enemigo al iniciar su turno
  if (enemy.statuses.poisonTurns > 0 && enemy.hp > 0) {
    const pLost = applyDirectDamage(enemy, enemy.statuses.poisonDmg || 2);
    enemy.statuses.poisonTurns -= 1;
    pushPopup(duel, 'enemy', `VENENO -${pLost}`, 'poison');
    addSfx(duel, 'poison');
  }
  if (enemy.statuses.bleedTurns > 0 && enemy.hp > 0) {
    const bLost = applyDirectDamage(enemy, enemy.statuses.bleedDmg || 2);
    enemy.statuses.bleedTurns -= 1;
    pushPopup(duel, 'enemy', `SANGRADO -${bLost}`, 'bleed');
    addSfx(duel, 'bleed');
  }

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    duel.status = 'victory';
    addSfx(duel, 'victory');
    appendLog(duel, `${enemy.name} sucumbió a los efectos.`);
    return { ended: true, status: 'victory' };
  }

  // Turno del rival
  enemy.shield = 0;
  const intent = getEnemyCardIntent(duel);
  enemy.intentIndex += 1;
  enemy.handCount = Math.max(0, (enemy.handCount ?? ENEMY_HAND_SIZE) - 1);
  if (enemy.handCount === 0) {
    enemy.handCount = enemy.maxHand || ENEMY_HAND_SIZE;
    duel.lastEnemyHandRefilled = true;
  }
  addSfx(duel, 'card_whoosh');
  addSfx(duel, 'enemy_card_reveal');
  const enemyOutcomeParts = [];

  if (intent.effectiveShield > 0) {
    enemy.shield += intent.effectiveShield;
    pushPopup(duel, 'enemy', `+${intent.effectiveShield} ESC`, 'shield');
    addEnemyVfx(duel, 'shield_barrier');
    addSfx(duel, 'card_shield');
    enemyOutcomeParts.push(`+${intent.effectiveShield} Escudo`);
  }

  if (intent.fieldId) {
    const nextField = getFieldConfig(intent.fieldId);
    duel.field = {
      id: nextField.id,
      turnsLeft: nextField.durationTurns || 3,
      owner: 'enemy',
    };
    addSfx(duel, 'field_shift');
    addArenaVfx(duel, 'field_shift');
    addArenaVfx(duel, `field_wave_${nextField.theme}`);
    enemyOutcomeParts.push(`Terreno: ${nextField.name}`);
    appendLog(duel, `${enemy.name} cambió el campo a ${nextField.name}!`);
  }

  if (intent.effectiveDamage > 0) {
    const hitRes = applyShieldThenArmorDamage(player, intent.effectiveDamage);
    if (hitRes.hpLost > 0) {
      pushPopup(duel, 'player', `-${hitRes.hpLost} HP`, 'damage');
      duel.lastPlayerAnim = 'hit';
      addPlayerVfx(duel, 'player_hurt');
      addSfx(duel, 'player_hit');
      enemyOutcomeParts.push(`-${hitRes.hpLost} HP`);
      if (intent.drainHp) {
        const drained = Math.min(enemy.maxHp - enemy.hp, intent.drainHp);
        enemy.hp += drained;
        if (drained > 0) {
          pushPopup(duel, 'enemy', `+${drained} HP`, 'heal');
          enemyOutcomeParts.push(`Drena +${drained} HP`);
        }
      }
      if ((currentField.unshieldedPlayerPoison || 0) > 0 && hitRes.shieldBlocked === 0) {
        setPlayerStatus(player, { type: 'poison', dmg: currentField.unshieldedPlayerPoison, turns: 2 });
        pushPopup(duel, 'player', 'VENENO (Ciénaga)', 'poison');
        addPlayerVfx(duel, 'status_poison');
        enemyOutcomeParts.push('Ciénaga +Veneno');
      }
    } else if (hitRes.shieldBlocked > 0) {
      pushPopup(duel, 'player', `BLOQUEADO (${hitRes.shieldBlocked})`, 'shield');
      duel.lastPlayerAnim = 'shield';
      addPlayerVfx(duel, 'shield_barrier');
      addSfx(duel, 'defend');
      enemyOutcomeParts.push(`Bloqueado (${hitRes.shieldBlocked})`);
    }

    if (player.riposte > 0 && enemy.hp > 0) {
      const counter = applyShieldThenArmorDamage(enemy, player.riposte);
      const dmgC = counter.hpLost || counter.shieldBlocked;
      pushPopup(duel, 'enemy', `RÉPLICA -${dmgC}`, 'crit');
      duel.lastEnemyAnim = 'hit';
      addEnemyVfx(duel, 'riposte_counter');
      addSfx(duel, 'riposte');
      enemyOutcomeParts.push(`Réplica -${dmgC}`);
    }
  }

  if (intent.applyStatus) {
    setPlayerStatus(player, intent.applyStatus);
    pushPopup(duel, 'player', intent.applyStatus.type === 'poison' ? 'VENENO' : 'SANGRADO', intent.applyStatus.type);
    enemyOutcomeParts.push(intent.applyStatus.type === 'poison' ? `Veneno -${intent.applyStatus.dmg}` : `Sangrado -${intent.applyStatus.dmg}`);
  }
  if (intent.applyPlayerStatus) {
    setPlayerStatus(player, intent.applyPlayerStatus);
    pushPopup(
      duel,
      'player',
      intent.applyPlayerStatus.type === 'weak' ? 'DEBILITADO' : 'VULNERABLE',
      'warn'
    );
    enemyOutcomeParts.push(intent.applyPlayerStatus.type === 'weak' ? 'Debilita' : 'Vulnerable');
  }

  const oppCardType = intent.fieldId ? 'field' : intent.type === 'defend' ? 'defense' : intent.type === 'debuff' ? 'tactic' : 'attack';
  const oppTypeLabel = intent.fieldId ? 'CAMPO RIVAL' : intent.type === 'defend' ? 'DEFENSA RIVAL' : intent.type === 'debuff' ? 'MALDICIÓN' : 'ATAQUE RIVAL';
  duel.lastOpponentAction = {
    owner: 'enemy',
    actorName: enemy.name,
    id: intent.id,
    name: intent.label,
    type: oppCardType,
    typeLabel: oppTypeLabel,
    icon: intent.icon || 'sword',
    art: intent.fieldId ? getFieldConfig(intent.fieldId).art || null : null,
    outcome: enemyOutcomeParts.join(' · ') || intent.summary,
  };
  duel.lastTableCard = duel.lastOpponentAction;

  appendLog(duel, `${enemy.name} usó ${intent.label} (${intent.summary}).`);

  if (enemy.hp <= 0) {
    enemy.hp = 0;
    duel.status = 'victory';
    addSfx(duel, 'victory');
    appendLog(duel, `¡${enemy.name} cayó ante tu contraataque!`);
    return { ended: true, status: 'victory' };
  }

  // Estados de daño sobre el jugador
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
    addSfx(duel, 'defeat');
    appendLog(duel, `Has caído en la mesa ante ${enemy.name}.`);
    return { ended: true, status: 'defeat' };
  }

  // Reducir duración de bufos, nerfeos y campo activo al pasar al siguiente turno
  duel.turn += 1;
  if (duel.field.id !== 'neutral') {
    duel.field.turnsLeft -= 1;
    if (duel.field.turnsLeft <= 0) {
      duel.field = { id: 'neutral', turnsLeft: 0, owner: null };
      appendLog(duel, 'El campo volvió a la Mesa del Rescoldo.');
    }
  }
  if (player.buffs.furyTurns > 0) player.buffs.furyTurns -= 1;
  if (player.statuses.weakTurns > 0) player.statuses.weakTurns -= 1;
  if (player.statuses.vulnTurns > 0) player.statuses.vulnTurns -= 1;
  if (enemy.statuses.weakTurns > 0) enemy.statuses.weakTurns -= 1;
  if (enemy.statuses.vulnTurns > 0) enemy.statuses.vulnTurns -= 1;

  player.shield = 0;
  player.riposte = 0;
  duel.energy = duel.maxEnergy;
  duel.lastDrawnCount = drawCards(duel, HAND_SIZE, rng);
  addSfx(duel, 'card_draw');

  return { ended: true, status: 'active' };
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
  if (es.vulnTurns > 0) enemy.push({ label: `VULNERABLE +30% (${es.vulnTurns}T)`, tone: 'vuln' });
  if (es.weakTurns > 0) enemy.push({ label: `DEBILITADO -30% (${es.weakTurns}T)`, tone: 'buff' });
  if (es.poisonTurns > 0) enemy.push({ label: `VENENO -${es.poisonDmg} (${es.poisonTurns}T)`, tone: 'poison' });
  if (es.bleedTurns > 0) enemy.push({ label: `SANGRADO -${es.bleedDmg} (${es.bleedTurns}T)`, tone: 'bleed' });

  return { player, enemy };
}
