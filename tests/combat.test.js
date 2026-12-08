import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLootDropChance,
  createCombat,
  performPlayerAction,
  useCombatPotion,
} from '../src/engine/combat.js';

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
    energy: 100,
    maxEnergy: 100,
    equipment: {},
    ...overrides,
  };
}

test('ataque rápido usa Suerte para crítico determinista sin escudo', () => {
  const hero = makeHero({ luck: 100, armor: 0 });
  const combat = createCombat(hero, 'bandit', false);
  // 11 * 1.6 = 18 - 1 armadura bandido = 17 daño (bandit HP: 29 -> 12)
  performPlayerAction(combat, hero, 'quick', () => 0.0);

  assert.equal(combat.lastResult.playerDidCrit, true);
  assert.equal(combat.enemy.hp, 12);
  // Bandit ataca por 7, armor 0 -> HP 52 -> 45, y roba 3 de oro
  assert.equal(hero.hp, 45);
  assert.equal(hero.gold, 12);
});

test('pasiva de Serpiente ignora Armadura cada 2 ataques', () => {
  const hero = makeHero({ attack: 5, armor: 4, luck: 0 });
  const combat = createCombat(hero, 'snake', false);

  // Ataque 1: 6 - 4 armor = 2 daño (52 -> 50)
  performPlayerAction(combat, hero, 'quick', () => 0.99);
  assert.equal(hero.hp, 50);

  // Ataque 2: ignora armadura -> 6 daño (50 -> 44)
  performPlayerAction(combat, hero, 'quick', () => 0.99);
  assert.equal(hero.hp, 44);
});

test('escalado nocturno en enemigos y habilidad Golpe Sombrío de Pícaro/a', () => {
  const rogue = makeHero({ classId: 'rogue', hp: 40, maxHp: 40, attack: 11, armor: 1, luck: 30 });
  const combat = createCombat(rogue, 'ash_wolf', true); // noche: round(8*1.3)=10 + 2 ferocidad = 12
  assert.equal(combat.enemy.attack, 12);

  performPlayerAction(combat, rogue, 'skill', () => 0.99);
  // Golpe Sombrío reduce próximo ataque enemigo en 60%: round(12*0.4)=5 - 1 armor = 4 daño (40 -> 36)
  assert.equal(rogue.hp, 36);
});

test('Suerte incrementa la probabilidad de botín al ganar', () => {
  const lowLuck = computeLootDropChance(0, false, false);
  const highLuck = computeLootDropChance(50, false, false);
  assert.ok(highLuck > lowLuck);
  assert.equal(computeLootDropChance(0, false, true), 1);
});

test('poción de regeneración cura en los siguientes turnos y victoria otorga recompensa', () => {
  const hero = makeHero({ hp: 30, maxHp: 52, armor: 4, luck: 0 });
  const combat = createCombat(hero, 'snake', false);

  useCombatPotion(combat, hero, 'regen_potion');
  assert.equal(combat.playerBuffs.regenTurns, 3);

  // Serpiente pega 6 - 4 = 2 y poción cura +4 -> 30 - 2 + 4 = 32
  performPlayerAction(combat, hero, 'quick', () => 0.99);
  assert.equal(combat.playerBuffs.regenTurns, 2);
  assert.equal(hero.hp, 32);

  performPlayerAction(combat, hero, 'strong', () => 0.99);
  assert.equal(combat.status, 'victory');
  assert.ok(combat.rewards.gold >= 4);
  assert.equal(combat.rewards.knowledge, 1);
});
