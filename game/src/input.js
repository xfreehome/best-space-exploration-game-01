
export function createInput(canvas) {
  const keys = new Set();
  const prevKeys = new Set();
  const mouse = {
    x: 0,
    y: 0,
    clicked: null,
    pressed: false,
    prevPressed: false
  };

  function onKeyDown(e) {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
  }

  function onKeyUp(e) {
    keys.add(e.code); // ensures edge triggers can register if needed, but standard removal:
    keys.delete(e.code);
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    mouse.x = (e.clientX - rect.left) * scaleX;
    mouse.y = (e.clientY - rect.top) * scaleY;
  }

  function onMouseDown(e) {
    onMouseMove(e);
    if (e.button === 0) {
      mouse.pressed = true;
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;
      mouse.clicked = { x: cx, y: cy };
    }
  }

  function onMouseUp(e) {
    if (e.button === 0) {
      mouse.pressed = false;
    }
  }

  function attach() {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    canvas.addEventListener('mouseup', onMouseUp);
  }

  function detach() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mousedown', onMouseDown);
    canvas.removeEventListener('mouseup', onMouseUp);
  }

  return {
    keys,
    prevKeys,
    mouse,
    consumeClick() {
      const c = mouse.clicked;
      mouse.clicked = null;
      return c;
    },
    isDown(code) {
      return keys.has(code);
    },
    attach,
    detach
  };
}

export function readGameInput(input, camera) {
  const isDown = (code) => input.keys.has(code);
  const wasDown = (code) => input.prevKeys.has(code);
  const isPressed = (code) => isDown(code) && !wasDown(code);

  const up = isDown('KeyW') || isDown('ArrowUp');
  const down = isDown('KeyS') || isDown('ArrowDown');
  const left = isDown('KeyA') || isDown('ArrowLeft');
  const right = isDown('KeyD') || isDown('ArrowRight');

  const scanPressed = isPressed('KeyE');
  const harvestPressed = isPressed('KeyF');
  const tradePressed = isPressed('KeyT');
  const repairPressed = isPressed('KeyY');
  const restartPressed = isPressed('KeyR');
  const pausePressed = isPressed('KeyP');
  const startPressed = isPressed('Enter') || isPressed('Space');

  // Handle click to set nav target in world coordinates
  let clickTarget = null;
  let clearNav = false;
  const rawClick = input.consumeClick();

  if (rawClick) {
    // Convert canvas click to world coords using camera offset
    const worldX = rawClick.x + camera.x;
    const worldY = rawClick.y + camera.y;
    clickTarget = { x: worldX, y: worldY };
  }

  // Update prevKeys for edge triggering next frame
  input.prevKeys.clear();
  for (const k of input.keys) {
    input.prevKeys.add(k);
  }

  return {
    up,
    down,
    left,
    right,
    scanPressed,
    harvestPressed,
    tradePressed,
    repairPressed,
    restartPressed,
    pausePressed,
    startPressed,
    clickTarget,
    clearNav
  };
}
