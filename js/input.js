/**
 * Tracks keyboard and pointer input, mapping pointer coordinates
 * into the virtual world coordinate space.
 */
export class InputManager {
  constructor(canvas, renderer) {
    this.canvas = canvas;
    this.renderer = renderer;

    this.keys = new Set();
    this.justPressed = new Set();

    this.pointer = {
      x: 0,
      y: 0,
      active: false,
      down: false,
    };

    this.#bindEvents();
  }

  isKeyDown(code) {
    return this.keys.has(code);
  }

  consumeJustPressed(code) {
    if (!this.justPressed.has(code)) return false;
    this.justPressed.delete(code);
    return true;
  }

  endFrame() {
    this.justPressed.clear();
  }

  getMovementVector() {
    let x = 0;
    let y = 0;

    if (this.isKeyDown('ArrowLeft') || this.isKeyDown('KeyA')) x -= 1;
    if (this.isKeyDown('ArrowRight') || this.isKeyDown('KeyD')) x += 1;
    if (this.isKeyDown('ArrowUp') || this.isKeyDown('KeyW')) y -= 1;
    if (this.isKeyDown('ArrowDown') || this.isKeyDown('KeyS')) y += 1;

    const length = Math.hypot(x, y);
    if (length > 0) {
      x /= length;
      y /= length;
    }

    return { x, y };
  }

  destroy() {
    window.removeEventListener('keydown', this.#onKeyDown);
    window.removeEventListener('keyup', this.#onKeyUp);
    this.canvas.removeEventListener('pointermove', this.#onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.#onPointerDown);
    window.removeEventListener('pointerup', this.#onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.#onPointerLeave);
  }

  #bindEvents() {
    window.addEventListener('keydown', this.#onKeyDown, { passive: false });
    window.addEventListener('keyup', this.#onKeyUp);
    this.canvas.addEventListener('pointermove', this.#onPointerMove);
    this.canvas.addEventListener('pointerdown', this.#onPointerDown);
    window.addEventListener('pointerup', this.#onPointerUp);
    this.canvas.addEventListener('pointerleave', this.#onPointerLeave);
  }

  #onKeyDown = (event) => {
    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
        event.code
      )
    ) {
      event.preventDefault();
    }

    if (!this.keys.has(event.code)) {
      this.justPressed.add(event.code);
    }
    this.keys.add(event.code);
  };

  #onKeyUp = (event) => {
    this.keys.delete(event.code);
  };

  #updatePointer(event) {
    const worldPos = this.renderer.clientToWorld(event.clientX, event.clientY);
    this.pointer.x = worldPos.x;
    this.pointer.y = worldPos.y;
  }

  #onPointerMove = (event) => {
    this.#updatePointer(event);
    this.pointer.active = true;
  };

  #onPointerDown = (event) => {
    this.#updatePointer(event);
    this.pointer.active = true;
    this.pointer.down = true;
  };

  #onPointerUp = () => {
    this.pointer.down = false;
  };

  #onPointerLeave = () => {
    this.pointer.active = false;
  };
}
