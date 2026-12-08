// pitch.js — one job: draw the stadium. The floodlit pitch with its stripes
// and marked areas, the goals and nets, the advertising boards, and the
// lantern-lit stands with a crowd that bounces when the excitement rises.
'use strict';

// Crowd dots, seeded once so every load of the same preset looks the same.
const CROWD = (() => {
  const rng = mulberry32(20261207);
  const dots = [];
  const palette = ['#ffd166', '#f4f1de', '#e07a5f', '#81b29a', '#f2cc8f', '#a8dadc', '#e63946', '#fefae0'];
  // Top and bottom stands.
  for (let side = 0; side < 2; side++) {
    const y0 = side === 0 ? 18 : 656;
    for (let i = 0; i < 620; i++) {
      dots.push({
        x: 30 + rng() * 1220, y: y0 + rng() * 52,
        c: palette[Math.floor(rng() * palette.length)],
        ph: rng() * Math.PI * 2, sp: 2 + rng() * 3,
      });
    }
  }
  // End stands, behind each goal.
  for (let side = 0; side < 2; side++) {
    const x0 = side === 0 ? 8 : 1216;
    for (let i = 0; i < 130; i++) {
      dots.push({
        x: x0 + rng() * 56, y: 150 + rng() * 460,
        c: palette[Math.floor(rng() * palette.length)],
        ph: rng() * Math.PI * 2, sp: 2 + rng() * 3,
      });
    }
  }
  return dots;
})();

function drawStands(ctx, excitement, t) {
  ctx.fillStyle = '#101826';
  ctx.fillRect(0, 0, W, 118);
  ctx.fillRect(0, 652, W, 68);
  ctx.fillRect(0, 118, 92, 534);
  ctx.fillRect(1188, 118, 92, 534);
  // Floodlight glow in the four corners.
  for (const [gx, gy] of [[40, 30], [1240, 30], [40, 690], [1240, 690]]) {
    const g = ctx.createRadialGradient(gx, gy, 4, gx, gy, 90);
    g.addColorStop(0, 'rgba(255,244,200,0.55)');
    g.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - 90, gy - 90, 180, 180);
    ctx.fillStyle = '#fff6cf';
    ctx.fillRect(gx - 14, gy - 4, 28, 8);
  }
  // The crowd: dots bounce higher as the excitement climbs.
  for (const d of CROWD) {
    const bounce = excitement * Math.abs(Math.sin(t * d.sp + d.ph)) * 7;
    ctx.fillStyle = d.c;
    ctx.fillRect(d.x, d.y - bounce, 3, 3);
  }
}

function drawBoards(ctx) {
  const ads = [
    'LANTERN DERBY', 'HARBOUR CUP FINAL', 'FLOODLIGHTS', 'MAKE.FUN',
    'LANTERN DERBY', 'HARBOUR CUP FINAL', 'FLOODLIGHTS', 'MAKE.FUN',
  ];
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let i = 0; i < 8; i++) {
    const x = 150 + i * 140;
    ctx.fillStyle = i % 2 ? '#f7b731' : '#123a5c';
    ctx.fillRect(x - 62, 120, 124, 12);
    ctx.fillStyle = i % 2 ? '#20242c' : '#ffffff';
    ctx.fillText(ads[i], x, 130);
  }
}

function drawPitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#1d7a37' : '#239344';
    ctx.fillRect(PITCH.left + (i * PITCH.width) / 12, PITCH.top, PITCH.width / 12 + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  // Outer boundary.
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 3, 0, Math.PI * 2);
  ctx.fill();
  // Penalty areas, six-yard boxes and arcs, both ends.
  for (const dir of [1, -1]) {
    const x0 = dir === 1 ? PITCH.left : PITCH.right;
    const bx = dir === 1 ? PITCH.left + 150 : PITCH.right - 150;
    ctx.strokeRect(Math.min(x0, bx), PITCH.centerY - 130, 150, 260);
    const sx = dir === 1 ? PITCH.left + 58 : PITCH.right - 58;
    ctx.strokeRect(Math.min(x0, sx), PITCH.centerY - 78, 58, 156);
    ctx.beginPath();
    ctx.arc(dir === 1 ? PITCH.left + 108 : PITCH.right - 108, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(dir === 1 ? PITCH.left + 108 : PITCH.right - 108, PITCH.centerY, 62,
      dir === 1 ? -0.9 : Math.PI - 0.9, dir === 1 ? 0.9 : Math.PI + 0.9);
    ctx.stroke();
    // Corner arcs.
    for (const cy of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(x0, cy, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  for (const dir of [1, -1]) {
    const gx = dir === 1 ? PITCH.left : PITCH.right;
    const outer = dir === 1 ? gx - PITCH.goalDepth : gx;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(outer, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let y = PITCH.goalTop; y <= PITCH.goalBottom; y += 10) {
      ctx.beginPath(); ctx.moveTo(outer, y); ctx.lineTo(outer + PITCH.goalDepth, y); ctx.stroke();
    }
    // Frame.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(outer, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
  }
}

function drawPitchScene(ctx, excitement, t) {
  drawStands(ctx, excitement, t);
  drawPitch(ctx);
  drawGoals(ctx);
  drawBoards(ctx);
}
