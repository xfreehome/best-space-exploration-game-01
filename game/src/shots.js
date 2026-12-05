// STARLIGHT SURVEY — staged screenshot scenes.
//
// The four shots the dossier shows are not hand-placed states: each is a
// real world played forward by a scripted autopilot, using the same
// stepWorld the player drives, so the screenshots show the game as it
// actually plays. `stageShot(name, seed)` returns the world to draw.

import { createWorld, stepWorld, nearestPlanet } from './world.js';

const DT = 1 / 60;

function blankInput() {
  return {
    up: false, down: false, left: false, right: false,
    scanPressed: false, harvestPressed: false, tradePressed: false,
    repairPressed: false, restartPressed: false, pausePressed: false,
    startPressed: false, clickTarget: null, clearNav: false,
  };
}

function launch(w) {
  stepWorld(w, { ...blankInput(), startPressed: true }, DT);
}

// One frame of the survey autopilot: fly to the nearest uncharted world,
// hold off a little from its surface, and scan once in range.
function surveyInput(w) {
  const input = blankInput();
  let target = null;
  let best = Infinity;
  for (const p of w.planets) {
    if (p.surveyed) continue;
    const d = Math.hypot(w.ship.x - p.x, w.ship.y - p.y);
    if (d < best) {
      best = d;
      target = p;
    }
  }
  if (!target) return input;
  const surface = best - target.radius;
  if (surface <= 60) {
    input.scanPressed = true;
    return input;
  }
  // Aim at a standoff point just off the surface, on the ship's side, so
  // the ship parks in scan range instead of flying into the planet.
  const ux = (w.ship.x - target.x) / best;
  const uy = (w.ship.y - target.y) / best;
  const stand = target.radius + 50;
  input.clickTarget = { x: target.x + ux * stand, y: target.y + uy * stand };
  return input;
}

function stageSurvey(w, count) {
  let guard = 0;
  while (w.surveyedCount < count && w.screen === 'play' && guard < 12000) {
    stepWorld(w, surveyInput(w), DT);
    guard += 1;
  }
  return w;
}

// Burn straight up and left until the tanks are dry, far from the station.
function stageStranded(w) {
  let guard = 0;
  while (w.screen === 'play' && guard < 20000) {
    stepWorld(w, { ...blankInput(), up: true, left: true }, DT);
    guard += 1;
  }
  return w;
}

export function stageShot(name, seed) {
  const w = createWorld(seed);
  if (name === 'title') return w;
  launch(w);
  if (name === 'survey') return stageSurvey(w, 3);
  if (name === 'victory') return stageSurvey(w, 7);
  if (name === 'stranded') return stageStranded(w);
  throw new Error(`unknown shot: ${name}`);
}
