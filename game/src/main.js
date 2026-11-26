// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens: title,
// play, paused, caught and escaped.
//
// ?seed=N fixes the run. ?shot=start|yard|kitchen|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, LIVES, STAGES, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_CORN, EVENT_DASH, EVENT_ESCAPED, EVENT_HIDE, EVENT_HIT, EVENT_OVER, EVENT_STAGE } from './world.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_JUMP, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_ESCAPED, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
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

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, Math.floor(scene.best), { dashReady: false, hideReady: false, banner: null, bannerAge: 0 }, world.state.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let banner = null;
  let bannerAge = 0;
  let lastStage = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    audio.gobble();
    audio.startMusic();
    world.reset();
    lastStage = 0;
    banner = 'The Farmyard: run!';
    bannerAge = 0;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Playing. ${LIVES} lives. Run for the forest.`);
  }

  function endGame(escaped) {
    audio.stopMusic();
    screen = escaped ? SCREEN_ESCAPED : SCREEN_OVER;
    if (escaped) audio.escaped();
    else audio.caught();
    if (world.state.score > best) {
      best = Math.floor(world.state.score);
      saveBest(best);
    }
    announce(escaped
      ? `Escaped! Score ${Math.floor(world.state.score)}. Best ${best}.`
      : `Caught. Score ${Math.floor(world.state.score)}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_ESCAPED)) {
      startGame();
      return actions;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      audio.startMusic();
      announce('Playing.');
    }
    return actions;
  }

  function react(events) {
    if (events & EVENT_HIT) {
      audio.hit();
      announce(world.state.lives === 1 ? 'Hit. 1 life left. The farmer is close!' : `Hit. ${world.state.lives} lives left.`);
    }
    if (events & EVENT_CORN) audio.pickup(world.state.combo);
    if (events & EVENT_DASH) audio.dash();
    if (events & EVENT_HIDE) {
      audio.hide();
      announce('Hidden in the haystack. The farmer lost you.');
    }
    if (events & EVENT_STAGE) {
      banner = `${STAGES[world.state.stage].name}: keep running!`;
      bannerAge = 0;
      announce(`${STAGES[world.state.stage].name}.`);
    }
    if (events & EVENT_ESCAPED) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    let jump = Boolean(actions & ACTION_JUMP);
    let dash = Boolean(actions & ACTION_DASH);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        const events = screen === SCREEN_TITLE
          ? world.step(STEP, { jump: false, duck: false, dash: false }, true)
          : world.step(STEP, { jump, duck: input.ducking(), dash }, false);
        jump = false;
        dash = false;
        react(events);
        if (screen === SCREEN_TITLE) lastStage = world.state.stage;
        accumulator -= STEP;
        if (screen !== SCREEN_PLAY && screen !== SCREEN_TITLE) break;
      }
    } else {
      accumulator = 0;
    }
    if (banner) {
      bannerAge += 1 / 60;
      if (bannerAge > 2.4) banner = null;
    }
    const ui = {
      dashReady: world.state.player.dashCooldown <= 0 && screen === SCREEN_PLAY,
      hideReady: world.state.player.hideCooldown <= 0 && screen === SCREEN_PLAY,
      banner,
      bannerAge,
    };
    renderer.draw(world.state, screen, best, ui, world.state.elapsed);
  }

  // Leaving the tab pauses a running game rather than letting the farmer close in unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.stopMusic();
      announce('Paused.');
    }
  });

  announce('Gobble Run. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
