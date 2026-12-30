// Frostline entry point: canvas scaling, mouse + keyboard input,
// the fixed-step loop, and wiring between engine, renderer and audio.
import { DIFFICULTIES, HACK, SHOT_PRESETS, VIEW } from './config.js';
import { Match } from './engine.js';
import { buttonRects, draw } from './render.js';
import { stageShot } from './shots.js';
import * as sfx from './audio.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 7;
const match = new Match(seed);
const ui = { muted: false };
const shot = params.get('shot');
if (shot) stageShot(shot, match);

let scale = 1, offsetX = 0, offsetY = 0;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
  scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
  offsetX = (canvas.width - VIEW.width * scale) / 2;
  offsetY = (canvas.height - VIEW.height * scale) / 2;
}
addEventListener('resize', resize);
resize();

function toGame(event) {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  return { x: (px - offsetX) / scale, y: (py - offsetY) / scale };
}

const keys = new Set();
let mouse = { x: 900, y: 344 };

// Screen-reader announcements: the canvas is visual-only, so mirror the
// match's key beats (turns, deliveries, end scores) into the aria-live
// status line instead of leaving it stale after the opening throw.
function announce(text) { statusEl.textContent = text; }
function scoreLine() {
  return `Ember ${match.scores[0]}, Glacier ${match.scores[1]}, end ${match.end} of 6.`;
}
let announcedPhase = match.phase;
function announcePhaseChange() {
  if (match.phase === announcedPhase) return;
  announcedPhase = match.phase;
  if (match.phase === 'aim') announce(`Your turn. ${scoreLine()}`);
  else if (match.phase === 'aiWait') announce('Glacier is thinking.');
  else if (match.phase === 'endSummary') announce(`${match.banner}. ${scoreLine()} Press Enter for the next end.`);
  else if (match.phase === 'final') announce(`Match over. ${match.banner}. Final score: Ember ${match.scores[0]}, Glacier ${match.scores[1]}. Press Enter to play again.`);
}
let mouseSpeed = 0;
let lastMouse = null;
let lastMouseTime = 0;

function startMatch() {
  const difficulty = match.difficulty;
  match.resetMatch();
  match.difficulty = difficulty;
  match.phase = 'aim';
  match.say('End 1 — you hold the hammer. Glacier throws first.', 3);
  // Hammer throws last, so Glacier opens: hand the first stone over.
  match.phase = 'aiWait';
  match.aiTimer = 1.2;
  announcedPhase = match.phase;
  announce('Match started. Glacier throws first. You hold the hammer.');
}

function pressButton(id) {
  sfx.unlockAudio(); sfx.playClick();
  if (id.startsWith('preset:')) {
    const preset = SHOT_PRESETS.find((p) => 'preset:' + p.id === id);
    if (preset && match.phase === 'aim') {
      match.power = preset.power;
      match.say(`${preset.label}: ${preset.hint}.`, 2);
      announce(`${preset.label} preset, power ${preset.power}. ${preset.hint}.`);
    }
  } else if (id === 'difficulty') {
    match.difficulty = (match.difficulty + 1) % DIFFICULTIES.length;
    match.say(`Glacier level: ${DIFFICULTIES[match.difficulty].label}.`, 2);
    announce(`Glacier level: ${DIFFICULTIES[match.difficulty].label}.`);
  } else if (id === 'pause') {
    match.paused = !match.paused;
    announce(match.paused ? 'Paused.' : 'Resumed.');
  } else if (id === 'mute') {
    ui.muted = sfx.setMuted(!ui.muted);
    announce(ui.muted ? 'Sound muted.' : 'Sound on.');
  }
}

canvas.addEventListener('pointermove', (event) => {
  const p = toGame(event);
  const now = performance.now();
  if (lastMouse && now > lastMouseTime) {
    const dist = Math.hypot(p.x - lastMouse.x, p.y - lastMouse.y);
    const inst = dist / ((now - lastMouseTime) / 1000);
    mouseSpeed = Math.max(inst, mouseSpeed * 0.82);
  }
  lastMouse = p; lastMouseTime = now;
  mouse = p;
  if (match.phase === 'aim' && !match.charging) {
    const angle = Math.atan2(p.y - HACK.y, Math.max(60, p.x - HACK.x));
    match.aimAngle = Math.max(-0.30, Math.min(0.30, angle));
  }
});

canvas.addEventListener('pointerdown', (event) => {
  sfx.unlockAudio();
  const p = toGame(event);
  if (match.help) { match.help = false; return; }
  for (const r of buttonRects()) {
    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) { pressButton(r.id); return; }
  }
  if (match.phase === 'title' || match.phase === 'final') { startMatch(); return; }
  if (match.phase === 'endSummary') { match.nextEnd(); return; }
  if (match.phase === 'aim' && !match.paused) {
    match.charging = true;
    match.chargeDir = 1;
    match.power = Math.max(4, match.power - 14);
  }
});

addEventListener('pointerup', () => {
  if (match.charging && match.phase === 'aim') {
    match.charging = false;
    match.deliver(match.aimAngle, match.power, match.curl);
    announce(`Ember delivered at power ${Math.round(match.power)}. Sweep with Shift or fast mouse moves.`);
  }
});

