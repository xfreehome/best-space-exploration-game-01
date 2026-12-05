// STARLIGHT SURVEY — configuration.
//
// Every number the simulation and the renderer share lives here: the size of
// the sector, the seven worlds, Haven Ring station, the ship's handling and
// the costs of every action. Nothing in this file touches the DOM, so Node
// can import it straight for the logic tests.

export const WORLD = { w: 3200, h: 2000 };

export const CANVAS = { w: 1280, h: 720 };

export const SHIP = {
  radius: 10,
  // Acceleration while a thrust key is held, in px per second squared.
  thrust: 420,
  // The ship never goes faster than this, however long the burn.
  maxSpeed: 260,
  // Exponential velocity damping per second; this is what makes the ship
  // drift instead of stopping dead when the thrust stops.
  drag: 0.6,
  // Fuel burned per second of thrusting.
  fuelDrain: 1.0,
};

export const COSTS = {
  scanFuel: 5,
  harvestFuel: 3,
  harvestYield: 12,
  // A second scan of a world that is already charted still finds a little.
  rescanYield: 2,
  tradeMinerals: 2,
  tradeFuel: 10,
  repairMinerals: 5,
  repairHull: 25,
};

// A scan (or a harvest) works while the ship's surface distance to the
// planet is no more than this, in pixels.
export const SCAN_RANGE = 80;
export const HARVEST_RANGE = 80;

// What one asteroid impact takes off the hull, and how long the ship is
// untouchable afterwards (seconds).
export const ASTEROID_DAMAGE = 15;
export const INVULN_SECONDS = 2.0;

export const ASTEROID_COUNT = 26;
export const STAR_COUNT = 220;

// Asteroids never spawn or wrap to within this distance of the station.
export const STATION_CLEAR_RADIUS = 320;

export const STATION = {
  name: 'Haven Ring',
  x: 1600,
  y: 880,
  radius: 90,
  // Docking counts while the ship's centre is within this distance.
  dockRange: 130,
};

// The seven original worlds of the Virellan Reach. Positions are fixed so
// every run of the same seed plays the same sector; the simulation copies
// these objects and adds its own `surveyed` flag per run.
export const PLANETS = [
  {
    name: 'AURELIA',
    x: 650, y: 520, radius: 70,
    core: '#3f9e4d', glow: '#8fd694',
    blurb: 'Verdant garden world, rivers of green glass.',
    mineralYield: 10,
    harvestable: false,
  },
  {
    name: 'BOREAS',
    x: 2550, y: 480, radius: 60,
    core: '#7fc4e8', glow: '#d6f0ff',
    blurb: 'Ice world; auroras curl over frozen seas.',
    mineralYield: 8,
    harvestable: false,
  },
  {
    name: 'CINDRA',
    x: 2850, y: 1450, radius: 65,
    core: '#e8542f', glow: '#ffb347',
    blurb: 'Volcanic world, lava rivers under black glass.',
    mineralYield: 12,
    harvestable: true,
  },
  {
    name: 'THALOS',
    x: 1450, y: 1650, radius: 75,
    core: '#2f6fd0', glow: '#7fb8ff',
    blurb: 'Ocean world; one sea, no shore in sight.',
    mineralYield: 10,
    harvestable: false,
  },
  {
    name: 'VESKAR',
    x: 750, y: 1550, radius: 55,
    core: '#9c7a54', glow: '#d9b380',
    blurb: 'Rocky world, mineral-rich ridges.',
    mineralYield: 14,
    harvestable: true,
  },
  {
    name: 'LUMINA',
    x: 2050, y: 1050, radius: 50,
    core: '#9b6dd6', glow: '#d9b8ff',
    blurb: 'Crystal world; the ground hums with light.',
    mineralYield: 12,
    harvestable: false,
  },
  {
    name: 'NOCTIS',
    x: 1150, y: 320, radius: 58,
    core: '#4a4a6e', glow: '#9a9ac2',
    blurb: 'Shadow world, lit only by its own pale dust.',
    mineralYield: 8,
    harvestable: false,
  },
];
