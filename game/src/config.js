// Frostline — Button & Broom: sheet geometry, teams and tuning.
// The whole match is played on one top-down sheet: hack on the left,
// house on the right, exactly as a broadcast overhead camera sees it.

export const VIEW = { width: 1280, height: 720 };
export const SHEET = { x: 56, y: 132, w: 1168, h: 424 };
export const CENTRE_Y = SHEET.y + SHEET.h / 2; // 344
export const HACK = { x: 158, y: CENTRE_Y };
export const HOUSE = { x: 1042, y: CENTRE_Y, r12: 112, r8: 76, r4: 40, button: 15 };
export const HOG_X = 812;
export const TEE_X = HOUSE.x;
export const BACK_X = 1184;
export const STONE_R = 17;

export const ENDS = 6;
export const STONES_PER_END = 6; // per team, so 12 deliveries an end

export const TEAMS = [
  {
    id: 'ember', name: 'EMBER', who: 'YOU',
    handle: '#e8483f', handleDark: '#a8231c', glow: 'rgba(232,72,63,.55)',
    banner: 'Ember throws — that is you',
  },
  {
    id: 'glacier', name: 'GLACIER', who: 'CPU',
    handle: '#1f7fd4', handleDark: '#0f4f8a', glow: 'rgba(31,127,212,.55)',
    banner: 'Glacier throws',
  },
];

export const DIFFICULTIES = [
  { id: 'casual', label: 'Casual', angleError: 0.038, speedError: 30, sweep: 0.25 },
  { id: 'club', label: 'Club', angleError: 0.019, speedError: 17, sweep: 0.55 },
  { id: 'pro', label: 'Pro', angleError: 0.009, speedError: 9, sweep: 0.85 },
];

// Ice physics, in sheet pixels and seconds.
export const ICE = {
  friction: 62,        // px/s^2 deceleration of an unswept stone
  sweptFriction: 42,   // while the brooms are working hard
  curlAccel: 2.3,      // lateral px/s^2 per unit of spin
  restitution: 0.92,   // stone-on-stone bounciness
  stopSpeed: 6,        // below this a stone is at rest
};

// Delivery speed from the power meter (0..100). The markers on the meter
// land near: guard ~8, draw to the button ~24, firm takeout ~62.
export function powerToSpeed(power) { return 205 + power * 5.7; }
export function speedToPower(speed) { return (speed - 205) / 5.7; }

export const SHOT_PRESETS = [
  { id: 'guard', label: 'GUARD', power: 9, hint: 'sit in front of the house' },
  { id: 'draw', label: 'DRAW', power: 25, hint: 'curl onto the button' },
  { id: 'takeout', label: 'TAKEOUT', power: 64, hint: 'smash a rival out' },
];
