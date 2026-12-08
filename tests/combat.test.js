import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLootDropChance,
  createCombat,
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
