// hazards.js — what can end the run. KnifeVolley holds the carving knives: each one spawns at the
// arena edge (or in the farmer's hand), flies at a fixed speed, spins, and drags a fading warning
// trail so the player sees it coming. OvenField holds the ovens: static hazards that glow red and
// vent steam before they scorch, then burn a scorch ring into the dirt for a moment.

const KNIFE_LIFE = 4.2;
const VENT_TIME = 1.2;
const SCORCH_TIME = 1.1;
const COOL_TIME = 0.7;

export class KnifeVolley {
  constructor() {
    this.knives = [];
    this.seed = 991;
  }

  clear() {
    this.knives.length = 0;
  }

  rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** A knife from (x, y) aimed at (tx, ty), dragging a trail of the ground it has already flown. */
  spawnAt(x, y, tx, ty, speed = 430) {
    const dx = tx - x;
    const dy = ty - y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const trail = [];
    for (let i = 10; i >= 1; i--) trail.push({ x: x - ux * i * 30, y: y - uy * i * 30, age: 0 });
    this.knives.push({
      x,
      y,
      vx: ux * speed,
      vy: uy * speed,
      rot: Math.atan2(dy, dx),
      spin: (dx > 0 ? 1 : -1) * (7 + this.rand() * 4),
      age: 0,
      trail,
      dead: false,
    });
  }

  /** A knife thrown in from the side of the field, high or low, aimed at the bird. */
  spawnVolley(view, tx, ty, level) {
    const fromLeft = this.rand() < 0.5;
    const x = fromLeft ? view.left - 30 : view.right + 30;
    const y = view.top + 30 + this.rand() * 220;
    this.spawnAt(x, y, tx + (this.rand() - 0.5) * 120, ty, 400 + Math.min(90, level * 6));
  }

  update(dt, scrollSpeed = 0) {
    for (const knife of this.knives) {
      knife.age += dt;
      knife.x += knife.vx * dt;
      knife.y += (knife.vy + scrollSpeed * 0.25) * dt;
      knife.rot += knife.spin * dt;
      if (knife.age > 0.02 && (knife.trail.length === 0 || knife.age - knife.trail[knife.trail.length - 1].age > 0.045)) {
        knife.trail.push({ x: knife.x, y: knife.y, age: knife.age });
        if (knife.trail.length > 14) knife.trail.shift();
      }
      if (knife.age > KNIFE_LIFE || knife.x < -120 || knife.x > 1400 || knife.y < -140 || knife.y > 860) knife.dead = true;
    }
    this.knives = this.knives.filter((knife) => !knife.dead);
  }

  /** The first knife touching the bird, marked dead so one knife costs one heart. */
  hitTest(turkey) {
    for (const knife of this.knives) {
      if (knife.dead) continue;
      if (Math.hypot(knife.x - turkey.x, knife.y - turkey.y) < 16 + turkey.r) {
        knife.dead = true;
        return knife;
      }
    }
    return null;
  }

  draw(ctx, t) {
    for (const knife of this.knives) {
      // The warning trail: a hot streak where the knife has been, widest at the blade.
      if (knife.trail.length > 1) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let i = 1; i < knife.trail.length; i++) {
          const from = knife.trail[i - 1];
          const to = knife.trail[i];
          const fade = i / knife.trail.length;
          ctx.strokeStyle = `rgba(255, ${120 + Math.round(80 * fade)}, 62, ${0.34 * fade})`;
          ctx.lineWidth = 1.5 + fade * 8;
          ctx.beginPath();
          ctx.moveTo(from.x, from.y);
          ctx.lineTo(to.x, to.y);
          ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(knife.x, knife.y);
      ctx.rotate(knife.rot);
      // Blade, glowing so it reads against a busy field.
      ctx.shadowColor = 'rgba(255, 186, 120, 0.95)';
      ctx.shadowBlur = 16;
      const steel = ctx.createLinearGradient(-16, -5, 12, 5);
      steel.addColorStop(0, '#f6f9ff');
      steel.addColorStop(0.5, '#c9d3df');
      steel.addColorStop(1, '#7d8894');
      ctx.fillStyle = steel;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(2, -5.5);
      ctx.lineTo(-8, -4);
      ctx.lineTo(-8, 4);
      ctx.lineTo(2, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(30, 36, 44, 0.8)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      // Handle and bolster.
      ctx.fillStyle = '#4a2b16';
      ctx.beginPath();
      ctx.roundRect(-20, -3.6, 13, 7.2, 3);
      ctx.fill();
      ctx.fillStyle = '#c9a24a';
      ctx.fillRect(-9, -4.2, 2.4, 8.4);
      ctx.restore();
    }
  }
}

export class OvenField {
  constructor() {
    this.ovens = [];
    this.seed = 7717;
    this.spawnTimer = 1.6;
  }

  clear() {
    this.ovens.length = 0;
    this.spawnTimer = 1.6;
  }

  rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** Puts an oven on the field at (x, y); size is its footprint in pixels. */
  spawn(x, y, size = 96) {
    const oven = {
      x,
      y,
      size,
      phase: 'vent',
      timer: VENT_TIME,
      heat: 0,
      puffs: [],
      seed: Math.floor(this.rand() * 100000) + 13,
    };
    this.ovens.push(oven);
    return oven;
  }

