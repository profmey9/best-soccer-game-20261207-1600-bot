// hud.js — one job: everything drawn over the pitch. The scoreboard and
// clock, the stamina and shot-power meters, the crowd meter, the event feed,
// the minimap, the controls strip, and the big GOAL / FULL TIME banners.
'use strict';

function drawScoreboard(ctx, state) {
  const cx = 640;
  ctx.fillStyle = 'rgba(8,16,28,0.92)';
  roundRect(ctx, cx - 260, 4, 520, 46, 8);
  ctx.fill();
  ctx.strokeStyle = '#f7b731';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 260, 4, 520, 46, 8);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f7b731';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('LANTERNS', cx - 168, 34);
  ctx.fillStyle = '#17b8a4';
  ctx.fillText('DOCKERS', cx + 168, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(state.score[0] + '  –  ' + state.score[1], cx, 36);
  // Clock chip.
  ctx.fillStyle = '#e63946';
  roundRect(ctx, cx - 46, 52, 92, 24, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(fmtClock(state.clock) + (state.clock >= 90 * 60 ? " +3'" : ''), cx, 69);
  // Competition tag.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('HARBOUR CUP FINAL  •  2ND HALF', cx, 90);
}

function drawMeters(ctx, state) {
  const p = state.controlled;
  if (!p) return;
  // Controlled player: stamina bar.
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,16,28,0.85)';
  roundRect(ctx, 12, 12, 220, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(p.name.toUpperCase() + '  #' + p.num + '  ' + p.role, 22, 30);
  ctx.fillStyle = '#222';
  ctx.fillRect(22, 36, 180, 8);
  ctx.fillStyle = p.stamina > 35 ? '#7ee081' : '#e63946';
  ctx.fillRect(22, 36, 180 * (p.stamina / 100), 8);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('STAMINA', 22, 54 - 2);
  // Shot power while charging.
  if (state.charge > 0) {
    ctx.fillStyle = 'rgba(8,16,28,0.85)';
    roundRect(ctx, 12, 64, 220, 26, 8);
    ctx.fill();
    ctx.fillStyle = '#f7b731';
    ctx.fillRect(22, 72, 180 * clamp(state.charge, 0, 1), 10);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillText('SHOT POWER', 22, 70);
  }
  // Crowd noise meter, top right.
  ctx.fillStyle = 'rgba(8,16,28,0.85)';
  roundRect(ctx, 1048, 12, 220, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('CROWD NOISE', 1058, 30);
  const cw = 180 * state.crowd;
  ctx.fillStyle = state.crowd > 0.85 ? '#e63946' : '#f7b731';
  ctx.fillRect(1058, 36, cw, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '10px system-ui, sans-serif';
  ctx.fillText('SHOTS ' + state.shots.A + '–' + state.shots.B + '  •  POSSESSION ' + state.possession.A + '–' + state.possession.B + '%', 1058, 52);
}

function drawFeed(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(8,16,28,0.8)';
  roundRect(ctx, 12, 600, 330, 104, 8);
  ctx.fill();
  ctx.fillStyle = '#f7b731';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('MATCH FEED', 22, 618);
  ctx.font = '12px system-ui, sans-serif';
  state.events.forEach((e, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : 'rgba(255,255,255,0.65)';
    ctx.fillText(e.clock + '  ' + e.text, 22, 638 + i * 18);
  });
}

function drawMinimap(ctx, state) {
  const mx = 1052, my = 596, mw = 216, mh = 104;
  ctx.fillStyle = 'rgba(8,16,28,0.85)';
  roundRect(ctx, mx, my, mw, mh, 8);
  ctx.fill();
  const sx = (x) => mx + 8 + ((x - PITCH.left) / PITCH.width) * (mw - 16);
  const sy = (y) => my + 8 + ((y - PITCH.top) / PITCH.height) * (mh - 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mx + 8, my + 8, mw - 16, mh - 16);
  ctx.beginPath();
  ctx.moveTo((mx + mw / 2), my + 8);
  ctx.lineTo((mx + mw / 2), my + mh - 8);
  ctx.stroke();
  for (const p of state.teamA) {
    ctx.fillStyle = TEAMS.A.kit;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of state.teamB) {
    ctx.fillStyle = TEAMS.B.kit;
    ctx.beginPath(); ctx.arc(sx(p.x), sy(p.y), 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx(state.ball.x), sy(state.ball.y), 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(sx(state.ball.x), sy(state.ball.y), 6, 0, Math.PI * 2); ctx.stroke();
}

function drawControls(ctx, state) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,16,28,0.8)';
  roundRect(ctx, 360, 676, 560, 32, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '12px system-ui, sans-serif';
  const mode = state.humanMode ? 'YOU CONTROL ' + state.controlled.name.toUpperCase() : 'DEMO MODE — PRESS ANY KEY TO TAKE CONTROL';
  ctx.fillText(mode + '   •   MOVE: WASD / ARROWS   •   PASS: X   •   SHOOT: HOLD SPACE   •   SPRINT: SHIFT   •   SWITCH: Q   •   RESTART: R', 640, 696);
}

function drawBanner(ctx, state) {
  if (!state.banner) return;
  const big = state.phase === 'fulltime' || state.phase === 'goal';
  ctx.textAlign = 'center';
  ctx.fillStyle = big ? 'rgba(8,16,28,0.82)' : 'rgba(8,16,28,0.7)';
  roundRect(ctx, 300, 250, 680, 84, 12);
  ctx.fill();
  ctx.strokeStyle = state.phase === 'goal' ? '#f7b731' : '#ffffff';
  ctx.lineWidth = 3;
  roundRect(ctx, 300, 250, 680, 84, 12);
  ctx.stroke();
  ctx.fillStyle = state.phase === 'goal' ? '#f7b731' : '#ffffff';
  // Shrink the banner text until it fits inside the panel.
  let size = 40;
  ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
  while (ctx.measureText(state.banner).width > 640 && size > 24) {
    size -= 2;
    ctx.font = 'bold ' + size + 'px system-ui, sans-serif';
  }
  ctx.fillText(state.banner, 640, 304);
  if (state.phase === 'fulltime') {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('Press R to play the final again', 640, 326);
  }
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.fillStyle = c.c;
    ctx.fillRect(c.x, c.y, c.s, c.s * 0.6);
  }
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

function drawHUD(ctx, state) {
  drawScoreboard(ctx, state);
  drawMeters(ctx, state);
  drawFeed(ctx, state);
  drawMinimap(ctx, state);
  drawControls(ctx, state);
  drawConfetti(ctx, state);
  drawBanner(ctx, state);
}
