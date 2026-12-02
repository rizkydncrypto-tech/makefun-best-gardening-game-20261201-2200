// Boot and the one loop: input is read every frame, the turn-based world only moves
// when the player acts, and the renderer paints what is there. The game moves between
// six screens: title, play, paused, festival, help and game over.
//
// ?seed=N fixes the weather and weeds. ?shot=cover|spring|summer|harvest (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, CROPS } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { TOOL_CAN, TOOL_HAND, TOOL_SEED, createWorld } from './world.js';
import {
  ACTION_BUY, ACTION_CAN, ACTION_CONFIRM, ACTION_END_DAY, ACTION_HAND,
  ACTION_HELP, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput,
} from './input.js';
import {
  SCREEN_FESTIVAL, SCREEN_HELP, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE, createRenderer, hitTest,
} from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  const hoverPlot = hitTest(scene.pointer.x, scene.pointer.y);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, {
      best: scene.best,
      muted: false,
      pointer: scene.pointer,
      hover: hoverPlot.kind === 'plot' ? hoverPlot.index : -1,
    });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let screenBeforeHelp = SCREEN_PLAY;
  let best = readBest();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function refreshBest() {
    if (world.state.earned > best) {
      best = world.state.earned;
      saveBest(best);
    }
  }

  function startGame() {
    world.reset();
    screen = SCREEN_PLAY;
    announce('Playing. Plant a seed, water it, harvest when ripe.');
  }

  function endDay() {
    const result = world.endDay();
    refreshBest();
    if (result.rained) audio.rain();
    else audio.day();
    if (result.seasonChanged) {
      audio.festival();
      screen = SCREEN_FESTIVAL;
      announce(`${world.state.festival.season} begins. Festival bonus ${world.state.festival.bonus} coins.`);
    } else if (result.yearOver) {
      screen = SCREEN_OVER;
      announce(`The year is done. You earned ${world.state.earned} coins.`);
    } else {
      announce(world.state.news[0] ?? '');
    }
  }

  function soundFor(result) {
    if (result === 'plant') audio.plant();
    else if (result === 'water') audio.water();
    else if (result === 'harvest') {
      audio.harvest();
      audio.coin();
    } else if (result === 'weed') audio.weed();
    else if (result === 'unripe' || result === 'noseed' || result === 'occupied') audio.error();
  }

  function handleClicks() {
    for (const click of input.takeClicks()) {
      audio.unlock();
      const hit = hitTest(click.x, click.y);
      if (screen === SCREEN_TITLE) {
        startGame();
        continue;
      }
      if (screen === SCREEN_FESTIVAL) {
        world.state.festival = null;
        screen = SCREEN_PLAY;
        continue;
      }
      if (screen === SCREEN_OVER) continue;
      if (screen === SCREEN_HELP) {
        screen = screenBeforeHelp;
        continue;
      }
      if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        continue;
      }
      // SCREEN_PLAY clicks.
      if (hit.kind === 'plot') {
        soundFor(world.usePlot(hit.index));
        announce(world.state.news[0] ?? '');
        refreshBest();
      } else if (hit.kind === 'packet') {
        const crop = CROPS[hit.index];
        if ((world.state.seeds[crop.id] ?? 0) > 0) {
          world.selectCrop(crop.id);
          announce(`${crop.name} selected.`);
        } else if (world.buySeed(crop.id)) {
          world.selectCrop(crop.id);
          audio.buy();
          announce(world.state.news[0] ?? '');
        } else {
          audio.error();
          announce(world.state.news[0] ?? '');
        }
      } else if (hit.kind === 'can') {
        world.setTool(TOOL_CAN);
        announce('Watering can in hand.');
      } else if (hit.kind === 'hand') {
        world.setTool(TOOL_HAND);
        announce('Harvest hand ready.');
      } else if (hit.kind === 'seed') {
        world.setTool(TOOL_SEED);
        announce('Seeds in hand.');
      } else if (hit.kind === 'endday') {
        endDay();
      } else if (hit.kind === 'sound') {
        announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
      } else if (hit.kind === 'pause') {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (hit.kind === 'help') {
        screenBeforeHelp = SCREEN_PLAY;
        screen = SCREEN_HELP;
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    for (const key of input.takeKeys()) {
      const crop = CROPS[Number.parseInt(key, 10) - 1];
      if (crop) {
        world.selectCrop(crop.id);
        announce(`${crop.name} selected.`);
      }
    }
    if (actions & ACTION_MUTE) announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    if (actions & ACTION_HELP) {
      if (screen === SCREEN_HELP) screen = screenBeforeHelp;
      else if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        screenBeforeHelp = screen;
        screen = SCREEN_HELP;
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      } else if (screen === SCREEN_HELP) {
        screen = screenBeforeHelp;
      }
    }
    if (actions & ACTION_CAN && screen === SCREEN_PLAY) world.setTool(TOOL_CAN);
    if (actions & ACTION_HAND && screen === SCREEN_PLAY) world.setTool(TOOL_HAND);
    if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      if (world.buySeed(world.state.selectedCrop)) audio.buy();
      else audio.error();
    }
    if (actions & ACTION_RESTART && screen === SCREEN_OVER) startGame();
    if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) endDay();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_FESTIVAL) {
        world.state.festival = null;
        screen = SCREEN_PLAY;
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
      else if (screen === SCREEN_PLAY) endDay();
    }
  }

  function hoverPlot() {
    if (screen !== SCREEN_PLAY || !input.pointer.inside) return -1;
    const hit = hitTest(input.pointer.x, input.pointer.y);
    return hit.kind === 'plot' ? hit.index : -1;
  }

  function frame() {
    requestAnimationFrame(frame);
    handleActions();
    handleClicks();
    renderer.draw(world.state, screen, {
      best,
      muted: audio.isMuted(),
      pointer: input.pointer,
      hover: hoverPlot(),
    });
  }

  // Leaving the tab pauses a running game rather than letting a day end unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
