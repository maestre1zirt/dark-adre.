import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMetaState,
  createRunState,
  getRunSummary,
  restoreRunState,
  serializeRunState,
} from '../src/engine/state.js';
import { TITLE_MENU_ITEMS, moveMenuSelection } from '../src/ui/titleView.js';

test('serializeRunState y restoreRunState preservan expedición válida con género y rechazan datos incompatibles', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'rogue', 555, { gender: 'male', heroName: 'Kael' });
  const serialized = serializeRunState(run);
  assert.ok(serialized);

  const restored = restoreRunState(serialized);
  assert.ok(restored);
  assert.equal(restored.classId, 'rogue');
  assert.equal(restored.gender, 'male');
  assert.equal(restored.heroName, 'Kael');
  assert.equal(restored.world.playerPos.x, 2);
  assert.equal(restored.world.playerPos.y, 13);

  run.mode = 'defeat';
  assert.equal(serializeRunState(run), null);

  assert.equal(restoreRunState(null), null);
  assert.equal(restoreRunState({ classId: 'guardian', mode: 'explore' }), null);
  assert.equal(restoreRunState({ ...serialized, player: { ...serialized.player, hp: 0 } }), null);
});

test('getRunSummary devuelve resumen legible con nombre y título de clase', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'rogue', 77, { gender: 'female', heroName: 'Vespera' });
  const summary = getRunSummary(run);

  assert.equal(summary.heroName, 'Vespera');
  assert.equal(summary.classTitle, 'Pícara');
  assert.equal(summary.day, 1);
  assert.equal(summary.maxDays, 10);
  assert.equal(summary.hourFormatted, '08:00');
  assert.equal(summary.hp, summary.maxHp);
});

test('moveMenuSelection navega cíclicamente y salta opciones deshabilitadas', () => {
  const next = moveMenuSelection(TITLE_MENU_ITEMS, 3, 1, ['continue']);
  assert.equal(next, 1);

  const prev = moveMenuSelection(TITLE_MENU_ITEMS, 1, -1, ['continue']);
  assert.equal(prev, 3);

  const normal = moveMenuSelection(TITLE_MENU_ITEMS, 0, 1, []);
  assert.equal(normal, 1);
});
