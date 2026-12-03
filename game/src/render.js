// Rendering: the circuit is painted once onto an off-screen canvas
// (grass, asphalt, kerbs, start line, grandstand, trees), then each
// frame blits the camera window, lays skid marks, particles and cars.

import { TRACK_WIDTH, RUNOFF_WIDTH } from './config.js';
import { sampleAt } from './tracks.js';
import { drawParticles } from './particles.js';
import { buildScenery, paintScenery, paintGrandstand } from './scenery.js';

function strokeCenterline(ctx, track, width, style) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.stroke();
}

function paintKerbs(ctx, track) {
  const theme = track.def.theme;
  const half = TRACK_WIDTH / 2;
  for (let i = 0; i < track.count; i += 6) {
    const a = sampleAt(track, i);
    const b = sampleAt(track, i + 6);
    ctx.fillStyle = (i / 6) % 2 === 0 ? theme.kerbA : theme.kerbB;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * side * half, a.y + a.ny * side * half);
      ctx.lineTo(b.x + b.nx * side * half, b.y + b.ny * side * half);
      ctx.lineTo(b.x + b.nx * side * (half + 13), b.y + b.ny * side * (half + 13));
      ctx.lineTo(a.x + a.nx * side * (half + 13), a.y + a.ny * side * (half + 13));
      ctx.closePath();
      ctx.fill();
    }
  }
}

function paintStartLine(ctx, track) {
  const p = track.samples[0];
  const half = TRACK_WIDTH / 2;
  const squares = 8;
  const cell = TRACK_WIDTH / squares;
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < squares; i++) {
      ctx.fillStyle = (i + row) % 2 === 0 ? '#14161a' : '#f4f6f8';
      const lateral = -half + i * cell;
      const along = row * cell;
      const cx = p.x + p.nx * (lateral + cell / 2) + p.tx * along;
      const cy = p.y + p.ny * (lateral + cell / 2) + p.ty * along;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.fillRect(-cell / 2, -cell / 2, cell, cell);
      ctx.restore();
    }
  }
  // Start gantry: two posts and a banner naming the circuit.
  ctx.fillStyle = '#2b2f36';
  for (const side of [-1, 1]) {
    ctx.fillRect(p.x + p.nx * side * (half + 22) - 5, p.y + p.ny * side * (half + 22) - 5, 10, 10);
  }
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  ctx.fillStyle = track.def.theme.banner;
  ctx.fillRect(-9, -half - 26, 18, TRACK_WIDTH + 52);
  ctx.fillStyle = track.def.theme.bannerText;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillText(track.def.name.toUpperCase(), 0, 5);
  ctx.restore();
  ctx.restore();
}

// Themed ground: mown stripes by day, city blocks grid at night,
// wind streaks in the desert — subtle texture under the scenery.
function paintGround(ctx, track) {
  const theme = track.def.theme;
  ctx.fillStyle = theme.ground;
  ctx.fillRect(0, 0, track.world.width, track.world.height);
  ctx.fillStyle = theme.groundAlt;
  if (theme.kind === 'night') {
    for (let x = 0; x < track.world.width; x += 190) ctx.fillRect(x, 0, 3, track.world.height);
    for (let y = 0; y < track.world.height; y += 190) ctx.fillRect(0, y, track.world.width, 3);
  } else if (theme.kind === 'desert') {
    for (let y = 0; y < track.world.height; y += 130) ctx.fillRect(0, y, track.world.width, 46);
  } else {
    for (let x = 0; x < track.world.width; x += 160) ctx.fillRect(x, 0, 80, track.world.height);
  }
}

