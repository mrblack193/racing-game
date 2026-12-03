// Apex Bloom GP entry point: owns the canvas, the screen state
// machine (select, countdown, race, pause, results, championship),
// the fixed-step simulation loop, and the demo / screenshot setups
// used to capture real race states.

import { TRACK_DEFS } from './tracks.js';
import { createRace, startCountdown, stepRace, PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED } from './race.js';
import { buildTrackCanvas, computeCamera, drawScene } from './render.js';
import { drawHud, drawCountdownLights, drawPauseScreen, drawResultsScreen, drawChampionshipScreen } from './hud.js';
import { drawSelectScreen, selectHitTest } from './select.js';
import { createChampionship, championshipTrackDef, recordChampionshipRace } from './championship.js';
import { createParticleField, updateParticles, spawnDust, spawnSmoke, spawnSparks, spawnBoostFlame, createSkidCanvas, laySkidMark } from './particles.js';
import { computeDemoInput } from './ai.js';
import { carSpeed } from './physics.js';
import { Input } from './input.js';
import { SoundEngine } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundEngine();

const params = new URLSearchParams(window.location.search);
const demoMode = params.get('demo') === '1';
const shotMode = params.get('shot');

const selection = { car: 0, track: 0, mode: 'single', focus: 'track' };
let screen = 'select'; // select | race | champ
let race = null;
let champ = null;
let champRecorded = false;
let trackCanvas = null;
let skidCanvas = null;
let particles = createParticleField();
let paused = false;
let shake = 0;
let tick = 0;
let playerWasBoosting = false;
const prevPositions = new Map();

function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function viewSize() {
  return { width: canvas.width, height: canvas.height };
}

function newRace(trackIndex) {
  race = createRace(TRACK_DEFS[trackIndex], selection.car, 20261203 + trackIndex * 101);
  trackCanvas = buildTrackCanvas(race.track);
  skidCanvas = createSkidCanvas(race.track.world);
  particles = createParticleField();
  prevPositions.clear();
  for (const car of race.cars) prevPositions.set(car, { x: car.x, y: car.y });
  paused = false;
  shake = 0;
  playerWasBoosting = false;
}

function beginRace(trackIndex) {
  newRace(trackIndex);
  startCountdown(race);
  screen = 'race';
  sound.ensureStarted();
}

function beginFromSelection() {
  if (selection.mode === 'championship') {
    champ = createChampionship(selection.car);
    champRecorded = false;
    beginRace(0);
  } else {
    champ = null;
    beginRace(selection.track);
  }
}

// After a championship race: bank the points once, show the
// standings, then roll into the next round or back to select.
function advanceChampionship() {
  if (!champ) return;
  if (champ.finished) {
    champ = null;
    screen = 'select';
    return;
  }
  champRecorded = false;
  beginRace(champ.round);
}

function playerScreenPosition(camera) {
  const view = viewSize();
  return {
    x: view.width / 2 + (race.player.x - camera.x),
    y: view.height / 2 + (race.player.y - camera.y),
  };
}

function emitCarEffects(car, dt) {
  const prev = prevPositions.get(car);
  const events = car.lastEvents || {};
  if (events.drifting && prev) {
    laySkidMark(skidCanvas, car, prev.x, prev.y);
    if (car.isPlayer || Math.random() < 0.5) spawnSmoke(particles, car.x, car.y, 2);
  }
  if (events.offTrack && carSpeed(car) > 80) {
    spawnDust(particles, car.x, car.y, car.vx, car.vy, 2);
  }
  if (events.scraped) {
    spawnSparks(particles, car.x, car.y, -Math.cos(car.heading), -Math.sin(car.heading), 10);
    if (car.isPlayer) {
      shake = Math.min(1, shake + 0.7);
      sound.scrape();
    }
  }
  if (car.boosting) spawnBoostFlame(particles, car);
  prevPositions.set(car, { x: car.x, y: car.y });
}

function handleRaceEvents(events) {
  for (const event of events) {
    if (event.type === 'countdownBeep') sound.countdownBeep();
    if (event.type === 'go') sound.goBeep();
    if (event.type === 'lap') sound.lapChime();
    if (event.type === 'padPickup') sound.padChime();
    if (event.type === 'playerFinished') sound.finishJingle();
  }
}

let forcedInput = null;

function stepSimulation(dt) {
  const camera = computeCamera(race, viewSize());
  const playerInput = forcedInput
    ? forcedInput
    : demoMode || shotMode
      ? computeDemoInput(race.player, race.track, race, dt)
      : input.readDriving(playerScreenPosition(camera), race.player.heading);
  const events = stepRace(race, playerInput, dt);
  handleRaceEvents(events);
  for (const car of race.cars) emitCarEffects(car, dt);
  updateParticles(particles, dt);
  shake = Math.max(0, shake - dt * 2.4);
  const player = race.player;
  if (player.boosting && !playerWasBoosting) sound.boostWhoosh();
  playerWasBoosting = player.boosting;
  sound.updateEngine(
    Math.min(1, carSpeed(player) / player.spec.topSpeed),
    playerInput.throttle,
    !!(player.lastEvents && player.lastEvents.drifting),
    race.phase === PHASE_RACING,
  );
  // Championship bookkeeping the moment the race freezes.
  if (champ && !champRecorded && race.phase === PHASE_FINISHED) {
    recordChampionshipRace(champ, race.standings);
    champRecorded = true;
    screen = 'champ';
  }
}

function champInfo() {
  if (!champ) return null;
  return { round: Math.min(champ.round + 1, champ.totalRounds), total: champ.totalRounds };
}

