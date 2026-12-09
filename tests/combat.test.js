import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLootDropChance,
  createCombat,
  getCombatStatusBadges,
  performPlayerAction,
  useCombatPotion,
} from '../src/engine/combat.js';
import { advanceCorruption, createCorruptionState } from '../src/engine/corruption.js';

function makeHero(overrides = {}) {
  return {
    classId: 'berserker',
    gender: 'male',
    heroName: 'Torin',
    level: 1,
    hp: 52,
    maxHp: 52,
    armor: 2,
    attack: 11,
    luck: 15,
    gold: 15,
    equipment: {},
    ...overrides,
  };
}

test('ataque rápido usa Suerte para crítico determinista sin energía ni escudo', () => {
  const hero = makeHero({ luck: 100, armor: 0 });
  const combat = createCombat(hero, 'bandit', createCorruptionState());
  // rng = 0.0 -> hit (100% prec) + crit (11 * 1.6 = 18 - 1 arm = 17 -> HP 29 -> 12)
  performPlayerAction(combat, hero, 'quick', () => 0.0);

  assert.equal(combat.lastResult.playerDidCrit, true);
  assert.equal(combat.lastResult.playerMissed, false);
  assert.equal(combat.enemy.hp, 12);
  assert.equal(hero.hp, 45);
  assert.equal(hero.gold, 12);
});

test('alta corrupción reduce precisión (puede fallar) pero sube daño y recompensa', () => {
  const hero = makeHero({ luck: 0, armor: 2 });
  const corrupted = advanceCorruption(createCorruptionState(), 30).state; // 75% -> ABISMO (70% prec, +25% daño)
  const combat = createCombat(hero, 'bandit', corrupted);

  assert.equal(combat.accuracy, 70);
  assert.ok(combat.enemy.hp > 29);
  assert.ok(combat.enemy.attack > 7);

  // Forzar fallo con rng = 0.95 (>= 0.60 para golpe fuerte con 70-10 = 60% prec)
  performPlayerAction(combat, hero, 'strong', () => 0.95);
  assert.equal(combat.lastResult.playerMissed, true);
  assert.equal(combat.lastResult.playerDealt, 0);
});

test('pasiva de Serpiente ignora Armadura cada 2 ataques', () => {
  const hero = makeHero({ attack: 5, armor: 4, luck: 0 });
  const combat = createCombat(hero, 'snake', createCorruptionState());

  performPlayerAction(combat, hero, 'quick', () => 0.5);
  assert.equal(hero.hp, 50);

  performPlayerAction(combat, hero, 'quick', () => 0.5);
  assert.equal(hero.hp, 44);
});

test('Suerte y corrupción incrementan probabilidad de botín', () => {
  const lucidLow = computeLootDropChance(0, 'lucid', false);
  const lucidHigh = computeLootDropChance(50, 'lucid', false);
  const abyssLow = computeLootDropChance(0, 'abyss', false);
  assert.ok(lucidHigh > lucidLow);
  assert.ok(abyssLow > lucidLow);
  assert.equal(computeLootDropChance(0, 'lucid', true), 1);
});

test('Frasco de incienso purifica la niebla en combate y victoria suma bonus de corrupción', () => {
  const hero = makeHero({ hp: 30, maxHp: 52, luck: 0 });
  const corrupted = advanceCorruption(createCorruptionState(), 20).state; // 50% (corrupted, +1 conoc.)
  const combat = createCombat(hero, 'snake', corrupted);

  const pot = useCombatPotion(combat, hero, 'incense_flask', corrupted);
  assert.equal(pot.used, true);
  assert.equal(pot.corruption.stepsLeft, 28); // 20 + 8

  let guard = 0;
  while (combat.status === 'active' && guard < 10) {
    performPlayerAction(combat, hero, 'quick', () => 0.4);
    guard += 1;
  }
  assert.equal(combat.status, 'victory');
  assert.equal(combat.rewards.knowledge, 2); // 1 base + 1 por tier corrupted al iniciar combate
});

