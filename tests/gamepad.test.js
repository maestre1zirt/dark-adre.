import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DIR_INITIAL_DELAY_MS,
  DIR_REPEAT_MS,
  STICK_DEADZONE,
  createGamepadTracker,
  readGamepadSnapshot,
  stepGamepadTracker,
} from '../src/input/gamepadController.js';

function makePad({ axes = [0, 0], pressed = [] } = {}) {
  const buttons = Array.from({ length: 16 }, (_, idx) => ({
    pressed: pressed.includes(idx),
    value: pressed.includes(idx) ? 1 : 0,
  }));
  return {
    connected: true,
    id: 'Mock Standard Gamepad',
    axes,
    buttons,
  };
}

test('readGamepadSnapshot maneja mando desconectado y zona muerta del stick', () => {
  assert.equal(readGamepadSnapshot(null).connected, false);
  assert.equal(readGamepadSnapshot({ connected: false }).connected, false);

  const subtle = readGamepadSnapshot(makePad({ axes: [STICK_DEADZONE - 0.1, -0.2] }));
  assert.equal(subtle.connected, true);
  assert.equal(subtle.dir, null);

  const left = readGamepadSnapshot(makePad({ axes: [-0.85, 0.2] }));
  assert.equal(left.dir, 'left');

  const down = readGamepadSnapshot(makePad({ axes: [0.3, 0.9] }));
  assert.equal(down.dir, 'down');
});

test('readGamepadSnapshot prioriza D-Pad y mapea A/B/X/Y/Start/LB/RB/Select', () => {
  // D-Pad Up (12) anula stick Down; button[2] activa quickAction
  const pad = makePad({ axes: [0, 0.9], pressed: [12, 0, 1, 2, 3, 4, 5, 8] });
  const snap = readGamepadSnapshot(pad);
  assert.equal(snap.dir, 'up');
  assert.deepEqual(snap.buttons, {
    confirm: true,
    cancel: true,
    quickAction: true,
    inventory: true,
    shoulderLeft: true,
    shoulderRight: true,
    help: true,
  });

  // Start (9) también activa inventory
  const startSnap = readGamepadSnapshot(makePad({ pressed: [9] }));
  assert.equal(startSnap.buttons.inventory, true);
});

test('stepGamepadTracker dispara botones solo por flanco y repite dirección controlada', () => {
  const tracker = createGamepadTracker();

  // Pulsación inicial de D-Pad Right + Confirm
  const first = stepGamepadTracker(
    tracker,
    readGamepadSnapshot(makePad({ pressed: [15, 0] })),
    1000
  );
  assert.deepEqual(first, ['right', 'confirm']);

  // Mantener pulsado antes de 280ms no repite nada
  const holdEarly = stepGamepadTracker(
    tracker,
    readGamepadSnapshot(makePad({ pressed: [15, 0] })),
    1000 + DIR_INITIAL_DELAY_MS - 40
  );
  assert.deepEqual(holdEarly, []);

  // Al cumplir retardo inicial repite solo la dirección (confirm NO repite)
  const repeat1 = stepGamepadTracker(
    tracker,
    readGamepadSnapshot(makePad({ pressed: [15, 0] })),
    1000 + DIR_INITIAL_DELAY_MS
  );
  assert.deepEqual(repeat1, ['right']);

  // Siguiente repetición tras DIR_REPEAT_MS
  const repeat2 = stepGamepadTracker(
    tracker,
    readGamepadSnapshot(makePad({ pressed: [15, 0] })),
    1000 + DIR_INITIAL_DELAY_MS + DIR_REPEAT_MS
  );
  assert.deepEqual(repeat2, ['right']);

  // Soltar todo y volver a pulsar Confirm sí dispara confirm otra vez
  stepGamepadTracker(tracker, readGamepadSnapshot(makePad()), 1600);
  const rePress = stepGamepadTracker(
    tracker,
    readGamepadSnapshot(makePad({ pressed: [0] })),
    1620
  );
  assert.deepEqual(rePress, ['confirm']);
});
