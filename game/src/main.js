// STARLIGHT SURVEY — browser wiring.
//
// The page's job: run the simulation at a fixed 60 Hz, draw every frame,
// and turn state changes into sounds. In shot mode (?shot=...&seed=...) it
// instead stages one screenshot scene and draws it once, for the dossier.

import { createWorld, stepWorld, dockedAtStation } from './world.js';
import { drawGame, cameraFor } from './render.js';
import { createInput, attachInput, pollInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { CANVAS, WORLD } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const DT = 1 / 60;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

if (shotName) {
  // Screenshot mode: one staged frame, no loop, no input.
  const seedRaw = Number(params.get('seed') || '1');
  const seed = Number.isFinite(seedRaw) ? seedRaw : 1;
  const staged = stageShot(shotName, seed);
  drawGame(ctx, staged);
  document.title = `STARLIGHT SURVEY — ${shotName}`;
} else {
  startGame();
}

function startGame() {
  const world = createWorld(1);
  const input = createInput();
  const audio = createAudio();

  // A read-only handle so a live browser (or a play-test) can inspect the
  // running world without touching it.
  window.__starlight = { get state() { return world; } };

  // A click on the canvas is a sector point: undo the display scaling and
  // the camera offset. The camera follows the same rule as the renderer.
  const toWorld = (cx, cy) => {
    const rect = canvas.getBoundingClientRect();
    const sx = CANVAS.w / rect.width;
    const sy = CANVAS.h / rect.height;
    const cam = cameraFor(world);
    return { x: cam.x + cx * sx, y: cam.y + cy * sy };
  };
  attachInput(input, canvas, toWorld);

  // What the previous frame looked like, so a change can ring a sound.
  let prev = { surveyed: 0, hull: 100, minerals: 0, screen: 'title' };
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    let steps = 0;
    let burning = false;
    while (acc >= DT && steps < 5) {
      const snap = pollInput(input);
      // Clicking while a nav target is set clears it instead of moving it.
      if (snap.clickTarget && world.navTarget) {
        snap.clickTarget = null;
        snap.clearNav = true;
      }
      if (snap.mutePressed) audio.toggleMute();
      if (snap.clickTarget || snap.clearNav) audio.click();
      burning =
        snap.up || snap.down || snap.left || snap.right || world.navTarget !== null;
      stepWorld(world, snap, DT);
      ringChanges(snap);
      acc -= DT;
      steps += 1;
    }
    drawGame(ctx, world, { thrust: burning, muted: audio.muted });
    requestAnimationFrame(frame);
  }

  // Compare the world with the previous frame and play one sound per
  // change: a scan, a harvest or trade, an impact, a mission ending.
  function ringChanges(snap) {
    if (world.screen === 'title') {
      prev = { surveyed: 0, hull: 100, minerals: 0, screen: 'title' };
      return;
    }
    if (world.surveyedCount > prev.surveyed) {
      audio.scan();
    } else if (world.minerals > prev.minerals) {
      if (dockedAtStation(world)) audio.trade();
      else audio.harvest();
    }
    if (world.hull < prev.hull) audio.hit();
    if (world.screen !== prev.screen) {
      if (world.screen === 'victory') audio.victory();
      if (world.screen === 'stranded') audio.stranded();
    }
    prev = {
      surveyed: world.surveyedCount,
      hull: world.hull,
      minerals: world.minerals,
      screen: world.screen,
    };
  }

  requestAnimationFrame(frame);
}
