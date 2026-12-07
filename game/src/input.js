// Keyboard and pointer input. Held keys steer; one-shot presses (start,
// pause, pass, switch, shoot, restart) are queued as flags and taken once
// by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SWITCH = 8;
export const ACTION_RESTART = 16;
export const ACTION_MUTE = 32;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX']);
const SWITCH = new Set(['KeyQ', 'Tab']);
const RESTART = new Set(['KeyR']);
const MUTE = new Set(['KeyM']);
const SPRINT = new Set(['ShiftLeft', 'ShiftRight']);

/** Seconds of holding Space for a full-power shot. */
const CHARGE_TIME = 0.8;

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let shoot = null;
  let clickShot = null;
  let chargeStart = 0;
  let mouseX = 640;
  let mouseY = 360;
  let mouseSeen = false;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code) || DOWN.has(event.code) || LEFT.has(event.code) || RIGHT.has(event.code)
      || CONFIRM.has(event.code) || PASS.has(event.code) || SWITCH.has(event.code)
      || RESTART.has(event.code) || MUTE.has(event.code) || event.code === 'Space') {
      event.preventDefault();
    }
    if (event.repeat) return;
    held.add(event.code);
    if (CONFIRM.has(event.code)) actions |= ACTION_CONFIRM;
    else if (PAUSE.has(event.code)) actions |= ACTION_PAUSE;
    else if (PASS.has(event.code)) actions |= ACTION_PASS;
    else if (SWITCH.has(event.code)) actions |= ACTION_SWITCH;
    else if (RESTART.has(event.code)) actions |= ACTION_RESTART;
    else if (MUTE.has(event.code)) actions |= ACTION_MUTE;
    else if (event.code === 'Space') chargeStart = performance.now();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    if (event.code === 'Space' && chargeStart > 0) {
      const power = Math.min(1, (performance.now() - chargeStart) / (CHARGE_TIME * 1000));
      shoot = { x: mouseSeen ? mouseX : null, y: mouseSeen ? mouseY : null, power: 0.3 + 0.7 * power };
      chargeStart = 0;
    }
  });
  window.addEventListener('blur', () => {
    held.clear();
    chargeStart = 0;
  });
  canvas.addEventListener('pointermove', (event) => {
    const point = canvasPoint(event);
    mouseX = point.x; mouseY = point.y; mouseSeen = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = canvasPoint(event);
    mouseX = point.x; mouseY = point.y; mouseSeen = true;
    clickShot = { x: point.x, y: point.y };
  });

  return {
    /** Normalised steering from WASD / arrows. */
    direction() {
      const x = (held.has('ArrowRight') || held.has('KeyD') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyA') ? 1 : 0);
      const y = (held.has('ArrowDown') || held.has('KeyS') ? 1 : 0) - (held.has('ArrowUp') || held.has('KeyW') ? 1 : 0);
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprint() {
      return held.has('ShiftLeft') || held.has('ShiftRight');
    },
    /** 0..1 while Space is held (0 when not charging). */
    charge() {
      if (chargeStart === 0) return 0;
      return Math.min(1, (performance.now() - chargeStart) / (CHARGE_TIME * 1000));
    },
    mouse() { return { x: mouseX, y: mouseY, seen: mouseSeen }; },
    /** One-shot presses since the last call, plus any queued shots. */
    takeActions() {
      const taken = actions;
      actions = 0;
      const shot = shoot;
      shoot = null;
      const clicked = clickShot;
      clickShot = null;
      return { flags: taken, shoot: shot, clickShot: clicked };
    },
  };
}
