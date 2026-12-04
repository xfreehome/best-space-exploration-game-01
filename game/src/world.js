
import {
  CANVAS_W,
  CANVAS_H,
  WORLD_W,
  WORLD_H,
  SHIP,
  FUEL_START,
  HULL_START,
  SCAN_COST,
  RESCAN_COST,
  HARVEST_COST,
  HARVEST_YIELD,
  TRADE_RATE,
  REPAIR_RATE,
  PLANETS,
  STATION,
  ASTEROID_COUNT,
  WIN_SURVEYS
} from './config.js';
import { mulberry32, range, pick } from './random.js';

export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const mStr = String(mins).padStart(2, '0');
  const sStr = String(secs).padStart(2, '0');
  return `${mStr}:${sStr}`;
}

// True when (x, y) is far enough from Haven Ring that an asteroid there can
// never drift into a ship sitting at the station.
function clearOfStation(x, y) {
  const dx = x - STATION.x;
  const dy = y - STATION.y;
  return Math.sqrt(dx * dx + dy * dy) > 320;
}

export function addLog(state, text) {
  const timeStr = formatTime(state.time);
  state.log.unshift({ t: state.time, text: `[${timeStr}] ${text}` });
  if (state.log.length > 40) {
    state.log.pop();
  }
}

export function createWorld(seed = 1) {
  const rng = mulberry32(seed);

  const planets = PLANETS.map((p) => ({
    ...p,
    surveyed: false,
    scannedCount: 0
  }));

  // Generate asteroids drifting in the middle band (y 850-1150), kept clear of
  // Haven Ring so the ship is never hit while sitting at the station.
  const asteroids = [];
  for (let i = 0; i < ASTEROID_COUNT; i++) {
    let ax = range(rng, 200, WORLD_W - 200);
    let ay = range(rng, 850, 1150);
    for (let tries = 0; tries < 12 && !clearOfStation(ax, ay); tries++) {
      ax = range(rng, 200, WORLD_W - 200);
      ay = range(rng, 850, 1150);
    }
    const angle = range(rng, 0, Math.PI * 2);
    const speed = range(rng, 15, 45);
    const r = range(rng, 10, 22);
    asteroids.push({
      x: ax,
      y: ay,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: r,
      seed: Math.floor(rng() * 10000)
    });
  }

  // Generate background stars
  const stars = [];
  for (let i = 0; i < 220; i++) {
    stars.push({
      x: range(rng, 0, WORLD_W),
      y: range(rng, 0, WORLD_H),
      layer: rng() > 0.5 ? 1 : 2,
      size: range(rng, 0.8, 2.2),
      tw: range(rng, 0, Math.PI * 2)
    });
  }

  // Generate nebula color blobs
  const nebulas = [];
  const nebulaColors = ['#1e1b4b', '#31103f', '#0f172a', '#172554', '#2e1065'];
  for (let i = 0; i < 9; i++) {
    nebulas.push({
      x: range(rng, 200, WORLD_W - 200),
      y: range(rng, 200, WORLD_H - 200),
      r: range(rng, 350, 650),
      color: pick(rng, nebulaColors)
    });
  }

  const startX = STATION.x;
  const startY = STATION.y;

  const state = {
    seed: seed,
    time: 0,
    screen: 'title', // 'title' | 'play' | 'victory' | 'stranded' | 'destroyed'
    paused: false,
    ship: {
      x: startX,
      y: startY - 70, // start just above station
      vx: 0,
      vy: 0,
      angle: -Math.PI / 2 // facing up
    },
    fuel: FUEL_START,
    minerals: 10, // starting emergency minerals for first trade if needed
    hull: HULL_START,
    surveyedCount: 0,
    planets: planets,
    asteroids: asteroids,
    stars: stars,
    nebulas: nebulas,
    log: [],
    navTarget: null,
    harvestCooldown: 0,
    invulnerableUntil: 0,
    stats: {
      scans: 0,
      harvests: 0,
      hits: 0,
      trades: 0,
      repairs: 0
    },
    events: []
  };

  addLog(state, 'System initialized. Haven Ring beacon detected at sector center.');
  return state;
}

export function nearestPlanet(state) {
  let closest = null;
  let minDist = Infinity;
  for (const p of state.planets) {
    const dx = p.x - state.ship.x;
    const dy = p.y - state.ship.y;
    const dist = Math.sqrt(dx * dx + dy * dy) - p.radius;
    if (dist < minDist) {
      minDist = dist;
      closest = p;
    }
  }
  return closest ? { planet: closest, dist: minDist } : null;
}

export function dockedAtStation(state) {
  const dx = STATION.x - state.ship.x;
  const dy = STATION.y - state.ship.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist <= STATION.radius + 40;
}

