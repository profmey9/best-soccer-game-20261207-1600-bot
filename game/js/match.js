// match.js — one job: the match itself. The clock, the score, kick-offs after
// a goal, the full-time whistle, the event feed, the crowd's excitement, and
// the three screenshot presets (89th-minute attack, shot in flight, full time).
'use strict';

function newMatch(preset) {
  const state = {
    teamA: newTeam(TEAMS.A),
    teamB: newTeam(TEAMS.B),
    ball: newBall(),
    clock: MATCH.startClock,
    score: MATCH.kickoffScore.slice(),
    phase: 'play', // play | goal | fulltime
    phaseT: 0,
    events: [],
    shots: { A: 6, B: 5 },
    possession: { A: 54, B: 46 },
    crowd: 0.55,
    controlled: null,
    humanMode: false,
    charge: 0,
    banner: null,
    bannerT: 0,
    confetti: [],
    t: 0,
  };
  applyPreset(state, preset || 'start');
  state.controlled = state.teamA[5]; // Dario Flint, the Lanterns striker
  return state;
}

function addEvent(state, text) {
  state.events.unshift({ clock: fmtClock(state.clock), text });
  if (state.events.length > 4) state.events.pop();
}

function resetKickoff(state, scoringTeam) {
  state.teamA = newTeam(TEAMS.A);
  state.teamB = newTeam(TEAMS.B);
  state.ball = newBall();
  // The team that conceded kicks off from the centre.
  const kickoffTeam = scoringTeam === 'A' ? state.teamB : state.teamA;
  state.ball.owner = kickoffTeam[5];
  state.ball.lastTouch = kickoffTeam[5].team;
  state.controlled = state.teamA[5];
}

function onGoal(state, scoringTeam) {
  const team = TEAMS[scoringTeam];
  if (scoringTeam === 'A') state.score[0]++; else state.score[1]++;
  state.phase = 'goal';
  state.phaseT = 0;
  state.crowd = 1;
  state.banner = 'GOAL!  ' + team.name + '  ' + state.score[0] + ' - ' + state.score[1];
  state.bannerT = 0;
  addEvent(state, 'GOAL! ' + team.name + ' score — ' + state.score[0] + '-' + state.score[1] + " (" + fmtClock(state.clock) + "')");
  state.confetti = [];
  for (let i = 0; i < 160; i++) {
    state.confetti.push({
      x: 200 + Math.random() * 880, y: 140 + Math.random() * 120,
      vx: (Math.random() - 0.5) * 2.4, vy: 0.6 + Math.random() * 1.8,
      c: ['#f7b731', '#17b8a4', '#ffffff', '#e63946'][i % 4], s: 3 + Math.random() * 4,
    });
  }
  Sound.cheer();
  Sound.whistle(1);
}

function updateMatch(state, dt) {
  state.t += dt / 60;
  if (state.phase === 'fulltime') {
    state.crowd = Math.max(0.7, state.crowd - 0.0004 * dt);
    updateConfetti(state, dt);
    return;
  }
  if (state.phase === 'goal') {
    state.phaseT += dt;
    state.crowd = Math.max(0.75, state.crowd - 0.002 * dt);
    updateConfetti(state, dt);
    if (state.phaseT > 150) {
      state.phase = 'play';
      state.banner = null;
      resetKickoff(state, state.ball.lastTouch === 'A' ? 'A' : 'B');
    }
    return;
  }
  // The clock runs: one real second is one match second.
  state.clock += dt / 60;
  if (state.bannerT < 200) state.bannerT += dt;
  else state.banner = null;
  if (state.clock >= MATCH.fullTime) {
    state.phase = 'fulltime';
    state.banner = 'FULL TIME  —  LANTERNS ' + state.score[0] + ' - ' + state.score[1] + ' DOCKERS';
    state.bannerT = 0;
    state.crowd = 1;
    addEvent(state, "FULL TIME — Lanterns win the Harbour Cup " + state.score[0] + '-' + state.score[1]);
    Sound.whistle(3);
    return;
  }
  // Crowd excitement breathes with the ball's danger.
  const danger = 1 - dist(state.ball.x, state.ball.y, PITCH.centerX, PITCH.centerY) / 700;
  state.crowd = clamp(state.crowd + (0.45 + danger * 0.4 - state.crowd) * 0.004 * dt, 0.25, 1);
  updateConfetti(state, dt);
}

