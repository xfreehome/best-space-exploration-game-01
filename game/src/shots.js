// Staged screenshot scenes for STARLIGHT SURVEY.
// Each scene plays the REAL world forward with stepWorld and a scripted
// autopilot — no hand-edited numbers, no faked log text. Deterministic for a
// given seed (only the world's seeded RNG is used).
import { createWorld, stepWorld, nearestPlanet, dockedAtStation } from './world.js';
import { STATION } from './config.js';

// Nearest planet that has not been surveyed yet (or null when all are done).
function nearestUnsurveyed(state) {
  let best = null;
  let bestDist = Infinity;
  for (const p of state.planets) {
    if (p.surveyed) continue;
    const dx = p.x - state.ship.x;
    const dy = p.y - state.ship.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

// Proportional steering: thrust on each axis until the ship's velocity
// matches a desired velocity toward the target (fast far away, gentle close
// in, so the ship settles instead of oscillating past the planet).
function steerInput(state, tx, ty) {
  const ship = state.ship;
  const dx = tx - ship.x;
  const dy = ty - ship.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const input = { up: false, down: false, left: false, right: false };
  if (dist < 50) return input;
  const speed = Math.min(240, Math.max(60, dist * 0.9));
  const wantVx = (dx / dist) * speed;
  const wantVy = (dy / dist) * speed;
  if (ship.vx < wantVx - 15) input.right = true;
  else if (ship.vx > wantVx + 15) input.left = true;
  if (ship.vy < wantVy - 15) input.down = true;
  else if (ship.vy > wantVy + 15) input.up = true;
  return input;
}

function blankInput() {
  return {
    up: false, down: false, left: false, right: false,
    scanPressed: false, harvestPressed: false, tradePressed: false,
    repairPressed: false, restartPressed: false, pausePressed: false,
    startPressed: false, clickTarget: null, clearNav: false,
  };
}

// Autopilot loop: visit unsurveyed planets and scan them, detouring to Haven
// Ring to trade minerals for fuel (and repair) whenever fuel runs low.
// Stops when goalFn(state) is true, the ship is lost, or maxSteps run out.
function runAutopilot(state, goalFn, maxSteps) {
  const dt = 1 / 60;
  for (let i = 0; i < maxSteps; i++) {
    if (goalFn(state)) break;
    if (state.screen !== 'play') break;
    const input = blankInput();

    if (dockedAtStation(state)) {
      // At the station: top up fuel, repair a battered hull, then leave.
      if (state.fuel < 80 && state.minerals >= 2) input.tradePressed = true;
      else if (state.hull < 60 && state.minerals >= 5) input.repairPressed = true;
      else {
        const target = nearestUnsurveyed(state);
        if (target) Object.assign(input, steerInput(state, target.x, target.y));
      }
    } else if (state.fuel < 30) {
      Object.assign(input, steerInput(state, STATION.x, STATION.y));
    } else {
      const target = nearestUnsurveyed(state);
      if (!target) break;
      const near = nearestPlanet(state);
      const surfaceDist = near && near.planet === target ? near.dist : Infinity;
      if (surfaceDist <= 80) {
        input.scanPressed = true;
        // Harvest once at mineral-rich worlds while we are here.
        if (target.harvestable && state.stats.harvests < 2) input.harvestPressed = true;
      } else {
        Object.assign(input, steerInput(state, target.x, target.y));
      }
    }

    stepWorld(state, input, dt);
  }
}

export function stageShot(name, seed = 1) {
  let state = createWorld(seed);

  if (name === 'title') {
    return state;
  }

  if (name === 'survey') {
    stepWorld(state, { startPressed: true }, 1 / 60);
    runAutopilot(state, (s) => s.surveyedCount >= 3, 60 * 400);
    // Let the ship settle near the third planet for a clean frame.
    for (let i = 0; i < 45; i++) stepWorld(state, blankInput(), 1 / 60);
    return state;
  }

  if (name === 'victory') {
    let currentSeed = seed;
    for (let attempt = 0; attempt < 3; attempt++) {
      state = createWorld(currentSeed);
      stepWorld(state, { startPressed: true }, 1 / 60);
      runAutopilot(state, (s) => s.screen === 'victory', 60 * 600);
      if (state.screen === 'victory') return state;
      currentSeed += 1;
    }
    return state;
  }

  if (name === 'stranded') {
    stepWorld(state, { startPressed: true }, 1 / 60);
    // Drain the tank by holding thrust until the ship strands.
    for (let i = 0; i < 60 * 250; i++) {
      if (state.screen === 'stranded') break;
      stepWorld(state, { ...blankInput(), up: true }, 1 / 60);
    }
    return state;
  }

  return state;
}
