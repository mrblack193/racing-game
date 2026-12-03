// The select screen: four circuit cards with drawn mini-maps,
// three car cards, and the single-race / championship toggle.
// Everything is clickable and arrow-key navigable — no hidden keys.

import { PLAYER_CARS, KMH_PER_PIXEL } from './config.js';
import { TRACK_DEFS, buildTrack } from './tracks.js';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';

// Built once so the cards can draw true circuit shapes and lengths.
const trackGeometries = TRACK_DEFS.map((def) => buildTrack(def));

export function trackLengthKm(index) {
  return (trackGeometries[index].length * 0.0016).toFixed(1);
}

function layout(view) {
  const cardW = Math.min(308, view.width * 0.42);
  const cardH = 168;
  const gridW = cardW * 2 + 16;
  const gridX = view.width / 2 - gridW / 2;
  const gridY = 148;
  const carW = Math.min(212, view.width * 0.27);
  const carH = 104;
  const carRowW = carW * 3 + 24;
  const carX = view.width / 2 - carRowW / 2;
  const carY = gridY + cardH * 2 + 44;
  return { cardW, cardH, gridX, gridY, carW, carH, carX, carY };
}

function drawMiniMap(ctx, index, x, y, w, h) {
  const track = trackGeometries[index];
  const theme = track.def.theme;
  ctx.fillStyle = theme.kind === 'night' ? '#0d1122' : theme.groundAlt;
  ctx.fillRect(x, y, w, h);
  const sx = w / track.world.width;
  const sy = h / track.world.height;
  ctx.strokeStyle = theme.edgeGlow || '#f4f6f8';
  ctx.lineWidth = 4;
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
  ctx.strokeStyle = theme.asphaltInner;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  const s0 = track.samples[0];
  ctx.fillStyle = '#ffd43b';
  ctx.fillRect(x + s0.x * sx - 2.5, y + s0.y * sy - 2.5, 5, 5);
}

function drawTrackCard(ctx, index, x, y, w, h, chosen, focused) {
  const def = TRACK_DEFS[index];
  ctx.fillStyle = chosen ? 'rgba(255,212,59,0.15)' : 'rgba(255,255,255,0.05)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = chosen ? '#ffd43b' : focused ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = chosen ? 3 : 1;
  ctx.strokeRect(x, y, w, h);
  drawMiniMap(ctx, index, x + 12, y + 10, w - 24, h - 78);
  ctx.textAlign = 'left';
  ctx.fillStyle = chosen ? '#ffd43b' : '#f4f6f8';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(def.name, x + 14, y + h - 40);
  ctx.font = `13.5px ${FONT}`;
  ctx.fillStyle = '#ced4da';
  ctx.fillText(`${trackLengthKm(index)} km · ${def.difficulty} · 3 laps`, x + 14, y + h - 18);
  ctx.textAlign = 'right';
  ctx.fillStyle = def.theme.kind === 'night' ? '#22d3ee' : def.theme.kind === 'desert' ? '#ffb86b' : def.theme.kind === 'sunset' ? '#ffa8a8' : '#b2f2bb';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(def.theme.kind.toUpperCase(), x + w - 12, y + h - 40);
}

function drawCarCard(ctx, index, x, y, w, h, chosen, focused) {
  const car = PLAYER_CARS[index];
  ctx.fillStyle = chosen ? 'rgba(255,212,59,0.15)' : 'rgba(255,255,255,0.05)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = chosen ? '#ffd43b' : focused ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = chosen ? 3 : 1;
  ctx.strokeRect(x, y, w, h);
  ctx.fillStyle = car.body;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + 30, 40, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = car.accent;
  ctx.fillRect(x + w / 2 - 22, y + 24, 44, 8);
  ctx.textAlign = 'center';
  ctx.fillStyle = chosen ? '#ffd43b' : '#f4f6f8';
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(car.name, x + w / 2, y + 66);
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = '#ced4da';
  ctx.fillText(car.blurb, x + w / 2, y + 84);
  ctx.fillText(`Top ${Math.round(car.topSpeed * KMH_PER_PIXEL)} km/h · Grip ${car.grip.toFixed(1)}`, x + w / 2, y + 99);
}

