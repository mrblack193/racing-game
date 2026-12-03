// Arcade car physics: engine, braking, steering, a grip model that
// breaks into a visible drift under the handbrake, off-track drag and
// barrier scrapes. Pure simulation — rendering reads the state it leaves.

import { TRACK_WIDTH, RUNOFF_WIDTH, CAR_RADIUS } from './config.js';
import { nearestOnTrack } from './tracks.js';

export function createCar(spec, driver) {
  return {
    spec,
    driver,
    x: 0, y: 0,
    vx: 0, vy: 0,
    heading: 0,
    steerVisual: 0,
    trackIndex: 0,
    lateral: 0,
    lastS: 0,
    onTrack: true,
    driftAmount: 0,
    scrapeFlash: 0,
    lapsCompleted: 0,
    sector: 0,
    progress: 0,
    position: 0,
    finished: false,
    finishTime: 0,
    lapStartTime: 0,
    lastLapTime: 0,
    bestLapTime: 0,
    wrongWay: false,
  };
}

export function carSpeed(car) {
  return Math.hypot(car.vx, car.vy);
}

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

// Advances one car by dt seconds. `input` is {steer, throttle, brake,
// handbrake} with steer/throttle/brake in -1..1 / 0..1 ranges.
// Returns events the caller turns into particles and sound.
export function stepCarPhysics(car, input, dt, track, locked) {
  const events = { drifting: false, scraped: false, offTrack: false };
  const spec = car.spec;
  const fx = Math.cos(car.heading);
  const fy = Math.sin(car.heading);
  const forwardSpeed = car.vx * fx + car.vy * fy;
  const speed = carSpeed(car);

  if (!locked) {
    // Steering bites harder as speed builds, then washes out near top speed.
    const speedFactor = clamp(speed / 130, 0, 1) * (1 - clamp(speed / spec.topSpeed, 0, 1) * 0.3);
    const turn = input.steer * spec.turnRate * speedFactor * (forwardSpeed < -4 ? -1 : 1);
    car.heading += turn * dt;
    car.steerVisual += (input.steer - car.steerVisual) * Math.min(1, dt * 10);

    if (input.throttle > 0) {
      const push = spec.accel * input.throttle * (1 - clamp(forwardSpeed / spec.topSpeed, 0, 1) * 0.85);
      car.vx += fx * push * dt;
      car.vy += fy * push * dt;
    }
    if (input.brake > 0) {
      if (forwardSpeed > 8) {
        car.vx -= fx * spec.brake * input.brake * dt;
        car.vy -= fy * spec.brake * input.brake * dt;
      } else {
        // Brake becomes reverse at a crawl.
        car.vx -= fx * spec.accel * 0.45 * input.brake * dt;
        car.vy -= fy * spec.accel * 0.45 * input.brake * dt;
      }
    }
  }

  // Grip: kill lateral velocity at the car's grip rate. The handbrake
  // drops the rate so the rear steps out into a drift.
  const nfx = Math.cos(car.heading);
  const nfy = Math.sin(car.heading);
  const fwd = car.vx * nfx + car.vy * nfy;
  const latX = car.vx - nfx * fwd;
  const latY = car.vy - nfy * fwd;
  const lateralSpeed = Math.hypot(latX, latY);
  const gripRate = input.handbrake && !locked ? spec.grip * 0.22 : spec.grip;
  const kept = Math.exp(-gripRate * dt);
  car.vx = nfx * fwd + latX * kept;
  car.vy = nfy * fwd + latY * kept;
  car.driftAmount = clamp(lateralSpeed / 190, 0, 1);
  events.drifting = lateralSpeed > 55 && speed > 90;
  if (input.handbrake && !locked) {
    car.vx *= Math.exp(-0.55 * dt);
    car.vy *= Math.exp(-0.55 * dt);
  }

  // Drag and the top-speed ceiling.
  const drag = car.onTrack ? 0.14 : 0.85;
  car.vx *= Math.exp(-drag * dt);
  car.vy *= Math.exp(-drag * dt);
  const newSpeed = carSpeed(car);
  const ceiling = car.onTrack ? spec.topSpeed : spec.topSpeed * 0.52;
  if (newSpeed > ceiling) {
    car.vx *= ceiling / newSpeed;
    car.vy *= ceiling / newSpeed;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track contact: runoff slows the car, the barrier scrapes it back.
  const near = nearestOnTrack(track, car.x, car.y, car.trackIndex);
  car.trackIndex = near.index;
  car.lateral = near.lateral;
  const halfWidth = TRACK_WIDTH / 2;
  car.onTrack = Math.abs(near.lateral) <= halfWidth;
  events.offTrack = !car.onTrack;
  const barrierAt = halfWidth + RUNOFF_WIDTH - CAR_RADIUS * 0.4;
  if (Math.abs(near.lateral) > barrierAt) {
    const side = Math.sign(near.lateral);
    const p = near.sample;
    const along = (car.x - p.x) * p.tx + (car.y - p.y) * p.ty;
    car.x = p.x + p.nx * side * barrierAt + p.tx * along;
    car.y = p.y + p.ny * side * barrierAt + p.ty * along;
    const vn = car.vx * p.nx + car.vy * p.ny;
    car.vx -= p.nx * vn * 1.35;
    car.vy -= p.ny * vn * 1.35;
    car.vx *= 0.72;
    car.vy *= 0.72;
    car.scrapeFlash = 1;
    events.scraped = true;
  }
  car.scrapeFlash = Math.max(0, car.scrapeFlash - dt * 3);
  car.wrongWay = fwd < -30;
  return events;
}

// Soft car-to-car contact: overlapping cars push apart and trade a
// little speed, so the field can run wheel to wheel without ghosting.
export function resolveCarContact(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = CAR_RADIUS * 2.1;
  if (dist === 0 || dist >= minDist) return false;
  const push = (minDist - dist) / 2;
  const ux = dx / dist;
  const uy = dy / dist;
  a.x -= ux * push; a.y -= uy * push;
  b.x += ux * push; b.y += uy * push;
  const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  if (rel < 0) {
    a.vx += ux * rel * 0.5; a.vy += uy * rel * 0.5;
    b.vx -= ux * rel * 0.5; b.vy -= uy * rel * 0.5;
  }
  return true;
}
