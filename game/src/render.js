// STARLIGHT SURVEY — canvas drawing.
//
// One entry point, `drawGame(ctx, w, fx)`, paints the current screen onto a
// 1280x720 canvas: the sector (stars, worlds, station, rocks, ship) through
// a camera that follows the ship, then the HUD, the log, the minimap and
// the context hint in screen space, then the title / end / pause overlays.
// `fx` is the frame's presentation extras from the game loop: the thrust
// direction while the ship burns, and whether sound is muted. It is
// optional; the staged screenshots pass nothing.

import { WORLD, CANVAS, SHIP, STATION } from './config.js';
import { formatTime } from './world.js';

const FONT = '"Segoe UI", system-ui, sans-serif';
const MONO = '"Courier New", monospace';
const INK = '#dfe8ff';
const DIM = '#8fa0c0';
const GOLD = '#ffd166';

// The camera chases the ship and never shows outside the sector.
// Exported: the game loop needs the same rule to turn clicks into sector
// coordinates.
export function cameraFor(w) {
  const cx = Math.max(0, Math.min(WORLD.w - CANVAS.w, w.ship.x - CANVAS.w / 2));
  const cy = Math.max(0, Math.min(WORLD.h - CANVAS.h, w.ship.y - CANVAS.h / 2));
  return { x: cx, y: cy };
}

function panel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(5, 10, 20, ${alpha})`;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(143, 160, 192, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

function bar(ctx, x, y, w, h, frac, fill, empty = 'rgba(255,255,255,0.14)') {
  ctx.fillStyle = empty;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, h);
  ctx.strokeStyle = 'rgba(143, 160, 192, 0.4)';
  ctx.strokeRect(x + 0.5, y + 0.5, w, h);
}

// ---------------------------------------------------------------- sector

function drawStars(ctx, w, cam) {
  for (const s of w.stars) {
    const x = s.x - cam.x;
    const y = s.y - cam.y;
    if (x < -4 || x > CANVAS.w + 4 || y < -4 || y > CANVAS.h + 4) continue;
    const tw = 0.45 + 0.55 * Math.abs(Math.sin(w.time * 1.5 + s.phase));
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(ctx, p, cam) {
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  if (x < -p.radius - 90 || x > CANVAS.w + p.radius + 90) return;
  if (y < -p.radius - 90 || y > CANVAS.h + p.radius + 90) return;

  // Halo, then the lit body: a radial gradient pulled toward the top
  // left, so every world has the same sun.
  const halo = ctx.createRadialGradient(x, y, p.radius * 0.4, x, y, p.radius * 1.7);
  halo.addColorStop(0, p.glow + '55');
  halo.addColorStop(1, p.glow + '00');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, p.radius * 1.7, 0, Math.PI * 2);
  ctx.fill();

  const body = ctx.createRadialGradient(
    x - p.radius * 0.35, y - p.radius * 0.4, p.radius * 0.1,
    x, y, p.radius,
  );
  body.addColorStop(0, p.glow);
  body.addColorStop(0.55, p.core);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(x, y, p.radius, 0, Math.PI * 2);
  ctx.fill();

  // A dark limb on the far side, for depth.
  ctx.strokeStyle = 'rgba(5, 8, 16, 0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, p.radius - 1.5, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();

  // A couple of worlds carry their own mark.
  if (p.name === 'THALOS') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + p.radius * 0.15, p.radius * 0.8, p.radius * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (p.name === 'CINDRA') {
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - p.radius * 0.5, y - p.radius * 0.2);
    ctx.lineTo(x - p.radius * 0.1, y + p.radius * 0.1);
    ctx.lineTo(x + p.radius * 0.3, y - p.radius * 0.3);
    ctx.stroke();
  }
  if (p.name === 'LUMINA') {
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, p.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Name, and a tick once the world is charted.
  ctx.font = `bold 15px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = p.surveyed ? '#8fd694' : INK;
  const tag = p.surveyed ? `✓ ${p.name}` : p.name;
  ctx.fillText(tag, x, y + p.radius + 20);
  ctx.textAlign = 'left';
}

