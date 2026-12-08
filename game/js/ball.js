// ball.js — one job: the ball. Its physics (roll, friction, lift on a shot),
// its shadow on the grass, and the goal-line test.
'use strict';

function newBall() {
  return { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, z: 0, vz: 0, owner: null, lastTouch: 'A', trail: [] };
}

// A shot rises: the ball lifts off the grass and its shadow stays behind,
// so a shot reads at speed. The kicker cannot catch his own shot for a
// dozen frames — otherwise a short shot is re-trapped at his feet.
function shootBall(ball, tx, ty, power, kicker) {
  const d = dist(ball.x, ball.y, tx, ty) || 1;
  const speed = 6 + power * 11;
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vy = ((ty - ball.y) / d) * speed;
  ball.vz = 2.2 + power * 3.4;
  ball.z = 0.5;
  ball.owner = null;
  if (kicker) { ball.kicker = kicker; ball.freeT = 12; }
}

function passBall(ball, tx, ty, lead, kicker) {
  const d = dist(ball.x, ball.y, tx, ty) || 1;
  const speed = 7.5;
  ball.vx = ((tx - ball.x) / d) * speed;
  ball.vy = ((ty - ball.y) / d) * speed;
  ball.vz = 0;
  ball.z = 0;
  ball.owner = null;
  if (lead) { ball.vx *= 1.15; ball.vy *= 1.15; }
  if (kicker) { ball.kicker = kicker; ball.freeT = 12; }
}

function updateBall(ball, dt) {
  if (ball.owner) {
    // Glued to the carrier's feet, slightly ahead of them.
    const o = ball.owner;
    ball.x = o.x + o.faceX * 14;
    ball.y = o.y + o.faceY * 14;
    ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
    ball.trail.length = 0;
    return;
  }
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();
  if (ball.freeT > 0) ball.freeT -= dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= 0.22 * dt;
  if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  const fr = ball.z > 0 ? 0.995 : 0.965;
  ball.vx *= Math.pow(fr, dt);
  ball.vy *= Math.pow(fr, dt);
  if (Math.abs(ball.vx) < 0.05) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.05) ball.vy = 0;
  // Walls keep the ball in play everywhere except the two goal mouths.
  // Inside a mouth the ball rolls into the net: crossing the line is a goal.
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
  if (ball.x < PITCH.left) {
    if (inMouth && ball.x < PITCH.left - 4) return 'goalB'; // into the left goal: the Dockers score
    if (!inMouth) { ball.x = PITCH.left; ball.vx = Math.abs(ball.vx) * 0.55; }
  }
  if (ball.x > PITCH.right) {
    if (inMouth && ball.x > PITCH.right + 4) return 'goalA'; // into the right goal: the Lanterns score
    if (!inMouth) { ball.x = PITCH.right; ball.vx = -Math.abs(ball.vx) * 0.55; }
  }
  if (ball.y < PITCH.top) { ball.y = PITCH.top; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH.bottom) { ball.y = PITCH.bottom; ball.vy = -Math.abs(ball.vy) * 0.55; }
  return null;
}

function drawBall(ctx, ball) {
  // Pass trail: the pass travels visibly across the grass.
  for (let i = 0; i < ball.trail.length; i++) {
    const p = ball.trail[i];
    ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.25 * (i / ball.trail.length)) + ')';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3 + 3 * (i / ball.trail.length), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow stays on the grass while the ball lifts.
  const lift = ball.z * 9;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, rising with its lift.
  const by = ball.y - lift;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 2, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3, by + 2, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ball.x, by, 7, 0, Math.PI * 2);
  ctx.stroke();
}
