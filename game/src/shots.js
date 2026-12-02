// The screenshot scenes behind ?shot=start|play|harvest|end. Each one sets a fresh world to
// the state a real game reaches at that moment — beds planted, watered and grown to the
// stages the scene needs — so the frame is what a short game really looks like and the same
// seed always gives the same frame. No randomness is used here: every plot is placed by hand.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { STAGE } from './config.js';

function plant(world, index, crop, growth, moisture) {
  const plot = world.state.plots[index];
  plot.crop = crop;
  plot.growth = growth;
  plot.moisture = moisture;
  plot.pest = false;
}

function setPest(world, index) {
  const plot = world.state.plots[index];
  plot.pest = true;
  for (const pest of world.state.pests) {
    if (pest.active) continue;
    pest.active = true;
    pest.plot = index;
    pest.wobble = 0.6;
    return;
  }
}

/**
 * Set `world` to the named scene (start, play, harvest or end; any other name is start) and
 * return the screen to draw over it and the best harvest to show.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name === 'play') {
    state.day = 3;
    state.dayTime = 16;
    state.coins = 34;
    state.earned = 34;
    state.harvested = { carrot: 3, tomato: 1, pumpkin: 0 };
    state.seeds = { carrot: 3, tomato: 2, pumpkin: 2 };
    plant(world, 0, 'carrot', STAGE.MATURE, 40);
    plant(world, 1, 'carrot', 0.62, 80);
    plant(world, 2, 'tomato', 0.45, 70);
    plant(world, 3, 'tomato', 0.9, 55);
    plant(world, 4, 'pumpkin', 0.3, 90);
    plant(world, 5, 'carrot', 0.12, 0);
    plant(world, 6, 'tomato', 0.68, 60);
    plant(world, 7, 'carrot', 0.4, 75);
    plant(world, 8, 'pumpkin', 0.55, 65);
    plant(world, 9, 'carrot', STAGE.MATURE, 20);
    plant(world, 10, 'tomato', 0.2, 85);
    plant(world, 12, 'pumpkin', 0.75, 50);
    setPest(world, 2);
    state.gardener.x = 470;
    state.gardener.y = 470;
    state.gardener.tool = 'water';
    return { screen: SCREEN_PLAY, best: 34 };
  }
  if (name === 'harvest') {
    state.day = 7;
    state.dayTime = 20;
    state.coins = 96;
    state.earned = 96;
    state.harvested = { carrot: 8, tomato: 5, pumpkin: 1 };
    state.seeds = { carrot: 2, tomato: 3, pumpkin: 1 };
    plant(world, 0, 'tomato', STAGE.MATURE, 30);
    plant(world, 1, 'tomato', STAGE.MATURE, 25);
    plant(world, 2, 'pumpkin', STAGE.MATURE, 45);
    plant(world, 3, 'pumpkin', 0.88, 60);
    plant(world, 4, 'tomato', STAGE.MATURE, 35);
    plant(world, 5, 'carrot', STAGE.MATURE, 15);
    plant(world, 6, 'pumpkin', STAGE.MATURE, 40);
    plant(world, 7, 'tomato', 0.7, 70);
    plant(world, 8, 'carrot', 0.5, 80);
    plant(world, 9, 'tomato', STAGE.MATURE, 20);
    plant(world, 10, 'pumpkin', 0.6, 55);
    plant(world, 13, 'carrot', 0.9, 65);
    state.gardener.x = 620;
    state.gardener.y = 500;
    state.gardener.tool = 'water';
    return { screen: SCREEN_PLAY, best: 96 };
  }
  if (name === 'end') {
    state.day = 12;
    state.dayTime = 0;
    state.coins = 168;
    state.earned = 168;
    state.harvested = { carrot: 12, tomato: 9, pumpkin: 4 };
    state.seeds = { carrot: 1, tomato: 1, pumpkin: 0 };
    state.over = true;
    state.won = true;
    plant(world, 0, 'pumpkin', STAGE.MATURE, 10);
    plant(world, 1, 'pumpkin', STAGE.MATURE, 10);
    plant(world, 2, 'tomato', STAGE.MATURE, 10);
    plant(world, 3, 'carrot', STAGE.MATURE, 10);
    plant(world, 6, 'pumpkin', 0.9, 20);
    plant(world, 8, 'tomato', 0.65, 30);
    state.gardener.x = 640;
    state.gardener.y = 480;
    state.gardener.tool = 'water';
    return { screen: SCREEN_OVER, best: 168 };
  }
  // start: a fresh spring morning, a few seeds already sprouting.
  state.day = 1;
  state.dayTime = 8;
  plant(world, 1, 'carrot', 0.35, 60);
  plant(world, 2, 'carrot', 0.12, 40);
  plant(world, 7, 'tomato', 0.28, 70);
  plant(world, 8, 'pumpkin', 0.08, 0);
  state.gardener.x = 560;
  state.gardener.y = 500;
  state.gardener.tool = 'water';
  return { screen: SCREEN_TITLE, best: 0 };
}
