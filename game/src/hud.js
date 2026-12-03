// Heads-up display and screens. Instruments live in the frame corners
// so the road stays clear: lap and position top-left, speed top-right,
// minimap bottom-left, lap times bottom-right.

import { RACE_LAPS, KMH_PER_PIXEL } from './config.js';
import { currentLap, formatRaceTime, PHASE_COUNTDOWN } from './race.js';
import { drawMinimap } from './render.js';
import { championshipStandings } from './championship.js';

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,18,14,0.78)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
}

function ordinal(n) {
  return ['1st', '2nd', '3rd', '4th', '5th', '6th'][n - 1] || `${n}th`;
}

export function drawHud(ctx, race, view, champInfo = null) {
  const player = race.player;
  const speedKmh = Math.round(Math.hypot(player.vx, player.vy) * KMH_PER_PIXEL);

  // Top-left: lap counter and race position.
  panel(ctx, 14, 14, 212, champInfo ? 106 : 86);
  ctx.fillStyle = '#ffd43b';
  ctx.font = `bold 30px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${currentLap(player)}/${RACE_LAPS}`, 28, 52);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(`POS ${ordinal(player.position)} of ${race.cars.length}`, 28, 84);
  if (champInfo) {
    ctx.font = `bold 13.5px ${FONT}`;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`CHAMPIONSHIP · ROUND ${champInfo.round}/${champInfo.total}`, 28, 106);
  }

  // Top-right: speed readout with a bar, nitro meter beneath it.
  panel(ctx, view.width - 226, 14, 212, 112);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.boosting ? '#7dd3fc' : '#f4f6f8';
  ctx.font = `bold 38px ${FONT}`;
  ctx.fillText(`${speedKmh}`, view.width - 86, 56);
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = '#adb5bd';
  ctx.fillText('km/h', view.width - 30, 56);
  const frac = Math.min(1, speedKmh / 310);
  ctx.fillStyle = '#343a40';
  ctx.fillRect(view.width - 212, 66, 184, 9);
  ctx.fillStyle = frac > 0.82 ? '#ff6b6b' : '#ffd43b';
  ctx.fillRect(view.width - 212, 66, 184 * frac, 9);
  ctx.textAlign = 'left';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillStyle = player.boosting ? '#7dd3fc' : '#adb5bd';
  ctx.fillText(player.boosting ? 'NITRO!' : 'NITRO', view.width - 212, 94);
  ctx.fillStyle = '#343a40';
  ctx.fillRect(view.width - 212, 100, 184, 11);
  ctx.fillStyle = player.boosting ? '#38bdf8' : '#22d3ee';
  ctx.fillRect(view.width - 212, 100, 184 * Math.max(0, Math.min(1, player.boost)), 11);

  // Bottom-right: lap times.
  panel(ctx, view.width - 226, view.height - 104, 212, 90);
  ctx.textAlign = 'left';
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = '#adb5bd';
  ctx.fillText('TIME', view.width - 212, view.height - 76);
  ctx.fillText('LAST', view.width - 212, view.height - 52);
  ctx.fillText('BEST', view.width - 212, view.height - 28);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatRaceTime(race.time), view.width - 30, view.height - 76);
  ctx.fillText(formatRaceTime(player.lastLapTime || 0), view.width - 30, view.height - 52);
  ctx.fillText(formatRaceTime(player.bestLapTime || 0), view.width - 30, view.height - 28);

  drawMinimap(ctx, race, 22, view.height - 150, 176, 128);

  if (player.wrongWay && race.phase !== PHASE_COUNTDOWN) {
    ctx.fillStyle = 'rgba(200,30,30,0.85)';
    ctx.font = `bold 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WRONG WAY', view.width / 2, 64);
  }
  if (race.goFlash > 0) {
    ctx.fillStyle = `rgba(81,207,102,${Math.min(1, race.goFlash)})`;
    ctx.font = `bold 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('GO!', view.width / 2, view.height / 2 - 90);
  }
}

