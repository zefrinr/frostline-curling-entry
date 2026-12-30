// Canvas rendering: arena, pebbled ice, house, granite stones, broom and
// brush trail, HUD (end, hammer, score), meters and overlays. Everything
// is drawn procedurally — no images, no fonts to load.
import {
  BACK_X, CENTRE_Y, DIFFICULTIES, ENDS, HACK, HOG_X, HOUSE, ICE, SHEET,
  SHOT_PRESETS, STONE_R, STONES_PER_END, TEAMS, TEE_X, VIEW, powerToSpeed,
} from './config.js';

const FONT = '"Segoe UI", system-ui, -apple-system, Arial, sans-serif';
let icePattern = null;

function makeIcePattern() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#dceef7'); grad.addColorStop(0.5, '#eef7fb'); grad.addColorStop(1, '#d4e8f2');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  let seed = 1234567;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 2600; i++) { // pebble: the frozen droplets stones ride on
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.5)' : 'rgba(140,180,205,.28)';
    g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 0.6 + rnd() * 1.5, 0, 6.29); g.fill();
  }
  for (let i = 0; i < 46; i++) { // skate scuffs
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1;
    const x = rnd() * 256, y = rnd() * 256, a = rnd() * 6.28, l = 12 + rnd() * 42;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return c;
}

