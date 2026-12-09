import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findSpatialNavTargetIndex,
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


test('findSpatialNavTargetIndex navega 2D por filas y columnas hasta acciones', () => {
  // Cuadrícula 4x2 (slots 0..7) + botón de acción abajo (idx 8)
  const rects = [
    { left: 100, top: 100, width: 46, height: 46 }, // 0: slot 1
    { left: 152, top: 100, width: 46, height: 46 }, // 1: slot 2
    { left: 204, top: 100, width: 46, height: 46 }, // 2: slot 3
    { left: 256, top: 100, width: 46, height: 46 }, // 3: slot 4
    { left: 100, top: 152, width: 46, height: 46 }, // 4: slot 5
    { left: 152, top: 152, width: 46, height: 46 }, // 5: slot 6
    { left: 204, top: 152, width: 46, height: 46 }, // 6: slot 7
    { left: 256, top: 152, width: 46, height: 46 }, // 7: slot 8
    { left: 100, top: 240, width: 110, height: 30 }, // 8: EQUIPAR abajo
  ];

  // Desde slot 2 (idx 1) bajar va directo a slot 6 (idx 5) y luego a EQUIPAR (idx 8)
  assert.equal(findSpatialNavTargetIndex(rects, 1, 'down'), 5);
  assert.equal(findSpatialNavTargetIndex(rects, 5, 'down'), 8);
  assert.equal(findSpatialNavTargetIndex(rects, 8, 'up'), 5);
  assert.equal(findSpatialNavTargetIndex(rects, 5, 'right'), 6);
  assert.equal(findSpatialNavTargetIndex(rects, 5, 'left'), 4);

  // Al borde derecho de la fila envuelve al inicio de esa misma fila
  assert.equal(findSpatialNavTargetIndex(rects, 3, 'right'), 0);
});
