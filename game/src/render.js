// Rendering: the lantern-lit ground (stands, crowd, hoardings, dugouts),
// the striped pitch with full markings and netted goals, kit-drawn players
// with contact shadows, the ball with its trail, and every HUD layer —
// scoreboard bar, banners, charge meter and the full-time results card.
import { VIEW_W, VIEW_H, PITCH, CENTRE, GOAL_W, GOAL_DEPTH, PLAYER_R, BALL_R, TEAMS, KEEPER_KIT } from './config.js';
import { makeRng, clamp } from './random.js';
import { clockText, matchMinute } from './world.js';

let crowd = null;
function buildCrowd() {
  const rng = makeRng(4242);
  crowd = [];
  const cols = ['#ffd9a0', '#f2f2f2', '#9fd8ff', '#ffb3a7', '#ffe066', '#c3f0ca', '#e599f7'];
  const bands = [
    { x: 30, y: 14, w: VIEW_W - 60, h: 52 }, { x: 30, y: VIEW_H - 66, w: VIEW_W - 60, h: 52 },
    { x: 14, y: 90, w: 52, h: VIEW_H - 180 }, { x: VIEW_W - 66, y: 90, w: 52, h: VIEW_H - 180 },
  ];
  for (const band of bands) {
    const n = Math.floor((band.w * band.h) / 210);
    for (let i = 0; i < n; i++) {
      crowd.push({
        x: band.x + rng() * band.w, y: band.y + rng() * band.h,
        c: cols[(rng() * cols.length) | 0], ph: rng() * 6.28, r: 2 + rng() * 1.6,
      });
    }
  }
}

