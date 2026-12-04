// Logic tests for STARLIGHT SURVEY — no browser needed.
// Run: node test/test.mjs
import { createWorld, stepWorld, surveyPlanet, harvestAt, stateSnapshot, nearestPlanet, dockedAtStation } from '../game/src/world.js';
import { stageShot } from '../game/src/shots.js';
import { PLANETS, STATION } from '../game/src/config.js';

let passed = 0;
let failed = 0;
function check(name, cond, extra = '') {
  if (cond) {
    passed++;
    console.log(`ok   ${name}`);
  } else {
    failed++;
    console.log(`FAIL ${name} ${extra}`);
  }
}
const blank = () => ({
  up: false, down: false, left: false, right: false,
  scanPressed: false, harvestPressed: false, tradePressed: false,
  repairPressed: false, restartPressed: false, pausePressed: false,
  startPressed: false, clickTarget: null, clearNav: false,
});
const start = (w) => stepWorld(w, { ...blank(), startPressed: true }, 1 / 60);

// 1. Fresh world defaults
{
  const w = createWorld(1);
  check('fresh world: 7 planets, 26 asteroids, 220 stars', w.planets.length === 7 && w.asteroids.length === 26 && w.stars.length === 220);
  check('fresh world: fuel 100, hull 100, screen title', w.fuel === 100 && w.hull === 100 && w.screen === 'title');
  check('fresh world: planet names are the 7 originals', PLANETS.map((p) => p.name).join(',') === 'AURELIA,BOREAS,CINDRA,THALOS,VESKAR,LUMINA,NOCTIS');
}

// 2. Title -> play on start
{
  const w = createWorld(1);
  start(w);
  check('start: title -> play', w.screen === 'play');
}

// 3. Thrust drains fuel and moves the ship
{
  const w = createWorld(1);
  start(w);
  const y0 = w.ship.y;
  for (let i = 0; i < 60; i++) stepWorld(w, { ...blank(), up: true }, 1 / 60);
  check('thrust: fuel drops and ship moves up', w.fuel < 100 && w.ship.y < y0, `fuel=${w.fuel.toFixed(1)} y=${w.ship.y.toFixed(0)}`);
}

// 4. Scan surveys a planet, grants minerals, logs it
{
  const w = createWorld(1);
  start(w);
  const p = w.planets[0];
  w.ship.x = p.x; w.ship.y = p.y - p.radius - 40; w.ship.vx = 0; w.ship.vy = 0;
  const minerals0 = w.minerals;
  stepWorld(w, { ...blank(), scanPressed: true }, 1 / 60);
  check('scan: planet surveyed, count 1, minerals up', p.surveyed && w.surveyedCount === 1 && w.minerals === minerals0 + p.mineralYield, `minerals=${w.minerals}`);
  check('scan: log names the planet', w.log.some((l) => l.text.includes('AURELIA')));
}

// 5. Surveying all 7 wins the game
{
  const w = createWorld(1);
  start(w);
  for (const p of w.planets) surveyPlanet(w, p);
  check('win: 7 surveys -> victory', w.screen === 'victory' && w.surveyedCount === 7);
}

// 6. Fuel 0 away from the station strands the ship
{
  const w = createWorld(1);
  start(w);
  w.fuel = 0.01;
  w.ship.x = 500; w.ship.y = 500;
  stepWorld(w, { ...blank(), up: true }, 1 / 60);
  check('stranded: fuel 0 away from station -> stranded', w.screen === 'stranded', `screen=${w.screen}`);
}

// 7. Asteroid impact costs 15 hull and is logged
{
  const w = createWorld(1);
  start(w);
  // Move away from Haven Ring first: asteroids are kept out of the station
  // zone, so a collision can only happen out in the sector.
  w.ship.x = 500; w.ship.y = 500; w.ship.vx = 0; w.ship.vy = 0;
  w.asteroids[0].x = w.ship.x; w.asteroids[0].y = w.ship.y; w.asteroids[0].vx = 0; w.asteroids[0].vy = 0;
  stepWorld(w, blank(), 1 / 60);
  check('asteroid: hit costs 15 hull, stats.hits 1', w.hull === 85 && w.stats.hits === 1, `hull=${w.hull}`);
}

// 8. Trade at Haven Ring converts minerals to fuel
{
  const w = createWorld(1);
  start(w);
  w.ship.x = STATION.x; w.ship.y = STATION.y; w.ship.vx = 0; w.ship.vy = 0;
  w.fuel = 50; w.minerals = 10;
  check('docked: ship at station counts as docked', dockedAtStation(w));
  stepWorld(w, { ...blank(), tradePressed: true }, 1 / 60);
  check('trade: 2 minerals -> 10 fuel', w.minerals === 8 && w.fuel === 60, `minerals=${w.minerals} fuel=${w.fuel}`);
}

// 9. Harvest at VESKAR yields minerals
{
  const w = createWorld(1);
  start(w);
  const v = w.planets.find((p) => p.name === 'VESKAR');
  w.ship.x = v.x; w.ship.y = v.y - v.radius - 30; w.ship.vx = 0; w.ship.vy = 0;
  const m0 = w.minerals;
  harvestAt(w, v);
  check('harvest: VESKAR +12 minerals', w.minerals === m0 + 12 && w.stats.harvests === 1, `minerals=${w.minerals}`);
}

// 10. Determinism: same seed + same steps = identical snapshot
{
  const run = () => {
    const w = createWorld(7);
    start(w);
    for (let i = 0; i < 600; i++) stepWorld(w, { ...blank(), right: i % 120 < 60, up: i % 120 >= 60 }, 1 / 60);
    return stateSnapshot(w);
  };
  check('determinism: identical snapshots', run() === run());
}

// 11. Staged shots reach their states
{
  const survey = stageShot('survey', 1);
  const victory = stageShot('victory', 1);
  const stranded = stageShot('stranded', 1);
  const title = stageShot('title', 1);
  check('shot survey: 3+ surveyed, playing', survey.surveyedCount >= 3 && survey.screen === 'play', `surveyed=${survey.surveyedCount}`);
  check('shot victory: screen victory, 7 surveyed', victory.screen === 'victory' && victory.surveyedCount === 7, `screen=${victory.screen}`);
  check('shot stranded: screen stranded, fuel 0', stranded.screen === 'stranded' && stranded.fuel === 0, `screen=${stranded.screen}`);
  check('shot title: screen title', title.screen === 'title');
}

// 12. Nearest planet + scan range agree (surface distance)
{
  const w = createWorld(1);
  start(w);
  const p = w.planets[1];
  w.ship.x = p.x; w.ship.y = p.y - p.radius - 80; w.ship.vx = 0; w.ship.vy = 0;
  const near = nearestPlanet(w);
  check('nearest: surface distance 80 at scan edge', near.planet === p && Math.abs(near.dist - 80) < 1, `dist=${near.dist}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
