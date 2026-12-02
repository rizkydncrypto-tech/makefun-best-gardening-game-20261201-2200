// The screenshot scenes behind ?shot=cover|spring|summer|harvest. Each one plays the
// real rules forward from a fresh world for a fixed number of days, steered by a
// simple autopilot gardener (pull weeds, harvest what is ripe, plant the plan, water
// every bed), so the frame is what real play looks like and the same seed always
// gives the same frame.

import { CROPS } from './config.js';
import { TOOL_CAN, TOOL_HAND, TOOL_SEED } from './world.js';
import { SCREEN_PLAY } from './render.js';

/** The autopilot's morning round: pull weeds, harvest what is ripe (and replant the
 * same crop in its bed, so the garden stays full), water every bed. */
function tendMorning(world, harvest) {
  const { state } = world;
  for (let i = 0; i < state.plots.length; i += 1) {
    const plot = state.plots[i];
    if (plot.weed) world.usePlot(i);
    if (harvest && plot.crop !== null && plot.progress >= 1) {
      const cropId = plot.crop;
      world.setTool(TOOL_HAND);
      world.usePlot(i);
      plant(world, i, cropId);
    }
  }
  for (let i = 0; i < state.plots.length; i += 1) {
    if (state.plots[i].crop !== null) {
      world.setTool(TOOL_CAN);
      world.usePlot(i);
    }
  }
}

function plant(world, plotIndex, cropId) {
  if ((world.state.seeds[cropId] ?? 0) <= 0) world.buySeed(cropId);
  world.selectCrop(cropId);
  world.setTool(TOOL_SEED);
  world.usePlot(plotIndex);
}

/**
 * Play `days` days from a fresh world. `plan` is a list of [day, plot, crop] to plant
 * each morning; ripe crops are harvested until `harvestUntil` (inclusive, 0 = never).
 */
function gardenDays(world, days, plan, harvestUntil) {
  world.reset();
  for (let day = 1; day <= days; day += 1) {
    tendMorning(world, day <= harvestUntil);
    for (const [when, plot, crop] of plan) {
      if (when === day) plant(world, plot, crop);
    }
    // Water anything just planted, then end the day.
    for (let i = 0; i < world.state.plots.length; i += 1) {
      if (world.state.plots[i].crop !== null) {
        world.setTool(TOOL_CAN);
        world.usePlot(i);
      }
    }
    world.endDay();
  }
  world.state.festival = null;
}

function coverPlan() {
  return [
    [1, 0, 'sunpetal'], [1, 1, 'cloudbean'], [1, 2, 'mooncarrot'],
    [1, 3, 'emberberry'], [1, 4, 'goldmelon'], [1, 5, 'sunpetal'],
    [7, 6, 'emberberry'], [7, 7, 'goldmelon'],
    [10, 8, 'sunpetal'], [10, 9, 'cloudbean'],
    [11, 10, 'mooncarrot'],
  ];
}

function centreOfPlot(index) {
  const col = index % 4;
  const row = Math.floor(index / 4);
  return { x: 52 + col * 300 + 141, y: 118 + row * 142 + 60, inside: true };
}

/** Stock a few seeds after staging, so the seed inventory reads as a real stash. */
function stockSeeds(world) {
  world.buySeed('sunpetal');
  world.buySeed('sunpetal');
  world.buySeed('cloudbean');
  world.buySeed('mooncarrot');
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the best
 * score to show, and where to hold the tool cursor.
 */
export function stageShot(name, world) {
  if (name === 'spring') {
    gardenDays(world, 1, [[1, 0, 'sunpetal'], [1, 1, 'sunpetal'], [1, 2, 'cloudbean']], 0);
    stockSeeds(world);
    world.selectCrop('sunpetal');
    world.setTool(TOOL_SEED);
    return { screen: SCREEN_PLAY, best: 0, pointer: centreOfPlot(5) };
  }
  if (name === 'summer') {
    gardenDays(world, 9, [...coverPlan(),
      [4, 8, 'sunpetal'], [5, 9, 'cloudbean'], [6, 10, 'mooncarrot'], [8, 11, 'emberberry'],
    ], 7);
    world.state.weatherToday = 'rainy';
    for (const plot of world.state.plots) plot.moisture = 100;
    stockSeeds(world);
    world.setTool(TOOL_CAN);
    return { screen: SCREEN_PLAY, best: world.state.earned, pointer: centreOfPlot(3) };
  }
  if (name === 'harvest') {
    gardenDays(world, 17, coverPlan(), 14);
    stockSeeds(world);
    world.setTool(TOOL_HAND);
    return { screen: SCREEN_PLAY, best: world.state.earned, pointer: centreOfPlot(4) };
  }
  // Cover: a lush Summer garden, crops at four stages, can in hand.
  gardenDays(world, 11, coverPlan(), 9);
  plant(world, 11, 'sunpetal');
  stockSeeds(world);
  world.setTool(TOOL_CAN);
  return { screen: SCREEN_PLAY, best: world.state.earned, pointer: centreOfPlot(3) };
}

export { CROPS };
