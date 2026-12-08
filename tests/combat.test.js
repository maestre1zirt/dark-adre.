import test from 'node:test';
import assert from 'node:assert/strict';
import { createCombat, performPlayerAction, useCombatPotion } from '../src/engine/combat.js';

function makeHero(overrides = {}) {
  return {
    classId: 'berserker',
    level: 1,
    hp: 48,
    maxHp: 48,
    shield: 4,
    maxShield: 4,
    attack: 10,
    armor: 2,
    crit: 15,
    gold: 15,
    energy: 100,
    maxEnergy: 100,
    equipment: {},
    ...overrides,
  };
}

test('ataque rápido, crítico determinista y escudo absorbiendo antes que HP', () => {
  const hero = makeHero({ crit: 100, shield: 4, armor: 0 });
  const combat = createCombat(hero, 'bandit', false);
  // rng = 0.0 -> crit garantizado (10 * 1.6 = 16; bandit armor 1 -> 15 daño: 3 al escudo, 12 al HP)
  performPlayerAction(combat, hero, 'quick', () => 0.0);

  assert.equal(combat.lastResult.playerDidCrit, true);
  assert.equal(combat.enemy.shield, 0);
  assert.equal(combat.enemy.hp, 16); // 28 - 12
  // Bandit ataca por 7, hero armor 0 -> 4 al escudo, 3 a la vida
  assert.equal(hero.shield, 0);
  assert.equal(hero.hp, 45);
});

test('pasiva de Serpiente ignora armadura cada 2 ataques', () => {
  const hero = makeHero({ shield: 0, maxShield: 0, armor: 4, crit: 0 });
  const combat = createCombat(hero, 'snake', false);

  // Ataque 1: 6 - 4 armor = 2 daño
  performPlayerAction(combat, hero, 'quick', () => 0.99);
  assert.equal(hero.hp, 46);

  // Ataque 2: ignora armadura -> 6 daño
  performPlayerAction(combat, hero, 'quick', () => 0.99);
  assert.equal(hero.hp, 40);
});

test('escalado nocturno en enemigos y habilidad de Guardiana Égida', () => {
  const guardian = makeHero({ classId: 'guardian', hp: 44, maxHp: 44, shield: 2, maxShield: 7, attack: 8, armor: 2 });
  const combat = createCombat(guardian, 'ash_wolf', true); // noche: round(8*1.3)=10 + 2 ferocidad = 12
  assert.equal(combat.enemy.attack, 12);

  performPlayerAction(combat, guardian, 'skill', () => 0.99);
  // Égida pone escudo en 7+4=11; enemigo pega 12-2=10 al escudo -> queda 1 de escudo, HP intacto, refleja 50% (5)
  assert.equal(guardian.hp, 44);
  assert.equal(guardian.shield, 1);
  assert.equal(combat.enemy.hp, 19); // 24 - 5
});

test('poción de regeneración cura en los siguientes turnos y victoria otorga recompensa', () => {
  const hero = makeHero({ hp: 30, maxHp: 48, crit: 0 });
  const combat = createCombat(hero, 'snake', false);

  useCombatPotion(combat, hero, 'regen_potion');
  assert.equal(combat.playerBuffs.regenTurns, 3);

  performPlayerAction(combat, hero, 'quick', () => 0.99);
  assert.equal(combat.playerBuffs.regenTurns, 2);
  assert.ok(hero.hp > 30);

  // Rematar serpiente
  performPlayerAction(combat, hero, 'strong', () => 0.99);
  assert.equal(combat.status, 'victory');
  assert.ok(combat.rewards.gold >= 4);
  assert.equal(combat.rewards.knowledge, 1);
});
