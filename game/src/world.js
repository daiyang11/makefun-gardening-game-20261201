// The garden's rules and state, with no drawing and no browser in it: the beds, the crops
// growing in them, the soil's water, the aphids, the gardener's coins, seeds and harvest
// basket, and the day and season calendar. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react without the world knowing about screens or
// sound. Nothing here allocates after createWorld returns.
import {
  BEDS, CROP_ORDER, CROPS, DAYS_PER_SEASON, DAYS_PER_SEASON_PART, DAWN_SEEDS, DAY_SECONDS,
  FESTIVAL_TARGET, FIELD, FLOAT_POOL, GARDENER, PEST, PEST_POOL, SEASONS, START_COINS,
  START_SEEDS, STAGE, WATER,
} from './config.js';

export const TOOL_CARROT = 'carrot';
export const TOOL_TOMATO = 'tomato';
export const TOOL_PUMPKIN = 'pumpkin';
export const TOOL_WATER = 'water';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_PEST = 8;
export const EVENT_DAY = 16;
export const EVENT_OVER = 32;

export function plotRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.originX + col * (BEDS.plotWidth + BEDS.gapX),
    y: BEDS.originY + row * (BEDS.plotHeight + BEDS.gapY),
    width: BEDS.plotWidth,
    height: BEDS.plotHeight,
  };
}

/** The plot under a point on the field, or -1 when the point is on no plot. */
export function plotAtPoint(x, y) {
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    const r = plotRect(index);
    if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) return index;
  }
  return -1;
}

/** The plot the gardener stands closest to (their feet decide), for the Space key. */
export function plotNearGardener(gardener) {
  const fx = gardener.x + gardener.width / 2;
  const fy = gardener.y + gardener.height;
  let best = -1;
  let bestDistance = Infinity;
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    const r = plotRect(index);
    const cx = r.x + r.width / 2;
    const cy = r.y + r.height / 2;
    const d = (cx - fx) * (cx - fx) + (cy - fy) * (cy - fy);
    if (d < bestDistance) {
      bestDistance = d;
      best = index;
    }
  }
  return best;
}

export function seasonOf(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON_PART))];
}

export function sellPrice(cropKey, day) {
  const crop = CROPS[cropKey];
  return seasonOf(day).star === cropKey ? crop.sell * 2 : crop.sell;
}

