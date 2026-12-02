// Every pixel of Sunpatch Garden: the sky and calendar, the twelve beds with crops
// at five stages of growth, the seed shop, the tools and every screen. The beds are
// the hero — the interface stays tidy around them. All art is drawn code, no images.

import {
  CROPS, DAYS_PER_SEASON, FIELD, FONT, PALETTE, PLOTS, SEASONS, TOTAL_DAYS,
} from './config.js';
import { cropById, dayInSeason, seasonOf, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FESTIVAL = 'festival';
export const SCREEN_OVER = 'over';
export const SCREEN_HELP = 'help';

const TOPBAR_H = 64;
const CAL_Y = 64;
const CAL_H = 44;
const SHOP_Y = 556;
const NEWS_Y = 530;

const SEASON_SKY = { Spring: PALETTE.skySpring, Summer: PALETTE.skySummer, Autumn: PALETTE.skyAutumn, Winter: PALETTE.skyWinter };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
}

function ellipse(ctx, x, y, rx, ry, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
}

export function plotRect(index) {
  const col = index % PLOTS.cols;
  const row = Math.floor(index / PLOTS.cols);
  return {
    x: PLOTS.x + col * (PLOTS.w + PLOTS.gapX),
    y: PLOTS.y + row * (PLOTS.h + PLOTS.gapY),
    w: PLOTS.w,
    h: PLOTS.h,
  };
}

/** Every clickable rectangle, so input and drawing never disagree. */
export function layout() {
  const packets = CROPS.map((_, i) => ({ x: 40 + i * 178, y: 576, w: 168, h: 80 }));
  return {
    packets,
    canButton: { x: 40, y: 664, w: 170, h: 48 },
    handButton: { x: 220, y: 664, w: 170, h: 48 },
    seedButton: { x: 400, y: 664, w: 170, h: 48 },
    endDayButton: { x: 1010, y: 576, w: 230, h: 136 },
    soundButton: { x: 1108, y: 14, w: 40, h: 36 },
    pauseButton: { x: 1156, y: 14, w: 40, h: 36 },
    helpButton: { x: 1204, y: 14, w: 40, h: 36 },
  };
}

function pointIn(rect, x, y) {
  return x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
}

export function hitTest(x, y) {
  const areas = layout();
  for (let i = 0; i < PLOTS.cols * PLOTS.rows; i += 1) {
    if (pointIn(plotRect(i), x, y)) return { kind: 'plot', index: i };
  }
  for (let i = 0; i < areas.packets.length; i += 1) {
    if (pointIn(areas.packets[i], x, y)) return { kind: 'packet', index: i };
  }
  if (pointIn(areas.canButton, x, y)) return { kind: 'can' };
  if (pointIn(areas.handButton, x, y)) return { kind: 'hand' };
  if (pointIn(areas.seedButton, x, y)) return { kind: 'seed' };
  if (pointIn(areas.endDayButton, x, y)) return { kind: 'endday' };
  if (pointIn(areas.soundButton, x, y)) return { kind: 'sound' };
  if (pointIn(areas.pauseButton, x, y)) return { kind: 'pause' };
  if (pointIn(areas.helpButton, x, y)) return { kind: 'help' };
  return { kind: 'none' };
}

