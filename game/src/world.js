// STARLIGHT SURVEY — the simulation.
//
// The whole game that is not drawing or listening: physics, scanning,
// harvesting, trading, asteroids, winning and losing, and the discovery log.
// No DOM here, so Node can import it for the logic tests and the browser
// can drive the very same code every frame.
//
// A world is a plain object. `createWorld(seed)` builds one; `stepWorld`
// advances it by one frame from an input snapshot; the rest of the exports
// are the verbs the UI and the tests use.

import {
  WORLD,
  SHIP,
  COSTS,
  SCAN_RANGE,
  HARVEST_RANGE,
  ASTEROID_DAMAGE,
  INVULN_SECONDS,
  ASTEROID_COUNT,
  STAR_COUNT,
  STATION_CLEAR_RADIUS,
  STATION,
  PLANETS,
} from './config.js';
import { mulberry32, range } from './random.js';

// ---------------------------------------------------------------- helpers

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

// "mm:ss" for the mission clock and the log.
export function formatTime(t) {
  const s = Math.max(0, Math.floor(t));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function addLog(w, text) {
  w.log.push({ t: w.time, text });
  if (w.log.length > 40) w.log.shift();
}

// ---------------------------------------------------------------- creation

export function createWorld(seed) {
  const rng = mulberry32(seed);

  // The sector's worlds, copied so one run's surveys never leak into the
  // shared configuration (or into another run).
  const planets = PLANETS.map((p) => ({ ...p, surveyed: false }));

  const stars = [];
  for (let i = 0; i < STAR_COUNT; i++) {
    stars.push({
      x: rng() * WORLD.w,
      y: rng() * WORLD.h,
      r: 0.5 + rng() * 1.3,
      phase: rng() * Math.PI * 2,
    });
  }

  // Rocks drift through the sector. None starts inside the station's
  // cleared zone, and each carries its own jagged outline (a ring of
  // radii the renderer draws), so no two rocks look alike.
  const asteroids = [];
  while (asteroids.length < ASTEROID_COUNT) {
    const x = rng() * WORLD.w;
    const y = rng() * WORLD.h;
    if (Math.hypot(x - STATION.x, y - STATION.y) < STATION_CLEAR_RADIUS) continue;
    const heading = rng() * Math.PI * 2;
    const speed = range(rng, 20, 60);
    const peaks = [];
    for (let i = 0; i < 8; i++) peaks.push(range(rng, 0.75, 1.15));
    asteroids.push({
      x,
      y,
      vx: Math.cos(heading) * speed,
      vy: Math.sin(heading) * speed,
      r: range(rng, 8, 16),
      rot: rng() * Math.PI * 2,
      spin: range(rng, -0.6, 0.6),
      peaks,
    });
  }

  return {
    seed,
    planets,
    asteroids,
    stars,
    ship: { x: STATION.x, y: STATION.y, vx: 0, vy: 0 },
    fuel: 100,
    hull: 100,
    minerals: 0,
    surveyedCount: 0,
    screen: 'title',
    time: 0,
    log: [],
    stats: { hits: 0, harvests: 0, scans: 0 },
    navTarget: null,
    invuln: 0,
    endReason: null,
  };
}

// ---------------------------------------------------------------- queries

// The closest world to the ship and its surface distance (centre distance
// minus the planet's radius). A scan reaches while this is at most
// SCAN_RANGE.
export function nearestPlanet(w) {
  let best = null;
  let bestDist = Infinity;
  for (const p of w.planets) {
    const d = Math.hypot(w.ship.x - p.x, w.ship.y - p.y) - p.radius;
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return { planet: best, dist: bestDist };
}

export function dockedAtStation(w) {
  return Math.hypot(w.ship.x - STATION.x, w.ship.y - STATION.y) <= STATION.dockRange;
}

// A deterministic fingerprint of the whole state, for the determinism test
// and for anyone replaying a run: same seed plus same inputs, same string.
export function stateSnapshot(w) {
  const r2 = (v) => Math.round(v * 100) / 100;
  const r3 = (v) => Math.round(v * 1000) / 1000;
  return JSON.stringify({
    seed: w.seed,
    time: r3(w.time),
    fuel: r2(w.fuel),
    hull: w.hull,
    minerals: w.minerals,
    surveyed: w.surveyedCount,
    screen: w.screen,
    ship: { x: r2(w.ship.x), y: r2(w.ship.y), vx: r2(w.ship.vx), vy: r2(w.ship.vy) },
    planets: w.planets.map((p) => (p.surveyed ? 1 : 0)),
    asteroids: w.asteroids.map((a) => [r2(a.x), r2(a.y), r2(a.vx), r2(a.vy)]),
    stats: w.stats,
    logLen: w.log.length,
  });
}

// ---------------------------------------------------------------- verbs

// Chart a world for the first time: it counts toward the win, pays its
// mineral yield, and finishes the mission at seven.
export function surveyPlanet(w, p) {
  if (p.surveyed) return false;
  p.surveyed = true;
  w.surveyedCount += 1;
  w.minerals += p.mineralYield;
  w.stats.scans += 1;
  addLog(w, `Surveyed ${p.name} (+${p.mineralYield} minerals).`);
  if (w.surveyedCount >= w.planets.length) {
    w.screen = 'victory';
    w.endReason = 'win';
    addLog(w, 'Mission complete: all seven worlds surveyed.');
  }
  return true;
}

// Pull minerals off a mineral-rich world. Costs fuel; only works close in.
export function harvestAt(w, planet) {
  if (!planet.harvestable) return false;
  if (w.fuel < COSTS.harvestFuel) return false;
  const d = Math.hypot(w.ship.x - planet.x, w.ship.y - planet.y) - planet.radius;
  if (d > HARVEST_RANGE) return false;
  w.fuel -= COSTS.harvestFuel;
  w.minerals += COSTS.harvestYield;
  w.stats.harvests += 1;
  addLog(w, `Harvested ${COSTS.harvestYield} minerals at ${planet.name}.`);
  return true;
}

// ---------------------------------------------------------------- steering

// The autopilot's steering: a proportional controller that aims the ship at
// a point, asking for the velocity that would arrive gently, and turning the
// gap between that and the current velocity into acceleration. It is what
// the mouse nav target uses, and what the staged screenshots fly with.
function steerAccel(w) {
  const t = w.navTarget;
  if (!t) return { ax: 0, ay: 0 };
  const dx = t.x - w.ship.x;
  const dy = t.y - w.ship.y;
  const d = Math.hypot(dx, dy);
  if (d < 24) {
    w.navTarget = null;
    return { ax: 0, ay: 0 };
  }
  const want = Math.min(SHIP.maxSpeed, d * 0.9);
  const dvx = (dx / d) * want - w.ship.vx;
  const dvy = (dy / d) * want - w.ship.vy;
  return {
    ax: clamp(dvx * 2, -SHIP.thrust, SHIP.thrust),
    ay: clamp(dvy * 2, -SHIP.thrust, SHIP.thrust),
  };
}

// ---------------------------------------------------------------- stepping

// Advance the world one frame. `input` is a snapshot for this frame:
//   up/down/left/right — thrust keys held
//   scanPressed, harvestPressed, tradePressed, repairPressed,
//   restartPressed, pausePressed, startPressed — edge-triggered actions
//   clickTarget — a world point the player just clicked, or null
//   clearNav — the player clicked while a nav target was set
export function stepWorld(w, input, dt) {
  // Restart always works, from any screen.
  if (input.restartPressed) {
    const fresh = createWorld(w.seed);
    for (const k of Object.keys(fresh)) w[k] = fresh[k];
    return;
  }

  if (w.screen === 'title') {
    if (input.startPressed) {
      w.screen = 'play';
      addLog(w, 'Launch from Haven Ring. Survey all seven worlds.');
    }
    return;
  }

  if (w.screen === 'victory' || w.screen === 'stranded') return;

  if (w.screen === 'paused') {
    if (input.pausePressed) w.screen = 'play';
    return;
  }

  // ---- play ----
  if (input.pausePressed) {
    w.screen = 'paused';
    return;
  }

  if (input.clearNav) w.navTarget = null;
  if (input.clickTarget) w.navTarget = { x: input.clickTarget.x, y: input.clickTarget.y };

  // Thrust: the player's keys win; otherwise the autopilot steers.
  let ax = 0;
  let ay = 0;
  const manual = input.up || input.down || input.left || input.right;
  if (manual) {
    if (input.up) ay -= SHIP.thrust;
    if (input.down) ay += SHIP.thrust;
    if (input.left) ax -= SHIP.thrust;
    if (input.right) ax += SHIP.thrust;
  } else {
    const s = steerAccel(w);
    ax = s.ax;
    ay = s.ay;
  }
  const thrusting = Math.abs(ax) > 1 || Math.abs(ay) > 1;

  w.ship.vx += ax * dt;
  w.ship.vy += ay * dt;
  const damp = Math.exp(-SHIP.drag * dt);
  w.ship.vx *= damp;
  w.ship.vy *= damp;
  const speed = Math.hypot(w.ship.vx, w.ship.vy);
  if (speed > SHIP.maxSpeed) {
    w.ship.vx *= SHIP.maxSpeed / speed;
    w.ship.vy *= SHIP.maxSpeed / speed;
  }
  w.ship.x += w.ship.vx * dt;
  w.ship.y += w.ship.vy * dt;
  if (w.ship.x < 0) { w.ship.x = 0; w.ship.vx = 0; }
  if (w.ship.x > WORLD.w) { w.ship.x = WORLD.w; w.ship.vx = 0; }
  if (w.ship.y < 0) { w.ship.y = 0; w.ship.vy = 0; }
  if (w.ship.y > WORLD.h) { w.ship.y = WORLD.h; w.ship.vy = 0; }

  if (thrusting) w.fuel -= SHIP.fuelDrain * dt;
  w.time += dt;

  // Out of fuel away from the station: adrift, mission over.
  if (w.fuel <= 0) {
    w.fuel = 0;
    if (!dockedAtStation(w)) {
      w.screen = 'stranded';
      w.endReason = 'fuel';
      addLog(w, 'Out of fuel, adrift in the Reach.');
      return;
    }
  }

  // Scan: a first scan charts the world; a later one still finds a little.
  if (input.scanPressed) {
    const near = nearestPlanet(w);
    if (near.dist <= SCAN_RANGE) {
      if (near.planet.surveyed) {
        w.fuel -= COSTS.scanFuel;
        w.minerals += COSTS.rescanYield;
        w.stats.scans += 1;
        addLog(w, `Re-scanned ${near.planet.name} (+${COSTS.rescanYield} minerals).`);
      } else {
        surveyPlanet(w, near.planet);
        w.fuel -= COSTS.scanFuel;
      }
      if (w.fuel <= 0) {
        w.fuel = 0;
        if (!dockedAtStation(w)) {
          w.screen = 'stranded';
          w.endReason = 'fuel';
          addLog(w, 'Out of fuel, adrift in the Reach.');
          return;
        }
      }
      if (w.screen === 'victory') return;
    }
  }

  // Harvest at a mineral-rich world.
  if (input.harvestPressed) {
    const near = nearestPlanet(w);
    if (near.planet.harvestable && near.dist <= HARVEST_RANGE) harvestAt(w, near.planet);
  }

  // Trade and repair only work docked at Haven Ring.
  if (input.tradePressed && dockedAtStation(w) && w.minerals >= COSTS.tradeMinerals) {
    w.minerals -= COSTS.tradeMinerals;
    w.fuel = Math.min(100, w.fuel + COSTS.tradeFuel);
    addLog(w, `Traded ${COSTS.tradeMinerals} minerals for ${COSTS.tradeFuel} fuel at Haven Ring.`);
  }
  if (input.repairPressed && dockedAtStation(w) && w.minerals >= COSTS.repairMinerals && w.hull < 100) {
    w.minerals -= COSTS.repairMinerals;
    w.hull = Math.min(100, w.hull + COSTS.repairHull);
    addLog(w, `Repaired ${COSTS.repairHull}% hull using ${COSTS.repairMinerals} minerals at Haven Ring.`);
  }

  // Asteroids drift, wrap around the sector, and never sit inside the
  // station's cleared zone: Haven Ring's field deflects them outward.
  if (w.invuln > 0) w.invuln = Math.max(0, w.invuln - dt);
  for (const a of w.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < -a.r) a.x = WORLD.w + a.r;
    if (a.x > WORLD.w + a.r) a.x = -a.r;
    if (a.y < -a.r) a.y = WORLD.h + a.r;
    if (a.y > WORLD.h + a.r) a.y = -a.r;
    const sx = a.x - STATION.x;
    const sy = a.y - STATION.y;
    const sd = Math.hypot(sx, sy);
    if (sd < STATION_CLEAR_RADIUS) {
      const nx = sd < 1 ? 1 : sx / sd;
      const ny = sd < 1 ? 0 : sy / sd;
      a.x = STATION.x + nx * (STATION_CLEAR_RADIUS + a.r);
      a.y = STATION.y + ny * (STATION_CLEAR_RADIUS + a.r);
      const radial = a.vx * nx + a.vy * ny;
      if (radial < 0) {
        a.vx -= 2 * radial * nx;
        a.vy -= 2 * radial * ny;
      }
    }
  }

  // Impacts: one rock costs 15 hull, then a short grace period.
  if (w.invuln <= 0) {
    for (const a of w.asteroids) {
      if (dist2(w.ship.x, w.ship.y, a.x, a.y) < (SHIP.radius + a.r) * (SHIP.radius + a.r)) {
        w.hull -= ASTEROID_DAMAGE;
        w.stats.hits += 1;
        w.invuln = INVULN_SECONDS;
        addLog(w, `Asteroid impact! Hull -${ASTEROID_DAMAGE}%.`);
        if (w.hull <= 0) {
          w.hull = 0;
          w.screen = 'stranded';
          w.endReason = 'hull';
          addLog(w, 'Hull destroyed by an asteroid.');
        }
        break;
      }
    }
  }
}