  update(dt, scrollSpeed, view, level) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(1.1, 2.5 - level * 0.07) * (0.85 + this.rand() * 0.5);
      this.spawn(view.left + 90 + this.rand() * (view.right - view.left - 180), view.top - 40, 82 + this.rand() * 40);
    }
    for (const oven of this.ovens) {
      oven.y += scrollSpeed * dt * 0.94;
      oven.timer -= dt;
      if (oven.phase === 'vent') {
        oven.heat = Math.min(1, 1 - oven.timer / VENT_TIME);
        oven.seed = (oven.seed * 16807) % 2147483647;
        if (Math.random() < 0.5) {
          oven.puffs.push({
            x: (oven.seed / 2147483647 - 0.5) * oven.size * 0.5,
            y: -oven.size * 0.62,
            r: 5 + (oven.seed % 7),
            life: 0.8,
          });
        }
        if (oven.timer <= 0) {
          oven.phase = 'scorch';
          oven.timer = SCORCH_TIME;
        }
      } else if (oven.phase === 'scorch') {
        oven.heat = 1;
        if (oven.timer <= 0) {
          oven.phase = 'cool';
          oven.timer = COOL_TIME;
        }
      } else {
        oven.heat = Math.max(0, oven.timer / COOL_TIME) * 0.45;
        if (oven.timer <= 0) oven.dead = true;
      }
      for (const puff of oven.puffs) {
        puff.life -= dt;
        puff.y -= 34 * dt;
        puff.r += 12 * dt;
        puff.x += Math.sin(puff.life * 8) * 8 * dt;
      }
      oven.puffs = oven.puffs.filter((puff) => puff.life > 0);
      if (oven.y > view.bottom + 160) oven.dead = true;
    }
    this.ovens = this.ovens.filter((oven) => !oven.dead);
  }

  /** True while the bird stands in a scorching oven's ring. */
  hitTest(turkey) {
    for (const oven of this.ovens) {
      if (oven.phase !== 'scorch') continue;
      const radius = oven.size * 0.62;
      if (Math.hypot(oven.x - turkey.x, (oven.y - turkey.y) * 1.15) < radius + turkey.r * 0.6) return oven;
    }
    return null;
  }

  draw(ctx, t) {
    for (const oven of this.ovens) this.drawOne(ctx, t, oven);
  }

  /** One oven: the scorch ring on the ground, then the iron body, the door and the steam. */
  drawOne(ctx, t, oven) {
    const s = oven.size;
    const heat = oven.heat;

    // Scorch ring, brightest while it burns.
    const ringAlpha = 0.12 + heat * 0.5;
    const ring = ctx.createRadialGradient(oven.x, oven.y + s * 0.32, s * 0.1, oven.x, oven.y + s * 0.32, s * 0.78);
    ring.addColorStop(0, `rgba(255, 96, 32, ${ringAlpha})`);
    ring.addColorStop(0.6, `rgba(190, 40, 12, ${ringAlpha * 0.5})`);
    ring.addColorStop(1, 'rgba(120, 20, 8, 0)');
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.ellipse(oven.x, oven.y + s * 0.32, s * 0.8, s * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(oven.x, oven.y);

    // Legs and body of a cast-iron range.
    ctx.fillStyle = '#221c1b';
    ctx.fillRect(-s * 0.34, s * 0.2, s * 0.1, s * 0.22);
    ctx.fillRect(s * 0.24, s * 0.2, s * 0.1, s * 0.22);
    const iron = ctx.createLinearGradient(-s * 0.5, -s * 0.5, s * 0.5, s * 0.4);
    iron.addColorStop(0, '#3c3433');
    iron.addColorStop(0.55, '#241f1f');
    iron.addColorStop(1, '#151112');
    ctx.fillStyle = iron;
    ctx.beginPath();
    ctx.roundRect(-s * 0.46, -s * 0.52, s * 0.92, s * 0.78, s * 0.08);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 176, 108, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Stove top plate and the chimney behind.
    ctx.fillStyle = '#2c2524';
    ctx.beginPath();
    ctx.roundRect(-s * 0.48, -s * 0.58, s * 0.96, s * 0.1, s * 0.04);
    ctx.fill();
    ctx.fillStyle = '#1d1818';
    ctx.fillRect(s * 0.24, -s * 0.86, s * 0.16, s * 0.3);

    // The door: a window of fire that reddens as the oven heats.
    const doorGlow = 0.25 + heat * 0.75;
    ctx.fillStyle = '#120d0d';
    ctx.beginPath();
    ctx.roundRect(-s * 0.3, -s * 0.36, s * 0.6, s * 0.44, s * 0.05);
    ctx.fill();
    const fire = ctx.createRadialGradient(0, -s * 0.14, 2, 0, -s * 0.14, s * 0.36);
    fire.addColorStop(0, `rgba(255, 226, 150, ${doorGlow})`);
    fire.addColorStop(0.35, `rgba(255, 132, 40, ${doorGlow})`);
    fire.addColorStop(1, `rgba(140, 24, 6, ${doorGlow * 0.7})`);
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.roundRect(-s * 0.24, -s * 0.31, s * 0.48, s * 0.34, s * 0.04);
    ctx.fill();
    // Two grate bars across the fire.
    ctx.strokeStyle = 'rgba(20, 12, 10, 0.7)';
    ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * s * 0.14, -s * 0.3);
      ctx.lineTo(i * s * 0.14, -s * 0.0);
      ctx.stroke();
    }
    // Handle.
    ctx.fillStyle = '#c9a24a';
    ctx.fillRect(-s * 0.06, -s * 0.04, s * 0.12, s * 0.03);

    // Steam during the vent, the warning before the scorch.
    for (const puff of oven.puffs) {
      ctx.fillStyle = `rgba(236, 230, 224, ${0.3 * puff.life})`;
      ctx.beginPath();
      ctx.arc(puff.x, puff.y, puff.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (heat > 0.1) {
      ctx.strokeStyle = `rgba(255, 92, 40, ${0.35 * heat})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.3, s * (0.5 + 0.06 * Math.sin(t * 6)), s * (0.22 + 0.03 * Math.sin(t * 6)), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }
}
