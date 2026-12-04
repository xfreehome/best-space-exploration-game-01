
export const CANVAS_W = 1280;
export const CANVAS_H = 720;
export const WORLD_W = 3200;
export const WORLD_H = 2000;

export const SHIP = {
  radius: 14,
  thrust: 260,
  maxSpeed: 320,
  drag: 0.12,
  autopilotSlowRadius: 60,
  autopilotStopRadius: 40
};

export const FUEL_START = 100;
export const HULL_START = 100;
export const SCAN_COST = 5;
export const RESCAN_COST = 2;
export const HARVEST_COST = 3;
export const HARVEST_YIELD = 12;

export const TRADE_RATE = { minerals: 2, fuel: 10 };
export const REPAIR_RATE = { minerals: 5, hull: 25 };

export const PLANETS = [
  {
    id: 'aurelia',
    name: 'AURELIA',
    kind: 'verdant',
    x: 500,
    y: 420,
    radius: 70,
    color: '#4ade80',
    dark: '#166534',
    accent: '#bbf7d0',
    surveyText: 'Rich biosphere with sprawling bioluminescent flora and calm shallow seas.',
    mineralYield: 8,
    harvestable: false
  },
  {
    id: 'boreas',
    name: 'BOREAS',
    kind: 'ice',
    x: 1150,
    y: 300,
    radius: 62,
    color: '#38bdf8',
    dark: '#0369a1',
    accent: '#e0f2fe',
    surveyText: 'Glacial crust hiding subterranean thermal vents and rare cryogenic isotopes.',
    mineralYield: 8,
    harvestable: false
  },
  {
    id: 'cindra',
    name: 'CINDRA',
    kind: 'volcanic',
    x: 1900,
    y: 380,
    radius: 58,
    color: '#f97316',
    dark: '#c2410c',
    accent: '#fed7aa',
    surveyText: 'Active magma flows and unstable crust dripping with dense heavy metals.',
    mineralYield: 14,
    harvestable: true
  },
  {
    id: 'thalos',
    name: 'THALOS',
    kind: 'ocean',
    x: 2600,
    y: 500,
    radius: 74,
    color: '#2563eb',
    dark: '#1e40af',
    accent: '#93c5fd',
    surveyText: 'Global deepwater ocean with high salinity and serene atmospheric pressure.',
    mineralYield: 8,
    harvestable: false
  },
  {
    id: 'veskar',
    name: 'VESKAR',
    kind: 'rocky',
    x: 700,
    y: 1300,
    radius: 54,
    color: '#a855f7',
    dark: '#7e22ce',
    accent: '#e9d5ff',
    surveyText: 'Barren rocky wasteland packed with easily accessible mineral veins.',
    mineralYield: 18,
    harvestable: true
  },
  {
    id: 'lumina',
    name: 'LUMINA',
    kind: 'crystal',
    x: 1750,
    y: 1450,
    radius: 60,
    color: '#ec4899',
    dark: '#be185d',
    accent: '#fbcfe8',
    surveyText: 'Singing crystal spires resonating with unknown harmonic frequencies.',
    mineralYield: 8,
    harvestable: false
  },
  {
    id: 'noctis',
    name: 'NOCTIS',
    kind: 'shadow',
    x: 2750,
    y: 1500,
    radius: 66,
    color: '#64748b',
    dark: '#334155',
    accent: '#cbd5e1',
    surveyText: 'Tidally locked twilight world shrouded in perpetual heavy mist and dust.',
    mineralYield: 8,
    harvestable: false
  }
];

export const STATION = {
  name: 'Haven Ring',
  x: 1600,
  y: 950,
  radius: 46
};

export const ASTEROID_COUNT = 26;
export const WIN_SURVEYS = 7;

export const TITLE_HELP_LINES = [
  "PILOT CONTROLS: WASD / Arrow Keys to thrust & steer",
  "AUTOPILOT: Click anywhere on starmap to set nav target (click again to clear)",
  "SURVEY PLANETS: Press E when close to scan (costs fuel, reveals planet data)",
  "HARVEST: Press F near Veskar or Cindra to mine extra minerals",
  "STATION DOCKING: Visit Haven Ring to trade minerals for fuel (T) and repair hull (Y)",
  "OBJECTIVE: Survey all 7 worlds (7/7) before fuel runs out or hull fails",
  "CONTROLS: P = Pause, M = Mute, R = Restart | Press ENTER or CLICK to launch"
];
