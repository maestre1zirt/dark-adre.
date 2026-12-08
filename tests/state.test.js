import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_ORDER, getClassVariant, getHeroPortrait } from '../src/data/classes.js';
import { getInnkeeperIntroLines } from '../src/data/tavernLore.js';
import {
  addItem,
  computePlayerStats,
  createMetaState,
  createRunState,
  equipFromBackpack,
  upgradeClass,
  usePotionOutsideCombat,
} from '../src/engine/state.js';

test('solo existen 2 clases (berserker y rogue) con variantes Hombre/Mujer', () => {
  assert.deepEqual(CLASS_ORDER, ['berserker', 'rogue']);
  assert.equal(getClassVariant('rogue', 'female').classTitle, 'Pícara');
  assert.equal(getClassVariant('rogue', 'male').classTitle, 'Pícaro');
  assert.equal(getHeroPortrait('berserker', 'male'), 'assets/portrait-berserker-m.jpg');
  assert.equal(getHeroPortrait('rogue', 'male'), 'assets/portrait-rogue-m.jpg');
});

test('mejora de clase en taberna consume Conocimiento y sube las 4 estadísticas sin escudo', () => {
  const meta = createMetaState();
  assert.equal(meta.knowledge, 2);

  const up = upgradeClass(meta, 'berserker');
  assert.equal(up.upgraded, true);
  assert.equal(up.newLevel, 2);
  assert.equal(meta.knowledge, 0);

  const stats = computePlayerStats('berserker', 2, {}, false);
  assert.deepEqual(stats, {
    maxHp: 56, // 52 + 4
    armor: 2,
    attack: 12, // 11 + 1
    luck: 16, // 15 + 1
  });
});

test('createRunState guarda sexo/nombre y equipar/poción funcionan sin escudo', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'rogue', 42, { gender: 'male', heroName: 'Aldric' });
  assert.equal(run.gender, 'male');
  assert.equal(run.heroName, 'Aldric');
  assert.equal('shield' in run.player, false);

  const initialAtk = run.player.attack; // 11 + 2 = 13
  const added = addItem(run.player, 'ash_axe'); // +4 ATQ
  assert.equal(added.added, true);

  const equipped = equipFromBackpack(run.player, added.slot, false);
  assert.equal(equipped.equipped, true);
  assert.equal(run.player.attack, initialAtk + 2); // 11 + 4 = 15

  run.player.hp = 20;
  const drank = usePotionOutsideCombat(run, 0);
  assert.equal(drank.used, true);
  assert.equal(run.player.hp, 32);
});

test('diálogo introductorio del Tabernero tiene 4 pasos oscuros personalizados', () => {
  const lines = getInnkeeperIntroLines({
    heroName: 'Aldric',
    classTitle: 'Pícaro',
    gender: 'male',
  });
  assert.equal(lines.length, 4);
  assert.ok(lines[0].includes('Aldric'));
  assert.ok(lines[0].includes('Dark Adre'));
  assert.ok(lines[2].includes('oscuro, crudo'));
});
