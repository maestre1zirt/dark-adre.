import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findSpatialNavTargetIndex,
  getInitialModalFocusIndex,
  getModalNavDelta,
  getNextModalFocusIndex,
  isModalConfirmKey,
  resolveCardDuelFocusIndex,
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

test('findSpatialNavTargetIndex ignora botones laterales escalonados al moverse arriba/abajo', () => {
  // Simula fila con desfase vertical (8px entre derecha e izquierda) y una tarjeta muy arriba en la columna derecha
  const rects = [
    { left: 100, top: 80, width: 140, height: 60 }, // 0: arriba-izq
    { left: 260, top: 80, width: 140, height: 60 }, // 1: arriba-der (alineado verticalmente con 3)
    { left: 100, top: 200, width: 140, height: 34 }, // 2: abajo-izq (ligeramente más arriba que 3)
    { left: 260, top: 208, width: 140, height: 34 }, // 3: abajo-der
  ];

  // Desde abajo-der al pulsar 'up' debe subir a arriba-der (1), nunca saltar lateralmente a 2
  assert.equal(findSpatialNavTargetIndex(rects, 3, 'up'), 1);
  // Desde arriba-izq al pulsar 'down' debe bajar a abajo-izq (2)
  assert.equal(findSpatialNavTargetIndex(rects, 0, 'down'), 2);
  // Desde abajo-izq al pulsar 'right' debe cruzar a abajo-der (3) pese al desfase de 8px
  assert.equal(findSpatialNavTargetIndex(rects, 2, 'right'), 3);
  // Desde abajo-der al pulsar 'left' debe cruzar a abajo-izq (2)
  assert.equal(findSpatialNavTargetIndex(rects, 3, 'left'), 2);
});

test('findSpatialNavTargetIndex navega correctamente cuadrículas 2x2 (charselect)', () => {
  const rects = [
    { left: 80, top: 120, width: 120, height: 48 }, // 0: PÍCARO (arriba-izq)
    { left: 220, top: 120, width: 120, height: 48 }, // 1: PÍCARA (arriba-der)
    { left: 80, top: 200, width: 120, height: 34 }, // 2: MUJER (abajo-izq)
    { left: 220, top: 200, width: 120, height: 34 }, // 3: HOMBRE (abajo-der)
    { left: 80, top: 260, width: 260, height: 38 }, // 4: COMENZAR AVENTURA
  ];

  assert.equal(findSpatialNavTargetIndex(rects, 3, 'up'), 1);
  assert.equal(findSpatialNavTargetIndex(rects, 3, 'left'), 2);
  assert.equal(findSpatialNavTargetIndex(rects, 2, 'left'), 3);
  assert.equal(findSpatialNavTargetIndex(rects, 1, 'down'), 3);
  assert.equal(findSpatialNavTargetIndex(rects, 2, 'down'), 4);
  assert.equal(findSpatialNavTargetIndex(rects, 0, 'up'), 4);
});

test('findSpatialNavTargetIndex mantiene quieto izq/der en listas verticales de una sola columna', () => {
  const rects = [
    { left: 100, top: 100, width: 260, height: 36 },
    { left: 100, top: 148, width: 260, height: 36 },
    { left: 100, top: 196, width: 260, height: 36 },
  ];

  assert.equal(findSpatialNavTargetIndex(rects, 1, 'left'), 1);
  assert.equal(findSpatialNavTargetIndex(rects, 1, 'right'), 1);
  assert.equal(findSpatialNavTargetIndex(rects, 0, 'up'), 2);
  assert.equal(findSpatialNavTargetIndex(rects, 2, 'down'), 0);
});

test('findSpatialNavTargetIndex navega cuadrículas 3x2 (combate) de forma estricta', () => {
  const rects = [
    { left: 40, top: 300, width: 110, height: 42 }, // 0: R0C0
    { left: 160, top: 300, width: 110, height: 42 }, // 1: R0C1
    { left: 280, top: 300, width: 110, height: 42 }, // 2: R0C2
    { left: 40, top: 352, width: 110, height: 42 }, // 3: R1C0
    { left: 160, top: 352, width: 110, height: 42 }, // 4: R1C1
    { left: 280, top: 352, width: 110, height: 42 }, // 5: R1C2
  ];

  assert.equal(findSpatialNavTargetIndex(rects, 4, 'up'), 1);
  assert.equal(findSpatialNavTargetIndex(rects, 1, 'down'), 4);
  assert.equal(findSpatialNavTargetIndex(rects, 4, 'left'), 3);
  assert.equal(findSpatialNavTargetIndex(rects, 4, 'right'), 5);
  assert.equal(findSpatialNavTargetIndex(rects, 5, 'up'), 2);
  assert.equal(findSpatialNavTargetIndex(rects, 0, 'left'), 2);

  // Si R1C0 y R1C1 están deshabilitados en Combate, pulsar izquierda desde R1C2 no debe saltar diagonalmente arriba a R0C1
  const sparseCombat = [rects[0], rects[1], rects[2], rects[5]];
  assert.equal(findSpatialNavTargetIndex(sparseCombat, 3, 'left', { allowCrossRowHorizontal: false }), 3);
});

