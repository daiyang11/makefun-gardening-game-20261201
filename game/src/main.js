// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and season over.
//
// ?seed=N fixes the pest pattern. ?shot=start|play|harvest|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_HARVEST, EVENT_OVER, EVENT_PEST, EVENT_PLANT, EVENT_WATER, plotAtPoint, plotNearGardener } from './world.js';
import { ACTION_BUY, ACTION_CONFIRM, ACTION_PAUSE, ACTION_TOOL_HERE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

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
    // Storage can be off (private windows): the best harvest then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each harvest.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Day 1 of 12, Spring. Reach 150 coins by the end of day 12.');
  }

  function endSeason() {
    screen = SCREEN_OVER;
    if (world.state.coins > best) {
      best = world.state.coins;
      saveBest(best);
    }
    announce(world.state.won
      ? `Harvest Festival! You won with ${world.state.coins} coins. Best ${best}.`
      : `Season over. ${world.state.coins} coins. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const picked = input.takeTool();
    if (picked !== null) world.state.gardener.tool = picked;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_TOOL_HERE && screen === SCREEN_PLAY) {
      world.useTool(plotNearGardener(world.state.gardener));
    } else if (actions & ACTION_BUY && screen === SCREEN_PLAY) {
      if (world.buySeed()) announce('Bought a seed.');
    }
  }

  function handleClicks() {
    if (screen !== SCREEN_PLAY) {
      input.takeClicks();
      return;
    }
    for (const click of input.takeClicks()) {
      const field = renderer.screenToField(click.x, click.y);
      const plot = plotAtPoint(field.x, field.y);
      if (plot >= 0) world.useTool(plot);
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0, true);
      return;
    }
    const move = input.move();
    const events = world.step(STEP, move.x, move.y, false);
    if (events & EVENT_OVER) endSeason();
    else if (events & EVENT_DAY) announce(`Day ${world.state.day} dawns. Seeds restocked.`);
    else if (events & EVENT_HARVEST) announce(`Harvested! ${world.state.coins} coins.`);
    else if (events & EVENT_PEST) announce('Aphid shooed.');
    else if (events & EVENT_PLANT) announce('Planted.');
    else if (events & EVENT_WATER) announce('Watered.');
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClicks();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    const pointer = input.pointer();
    let hoverPlot = -1;
    if (pointer.inside && screen === SCREEN_PLAY) {
      const field = renderer.screenToField(pointer.x, pointer.y);
      hoverPlot = plotAtPoint(field.x, field.y);
    }
    renderer.draw(world.state, screen, best, hoverPlot);
  }

  // Leaving the tab pauses a running game rather than letting crops dry out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunny Patch. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