function render() {
  const view = viewSize();
  if (screen === 'select') {
    drawSelectScreen(ctx, view, selection, tick);
    return;
  }
  const camera = computeCamera(race, view);
  drawScene(ctx, race, trackCanvas, skidCanvas, particles, camera, view, shake);
  drawHud(ctx, race, view, champInfo());
  if (race.phase === PHASE_COUNTDOWN) drawCountdownLights(ctx, race, view);
  if (screen === 'champ') drawChampionshipScreen(ctx, champ, view);
  else if (race.phase === PHASE_FINISHED) drawResultsScreen(ctx, race, view);
  if (paused) drawPauseScreen(ctx, view);
}

function moveTrackSelection(dx, dy) {
  const col = selection.track % 2;
  const row = Math.floor(selection.track / 2);
  const nextCol = Math.max(0, Math.min(1, col + dx));
  const nextRow = Math.max(0, Math.min(1, row + dy));
  selection.track = nextRow * 2 + nextCol;
}

function handleSelectInput() {
  if (input.wasPressed('tab')) {
    selection.focus = selection.focus === 'track' ? 'car' : 'track';
  }
  if (input.wasPressed('m')) {
    selection.mode = selection.mode === 'single' ? 'championship' : 'single';
  }
  if (selection.focus === 'track') {
    if (input.wasPressed('arrowleft') || input.wasPressed('a')) moveTrackSelection(-1, 0);
    if (input.wasPressed('arrowright') || input.wasPressed('d')) moveTrackSelection(1, 0);
    if (input.wasPressed('arrowup') || input.wasPressed('w')) moveTrackSelection(0, -1);
    if (input.wasPressed('arrowdown') || input.wasPressed('s')) moveTrackSelection(0, 1);
  } else {
    if (input.wasPressed('arrowleft') || input.wasPressed('a')) selection.car = (selection.car + 2) % 3;
    if (input.wasPressed('arrowright') || input.wasPressed('d')) selection.car = (selection.car + 1) % 3;
  }
  if (input.wasPressed('enter')) beginFromSelection();
  if (input.pointer.down) {
    const hit = selectHitTest(viewSize(), input.pointer.x, input.pointer.y);
    if (hit) {
      if (hit.type === 'track') { selection.track = hit.index; selection.focus = 'track'; }
      if (hit.type === 'car') { selection.car = hit.index; selection.focus = 'car'; }
      if (hit.type === 'mode') selection.mode = hit.mode;
      if (hit.type === 'start') beginFromSelection();
    }
  }
}

function handleRaceInput() {
  if (screen === 'champ') {
    if (input.wasPressed('enter') || input.pointer.down) advanceChampionship();
    return;
  }
  if (input.wasPressed('p') || input.wasPressed('escape')) paused = !paused;
  if (input.wasPressed('m')) sound.toggleMute();
  if (input.wasPressed('r')) {
    if (champ) { champRecorded = false; beginRace(champ.round); }
    else beginRace(selection.track);
  }
  if (!champ && race.phase === PHASE_FINISHED && input.pointer.down) beginRace(selection.track);
  if (input.wasPressed('escape') && race.phase === PHASE_FINISHED) screen = 'select';
}

// Screenshot setups: run the real simulation forward until the wanted
// moment exists, then hold that frame.
function setupShot(kind) {
  const dt = 1 / 60;
  if (kind === 'select') {
    screen = 'select';
    selection.track = 2;
    selection.car = 2;
    selection.mode = 'championship';
    return;
  }
  const trackIndex = kind === 'night' ? 2 : kind === 'canyon' ? 3 : 0;
  selection.track = trackIndex;
  newRace(trackIndex);
  screen = 'race';
  startCountdown(race);
  race.phase = PHASE_RACING;
  race.countdownLeft = 0;
  const maxSteps = 60 * 240;
  let driftStepsLeft = 0;
  for (let i = 0; i < maxSteps; i++) {
    const player = race.player;
    if (kind === 'canyon' && driftStepsLeft === 0 && race.time > 6) {
      const ahead = race.track.samples[(player.trackIndex + 34) % race.track.count];
      if (Math.abs(ahead.curvature) > 0.0042 && carSpeed(player) > 200) {
        driftStepsLeft = 40;
        forcedInput = {
          steer: ahead.curvature > 0 ? 1 : -1,
          throttle: 0.6,
          brake: 0,
          handbrake: true,
          boost: false,
        };
      }
    }
    if (kind === 'night' && race.time > 9) {
      // Spend nitro on the straight so flames and streaks read.
      player.boost = Math.max(player.boost, 0.85);
      const demo = computeDemoInput(player, race.track, race, dt);
      forcedInput = { ...demo, boost: demo.brake === 0 };
    }
    stepSimulation(dt);
    if (kind === 'night' && race.time > 11 && player.boosting && carSpeed(player) > 350) break;
    if (kind === 'canyon' && driftStepsLeft > 0) {
      driftStepsLeft--;
      if (driftStepsLeft === 0) break;
    }
    if (kind === 'finish' && race.phase === PHASE_FINISHED) break;
  }
  forcedInput = null;
}

if (shotMode) setupShot(shotMode);
else if (demoMode) beginRace(0);

let lastTime = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  tick += elapsed;
  if (shotMode) {
    render();
    input.endFrame();
    return;
  }
  if (screen === 'select') {
    handleSelectInput();
    render();
    input.endFrame();
    return;
  }
  handleRaceInput();
  if (!paused && screen === 'race') {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      stepSimulation(STEP);
      accumulator -= STEP;
    }
  }
  render();
  input.endFrame();
}
requestAnimationFrame(frame);
