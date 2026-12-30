// Match engine: turns, hammer, delivery, ice physics, collisions,
// house scoring and the Glacier AI. Rendering lives in render.js and
// only reads this state; input lives in main.js and only calls in here.
import {
  CENTRE_Y, DIFFICULTIES, ENDS, HACK, HOG_X, HOUSE, ICE, SHEET,
  STONE_R, STONES_PER_END, TEAMS, powerToSpeed,
} from './config.js';
import * as sfx from './audio.js';

let stoneSeq = 0;
export function makeStone(team, x, y) {
  return {
    id: ++stoneSeq, team, x, y, vx: 0, vy: 0, spin: 0, angle: Math.random() * 6.28,
    live: true, delivered: false, trail: [], touched: false,
  };
}

export class Match {
  constructor(seed = 7) {
    this.rngState = seed >>> 0 || 7;
    this.difficulty = 1; // Club
    this.resetMatch();
  }

  rng() { // mulberry32, so a seed always plays the same match
    this.rngState = (this.rngState + 0x6d2b79f5) >>> 0;
    let t = this.rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  gauss() { return (this.rng() + this.rng() + this.rng() - 1.5) / 1.5; }

  resetMatch() {
    this.phase = 'title'; // title | aim | sliding | aiWait | endSummary | final
    this.paused = false;
    this.help = false;
    this.end = 1;
    this.hammer = 0; // Ember (you) opens with the hammer
    this.scores = [0, 0];
    this.endScores = []; // per end: [ember, glacier]
    this.message = '';
    this.messageUntil = 0;
    this.banner = '';
    this.time = 0;
    this.sweep = 0; // 0..1 current sweeping effort
    this.brush = { x: HACK.x + 60, y: CENTRE_Y, active: false, phase: 0 };
    this.particles = [];
    this.frost = []; // fading brush-trail streaks left on the ice
    this.startEnd();
    this.phase = 'title'; // startEnd picks a turn; a fresh match waits here
  }

  startEnd() {
    this.stones = [];
    this.delivery = 0; // 0..2*STONES_PER_END-1
    this.firstTeam = 1 - this.hammer; // hammer throws last
    this.aimAngle = 0;
    this.power = 25;
    this.curl = 1; // -3..3, sign = which way it bends
    this.charging = false;
    this.chargeDir = 1;
    this.activeStone = null;
    this.aiTimer = 0;
    this.phase = this.turnTeam() === 0 ? 'aim' : 'aiWait';
    if (this.phase === 'aiWait') this.aiTimer = 1.1;
  }

  turnTeam() { return this.delivery % 2 === 0 ? this.firstTeam : 1 - this.firstTeam; }
  stonesLeft(team) {
    const thrown = this.stones.filter((s) => s.team === team && s.delivered).length;
    return STONES_PER_END - thrown;
  }
  isLastStone() { return this.delivery === STONES_PER_END * 2 - 1; }

  say(text, seconds = 2.6) { this.message = text; this.messageUntil = this.time + seconds; }

  /** Throw the current team's stone. angle rad, power 0..100, curl -3..3. */
  deliver(angle, power, curl) {
    const team = this.turnTeam();
    const stone = makeStone(team, HACK.x, HACK.y);
    const speed = powerToSpeed(Math.max(0, Math.min(100, power)));
    stone.vx = Math.cos(angle) * speed;
    stone.vy = Math.sin(angle) * speed;
    stone.spin = curl;
    stone.delivered = true;
    this.stones.push(stone);
    this.activeStone = stone;
    this.phase = 'sliding';
    this.lastShot = { team, power: Math.round(power), curl };
    sfx.playRelease();
    return stone;
  }

  /** Stones counting right now: in the house, ranked by distance to the button. */
  counting() {
    const inHouse = this.stones
      .filter((s) => s.live && Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) <= HOUSE.r12 + STONE_R * 0.4)
      .map((s) => ({ stone: s, dist: Math.hypot(s.x - HOUSE.x, s.y - HOUSE.y) }))
      .sort((a, b) => a.dist - b.dist);
    if (!inHouse.length) return { team: -1, points: 0, ranked: inHouse };
    const best = inHouse[0].stone.team;
    let points = 0;
    for (const entry of inHouse) {
      if (entry.stone.team !== best) break;
      points++;
    }
    return { team: best, points, ranked: inHouse };
  }

