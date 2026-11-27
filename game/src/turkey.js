// turkey.js — the Turkey class: the bird the player drives. It runs at a steady clip, spends stamina
// on a short dash that has a cooldown, and is drawn entirely from paths: a fanned bronze tail, a red
// wattle and snood, orange legs. It holds no lives of its own (the run does); hurt() only starts the
// invulnerable frames that stop one knife from taking two hearts.

const RUN_SPEED = 320;
const VERTICAL = 0.62;
const DASH_SPEED = 880;
const DASH_TIME = 0.2;
const DASH_COOLDOWN = 0.8;
const DASH_COST = 34;
const STAMINA_REGEN = 24;
const HURT_FRAMES = 1.6;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class Turkey {
  constructor(x = 640, y = 540) {
    this.r = 30;
    this.maxStamina = 100;
    this.dust = [];
    this.seed = 12345;
    this.reset(x, y);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.stamina = this.maxStamina;
    this.dashTime = 0;
    this.dashCooldown = 0;
    this.invuln = 0;
    this.bob = 0;
    this.lean = 0;
    this.moving = false;
    this.dashDir = { x: 0, y: -1 };
    this.dust.length = 0;
  }

  get dashing() {
    return this.dashTime > 0;
  }

  get canDash() {
    return this.stamina >= DASH_COST && this.dashCooldown <= 0 && !this.dashing;
  }

  /** A cheap deterministic 0..1, so a dash's dust is the same on every machine. */
  rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** The direction the keys are pushing, or straight ahead when the bird is standing still. */
  runDirection(input) {
    const axis = input.axis();
    if (axis.x === 0 && axis.y === 0) return { x: 0, y: -1 };
    const len = Math.hypot(axis.x, axis.y) || 1;
    return { x: axis.x / len, y: axis.y / len };
  }

  /** Spends stamina on a burst toward (dx, dy). False when the dash is still cooling down. */
  dash(dx, dy) {
    if (!this.canDash) return false;
    const len = Math.hypot(dx, dy) || 1;
    this.dashDir = { x: dx / len, y: dy / len };
    this.dashTime = DASH_TIME;
    this.dashCooldown = DASH_COOLDOWN;
    this.stamina = Math.max(0, this.stamina - DASH_COST);
    for (let i = 0; i < 7; i++) {
      this.dust.push({
        x: this.x - this.dashDir.x * 16 + (this.rand() - 0.5) * 26,
        y: this.y - this.dashDir.y * 10 + (this.rand() - 0.5) * 20,
        life: 0.45,
        r: 4 + this.rand() * 7,
        drift: (this.rand() - 0.5) * 40,
      });
    }
    return true;
  }

  update(dt, input, view) {
    this.invuln = Math.max(0, this.invuln - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);

    const axis = input.axis();
    this.moving = axis.x !== 0 || axis.y !== 0;

    if (this.dashing) {
      this.dashTime -= dt;
      this.x += this.dashDir.x * DASH_SPEED * dt;
      this.y += this.dashDir.y * DASH_SPEED * VERTICAL * 1.5 * dt;
      this.vx = this.dashDir.x * DASH_SPEED;
      this.vy = this.dashDir.y * DASH_SPEED;
    } else {
      const targetX = axis.x * RUN_SPEED;
      const targetY = axis.y * RUN_SPEED * VERTICAL;
      const k = Math.min(1, dt * 12);
      this.vx += (targetX - this.vx) * k;
      this.vy += (targetY - this.vy) * k;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
    }

    if (!this.dashing && this.dashCooldown <= 0 && this.stamina < this.maxStamina) {
      this.stamina = Math.min(this.maxStamina, this.stamina + STAMINA_REGEN * dt);
    }

    this.x = clamp(this.x, view.left + 40, view.right - 40);
    this.y = clamp(this.y, view.top + 24, view.bottom - 8);

    const wanted = clamp(this.vx / 900, -0.26, 0.26);
    this.lean += (wanted - this.lean) * Math.min(1, dt * 9);
    this.bob += dt * (this.moving || this.dashing ? 15 : 5);

    for (const puff of this.dust) {
      puff.life -= dt;
      puff.x += puff.drift * dt;
      puff.y += 26 * dt;
      puff.r += 16 * dt;
    }
    this.dust = this.dust.filter((puff) => puff.life > 0);
  }

  /** Takes the hit: the run loses a life, the bird blinks through the invulnerable frames. */
  hurt() {
    this.invuln = HURT_FRAMES;
    this.dashTime = 0;
  }

  /** Adds stamina from a corn kernel, without going over the bar. */
  feed(amount) {
    this.stamina = Math.min(this.maxStamina, this.stamina + amount);
  }

  draw(ctx, t) {
    this.drawAt(ctx, this.x, this.y, 1.05, t, { bob: Math.sin(this.bob) * 2.2, invuln: this.invuln });
  }

  /**
   * Draws the bird with its origin at the body's centre, facing up the field. `scale` 1 is the
   * play size; the title screen uses about 2.4.
   */
  drawAt(ctx, x, y, scale, t, opts = {}) {
    const invuln = opts.invuln ?? 0;
    const blink = invuln > 0 ? 0.45 + 0.55 * Math.abs(Math.sin(t * 26)) : 1;
    const bob = opts.bob ?? Math.sin(t * 5) * 1.5;
    const fan = opts.fan ?? 1;

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha *= blink;

    // Shadow on the dirt, and the dust the dash kicked up.
    ctx.fillStyle = 'rgba(8, 4, 2, 0.38)';
    ctx.beginPath();
    ctx.ellipse(2, 30 * scale, 34 * scale, 12 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const puff of this.dust) {
      ctx.fillStyle = `rgba(214, 186, 142, ${0.22 * puff.life * 2})`;
      ctx.beginPath();
      ctx.arc((puff.x - this.x) * scale, (puff.y - this.y) * scale, puff.r * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.translate(0, bob);
    ctx.scale(scale, scale);
    ctx.rotate(this.lean);

    // The fan: seven stiff bronze feathers spread behind the bird, tipped cream.
    ctx.save();
    ctx.translate(0, 6);
    for (let i = -3; i <= 3; i++) {
      const angle = i * 0.31 * fan;
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = i % 2 === 0 ? '#8e4a22' : '#b56c34';
      ctx.beginPath();
      ctx.ellipse(0, 27, 8.5, 25, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(42, 18, 6, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#f0dcb4';
      ctx.beginPath();
      ctx.ellipse(0, 44, 6.4, 6.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Legs, walking in step when the bird runs.
    for (const side of [-1, 1]) {
      const step = Math.sin(this.bob + (side > 0 ? Math.PI : 0)) * 4;
      ctx.strokeStyle = '#d9862c';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(side * 10, 4);
      ctx.lineTo(side * 12, 24 + step * 0.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(side * 12, 24 + step * 0.4);
      ctx.lineTo(side * 12 - 7, 30 + step * 0.4);
      ctx.moveTo(side * 12, 24 + step * 0.4);
      ctx.lineTo(side * 12 + 7, 30 + step * 0.4);
      ctx.stroke();
    }

    // Body, bronze with a warm rim.
    const body = ctx.createRadialGradient(-8, -14, 4, 0, -4, 36);
    body.addColorStop(0, '#dda05a');
    body.addColorStop(0.55, '#a4602c');
    body.addColorStop(1, '#65300f');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, -4, 25, 29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(44, 20, 8, 0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Folded wing with three feather lines.
    ctx.fillStyle = '#7b4420';
    ctx.beginPath();
    ctx.ellipse(-13, -8, 9, 16, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240, 214, 172, 0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-18, -16 + i * 7);
      ctx.lineTo(-8, -13 + i * 7);
      ctx.stroke();
    }

    // Neck and the red head, turned a little toward the player.
    ctx.fillStyle = '#a8402c';
    ctx.beginPath();
    ctx.moveTo(-6, -22);
    ctx.quadraticCurveTo(-10, -36, -6, -46);
    ctx.lineTo(6, -46);
    ctx.quadraticCurveTo(9, -34, 6, -22);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#cd5038';
    ctx.beginPath();
    ctx.ellipse(0, -50, 12, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70, 20, 12, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // The blue-grey crown a tom carries, then the beak, the snood over it and the wattle under it.
    ctx.fillStyle = '#6d7db3';
    ctx.beginPath();
    ctx.ellipse(-1, -55, 7.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#eab641';
    ctx.beginPath();
    ctx.moveTo(-4.5, -58);
    ctx.lineTo(0.5, -69);
    ctx.lineTo(5, -57);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(120, 74, 10, 0.7)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = '#cf3a2e';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(2.5, -63);
    ctx.quadraticCurveTo(9, -59, 9.5, -49);
    ctx.stroke();

    ctx.fillStyle = '#cf3a2e';
    ctx.beginPath();
    ctx.ellipse(6.5, -49, 5, 7.2, 0.25, 0, Math.PI * 2);
    ctx.fill();

    // Eye.
    ctx.fillStyle = '#fdf6e8';
    ctx.beginPath();
    ctx.arc(-5.4, -51.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241009';
    ctx.beginPath();
    ctx.arc(-5.8, -51.8, 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
