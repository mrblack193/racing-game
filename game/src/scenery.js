// Trackside scenery: deterministic decoration scattered clear of
// the asphalt, themed per circuit — park trees and flower beds by
// day, palms and shore rocks at sunset, lit city blocks and neon
// signs at night, cacti and mesas in the desert. Built once per
// race and painted onto the track canvas.

import { TRACK_WIDTH, RUNOFF_WIDTH } from './config.js';

function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clearOfTrack(track, x, y, margin) {
  for (let j = 0; j < track.count; j += 14) {
    const p = track.samples[j];
    if (Math.hypot(p.x - x, p.y - y) < TRACK_WIDTH / 2 + RUNOFF_WIDTH + margin) return false;
  }
  return true;
}

// Returns scenery items {kind, x, y, size, seed} for the track theme.
export function buildScenery(track) {
  const kind = track.def.theme.scenery;
  const rng = seededRandom(track.def.id.length * 7919 + 101);
  const items = [];
  const attempts = kind === 'city' ? 520 : 380;
  for (let i = 0; i < attempts; i++) {
    const x = 40 + rng() * (track.world.width - 80);
    const y = 40 + rng() * (track.world.height - 80);
    if (!clearOfTrack(track, x, y, 30)) continue;
    const roll = rng();
    if (kind === 'park') {
      items.push({ kind: roll < 0.72 ? 'tree' : 'flowers', x, y, size: 12 + rng() * 16, seed: rng() });
    } else if (kind === 'coast') {
      items.push({ kind: roll < 0.55 ? 'palm' : roll < 0.82 ? 'rock' : 'flowers', x, y, size: 11 + rng() * 15, seed: rng() });
    } else if (kind === 'city') {
      items.push({ kind: roll < 0.62 ? 'building' : roll < 0.85 ? 'neon' : 'lamp', x, y, size: 20 + rng() * 30, seed: rng() });
    } else {
      items.push({ kind: roll < 0.5 ? 'cactus' : roll < 0.8 ? 'rock' : 'mesa', x, y, size: 10 + rng() * 18, seed: rng() });
    }
  }
  return items;
}

