// Particles and skid marks: the visible language of speed — dust off
// the racing line, sparks off the barrier, smoke in a drift, and dark
// rubber laid down where tyres slide.

const MAX_PARTICLES = 420;

export function createParticleField() {
  return { list: [] };
}

function push(field, particle) {
  if (field.list.length >= MAX_PARTICLES) field.list.shift();
  field.list.push(particle);
}

export function spawnDust(field, x, y, vx, vy, amount) {
  for (let i = 0; i < amount; i++) {
    push(field, {
      kind: 'dust',
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 14,
      vx: vx * 0.25 + (Math.random() - 0.5) * 40,
      vy: vy * 0.25 + (Math.random() - 0.5) * 40,
      life: 0.5 + Math.random() * 0.5,
      age: 0,
      size: 5 + Math.random() * 9,
    });
  }
}

export function spawnSmoke(field, x, y, amount) {
  for (let i = 0; i < amount; i++) {
    push(field, {
      kind: 'smoke',
      x: x + (Math.random() - 0.5) * 10,
      y: y + (Math.random() - 0.5) * 10,
      vx: (Math.random() - 0.5) * 30,
      vy: (Math.random() - 0.5) * 30,
      life: 0.6 + Math.random() * 0.6,
      age: 0,
      size: 6 + Math.random() * 10,
    });
  }
}

export function spawnSparks(field, x, y, nx, ny, amount) {
  for (let i = 0; i < amount; i++) {
    const spread = (Math.random() - 0.5) * 1.6;
    const speed = 90 + Math.random() * 190;
    push(field, {
      kind: 'spark',
      x, y,
      vx: (nx * Math.cos(spread) - ny * Math.sin(spread)) * speed,
      vy: (nx * Math.sin(spread) + ny * Math.cos(spread)) * speed,
      life: 0.25 + Math.random() * 0.3,
      age: 0,
      size: 1.6 + Math.random() * 1.8,
    });
  }
}

export function updateParticles(field, dt) {
  for (const p of field.list) {
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-2.2 * dt);
    p.vy *= Math.exp(-2.2 * dt);
  }
  field.list = field.list.filter((p) => p.age < p.life);
}

export function drawParticles(ctx, field) {
  for (const p of field.list) {
    const t = 1 - p.age / p.life;
    if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255, ${190 + Math.floor(50 * t)}, 80, ${0.9 * t})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'smoke') {
      ctx.fillStyle = `rgba(225, 228, 232, ${0.32 * t})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(176, 152, 108, ${0.4 * t})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1.5 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Skid marks live on their own canvas so rubber persists all race.
export function createSkidCanvas(world) {
  const canvas = document.createElement('canvas');
  canvas.width = world.width;
  canvas.height = world.height;
  return canvas;
}

export function laySkidMark(skidCanvas, car, prevX, prevY) {
  const ctx = skidCanvas.getContext('2d');
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const rx = -fy;
  const ry = fx;
  ctx.strokeStyle = 'rgba(18, 18, 22, 0.5)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const side of [-9, 9]) {
    ctx.beginPath();
    ctx.moveTo(prevX - fx * 12 + rx * side, prevY - fy * 12 + ry * side);
    ctx.lineTo(car.x - fx * 12 + rx * side, car.y - fy * 12 + ry * side);
    ctx.stroke();
  }
}
