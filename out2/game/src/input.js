// Keyboard and mouse input state with press-once edges and shot charge tracking.
import { FIELD } from './config.js';

const CHARGE_DURATION = 0.65;

/**
 * Bind keyboard and pointer listeners to the canvas and window, exposing per-step snapshots.
 * @param {HTMLCanvasElement} canvas
 */
export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let pointerDown = false;
  let pointerX = FIELD.right;
  let pointerY = FIELD.centerY;
  let hasAim = false;
  let shootWasHeld = false;
  let shootCharge = 0;
  let lastSnapshotTime = performance.now();

  function updatePointer(event) {
    pointerX = event.clientX;
    pointerY = event.clientY;
    hasAim = true;
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (!keys.has(event.code)) {
      pressed.add(event.code);
    }
    keys.add(event.code);
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    pressed.clear();
    pointerDown = false;
    shootWasHeld = false;
    shootCharge = 0;
  });

  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button === 0) {
      updatePointer(event);
      pointerDown = true;
    }
  });
  window.addEventListener('pointerup', (event) => {
    if (event.button === 0) {
      updatePointer(event);
      pointerDown = false;
    }
  });

  function snapshot(viewport) {
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0, (now - lastSnapshotTime) / 1000));
    lastSnapshotTime = now;

    let moveX = 0;
    let moveY = 0;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveY -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveY += 1;
    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const shootHeld = keys.has('KeyJ') || pointerDown;
    let shootReleased = false;
    let shootPower = 0;

    if (shootHeld) {
      shootCharge = Math.min(1, shootCharge + dt / CHARGE_DURATION);
    } else if (shootWasHeld) {
      shootReleased = true;
      shootPower = Math.max(0.22, shootCharge);
      shootCharge = 0;
    }
    shootWasHeld = shootHeld;

    const scale = viewport && viewport.scale > 0 ? viewport.scale : 1;
    const ox = viewport ? viewport.offsetX : 0;
    const oy = viewport ? viewport.offsetY : 0;
    const aimX = Math.max(0, Math.min(FIELD.width, (pointerX - ox) / scale));
    const aimY = Math.max(0, Math.min(FIELD.height, (pointerY - oy) / scale));

    return {
      moveX,
      moveY,
      sprint,
      passPressed: pressed.has('Space'),
      shootHeld,
      shootCharge,
      shootReleased,
      shootPower,
      aimX,
      aimY,
      hasAim,
      confirmPressed: pressed.has('Enter'),
      restartPressed: pressed.has('KeyR'),
      pausePressed: pressed.has('KeyP') || pressed.has('Escape'),
    };
  }

  function clearEdges() {
    pressed.clear();
  }

  return { snapshot, clearEdges };
}
