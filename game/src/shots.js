// Screenshot scenes (?shot=cover|aim|house|final). Each stages a real
// match state through the engine's own objects — stones placed where a
// played end would leave them, the brush mid-sweep with its frost trail —
// so the frame is the game itself, never a mock-up.
import { CENTRE_Y, HOUSE } from './config.js';
import { makeStone } from './engine.js';

function place(m, team, x, y, angle = 0.6) {
  const s = makeStone(team, x, y);
  s.delivered = true;
  s.angle = angle;
  m.stones.push(s);
  return s;
}

function baseMatch(m, end, hammer, scores, endScores) {
  m.end = end;
  m.hammer = hammer;
  m.scores = scores;
  m.endScores = endScores;
  m.stones = [];
  m.particles = [];
  m.frost = [];
  m.message = '';
}

/** Mid-end action: your stone running into a busy house, brooms flying. */
function coverScene(m) {
  baseMatch(m, 3, 0, [4, 3], [[2, 0], [0, 2], [2, 1]]);
  m.delivery = 8;
  place(m, 1, HOUSE.x - 18, HOUSE.y - 30, 0.4);   // glacier shot stone
  place(m, 0, HOUSE.x + 34, HOUSE.y + 44, 1.9);   // ember counting second
  place(m, 1, HOUSE.x + 74, HOUSE.y - 52, 2.6);
  place(m, 0, HOUSE.x - 128, HOUSE.y + 58, 1.1);  // ember guard
  place(m, 1, HOUSE.x - 210, HOUSE.y - 96, 0.2);
  place(m, 0, HOUSE.x - 330, HOUSE.y + 120, 2.2);
  const runner = place(m, 0, 726, CENTRE_Y + 26, 0.9);
  runner.vx = 235; runner.vy = -26; runner.spin = 1;
  for (let i = 0; i < 26; i++) {
    runner.trail.push({ x: 726 - i * 13, y: CENTRE_Y + 26 + i * 2.6 + Math.sin(i * 0.7) * 3 });
  }
  runner.trail.reverse();
  m.activeStone = runner;
  m.phase = 'sliding';
  m.sweep = 0.92;
  m.brush = { x: 762, y: CENTRE_Y + 4, active: true, phase: 2.2, angle: -0.1 };
  for (let i = 0; i < 90; i++) {
    m.frost.push({
      x: 762 - i * 4.6, y: CENTRE_Y + 4 + Math.sin(i * 0.55) * 22,
      life: 1.6 - i * 0.011, w: 34 - i * 0.18,
    });
  }
  m.spray(764, CENTRE_Y, 26, 150);
  m.say('Sweep! Ember is chasing the button…', 99);
}

/** Aiming at a guarded house: path dots, meters and the call to make. */
function aimScene(m) {
  baseMatch(m, 4, 1, [5, 4], [[2, 0], [0, 2], [2, 1], [1, 1]]);
  m.delivery = 9;
  place(m, 1, HOUSE.x - 8, HOUSE.y + 12, 0.4);
  place(m, 0, HOUSE.x + 52, HOUSE.y - 40, 1.7);
  place(m, 1, HOUSE.x - 136, HOUSE.y - 6, 2.4); // glacier guard on the centre line
  place(m, 0, HOUSE.x - 96, HOUSE.y + 88, 1.0);
  place(m, 1, HOUSE.x + 88, HOUSE.y + 62, 0.9);
  m.phase = 'aim';
  m.aimAngle = -0.085;
  m.power = 22.5;
  m.curl = 2;
  m.say('Curl around the guard — draw to the button.', 99);
}

/** End just scored: counting stones ringed, banner and scoreboard up. */
function houseScene(m) {
  baseMatch(m, 5, 0, [7, 5], [[2, 0], [0, 2], [2, 1], [1, 1], [2, 1]]);
  m.delivery = 12;
  place(m, 0, HOUSE.x - 6, HOUSE.y - 4, 0.5);
  place(m, 0, HOUSE.x + 30, HOUSE.y + 34, 1.8);
  place(m, 1, HOUSE.x - 58, HOUSE.y + 40, 2.5);
  place(m, 1, HOUSE.x + 82, HOUSE.y - 30, 0.1);
  place(m, 0, HOUSE.x - 150, HOUSE.y - 70, 1.2);
  place(m, 1, HOUSE.x - 240, HOUSE.y + 96, 2.1);
  m.banner = 'EMBER takes 2 in end 5';
  m.phase = 'endSummary';
}

/** Match over: trophy, final score and every end on the board. */
function finalScene(m) {
  baseMatch(m, 6, 1, [9, 6], [[2, 0], [0, 2], [2, 1], [1, 1], [2, 1], [2, 1]]);
  m.delivery = 12;
  place(m, 0, HOUSE.x + 4, HOUSE.y + 8, 0.7);
  place(m, 1, HOUSE.x - 44, HOUSE.y - 36, 2.2);
  place(m, 0, HOUSE.x - 118, HOUSE.y + 64, 1.4);
  place(m, 1, HOUSE.x + 70, HOUSE.y + 58, 0.3);
  m.phase = 'final';
}

export function stageShot(name, m) {
  if (name === 'aim') aimScene(m);
  else if (name === 'house') houseScene(m);
  else if (name === 'final') finalScene(m);
  else coverScene(m);
  m.paused = false;
  m.help = false;
  return m;
}
