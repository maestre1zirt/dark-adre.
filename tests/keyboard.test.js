import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getInitialModalFocusIndex,
  getModalNavDelta,
  getNextModalFocusIndex,
  isModalConfirmKey,
} from '../src/ui/modalKeyboard.js';

test('getModalNavDelta reconoce WASD y flechas direccionales', () => {
  assert.equal(getModalNavDelta('w'), -1);
  assert.equal(getModalNavDelta('ArrowUp'), -1);
  assert.equal(getModalNavDelta('a'), -1);
  assert.equal(getModalNavDelta('ArrowLeft'), -1);

  assert.equal(getModalNavDelta('s'), 1);
  assert.equal(getModalNavDelta('ArrowDown'), 1);
  assert.equal(getModalNavDelta('d'), 1);
  assert.equal(getModalNavDelta('ArrowRight'), 1);

  assert.equal(getModalNavDelta('Enter'), 0);
  assert.equal(getModalNavDelta('x'), 0);
});

test('isModalConfirmKey reconoce Enter y Espacio', () => {
  assert.equal(isModalConfirmKey('Enter'), true);
  assert.equal(isModalConfirmKey(' '), true);
  assert.equal(isModalConfirmKey('Escape'), false);
  assert.equal(isModalConfirmKey('w'), false);
});

test('getNextModalFocusIndex navega cíclicamente en listas y maneja vacíos', () => {
  assert.equal(getNextModalFocusIndex(0, -1, 1), -1);
  assert.equal(getNextModalFocusIndex(3, -1, 1), 0);
  assert.equal(getNextModalFocusIndex(3, -1, -1), 2);
  assert.equal(getNextModalFocusIndex(3, 0, -1), 2);
  assert.equal(getNextModalFocusIndex(3, 2, 1), 0);
  assert.equal(getNextModalFocusIndex(3, 1, 1), 2);
});

test('getInitialModalFocusIndex prioriza botones primary habilitados', () => {
  assert.equal(getInitialModalFocusIndex([]), -1);
  assert.equal(
    getInitialModalFocusIndex([
      { isPrimary: false, disabled: false },
      { isPrimary: true, disabled: false },
      { isPrimary: false, disabled: false },
    ]),
    1
  );
  assert.equal(
    getInitialModalFocusIndex([
      { isPrimary: true, disabled: true },
      { isPrimary: false, disabled: false },
    ]),
    1
  );
  assert.equal(
    getInitialModalFocusIndex([
      { isPrimary: true, disabled: true },
      { isPrimary: false, disabled: true },
    ]),
    -1
  );
});