function drawTree(ctx, item) {
  const r = item.size;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.arc(item.x + 4, item.y + 5, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = item.seed < 0.5 ? '#2f7d3c' : '#3c9950';
  ctx.beginPath(); ctx.arc(item.x, item.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(item.x - r * 0.3, item.y - r * 0.3, r * 0.45, 0, Math.PI * 2); ctx.fill();
}

function drawFlowers(ctx, item) {
  const hues = ['#ff8fab', '#ffd43b', '#e599f7', '#ffa8a8'];
  const rng = seededRandom(Math.floor(item.seed * 100000) + 7);
  ctx.fillStyle = hues[Math.floor(rng() * hues.length)];
  for (let k = 0; k < 8; k++) {
    ctx.beginPath();
    ctx.arc(item.x + (rng() - 0.5) * 36, item.y + (rng() - 0.5) * 36, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPalm(ctx, item) {
  const r = item.size;
  ctx.strokeStyle = '#6d4c2f';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(item.x, item.y + r);
  ctx.quadraticCurveTo(item.x + r * 0.3, item.y, item.x + r * 0.5, item.y - r * 0.7);
  ctx.stroke();
  ctx.strokeStyle = '#2f8f4e';
  ctx.lineWidth = 3;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + item.seed * 3;
    ctx.beginPath();
    ctx.moveTo(item.x + r * 0.5, item.y - r * 0.7);
    ctx.quadraticCurveTo(
      item.x + r * 0.5 + Math.cos(a) * r * 0.7, item.y - r * 0.7 + Math.sin(a) * r * 0.4 - 4,
      item.x + r * 0.5 + Math.cos(a) * r * 1.15, item.y - r * 0.7 + Math.sin(a) * r * 0.6 + 5,
    );
    ctx.stroke();
  }
}

function drawRock(ctx, item, warm) {
  const r = item.size;
  ctx.fillStyle = warm ? '#a9713f' : '#8a8f98';
  ctx.beginPath();
  ctx.moveTo(item.x - r, item.y + r * 0.5);
  ctx.lineTo(item.x - r * 0.4, item.y - r * 0.7);
  ctx.lineTo(item.x + r * 0.5, item.y - r * 0.45);
  ctx.lineTo(item.x + r, item.y + r * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.moveTo(item.x - r * 0.4, item.y - r * 0.7);
  ctx.lineTo(item.x + r * 0.5, item.y - r * 0.45);
  ctx.lineTo(item.x, item.y + r * 0.1);
  ctx.closePath();
  ctx.fill();
}

function drawCactus(ctx, item) {
  const r = item.size;
  ctx.strokeStyle = '#2e7d46';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(item.x, item.y + r);
  ctx.lineTo(item.x, item.y - r);
  ctx.stroke();
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.moveTo(item.x, item.y - r * 0.2);
  ctx.lineTo(item.x - r * 0.55, item.y - r * 0.2);
  ctx.lineTo(item.x - r * 0.55, item.y - r * 0.6);
  ctx.moveTo(item.x, item.y + r * 0.15);
  ctx.lineTo(item.x + r * 0.55, item.y + r * 0.15);
  ctx.lineTo(item.x + r * 0.55, item.y - r * 0.3);
  ctx.stroke();
}

function drawMesa(ctx, item) {
  const w = item.size * 3.2;
  const h = item.size * 1.5;
  ctx.fillStyle = '#b06a35';
  ctx.fillRect(item.x - w / 2, item.y - h / 2, w, h);
  ctx.fillStyle = '#c47c42';
  ctx.fillRect(item.x - w / 2, item.y - h / 2, w, h * 0.35);
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(item.x - w / 2, item.y + h * 0.2, w, 3);
}

function drawBuilding(ctx, item) {
  const w = item.size * 1.7;
  const h = item.size * 1.25;
  ctx.fillStyle = '#1a2038';
  ctx.fillRect(item.x - w / 2, item.y - h / 2, w, h);
  ctx.strokeStyle = 'rgba(120,140,220,0.35)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(item.x - w / 2, item.y - h / 2, w, h);
  const rng = seededRandom(Math.floor(item.seed * 100000) + 31);
  for (let wy = item.y - h / 2 + 6; wy < item.y + h / 2 - 5; wy += 9) {
    for (let wx = item.x - w / 2 + 6; wx < item.x + w / 2 - 5; wx += 9) {
      if (rng() < 0.45) continue;
      ctx.fillStyle = rng() < 0.8 ? 'rgba(255,214,120,0.85)' : 'rgba(140,220,255,0.85)';
      ctx.fillRect(wx, wy, 4, 4.5);
    }
  }
}

const NEON_SIGNS = [
  { text: 'APEX', color: '#22d3ee' },
  { text: 'GP', color: '#f0abfc' },
  { text: 'NITRO', color: '#facc15' },
  { text: '24H', color: '#4ade80' },
  { text: 'DRIFT', color: '#fb7185' },
];

function drawNeon(ctx, item) {
  const sign = NEON_SIGNS[Math.floor(item.seed * NEON_SIGNS.length) % NEON_SIGNS.length];
  ctx.save();
  ctx.shadowColor = sign.color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = sign.color;
  ctx.lineWidth = 2;
  const w = 58;
  const h = 24;
  ctx.strokeRect(item.x - w / 2, item.y - h / 2, w, h);
  ctx.fillStyle = sign.color;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(sign.text, item.x, item.y + 5);
  ctx.restore();
}

function drawLamp(ctx, item) {
  const grad = ctx.createRadialGradient(item.x, item.y, 1, item.x, item.y, 26);
  grad.addColorStop(0, 'rgba(255,224,150,0.55)');
  grad.addColorStop(1, 'rgba(255,224,150,0)');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(item.x, item.y, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath(); ctx.arc(item.x, item.y, 3, 0, Math.PI * 2); ctx.fill();
}

export function paintScenery(ctx, items, themeKind) {
  for (const item of items) {
    switch (item.kind) {
      case 'tree': drawTree(ctx, item); break;
      case 'flowers': drawFlowers(ctx, item); break;
      case 'palm': drawPalm(ctx, item); break;
      case 'rock': drawRock(ctx, item, themeKind === 'desert'); break;
      case 'cactus': drawCactus(ctx, item); break;
      case 'mesa': drawMesa(ctx, item); break;
      case 'building': drawBuilding(ctx, item); break;
      case 'neon': drawNeon(ctx, item); break;
      case 'lamp': drawLamp(ctx, item); break;
      default: break;
    }
  }
}

// The grandstand beside the start straight, tinted per theme.
export function paintGrandstand(ctx, track) {
  const theme = track.def.theme;
  const p = track.samples[0];
  const gx = p.x + p.nx * (TRACK_WIDTH / 2 + RUNOFF_WIDTH + 60);
  const gy = p.y + p.ny * (TRACK_WIDTH / 2 + RUNOFF_WIDTH + 60);
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  ctx.fillStyle = theme.kind === 'night' ? '#232946' : '#39424e';
  ctx.fillRect(-90, -26, 180, 52);
  ctx.fillStyle = theme.kind === 'night' ? '#22d3ee' : '#e9ecef';
  ctx.fillRect(-90, -26, 180, 10);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = ['#ffd43b', '#ff8787', '#74c0fc', '#b2f2bb'][i % 4];
    ctx.fillRect(-84 + (i % 30) * 5.6, -12 + Math.floor(i / 30) * 12, 3.4, 3.4);
  }
  ctx.restore();
}