export function surveyPlanet(state, planet) {
  const isFirst = !planet.surveyed;
  const cost = isFirst ? SCAN_COST : RESCAN_COST;

  if (state.fuel < cost) {
    addLog(state, `Insufficient fuel to scan ${planet.name} (Requires ${cost}).`);
    return;
  }

  state.fuel = Math.max(0, state.fuel - cost);
  planet.scannedCount++;
  state.stats.scans++;
  state.events.push('scan');

  if (isFirst) {
    planet.surveyed = true;
    state.surveyedCount++;
    addLog(state, `Surveyed ${planet.name} — ${planet.surveyText}`);
    state.minerals += planet.mineralYield;
    addLog(state, `Extracted ${planet.mineralYield} mineral samples from ${planet.name}.`);

    if (state.surveyedCount >= WIN_SURVEYS) {
      state.screen = 'victory';
      state.events.push('victory');
      addLog(state, `SUCCESS! All ${WIN_SURVEYS} worlds surveyed. Sector exploration complete!`);
    }
  } else {
    addLog(state, `Re-scanned ${planet.name} (Scan data updated).`);
  }
}

export function harvestAt(state, planet) {
  if (!planet.harvestable) {
    addLog(state, `${planet.name} has no harvestable surface mineral deposits.`);
    return;
  }
  if (state.harvestCooldown > 0) {
    return;
  }
  if (state.fuel < HARVEST_COST) {
    addLog(state, `Insufficient fuel to harvest ${planet.name} (Requires ${HARVEST_COST}).`);
    return;
  }

  state.fuel = Math.max(0, state.fuel - HARVEST_COST);
  state.minerals += HARVEST_YIELD;
  state.harvestCooldown = 2.0;
  state.stats.harvests++;
  state.events.push('harvest');
  addLog(state, `Harvested ${HARVEST_YIELD} minerals at ${planet.name}.`);
}

