// players.js — one job: the footballers. Who they are, where they run, how
// they press, pass, shoot and tire — and the goalkeeper's dive.
'use strict';

function newPlayer(team, spec, idx) {
  const home = homeSpot(team, idx);
  return {
    team: team.key, role: spec.role, name: spec.name, num: spec.num,
    x: home.x, y: home.y, homeX: home.x, homeY: home.y,
    vx: 0, vy: 0, faceX: team.attack, faceY: 0,
    stamina: 92 + (idx % 3) * 3, speed: spec.role === 'FW' ? 2.9 : spec.role === 'GK' ? 2.4 : 2.6,
    sprinting: false, diving: 0, diveX: 0, diveY: 0,
  };
}

// Formation spots are stored from the team's own attacking direction, so the
// same table serves both teams (one mirrored).
function homeSpot(team, idx) {
  const f = FORMATION[idx];
  const fx = team.attack === 1 ? f.fx : 1 - f.fx;
  return { x: PITCH.left + fx * PITCH.width, y: PITCH.top + f.fy * PITCH.height };
}

function newTeam(team) {
  return team.players.map((spec, i) => newPlayer(team, spec, i));
}

function allPlayers(state) {
  return state.teamA.concat(state.teamB);
}

function teamOf(state, key) {
  return key === 'A' ? state.teamA : state.teamB;
}

function goalXFor(team) {
  return team.attack === 1 ? PITCH.right : PITCH.left;
}

function ownGoalX(team) {
  return team.attack === 1 ? PITCH.left : PITCH.right;
}

// --- movement ---------------------------------------------------------------

function movePlayer(p, tx, ty, sprint, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const want = p.speed * (sprint && p.stamina > 8 ? 1.55 : 1);
  p.vx = lerp(p.vx, ((tx - p.x) / d) * want, 0.25);
  p.vy = lerp(p.vy, ((ty - p.y) / d) * want, 0.25);
  // Outfielders stay on the grass; only the keeper may step into his goal.
  const margin = p.role === 'GK' ? PITCH.goalDepth : 0;
  p.x = clamp(p.x + p.vx * dt, PITCH.left - margin, PITCH.right + margin);
  p.y = clamp(p.y + p.vy * dt, PITCH.top - 6, PITCH.bottom + 6);
  if (Math.abs(p.vx) + Math.abs(p.vy) > 0.4) {
    const m = Math.hypot(p.vx, p.vy);
    p.faceX = p.vx / m; p.faceY = p.vy / m;
  }
  p.sprinting = sprint && p.stamina > 8;
  p.stamina = clamp(p.stamina + (p.sprinting ? -0.55 : 0.22) * dt, 0, 100);
}

// --- decisions ---------------------------------------------------------------

