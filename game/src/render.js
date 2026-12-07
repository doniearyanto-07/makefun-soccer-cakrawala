// Everything the eye sees, drawn on one canvas: the stands and crowd, the
// marked pitch, the goals and nets, the players, the ball (with height),
// confetti, the scoreboard, and the title / kickoff / goal / pause /
// full-time screens. The static pitch and stands are painted once onto an
// offscreen canvas; each frame only the moving parts are redrawn.
import { BALL_R, CY, CX, GOAL, H, PITCH, PLAYER_R, TEAMS, W, FONT, PALETTE } from './config.js';
import { createRandom } from './random.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(clock) {
  const min = Math.floor(clock);
  const sec = Math.floor((clock - min) * 60);
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const field = document.createElement('canvas');
  field.width = W;
  field.height = H;
  const fctx = field.getContext('2d');
  const crowd = [];
  const crowdRandom = createRandom(20261207);

  function paintField() {
    // Backdrop and stands.
    fctx.fillStyle = PALETTE.backdrop;
    fctx.fillRect(0, 0, W, H);
    fctx.fillStyle = PALETTE.stand;
    fctx.fillRect(0, 0, W, PITCH.y - 8);
    fctx.fillRect(0, PITCH.y + PITCH.h + 8, W, H - PITCH.y - PITCH.h - 8);
    fctx.fillRect(0, PITCH.y - 8, PITCH.x - 8, PITCH.h + 16);
    fctx.fillRect(PITCH.x + PITCH.w + 8, PITCH.y - 8, W - PITCH.x - PITCH.w - 8, PITCH.h + 16);
    // Ad boards on the top and bottom stands.
    fctx.font = `bold 22px ${FONT}`;
    fctx.textAlign = 'center';
    fctx.textBaseline = 'middle';
    fctx.fillStyle = '#1d3a28';
    roundRect(fctx, 24, 18, 210, 44, 8); fctx.fill();
    roundRect(fctx, W - 234, 18, 210, 44, 8); fctx.fill();
    // The bottom bar covers y 680..720, so the lower boards sit just above it.
    roundRect(fctx, 24, 648, 210, 30, 8); fctx.fill();
    roundRect(fctx, W - 234, 648, 210, 30, 8); fctx.fill();
    fctx.fillStyle = '#cfe6d4';
    fctx.fillText('SEPAK BOLA', 129, 41);
    fctx.fillText('GOOOL!', W - 129, 41);
    fctx.font = `bold 18px ${FONT}`;
    fctx.fillText('CAKRAWALA', 129, 664);
    fctx.fillText('SAMUDRA', W - 129, 664);

    // Mowing stripes.
    const stripes = 12;
    for (let i = 0; i < stripes; i += 1) {
      fctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      fctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    // White markings.
    fctx.strokeStyle = PALETTE.line;
    fctx.fillStyle = PALETTE.line;
    fctx.lineWidth = 3;
    fctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    fctx.beginPath();
    fctx.moveTo(CX, PITCH.y);
    fctx.lineTo(CX, PITCH.y + PITCH.h);
    fctx.stroke();
    fctx.beginPath();
    fctx.arc(CX, CY, 80, 0, Math.PI * 2);
    fctx.stroke();
    fctx.beginPath();
    fctx.arc(CX, CY, 4, 0, Math.PI * 2);
    fctx.fill();
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? 1 : -1;
      // Penalty box and goal box.
      fctx.strokeRect(Math.min(gx, gx + dir * 150), CY - 140, 150, 280);
      fctx.strokeRect(Math.min(gx, gx + dir * 60), CY - 85, 60, 170);
      // Penalty spot and arc.
      fctx.beginPath();
      fctx.arc(gx + dir * 110, CY, 4, 0, Math.PI * 2);
      fctx.fill();
      fctx.beginPath();
      fctx.arc(gx + dir * 110, CY, 90, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      fctx.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        fctx.beginPath();
        fctx.arc(gx, cy, 12, 0, Math.PI * 2);
        fctx.stroke();
      }
    }
    // Goals: posts and net mesh behind each line.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
      const dir = side === 0 ? -1 : 1;
      fctx.fillStyle = 'rgba(255,255,255,0.16)';
      fctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), CY - GOAL.half, GOAL.depth, GOAL.half * 2);
      fctx.strokeStyle = PALETTE.net;
      fctx.lineWidth = 1;
      for (let x = 0; x <= GOAL.depth; x += 8) {
        fctx.beginPath();
        fctx.moveTo(gx + dir * x, CY - GOAL.half);
        fctx.lineTo(gx + dir * x, CY + GOAL.half);
        fctx.stroke();
      }
      for (let y = -GOAL.half; y <= GOAL.half; y += 8) {
        fctx.beginPath();
        fctx.moveTo(gx, CY + y);
        fctx.lineTo(gx + dir * GOAL.depth, CY + y);
        fctx.stroke();
      }
      fctx.strokeStyle = '#ffffff';
      fctx.lineWidth = 5;
      fctx.beginPath();
      fctx.moveTo(gx, CY - GOAL.half - 4);
      fctx.lineTo(gx, CY + GOAL.half + 4);
      fctx.stroke();
    }
  }

  function seedCrowd() {
    const cols = ['#e5484d', '#2f6fed', '#f2f5f0', '#ffd60a'];
    function dot(x, y) {
      crowd.push({ x, y, c: cols[Math.floor(crowdRandom() * cols.length)], p: crowdRandom() * Math.PI * 2 });
    }
    for (let x = 12; x < W - 8; x += 15) {
      for (let y = 14; y < PITCH.y - 14; y += 14) dot(x + crowdRandom() * 6, y + crowdRandom() * 6);
      for (let y = PITCH.y + PITCH.h + 16; y < H - 10; y += 14) dot(x + crowdRandom() * 6, y + crowdRandom() * 6);
    }
    for (let x = 12; x < PITCH.x - 14; x += 15) {
      for (let y = PITCH.y; y < PITCH.y + PITCH.h; y += 14) dot(x + crowdRandom() * 6, y + crowdRandom() * 6);
    }
    for (let x = PITCH.x + PITCH.w + 16; x < W - 8; x += 15) {
      for (let y = PITCH.y; y < PITCH.y + PITCH.h; y += 14) dot(x + crowdRandom() * 6, y + crowdRandom() * 6);
    }
  }

  paintField();
  seedCrowd();
  // Crowd dots go onto the static field canvas.
  for (const d of crowd) {
    fctx.fillStyle = d.c;
    fctx.fillRect(d.x, d.y, 4, 4);
  }

  function drawPlayer(p, active, time) {
    const team = TEAMS[p.team];
    // Shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + PLAYER_R - 2, PLAYER_R, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Active-player ring and marker.
    if (active) {
      ctx.strokeStyle = PALETTE.active;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = PALETTE.active;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 14);
      ctx.lineTo(p.x - 6, p.y - PLAYER_R - 5);
      ctx.lineTo(p.x + 6, p.y - PLAYER_R - 5);
      ctx.closePath();
      ctx.fill();
    }
    // Body.
    ctx.fillStyle = team.color;
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Keeper's white band.
    if (p.role === 'GK') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R - 3, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.stroke();
    }
    // Facing tick.
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x + p.fx * 6, p.y + p.fy * 6);
    ctx.lineTo(p.x + p.fx * (PLAYER_R + 3), p.y + p.fy * (PLAYER_R + 3));
    ctx.stroke();
    // Number.
    ctx.fillStyle = team.kit;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 0.5);
    // Stamina arc under the active player.
    if (active) {
      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 8, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = p.stamina < 0.25 ? '#ff5a3c' : '#ffd60a';
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.stamina);
      ctx.stroke();
    }
    void time;
  }

  function drawBall(ball) {
    const lift = ball.z * 0.85;
    const scale = 1 + ball.z * 0.003;
    // Shadow stays on the grass.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 4, BALL_R * scale, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ball, rising with its height.
    const bx = ball.x;
    const by = ball.y - lift;
    ctx.fillStyle = PALETTE.ball;
    ctx.strokeStyle = '#9aa39c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(bx, by, BALL_R * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#22252a';
    ctx.beginPath();
    ctx.arc(bx, by, 2.2 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx - 3.4 * scale, by + 2.4 * scale, 1.4 * scale, 0, Math.PI * 2);
    ctx.arc(bx + 3.4 * scale, by + 2.4 * scale, 1.4 * scale, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state, screen) {
    const { home, away } = TEAMS;
    const text = `${home.name} ${state.score.home} – ${state.score.away} ${away.name} · ${clockText(state.clock)}`;
    ctx.font = `bold 20px ${FONT}`;
    const w = Math.max(480, ctx.measureText(text).width + 56);
    const x = (W - w) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, 10, w, 44, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, 33);
    if (screen === 'kickoff') {
      ctx.fillStyle = PALETTE.banner;
      ctx.font = `bold 13px ${FONT}`;
      ctx.fillText('KICK OFF', W / 2, 66);
    }
  }

  function drawBottomBar(state, ui) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, H - 40, W, 40);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const p = ui.activePlayer;
    ctx.fillText('STAMINA', 16, H - 20);
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    roundRect(ctx, 84, H - 27, 110, 12, 6);
    ctx.fill();
    if (p) {
      ctx.fillStyle = p.stamina < 0.25 ? '#ff5a3c' : '#7ee081';
      roundRect(ctx, 84, H - 27, 110 * p.stamina, 12, 6);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.muted;
    ctx.textAlign = 'center';
    ctx.fillText('WASD gerak · Spasi tahan = tembak · X operan · Shift sprint · Q ganti pemain · P jeda', W / 2, H - 20);
    ctx.textAlign = 'right';
    ctx.fillText(ui.muted ? 'M: sunyi' : 'M: suara', W - 16, H - 20);
  }

  function drawCharge(ui) {
    if (!ui.charge || ui.charge <= 0) return;
    const w = 180;
    const x = (W - w) / 2;
    const y = H - 64;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, x - 8, y - 8, w + 16, 26, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, x, y, w, 10, 5);
    ctx.fill();
    ctx.fillStyle = ui.charge > 0.75 ? '#ff5a3c' : '#ffd60a';
    roundRect(ctx, x, y, w * ui.charge, 10, 5);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('TEMBAKAN', W / 2, y + 22);
  }

  function overlay(alpha) {
    ctx.fillStyle = `rgba(6,16,10,${alpha})`;
    ctx.fillRect(0, 0, W, H);
  }

  function drawTitle(state, ui) {
    overlay(0.72);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAMS.home.color;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('CAKRAWALA', W / 2, 190);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 30px ${FONT}`;
    ctx.fillText('vs', W / 2, 248);
    ctx.fillStyle = TEAMS.away.color;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('SAMUDRA', W / 2, 312);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('5 v 5  ·  ARCADE SOCCER', W / 2, 368);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Bangun serangan, bukan cuma kejar bola.', W / 2, 402);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('WASD / panah gerak   ·   Spasi tahan lalu lepas = tembak   ·   X = operan   ·   Shift = sprint', W / 2, 448);
    ctx.fillText('Klik mouse = tembak ke titik itu   ·   Q = ganti pemain   ·   P = jeda   ·   M = suara', W / 2, 474);
    const blink = Math.floor((ui.now ?? performance.now()) / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = PALETTE.banner;
      ctx.font = `bold 22px ${FONT}`;
      ctx.fillText('Tekan Enter atau klik untuk kick off', W / 2, 540);
    }
  }

  function drawKickoff(state) {
    // Countdown 3-2-1 over the 1.0 s kickoff phase.
    const n = Math.max(1, Math.ceil(state.phaseT * 3));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(6,16,10,0.35)';
    ctx.beginPath();
    ctx.arc(W / 2, 330, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText(String(n), W / 2, 330);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`${TEAMS[state.kickoffTeam].name} kick off`, W / 2, 420);
  }

  function drawGoal(state) {
    overlay(0.25);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.banner;
    ctx.font = `bold 110px ${FONT}`;
    ctx.fillText('GOOOL!', W / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 26px ${FONT}`;
    const team = TEAMS[state.goalTeam];
    ctx.fillText(`${team.name} mencetak gol!   ${state.score.home} – ${state.score.away}`, W / 2, 386);
  }

  function drawOver(state, ui) {
    overlay(0.66);
    const pw = 520;
    const ph = 300;
    const x = (W - pw) / 2;
    const y = (H - ph) / 2;
    ctx.fillStyle = 'rgba(10,24,15,0.94)';
    roundRect(ctx, x, y, pw, ph, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText('FULL TIME', W / 2, y + 52);
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(`${state.score.home} – ${state.score.away}`, W / 2, y + 138);
    ctx.font = `20px ${FONT}`;
    const winner = state.score.home > state.score.away ? 'CAKRAWALA menang!'
      : state.score.away > state.score.home ? 'SAMUDRA menang!' : 'Seri!';
    ctx.fillText(winner, W / 2, y + 198);
    const blink = Math.floor((ui.now ?? performance.now()) / 500) % 2 === 0;
    if (blink) {
      ctx.fillStyle = PALETTE.banner;
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillText('Tekan R untuk main lagi', W / 2, y + 252);
    }
  }

  function drawPaused() {
    overlay(0.6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText('JEDA', W / 2, 320);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('P / Esc untuk lanjut', W / 2, 380);
  }

  function draw(state, screen, ui) {
    const time = (ui.now ?? performance.now()) / 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(field, 0, 0);
    // Excited crowd: a bouncing layer over the static dots.
    if (state.crowd > 0.05) {
      for (let i = 0; i < crowd.length; i += 4) {
        const d = crowd[i];
        const lift = Math.abs(Math.sin(time * 16 + d.p)) * 9 * state.crowd;
        ctx.fillStyle = d.c;
        ctx.fillRect(d.x, d.y - lift, 4, 4);
      }
    }
    // Confetti.
    for (const c of state.confetti) {
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
    // Players, then the ball on top.
    for (const p of state.players) {
      drawPlayer(p, ui.activePlayer === p && screen !== 'title', time);
    }
    drawBall(state.ball);
    drawScoreboard(state, screen);
    drawBottomBar(state, ui);
    drawCharge(ui);
    if (screen === 'title') drawTitle(state, ui);
    else if (screen === 'kickoff') drawKickoff(state);
    else if (screen === 'goal') drawGoal(state);
    else if (screen === 'paused') drawPaused();
    else if (screen === 'over') drawOver(state, ui);
  }

  return { draw };
}
