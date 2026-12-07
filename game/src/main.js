// Boot and the fixed-step game loop: human control of the Lanterns (move,
// pass, charged shot, sprint, tackle, slide), auto-switching to the man
// nearest the ball, the hidden live-status line, staged shot mode for the
// screenshots, and a scripted pilot mode used by the automated playtest.
import { MATCH_SECONDS, PLAYER_SPEED, SPRINT_SPEED, SHOT_SPEED } from './config.js';
import { clamp, dist } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, stepWorld, kickBall, passToMate, clockText } from './world.js';
import { render } from './render.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1) || 1;
const minsParam = Number(params.get('mins'));
const totalSeconds = minsParam > 0 ? minsParam * 60 : MATCH_SECONDS;
const pilot = params.get('pilot') === '1';
const shotName = params.get('shot');

const audio = createAudio();
const input = createInput(canvas);
let world = createWorld(seed, totalSeconds);
window.__world = world;
window.__status = () => statusEl.textContent;

function statusText() {
  const w = world;
  return `Lantern League LAN ${w.score[0]} - ${w.score[1]} EMB clock ${clockText(w)} half ${w.half} phase ${w.phase} shots ${w.shots[0]}-${w.shots[1]}`;
}
function pushStatus() { statusEl.textContent = statusText(); }

function startMatch() {
  if (world.phase === 'title') { world.phase = 'play'; world.phaseT = 0; audio.unlock(); audio.whistle(); }
  else if (world.phase === 'full') {
    world = createWorld(seed, totalSeconds);
    window.__world = world;
    world.phase = 'play'; audio.whistle();
  }
}

function humanControl(dt) {
  const w = world;
  if (w.phase !== 'play') return;
  // Auto-switch: control the outfield Lantern nearest the ball.
  let best = null, bd = 1e9;
  for (const p of w.players) {
    if (p.team !== 0 || p.role === 'gk') continue;
    const d = dist(p.x, p.y, w.ball.x, w.ball.y);
    if (d < bd) { bd = d; best = p; }
  }
  if (best) w.activeIdx = best.idx;
  const p = w.players[w.activeIdx];
  const mx = input.moveX(), my = input.moveY();
  const sprint = input.sprinting() && p.stamina > 0.05 && (mx || my);
  if (sprint) p.stamina = Math.max(0, p.stamina - dt * 0.32);
  else p.stamina = Math.min(1, p.stamina + dt * 0.14);
  const speed = sprint ? SPRINT_SPEED : PLAYER_SPEED;
  if (mx || my) {
    const d = Math.hypot(mx, my);
    p.vx = (mx / d) * speed; p.vy = (my / d) * speed;
    p.face = Math.atan2(my, mx);
  } else if (w.ball.owner !== p) { p.vx *= 0.8; p.vy *= 0.8; }
  if (w.ball.owner === p) {
    if (input.passPressed) { passToMate(w, p, input.aimX, input.aimY); audio.kick(0.5); }
    if (input.shootHeld) input.charge = clamp(input.charge + dt * 1.5, 0, 1);
    if (input.shootReleased) {
      const power = 0.45 + input.charge * 0.75;
      kickBall(w, p, input.aimX, input.aimY, SHOT_SPEED * power, 60 + input.charge * 190);
      audio.kick(power);
      input.charge = 0;
    }
  } else {
    input.charge = 0;
    const owner = w.ball.owner;
    if (owner && owner.team === 1 && dist(p.x, p.y, owner.x, owner.y) < 26) {
      if (input.passPressed && p.kickCd <= 0) { // standing tackle
        p.kickCd = 0.7;
        if (w.rng() < 0.6) { w.ball.owner = p; audio.save(); }
      }
      if (input.shootReleased && p.kickCd <= 0) { // slide tackle lunge
        p.kickCd = 0.9; p.slideT = 0.4;
        p.vx = Math.cos(p.face) * 300; p.vy = Math.sin(p.face) * 300;
        if (w.rng() < 0.5) { w.ball.owner = null; w.ball.vx = 150; w.ball.vy = (w.rng() - 0.5) * 140; }
      }
    }
  }
}

function drainEvents() {
  for (const e of world.events) {
    if (e.type === 'pass') audio.kick(0.35);
    if (e.type === 'shot') audio.kick(0.9);
    if (e.type === 'save') audio.save();
  }
  world.events.length = 0;
}

if (shotName) {
  stageScene(world, shotName);
  render(ctx, world, input, 1.25);
  pushStatus();
  window.__shotReady = true;
} else {
  if (pilot) { world.phase = 'play'; }
  let last = performance.now(), acc = 0, statusT = 0;
  function frame(now) {
    let dt = (now - last) / 1000; last = now;
    if (dt > 0.1) dt = 0.1;
    acc += dt;
    const step = 1 / 60;
    while (acc >= step) {
      if (input.startPressed || (pilot && world.phase === 'title')) startMatch();
      if (input.anyInput) audio.unlock();
      audio.setMuted(input.muted);
      if (!pilot) humanControl(step);
      stepWorld(world, step, pilot ? null : { pilot: false }, audio);
      drainEvents();
      input.endFrame();
      acc -= step;
    }
    statusT += dt;
    if (statusT > 0.2) { statusT = 0; pushStatus(); }
    render(ctx, world, input, now / 1000);
    requestAnimationFrame(frame);
  }
  pushStatus();
  requestAnimationFrame(frame);
}
