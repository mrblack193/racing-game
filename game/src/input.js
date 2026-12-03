// Player input: keyboard (arrows / WASD / space), mouse steering
// (point where to go, hold to accelerate) and touch zones.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pointer = { down: false, x: 0, y: 0, brake: false };
    this.touch = { steer: 0, throttle: 0, brake: 0 };
    this.pressedOnce = new Set();
    canvas.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));
    canvas.addEventListener('pointerdown', (e) => this.onPointer(e, true));
    window.addEventListener('pointermove', (e) => this.onPointerMove(e));
    window.addEventListener('pointerup', (e) => this.onPointer(e, false));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  onKey(e, down) {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    if (down) {
      if (!this.keys.has(key)) this.pressedOnce.add(key);
      this.keys.add(key);
    } else {
      this.keys.delete(key);
    }
  }

  onPointer(e, down) {
    this.pointer.down = down;
    this.pointer.x = e.clientX;
    this.pointer.y = e.clientY;
    this.pointer.brake = e.button === 2;
    this.updateTouch(e, down);
  }

  onPointerMove(e) {
    this.pointer.x = e.clientX;
    this.pointer.y = e.clientY;
    if (this.pointer.down) this.updateTouch(e, true);
  }

  updateTouch(e, down) {
    if (e.pointerType !== 'touch') return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (!down) {
      this.touch = { steer: 0, throttle: 0, brake: 0, boost: false };
      return;
    }
    // Top-right corner is the touch nitro button.
    if (e.clientY < h * 0.3 && e.clientX > w * 0.78) this.touch.boost = true;
    if (e.clientY > h * 0.55) {
      if (e.clientX < w * 0.22) this.touch.steer = -1;
      else if (e.clientX < w * 0.44) this.touch.steer = 1;
      else if (e.clientX > w * 0.82) this.touch.brake = 1;
      else this.touch.throttle = 1;
    }
  }

  wasPressed(key) {
    return this.pressedOnce.has(key);
  }

  endFrame() {
    this.pressedOnce.clear();
  }

  // carScreen: the player car's position in screen pixels, so mouse
  // steering can aim relative to it.
  readDriving(carScreen, carHeading) {
    let steer = 0;
    let throttle = 0;
    let brake = 0;
    let handbrake = false;
    let boost = false;
    if (this.keys.has('arrowleft') || this.keys.has('a')) steer -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) steer += 1;
    if (this.keys.has('arrowup') || this.keys.has('w')) throttle = 1;
    if (this.keys.has('arrowdown') || this.keys.has('s')) brake = 1;
    if (this.keys.has(' ')) handbrake = true;
    if (this.keys.has('shift') || this.keys.has('e')) boost = true;
    if (this.pointer.down && carScreen) {
      const dx = this.pointer.x - carScreen.x;
      const dy = this.pointer.y - carScreen.y;
      if (Math.hypot(dx, dy) > 26) {
        let delta = Math.atan2(dy, dx) - carHeading;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        steer = Math.max(-1, Math.min(1, delta * 1.9));
      }
      if (this.pointer.brake) brake = 1; else throttle = Math.max(throttle, 0.92);
    }
    if (this.touch.steer !== 0) steer = this.touch.steer;
    throttle = Math.max(throttle, this.touch.throttle);
    brake = Math.max(brake, this.touch.brake);
    if (this.touch.boost) boost = true;
    return { steer, throttle, brake, handbrake, boost };
  }
}
