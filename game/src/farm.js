// farm.js — the FarmScene class: everything that is not an actor. drawBackdrop paints the dusk sky,
// the low sun, the god rays, the hills, the barn with its lit windows and the treeline; drawArena
// paints the field itself, the dirt lane scrolling under the bird, the side fences, the corn rows and
// the dust drifting through the light. Both are paths only.

const TAU = Math.PI * 2;

export class FarmScene {
  constructor(view) {
    this.view = view;
    this.scroll = 0;
    this.time = 0;
    this.dust = [];
    this.stars = [];
    this.seed = 5150;
    for (let i = 0; i < 26; i++) {
      this.stars.push({ x: this.rand() * view.w, y: 12 + this.rand() * (view.horizon - 60), r: 0.7 + this.rand() * 1.5 });
    }
    for (let i = 0; i < 64; i++) this.dust.push(this.makeDust(true));
  }

  rand() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  makeDust(anywhere) {
    const view = this.view;
    return {
      x: this.rand() * view.w,
      y: anywhere ? this.rand() * view.h : view.h + 10,
      vx: (this.rand() - 0.5) * 14,
      vy: -6 - this.rand() * 22,
      r: 1 + this.rand() * 2.6,
      alpha: 0.12 + this.rand() * 0.4,
    };
  }

  /** Scrolls the ground and drifts the dust. `speed` is the field's scroll in pixels a second. */
  update(dt, speed, t) {
    this.scroll += speed * dt;
    this.time = t;
    for (const mote of this.dust) {
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      if (mote.y < this.view.horizon - 10 || mote.x < -20 || mote.x > this.view.w + 20) {
        Object.assign(mote, this.makeDust(false));
      }
    }
  }

  /** The sky and everything on the horizon. `mode` tints the hour: dusk, or dawn once escaped. */
  drawBackdrop(ctx, t, mode = 'dusk') {
    const view = this.view;
    const horizon = view.horizon;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon + 30);
    if (mode === 'dawn') {
      sky.addColorStop(0, '#2a2b52');
      sky.addColorStop(0.4, '#71538a');
      sky.addColorStop(0.72, '#d98c74');
      sky.addColorStop(1, '#ffd39a');
    } else {
      sky.addColorStop(0, '#170d28');
      sky.addColorStop(0.38, '#3b1c47');
      sky.addColorStop(0.66, '#85394a');
      sky.addColorStop(0.86, '#cf6238');
      sky.addColorStop(1, '#f4a259');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, view.w, horizon + 34);