/** One plant of `crop` at `stage`, rooted at (x, y), scaled by s. */
function drawPlant(ctx, crop, stage, x, y, s) {
  const leaf = crop.colours.leaf;
  const bloom = crop.colours.bloom;
  const heart = crop.colours.heart;
  ctx.lineWidth = 3 * s;
  ctx.strokeStyle = leaf;
  ctx.fillStyle = leaf;
  if (stage === 0) {
    // Seeds: three dots tucked in the soil.
    ctx.fillStyle = '#e8d9a0';
    for (const dx of [-14, 0, 14]) {
      circle(ctx, x + dx * s, y - 4 * s, 3.5 * s);
      ctx.fill();
    }
    return;
  }
  // Stem.
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 3 * s, y - 18 * s, x, y - 30 * s);
  ctx.stroke();
  // Two first leaves.
  ellipse(ctx, x - 11 * s, y - 14 * s, 10 * s, 5 * s, -0.5);
  ctx.fill();
  ellipse(ctx, x + 11 * s, y - 18 * s, 10 * s, 5 * s, 0.5);
  ctx.fill();
  if (stage === 1) return;
  // Leafy: a fuller bush.
  ellipse(ctx, x - 16 * s, y - 26 * s, 13 * s, 7 * s, -0.4);
  ctx.fill();
  ellipse(ctx, x + 16 * s, y - 28 * s, 13 * s, 7 * s, 0.4);
  ctx.fill();
  ellipse(ctx, x, y - 32 * s, 12 * s, 7 * s, 0);
  ctx.fill();
  if (stage === 2) return;
  // Budding: three closed buds in the bloom colour.
  ctx.fillStyle = bloom;
  for (const [dx, dy] of [[-13, -38], [0, -46], [13, -38]]) {
    circle(ctx, x + dx * s, y + dy * s, 5 * s);
    ctx.fill();
  }
  if (stage === 3) return;
  // Mature: each crop shows its own fruit or flower.
  if (crop.id === 'goldmelon') {
    ctx.fillStyle = bloom;
    circle(ctx, x, y - 26 * s, 24 * s);
    ctx.fill();
    ctx.strokeStyle = '#c79a12';
    ctx.lineWidth = 2 * s;
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(x + dx * s, y - 48 * s);
      ctx.quadraticCurveTo(x + dx * s + 6 * s, y - 26 * s, x + dx * s, y - 4 * s);
      ctx.stroke();
    }
    ctx.fillStyle = heart;
    ellipse(ctx, x - 8 * s, y - 32 * s, 7 * s, 4 * s, -0.5);
    ctx.fill();
    return;
  }
  if (crop.id === 'cloudbean') {
    ctx.fillStyle = bloom;
    for (const [dx, dy, rot] of [[-14, -30, 0.5], [0, -26, -0.2], [14, -32, -0.5], [-6, -42, 0.3], [8, -44, -0.3]]) {
      ellipse(ctx, x + dx * s, y + dy * s, 5 * s, 11 * s, rot);
      ctx.fill();
    }
    return;
  }
  if (crop.id === 'emberberry') {
    ctx.fillStyle = bloom;
    for (const [dx, dy] of [[-16, -34], [-4, -44], [8, -34], [16, -46], [2, -30]]) {
      circle(ctx, x + dx * s, y + dy * s, 6.5 * s);
      ctx.fill();
      ctx.fillStyle = heart;
      circle(ctx, x + dx * s - 2 * s, y + dy * s - 2 * s, 2 * s);
      ctx.fill();
      ctx.fillStyle = bloom;
    }
    return;
  }
  if (crop.id === 'mooncarrot') {
    ctx.fillStyle = bloom;
    for (let p = 0; p < 5; p += 1) {
      const angle = (p / 5) * Math.PI * 2;
      ellipse(ctx, x + Math.cos(angle) * 13 * s, y - 44 * s + Math.sin(angle) * 13 * s, 8 * s, 4.5 * s, angle);
      ctx.fill();
    }
    ctx.fillStyle = heart;
    circle(ctx, x, y - 44 * s, 7 * s);
    ctx.fill();
    return;
  }
  // Sunpetal: a golden flower.
  ctx.fillStyle = bloom;
  for (let p = 0; p < 6; p += 1) {
    const angle = (p / 6) * Math.PI * 2;
    ellipse(ctx, x + Math.cos(angle) * 14 * s, y - 46 * s + Math.sin(angle) * 14 * s, 10 * s, 5.5 * s, angle);
    ctx.fill();
  }
  ctx.fillStyle = heart;
  circle(ctx, x, y - 46 * s, 8 * s);
  ctx.fill();
}

