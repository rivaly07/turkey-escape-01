// shots.js — ShotMode: how a screenshot always renders the same frame. With ?shot=title|play|caught|
// escaped in the URL the game boots straight into that state, the clock stops at a fixed moment and
// every entity sits where it is placed here, so the same URL gives the same picture on any machine.
// The seed (?seed=1) picks the frozen variants; it is fixed rather than random by design.

/** A small seeded generator (xorshift32), for anything that wants repeatable noise. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

const SHOT_KINDS = new Set(['title', 'play', 'caught', 'escaped']);

export class ShotMode {
  constructor(search = '') {
    const params = new URLSearchParams(search);
    const kind = params.get('shot');
    this.kind = SHOT_KINDS.has(kind) ? kind : null;
    this.active = this.kind !== null;
    const seed = Number.parseInt(params.get('seed') ?? '1', 10);
    this.seed = Number.isFinite(seed) && seed > 0 ? seed : 1;
    /** The clock every shot is rendered at: late enough for trails and steam to be on screen. */
    this.time = 2.4;
  }

  static fromLocation(location) {
    return new ShotMode(location && location.search ? location.search : '');
  }

  /** Puts the game into this shot's state; called once, right after the game is built. */
  apply(game) {
    switch (this.kind) {
      case 'title':
        this.freezeTitle(game);
        break;
      case 'play':
        this.freezePlay(game);
        break;
      case 'caught':
        this.freezeCaught(game);
        break;
      case 'escaped':
        this.freezeEscaped(game);
        break;
    }
  }

  /** Title: the bird mid-run in the yard, the farmer closing, the oven already hot, corn spilled. */
  freezeTitle(game) {
    game.state = 'title';
    game.scene.scroll = 210;
    game.turkey.x = 612;
    game.turkey.y = 512;
    game.farmer.x = 902;
    game.farmer.y = 566;
    game.farmer.arming = 0.42;
    game.farmer.gap = 120;
  }

  /** Play: 137 m in, the farmer winding up, two knives in the air, one oven venting and one burning. */
  freezePlay(game) {
    game.state = 'play';
    game.distance = 137;
    game.score = 18450;
    game.lives = 3;
    game.speed = 336;
    game.scene.scroll = 640;
    game.volleyTimer = 3.2;
    game.syncZone();

    game.turkey.x = 596;
    game.turkey.y = 506;
    game.turkey.stamina = 63;
    game.turkey.dashCooldown = 0.34;
    game.turkey.vx = 46;
    game.turkey.bob = 0.9;

    game.farmer.x = 648;
    game.farmer.y = 700;
    game.farmer.gap = 190;
    game.farmer.arming = 0.28;

    game.knives.clear();
    game.knives.spawnAt(676, 646, 596, 512, 430);
    game.knives.spawnAt(-20, 312, 604, 468, 420);
    game.knives.spawnAt(1298, 258, 646, 462, 402);

    game.ovens.clear();
    const venting = game.ovens.spawn(998, 372, 116);
    venting.phase = 'vent';
    venting.timer = 0.4;
    venting.heat = 0.72;
    venting.puffs.push({ x: -14, y: -74, r: 8, life: 0.62 }, { x: 12, y: -88, r: 11, life: 0.46 }, { x: 2, y: -104, r: 13, life: 0.28 });
    const burning = game.ovens.spawn(318, 478, 128);
    burning.phase = 'scorch';
    burning.timer = 0.7;
    burning.heat = 1;

    game.corn.clear();
    for (const [x, y] of [[470, 556], [748, 596], [556, 646], [872, 520]]) game.corn.spawn(x, y);
  }

  /** Caught: the bird on the oven's scorch ring at 862 m, no hearts left. */
  freezeCaught(game) {
    game.state = 'caught';
    game.distance = 862;
    game.score = 48250;
    game.lives = 0;
    game.finalScore = 48250;
    game.finalDistance = 862;
    game.speed = 0;
    game.scene.scroll = 1420;
    game.flash = 0.5;
    game.shake = 12;
    game.syncZone();

    game.turkey.x = 566;
    game.turkey.y = 486;
    game.turkey.invuln = 0.9;
    game.turkey.stamina = 41;
    game.turkey.bob = 1.4;

    game.farmer.x = 606;
    game.farmer.y = 606;
    game.farmer.arming = 0;
    game.farmer.gap = 120;

    game.knives.clear();
    game.knives.spawnAt(352, 424, 566, 486, 430);

    game.ovens.clear();
    const oven = game.ovens.spawn(578, 512, 132);
    oven.phase = 'scorch';
    oven.timer = 0.6;
    oven.heat = 1;

    game.corn.clear();
    game.corn.spawn(710, 568);
    game.corn.spawn(392, 604);
  }

  /** Escaped: 1500 m, dawn breaking over the road out, the farmer far behind. */
  freezeEscaped(game) {
    game.state = 'escaped';
    game.distance = 1500;
    game.score = 128400;
    game.lives = 2;
    game.finalScore = 128400;
    game.finalDistance = 1500;
    game.speed = 0;
    game.scene.scroll = 2480;
    game.syncZone();

    game.turkey.x = 640;
    game.turkey.y = 470;
    game.turkey.stamina = 88;
    game.turkey.bob = 0.4;

    game.farmer.x = 664;
    game.farmer.y = 702;
    game.farmer.gap = 232;
    game.farmer.arming = 0;

    game.knives.clear();
    game.ovens.clear();
    game.corn.clear();
    game.corn.spawn(516, 560);
    game.corn.spawn(780, 592);
  }
}
