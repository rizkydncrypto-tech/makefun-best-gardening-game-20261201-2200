// Sunpatch Garden's rules: twelve beds, five crops, four seasons of seven days.
// A crop only grows on a watered day, weeds stall it, rain waters every bed, and
// each crop has the seasons it loves — plant for the season ahead, not just today.

import {
  CROPS, DAYS_PER_SEASON, FESTIVAL_PER_HARVEST, MOISTURE, PLOTS, SEASONS,
  START, TOTAL_DAYS, WEATHER, WEED_CHANCE,
} from './config.js';
import { pickWeighted } from './random.js';

export const TOOL_SEED = 'seed';
export const TOOL_CAN = 'can';
export const TOOL_HAND = 'hand';

const WEATHER_TABLE = Object.entries(WEATHER).map(([value, def]) => ({ value, chance: def.chance }));

function emptyPlot() {
  return { crop: null, progress: 0, moisture: 0, weed: false };
}

export function cropById(id) {
  return CROPS.find((crop) => crop.id === id) ?? null;
}

export function seasonOf(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Growth per watered day, as a fraction of the crop's full `days`. */
export function growthFactor(crop, season) {
  let factor = crop.seasons.includes(season) ? 1 : crop.offSeason;
  if (season === 'Winter') factor *= crop.id === 'goldmelon' ? 0 : 0.5;
  return factor;
}

export function stageOf(progress) {
  if (progress >= 1) return 4;
  if (progress >= 0.65) return 3;
  if (progress >= 0.35) return 2;
  if (progress > 0) return 1;
  return 0;
}

export function createWorld(random) {
  const state = {
    day: 1,
    coins: START.coins,
    earned: 0,
    harvested: 0,
    harvestedThisSeason: 0,
    seeds: { ...START.seeds },
    plots: Array.from({ length: PLOTS.cols * PLOTS.rows }, () => emptyPlot()),
    weatherToday: 'sunny',
    weatherTomorrow: 'sunny',
    tool: TOOL_SEED,
    selectedCrop: 'sunpetal',
    gameOver: false,
    festival: null,
    /** Short lines the HUD shows as the day's news. */
    news: [],
  };

  function rollWeather() {
    return pickWeighted(random, WEATHER_TABLE);
  }

  function reset() {
    state.day = 1;
    state.coins = START.coins;
    state.earned = 0;
    state.harvested = 0;
    state.harvestedThisSeason = 0;
    state.seeds = { ...START.seeds };
    state.plots = Array.from({ length: PLOTS.cols * PLOTS.rows }, () => emptyPlot());
    state.weatherToday = rollWeather();
    state.weatherTomorrow = rollWeather();
    state.tool = TOOL_SEED;
    state.selectedCrop = 'sunpetal';
    state.gameOver = false;
    state.festival = null;
    state.news = ['Welcome to Sunpatch Garden — plant something!'];
  }

  function plotAt(index) {
    return state.plots[index] ?? null;
  }

  /** What one click on a bed does with the current tool. Returns a result tag. */
  function usePlot(index) {
    const plot = plotAt(index);
    if (!plot || state.gameOver) return 'none';
    if (plot.weed) {
      plot.weed = false;
      state.news = ['Weed pulled — that bed can grow again.'];
      return 'weed';
    }
    if (state.tool === TOOL_CAN) {
      if (plot.crop === null && plot.moisture >= MOISTURE.watered) return 'wet';
      plot.moisture = MOISTURE.watered;
      state.news = ['Bed watered — roots drink deep.'];
      return 'water';
    }
    if (state.tool === TOOL_HAND) {
      if (plot.crop === null) return 'none';
      if (plot.progress < 1) {
        state.news = ['Not ripe yet — give it another watered day.'];
        return 'unripe';
      }
      const crop = cropById(plot.crop);
      state.coins += crop.sells;
      state.earned += crop.sells;
      state.harvested += 1;
      state.harvestedThisSeason += 1;
      state.news = [`Harvested ${crop.name} — sold for ${crop.sells} coins.`];
      plot.crop = null;
      plot.progress = 0;
      return 'harvest';
    }
    // TOOL_SEED
    if (plot.crop !== null) {
      state.news = ['That bed is already planted.'];
      return 'occupied';
    }
    const crop = cropById(state.selectedCrop);
    if (!crop) return 'none';
    if ((state.seeds[crop.id] ?? 0) <= 0) {
      state.news = [`No ${crop.name} seeds left — buy more below. (B)`];
      return 'noseed';
    }
    state.seeds[crop.id] -= 1;
    plot.crop = crop.id;
    plot.progress = 0;
    plot.weed = false;
    state.news = [`Planted ${crop.name}. Keep it watered!`];
    return 'plant';
  }

  function buySeed(id) {
    const crop = cropById(id);
    if (!crop || state.gameOver) return false;
    if (state.coins < crop.cost) {
      state.news = [`${crop.name} seeds cost ${crop.cost} coins — save up!`];
      return false;
    }
    state.coins -= crop.cost;
    state.seeds[id] = (state.seeds[id] ?? 0) + 1;
    state.news = [`Bought a ${crop.name} seed for ${crop.cost} coins.`];
    return true;
  }

  /**
   * End the day: rain soaks the beds, watered crops grow, soil dries, weeds may
   * sprout, and the calendar moves on. Returns what happened, for toasts and sound.
   */
  function endDay() {
    if (state.gameOver) return { grew: 0, rained: false, weeds: 0, seasonChanged: false, yearOver: true, bonus: 0 };
    const season = seasonOf(state.day);
    const rained = WEATHER[state.weatherToday].rain;
    let grew = 0;
    let weeds = 0;
    for (const plot of state.plots) {
      if (rained) plot.moisture = MOISTURE.watered;
      if (plot.crop !== null && !plot.weed && plot.moisture > 0) {
        const crop = cropById(plot.crop);
        const before = plot.progress;
        plot.progress = Math.min(1, plot.progress + growthFactor(crop, season) / crop.days);
        if (plot.progress > before) grew += 1;
      }
      plot.moisture = Math.max(0, plot.moisture - MOISTURE.drainPerDay);
    }
    for (const plot of state.plots) {
      if (plot.crop !== null && !plot.weed && random() < WEED_CHANCE) {
        plot.weed = true;
        weeds += 1;
      }
    }
    const lines = [];
    if (rained) lines.push('Rain soaked every bed.');
    if (grew > 0) lines.push(`${grew} crop${grew === 1 ? '' : 's'} grew.`);
    if (weeds > 0) lines.push(`${weeds} weed${weeds === 1 ? '' : 's'} sprouted — click to pull.`);
    if (lines.length === 0) lines.push('A quiet day in the garden.');

    state.weatherToday = state.weatherTomorrow;
    state.weatherTomorrow = rollWeather();
    state.day += 1;

    let seasonChanged = false;
    let bonus = 0;
    if (state.day > TOTAL_DAYS) {
      state.gameOver = true;
      state.news = ['The year is done — the Harvest Festival awaits!'];
      return { grew, rained, weeds, seasonChanged: false, yearOver: true, bonus: 0 };
    }
    if (seasonOf(state.day) !== season) {
      seasonChanged = true;
      bonus = state.harvestedThisSeason * FESTIVAL_PER_HARVEST;
      state.coins += bonus;
      state.earned += bonus;
      state.festival = { season: seasonOf(state.day), bonus, harvested: state.harvestedThisSeason };
      state.harvestedThisSeason = 0;
      lines.push(`${seasonOf(state.day)} begins — festival bonus +${bonus} coins!`);
    }
    state.news = lines;
    return { grew, rained, weeds, seasonChanged, yearOver: false, bonus };
  }

  reset();
  return {
    state,
    reset,
    plotAt,
    usePlot,
    buySeed,
    endDay,
    selectCrop(id) {
      if (cropById(id)) {
        state.selectedCrop = id;
        state.tool = TOOL_SEED;
      }
    },
    setTool(tool) {
      if ([TOOL_SEED, TOOL_CAN, TOOL_HAND].includes(tool)) state.tool = tool;
    },
  };
}
