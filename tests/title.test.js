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

test('serializeRunState y restoreRunState preservan expedición válida y rechazan datos corruptos', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'rogue', 555);
  const serialized = serializeRunState(run);
  assert.ok(serialized);

  const restored = restoreRunState(serialized);
  assert.ok(restored);
  assert.equal(restored.classId, 'rogue');
  assert.equal(restored.world.playerPos.x, 2);
  assert.equal(restored.world.playerPos.y, 13);

  // Partida terminada no debe serializarse para Continuar
  run.mode = 'defeat';
  assert.equal(serializeRunState(run), null);

  // Datos malformados devuelven null de forma segura
  assert.equal(restoreRunState(null), null);
  assert.equal(restoreRunState({ classId: 'unknown', mode: 'explore' }), null);
  assert.equal(restoreRunState({ ...serialized, player: { ...serialized.player, hp: 0 } }), null);
});

test('getRunSummary devuelve resumen legible para el botón Continuar', () => {
  const meta = createMetaState();
  const run = createRunState(meta, 'guardian', 77);
  const summary = getRunSummary(run);

  assert.equal(summary.className, 'Guardiana');
  assert.equal(summary.day, 1);
  assert.equal(summary.maxDays, 10);
  assert.equal(summary.hourFormatted, '08:00');
  assert.equal(summary.hp, summary.maxHp);
});

test('moveMenuSelection navega cíclicamente y salta opciones deshabilitadas', () => {
  // Con 'continue' deshabilitado, bajar desde la última opción salta a 'new_game' (índice 1)
  const next = moveMenuSelection(TITLE_MENU_ITEMS, 3, 1, ['continue']);
  assert.equal(next, 1);

  // Subir desde 'new_game' (1) salta 'continue' (0) hacia 'help' (3)
  const prev = moveMenuSelection(TITLE_MENU_ITEMS, 1, -1, ['continue']);
  assert.equal(prev, 3);

  // Con todo habilitado, avanza normalmente
  const normal = moveMenuSelection(TITLE_MENU_ITEMS, 0, 1, []);
  assert.equal(normal, 1);
});
