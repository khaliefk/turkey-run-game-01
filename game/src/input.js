// Keyboard and mouse, read as actions the loop consumes once per frame.
// Jump: Space, ArrowUp or W (also a click/tap on the canvas).
// Duck / hide: ArrowDown or S. Dash: Shift or X. Pause: P or Escape.
// Confirm (start / restart): Space, Enter or a click.

export const ACTION_JUMP = 1;
export const ACTION_DUCK = 2;
export const ACTION_DASH = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_PAUSE = 16;

const JUMP_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
const DUCK_KEYS = new Set(['ArrowDown', 'KeyS']);
const DASH_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'KeyX']);
const CONFIRM_KEYS = new Set(['Space', 'Enter', 'ArrowUp', 'KeyW']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let queued = 0;
  let duckHeld = false;
  let jumpHeld = false;
  const held = new Set();

  function press(code) {
    if (held.has(code)) return;
    held.add(code);
    if (JUMP_KEYS.has(code)) queued |= ACTION_JUMP;
    if (DASH_KEYS.has(code)) queued |= ACTION_DASH;
    if (CONFIRM_KEYS.has(code)) queued |= ACTION_CONFIRM;
    if (PAUSE_KEYS.has(code)) queued |= ACTION_PAUSE;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (JUMP_KEYS.has(event.code) || DUCK_KEYS.has(event.code) || DASH_KEYS.has(event.code) || CONFIRM_KEYS.has(event.code) || PAUSE_KEYS.has(event.code)) {
      event.preventDefault();
      press(event.code);
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onPointerDown(event) {
    event.preventDefault();
    queued |= ACTION_JUMP | ACTION_CONFIRM;
  }

  canvas.addEventListener('keydown', onKeyDown);
  canvas.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.setAttribute('tabindex', '0');
  canvas.focus();

  /** The actions pressed since the last call, as bit flags. */
  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  /** Whether the duck key is held down right now. */
  function ducking() {
    for (const code of held) if (DUCK_KEYS.has(code)) return true;
    return duckHeld;
  }

  function setDuckHeld(value) {
    duckHeld = value;
  }

  return { takeActions, ducking, setDuckHeld };
}
