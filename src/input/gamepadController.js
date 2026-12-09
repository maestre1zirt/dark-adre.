export const STICK_DEADZONE = 0.55;
export const DIR_INITIAL_DELAY_MS = 280;
export const DIR_REPEAT_MS = 190;

const BUTTON_KEYS = [
  'confirm',
  'cancel',
  'quickAction',
  'inventory',
  'shoulderLeft',
  'shoulderRight',
  'help',
];

function isBtnPressed(btn) {
  if (!btn) return false;
  return Boolean(btn.pressed || (typeof btn.value === 'number' && btn.value > 0.5));
}

export function readGamepadSnapshot(gamepad) {
  if (!gamepad || gamepad.connected === false) {
    return {
      connected: false,
      dir: null,
      buttons: {
        confirm: false,
        cancel: false,
        quickAction: false,
        inventory: false,
        shoulderLeft: false,
        shoulderRight: false,
        help: false,
      },
    };
  }

  const btns = Array.isArray(gamepad.buttons) || typeof gamepad.buttons?.length === 'number'
    ? gamepad.buttons
    : [];
  const axes = Array.isArray(gamepad.axes) || typeof gamepad.axes?.length === 'number'
    ? gamepad.axes
    : [];

  let dir = null;
  if (isBtnPressed(btns[12])) dir = 'up';
  else if (isBtnPressed(btns[13])) dir = 'down';
  else if (isBtnPressed(btns[14])) dir = 'left';
  else if (isBtnPressed(btns[15])) dir = 'right';
  else {
    const ax = typeof axes[0] === 'number' ? axes[0] : 0;
    const ay = typeof axes[1] === 'number' ? axes[1] : 0;
    const absX = Math.abs(ax);
    const absY = Math.abs(ay);
    if (absX >= STICK_DEADZONE || absY >= STICK_DEADZONE) {
      if (absX > absY) {
        dir = ax < 0 ? 'left' : 'right';
      } else {
        dir = ay < 0 ? 'up' : 'down';
      }
    }
  }

  return {
    connected: true,
    dir,
    buttons: {
      confirm: isBtnPressed(btns[0]),
      cancel: isBtnPressed(btns[1]),
      quickAction: isBtnPressed(btns[2]),
      inventory: isBtnPressed(btns[3]) || isBtnPressed(btns[9]),
      shoulderLeft: isBtnPressed(btns[4]),
      shoulderRight: isBtnPressed(btns[5]),
      help: isBtnPressed(btns[8]),
    },
  };
}

export function createGamepadTracker() {
  return {
    prevButtons: {
      confirm: false,
      cancel: false,
      quickAction: false,
      inventory: false,
      shoulderLeft: false,
      shoulderRight: false,
      help: false,
    },
    heldDir: null,
    nextDirRepeatAt: 0,
  };
}

export function stepGamepadTracker(tracker, snapshot, nowMs = Date.now()) {
  const events = [];

  if (!snapshot || !snapshot.connected) {
    tracker.heldDir = null;
    tracker.nextDirRepeatAt = 0;
    for (const key of BUTTON_KEYS) {
      tracker.prevButtons[key] = false;
    }
    return events;
  }

  if (snapshot.dir) {
    if (snapshot.dir !== tracker.heldDir) {
      events.push(snapshot.dir);
      tracker.heldDir = snapshot.dir;
      tracker.nextDirRepeatAt = nowMs + DIR_INITIAL_DELAY_MS;
    } else if (nowMs >= tracker.nextDirRepeatAt) {
      events.push(snapshot.dir);
      tracker.nextDirRepeatAt = nowMs + DIR_REPEAT_MS;
    }
  } else {
    tracker.heldDir = null;
    tracker.nextDirRepeatAt = 0;
  }

  for (const key of BUTTON_KEYS) {
    const pressed = Boolean(snapshot.buttons?.[key]);
    if (pressed && !tracker.prevButtons[key]) {
      events.push(key);
    }
    tracker.prevButtons[key] = pressed;
  }

  return events;
}

export function createGamepadController({ onAction, onConnectionChange } = {}) {
  const tracker = createGamepadTracker();
  let rafId = null;
  let running = false;
  let lastConnected = false;

  function findActiveGamepad() {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return null;
    }
    const list = navigator.getGamepads();
    if (!list) return null;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i] && list[i].connected) return list[i];
    }
    return null;
  }

  function syncConnection(pad) {
    const connected = Boolean(pad);
    if (connected !== lastConnected) {
      lastConnected = connected;
      onConnectionChange?.(connected, pad?.id || '');
    }
  }

  function pollFrame(nowMs) {
    if (!running) return;
    const pad = findActiveGamepad();
    syncConnection(pad);
    const snapshot = readGamepadSnapshot(pad);
    const events = stepGamepadTracker(tracker, snapshot, nowMs || performance.now());
    for (const action of events) {
      onAction?.(action);
    }
    rafId = requestAnimationFrame(pollFrame);
  }

  function handleConnectEvent() {
    syncConnection(findActiveGamepad());
  }

  function start() {
    if (running || typeof window === 'undefined') return;
    running = true;
    window.addEventListener('gamepadconnected', handleConnectEvent);
    window.addEventListener('gamepaddisconnected', handleConnectEvent);
    syncConnection(findActiveGamepad());
    if (typeof requestAnimationFrame === 'function') {
      rafId = requestAnimationFrame(pollFrame);
    }
  }

  function stop() {
    if (!running) return;
    running = false;
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', handleConnectEvent);
      window.removeEventListener('gamepaddisconnected', handleConnectEvent);
    }
    if (rafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  return {
    start,
    stop,
    isConnected: () => lastConnected,
  };
}