function drawWeed(ctx, x, y, s) {
  ctx.strokeStyle = '#5d7050';
  ctx.lineWidth = 3 * s;
  for (const [dx, h, lean] of [[-12, 26, -0.4], [-4, 34, -0.1], [4, 30, 0.15], [12, 24, 0.45]]) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y);
    ctx.quadraticCurveTo(x + (dx + lean * 20) * s, y - h * 0.6 * s, x + (dx + lean * 34) * s, y - h * s);
    ctx.stroke();
  }
  ctx.fillStyle = '#c0392b';
  circle(ctx, x + 20 * s, y - 40 * s, 10 * s);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${14 * s}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', x + 20 * s, y - 40 * s);
}

function drawWeatherIcon(ctx, kind, x, y, s) {
  if (kind === 'sunny') {
    ctx.fillStyle = '#f2b705';
    circle(ctx, x, y, 10 * s);
    ctx.fill();
    ctx.strokeStyle = '#f2b705';
    ctx.lineWidth = 2.5 * s;
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 13 * s, y + Math.sin(a) * 13 * s);
      ctx.lineTo(x + Math.cos(a) * 18 * s, y + Math.sin(a) * 18 * s);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#e8e8e8';
    circle(ctx, x - 7 * s, y + 2 * s, 7 * s);
    ctx.fill();
    circle(ctx, x + 2 * s, y - 3 * s, 9 * s);
    ctx.fill();
    circle(ctx, x + 9 * s, y + 3 * s, 6 * s);
    ctx.fill();
    if (kind === 'rainy') {
      ctx.strokeStyle = '#3d9bd6';
      ctx.lineWidth = 2.5 * s;
      for (const dx of [-8, 0, 8]) {
        ctx.beginPath();
        ctx.moveTo(x + dx * s, y + 10 * s);
        ctx.lineTo(x + (dx - 3) * s, y + 18 * s);
        ctx.stroke();
      }
    }
  }
}

