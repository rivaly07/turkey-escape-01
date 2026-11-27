// hud.js — drawHud(ctx, state): the strip across the top of the play frame. Score, the distance run
// in metres, three hearts for the lives left, the dash bar with its cooldown, and the level badge
// that names the zone of the farm the bird has reached. Pure drawing: it reads the state it is given.

const CREAM = '#f8e9c9';
const AMBER = '#ffa24d';
const DIM = 'rgba(248, 233, 201, 0.55)';

/** A vector heart, filled or just an outline, for the lives. */
function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.32);
  ctx.bezierCurveTo(-size * 0.5, -size * 0.28, -size * 0.86, size * 0.3, 0, size * 0.95);
  ctx.bezierCurveTo(size * 0.86, size * 0.3, size * 0.5, -size * 0.28, 0, size * 0.32);
  ctx.closePath();
  if (filled) {
    const glow = ctx.createLinearGradient(0, -size * 0.4, 0, size);
    glow.addColorStop(0, '#ff8f6b');
    glow.addColorStop(1, '#d8321f');
    ctx.fillStyle = glow;
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 10, 8, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 236, 214, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-size * 0.3, -size * 0.02, size * 0.14, size * 0.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(255, 140, 110, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  ctx.restore();
}

/** A small caption over a value. */
function caption(ctx, text, x, y) {
  ctx.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = DIM;
  ctx.textAlign = 'left';
  ctx.fillText(text, x, y);
}

export function drawHud(ctx, state) {
  const { score, distance, lives, stamina, maxStamina, level, zoneName, target } = state;

  // The panel, dark at the top and gone by the time it reaches the field.
  const panel = ctx.createLinearGradient(0, 0, 0, 108);
  panel.addColorStop(0, 'rgba(9, 5, 8, 0.9)');
  panel.addColorStop(0.72, 'rgba(9, 5, 8, 0.55)');
  panel.addColorStop(1, 'rgba(9, 5, 8, 0)');
  ctx.fillStyle = panel;
  ctx.fillRect(0, 0, 1280, 108);
  ctx.fillStyle = 'rgba(255, 154, 72, 0.45)';
  ctx.fillRect(0, 86, 1280, 2);

  // The run's progress toward the road out, as a thin strip along the very top.
  const progress = Math.min(1, distance / target);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.fillRect(0, 0, 1280, 5);
  const bar = ctx.createLinearGradient(0, 0, 1280, 0);
  bar.addColorStop(0, '#ff7a3c');
  bar.addColorStop(1, '#ffd27a');
  ctx.fillStyle = bar;
  ctx.fillRect(0, 0, 1280 * progress, 5);

  // SCORE
  caption(ctx, 'SCORE', 44, 32);
  ctx.font = '700 34px "Courier New", ui-monospace, monospace';
  ctx.fillStyle = CREAM;
  ctx.textAlign = 'left';
  ctx.fillText(String(Math.round(score)).padStart(6, '0'), 42, 68);

  // DISTANCE
  caption(ctx, 'DISTANCE', 268, 32);
  ctx.font = '700 34px "Courier New", ui-monospace, monospace';
  ctx.fillStyle = CREAM;
  ctx.fillText(`${Math.round(distance)} m`, 266, 68);

  // LIVES
  caption(ctx, 'LIVES', 482, 32);
  for (let i = 0; i < 3; i++) heart(ctx, 494 + i * 42, 44, 28, i < lives);

  // DASH BAR
  caption(ctx, 'DASH', 640, 32);
  const barX = 638;
  const barY = 48;
  const barW = 168;
  const barH = 16;
  ctx.fillStyle = 'rgba(12, 8, 10, 0.85)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 200, 150, 0.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  const fill = Math.max(0, Math.min(1, stamina / maxStamina));
  const dash = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  dash.addColorStop(0, fill > 0.34 ? '#59c06a' : '#c0663c');
  dash.addColorStop(1, fill > 0.34 ? '#a8e06a' : '#e08a4c');
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(barX + 2, barY + 2, Math.max(0, (barW - 4) * fill), barH - 4, 6);
  ctx.clip();
  ctx.fillStyle = dash;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.restore();
  ctx.font = '600 11px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(255, 244, 226, 0.7)';
  ctx.fillText('SPACE', barX + barW + 10, barY + 13);

  // LEVEL BADGE
  const badge = `LEVEL ${level} \u00b7 ${zoneName}`;
  ctx.font = '700 19px "Trebuchet MS", Verdana, sans-serif';
  const width = ctx.measureText(badge).width + 40;
  const bx = 1280 - 40 - width;
  ctx.fillStyle = 'rgba(255, 154, 72, 0.14)';
  ctx.beginPath();
  ctx.roundRect(bx, 26, width, 44, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 178, 108, 0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = AMBER;
  ctx.textAlign = 'left';
  ctx.fillText(badge, bx + 20, 55);

  // The gate, named so the goal is never a mystery.
  ctx.font = '600 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = 'rgba(248, 233, 201, 0.45)';
  ctx.textAlign = 'right';
  ctx.fillText(`THE ROAD OUT \u00b7 ${Math.max(0, Math.round(target - distance))} m TO GO`, 1240, 86);
  ctx.textAlign = 'left';

  // Dash charge ticks under the bar.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let i = 1; i < 3; i++) ctx.fillRect(barX + (barW / 3) * i, barY + barH + 3, 1, 4);
}