canvas.addEventListener('wheel', (event) => {
  if (match.phase !== 'aim') return;
  event.preventDefault();
  match.power = Math.max(0, Math.min(100, match.power + (event.deltaY < 0 ? 2 : -2)));
}, { passive: false });

addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  sfx.unlockAudio();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) event.preventDefault();
  if (key === 'h') { match.help = !match.help; announce(match.help ? 'Help open. Press H to close.' : 'Help closed.'); }
  else if (key === 'p' || key === 'escape') { match.paused = !match.paused; announce(match.paused ? 'Paused.' : 'Resumed.'); }
  else if (key === 'm') { ui.muted = sfx.setMuted(!ui.muted); announce(ui.muted ? 'Sound muted.' : 'Sound on.'); }
  else if (key === 'r') startMatch();
  else if (key === '1' || key === '2' || key === '3') {
    match.difficulty = Number(key) - 1;
    match.say(`Glacier level: ${DIFFICULTIES[match.difficulty].label}.`, 2);
    announce(`Glacier level: ${DIFFICULTIES[match.difficulty].label}.`);
  } else if (key === 'enter') {
    if (match.phase === 'title' || match.phase === 'final') startMatch();
    else if (match.phase === 'endSummary') match.nextEnd();
  } else if (key === 'q' && match.phase === 'aim') match.curl = Math.max(-3, match.curl - 1);
  else if (key === 'e' && match.phase === 'aim') match.curl = Math.min(3, match.curl + 1);
  else if (key === ' ' && match.phase === 'aim' && !event.repeat && !match.paused) {
    match.charging = true; match.chargeDir = 1; match.power = Math.max(4, match.power - 14);
  }
});
addEventListener('keyup', (event) => {
  const key = event.key.toLowerCase();
  keys.delete(key);
  if (key === ' ' && match.charging && match.phase === 'aim') {
    match.charging = false;
    match.deliver(match.aimAngle, match.power, match.curl);
    announce(`Ember delivered at power ${Math.round(match.power)}. Hold Shift to sweep.`);
  }
});

// If focus is lost mid-charge (alt-tab, pointer cancelled by the OS),
// the matching keyup/pointerup may never arrive. Cancel the charge
// instead of leaving it stuck or delivering on return, and drop any
// held keys so aim/sweep do not stick either.
function cancelCharge(reason) {
  keys.clear();
  mouseSpeed = 0;
  if (match.charging) {
    match.charging = false;
    announce(`Charge cancelled (${reason}). Hold to charge again when ready.`);
  }
}
addEventListener('blur', () => cancelCharge('window lost focus'));
canvas.addEventListener('pointercancel', () => cancelCharge('pointer cancelled'));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelCharge('tab hidden');
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (shot) { // staged screenshot: hold the frame, still render fully
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#04101c'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    draw(g, match, ui);
    return;
  }
  // Keyboard fine control.
  if (match.phase === 'aim' && !match.paused) {
    if (keys.has('arrowleft') || keys.has('a')) match.aimAngle = Math.max(-0.30, match.aimAngle - dt * 0.16);
    if (keys.has('arrowright') || keys.has('d')) match.aimAngle = Math.min(0.30, match.aimAngle + dt * 0.16);
    if (keys.has('arrowup') || keys.has('w')) match.power = Math.min(100, match.power + dt * 42);
    if (keys.has('arrowdown') || keys.has('s')) match.power = Math.max(0, match.power - dt * 42);
  }
  if (match.charging && match.phase === 'aim' && !match.paused) {
    match.power += match.chargeDir * dt * 58;
    if (match.power >= 100) { match.power = 100; match.chargeDir = -1; }
    if (match.power <= 0) { match.power = 0; match.chargeDir = 1; }
  }
  // Sweeping: fast mouse wiggle or held Shift/Space while a stone runs.
  mouseSpeed *= Math.pow(0.25, dt);
  if (match.phase === 'sliding' && match.activeStone) {
    if (match.activeStone.team === 0) {
      const wiggle = Math.min(1, mouseSpeed / 1500);
      const held = keys.has('shift') || keys.has(' ') ? 0.85 : 0;
      match.setSweep(Math.max(wiggle, held));
    } else {
      match.setSweep(match.aiSweepLevel());
    }
  }
  accumulator += dt * (window.__frostTimescale || 1);
  let guard = 0;
  while (accumulator >= STEP && guard++ < 2400) {
    match.step(STEP);
    accumulator -= STEP;
  }
  announcePhaseChange();
  const stoneSpeed = match.activeStone ? Math.hypot(match.activeStone.vx, match.activeStone.vy) : 0;
  sfx.updateLoops(match.phase === 'sliding' ? stoneSpeed : 0, match.sweep);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#04101c'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale, 0, 0, scale, offsetX, offsetY);
  draw(g, match, ui);
}
requestAnimationFrame(frame);

// Test hook: lets the headless play-test read state and speed the clock.
window.__frost = { match, startMatch, stageShot: (name) => stageShot(name, match) };
