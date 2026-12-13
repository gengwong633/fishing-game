// Duskline — shared constants: stage size, water zones, gear tracks,
// day-cycle light palettes, and the seeded random generator.

export const W = 1280;
export const H = 720;
export const SURFACE_Y = 438;          // waterline
export const JETTY_DECK_Y = 420;       // top of the wooden jetty
export const ANGLER_X = 208;           // where the angler stands
export const CAST_MIN_X = 372;         // shortest cast lands here (shallows)
export const CAST_MAX_X = 1236;        // longest possible cast (deep hole)

// Three fishing spots. Where the bobber lands decides which species table
// rolls, so cast power is a choice, not just a distance.
export const ZONES = [
  { id: 'shallows', name: 'SHALLOWS', x0: 340, x1: 585, tint: 'rgba(255,214,150,0.10)' },
  { id: 'reeds',    name: 'REED BED', x0: 585, x1: 880, tint: 'rgba(120,220,170,0.08)' },
  { id: 'deep',     name: 'DEEP HOLE', x0: 880, x1: 1264, tint: 'rgba(40,60,160,0.16)' },
];

export function zoneAt(x) {
  for (const z of ZONES) if (x >= z.x0 && x < z.x1) return z;
  return x < ZONES[0].x0 ? ZONES[0] : ZONES[ZONES.length - 1];
}

// A fishing day runs from first light to full dark. Every cast costs time,
// so the species table (and the light) keeps moving under the player.
export const DAY_START_HOUR = 5.5;     // 05:30 dawn
export const DAY_END_HOUR = 22.5;      // 22:30, pack up and open the log
export const CAST_MINUTES = 58;        // clock advance per cast cycle (~17 casts a day)

export function timeBand(hour) {
  if (hour < 8) return 'dawn';
  if (hour < 16.5) return 'day';
  if (hour < 20) return 'dusk';
  return 'night';
}

export function clockLabel(hour) {
  const h = Math.floor(hour) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60);
  return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

// Sky/water light keyframes across the day; render.js lerps between them.
export const LIGHT_KEYS = [
  { hour: 5.5,  skyTop: '#3a4a7a', skyMid: '#c97b6a', skyLow: '#f2b879', sun: '#ffd9a0', sunY: 392, waterTop: '#7a6a8a', waterDeep: '#2c3558', hillFar: '#5a5a86', hillNear: '#3c4066', glow: 0.55 },
  { hour: 8.5,  skyTop: '#5f9fd8', skyMid: '#a8d4ec', skyLow: '#f6e3bc', sun: '#fff3c8', sunY: 190, waterTop: '#5f9db8', waterDeep: '#27506e', hillFar: '#7d9bb5', hillNear: '#4c6e86', glow: 0.35 },
  { hour: 13,   skyTop: '#4a90d9', skyMid: '#9fd0f0', skyLow: '#eaf6f4', sun: '#fffbe8', sunY: 105, waterTop: '#4f9db8', waterDeep: '#1f4d6e', hillFar: '#86a8bd', hillNear: '#527a92', glow: 0.25 },
  { hour: 17,   skyTop: '#5a7ec2', skyMid: '#e8a06a', skyLow: '#ffd98f', sun: '#ffdf9e', sunY: 300, waterTop: '#6a7fae', waterDeep: '#2a3a63', hillFar: '#6a6a96', hillNear: '#44466e', glow: 0.6 },
  { hour: 19,   skyTop: '#3d3a6e', skyMid: '#c95f6a', skyLow: '#ffb26a', sun: '#ffb26a', sunY: 418, waterTop: '#8a5f7e', waterDeep: '#26264e', hillFar: '#4e4472', hillNear: '#322e54', glow: 0.85 },
  { hour: 20.5, skyTop: '#1c2148', skyMid: '#4a3a6e', skyLow: '#a85f6a', sun: '#f2a56a', sunY: 452, waterTop: '#3e3a63', waterDeep: '#181c3e', hillFar: '#2e2c52', hillNear: '#1e1c3c', glow: 0.5 },
  { hour: 22.5, skyTop: '#0d1230', skyMid: '#1e2450', skyLow: '#3a3468', sun: '#e8ecff', sunY: 140, waterTop: '#232a52', waterDeep: '#0c102c', hillFar: '#1a1e40', hillNear: '#12142e', glow: 0.3 },
];

// Three gear tracks, three tiers each. Every upgrade changes how the next
// cast plays: reach, bite speed and rarity, or how much strain the line
// forgives before it snaps.
export const GEAR = {
  rod: {
    label: 'ROD', key: '1',
    tiers: [
      { name: 'Bamboo Pole',   price: 0,   reach: 0.60, note: 'short casts, honest bend' },
      { name: 'Willow Wand',   price: 180,  reach: 0.84, note: 'reaches the deep hole' },
      { name: 'Duskline Carbon', price: 520, reach: 1.0, note: 'full reach, soft tip' },
    ],
  },
  bait: {
    label: 'BAIT', key: '2',
    tiers: [
      { name: 'Garden Worms',  price: 0,   biteRate: 1.0,  rareBoost: 1.0, note: 'slow, common fish' },
      { name: 'Glow Grubs',    price: 150,  biteRate: 1.45, rareBoost: 1.6, note: 'faster bites, rarer fish' },
      { name: 'Moon Moths',    price: 440, biteRate: 1.9,  rareBoost: 2.6, note: 'the night fish notice' },
    ],
  },
  line: {
    label: 'LINE', key: '3',
    tiers: [
      { name: 'Hemp Twine',    price: 0,   snapAt: 92, reelSpeed: 1.0,  note: 'snaps if you bully it' },
      { name: 'Braided Silk',  price: 170,  snapAt: 97, reelSpeed: 1.25, note: 'forgives a hard surge' },
      { name: 'Silksteel',     price: 480, snapAt: 100, reelSpeed: 1.5, note: 'nearly unbreakable' },
    ],
  },
};

// Deterministic RNG (mulberry32) so ?seed= screenshot staging and tests
// replay the exact same lake every time.
export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
