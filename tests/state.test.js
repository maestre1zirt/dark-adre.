import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_ORDER, getClassVariant, getHeroPortrait } from '../src/data/classes.js';
import { WORLD_EVENTS, resolveEventChoice } from '../src/data/events.js';
import {
  addItem,
  computePlayerStats,
  createMetaState,
  createRunState,
  equipFromBackpack,
  upgradeClass,
  usePotionOutsideCombat,
} from '../src/engine/state.js';
import { advanceCorruption } from '../src/engine/corruption.js';

test('solo existen 2 clases (berserker y rogue) con variantes Hombre/Mujer', () => {
  assert.deepEqual(CLASS_ORDER, ['berserker', 'rogue']);
  assert.equal(getClassVariant('rogue', 'female').classTitle, 'Pícara');
  assert.equal(getClassVariant('rogue', 'male').classTitle, 'Pícaro');
  assert.equal(getHeroPortrait('berserker', 'male'), 'assets/portrait-berserker-m.jpg');
  assert.equal(getHeroPortrait('rogue', 'male'), 'assets/portrait-rogue-m.jpg');
});

test('mejora de clase y uso de Frasco de incienso fuera de combate', () => {
  const fresh = createMetaState();
  assert.equal(fresh.knowledge, 0);

  const meta = createMetaState({ knowledge: 2 });
  const up = upgradeClass(meta, 'berserker');
  assert.equal(up.upgraded, true);
  assert.deepEqual(computePlayerStats('berserker', 2, {}), {
    maxHp: 56,
    armor: 2,
    attack: 12,
    luck: 16,
  });

  const run = createRunState(meta, 'rogue', 42, { gender: 'male', heroName: 'Aldric' });
  assert.equal('energy' in run.player, false);
  run.corruption = advanceCorruption(run.corruption, 15).state; // 25/40 quedan

  // P2 es incense_flask (+8 pasos)
  const used = usePotionOutsideCombat(run, 1);
  assert.equal(used.used, true);
  assert.equal(run.corruption.stepsLeft, 33);

  const added = addItem(run.player, 'ash_axe');
  assert.equal(added.added, true);
  const equipped = equipFromBackpack(run.player, added.slot);
  assert.equal(equipped.equipped, true);
});

test('eventos aleatorios del valle aplican sus consecuencias correctamente', () => {
  assert.ok(WORLD_EVENTS.blood_altar);
  const meta = createMetaState();
  const run = createRunState(meta, 'berserker', 77);
  const msg = resolveEventChoice('blood_altar', 0, run, meta);
  assert.ok(msg.includes('+12 Oro'));
  assert.equal(meta.knowledge, 1);
  assert.equal(run.player.hp, 46);
});
