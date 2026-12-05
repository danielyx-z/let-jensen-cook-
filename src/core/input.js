// Keyboard state. Uses KeyboardEvent.code so layouts don't matter.
// wasPressed() is true for exactly one frame. Call consume(code) after acting on a
// press so later systems in the same frame (e.g. the review UI) don't also act on it.
import { BINDINGS } from './config.js';

export function createInput() {
  const down = new Set();
  const pressed = new Set();
  const gameKeys = new Set(Object.values(BINDINGS).flatMap((b) => Object.values(b)));

  addEventListener('keydown', (e) => {
    if (gameKeys.has(e.code)) e.preventDefault(); // stops "/" quick-find, arrow scrolling
    if (e.repeat) return;
    down.add(e.code);
    pressed.add(e.code);
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  return {
    isDown: (code) => down.has(code),
    wasPressed: (code) => pressed.has(code),
    consume(code) { pressed.delete(code); },
    endFrame() { pressed.clear(); },
  };
}
