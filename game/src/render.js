
import { CANVAS_W, CANVAS_H, WORLD_W, WORLD_H, SHIP, STATION, PLANETS, WIN_SURVEYS } from './config.js';

export function computeCamera(state) {
  const ship = state.ship;
  let cx = ship.x - CANVAS_W / 2;
  let cy = ship.y - CANVAS_H / 2;
  const maxCamX = WORLD_W - CANVAS_W;
  const maxCamY = WORLD_H - CANVAS_H;
  if (cx < 0) cx = 0;
  if (cx > maxCamX) cx = maxCamX;
  if (cy < 0) cy = 0;
  if (cy > maxCamY) cy = maxCamY;
  return { x: cx, y: cy };
}

function hashCoord(x, y) {
  let h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453123;
  return h - Math.floor(h);
}

function drawStarfield(ctx, state, view) {
  const cam = view.camera;
  const time = view.time;

  for (const star of state.stars) {
    let parallax = 0.3;
    if (star.layer === 2) parallax = 0.6;
    const sx = ((star.x - cam.x * parallax) % WORLD_W + WORLD_W) % WORLD_W;
    const sy = ((star.y - cam.y * parallax) % WORLD_H + WORLD_H) % WORLD_H;

    const twinkle = 0.5 + 0.5 * Math.sin(time * 2 + star.tw);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.3 + 0.7 * twinkle * (star.size / 3)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, star.size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawNebulas(ctx, state, view) {
  const cam = view.camera;
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (const neb of state.nebulas) {
    const nx = neb.x - cam.x * 0.2;
    const ny = neb.y - cam.y * 0.2;
    const grad = ctx.createRadialGradient(nx, ny, 10, nx, ny, neb.r);
    grad.addColorStop(0, neb.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(nx, ny, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAsteroids(ctx, state, view) {
  const cam = view.camera;
  for (const ast of state.asteroids) {
    const ax = ast.x - cam.x;
    const ay = ast.y - cam.y;
    if (ax < -100 || ax > CANVAS_W + 100 || ay < -100 || ay > CANVAS_H + 100) continue;

    ctx.save();
    ctx.translate(ax, ay);
    ctx.fillStyle = '#6b7280';
    ctx.strokeStyle = '#374151';
    ctx.lineWidth = 2;
    ctx.beginPath();
    const verts = 6;
    for (let i = 0; i < verts; i++) {
      const angle = (i / verts) * Math.PI * 2;
      const h = hashCoord(ast.seed, i);
      const r = ast.r * (0.8 + 0.4 * h);
      const vx = Math.cos(angle) * r;
      const vy = Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawPlanets(ctx, state, view) {
  const cam = view.camera;
  for (const p of state.planets) {
    const px = p.x - cam.x;
    const py = p.y - cam.y;
    if (px < -p.radius - 200 || px > CANVAS_W + p.radius + 200 || py < -p.radius - 200 || py > CANVAS_H + p.radius + 200) {
      continue;
    }

    ctx.save();
    ctx.translate(px, py);

    // Scan radius circle if near
    const ship = state.ship;
    const distToShip = Math.hypot(ship.x - p.x, ship.y - p.y);
    if (distToShip <= p.radius + 90) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.4)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 90, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Rings for LUMINA & THALOS
    if (p.name === 'LUMINA' || p.name === 'THALOS') {
      ctx.save();
      ctx.rotate(0.3);
      ctx.strokeStyle = p.accent;
      ctx.lineWidth = 6;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.radius * 1.7, p.radius * 0.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Planet body gradient
    const grad = ctx.createRadialGradient(-p.radius * 0.3, -p.radius * 0.3, p.radius * 0.1, 0, 0, p.radius);
    grad.addColorStop(0, p.accent);
    grad.addColorStop(0.5, p.color);
    grad.addColorStop(1, p.dark);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.fill();

    // Surface details (craters/bands)
    ctx.save();
    ctx.clip();
    ctx.fillStyle = p.dark;
    ctx.globalAlpha = 0.3;
    for (let i = 0; i < 3; i++) {
      const hx = (hashCoord(p.id, i) - 0.5) * p.radius * 1.2;
      const hy = (hashCoord(p.id, i + 10) - 0.5) * p.radius * 1.2;
      const hr = p.radius * (0.2 + 0.2 * hashCoord(p.id, i + 20));
      ctx.beginPath();
      ctx.arc(hx, hy, hr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Planet outer stroke
    ctx.strokeStyle = p.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Label
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(p.name.toUpperCase(), 0, -p.radius - 12);

    // Small colored dot indicator
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(0, -p.radius - 22, 4, 0, Math.PI * 2);
    ctx.fill();

    if (p.surveyed) {
      ctx.fillStyle = '#22c55e';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText('✓ SURVEYED', 0, -p.radius - 34);
    }

    ctx.restore();
  }
}

function drawStation(ctx, state, view) {
  const cam = view.camera;
  const sx = STATION.x - cam.x;
  const sy = STATION.y - cam.y;
  if (sx < -200 || sx > CANVAS_W + 200 || sy < -200 || sy > CANVAS_H + 200) return;

  const time = view.time;
  ctx.save();
  ctx.translate(sx, sy);

  // Near dock radius circle
  const dist = Math.hypot(state.ship.x - STATION.x, state.ship.y - STATION.y);
  if (dist <= STATION.radius + 60) {
    ctx.strokeStyle = 'rgba(59, 130, 246, 0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, STATION.radius + 60, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Outer ring structure
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, STATION.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating docking arms (4 arms)
  ctx.save();
  ctx.rotate(time * 0.4);
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, STATION.radius - 2);
    ctx.stroke();
  }
  ctx.restore();

  // Central hub
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Blinking beacon light
  const beaconOn = Math.sin(time * 6) > 0;
  ctx.fillStyle = beaconOn ? '#ef4444' : '#7f1d1d';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, Math.PI * 2);
  ctx.fill();

  // Station Label
  ctx.fillStyle = '#93c5fd';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillText('HAVEN RING', 0, -STATION.radius - 12);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText('Dock to trade & repair', 0, -STATION.radius - 26);

  ctx.restore();
}

function drawNavTarget(ctx, state, view) {
  if (!state.navTarget) return;
  const cam = view.camera;
  const tx = state.navTarget.x - cam.x;
  const ty = state.navTarget.y - cam.y;
  const sx = state.ship.x - cam.x;
  const sy = state.ship.y - cam.y;

  // Dashed line from ship to navTarget
  ctx.save();
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.6)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.restore();

  // Pulsing diamond marker at target
  const pulse = 1 + 0.2 * Math.sin(view.time * 6);
  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = '#f59e0b';
  ctx.fillStyle = 'rgba(245, 158, 11, 0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, 12);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawShip(ctx, state, view) {
  const ship = state.ship;
  const cam = view.camera;
  const sx = ship.x - cam.x;
  const sy = ship.y - cam.y;

  ctx.save();
  ctx.translate(sx, sy);

  // Invulnerability blink
  if (state.time < state.invulnerableUntil) {
    if (Math.floor(state.time * 20) % 2 === 0) {
      ctx.globalAlpha = 0.4;
    }
  }

  ctx.rotate(ship.angle);

  // Engine flame when thrusting
  if (view.thrusting) {
    ctx.save();
    const flameLen = 14 + Math.random() * 8;
    const flameGrad = ctx.createLinearGradient(-16, 0, -16 - flameLen, 0);
    flameGrad.addColorStop(0, '#f97316');
    flameGrad.addColorStop(0.5, '#eab308');
    flameGrad.addColorStop(1, 'rgba(234, 179, 8, 0)');
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-14, -5);
    ctx.lineTo(-16 - flameLen, 0);
    ctx.lineTo(-14, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Ship Hull (Sleek pointed dart in light grey #e2e8f0)
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);   // Nose
  ctx.lineTo(-12, -10);// Left wing rear
  ctx.lineTo(-8, 0);   // Rear indent
  ctx.lineTo(-12, 10); // Right wing rear
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Amber wingtips
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(-8, -9);
  ctx.lineTo(-12, -10);
  ctx.lineTo(-10, -6);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-8, 9);
  ctx.lineTo(-12, 10);
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fill();

  // Cyan cockpit stripe
  ctx.fillStyle = '#22d3ee';
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(2, -3);
  ctx.lineTo(-4, 0);
  ctx.lineTo(2, 3);
  ctx.closePath();
  ctx.fill();

  // Blinking cyan nav light
  const navBlink = Math.sin(view.time * 8) > 0;
  if (navBlink) {
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.arc(14, 0, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawHud(ctx, state) {
  // Top bar panel
  ctx.fillStyle = 'rgba(6, 12, 26, 0.85)';
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2;
  ctx.fillRect(0, 0, CANVAS_W, 54);
  ctx.strokeRect(0, 0, CANVAS_W, 54);

  // Accent bottom line on top bar
  ctx.fillStyle = '#22d3ee';
  ctx.fillRect(0, 52, CANVAS_W, 2);

  // Left Title
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('STARLIGHT SURVEY', 18, 27);

  // Separator
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(190, 12);
  ctx.lineTo(190, 42);
  ctx.stroke();

  let xPos = 210;

  // FUEL
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('FUEL', xPos, 20);

  const fuelBarW = 120;
  const fuelBarH = 10;
  const fuelY = 30;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(xPos, fuelY, fuelBarW, fuelBarH);

  const fuelPct = Math.max(0, Math.min(100, state.fuel)) / 100;
  ctx.fillStyle = fuelPct > 0.3 ? '#22d3ee' : '#ef4444';
  ctx.fillRect(xPos, fuelY, fuelBarW * fuelPct, fuelBarH);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(xPos, fuelY, fuelBarW, fuelBarH);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(state.fuel)}%`, xPos + fuelBarW + 36, 27);

  xPos += fuelBarW + 60;

  // MINERALS
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('MINERALS', xPos, 20);

  // Diamond icon
  ctx.fillStyle = '#a855f7';
  ctx.beginPath();
  ctx.moveTo(xPos + 8, 30);
  ctx.lineTo(xPos + 15, 37);
  ctx.lineTo(xPos + 8, 44);
  ctx.lineTo(xPos + 1, 37);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(state.minerals, xPos + 24, 37);

  xPos += 95;

  // HULL
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('HULL', xPos, 20);

  const hullBarW = 100;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(xPos, fuelY, hullBarW, fuelBarH);
  const hullPct = Math.max(0, Math.min(100, state.hull)) / 100;
  ctx.fillStyle = hullPct > 0.3 ? '#22c55e' : '#ef4444';
  ctx.fillRect(xPos, fuelY, hullBarW * hullPct, fuelBarH);
  ctx.strokeStyle = '#475569';
  ctx.strokeRect(xPos, fuelY, hullBarW, fuelBarH);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(state.hull)}%`, xPos + hullBarW + 36, 27);

  xPos += hullBarW + 60;

  // SURVEYED
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('SURVEYED', xPos, 20);
  ctx.fillStyle = state.surveyedCount >= WIN_SURVEYS ? '#22c55e' : '#ffffff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`${state.surveyedCount} / ${WIN_SURVEYS}`, xPos, 37);

  xPos += 100;

  // TIME
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText('MISSION TIME', xPos, 20);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 16px monospace';
  const mins = String(Math.floor(state.time / 60)).padStart(2, '0');
  const secs = String(Math.floor(state.time % 60)).padStart(2, '0');
  ctx.fillText(`${mins}:${secs}`, xPos, 37);
}

function drawMinimap(ctx, state, view) {
  const mapW = 210;
  const mapH = 132;
  const mapX = CANVAS_W - mapW - 16;
  // Bottom-right: the top-right corner hid planet labels (e.g. BOREAS in
  // the survey shot), and the bottom-right is free (log is bottom-left,
  // context hint is centered).
  const mapY = CANVAS_H - mapH - 16;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 26, 0.85)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.fillRect(mapX, mapY, mapW, mapH);
  ctx.strokeRect(mapX, mapY, mapW, mapH);

  // Scale factors
  const sx = mapW / WORLD_W;
  const sy = mapH / WORLD_H;

  // Draw Station
  const stX = mapX + STATION.x * sx;
  const stY = mapY + STATION.y * sy;
  ctx.fillStyle = '#3b82f6';
  ctx.fillRect(stX - 3, stY - 3, 6, 6);

  // Draw Planets
  for (const p of state.planets) {
    const px = mapX + p.x * sx;
    const py = mapY + p.y * sy;
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(px, py, p.surveyed ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (p.surveyed) {
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // Draw Viewport Rect
  const cam = view.camera;
  const vwX = mapX + cam.x * sx;
  const vwY = mapY + cam.y * sy;
  const vwW = CANVAS_W * sx;
  const vwH = CANVAS_H * sy;
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(vwX, vwY, vwW, vwH);

  // Draw Ship
  const shX = mapX + state.ship.x * sx;
  const shY = mapY + state.ship.y * sy;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(shX, shY, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawLogPanel(ctx, state) {
  const panelW = 460;
  const panelH = 150;
  const panelX = 16;
  const panelY = CANVAS_H - panelH - 16;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 12, 26, 0.85)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.fillRect(panelX, panelY, panelW, panelH);
  ctx.strokeRect(panelX, panelY, panelW, panelH);

  // Header
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('DISCOVERY LOG', panelX + 14, panelY + 12);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(panelX + 14, panelY + 32);
  ctx.lineTo(panelX + panelW - 14, panelY + 32);
  ctx.stroke();

  // Log entries (last 5)
  const logs = state.log.slice(0, 5);
  let ly = panelY + 40;
  ctx.font = '12px monospace';

  for (const entry of logs) {
    const mins = String(Math.floor(entry.t / 60)).padStart(2, '0');
    const secs = String(Math.floor(entry.t % 60)).padStart(2, '0');
    const timeStr = `[${mins}:${secs}]`;

    ctx.fillStyle = '#f59e0b';
    ctx.fillText(timeStr, panelX + 14, ly);

    ctx.fillStyle = '#cbd5e1';
    // Truncate text to fit max width roughly (approx 55 chars max). The
    // stored text already starts with "[mm:ss] " — strip it, the time
    // column above already shows it.
    let text = entry.text.replace(/^\[\d\d:\d\d\] /, '');
    if (text.length > 58) {
      text = text.substring(0, 55) + '...';
    }
    ctx.fillText(text, panelX + 85, ly);

    ly += 20;
  }

  ctx.restore();
}

function drawContextHint(ctx, state) {
  // Determine best hint based on proximity
  let hintText = '';
  const ship = state.ship;

  // Check station docking
  const distStation = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
  if (distStation <= STATION.radius + 60) {
    hintText = 'T — TRADE (2 min → 10 fuel)    Y — REPAIR (5 min → 25 hull)';
  } else {
    // Check planets
    let nearestP = null;
    let minDist = Infinity;
    for (const p of state.planets) {
      const d = Math.hypot(ship.x - p.x, ship.y - p.y);
      if (d < minDist) {
        minDist = d;
        nearestP = p;
      }
    }

    if (nearestP && minDist <= nearestP.radius + 90) {
      if (minDist <= nearestP.radius + 30 && nearestP.harvestable && nearestP.mineralYield > 0) {
        hintText = `F — HARVEST MINERALS from ${nearestP.name}  (3 fuel)`;
      } else {
        const scanCost = nearestP.surveyed ? '2 fuel' : '5 fuel';
        const action = nearestP.surveyed ? 'RE-SCAN' : 'SCAN';
        hintText = `E — ${action} ${nearestP.name.toUpperCase()}  (${scanCost})`;
      }
    } else if (state.navTarget) {
      hintText = 'CLICK space — clear nav target';
    }
  }

  if (!hintText) return;

  ctx.save();
  ctx.font = 'bold 13px system-ui, sans-serif';
  const textW = ctx.measureText(hintText).width;
  const boxW = textW + 32;
  const boxH = 34;
  const boxX = (CANVAS_W - boxW) / 2;
  const boxY = CANVAS_H - boxH - 24;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 1.5;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = '#22d3ee';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(hintText, CANVAS_W / 2, boxY + boxH / 2);
  ctx.restore();
}

function drawTitleScreen(ctx, state, view) {
  // Dim background
  ctx.fillStyle = 'rgba(5, 7, 15, 0.82)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.textAlign = 'center';

  // Title gradient
  const titleY = 130;
  const grad = ctx.createLinearGradient(0, titleY - 40, 0, titleY + 20);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(1, '#22d3ee');
  ctx.fillStyle = grad;
  ctx.font = 'bold 60px system-ui, sans-serif';
  ctx.fillText('STARLIGHT SURVEY', CANVAS_W / 2, titleY);

  // Subtitle
  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Chart all seven worlds of the Virellan Reach', CANVAS_W / 2, titleY + 44);

  // HOW TO PLAY box
  const boxW = 760;
  const boxH = 290;
  const boxX = (CANVAS_W - boxW) / 2;
  const boxY = 220;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText('MISSION BRIEFING & CONTROLS', CANVAS_W / 2, boxY + 28);

  ctx.textAlign = 'left';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';

  const col1X = boxX + 30;
  const col2X = boxX + 410;
  let rowY = boxY + 65;
  const rowH = 24;

  const instructions = [
    ['WASD / Arrows', 'Thrust and steer spacecraft'],
    ['Left Click', 'Set Navigation Target (Autopilot marker)'],
    ['E Key', 'Scan nearby planet (discovers world)'],
    ['F Key', 'Harvest minerals from surface'],
    ['T Key', 'Trade 2 minerals for 10 fuel (Haven Ring)'],
    ['Y Key', 'Repair 5 minerals for 25 hull (Haven Ring)'],
    ['P Key', 'Pause simulation'],
    ['M Key', 'Mute / Unmute audio'],
    ['R Key', 'Restart mission']
  ];

  instructions.forEach(([key, desc], idx) => {
    const rx = idx < 5 ? col1X : col2X;
    const ry = idx < 5 ? rowY + idx * rowH : rowY + (idx - 5) * rowH;

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(key, rx, ry);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(desc, rx + 130, ry);
  });

  // Best time display if available
  ctx.textAlign = 'center';
  if (typeof view.bestTimeMs === 'number') {
    const bSecs = view.bestTimeMs / 1000;
    const bm = String(Math.floor(bSecs / 60)).padStart(2, '0');
    const bs = String(Math.floor(bSecs % 60)).padStart(2, '0');
    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`BEST SURVEY: ${bm}:${bs}`, CANVAS_W / 2, boxY + boxH - 22);
  }

  // Blinking launch prompt
  const blink = Math.sin(view.time * 5) > 0;
  if (blink) {
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', CANVAS_W / 2, 560);
  }

  ctx.restore();
}

function drawEndScreen(ctx, state, title, subtitle, color) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.88)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.textAlign = 'center';

  // Title
  ctx.fillStyle = color;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(title, CANVAS_W / 2, 160);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(subtitle, CANVAS_W / 2, 210);

  // Stats Box
  const boxW = 500;
  const boxH = 240;
  const boxX = (CANVAS_W - boxW) / 2;
  const boxY = 250;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('MISSION DEBRIEF', CANVAS_W / 2, boxY + 30);

  const mins = String(Math.floor(state.time / 60)).padStart(2, '0');
  const secs = String(Math.floor(state.time % 60)).padStart(2, '0');
  const stats = [
    ['Survey Time', `${mins}:${secs}`],
    ['Worlds Charted', `${state.surveyedCount} / ${WIN_SURVEYS}`],
    ['Minerals Collected', String(state.minerals)],
    ['Station Trades', String(state.stats.trades)],
    ['Hull Integrity', `${Math.round(state.hull)}%`]
  ];

  ctx.font = '14px system-ui, sans-serif';
  let sy = boxY + 70;
  stats.forEach(([label, val]) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(label, boxX + 50, sy);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(val, boxX + boxW - 50, sy);
    ctx.font = '14px system-ui, sans-serif';

    sy += 30;
  });

  // Restart prompt
  ctx.textAlign = 'center';
  const blink = Math.sin(Date.now() * 0.005) > 0;
  if (blink) {
    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('PRESS R TO FLY AGAIN', CANVAS_W / 2, 540);
  }

  ctx.restore();
}

function drawPauseScreen(ctx, view) {
  ctx.fillStyle = 'rgba(5, 7, 15, 0.75)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 20);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to resume mission', CANVAS_W / 2, CANVAS_H / 2 + 25);
  ctx.restore();
}

export function renderGame(ctx, state, view) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  // Deep space background
  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // World objects with camera transform
  ctx.save();
  drawStarfield(ctx, state, view);
  drawNebulas(ctx, state, view);
  drawAsteroids(ctx, state, view);
  drawPlanets(ctx, state, view);
  drawStation(ctx, state, view);
  drawNavTarget(ctx, state, view);
  drawShip(ctx, state, view);
  ctx.restore();

  // HUD & UI overlays in screen space
  if (state.screen === 'play' || state.screen === 'paused') {
    drawHud(ctx, state);
    drawMinimap(ctx, state, view);
    drawLogPanel(ctx, state);
    drawContextHint(ctx, state);
  }

  if (state.screen === 'title') {
    drawTitleScreen(ctx, state, view);
  } else if (state.screen === 'victory') {
    drawEndScreen(ctx, state, 'MISSION COMPLETE', 'All seven worlds charted successfully!', '#22c55e');
  } else if (state.screen === 'stranded') {
    drawEndScreen(ctx, state, 'STRANDED', 'Out of fuel, adrift in the Virellan Reach.', '#ef4444');
  } else if (state.screen === 'destroyed') {
    drawEndScreen(ctx, state, 'SHIP LOST', 'Hull integrity compromised. Mission failed.', '#ef4444');
  }

  if (state.screen === 'paused') {
    drawPauseScreen(ctx, view);
  }
}
