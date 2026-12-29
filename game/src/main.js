// Granite & Ice — a complete 3D curling match: 4 ends, 8 stones a side, hammer,
// guards, draws, freezes and take-outs against a searching AI skip.
import { SHEET, makeStone, speedOf, stepStones, scoreEnd } from './physics.js';
import { TEAM, makeCamera, drawArena, drawBrushTrail, drawStone, drawPlayer, drawAimGuide, drawScoreboard, drawBanner, drawPower } from './render.js';
import { chooseShot } from './ai.js';
import { initAudio, setRumble, setScrub, clack, cheer, whistle } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const STONES_PER_END = 8;

let W = 0, H = 0, project = null;
function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  project = makeCamera(W, H);
}
window.addEventListener('resize', resize);
resize();

let seed = Number(params.get('seed') || 1) >>> 0;
function rand() { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296; }

const state = {
  phase: 'title', // title | aim | rolling | aiWait | banner | over
  stones: [],
  end: 1, ends: 4,
  score: [0, 0],
  hammer: 0,
  thrown: [0, 0],
  left: [STONES_PER_END, STONES_PER_END],
  turn: 1,
  moving: null,
  aim: 0.028, power: 2.84, spin: 1,
  dragging: false, dragStartX: 0, dragPower: 2.84,
  sweeping: false,
  banner: '', bannerSub: '', bannerUntil: 0,
  shotLabel: 'DRAW',
  message: 'Click to start',
  aiTimer: 0,
  lastScorer: -1,
  time: 0,
};

function announce(text) { statusEl.textContent = text; }

function resetMatch() {
  state.score = [0, 0];
  state.end = 1;
  state.hammer = rand() < 0.5 ? 0 : 1;
  startEnd();
}

function startEnd() {
  state.stones = [];
  state.thrown = [0, 0];
  state.left = [STONES_PER_END, STONES_PER_END];
  state.moving = null;
  state.turn = 1 - state.hammer; // hammer throws last
  nextTurn();
}

function nextTurn() {
  const total = state.thrown[0] + state.thrown[1];
  if (total >= STONES_PER_END * 2) return finishEnd();
  state.turn = total % 2 === 0 ? 1 - state.hammer : state.hammer;
  state.left = [STONES_PER_END - state.thrown[0], STONES_PER_END - state.thrown[1]];
  if (state.turn === 0) {
    state.phase = 'aim';
    state.shotLabel = suggestCall();
    state.message = `Your shot — ${state.shotLabel}. Drag back for weight, release to throw.`;
  } else {
    state.phase = 'aiWait';
    state.aiTimer = 0.9;
    state.message = 'Yellow skip is reading the house…';
  }
  announce(state.message);
}

function suggestCall() {
  const { team } = scoreEnd(state.stones);
  if (team === 1) return 'TAKE-OUT';
  if (team === 0) return 'GUARD';
  return state.thrown[0] === 0 ? 'GUARD' : 'DRAW';
}

function throwStone(team, aim, power, spin, label) {
  const stone = makeStone(team, 0, SHEET.hackY);
  stone.vx = Math.sin(aim) * power;
  stone.vy = Math.cos(aim) * power;
  stone.spin = spin;
  stone.thrown = true;
  state.stones.push(stone);
  state.thrown[team]++;
  state.left = [STONES_PER_END - state.thrown[0], STONES_PER_END - state.thrown[1]];
  state.moving = stone;
  state.phase = 'rolling';
  state.shotLabel = label;
  state.message = team === 0 ? 'Hold SPACE or mouse to sweep — sweeping runs it farther and straighter!' : `Yellow plays ${label}…`;
  announce(state.message);
}

