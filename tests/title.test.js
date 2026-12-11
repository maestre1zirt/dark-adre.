import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TITLE_MENU_ITEMS, moveMenuSelection, renderTitleScreen } from '../src/ui/titleView.js';
import { APP_VERSION, APP_VERSION_TAG, APP_EDITION_LABEL } from '../src/data/version.js';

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

test('versión centralizada sincronizada con package.json y portada', () => {
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(APP_VERSION, pkg.version);
  assert.equal(APP_VERSION_TAG, `v${APP_VERSION}`);
  assert.equal(APP_EDITION_LABEL, `EDICIÓN PC-98 · v${APP_VERSION}`);

  const fakeContainer = {
    style: {},
    innerHTML: '',
    querySelectorAll: () => [],
  };
  renderTitleScreen(
    fakeContainer,
    { savedCount: 0, selectedIndex: 1, audioState: { muted: false } },
    { onSelect: () => {}, onActivate: () => {} }
  );
  assert.ok(fakeContainer.innerHTML.includes(APP_EDITION_LABEL));
});
