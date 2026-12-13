// The lake's ten species. Each one owns a spot (zone), a time of day, a
// look for fish-art.js, and a way of fighting on the line: how hard it
// pulls, how its surges are timed, and how wide the hook window is.
// Names, colours and habits are original to Duskline.

export const SPECIES = [
  {
    id: 'ember-minnow', name: 'Ember Minnow', stars: 1,
    zones: ['shallows'], bands: ['dawn', 'day', 'dusk'], weight: 30,
    kg: [0.08, 0.35], coinsPerKg: 26, strength: 0.35,
    surgeEvery: [2.6, 4.2], surgePower: 0.5, hookWindow: 1.05,
    body: '#e8873a', belly: '#ffd9a8', fin: '#c95f2a', pattern: 'plain',
    depth: 0.30, tail: 'fork', blurb: 'A spark with fins. Barely a mouthful.',
  },
  {
    id: 'sunstripe-perch', name: 'Sunstripe Perch', stars: 2,
    zones: ['shallows', 'reeds'], bands: ['day', 'dusk'], weight: 24,
    kg: [0.4, 1.3], coinsPerKg: 30, strength: 0.55,
    surgeEvery: [2.2, 3.6], surgePower: 0.7, hookWindow: 0.95,
    body: '#d8a83a', belly: '#f6e3ae', fin: '#a86a2a', pattern: 'stripes',
    depth: 0.42, tail: 'fork', blurb: 'Wears the afternoon in bands.',
  },
  {
    id: 'reed-darter', name: 'Reed Darter', stars: 2,
    zones: ['reeds'], bands: ['dawn', 'day'], weight: 22,
    kg: [0.3, 0.9], coinsPerKg: 34, strength: 0.6,
    surgeEvery: [1.6, 2.8], surgePower: 0.85, hookWindow: 0.8,
    body: '#5fae6a', belly: '#d8eec2', fin: '#3a7d4a', pattern: 'stripes',
    depth: 0.26, tail: 'point', blurb: 'All dart, no patience.',
  },
  {
    id: 'mistfin-trout', name: 'Mistfin Trout', stars: 3,
    zones: ['deep', 'reeds'], bands: ['dawn'], weight: 13,
    kg: [0.8, 2.4], coinsPerKg: 44, strength: 0.8,
    surgeEvery: [2.0, 3.2], surgePower: 0.95, hookWindow: 0.85,
    body: '#8aa8b8', belly: '#eef4f2', fin: '#5f8296', pattern: 'spots',
    depth: 0.34, tail: 'fork', blurb: 'Only rises while the mist does.',
  },
  {
    id: 'copperback-carp', name: 'Copperback Carp', stars: 3,
    zones: ['reeds', 'deep'], bands: ['dusk', 'day'], weight: 15,
    kg: [1.6, 4.6], coinsPerKg: 32, strength: 1.05,
    surgeEvery: [3.0, 4.6], surgePower: 1.15, hookWindow: 0.95,
    body: '#b06a34', belly: '#eec27e', fin: '#7d4520', pattern: 'scales',
    depth: 0.46, tail: 'fan', blurb: 'Heavy, stubborn, worth the wait.',
  },
  {
    id: 'lantern-pike', name: 'Lantern Pike', stars: 4,
    zones: ['deep'], bands: ['dusk', 'night'], weight: 10,
    kg: [1.8, 4.2], coinsPerKg: 52, strength: 1.25,
    surgeEvery: [1.7, 2.9], surgePower: 1.35, hookWindow: 0.72,
    body: '#3e6e5e', belly: '#cfe8c8', fin: '#f2b84a', pattern: 'spots',
    depth: 0.28, tail: 'point', blurb: 'Its fins glow like dock lamps.',
  },
  {
    id: 'velvet-catfish', name: 'Velvet Catfish', stars: 4,
    zones: ['deep'], bands: ['night'], weight: 9,
    kg: [2.6, 6.8], coinsPerKg: 46, strength: 1.35,
    surgeEvery: [3.4, 5.2], surgePower: 1.25, hookWindow: 0.9,
    body: '#4a4468', belly: '#9a92b8', fin: '#332e4e', pattern: 'plain',
    depth: 0.40, tail: 'fan', whiskers: true,
    blurb: 'A slow shadow with whiskers.',
  },
  {
    id: 'glass-eel', name: 'Glass Eel', stars: 3,
    zones: ['reeds'], bands: ['night', 'dusk'], weight: 11,
    kg: [0.5, 1.6], coinsPerKg: 58, strength: 0.85,
    surgeEvery: [1.2, 2.2], surgePower: 1.1, hookWindow: 0.65,
    body: '#bfe0e2', belly: '#f2fbf8', fin: '#8fc4c8', pattern: 'glowline',
    depth: 0.18, tail: 'ribbon', blurb: 'You see through it; it sees you.',
  },
  {
    id: 'amber-koi', name: 'Amber Koi', stars: 4,
    zones: ['reeds', 'shallows'], bands: ['dusk'], weight: 4,
    kg: [1.2, 3.4], coinsPerKg: 74, strength: 0.95,
    surgeEvery: [2.4, 3.8], surgePower: 1.0, hookWindow: 0.8,
    body: '#f2f0e6', belly: '#ffffff', fin: '#e8873a', pattern: 'patches',
    depth: 0.44, tail: 'fan', blurb: 'Sunset, kept in a fish.',
  },
  {
    id: 'moonveil-koi', name: 'Moonveil Koi', stars: 5,
    zones: ['deep'], bands: ['night'], weight: 2.2,
    kg: [2.2, 5.4], coinsPerKg: 130, strength: 1.45,
    surgeEvery: [2.0, 3.4], surgePower: 1.5, hookWindow: 0.7,
    body: '#e8ecff', belly: '#ffffff', fin: '#aab8f2', pattern: 'glowline',
    depth: 0.42, tail: 'fan', glow: true,
    blurb: 'The lake keeps one secret. This is it.',
  },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

// Roll which fish takes the bait: only species awake in this zone at this
// hour compete, and better bait tilts the table toward the rare ones.
export function rollSpecies(rng, zoneId, band, rareBoost) {
  const pool = SPECIES.filter(
    (s) => s.zones.includes(zoneId) && s.bands.includes(band),
  );
  const table = pool.length ? pool : SPECIES.filter((s) => s.zones.includes(zoneId));
  let total = 0;
  const weights = table.map((s) => {
    const w = s.weight * (s.stars >= 4 ? rareBoost : 1);
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < table.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return table[i];
  }
  return table[table.length - 1];
}

// A caught fish: species plus a rolled weight and its coin value. Weight
// skews small (rng squared), so a near-max fish is a genuine event.
export function rollCatch(rng, species) {
  const t = rng() * rng() * 0.75 + rng() * 0.25;
  const kg = species.kg[0] + (species.kg[1] - species.kg[0]) * t;
  const rounded = Math.max(0.05, Math.round(kg * 100) / 100);
  return {
    speciesId: species.id,
    name: species.name,
    stars: species.stars,
    kg: rounded,
    coins: Math.max(2, Math.round(rounded * species.coinsPerKg)),
  };
}

export function starRow(stars) {
  return '★★★★★'.slice(0, stars) + '☆☆☆☆☆'.slice(0, 5 - stars);
}