test('findSpatialNavTargetIndex permite cruzar libremente entre panel izquierdo y derecho en charselect', () => {
  const rects = [
    { left: 1093, top: 69.28, width: 150, height: 29.69 }, // 0: VOLVER AL MENÚ
    { left: 55, top: 146.63, width: 254.73, height: 33.69 }, // 1: BERSERKER
    { left: 317.73, top: 146.63, width: 254.75, height: 33.69 }, // 2: PÍCARA
    { left: 55, top: 302.64, width: 254.73, height: 33.69 }, // 3: MUJER
    { left: 317.73, top: 302.64, width: 254.75, height: 33.69 }, // 4: HOMBRE
    { left: 512.48, top: 458.67, width: 60, height: 31 }, // 5: AUTO
    { left: 624.48, top: 678.38, width: 600.5, height: 39 }, // 6: ENTRAR A LA TABERNA
  ];

  assert.equal(findSpatialNavTargetIndex(rects, 6, 'left'), 5);
  assert.equal(findSpatialNavTargetIndex(rects, 0, 'left'), 2);
  assert.equal(findSpatialNavTargetIndex(rects, 2, 'left'), 1);
  assert.equal(findSpatialNavTargetIndex(rects, 2, 'right'), 0);
  assert.equal(findSpatialNavTargetIndex(rects, 4, 'right'), 6);
  assert.equal(findSpatialNavTargetIndex(rects, 5, 'right'), 6);
  assert.equal(findSpatialNavTargetIndex(rects, 5, 'left'), 3);
});

test('findSpatialNavTargetIndex envuelve verticalmente listas de una columna con anchos mixtos (Opciones)', () => {
  const rects = [
    { left: 560, top: 200, width: 140, height: 32 }, // 0: ACTIVO [C] (derecha)
    { left: 560, top: 244, width: 140, height: 32 }, // 1: SILENCIADO [M] (derecha)
    { left: 460, top: 288, width: 240, height: 32 }, // 2: PISTAS PERSONALIZADAS
    { left: 360, top: 380, width: 140, height: 36 }, // 3: CERRAR (centrado)
  ];

  for (let i = 0; i < rects.length; i += 1) {
    assert.equal(findSpatialNavTargetIndex(rects, i, 'left'), i);
    assert.equal(findSpatialNavTargetIndex(rects, i, 'right'), i);
  }
  assert.equal(findSpatialNavTargetIndex(rects, 3, 'down'), 0);
  assert.equal(findSpatialNavTargetIndex(rects, 0, 'up'), 3);
  assert.equal(findSpatialNavTargetIndex(rects, 0, 'down'), 1);
  assert.equal(findSpatialNavTargetIndex(rects, 2, 'down'), 3);
});

test('resolveCardDuelFocusIndex nunca selecciona HUIR [ESC] por defecto al entrar, quedarse sin cartas o cambiar de turno', () => {
  const fullHandItems = [
    { anchor: 'id:card-forfeit-btn', isForfeit: true },
    { anchor: 'id:card-end-turn-btn', isEndTurn: true },
    { anchor: 'card:0', isCard: true, cardIndex: 0 },
    { anchor: 'card:2', isCard: true, cardIndex: 2 },
    { anchor: 'card:3', isCard: true, cardIndex: 3 },
  ];

  // 1) Al entrar a batalla (aunque hubiese foco previo en HUIR): va a la primera carta jugable
  assert.equal(
    resolveCardDuelFocusIndex(fullHandItems, {
      duelStatus: 'active',
      turnPhase: 'player',
      isFreshDeal: true,
      prevAnchor: 'id:card-forfeit-btn',
      preserveFocus: false,
    }),
    2
  );

  // 2) Al jugar la carta 2 y quedar cartas 0 y 3, pasa a la carta jugable más cercana (3 antes que 0? tie-break o distancia igual 1 -> 0)
  const remainingItems = [
    { anchor: 'id:card-forfeit-btn', isForfeit: true },
    { anchor: 'id:card-end-turn-btn', isEndTurn: true },
    { anchor: 'card:0', isCard: true, cardIndex: 0 },
    { anchor: 'card:3', isCard: true, cardIndex: 3 },
  ];
  assert.equal(
    resolveCardDuelFocusIndex(remainingItems, {
      duelStatus: 'active',
      turnPhase: 'player',
      isFreshDeal: false,
      prevAnchor: 'card:2',
      preserveFocus: true,
    }),
    3
  );

  // 3) Al quedarse sin energía o sin cartas jugables: pasa a FIN DE TURNO [E], nunca a HUIR [ESC]
  const noPlayableItems = [
    { anchor: 'id:card-forfeit-btn', isForfeit: true },
    { anchor: 'id:card-end-turn-btn', isEndTurn: true },
  ];
  assert.equal(
    resolveCardDuelFocusIndex(noPlayableItems, {
      duelStatus: 'active',
      turnPhase: 'player',
      isFreshDeal: false,
      prevAnchor: 'card:3',
      preserveFocus: true,
    }),
    1
  );

  // 4) Durante el turno del rival solo queda HUIR habilitado -> devuelve -1 (sin foco en HUIR)
  assert.equal(
    resolveCardDuelFocusIndex([{ anchor: 'id:card-forfeit-btn', isForfeit: true }], {
      duelStatus: 'active',
      turnPhase: 'enemy',
      prevAnchor: 'id:card-end-turn-btn',
      preserveFocus: true,
    }),
    -1
  );

  // 5) Al volver tu turno tras repartir nueva mano: baja directo a la primera carta jugable
  assert.equal(
    resolveCardDuelFocusIndex(fullHandItems, {
      duelStatus: 'active',
      turnPhase: 'player',
      isFreshDeal: true,
      prevAnchor: 'id:card-forfeit-btn',
      preserveFocus: true,
    }),
    2
  );

  // 6) Al terminar el duelo elige revancha o salir
  assert.equal(
    resolveCardDuelFocusIndex(
      [
        { anchor: 'id:card-forfeit-btn', isForfeit: true },
        { anchor: 'id:card-exit-btn', isExit: true },
      ],
      { duelStatus: 'victory' }
    ),
    1
  );
});