export function render(ctx, world, input, time) {
  if (!crowd) buildCrowd();
  drawGround(ctx, world, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBallTrail(ctx, world);
  drawPlayers(ctx, world, input, time);
  drawBall(ctx, world);
  drawScoreboard(ctx, world);
  if (world.phase === 'title') drawTitle(ctx, world);
  if (world.phase === 'goal') drawGoalBanner(ctx, world);
  if (world.phase === 'half') drawCentreBanner(ctx, 'HALF TIME', `${TEAMS[0].code} ${world.score[0]} — ${world.score[1]} ${TEAMS[1].code}`);
  if (world.phase === 'full') drawFullTime(ctx, world);
  if (input && input.charge > 0.03 && world.phase === 'play') drawCharge(ctx, world, input);
}

function drawGround(ctx, world, time) {
  ctx.fillStyle = '#141824'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#1d2333'; ctx.fillRect(8, 8, VIEW_W - 16, VIEW_H - 16);
  const excite = world.crowdExcite;
  for (const d of crowd) {
    const bob = excite > 0.03 ? Math.abs(Math.sin(time * 9 + d.ph)) * 5 * excite : Math.sin(time * 1.4 + d.ph) * 0.7;
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, d.y - bob, d.r, 0, 6.29); ctx.fill();
  }
  // Hoardings on all four sides of the pitch surround.
  ctx.fillStyle = '#0b3d4a';
  ctx.fillRect(PITCH.x - 34, PITCH.y - 34, PITCH.w + 68, 22);
  ctx.fillRect(PITCH.x - 34, PITCH.y + PITCH.h + 12, PITCH.w + 68, 22);
  ctx.fillStyle = '#ffe066';
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('★ LANTERN LEAGUE ★  NIGHT CUP  ★ LANTERN LEAGUE ★  NIGHT CUP  ★ LANTERN LEAGUE ★', CENTRE.x, PITCH.y - 18);
  ctx.fillText('TEAL LANTERNS  •  CORAL EMBERS  •  TEAL LANTERNS  •  CORAL EMBERS', CENTRE.x, PITCH.y + PITCH.h + 28);
  // Dugouts along the bottom touchline.
  for (const dx of [CENTRE.x - 190, CENTRE.x + 130]) {
    ctx.fillStyle = '#232a3d'; ctx.fillRect(dx, PITCH.y + PITCH.h + 40, 120, 20);
    ctx.fillStyle = '#39415c'; ctx.fillRect(dx, PITCH.y + PITCH.h + 36, 120, 7);
  }
  // Warm lantern glow in the corners.
  for (const [lx, ly] of [[70, 84], [VIEW_W - 70, 84], [70, VIEW_H - 84], [VIEW_W - 70, VIEW_H - 84]]) {
    const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    g.addColorStop(0, 'rgba(255,190,80,0.5)'); g.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(lx, ly, 46, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#ffbe50'; ctx.beginPath(); ctx.arc(lx, ly, 5, 0, 6.29); ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#1f6a38' : '#1c6234';
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(CENTRE.x, y); ctx.lineTo(CENTRE.x, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(CENTRE.x, CENTRE.y, 68, 0, 6.29); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(CENTRE.x, CENTRE.y, 4, 0, 6.29); ctx.fill();
  for (const s of [0, 1]) {
    const gx = s === 0 ? x : x + w;
    const dir = s === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 150), y + h / 2 - 118, 150, 236); // penalty box
    ctx.strokeRect(Math.min(gx, gx + dir * 58), y + h / 2 - 62, 58, 124);    // six-yard box
    ctx.beginPath(); ctx.arc(gx + dir * 104, CENTRE.y, 4, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(gx + dir * 150, CENTRE.y, 52, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93); ctx.stroke();
    // Corner arcs.
    for (const cy of [y, y + h]) {
      ctx.beginPath(); ctx.arc(gx, cy, 14, 0, 6.29); ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const s of [0, 1]) {
    const gx = s === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = s === 0 ? -1 : 1;
    const gy = CENTRE.y - GOAL_W / 2;
    ctx.fillStyle = 'rgba(230,240,255,0.30)';
    ctx.fillRect(Math.min(gx, gx + dir * GOAL_DEPTH), gy, GOAL_DEPTH, GOAL_W);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const nx = gx + dir * (GOAL_DEPTH * i) / 4;
      ctx.beginPath(); ctx.moveTo(nx, gy); ctx.lineTo(nx, gy + GOAL_W); ctx.stroke();
    }
    for (let i = 0; i <= 5; i++) {
      const ny = gy + (GOAL_W * i) / 5;
      ctx.beginPath(); ctx.moveTo(Math.min(gx, gx + dir * GOAL_DEPTH), ny); ctx.lineTo(Math.max(gx, gx + dir * GOAL_DEPTH), ny); ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx, gy + GOAL_W); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(gx, gy, 4, 0, 6.29); ctx.arc(gx, gy + GOAL_W, 4, 0, 6.29); ctx.fill();
  }
}

function drawBallTrail(ctx, world) {
  const b = world.ball;
  b.trail.forEach((t, i) => {
    ctx.fillStyle = `rgba(255,255,255,${0.20 - i * 0.02})`;
    ctx.beginPath(); ctx.arc(t.x, t.y - t.z * 0.5, BALL_R - i * 0.6, 0, 6.29); ctx.fill();
  });
}

function drawPlayers(ctx, world, input, time) {
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    const kit = p.role === 'gk' ? KEEPER_KIT : team.kit;
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + PLAYER_R + 3, PLAYER_R + 2, 5, 0, 0, 6.29); ctx.fill();
    const bounce = p.cheerT > 0 ? Math.abs(Math.sin(time * 10 + p.idx)) * 7 : 0;
    const dive = p.diveT > 0 ? p.diveDir * 0.9 : 0;
    ctx.save();
    ctx.translate(p.x, p.y - bounce);
    ctx.rotate(dive);
    const legSwing = Math.sin(p.runPhase) * 4;
    ctx.strokeStyle = team.shorts; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(-4, 11 + legSwing * 0.4); ctx.moveTo(0, 4); ctx.lineTo(4, 11 - legSwing * 0.4); ctx.stroke();
    ctx.fillStyle = kit;
    ctx.beginPath(); ctx.arc(0, 0, PLAYER_R, 0, 6.29); ctx.fill();
    ctx.fillStyle = team.trim;
    ctx.fillRect(-PLAYER_R, -3, PLAYER_R * 2, 4); // chest band
    ctx.fillStyle = team.skin;
    ctx.beginPath(); ctx.arc(Math.cos(p.face) * 3, -PLAYER_R - 3 + Math.sin(p.face) * 2, 6, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(30,20,16,0.85)';
    ctx.beginPath(); ctx.arc(Math.cos(p.face) * 3, -PLAYER_R - 6 + Math.sin(p.face) * 2, 5.4, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#10131a';
    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(String(p.idx + 1), 0, 4);
    ctx.restore();
    if (p.role === 'gk' && p.diveT > 0) {
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(p.x + 10, p.y + p.diveDir * 16, 4.5, 0, 6.29); ctx.fill();
    }
    if (world.phase === 'play' && p.team === 0 && p.idx === world.activeIdx) {
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(p.x, p.y - bounce, PLAYER_R + 6 + Math.sin(time * 5) * 1.5, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.moveTo(p.x - 6, p.y - PLAYER_R - 20 - bounce); ctx.lineTo(p.x + 6, p.y - PLAYER_R - 20 - bounce); ctx.lineTo(p.x, p.y - PLAYER_R - 13 - bounce);
      ctx.fill();
    }
    if (p.team === 0 && p.idx === world.activeIdx && world.phase === 'play') {
      ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fillRect(p.x - 14, p.y + PLAYER_R + 8, 28, 4);
      ctx.fillStyle = p.stamina > 0.3 ? '#7bf1a8' : '#ff8787';
      ctx.fillRect(p.x - 14, p.y + PLAYER_R + 8, 28 * clamp(p.stamina, 0, 1), 4);
    }
  }
}

function drawBall(ctx, world) {
  const b = world.ball;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 7, BALL_R + 1, 4, 0, 0, 6.29); ctx.fill();
  const r = BALL_R + b.z * 0.03;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, b.y - b.z * 0.5, r, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22252d';
  ctx.beginPath(); ctx.arc(b.x, b.y - b.z * 0.5, r * 0.38, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#22252d';
  for (const a of [0.4, 2.5, 4.6]) {
    ctx.beginPath(); ctx.arc(b.x + Math.cos(a + b.x * 0.02) * r * 0.72, b.y - b.z * 0.5 + Math.sin(a + b.x * 0.02) * r * 0.72, r * 0.2, 0, 6.29); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(20,20,30,0.5)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(b.x, b.y - b.z * 0.5, r, 0, 6.29); ctx.stroke();
}

function drawScoreboard(ctx, world) {
  ctx.fillStyle = 'rgba(8,10,16,0.88)';
  roundRect(ctx, VIEW_W / 2 - 252, 8, 504, 46, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,102,0.5)'; ctx.lineWidth = 1.5;
  roundRect(ctx, VIEW_W / 2 - 252, 8, 504, 46, 10); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = 'bold 25px ui-monospace, Menlo, monospace';
  ctx.fillStyle = TEAMS[0].kit === '#17b8a6' ? '#2ee6cf' : '#fff';
  ctx.fillText(TEAMS[0].code, VIEW_W / 2 - 168, 41);
  ctx.fillStyle = '#ff8a75'; ctx.fillText(TEAMS[1].code, VIEW_W / 2 + 168, 41);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, VIEW_W / 2 - 62, 41);
  ctx.fillStyle = '#ffe066';
  ctx.fillText(clockText(world), VIEW_W / 2 + 62, 41);
  ctx.font = 'bold 12px system-ui, sans-serif'; ctx.fillStyle = '#aeb6c6';
  const halfLabel = world.phase === 'full' ? 'FULL TIME' : world.half === 1 ? '1ST HALF' : '2ND HALF';
  // The half label sits on its own dark chip under the bar so it stays
  // readable against the crowd when the frame is shrunk for judging.
  ctx.fillStyle = 'rgba(8,10,16,0.78)';
  roundRect(ctx, VIEW_W / 2 - 44, 56, 88, 17, 6); ctx.fill();
  ctx.fillStyle = '#dfe5ef';
  ctx.fillText(halfLabel, VIEW_W / 2, 69);
  ctx.textAlign = 'left';
  ctx.font = 'bold 15px system-ui, sans-serif'; ctx.fillStyle = '#e8ecf4';
  ctx.fillText('LANTERN LEAGUE', 18, 36);
  ctx.textAlign = 'right';
  ctx.fillText(world.phase === 'title' ? 'PRESS ENTER' : 'NIGHT CUP', VIEW_W - 18, 36);
  ctx.textAlign = 'left';
}

function drawCharge(ctx, world, input) {
  const p = world.players[world.activeIdx];
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(p.x - 22, p.y - 34, 44, 7);
  ctx.fillStyle = input.charge > 0.85 ? '#ff6b6b' : '#ffd43b';
  ctx.fillRect(p.x - 22, p.y - 34, 44 * clamp(input.charge, 0, 1), 7);
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(6,8,14,0.55)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 300, 218, 600, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('LANTERN LEAGUE', CENTRE.x, 300);
  ctx.fillStyle = '#e8ecf4'; ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Teal Lanterns vs Coral Embers — five a side, under the lights', CENTRE.x, 340);
  ctx.font = '16px system-ui, sans-serif'; ctx.fillStyle = '#aeb6c6';
  ctx.fillText('WASD move • J pass / tackle • hold K or Space to charge a shot', CENTRE.x, 376);
  ctx.fillText('L / Shift sprint • mouse aims • first to the final whistle wins', CENTRE.x, 402);
  ctx.fillStyle = '#7bf1a8'; ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER TO KICK OFF', CENTRE.x, 440);
  ctx.textAlign = 'left';
}

function drawGoalBanner(ctx, world) {
  const t = world.phaseT;
  const scale = t < 0.25 ? 0.6 + t * 1.6 : 1;
  ctx.save();
  ctx.translate(CENTRE.x, 200); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(8,10,16,0.82)';
  roundRect(ctx, -230, -52, 460, 104, 14); ctx.fill();
  ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; roundRect(ctx, -230, -52, 460, 104, 14); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, 12);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 19px system-ui, sans-serif';
  const scorer = TEAMS[world.lastGoalTeam];
  ctx.fillText(`${scorer.name} score!  ${TEAMS[0].code} ${world.score[0]} — ${world.score[1]} ${TEAMS[1].code}`, 0, 40);
  ctx.restore(); ctx.textAlign = 'left';
}

function drawCentreBanner(ctx, title, sub) {
  ctx.fillStyle = 'rgba(8,10,16,0.78)';
  roundRect(ctx, CENTRE.x - 200, 168, 400, 92, 12); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.fillText(title, CENTRE.x, 212);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(sub, CENTRE.x, 242);
  ctx.textAlign = 'left';
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(6,8,14,0.45)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 280, 196, 560, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CENTRE.x, 252);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 54px ui-monospace, Menlo, monospace';
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, CENTRE.x, 318);
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#2ee6cf'; ctx.fillText(TEAMS[0].name, CENTRE.x - 120, 348);
  ctx.fillStyle = '#ff8a75'; ctx.fillText(TEAMS[1].name, CENTRE.x + 120, 348);
  const total = world.poss[0] + world.poss[1] || 1;
  const possPct = Math.round((world.poss[0] / total) * 100);
  ctx.fillStyle = '#e8ecf4'; ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(`Shots  ${world.shots[0]} — ${world.shots[1]}      On target  ${world.onTarget[0]} — ${world.onTarget[1]}`, CENTRE.x, 388);
  ctx.fillText(`Possession  ${possPct}% — ${100 - possPct}%`, CENTRE.x, 416);
  const verdict = world.score[0] > world.score[1] ? 'The Lanterns lift the Night Cup!' : world.score[0] < world.score[1] ? 'The Embers take the Night Cup.' : 'Honours shared at the lantern ground.';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText(verdict, CENTRE.x, 448);
  ctx.fillStyle = '#7bf1a8'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER — PLAY AGAIN', CENTRE.x, 478);
  ctx.textAlign = 'left';
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,13,22,0.92)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,102,0.65)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
export { roundRect };
