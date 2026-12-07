// Match state and simulation: players, ball physics, goals, the clock,
// halves, kickoff resets and the running stats the full-time card shows.
import { PITCH, CENTRE, FORMATION, GOAL_W, PLAYER_R, BALL_R, BALL_FRICTION, PASS_SPEED, SHOT_SPEED, PLAYER_SPEED, SPRINT_SPEED, MATCH_SECONDS } from './config.js';
import { makeRng, clamp, dist } from './random.js';
import { decideAiTeam } from './ai.js';

export function formationSpot(team, i) {
  const f = FORMATION[i];
  const fx = team === 0 ? f.x : 1 - f.x;
  return { x: PITCH.x + fx * PITCH.w, y: PITCH.y + f.y * PITCH.h };
}

export function createWorld(seed = 1, totalSeconds = MATCH_SECONDS) {
  const rng = makeRng(seed * 7919 + 13);
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const s = formationSpot(team, i);
      players.push({
        team, idx: i, role: FORMATION[i].role,
        x: s.x, y: s.y, vx: 0, vy: 0, homeX: s.x, homeY: s.y,
        stamina: 1, face: team === 0 ? 0 : Math.PI, kickCd: 0,
        diveT: 0, diveDir: 0, cheerT: 0, slideT: 0, runPhase: rng() * 6.28,
      });
    }
  }
  const world = {
    rng, players, totalSeconds,
    ball: { x: CENTRE.x, y: CENTRE.y, vx: 0, vy: 0, z: 0, vz: 0, owner: null, trail: [], lastTouch: 0 },
    phase: 'title', phaseT: 0, half: 1, elapsed: 0,
    score: [0, 0], shots: [0, 0], onTarget: [0, 0], poss: [0, 0],
    activeIdx: 4, lastScorer: -1, lastGoalTeam: -1, goalT: 0,
    kickoffTeam: 0, events: [], crowdExcite: 0,
  };
  resetKickoff(world, 0);
  return world;
}

export function resetKickoff(world, concedingTeam) {
  world.kickoffTeam = concedingTeam;
  for (const p of world.players) {
    const s = formationSpot(p.team, p.idx);
    // The team taking kickoff crowds the centre spot a little.
    if (p.team === concedingTeam && p.role === 'fw') { s.x = CENTRE.x + (p.team === 0 ? -16 : 16); s.y = CENTRE.y; }
    if (p.team === concedingTeam && p.role === 'mf') { s.x = CENTRE.x + (p.team === 0 ? -34 : 34); s.y = CENTRE.y + 22; }
    p.x = s.x; p.y = s.y; p.vx = 0; p.vy = 0; p.diveT = 0; p.slideT = 0;
    p.homeX = s.x; p.homeY = s.y;
  }
  const b = world.ball;
  b.x = CENTRE.x; b.y = CENTRE.y; b.vx = 0; b.vy = 0; b.z = 0; b.vz = 0; b.trail.length = 0;
  b.owner = world.players[concedingTeam * 5 + 4];
}

export function matchMinute(world) {
  return Math.min(90, (world.elapsed / world.totalSeconds) * 90);
}
export function clockText(world) {
  const m = matchMinute(world);
  const mm = Math.floor(m); const ss = Math.floor((m - mm) * 60);
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function kickBall(world, player, tx, ty, speed, lift = 0) {
  const b = world.ball;
  const dx = tx - b.x, dy = ty - b.y;
  const d = Math.hypot(dx, dy) || 1;
  b.vx = (dx / d) * speed; b.vy = (dy / d) * speed;
  b.vz = lift; b.owner = null; b.lastTouch = player.team;
  player.kickCd = 0.35;
  world.events.push({ type: lift > 0 ? 'shot' : 'pass', team: player.team, power: speed / SHOT_SPEED });
  if (lift > 0) world.shots[player.team]++;
}

export function passToMate(world, player, aimX, aimY) {
  // Pick the team-mate best aligned with the aim direction, else aim point.
  let best = null, bestScore = -1;
  for (const p of world.players) {
    if (p.team !== player.team || p === player || p.role === 'gk') continue;
    const dx = p.x - player.x, dy = p.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const ax = aimX - player.x, ay = aimY - player.y;
    const ad = Math.hypot(ax, ay) || 1;
    const align = (dx / d) * (ax / ad) + (dy / d) * (ay / ad);
    const score = align * 2 - d / 900;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  if (best && bestScore > 0.1) {
    const lead = 0.25;
    kickBall(world, player, best.x + best.vx * lead, best.y + best.vy * lead, PASS_SPEED);
  } else {
    kickBall(world, player, aimX, aimY, PASS_SPEED * 0.9);
  }
}

function movePlayer(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 3) { p.vx *= 0.7; p.vy *= 0.7; return; }
  const sp = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = (dx / d) * sp; p.vy = (dy / d) * sp;
  p.face = Math.atan2(dy, dx);
}

export function stepWorld(world, dt, human, audio) {
  world.phaseT += dt;
  if (world.phase === 'title' || world.phase === 'full') return;
  if (world.phase === 'goal') {
    world.goalT -= dt;
    world.crowdExcite = Math.max(0, world.crowdExcite - dt * 0.25);
    stepBodies(world, dt, true);
    if (world.goalT <= 0) { world.phase = 'play'; resetKickoff(world, 1 - world.lastGoalTeam); }
    return;
  }
  if (world.phase === 'half') {
    if (world.phaseT > 2.2) {
      world.half = 2; world.phase = 'play'; world.phaseT = 0;
      resetKickoff(world, 1 - world.kickoffTeam);
    }
    return;
  }
  // phase === 'play'
  world.elapsed += dt;
  const halfLen = world.totalSeconds / 2;
  if (world.half === 1 && world.elapsed >= halfLen) {
    world.phase = 'half'; world.phaseT = 0; world.events.push({ type: 'whistle' });
    if (audio) audio.whistle(true);
    return;
  }
  if (world.elapsed >= world.totalSeconds) {
    world.phase = 'full'; world.phaseT = 0; world.events.push({ type: 'whistle' });
    if (audio) audio.whistle(true);
    return;
  }
  decideAiTeam(world, 1, dt);
  decideAiTeam(world, 0, dt, human);
  stepBodies(world, dt, false);
  stepBall(world, dt, audio);
}

function stepBodies(world, dt, celebrateOnly) {
  const b = world.ball;
  for (const p of world.players) {
    if (p.kickCd > 0) p.kickCd -= dt;
    if (p.diveT > 0) p.diveT -= dt;
    if (p.slideT > 0) p.slideT -= dt;
    if (p.cheerT > 0) p.cheerT -= dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.x = clamp(p.x, PITCH.x - 14, PITCH.x + PITCH.w + 14);
    p.y = clamp(p.y, PITCH.y + 10, PITCH.y + PITCH.h - 10);
    if (Math.abs(p.vx) + Math.abs(p.vy) > 12) p.runPhase += dt * 11;
    if (celebrateOnly) { p.vx *= 0.86; p.vy *= 0.86; }
  }
  // Gentle separation so players never stack into one blob.
  const ps = world.players;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], c = ps[j];
    const dx = c.x - a.x, dy = c.y - a.y;
    const d = Math.hypot(dx, dy);
    if (d > 0.01 && d < PLAYER_R * 1.7) {
      const push = (PLAYER_R * 1.7 - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push; c.x += ux * push; c.y += uy * push;
    }
  }
  if (b.owner) {
    const o = b.owner;
    b.x = o.x + Math.cos(o.face) * (PLAYER_R + BALL_R - 2);
    b.y = o.y + Math.sin(o.face) * (PLAYER_R + BALL_R - 2);
    b.vx = o.vx; b.vy = o.vy;
  }
}

