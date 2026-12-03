// Race-wide constants and the car catalogue for Apex Bloom GP.

export const RACE_LAPS = 3;
export const FIELD_SIZE = 6; // the player plus five AI rivals
export const TRACK_WIDTH = 168;
export const RUNOFF_WIDTH = 64; // shoulder before the barrier
export const CAR_RADIUS = 17;
export const KMH_PER_PIXEL = 0.52; // display conversion for the speed readout

// Nitro: drift fills the meter, boost pads top it up, holding boost
// trades the meter for a real, visible burst of speed.
export const BOOST_MAX = 1;
export const BOOST_DRAIN = 0.42; // meter per second while boosting
export const BOOST_DRIFT_FILL = 0.34; // meter per second of clean drift
export const BOOST_PAD_FILL = 0.5;
export const BOOST_TOP_SPEED_FACTOR = 1.3;
export const BOOST_ACCEL = 330;

// Championship points by finishing position, 1st through 6th.
export const CHAMPIONSHIP_POINTS = [10, 8, 6, 4, 2, 1];

// Three player cars: grip, top speed, and a balanced all-rounder.
export const PLAYER_CARS = [
  {
    id: 'petal-gt',
    name: 'Petal GT',
    blurb: 'Planted grip, forgiving drifts',
    topSpeed: 415,
    accel: 285,
    brake: 460,
    grip: 9.5,
    turnRate: 3.1,
    body: '#e63b5f',
    accent: '#ffd9e2',
    shape: 'wedge',
  },
  {
    id: 'comet-rs',
    name: 'Comet RS',
    blurb: 'Higher top speed, loose rear',
    topSpeed: 462,
    accel: 305,
    brake: 440,
    grip: 7.4,
    turnRate: 3.35,
    body: '#2f7fe0',
    accent: '#d8ecff',
    shape: 'gt',
  },
  {
    id: 'solstice-s',
    name: 'Solstice S',
    blurb: 'Balanced, quick off the line',
    topSpeed: 438,
    accel: 322,
    brake: 468,
    grip: 8.6,
    turnRate: 3.24,
    body: '#f2b705',
    accent: '#fff3c4',
    shape: 'hatch',
  },
];

// The five AI rivals: distinct silhouettes, colours and driving
// personalities. Style drives braking points, line discipline and
// how eagerly each rival spends nitro.
export const AI_DRIVERS = [
  { name: 'VEX', body: '#f5a623', accent: '#3a2a08', shape: 'buggy', skill: 0.985, aggression: 0.85, style: 'aggressive', boostEagerness: 0.9 },
  { name: 'MOSS', body: '#37b24d', accent: '#eaffea', shape: 'hatch', skill: 0.965, aggression: 0.45, style: 'smooth', boostEagerness: 0.45 },
  { name: 'ORCA', body: '#f1f3f5', accent: '#212529', shape: 'gt', skill: 0.978, aggression: 0.65, style: 'smooth', boostEagerness: 0.6 },
  { name: 'PLUM', body: '#9775fa', accent: '#f3efff', shape: 'wedge', skill: 0.955, aggression: 0.55, style: 'erratic', boostEagerness: 0.75 },
  { name: 'RUST', body: '#e8590c', accent: '#fff4e6', shape: 'pickup', skill: 0.95, aggression: 0.75, style: 'aggressive', boostEagerness: 0.8 },
];

export const AI_CAR_BASE = {
  topSpeed: 428,
  accel: 292,
  brake: 452,
  grip: 8.8,
  turnRate: 3.15,
};
