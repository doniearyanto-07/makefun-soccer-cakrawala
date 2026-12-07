// The game's rules and state, with no drawing and no browser in it: the
// players, the ball, possession, shots, passes, goals and the match clock.
// step() advances one fixed step and returns what happened as bit flags, so
// the caller can react without the world knowing about screens or sound.
import { BALL, CLOCK_RATE, CX, CY, FORMATION, GOAL, MATCH_MINUTES, PITCH, PLAYER, PLAYER_R, BALL_R, STEP, TEAMS, attackGoalX, ownGoalX } from './config.js';
import { updateAI, choosePassTarget } from './ai.js';

export const EVENT_GOAL = 1;
export const EVENT_SHOT = 2;
export const EVENT_PASS = 4;
export const EVENT_OVER = 8;
export const EVENT_KICKOFF = 16;
export const EVENT_SAVE = 32;

const KICKOFF_COUNTDOWN = 1.0;
const GOAL_CELEBRATION = 2.5;

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export { attackGoalX, ownGoalX } from './config.js';

export function createWorld(random) {
  const players = [];
  for (const team of ['home', 'away']) {
    for (let i = 0; i < FORMATION.length; i += 1) {
      const spot = FORMATION[i];
      const x = team === 'home' ? spot.x : PITCH.x + PITCH.w - (spot.x - PITCH.x);
      players.push({
        team, num: i + 1, role: spot.role,
        x, y: spot.y, vx: 0, vy: 0,
        fx: team === 'home' ? 1 : -1, fy: 0,
        stamina: 1, homeX: x, homeY: spot.y,
        kickCd: 0, stealCd: 0, holdT: 0, controlled: false,
      });
    }
  }
  const ball = { x: CX, y: CY, z: 0, vz: 0, vx: 0, vy: 0, owner: null, looseT: 0, stealCd: 0, lastTouch: 'home' };
  const state = {
    players, ball,
    score: { home: 0, away: 0 },
    clock: 0, phase: 'title', phaseT: 0,
    kickoffTeam: 'home', goalTeam: null,
    crowd: 0, confetti: [], sfx: null,
  };
  let activeIdx = 4; // home FW starts as the controlled player
  let switchCd = 0;

  function formationSpots(team) {
    return FORMATION.map((spot) => ({
      x: team === 'home' ? spot.x : PITCH.x + PITCH.w - (spot.x - PITCH.x),
      y: spot.y,
    }));
  }

  function reset() {
    for (const p of players) {
      const spots = formationSpots(p.team);
      const spot = spots[p.num - 1];
      p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
      p.fx = p.team === 'home' ? 1 : -1; p.fy = 0;
      p.stamina = 1; p.kickCd = 0; p.stealCd = 0; p.holdT = 0;
      p.homeX = spot.x; p.homeY = spot.y;
    }
    ball.x = CX; ball.y = CY; ball.z = 0; ball.vz = 0;
    ball.vx = 0; ball.vy = 0; ball.owner = null; ball.looseT = 0; ball.stealCd = 0;
    state.score.home = 0; state.score.away = 0;
    state.clock = 0; state.phase = 'title'; state.phaseT = 0;
    state.kickoffTeam = 'home'; state.goalTeam = null;
    state.crowd = 0; state.confetti.length = 0;
    state.sfx = null;
    activeIdx = 4;
    switchCd = 0;
  }

  function setupKickoff(team) {
    for (const p of players) {
      const spots = formationSpots(p.team);
      const spot = spots[p.num - 1];
      p.x = spot.x; p.y = spot.y; p.vx = 0; p.vy = 0;
      p.fx = p.team === 'home' ? 1 : -1; p.fy = 0;
      p.kickCd = 0; p.stealCd = 0; p.holdT = 0;
    }
    ball.x = CX; ball.y = CY; ball.z = 0; ball.vz = 0;
    ball.vx = 0; ball.vy = 0; ball.looseT = 0; ball.stealCd = 0;
    const fw = players.find((p) => p.team === team && p.role === 'FW');
    ball.owner = fw;
    ball.stealCd = 1.0; // a clean start: the kickoff team keeps it briefly
    state.phase = 'kickoff';
    state.phaseT = KICKOFF_COUNTDOWN;
    state.kickoffTeam = team;
    state.goalTeam = null;
    activeIdx = players.indexOf(players.find((p) => p.team === 'home' && p.role === 'FW'));
    switchCd = 0;
  }

  function spawnConfetti(x, y, n) {
    const colors = ['#ffd60a', '#ffffff', '#e5484d', '#2f6fed', '#7ee081'];
    for (let i = 0; i < n; i += 1) {
      state.confetti.push({
        x, y,
        vx: (random() - 0.5) * 320, vy: -80 - random() * 260,
        color: colors[Math.floor(random() * colors.length)],
        life: 1.6 + random() * 0.9, size: 3 + random() * 4,
      });
    }
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.goalTeam = team;
    state.phase = 'goal';
    state.phaseT = GOAL_CELEBRATION;
    state.crowd = 1;
    state.sfx = { type: 'goal' };
    const gx = team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
    spawnConfetti(gx, CY, 90);
    ball.owner = null;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
  }

  function endMatch() {
    state.phase = 'over';
    state.phaseT = 0;
    state.clock = MATCH_MINUTES;
    ball.owner = null;
  }

  function shoot(player, tx, ty, power) {
    if (ball.owner !== player || player.kickCd > 0) return false;
    const dx = tx - player.x;
    const dy = ty - player.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = BALL.shotMin + (BALL.shotMax - BALL.shotMin) * clamp(power, 0, 1);
    ball.vx = (dx / len) * speed;
    ball.vy = (dy / len) * speed;
    ball.vz = 60 + 260 * clamp(power, 0, 1);
    ball.owner = null;
    ball.looseT = 0.3;
    ball.lastTouch = player.team;
    player.kickCd = 0.35;
    player.fx = dx / len; player.fy = dy / len;
    state.sfx = { type: 'shot', power: clamp(power, 0, 1) };
    return true;
  }

  function passBall(player) {
    if (ball.owner !== player || player.kickCd > 0) return false;
    const target = choosePassTarget(state, player, random);
    if (!target) return false;
    const leadX = target.x + target.vx * 0.35;
    const leadY = target.y + target.vy * 0.35;
    const dx = leadX - player.x;
    const dy = leadY - player.y;
    const len = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / len) * BALL.passSpeed;
    ball.vy = (dy / len) * BALL.passSpeed;
    ball.vz = 30;
    ball.owner = null;
    ball.looseT = 0.25;
    ball.lastTouch = player.team;
    player.kickCd = 0.3;
    state.sfx = { type: 'pass' };
    return true;
  }

  function forceGoal(team) {
    // Drop the ball in the net, then let goalScored run the celebration.
    const gx = team === 'home' ? PITCH.x + PITCH.w + 12 : PITCH.x - 12;
    ball.x = gx; ball.y = CY + 12;
    goalScored(team);
  }

  function setClock(min) {
    state.clock = clamp(min, 0, MATCH_MINUTES);
    if (state.clock >= MATCH_MINUTES) {
      endMatch();
    } else if (state.phase === 'goal' || state.phase === 'kickoff') {
      // Debug hook: skip the celebration straight back into play, from a
      // fresh kickoff so the ball is never left sitting in the net.
      const conceding = state.phase === 'goal'
        ? (state.goalTeam === 'home' ? 'away' : 'home')
        : state.kickoffTeam;
      setupKickoff(conceding);
      state.phase = 'play';
      state.phaseT = 0;
    }
  }

  function activePlayer() {
    return players[activeIdx];
  }

  function switchPlayer() {
    const home = players.filter((p) => p.team === 'home' && p.role !== 'GK');
    home.sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y));
    const cur = activePlayer();
    const next = home.find((p) => p !== cur) ?? home[0];
    activeIdx = players.indexOf(next);
    switchCd = 0.5;
  }

  function autoSwitch() {
    if (switchCd > 0 || state.phase !== 'play') return;
    const cur = activePlayer();
    const curD = dist(cur.x, cur.y, ball.x, ball.y);
    let best = cur;
    let bestD = curD;
    for (const p of players) {
      if (p.team !== 'home' || p.role === 'GK') continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD - 30) { best = p; bestD = d; }
    }
    if (best !== cur) {
      activeIdx = players.indexOf(best);
      switchCd = 0.5;
    }
  }

  function movePlayer(p, tx, ty, speed, dt) {
    const dx = tx - p.x;
    const dy = ty - p.y;
    const len = Math.hypot(dx, dy);
    let wantX = 0;
    let wantY = 0;
    if (len > 2) {
      const want = Math.min(speed, len * 6);
      wantX = (dx / len) * want;
      wantY = (dy / len) * want;
    }
    const k = Math.min(1, 10 * dt);
    p.vx += (wantX - p.vx) * k;
    p.vy += (wantY - p.vy) * k;
    const sp = Math.hypot(p.vx, p.vy);
    if (sp > 20) { p.fx = p.vx / sp; p.fy = p.vy / sp; }
  }

  function applyHuman(ctl, dt) {
    const p = activePlayer();
    p.controlled = true;
    const mx = ctl.mx || 0;
    const my = ctl.my || 0;
    const len = Math.hypot(mx, my);
    const sprinting = !!ctl.sprint && p.stamina > 0.05 && len > 0;
    if (sprinting) p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    else p.stamina = Math.min(1, p.stamina + (len > 0 ? PLAYER.staminaRegen : PLAYER.staminaRegenIdle) * dt);
    const tired = p.stamina < 0.2 ? 0.78 : 1;
    const speed = (sprinting ? PLAYER.sprint : PLAYER.walk) * tired;
    if (len > 0) {
      p.vx += (mx / len) * PLAYER.accel * dt;
      p.vy += (my / len) * PLAYER.accel * dt;
      const sp = Math.hypot(p.vx, p.vy);
      if (sp > speed) { p.vx = (p.vx / sp) * speed; p.vy = (p.vy / sp) * speed; }
      p.fx = mx / len; p.fy = my / len;
    } else {
      p.vx *= Math.max(0, 1 - 8 * dt);
      p.vy *= Math.max(0, 1 - 8 * dt);
    }
    if (ctl.switch) switchPlayer();
    if (ctl.pass) passBall(p);
    if (ctl.shoot) {
      const aim = ctl.shoot;
      const gx = attackGoalX('home');
      const tx = aim.x ?? gx;
      const ty = aim.y ?? (CY + (random() - 0.5) * 70);
      shoot(p, tx, ty, aim.power ?? 0.7);
    }
  }

  function stepBall(dt) {
    if (ball.looseT > 0) ball.looseT -= dt;
    if (ball.stealCd > 0) ball.stealCd -= dt;
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.fx * 19;
      ball.y = o.y + o.fy * 19;
      ball.z = Math.max(0, ball.z - 240 * dt);
      ball.vx = o.vx; ball.vy = o.vy;
      return;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    if (ball.z > 0) ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) { ball.z = 0; if (ball.vz < 0) ball.vz = 0; }
    const damp = Math.exp(-BALL.friction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
  }

  function boardsAndGoals() {
    let events = 0;
    const inMouth = ball.y > CY - GOAL.half && ball.y < CY + GOAL.half;
    const nearPost = Math.min(Math.abs(ball.y - (CY - GOAL.half)), Math.abs(ball.y - (CY + GOAL.half))) < 9;
    // Left line (home's goal).
    if (ball.x < PITCH.x) {
      if (state.phase === 'play' && inMouth && ball.z < GOAL.bar) {
        goalScored('away');
        return EVENT_GOAL;
      }
      if (inMouth && nearPost) {
        ball.x = PITCH.x + 1; ball.vx = Math.abs(ball.vx) * 0.55;
      } else if (inMouth && ball.z >= GOAL.bar) {
        ball.x = PITCH.x + 1; ball.vx = Math.abs(ball.vx) * 0.5; ball.vz = 0; ball.z = GOAL.bar;
      } else if (state.phase === 'goal' && ball.x > PITCH.x - GOAL.depth) {
        ball.x = PITCH.x - GOAL.depth; ball.vx = Math.abs(ball.vx) * 0.4;
      } else {
        ball.x = PITCH.x; ball.vx = Math.abs(ball.vx) * 0.6;
      }
    }
    // Right line (away's goal).
    if (ball.x > PITCH.x + PITCH.w) {
      if (state.phase === 'play' && inMouth && ball.z < GOAL.bar) {
        goalScored('home');
        return EVENT_GOAL;
      }
      if (inMouth && nearPost) {
        ball.x = PITCH.x + PITCH.w - 1; ball.vx = -Math.abs(ball.vx) * 0.55;
      } else if (inMouth && ball.z >= GOAL.bar) {
        ball.x = PITCH.x + PITCH.w - 1; ball.vx = -Math.abs(ball.vx) * 0.5; ball.vz = 0; ball.z = GOAL.bar;
      } else if (state.phase === 'goal' && ball.x < PITCH.x + PITCH.w + GOAL.depth) {
        ball.x = PITCH.x + PITCH.w + GOAL.depth; ball.vx = -Math.abs(ball.vx) * 0.4;
      } else {
        ball.x = PITCH.x + PITCH.w; ball.vx = -Math.abs(ball.vx) * 0.6;
      }
    }
    if (ball.y < PITCH.y) { ball.y = PITCH.y; ball.vy = Math.abs(ball.vy) * 0.6; }
    if (ball.y > PITCH.y + PITCH.h) { ball.y = PITCH.y + PITCH.h; ball.vy = -Math.abs(ball.vy) * 0.6; }
    return events;
  }

  function possession() {
    if (ball.owner || ball.looseT > 0 || ball.z > 30) return;
    if (state.phase === 'goal' || state.phase === 'kickoff') return;
    const speed = Math.hypot(ball.vx, ball.vy);
    let best = null;
    let bestD = 19;
    for (const p of players) {
      if (p.stealCd > 0) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) { best = p; bestD = d; }
    }
    if (!best) return;
    if (speed > 420 && best.role !== 'GK') {
      // A hard ball deflects off a player instead of sticking.
      const dx = ball.x - best.x;
      const dy = ball.y - best.y;
      const len = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / len) * speed * 0.45;
      ball.vy = (dy / len) * speed * 0.45;
      ball.looseT = 0.25;
      return;
    }
    if (best.role === 'GK' && speed > 520) {
      // A rocket is parried, not caught: it bounces off the keeper.
      const dx = ball.x - best.x;
      const dy = ball.y - best.y;
      const len = Math.hypot(dx, dy) || 1;
      ball.vx = (dx / len) * speed * 0.4;
      ball.vy = (dy / len) * speed * 0.4;
      ball.looseT = 0.3;
      return;
    }
    ball.owner = best;
    ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
    ball.stealCd = 1.0; // a fresh touch cannot be stripped at once
    best.holdT = best.role === 'GK' ? 0.55 : 0;
  }

  function steals() {
    if (!ball.owner || ball.stealCd > 0) return;
    const owner = ball.owner;
    for (const p of players) {
      if (p.team === owner.team || p === owner) continue;
      if (dist(p.x, p.y, ball.x, ball.y) > 16) continue;
      if (p.role === 'GK') {
        // The keeper catches what he can reach, and parries a rocket.
        const speed = Math.hypot(ball.vx, ball.vy);
        if (speed > 560) {
          const dx = ball.x - p.x;
          const dy = ball.y - p.y;
          const len = Math.hypot(dx, dy) || 1;
          ball.owner = null;
          ball.vx = (dx / len) * speed * 0.4;
          ball.vy = (dy / len) * speed * 0.4;
          ball.looseT = 0.3;
          ball.stealCd = 0.4;
          return;
        }
        ball.owner = p;
        ball.vx = 0; ball.vy = 0; ball.vz = 0; ball.z = 0;
        p.holdT = 0.55;
        return;
      }
      if (random() < STEP * 0.45) {
        const dx = ball.x - p.x;
        const dy = ball.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        ball.owner = null;
        ball.vx = (dx / len) * 150 + p.vx * 0.5;
        ball.vy = (dy / len) * 150 + p.vy * 0.5;
        ball.looseT = 0.3;
        ball.stealCd = 0.5;
        return;
      }
    }
  }

  function keeperClear() {
    for (const p of players) {
      if (p.role !== 'GK' || ball.owner !== p) continue;
      p.holdT -= STEP;
      if (p.holdT > 0) continue;
      // Clear upfield to the most open teammate, or boot it long.
      const target = choosePassTarget(state, p, random);
      if (target) {
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const len = Math.hypot(dx, dy) || 1;
        ball.vx = (dx / len) * BALL.keeperClear;
        ball.vy = (dy / len) * BALL.keeperClear;
      } else {
        ball.vx = (p.team === 'home' ? 1 : -1) * BALL.keeperClear;
        ball.vy = (random() - 0.5) * 160;
      }
      ball.vz = 90;
      ball.owner = null;
      ball.looseT = 0.4;
      ball.lastTouch = p.team;
    }
  }

  /**
   * One fixed step. `ctl` is the human control for Cakrawala (null = both
   * teams on autopilot, used by the title screen and the screenshot scenes).
   * Returns event bit flags.
   */
  function step(dt, ctl) {
    let events = 0;
    for (const p of players) {
      if (p.kickCd > 0) p.kickCd -= dt;
      if (p.stealCd > 0) p.stealCd -= dt;
      p.controlled = false;
    }
    if (switchCd > 0) switchCd -= dt;
    state.crowd = Math.max(0, state.crowd - dt * 0.22);

    if (state.phase === 'over') return 0;

    if (state.phase === 'kickoff') {
      state.phaseT -= dt;
      if (state.phaseT <= 0) {
        state.phase = 'play';
        events |= EVENT_KICKOFF;
      }
    } else if (state.phase === 'goal') {
      state.phaseT -= dt;
      for (const c of state.confetti) {
        c.vy += 320 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.life -= dt;
      }
      state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < H_CROWD_FLOOR);
      if (state.phaseT <= 0) {
        const conceding = state.goalTeam === 'home' ? 'away' : 'home';
        setupKickoff(conceding);
        return events | EVENT_KICKOFF;
      }
    } else if (state.phase === 'play') {
      state.clock += CLOCK_RATE * dt;
      if (state.clock >= MATCH_MINUTES) {
        endMatch();
        return EVENT_OVER;
      }
    }

    const humanActive = ctl !== null && ctl !== undefined && state.phase === 'play';
    if (humanActive) applyHuman(ctl, dt);
    updateAI(state, dt, humanActive ? activePlayer() : null, random, movePlayer, shoot, passBall);
    if (humanActive && !ctl.mx && !ctl.my) autoSwitch();

    // Integrate players and keep them on the pitch.
    for (const p of players) {
      p.x = clamp(p.x + p.vx * dt, PITCH.x + PLAYER_R, PITCH.x + PITCH.w - PLAYER_R);
      p.y = clamp(p.y + p.vy * dt, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
      const damp = p.controlled ? 1 : Math.max(0, 1 - 2.2 * dt);
      p.vx *= damp;
      p.vy *= damp;
    }

    stepBall(dt);
    events |= boardsAndGoals();
    if (events & EVENT_GOAL) return events;
    possession();
    steals();
    keeperClear();
    return events;
  }

  reset();
  return {
    state, reset, setupKickoff, step, shoot, passBall, forceGoal, setClock,
    endMatch, activePlayer, switchPlayer, movePlayer, attackGoalX, ownGoalX,
  };
}

// Confetti falls no lower than the stands' bottom edge.
const H_CROWD_FLOOR = 712;