export function stepWorld(state, input, dt) {
  dt = Math.min(dt, 0.05);
  state.events = [];

  // Title screen handling
  if (state.screen === 'title') {
    if (input.startPressed || (input.clickTarget && !input.clearNav)) {
      state.screen = 'play';
      state.events.push('click');
    }
    return;
  }

  // End states handling (victory, stranded, destroyed)
  if (state.screen === 'victory' || state.screen === 'stranded' || state.screen === 'destroyed') {
    if (input.restartPressed) {
      const fresh = createWorld(state.seed);
      fresh.screen = 'play';
      Object.assign(state, fresh);
      state.events.push('click');
    }
    return;
  }

  // Pause toggle
  if (input.pausePressed) {
    state.paused = !state.paused;
    state.events.push('click');
  }

  if (state.paused) {
    return;
  }

  if (input.restartPressed) {
    const fresh = createWorld(state.seed);
    fresh.screen = 'play';
    Object.assign(state, fresh);
    state.events.push('click');
    return;
  }

  // Cooldowns and timers
  if (state.harvestCooldown > 0) {
    state.harvestCooldown = Math.max(0, state.harvestCooldown - dt);
  }
  if (state.invulnerableUntil > 0) {
    state.invulnerableUntil = Math.max(0, state.invulnerableUntil - dt);
  }

  state.time += dt;

  // Nav Target Handling
  if (input.clearNav) {
    state.navTarget = null;
  } else if (input.clickTarget) {
    state.navTarget = { x: input.clickTarget.x, y: input.clickTarget.y };
    state.events.push('click');
  }

  // Ship Physics & Controls
  const ship = state.ship;
  let isThrusting = false;
  let thrustX = 0;
  let thrustY = 0;

  // Manual Directional Inputs
  if (input.up) {
    thrustY -= 1;
  }
  if (input.down) {
    thrustY += 1;
  }
  if (input.left) {
    thrustX -= 1;
  }
  if (input.right) {
    thrustX += 1;
  }

  if (thrustX !== 0 || thrustY !== 0) {
    const len = Math.sqrt(thrustX * thrustX + thrustY * thrustY);
    thrustX /= len;
    thrustY /= len;
    ship.vx += thrustX * SHIP.thrust * dt;
    ship.vy += thrustY * SHIP.thrust * dt;
    ship.angle = Math.atan2(thrustY, thrustX);
    isThrusting = true;
  } else if (state.navTarget) {
    // Autopilot Steering
    const dx = state.navTarget.x - ship.x;
    const dy = state.navTarget.y - ship.y;
    const distToNav = Math.sqrt(dx * dx + dy * dy);

    if (distToNav < SHIP.autopilotStopRadius) {
      state.navTarget = null; // Reached target
    } else {
      const nx = dx / distToNav;
      const ny = dy / distToNav;
      ship.vx += nx * SHIP.thrust * dt;
      ship.vy += ny * SHIP.thrust * dt;
      ship.angle = Math.atan2(ny, nx);
      isThrusting = true;
    }
  }

  // Fuel drain from thrust
  if (isThrusting) {
    state.fuel = Math.max(0, state.fuel - 0.9 * dt);
  }

  // Drag / friction
  const speed = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
  if (speed > 0) {
    const drop = speed * SHIP.drag * dt;
    const newSpeed = Math.max(0, speed - drop);
    ship.vx = (ship.vx / speed) * newSpeed;
    ship.vy = (ship.vy / speed) * newSpeed;
  }

  // Cap max speed
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  // Update ship position (clamped to world bounds)
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(SHIP.radius, Math.min(WORLD_W - SHIP.radius, ship.x));
  ship.y = Math.max(SHIP.radius, Math.min(WORLD_H - SHIP.radius, ship.y));

  // Asteroid Movement & Collision
  for (const ast of state.asteroids) {
    ast.x += ast.vx * dt;
    ast.y += ast.vy * dt;

    // Wrap around world edges for asteroids (kept clear of Haven Ring)
    if (ast.x < -100) ast.x = WORLD_W + 100;
    if (ast.x > WORLD_W + 100) ast.x = -100;
    if (ast.y < -100) ast.y = WORLD_H + 100;
    if (ast.y > WORLD_H + 100) ast.y = -100;
    if (!clearOfStation(ast.x, ast.y)) {
      ast.y = ast.y < STATION.y ? STATION.y - 340 : STATION.y + 340;
    }

    // Check collision with ship
    const dx = ast.x - ship.x;
    const dy = ast.y - ship.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const minDist = SHIP.radius + ast.r;

    if (dist < minDist && state.invulnerableUntil <= 0) {
      state.hull = Math.max(0, state.hull - 15);
      state.invulnerableUntil = 2.0;
      state.stats.hits++;
      state.events.push('hit');
      addLog(state, `COLLISION! Asteroid impact! Hull integrity at ${Math.round(state.hull)}%.`);

      // Bounce ship and asteroid
      const nx = dx / (dist || 1);
      const ny = dy / (dist || 1);
      ship.vx = -nx * 180;
      ship.vy = -ny * 180;
      ast.vx = nx * 120;
      ast.vy = ny * 120;

      if (state.hull <= 0) {
        state.screen = 'destroyed';
        addLog(state, 'CATASTROPHIC FAILURE: Ship hull destroyed.');
        return;
      }
    }
  }

  // Station Actions (Trade & Repair)
  const isDocked = dockedAtStation(state);
  if (isDocked) {
    if (input.tradePressed) {
      if (state.minerals >= TRADE_RATE.minerals) {
        state.minerals -= TRADE_RATE.minerals;
        state.fuel = Math.min(100, state.fuel + TRADE_RATE.fuel);
        state.stats.trades++;
        state.events.push('trade');
        addLog(state, `Traded ${TRADE_RATE.minerals} minerals for ${TRADE_RATE.fuel} fuel at Haven Ring.`);
      } else {
        addLog(state, `Need at least ${TRADE_RATE.minerals} minerals to trade for fuel.`);
      }
    }
    if (input.repairPressed) {
      if (state.minerals >= REPAIR_RATE.minerals && state.hull < 100) {
        state.minerals -= REPAIR_RATE.minerals;
        state.hull = Math.min(100, state.hull + REPAIR_RATE.hull);
        state.stats.repairs++;
        state.events.push('repair');
        addLog(state, `Repaired ${REPAIR_RATE.hull}% hull using ${REPAIR_RATE.minerals} minerals at Haven Ring.`);
      } else if (state.hull >= 100) {
        addLog(state, `Hull is already at maximum integrity.`);
      } else {
        addLog(state, `Need at least ${REPAIR_RATE.minerals} minerals for hull repairs.`);
      }
    }
  }

  // Planet Actions (Scan & Harvest)
  const nearest = nearestPlanet(state);
  if (nearest) {
    const { planet, dist } = nearest;
    if (input.scanPressed && dist <= 90) {
      surveyPlanet(state, planet);
    }
    if (input.harvestPressed && dist <= 70) {
      harvestAt(state, planet);
    }
  }

  // Fuel Check for Stranded State
  if (state.fuel <= 0 && !isDocked) {
    state.fuel = 0;
    state.screen = 'stranded';
    state.events.push('stranded');
    addLog(state, 'CRITICAL: Fuel reserves exhausted while away from station. Ship stranded.');
  }
}

export function stateSnapshot(state) {
  const clean = {
    seed: state.seed,
    time: Math.round(state.time * 1000) / 1000,
    screen: state.screen,
    paused: state.paused,
    ship: {
      x: Math.round(state.ship.x * 1000) / 1000,
      y: Math.round(state.ship.y * 1000) / 1000,
      vx: Math.round(state.ship.vx * 1000) / 1000,
      vy: Math.round(state.ship.vy * 1000) / 1000,
      angle: Math.round(state.ship.angle * 1000) / 1000
    },
    fuel: Math.round(state.fuel * 1000) / 1000,
    minerals: state.minerals,
    hull: Math.round(state.hull * 1000) / 1000,
    surveyedCount: state.surveyedCount,
    planets: state.planets.map((p) => ({
      id: p.id,
      surveyed: p.surveyed,
      scannedCount: p.scannedCount
    })),
    navTarget: state.navTarget
      ? {
          x: Math.round(state.navTarget.x * 1000) / 1000,
          y: Math.round(state.navTarget.y * 1000) / 1000
        }
      : null
  };
  return JSON.stringify(clean);
}
