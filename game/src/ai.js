// The opposing skip: reads the house, picks a call (draw, guard, freeze, take-out),
// and searches aim/power/spin by simulating throws against the real physics.
import { SHEET, scoreEnd, simulate } from './physics.js';

function distToButton(s) { return Math.hypot(s.x, s.y - SHEET.houseY); }

// How good is this position for `team`? Counting stones dominate, then shot rock,
// then guards in front of the house, then closeness.
export function evaluate(stones, team) {
  const { team: winner, points } = scoreEnd(stones);
  let value = 0;
  if (winner === team) value += 3 + points * 2.2;
  else if (winner === 1 - team) value -= 3 + points * 2.2;
  for (const s of stones) {
    if (!s.live) continue;
    const d = distToButton(s);
    const mine = s.team === team ? 1 : -1;
    if (d <= SHEET.houseR + SHEET.stoneR) value += mine * (2.4 - d);
    else if (s.y > SHEET.hogFar - 6 && s.y < SHEET.houseY - SHEET.houseR && Math.abs(s.x) < 1.1) {
      value += mine * 0.55; // a guard on the centre line
    }
  }
  return value;
}

export function callFor(stones, team, stonesLeft, hammer) {
  const { team: winner } = scoreEnd(stones);
  const theirs = stones.filter(s => s.live && s.team !== team && distToButton(s) <= SHEET.houseR + SHEET.stoneR);
  if (winner === 1 - team && theirs.length) return stonesLeft <= 2 ? 'TAKE-OUT' : 'DRAW AROUND';
  if (winner === team) return hammer === team && stonesLeft <= 2 ? 'FREEZE' : 'GUARD';
  return stonesLeft >= 6 ? 'GUARD' : 'DRAW';
}

// Search a coarse grid, then refine around the best, with a little human wobble so
// the skip is beatable. Deterministic given the same random source.
export function chooseShot(stones, team, stonesLeft, hammer, rand) {
  const call = callFor(stones, team, stonesLeft, hammer);
  let best = null;
  const tryShot = (aim, power, spin) => {
    const { stones: after } = simulate(stones, { team, aim, power, spin });
    let value = evaluate(after, team);
    if (call === 'TAKE-OUT') value += after.filter(s => s.live && s.team !== team).length * -0.4;
    if (call === 'GUARD') {
      const thrown = after[after.length - 1];
      if (thrown.live && thrown.y > SHEET.hogFar - 6.5 && thrown.y < SHEET.houseY - 1.6) value += 0.8;
    }
    if (!best || value > best.value) best = { aim, power, spin, value, call };
  };
  for (const spin of [-1, 1]) {
    for (let aim = -0.055; aim <= 0.055; aim += 0.011) {
      for (let power = 2.55; power <= 4.35; power += 0.18) tryShot(aim, power, spin);
    }
  }
  for (let aim = best.aim - 0.01; aim <= best.aim + 0.01; aim += 0.004) {
    for (let power = best.power - 0.16; power <= best.power + 0.16; power += 0.06) {
      tryShot(aim, power, best.spin);
    }
  }
  // Human wobble: the skip is good, not a robot.
  best.aim += (rand() - 0.5) * 0.006;
  best.power += (rand() - 0.5) * 0.09;
  return best;
}
