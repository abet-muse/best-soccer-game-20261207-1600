// Deterministic staged scenes for the screenshots. Each scene is set up on
// the real world state and then played forward through the real simulation
// (stepWorld with the AI in charge of both teams), so every frame is a true
// render of the game — kickoff shape, a live attack, an actual scored goal
// with the keeper diving, and the full-time card over the pitch.
import { PITCH, CENTRE, GOAL_W } from './config.js';
import { resetKickoff, stepWorld } from './world.js';

function run(world, seconds) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) stepWorld(world, dt, null, null);
}
function place(world, team, idx, x, y) {
  const p = world.players[team * 5 + idx];
  p.x = x; p.y = y; p.homeX = x; p.homeY = y; p.vx = 0; p.vy = 0;
  return p;
}

export function stageScene(world, name) {
  const right = PITCH.x + PITCH.w;
  if (name === 'kickoff') {
    world.score = [0, 0];
    resetKickoff(world, 0);
    world.phase = 'play'; world.elapsed = 1.2;
    run(world, 0.35);
  } else if (name === 'attack') {
    world.score = [1, 0]; world.shots = [4, 2]; world.onTarget = [2, 1];
    resetKickoff(world, 1);
    world.phase = 'play'; world.elapsed = world.totalSeconds * 0.38;
    // A Lantern attack in the final third: carrier, two runners making a
    // passing triangle, Embers back-pedalling, keeper set on his line.
    const fw = place(world, 0, 4, right - 300, CENTRE.y + 66);
    place(world, 0, 3, right - 430, CENTRE.y - 58);
    place(world, 0, 1, right - 520, CENTRE.y + 130);
    place(world, 0, 2, right - 560, CENTRE.y - 170);
    place(world, 1, 1, right - 170, CENTRE.y - 66);
    place(world, 1, 2, right - 150, CENTRE.y + 96);
    place(world, 1, 3, right - 260, CENTRE.y + 6);
    place(world, 1, 4, right - 420, CENTRE.y - 120);
    world.ball.owner = fw; fw.face = 0;
    run(world, 0.55);
    // The carrier slips the pass forward; freeze it mid-flight with a trail.
    const b = world.ball;
    b.owner = null; b.x = fw.x + 26; b.y = fw.y - 6;
    b.vx = 470; b.vy = -120;
    run(world, 0.16);
  } else if (name === 'goal') {
    world.score = [1, 0]; world.shots = [6, 3]; world.onTarget = [3, 1];
    resetKickoff(world, 1);
    world.phase = 'play'; world.elapsed = world.totalSeconds * 0.40;
    const scorer = place(world, 0, 4, right - 150, CENTRE.y - 30);
    place(world, 0, 3, right - 300, CENTRE.y + 90);
    place(world, 1, 1, right - 210, CENTRE.y + 60);
    place(world, 1, 2, right - 330, CENTRE.y - 110);
    const keeper = world.players[5];
    keeper.x = right - 14; keeper.y = CENTRE.y + 44;
    // A real shot from the edge of the box, struck hard into the far corner:
    // the sim scores it while the keeper reads the line and dives.
    const b = world.ball;
    b.owner = null; b.x = scorer.x + 18; b.y = scorer.y;
    b.vx = 900; b.vy = -34; b.vz = 120;
    scorer.kickCd = 0.4; world.shots[0]++;
    run(world, 0.5);
    if (world.phase !== 'goal') { // the keeper got a glove on that one: a close-range second strike, keeper already committed
      b.owner = null; b.x = right - 42; b.y = CENTRE.y - 22; b.vx = 780; b.vy = 10; b.z = 3; b.vz = 40;
      keeper.diveT = 0.55; keeper.diveDir = -1; keeper.y = CENTRE.y + 40;
      run(world, 0.16);
    }
    world.crowdExcite = 1;
  } else if (name === 'fulltime') {
    world.score = [2, 1]; world.shots = [8, 5]; world.onTarget = [4, 2];
    world.poss = [101, 79];
    resetKickoff(world, 0);
    world.elapsed = world.totalSeconds;
    world.phase = 'full'; world.phaseT = 0.5;
    // Rest the ball out in the open, clear of the results card, so the frame
    // still shows the ball alongside the pitch, goals and both teams.
    world.ball.owner = null;
    world.ball.x = CENTRE.x + 330; world.ball.y = CENTRE.y + 168;
    for (const p of world.players) if (p.team === 0) p.cheerT = 1.5;
  }
  return world;
}
export { GOAL_W };
