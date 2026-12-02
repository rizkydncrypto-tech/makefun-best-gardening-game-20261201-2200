// Sunpatch Garden — every tuning number, crop and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** A year is four seasons of seven days; the Harvest Festival ends day 28. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TOTAL_DAYS = DAYS_PER_SEASON * SEASONS.length;

/** The garden: four beds across, three down. */
export const PLOTS = { cols: 4, rows: 3, x: 52, y: 118, w: 282, h: 128, gapX: 18, gapY: 14 };

/** How thirsty a bed gets: watering fills it, a dry day drains this much. */
export const MOISTURE = { watered: 100, drainPerDay: 40 };

/** Each dawn, a planted bed has this chance to sprout a weed (weeds stall growth). */
export const WEED_CHANCE = 0.12;

/** Weather rolled one day ahead, so the forecast in the HUD is a real plan, not luck. */
export const WEATHER = {
  sunny: { chance: 0.55, label: 'Sunny', rain: false },
  cloudy: { chance: 0.2, label: 'Cloudy', rain: false },
  rainy: { chance: 0.25, label: 'Rain', rain: true },
};

/**
 * The five crops. `days` is how many watered days to maturity in a favoured season;
 * out of season a crop grows at `offSeason` speed, and Winter halves everything again
 * (Goldmelon sleeps through Winter entirely). `sells` is what one harvest pays.
 */
export const CROPS = [
  {
    id: 'sunpetal', name: 'Sunpetal', days: 2, cost: 3, sells: 8, offSeason: 0.6,
    seasons: ['Spring', 'Summer'], blurb: 'Quick gold petals',
    colours: { leaf: '#5da24a', bloom: '#f2b705', heart: '#e2703a' },
  },
  {
    id: 'cloudbean', name: 'Cloudbean', days: 3, cost: 5, sells: 14, offSeason: 0.7,
    seasons: ['Spring', 'Summer', 'Autumn', 'Winter'], blurb: 'Grows anywhere',
    colours: { leaf: '#3f8f6b', bloom: '#bfe8d2', heart: '#eafaf1' },
  },
  {
    id: 'mooncarrot', name: 'Mooncarrot', days: 3, cost: 6, sells: 18, offSeason: 0.6,
    seasons: ['Spring', 'Autumn'], blurb: 'Sweetest after frost',
    colours: { leaf: '#4d8f4a', bloom: '#c98bf2', heart: '#f2f2f2' },
  },
  {
    id: 'emberberry', name: 'Emberberry', days: 4, cost: 9, sells: 26, offSeason: 0.55,
    seasons: ['Summer', 'Autumn'], blurb: 'Warm-weather jewels',
    colours: { leaf: '#2f7d4f', bloom: '#e23b3b', heart: '#ff8a5c' },
  },
  {
    id: 'goldmelon', name: 'Goldmelon', days: 5, cost: 14, sells: 45, offSeason: 0.5,
    seasons: ['Summer'], blurb: 'Slow, huge, Summer only',
    colours: { leaf: '#3a7d44', bloom: '#ffd23e', heart: '#fff3b0' },
  },
];

/** Growth stages by progress: 0 seed, then sprout, leafy, budding, mature at 1. */
export const STAGE_CUTS = [0, 0.01, 0.35, 0.65, 1];

export const START = { coins: 50, seeds: { sunpetal: 2, cloudbean: 1, mooncarrot: 1 } };

/** Festival bonus paid per crop harvested in the season that just ended. */
export const FESTIVAL_PER_HARVEST = 3;

export const PALETTE = {
  skySpring: '#bfe3c0', skySummer: '#a8d8f0', skyAutumn: '#f0c98f', skyWinter: '#cdd8e4',
  topbar: '#2e4a2f', topbarText: '#fdf6e3', panel: '#fff8e7', panelEdge: '#c9a86a',
  soil: '#6b4a2f', soilDark: '#54371f', soilWet: '#4a3220', bedEdge: '#8a6a42',
  grass: '#79b264', path: '#d9c08a', text: '#2b2b22', muted: '#6f6a5e',
  coin: '#f2b705', danger: '#c0392b', good: '#2e7d32', water: '#3d9bd6',
  highlight: '#ffd23e', button: '#4a7c3a', buttonText: '#ffffff',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpatch-garden.best';
