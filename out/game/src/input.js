// input.js — the Input class: WASD and the arrow keys to run, SPACE to dash, R to restart, and the
// mouse for the direction a dash goes in. Nothing in here draws or simulates: it only reports what
// the player is holding, what was pressed since the last frame, and where the pointer is.

const KEY_MAP = new Map([
  ['KeyW', 'up'], ['ArrowUp', 'up'],
  ['KeyS', 'down'], ['ArrowDown', 'down'],
  ['KeyA', 'left'], ['ArrowLeft', 'left'],
  ['KeyD', 'right'], ['ArrowRight', 'right'],
  ['Space', 'dash'], ['KeyR', 'restart'], ['Enter', 'start'],
]);

/** How long after the last pointer move an aim still counts, in seconds. */
const AIM_MEMORY = 3;

export class Input {
  /**
   * @param {HTMLCanvasElement} canvas the page's canvas, for pointer coordinates
   * @param {{w:number,h:number}} view the logical 1280x720 space the canvas is drawn in
   */
  constructor(canvas, view) {
    this.view = view;
    this.canvas = canvas;
    this.held = new Set();
    this.pressed = new Set();
    this.pointer = { x: view.w / 2, y: view.h / 2, active: false, at: -10 };
    this.time = 0;
    this.onFirstKey = null;
    this.firstKeySeen = false;

    window.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
      const action = KEY_MAP.get(event.code);
      if (!action) return;
      if (!event.repeat) this.pressed.add(action);
      this.held.add(action);
      if (!this.firstKeySeen) {
        this.firstKeySeen = true;
        if (this.onFirstKey) this.onFirstKey();
      }
    });
    window.addEventListener('keyup', (event) => {
      const action = KEY_MAP.get(event.code);
      if (action) this.held.delete(action);
    });
    window.addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('pointermove', (event) => this.trackPointer(event));
    canvas.addEventListener('pointerdown', (event) => {
      this.trackPointer(event);
      this.pressed.add('dash');
    });
    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  }

  /** Converts a pointer event to the game's logical 1280x720 space and remembers the aim. */
  trackPointer(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * this.view.w;
    this.pointer.y = ((event.clientY - rect.top) / rect.height) * this.view.h;
    this.pointer.active = true;
    this.pointer.at = this.time;
  }

  /** Called once per fixed step so the aim's memory is measured in game seconds. */
  tick(dt) {
    this.time += dt;
  }

  /** The run direction held this step, normalised; {0,0} when nothing is held. */
  axis() {
    let x = 0;
    let y = 0;
    if (this.held.has('left')) x -= 1;
    if (this.held.has('right')) x += 1;
    if (this.held.has('up')) y -= 1;
    if (this.held.has('down')) y += 1;
    if (x !== 0 && y !== 0) {
      const k = Math.SQRT1_2;
      x *= k;
      y *= k;
    }
    return { x, y };
  }

  /** True once per press: the press is consumed so a held key does not repeat the action. */
  consume(action) {
    if (!this.pressed.has(action)) return false;
    this.pressed.delete(action);
    return true;
  }

  /** Drops presses that no state wanted this step (so they never leak into the next one). */
  clearPresses() {
    this.pressed.clear();
  }

  /** The unit vector from (x, y) to a recently moved pointer, or null when the player never aimed. */
  aimFrom(x, y) {
    if (!this.pointer.active || this.time - this.pointer.at > AIM_MEMORY) return null;
    const dx = this.pointer.x - x;
    const dy = this.pointer.y - y;
    const len = Math.hypot(dx, dy);
    if (len < 24) return null;
    return { x: dx / len, y: dy / len };
  }
}
