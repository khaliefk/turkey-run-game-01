// The game's rules and state, with no drawing and no browser in it: the
// turkey's run, the farmer closing in behind, the obstacles, the corn, the
// stages from farmyard to kitchen, and the escape. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Pools are allocated
// once, at boot, and reused.

import {
  CORN, ESCAPE_METRES, FIELD, LIVES, METRES_PER_PX, OBSTACLE, POOL_SIZE,
  RUN, SPAWN, STAGES, STEP, TURKEY,
} from './config.js';

export const KIND_FENCE = 'fence';
export const KIND_BALE = 'bale';
export const KIND_OVEN = 'oven';
export const KIND_KNIFE = 'knife';
export const KIND_CORN = 'corn';
export const KIND_GOLDEN = 'golden';
export const KIND_HAYSTACK = 'haystack';
export const KIND_PUMPKIN = 'pumpkin';
export const KIND_STALK = 'stalk';

export const EVENT_HIT = 1;
export const EVENT_CORN = 2;
export const EVENT_OVER = 4;
export const EVENT_ESCAPED = 8;
export const EVENT_STAGE = 16;
export const EVENT_HIDE = 32;
export const EVENT_DASH = 64;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function stageFor(metres) {
  let stage = 0;
  for (let index = 0; index < STAGES.length; index += 1) {
    if (metres >= STAGES[index].from) stage = index;
  }
  return stage;
}