  step(dt) {
    this.time += dt;
    if (this.paused) return;
    // Brush-trail frost and spray always settle, even between shots.
    for (const p of this.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.frost) f.life -= dt;
    this.frost = this.frost.filter((f) => f.life > 0);

    if (this.phase === 'aiWait') {
      this.aiTimer -= dt;
      if (this.aiTimer <= 0) this.aiDeliver();
      return;
    }
    if (this.phase !== 'sliding') { this.sweep *= 0.8; return; }

    // Sub-step so fast takeouts cannot tunnel through a stone.
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) this.physics(h);
    this.updateBrush(dt);

    const moving = this.stones.some((s) => s.live && Math.hypot(s.vx, s.vy) > ICE.stopSpeed);
    if (!moving) this.finishDelivery();
  }

  physics(h) {
    const swept = this.sweep > 0.25 && this.activeStone && this.activeStone.live;
    for (const s of this.stones) {
      if (!s.live) continue;
      const speed = Math.hypot(s.vx, s.vy);
      if (speed <= 0) continue;
      // Curl: spin bends the path sideways, more as the stone slows.
      if (s === this.activeStone && s.spin !== 0) {
        const bend = s.spin * ICE.curlAccel * (swept ? 0.45 : 1) * Math.min(1.6, 260 / Math.max(90, speed));
        s.vx += (-s.vy / speed) * bend * h;
        s.vy += (s.vx / speed) * bend * h;
      }
      const friction = s === this.activeStone && swept
        ? ICE.friction - (ICE.friction - ICE.sweptFriction) * Math.min(1, this.sweep)
        : ICE.friction;
      const next = Math.max(0, speed - friction * h);
      if (next <= ICE.stopSpeed && speed <= ICE.stopSpeed + friction * h) { s.vx = 0; s.vy = 0; }
      else { s.vx *= next / speed; s.vy *= next / speed; }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 0.9;
      // Side boards and the back of the sheet take a stone out of play.
      if (s.y < SHEET.y + STONE_R || s.y > SHEET.y + SHEET.h - STONE_R || s.x > SHEET.x + SHEET.w - STONE_R) {
        if (s.live && (s.vx !== 0 || s.vy !== 0)) sfx.playBoard();
        s.live = false; s.vx = 0; s.vy = 0;
      }
      if (s === this.activeStone && s.live && Math.hypot(s.vx, s.vy) > 40) {
        const last = s.trail[s.trail.length - 1];
        if (!last || Math.hypot(s.x - last.x, s.y - last.y) > 9) s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 220) s.trail.shift();
      }
    }
    // Equal-mass elastic collisions, resolved pairwise.
    const live = this.stones.filter((s) => s.live);
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = STONE_R * 2;
        if (dist === 0 || dist >= min) continue;
        const nx = dx / dist, ny = dy / dist;
        const overlap = (min - dist) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (rel <= 0) continue;
        const impulse = rel * ICE.restitution;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.touched = b.touched = true;
        sfx.playClack(rel);
        this.spray((a.x + b.x) / 2, (a.y + b.y) / 2, 10, 130);
      }
    }
  }

  spray(x, y, count, speed) {
    for (let i = 0; i < count; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.3 + this.rng() * 0.7);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.35 + this.rng() * 0.4, r: 1.5 + this.rng() * 2.5 });
    }
  }

  /** The broom rides just ahead of the travelling stone, scrubbing side to side. */
  updateBrush(dt) {
    const s = this.activeStone;
    this.brush.active = !!(s && s.live && Math.hypot(s.vx, s.vy) > 30);
    if (!this.brush.active) return;
    const speed = Math.hypot(s.vx, s.vy);
    const ux = s.vx / speed, uy = s.vy / speed;
    this.brush.phase += dt * (6 + this.sweep * 22);
    const scrub = Math.sin(this.brush.phase) * (10 + this.sweep * 26);
    this.brush.x = s.x + ux * (STONE_R + 16) - uy * scrub;
    this.brush.y = s.y + uy * (STONE_R + 16) + ux * scrub;
    this.brush.angle = Math.atan2(uy, ux);
    if (this.sweep > 0.2) {
      this.frost.push({ x: this.brush.x, y: this.brush.y, life: 1.6, w: 16 + this.sweep * 22 });
      if (this.frost.length > 260) this.frost.shift();
      if (this.rng() < this.sweep * 0.9) this.spray(this.brush.x, this.brush.y, 2, 90);
    }
  }

  finishDelivery() {
    const s = this.activeStone;
    // Hog-line rule: a delivered stone that never reaches the far hog
    // line and touched nothing is pulled from play.
    if (s && s.live && !s.touched && s.x < HOG_X) {
      s.live = false;
      this.say('Hogged! Short of the hog line — stone removed.', 2.4);
    }
    this.activeStone = null;
    this.sweep = 0;
    this.delivery++;
    if (this.delivery >= STONES_PER_END * 2) return this.finishEnd();
    if (this.turnTeam() === 0) {
      this.phase = 'aim';
      this.power = 25;
      if (this.isLastStone()) this.say('Last stone of the end — the hammer is yours.', 2.6);
    } else {
      this.phase = 'aiWait';
      this.aiTimer = 1.15;
    }
  }

  finishEnd() {
    const result = this.counting();
    const line = [0, 0];
    if (result.team >= 0) {
      line[result.team] = result.points;
      this.scores[result.team] += result.points;
      this.banner = `${TEAMS[result.team].name} takes ${result.points} in end ${this.end}`;
      // The team that scores gives up the hammer; a blank end keeps it.
      this.nextHammer = 1 - result.team;
      sfx.playScore(result.points);
    } else {
      this.banner = `End ${this.end} is blank — hammer stays with ${TEAMS[this.hammer].name}`;
      this.nextHammer = this.hammer;
      sfx.playBlank();
    }
    this.endScores.push(line);
    this.phase = this.end >= ENDS ? 'final' : 'endSummary';
    if (this.phase === 'final') sfx.playFanfare();
  }

  nextEnd() {
    this.end++;
    this.hammer = this.nextHammer ?? this.hammer;
    this.banner = '';
    this.startEnd();
    this.say(`End ${this.end} — ${TEAMS[this.hammer].name} holds the hammer.`, 2.6);
  }

  winner() {
    if (this.scores[0] === this.scores[1]) return -1;
    return this.scores[0] > this.scores[1] ? 0 : 1;
  }

  /** Glacier's brain: draw, guard or take out, with human-sized errors. */
  aiPlan() {
    const diff = DIFFICULTIES[this.difficulty];
    const count = this.counting();
    const myBest = count.ranked.find((e) => e.stone.team === 1);
    const theirBest = count.ranked.find((e) => e.stone.team === 0);
    let target = { x: HOUSE.x, y: HOUSE.y };
    let kind = 'draw';
    if (theirBest && (!myBest || theirBest.dist < myBest.dist) && this.rng() < 0.82) {
      kind = 'takeout';
      target = { x: theirBest.stone.x, y: theirBest.stone.y };
    } else if (myBest && count.team === 1 && count.points >= 1 && this.delivery >= 6 && this.rng() < 0.6) {
      kind = 'guard';
      target = { x: HOUSE.x - HOUSE.r12 - 46, y: HOUSE.y + (myBest.stone.y - HOUSE.y) * 0.5 };
    } else {
      // Draw to a spot in the house, favouring the button, dodging traffic.
      target = { x: HOUSE.x + this.gauss() * 34, y: HOUSE.y + this.gauss() * 44 };
      for (const s of this.stones) {
        if (s.live && Math.hypot(s.x - target.x, s.y - target.y) < STONE_R * 2.4) target.y += target.y < HOUSE.y ? -52 : 52;
      }
    }
    const dist = Math.hypot(target.x - HACK.x, target.y - HACK.y);
    let speed = Math.sqrt(2 * ICE.friction * dist) * 0.972; // own sweeping adds the rest
    if (kind === 'takeout') speed += 235 + this.rng() * 60;
    if (kind === 'guard') speed *= 0.985;
    const curl = target.y >= CENTRE_Y ? 1 : -1;
    // Aim a little wide so the curl brings it back onto the target.
    const angle = Math.atan2(target.y - HACK.y, target.x - HACK.x) - curl * 0.014 + this.gauss() * diff.angleError;
    speed += this.gauss() * diff.speedError;
    return { angle, power: (speed - 205) / 5.7, curl, kind };
  }

  aiDeliver() {
    const plan = this.aiPlan();
    this.aiKind = plan.kind;
    this.deliver(plan.angle, plan.power, plan.curl);
    this.say(`Glacier calls a ${plan.kind}.`, 1.8);
  }

  /** Sweeping effort from the player (0..1); AI sweeps its own stone. */
  setSweep(value) { this.sweep = Math.max(0, Math.min(1, value)); }
  aiSweepLevel() {
    if (this.phase !== 'sliding' || !this.activeStone || this.activeStone.team !== 1) return 0;
    const speed = Math.hypot(this.activeStone.vx, this.activeStone.vy);
    return speed > 40 && speed < 300 ? DIFFICULTIES[this.difficulty].sweep : 0.15;
  }
}
