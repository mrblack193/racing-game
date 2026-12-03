// Race-wide constants and the car catalogue for Apex Bloom GP.

export const RACE_LAPS = 3;
export const FIELD_SIZE = 6; // the player plus five AI rivals
export const TRACK_WIDTH = 168;
export const RUNOFF_WIDTH = 64; // grass shoulder before the barrier
export const CAR_RADIUS = 17;
export const KMH_PER_PIXEL = 0.52; // display conversion for the speed readout

// Two player cars with opposite characters: grip against top speed.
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
];

// The five AI rivals: distinct silhouettes, colours and driving temperaments.
export const AI_DRIVERS = [
  { name: 'VEX', body: '#f5a623', accent: '#3a2a08', shape: 'buggy', skill: 0.985, aggression: 0.8 },
  { name: 'MOSS', body: '#37b24d', accent: '#eaffea', shape: 'hatch', skill: 0.965, aggression: 0.5 },
  { name: 'ORCA', body: '#f1f3f5', accent: '#212529', shape: 'gt', skill: 0.975, aggression: 0.65 },
  { name: 'PLUM', body: '#9775fa', accent: '#f3efff', shape: 'wedge', skill: 0.955, aggression: 0.45 },
  { name: 'RUST', body: '#e8590c', accent: '#fff4e6', shape: 'pickup', skill: 0.945, aggression: 0.7 },
];

export const AI_CAR_BASE = {
  topSpeed: 428,
  accel: 292,
  brake: 452,
  grip: 8.8,
  turnRate: 3.15,
};
