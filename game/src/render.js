// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Everything
// is flat canvas art in one autumn palette: the turkey, the farmer, the farm
// and the kitchen, drawn fresh every frame, no image files.

import { FIELD, FONT, LIVES, PALETTE, STAGES, TURKEY } from './config.js';
import { KIND_BALE, KIND_CORN, KIND_FENCE, KIND_GOLDEN, KIND_HAYSTACK, KIND_KNIFE, KIND_OVEN, KIND_PUMPKIN, KIND_STALK } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_ESCAPED = 'escaped';

const PANEL = { width: 660, top: 150, line: 34, bottom: 76 };
const HEART = 22;
const HEART_GAP = 8;

function lerpColor(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();
  const labels = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function label(prefix, next) {
    const key = prefix;
    if (labels.get(key) !== next) labels.set(key, prefix + next);
    return labels.get(key);
  }

  function ellipse(x, y, rx, ry) {
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  function drawCloud(x, y, scale) {
    context.fillStyle = PALETTE.cloud;
    context.globalAlpha = 0.85;
    ellipse(x, y, 46 * scale, 18 * scale);
    ellipse(x + 30 * scale, y - 8 * scale, 34 * scale, 16 * scale);
    ellipse(x - 32 * scale, y - 4 * scale, 28 * scale, 13 * scale);
    context.globalAlpha = 1;
  }

  function drawHills(offset, color, baseY, amp) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, FIELD.height);
    for (let x = 0; x <= FIELD.width; x += 32) {
      const y = baseY + Math.sin((x + offset) * 0.006) * amp + Math.sin((x + offset) * 0.013 + 2) * amp * 0.5;
      context.lineTo(x, y);
    }
    context.lineTo(FIELD.width, FIELD.height);
    context.closePath();
    context.fill();
  }

  function drawBarn(x, y, scale) {
    context.fillStyle = '#8a4a2e';
    context.fillRect(x, y, 150 * scale, 110 * scale);
    context.beginPath();
    context.moveTo(x - 12 * scale, y);
    context.lineTo(x + 75 * scale, y - 58 * scale);
    context.lineTo(x + 162 * scale, y);
    context.closePath();
    context.fill();
    context.fillStyle = '#5f3220';
    context.fillRect(x + 55 * scale, y + 45 * scale, 40 * scale, 65 * scale);
    context.strokeStyle = '#e8e0d0';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(x + 55 * scale, y + 45 * scale);
    context.lineTo(x + 95 * scale, y + 110 * scale);
    context.moveTo(x + 95 * scale, y + 45 * scale);
    context.lineTo(x + 55 * scale, y + 110 * scale);
    context.stroke();
  }

  function drawFenceRun(offset) {
    context.fillStyle = PALETTE.fence;
    const spacing = 90;
    const start = -(offset % spacing);
    for (let x = start; x < FIELD.width; x += spacing) {
      context.fillRect(x, FIELD.groundY - 46, 8, 46);
    }
    context.fillRect(0, FIELD.groundY - 40, FIELD.width, 6);
    context.fillRect(0, FIELD.groundY - 22, FIELD.width, 6);
  }

  /** The turkey, facing right: fan tail, body, flapping wing, head and running legs. */
  function drawTurkey(player, time) {
    const cx = TURKEY.x + TURKEY.width / 2;
    const feet = FIELD.groundY - player.y;
    const ducking = player.ducking;
    const bodyY = feet - (ducking ? 20 : 30);
    const run = Math.sin(player.runCycle * 2);
    const flap = player.grounded ? Math.sin(player.runCycle * 2) * 0.35 : -0.5;
    // Tail fan, swaying with the run.
    for (let i = 0; i < 4; i += 1) {
      context.fillStyle = PALETTE.tail[i];
      context.beginPath();
      context.arc(cx - 26, bodyY + 6, 30 - i * 5, Math.PI * (0.9 + i * 0.06 + run * 0.02), Math.PI * (1.85 - i * 0.04));
      context.fill();
    }
    // Legs.
    context.strokeStyle = PALETTE.beak;
    context.lineWidth = 5;
    context.lineCap = 'round';
    const legSwing = player.grounded ? run * 12 : 6;
    context.beginPath();
    context.moveTo(cx - 6, bodyY + 16);
    context.lineTo(cx - 6 + legSwing, feet);
    context.moveTo(cx + 8, bodyY + 16);
    context.lineTo(cx + 8 - legSwing, feet);
    context.stroke();
    // Body.
    context.fillStyle = PALETTE.turkeyBody;
    ellipse(cx, bodyY, ducking ? 36 : 30, ducking ? 16 : 22);
    context.fillStyle = PALETTE.turkeyDark;
    ellipse(cx - 4, bodyY + 8, 22, 10);
    // Wing, flapping.
    context.save();
    context.translate(cx - 2, bodyY - 2);
    context.rotate(flap);
    context.fillStyle = PALETTE.turkeyDark;
    ellipse(-4, 2, 18, 9);
    context.restore();
    // Head, beak, wattle, eye.
    const headX = cx + 24;
    const headY = ducking ? bodyY - 6 : bodyY - 30;
    context.fillStyle = PALETTE.head;
    context.beginPath();
    context.arc(headX, headY, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.beak;
    context.beginPath();
    context.moveTo(headX + 8, headY - 2);
    context.lineTo(headX + 22, headY + 2);
    context.lineTo(headX + 8, headY + 6);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.wattle;
    ellipse(headX + 6, headY + 10, 4, 7);
    context.fillStyle = '#1c1410';
    context.beginPath();
    context.arc(headX + 4, headY - 3, 2.2, 0, Math.PI * 2);
    context.fill();
  }

  /** The farmer, chasing from behind with a pitchfork; "!" when he is close. */
  function drawFarmer(gap, state, time) {
    const x = TURKEY.x - gap - 56;
    if (x < -90) return;
    const feet = FIELD.groundY;
    const run = Math.sin(state.elapsed * 14);
    const hidden = state.player.hidden > 0;
    // Legs.
    context.strokeStyle = PALETTE.farmerPants;
    context.lineWidth = 8;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(x + 24, feet - 52);
    context.lineTo(x + 24 + run * 14, feet);
    context.moveTo(x + 38, feet - 52);
    context.lineTo(x + 38 - run * 14, feet);
    context.stroke();
    // Body: overalls and shirt.
    context.fillStyle = PALETTE.farmerShirt;
    context.fillRect(x + 12, feet - 96, 44, 46);
    context.fillStyle = PALETTE.farmerPants;
    context.fillRect(x + 12, feet - 58, 44, 14);
    // Head and straw hat.
    context.fillStyle = PALETTE.farmerSkin;
    context.beginPath();
    context.arc(x + 34, feet - 108, 13, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.farmerHat;
    context.fillRect(x + 14, feet - 122, 40, 7);
    context.fillRect(x + 24, feet - 134, 20, 14);
    // Angry eyes and moustache.
    context.fillStyle = '#1c1410';
    context.fillRect(x + 30, feet - 114, 5, 2);
    context.fillRect(x + 40, feet - 114, 5, 2);
    context.fillStyle = '#5a4030';
    context.fillRect(x + 30, feet - 102, 16, 4);
    // Pitchfork, held high while he runs.
    context.strokeStyle = '#8a6a44';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(x + 52, feet - 96);
    context.lineTo(x + 66, feet - 140);
    context.stroke();
    context.strokeStyle = '#d7dce3';
    context.lineWidth = 3;
    for (let t = -1; t <= 1; t += 1) {
      context.beginPath();
      context.moveTo(x + 66 + t * 6, feet - 140);
      context.lineTo(x + 66 + t * 8, feet - 156);
      context.stroke();
    }
    if (hidden) {
      text('?', x + 34, feet - 168, 34, PALETTE.text, 'center', true);
    } else if (state.throwWindup > 0 || gap < 110) {
      text('!', x + 34, feet - 168, 40, PALETTE.danger, 'center', true);
    }
  }

  function drawFence(item) {
    const top = FIELD.groundY - item.height;
    context.fillStyle = PALETTE.fence;
    context.fillRect(item.x, top, 8, item.height);
    context.fillRect(item.x + item.width - 8, top, 8, item.height);
    context.fillRect(item.x, top + 10, item.width, 8);
    context.fillRect(item.x, top + 38, item.width, 8);
  }

  function drawBale(item) {
    const top = FIELD.groundY - item.height;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.arc(item.x + item.width / 2, FIELD.groundY, item.width / 2, Math.PI, 0);
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    for (let i = -2; i <= 2; i += 1) {
      context.beginPath();
      context.moveTo(item.x + item.width / 2 + i * 16, top + 8);
      context.lineTo(item.x + item.width / 2 + i * 20, FIELD.groundY - 4);
      context.stroke();
    }
  }

  function drawOven(item, time) {
    const top = FIELD.groundY - item.height;
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(item.x, top, item.width, item.height);
    context.fillStyle = PALETTE.ovenDoor;
    context.fillRect(item.x + 16, top + 34, item.width - 32, item.height - 50);
    // Fire in the door window, flickering.
    const flick = Math.sin(time * 13 + item.x) * 0.5 + 0.5;
    context.fillStyle = PALETTE.fire[1 + Math.floor(flick * 2) % 2];
    context.beginPath();
    context.moveTo(item.x + 26, top + item.height - 22);
    context.lineTo(item.x + 34, top + 62 - flick * 10);
    context.lineTo(item.x + 46, top + item.height - 22);
    context.closePath();
    context.fill();
    context.beginPath();
    context.moveTo(item.x + 62, top + item.height - 22);
    context.lineTo(item.x + 72, top + 56 + flick * 12);
    context.lineTo(item.x + 84, top + item.height - 22);
    context.closePath();
    context.fill();
    // Chimney with a heat shimmer.
    context.fillStyle = PALETTE.ovenBody;
    context.fillRect(item.x + item.width - 30, top - 26, 20, 26);
    context.fillStyle = PALETTE.fire[0];
    context.globalAlpha = 0.5 + flick * 0.4;
    ellipse(item.x + item.width - 20, top - 32, 10, 6);
    context.globalAlpha = 1;
  }

  function drawKnife(item, time) {
    const cx = item.x + item.width / 2;
    const cy = FIELD.groundY - item.y - item.height / 2;
    context.save();
    context.translate(cx, cy);
    context.rotate(time * 9 + item.x * 0.01);
    context.fillStyle = PALETTE.knife;
    context.beginPath();
    context.moveTo(-20, -5);
    context.lineTo(12, -5);
    context.lineTo(22, 0);
    context.lineTo(12, 5);
    context.lineTo(-20, 5);
    context.closePath();
    context.fill();
    context.fillStyle = PALETTE.knifeHandle;
    context.fillRect(-26, -5, 8, 10);
    context.restore();
    // Motion glint.
    context.fillStyle = '#ffffff';
    context.globalAlpha = 0.7;
    context.fillRect(item.x - 8, cy - 1, 10, 2);
    context.globalAlpha = 1;
  }

  function drawHaystack(item, hidden) {
    const top = FIELD.groundY - item.height;
    context.fillStyle = PALETTE.hay;
    context.beginPath();
    context.moveTo(item.x, FIELD.groundY);
    context.quadraticCurveTo(item.x + item.width / 2, top - 26, item.x + item.width, FIELD.groundY);
    context.closePath();
    context.fill();
    context.strokeStyle = PALETTE.hayDark;
    context.lineWidth = 3;
    for (let i = 0; i < 5; i += 1) {
      context.beginPath();
      context.moveTo(item.x + 14 + i * 18, top + 18);
      context.lineTo(item.x + 10 + i * 20, FIELD.groundY - 6);
      context.stroke();
    }
    if (hidden) {
      // Tail feathers poking out of the top while the turkey hides.
      context.fillStyle = PALETTE.tail[1];
      context.beginPath();
      context.arc(item.x + item.width / 2 - 8, top - 2, 12, Math.PI, 0);
      context.fill();
      context.fillStyle = PALETTE.tail[2];
      context.beginPath();
      context.arc(item.x + item.width / 2 + 10, top - 2, 10, Math.PI, 0);
      context.fill();
    } else {
      text('HIDE ↓', item.x + item.width / 2, top - 12, 18, PALETTE.text, 'center', true);
    }
  }

  function drawCorn(item, golden, time) {
    const cx = item.x + item.width / 2;
    const cy = FIELD.groundY - item.y - item.height / 2 + Math.sin(time * 3 + item.x) * 3;
    context.fillStyle = golden ? '#ffe066' : PALETTE.corn;
    ellipse(cx, cy, 10, 14);
    context.strokeStyle = golden ? '#ffb703' : '#d9a521';
    context.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      context.beginPath();
      context.moveTo(cx + i * 5, cy - 10);
      context.lineTo(cx + i * 5, cy + 10);
      context.stroke();
    }
    context.fillStyle = PALETTE.cornHusk;
    context.beginPath();
    context.moveTo(cx - 8, cy + 8);
    context.lineTo(cx - 16, cy + 18);
    context.lineTo(cx - 4, cy + 12);
    context.closePath();
    context.fill();
    if (golden) {
      context.fillStyle = '#fff8d0';
      context.globalAlpha = 0.6 + Math.sin(time * 5) * 0.4;
      ellipse(cx, cy - 2, 4, 4);
      context.globalAlpha = 1;
    }
  }

  function drawField(state, time) {
    const stage = STAGES[state.stage];
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, stage.sky[0]);
    gradient.addColorStop(0.62, stage.sky[1]);
    gradient.addColorStop(0.63, stage.far);
    gradient.addColorStop(1, stage.ground);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun.
    context.fillStyle = '#fff3c4';
    context.globalAlpha = 0.9;
    ellipse(1120, 110, 44, 44);
    context.globalAlpha = 0.25;
    ellipse(1120, 110, 70, 70);
    context.globalAlpha = 1;
    // Clouds, drifting.
    const cloudBase = (state.distance * 0.12) % 1600;
    drawCloud(200 - cloudBase, 90, 1);
    drawCloud(700 - cloudBase, 140, 0.8);
    drawCloud(1250 - cloudBase, 70, 1.1);
    drawCloud(300 - cloudBase + 1600, 120, 0.9);
    // Hills and a barn, slower than the road.
    const hillOff = state.distance * 0.25;
    drawHills(hillOff, lerpColor(stage.far, '#000000', 0.15), 560, 26);
    const barnX = 900 - ((state.distance * 0.45) % 1500);
    drawBarn(barnX, 470, 1);
    drawBarn(barnX + 1500, 470, 1);
    // Fence line, nearer.
    drawFenceRun(state.distance * 0.8);
    // Ground.
    context.fillStyle = stage.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = lerpColor(stage.ground, '#000000', 0.25);
    context.fillRect(0, FIELD.groundY, FIELD.width, 6);
    // Grass tufts scrolling with the road.
    context.strokeStyle = lerpColor(stage.ground, '#ffffff', 0.25);
    context.lineWidth = 2;
    const tuftOff = state.distance % 70;
    for (let x = -tuftOff; x < FIELD.width; x += 70) {
      context.beginPath();
      context.moveTo(x, FIELD.groundY + 26);
      context.lineTo(x - 4, FIELD.groundY + 12);
      context.moveTo(x + 6, FIELD.groundY + 26);
      context.lineTo(x + 10, FIELD.groundY + 12);
      context.stroke();
    }
    // The world objects, back to front by kind.
    for (let index = 0; index < state.objects.length; index += 1) {
      const item = state.objects[index];
      if (!item.active) continue;
      if (item.kind === KIND_PUMPKIN) {
        context.fillStyle = PALETTE.pumpkin;
        ellipse(item.x + 17, FIELD.groundY - 12, 17, 13);
        context.fillStyle = '#7fb069';
        context.fillRect(item.x + 14, FIELD.groundY - 30, 5, 8);
      } else if (item.kind === KIND_STALK) {
        context.strokeStyle = PALETTE.cornHusk;
        context.lineWidth = 4;
        context.beginPath();
        context.moveTo(item.x + 13, FIELD.groundY);
        context.lineTo(item.x + 13, FIELD.groundY - 64);
        context.stroke();
        context.fillStyle = PALETTE.corn;
        ellipse(item.x + 13, FIELD.groundY - 56, 7, 12);
      }
    }
    for (let index = 0; index < state.objects.length; index += 1) {
      const item = state.objects[index];
      if (!item.active) continue;
      if (item.kind === KIND_FENCE) drawFence(item);
      else if (item.kind === KIND_BALE) drawBale(item);
      else if (item.kind === KIND_OVEN) drawOven(item, time);
      else if (item.kind === KIND_KNIFE) drawKnife(item, time);
      else if (item.kind === KIND_HAYSTACK) drawHaystack(item, state.player.hidden > 0);
      else if (item.kind === KIND_CORN) drawCorn(item, false, time);
      else if (item.kind === KIND_GOLDEN) drawCorn(item, true, time);
    }
    // Particles.
    for (let index = 0; index < state.particles.length; index += 1) {
      const p = state.particles[index];
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.maxLife);
      context.fillStyle = p.color;
      if (p.kind === 'feather') {
        ellipse(p.x, p.y, p.size, p.size * 0.55);
      } else {
        context.fillRect(p.x, p.y, p.size, p.size);
      }
    }
    context.globalAlpha = 1;
    // The farmer, then the turkey (unless it is hiding).
    drawFarmer(state.farmerGap, state, time);
    const player = state.player;
    if (player.hidden <= 0 && (player.invulnerable <= 0 || Math.floor(player.invulnerable * 10) % 2 === 1)) {
      drawTurkey(player, time);
    }
  }

  function drawHud(state, ui) {
    context.textBaseline = 'top';
    text(label('Score ', Math.floor(state.score)), 24, 18, 28, PALETTE.text, 'left', true);
    text(label('', `${Math.floor(state.metres)}m`), FIELD.width / 2 - 40, 18, 28, PALETTE.text, 'left', true);
    const stage = STAGES[state.stage];
    text(stage.name, FIELD.width / 2 + 90, 22, 20, PALETTE.muted, 'left');
    // Hearts.
    for (let life = 0; life < LIVES; life += 1) {
      const x = FIELD.width - 24 - (LIVES - life) * (HEART + HEART_GAP);
      context.fillStyle = life < state.lives ? PALETTE.heart : PALETTE.heartEmpty;
      context.beginPath();
      context.moveTo(x, 34);
      context.bezierCurveTo(x - 10, 22, x - 20, 32, x, 46);
      context.bezierCurveTo(x + 20, 32, x + 10, 22, x, 34);
      context.fill();
    }
    // Combo badge.
    if (state.combo >= 3) {
      const mult = (1 + Math.min(state.combo, 20) * 0.1).toFixed(1);
      text(`COMBO x${mult} (${state.combo})`, FIELD.width - 24, 56, 22, PALETTE.corn, 'right', true);
    }
    // Danger meter: how close the farmer is.
    const danger = 1 - state.farmerGap / 260;
    const barW = 220;
    const barX = (FIELD.width - barW) / 2;
    context.fillStyle = '#00000088';
    context.fillRect(barX, FIELD.height - 34, barW, 14);
    context.fillStyle = danger > 0.66 ? PALETTE.danger : danger > 0.4 ? '#ffb703' : '#7fb069';
    context.fillRect(barX, FIELD.height - 34, barW * Math.max(0, Math.min(1, danger)), 14);
    context.fillStyle = PALETTE.text;
    text('FARMER', barX - 8, FIELD.height - 36, 16, PALETTE.text, 'right');
    // Dash / hide readiness.
    const ready = [];
    if (ui.dashReady) ready.push('DASH ready (Shift)');
    if (ui.hideReady) ready.push('HIDE ready (↓ at a haystack)');
    if (ready.length > 0) {
      text(ready.join('   '), 24, FIELD.height - 36, 16, PALETTE.muted, 'left');
    }
    // Stage banner.
    if (ui.banner) {
      context.globalAlpha = Math.max(0, 1 - ui.bannerAge / 2.4);
      text(ui.banner, FIELD.width / 2, 120, 44, PALETTE.text, 'center', true);
      context.globalAlpha = 1;
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 82, 46, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.corn, 'center', true);
  }

  /** Paint one frame: the field, then the HUD or a panel for the screen. */
  function draw(state, screen, best, ui, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      drawPanel('GOBBLE RUN', [
        'Thanksgiving is coming. You are the dinner.',
        'Run from the farmyard to the forest. Dodge fences,',
        'hay bales, ovens and carving knives. Grab the corn.',
        'Hide in a haystack when the farmer gets close.',
        'Jump: Space / ↑ / click (twice = double jump)',
        'Duck: ↓    Dash: Shift',
        `Best score ${best}`,
      ], 'Press Space or click to run');
      return;
    }
    drawHud(state, ui);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The farmer waits. The turkey catches its breath.'], 'Press P to keep running');
    } else if (screen === SCREEN_OVER) {
      drawPanel('Caught for dinner', [
        `Score ${Math.floor(state.score)}   Distance ${Math.floor(state.metres)}m`,
        `Best ${best}   Best combo ${state.bestCombo}`,
        'The farmer is already sharpening the carving knife.',
      ], 'Press Space or click to run again');
    } else if (screen === SCREEN_ESCAPED) {
      drawPanel('ESCAPED!', [
        `Score ${Math.floor(state.score)}   Distance ${Math.floor(state.metres)}m`,
        `Best ${best}   Best combo ${state.bestCombo}`,
        'The turkey vanishes into the forest, free at last.',
      ], 'Press Space or click to run again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
