import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItem,
  computePlayerStats,
  createMetaState,
  createRunState,
  equipFromBackpack,
  upgradeClass,
  usePotionOutsideCombat,
} from '../src/engine/state.js';

test('mejora de clase en taberna consume Conocimiento y sube estadísticas', () => {
  const meta = createMetaState();
  assert.equal(meta.knowledge, 2);

  const up = upgradeClass(meta, 'berserker');
  assert.equal(up.upgraded, true);
  assert.equal(up.newLevel, 2);
  assert.equal(meta.knowledge, 0);

  const fail = upgradeClass(meta, 'berserker');
  assert.equal(fail.upgraded, false);
  assert.equal(fail.reason, 'insufficient_knowledge');

  const stats = computePlayerStats('berserker', 2, {}, false);
  assert.equal(stats.maxHp, 52); // 48 + 4
  assert.equal(stats.attack, 11); // 10 + 1
});

test('equipar desde mochila y usar poción fuera de combate', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'rogue', 42);
  const initialAtk = run.player.attack; // 11 base + 2 rusty_sword = 13

  const added = addItem(run.player, 'ash_axe'); // +4 ATQ
  assert.equal(added.added, true);
  assert.equal(added.container, 'backpack');

  const equipped = equipFromBackpack(run.player, added.slot, false);
  assert.equal(equipped.equipped, true);
  assert.equal(run.player.attack, initialAtk + 2); // 11 + 4 = 15
  assert.equal(run.player.backpack[added.slot], 'rusty_sword');

  run.player.hp = 20;
  const drank = usePotionOutsideCombat(run, 0); // regen_potion
  assert.equal(drank.used, true);
  assert.equal(run.player.hp, 32);
  assert.equal(run.player.potions[0], null);
});
