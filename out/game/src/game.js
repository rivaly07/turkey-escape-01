// game.js — TurboTurkeyGame: the state machine (title, play, caught, escaped), the fixed-step update
// loop, startGame/endRun/restart, the drawing order of one frame, and the ?shot= bootstrap that boots
// straight into a frozen frame for a screenshot. It owns the run's numbers (score, distance, lives)
// and hands the entities the world they move in; it draws no art of its own beyond the screens.

import { Input } from './input.js';
import { Turkey } from './turkey.js';
import { Farmer } from './farmer.js';
import { KnifeVolley, OvenField } from './hazards.js';
import { CornField } from './corn.js';
import { FarmScene } from './farm.js';
import { drawHud } from './hud.js';
import { Sfx } from './audio.js';
import { ShotMode } from './shots.js';

/** The logical frame. Everything is drawn in this space and the page scales it to the window. */
export const VIEW = { w: 1280, h: 720, horizon: 176, left: 86, right: 1194, top: 206, bottom: 700 };
const STEP = 1 / 60;
const METRES_PER_PIXEL = 1 / 22;
export const ESCAPE_DISTANCE = 1500;
const SCORE_PER_METRE = 30;
const CORN_SCORE = 250;
const CORN_STAMINA = 26;

/** The zones of the escape. The level number moves every 100 m; these are the stretches of the farm
 *  it passes through, so the badge reads LEVEL 2 · THE YARD early and LEVEL 8 · THE BARN RUN later. */
const ZONES = [
  { at: 0, name: 'THE YARD' },
  { at: 250, name: 'THE CORN ROWS' },
  { at: 450, name: 'THE BARN RUN' },
  { at: 700, name: 'THE SMOKEHOUSE' },
  { at: 1000, name: 'THE ROAD OUT' },
];

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function levelFor(distance) {
  return 1 + Math.floor(distance / 100);
}

export function zoneFor(distance) {
  let zone = ZONES[0];
  for (const candidate of ZONES) if (distance >= candidate.at) zone = candidate;
  return zone;
}

