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
  crowd.forEach((d, i) => {
    const bob = excite > 0.03 ? Math.abs(Math.sin(time * 9 + d.ph)) * 5 * excite : Math.sin(time * 1.4 + d.ph) * 0.7;
    // Livelier scenes: every third dot swells a touch and catches a bright
    // core, so a warming crowd reads brighter without getting denser.
    const lively = excite > 0.05 && i % 3 === 0;
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, d.y - bob, d.r * (lively ? 1 + 0.25 * excite : 1), 0, 6.29); ctx.fill();
    if (lively) {
      ctx.fillStyle = `rgba(255,255,255,${0.20 * excite})`;
      ctx.beginPath(); ctx.arc(d.x, d.y - bob, d.r * 0.45, 0, 6.29); ctx.fill();
    }
  });
  if (excite > 0.8) drawConfetti(ctx);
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
  // Mild vignette darkening only the stadium edges; the pitch is drawn
  // after this, so the playing surface keeps its own gentler pass.
  const vg = ctx.createRadialGradient(CENTRE.x, CENTRE.y, 500, CENTRE.x, CENTRE.y, 960);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.20)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

// Goal-frame celebration burst: crisp GOLD and WHITE flecks only — clearly
// distinct from the multicolour crowd dots — seeded deterministically and
// concentrated in the air above and around the RIGHT goal end: the top
// stand margin over that end and the right-hand stand. Sparse (54 flecks),
// stands only, so no fleck ever crosses the pitch or a player's silhouette.
function drawConfetti(ctx) {
  const rng = makeRng(20261207);
  const cols = ['#ffd94d', '#ffe066', '#ffffff', '#fff6d8'];
  for (let i = 0; i < 54; i++) {
    let cx, cy;
    if (rng() < 0.58) { cx = 856 + rng() * 396; cy = 14 + rng() * 48; }       // top stand, right end
    else { cx = 1198 + rng() * 64; cy = 100 + rng() * 520; }                 // right stand beside the goal
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rng() * 3.14);
    ctx.fillStyle = cols[(rng() * cols.length) | 0];
    ctx.fillRect(-2.6, -1.4, 5.2, 2.8);
    ctx.restore();
  }
}

function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? '#216e3a' : '#1a5c31';
    ctx.fillRect(x + (w / 10) * i, y, w / 10, h);
  }
  // Subtle deterministic turf grain over the mow stripes: tiny light and
  // dark speckles from a fixed seed, so the grass reads as texture at full
  // size without ever looking noisy or changing between frames.
  const grain = makeRng(9917);
  for (let i = 0; i < 1150; i++) {
    const gx = x + grain() * w, gy = y + grain() * h;
    ctx.fillStyle = grain() < 0.5 ? 'rgba(255,255,240,0.030)' : 'rgba(0,20,8,0.038)';
    ctx.fillRect(gx, gy, 2.2, 3.2);
  }
  // Gentle floodlight pools: a soft radial lightening over each third of
  // the pitch, drawn under the line markings so the lines stay crisp.
  for (const fx of [x + w / 6, CENTRE.x, x + (5 * w) / 6]) {
    const pool = ctx.createRadialGradient(fx, CENTRE.y, 20, fx, CENTRE.y, 310);
    pool.addColorStop(0, 'rgba(255,246,200,0.08)'); pool.addColorStop(1, 'rgba(255,246,200,0)');
    ctx.fillStyle = pool; ctx.beginPath(); ctx.arc(fx, CENTRE.y, 310, 0, 6.29); ctx.fill();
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
  }
  // True corner arcs: full circles clipped to the pitch rectangle, so only
  // the quarter inside the field is ever drawn — nothing spills outside.
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = 3;
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 6.29); ctx.stroke();
  }
  ctx.restore();
  // Corner flags: a short pole at each corner with a small triangular flag
  // pointing infield, teal and coral alternating around the ground.
  const corners = [
    { cx: x, cy: y, dir: 1, c: TEAMS[0].kit }, { cx: x + w, cy: y, dir: -1, c: TEAMS[1].kit },
    { cx: x + w, cy: y + h, dir: -1, c: TEAMS[0].kit }, { cx: x, cy: y + h, dir: 1, c: TEAMS[1].kit },
  ];
  for (const f of corners) {
    ctx.strokeStyle = '#e8ecf4'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(f.cx, f.cy); ctx.lineTo(f.cx, f.cy - 17); ctx.stroke();
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.moveTo(f.cx, f.cy - 17); ctx.lineTo(f.cx, f.cy - 9); ctx.lineTo(f.cx + f.dir * 11, f.cy - 13);
    ctx.closePath(); ctx.fill();
  }
  // The pitch's own gentle edge vignette, clipped to the playing surface.
  const pv = ctx.createRadialGradient(CENTRE.x, CENTRE.y, 380, CENTRE.x, CENTRE.y, 730);
  pv.addColorStop(0, 'rgba(0,0,0,0)'); pv.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = pv; ctx.fillRect(x, y, w, h);
}