test('eventos visuales flotantes (FALLO, CRÍTICO, daño, oro, purificación) y badges de estado', () => {
  const hero = makeHero({ luck: 100, armor: 0 });
  const combat = createCombat(hero, 'bandit', createCorruptionState());
  assert.equal(combat.eventSeq, 0);

  // Crítico contra bandido + contraataque con robo de oro
  performPlayerAction(combat, hero, 'quick', () => 0.0);
  assert.equal(combat.eventSeq, 1);
  assert.equal(combat.lastEnemyAnim, 'crit');
  assert.ok(combat.lastPopups.some((p) => p.target === 'enemy' && p.kind === 'crit' && p.text.includes('¡CRÍTICO!')));
  assert.ok(combat.lastPopups.some((p) => p.target === 'player' && p.kind === 'damage'));
  assert.ok(combat.lastPopups.some((p) => p.target === 'player' && p.kind === 'gold' && p.text === '-3 ORO'));

  // Fallo en alta corrupción
  const abyss = advanceCorruption(createCorruptionState(), 30).state;
  const missCombat = createCombat(hero, 'snake', abyss);
  performPlayerAction(missCombat, hero, 'strong', () => 0.99);
  assert.equal(missCombat.lastEnemyAnim, 'miss');
  assert.ok(missCombat.lastPopups.some((p) => p.target === 'enemy' && p.kind === 'miss' && p.text === 'FALLO'));

  // Badges: Serpiente tras 1 ataque anuncia PRÓX. PERFORA; Berserker con Provocar muestra FURIA
  const snakeBadges = getCombatStatusBadges(missCombat);
  assert.ok(snakeBadges.enemy.some((b) => b.label === 'PRÓX. PERFORA'));

  performPlayerAction(missCombat, hero, 'skill', () => 0.1);
  const furyBadges = getCombatStatusBadges(missCombat);
  assert.ok(furyBadges.player.some((b) => b.label.startsWith('FURIA')));

  // Poción incrementa eventSeq y genera popup de curación en combate activo contra Jefe
  const bossCombat = createCombat(makeHero({ luck: 0 }), 'ruins_guardian', abyss);
  const potRes = useCombatPotion(bossCombat, hero, 'crimson_elixir', abyss);
  assert.equal(potRes.used, true);
  assert.ok(potRes.popups.some((p) => p.target === 'player' && p.kind === 'heal'));
});

test('rasgos de armas funcionan en combate (perforar, precisión, robo de vida y maldición)', () => {
  // 1) Maza de hierro: ignora 1 de armadura enemiga (Bandido tiene 1 ARM -> daño completo 11)
  const maceHero = makeHero({ attack: 11, luck: 0, equipment: { weapon: 'iron_mace' } });
  const c1 = createCombat(maceHero, 'bandit', createCorruptionState());
  performPlayerAction(c1, maceHero, 'quick', () => 0.5);
  assert.equal(c1.enemy.hp, 18); // 29 - 11 = 18

  // 2) Alabarda de ruina: ignora 100% de armadura (Guardián tiene 2 ARM -> daño completo 12)
  const halberdHero = makeHero({ attack: 12, luck: 0, equipment: { weapon: 'ruin_halberd' } });
  const c2 = createCombat(halberdHero, 'ruins_guardian', createCorruptionState());
  performPlayerAction(c2, halberdHero, 'quick', () => 0.5);
  assert.equal(c2.enemy.hp, 48); // 60 - 12 = 48

  // 3) Lanza del vigía: +5% precisión y badge en combate
  const spearHero = makeHero({ attack: 10, luck: 0, equipment: { weapon: 'watch_spear' } });
  const abyss = advanceCorruption(createCorruptionState(), 30).state; // base 70% prec
  const c3 = createCombat(spearHero, 'snake', abyss);
  assert.equal(c3.weaponAccuracyBonus, 5);
  const spearBadges = getCombatStatusBadges(c3);
  assert.ok(spearBadges.player.some((b) => b.label === '+5% PREC.'));

  // 4) Guadaña de niebla: drena +2 HP al golpear (mata serpiente de 1 golpe y cura de 40 -> 42)
  const scytheHero = makeHero({ hp: 40, maxHp: 52, attack: 25, luck: 0, equipment: { weapon: 'mist_scythe' } });
  const c4 = createCombat(scytheHero, 'snake', createCorruptionState());
  performPlayerAction(c4, scytheHero, 'quick', () => 0.5);
  assert.equal(c4.status, 'victory');
  assert.equal(scytheHero.hp, 42);

  // 5) Filo del Abismo: cuesta -2 HP al atacar pero nunca baja de 1 HP por sí solo
  const abyssHero = makeHero({ hp: 2, maxHp: 52, attack: 30, luck: 0, equipment: { weapon: 'abyss_blade' } });
  const c5 = createCombat(abyssHero, 'snake', createCorruptionState());
  performPlayerAction(c5, abyssHero, 'quick', () => 0.5);
  assert.equal(c5.status, 'victory');
  assert.equal(abyssHero.hp, 1);
});

