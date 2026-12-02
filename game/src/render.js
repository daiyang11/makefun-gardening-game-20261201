// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat shapes and canvas text: soil beds, crops at four growth stages, the gardener
// with a watering can, aphids, the season calendar, the seed and harvest inventories, and
// the panels. Text that holds a number is rebuilt only when the number changes, so a frame
// allocates nothing.
import {
  BEDS, CROP_ORDER, CROPS, DAYS_PER_SEASON, DAYS_PER_SEASON_PART, DAY_SECONDS,
  FESTIVAL_TARGET, FIELD, FONT, PALETTE, SEASONS, STAGE,
} from './config.js';
import { TOOL_WATER, plotAtPoint, plotRect, seasonOf, sellPrice } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };
const TOOL_NAMES = { carrot: 'Carrot seed', tomato: 'Tomato seed', pumpkin: 'Pumpkin seed', water: 'Watering can' };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('Coins ');
  const dayLabel = cachedLabel('');
  const finalLabel = cachedLabel('Coins ');
  const bestLabel = cachedLabel('Best ');
  // Decorative flowers and pebbles, placed once from a fixed seed so every run agrees.
  const decorRandom = createRandom(7);
  const flowers = [];
  for (let index = 0; index < 26; index += 1) {
    flowers.push({
      x: 30 + decorRandom() * (FIELD.width - 60),
      y: FIELD.hudHeight + 24 + decorRandom() * (FIELD.groundY - FIELD.hudHeight - 60),
      color: ['#e86a92', '#f2c94c', '#ffffff', '#c084fc'][Math.floor(decorRandom() * 4)],
      size: 3 + decorRandom() * 3,
    });
  }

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

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function roundRect(x, y, width, height, radius) {
    context.beginPath();
    context.moveTo(x + radius, y);
    context.arcTo(x + width, y, x + width, y + height, radius);
    context.arcTo(x + width, y + height, x, y + height, radius);
    context.arcTo(x, y + height, x, y, radius);
    context.arcTo(x, y, x + width, y, radius);
    context.closePath();
  }

  /** Sky colour and sun height follow the day: gold morning, blue noon, orange dusk. */
  function drawSky(state) {
    const fraction = Math.min(1, state.dayTime / DAY_SECONDS);
    const season = seasonOf(state.day);
    context.fillStyle = season.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // The sun arcs across the sky as the day passes.
    const sunX = 120 + fraction * (FIELD.width - 240);
    const sunY = 108 - Math.sin(fraction * Math.PI) * 52;
    context.fillStyle = '#ffd94d';
    context.beginPath();
    context.arc(sunX, sunY, 30, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = 'rgba(255, 217, 77, 0.25)';
    context.beginPath();
    context.arc(sunX, sunY, 44, 0, Math.PI * 2);
    context.fill();
    // A few slow clouds, placed from the day so the frame is stable for a screenshot.
    context.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let index = 0; index < 3; index += 1) {
      const cx = ((index * 431 + state.day * 97) % (FIELD.width + 200)) - 100;
      const cy = 44 + index * 26;
      context.beginPath();
      context.ellipse(cx, cy, 52, 15, 0, 0, Math.PI * 2);
      context.ellipse(cx + 34, cy + 5, 36, 12, 0, 0, Math.PI * 2);
      context.fill();
    }
    // Dusk tints the whole field as the day ends.
    if (fraction > 0.75) {
      context.fillStyle = `rgba(232, 120, 60, ${(fraction - 0.75) * 0.9})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    context.fillStyle = season.ground;
    context.fillRect(0, FIELD.hudHeight + 6, FIELD.width, FIELD.groundY - FIELD.hudHeight - 6);
    // The fence along the back of the garden.
    context.fillStyle = PALETTE.fence;
    context.fillRect(0, FIELD.hudHeight + 6, FIELD.width, 10);
    for (let x = 20; x < FIELD.width; x += 90) context.fillRect(x, FIELD.hudHeight - 4, 12, 26);
    // Flowers that grow nowhere in particular, just for the look of the place.
    for (const flower of flowers) {
      context.fillStyle = flower.color;
      context.beginPath();
      context.arc(flower.x, flower.y, flower.size, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCrop(plot, rect) {
    const cx = rect.x + rect.width / 2;
    const base = rect.y + rect.height - 22;
    const crop = CROPS[plot.crop];
    const growth = plot.growth;
    if (growth < STAGE.SEED) {
      // Freshly sown: three seed dots in a row.
      context.fillStyle = '#5d3d24';
      for (let index = -1; index <= 1; index += 1) {
        context.beginPath();
        context.arc(cx + index * 22, base - 6, 4, 0, Math.PI * 2);
        context.fill();
      }
      return;
    }
    const size = growth < STAGE.SPROUT ? 0.45 : growth < STAGE.GROWING ? 0.75 : 1;
    if (plot.crop === 'carrot') {
      // Feathery tops above the soil, orange shoulders showing when ripe.
      context.strokeStyle = crop.leaf;
      context.lineWidth = 4;
      for (let index = -2; index <= 2; index += 1) {
        const lean = index * 5;
        context.beginPath();
        context.moveTo(cx + index * 10, base);
        context.quadraticCurveTo(cx + index * 10 + lean, base - 26 * size, cx + index * 12 + lean * 2, base - 40 * size);
        context.stroke();
      }
      if (growth >= STAGE.MATURE) {
        context.fillStyle = crop.fruit;
        context.beginPath();
        context.ellipse(cx, base - 2, 16, 9, 0, 0, Math.PI * 2);
        context.fill();
      }
    } else if (plot.crop === 'tomato') {
      // A staked vine: one stem, leaves, and round fruit that redden as they ripen.
      context.strokeStyle = '#7a5a34';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, base);
      context.lineTo(cx, base - 52 * size);
      context.stroke();
      context.fillStyle = crop.leaf;
      for (let index = 0; index < 3; index += 1) {
        context.beginPath();
        context.ellipse(cx - 16 + index * 16, base - 18 - index * 13 * size, 12, 6, index * 0.7 - 0.7, 0, Math.PI * 2);
        context.fill();
      }
      if (growth >= STAGE.GROWING) {
        const ripe = growth >= STAGE.MATURE;
        context.fillStyle = ripe ? crop.fruit : '#7fae4e';
        for (const [dx, dy] of [[-14, -30], [12, -38], [0, -20]]) {
          context.beginPath();
          context.arc(cx + dx, base + dy * size, ripe ? 9 : 6, 0, Math.PI * 2);
          context.fill();
        }
      }
    } else {
      // Pumpkin: broad leaves and a fat orange fruit when ripe.
      context.fillStyle = crop.leaf;
      for (const [dx, dy] of [[-26, -12], [22, -16], [0, -26]]) {
        context.beginPath();
        context.ellipse(cx + dx, base + dy * size, 20, 11, dx * 0.02, 0, Math.PI * 2);
        context.fill();
      }
      if (growth >= STAGE.GROWING) {
        context.fillStyle = growth >= STAGE.MATURE ? crop.fruit : '#9fc25e';
        context.beginPath();
        context.ellipse(cx, base - 8, growth >= STAGE.MATURE ? 30 : 16, growth >= STAGE.MATURE ? 22 : 12, 0, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(0, 0, 0, 0.2)';
        context.lineWidth = 2;
        context.beginPath();
        context.moveTo(cx, base - 28);
        context.lineTo(cx, base + 12);
        context.stroke();
      }
    }
    if (growth >= STAGE.MATURE) {
      // A soft glow says "ready to pick".
      context.strokeStyle = 'rgba(242, 201, 76, 0.9)';
      context.lineWidth = 3;
      context.strokeRect(rect.x + 4, rect.y + 4, rect.width - 8, rect.height - 8);
    }
  }

  function drawBeds(state, hoverPlot) {
    for (let index = 0; index < state.plots.length; index += 1) {
      const plot = state.plots[index];
      const rect = plotRect(index);
      const wet = plot.moisture / 100;
      context.fillStyle = wet > 0.15 ? PALETTE.soilWet : PALETTE.soilDry;
      roundRect(rect.x, rect.y, rect.width, rect.height, 10);
      context.fill();
      context.strokeStyle = PALETTE.soilEdge;
      context.lineWidth = 3;
      context.stroke();
      // Water shows as darker furrows across the bed.
      if (wet > 0.15) {
        context.strokeStyle = `rgba(74, 168, 224, ${0.25 + wet * 0.4})`;
        context.lineWidth = 4;
        for (let row = 0; row < 3; row += 1) {
          const y = rect.y + 30 + row * 34;
          context.beginPath();
          context.moveTo(rect.x + 14, y);
          context.lineTo(rect.x + rect.width - 14, y);
          context.stroke();
        }
      }
      // A growth bar along the bed's foot, so progress is visible at a glance.
      if (plot.crop !== null && plot.growth < STAGE.MATURE) {
        context.fillStyle = 'rgba(0, 0, 0, 0.25)';
        context.fillRect(rect.x + 12, rect.y + rect.height - 12, rect.width - 24, 6);
        context.fillStyle = '#8fd07a';
        context.fillRect(rect.x + 12, rect.y + rect.height - 12, (rect.width - 24) * plot.growth, 6);
      }
      if (plot.crop !== null) drawCrop(plot, rect);
      if (plot.pest) {
        // The aphid: a dark blob with legs, wobbling over its crop.
        const pest = state.pests.find((p) => p.active && p.plot === index);
        const wobble = pest === undefined ? 0 : Math.sin(pest.wobble) * 4;
        const px = rect.x + rect.width / 2 + wobble;
        const py = rect.y + 42;
        context.strokeStyle = PALETTE.aphid;
        context.lineWidth = 2;
        for (let leg = -1; leg <= 1; leg += 1) {
          context.beginPath();
          context.moveTo(px, py);
          context.lineTo(px + leg * 9, py + 8);
          context.stroke();
        }
        context.fillStyle = PALETTE.aphid;
        context.beginPath();
        context.ellipse(px, py, 9, 7, 0, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#e86a92';
        context.beginPath();
        context.arc(px + 3, py - 3, 2, 0, Math.PI * 2);
        context.fill();
      }
      if (index === hoverPlot) {
        context.strokeStyle = '#ffffff';
        context.lineWidth = 3;
        roundRect(rect.x - 3, rect.y - 3, rect.width + 6, rect.height + 6, 12);
        context.stroke();
      }
    }
  }

  function drawGardener(state) {
    const g = state.gardener;
    const cx = g.x + g.width / 2;
    const feet = g.y + g.height;
    // Shadow.
    context.fillStyle = 'rgba(0, 0, 0, 0.2)';
    context.beginPath();
    context.ellipse(cx, feet + 2, 20, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Body and arms.
    context.fillStyle = PALETTE.gardenerShirt;
    roundRect(g.x + 4, g.y + 16, g.width - 8, 24, 8);
    context.fill();
    context.fillStyle = '#3a2c18';
    context.fillRect(g.x + 8, feet - 6, 7, 6);
    context.fillRect(g.x + g.width - 15, feet - 6, 7, 6);
    // Head and straw hat.
    context.fillStyle = PALETTE.gardenerSkin;
    context.beginPath();
    context.arc(cx, g.y + 10, 11, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.gardenerHat;
    context.beginPath();
    context.ellipse(cx, g.y + 3, 17, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillRect(cx - 9, g.y - 7, 18, 8);
    // The tool in hand: a watering can, or a seed packet.
    const handX = cx + g.facing * 20;
    if (g.tool === TOOL_WATER) {
      context.fillStyle = PALETTE.water;
      roundRect(handX - 9, g.y + 20, 18, 12, 4);
      context.fill();
      context.strokeStyle = PALETTE.water;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(handX + g.facing * 9, g.y + 22);
      context.lineTo(handX + g.facing * 20, g.y + 28);
      context.stroke();
      context.fillStyle = '#7cc4ee';
      context.beginPath();
      context.arc(handX + g.facing * 20, g.y + 30, 3, 0, Math.PI * 2);
      context.fill();
    } else {
      context.fillStyle = CROPS[g.tool].leaf;
      roundRect(handX - 7, g.y + 18, 14, 18, 3);
      context.fill();
      context.fillStyle = '#ffffff';
      context.fillRect(handX - 4, g.y + 23, 8, 6);
    }
    if (g.walking) {
      // A little bounce while walking.
      context.fillStyle = 'rgba(0, 0, 0, 0.15)';
      context.beginPath();
      context.ellipse(cx, feet + 5, 14, 3, 0, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFloats(state) {
    context.textBaseline = 'alphabetic';
    for (const note of state.floats) {
      if (!note.active) continue;
      context.globalAlpha = Math.min(1, note.life);
      text(note.text, note.x, note.y, 24, PALETTE.coin, 'center');
      context.globalAlpha = 1;
    }
  }

  function drawHud(state) {
    const season = seasonOf(state.day);
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, FIELD.hudHeight);
    context.fillStyle = PALETTE.hudEdge;
    context.fillRect(0, FIELD.hudHeight - 4, FIELD.width, 4);
    context.textBaseline = 'top';
    // Left: the garden's name, the day and the season.
    text('Sunny Patch', 24, 14, 30, PALETTE.text, 'left');
    text(dayLabel(`Day ${state.day} of ${DAYS_PER_SEASON} · ${season.name}`), 24, 50, 20, PALETTE.muted, 'left');
    // The season's calendar: one cell a day, the star crop's season tinted, today ringed.
    const cellW = 26;
    const cellH = 24;
    const calX = 24;
    const calY = 82;
    for (let day = 1; day <= DAYS_PER_SEASON; day += 1) {
      const s = seasonOf(day);
      context.fillStyle = day === state.day ? '#ffffff' : s.sky;
      context.strokeStyle = day === state.day ? PALETTE.text : PALETTE.hudEdge;
      context.lineWidth = day === state.day ? 2 : 1;
      roundRect(calX + (day - 1) * (cellW + 4), calY, cellW, cellH, 5);
      context.fill();
      context.stroke();
      text(String(day), calX + (day - 1) * (cellW + 4) + cellW / 2, calY + 4, 15, PALETTE.text, 'center');
    }
    text(`Star crop: ${CROPS[season.star].name} pays double`, calX, calY + cellH + 6, 16, PALETTE.muted, 'left');
    // Middle: coins and the day's light.
    text(coinsLabel(state.coins), 560, 16, 30, PALETTE.text, 'left');
    const dayFraction = Math.min(1, state.dayTime / DAY_SECONDS);
    context.fillStyle = '#e8ddc0';
    context.fillRect(560, 58, 180, 10);
    context.fillStyle = '#f2a93c';
    context.fillRect(560, 58, 180 * dayFraction, 10);
    text(dayFraction < 1 ? 'Daylight' : 'Dusk', 560, 74, 15, PALETTE.muted, 'left');
    // Right: seed inventory, then the harvest basket.
    let sx = 800;
    text('Seeds', sx, 14, 17, PALETTE.muted, 'left');
    for (const key of CROP_ORDER) {
      const crop = CROPS[key];
      const y = 36 + CROP_ORDER.indexOf(key) * 30;
      context.fillStyle = crop.leaf;
      context.beginPath();
      context.arc(sx + 8, y + 8, 7, 0, Math.PI * 2);
      context.fill();
      text(`${crop.name} ${state.seeds[key]}  (${crop.cost}c)`, sx + 20, y, 17, PALETTE.text, 'left');
      if (season.star === key) text('★', sx + 148, y, 17, '#d99400', 'left');
    }
    text('Harvest', 1020, 14, 17, PALETTE.muted, 'left');
    for (const key of CROP_ORDER) {
      const crop = CROPS[key];
      const y = 36 + CROP_ORDER.indexOf(key) * 30;
      context.fillStyle = crop.fruit;
      context.beginPath();
      context.arc(1028, y + 8, 7, 0, Math.PI * 2);
      context.fill();
      text(`${crop.name} ${state.harvested[key]}`, 1040, y, 17, PALETTE.text, 'left');
    }
    drawToolBar(state);
  }

  function drawToolBar(state) {
    // The tool bar sits on the garden's bottom edge, clear of the beds.
    const tools = ['carrot', 'tomato', 'pumpkin', 'water'];
    const barY = FIELD.height - 30;
    let tx = 24;
    context.textBaseline = 'alphabetic';
    for (const key of tools) {
      const selected = state.gardener.tool === key;
      const label = key === 'water' ? '4 · Watering can' : `${CROP_ORDER.indexOf(key) + 1} · ${CROPS[key].name} seed`;
      const w = 34 + label.length * 8.2;
      context.fillStyle = selected ? '#3a2c18' : 'rgba(255, 248, 231, 0.92)';
      roundRect(tx, barY, w, 26, 13);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.coin;
        context.lineWidth = 2;
        context.stroke();
      }
      text(label, tx + w / 2, barY + 19, 15, selected ? '#fff8e7' : PALETTE.text, 'center');
      tx += w + 10;
    }
    text('Click a bed to use the tool · E: use here · B: buy seed · P: pause', tx + 8, barY + 19, 15, PALETTE.text, 'left');
  }

  function drawToast(state) {
    if (state.day <= 1 || state.dayTime > 2.5 || state.over) return;
    const season = seasonOf(state.day);
    context.globalAlpha = Math.max(0, 1 - state.dayTime / 2.5);
    context.fillStyle = 'rgba(58, 44, 24, 0.85)';
    roundRect(FIELD.width / 2 - 210, 150, 420, 44, 22);
    context.fill();
    context.globalAlpha = 1;
    text(`Day ${state.day} · ${season.name} — seeds restocked`, FIELD.width / 2, 179, 20, '#fff8e7', 'center');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(44, 74, 46, 0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, PANEL.width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.hudEdge;
    context.lineWidth = 2;
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 48, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 22, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 40, 24, '#b97e1e', 'center');
  }

  const TITLE_LINES = [
    'Plant seeds, water them, and harvest before dusk.',
    'Carrots grow fast, tomatoes pay better, pumpkins pay best.',
    'Aphids eat your crops — click them to shoo them away.',
    'Reach 150 coins by the end of Day 12 to win the festival.',
    '',
  ];
  const PAUSED_LINES = ['The garden will wait for you.'];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, hoverPlot) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(state);
    drawBeds(state, hoverPlot === undefined ? -1 : hoverPlot);
    drawGardener(state);
    drawFloats(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('Sunny Patch', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    drawToast(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      const season = seasonOf(state.day);
      const won = state.won;
      const overLines = [
        won ? `You won the ${season.name} Harvest Festival!` : `The ${season.name} season is over.`,
        finalLabel(state.coins) + `  ·  target ${FESTIVAL_TARGET}`,
        `Harvested: ${state.harvested.carrot} carrots, ${state.harvested.tomato} tomatoes, ${state.harvested.pumpkin} pumpkins`,
        bestLabel(best),
      ];
      drawPanel(won ? 'Harvest Festival!' : 'Season over', overLines, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** A client position on the canvas, converted to field coordinates. */
    screenToField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      const ratio = window.devicePixelRatio || 1;
      const px = (clientX - rect.left) * ratio;
      const py = (clientY - rect.top) * ratio;
      return { x: (px - view.x) / view.scale, y: (py - view.y) / view.scale };
    },
  };
}