export class TurboTurkeyGame {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas, VIEW);
    this.sfx = new Sfx();
    this.scene = new FarmScene(VIEW);
    this.shot = ShotMode.fromLocation(typeof window === 'undefined' ? null : window.location);

    this.turkey = new Turkey(640, 540);
    this.farmer = new Farmer(640, 712);
    this.knives = new KnifeVolley();
    this.ovens = new OvenField();
    this.corn = new CornField();

    this.t = 0;
    this.accumulator = 0;
    this.lastTime = 0;
    this.shake = 0;
    this.flash = 0;
    this.banner = '';
    this.bannerTime = 0;
    this.dpr = 1;

    this.resetRun();
    this.state = 'title';
    this.seedTitleScene();
    // ?shot= boots straight into a frozen frame: no run, no clock, the same picture every time.
    if (this.shot.active) {
      this.shot.apply(this);
      this.syncZone();
    }

    this.input.onFirstKey = () => this.sfx.unlock();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /** A fresh run's numbers and an empty field. Does not change the state. */
  resetRun() {
    this.score = 0;
    this.distance = 0;
    this.lives = 3;
    this.level = 1;
    this.zoneName = ZONES[0].name;
    this.speed = 300;
    this.volleyTimer = 5.5;
    this.shake = 0;
    this.flash = 0;
    this.banner = '';
    this.bannerTime = 0;
    this.finalScore = 0;
    this.finalDistance = 0;
    this.knives.clear();
    this.ovens.clear();
    this.corn.clear();
    this.turkey.reset(640, 560);
    this.farmer.reset(640, 760);
  }

  /** Re-reads the level number and the zone name from the distance run. */
  syncZone() {
    this.level = levelFor(this.distance);
    this.zoneName = zoneFor(this.distance).name;
  }

  /** The props the title screen stands its tableau on: a hot oven and corn spilled on the dirt. */
  seedTitleScene() {
    this.titleOven = {
      x: 372,
      y: 496,
      size: 158,
      phase: 'scorch',
      timer: 1,
      heat: 0.9,
      puffs: [{ x: -18, y: -96, r: 12, life: 0.5 }, { x: 6, y: -118, r: 15, life: 0.34 }],
    };
    this.corn.clear();
    for (const [x, y] of [[452, 600], [492, 626], [532, 598], [576, 632], [356, 626]]) this.corn.spawn(x, y);
  }

  /** Begins a run from the title screen or from either end screen. */
  startGame() {
    this.resetRun();
    this.state = 'play';
    this.sfx.unlock();
  }

  restart() {
    this.startGame();
  }

  /** Ends the run: 'caught' when the hearts run out, 'escaped' at the gate. */
  endRun(kind) {
    if (this.state !== 'play') return;
    this.state = kind;
    this.finalScore = Math.round(this.score);
    this.finalDistance = Math.round(this.distance);
    this.shake = kind === 'caught' ? 18 : 0;
    if (kind === 'caught') this.sfx.caught();
    else this.sfx.escape();
  }

  /** Fits the backing store to the screen's pixel density; the page letterboxes the canvas. */
  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.dpr = dpr;
    this.canvas.width = Math.round(VIEW.w * dpr);
    this.canvas.height = Math.round(VIEW.h * dpr);
  }

  /** Starts the animation loop. */
  start() {
    this.lastTime = performance.now();
    // A shot renders once straight away: a screenshot may be taken before the first frame callback,
    // and an empty canvas is not worth a picture.
    if (this.shot.active) this.render(this.shot.time);
    const frame = (now) => {
      const elapsed = Math.min(120, now - this.lastTime);
      this.lastTime = now;
      if (this.shot.active) {
        // A shot is a fixed frame: no simulation runs, so the render never drifts.
        this.render(this.shot.time);
      } else {
        this.accumulator += elapsed / 1000;
        let guard = 0;
        while (this.accumulator >= STEP && guard < 6) {
          this.update(STEP);
          this.accumulator -= STEP;
          guard++;
        }
        if (guard >= 6) this.accumulator = 0;
        this.render(this.t);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  update(dt) {
    this.t += dt;
    this.input.tick(dt);
    this.shake = Math.max(0, this.shake - dt * 26);
    this.flash = Math.max(0, this.flash - dt * 1.6);
    this.bannerTime = Math.max(0, this.bannerTime - dt);

    if (this.state === 'title') {
      if (this.input.consume('dash') || this.input.consume('start')) {
        this.startGame();
        return;
      }
      this.input.clearPresses();
      this.scene.update(dt, 26, this.t);
      return;
    }

    if (this.state === 'caught' || this.state === 'escaped') {
      if (this.input.consume('restart') || this.input.consume('dash') || this.input.consume('start')) {
        this.startGame();
        return;
      }
      this.input.clearPresses();
      this.scene.update(dt, 0, this.t);
      return;
    }

    this.play(dt);
  }

  play(dt) {
    this.turkey.update(dt, this.input, VIEW);

    if (this.input.consume('dash')) {
      const aim = this.input.aimFrom(this.turkey.x, this.turkey.y) || this.turkey.runDirection(this.input);
      if (this.turkey.dash(aim.x, aim.y)) this.sfx.dash();
    }
    this.input.clearPresses();

    // Running up the lane leans the bird forward and speeds the ground past; running down slows it.
    const lean = clamp(1 - this.turkey.vy / 640, 0.74, 1.26);
    const base = 300 + Math.min(110, this.distance * 0.07);
    this.speed = base * lean * (this.turkey.dashing ? 1.08 : 1);
    this.scene.update(dt, this.speed, this.t);

    const metres = (this.speed * dt) * METRES_PER_PIXEL;
    this.distance += metres;
    this.score += metres * SCORE_PER_METRE;

    // A new stretch of the farm announces itself.
    const zone = zoneFor(this.distance);
    if (zone.name !== this.zoneName) {
      this.zoneName = zone.name;
      this.banner = zone.name;
      this.bannerTime = 2.4;
      this.sfx.zone();
    }
    this.level = levelFor(this.distance);

    // The farmer closes in and throws when his wind-up ends.
    if (this.farmer.update(dt, this.turkey, this.level, VIEW)) {
      const hand = this.farmer.handPos();
      const lead = { x: this.turkey.x + this.turkey.vx * 0.16, y: this.turkey.y + this.turkey.vy * 0.16 };
      this.knives.spawnAt(hand.x, hand.y, lead.x, lead.y, 430 + Math.min(120, this.level * 8));
      this.sfx.throwKnife();
    }

    // Knives in from the edges, ovens up the lane, corn under the bird.
    this.volleyTimer -= dt;
    if (this.volleyTimer <= 0) {
      this.volleyTimer = Math.max(2.6, 6.2 - this.level * 0.22);
      this.knives.spawnVolley(VIEW, this.turkey.x, this.turkey.y, this.level);
      this.sfx.throwKnife();
    }
    this.knives.update(dt, this.speed);
    this.ovens.update(dt, this.speed, VIEW, this.level);
    this.corn.update(dt, this.speed, VIEW, this.level);

    const eaten = this.corn.collect(this.turkey);
    if (eaten > 0) {
      this.score += CORN_SCORE * eaten;
      this.turkey.feed(CORN_STAMINA * eaten);
      this.sfx.pickup();
    }

    if (this.turkey.invuln <= 0) {
      const knife = this.knives.hitTest(this.turkey);
      if (knife || this.ovens.hitTest(this.turkey) || this.farmer.touches(this.turkey)) this.hurt();
    }

    if (this.distance >= ESCAPE_DISTANCE) {
      this.endRun('escaped');
    }
  }

  /** One heart gone, with the flash and the shake that say so. */
  hurt() {
    if (this.state !== 'play' || this.turkey.invuln > 0) return;
    this.lives -= 1;
    this.turkey.hurt();
    this.shake = 18;
    this.flash = 0.7;
    this.sfx.hurt();
    if (this.lives <= 0) {
      this.lives = 0;
      this.endRun('caught');
    }
  }

  render(t) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, VIEW.w, VIEW.h);
    ctx.save();

    const shakeX = this.shake > 0.4 ? Math.sin(t * 58) * this.shake * 0.5 : 0;
    const shakeY = this.shake > 0.4 ? Math.cos(t * 67) * this.shake * 0.35 : 0;
    ctx.translate(shakeX, shakeY);

    if (this.state === 'title') {
      this.drawTitle(ctx, t);
    } else {
      this.scene.drawBackdrop(ctx, t, this.state === 'escaped' ? 'dawn' : 'dusk');
      this.scene.drawArena(ctx, t);
      this.ovens.draw(ctx, t);
      this.corn.draw(ctx, t);
      this.farmer.draw(ctx, t);
      this.turkey.draw(ctx, t);
      this.knives.draw(ctx, t);
      this.drawBanner(ctx, t);
      drawHud(ctx, {
        score: this.score,
        distance: this.distance,
        lives: this.lives,
        stamina: this.turkey.stamina,
        maxStamina: this.turkey.maxStamina,
        level: this.level,
        zoneName: this.zoneName,
        target: ESCAPE_DISTANCE,
      });
      if (this.state === 'caught') this.drawCaught(ctx, t);
      if (this.state === 'escaped') this.drawEscaped(ctx, t);
    }

    if (this.flash > 0.01) {
      ctx.fillStyle = `rgba(196, 32, 18, ${this.flash * 0.34})`;
      ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    }
    ctx.restore();
  }

  /** The title screen: the yard, its props, the two actors and the words over them. */
  drawTitle(ctx, t) {
    this.scene.drawBackdrop(ctx, t, 'dusk');
    this.scene.drawArena(ctx, t);
    if (this.titleOven) this.ovens.drawOne(ctx, t, this.titleOven);
    this.corn.draw(ctx, t);
    this.farmer.drawAt(ctx, 902, 566, 1.95, t, { arming: 0.42 });
    this.turkey.drawAt(ctx, 612, 512, 2.5, t, { bob: Math.sin(t * 2.4) * 3.5, fan: 1.14 });

    // Dark plates top and bottom so the words stay legible over the yard.
    const top = ctx.createLinearGradient(0, 0, 0, 330);
    top.addColorStop(0, 'rgba(7, 4, 9, 0.92)');
    top.addColorStop(0.62, 'rgba(7, 4, 9, 0.55)');
    top.addColorStop(1, 'rgba(7, 4, 9, 0)');
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, VIEW.w, 330);
    const bottom = ctx.createLinearGradient(0, 566, 0, 720);
    bottom.addColorStop(0, 'rgba(7, 4, 9, 0)');
    bottom.addColorStop(1, 'rgba(7, 4, 9, 0.9)');
    ctx.fillStyle = bottom;
    ctx.fillRect(0, 566, VIEW.w, 154);

    ctx.textAlign = 'center';

    // Date stamp: where and when the run happens.
    ctx.font = '700 17px "Courier New", ui-monospace, monospace';
    ctx.fillStyle = 'rgba(255, 196, 128, 0.9)';
    ctx.fillText('FARM 47  \u00b7  NIGHT BEFORE THANKSGIVING', 640, 62);
    ctx.strokeStyle = 'rgba(255, 178, 108, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(212, 56);
    ctx.lineTo(392, 56);
    ctx.moveTo(888, 56);
    ctx.lineTo(1068, 56);
    ctx.stroke();

    // The name, then the line that says what the game is.
    ctx.font = '900 108px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(30, 8, 10, 0.85)';
    ctx.fillText('GOBBLE RUN', 646, 196);
    const name = ctx.createLinearGradient(0, 108, 0, 210);
    name.addColorStop(0, '#ffe6ad');
    name.addColorStop(0.55, '#ffc46a');
    name.addColorStop(1, '#e8892f');
    ctx.fillStyle = name;
    ctx.fillText('GOBBLE RUN', 640, 190);
    ctx.strokeStyle = 'rgba(96, 26, 16, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText('GOBBLE RUN', 640, 190);

    ctx.font = 'italic 700 30px Georgia, "Times New Roman", serif';
    ctx.fillStyle = '#f6e3c0';
    ctx.fillText("A Turkey's Escape from Thanksgiving", 640, 244);

    // Controls and the invitation to start.
    ctx.font = '600 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = 'rgba(248, 233, 201, 0.92)';
    ctx.fillText('WASD / arrows to run  \u00b7  SPACE to dash  \u00b7  R to restart', 640, 662);

    const pulse = 0.62 + 0.38 * Math.abs(Math.sin(t * 2.4));
    ctx.font = '700 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = `rgba(255, 190, 110, ${pulse})`;
    ctx.fillText('Press SPACE to start', 640, 706);
    ctx.textAlign = 'left';
  }

  /** The name of the zone the bird has just run into, fading over the field. */
  drawBanner(ctx, t) {
    if (this.bannerTime <= 0) return;
    const fade = Math.min(1, this.bannerTime / 0.6);
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.textAlign = 'center';
    ctx.font = '900 42px Georgia, "Times New Roman", serif';
    ctx.fillStyle = 'rgba(24, 8, 10, 0.7)';
    ctx.fillText(this.banner, 642, 168);
    ctx.fillStyle = '#ffd08a';
    ctx.fillText(this.banner, 640, 166);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  /** The caught screen: red closing in, the final numbers, and how to run again. */
  drawCaught(ctx, t) {
    const vignette = ctx.createRadialGradient(640, 360, 120, 640, 360, 760);
    vignette.addColorStop(0, 'rgba(120, 10, 8, 0.08)');
    vignette.addColorStop(0.5, 'rgba(120, 10, 8, 0.42)');
    vignette.addColorStop(1, 'rgba(56, 0, 0, 0.94)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);

    ctx.fillStyle = 'rgba(22, 8, 10, 0.82)';
    ctx.strokeStyle = 'rgba(255, 106, 76, 0.7)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(292, 214, 696, 300, 26);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 82px Georgia, "Times New Roman", serif';
    ctx.fillStyle = '#ff6b4a';
    ctx.fillText('CAUGHT', 640, 316);
    ctx.font = '700 28px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffd7b0';
    ctx.fillText('\u2014 INTO THE OVEN \u2014', 640, 356);

    ctx.font = '700 26px "Courier New", ui-monospace, monospace';
    ctx.fillStyle = '#f8e9c9';
    ctx.fillText(`FINAL SCORE  ${String(this.finalScore).padStart(6, '0')}`, 640, 414);
    ctx.fillText(`DISTANCE  ${this.finalDistance} m`, 640, 452);

    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(t * 3));
    ctx.font = '700 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = `rgba(255, 196, 130, ${pulse})`;
    ctx.fillText('R to run again', 640, 496);
    ctx.textAlign = 'left';
  }

  /** The escaped screen: dawn over the road, the final numbers, and how to run again. */
  drawEscaped(ctx, t) {
    const dawn = ctx.createLinearGradient(0, 0, 0, VIEW.h);
    dawn.addColorStop(0, 'rgba(255, 214, 150, 0.36)');
    dawn.addColorStop(0.55, 'rgba(255, 170, 110, 0.14)');
    dawn.addColorStop(1, 'rgba(80, 40, 30, 0.42)');
    ctx.fillStyle = dawn;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);

    // Light falling in from above the barn.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const spread = 60 + i * 26;
      const ray = ctx.createLinearGradient(880, 0, 380 + i * 40, 640);
      ray.addColorStop(0, 'rgba(255, 232, 186, 0.18)');
      ray.addColorStop(1, 'rgba(255, 200, 150, 0)');
      ctx.fillStyle = ray;
      ctx.beginPath();
      ctx.moveTo(880 + i * 8, -20);
      ctx.lineTo(980 + i * 8, -20);
      ctx.lineTo(520 + i * 40 - spread, 660);
      ctx.lineTo(400 + i * 40 - spread, 660);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    ctx.fillStyle = 'rgba(16, 12, 20, 0.74)';
    ctx.strokeStyle = 'rgba(255, 214, 140, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(272, 208, 736, 310, 26);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = '900 84px Georgia, "Times New Roman", serif';
    const glow = ctx.createLinearGradient(0, 240, 0, 320);
    glow.addColorStop(0, '#fff3cf');
    glow.addColorStop(1, '#ffb057');
    ctx.fillStyle = glow;
    ctx.fillText('ESCAPED', 640, 312);
    ctx.font = '700 28px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffe2b4';
    ctx.fillText('\u2014 THE ROAD OUT \u2014', 640, 352);

    ctx.font = '700 26px "Courier New", ui-monospace, monospace';
    ctx.fillStyle = '#fff6e2';
    ctx.fillText(`FINAL SCORE  ${String(this.finalScore).padStart(6, '0')}`, 640, 412);
    ctx.fillText(`DISTANCE  ${this.finalDistance} m`, 640, 450);

    const pulse = 0.55 + 0.45 * Math.abs(Math.sin(t * 3));
    ctx.font = '700 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = `rgba(255, 244, 214, ${pulse})`;
    ctx.fillText('R to run again', 640, 494);
    ctx.textAlign = 'left';
  }
}

// ---- bootstrap: the page has one canvas and one module, and this is where the game starts.
const canvas = document.getElementById('gobble');
const game = new TurboTurkeyGame(canvas);
game.start();
window.gobbleRun = game;
