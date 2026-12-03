// Race direction: grid placement, the start-light countdown, lap and
// sector tracking, live positions, lap timing and the final standings.

import { RACE_LAPS, PLAYER_CARS, AI_DRIVERS, AI_CAR_BASE, BOOST_MAX, BOOST_PAD_FILL } from './config.js';
import { buildTrack, pointAtDistance } from './tracks.js';
import { createCar, stepCarPhysics, resolveCarContact } from './physics.js';
import { computeAiInput } from './ai.js';

export const PHASE_GRID = 'grid';
export const PHASE_COUNTDOWN = 'countdown';
export const PHASE_RACING = 'racing';
export const PHASE_FINISHED = 'finished';

const COUNTDOWN_SECONDS = 3.6;

export function createRace(trackDef, playerCarIndex, seed) {
  const track = buildTrack(trackDef);
  const rng = mulberry32(seed);
  const cars = [];

  const playerSpec = PLAYER_CARS[playerCarIndex];
  const player = createCar(playerSpec, { name: 'YOU', body: playerSpec.body, accent: playerSpec.accent, shape: playerSpec.shape, skill: 1, aggression: 0.5 });
  player.isPlayer = true;
  player.lineBias = 0;
  player.wanderPhase = 0;
  cars.push(player);

  for (const driver of AI_DRIVERS) {
    const spec = { ...AI_CAR_BASE, topSpeed: AI_CAR_BASE.topSpeed * (0.97 + rng() * 0.05) };
    const car = createCar(spec, driver);
    car.isPlayer = false;
    car.lineBias = (rng() - 0.5) * 36;
    car.wanderPhase = rng() * Math.PI * 2;
    cars.push(car);
  }

  const race = {
    track,
    cars,
    player,
    phase: PHASE_GRID,
    time: 0,
    countdownLeft: COUNTDOWN_SECONDS,
    lightsLit: 0,
    goFlash: 0,
    events: [],
  };
  placeOnGrid(race);
  updatePositions(race);
  return race;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Two staggered columns behind the start line, player at the back so
// the first lap is a charge through the field.
function placeOnGrid(race) {
  const order = [...race.cars.slice(1), race.player];
  order.forEach((car, slot) => {
    const row = Math.floor(slot / 2);
    const column = slot % 2 === 0 ? -38 : 38;
    const back = 70 + row * 64;
    const spot = pointAtDistance(race.track, -back, column);
    car.x = spot.x;
    car.y = spot.y;
    car.heading = Math.atan2(spot.ty, spot.tx);
    car.trackIndex = spot.index;
    car.lateral = column;
    car.progress = -back;
    car.lastS = race.track.samples[spot.index].s;
  });
}

export function startCountdown(race) {
  race.phase = PHASE_COUNTDOWN;
  race.countdownLeft = COUNTDOWN_SECONDS;
  race.lightsLit = 0;
}

function sectorOf(track, car) {
  return Math.floor((track.samples[car.trackIndex].s / track.length) * 4) % 4;
}

// Lap bookkeeping: progress accumulates continuously (wrapped arc
// length deltas), and a lap counts only after the car has visited
// every sector in order and crosses the start line again.
function updateLapProgress(race, car) {
  const track = race.track;
  const sector = sectorOf(track, car);
  const s = track.samples[car.trackIndex].s;
  let delta = s - car.lastS;
  if (delta > track.length / 2) delta -= track.length;
  if (delta < -track.length / 2) delta += track.length;
  car.progress += delta;
  car.lastS = s;
  // Crossing from sector 3 back into sector 0 completes the lap; this
  // must be tested before the sector advance below consumes it.
  const crossedLine = car.sector === 3 && sector === 0;
  if (!crossedLine && sector === (car.sector + 1) % 4) car.sector = sector;
  if (crossedLine && car.progress > (car.lapsCompleted + 0.5) * track.length) {
    car.lapsCompleted++;
    car.sector = 0;
    const lapTime = race.time - car.lapStartTime;
    car.lastLapTime = lapTime;
    if (!car.bestLapTime || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
    car.lapStartTime = race.time;
    if (car.isPlayer) race.events.push({ type: 'lap', lap: car.lapsCompleted + 1, lapTime });
    if (car.lapsCompleted >= RACE_LAPS && !car.finished) {
      car.finished = true;
      car.finishTime = race.time;
      if (car.isPlayer) race.events.push({ type: 'playerFinished' });
    }
  }
}

function updatePositions(race) {
  const ranked = [...race.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ranked.forEach((car, i) => { car.position = i + 1; });
  race.standings = ranked;
}

// Nitro pads: driving over one tops up the meter. A per-car
// cooldown stops the same pad paying out twice in one pass.
function checkBoostPads(race, car) {
  if (car.padCooldown > 0 || car.finished) return;
  const s = race.track.samples[car.trackIndex].s;
  for (const pad of race.track.pads) {
    let ds = Math.abs(s - pad.s);
    if (ds > race.track.length / 2) ds = race.track.length - ds;
    if (ds < 34 && Math.abs(car.lateral) < 62) {
      car.boost = Math.min(BOOST_MAX, car.boost + BOOST_PAD_FILL);
      car.padCooldown = 2.5;
      car.lastEvents.padPickup = true;
      if (car.isPlayer) race.events.push({ type: 'padPickup' });
      return;
    }
  }
}

export function stepRace(race, playerInput, dt) {
  race.events = [];
  if (race.phase === PHASE_COUNTDOWN) {
    const before = Math.ceil(race.countdownLeft);
    race.countdownLeft -= dt;
    race.lightsLit = Math.min(3, Math.max(0, 3 - Math.ceil(race.countdownLeft - 0.6)));
    if (Math.ceil(race.countdownLeft) !== before && race.countdownLeft > 0.6) {
      race.events.push({ type: 'countdownBeep' });
    }
    if (race.countdownLeft <= 0.6 && race.phase === PHASE_COUNTDOWN) {
      race.phase = PHASE_RACING;
      race.goFlash = 1;
      race.time = 0;
      for (const car of race.cars) car.lapStartTime = 0;
      race.events.push({ type: 'go' });
    }
  }
  if (race.phase === PHASE_GRID) return race.events;

  const locked = race.phase === PHASE_COUNTDOWN;
  if (!locked) race.time += dt;
  race.goFlash = Math.max(0, race.goFlash - dt * 0.8);

  for (const car of race.cars) {
    const input = car.isPlayer && !car.finished
      ? playerInput
      : computeAiInput(car, race.track, race, dt);
    const events = stepCarPhysics(car, input, dt, race.track, locked);
    car.lastEvents = events;
    if (!locked) {
      updateLapProgress(race, car);
      checkBoostPads(race, car);
    }
  }
  for (let i = 0; i < race.cars.length; i++) {
    for (let j = i + 1; j < race.cars.length; j++) {
      if (resolveCarContact(race.cars[i], race.cars[j])) {
        race.cars[i].scrapeFlash = Math.max(race.cars[i].scrapeFlash, 0.5);
        race.cars[j].scrapeFlash = Math.max(race.cars[j].scrapeFlash, 0.5);
      }
    }
  }
  updatePositions(race);

  if (race.player.finished && race.phase === PHASE_RACING) {
    // Let the rest of the field finish at speed so the results table
    // shows real times, then freeze the race.
    let guard = 0;
    while (race.cars.some((c) => !c.finished) && guard < 60 * 90) {
      race.time += dt;
      for (const car of race.cars) {
        if (car.finished) continue;
        const input = computeAiInput(car, race.track, race, dt);
        stepCarPhysics(car, input, dt, race.track, false);
        updateLapProgress(race, car);
      }
      guard++;
    }
    updatePositions(race);
    race.phase = PHASE_FINISHED;
  }
  return race.events;
}

export function currentLap(car) {
  return Math.min(car.lapsCompleted + 1, RACE_LAPS);
}

export function formatRaceTime(seconds) {
  if (!seconds && seconds !== 0) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