// Nitro pads: glowing chevrons painted on the straights.
function paintBoostPads(ctx, track) {
  for (const pad of track.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(Math.atan2(pad.ty, pad.tx));
    ctx.fillStyle = 'rgba(34,211,238,0.85)';
    for (let i = 0; i < 3; i++) {
      const x = -26 + i * 20;
      ctx.beginPath();
      ctx.moveTo(x, -34);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x, 34);
      ctx.lineTo(x + 7, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function buildTrackCanvas(track) {
  const canvas = document.createElement('canvas');
  canvas.width = track.world.width;
  canvas.height = track.world.height;
  const ctx = canvas.getContext('2d');
  const theme = track.def.theme;
  paintGround(ctx, track);
  paintScenery(ctx, buildScenery(track), theme.kind);
  paintGrandstand(ctx, track);
  // Runoff apron, then kerbs, then the asphalt itself. Night
  // circuits get a glowing edge under the kerbs.
  strokeCenterline(ctx, track, TRACK_WIDTH + RUNOFF_WIDTH * 2, theme.runoff);
  if (theme.edgeGlow) {
    ctx.save();
    ctx.shadowColor = theme.edgeGlow;
    ctx.shadowBlur = 18;
    strokeCenterline(ctx, track, TRACK_WIDTH + 16, theme.edgeGlow);
    ctx.restore();
  }
  paintKerbs(ctx, track);
  strokeCenterline(ctx, track, TRACK_WIDTH, theme.asphalt);
  strokeCenterline(ctx, track, TRACK_WIDTH - 26, theme.asphaltInner);
  paintBoostPads(ctx, track);
  // Dashed center guide, faint.
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  ctx.setLineDash([18, 22]);
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  // Checkpoint sector lines.
  ctx.strokeStyle = 'rgba(255,212,59,0.35)';
  ctx.lineWidth = 5;
  for (const frac of [0.25, 0.5, 0.75]) {
    const p = track.samples[Math.floor(track.count * frac)];
    ctx.beginPath();
    ctx.moveTo(p.x - p.nx * TRACK_WIDTH / 2, p.y - p.ny * TRACK_WIDTH / 2);
    ctx.lineTo(p.x + p.nx * TRACK_WIDTH / 2, p.y + p.ny * TRACK_WIDTH / 2);
    ctx.stroke();
  }
  paintStartLine(ctx, track);
  return canvas;
}

// One car, drawn top-down. Silhouette varies by shape so rivals read
// apart at a glance: wedge, GT, buggy, hatch and pickup.
export function drawCar(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.heading);
  const { body, accent, shape } = car.driver;
  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 24, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels
  ctx.fillStyle = '#14161a';
  const steerAngle = car.steerVisual * 0.42;
  for (const [wx, wy, front] of [[13, -11, 1], [13, 11, 1], [-14, -11, 0], [-14, 11, 0]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (front) ctx.rotate(steerAngle);
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  }
  // Body by silhouette
  ctx.fillStyle = body;
  ctx.beginPath();
  if (shape === 'wedge') {
    ctx.moveTo(24, 0); ctx.lineTo(10, -10); ctx.lineTo(-16, -11); ctx.lineTo(-21, -6);
    ctx.lineTo(-21, 6); ctx.lineTo(-16, 11); ctx.lineTo(10, 10); ctx.closePath();
  } else if (shape === 'buggy') {
    ctx.moveTo(20, -6); ctx.lineTo(22, 0); ctx.lineTo(20, 6); ctx.lineTo(6, 9);
    ctx.lineTo(-12, 9); ctx.lineTo(-18, 5); ctx.lineTo(-18, -5); ctx.lineTo(-12, -9); ctx.lineTo(6, -9); ctx.closePath();
  } else if (shape === 'hatch') {
    ctx.moveTo(18, -8); ctx.quadraticCurveTo(23, 0, 18, 8); ctx.lineTo(-14, 10);
    ctx.quadraticCurveTo(-21, 0, -14, -10); ctx.closePath();
  } else if (shape === 'pickup') {
    ctx.moveTo(22, -9); ctx.lineTo(22, 9); ctx.lineTo(-20, 10); ctx.lineTo(-20, -10); ctx.closePath();
  } else { // gt
    ctx.moveTo(23, -5); ctx.quadraticCurveTo(24, 0, 23, 5); ctx.lineTo(4, 10);
    ctx.lineTo(-17, 9); ctx.lineTo(-21, 4); ctx.lineTo(-21, -4); ctx.lineTo(-17, -9); ctx.lineTo(4, -10); ctx.closePath();
  }
  ctx.fill();
  // Cabin and details
  ctx.fillStyle = 'rgba(16,24,32,0.85)';
  if (shape === 'pickup') {
    ctx.fillRect(2, -7, 12, 14);
    ctx.fillStyle = accent;
    ctx.fillRect(-18, -8, 16, 16);
  } else if (shape === 'buggy') {
    ctx.beginPath(); ctx.arc(-2, 0, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(-20, -11, 4, 22);
  } else {
    ctx.beginPath();
    ctx.moveTo(9, -6); ctx.lineTo(-3, -7); ctx.lineTo(-9, -4); ctx.lineTo(-9, 4); ctx.lineTo(-3, 7); ctx.lineTo(9, 6); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.fillRect(12, -2.4, 10, 4.8);
    if (shape === 'gt' || shape === 'wedge') ctx.fillRect(-21, -10, 4, 20);
  }
  if (car.scrapeFlash > 0.2) {
    ctx.strokeStyle = `rgba(255,220,120,${car.scrapeFlash})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 25, 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  if (car.isPlayer) {
    ctx.fillStyle = '#ffd43b';
    ctx.beginPath();
    ctx.moveTo(car.x, car.y - 34);
    ctx.lineTo(car.x - 7, car.y - 45);
    ctx.lineTo(car.x + 7, car.y - 45);
    ctx.closePath();
    ctx.fill();
  }
}

export function computeCamera(race, view) {
  const car = race.player;
  const lookX = car.x + car.vx * 0.32;
  const lookY = car.y + car.vy * 0.32;
  const camX = Math.max(view.width / 2, Math.min(race.track.world.width - view.width / 2, lookX));
  const camY = Math.max(view.height / 2, Math.min(race.track.world.height - view.height / 2, lookY));
  return { x: camX, y: camY };
}

// Headlight cones for night racing: a soft wedge of light ahead
// of every car, brighter for the player.
function drawHeadlights(ctx, race) {
  for (const car of race.cars) {
    const fx = Math.cos(car.heading);
    const fy = Math.sin(car.heading);
    const reach = car.isPlayer ? 230 : 180;
    const grad = ctx.createRadialGradient(car.x, car.y, 8, car.x + fx * reach * 0.6, car.y + fy * reach * 0.6, reach);
    grad.addColorStop(0, 'rgba(255,240,190,0.34)');
    grad.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(car.x, car.y);
    const spread = 0.42;
    ctx.lineTo(car.x + Math.cos(car.heading - spread) * reach, car.y + Math.sin(car.heading - spread) * reach);
    ctx.lineTo(car.x + Math.cos(car.heading + spread) * reach, car.y + Math.sin(car.heading + spread) * reach);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawScene(ctx, race, trackCanvas, skidCanvas, particles, camera, view, shake) {
  ctx.fillStyle = race.track.def.theme.groundAlt;
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.save();
  const shX = shake > 0 ? (Math.random() - 0.5) * shake * 9 : 0;
  const shY = shake > 0 ? (Math.random() - 0.5) * shake * 9 : 0;
  ctx.translate(view.width / 2 - camera.x + shX, view.height / 2 - camera.y + shY);
  ctx.drawImage(trackCanvas, 0, 0);
  ctx.drawImage(skidCanvas, 0, 0);
  drawParticles(ctx, particles);
  if (race.track.def.theme.kind === 'night') drawHeadlights(ctx, race);
  const sorted = [...race.cars].sort((a, b) => a.y - b.y);
  for (const car of sorted) drawCar(ctx, car);
  ctx.restore();
  drawSpeedStreaks(ctx, race, view);
}

// Radial streaks at the frame edge sell speed without touching the road.
function drawSpeedStreaks(ctx, race, view) {
  const speed = Math.hypot(race.player.vx, race.player.vy);
  const intensity = Math.max(0, (speed - 300) / 220) + (race.player.boosting ? 0.7 : 0);
  if (intensity <= 0) return;
  ctx.strokeStyle = `rgba(255,255,255,${0.16 * intensity})`;
  ctx.lineWidth = 2;
  const cx = view.width / 2;
  const cy = view.height / 2;
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2 + speed * 0.002;
    const r0 = Math.max(view.width, view.height) * 0.42;
    const r1 = r0 + 26 + intensity * 40;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * r0, cy + Math.sin(angle) * r0);
    ctx.lineTo(cx + Math.cos(angle) * r1, cy + Math.sin(angle) * r1);
    ctx.stroke();
  }
}

export function drawMinimap(ctx, race, x, y, w, h) {
  const track = race.track;
  ctx.fillStyle = 'rgba(10,18,14,0.78)';
  ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.strokeRect(x - 8, y - 8, w + 16, h + 16);
  const sx = w / track.world.width;
  const sy = h / track.world.height;
  ctx.strokeStyle = '#e9ecef';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    if (i % 3 !== 0) return;
    const px = x + p.x * sx;
    const py = y + p.y * sy;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = '#495057';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Start tick
  const s0 = track.samples[0];
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(x + s0.x * sx - 2, y + s0.y * sy - 2, 4, 4);
  for (const car of race.cars) {
    ctx.fillStyle = car.isPlayer ? '#ffd43b' : car.driver.body;
    ctx.beginPath();
    ctx.arc(x + car.x * sx, y + car.y * sy, car.isPlayer ? 4.4 : 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#14161a';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}