function stepBall(world, dt, audio) {
  const b = world.ball;
  if (b.owner) { world.poss[b.owner.team] += dt; b.trail.length = 0; return; }
  b.trail.unshift({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 9) b.trail.pop();
  b.x += b.vx * dt; b.y += b.vy * dt;
  if (b.z > 0 || b.vz > 0) { b.z += b.vz * dt; b.vz -= 620 * dt; if (b.z <= 0) { b.z = 0; b.vz = 0; } }
  const keep = Math.pow(BALL_FRICTION, dt);
  b.vx *= keep; b.vy *= keep;
  const inMouth = Math.abs(b.y - CENTRE.y) < GOAL_W / 2;
  // Goal lines: a goal, or the netting swallows the ball.
  if (b.x < PITCH.x - 6 && inMouth) return scoreGoal(world, 1, audio);
  if (b.x > PITCH.x + PITCH.w + 6 && inMouth) return scoreGoal(world, 0, audio);
  if (b.x < PITCH.x - 20) { b.x = PITCH.x - 20; b.vx = Math.abs(b.vx) * 0.3; }
  if (b.x > PITCH.x + PITCH.w + 20) { b.x = PITCH.x + PITCH.w + 20; b.vx = -Math.abs(b.vx) * 0.3; }
  if (b.x < PITCH.x && !inMouth) { b.x = PITCH.x; b.vx = Math.abs(b.vx) * 0.55; }
  if (b.x > PITCH.x + PITCH.w && !inMouth) { b.x = PITCH.x + PITCH.w; b.vx = -Math.abs(b.vx) * 0.55; }
  if (b.y < PITCH.y) { b.y = PITCH.y; b.vy = Math.abs(b.vy) * 0.55; }
  if (b.y > PITCH.y + PITCH.h) { b.y = PITCH.y + PITCH.h; b.vy = -Math.abs(b.vy) * 0.55; }
  // Pick-up: a player arriving at a slow loose ball takes possession.
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of world.players) {
    if (p.kickCd > 0 || p.diveT > 0) continue;
    if (dist(p.x, p.y, b.x, b.y) < PLAYER_R + BALL_R + 2) {
      if (p.role === 'gk' && speed > 200) continue; // keeper handles shots in ai.js dives
      if (speed < 330) { b.owner = p; b.vx = 0; b.vy = 0; b.z = 0; return; }
    }
  }
}

export function scoreGoal(world, team, audio) {
  world.score[team]++;
  world.onTarget[team]++;
  world.lastGoalTeam = team; world.lastScorer = team;
  world.phase = 'goal'; world.goalT = 2.6; world.phaseT = 0;
  world.crowdExcite = 1;
  const b = world.ball;
  b.vx *= 0.2; b.vy *= 0.2;
  for (const p of world.players) if (p.team === team) p.cheerT = 2.4;
  world.events.push({ type: 'goal', team });
  if (audio) { audio.goalCheer(); audio.whistle(); }
}

export { movePlayer, PLAYER_SPEED, SPRINT_SPEED };
