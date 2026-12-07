// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by the same autopilot that drives both teams in a real match, so the frame
// is what a short game really looks like and the same seed always gives the
// same frame. The score and clock are then set to the scene's story.
import { CY, PITCH, STEP, GOAL } from './config.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 40;
const GOAL_SECONDS = 25;
const END_SECONDS = 30;

/** Step the world forward with both teams on autopilot. */
function simulate(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, null);
}

function ownGoalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: title over the kickoff formation. play: a contest by the penalty
 * box, 1-0 at 63:12. goal: the GOOOL banner with the ball in the net.
 * end: FULL TIME 2-1 with the results panel.
 */
export function stageShot(name, world) {
  const state = world.state;
  if (name === 'play') {
    world.reset();
    world.setupKickoff('home');
    simulate(world, PLAY_SECONDS);
    state.score.home = 1;
    state.score.away = 0;
    state.clock = 63.2;
    state.phase = 'play';
    // Frame the contest by the right penalty box.
    const ball = state.ball;
    ball.owner = null;
    ball.x = PITCH.x + PITCH.w - 230;
    ball.y = CY + 30;
    ball.z = 0; ball.vz = 0; ball.vx = -60; ball.vy = 20;
    const at = (team, role, x, y) => {
      const p = state.players.find((q) => q.team === team && q.role === role);
      if (p) { p.x = x; p.y = y; p.vx = 0; p.vy = 0; }
    };
    at('home', 'FW', ball.x - 50, ball.y + 25);
    at('home', 'MF', ball.x - 130, ball.y - 60);
    at('away', 'DF', ball.x + 35, ball.y - 20);
    const gk = state.players.find((q) => q.team === 'away' && q.role === 'GK');
    if (gk) { gk.x = ownGoalX('away') + 26; gk.y = CY + 15; gk.vx = 0; gk.vy = 0; }
    return { screen: 'play' };
  }
  if (name === 'goal') {
    world.reset();
    world.setupKickoff('home');
    simulate(world, GOAL_SECONDS);
    state.score.home = 1;
    state.score.away = 1;
    world.forceGoal('home');
    // Let the confetti burst spread for half a second.
    simulate(world, 0.5);
    return { screen: 'goal' };
  }
  if (name === 'end') {
    world.reset();
    world.setupKickoff('home');
    simulate(world, END_SECONDS);
    state.score.home = 2;
    state.score.away = 1;
    world.endMatch();
    return { screen: 'over' };
  }
  // start (and any unknown name): the title over a living kickoff formation.
  world.reset();
  simulate(world, START_SECONDS);
  return { screen: 'title' };
}
