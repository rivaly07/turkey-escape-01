// farmer.js — the Farmer class: the man with the pitchfork who wants the bird in the oven. He closes
// in from behind with a seek that overshoots and corrects (so he weaves instead of tracking like a
// missile), lunges every few seconds, and throws a carving knife on a timer after a short wind-up.
// Drawn from paths: straw hat, plaid shirt, denim overalls, a steel pitchfork.

const THROW_WINDUP = 0.5;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class Farmer {
  constructor(x = 640, y = 712) {
    this.r = 34;
    this.reset(x, y);
  }

  reset(x, y) {
    this.x = x;
    this.y = y;
    this.gap = 190;
    this.phase = 0;
    this.lunge = 0;
    this.throwTimer = 1.9;
    this.arming = 0;
    this.hitTimer = 0;
    this.throwSeed = 4021;
  }

  rand() {
    this.throwSeed = (this.throwSeed * 16807) % 2147483647;
    return this.throwSeed / 2147483647;
  }

  /** Where the knife leaves his hand. */
  handPos() {
    return { x: this.x + 24, y: this.y - 46 };
  }

  /**
   * Chases the bird for one step and reports whether a knife left his hand this step.
   * @param {number} level the run's level, which shortens his patience and his wind-up
   */
  update(dt, turkey, level, view) {
    this.phase += dt;
    this.lunge = Math.max(0, this.lunge - dt);

    // He aims past the bird a little and swings back: that overshoot is what makes him wobble.
    const overshoot = Math.sin(this.phase * 1.9) * 46 + Math.sin(this.phase * 0.63 + 1.1) * 26;
    const targetX = turkey.x + overshoot;
    this.x += (targetX - this.x) * Math.min(1, dt * 2.1);
    this.x = clamp(this.x, view.left + 20, view.right - 20);

    // The gap he keeps behind the bird: tighter every level, with a lunge now and then.
    const wantedGap = clamp(150 - level * 4, 96, 168) - (this.lunge > 0 ? 34 : 0);
    this.gap += (wantedGap + Math.sin(this.phase * 1.3) * 12 - this.gap) * Math.min(1, dt * 1.6);
    this.y += (turkey.y + this.gap - this.y) * Math.min(1, dt * 3.4);

    if (this.arming > 0) {
      this.arming -= dt;
      if (this.arming <= 0) {
        this.arming = 0;
        this.throwTimer = clamp(2.0 - level * 0.08, 0.85, 2.0) * (0.85 + this.rand() * 0.4);
        return true;
      }
    } else {
      this.throwTimer -= dt;
      if (this.throwTimer <= 0) {
        this.arming = THROW_WINDUP;
        this.lunge = 0.55;
      }
    }
    return false;
  }

  /** Catches the bird: the pitchfork reaches a bit further than his body does. */
  touches(turkey) {
    return Math.hypot(this.x - turkey.x, (this.y - 16 - turkey.y) * 0.85) < this.r + turkey.r - 8;
  }

  draw(ctx, t) {
    this.drawAt(ctx, this.x, this.y, 1, t, { arming: this.arming });
  }

  /** Draws him with his origin at his boots, facing up the field after the bird. */
  drawAt(ctx, x, y, scale, t, opts = {}) {
    const armUp = opts.arming != null && opts.arming > 0;
    const bob = Math.sin(t * 6.2) * 2;

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    ctx.fillStyle = 'rgba(8, 4, 2, 0.4)';
    ctx.beginPath();
    ctx.ellipse(2, 2, 30, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots and denim legs.
    ctx.fillStyle = '#3f4a2c';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(side * 12, -2, 11, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3d5a7c';
    ctx.beginPath();
    ctx.roundRect(-19, -44, 15, 42, 5);
    ctx.roundRect(4, -44, 15, 42, 5);
    ctx.fill();

    // Plaid shirt, a shade darker at the sides.
    const shirt = ctx.createLinearGradient(-26, -92, 26, -44);
    shirt.addColorStop(0, '#b8462f');
    shirt.addColorStop(1, '#8f2f22');
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.moveTo(-24, -44);
    ctx.quadraticCurveTo(-30, -80, -16, -94);
    ctx.lineTo(16, -94);
    ctx.quadraticCurveTo(30, -80, 24, -44);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(60, 16, 10, 0.55)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-22 + i * 2, -60 - i * 10);
      ctx.lineTo(22 - i * 2, -60 - i * 10);
      ctx.stroke();
    }

    // Overalls bib and straps.
    ctx.fillStyle = '#33506f';
    ctx.beginPath();
    ctx.moveTo(-14, -50);
    ctx.lineTo(-12, -84);
    ctx.lineTo(12, -84);
    ctx.lineTo(14, -50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#33506f';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-12, -84);
    ctx.lineTo(-19, -92);
    ctx.moveTo(12, -84);
    ctx.lineTo(19, -92);
    ctx.stroke();
    ctx.fillStyle = '#d8b25e';
    ctx.beginPath();
    ctx.arc(-7, -74, 2.2, 0, Math.PI * 2);
    ctx.arc(7, -74, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Arms: the left one reaching for the bird, the right one raising the pitchfork.
    ctx.strokeStyle = '#a83e2b';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-20, -86);
    ctx.lineTo(-32, -66);
    ctx.lineTo(-26, -48);
    ctx.stroke();

    const armLift = armUp ? -22 : -6;
    ctx.beginPath();
    ctx.moveTo(20, -86);
    ctx.lineTo(30, -74 + armLift * 0.4);
    ctx.lineTo(26, -56 + armLift);
    ctx.stroke();

    // The pitchfork: a worn handle and three steel tines.
    const forkX = 26;
    const forkTop = -108 + armLift * 0.5;
    ctx.strokeStyle = '#8a5a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(forkX, -50 + armLift);
    ctx.lineTo(forkX + 8, forkTop);
    ctx.stroke();
    ctx.strokeStyle = '#cfd6de';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(forkX + 8, forkTop + 2);
    ctx.lineTo(forkX + 8, forkTop - 16);
    ctx.moveTo(forkX + 1, forkTop - 2);
    ctx.quadraticCurveTo(forkX - 4, forkTop - 12, forkX - 2, forkTop - 20);
    ctx.moveTo(forkX + 15, forkTop - 2);
    ctx.quadraticCurveTo(forkX + 20, forkTop - 12, forkX + 18, forkTop - 20);
    ctx.stroke();
    ctx.strokeStyle = '#9aa4b0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(forkX + 1, forkTop + 4);
    ctx.lineTo(forkX + 15, forkTop + 4);
    ctx.stroke();

    // Head: stubbled jaw, angry brows.
    ctx.fillStyle = '#d99a68';
    ctx.beginPath();
    ctx.ellipse(0, -104, 13, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(80, 40, 18, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = '#5c3a22';
    ctx.beginPath();
    ctx.ellipse(-5, -106, 1.8, 2.4, 0, 0, Math.PI * 2);
    ctx.ellipse(5, -106, 1.8, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a2c17';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8, -111);
    ctx.lineTo(-2, -109);
    ctx.moveTo(8, -111);
    ctx.lineTo(2, -109);
    ctx.stroke();
    ctx.strokeStyle = '#7a3a2a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4, -99);
    ctx.quadraticCurveTo(0, -97, 4, -99);
    ctx.stroke();

    // Straw hat: brim, crown, hatband and a straw highlight.
    ctx.fillStyle = '#d9b667';
    ctx.beginPath();
    ctx.ellipse(0, -114, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a8853f';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e6c579';
    ctx.beginPath();
    ctx.moveTo(-14, -114);
    ctx.quadraticCurveTo(-12, -134, 0, -134);
    ctx.quadraticCurveTo(12, -134, 14, -114);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b08f47';
    ctx.stroke();
    ctx.fillStyle = '#8d3d2a';
    ctx.fillRect(-14.5, -120, 29, 4.5);

    ctx.restore();
  }
}