test('pasivas de armaduras, amuletos y anillos en combate', () => {
  // 1) Placa del Vigía (Espinas 2 daño) + Relicario de ceniza (-40% primer golpe)
  const tank = makeHero({
    hp: 50,
    maxHp: 50,
    attack: 5,
    armor: 0,
    luck: 0,
    equipment: { armor: 'warden_plate', amulet: 'ash_reliquary' },
  });
  const c1 = createCombat(tank, 'ruins_guardian', createCorruptionState());
  const badges = getCombatStatusBadges(c1);
  assert.ok(badges.player.some((b) => b.label === 'ESPINAS 2'));
  assert.ok(badges.player.some((b) => b.label === '1.ER GOLPE -40%'));

  // Guardián pega 11 -> reducido 40% = 7 -> Espinas devuelven 2 (60 - (5-2=3) - 2 = 55 HP)
  performPlayerAction(c1, tank, 'quick', () => 0.5);
  assert.equal(tank.hp, 43); // 50 - 7 = 43
  assert.equal(c1.enemy.hp, 55);

  // 2) Anillo vampírico (+4 HP al conectar crítico) + Sortija del saqueador (+35% Oro)
  const critHero = makeHero({
    hp: 30,
    maxHp: 52,
    attack: 30,
    luck: 100,
    equipment: { ring: 'vampiric_ring' },
  });
  const c2 = createCombat(critHero, 'snake', createCorruptionState());
  performPlayerAction(c2, critHero, 'quick', () => 0.0); // hit + crit -> mata Serpiente y cura +4 HP
  assert.equal(c2.status, 'victory');
  assert.equal(critHero.hp, 34);

  const looter = makeHero({
    hp: 40,
    maxHp: 52,
    attack: 30,
    luck: 0,
    equipment: { ring: 'looter_ring' },
  });
  const cGold = createCombat(looter, 'bandit', createCorruptionState()); // oro base [6..10] -> rng 0.0 = 6 * 1.35 = 8
  performPlayerAction(cGold, looter, 'quick', () => 0.0);
  assert.equal(cGold.status, 'victory');
  assert.equal(cGold.rewards.gold, 8);

  // 3) Collar de incienso (purifyOnWin = 2) y Corazón maldito (-3 HP al ganar, mín. 1 HP)
  const collarHero = makeHero({ attack: 30, luck: 0, equipment: { amulet: 'incense_collar' } });
  const cCollar = createCombat(collarHero, 'snake', createCorruptionState());
  performPlayerAction(cCollar, collarHero, 'quick', () => 0.5);
  assert.equal(cCollar.rewards.purifyOnWin, 2);

  const cursedHero = makeHero({ hp: 2, maxHp: 52, attack: 30, luck: 0, equipment: { amulet: 'cursed_heart' } });
  const cCursed = createCombat(cursedHero, 'snake', createCorruptionState());
  performPlayerAction(cCursed, cursedHero, 'quick', () => 0.5);
  assert.equal(cCursed.status, 'victory');
  assert.equal(cCursed.rewards.amuletPenalty, 1);
  assert.equal(cursedHero.hp, 1);
});

test('nuevos enemigos y jefes de Áreas 2 y 3 (Cultista, Caballero Hueco y Señor de la Niebla)', () => {
  // 1) Cultista de la Niebla drena 1 paso cada 2 golpes que hieren al jugador
  const h1 = makeHero({ hp: 50, attack: 5, armor: 0, luck: 0 });
  const cCult = createCombat(h1, 'mist_cultist', createCorruptionState());
  performPlayerAction(cCult, h1, 'quick', () => 0.5);
  assert.equal(cCult.lastResult.corruptionDrain, 0);
  const badges = getCombatStatusBadges(cCult);
  assert.ok(badges.enemy.some((b) => b.label === 'PRÓX. -1 PASO'));

  performPlayerAction(cCult, h1, 'quick', () => 0.5);
  assert.equal(cCult.lastResult.corruptionDrain, 1);

  // 2) Caballero Hueco suelta Llave Abisal al vencerlo
  const killer = makeHero({ hp: 100, maxHp: 100, attack: 120, luck: 0 });
  const cKnight = createCombat(killer, 'hollow_knight', createCorruptionState());
  performPlayerAction(cKnight, killer, 'quick', () => 0.5);
  assert.equal(cKnight.status, 'victory');
  assert.equal(cKnight.rewards.dropsKey, 'abyss_key');

  // 3) Señor de la Niebla es jefe final y se cura +4 HP por turno cuando sobrevive
  const challenger = makeHero({ hp: 80, maxHp: 80, attack: 20, armor: 2, luck: 0 });
  const cLord = createCombat(challenger, 'mist_lord', createCorruptionState());
  const lordBadges = getCombatStatusBadges(cLord);
  assert.ok(lordBadges.enemy.some((b) => b.label === 'DRENA +4 HP'));
  performPlayerAction(cLord, challenger, 'quick', () => 0.5); // 115 - (20-3=17) = 98 + 4 = 102
  assert.equal(cLord.enemy.hp, 102);

  const finisher = makeHero({ hp: 100, maxHp: 100, attack: 200, luck: 0 });
  const cFinal = createCombat(finisher, 'mist_lord', createCorruptionState());
  performPlayerAction(cFinal, finisher, 'quick', () => 0.5);
  assert.equal(cFinal.status, 'victory');
  assert.equal(cFinal.rewards.isFinalBoss, true);
});
