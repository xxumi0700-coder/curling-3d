// Ice physics for Granite & Ice: friction, curl from rotation, sweeping, and stone collisions.
// World units are metres. The sheet runs along +y from the hack (y=0) to the far house (y=38).
export const SHEET = {
  width: 4.75,
  length: 44,
  hackY: 3,
  houseY: 38,
  houseR: 1.83,
  stoneR: 0.145,
  hogNear: 10.5,
  hogFar: 34.5,
  backLine: 40.2,
};

export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 0, angle: 0, live: true, thrown: false, trail: [] };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every live stone one step. sweep is 0..1 while the player sweeps the moving stone:
// sweeping lowers friction and straightens the curl, so the stone runs farther and straighter.
export function stepStones(stones, dt, sweep, moving) {
  let anyMoving = false;
  for (const s of stones) {
    if (!s.live) continue;
    const sp = speedOf(s);
    if (sp < 0.015) { s.vx = 0; s.vy = 0; continue; }
    anyMoving = true;
    const swept = s === moving ? sweep : 0;
    // Curl: lateral acceleration grows as the stone slows, in the direction of its rotation.
    const curl = s.spin * 0.0095 * Math.min(1, 1.4 / (sp + 0.35)) * (1 - 0.75 * swept);
    const px = -s.vy / sp, py = s.vx / sp;
    s.vx += px * curl * dt;
    s.vy += py * curl * dt;
    // Pebble friction, eased by sweeping.
    const mu = 0.115 * (1 - 0.45 * swept);
    const dec = mu * dt;
    const nsp = Math.max(0, sp - dec);
    if (nsp === 0) { s.vx = 0; s.vy = 0; }
    else { s.vx *= nsp / sp; s.vy *= nsp / sp; }
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.angle += s.spin * dt * 2.2;
    if (s === moving && sp > 0.2) {
      s.trail.push({ x: s.x, y: s.y, sweep: swept });
      if (s.trail.length > 900) s.trail.shift();
    }
    // Side boards and back line retire a stone; the near hog line is judged at rest.
    if (Math.abs(s.x) > SHEET.width / 2 + SHEET.stoneR || s.y > SHEET.backLine + SHEET.stoneR || s.y < 0) s.live = false;
  }
  collide(stones);
  return anyMoving;
}

// Elastic stone-on-stone collisions with a little energy loss: take-outs knock stones away,
// draws that kiss a guard die softly. Spin transfers a touch on contact.
export function collide(stones) {
  const R = SHEET.stoneR * 2;
  for (let i = 0; i < stones.length; i++) {
    const a = stones[i];
    if (!a.live) continue;
    for (let j = i + 1; j < stones.length; j++) {
      const b = stones[j];
      if (!b.live) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= R * R || d2 === 0) continue;
      const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
      const overlap = (R - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;
      const rvn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rvn >= 0) continue;
      const impulse = -rvn * 0.94;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      const kick = (a.spin - b.spin) * 0.06;
      b.spin += kick; a.spin -= kick;
      a.hitFlash = 1; b.hitFlash = 1;
    }
  }
}

// Score an end: only the team owning the stone closest to the button scores,
// one point per stone closer than the opponent's best, inside the house.
export function scoreEnd(stones) {
  const inHouse = stones.filter(s => s.live && Math.hypot(s.x, s.y - SHEET.houseY) <= SHEET.houseR + SHEET.stoneR);
  if (!inHouse.length) return { team: -1, points: 0, counting: [] };
  const ranked = inHouse
    .map(s => ({ s, d: Math.hypot(s.x, s.y - SHEET.houseY) }))
    .sort((p, q) => p.d - q.d);
  const winner = ranked[0].s.team;
  const counting = [];
  for (const r of ranked) {
    if (r.s.team !== winner) break;
    counting.push(r.s);
  }
  return { team: winner, points: counting.length, counting };
}

// Simulate a throw on a copy, for the AI and the aim guide. Returns final stones.
export function simulate(stones, shot) {
  const copy = stones.map(s => ({ ...s, trail: [] }));
  const stone = makeStone(shot.team, 0, SHEET.hackY);
  stone.vx = Math.sin(shot.aim) * shot.power;
  stone.vy = Math.cos(shot.aim) * shot.power;
  stone.spin = shot.spin;
  stone.thrown = true;
  copy.push(stone);
  for (let t = 0; t < 30; t += 1 / 60) {
    if (!stepStones(copy, 1 / 60, 0, stone)) break;
  }
  return { stones: copy, stone };
}