function finishEnd() {
  const { team, points, counting } = scoreEnd(state.stones);
  state.lastScorer = team;
  if (team >= 0) {
    state.score[team] += points;
    state.hammer = 1 - team; // the team that did not score gets hammer
    state.banner = `${TEAM[team].name} SCORES ${points}`;
    state.bannerSub = `End ${state.end} of ${state.ends} · Score ${state.score[0]} — ${state.score[1]} · Hammer to ${TEAM[state.hammer].name}`;
    if (team === 0) cheer();
  } else {
    state.banner = 'BLANK END';
    state.bannerSub = `No score · Hammer stays with ${TEAM[state.hammer].name}`;
  }
  for (const s of counting) s.hitFlash = 1;
  whistle();
  state.phase = 'banner';
  state.bannerUntil = state.time + 3.2;
  announce(state.banner + '. ' + state.bannerSub);
}

function afterBanner() {
  if (state.end >= state.ends) {
    state.phase = 'over';
    const [a, b] = state.score;
    state.banner = a === b ? 'MATCH TIED' : a > b ? '🏆 RED WINS THE MATCH' : 'YELLOW WINS THE MATCH';
    state.bannerSub = `Final score ${a} — ${b} over ${state.ends} ends · Press R or click for a rematch`;
    if (a > b) cheer();
    announce(state.banner);
  } else {
    state.end++;
    startEnd();
  }
}

// Trajectory preview for the aim guide, using the same physics as the real throw.
function aimPoints() {
  const copy = state.stones.map(s => ({ ...s, trail: [] }));
  const stone = makeStone(0, 0, SHEET.hackY);
  stone.vx = Math.sin(state.aim) * state.power;
  stone.vy = Math.cos(state.aim) * state.power;
  stone.spin = state.spin;
  copy.push(stone);
  const points = [{ x: stone.x, y: stone.y }];
  for (let t = 0; t < 30; t += 1 / 60) {
    if (!stepStones(copy, 1 / 60, 0, stone)) break;
    if (points.length < 140 && t % 0.12 < 1 / 60) points.push({ x: stone.x, y: stone.y });
  }
  points.push({ x: stone.x, y: stone.y });
  return points;
}

function update(dt) {
  state.time += dt;
  for (const s of state.stones) {
    if (s.hitFlash > 0) {
      if (s.hitFlash > 0.92 && state.phase === 'rolling') clack(0.8);
      s.hitFlash = Math.max(0, s.hitFlash - dt * 2.4);
    }
  }
  if (state.phase === 'aiWait') {
    state.aiTimer -= dt;
    if (state.aiTimer <= 0) {
      const shot = chooseShot(state.stones, 1, state.left[1], state.hammer, rand);
      throwStone(1, shot.aim, shot.power, shot.spin, shot.call);
    }
  } else if (state.phase === 'rolling') {
    const mine = state.moving && state.moving.team === 0;
    const aiSweeps = !mine && state.moving && speedOf(state.moving) > 0.4 && state.moving.y < SHEET.houseY - 4 && rand() < 0.75;
    const sweep = (mine && state.sweeping) || aiSweeps ? 1 : 0;
    state.sweepNow = sweep > 0;
    let moving = false;
    const steps = 3;
    for (let i = 0; i < steps; i++) moving = stepStones(state.stones, dt / steps, sweep, state.moving) || moving;
    setRumble(state.moving ? speedOf(state.moving) : 0);
    setScrub(sweep > 0 && moving);
    if (!moving) {
      setRumble(0); setScrub(false);
      // Hog-line rule: a thrown stone that stops short of the far hog line is removed,
      // unless it touched another stone.
      const s = state.moving;
      if (s && s.live && s.y < SHEET.hogFar && !s.touched) {
        s.live = false;
        state.message = 'Hogged! The stone never crossed the far hog line and is removed.';
        announce(state.message);
      }
      state.moving = null;
      state.sweepNow = false;
      nextTurn();
    }
  } else if (state.phase === 'banner') {
    if (state.time >= state.bannerUntil) afterBanner();
  }
}

// Mark stones that have been touched, for the hog-line rule.
setInterval(() => {
  for (const s of state.stones) if (s.hitFlash > 0.5) s.touched = true;
}, 120);

