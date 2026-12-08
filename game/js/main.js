// main.js — one job: run the game. Boot from the ?shot= preset, read the
// keyboard, drive the match tick, and draw every frame.
'use strict';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot') || 'start';
const state = newMatch(SHOT);

const keys = {};
let chargeStart = 0;

function nearestToBall(teamKey) {
  const mates = teamOf(state, teamKey).filter((p) => p.role !== 'GK');
  mates.sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y));
  return mates[0];
}

function switchControl() {
  if (!state.humanMode) return;
  state.controlled = nearestToBall('A');
}

function doPass() {
  const p = state.controlled;
  if (!p || state.ball.owner !== p) return;
  const target = bestPassTarget(state, p);
  if (target) {
    passBall(state.ball, target.x + target.vx * 10, target.y + target.vy * 10, true, p);
    state.ball.intended = target;
    state.ball.lastTouch = 'A';
    Sound.kick();
    // Control follows the pass.
    state.controlled = target;
  }
}

function doShoot() {
  const p = state.controlled;
  if (!p || state.ball.owner !== p) return;
  const power = clamp((performance.now() - chargeStart) / 700, 0.15, 1);
  const t = shootTarget(TEAMS.A);
  shootBall(state.ball, t.x, t.y, power, p);
  state.ball.lastTouch = 'A';
  state.shots.A++;
  state.charge = 0;
  Sound.kick();
}

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (e.repeat) return;
  keys[e.key.toLowerCase()] = true;
  Sound.unlock();
  if (!state.humanMode) {
    state.humanMode = true;
    addEvent(state, 'You take control — ' + state.controlled.name + ' on the ball');
  }
  if (e.key === 'r' || e.key === 'R') {
    const fresh = newMatch(SHOT);
    fresh.humanMode = true;
    Object.assign(state, fresh);
    state.controlled = state.teamA[5];
    return;
  }
  if (e.key === 'q' || e.key === 'Q') switchControl();
  if (e.key === 'x' || e.key === 'X') doPass();
  if (e.key === ' ') chargeStart = performance.now();
});
window.addEventListener('keyup', (e) => {
  keys[e.key.toLowerCase()] = false;
  if (e.key === ' ') doShoot();
});
window.addEventListener('mousedown', () => Sound.unlock());

// Keep the players readable: no two footballers ever stand on the same spot.
// A soft push-apart so the pile-ups of the first version cannot happen.
function separatePlayers(state) {
  const ps = allPlayers(state);
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 26) {
        const push = (26 - d) / 2;
        const nx = dx / d, ny = dy / d;
        const ma = a.role === 'GK' ? PITCH.goalDepth : 0;
        const mb = b.role === 'GK' ? PITCH.goalDepth : 0;
        a.x = clamp(a.x - nx * push, PITCH.left - ma, PITCH.right + ma);
        a.y = clamp(a.y - ny * push, PITCH.top - 6, PITCH.bottom + 6);
        b.x = clamp(b.x + nx * push, PITCH.left - mb, PITCH.right + mb);
        b.y = clamp(b.y + ny * push, PITCH.top - 6, PITCH.bottom + 6);
      }
    }
  }
}

// --- the tick ----------------------------------------------------------------

function humanThink(p, dt) {
  let mx = 0, my = 0;
  if (keys['arrowup'] || keys['w']) my -= 1;
  if (keys['arrowdown'] || keys['s']) my += 1;
  if (keys['arrowleft'] || keys['a']) mx -= 1;
  if (keys['arrowright'] || keys['d']) mx += 1;
  const sprint = !!(keys['shift']);
  if (mx || my) {
    const m = Math.hypot(mx, my);
    movePlayer(p, p.x + (mx / m) * 40, p.y + (my / m) * 40, sprint, dt);
  } else {
    p.vx *= 0.8; p.vy *= 0.8;
    p.stamina = clamp(p.stamina + 0.22 * dt, 0, 100);
  }
  if (keys[' ']) state.charge = clamp((performance.now() - chargeStart) / 700, 0, 1);
}

function tick(dt) {
  updateMatch(state, dt);
  if (state.phase === 'fulltime') return;
  if (state.phase === 'goal') {
    // Players jog back towards their halves while the crowd celebrates.
    for (const p of allPlayers(state)) movePlayer(p, p.homeX, p.homeY, false, dt * 0.4);
    return;
  }
  const ball = state.ball;
  // Who has the ball, and who thinks?
  if (ball.owner) {
    const carrier = ball.owner;
    if (state.humanMode && carrier === state.controlled) humanThink(carrier, dt);
    else carrierThink(state, carrier, ball, dt);
    for (const p of allPlayers(state)) {
      if (p !== carrier) offBallThink(state, p, ball, dt);
    }
  } else {
    looseBallThink(state, ball, dt);
    for (const p of allPlayers(state)) {
      if (p.role !== 'GK') offBallThink(state, p, ball, dt);
    }
  }
  tryTackle(state, ball);
  separatePlayers(state);
  const goal = updateBall(ball, dt);
  if (goal === 'goalA') onGoal(state, 'A');
  else if (goal === 'goalB') onGoal(state, 'B');
  // A goalkeeper smothering a slow ball on his line claims it.
  if (!ball.owner && ball.z === 0) {
    for (const key of ['A', 'B']) {
      const gk = teamOf(state, key)[0];
      if (Math.abs(ball.vx) + Math.abs(ball.vy) < 1.2 && dist(gk.x, gk.y, ball.x, ball.y) < 18) {
        ball.owner = gk;
        ball.intended = null;
        ball.lastTouch = key;
      }
    }
  }
  // Control follows the ball when the other team wins it back.
  if (state.humanMode && ball.owner && ball.owner.team === 'A' && state.controlled !== ball.owner) {
    if (Math.random() < 0.1) state.controlled = ball.owner;
  }
}

// --- the frame ---------------------------------------------------------------

function frame() {
  tick(1);
  ctx.clearRect(0, 0, W, H);
  drawPitchScene(ctx, state.crowd, state.t);
  // Draw order: players behind the ball, ball on top.
  for (const p of allPlayers(state)) drawPlayer(ctx, p, state);
  drawBall(ctx, state.ball);
  drawHUD(ctx, state);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
