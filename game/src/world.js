// The game itself: a small state machine over one lake day.
//   title -> aim -> charging -> casting -> waiting -> bite -> fight
//     -> catch card / message -> aim ... -> log (sell + shop) -> next day
// render.js only draws this state; input.js only forwards presses here.

import {
  W, SURFACE_Y, ANGLER_X, CAST_MIN_X, CAST_MAX_X, ZONES, zoneAt,
  DAY_START_HOUR, DAY_END_HOUR, CAST_MINUTES, timeBand, GEAR, makeRng, clamp,
} from './config.js';
import { rollSpecies, rollCatch } from './species.js';
import * as sfx from './audio.js';

export function createGame(seed) {
  const rng = makeRng(seed);
  const g = {
    rng,
    state: 'title',
    time: 0,                 // animation clock, seconds
    day: 1,
    hour: DAY_START_HOUR,
    coins: 40,
    gear: { rod: 0, bait: 0, line: 0 },
    creel: [],               // today's catches, unsold
    soldToday: false,
    totalFish: 0,
    totalEarned: 0,
    bestDayKg: 0,
    power: 0,
    powerDir: 1,
    holding: false,
    bobber: null,            // {x, y, vx, vy, landed}
    castTargetX: 0,
    wait: null,              // {biteIn, nibbleAt, nibbleFlash, species}
    fight: null,             // see startFight
    lastCatch: null,
    message: null,           // {title, sub, t}
    shadows: [],
    ripples: [],
    droplets: [],
    logSoldCoins: 0,
    frozen: false,           // screenshot staging holds the frame still
  };
  for (let i = 0; i < 5; i++) g.shadows.push(spawnShadow(g, true));
  return g;
}

function spawnShadow(g, anywhere) {
  const zone = ZONES[Math.floor(g.rng() * ZONES.length)];
  return {
    x: anywhere ? 360 + g.rng() * 860 : (g.rng() < 0.5 ? 350 : 1240),
    y: SURFACE_Y + 34 + g.rng() * 120,
    dir: g.rng() < 0.5 ? -1 : 1,
    speed: 14 + g.rng() * 26,
    len: 52 + g.rng() * 78,
    phase: g.rng() * Math.PI * 2,
    curious: false,
  };
}

export const creelKg = (g) => g.creel.reduce((s, c) => s + c.kg, 0);
export const creelCoins = (g) => g.creel.reduce((s, c) => s + c.coins, 0);
export const rodTier = (g) => GEAR.rod.tiers[g.gear.rod];
export const baitTier = (g) => GEAR.bait.tiers[g.gear.bait];
export const lineTier = (g) => GEAR.line.tiers[g.gear.line];
export const band = (g) => timeBand(g.hour);

// ---------------------------------------------------------------- actions

export function pressDown(g) {
  g.holding = true;
  if (g.state === 'title') { g.state = 'aim'; return; }
  if (g.state === 'aim') {
    g.state = 'charging';
    g.power = 0;
    g.powerDir = 1;
    return;
  }
  if (g.state === 'waiting') {
    // Struck before the bite: whatever was nosing the bait is gone.
    endCast(g, 'Too soon!', 'The shadow under the bobber bolts. Wait for the dip.');
    sfx.escapeSlip();
    return;
  }
  if (g.state === 'bite') {
    startFight(g);
    return;
  }
  if (g.state === 'catch') { afterCatch(g); return; }
  if (g.state === 'message') { finishMessage(g); return; }
}

export function pressUp(g) {
  g.holding = false;
  if (g.state === 'charging') launchCast(g);
}

export function confirmKey(g) {
  if (g.state === 'title') { g.state = 'aim'; return; }
  if (g.state === 'catch') { afterCatch(g); return; }
  if (g.state === 'message') { finishMessage(g); return; }
  if (g.state === 'log') { nextDay(g); return; }
}

function launchCast(g) {
  const reachMax = CAST_MIN_X + (CAST_MAX_X - CAST_MIN_X) * rodTier(g).reach;
  g.castTargetX = CAST_MIN_X + g.power * (reachMax - CAST_MIN_X);
  const fromX = ANGLER_X + 96;
  const fromY = 318;
  const flight = 0.85 + g.power * 0.45;
  g.bobber = {
    x: fromX, y: fromY,
    vx: (g.castTargetX - fromX) / flight,
    vy: (SURFACE_Y - fromY) / flight - 0.5 * 620 * flight,
    landed: false,
  };
  g.state = 'casting';
  sfx.castWhoosh();
}

