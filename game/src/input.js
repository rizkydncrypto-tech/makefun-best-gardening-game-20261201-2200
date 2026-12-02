// Keyboard and pointer input, translated into the game's logical 1280x720 space.
// The canvas is scaled to the window, so every pointer position is un-scaled back
// before the game sees it; clicks queue up and are drained once a frame.

import { FIELD } from './config.js';

export const ACTION_CONFIRM = 1 << 0; // Space / Enter — start, continue, dismiss
export const ACTION_PAUSE = 1 << 1; // P / Escape
export const ACTION_END_DAY = 1 << 2; // N
export const ACTION_MUTE = 1 << 3; // M
export const ACTION_CAN = 1 << 4; // C — watering can
export const ACTION_HAND = 1 << 5; // H — harvest hand
export const ACTION_BUY = 1 << 6; // B — buy one of the selected seed
export const ACTION_RESTART = 1 << 7; // R — play again after the year ends
export const ACTION_HELP = 1 << 8; // ? — how to play

const KEY_ACTIONS = {
  ' ': ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  p: ACTION_PAUSE,
  P: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  n: ACTION_END_DAY,
  N: ACTION_END_DAY,
  m: ACTION_MUTE,
  M: ACTION_MUTE,
  c: ACTION_CAN,
  C: ACTION_CAN,
  h: ACTION_HAND,
  H: ACTION_HAND,
  b: ACTION_BUY,
  B: ACTION_BUY,
  r: ACTION_RESTART,
  R: ACTION_RESTART,
  '?': ACTION_HELP,
};

export function createInput(canvas) {
  let actions = 0;
  const clicks = [];
  const keys = [];
  const pointer = { x: FIELD.width / 2, y: FIELD.height / 2, inside: false };

  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * FIELD.width,
      y: ((clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointermove', (event) => {
    const at = toLogical(event.clientX, event.clientY);
    pointer.x = at.x;
    pointer.y = at.y;
    pointer.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const at = toLogical(event.clientX, event.clientY);
    clicks.push(at);
    pointer.x = at.x;
    pointer.y = at.y;
    pointer.inside = true;
  });
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const action = KEY_ACTIONS[event.key];
    if (action !== undefined) {
      actions |= action;
      event.preventDefault();
    } else if (event.key >= '1' && event.key <= '5') {
      keys.push(event.key);
    }
  });

  return {
    pointer,
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Digit keys (1-5) pressed since the last call, for crop selection. */
    takeKeys() {
      return keys.splice(0, keys.length);
    },
  };
}