// Pick the best pass: a teammate ahead of the carrier, in space, towards goal.
function bestPassTarget(state, carrier) {
  const mates = teamOf(state, carrier.team).filter((p) => p !== carrier && p.role !== 'GK');
  let best = null, bestScore = -Infinity; // a backwards pass still beats no pass
  for (const m of mates) {
    const ahead = (m.x - carrier.x) * (carrier.team === 'A' ? 1 : -1);
    const d = dist(carrier.x, carrier.y, m.x, m.y);
    if (d < 40 || d > 420) continue;
    const foesNear = teamOf(state, carrier.team === 'A' ? 'B' : 'A')
      .filter((f) => dist(f.x, f.y, m.x, m.y) < 55).length;
    const score = ahead * 0.9 + (d > 120 ? 30 : 0) - foesNear * 45 + (m.role === 'FW' ? 25 : 0);
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}

function shootTarget(team) {
  const gx = goalXFor(team);
  // Aim at the far corner from the shooter, with a little error.
  const corner = (Math.random() < 0.5 ? PITCH.goalTop + 26 : PITCH.goalBottom - 26);
  return { x: gx + (team.attack === 1 ? 14 : -14), y: corner };
}

// The carrier's brain: dribble, pass when pressed, shoot when in range.
function carrierThink(state, p, ball, dt) {
  const team = TEAMS[p.team];
  const gx = goalXFor(team);
  const dGoal = dist(p.x, p.y, gx, PITCH.centerY);
  const pressers = teamOf(state, p.team === 'A' ? 'B' : 'A')
    .filter((f) => dist(f.x, f.y, p.x, p.y) < 46).length;
  if (dGoal < 210 && Math.random() < 0.012) {
    const t = shootTarget(team);
    shootBall(ball, t.x, t.y, 0.55 + Math.random() * 0.4, p);
    state.shots[p.team]++;
    return;
  }
  if (pressers >= 1 && Math.random() < 0.15) {
    const target = bestPassTarget(state, p);
    if (target) {
      passBall(ball, target.x + target.vx * 8, target.y + target.vy * 8, true, p);
      ball.intended = target;
      ball.lastTouch = p.team;
      return;
    }
  }
  // Dribble towards goal, steering around the nearest defender.
  let tx = gx, ty = PITCH.centerY + (p.y - PITCH.centerY) * 0.4;
  const near = teamOf(state, p.team === 'A' ? 'B' : 'A')
    .reduce((a, f) => (dist(f.x, f.y, p.x, p.y) < dist(a.x, a.y, p.x, p.y) ? f : a));
  if (dist(near.x, near.y, p.x, p.y) < 70) ty += (p.y < near.y ? -70 : 70);
  movePlayer(p, tx, ty, false, dt);
}

// Everyone else: press the carrier, mark a man, or make a run into space.
function offBallThink(state, p, ball, dt) {
  const team = TEAMS[p.team];
  const carrier = ball.owner;
  const myGoal = ownGoalX(team);
  if (p.role === 'GK') {
    // The keeper shuffles along his line, tracking the ball.
    const tx = myGoal + (team.attack === 1 ? 16 : -16);
    const ty = clamp(ball.y, PITCH.goalTop + 20, PITCH.goalBottom - 20);
    movePlayer(p, tx, ty, false, dt);
    return;
  }
  // The passer keeps his forward run while his pass travels, instead of
  // retreating to his home spot into the ball's path and intercepting it.
  if (!carrier && ball.kicker === p) {
    movePlayer(p, p.x + p.faceX * 80, p.y + p.faceY * 80, false, dt);
    return;
  }
  // Shift the formation towards the ball, like a real back line.
  const shift = (ball.x - PITCH.centerX) * 0.28;
  let hx = p.homeX + shift;
  let hy = p.homeY + (ball.y - PITCH.centerY) * 0.22;
  if (carrier && carrier.team !== p.team) {
    // Defending: the nearest outfielder presses, the next holds goalside.
    const mates = teamOf(state, p.team).filter((m) => m.role !== 'GK');
    const sorted = mates.slice().sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    if (sorted[0] === p) {
      movePlayer(p, carrier.x, carrier.y, true, dt);
      return;
    }
    if (sorted[1] === p) {
      // Second defender: goalside, a step off the carrier, ready to cover.
      movePlayer(p, (carrier.x + myGoal) / 2, carrier.y + (p.y < carrier.y ? -50 : 50), false, dt);
      return;
    }
    // The rest hold their shape, shading goalside of the ball.
    hx = lerp(hx, (ball.x + myGoal) / 2, 0.35);
    hy = lerp(hy, ball.y, 0.25);
  } else if (carrier && carrier.team === p.team) {
    // Attacking: make a run ahead of the ball into space.
    if (p.role === 'FW' || p.role === 'MF') {
      hx = p.homeX + (team.attack === 1 ? 130 : -130) + shift;
      hy = p.homeY + (p.role === 'FW' ? (p.y < PITCH.centerY ? -40 : 40) : 0);
    }
  }
  movePlayer(p, hx, hy, false, dt);
}

// A loose ball: the intended receiver comes to meet a pass, and the
// nearest player of each team chases it; the keeper dives at a shot that is
// on target and close.
function looseBallThink(state, ball, dt) {
  if (ball.intended) {
    const r = ball.intended;
    movePlayer(r, ball.x + ball.vx * 6, ball.y + ball.vy * 6, true, dt);
  }
  for (const key of ['A', 'B']) {
    const chasers = teamOf(state, key).filter((p) => p.role !== 'GK' && p !== ball.intended);
    chasers.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    if (chasers[0]) movePlayer(chasers[0], ball.x, ball.y, true, dt);
  }
  for (const key of ['A', 'B']) {
    const gk = teamOf(state, key)[0];
    const myGoal = ownGoalX(TEAMS[key]);
    const shotOn = Math.abs(ball.vx) > 4 && (key === 'A' ? ball.vx < 0 : ball.vx > 0);
    const close = dist(ball.x, ball.y, myGoal, ball.y) < 260;
    if (shotOn && close && ball.z < 2 && gk.diving <= 0 && Math.abs(ball.y - PITCH.centerY) < 130) {
      gk.diving = 14;
      gk.diveX = (ball.x - gk.x) * 0.12;
      gk.diveY = (ball.y - gk.y) * 0.12;
    }
    if (gk.diving > 0) {
      gk.diving -= dt;
      gk.x = clamp(gk.x + gk.diveX * dt, PITCH.left - 30, PITCH.right + 30);
      gk.y = clamp(gk.y + gk.diveY * dt, PITCH.top, PITCH.bottom);
    }
  }
}

// A tackle: a defender within reach of a loose or carried ball can win it.
function tryTackle(state, ball) {
  if (ball.owner) {
    const carrier = ball.owner;
    const foes = teamOf(state, carrier.team === 'A' ? 'B' : 'A');
    for (const f of foes) {
      if (dist(f.x, f.y, carrier.x, carrier.y) < 15 && Math.random() < 0.015) {
        ball.owner = f;
        ball.intended = null;
        ball.lastTouch = f.team;
        return;
      }
    }
    return;
  }
  for (const p of allPlayers(state)) {
    // The kicker cannot trap his own pass or shot for a dozen frames.
    if (ball.freeT > 0 && p === ball.kicker) continue;
    // A keeper smothers a shot from further out than an outfielder traps a
    // loose ball, and a fast ball in his hands is a save, not a trap.
    const reach = p.role === 'GK' ? 26 : 15;
    const ceiling = p.role === 'GK' ? 2.5 : 1.5;
    if (dist(p.x, p.y, ball.x, ball.y) < reach && ball.z < ceiling) {
      const speed = Math.hypot(ball.vx, ball.vy);
      ball.owner = p;
      ball.intended = null;
      ball.lastTouch = p.team;
      p.faceX = TEAMS[p.team].attack; p.faceY = 0;
      if (p.role === 'GK' && speed > 4) {
        addEvent(state, 'SAVED! ' + p.name + ' denies the shot');
        Sound.save();
        state.crowd = Math.min(1, state.crowd + 0.15);
      }
      return;
    }
  }
}

// --- drawing -----------------------------------------------------------------

function drawPlayer(ctx, p, state) {
  const team = TEAMS[p.team];
  const isControlled = state.controlled === p;
  const isCarrier = state.ball.owner === p;
  // Stamina ring under the controlled player, and a marker over the carrier.
  if (isControlled) {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', p.x, p.y - 24);
  }
  if (isCarrier) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 22);
    ctx.lineTo(p.x - 5, p.y - 30);
    ctx.lineTo(p.x + 5, p.y - 30);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow, body, kit stripe, number.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 4, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.kit;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = team.shorts;
  ctx.fillRect(p.x - 8, p.y + 2, 16, 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(p.num), p.x, p.y - 2);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.faceX * 12, p.y + p.faceY * 12);
  ctx.lineTo(p.x + p.faceX * 18, p.y + p.faceY * 18);
  ctx.stroke();
  // Name tag for the carrier and the controlled player.
  if (isCarrier || isControlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    const label = p.name.toUpperCase() + '  ·  ' + p.role;
    const w = ctx.measureText(label).width + 12;
    ctx.fillRect(p.x - w / 2, p.y + 16, w, 15);
    ctx.fillStyle = '#ffffff';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(label, p.x, p.y + 27);
  }
}
