// Keyboard / mouse input with pointer lock.
// Fallback: some embedded browsers (in-app previews, some iframes) refuse pointer lock.
// Then we use a "virtual lock": raw mouse movement while the cursor is hidden over the
// canvas, plus edge-turning when the cursor rests near a window edge.
export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered this frame
    this.mouse = { dx: 0, dy: 0, left: false, right: false, leftPressed: false };
    this.locked = false;
    this.enabled = false;
    this.fallback = false;      // true once real pointer lock has been refused
    this.cursor = { x: innerWidth / 2, y: innerHeight / 2, inside: true };
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.fallback && this.locked) { this._virtualUnlock(); return; }
      if (!this.enabled) return;
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'Tab', 'ControlLeft', 'KeyF'].includes(e.code) && this.locked) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.left = this.mouse.right = false; });
    addEventListener('mousemove', (e) => {
      this.cursor.x = e.clientX; this.cursor.y = e.clientY; this.cursor.inside = true;
      if (!this.locked) return;
      // clamp spikes some browsers produce on lock
      if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
      this.mouse.dx += e.movementX; this.mouse.dy += e.movementY;
    });
    document.addEventListener('mouseleave', () => { this.cursor.inside = false; });
    document.addEventListener('mouseenter', () => { this.cursor.inside = true; });
    addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 0) { this.mouse.left = true; this.mouse.leftPressed = true; }
      if (e.button === 2) this.mouse.right = true;
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.mouse.left = false; if (e.button === 2) this.mouse.right = false; });
    addEventListener('contextmenu', (e) => { if (this.enabled) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => {
      if (this.fallback) return;
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.keys.clear(); this.mouse.left = this.mouse.right = false; }
      this.onLockChange && this.onLockChange(this.locked);
    });
    document.addEventListener('pointerlockerror', () => this._useFallback());
  }
  lock() {
    if (this.fallback) { this._virtualLock(); return; }
    let settled = false;
    const fail = () => { if (!settled) { settled = true; this._useFallback(); } };
    try {
      const p = this.canvas.requestPointerLock({ unadjustedMovement: true });
      if (p && p.then) {
        p.then(() => { settled = true; }).catch(() => {
          try {
            const p2 = this.canvas.requestPointerLock();
            if (p2 && p2.then) p2.then(() => { settled = true; }).catch(fail);
          } catch { fail(); }
        });
      }
    } catch {
      try { this.canvas.requestPointerLock(); } catch { fail(); }
    }
    // some browsers neither lock nor report an error
    setTimeout(() => { if (!this.locked && !settled && document.pointerLockElement !== this.canvas) fail(); }, 700);
  }
  _useFallback() {
    if (this.fallback) return;
    this.fallback = true;
    console.info('[input] pointer lock unavailable – using free mouse-look fallback');
    this._virtualLock();
  }
  _virtualLock() {
    if (this.locked) return;
    this.locked = true;
    document.body.classList.add('virtual-lock');
    this.onLockChange && this.onLockChange(true);
  }
  _virtualUnlock() {
    if (!this.locked) return;
    this.locked = false;
    document.body.classList.remove('virtual-lock');
    this.keys.clear(); this.mouse.left = this.mouse.right = false;
    this.onLockChange && this.onLockChange(false);
  }
  unlock() {
    if (this.fallback) { this._virtualUnlock(); return; }
    if (document.pointerLockElement) document.exitPointerLock();
  }
  // per frame, before reading mouse deltas: edge-turning in fallback mode
  poll(dt) {
    if (!this.fallback || !this.locked || !this.cursor.inside) return;
    const m = 60, W = innerWidth, H = innerHeight, speed = 900 * dt;
    const { x, y } = this.cursor;
    if (x < m) this.mouse.dx -= speed * (1 - x / m);
    else if (x > W - m) this.mouse.dx += speed * (1 - (W - x) / m);
    if (y < m * 0.6) this.mouse.dy -= speed * 0.5 * (1 - y / (m * 0.6));
    else if (y > H - m * 0.6) this.mouse.dy += speed * 0.5 * (1 - (H - y) / (m * 0.6));
  }
  down(code) { return this.keys.has(code); }
  hit(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); this.mouse.dx = this.mouse.dy = 0; this.mouse.leftPressed = false; }
}