function drawCan(ctx, x, y, s) {
  ctx.fillStyle = '#3d9bd6';
  roundRect(ctx, x - 14 * s, y - 10 * s, 26 * s, 20 * s, 5 * s);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + 10 * s, y - 4 * s);
  ctx.lineTo(x + 26 * s, y - 16 * s);
  ctx.lineTo(x + 28 * s, y - 10 * s);
  ctx.lineTo(x + 12 * s, y + 2 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2b6ea0';
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.arc(x - 14 * s, y, 9 * s, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#7cc4ee';
  circle(ctx, x + 27 * s, y - 14 * s, 3 * s);
  ctx.fill();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }

  function text(str, x, y, size, colour, align = 'left', weight = '') {
    ctx.fillStyle = colour;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function drawSky(state) {
    ctx.fillStyle = SEASON_SKY[seasonOf(state.day)];
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Soft sun and drifting clouds for the season's mood.
    ctx.fillStyle = 'rgba(255, 244, 190, 0.55)';
    circle(ctx, 1150, 90, 34);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (const [cx, cy, r] of [[180, 140, 26], [220, 132, 34], [700, 96, 22], [740, 90, 28]]) {
      circle(ctx, cx, cy, r);
      ctx.fill();
    }
  }

  function drawTopbar(state, best, muted) {
    ctx.fillStyle = PALETTE.topbar;
    ctx.fillRect(0, 0, FIELD.width, TOPBAR_H);
    text('☀ SUNPATCH GARDEN', 24, 32, 24, PALETTE.topbarText, 'left', 'bold');
    const season = seasonOf(state.day);
    text(`${season} · Day ${state.day} of ${TOTAL_DAYS}`, 330, 32, 19, '#d8e8c8');
    drawWeatherIcon(ctx, state.weatherToday, 560, 32, 1);
    text(`Today: ${state.weatherToday} · Next: ${state.weatherTomorrow}`, 582, 32, 14, '#bcd6a8');
    text(`🪙 ${state.coins}`, 800, 32, 20, PALETTE.coin, 'left', 'bold');
    text(`🧺 ${state.harvested} harvested`, 890, 32, 15, PALETTE.topbarText);
    text(`★ Best ${best}`, 1010, 32, 13, '#c9b458');
    text(muted ? '🔇 M' : '🔊 M', 1128, 32, 15, PALETTE.topbarText, 'center');
    text('⏸ P', 1176, 32, 15, PALETTE.topbarText, 'center');
    text('? Help', 1224, 32, 15, PALETTE.topbarText, 'center');
  }

  function drawCalendar(state) {
    ctx.fillStyle = 'rgba(255,248,231,0.92)';
    ctx.fillRect(0, CAL_Y, FIELD.width, CAL_H);
    for (let s = 0; s < SEASONS.length; s += 1) {
      const x = 52 + s * 7 * 42;
      text(SEASONS[s].toUpperCase(), x + 3, CAL_Y + 9, 10, PALETTE.muted, 'left', 'bold');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const day = s * DAYS_PER_SEASON + d + 1;
        const cx = 52 + (day - 1) * 42;
        const cy = CAL_Y + 20;
        const isToday = day === state.day;
        const isPast = day < state.day;
        ctx.fillStyle = isToday ? PALETTE.highlight : isPast ? '#d8cfb8' : SEASON_SKY[SEASONS[s]];
        roundRect(ctx, cx, cy, 40, 20, 4);
        ctx.fill();
        if (isToday) {
          ctx.strokeStyle = '#8a6a12';
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        text(String(day), cx + 20, cy + 11, 12, isToday ? '#5a3d00' : PALETTE.text, 'center', isToday ? 'bold' : '');
        if (isPast) text('✓', cx + 33, cy + 6, 9, PALETTE.good, 'center', 'bold');
      }
    }
  }

  function drawPlot(state, index, hover) {
    const plot = state.plots[index];
    const rect = plotRect(index);
    const wet = plot.moisture > 0;
    ctx.fillStyle = PALETTE.bedEdge;
    roundRect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 12);
    ctx.fill();
    ctx.fillStyle = wet ? PALETTE.soilWet : PALETTE.soil;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
    ctx.fill();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    for (const fy of [rect.y + 34, rect.y + 68, rect.y + 102]) {
      ctx.beginPath();
      ctx.moveTo(rect.x + 14, fy);
      ctx.lineTo(rect.x + rect.w - 14, fy);
      ctx.stroke();
    }
    const cx = rect.x + rect.w / 2;
    const ground = rect.y + rect.h - 26;
    if (plot.crop !== null) {
      const crop = cropById(plot.crop);
      const stage = stageOf(plot.progress);
      if (stage === 4) {
        ctx.save();
        ctx.shadowColor = '#ffd23e';
        ctx.shadowBlur = 22;
        drawPlant(ctx, crop, stage, cx, ground, 1);
        ctx.restore();
        // Sparkles on ripe crops.
        ctx.fillStyle = '#fff3b0';
        for (const [sx, sy] of [[-58, -58], [52, -70], [70, -30]]) {
          circle(ctx, cx + sx, ground + sy, 3);
          ctx.fill();
        }
      } else {
        drawPlant(ctx, crop, stage, cx - 72, ground + 6, 0.72);
        drawPlant(ctx, crop, stage, cx, ground, 0.95);
        drawPlant(ctx, crop, stage, cx + 72, ground + 6, 0.72);
      }
      // Growth bar.
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      roundRect(ctx, rect.x + 14, rect.y + rect.h - 16, rect.w - 28, 8, 4);
      ctx.fill();
      ctx.fillStyle = stage === 4 ? '#ffd23e' : '#8fd07a';
      roundRect(ctx, rect.x + 14, rect.y + rect.h - 16, (rect.w - 28) * plot.progress, 8, 4);
      ctx.fill();
      if (stage === 4) text('RIPE — click the hand to harvest!', cx, rect.y + 16, 13, '#fff3b0', 'center', 'bold');
      else text(`${crop.name} · ${Math.round(plot.progress * 100)}%`, cx, rect.y + 16, 13, '#fdf6e3', 'center', 'bold');
    } else {
      text('empty bed', cx, rect.y + rect.h / 2 - 8, 14, 'rgba(253,246,227,0.55)', 'center', 'italic');
      text('plant a seed here', cx, rect.y + rect.h / 2 + 12, 12, 'rgba(253,246,227,0.4)', 'center');
    }
    if (plot.weed) drawWeed(ctx, rect.x + 46, ground + 2, 0.9);
    // Moisture drops, tucked just above the growth bar.
    if (wet) {
      ctx.fillStyle = PALETTE.water;
      for (let i = 0; i < 3; i += 1) {
        circle(ctx, rect.x + rect.w - 22 - i * 16, rect.y + rect.h - 30, 5);
        ctx.fill();
      }
    }
    if (hover) {
      ctx.strokeStyle = PALETTE.highlight;
      ctx.lineWidth = 3;
      roundRect(ctx, rect.x - 3, rect.y - 3, rect.w + 6, rect.h + 6, 12);
      ctx.stroke();
    }
  }

  function drawNews(state) {
    const line = state.news[0] ?? '';
    if (!line) return;
    ctx.fillStyle = 'rgba(43,43,34,0.75)';
    roundRect(ctx, 340, NEWS_Y, 600, 22, 11);
    ctx.fill();
    text(line, 640, NEWS_Y + 11, 14, '#fdf6e3', 'center', 'italic');
  }

  function drawShop(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, SHOP_Y, FIELD.width, FIELD.height - SHOP_Y);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, SHOP_Y, FIELD.width, 3);
    const areas = layout();
    text('SEED SHOP — click a packet to plant it (or buy when you are out)', 40, 566, 12, PALETTE.muted, 'left', 'bold');
    CROPS.forEach((crop, i) => {
      const rect = areas.packets[i];
      const owned = state.seeds[crop.id] ?? 0;
      const selected = state.tool === 'seed' && state.selectedCrop === crop.id;
      ctx.fillStyle = selected ? '#fff3c4' : '#ffffff';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.highlight : '#d8cba8';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      ctx.fillStyle = crop.colours.bloom;
      circle(ctx, rect.x + 22, rect.y + 24, 13);
      ctx.fill();
      ctx.fillStyle = crop.colours.heart;
      circle(ctx, rect.x + 22, rect.y + 24, 5);
      ctx.fill();
      text(crop.name, rect.x + 44, rect.y + 16, 15, PALETTE.text, 'left', 'bold');
      text(`${crop.blurb}`, rect.x + 44, rect.y + 34, 11, PALETTE.muted);
      text(`🪙 ${crop.cost} · ${crop.days}d`, rect.x + 12, rect.y + 56, 12, PALETTE.text);
      text(crop.seasons.join(' · '), rect.x + 12, rect.y + 72, 10, PALETTE.muted);
      text(`×${owned}`, rect.x + rect.w - 12, rect.y + 18, 18, owned > 0 ? PALETTE.good : PALETTE.danger, 'right', 'bold');
      if (owned === 0) text('click to buy', rect.x + rect.w - 12, rect.y + 56, 11, PALETTE.danger, 'right', 'italic');
    });
    // Tool buttons.
    const toolBtn = (rect, label, active) => {
      ctx.fillStyle = active ? '#ffe9a8' : '#eef3e4';
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
      ctx.fill();
      ctx.strokeStyle = active ? PALETTE.highlight : '#b9c4a8';
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.stroke();
      text(label, rect.x + rect.w / 2, rect.y + rect.h / 2, 15, PALETTE.text, 'center', active ? 'bold' : '');
    };
    toolBtn(areas.canButton, '💧 Watering Can (C)', state.tool === 'can');
    toolBtn(areas.handButton, '✋ Harvest Hand (H)', state.tool === 'hand');
    toolBtn(areas.seedButton, '🌱 Seeds (1–5)', state.tool === 'seed');
    // End Day.
    const end = areas.endDayButton;
    ctx.fillStyle = PALETTE.button;
    roundRect(ctx, end.x, end.y, end.w, end.h, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    roundRect(ctx, end.x, end.y, end.w, 44, 14);
    ctx.fill();
    text('🌙  END DAY', end.x + end.w / 2, end.y + 34, 22, '#fff', 'center', 'bold');
    text(state.day >= TOTAL_DAYS ? 'Finish the year!' : `Day ${state.day} → ${state.day + 1}`, end.x + end.w / 2, end.y + 70, 15, '#dceccb', 'center');
    text('Space / N', end.x + end.w / 2, end.y + 104, 13, '#bcd6a8', 'center');
  }

  function drawToolCursor(state, pointer) {
    if (!pointer.inside) return;
    const x = pointer.x + 26;
    const y = pointer.y + 10;
    if (state.tool === 'can') {
      drawCan(ctx, x, y, 1);
      ctx.fillStyle = '#3d9bd6';
      for (const dx of [30, 36, 42]) {
        circle(ctx, x + dx, y + 6, 2.5);
        ctx.fill();
      }
    } else if (state.tool === 'hand') {
      ctx.fillStyle = '#f2c98a';
      circle(ctx, x, y, 11);
      ctx.fill();
      ctx.fillStyle = '#e8a860';
      circle(ctx, x + 9, y - 8, 5);
      ctx.fill();
    } else {
      const crop = cropById(state.selectedCrop);
      ctx.fillStyle = '#fff8e7';
      roundRect(ctx, x - 12, y - 14, 24, 28, 4);
      ctx.fill();
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = crop.colours.bloom;
      circle(ctx, x, y - 2, 6);
      ctx.fill();
    }
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = 'rgba(20, 30, 18, 0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 18);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  function drawTitle(state, best) {
    // A garden behind the title: reuse the beds, dimmed by the panel shade.
    ctx.fillStyle = 'rgba(20, 30, 18, 0.45)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(290, 110, 700, 500);
    text('☀  SUNPATCH GARDEN  ☀', 640, 170, 40, '#3d6b2f', 'center', 'bold');
    text('A cosy little gardening game — plant, water, harvest, repeat.', 640, 212, 17, PALETTE.text, 'center');
    text('Grow five original crops through four seasons. Rain is free water,', 640, 258, 15, PALETTE.muted, 'center');
    text('weeds stall growth, and every season ends with a festival bonus.', 640, 282, 15, PALETTE.muted, 'center');
    text('🌱  Click a seed packet, then a bed to plant', 640, 330, 16, PALETTE.text, 'center');
    text('💧  Water with the can — crops only grow on watered days', 640, 360, 16, PALETTE.text, 'center');
    text('✋  Harvest ripe crops with the hand ·  🌙  Space ends the day', 640, 390, 16, PALETTE.text, 'center');
    text('Keys: 1–5 seeds · C can · H hand · B buy · N end day · M sound · P pause', 640, 428, 13, PALETTE.muted, 'center');
    ctx.fillStyle = PALETTE.button;
    roundRect(ctx, 480, 460, 320, 56, 14);
    ctx.fill();
    text('▶  START GARDENING', 640, 489, 20, '#fff', 'center', 'bold');
    text(`Best score: ${best} coins earned`, 640, 550, 14, PALETTE.muted, 'center');
    text('Press Space or click to begin', 640, 580, 14, PALETTE.text, 'center', 'italic');
  }

  function drawPaused() {
    panel(440, 250, 400, 180);
    text('⏸  PAUSED', 640, 310, 32, PALETTE.text, 'center', 'bold');
    text('Press P or Space to keep gardening.', 640, 360, 16, PALETTE.muted, 'center');
    text('M toggles sound · ? shows how to play', 640, 392, 14, PALETTE.muted, 'center');
  }

  function drawFestival(state) {
    const fest = state.festival;
    panel(390, 220, 500, 260);
    text(`🎉  ${fest.season} begins!`, 640, 280, 32, '#3d6b2f', 'center', 'bold');
    text(`You harvested ${fest.harvested} crop${fest.harvested === 1 ? '' : 's'} last season.`, 640, 330, 17, PALETTE.text, 'center');
    text(`Festival bonus: +${fest.bonus} coins`, 640, 364, 20, '#8a6a12', 'center', 'bold');
    text('New season, new chances — check what loves this weather.', 640, 400, 14, PALETTE.muted, 'center');
    text('Press Space to begin the season', 640, 440, 15, PALETTE.text, 'center', 'italic');
  }

  function drawOver(state, best) {
    panel(340, 150, 600, 420);
    text('🎃  THE YEAR IS DONE', 640, 210, 34, '#3d6b2f', 'center', 'bold');
    text('The Harvest Festival thanks you for a fine year of gardening.', 640, 250, 16, PALETTE.muted, 'center');
    text(`Coins earned: ${state.earned}`, 640, 310, 22, PALETTE.text, 'center', 'bold');
    text(`Crops harvested: ${state.harvested}`, 640, 346, 18, PALETTE.text, 'center');
    text(`Coins in pocket: ${state.coins}`, 640, 378, 18, PALETTE.text, 'center');
    text(`Best score: ${best}`, 640, 414, 18, '#8a6a12', 'center', 'bold');
    text('Press R to plant a new year', 640, 480, 16, PALETTE.text, 'center', 'italic');
    text('or Space to keep looking at your garden', 640, 510, 14, PALETTE.muted, 'center');
  }

  function drawHelp() {
    panel(240, 70, 800, 580);
    text('HOW TO PLAY', 640, 116, 30, '#3d6b2f', 'center', 'bold');
    const lines = [
      ['🌱 Plant', 'Pick a seed packet (1–5), click an empty bed. Seeds cost coins.'],
      ['💧 Water', 'Pick the can (C), click a bed. Crops grow only on watered days.'],
      ['✋ Harvest', 'Pick the hand (H), click a ripe (golden) crop to sell it.'],
      ['🌧 Rain', 'Rain waters every bed for free — check tomorrow’s forecast.'],
      ['🌿 Weeds', 'Weeds stall a bed. Click the weed to pull it out.'],
      ['🌙 End day', 'Space or N. Soil dries, crops grow, the calendar moves on.'],
      ['🎉 Festival', 'Each season ends with a bonus: 3 coins per crop harvested.'],
      ['❄ Winter', 'Growth halves in Winter; Goldmelon sleeps until Summer.'],
    ];
    lines.forEach(([head, body], i) => {
      text(head, 300, 160 + i * 40, 16, PALETTE.text, 'left', 'bold');
      text(body, 480, 160 + i * 40, 15, PALETTE.muted, 'left');
    });
    text('CROPS', 640, 500, 18, '#3d6b2f', 'center', 'bold');
    CROPS.forEach((crop, i) => {
      text(`${crop.name} — ${crop.cost}c, ${crop.days}d, sells ${crop.sells}c, loves ${crop.seasons.join(' / ')}`,
        640, 528 + i * 22, 14, PALETTE.text, 'center');
    });
    text('Press ? or Esc to go back', 640, 624, 14, PALETTE.text, 'center', 'italic');
  }

  function draw(state, screen, extras) {
    fit();
    const { best, muted, pointer, hover } = extras;
    drawSky(state);
    if (screen === SCREEN_TITLE) {
      // A preview garden behind the title panel.
      for (let i = 0; i < 12; i += 1) drawPlot(state, i, false);
      drawTopbar(state, best, muted);
      drawCalendar(state);
      drawTitle(state, best);
      return;
    }
    drawTopbar(state, best, muted);
    drawCalendar(state);
    for (let i = 0; i < 12; i += 1) drawPlot(state, i, hover === i);
    drawNews(state);
    drawShop(state);
    if (screen === SCREEN_PLAY) drawToolCursor(state, pointer);
    if (screen === SCREEN_PAUSED) drawPaused();
    if (screen === SCREEN_FESTIVAL) drawFestival(state);
    if (screen === SCREEN_OVER) drawOver(state, best);
    if (screen === SCREEN_HELP) drawHelp();
  }

  return { draw, plotRect, layout, hitTest };
}
