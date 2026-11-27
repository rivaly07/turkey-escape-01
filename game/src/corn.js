// corn.js — the CornField class: the kernels scattered down the lane. Each one is worth points and a
// mouthful of dash stamina, which is what keeps the escape possible. Drawn as golden kernels with a
// kernel shine and a dry husk leaf.

export class CornField {
  constructor() {
    this.kernels = [];
    this.seed = 2711;
    this.spawnTimer = 0.45;
  }

  clear() {
    this.kernels.length = 0;
    this.spawnTimer = 0.45;
  }

  rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  /** Drops one kernel at (x, y). */
  spawn(x, y) {
    this.kernels.push({ x, y, spin: (this.rand() - 0.5) * 3, bob: this.rand() * 6.28, life: 9 });
    return this.kernels[this.kernels.length - 1];
  }

  update(dt, scrollSpeed, view, level = 1) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.24, 0.62 - level * 0.02) * (0.7 + this.rand() * 0.8);
      this.spawn(view.left + 60 + this.rand() * (view.right - view.left - 120), view.top - 20);
    }
    for (const kernel of this.kernels) {
      kernel.y += scrollSpeed * dt * 1.08;
      kernel.bob += dt * 3;
      kernel.spin += dt;
      kernel.life -= dt;
    }
    this.kernels = this.kernels.filter((kernel) => kernel.life > 0 && kernel.y < view.bottom + 80);
  }

  /** Eats every kernel the bird touches; returns how many (each one is a fixed score and stamina). */
  collect(turkey) {
    let eaten = 0;
    for (const kernel of this.kernels) {
      if (kernel.life <= 0) continue;
      if (Math.hypot(kernel.x - turkey.x, kernel.y - turkey.y) < 26 + turkey.r * 0.7) {
        kernel.life = 0;
        eaten++;
      }
    }
    if (eaten > 0) this.kernels = this.kernels.filter((kernel) => kernel.life > 0);
    return eaten;
  }

  draw(ctx, t) {
    for (const kernel of this.kernels) {
      const bob = Math.sin(kernel.bob) * 3;
      const fade = kernel.life < 1 ? kernel.life : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(kernel.x, kernel.y + bob);
      // A warm halo so a kernel reads against the dirt.
      const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
      halo.addColorStop(0, 'rgba(255, 208, 96, 0.34)');
      halo.addColorStop(1, 'rgba(255, 190, 70, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(Math.sin(kernel.spin) * 0.25);
      // Dry husk leaf behind the cob.
      ctx.fillStyle = '#9aa64a';
      ctx.beginPath();
      ctx.ellipse(-7, 6, 12, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // The cob: a golden ear with kernel rows.
      const cob = ctx.createLinearGradient(-11, -14, 11, 12);
      cob.addColorStop(0, '#ffe89a');
      cob.addColorStop(0.5, '#f5c143');
      cob.addColorStop(1, '#c98a1f');
      ctx.fillStyle = cob;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 15, 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(120, 74, 10, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 214, 0.85)';
      for (let row = -2; row <= 2; row++) {
        for (let col = -1; col <= 1; col++) {
          ctx.beginPath();
          ctx.arc(col * 4.6 + row * 0.8, row * 5, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}
