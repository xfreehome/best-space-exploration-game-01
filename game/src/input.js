// STARLIGHT SURVEY — keyboard and mouse.
//
// The input layer owns the listeners and nothing else: it turns key presses
// and clicks into one plain snapshot per frame, in exactly the shape the
// simulation's stepWorld consumes. Edge-triggered actions (scan, trade, ...)
// are raised once per press and cleared when the frame's snapshot is taken,
// so holding a key never repeats them.

export function createInput() {
  return {
    held: { up: false, down: false, left: false, right: false },
    pressed: {
      scan: false,
      harvest: false,
      trade: false,
      repair: false,
      restart: false,
      pause: false,
      start: false,
      mute: false,
    },
    // The latest click's world position, or null when there was none.
    click: null,
  };
}

const KEYMAP = {
  KeyW: 'up',
  ArrowUp: 'up',
  KeyS: 'down',
  ArrowDown: 'down',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
};

const PRESSMAP = {
  KeyE: 'scan',
  KeyF: 'harvest',
  KeyT: 'trade',
  KeyY: 'repair',
  KeyR: 'restart',
  KeyP: 'pause',
  Enter: 'start',
  KeyM: 'mute',
};

// Wire the listeners. `toWorld(clientX, clientY)` converts a click on the
// canvas into sector coordinates; the game loop supplies it, because only
// the renderer knows the camera.
export function attachInput(state, canvas, toWorld) {
  window.addEventListener('keydown', (ev) => {
    const dir = KEYMAP[ev.code];
    if (dir) {
      state.held[dir] = true;
      ev.preventDefault();
      return;
    }
    const action = PRESSMAP[ev.code];
    if (action && !ev.repeat) {
      state.pressed[action] = true;
      ev.preventDefault();
    }
  });
  window.addEventListener('keyup', (ev) => {
    const dir = KEYMAP[ev.code];
    if (dir) state.held[dir] = false;
  });
  canvas.addEventListener('mousedown', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const cx = ev.clientX - rect.left;
    const cy = ev.clientY - rect.top;
    state.click = toWorld(cx, cy);
  });
  // Losing the window must not leave a thrust key stuck on.
  window.addEventListener('blur', () => {
    for (const k of Object.keys(state.held)) state.held[k] = false;
  });
}

// Take this frame's snapshot and clear everything edge-triggered, so the
// next frame starts clean.
export function pollInput(state) {
  const snap = {
    up: state.held.up,
    down: state.held.down,
    left: state.held.left,
    right: state.held.right,
    scanPressed: state.pressed.scan,
    harvestPressed: state.pressed.harvest,
    tradePressed: state.pressed.trade,
    repairPressed: state.pressed.repair,
    restartPressed: state.pressed.restart,
    pausePressed: state.pressed.pause,
    startPressed: state.pressed.start,
    mutePressed: state.pressed.mute,
    clickTarget: state.click,
    clearNav: false,
  };
  for (const k of Object.keys(state.pressed)) state.pressed[k] = false;
  state.click = null;
  return snap;
}
