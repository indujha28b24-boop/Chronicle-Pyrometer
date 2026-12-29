/**
 * Tracks keyboard, pointer, right-click, and wheel input,
 * mapping pointer coordinates into the virtual world coordinate space.
 */
export class InputManager {
  constructor(canvas, renderer) {
    this.canvas = canvas;
    this.renderer = renderer;

    this.keys = new Set();
    this.justPressed = new Set();
    this.gameplayActive = false;

    this.pointer = {
      x: 0,
      y: 0,
      active: false,
      down: false,
      button: 0,
      justClicked: false,
      wheelDelta: 0,
    };

    this.#bindEvents();
  }

  setGameplayActive(active) {
    const next = Boolean(active);
    if (this.gameplayActive === next) return;
    this.gameplayActive = next;
    if (!next) {
      this.pointer.justClicked = false;
      this.pointer.wheelDelta = 0;
    }
  }

  isKeyDown(code) {
    return this.keys.has(code);
  }

  consumeJustPressed(code) {
    if (!this.justPressed.has(code)) return false;
    this.justPressed.delete(code);
    return true;
  }

  consumeClick() {
    if (!this.pointer.justClicked) return null;
    this.pointer.justClicked = false;
    return {
      x: this.pointer.x,
      y: this.pointer.y,
      button: this.pointer.button,
    };
  }

  consumeWheel() {
    const delta = this.pointer.wheelDelta;
    this.pointer.wheelDelta = 0;
    return delta;
  }

  endFrame() {
    this.justPressed.clear();
    this.pointer.justClicked = false;
    this.pointer.wheelDelta = 0;
  }

  destroy() {
    window.removeEventListener('keydown', this.#onKeyDown);
    window.removeEventListener('keyup', this.#onKeyUp);
    this.canvas.removeEventListener('pointermove', this.#onPointerMove);
    this.canvas.removeEventListener('pointerdown', this.#onPointerDown);
    window.removeEventListener('pointerup', this.#onPointerUp);
    this.canvas.removeEventListener('pointerleave', this.#onPointerLeave);
    this.canvas.removeEventListener('wheel', this.#onWheel);
    this.canvas.removeEventListener('contextmenu', this.#onContextMenu);
  }

  #bindEvents() {
    window.addEventListener('keydown', this.#onKeyDown, { passive: false });
    window.addEventListener('keyup', this.#onKeyUp);
    this.canvas.addEventListener('pointermove', this.#onPointerMove);
    this.canvas.addEventListener('pointerdown', this.#onPointerDown);
    window.addEventListener('pointerup', this.#onPointerUp);
    this.canvas.addEventListener('pointerleave', this.#onPointerLeave);
    this.canvas.addEventListener('wheel', this.#onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.#onContextMenu);
  }

  #onKeyDown = (event) => {
    // Allow normal browser/form keyboard navigation when not actively playing
    const tag = event.target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }

    if (
      this.gameplayActive &&
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'Tab',
      ].includes(event.code)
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
    this.pointer.button = event.button;
    this.pointer.justClicked = true;
  };

  #onPointerUp = () => {
    this.pointer.down = false;
  };

  #onPointerLeave = () => {
    this.pointer.active = false;
  };

  #onWheel = (event) => {
    if (!this.gameplayActive) return;
    event.preventDefault();
    this.#updatePointer(event);
    this.pointer.wheelDelta += Math.sign(event.deltaY);
  };

  #onContextMenu = (event) => {
    event.preventDefault();
  };
}
