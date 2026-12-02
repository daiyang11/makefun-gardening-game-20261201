// Keyboard and pointer input. Held keys steer the gardener; one-shot presses (start or
// restart, pause, buy a seed, use the tool where the gardener stands) are queued as bit
// flags and taken once by the loop, so a press between two frames is never lost and never
// counted twice. Pointer clicks are queued with their client position; the loop converts
// them to field coordinates through the renderer.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_TOOL_HERE = 4;
export const ACTION_BUY = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const TOOL_HERE = new Set(['KeyE']);
const BUY = new Set(['KeyB']);
const TOOL_KEYS = { Digit1: 'carrot', Digit2: 'tomato', Digit3: 'pumpkin', Digit4: 'water' };

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let tool = 'water';
  let toolChanged = false;
  let pointer = { x: 0, y: 0, inside: false };
  let clicks = [];

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (TOOL_HERE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_TOOL_HERE;
    } else if (BUY.has(event.code)) {
      if (!event.repeat) actions |= ACTION_BUY;
    } else if (TOOL_KEYS[event.code] !== undefined) {
      tool = TOOL_KEYS[event.code];
      toolChanged = true;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  target.addEventListener('pointermove', (event) => {
    pointer = { x: event.clientX, y: event.clientY, inside: true };
  });
  target.addEventListener('pointerleave', () => {
    pointer = { x: pointer.x, y: pointer.y, inside: false };
  });
  target.addEventListener('pointerdown', (event) => {
    clicks.push({ x: event.clientX, y: event.clientY });
    pointer = { x: event.clientX, y: event.clientY, inside: true };
  });

  return {
    /** -1, 0 or 1 on each axis: left/right, up/down. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** The tool key the player picked (carrot, tomato, pumpkin or water), or null. */
    takeTool() {
      if (!toolChanged) return null;
      toolChanged = false;
      return tool;
    },
    /** The pointer's client position, for the hover highlight. */
    pointer() {
      return pointer;
    },
    /** Clicks since the last call, each with a client position. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
  };
}
