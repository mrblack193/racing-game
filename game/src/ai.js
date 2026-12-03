// AI drivers: each follows a racing line offset from the centerline,
// brakes for curvature ahead, avoids traffic, and rubber-bands gently
// so the whole field stays in the same fight for three laps.

import { TRACK_WIDTH } from './config.js';
import { pointAtDistance, maxCurvatureAhead, sampleAt } from './tracks.js';
import { carSpeed } from './physics.js';

function clamp(value, lo, hi) {
  return value < lo ? lo : value > hi ? hi : value;
}

function angleDelta(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// Lateral target on the racing line: swing wide before a bend, clip the
// inside at the apex, driven by signed curvature ahead.
function racingLineOffset(track, car) {
  const ahead = sampleAt(track, car.trackIndex + 26);
  const bend = clamp(ahead.curvature * 9000, -1, 1);
  return -bend * (TRACK_WIDTH / 2 - 34);
}

// Speed the upcoming corners allow: sqrt(lateral grip / curvature).
// Personality moves the braking point: aggressive drivers brake
// late, smooth drivers brake early and roll through.
function cornerSpeedLimit(track, car, skill) {
  const speed = carSpeed(car);
  const lookahead = 120 + speed * 1.15;
  const worst = maxCurvatureAhead(track, car.trackIndex, lookahead);
  if (worst < 0.0004) return car.spec.topSpeed;
  const style = car.driver.style || 'smooth';
  const brakeFactor = style === 'aggressive' ? 1.07 : style === 'erratic' ? 1.02 : 0.96;
  const latGrip = 560 * skill * brakeFactor;
  return clamp(Math.sqrt(latGrip / worst), 95, car.spec.topSpeed);
}

// Whether this driver spends nitro now: on straights, harder when
// chasing, in bursts for the erratic ones.
function wantsBoost(car, track, race, worstCurvature) {
  if (car.boost < 0.18 || !car.onTrack) return false;
  const style = car.driver.style || 'smooth';
  const eagerness = car.driver.boostEagerness ?? 0.5;
  const straight = worstCurvature < 0.0028;
  if (style === 'smooth') return straight && car.boost > 0.55;
  if (style === 'erratic') {
    const burst = Math.sin(race.time * 0.9 + car.wanderPhase * 7) > 0.25;
    return straight && burst && car.boost > 0.3;
  }
  // Aggressive: boost on any straight-ish road, sooner when close
  // behind another car and hunting an overtake.
  let hunting = false;
  for (const other of race.cars) {
    if (other === car) continue;
    const aheadBy = other.progress - car.progress;
    if (aheadBy > 0 && aheadBy < 260) hunting = true;
  }
  return worstCurvature < 0.004 && car.boost > (hunting ? 0.2 : 0.45) && eagerness > 0.4;
}

// Rubber-banding: trailing drivers find a few percent, leaders give a
// little back, so nobody disappears over the horizon.
function rubberBandFactor(car, playerProgress, trackLength) {
  const gap = (playerProgress - car.progress) / trackLength;
  return clamp(1 + gap * 0.16, 0.95, 1.07);
}

export function computeAiInput(car, track, race, dt) {
  const skill = car.driver.skill;
  const speed = carSpeed(car);
  const lookahead = 70 + speed * 0.55;
  let lateralTarget = racingLineOffset(track, car) + car.lineBias;
  // Erratic drivers wander across the road; smooth ones hold a line.
  if (car.driver.style === 'erratic') {
    lateralTarget += Math.sin(race.time * 0.7 + car.wanderPhase * 11) * 30;
  }

  // Traffic: if a car sits just ahead on our line, step around it.
  for (const other of race.cars) {
    if (other === car) continue;
    const aheadBy = other.progress - car.progress;
    if (aheadBy > 0 && aheadBy < 90 && Math.abs(other.lateral - car.lateral) < 46) {
      lateralTarget += (car.lateral <= other.lateral ? -1 : 1) * 52;
    }
  }
  lateralTarget = clamp(lateralTarget, -(TRACK_WIDTH / 2 - 26), TRACK_WIDTH / 2 - 26);

  const target = pointAtDistance(track, track.samples[car.trackIndex].s + lookahead, lateralTarget);
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  const steer = clamp(angleDelta(car.heading, desired) * 2.4, -1, 1);

  const band = rubberBandFactor(car, race.player.progress, track.length);
  const limit = cornerSpeedLimit(track, car, skill) * band;
  const topAllowed = car.spec.topSpeed * skill * band;
  const targetSpeed = Math.min(limit, topAllowed);
  let throttle = 0;
  let brake = 0;
  if (speed < targetSpeed - 6) throttle = 1;
  else if (speed > targetSpeed + 14) brake = clamp((speed - targetSpeed) / 120, 0.25, 1);

  // Occasional handbrake flick into the tightest hairpins, for show.
  const handbrake = Math.abs(steer) > 0.85 && speed > targetSpeed * 1.12 && car.driver.aggression > 0.6;

  // Nitro on the straights; while boosting the target speed rises
  // so the driver keeps the throttle pinned.
  const worst = maxCurvatureAhead(track, car.trackIndex, 160 + speed * 0.8);
  const boost = throttle > 0 && brake === 0 && wantsBoost(car, track, race, worst);
  if (boost) throttle = 1;
  return { steer, throttle, brake, handbrake, boost };
}

// The demo driver used for attract mode and screenshots: the same brain
// with a touch more caution, driving the player's car.
export function computeDemoInput(car, track, race, dt) {
  const input = computeAiInput(car, track, race, dt);
  input.brake = Math.min(1, input.brake * 1.05);
  return input;
}