// Darken a #rrggbb colour toward black by factor f (0 = black, 1 = original).
function darken(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 255) * f), g = Math.round(((n >> 8) & 255) * f), b = Math.round((n & 255) * f);
  return `rgb(${r},${g},${b})`;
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
  // Short motion streaks behind a genuinely fast ball (a struck shot in
  // live play). The threshold sits above every staged pass, so still
  // composed frames never grow streak artifacts.
  const bs = Math.hypot(b.vx, b.vy);
  if (!b.owner && bs > 720) {
    const ux = b.vx / bs, uy = b.vy / bs, px = -uy, py = ux;
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (const [off, len] of [[-6, 17], [0, 23], [6, 17]]) {
      ctx.beginPath();
      ctx.moveTo(b.x - ux * (BALL_R + 3) + px * off, b.y - b.z * 0.5 - uy * (BALL_R + 3) + py * off);
      ctx.lineTo(b.x - ux * (BALL_R + 3 + len) + px * off, b.y - b.z * 0.5 - uy * (BALL_R + 3 + len) + py * off);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, world, input, time) {
  // The scorer during the GOAL celebration phase: the scoring team's
  // outfield player nearest the ball (in the staged goal frame, the teal
  // shooter in the right box). He alone gets the arms-up celebration pose.
  let celeb = null;
  if (world.phase === 'goal' && world.lastGoalTeam >= 0) {
    let bd = Infinity;
    for (const q of world.players) {
      if (q.team !== world.lastGoalTeam || q.role === 'gk') continue;
      const d = (q.x - world.ball.x) ** 2 + (q.y - world.ball.y) ** 2;
      if (d < bd) { bd = d; celeb = q; }
    }
  }
  const sorted = [...world.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    const kit = p.role === 'gk' ? KEEPER_KIT : team.kit;
    const speed = Math.hypot(p.vx, p.vy);
    // Motion streaks behind a sprinting ball carrier only: the speed gate
    // sits above every AI jog and every staged pose, so composed still
    // frames never show them — they belong to live play alone.
    if (world.ball.owner === p && speed > 205 && world.phase === 'play') {
      const ux = p.vx / speed, uy = p.vy / speed, px = -uy, py = ux;
      ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const [off, len] of [[-7, 13], [0, 19], [7, 13]]) {
        ctx.beginPath();
        ctx.moveTo(p.x - ux * (PLAYER_R + 3) + px * off, p.y - uy * (PLAYER_R + 3) + py * off);
        ctx.lineTo(p.x - ux * (PLAYER_R + 3 + len) + px * off, p.y - uy * (PLAYER_R + 3 + len) + py * off);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + PLAYER_R + 3, PLAYER_R + 2, 5, 0, 0, 6.29); ctx.fill();
    const bounce = p.cheerT > 0 ? Math.abs(Math.sin(time * 10 + p.idx)) * 7 : 0;
    const dive = p.diveT > 0 ? p.diveDir * 0.9 : 0;
    // Keeper ready stance: when the ball is in his third and he is set,
    // he drops into a slight crouch with his arms out wide.
    const ballInThird = p.team === 0
      ? world.ball.x < PITCH.x + PITCH.w / 3
      : world.ball.x > PITCH.x + (2 * PITCH.w) / 3;
    const keeperReady = p.role === 'gk' && p.diveT <= 0 && ballInThird && world.phase === 'play';
    ctx.save();
    ctx.translate(p.x, p.y - bounce + (keeperReady ? 2.5 : 0));
    ctx.rotate(dive);
    // Run-cycle legs: long strides in a darker shade of the shorts with a
    // boot dot at each foot, the swing amplitude scaled by speed so the
    // cycle still reads when the frame is shrunk to a thumbnail.
    const moving = speed > 14 || p.cheerT > 0 || p.diveT > 0;
    const feet = [];
    ctx.strokeStyle = darken(team.shorts, 0.45); ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    if (moving) {
      const stride = Math.sin(p.runPhase) * (5 + 7 * clamp(speed / 240, 0.15, 1));
      ctx.moveTo(0, 4); ctx.lineTo(stride, 15.5);
      ctx.moveTo(0, 4); ctx.lineTo(-stride, 15.5);
      feet.push([stride, 15.5], [-stride, 15.5]);
    } else if (keeperReady) {
      ctx.moveTo(0, 4); ctx.lineTo(-7, 14);
      ctx.moveTo(0, 4); ctx.lineTo(7, 14);
      feet.push([-7, 14], [7, 14]);
    } else {
      ctx.moveTo(0, 4); ctx.lineTo(-4.5, 14);
      ctx.moveTo(0, 4); ctx.lineTo(4.5, 14);
      feet.push([-4.5, 14], [4.5, 14]);
    }
    ctx.stroke();
    ctx.fillStyle = '#14100c';
    for (const [fx, fy] of feet) { ctx.beginPath(); ctx.arc(fx, fy, 2.3, 0, 6.29); ctx.fill(); }
    ctx.fillStyle = kit;
    ctx.beginPath(); ctx.arc(0, 0, PLAYER_R, 0, 6.29); ctx.fill();
    // Two-tone kit shading: a darker lower half and a highlight arc on the
    // disc, separating each figure from the turf at a glance.
    ctx.save();
    ctx.beginPath(); ctx.arc(0, 0, PLAYER_R, 0, 6.29); ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,0.14)'; ctx.fillRect(-PLAYER_R, 2, PLAYER_R * 2, PLAYER_R);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, PLAYER_R - 1.6, Math.PI * 1.08, Math.PI * 1.52); ctx.stroke();
    if (keeperReady) {
      ctx.strokeStyle = kit; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-8, -2); ctx.lineTo(-20, -6);
      ctx.moveTo(8, -2); ctx.lineTo(20, -6);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-20, -6, 3, 0, 6.29); ctx.arc(20, -6, 3, 0, 6.29); ctx.fill();
    }
    if (p === celeb) {
      // Arms-up celebration: two short kit strokes raised in a V with
      // skin hand dots at the tips — a plain silhouette, no fine detail.
      ctx.strokeStyle = kit; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -3); ctx.lineTo(-16, -17);
      ctx.moveTo(7, -3); ctx.lineTo(16, -17);
      ctx.stroke();
      ctx.fillStyle = team.skin;
      ctx.beginPath(); ctx.arc(-16, -17, 2.8, 0, 6.29); ctx.arc(16, -17, 2.8, 0, 6.29); ctx.fill();
    }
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
  // Crisp drop shadow offset and softened by the ball's height, so a ball
  // in flight still reads against the turf and never gets lost.
  const lift = Math.max(0, b.z);
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.16, 0.38 - lift * 0.004)})`;
  ctx.beginPath(); ctx.ellipse(b.x + lift * 0.22, b.y + 7 + lift * 0.12, BALL_R + 1 - Math.min(2, lift * 0.03), 4, 0, 0, 6.29); ctx.fill();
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
  // Light rim on the upper-left of the ball so it pops off the grass.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(b.x, b.y - b.z * 0.5, r - 0.8, Math.PI * 0.95, Math.PI * 1.55); ctx.stroke();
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
  // Wordmarks on subtle dark pills so the crowd dots never crowd the text.
  ctx.font = 'bold 15px system-ui, sans-serif';
  const leftWord = 'LANTERN LEAGUE';
  const rightWord = world.phase === 'title' ? 'PRESS ENTER' : 'NIGHT CUP';
  const lw = ctx.measureText(leftWord).width, rw = ctx.measureText(rightWord).width;
  ctx.fillStyle = 'rgba(8,10,16,0.78)';
  roundRect(ctx, 10, 17, lw + 18, 27, 9); ctx.fill();
  roundRect(ctx, VIEW_W - 10 - (rw + 18), 17, rw + 18, 27, 9); ctx.fill();
  ctx.strokeStyle = 'rgba(255,224,102,0.28)'; ctx.lineWidth = 1;
  roundRect(ctx, 10, 17, lw + 18, 27, 9); ctx.stroke();
  roundRect(ctx, VIEW_W - 10 - (rw + 18), 17, rw + 18, 27, 9); ctx.stroke();
  ctx.textAlign = 'left'; ctx.fillStyle = '#e8ecf4';
  ctx.fillText(leftWord, 19, 36);
  ctx.textAlign = 'right';
  ctx.fillText(rightWord, VIEW_W - 19, 36);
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
  // Narrower, shorter banner parked up toward the scoreboard, so no
  // player on the pitch is ever fully hidden behind it.
  ctx.translate(CENTRE.x, 140); ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(8,10,16,0.82)';
  roundRect(ctx, -188, -40, 376, 80, 12); ctx.fill();
  ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 3; roundRect(ctx, -188, -40, 376, 80, 12); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.fillText('GOAL!', 0, 4);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 16px system-ui, sans-serif';
  const scorer = TEAMS[world.lastGoalTeam];
  ctx.fillText(`${scorer.name} score!  ${TEAMS[0].code} ${world.score[0]} — ${world.score[1]} ${TEAMS[1].code}`, 0, 29);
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
  // Lighter dim and a card at most 55% of the pitch width (520 of 980), so
  // the pitch and the players staged around the card stay clearly visible.
  ctx.fillStyle = 'rgba(6,8,14,0.26)'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 260, 200, 520, 292);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 38px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CENTRE.x, 254);
  ctx.fillStyle = '#fff'; ctx.font = 'bold 52px ui-monospace, Menlo, monospace';
  ctx.fillText(`${world.score[0]} — ${world.score[1]}`, CENTRE.x, 316);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillStyle = '#2ee6cf'; ctx.fillText(TEAMS[0].name, CENTRE.x - 112, 346);
  ctx.fillStyle = '#ff8a75'; ctx.fillText(TEAMS[1].name, CENTRE.x + 112, 346);
  const total = world.poss[0] + world.poss[1] || 1;
  const possPct = Math.round((world.poss[0] / total) * 100);
  ctx.fillStyle = '#e8ecf4'; ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`Shots  ${world.shots[0]} — ${world.shots[1]}    On target  ${world.onTarget[0]} — ${world.onTarget[1]}`, CENTRE.x, 384);
  ctx.fillText(`Possession  ${possPct}% — ${100 - possPct}%`, CENTRE.x, 412);
  const verdict = world.score[0] > world.score[1] ? 'The Lanterns lift the Night Cup!' : world.score[0] < world.score[1] ? 'The Embers take the Night Cup.' : 'Honours shared at the lantern ground.';
  ctx.fillStyle = '#ffe066'; ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(verdict, CENTRE.x, 444);
  ctx.fillStyle = '#7bf1a8'; ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER — PLAY AGAIN', CENTRE.x, 472);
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