function updateConfetti(state, dt) {
  for (const c of state.confetti) {
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.y > 700) { c.y = 130; c.x = 200 + Math.random() * 880; }
  }
}

// --- screenshot presets ------------------------------------------------------
// The cover opens on the cup final's last attack; the second shot freezes a
// shot in flight with the keeper diving; the third is the full-time scene.
function applyPreset(state, preset) {
  if (preset === 'play') {
    state.clock = 87 * 60 + 41;
    state.score = [1, 1];
    state.events = [
      { clock: "87:12", text: "Flint hits the post! Lanterns inches away" },
      { clock: "84:03", text: "Diallo equalises for the Dockers — 1-1" },
      { clock: "61:47", text: "Marsh curls one in — Lanterns lead 1-0" },
    ];
    // A shot already in flight towards the Dockers goal, keeper committed.
    // Slow enough that it is still travelling when the screenshot lands.
    const fw = state.teamA[5];
    fw.x = 930; fw.y = 350; fw.faceX = 1; fw.faceY = -0.2;
    state.ball.x = 950; state.ball.y = 344; state.ball.vx = 8; state.ball.vy = -1.2;
    state.ball.z = 1.2; state.ball.vz = 1.4; state.ball.owner = null;
    state.ball.lastTouch = 'A';
    const gk = state.teamB[0];
    gk.x = PITCH.right - 18; gk.y = 330; gk.diving = 30; gk.diveX = -0.8; gk.diveY = -1.2;
    const mf = state.teamA[4];
    mf.x = 900; mf.y = 430;
    const df = state.teamB[2];
    df.x = 1030; df.y = 300;
    state.crowd = 0.9;
    state.shots = { A: 9, B: 7 };
    return;
  }
  if (preset === 'end') {
    state.clock = MATCH.fullTime;
    state.score = [3, 1];
    state.phase = 'fulltime';
    state.banner = 'FULL TIME  —  LANTERNS 3 - 1 DOCKERS';
    state.events = [
      { clock: "90+3'", text: "FULL TIME — Lanterns win the Harbour Cup 3-1" },
      { clock: "89:31", text: "GOAL! Flint seals it — 3-1, Lanterns!" },
      { clock: "84:03", text: "Diallo equalises for the Dockers — 1-1" },
    ];
    state.crowd = 1;
    state.confetti = [];
    for (let i = 0; i < 160; i++) {
      state.confetti.push({
        x: 200 + Math.random() * 880, y: 140 + Math.random() * 160,
        vx: (Math.random() - 0.5) * 2.4, vy: 0.6 + Math.random() * 1.8,
        c: ['#f7b731', '#17b8a4', '#ffffff', '#e63946'][i % 4], s: 3 + Math.random() * 4,
      });
    }
    // Celebrating players cluster around the striker.
    const fw = state.teamA[5];
    fw.x = 820; fw.y = 380;
    state.teamA[4].x = 780; state.teamA[4].y = 330;
    state.teamA[3].x = 790; state.teamA[3].y = 440;
    state.ball.x = 830; state.ball.y = 380; state.ball.owner = null;
    return;
  }
  // 'start' (the cover): 89:12, Lanterns 2-1 up, final attack building.
  state.events = [
    { clock: "88:47", text: "Marsh wins it back — Lanterns break forward" },
    { clock: "87:02", text: "Idris curls one just wide — 2-1, still alive" },
    { clock: "81:19", text: "GOAL! Flint heads in — Lanterns lead 2-1" },
  ];
  const fw = state.teamA[5];
  fw.x = 905; fw.y = 330; fw.faceX = 1; fw.faceY = 0.1;
  state.ball.owner = fw;
  state.ball.lastTouch = 'A';
  const mf = state.teamA[4];
  mf.x = 830; mf.y = 470; mf.faceX = 1; mf.faceY = -0.3;
  const mf2 = state.teamA[3];
  mf2.x = 760; mf2.y = 240;
  // The two Dockers defenders start wide, so the cover keeps its shape for
  // the first seconds instead of collapsing onto the striker at once.
  const df = state.teamB[2];
  df.x = 1020; df.y = 260;
  const df2 = state.teamB[1];
  df2.x = 1030; df2.y = 470;
  const gk = state.teamB[0];
  gk.x = PITCH.right - 16; gk.y = 352;
  const fwB = state.teamB[5];
  fwB.x = 620; fwB.y = 300;
  state.crowd = 0.85;
}