function drawStation(ctx, w, cam) {
  const x = STATION.x - cam.x;
  const y = STATION.y - cam.y;
  const r = STATION.radius;
  if (x < -r - 80 || x > CANVAS.w + r + 80 || y < -r - 80 || y > CANVAS.h + r + 80) return;

  // The cleared zone, faintly, so the player can see where rocks will not go.
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 320, 0, Math.PI * 2);
  ctx.stroke();

  // The ring, its spokes, and the hub.
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.75)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.fillStyle = '#2a2113';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  ctx.stroke();

  // A docking light that blinks twice a second.
  const blink = Math.sin(w.time * Math.PI * 4) > 0;
  ctx.fillStyle = blink ? '#ffe9a8' : 'rgba(255, 233, 168, 0.25)';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();

  // The label stays off the title screen, where the briefing text sits.
  if (w.screen !== 'title') {
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = GOLD;
    const tag = w.screen === 'play' && Math.hypot(w.ship.x - STATION.x, w.ship.y - STATION.y) <= STATION.dockRange
      ? 'HAVEN RING · DOCKED'
      : 'HAVEN RING';
    ctx.fillText(tag, x, y + r + 20);
    ctx.textAlign = 'left';
  }
}

function drawAsteroids(ctx, w, cam) {
  ctx.fillStyle = '#8a7a63';
  ctx.strokeStyle = '#5d5346';
  ctx.lineWidth = 1.5;
  for (const a of w.asteroids) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -a.r - 8 || x > CANVAS.w + a.r + 8 || y < -a.r - 8 || y > CANVAS.h + a.r + 8) continue;
    ctx.beginPath();
    for (let i = 0; i < a.peaks.length; i++) {
      const ang = a.rot + (i / a.peaks.length) * Math.PI * 2;
      const rr = a.r * a.peaks[i];
      const px = x + Math.cos(ang) * rr;
      const py = y + Math.sin(ang) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawShip(ctx, w, cam, fx) {
  const x = w.ship.x - cam.x;
  const y = w.ship.y - cam.y;
  const speed = Math.hypot(w.ship.vx, w.ship.vy);
  const angle = speed > 5 ? Math.atan2(w.ship.vy, w.ship.vx) : -Math.PI / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Exhaust flame while the ship burns, pointing backwards.
  if (fx && fx.thrust) {
    const fl = 14;
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(-SHIP.radius - 2, -5);
    ctx.lineTo(-SHIP.radius - fl, 0);
    ctx.lineTo(-SHIP.radius - 2, 5);
    ctx.closePath();
    ctx.fill();
  }

  // A small dart: nose, swept wings, cockpit dot.
  ctx.fillStyle = '#eef4ff';
  ctx.beginPath();
  ctx.moveTo(SHIP.radius + 6, 0);
  ctx.lineTo(-SHIP.radius, -8);
  ctx.lineTo(-SHIP.radius * 0.4, 0);
  ctx.lineTo(-SHIP.radius, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#37c8e8';
  ctx.beginPath();
  ctx.arc(2, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // The autopilot's target: a pulsing diamond with a tether to the ship.
  if (w.navTarget) {
    const tx = w.navTarget.x - cam.x;
    const ty = w.navTarget.y - cam.y;
    const pulse = 6 + 2 * Math.sin(w.time * 6);
    ctx.strokeStyle = 'rgba(55, 200, 232, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.strokeStyle = '#37c8e8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, ty - pulse);
    ctx.lineTo(tx + pulse, ty);
    ctx.lineTo(tx, ty + pulse);
    ctx.lineTo(tx - pulse, ty);
    ctx.closePath();
    ctx.stroke();
  }
}

// ---------------------------------------------------------------- HUD

function drawHud(ctx, w) {
  panel(ctx, 16, 14, 268, 92);
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = DIM;
  ctx.fillText('FUEL', 28, 36);
  const fuelColor = w.fuel > 30 ? '#ffb347' : '#e8542f';
  bar(ctx, 84, 24, 176, 14, w.fuel / 100, fuelColor);
  ctx.fillStyle = INK;
  ctx.font = `13px ${MONO}`;
  ctx.fillText(`${Math.floor(w.fuel)}%`, 84, 56);
  ctx.fillStyle = DIM;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('MINERALS', 28, 76);
  ctx.fillStyle = INK;
  ctx.font = `13px ${MONO}`;
  ctx.fillText(`${w.minerals}`, 104, 76);
  ctx.fillStyle = DIM;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('HULL', 28, 96);
  const hullColor = w.hull > 30 ? '#7ddb7d' : '#e8542f';
  bar(ctx, 84, 84, 176, 14, w.hull / 100, hullColor);
  ctx.fillStyle = INK;
  ctx.font = `13px ${MONO}`;
  ctx.fillText(`${Math.floor(w.hull)}%`, 268, 96);

  ctx.textAlign = 'right';
  ctx.fillStyle = DIM;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('SURVEYED', CANVAS.w - 108, 36);
  ctx.fillStyle = INK;
  ctx.font = `bold 16px ${MONO}`;
  ctx.fillText(`${w.surveyedCount}/7`, CANVAS.w - 28, 36);
  ctx.fillStyle = DIM;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('TIME', CANVAS.w - 108, 60);
  ctx.fillStyle = INK;
  ctx.font = `13px ${MONO}`;
  ctx.fillText(formatTime(w.time), CANVAS.w - 28, 60);
  ctx.textAlign = 'left';
}

function drawLog(ctx, w) {
  const lines = w.log.slice(-5);
  if (lines.length === 0) return;
  const x = 16;
  const lineH = 20;
  const h = lines.length * lineH + 12;
  const y = CANVAS.h - 16 - h;
  panel(ctx, x, y, 430, h, 0.6);
  ctx.font = `13px ${MONO}`;
  lines.forEach((entry, i) => {
    ctx.fillStyle = i === lines.length - 1 ? INK : DIM;
    ctx.fillText(`[${formatTime(entry.t)}] ${entry.text}`, x + 10, y + 20 + i * lineH);
  });
}

function drawMinimap(ctx, w) {
  const mapW = 200;
  const mapH = 125;
  const mapX = CANVAS.w - mapW - 16;
  const mapY = CANVAS.h - mapH - 16;
  const sx = mapW / WORLD.w;
  const sy = mapH / WORLD.h;
  panel(ctx, mapX, mapY, mapW, mapH, 0.66);

  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  for (const a of w.asteroids) {
    ctx.fillRect(mapX + a.x * sx - 1, mapY + a.y * sy - 1, 2, 2);
  }
  for (const p of w.planets) {
    ctx.fillStyle = p.surveyed ? '#8fd694' : p.core;
    ctx.beginPath();
    ctx.arc(mapX + p.x * sx, mapY + p.y * sy, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = GOLD;
  ctx.fillRect(mapX + STATION.x * sx - 3, mapY + STATION.y * sy - 3, 6, 6);

  // The ship, and the camera's view as a frame.
  const cam = cameraFor(w);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(mapX + cam.x * sx, mapY + cam.y * sy, CANVAS.w * sx, CANVAS.h * sy);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(mapX + w.ship.x * sx, mapY + w.ship.y * sy, 3, 0, Math.PI * 2);
  ctx.fill();
}

function hintFor(w) {
  if (w.screen !== 'play') return '';
  const near = (() => {
    let best = null;
    let bestD = Infinity;
    for (const p of w.planets) {
      const d = Math.hypot(w.ship.x - p.x, w.ship.y - p.y) - p.radius;
      if (d < bestD) { bestD = d; best = p; }
    }
    return { planet: best, dist: bestD };
  })();
  const docked = Math.hypot(w.ship.x - STATION.x, w.ship.y - STATION.y) <= STATION.dockRange;
  if (docked) {
    return 'T — TRADE 2 mineral → 10 fuel      Y — REPAIR 25 hull (5 mineral)';
  }
  if (near.dist <= 80) {
    const scanPart = near.planet.surveyed
      ? `E — RE-SCAN ${near.planet.name}`
      : `E — SCAN ${near.planet.name}`;
    if (near.planet.harvestable) return `${scanPart}      F — HARVEST (+12 mineral)`;
    return scanPart;
  }
  if (w.navTarget) return 'CLICK — clear nav target';
  return 'WASD thrust · CLICK set nav target · E scan · F harvest';
}

function drawHint(ctx, w, fx) {
  const hint = hintFor(w);
  ctx.font = `13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = DIM;
  if (hint) ctx.fillText(hint, CANVAS.w / 2, CANVAS.h - 24);
  if (fx && fx.muted) {
    ctx.fillStyle = GOLD;
    ctx.textAlign = 'right';
    ctx.fillText('♪ MUTED', CANVAS.w - 28, CANVAS.h - 24);
  }
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- screens

function dimScreen(ctx, alpha = 0.62) {
  ctx.fillStyle = `rgba(3, 6, 14, ${alpha})`;
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);
}

function drawTitle(ctx, w) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillText('STARLIGHT SURVEY', CANVAS.w / 2, 210);
  ctx.fillStyle = GOLD;
  ctx.font = `22px ${FONT}`;
  ctx.fillText('Chart all seven worlds of the Virellan Reach', CANVAS.w / 2, 252);
  ctx.fillStyle = INK;
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Fuel is the mission: every burn, scan and harvest spends it.', CANVAS.w / 2, 300);
  ctx.fillText('Haven Ring sells fuel for minerals — and repairs your hull.', CANVAS.w / 2, 326);
  ctx.fillStyle = DIM;
  ctx.font = `15px ${MONO}`;
  ctx.fillText('WASD / ARROWS thrust      CLICK autopilot      E scan      F harvest', CANVAS.w / 2, 392);
  ctx.fillText('T trade      Y repair      P pause      M mute      R restart', CANVAS.w / 2, 418);
  const blink = Math.sin(w.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Press ENTER to launch', CANVAS.w / 2, 486);
  }
  ctx.textAlign = 'left';
}

function drawEnd(ctx, w) {
  dimScreen(ctx, 0.68);
  const won = w.screen === 'victory';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#8fd694' : '#ff9a7a';
  ctx.font = `bold 56px ${FONT}`;
  ctx.fillText(won ? 'MISSION COMPLETE' : w.endReason === 'hull' ? 'HULL DESTROYED' : 'STRANDED', CANVAS.w / 2, 240);
  ctx.fillStyle = INK;
  ctx.font = `20px ${FONT}`;
  if (won) {
    ctx.fillText('All seven worlds surveyed. The Reach is charted.', CANVAS.w / 2, 292);
  } else if (w.endReason === 'hull') {
    ctx.fillText('An asteroid finished the hull. The survey ends here.', CANVAS.w / 2, 292);
  } else {
    ctx.fillText('Out of fuel, adrift far from Haven Ring.', CANVAS.w / 2, 292);
  }
  ctx.fillStyle = DIM;
  ctx.font = `18px ${MONO}`;
  ctx.fillText(
    `SURVEYED ${w.surveyedCount}/7      TIME ${formatTime(w.time)}      MINERALS ${w.minerals}      HULL ${Math.floor(w.hull)}%`,
    CANVAS.w / 2,
    348,
  );
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('Press R to fly again', CANVAS.w / 2, 420);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  dimScreen(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 48px ${FONT}`;
  ctx.fillText('PAUSED', CANVAS.w / 2, CANVAS.h / 2);
  ctx.fillStyle = DIM;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Press P to resume', CANVAS.w / 2, CANVAS.h / 2 + 40);
  ctx.textAlign = 'left';
}

// ---------------------------------------------------------------- entry

export function drawGame(ctx, w, fx = null) {
  // Deep space.
  ctx.fillStyle = '#050810';
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);

  const cam = cameraFor(w);

  // The sector's edge, so the player can see the wall.
  ctx.strokeStyle = 'rgba(143, 160, 192, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0 - cam.x + 1, 0 - cam.y + 1, WORLD.w, WORLD.h);

  drawStars(ctx, w, cam);
  for (const p of w.planets) drawPlanet(ctx, p, cam);
  drawStation(ctx, w, cam);
  drawAsteroids(ctx, w, cam);
  drawShip(ctx, w, cam, fx);

  if (w.screen === 'play' || w.screen === 'paused') {
    drawHud(ctx, w);
    drawLog(ctx, w);
    drawMinimap(ctx, w);
    drawHint(ctx, w, fx);
  }
  if (w.screen === 'title') drawTitle(ctx, w);
  if (w.screen === 'victory' || w.screen === 'stranded') drawEnd(ctx, w);
  if (w.screen === 'paused') drawPaused(ctx);
}
