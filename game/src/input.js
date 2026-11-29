// Pointer and keyboard input. The game owns one canvas; this file turns pointer
// events into build actions and hands the game a small intent object each frame:
// which tool is picked, where a drag started and ended, and what was clicked.
// It never steps the physics and never draws — the game loop reads its state.
import { FIELD, TOOLBAR, TOOLS } from './config.js';

/** The toolbar buttons laid out left to right, with the play controls after them. */
export function toolbarLayout() {
  const buttons = [];
  let x = 16;
  for (const tool of TOOLS) {
    buttons.push({ id: tool.id, label: tool.label, x, y: TOOLBAR.y + 10, w: TOOLBAR.button, h: 64 });
    x += TOOLBAR.button + TOOLBAR.gap;
  }
  return buttons;
}

export function makeInput(canvas) {
  const state = {
    tool: 'plank',
    pointer: { x: 0, y: 0, down: false },
    drag: null, // { kind, from, to } while a plank drag or a part drag is live
    ropeFrom: null, // the first point of a rope, waiting for its second click
    clicked: null, // { x, y } consumed by the game loop once, then cleared
    keys: new Set(),
  };

  function toGame(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const p = toGame(event);
    state.pointer = { x: p.x, y: p.y, down: true };
    if (p.y >= TOOLBAR.y) {
      for (const b of toolbarLayout()) {
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          state.tool = b.id;
          state.ropeFrom = null;
          state.drag = null;
          return;
        }
      }
      return;
    }
    state.clicked = p;
    state.drag = { from: p, to: p };
  });

  canvas.addEventListener('pointermove', (event) => {
    const p = toGame(event);
    state.pointer = { x: p.x, y: p.y, down: state.pointer.down };
    if (state.drag) state.drag.to = p;
  });

  function endPointer(event) {
    if (!state.pointer.down) return;
    const p = toGame(event);
    state.pointer = { x: p.x, y: p.y, down: false };
    if (state.drag) {
      state.drag.to = p;
      state.drag.done = true;
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  window.addEventListener('keydown', (event) => {
    state.keys.add(event.key.toLowerCase());
    if (event.key === ' ') {
      event.preventDefault();
      state.keys.add('toggle');
    }
  });
  window.addEventListener('keyup', (event) => {
    state.keys.delete(event.key.toLowerCase());
  });

  return state;
}

/** True once for each press of the named key; the game loop clears it after reading. */
export function pressed(input, key) {
  if (!input.keys.has(key)) return false;
  input.keys.delete(key);
  return true;
}
