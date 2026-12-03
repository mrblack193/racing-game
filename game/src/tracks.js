// Circuit definitions and spline geometry: builds a closed centerline
// from hand-placed control points and answers track queries for physics,
// AI steering and rendering.

export const TRACK_DEFS = [
  {
    id: 'bloom-circuit',
    name: 'Bloom Circuit',
    blurb: 'A flower-loop with two hairpins after fast petals',
    world: { width: 2200, height: 1700 },
    // Control points trace a blooming flower: long petals, tight inner bends.
    points: [
      [1100, 210], [1420, 300], [1540, 560], [1400, 790], [1600, 1010],
      [1520, 1310], [1200, 1440], [980, 1250], [680, 1420], [450, 1210],
      [500, 920], [300, 740], [370, 450], [650, 300], [880, 430],
    ],
  },
  {
    id: 'serpent-coast',
    name: 'Serpent Coast',
    blurb: 'Switchbacks along the shore, one long braking zone',
    world: { width: 2300, height: 1600 },
    points: [
      [280, 880], [520, 540], [920, 700], [1170, 390], [1520, 500],
      [1780, 800], [1620, 1150], [1220, 1040], [960, 1300], [600, 1190],
      [340, 1260],
    ],
  },
];

const SAMPLES_PER_SEGMENT = 44;

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Builds the sampled centerline: position, tangent, normal, arc length
// and smoothed curvature for every sample.
export function buildTrack(def) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let j = 0; j < SAMPLES_PER_SEGMENT; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / SAMPLES_PER_SEGMENT);
      samples.push({ x, y, tx: 0, ty: 0, nx: 0, ny: 0, s: 0, curvature: 0 });
    }
  }
  const count = samples.length;
  let length = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    a.s = length;
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  for (let i = 0; i < count; i++) {
    const prev = samples[(i - 1 + count) % count];
    const next = samples[(i + 1) % count];
    const a = samples[i];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const m = Math.hypot(tx, ty) || 1;
    tx /= m; ty /= m;
    a.tx = tx; a.ty = ty;
    a.nx = -ty; a.ny = tx;
  }
  // Curvature from tangent turning rate, smoothed over neighbours.
  const raw = samples.map((a, i) => {
    const b = samples[(i + 1) % count];
    const cross = a.tx * b.ty - a.ty * b.tx;
    const dot = a.tx * b.tx + a.ty * b.ty;
    const ds = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    return Math.atan2(cross, dot) / ds;
  });
  for (let i = 0; i < count; i++) {
    let sum = 0;
    for (let k = -6; k <= 6; k++) sum += raw[(i + k + count) % count];
    samples[i].curvature = sum / 13;
  }
  return { def, samples, length, count, world: def.world };
}

export function sampleAt(track, index) {
  const count = track.count;
  return track.samples[((index % count) + count) % count];
}

// Position at an arc length, offset sideways from the centerline.
export function pointAtDistance(track, distance, lateral = 0) {
  const L = track.length;
  let d = ((distance % L) + L) % L;
  // Binary search the sample whose arc length brackets d.
  let lo = 0;
  let hi = track.count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (track.samples[mid].s <= d) lo = mid; else hi = mid - 1;
  }
  const a = track.samples[lo];
  const b = sampleAt(track, lo + 1);
  const segLen = (b.s > a.s ? b.s - a.s : L - a.s) || 1;
  const t = (d - a.s) / segLen;
  return {
    x: a.x + (b.x - a.x) * t + a.nx * lateral,
    y: a.y + (b.y - a.y) * t + a.ny * lateral,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    index: lo,
  };
}

// Nearest centerline sample to (x, y), searching a window around a hint
// index so per-frame lookups stay cheap. Returns the sample index and
// the signed lateral offset (positive = left of travel direction).
export function nearestOnTrack(track, x, y, hintIndex) {
  const count = track.count;
  let best = hintIndex;
  let bestDist = Infinity;
  const window = 90;
  for (let k = -window; k <= window; k++) {
    const idx = ((hintIndex + k) % count + count) % count;
    const p = track.samples[idx];
    const dx = x - p.x;
    const dy = y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < bestDist) { bestDist = d2; best = idx; }
  }
  const p = track.samples[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, lateral, sample: p };
}

// The tightest curvature within a lookahead distance, for braking zones.
export function maxCurvatureAhead(track, fromIndex, lookaheadPx) {
  let covered = 0;
  let worst = 0;
  let i = fromIndex;
  while (covered < lookaheadPx) {
    const a = sampleAt(track, i);
    const b = sampleAt(track, i + 1);
    worst = Math.max(worst, Math.abs(a.curvature));
    covered += Math.hypot(b.x - a.x, b.y - a.y);
    i++;
  }
  return worst;
}
