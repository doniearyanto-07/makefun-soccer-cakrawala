// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The match moves between title, kickoff,
// play, goal and full time, with pause on top.
//
// ?seed=N fixes the random pattern. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { STEP, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICKOFF, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SWITCH, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function runShot(name) {
  const scene = stageShot(name, world);
  const active = (scene.screen === 'play' || scene.screen === 'goal') ? world.activePlayer() : null;
  let painted = 0;
  function paint() {
    // A fixed clock for the shot: the blink prompts are always on, and the
    // same seed always paints the same frame.
    renderer.draw(world.state, scene.screen, { activePlayer: active, charge: 0, muted: audio.muted, now: 1200 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = 'title';
  let paused = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function syncScreen() {
    screen = paused ? 'paused' : world.state.phase;
  }

  function startGame() {
    input.takeActions(); // flush any queued shot from the title screen
    audio.unlock();
    audio.click();
    world.reset();
    world.setupKickoff('home');
    audio.whistle(false);
    paused = false;
    syncScreen();
    announce('Kick off. Cakrawala lawan Samudra.');
  }

  function playSfx() {
    const sfx = world.state.sfx;
    if (!sfx) return;
    world.state.sfx = null;
    if (sfx.type === 'shot') audio.kick(sfx.power ?? 0.7);
    else if (sfx.type === 'pass') audio.pass();
    else if (sfx.type === 'goal') audio.goal();
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      const team = TEAMS[world.state.goalTeam];
      announce(`Gol! ${team.name} mencetak gol. Skor ${world.state.score.home} lawan ${world.state.score.away}.`);
    }
    if (events & EVENT_KICKOFF) audio.whistle(false);
    if (events & EVENT_OVER) {
      audio.whistle(true);
      const s = world.state.score;
      announce(`Full time. Skor akhir ${s.home} lawan ${s.away}. Tekan R untuk main lagi.`);
    }
    playSfx();
  }

  function stepWorld(actions) {
    const dir = input.direction();
    const ctl = {
      mx: dir.x, my: dir.y,
      sprint: input.sprint(),
      pass: !!(actions.flags & ACTION_PASS),
      switch: !!(actions.flags & ACTION_SWITCH),
      shoot: null,
    };
    if (actions.shoot) {
      ctl.shoot = {
        x: actions.shoot.x,
        y: actions.shoot.y,
        power: actions.shoot.power,
      };
    } else if (actions.clickShot) {
      ctl.shoot = { x: actions.clickShot.x, y: actions.clickShot.y, power: 0.8 };
    }
    const events = world.step(STEP, ctl);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;

    const actions = input.takeActions();
    const flags = actions.flags;
    if (flags & ACTION_MUTE) {
      audio.toggleMute();
      announce(audio.muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (screen === 'title') {
      if ((flags & ACTION_CONFIRM) || actions.clickShot) startGame();
    } else if (screen === 'over') {
      if (flags & ACTION_RESTART) {
        world.reset();
        paused = false;
        syncScreen();
        announce('Cakrawala lawan Samudra. Tekan Enter atau klik untuk kick off.');
      }
    } else if (flags & ACTION_PAUSE) {
      paused = !paused;
      syncScreen();
      announce(paused ? 'Jeda.' : 'Lanjut.');
    }

    if (!paused && screen !== 'over') {
      // One-shot presses belong to the first step of this frame only.
      let first = true;
      while (accumulator >= STEP && !paused && screen !== 'over') {
        stepWorld(first ? actions : { flags: 0, shoot: null, clickShot: null });
        first = false;
        accumulator -= STEP;
        syncScreen();
      }
    } else {
      accumulator = 0;
    }
    syncScreen();
    const active = screen === 'play' || screen === 'goal' ? world.activePlayer() : null;
    renderer.draw(world.state, screen, {
      activePlayer: active,
      charge: screen === 'play' ? input.charge() : 0,
      muted: audio.muted,
      now: performance.now(),
    });
  }

  // Leaving the tab pauses a running game rather than letting it run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      paused = true;
      syncScreen();
      announce('Jeda.');
    }
  });

  // Hooks for the smoke test: live game state, plus debug actions.
  window.__game = {
    get screen() { return screen; },
    get clock() { return world.state.clock; },
    get score() { return { home: world.state.score.home, away: world.state.score.away }; },
    get activePlayer() {
      const p = world.activePlayer();
      return p ? { x: p.x, y: p.y } : null;
    },
    get state() { return world.state.phase; },
  };
  window.__test = {
    forceGoal(team) { world.forceGoal(team); syncScreen(); },
    setClock(min) { world.setClock(min); syncScreen(); },
  };

  announce('Cakrawala lawan Samudra. Tekan Enter atau klik untuk kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
