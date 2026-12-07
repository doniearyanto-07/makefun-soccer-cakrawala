// The brains of both teams: pressing, holding shape, dribbling, passing and
// shooting, plus the keeper. Every decision here is a small local rule, so
// the same code steers the opponent, the human's teammates, and both teams
// in the screenshot scenes. No drawing and no browser in this file.
import { CX, CY, GOAL, PITCH, PLAYER, attackGoalX, ownGoalX } from './config.js';

function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function nearestOpponent(state, p) {
  let best = null;
  let bestD = Infinity;
  for (const q of state.players) {
    if (q.team === p.team) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) { best = q; bestD = d; }
  }
  return { player: best, dist: bestD };
}

/** The teammate nearest to the ball (optionally skipping a role). */
function nearestToBall(state, team, excludeRole) {
  let best = null;
  let bestD = Infinity;
  for (const q of state.players) {
    if (q.team !== team) continue;
    if (excludeRole && q.role === excludeRole) continue;
    const d = dist(q.x, q.y, state.ball.x, state.ball.y);
    if (d < bestD) { best = q; bestD = d; }
  }
  return best;
}

/**
 * The best teammate to pass to: forward progress, openness and a sensible
 * distance, with a little seeded noise so passes are not robotic.
 */
export function choosePassTarget(state, player, random) {
  const dir = player.team === 'home' ? 1 : -1;
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== player.team || mate === player) continue;
    const forward = dir * (mate.x - player.x);
    const open = nearestOpponent(state, mate).dist;
    const d = dist(player.x, player.y, mate.x, mate.y);
    const score = forward * 1.0 + open * 1.2 - d * 0.3 + random() * 30;
    if (score > bestScore) { best = mate; bestScore = score; }
  }
  return best;
}

function keeperAI(state, p, dt, random, movePlayer) {
  const ball = state.ball;
  const gx = ownGoalX(p.team);
  const dir = p.team === 'home' ? 1 : -1;
  // Base: a step off the line, shading toward the ball.
  const baseX = gx + dir * 26;
  const baseY = CY + (ball.y - CY) * 0.55;
  // Dive when the ball is coming at the goal fast: dir points from the
  // goal into the field, so an incoming ball moves against it.
  const closing = (ball.vx * dir < -140) && dist(ball.x, ball.y, gx, ball.y) < 300;
  if (closing && ball.vx !== 0) {
    // Dive at where the ball crosses the goal line.
    const t = clamp((gx - ball.x) / ball.vx, 0, 1.2);
    const yAt = clamp(ball.y + ball.vy * t, CY - GOAL.half - 6, CY + GOAL.half + 6);
    movePlayer(p, gx + dir * 12, yAt, PLAYER.sprint, dt);
    return;
  }
  const near = dist(ball.x, ball.y, gx, ball.y) < 210;
  movePlayer(p, baseX + (near ? dir * 14 : 0), baseY, PLAYER.walk, dt);
}

function carrierAI(state, p, dt, random, shoot) {
  const ball = state.ball;
  const gx = attackGoalX(p.team);
  const goalD = dist(p.x, p.y, gx, CY);
  const opp = nearestOpponent(state, p);
  if (goalD < 380 && (opp.dist > 70 || random() < dt * 0.9)) {
    // Aim at the far corner from the keeper, not at his chest.
    const keeper = state.players.find((q) => q.team !== p.team && q.role === 'GK');
    const farSide = keeper && keeper.y > CY ? -1 : 1;
    const spread = (random() - 0.5) * 40;
    const power = clamp(0.6 + 0.4 * (1 - goalD / 420), 0.5, 1);
    shoot(p, gx, CY + farSide * 52 + spread, power);
    return;
  }
  if (opp.dist < 40 && p.kickCd <= 0) {
    // Really pressed: lay it off instead of losing it.
    return 'pass';
  }
  // Dribble at the goal, bending away from the nearest defender.
  const bend = opp.player ? clamp((p.y - opp.player.y) * 0.4, -46, 46) : 0;
  return { x: gx, y: CY + (p.y - CY) * 0.3 + bend, speed: PLAYER.walk * 1.15 };
}