function bobberLands(g) {
  g.bobber.landed = true;
  g.bobber.y = SURFACE_Y;
  addRipple(g, g.bobber.x, 1);
  addRipple(g, g.bobber.x, 0.55);
  splashDroplets(g, g.bobber.x, SURFACE_Y, 7, 0.6);
  sfx.plip();
  const zone = zoneAt(g.bobber.x);
  const species = rollSpecies(g.rng, zone.id, band(g), baitTier(g).rareBoost);
  const biteIn = (2.4 + g.rng() * 3.4) / baitTier(g).biteRate;
  g.wait = {
    biteIn,
    species,
    zone,
    nibbles: [biteIn * (0.35 + g.rng() * 0.2), biteIn * (0.68 + g.rng() * 0.18)],
    nibbleFlash: 0,
    elapsed: 0,
  };
  // One shadow turns curious and drifts toward the bobber.
  let best = null;
  for (const s of g.shadows) {
    s.curious = false;
    if (!best || Math.abs(s.x - g.bobber.x) < Math.abs(best.x - g.bobber.x)) best = s;
  }
  if (best) best.curious = true;
  g.state = 'waiting';
}

function startFight(g) {
  const species = g.wait.species;
  const caught = rollCatch(g.rng, species);
  g.fight = {
    species,
    caught,
    dist: Math.max(180, g.bobber.x - ANGLER_X),
    tension: 46,
    snapMeter: 0,
    slackMeter: 0,
    surgeIn: 1.1 + g.rng() * 1.2,
    surgeT: 0,               // >0 while surging
    clickT: 0,
    leapT: 0,
    fishX: g.bobber.x,
    fishY: SURFACE_Y + 26,
    t: 0,
  };
  g.wait = null;
  g.state = 'fight';
  splashDroplets(g, g.fight.fishX, SURFACE_Y, 16, 1);
  sfx.splash(true);
}

function landFish(g) {
  const f = g.fight;
  g.creel.push(f.caught);
  g.lastCatch = f.caught;
  g.totalFish += 1;
  g.fight = null;
  g.bobber = null;
  g.state = 'catch';
  splashDroplets(g, ANGLER_X + 130, SURFACE_Y, 20, 1.1);
  sfx.catchChime(f.caught.stars);
}

function endCast(g, title, sub) {
  g.bobber = null;
  g.wait = null;
  g.fight = null;
  g.message = { title, sub, t: 0 };
  g.state = 'message';
}

// Every resolved cast costs daylight; dusk waits for nobody.
function advanceClock(g) {
  g.hour += CAST_MINUTES / 60;
  if (g.hour >= DAY_END_HOUR) {
    g.hour = DAY_END_HOUR;
    openLog(g);
    return true;
  }
  return false;
}

function afterCatch(g) {
  g.lastCatch = null;
  if (!advanceClock(g)) g.state = 'aim';
}

function finishMessage(g) {
  g.message = null;
  if (!advanceClock(g)) g.state = 'aim';
}

function openLog(g) {
  g.state = 'log';
  g.soldToday = false;
  g.logSoldCoins = 0;
  const kg = creelKg(g);
  if (kg > g.bestDayKg) g.bestDayKg = kg;
}

export function sellCreel(g) {
  if (g.state !== 'log' || g.soldToday) return;
  const coins = creelCoins(g);
  g.coins += coins;
  g.totalEarned += coins;
  g.logSoldCoins = coins;
  g.soldToday = true;
  sfx.coinClink();
}

export function buyGear(g, track) {
  if (g.state !== 'log') return false;
  const tier = g.gear[track];
  const next = GEAR[track].tiers[tier + 1];
  if (!next || g.coins < next.price) return false;
  g.coins -= next.price;
  g.gear[track] = tier + 1;
  sfx.coinClink();
  return true;
}

export function nextDay(g) {
  if (!g.soldToday) sellCreel(g);
  g.creel = [];
  g.day += 1;
  g.hour = DAY_START_HOUR;
  g.bobber = null;
  g.wait = null;
  g.fight = null;
  g.state = 'aim';
}

// ---------------------------------------------------------------- effects

export function addRipple(g, x, strength) {
  g.ripples.push({ x, r: 6, alpha: 0.75 * strength, speed: 46 * strength + 18 });
}

export function splashDroplets(g, x, y, count, power) {
  for (let i = 0; i < count; i++) {
    g.droplets.push({
      x: x + (g.rng() - 0.5) * 26,
      y,
      vx: (g.rng() - 0.5) * 150 * power,
      vy: -(90 + g.rng() * 190) * power,
      r: 1.6 + g.rng() * 2.6,
    });
  }
}

// ---------------------------------------------------------------- update