function draw() {
  drawArena(ctx, W, H, project, state.time);
  drawBrushTrail(ctx, project, state.stones);
  if (state.phase === 'aim') drawAimGuide(ctx, project, aimPoints());

  // Stones sorted far-to-near so nearer granite overlaps correctly.
  const sorted = [...state.stones].filter(s => s.live).sort((a, b) => b.y - a.y);
  const counting = new Set(scoreEnd(state.stones).counting);
  for (const s of sorted) drawStone(ctx, project, s, counting.has(s));

  // Players: thrower at the hack, two sweepers flanking the moving stone, skip at the house.
  if (state.phase === 'aim' || state.phase === 'aiWait' || state.phase === 'title') {
    drawPlayer(ctx, project, 0.8, SHEET.hackY - 0.4, state.turn, 'ready', state.time);
  }
  if (state.moving && state.moving.live) {
    const m = state.moving;
    drawPlayer(ctx, project, m.x - 0.85, m.y + 0.7, m.team, state.sweepNow ? 'sweep' : 'ready', state.time);
    drawPlayer(ctx, project, m.x + 0.85, m.y + 0.7, m.team, state.sweepNow ? 'sweep' : 'ready', state.time + 0.4);
  }
  drawPlayer(ctx, project, -1.55, SHEET.houseY + 1.8, state.hammer, 'ready', state.time);

  // Stones waiting at the hack, both colours.
  for (let i = 0; i < Math.min(4, state.left[0]); i++) {
    const s = makeStone(0, -1.7, 2.4 + i * 0.42); drawStone(ctx, project, s, false);
  }
  for (let i = 0; i < Math.min(4, state.left[1]); i++) {
    const s = makeStone(1, 1.7, 2.4 + i * 0.42); drawStone(ctx, project, s, false);
  }

  drawScoreboard(ctx, W, H, state);

  if (state.phase === 'title') {
    drawBanner(ctx, W, H, 'GRANITE & ICE', '3D curling · 4 ends vs the Yellow skip · Click or press Enter to play');
  } else if (state.phase === 'banner' || state.phase === 'over') {
    drawBanner(ctx, W, H, state.banner, state.bannerSub);
  }

  if (state.phase === 'aim') {
    drawPower(ctx, W, H, (state.power - 2.0) / 2.2, state.spin);
  }

  // Footer call bar.
  ctx.fillStyle = 'rgba(6,22,40,0.85)';
  ctx.beginPath(); ctx.roundRect(W * 0.16, H * 0.955, W * 0.68, H * 0.038, 10); ctx.fill();
  ctx.fillStyle = '#e8f4ff';
  ctx.font = `600 ${Math.round(H * 0.022)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  const footer = state.phase === 'aim'
    ? 'Mouse: aim · Drag back + release: throw · Q/E: curl · Arrows: fine aim/weight'
    : state.message;
  ctx.fillText(footer, W / 2, H * 0.981);
}

// ---- Input: mouse aim/drag-throw/sweep, keyboard equivalents ----
function aimFromMouse(clientY) {
  const midY = H * 0.56;
  state.aim = Math.max(-0.07, Math.min(0.07, (clientY - midY) / H * 0.11 + 0.028));
}
canvas.addEventListener('pointermove', e => {
  if (state.phase === 'aim') {
    aimFromMouse(e.clientY);
    if (state.dragging) {
      const pull = Math.max(0, state.dragStartX - e.clientX);
      state.power = Math.max(2.0, Math.min(4.2, 2.35 + pull / W * 2.6));
    }
  }
});
canvas.addEventListener('pointerdown', e => {
  initAudio();
  if (state.phase === 'title') { resetMatch(); return; }
  if (state.phase === 'over') { resetMatch(); return; }
  if (state.phase === 'banner') { afterBanner(); return; }
  if (state.phase === 'aim') {
    state.dragging = true;
    state.dragStartX = e.clientX;
    aimFromMouse(e.clientY);
  } else if (state.phase === 'rolling') {
    state.sweeping = true;
  }
});
window.addEventListener('pointerup', () => {
  if (state.phase === 'aim' && state.dragging) {
    state.dragging = false;
    throwStone(0, state.aim, state.power, state.spin, state.shotLabel);
  }
  state.sweeping = false;
});
window.addEventListener('keydown', e => {
  initAudio();
  const k = e.key.toLowerCase();
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) { resetMatch(); return; }
  if (k === 'r' && state.phase === 'over') { resetMatch(); return; }
  if (state.phase === 'aim') {
    if (k === 'arrowleft') state.aim -= 0.004;
    if (k === 'arrowright') state.aim += 0.004;
    if (k === 'arrowup') state.power = Math.min(4.2, state.power + 0.05);
    if (k === 'arrowdown') state.power = Math.max(2.0, state.power - 0.05);
    if (k === 'q') state.spin = -1;
    if (k === 'e') state.spin = 1;
    if (k === ' ') { e.preventDefault(); throwStone(0, state.aim, state.power, state.spin, state.shotLabel); }
    state.aim = Math.max(-0.07, Math.min(0.07, state.aim));
  } else if (state.phase === 'rolling' && (k === ' ' || k === 's')) {
    e.preventDefault();
    state.sweeping = true;
  }
});
window.addEventListener('keyup', e => {
  if (e.key === ' ' || e.key.toLowerCase() === 's') state.sweeping = false;
});

// ---- Screenshot staging: ?shot=play|start|end freezes a readable match moment ----
function stageShot(kind) {
  state.end = 2; state.score = [2, 1]; state.hammer = 0;
  state.thrown = [5, 5]; state.left = [3, 3];
  const put = (team, x, y, angle = 0.6) => {
    const s = makeStone(team, x, y); s.thrown = true; s.touched = true; s.angle = angle;
    state.stones.push(s); return s;
  };
  put(1, 0.25, SHEET.houseY + 0.35, 1.2);   // yellow shot rock
  put(0, -0.55, SHEET.houseY - 0.5, 2.4);   // red counting
  put(0, 0.85, SHEET.houseY - 1.05, 0.2);
  put(1, -1.15, SHEET.houseY + 0.9, 3.1);
  put(0, 0.15, SHEET.hogFar + 1.6, 1.7);    // centre guard
  put(1, -0.7, SHEET.hogFar + 3.4, 2.9);
  if (kind === 'play') {
    const m = put(0, -0.35, 29.5, 0.9);
    m.vy = 1.1; m.spin = 1;
    for (let i = 0; i < 90; i++) {
      const t = i / 90;
      m.trail.push({ x: -0.35 + Math.sin(t * 2.2) * 0.28 - t * 0.1, y: 8 + t * 21.5, sweep: i > 55 ? 1 : 0 });
    }
    state.moving = m;
    state.sweepNow = true;
    state.phase = 'rolling';
    state.shotLabel = 'DRAW';
    state.message = 'Sweep! Hold SPACE — sweeping runs it farther and straighter!';
  } else if (kind === 'aim') {
    state.phase = 'aim';
    state.turn = 0;
    state.aim = 0.03;
    state.power = 2.84;
    state.spin = 1;
    state.shotLabel = 'DRAW';
    state.message = 'Your shot — DRAW. Drag back for weight, release to throw.';
  } else if (kind === 'end') {
    state.phase = 'banner';
    state.banner = 'RED SCORES 2';
    state.bannerSub = 'End 2 of 4 · Score 2 — 1 · Hammer to YELLOW';
    state.bannerUntil = 1e9;
    state.shotLabel = 'DRAW';
  } else {
    state.phase = 'title';
    state.shotLabel = 'DRAW';
  }
}
const shot = params.get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else state.time += dt;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
