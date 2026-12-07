// Team AI: formation shape that shifts with the ball, the nearest man
// pressing the carrier, support runs that open passing triangles, strikers
// who shoot in range, and keepers who read a shot and dive for it.
import { PITCH, CENTRE, GOAL_W, KEEPER_REACH, AI_SPEED, PLAYER_SPEED, SHOT_SPEED } from './config.js';
import { clamp, dist } from './random.js';
import { kickBall, passToMate, movePlayer } from './world.js';

function goalX(team) { return team === 0 ? PITCH.x + PITCH.w : PITCH.x; }
function ownGoalX(team) { return team === 0 ? PITCH.x : PITCH.x + PITCH.w; }

export function decideAiTeam(world, team, dt, human = null) {
  const b = world.ball;
  const mine = world.players.filter((p) => p.team === team);
  const theirs = world.players.filter((p) => p.team !== team);
  const weHave = b.owner && b.owner.team === team;
  const theyHave = b.owner && b.owner.team !== team;
  // Nearest of ours to the ball presses when we do not have it.
  let presser = null, pressD = 1e9;
  for (const p of mine) {
    if (p.role === 'gk') continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < pressD) { pressD = d; presser = p; }
  }
  for (const p of mine) {
    if (human && team === 0 && p.idx === world.activeIdx) continue; // human-driven
    if (p.diveT > 0) continue;
    if (p.role === 'gk') { keeper(world, p, dt); continue; }
    if (b.owner === p) { carryBall(world, p, dt); continue; }
    if (!b.owner && presser === p) { chaseLoose(world, p, dt); continue; }
    if (theyHave && presser === p) { pressCarrier(world, p, dt); continue; }
    // Shape: hold the formation spot, shifted toward the ball's side.
    const shiftX = (b.x - CENTRE.x) * 0.22;
    const shiftY = (b.y - CENTRE.y) * 0.18;
    let tx = p.homeX + shiftX, ty = p.homeY + shiftY;
    if (weHave && p.role === 'fw') { tx += team === 0 ? 60 : -60; } // support run ahead
    if (weHave && p.role === 'mf') { tx += team === 0 ? 30 : -30; }
    movePlayer(p, tx, ty, AI_SPEED * 0.82, dt);
    // A loose ball near a shaped player is theirs to gather.
    if (!b.owner && dist(p.x, p.y, b.x, b.y) < 90 && Math.hypot(b.vx, b.vy) < 160) chaseLoose(world, p, dt);
  }
}

function chaseLoose(world, p, dt) {
  const b = world.ball;
  movePlayer(p, b.x + b.vx * 0.12, b.y + b.vy * 0.12, PLAYER_SPEED, dt);
}

function pressCarrier(world, p, dt) {
  const b = world.ball;
  const o = b.owner;
  movePlayer(p, o.x, o.y, PLAYER_SPEED * 1.02, dt);
  if (dist(p.x, p.y, o.x, o.y) < 24 && p.kickCd <= 0) {
    p.kickCd = 0.8;
    if (world.rng() < 0.55) {
      // Won it: poke the ball loose toward our half's space.
      b.owner = null;
      b.vx = (p.team === 0 ? 1 : -1) * 190; b.vy = (world.rng() - 0.5) * 160;
      world.events.push({ type: 'tackle', team: p.team });
    }
  }
}

function carryBall(world, p, dt) {
  const b = world.ball;
  const gx = goalX(p.team);
  const toGoal = dist(p.x, p.y, gx, CENTRE.y);
  // Nearest opponent pressure decides pass vs dribble.
  let nearOpp = null, nd = 1e9;
  for (const o of world.players) {
    if (o.team === p.team) continue;
    const d = dist(p.x, p.y, o.x, o.y);
    if (d < nd) { nd = d; nearOpp = o; }
  }
  if (p.kickCd <= 0 && toGoal < 250 && Math.abs(p.y - CENTRE.y) < 190) {
    // Shoot: aim at a corner of the mouth, with lift.
    const corner = CENTRE.y + (world.rng() < 0.5 ? -1 : 1) * (GOAL_W / 2 - 14);
    kickBall(world, p, gx, corner, SHOT_SPEED * (0.82 + world.rng() * 0.25), 130 + world.rng() * 120);
    return;
  }
  if (p.kickCd <= 0 && nd < 64) {
    passToMate(world, p, gx, CENTRE.y);
    return;
  }
  // Dribble at goal, veering away from the nearest opponent.
  let tx = gx, ty = CENTRE.y + Math.sin(world.elapsed * 0.7 + p.idx) * 60;
  if (nearOpp && nd < 110) { ty = p.y + (p.y - nearOpp.y) * 1.4; tx = p.x + (gx - p.x) * 0.4; }
  ty = clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30);
  movePlayer(p, tx, ty, AI_SPEED, dt);
  p.stamina = Math.min(1, p.stamina + dt * 0.05);
}

function keeper(world, p, dt) {
  const b = world.ball;
  const gx = ownGoalX(p.team);
  const dir = p.team === 0 ? 1 : -1;
  p.x = gx + dir * 14;
  const towardUs = p.team === 0 ? b.vx < -60 : b.vx > 60;
  if (!b.owner && towardUs && Math.abs(b.x - gx) < 230) {
    // Read the shot: predict where it crosses the line and dive for it.
    const t = Math.abs((gx - b.x) / (b.vx || 1));
    const py = clamp(b.y + b.vy * t, CENTRE.y - GOAL_W, CENTRE.y + GOAL_W);
    if (p.diveT <= 0 && Math.abs(py - p.y) > 16) { p.diveT = 0.55; p.diveDir = Math.sign(py - p.y); }
    p.y += clamp(py - p.y, -560 * dt, 560 * dt);
    if (dist(p.x, p.y, b.x, b.y) < KEEPER_REACH && b.z < 60) {
      b.vx = dir * (170 + world.rng() * 120); b.vy = (world.rng() - 0.5) * 320; b.z = 0; b.vz = 0;
      world.events.push({ type: 'save', team: p.team });
    }
  } else if (!b.owner && dist(p.x, p.y, b.x, b.y) < 120 && Math.hypot(b.vx, b.vy) < 200) {
    movePlayer(p, b.x, b.y, AI_SPEED, dt); // come and claim a slow loose ball
  } else {
    // Set position: shade toward the ball's height, stay centred-ish.
    const ty = CENTRE.y + clamp((b.y - CENTRE.y) * 0.42, -GOAL_W / 2, GOAL_W / 2);
    p.y += clamp(ty - p.y, -190 * dt, 190 * dt);
    p.face = dir > 0 ? 0 : Math.PI;
  }
  p.y = clamp(p.y, CENTRE.y - GOAL_W / 2 - 26, CENTRE.y + GOAL_W / 2 + 26);
}
