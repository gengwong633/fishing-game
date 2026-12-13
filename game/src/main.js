// Boot and main loop. Also stages the four screenshot moments when the
// page is opened with ?shot=cast|fight|catch|log&seed=1 — real game
// states, posed deterministically and held still for the camera.

import { W, H, SURFACE_Y, ANGLER_X } from './config.js';
import { speciesById } from './species.js';
import { createGame, update, addRipple, splashDroplets } from './world.js';
import { drawScene } from './render.js';
import { attachInput } from './input.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 20261213;
const shot = params.get('shot');

const canvas = document.getElementById('lake');
canvas.width = W;
canvas.height = H;
const ctx = canvas.getContext('2d');

const game = createGame(seed);
if (shot) stageShot(game, shot);
attachInput(canvas, game);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!game.frozen) update(game, dt);
  drawScene(ctx, game);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------------------------------------------------------- shot staging

function presetCreel() {
  return [
    { speciesId: 'sunstripe-perch', name: 'Sunstripe Perch', stars: 2, kg: 0.86, coins: 26 },
    { speciesId: 'reed-darter', name: 'Reed Darter', stars: 2, kg: 0.54, coins: 18 },
    { speciesId: 'copperback-carp', name: 'Copperback Carp', stars: 3, kg: 2.31, coins: 74 },
  ];
}

function stageShot(g, name) {
  g.frozen = true;
  g.day = 2;
  g.coins = 86;
  g.creel = presetCreel();
  g.totalFish = 11;
  g.bestDayKg = 6.8;
  // Shadows posed where the camera can see them.
  const poses = [
    [470, 512, 1, 74], [668, 556, -1, 96], [812, 498, 1, 64],
    [1035, 574, -1, 118], [1178, 520, 1, 82],
  ];
  g.shadows = poses.map(([x, y, dir, len], i) => ({
    x, y, dir, len, speed: 20, phase: i * 1.31, curious: false,
  }));

  if (name === 'cast') {
    g.hour = 18.65;
    g.time = 7.3;
    g.state = 'waiting';
    g.titleRibbon = true;
    g.bobber = { x: 728, y: SURFACE_Y, vx: 0, vy: 0, landed: true };
    g.wait = {
      biteIn: 99, elapsed: 0, nibbles: [], nibbleFlash: 0,
      species: speciesById('amber-koi'),
      zone: { id: 'reeds', name: 'REED BED' },
    };
    addRipple(g, 728, 1.15);
    g.ripples[0].r = 34;
    addRipple(g, 728, 0.7);
    g.ripples[1].r = 17;
    splashDroplets(g, 728, SURFACE_Y, 9, 0.7);
    for (const d of g.droplets) d.y -= 14 + Math.abs(d.vx) * 0.12;
  } else if (name === 'fight') {
    g.hour = 19.25;
    g.time = 11.8;
    g.coins = 112;
    g.creel.push({ speciesId: 'mistfin-trout', name: 'Mistfin Trout', stars: 3, kg: 1.47, coins: 65 });
    g.state = 'fight';
    const species = speciesById('lantern-pike');
    g.fight = {
      species,
      caught: { speciesId: species.id, name: species.name, stars: 4, kg: 2.84, coins: 148 },
      dist: 548,
      tension: 71,
      snapMeter: 0,
      slackMeter: 0,
      surgeIn: 2.4,
      surgeT: 0.6,
      surging: true,
      telegraph: false,
      clickT: 0,
      leapT: 0.34,
      fishX: ANGLER_X + 548,
      fishY: SURFACE_Y - 74,
      t: 6.2,
    };
    splashDroplets(g, ANGLER_X + 548, SURFACE_Y, 22, 1.15);
    for (const d of g.droplets) d.y -= 10 + Math.abs(d.vx) * 0.1;
    addRipple(g, ANGLER_X + 548, 1.1);
    g.ripples[0].r = 46;
  } else if (name === 'catch') {
    g.hour = 18.9;
    g.time = 4.6;
    g.coins = 96;
    const caught = { speciesId: 'amber-koi', name: 'Amber Koi', stars: 4, kg: 3.42, coins: 253 };
    g.creel.push(
      { speciesId: 'ember-minnow', name: 'Ember Minnow', stars: 1, kg: 0.21, coins: 5 },
      { speciesId: 'glass-eel', name: 'Glass Eel', stars: 3, kg: 0.94, coins: 55 },
      caught,
    );
    g.lastCatch = caught;
    g.state = 'catch';
  } else if (name === 'log') {
    g.hour = 22.5;
    g.time = 2.2;
    g.coins = 214;
    g.gear = { rod: 1, bait: 1, line: 0 };
    g.totalFish = 17;
    g.bestDayKg = 9.4;
    g.creel = [
      { speciesId: 'mistfin-trout', name: 'Mistfin Trout', stars: 3, kg: 1.47, coins: 65 },
      { speciesId: 'sunstripe-perch', name: 'Sunstripe Perch', stars: 2, kg: 0.86, coins: 26 },
      { speciesId: 'copperback-carp', name: 'Copperback Carp', stars: 3, kg: 3.18, coins: 102 },
      { speciesId: 'reed-darter', name: 'Reed Darter', stars: 2, kg: 0.54, coins: 18 },
      { speciesId: 'amber-koi', name: 'Amber Koi', stars: 4, kg: 2.06, coins: 152 },
      { speciesId: 'lantern-pike', name: 'Lantern Pike', stars: 4, kg: 2.84, coins: 148 },
    ];
    g.soldToday = false;
    g.state = 'log';
  }
}
