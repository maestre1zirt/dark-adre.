import test from 'node:test';
import assert from 'node:assert/strict';
import { TITLE_MENU_ITEMS, moveMenuSelection } from '../src/ui/titleView.js';

test('TITLE_MENU_ITEMS inicia con load_game (Cargar partida) y new_game', () => {
  assert.deepEqual(TITLE_MENU_ITEMS, ['load_game', 'new_game', 'options', 'help']);
});

test('moveMenuSelection navega cíclicamente y salta Cargar Partida si no hay ranuras', () => {
  const next = moveMenuSelection(TITLE_MENU_ITEMS, 3, 1, ['load_game']);
  assert.equal(next, 1);

  const prev = moveMenuSelection(TITLE_MENU_ITEMS, 1, -1, ['load_game']);
  assert.equal(prev, 3);

  const normal = moveMenuSelection(TITLE_MENU_ITEMS, 0, 1, []);
  assert.equal(normal, 1);
});