export function createWorld(random) {
  const player = {
    y: 0, vy: 0, grounded: true, ducking: false, jumps: 0,
    dashTime: 0, dashCooldown: 0, invulnerable: 0,
    hidden: 0, hideCooldown: 0, runCycle: 0,
  };
  const objects = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    objects.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, speed: 0, high: false, passed: false });
  }
  const particles = [];
  for (let index = 0; index < 64; index += 1) {
    particles.push({ active: false, kind: 'dust', x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 3, color: '#fff' });
  }
  const state = {
    player, objects, particles,
    score: 0, distance: 0, metres: 0, lives: LIVES, combo: 0, bestCombo: 0,
    speed: RUN.startSpeed, farmerGap: RUN.farmerStartGap, stage: 0,
    elapsed: 0, over: false, escaped: false, dashing: false,
    /** The farmer raises his arm for this long before hurling a knife. */
    throwWindup: 0,
  };
  let nextSpawnPx = SPAWN.firstGap;
  let travelledPx = 0;
  let knifeTimer = 6;
  let dustTimer = 0;

  function freeObject() {
    for (let index = 0; index < objects.length; index += 1) {
      if (!objects[index].active) return objects[index];
    }
    return null;
  }

  function freeParticle() {
    for (let index = 0; index < particles.length; index += 1) {
      if (!particles[index].active) return particles[index];
    }
    return null;
  }

  function burst(x, y, kind, count, color, spread, up) {
    for (let n = 0; n < count; n += 1) {
      const p = freeParticle();
      if (!p) return;
      p.active = true;
      p.kind = kind;
      p.x = x + (random() - 0.5) * 20;
      p.y = y + (random() - 0.5) * 12;
      p.vx = (random() - 0.5) * spread - state.speed * 0.25;
      p.vy = -random() * up;
      p.life = p.maxLife = 0.5 + random() * 0.5;
      p.size = 3 + random() * 5;
      p.color = color;
    }
  }

  function spawnAt(kind, x, y, width, height, speed) {
    const item = freeObject();
    if (!item) return null;
    item.active = true;
    item.kind = kind;
    item.x = x;
    item.y = y;
    item.width = width;
    item.height = height;
    item.speed = speed || 0;
    item.high = false;
    item.passed = false;
    return item;
  }

  function groundBox(item) {
    // The hitbox is a few pixels shorter than the drawing: clipping a fence
    // by a feather should not cost a heart.
    const shrink = item.kind === KIND_OVEN ? 10 : item.kind === KIND_BALE ? 6 : 8;
    return { x: item.x, y: FIELD.groundY - item.height + shrink, width: item.width, height: item.height - shrink };
  }

  function spawnPattern() {
    const x = FIELD.width + 80;
    const roll = random();
    const metres = state.metres;
    const canOven = metres >= SPAWN.ovenFromMetre;
    const canKnife = metres >= SPAWN.knifeFromMetre;
    if (roll < SPAWN.haystackChance) {
      spawnAt(KIND_HAYSTACK, x, 0, 110, 84, 0);
      if (random() < 0.7) spawnAt(KIND_CORN, x + 150, 0, CORN.size, CORN.size, 0);
      return;
    }
    if (roll < 0.34) {
      // Fence with a corn arc over it: jump, grab, land.
      spawnAt(KIND_FENCE, x, 0, OBSTACLE.fence.width, OBSTACLE.fence.height, 0);
      spawnAt(KIND_CORN, x - 30, 130, CORN.size, CORN.size, 0);
      spawnAt(KIND_CORN, x + 10, 165, CORN.size, CORN.size, 0);
      spawnAt(KIND_CORN, x + 50, 130, CORN.size, CORN.size, 0);
      return;
    }
    if (roll < 0.52) {
      // Hay bale to jump, corn trailing low behind it.
      spawnAt(KIND_BALE, x, 0, OBSTACLE.bale.width, OBSTACLE.bale.height, 0);
      spawnAt(KIND_CORN, x + 130, 0, CORN.size, CORN.size, 0);
      spawnAt(KIND_CORN, x + 190, 0, CORN.size, CORN.size, 0);
      return;
    }
    if (canOven && roll < 0.68) {
      // The oven: tall, hot, jump it clean or lose a heart.
      spawnAt(KIND_OVEN, x, 0, OBSTACLE.oven.width, OBSTACLE.oven.height, 0);
      if (random() < 0.6) spawnAt(KIND_CORN, x + 60, 170, CORN.size, CORN.size, 0);
      return;
    }
    if (canKnife && roll < 0.82) {
      // A thrown knife from ahead, flying at the turkey: high means duck, low means jump.
      // Speed is negative: it flies left, into the run, on top of the scrolling world.
      // It spawns further right than other patterns, so it never lands on top
      // of the obstacle before it: the player finishes one dodge before the next.
      const high = random() < 0.5;
      const knife = spawnAt(KIND_KNIFE, x + 420, high ? OBSTACLE.knifeHighY : OBSTACLE.knifeLowY, OBSTACLE.knifeWidth, OBSTACLE.knifeHeight, -380);
      if (knife) knife.high = high;
      return;
    }
    // A line of corn, one of them golden.
    const golden = random() < CORN.goldenChance;
    for (let index = 0; index < 3; index += 1) {
      spawnAt(golden && index === 1 ? KIND_GOLDEN : KIND_CORN, x + index * 70, index === 1 ? 120 : 0, CORN.size, CORN.size, 0);
    }
  }

  function spawnDecor() {
    if (random() < 0.5) {
      spawnAt(KIND_PUMPKIN, FIELD.width + 60 + random() * 200, 0, 34, 28, 0);
    } else {
      spawnAt(KIND_STALK, FIELD.width + 60 + random() * 200, 0, 26, 64, 0);
    }
  }

  function reset() {
    player.y = 0;
    player.vy = 0;
    player.grounded = true;
    player.ducking = false;
    player.jumps = 0;
    player.dashTime = 0;
    player.dashCooldown = 0;
    player.invulnerable = 0;
    player.hidden = 0;
    player.hideCooldown = 0;
    player.runCycle = 0;
    for (const item of objects) item.active = false;
    for (const p of particles) p.active = false;
    state.score = 0;
    state.distance = 0;
    state.metres = 0;
    state.lives = LIVES;
    state.combo = 0;
    state.bestCombo = 0;
    state.speed = RUN.startSpeed;
    state.farmerGap = RUN.farmerStartGap;
    state.stage = 0;
    state.elapsed = 0;
    state.over = false;
    state.escaped = false;
    state.dashing = false;
    state.throwWindup = 0;
    nextSpawnPx = SPAWN.firstGap;
    travelledPx = 0;
    knifeTimer = 6;
    dustTimer = 0;
  }

  function playerBox() {
    const height = player.ducking ? TURKEY.duckHeight : TURKEY.height;
    return { x: TURKEY.x, y: FIELD.groundY - player.y - height, width: TURKEY.width, height };
  }

  function stumble(events) {
    state.lives -= 1;
    state.combo = 0;
    player.invulnerable = TURKEY.invulnerable;
    state.farmerGap = Math.max(0, state.farmerGap - RUN.stumbleGapLoss);
    burst(TURKEY.x + 32, FIELD.groundY - player.y - 30, 'feather', 10, '#d2691e', 260, 220);
    if (state.lives <= 0) {
      state.over = true;
      return events | EVENT_HIT | EVENT_OVER;
    }
    return events | EVENT_HIT;
  }

  /**
   * One fixed step. `input` is { jump, duck, dash } for this step.
   * With `attract` set (the title screen's backdrop) the turkey runs and
   * things spawn, but nothing can hurt it and nothing scores.
   */
  function step(dt, input, attract) {
    let events = 0;
    if (state.over || state.escaped) return events;
    state.elapsed += dt;
    const targetSpeed = Math.min(RUN.maxSpeed, RUN.startSpeed + state.metres * RUN.speedPerMetre);
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.8);

    // Dashing: a burst of speed with a cooldown.
    if (player.dashCooldown > 0) player.dashCooldown -= dt;
    if (input.dash && player.dashCooldown <= 0 && player.dashTime <= 0 && player.hidden <= 0) {
      player.dashTime = TURKEY.dashTime;
      player.dashCooldown = TURKEY.dashCooldown;
      state.farmerGap = Math.min(RUN.farmerMaxGap, state.farmerGap + RUN.dashGapGain);
      events |= EVENT_DASH;
    }
    const speedNow = state.speed * (player.dashTime > 0 ? TURKEY.dashSpeed : 1);
    state.dashing = player.dashTime > 0;
    if (player.dashTime > 0) player.dashTime -= dt;

    // The farmer creeps closer the whole run; corn and hiding push him back.
    if (!attract) state.farmerGap = Math.max(0, state.farmerGap - RUN.farmerCreep * dt);
    if (state.farmerGap <= 0 && !attract) {
      state.over = true;
      return events | EVENT_OVER;
    }

    // Vertical physics: one jump from the ground, one more in mid-air.
    if (input.jump && player.hidden <= 0 && player.jumps < 2) {
      if (player.jumps === 0 && !player.grounded) player.jumps = 1;
      player.vy = player.jumps === 0 ? TURKEY.jumpSpeed : TURKEY.doubleJumpSpeed;
      player.jumps += 1;
      player.grounded = false;
      player.ducking = false;
      if (player.jumps === 2) burst(TURKEY.x + 32, FIELD.groundY - player.y - 20, 'feather', 5, '#e8e0d0', 140, 120);
    }
    player.ducking = input.duck && player.grounded && player.hidden <= 0;
    if (!player.grounded) {
      player.vy -= TURKEY.gravity * dt;
      player.y += player.vy * dt;
      if (player.y <= 0) {
        player.y = 0;
        player.vy = 0;
        player.grounded = true;
        player.jumps = 0;
      }
    }
    if (player.invulnerable > 0) player.invulnerable -= dt;
    if (player.hideCooldown > 0) player.hideCooldown -= dt;
    if (player.hidden > 0) {
      player.hidden -= dt;
      if (player.hidden <= 0) player.invulnerable = Math.max(player.invulnerable, 0.6);
    }
    player.runCycle += dt * (4 + speedNow / 90);

    // Distance and score tick with the road.
    const moved = speedNow * dt;
    state.distance += moved;
    travelledPx += moved;
    state.metres = state.distance * METRES_PER_PX;
    if (!attract) state.score += moved * METRES_PER_PX * 2;
    const stage = stageFor(state.metres);
    if (stage !== state.stage) {
      state.stage = stage;
      if (!attract) events |= EVENT_STAGE;
    }
    if (state.metres >= ESCAPE_METRES && !attract) {
      state.escaped = true;
      return events | EVENT_ESCAPED;
    }

    // Spawning, by distance travelled.
    if (travelledPx >= nextSpawnPx) {
      travelledPx = 0;
      const gap = Math.max(SPAWN.minGap, SPAWN.baseGap - state.metres * SPAWN.tightenPerMetre);
      nextSpawnPx = gap * (0.85 + random() * 0.3);
      spawnPattern();
      if (random() < 0.6) spawnDecor();
    }

    // The farmer hurls a knife from behind, more often deeper in. He raises
    // his arm first, so the throw is telegraphed and dodgeable.
    if (!attract && state.metres >= SPAWN.knifeFromMetre) {
      if (state.throwWindup > 0) {
        state.throwWindup -= dt;
        if (state.throwWindup <= 0) {
          const high = random() < 0.5;
          const knife = spawnAt(KIND_KNIFE, TURKEY.x - state.farmerGap, high ? OBSTACLE.knifeHighY : OBSTACLE.knifeLowY, OBSTACLE.knifeWidth, OBSTACLE.knifeHeight, OBSTACLE.knifeSpeed);
          if (knife) knife.high = high;
          knifeTimer = Math.max(2.2, 5.5 - state.metres * 0.002);
        }
      } else {
        knifeTimer -= dt;
        if (knifeTimer <= 0) state.throwWindup = 0.45;
      }
    }

    // Dust puffs while the turkey runs on the ground.
    dustTimer -= dt;
    if (dustTimer <= 0 && player.grounded && player.hidden <= 0) {
      dustTimer = 0.12;
      burst(TURKEY.x + 6, FIELD.groundY - 4, 'dust', 1, '#c9b18a', 60, 40);
    }

    // Move everything, then collide.
    const box = playerBox();
    for (let index = 0; index < objects.length; index += 1) {
      const item = objects[index];
      if (!item.active) continue;
      if (item.kind === KIND_KNIFE) {
        item.x += item.speed * dt - speedNow * dt * 0.35;
      } else {
        item.x -= speedNow * dt;
      }
      if (item.x + item.width < -120 || item.x > FIELD.width + 400) {
        item.active = false;
        continue;
      }
      if (attract || player.hidden > 0 || state.over) continue;
      if (item.kind === KIND_CORN || item.kind === KIND_GOLDEN) {
        const cob = { x: item.x, y: FIELD.groundY - item.y - item.height, width: item.width, height: item.height };
        if (overlaps(box, cob)) {
          item.active = false;
          state.combo += 1;
          state.bestCombo = Math.max(state.bestCombo, state.combo);
          const mult = 1 + Math.min(state.combo, 20) * 0.1;
          const points = (item.kind === KIND_GOLDEN ? CORN.goldenPoints : CORN.points) * mult;
          state.score += points;
          state.farmerGap = Math.min(RUN.farmerMaxGap, state.farmerGap + RUN.cornGapGain);
          burst(item.x + 13, cob.y + 13, 'spark', 6, item.kind === KIND_GOLDEN ? '#ffe066' : '#f2c94c', 120, 160);
          events |= EVENT_CORN;
        }
        continue;
      }
      if (item.kind === KIND_HAYSTACK) {
        const stack = groundBox(item);
        if (input.duck && player.hideCooldown <= 0 && overlaps(box, stack) && player.grounded) {
          player.hidden = TURKEY.hideTime;
          player.hideCooldown = TURKEY.hideCooldown;
          state.farmerGap = Math.min(RUN.farmerMaxGap, state.farmerGap + RUN.hideGapGain);
          events |= EVENT_HIDE;
        }
        continue;
      }
      if (item.kind === KIND_PUMPKIN || item.kind === KIND_STALK) continue;
      if (player.invulnerable > 0) continue;
      const hit = item.kind === KIND_KNIFE
        ? { x: item.x, y: FIELD.groundY - item.y - item.height, width: item.width, height: item.height }
        : groundBox(item);
      if (overlaps(box, hit)) {
        item.active = false;
        events = stumble(events);
        if (state.over) break;
      }
    }

    // Particles drift and fade.
    for (let index = 0; index < particles.length; index += 1) {
      const p = particles[index];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt - speedNow * dt * 0.4;
      p.y += p.vy * dt;
      p.vy += 300 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step, burst };
}