export function createWorld(random) {
  const plots = [];
  for (let index = 0; index < BEDS.cols * BEDS.rows; index += 1) {
    plots.push({ crop: null, growth: 0, moisture: 0, pest: false });
  }
  const pests = [];
  for (let index = 0; index < PEST_POOL; index += 1) pests.push({ active: false, plot: -1, wobble: 0 });
  const floats = [];
  for (let index = 0; index < FLOAT_POOL; index += 1) floats.push({ active: false, x: 0, y: 0, text: '', life: 0 });
  const gardener = {
    x: (FIELD.width - GARDENER.width) / 2,
    y: FIELD.groundY - GARDENER.height - 12,
    width: GARDENER.width,
    height: GARDENER.height,
    facing: 1,
    tool: TOOL_WATER,
    walking: false,
  };
  const state = {
    gardener,
    plots,
    pests,
    floats,
    coins: START_COINS,
    earned: 0,
    seeds: { carrot: START_SEEDS.carrot, tomato: START_SEEDS.tomato, pumpkin: START_SEEDS.pumpkin },
    harvested: { carrot: 0, tomato: 0, pumpkin: 0 },
    day: 1,
    dayTime: 0,
    pestTimer: PEST.everySeconds,
    over: false,
    won: false,
  };

  function reset() {
    for (const plot of plots) {
      plot.crop = null;
      plot.growth = 0;
      plot.moisture = 0;
      plot.pest = false;
    }
    for (const pest of pests) pest.active = false;
    for (const note of floats) note.active = false;
    gardener.x = (FIELD.width - GARDENER.width) / 2;
    gardener.y = FIELD.groundY - GARDENER.height - 12;
    gardener.facing = 1;
    gardener.tool = TOOL_WATER;
    gardener.walking = false;
    state.coins = START_COINS;
    state.earned = 0;
    state.seeds = { carrot: START_SEEDS.carrot, tomato: START_SEEDS.tomato, pumpkin: START_SEEDS.pumpkin };
    state.harvested = { carrot: 0, tomato: 0, pumpkin: 0 };
    state.day = 1;
    state.dayTime = 0;
    state.pestTimer = PEST.everySeconds;
    state.over = false;
    state.won = false;
  }

  function floatNote(x, y, text) {
    for (const note of floats) {
      if (note.active) continue;
      note.active = true;
      note.x = x;
      note.y = y;
      note.text = text;
      note.life = 1.2;
      return;
    }
  }

  function spawnPest() {
    const growing = [];
    for (let index = 0; index < plots.length; index += 1) {
      const plot = plots[index];
      if (plot.crop !== null && plot.growth > 0 && plot.growth < STAGE.MATURE && !plot.pest) growing.push(index);
    }
    if (growing.length === 0) return;
    const index = growing[Math.floor(random() * growing.length)];
    for (const pest of pests) {
      if (pest.active) continue;
      pest.active = true;
      pest.plot = index;
      pest.wobble = random() * Math.PI * 2;
      plots[index].pest = true;
      return;
    }
  }

  /** Shoo the aphid on a plot, if one is there; true when one was shooed. */
  function shooPest(index) {
    const plot = plots[index];
    if (!plot.pest) return false;
    plot.pest = false;
    for (const pest of pests) {
      if (pest.active && pest.plot === index) pest.active = false;
    }
    return true;
  }

  function harvest(index) {
    const plot = plots[index];
    if (plot.crop === null || plot.growth < STAGE.MATURE) return 0;
    const price = sellPrice(plot.crop, state.day);
    const rect = plotRect(index);
    state.coins += price;
    state.earned += price;
    state.harvested[plot.crop] += 1;
    floatNote(rect.x + rect.width / 2, rect.y + 18, `+${price}`);
    plot.crop = null;
    plot.growth = 0;
    plot.moisture = 0;
    shooPest(index);
    return EVENT_HARVEST;
  }

  /**
   * Use the gardener's current tool on a plot: a ripe crop is always harvested first, an
   * aphid is always shooed first, then the tool plants a seed or waters the soil.
   */
  function useTool(index) {
    if (index < 0 || index >= plots.length) return 0;
    const plot = plots[index];
    if (plot.pest && shooPest(index)) return EVENT_PEST;
    if (plot.crop !== null && plot.growth >= STAGE.MATURE) return harvest(index);
    if (gardener.tool === TOOL_WATER) {
      if (plot.crop === null) return 0;
      plot.moisture = WATER.full;
      return EVENT_WATER;
    }
    if (plot.crop !== null) return 0;
    if (state.seeds[gardener.tool] <= 0) return 0;
    state.seeds[gardener.tool] -= 1;
    plot.crop = gardener.tool;
    plot.growth = 0.02;
    plot.moisture = 0;
    return EVENT_PLANT;
  }

  /** Buy one seed of the selected kind, when the gardener can afford it. */
  function buySeed() {
    const key = gardener.tool;
    if (key === TOOL_WATER) return false;
    const crop = CROPS[key];
    if (state.coins < crop.cost) return false;
    state.coins -= crop.cost;
    state.seeds[key] += 1;
    return true;
  }

  function dawn() {
    for (const key of CROP_ORDER) state.seeds[key] += DAWN_SEEDS[key];
    state.day += 1;
    if (state.day > DAYS_PER_SEASON) {
      state.day = DAYS_PER_SEASON;
      state.over = true;
      state.won = state.coins >= FESTIVAL_TARGET;
      return EVENT_OVER;
    }
    return EVENT_DAY;
  }

  /**
   * One fixed step. `moveX`/`moveY` are -1, 0 or 1. With `harmless` set (the title
   * screen's backdrop) the days do not pass and nothing grows, so the title stays put.
   */
  function step(dt, moveX, moveY, harmless) {
    let events = 0;
    if (!harmless && !state.over) {
      state.dayTime += dt;
      if (state.dayTime >= DAY_SECONDS) {
        state.dayTime = 0;
        events |= dawn();
      }
    }

    const speed = GARDENER.speed * dt;
    gardener.x = Math.min(FIELD.width - 40 - gardener.width, Math.max(40, gardener.x + moveX * speed));
    gardener.y = Math.min(FIELD.groundY - gardener.height, Math.max(FIELD.hudHeight + 10, gardener.y + moveY * speed));
    if (moveX !== 0) gardener.facing = moveX;
    gardener.walking = moveX !== 0 || moveY !== 0;

    if (!harmless && !state.over) {
      state.pestTimer -= dt;
      if (state.pestTimer <= 0) {
        spawnPest();
        state.pestTimer = PEST.everySeconds + random() * PEST.jitterSeconds;
      }
      for (let index = 0; index < plots.length; index += 1) {
        const plot = plots[index];
        if (plot.crop === null) continue;
        if (plot.moisture > 0) {
          plot.moisture = Math.max(0, plot.moisture - (dt * WATER.full) / WATER.drySeconds);
          if (plot.growth < STAGE.MATURE) {
            plot.growth = Math.min(STAGE.MATURE, plot.growth + dt / CROPS[plot.crop].growSeconds);
          }
        }
        if (plot.pest) plot.growth = Math.max(0.05, plot.growth - PEST.eatPerSecond * dt);
      }
    }

    for (const note of floats) {
      if (!note.active) continue;
      note.life -= dt;
      note.y -= 22 * dt;
      if (note.life <= 0) note.active = false;
    }
    for (const pest of pests) {
      if (pest.active) pest.wobble += dt * 3;
    }
    return events;
  }

  reset();
  return { state, reset, step, useTool, buySeed, plotRect, season: () => seasonOf(state.day) };
}
