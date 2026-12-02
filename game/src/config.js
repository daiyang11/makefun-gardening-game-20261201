// Sunny Patch — every tuning number and colour in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. A season is 12 days: Spring, Summer, Autumn, four days each.

export const FIELD = { width: 1280, height: 720, hudHeight: 132, groundY: 700 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One in-game day lasts this long in real seconds. */
export const DAY_SECONDS = 40;

/** The season ends after this many days; the last day's dusk is the season-end screen. */
export const DAYS_PER_SEASON = 12;

/** Coins the gardener needs by the end of day 12 to win the Harvest Festival. */
export const FESTIVAL_TARGET = 150;

export const GARDENER = {
  width: 34,
  height: 44,
  speed: 280,
};

/** The beds: 6 columns by 3 rows of plots, each plot one crop. */
export const BEDS = {
  cols: 6,
  rows: 3,
  plotWidth: 158,
  plotHeight: 128,
  gapX: 18,
  gapY: 16,
  originX: 108,
  originY: 176,
};

/** Growth stages, as fractions of a crop's full growth. */
export const STAGE = { SEED: 0.22, SPROUT: 0.5, GROWING: 0.82, MATURE: 1 };

/** A crop's whole life: what it costs to plant, how long watered growth takes to ripen,
 *  what it sells for, and the colour its ripe fruit shows. */
export const CROPS = {
  carrot: { name: 'Carrot', key: 'carrot', cost: 2, growSeconds: 18, sell: 6, fruit: '#e8712a', leaf: '#3f9e4d' },
  tomato: { name: 'Tomato', key: 'tomato', cost: 4, growSeconds: 32, sell: 14, fruit: '#d9392b', leaf: '#2f7d3a' },
  pumpkin: { name: 'Pumpkin', key: 'pumpkin', cost: 8, growSeconds: 50, sell: 30, fruit: '#ef8f1f', leaf: '#2e7d32' },
};
export const CROP_ORDER = ['carrot', 'tomato', 'pumpkin'];

/** The season's star crop sells for double while its season lasts. */
export const SEASONS = [
  { name: 'Spring', star: 'carrot', sky: '#aee3f5', ground: '#7fae62' },
  { name: 'Summer', star: 'tomato', sky: '#8fd0f2', ground: '#6fae4e' },
  { name: 'Autumn', star: 'pumpkin', sky: '#f2c98a', ground: '#a8874f' },
];
export const DAYS_PER_SEASON_PART = 4;

/** Water: a watering fills a plot to full; soil dries out over this many seconds. */
export const WATER = { full: 100, drySeconds: 26 };

/** Pests: how often an aphid drops onto a growing crop, and how fast it eats growth. */
export const PEST = { everySeconds: 9, eatPerSecond: 0.03, jitterSeconds: 4 };

/** Seeds the gardener starts with, and the dawn restock each new day brings. */
export const START_SEEDS = { carrot: 4, tomato: 3, pumpkin: 2 };
export const DAWN_SEEDS = { carrot: 2, tomato: 1, pumpkin: 1 };
export const START_COINS = 20;

/** How many aphids and floating "+coins" notes can exist at once; pools are fixed at boot. */
export const PEST_POOL = 8;
export const FLOAT_POOL = 12;

export const PALETTE = {
  backdrop: '#2c4a2e',
  fence: '#8a6b46',
  soilDry: '#9a6b43',
  soilWet: '#6e4a2c',
  soilEdge: '#5d3d24',
  plotLine: '#7c5732',
  hud: '#fff8e7',
  hudEdge: '#d9c49a',
  text: '#3a2c18',
  muted: '#8a7a5c',
  coin: '#f2c94c',
  water: '#4aa8e0',
  panel: '#fff8e7',
  gardenerShirt: '#4a90d9',
  gardenerHat: '#f2c94c',
  gardenerSkin: '#f0c08a',
  aphid: '#3a2e22',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best harvest is kept between visits (this browser only). */
export const BEST_KEY = 'sunny-patch.best';
