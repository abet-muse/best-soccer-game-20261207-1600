// Lantern League tuning: pitch geometry, kits, match length and speeds.
// The canvas is 1280x720 logical pixels; the pitch sits inside a surround of
// stands, hoardings and dugouts so every frame shows a whole ground.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PITCH = { x: 150, y: 118, w: 980, h: 500 };
export const GOAL_W = 118;          // goal mouth height in pitch pixels
export const GOAL_DEPTH = 26;       // how far the net box sticks out
export const CENTRE = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
export const PLAYER_R = 13;
export const BALL_R = 8;
export const MATCH_MINUTES = 90;    // displayed match clock
export const MATCH_SECONDS = 180;   // real seconds for a full match
export const HALF_SECONDS = MATCH_SECONDS / 2;
export const PLAYER_SPEED = 178;    // px per second, jogging
export const SPRINT_SPEED = 248;
export const AI_SPEED = 168;
export const BALL_FRICTION = 0.42;  // velocity kept per second while rolling
export const PASS_SPEED = 430;
export const SHOT_SPEED = 640;
export const KEEPER_REACH = 46;
export const TEAMS = [
  { code: 'LAN', name: 'Lanterns', kit: '#17b8a6', trim: '#eafffa', shorts: '#0b3d4a', skin: '#e8b08a' },
  { code: 'EMB', name: 'Embers', kit: '#f2604c', trim: '#fff3e8', shorts: '#571f16', skin: '#c98a5e' },
];
export const KEEPER_KIT = '#ffd23e';
// Formation spots as fractions of pitch width/height for the team attacking
// right; the away side is mirrored. Order: keeper, two defenders, mid, striker.
export const FORMATION = [
  { x: 0.045, y: 0.50, role: 'gk' },
  { x: 0.24, y: 0.26, role: 'df' },
  { x: 0.24, y: 0.74, role: 'df' },
  { x: 0.46, y: 0.50, role: 'mf' },
  { x: 0.66, y: 0.50, role: 'fw' },
];
