// Championship mode: the four circuits in sequence, points for
// every finishing position, standings between rounds and a champion
// crowned after the final race.

import { CHAMPIONSHIP_POINTS, AI_DRIVERS } from './config.js';
import { TRACK_DEFS } from './tracks.js';

export function createChampionship(playerCarIndex) {
  const points = new Map();
  points.set('YOU', 0);
  for (const driver of AI_DRIVERS) points.set(driver.name, 0);
  return {
    playerCarIndex,
    round: 0, // index into TRACK_DEFS
    totalRounds: TRACK_DEFS.length,
    points,
    wins: new Map([...points.keys()].map((name) => [name, 0])),
    lastRacePoints: new Map(),
    finished: false,
  };
}

export function championshipTrackDef(champ) {
  return TRACK_DEFS[Math.min(champ.round, TRACK_DEFS.length - 1)];
}

// Awards points from a finished race's standings and advances the
// round. Returns true when that was the final round.
export function recordChampionshipRace(champ, standings) {
  champ.lastRacePoints = new Map();
  standings.forEach((car, i) => {
    const name = car.isPlayer ? 'YOU' : car.driver.name;
    const pts = CHAMPIONSHIP_POINTS[i] ?? 0;
    champ.points.set(name, (champ.points.get(name) || 0) + pts);
    champ.lastRacePoints.set(name, pts);
    if (i === 0) champ.wins.set(name, (champ.wins.get(name) || 0) + 1);
  });
  champ.round++;
  champ.finished = champ.round >= champ.totalRounds;
  return champ.finished;
}

// Sorted standings: points first, wins break ties.
export function championshipStandings(champ) {
  return [...champ.points.entries()]
    .map(([name, pts]) => ({ name, points: pts, wins: champ.wins.get(name) || 0, isPlayer: name === 'YOU' }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name));
}

export function championshipLeader(champ) {
  return championshipStandings(champ)[0];
}
