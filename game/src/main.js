// Apex Bloom GP entry point: owns the canvas, the screen state
// machine (title, countdown, race, pause, results), the fixed-step
// simulation loop, and the demo / screenshot setups used to capture
// real race states.

import { TRACK_DEFS } from './tracks.js';
import { createRace, startCountdown, stepRace, PHASE_COUNTDOWN, PHASE_RACING, PHASE_FINISHED } from './race.js';
import { buildTrackCanvas, computeCamera, drawScene } from './render.js';
import { drawHud, drawCountdownLights, drawTitleScreen, drawPauseScreen, drawResultsScreen } from './hud.js';
import { createParticleField, updateParticles, spawnDust, spawnSmoke, spawnSparks, createSkidCanvas, laySkidMark } from './particles.js';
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

const selection = { car: 0, track: 0 };
let screen = 'title';
let race = null;
let trackCanvas = null;
let skidCanvas = null;
let particles = createParticleField();
let paused = false;
let shake = 0;
let tick = 0;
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

function newRace() {
  race = createRace(TRACK_DEFS[selection.track], selection.car, 20261203 + selection.track * 101);
  trackCanvas = buildTrackCanvas(race.track);
  skidCanvas = createSkidCanvas(race.track.world);
  particles = createParticleField();
  prevPositions.clear();
  for (const car of race.cars) prevPositions.set(car, { x: car.x, y: car.y });
  paused = false;
  shake = 0;
}

function beginRace() {
  newRace();
  startCountdown(race);
  screen = 'race';
  sound.ensureStarted();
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
  prevPositions.set(car, { x: car.x, y: car.y });
}

function handleRaceEvents(events) {
  for (const event of events) {
    if (event.type === 'countdownBeep') sound.countdownBeep();
    if (event.type === 'go') sound.goBeep();
    if (event.type === 'lap') sound.lapChime();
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
  sound.updateEngine(
    Math.min(1, carSpeed(player) / player.spec.topSpeed),
    playerInput.throttle,
    !!(player.lastEvents && player.lastEvents.drifting),
    race.phase === PHASE_RACING,
  );
}

function render() {
  const view = viewSize();
  if (screen === 'title') {
    drawTitleScreen(ctx, view, selection, TRACK_DEFS[selection.track], tick);
    return;
  }
  const camera = computeCamera(race, view);
  drawScene(ctx, race, trackCanvas, skidCanvas, particles, camera, view, shake);
  drawHud(ctx, race, view);
  if (race.phase === PHASE_COUNTDOWN) drawCountdownLights(ctx, race, view);
  if (race.phase === PHASE_FINISHED) drawResultsScreen(ctx, race, view);
  if (paused) drawPauseScreen(ctx, view);
}

function handleTitleInput() {
  if (input.wasPressed('arrowleft')) selection.car = (selection.car + 1) % 2;
  if (input.wasPressed('arrowright')) selection.car = (selection.car + 1) % 2;
  if (input.wasPressed('arrowup') || input.wasPressed('arrowdown')) {
    selection.track = (selection.track + 1) % TRACK_DEFS.length;
  }
  if (input.wasPressed('enter')) beginRace();
  if (input.pointer.down) {
    const view = viewSize();
    const { x, y } = input.pointer;
    if (x > view.width / 2 - 110 && x < view.width / 2 + 110 && y > 540 && y < 594) beginRace();
    for (let i = 0; i < 2; i++) {
      const cardX = view.width / 2 - 330 + i * 340;
      if (x > cardX && x < cardX + 320 && y > 210 && y < 360) selection.car = i;
    }
  }
}

function handleRaceInput() {
  if (input.wasPressed('p') || input.wasPressed('escape')) paused = !paused;
  if (input.wasPressed('m')) sound.toggleMute();
  if (input.wasPressed('r')) beginRace();
  if (race.phase === PHASE_FINISHED && input.pointer.down) beginRace();
}

// Screenshot setups: run the real simulation forward until the wanted
// moment exists, then hold that frame.
function setupShot(kind) {
  newRace();
  screen = 'race';
  const dt = 1 / 60;
  if (kind === 'grid') {
    startCountdown(race);
    for (let i = 0; i < 60 * 2.2; i++) stepSimulation(dt);
    return;
  }
  startCountdown(race);
  race.phase = PHASE_RACING;
  race.countdownLeft = 0;
  const maxSteps = 60 * 240;
  let driftStepsLeft = 0;
  for (let i = 0; i < maxSteps; i++) {
    const player = race.player;
    if (kind === 'drift' && driftStepsLeft === 0 && race.time > 6) {
      // Wait for a tight bend at speed, then throw the car sideways.
      const ahead = race.track.samples[(player.trackIndex + 34) % race.track.count];
      if (Math.abs(ahead.curvature) > 0.0042 && carSpeed(player) > 210) {
        driftStepsLeft = 38;
        forcedInput = {
          steer: ahead.curvature > 0 ? 1 : -1,
          throttle: 0.6,
          brake: 0,
          handbrake: true,
        };
      }
    }
    stepSimulation(dt);
    if (kind === 'race' && race.time > 13 && carSpeed(player) > 260) break;
    if (kind === 'drift' && driftStepsLeft > 0) {
      driftStepsLeft--;
      if (driftStepsLeft === 0) break;
    }
    if (kind === 'finish' && race.phase === PHASE_FINISHED) break;
  }
  forcedInput = null;
}

if (shotMode) setupShot(shotMode);
else if (demoMode) beginRace();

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
  if (screen === 'title') {
    handleTitleInput();
    render();
    input.endFrame();
    return;
  }
  handleRaceInput();
  if (!paused) {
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