export function drawSelectScreen(ctx, view, selection, tick) {
  const grad = ctx.createLinearGradient(0, 0, 0, view.height);
  grad.addColorStop(0, '#14202e');
  grad.addColorStop(1, '#0a141f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, view.width, view.height);
  const L = layout(view);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = `bold 46px ${FONT}`;
  ctx.fillText('APEX BLOOM GP', view.width / 2, 58);
  ctx.fillStyle = '#d3f9d8';
  ctx.font = `16px ${FONT}`;
  ctx.fillText('Four circuits. Three cars. One champion.', view.width / 2, 84);

  // Mode toggle
  const modes = [
    { id: 'single', label: 'SINGLE RACE' },
    { id: 'championship', label: 'CHAMPIONSHIP · 4 ROUNDS' },
  ];
  modes.forEach((mode, i) => {
    const x = view.width / 2 - 250 + i * 256;
    const chosen = selection.mode === mode.id;
    ctx.fillStyle = chosen ? '#ffd43b' : 'rgba(255,255,255,0.08)';
    ctx.fillRect(x, 98, 244, 34);
    ctx.fillStyle = chosen ? '#14202e' : '#f4f6f8';
    ctx.font = `bold 14.5px ${FONT}`;
    ctx.fillText(mode.label, x + 122, 120);
  });

  TRACK_DEFS.forEach((def, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = L.gridX + col * (L.cardW + 16);
    const y = L.gridY + row * (L.cardH + 14);
    drawTrackCard(ctx, i, x, y, L.cardW, L.cardH, selection.track === i, selection.focus === 'track');
  });

  ctx.fillStyle = '#f4f6f8';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(selection.mode === 'championship'
    ? 'Championship: all 4 circuits in order — points 10/8/6/4/2/1'
    : TRACK_DEFS[selection.track].blurb, view.width / 2, L.carY - 14);

  PLAYER_CARS.forEach((car, i) => {
    const x = L.carX + i * (L.carW + 12);
    drawCarCard(ctx, i, x, L.carY, L.carW, L.carH, selection.car === i, selection.focus === 'car');
  });

  const pulse = 0.78 + Math.sin(tick * 4) * 0.22;
  ctx.fillStyle = `rgba(81,207,102,${pulse})`;
  ctx.fillRect(view.width / 2 - 120, L.carY + L.carH + 18, 240, 50);
  ctx.fillStyle = '#0d2115';
  ctx.font = `bold 23px ${FONT}`;
  ctx.fillText(selection.mode === 'championship' ? 'START ROUND 1' : 'START RACE', view.width / 2, L.carY + L.carH + 51);

  ctx.fillStyle = '#adb5bd';
  ctx.font = `13.5px ${FONT}`;
  ctx.fillText('Arrows choose · Tab switch track/car · M mode · Enter start · Drive: WASD/arrows · Space drift · Shift/E nitro', view.width / 2, view.height - 16);
}

// Maps a click to a select-screen action, or null.
export function selectHitTest(view, x, y) {
  const L = layout(view);
  for (let i = 0; i < TRACK_DEFS.length; i++) {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = L.gridX + col * (L.cardW + 16);
    const cy = L.gridY + row * (L.cardH + 14);
    if (x >= cx && x <= cx + L.cardW && y >= cy && y <= cy + L.cardH) return { type: 'track', index: i };
  }
  for (let i = 0; i < PLAYER_CARS.length; i++) {
    const cx = L.carX + i * (L.carW + 12);
    if (x >= cx && x <= cx + L.carW && y >= L.carY && y <= L.carY + L.carH) return { type: 'car', index: i };
  }
  if (y >= 98 && y <= 132) {
    if (x >= view.width / 2 - 250 && x < view.width / 2 - 6) return { type: 'mode', mode: 'single' };
    if (x >= view.width / 2 + 6 && x <= view.width / 2 + 250) return { type: 'mode', mode: 'championship' };
  }
  const sy = L.carY + L.carH + 18;
  if (x >= view.width / 2 - 120 && x <= view.width / 2 + 120 && y >= sy && y <= sy + 50) return { type: 'start' };
  return null;
}
