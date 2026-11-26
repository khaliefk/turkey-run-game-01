// The screenshot scenes behind ?shot=start|yard|kitchen|end. Each one plays
// the real rules forward from a fresh world, steered by a simple autopilot,
// so the frame is what a short game really looks like and the same seed
// always gives the same frame. The yard scene runs in the farmyard, the
// kitchen scene jumps the turkey to the kitchen stage first, and the end
// scene's pilot is careless, so the farmer catches it.

import { FIELD, STEP, TURKEY } from './config.js';
import { EVENT_OVER, KIND_BALE, KIND_HAYSTACK, KIND_KNIFE, KIND_OVEN, stageFor } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const YARD_SECONDS = 24;
const KITCHEN_SECONDS = 8;
const END_LIMIT_SECONDS = 120;
const SAMPLE = STEP;

/** A ground obstacle currently under or just ahead of the turkey. */
function hazardUnder(state) {
  for (let index = 0; index < state.objects.length; index += 1) {
    const item = state.objects[index];
    if (!item.active) continue;
    if (item.kind !== 'fence' && item.kind !== 'bale' && item.kind !== 'oven') continue;
    if (item.x < TURKEY.x + TURKEY.width + 30 && item.x + item.width > TURKEY.x - 30) return item;
  }
  return null;
}

/** The nearest hazard ahead of the turkey, if any, and how far away it is. */
function nearestHazard(state) {
  let best = null;
  let bestX = Infinity;
  for (let index = 0; index < state.objects.length; index += 1) {
    const item = state.objects[index];
    if (!item.active) continue;
    if (item.kind !== 'fence' && item.kind !== 'bale' && item.kind !== 'oven' && item.kind !== 'knife') continue;
    const gap = item.x - (TURKEY.x + TURKEY.width);
    if (gap >= -20 && gap < bestX) {
      bestX = gap;
      best = item;
    }
  }
  return best === null ? null : { item: best, gap: bestX };
}

/** A knife the farmer threw, flying at the turkey from behind. */
function nearestKnifeBehind(state) {
  let best = null;
  let bestX = -Infinity;
  for (let index = 0; index < state.objects.length; index += 1) {
    const item = state.objects[index];
    if (!item.active || item.kind !== KIND_KNIFE || item.speed <= 0) continue;
    if (item.x + item.width < TURKEY.x - 60 || item.x > TURKEY.x) continue;
    if (item.x > bestX) {
      bestX = item.x;
      best = item;
    }
  }
  return best;
}

function nearestHaystack(state) {
  for (let index = 0; index < state.objects.length; index += 1) {
    const item = state.objects[index];
    if (!item.active || item.kind !== KIND_HAYSTACK) continue;
    if (item.x < TURKEY.x + TURKEY.width && item.x + item.width > TURKEY.x) return item;
  }
  return null;
}

/**
 * One autopilot decision for this step. Careful pilots jump in time and duck
 * under high knives; the careless one jumps late and never ducks. Decisions
 * are by time to contact, not distance, so a dash does not break them, and
 * duck is held across steps while a high knife passes.
 */
export function autopilot(state, careful) {
  const player = state.player;
  const input = { jump: false, duck: false, dash: false };
  if (player.hidden > 0) return input;
  const speedNow = state.speed * (state.dashing ? 1.65 : 1);
  // A knife thrown from behind: dodge it the moment it is close.
  const behind = nearestKnifeBehind(state);
  if (behind && player.grounded) {
    const gap = TURKEY.x - (behind.x + behind.width);
    const closing = Math.max(120, behind.speed - speedNow * 0.35);
    const ttc = gap / closing;
    if (behind.high) {
      if (ttc < 0.55) input.duck = true;
    } else if (ttc < 0.42) {
      input.jump = true;
    }
    return input;
  }
  if (!player.grounded) {
    // Second jump: a last resort, only while falling toward danger. Firing it
    // on the way up wastes it and drops the turkey onto the next obstacle.
    if (player.jumps < 2 && player.vy < 0) {
      const under = hazardUnder(state);
      if (under && player.y < under.height + 30) {
        input.jump = true;
        return input;
      }
      const hazard = nearestHazard(state);
      if (hazard) {
        const { item, gap } = hazard;
        const closing = item.kind === KIND_KNIFE
          ? Math.max(120, (item.speed < 0 ? -item.speed : item.speed) + speedNow * 0.35)
          : speedNow;
        const ttc = gap / closing;
        if (item.kind === KIND_KNIFE) {
          if (!item.high && ttc < 0.3 && player.y < 60) input.jump = true;
        } else if (ttc < 0.3 && player.y < 120) {
          input.jump = true;
        }
      }
    }
    return input;
  }
  const haystack = nearestHaystack(state);
  if (haystack && player.hideCooldown <= 0 && state.farmerGap < 170) {
    input.duck = true;
    return input;
  }
  const hazard = nearestHazard(state);
  if (!hazard) {
    if (careful && player.dashCooldown <= 0 && state.farmerGap > 120) input.dash = true;
    return input;
  }
  const { item, gap } = hazard;
  const closing = item.kind === KIND_KNIFE
    ? Math.max(120, (item.speed < 0 ? -item.speed : item.speed) + speedNow * 0.35)
    : speedNow;
  const ttc = gap / closing;
  // Wide obstacles need an earlier jump: the turkey must be up before they arrive.
  const jumpAt = item.kind === KIND_OVEN ? 0.4 : item.kind === KIND_BALE ? 0.45 : careful ? 0.55 : 0.3;
  if (item.kind === KIND_KNIFE) {
    if (item.high) {
      if (ttc < 0.55) input.duck = true;
    } else if (ttc < jumpAt) {
      input.jump = true;
    }
    return input;
  }
  if (ttc < jumpAt) input.jump = true;
  return input;
}

/** Move the world to a later stage so the kitchen scene starts there. */
function jumpTo(world, metres) {
  world.state.distance = metres / 0.06;
  world.state.metres = metres;
  world.state.stage = stageFor(metres);
  world.state.speed = 270 + metres * 0.16;
  for (const item of world.state.objects) item.active = false;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'yard' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { jump: false, duck: false, dash: false }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'kitchen') jumpTo(world, 940);
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'kitchen' ? KITCHEN_SECONDS : YARD_SECONDS;
  const careful = name !== 'end';
  for (let index = 0; index < limit / STEP; index += 1) {
    const events = world.step(STEP, autopilot(world.state, careful), false);
    if (events & EVENT_OVER) break;
    if (world.state.escaped) break;
  }
  const over = world.state.lives === 0 || world.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