function supportAI(state, p, dt, random, movePlayer) {
  const ball = state.ball;
  const dir = p.team === 'home' ? 1 : -1;
  const tx = p.homeX + (ball.x - p.homeX) * 0.3;
  const ty = p.homeY + (ball.y - p.homeY) * 0.3;
  if (p.role === 'FW') {
    // The striker makes a run beyond the ball, toward goal.
    movePlayer(p, p.homeX + dir * 150, clamp(ty, PITCH.y + 30, PITCH.y + PITCH.h - 30), PLAYER.walk, dt);
    return;
  }
  movePlayer(p, tx, ty, PLAYER.walk, dt);
}

function defendAI(state, p, dt, random, movePlayer) {
  const ball = state.ball;
  const dir = p.team === 'home' ? 1 : -1;
  const press = nearestToBall(state, p.team, 'GK') === p;
  if (press) {
    // Press the carrier, aiming slightly ahead of the ball.
    movePlayer(p, ball.x + ball.vx * 0.15, ball.y + ball.vy * 0.15, PLAYER.sprint * 0.85, dt);
    return;
  }
  // Everyone else gets goal-side, between the ball and their own goal.
  const tx = p.homeX + (ball.x - p.homeX) * 0.35 - dir * 40;
  const ty = p.homeY + (ball.y - p.homeY) * 0.35;
  movePlayer(p, tx, ty, PLAYER.walk, dt);
}

function chaseAI(state, p, dt, random, movePlayer) {
  const ball = state.ball;
  if (nearestToBall(state, p.team) === p) {
    movePlayer(p, ball.x + ball.vx * 0.2, ball.y + ball.vy * 0.2, PLAYER.sprint * 0.9, dt);
    return;
  }
  const tx = p.homeX + (ball.x - p.homeX) * 0.3;
  const ty = p.homeY + (ball.y - p.homeY) * 0.3;
  movePlayer(p, tx, ty, PLAYER.walk, dt);
}

/**
 * Steer every player the human is not driving. `human` is the controlled
 * player object (null when nobody is human-controlled). `shoot` and
 * `passBall` are the world's own actions, passed in to avoid a cycle.
 */
export function updateAI(state, dt, human, random, movePlayer, shoot, passBall) {
  const ball = state.ball;
  for (const p of state.players) {
    if (p === human) continue;
    if (state.phase === 'kickoff' || state.phase === 'goal') {
      // Hold the shape; the keeper still shades toward the ball.
      if (p.role === 'GK') keeperAI(state, p, dt, random, movePlayer);
      else movePlayer(p, p.homeX, p.homeY, PLAYER.walk, dt);
      continue;
    }
    if (p.role === 'GK') {
      keeperAI(state, p, dt, random, movePlayer);
      continue;
    }
    if (state.phase === 'title') {
      // Attract mode: chase the ball, knock it about, never shoot.
      if (ball.owner === p) {
        if (random() < dt * 0.7) passBall(p);
        else movePlayer(p, attackGoalX(p.team), CY + (p.y - CY) * 0.3, PLAYER.walk, dt);
      } else if (!ball.owner) {
        chaseAI(state, p, dt, random, movePlayer);
      } else {
        supportAI(state, p, dt, random, movePlayer);
      }
      continue;
    }
    if (state.phase !== 'play') continue;
    if (ball.owner === p) {
      const decision = carrierAI(state, p, dt, random, shoot);
      if (decision === 'pass') passBall(p);
      else if (decision) movePlayer(p, decision.x, decision.y, decision.speed, dt);
    } else if (ball.owner && ball.owner.team === p.team) {
      supportAI(state, p, dt, random, movePlayer);
    } else if (ball.owner) {
      defendAI(state, p, dt, random, movePlayer);
    } else {
      chaseAI(state, p, dt, random, movePlayer);
    }
  }
}