export function drawCountdownLights(ctx, race, view) {
  const cx = view.width / 2;
  const cy = 96;
  panel(ctx, cx - 110, cy - 34, 220, 68);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < race.lightsLit ? '#e03131' : '#3a3f47';
    ctx.beginPath();
    ctx.arc(cx - 56 + i * 56, cy, 19, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.stroke();
  }
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `bold 19px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(race.lightsLit >= 3 ? 'READY…' : 'ON THE GRID', cx, cy + 62);
}

export function drawPauseScreen(ctx, view) {
  ctx.fillStyle = 'rgba(8,14,10,0.62)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `bold 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', view.width / 2, view.height / 2 - 10);
  ctx.font = `18px ${FONT}`;
  ctx.fillText('P resume · R restart race', view.width / 2, view.height / 2 + 28);
}

export function drawResultsScreen(ctx, race, view) {
  ctx.fillStyle = 'rgba(8,14,10,0.72)';
  ctx.fillRect(0, 0, view.width, view.height);
  const cx = view.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd43b';
  ctx.font = `bold 42px ${FONT}`;
  ctx.fillText('FINISH', cx, 110);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `19px ${FONT}`;
  ctx.fillText(`${race.track.def.name} · ${RACE_LAPS} laps · best lap ${formatRaceTime(race.player.bestLapTime)}`, cx, 142);

  const x = cx - 260;
  let y = 196;
  panel(ctx, x - 16, y - 34, 552, race.standings.length * 44 + 58);
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = '#adb5bd';
  ctx.textAlign = 'left';
  ctx.fillText('POS', x, y);
  ctx.fillText('DRIVER', x + 70, y);
  ctx.textAlign = 'right';
  ctx.fillText('TIME', x + 500, y);
  y += 16;
  for (const car of race.standings) {
    y += 44;
    if (car.isPlayer) {
      ctx.fillStyle = 'rgba(255,212,59,0.16)';
      ctx.fillRect(x - 8, y - 26, 536, 36);
    }
    ctx.fillStyle = car.driver.body;
    ctx.fillRect(x + 52, y - 17, 12, 12);
    ctx.fillStyle = car.isPlayer ? '#ffd43b' : '#f4f6f8';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(ordinal(car.position), x, y);
    ctx.fillText(car.isPlayer ? 'YOU' : car.driver.name, x + 70, y);
    ctx.textAlign = 'right';
    ctx.fillText(formatRaceTime(car.finishTime), x + 500, y);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#51cf66';
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillText('Press R or click to race again', cx, y + 64);
}

// Championship standings between rounds, and the champion screen
// after the final race.
export function drawChampionshipScreen(ctx, champ, view) {
  ctx.fillStyle = 'rgba(8,14,20,0.78)';
  ctx.fillRect(0, 0, view.width, view.height);
  const cx = view.width / 2;
  ctx.textAlign = 'center';
  const standings = championshipStandings(champ);
  ctx.fillStyle = '#ffd43b';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText(champ.finished ? 'CHAMPION' : `ROUND ${champ.round} COMPLETE`, cx, 104);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = `19px ${FONT}`;
  ctx.fillText(champ.finished
    ? `${standings[0].isPlayer ? 'YOU' : standings[0].name} takes the Apex Bloom title`
    : `Championship standings after ${champ.round} of ${champ.totalRounds} rounds`, cx, 136);

  const x = cx - 270;
  let y = 196;
  panel(ctx, x - 16, y - 34, 572, standings.length * 44 + 58);
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillStyle = '#adb5bd';
  ctx.textAlign = 'left';
  ctx.fillText('POS', x, y);
  ctx.fillText('DRIVER', x + 66, y);
  ctx.textAlign = 'right';
  ctx.fillText('PTS', x + 440, y);
  ctx.fillText('LAST RACE', x + 536, y);
  y += 16;
  standings.forEach((row, i) => {
    y += 44;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,212,59,0.16)';
      ctx.fillRect(x - 8, y - 26, 556, 36);
    }
    ctx.fillStyle = row.isPlayer ? '#ffd43b' : '#f4f6f8';
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(ordinal(i + 1), x, y);
    ctx.fillText(row.isPlayer ? 'YOU' : row.name, x + 66, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${row.points}`, x + 440, y);
    const gained = champ.lastRacePoints.get(row.name) || 0;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`+${gained}`, x + 536, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#51cf66';
  ctx.font = `bold 21px ${FONT}`;
  ctx.fillText(champ.finished ? 'Press Enter or click for the select screen' : 'Press Enter or click for the next round', cx, y + 66);
}