    // Stars, fading out toward the glow on the horizon.
    for (const star of this.stars) {
      const fade = 1 - star.y / horizon;
      ctx.fillStyle = `rgba(255, 246, 232, ${0.16 + fade * 0.5})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, TAU);
      ctx.fill();
    }

    // The sun sitting on the hill line.
    const sunX = 948;
    const sunY = horizon - 26;
    const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 260);
    glow.addColorStop(0, mode === 'dawn' ? 'rgba(255, 240, 196, 0.95)' : 'rgba(255, 196, 120, 0.9)');
    glow.addColorStop(0.35, mode === 'dawn' ? 'rgba(255, 206, 150, 0.4)' : 'rgba(255, 138, 74, 0.34)');
    glow.addColorStop(1, 'rgba(255, 120, 60, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 260, 0, TAU);
    ctx.fill();
    ctx.fillStyle = mode === 'dawn' ? '#ffeec4' : '#ffd08a';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 42, 0, TAU);
    ctx.fill();

    // God rays: slow wedges of light leaning down-left from the sun.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sway = Math.sin(t * 0.22) * 0.05 + Math.sin(t * 0.07) * 0.03;
    for (let i = 0; i < 7; i++) {
      const angle = -2.35 + i * 0.16 + sway;
      const width = 0.035 + (i % 3) * 0.012;
      const length = 620 + (i % 4) * 70;
      const ray = ctx.createLinearGradient(sunX, sunY, sunX + Math.cos(angle) * length, sunY + Math.sin(angle) * length);
      ray.addColorStop(0, mode === 'dawn' ? 'rgba(255, 232, 186, 0.16)' : 'rgba(255, 176, 108, 0.14)');
      ray.addColorStop(0.6, 'rgba(255, 150, 90, 0.05)');
      ray.addColorStop(1, 'rgba(255, 150, 90, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(sunX, sunY);
      ctx.lineTo(sunX + Math.cos(angle - width) * length, sunY + Math.sin(angle - width) * length);
      ctx.lineTo(sunX + Math.cos(angle + width) * length, sunY + Math.sin(angle + width) * length);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Three ridges of hills, each darker than the one behind it.
    this.drawRidge(ctx, horizon + 6, 44, '#4a2547', 0.9);
    this.drawRidge(ctx, horizon + 22, 30, '#31182f', 1.6);
    this.drawRidge(ctx, horizon + 34, 18, '#1f1020', 2.4);

    this.drawBarn(ctx, 214, horizon + 30);
    this.drawTreeline(ctx, 640, horizon + 30);

    // The field's far edge and the fence along it.
    ctx.fillStyle = '#241019';
    ctx.fillRect(0, horizon + 26, view.w, 22);
    ctx.strokeStyle = 'rgba(255, 196, 138, 0.22)';
    ctx.lineWidth = 2;
    for (let x = 0; x < view.w; x += 26) {
      ctx.beginPath();
      ctx.moveTo(x, horizon + 30);
      ctx.lineTo(x, horizon + 46);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(0, horizon + 34);
    ctx.lineTo(view.w, horizon + 34);
    ctx.stroke();
  }

  /** One ridge of hills: a wavy silhouette across the field of view. */
  drawRidge(ctx, baseY, height, colour, frequency) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(-10, baseY + 40);
    for (let x = -10; x <= this.view.w + 10; x += 20) {
      const y = baseY - Math.sin(x * 0.0045 * frequency + frequency * 3.1) * height * 0.5 - Math.cos(x * 0.011 * frequency) * height * 0.18;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.view.w + 10, baseY + 40);
    ctx.closePath();
    ctx.fill();
  }

  /** The barn: gambrel roof, white trim, a lit window and a silo beside it. */
  drawBarn(ctx, x, y) {
    ctx.save();
    ctx.translate(x, y);
    // Silo first, so the barn overlaps it.
    ctx.fillStyle = '#2a2230';
    ctx.fillRect(96, -78, 34, 78);
    ctx.fillStyle = '#3a2c3a';
    ctx.beginPath();
    ctx.arc(113, -78, 17, Math.PI, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 180, 120, 0.16)';
    ctx.lineWidth = 1.4;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(96, -78 + i * 20);
      ctx.lineTo(130, -78 + i * 20);
      ctx.stroke();
    }

    // Body.
    ctx.fillStyle = '#5d2320';
    ctx.fillRect(-60, -56, 124, 56);
    // Gambrel roof.
    ctx.fillStyle = '#2b1417';
    ctx.beginPath();
    ctx.moveTo(-70, -56);
    ctx.lineTo(-44, -86);
    ctx.lineTo(44, -86);
    ctx.lineTo(70, -56);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 190, 140, 0.24)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // White trim, big door with its X, and two windows of warm light.
    ctx.fillStyle = '#d9c9a8';
    ctx.fillRect(-60, -58, 124, 4);
    ctx.fillRect(-4, -56, 5, 56);
    ctx.fillStyle = '#3a1a18';
    ctx.fillRect(-42, -40, 38, 40);
    ctx.strokeStyle = 'rgba(230, 210, 178, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-42, -40);
    ctx.lineTo(-4, 0);
    ctx.moveTo(-4, -40);
    ctx.lineTo(-42, 0);
    ctx.stroke();
    for (const wx of [16, 38]) {
      const win = ctx.createRadialGradient(wx, -32, 1, wx, -32, 14);
      win.addColorStop(0, 'rgba(255, 214, 132, 0.95)');
      win.addColorStop(1, 'rgba(255, 150, 60, 0.12)');
      ctx.fillStyle = win;
      ctx.fillRect(wx - 7, -39, 14, 14);
    }
    ctx.restore();
  }

  /** A dark treeline running along the horizon to the right of the barn. */
  drawTreeline(ctx, x, y) {
    ctx.fillStyle = '#170c18';
    ctx.beginPath();
    ctx.moveTo(x - 40, y);
    for (let i = 0; i <= 22; i++) {
      const px = x - 40 + i * 28;
      const bump = 18 + Math.sin(i * 1.7) * 10 + Math.cos(i * 0.6) * 6;
      ctx.quadraticCurveTo(px + 7, y - bump, px + 14, y - bump * 0.55);
      ctx.quadraticCurveTo(px + 21, y - bump * 0.2, px + 28, y);
    }
    ctx.lineTo(x + 600, y + 10);
    ctx.lineTo(x - 40, y + 10);
    ctx.closePath();
    ctx.fill();
  }

  /** The field the bird runs on: dirt lane, scrolling rows, side fences, corn rows and dust. */
  drawArena(ctx, t) {
    const view = this.view;
    const horizon = view.horizon + 30;

    const ground = ctx.createLinearGradient(0, horizon, 0, view.h);
    ground.addColorStop(0, '#3c2119');
    ground.addColorStop(0.45, '#2e1813');
    ground.addColorStop(1, '#1b0d0b');
    ctx.fillStyle = ground;
    ctx.fillRect(0, horizon, view.w, view.h - horizon);

    // The lane, wider at the bottom: a pale track with ruts down its middle.
    const lane = ctx.createLinearGradient(0, horizon, 0, view.h);
    lane.addColorStop(0, '#5a3323');
    lane.addColorStop(0.5, '#4a2a1d');
    lane.addColorStop(1, '#3b2016');
    ctx.fillStyle = lane;
    ctx.beginPath();
    ctx.moveTo(view.w * 0.42, horizon);
    ctx.lineTo(view.w * 0.58, horizon);
    ctx.lineTo(view.w * 0.94, view.h);
    ctx.lineTo(view.w * 0.06, view.h);
    ctx.closePath();
    ctx.fill();

    // Ruts and pebbles scrolling toward the player.
    const period = 74;
    const offset = this.scroll % period;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(view.w * 0.42, horizon);
    ctx.lineTo(view.w * 0.58, horizon);
    ctx.lineTo(view.w * 0.94, view.h);
    ctx.lineTo(view.w * 0.06, view.h);
    ctx.closePath();
    ctx.clip();
    for (let i = -1; i < 12; i++) {
      const y = horizon + i * period + offset;
      if (y < horizon || y > view.h) continue;
      const spread = 0.06 + ((y - horizon) / (view.h - horizon)) * 0.4;
      ctx.strokeStyle = 'rgba(255, 206, 158, 0.07)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(view.w * 0.5 - view.w * spread, y);
      ctx.quadraticCurveTo(view.w * 0.5, y + 9, view.w * 0.5 + view.w * spread, y);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(20, 8, 6, 0.35)';
      ctx.beginPath();
      ctx.moveTo(view.w * 0.5 - view.w * spread * 0.55, y + 16);
      ctx.quadraticCurveTo(view.w * 0.5, y + 23, view.w * 0.5 + view.w * spread * 0.55, y + 16);
      ctx.stroke();
      // Stones either side of the track.
      for (let k = 0; k < 3; k++) {
        const px = view.w * 0.5 + ((k - 1) * 0.52 + (i % 2 ? 0.2 : -0.2)) * view.w * spread;
        ctx.fillStyle = 'rgba(214, 176, 132, 0.16)';
        ctx.beginPath();
        ctx.ellipse(px, y + 26 + k * 9, 4 + (i % 3), 2.6, 0, 0, TAU);
        ctx.fill();
      }
    }
    ctx.restore();

    this.drawFence(ctx, view.left - 34, t, -1);
    this.drawFence(ctx, view.right + 34, t, 1);
    this.drawCornRows(ctx);

    // Dust motes, in among the light.
    for (const mote of this.dust) {
      ctx.fillStyle = `rgba(255, 208, 156, ${mote.alpha})`;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, mote.r, 0, TAU);
      ctx.fill();
    }

    // A soft edge so the eye keeps to the lane.
    const edge = ctx.createLinearGradient(0, 0, view.w, 0);
    edge.addColorStop(0, 'rgba(10, 5, 8, 0.55)');
    edge.addColorStop(0.12, 'rgba(10, 5, 8, 0)');
    edge.addColorStop(0.88, 'rgba(10, 5, 8, 0)');
    edge.addColorStop(1, 'rgba(10, 5, 8, 0.55)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, horizon, view.w, view.h - horizon);
  }

  /** A post-and-rail fence running down one side of the lane, scrolling with the ground. */
  drawFence(ctx, x, t, side) {
    const view = this.view;
    const spacing = 96;
    const offset = this.scroll % spacing;
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 14, 10, 0.9)';
    ctx.lineWidth = 5;
    for (let i = -1; i < 9; i++) {
      const y = this.view.horizon + 40 + i * spacing - offset;
      if (y < this.view.horizon + 20) continue;
      ctx.fillStyle = i % 2 ? '#4a2c1a' : '#553320';
      ctx.fillRect(x - 5, y, 10, 46);
      ctx.fillStyle = 'rgba(255, 200, 150, 0.12)';
      ctx.fillRect(x - 5, y, 3, 46);
    }
    ctx.strokeStyle = 'rgba(92, 58, 34, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + side * 6, view.horizon + 20);
    ctx.lineTo(x + side * 6, view.h);
    ctx.stroke();
    ctx.restore();
  }

  /** Rows of dry corn standing at both edges, taller in the foreground. */
  drawCornRows(ctx) {
    const spacing = 88;
    const offset = this.scroll % spacing;
    const columns = [
      { x: 24, side: -1 }, { x: 56, side: -1 },
      { x: 1224, side: 1 }, { x: 1256, side: 1 },
    ];
    for (const column of columns) {
      for (let i = -1; i < 10; i++) {
        const y = this.view.horizon + 30 + i * spacing - offset;
        if (y < this.view.horizon + 10 || y > this.view.h + 60) continue;
        const depth = (y - this.view.horizon) / (this.view.h - this.view.horizon);
        const height = 70 + depth * 90;
        this.drawStalk(ctx, column.x + Math.sin(i * 2.3 + column.x) * 10, y, height, depth);
      }
    }
  }

  /** One corn stalk: a dry stem, drooping leaves and a ragged tassel. */
  drawStalk(ctx, x, y, height, depth) {
    ctx.save();
    ctx.translate(x, y);
    const sway = Math.sin(this.time * 1.4 + x * 0.05) * 3;
    ctx.strokeStyle = `rgba(126, 120, 62, ${0.55 + depth * 0.3})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway, -height * 0.5, sway * 1.6, -height);
    ctx.stroke();
    ctx.fillStyle = `rgba(104, 100, 52, ${0.5 + depth * 0.34})`;
    for (let i = 0; i < 4; i++) {
      const ly = -height * (0.28 + i * 0.17);
      const dir = i % 2 === 0 ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(sway * 0.6, ly);
      ctx.quadraticCurveTo(dir * 22, ly - 6, dir * 34, ly + 16);
      ctx.quadraticCurveTo(dir * 18, ly + 8, sway * 0.6, ly + 4);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(196, 168, 96, 0.6)';
    ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(sway * 1.6, -height);
      ctx.lineTo(sway * 1.6 + i * 5, -height - 14 + Math.abs(i) * 3);
      ctx.stroke();
    }
    ctx.restore();
  }
}
