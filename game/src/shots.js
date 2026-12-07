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
    world.crowdExcite = 0; // calm crowd for the opening frame
    resetKickoff(world, 0);
    world.phase = 'play'; world.elapsed = 1.2;
    run(world, 0.35);
  } else if (name === 'buildup') {
    world.score = [1, 0]; world.shots = [4, 2]; world.onTarget = [2, 1];
    world.crowdExcite = 0.35; // crowd warming up with the attack
    resetKickoff(world, 0);
    world.phase = 'play'; world.elapsed = world.totalSeconds * 0.32;
    // A midfield / final-third passing build-up spread across the whole
    // width — no empty half. The Lantern midfielder has just released a
    // pass toward the striker; a third Lantern makes a wide run beyond
    // them, and the Embers press in shape on both sides of the ball.
    place(world, 0, 0, PITCH.x + 46, CENTRE.y);
    place(world, 0, 1, 365, CENTRE.y + 112);
    const passer = place(world, 0, 3, 545, CENTRE.y + 37);
    const receiver = place(world, 0, 4, 760, CENTRE.y - 53);
    const runner = place(world, 0, 2, 950, CENTRE.y + 102);
    place(world, 1, 0, right - 22, CENTRE.y);
    place(world, 1, 4, 430, CENTRE.y - 88);
    place(world, 1, 3, 610, CENTRE.y + 77);
    place(world, 1, 1, 830, CENTRE.y - 8);
    place(world, 1, 2, right - 105, CENTRE.y - 113);
    passer.face = Math.atan2(receiver.y - passer.y, receiver.x - passer.x);
    receiver.face = Math.atan2(CENTRE.y - receiver.y, right - receiver.x);
    runner.face = -0.45;
    world.activeIdx = 4; // the active-player marker rings the receiver
    world.ball.owner = passer;
    run(world, 0.06);
    // Release the pass and freeze it halfway between the two Lanterns,
    // with its trail behind it. The Embers presser approaches from behind
    // the passer, clear of the ball's lane; nobody can collect it yet
    // (it is still travelling well above pick-up speed).
    const b = world.ball;
    const dx = receiver.x - passer.x, dy = receiver.y - passer.y;
    const dd = Math.hypot(dx, dy) || 1;
    b.owner = null; b.x = passer.x + 24; b.y = passer.y - 4; b.z = 2; b.vz = 30;
    b.vx = (dx / dd) * 560; b.vy = (dy / dd) * 560;
    run(world, 0.26);
    // Motion cues for the render: the three Lanterns involved are running.
    passer.vx = 105; passer.vy = -28; passer.runPhase = 1.3;
    receiver.vx = 135; receiver.vy = -18; receiver.runPhase = 2.6;
    runner.vx = 150; runner.vy = -55; runner.runPhase = 4.1;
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
    world.crowdExcite = 0.45; // a lively ground behind the results card
    world.poss = [101, 79];
    resetKickoff(world, 0);
    world.elapsed = world.totalSeconds;
    world.phase = 'full'; world.phaseT = 0.5;
    // Spread both teams wide around the (now narrower) results card —
    // card spans x 380–900, y 200–492 — so outfield players of BOTH teams
    // stay fully visible: Lanterns at the four corners of the card,
    // Embers along its four sides, keepers on their lines.
    place(world, 0, 0, PITCH.x + 46, CENTRE.y);
    place(world, 0, 1, 292, CENTRE.y - 192);
    place(world, 0, 2, 292, CENTRE.y + 192);
    place(world, 0, 3, 988, CENTRE.y - 192);
    place(world, 0, 4, 988, CENTRE.y + 192);
    place(world, 1, 0, right - 46, CENTRE.y);
    place(world, 1, 1, CENTRE.x, CENTRE.y - 216);
    place(world, 1, 2, CENTRE.x, CENTRE.y + 216);
    place(world, 1, 3, 330, CENTRE.y);
    place(world, 1, 4, 950, CENTRE.y);
    // Rest the ball out in the open, clear of the results card and of the
    // nearest player, so the frame still shows the ball too.
    world.ball.owner = null;
    world.ball.x = CENTRE.x + 412; world.ball.y = CENTRE.y + 168;
    world.ball.vx = 0; world.ball.vy = 0; world.ball.z = 0; world.ball.vz = 0;
    for (const p of world.players) if (p.team === 0) p.cheerT = 1.5;
  }
  return world;
}
export { GOAL_W };