export function update(g, dt) {
  g.time += dt;

  for (const s of g.shadows) {
    if (s.curious && g.bobber && g.state === 'waiting') {
      const target = g.bobber.x + Math.sin(g.time * 0.9 + s.phase) * 46;
      const dx = target - s.x;
      s.dir = dx >= 0 ? 1 : -1;
      s.x += clamp(dx, -1, 1) * Math.min(Math.abs(dx), 42 * dt);
      s.y += ((SURFACE_Y + 40) - s.y) * dt * 0.7;
    } else {
      s.x += s.dir * s.speed * dt;
      if (s.x < 340) s.dir = 1;
      if (s.x > W - 30) s.dir = -1;
    }
  }
  g.ripples = g.ripples.filter((r) => {
    r.r += r.speed * dt;
    r.alpha -= dt * 0.55;
    return r.alpha > 0.02;
  });
  g.droplets = g.droplets.filter((d) => {
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    d.vy += 640 * dt;
    return d.y < SURFACE_Y + 6;
  });

  switch (g.state) {
    case 'charging': {
      g.power += g.powerDir * dt * 0.82;
      if (g.power >= 1) { g.power = 1; g.powerDir = -1; }
      if (g.power <= 0) { g.power = 0; g.powerDir = 1; }
      break;
    }
    case 'casting': {
      const b = g.bobber;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.vy += 620 * dt;
      if (b.y >= SURFACE_Y && b.vy > 0) bobberLands(g);
      break;
    }
    case 'waiting': {
      const w = g.wait;
      w.elapsed += dt;
      w.nibbleFlash = Math.max(0, w.nibbleFlash - dt);
      if (w.nibbles.length && w.elapsed >= w.nibbles[0]) {
        w.nibbles.shift();
        w.nibbleFlash = 0.45;
        addRipple(g, g.bobber.x, 0.5);
        sfx.nibbleTick();
      }
      if (w.elapsed >= w.biteIn) {
        g.state = 'bite';
        g.biteT = w.species.hookWindow;
        addRipple(g, g.bobber.x, 1.2);
        splashDroplets(g, g.bobber.x, SURFACE_Y, 10, 0.8);
        sfx.biteCue();
      }
      break;
    }
    case 'bite': {
      g.biteT -= dt;
      if (g.biteT <= 0) {
        endCast(g, 'It slipped away…', 'Strike the moment the bobber plunges.');
        sfx.escapeSlip();
      }
      break;
    }
    case 'fight': updateFight(g, dt); break;
    case 'message': {
      g.message.t += dt;
      if (g.message.t > 2.4) finishMessage(g);
      break;
    }
    default: break;
  }
}

function updateFight(g, dt) {
  const f = g.fight;
  const sp = f.species;
  f.t += dt;

  // Surge rhythm is the species' signature: telegraphed, then violent.
  if (f.surgeT > 0) {
    f.surgeT -= dt;
  } else {
    f.surgeIn -= dt;
    if (f.surgeIn <= 0) {
      f.surgeT = 0.85 + g.rng() * 0.55;
      const [lo, hi] = sp.surgeEvery;
      f.surgeIn = lo + g.rng() * (hi - lo);
      splashDroplets(g, f.fishX, SURFACE_Y, 12, 1);
      sfx.splash();
      if (f.dist < 420 && g.rng() < 0.75) f.leapT = 0.62;
    }
  }
  const surging = f.surgeT > 0;
  const telegraph = !surging && f.surgeIn < 0.45;

  if (g.holding) {
    const pull = 34 * sp.strength + (surging ? 50 * sp.surgePower : 0);
    f.tension += pull * dt;
    const reel = 118 * lineTier(g).reelSpeed * (surging ? 0.32 : 1);
    f.dist -= reel * dt * clamp(1.25 - f.tension / 130, 0.25, 1.1);
    f.clickT -= dt;
    if (f.clickT <= 0) { f.clickT = 0.1; sfx.reelClick(); }
  } else {
    f.tension -= 58 * dt;
    f.dist += (surging ? 62 * sp.surgePower : 13) * dt;
  }
  f.tension = clamp(f.tension, 0, 100);
  f.dist = clamp(f.dist, 0, CAST_MAX_X - ANGLER_X);

  // Red line: strain the line past its rating and it parts.
  if (f.tension >= lineTier(g).snapAt) f.snapMeter += dt * 1.9;
  else f.snapMeter = Math.max(0, f.snapMeter - dt * 1.4);
  // Slack line: give a fish loose line and it shakes the hook.
  if (f.tension < 12) f.slackMeter += dt * 0.65;
  else f.slackMeter = Math.max(0, f.slackMeter - dt * 1.2);

  f.fishX = ANGLER_X + f.dist;
  if (f.leapT > 0) {
    f.leapT -= dt;
    const p = 1 - Math.max(0, f.leapT) / 0.62;
    f.fishY = SURFACE_Y - Math.sin(p * Math.PI) * 92;
    if (f.leapT <= 0) {
      splashDroplets(g, f.fishX, SURFACE_Y, 18, 1.1);
      sfx.splash(true);
    }
  } else {
    f.fishY = SURFACE_Y + 22 + Math.sin(f.t * 5.2) * 9 - (surging ? 12 : 0);
  }
  f.surging = surging;
  f.telegraph = telegraph;
  if (surging && g.rng() < dt * 9) addRipple(g, f.fishX, 0.8);

  if (f.snapMeter >= 1) {
    endCast(g, 'SNAP!', 'The line parted under the strain. Ease off in the red.');
    sfx.snapCrack();
  } else if (f.slackMeter >= 1) {
    endCast(g, 'Hook shaken loose', 'Keep some tension on — never let the line go slack.');
    sfx.escapeSlip();
  } else if (f.dist <= 118) {
    landFish(g);
  }
}