function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function text(g, str, x, y, size, color, align = 'left', weight = 700) {
  g.font = `${weight} ${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = color;
  g.fillText(str, x, y);
}

/** Clickable rectangles in the bottom panel, shared with input handling. */
export function buttonRects() {
  const rects = [];
  SHOT_PRESETS.forEach((preset, i) => {
    rects.push({ id: 'preset:' + preset.id, x: 56 + i * 118, y: 640, w: 108, h: 40, label: preset.label });
  });
  rects.push({ id: 'difficulty', x: 56, y: 590, w: 170, h: 38, label: 'CPU' });
  rects.push({ id: 'pause', x: 238, y: 590, w: 82, h: 38, label: 'PAUSE' });
  rects.push({ id: 'mute', x: 330, y: 590, w: 82, h: 38, label: 'SOUND' });
  rects.push({ id: 'help', x: 56, y: 688, w: 108, h: 0, label: '' });
  return rects.filter((r) => r.h > 0);
}

export function draw(g, m, ui) {
  if (!icePattern) icePattern = makeIcePattern();
  drawArena(g, m);
  drawSheet(g, m);
  drawFrostTrail(g, m);
  if (m.phase === 'aim') drawAim(g, m);
  for (const s of m.stones) if (s.live) drawTrail(g, s);
  const counting = m.counting();
  for (const s of m.stones) if (s.live) drawStone(g, s, counting);
  if (m.phase === 'aim') drawStone(g, { x: HACK.x, y: HACK.y, team: 0, angle: -0.4, id: 0 }, counting, true);
  drawBrush(g, m);
  drawParticles(g, m);
  drawHud(g, m, ui);
  drawPanel(g, m, ui);
  if (m.phase === 'title') drawTitle(g, m);
  if (m.phase === 'endSummary') drawBanner(g, m, 'Press ENTER for the next end');
  if (m.phase === 'final') drawFinal(g, m);
  if (m.help) drawHelp(g);
  if (m.paused) drawBanner(g, m, 'Paused — press P to resume', 'PAUSED');
}

function drawArena(g, m) {
  const grad = g.createLinearGradient(0, 0, 0, VIEW.height);
  grad.addColorStop(0, '#0a2438'); grad.addColorStop(0.55, '#071a2b'); grad.addColorStop(1, '#04101c');
  g.fillStyle = grad; g.fillRect(0, 0, VIEW.width, VIEW.height);
  // Crowd bokeh and arena light pools behind the sheet.
  let seed = 987654;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 130; i++) {
    g.fillStyle = `rgba(${120 + rnd() * 120 | 0},${170 + rnd() * 70 | 0},255,${0.05 + rnd() * 0.10})`;
    g.beginPath(); g.arc(rnd() * VIEW.width, rnd() * 118, 2 + rnd() * 5, 0, 6.29); g.fill();
  }
  const pool = g.createRadialGradient(640, 344, 80, 640, 344, 760);
  pool.addColorStop(0, 'rgba(190,225,255,.16)'); pool.addColorStop(1, 'rgba(190,225,255,0)');
  g.fillStyle = pool; g.fillRect(0, 110, VIEW.width, 470);
  text(g, 'FROSTLINE ARENA', 640, 574, 1, 'rgba(0,0,0,0)', 'center', 800);
}

function drawSheet(g, m) {
  // Boards, then ice.
  g.save();
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 26; g.shadowOffsetY = 10;
  rr(g, SHEET.x - 10, SHEET.y - 10, SHEET.w + 20, SHEET.h + 20, 18);
  g.fillStyle = '#123a56'; g.fill();
  g.restore();
  rr(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 12);
  g.fillStyle = g.createPattern(icePattern, 'repeat'); g.fill();
  const sheen = g.createLinearGradient(SHEET.x, SHEET.y, SHEET.x + SHEET.w, SHEET.y + SHEET.h);
  sheen.addColorStop(0, 'rgba(255,255,255,.20)'); sheen.addColorStop(0.45, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(90,150,200,.14)');
  rr(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 12); g.fillStyle = sheen; g.fill();

  g.save();
  rr(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 12); g.clip();
  // Centre line and hack.
  g.strokeStyle = 'rgba(31,127,212,.4)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(SHEET.x, CENTRE_Y); g.lineTo(SHEET.x + SHEET.w, CENTRE_Y); g.stroke();
  g.fillStyle = '#24313d';
  rr(g, HACK.x - 34, CENTRE_Y - 30, 16, 60, 5); g.fill();
  rr(g, HACK.x - 34, CENTRE_Y - 30, 52, 10, 4); g.fill();
  rr(g, HACK.x - 34, CENTRE_Y + 20, 52, 10, 4); g.fill();
  text(g, 'HACK', HACK.x - 6, CENTRE_Y + 52, 12, 'rgba(20,60,90,.65)', 'center', 800);
  // Hog, tee and back lines.
  const line = (x, color, w, label) => {
    g.strokeStyle = color; g.lineWidth = w;
    g.beginPath(); g.moveTo(x, SHEET.y + 6); g.lineTo(x, SHEET.y + SHEET.h - 6); g.stroke();
    text(g, label, x, SHEET.y + SHEET.h - 18, 12, 'rgba(20,60,90,.7)', 'center', 800);
  };
  line(HOG_X, 'rgba(232,72,63,.75)', 7, 'HOG LINE');
  line(TEE_X, 'rgba(20,60,90,.35)', 3, 'TEE');
  line(BACK_X, 'rgba(20,60,90,.45)', 4, 'BACK');
  drawHouse(g);
  g.restore();
  rr(g, SHEET.x, SHEET.y, SHEET.w, SHEET.h, 12);
  g.strokeStyle = 'rgba(200,235,255,.8)'; g.lineWidth = 2; g.stroke();
}

function drawHouse(g) {
  const ring = (r, fill) => {
    g.beginPath(); g.arc(HOUSE.x, HOUSE.y, r, 0, 6.29);
    g.fillStyle = fill; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2; g.stroke();
  };
  // Soft shadow so the house sits in the ice, then the four rings.
  g.beginPath(); g.ellipse(HOUSE.x, HOUSE.y + 8, HOUSE.r12 + 6, HOUSE.r12 + 2, 0, 0, 6.29);
  g.fillStyle = 'rgba(30,80,120,.18)'; g.fill();
  ring(HOUSE.r12, '#2b6cb0');
  ring(HOUSE.r8, '#f4f9fc');
  ring(HOUSE.r4, '#d63a31');
  ring(HOUSE.button, '#f4f9fc');
  g.beginPath(); g.arc(HOUSE.x, HOUSE.y, 4, 0, 6.29); g.fillStyle = '#123a56'; g.fill();
  text(g, 'HOUSE', HOUSE.x, HOUSE.y - HOUSE.r12 - 16, 13, 'rgba(20,60,90,.75)', 'center', 800);
  text(g, 'BUTTON', HOUSE.x + 44, HOUSE.y + 26, 11, 'rgba(90,20,16,.8)', 'left', 800);
}

function drawTrail(g, s) {
  if (s.trail.length < 2) return;
  g.save();
  g.strokeStyle = TEAMS[s.team].glow; g.lineWidth = 5; g.lineCap = 'round';
  g.globalAlpha = 0.35;
  g.beginPath();
  g.moveTo(s.trail[0].x, s.trail[0].y);
  for (const p of s.trail) g.lineTo(p.x, p.y);
  g.stroke();
  g.restore();
}

function drawFrostTrail(g, m) {
  // The brush trail: bright scrubbed streaks the brooms leave behind.
  for (const f of m.frost) {
    const a = Math.max(0, Math.min(0.75, f.life / 1.6 * 0.75));
    const grad = g.createRadialGradient(f.x, f.y, 2, f.x, f.y, f.w);
    grad.addColorStop(0, `rgba(255,255,255,${a})`);
    grad.addColorStop(0.55, `rgba(110,195,245,${a * 0.55})`);
    grad.addColorStop(1, 'rgba(110,195,245,0)');
    g.fillStyle = grad;
    g.beginPath(); g.ellipse(f.x, f.y, f.w * 1.5, f.w * 0.62, 0, 0, 6.29); g.fill();
  }
}

function drawStone(g, s, counting, ghost = false) {
  const team = TEAMS[s.team];
  const isCounting = counting && counting.ranked.some((e, i) => e.stone === s && i < counting.points && e.stone.team === counting.team);
  g.save();
  if (ghost) g.globalAlpha = 0.96;
  // Shadow and granite body.
  g.beginPath(); g.ellipse(s.x + 4, s.y + 7, STONE_R, STONE_R * 0.82, 0, 0, 6.29);
  g.fillStyle = 'rgba(15,45,70,.35)'; g.fill();
  const body = g.createRadialGradient(s.x - 6, s.y - 7, 3, s.x, s.y, STONE_R + 2);
  body.addColorStop(0, '#8d99a4'); body.addColorStop(0.55, '#5d6873'); body.addColorStop(1, '#39424c');
  g.beginPath(); g.arc(s.x, s.y, STONE_R, 0, 6.29); g.fillStyle = body; g.fill();
  g.strokeStyle = 'rgba(20,30,40,.65)'; g.lineWidth = 1.5; g.stroke();
  // Speckled granite.
  let seed = 4000 + (s.id || 1) * 977;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i++) {
    const a = rnd() * 6.28, r = rnd() * (STONE_R - 3);
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.3)';
    g.fillRect(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 1.6, 1.6);
  }
  // Coloured handle, rotated by the stone's spin.
  g.translate(s.x, s.y); g.rotate(s.angle || 0);
  g.beginPath(); g.arc(0, 0, 10.5, 0, 6.29);
  g.fillStyle = team.handleDark; g.fill();
  rr(g, -11, -4.5, 22, 9, 4.5); g.fillStyle = team.handle; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.4;
  g.beginPath(); g.moveTo(-8, -2.4); g.lineTo(8, -2.4); g.stroke();
  g.beginPath(); g.arc(0, 0, 3.4, 0, 6.29); g.fillStyle = '#eef4f8'; g.fill();
  g.restore();
  if (isCounting) {
    g.save();
    g.strokeStyle = '#ffd94d'; g.lineWidth = 3;
    g.setLineDash([6, 5]);
    g.beginPath(); g.arc(s.x, s.y, STONE_R + 6, 0, 6.29); g.stroke();
    g.restore();
  }
}

function drawBrush(g, m) {
  if (!m.brush.active) return;
  const b = m.brush;
  const a = b.angle || 0;
  g.save();
  g.translate(b.x, b.y); g.rotate(a);
  // Handle trailing back toward the thrower, brush head across the path.
  g.strokeStyle = '#8a5a2b'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-8, 0); g.lineTo(-92, -34); g.stroke();
  g.strokeStyle = '#b07a3e'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(-8, -2); g.lineTo(-92, -36); g.stroke();
  // Two sweeper mitts on the handle.
  for (const t of [0.45, 0.78]) {
    g.beginPath(); g.arc(-8 - 84 * t, -34 * t, 8, 0, 6.29);
    g.fillStyle = '#e8483f'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.stroke();
  }
  // Brush head with bristles, brighter the harder the sweeping.
  const heat = m.sweep;
  rr(g, -7, -30, 14, 60, 6);
  g.fillStyle = heat > 0.25 ? '#ffb020' : '#d8b25c'; g.fill();
  g.strokeStyle = '#7a5510'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6;
  for (let y = -26; y <= 26; y += 6) { g.beginPath(); g.moveTo(4, y); g.lineTo(12, y + 3); g.stroke(); }
  g.restore();
  if (m.sweep > 0.25) text(g, 'SWEEP!', b.x, b.y - 52, 19, '#ffb020', 'center', 900);
}

function drawParticles(g, m) {
  for (const p of m.particles) {
    g.fillStyle = `rgba(255,255,255,${Math.max(0, Math.min(0.9, p.life * 1.6))})`;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.29); g.fill();
  }
}

/** Predicted path dots for the current aim, power and curl. */
function drawAim(g, m) {
  let x = HACK.x, y = HACK.y;
  const speed = powerToSpeed(m.power);
  let vx = Math.cos(m.aimAngle) * speed, vy = Math.sin(m.aimAngle) * speed;
  const h = 1 / 60;
  g.save();
  for (let i = 0; i < 420; i++) {
    const sp = Math.hypot(vx, vy);
    if (sp < ICE.stopSpeed) break;
    const bend = m.curl * ICE.curlAccel * Math.min(1.6, 260 / Math.max(90, sp));
    vx += (-vy / sp) * bend * h; vy += (vx / sp) * bend * h;
    const next = Math.max(0, sp - ICE.friction * h);
    vx *= next / sp; vy *= next / sp;
    x += vx * h; y += vy * h;
    if (i % 9 === 0) {
      g.fillStyle = i < 40 ? 'rgba(232,72,63,.9)' : 'rgba(20,70,110,.55)';
      g.beginPath(); g.arc(x, y, i < 40 ? 4 : 3.2, 0, 6.29); g.fill();
    }
    if (x > SHEET.x + SHEET.w || y < SHEET.y || y > SHEET.y + SHEET.h) break;
  }
  // Resting ghost where the stone would stop.
  g.strokeStyle = 'rgba(232,72,63,.85)'; g.lineWidth = 2.5; g.setLineDash([5, 4]);
  g.beginPath(); g.arc(x, y, STONE_R, 0, 6.29); g.stroke();
  g.setLineDash([]);
  text(g, 'stops here', x, y - STONE_R - 13, 12, 'rgba(140,30,24,.9)', 'center', 800);
  g.restore();
}

function drawHud(g, m, ui) {
  // Left: title block.
  text(g, 'FROSTLINE', 56, 34, 30, '#eaf6ff', 'left', 900);
  text(g, 'BUTTON & BROOM CURLING', 58, 62, 13, '#8fc3e8', 'left', 800);
  // Centre: end + hammer, the two facts a curling fan checks first.
  rr(g, 452, 14, 376, 66, 14);
  g.fillStyle = 'rgba(10,38,60,.88)'; g.fill();
  g.strokeStyle = 'rgba(140,200,240,.5)'; g.lineWidth = 1.5; g.stroke();
  text(g, `END ${Math.min(m.end, ENDS)} OF ${ENDS}`, 640, 36, 26, '#ffffff', 'center', 900);
  drawHammerIcon(g, 512, 66, TEAMS[m.hammer].handle);
  text(g, `HAMMER: ${TEAMS[m.hammer].name}${m.hammer === 0 ? ' (YOU)' : ''}`, 650, 66, 17, TEAMS[m.hammer].handle === '#e8483f' ? '#ff9a92' : '#8fd0ff', 'center', 900);
  // Right: score boxes with stone pips.
  drawScoreBox(g, 856, 0, m);
  drawScoreBox(g, 1052, 1, m);
  // Per-end score strip, right-aligned under the score boxes.
  let sx = 856;
  text(g, 'ENDS', sx, 96, 12, '#8fc3e8', 'left', 800); sx += 52;
  for (let e = 0; e < ENDS; e++) {
    const line = m.endScores[e];
    const label = line ? `${line[0]}–${line[1]}` : '·–·';
    rr(g, sx, 84, 46, 24, 6);
    g.fillStyle = e === m.end - 1 ? 'rgba(255,176,32,.9)' : 'rgba(16,52,80,.85)'; g.fill();
    text(g, label, sx + 23, 97, 14, e === m.end - 1 ? '#231600' : '#cfe9fa', 'center', 800);
    sx += 52;
  }
  // Turn / message line under the title.
  const counting = m.counting();
  let status;
  if (m.phase === 'aim') status = m.isLastStone() ? 'Your hammer stone!' : 'Your throw.';
  else if (m.phase === 'aiWait') status = 'Glacier is reading the ice…';
  else if (m.phase === 'sliding') status = m.activeStone && m.activeStone.team === 0 ? 'Sweep! Wiggle mouse / SHIFT.' : 'Glacier stone running…';
  else status = '';
  if (counting.team >= 0 && (m.phase === 'aim' || m.phase === 'sliding' || m.phase === 'aiWait')) {
    status += `  Counting: ${TEAMS[counting.team].name} ${counting.points}.`;
  }
  text(g, status, 56, 96, 16, '#ffe1a8', 'left', 700);
  if (m.message && m.time < m.messageUntil) {
    // Message pill centred under the end/hammer box, clear of the strip.
    const w = Math.max(320, m.message.length * 10.2);
    rr(g, 640 - w / 2, 86, w, 30, 15);
    g.fillStyle = 'rgba(7,30,50,.92)'; g.fill();
    g.strokeStyle = 'rgba(255,217,77,.7)'; g.lineWidth = 1.5; g.stroke();
    text(g, m.message, 640, 102, 16.5, '#ffd94d', 'center', 800);
  }
  if (ui && ui.muted) text(g, 'MUTED (M)', 1224, 96, 13, '#ff9a92', 'right', 800);
}

function drawHammerIcon(g, x, y, color) {
  g.save(); g.translate(x, y); g.rotate(-0.6);
  g.fillStyle = '#c98d4b'; rr(g, -3, -2, 6, 20, 3); g.fill();
  g.fillStyle = color; rr(g, -13, -13, 26, 12, 4); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.5; rr(g, -13, -13, 26, 12, 4); g.stroke();
  g.restore();
}

function drawScoreBox(g, x, team, m) {
  const t = TEAMS[team];
  rr(g, x, 14, 172, 66, 14);
  g.fillStyle = 'rgba(10,38,60,.88)'; g.fill();
  g.strokeStyle = t.handle; g.lineWidth = 2.5; g.stroke();
  text(g, `${t.name} ${t.who}`, x + 16, 34, 15, '#cfe9fa', 'left', 800);
  text(g, String(m.scores[team]), x + 150, 42, 40, '#ffffff', 'right', 900);
  // Stones remaining this end, as pips.
  const left = m.phase === 'final' || m.phase === 'endSummary' ? 0 : m.stonesLeft(team);
  for (let i = 0; i < STONES_PER_END; i++) {
    g.beginPath(); g.arc(x + 22 + i * 20, 64, 7, 0, 6.29);
    g.fillStyle = i < left ? t.handle : 'rgba(255,255,255,.16)'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.stroke();
  }
  if (m.hammer === team) drawHammerIcon(g, x + 152, 64, t.handle);
}

function drawPanel(g, m, ui) {
  rr(g, 44, 568, 1192, 140, 16);
  g.fillStyle = 'rgba(8,32,52,.92)'; g.fill();
  g.strokeStyle = 'rgba(140,200,240,.4)'; g.lineWidth = 1.5; g.stroke();

  for (const r of buttonRects()) {
    const active = r.id.startsWith('preset:') && Math.abs(m.power - (SHOT_PRESETS.find((p) => 'preset:' + p.id === r.id)?.power ?? -99)) < 2 && m.phase === 'aim';
    rr(g, r.x, r.y, r.w, r.h, 10);
    g.fillStyle = active ? '#ffb020' : 'rgba(28,74,110,.95)'; g.fill();
    g.strokeStyle = active ? '#ffe1a8' : 'rgba(160,215,250,.55)'; g.lineWidth = 1.5; g.stroke();
    let label = r.label;
    if (r.id === 'difficulty') label = `CPU: ${DIFFICULTIES[m.difficulty].label.toUpperCase()} ▸`;
    if (r.id === 'pause') label = m.paused ? 'RESUME' : 'PAUSE';
    if (r.id === 'mute') label = ui && ui.muted ? 'UNMUTE' : 'SOUND';
    text(g, label, r.x + r.w / 2, r.y + r.h / 2, r.id === 'difficulty' ? 16 : 15, active ? '#231600' : '#eaf6ff', 'center', 800);
  }
  text(g, 'SHOT', 56, 578, 12, '#8fc3e8', 'left', 800);

  // Power meter with guard / draw / takeout markers.
  const px = 448, pw = 430, py = 598;
  text(g, 'POWER', px, 582, 14, '#8fc3e8', 'left', 800);
  text(g, m.phase === 'aim' ? (m.charging ? 'release to throw!' : 'hold mouse / SPACE to charge') : '', px + pw, 582, 14, '#ffe1a8', 'right', 700);
  rr(g, px, py, pw, 26, 8); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
  const fillW = pw * Math.max(0, Math.min(100, m.power)) / 100;
  const grad = g.createLinearGradient(px, 0, px + pw, 0);
  grad.addColorStop(0, '#37c978'); grad.addColorStop(0.55, '#ffb020'); grad.addColorStop(1, '#e8483f');
  rr(g, px, py, Math.max(10, fillW), 26, 8); g.fillStyle = grad; g.fill();
  for (const preset of SHOT_PRESETS) {
    const mx = px + pw * preset.power / 100;
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(mx, py - 4); g.lineTo(mx, py + 30); g.stroke();
    text(g, preset.label, mx, py + 40, 11, '#cfe9fa', 'center', 800);
  }
  text(g, String(Math.round(m.power)), px + Math.max(16, fillW - 14), py + 13, 15, '#10222f', 'center', 900);

  // Curl meter.
  const cx = 448, cw = 430, cy = 684;
  text(g, 'CURL  Q / E', cx, cy - 24, 14, '#8fc3e8', 'left', 800);
  rr(g, cx, cy - 9, cw, 18, 8); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx + cw / 2, cy - 13); g.lineTo(cx + cw / 2, cy + 13); g.stroke();
  const knobX = cx + cw / 2 + (m.curl / 3) * (cw / 2 - 14);
  g.beginPath(); g.arc(knobX, cy, 12, 0, 6.29);
  g.fillStyle = '#e8483f'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
  text(g, m.curl === 0 ? 'straight' : m.curl > 0 ? `bends right ×${m.curl}` : `bends left ×${-m.curl}`, cx + cw, cy - 24, 14, '#ffe1a8', 'right', 700);

  // Sweep meter + controls crib on the right.
  const sx = 916;
  text(g, 'SWEEPING', sx, 584, 14, '#8fc3e8', 'left', 800);
  rr(g, sx, 596, 288, 20, 8); g.fillStyle = 'rgba(255,255,255,.12)'; g.fill();
  rr(g, sx, 596, Math.max(8, 288 * m.sweep), 20, 8); g.fillStyle = '#ffb020'; g.fill();
  const lines = [
    'Mouse aim · hold + release: throw',
    '← → fine aim · ↑ ↓ power · Q/E curl',
    'Sweep: wiggle mouse / hold SHIFT',
    'P pause · M mute · R restart · H help',
  ];
  lines.forEach((line, i) => text(g, line, sx, 636 + i * 19, 14.5, '#cfe9fa', 'left', 600));
}

function drawTitle(g, m) {
  g.fillStyle = 'rgba(4,18,30,.45)'; g.fillRect(0, 124, VIEW.width, 448);
  rr(g, 120, 196, 560, 300, 22);
  g.fillStyle = 'rgba(7,30,50,.94)'; g.fill();
  g.strokeStyle = '#ffb020'; g.lineWidth = 3; g.stroke();
  text(g, 'FROSTLINE', 400, 248, 54, '#ffffff', 'center', 900);
  text(g, 'BUTTON & BROOM CURLING', 400, 288, 19, '#8fd0ff', 'center', 800);
  const lines = [
    'Six ends. Six stones a side. Closest to the button scores.',
    'Draw it in, guard it, or smash Glacier out of the house —',
    'then sweep like your life depends on it.',
  ];
  lines.forEach((line, i) => text(g, line, 400, 330 + i * 26, 17, '#e6f3fc', 'center', 600));
  rr(g, 250, 424, 300, 48, 12); g.fillStyle = '#e8483f'; g.fill();
  text(g, '▶  CLICK OR PRESS ENTER', 400, 449, 19, '#ffffff', 'center', 900);
  text(g, `CPU: ${DIFFICULTIES[m.difficulty].label} — press 1 / 2 / 3 to change`, 400, 486, 15, '#ffe1a8', 'center', 700);
}

function drawBanner(g, m, hint, title = null) {
  g.fillStyle = 'rgba(4,18,30,.5)'; g.fillRect(0, 124, VIEW.width, 448);
  rr(g, 300, 258, 680, 168, 22);
  g.fillStyle = 'rgba(7,30,50,.95)'; g.fill();
  g.strokeStyle = '#ffd94d'; g.lineWidth = 3; g.stroke();
  text(g, title || m.banner, 640, 316, title ? 44 : 31, '#ffffff', 'center', 900);
  text(g, `EMBER ${m.scores[0]} — ${m.scores[1]} GLACIER`, 640, 362, 24, '#ffe1a8', 'center', 800);
  text(g, hint, 640, 398, 17, '#8fd0ff', 'center', 700);
}

function drawFinal(g, m) {
  g.fillStyle = 'rgba(4,18,30,.55)'; g.fillRect(0, 124, VIEW.width, 448);
  rr(g, 330, 190, 620, 330, 24);
  g.fillStyle = 'rgba(7,30,50,.96)'; g.fill();
  g.strokeStyle = '#ffd94d'; g.lineWidth = 3.5; g.stroke();
  const w = m.winner();
  // Trophy cup.
  g.save(); g.translate(640, 252);
  g.fillStyle = '#ffd94d';
  g.beginPath(); g.moveTo(-34, -30); g.lineTo(34, -30); g.lineTo(26, 12); g.quadraticCurveTo(0, 30, -26, 12); g.closePath(); g.fill();
  g.strokeStyle = '#ffd94d'; g.lineWidth = 7;
  g.beginPath(); g.arc(-40, -14, 15, 1.2, 4.4); g.stroke();
  g.beginPath(); g.arc(40, -14, 15, -1.2, 1.9); g.stroke();
  rr(g, -6, 24, 12, 18, 3); g.fill();
  rr(g, -26, 42, 52, 10, 4); g.fill();
  g.restore();
  text(g, w === -1 ? 'A DRAW ON THE ICE' : w === 0 ? 'EMBER WINS THE FROSTLINE!' : 'GLACIER TAKES THE FROSTLINE', 640, 336, 32, '#ffffff', 'center', 900);
  text(g, `FINAL  EMBER ${m.scores[0]} — ${m.scores[1]} GLACIER`, 640, 376, 25, '#ffe1a8', 'center', 800);
  text(g, m.endScores.map((l, i) => `E${i + 1} ${l[0]}–${l[1]}`).join('   '), 640, 410, 17, '#cfe9fa', 'center', 700);
  rr(g, 490, 440, 300, 48, 12); g.fillStyle = '#e8483f'; g.fill();
  text(g, '↻  PLAY AGAIN (ENTER)', 640, 465, 19, '#ffffff', 'center', 900);
}

function drawHelp(g) {
  g.fillStyle = 'rgba(4,18,30,.72)'; g.fillRect(0, 0, VIEW.width, VIEW.height);
  rr(g, 300, 110, 680, 500, 22);
  g.fillStyle = 'rgba(7,30,50,.97)'; g.fill();
  g.strokeStyle = '#8fd0ff'; g.lineWidth = 2.5; g.stroke();
  text(g, 'HOW TO CURL', 640, 152, 34, '#ffffff', 'center', 900);
  const lines = [
    ['AIM', 'Move the mouse (or ← →). Dots preview the path.'],
    ['POWER', 'Hold mouse / SPACE to charge, release to throw.'],
    ['CURL', 'Q / E sets spin — the stone bends as it slows.'],
    ['SWEEP', 'Wiggle the mouse fast or hold SHIFT while it runs:'],
    ['', 'sweeping melts friction, so the stone travels farther'],
    ['', 'and curls less. The brush trail shows your work.'],
    ['SCORING', 'After 12 stones, the team closest to the button'],
    ['', 'scores one per stone nearer than the rival best.'],
    ['HAMMER', 'Last stone of the end. Score and you give it up;'],
    ['', 'blank the end and you keep it.'],
    ['HOG LINE', 'A stone stopping short of the hog line is removed.'],
    ['KEYS', 'P pause · M mute · R restart · 1/2/3 CPU level'],
  ];
  lines.forEach(([head, body], i) => {
    text(g, head, 360, 202 + i * 32, 16, '#ffb020', 'left', 900);
    text(g, body, 492, 202 + i * 32, 16.5, '#e6f3fc', 'left', 600);
  });
  text(g, 'Press H or click to close', 640, 580, 16, '#8fd0ff', 'center', 700);
}
