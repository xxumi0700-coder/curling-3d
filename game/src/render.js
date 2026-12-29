// 3D-style rendering for Granite & Ice: a perspective arena seen from a tilted overhead
// camera, raised boards, granite stones drawn as cylinders with handles, players with
// brooms, brush trails on the pebble, and a broadcast scoreboard.
import { SHEET } from './physics.js';

export const TEAM = [
  { name: 'RED', main: '#d7263d', dark: '#8f1224', light: '#ff7a8a' },
  { name: 'YELLOW', main: '#f4b400', dark: '#9a6f00', light: '#ffd95e' },
];

// Project sheet metres to screen pixels. The sheet runs left (hack) to right (house);
// perspective narrows it with distance so the far house sits smaller, like a TV camera.
export function makeCamera(W, H) {
  const left = W * 0.045, right = W * 0.965;
  const midY = H * 0.56;
  const nearHalf = H * 0.30, farHalf = H * 0.185;
  return function project(x, y, z = 0) {
    const t = Math.max(0, Math.min(1, y / SHEET.length));
    const ease = Math.pow(t, 1.18);
    const sx = left + (right - left) * ease;
    const half = nearHalf + (farHalf - nearHalf) * ease;
    const sy = midY + (x / (SHEET.width / 2)) * half - z * half * 0.55;
    const scale = half / (SHEET.width / 2); // pixels per metre across the sheet here
    return { x: sx, y: sy, scale, t };
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function ellipse(ctx, cx, cy, rx, ry, fill, stroke, lw = 2) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

export function drawArena(ctx, W, H, project, time) {
  // Arena bowl: dark stands, light rigs, advertising boards.
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a1626'); grad.addColorStop(0.45, '#12283f'); grad.addColorStop(1, '#081120');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) {
    const lx = W * (0.14 + i * 0.18);
    const glow = ctx.createRadialGradient(lx, H * 0.07, 2, lx, H * 0.07, W * 0.11);
    glow.addColorStop(0, 'rgba(255,244,200,0.5)'); glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow; ctx.fillRect(lx - W * 0.11, 0, W * 0.22, H * 0.3);
    ctx.fillStyle = '#ffeec2';
    ctx.beginPath(); ctx.arc(lx, H * 0.07, 5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `700 ${Math.round(H * 0.028)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('G R A N I T E   &   I C E   A R E N A', W / 2, H * 0.135);

  const hw = SHEET.width / 2;
  // Raised surround and boards (the 3D lip around the ice).
  const outer = [project(-hw - 0.85, -1.2), project(hw + 0.85, -1.2), project(hw + 0.85, SHEET.length + 0.6), project(-hw - 0.85, SHEET.length + 0.6)];
  poly(ctx, outer.map(p => ({ x: p.x, y: p.y + H * 0.035 })), '#0d2c4a');
  poly(ctx, outer, '#17507f');
  const boardTop = [project(-hw - 0.85, -1.2, 0.35), project(-hw - 0.85, SHEET.length + 0.6, 0.35), project(-hw - 0.85, SHEET.length + 0.6), project(-hw - 0.85, -1.2)];
  poly(ctx, boardTop, '#1d6fb8');
  ctx.fillStyle = '#dff2ff';
  ctx.font = `800 ${Math.round(H * 0.024)}px system-ui, sans-serif`;
  const ad = project(hw + 0.45, 22);
  ctx.save(); ctx.translate(ad.x, ad.y); ctx.rotate(-0.012);
  ctx.fillText('SWEEP HARD · DRAW TO THE BUTTON · TAKE OUT THE SHOT ROCK', 0, 0);
  ctx.restore();

  // Ice sheet with pebble sparkle and skate sheen.
  const ice = [project(-hw, 0), project(hw, 0), project(hw, SHEET.length), project(-hw, SHEET.length)];
  const iceGrad = ctx.createLinearGradient(0, H * 0.25, 0, H * 0.9);
  iceGrad.addColorStop(0, '#eaf6ff'); iceGrad.addColorStop(0.5, '#cfe9fb'); iceGrad.addColorStop(1, '#a9d4f2');
  poly(ctx, ice, iceGrad);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ice[0].x, ice[0].y);
  for (let i = 1; i < 4; i++) ctx.lineTo(ice[i].x, ice[i].y);
  ctx.closePath(); ctx.clip();
  for (let i = 0; i < 260; i++) {
    const px = ((i * 173.3) % 1) * W, py = H * 0.24 + ((i * 97.7) % 1) * H * 0.66;
    ctx.fillStyle = `rgba(255,255,255,${0.10 + 0.12 * Math.sin(time * 2 + i)})`;
    ctx.fillRect(px, py, 2.4, 1.4);
  }
  ctx.restore();

  // Lines: centre, hog lines, tee, back line, hack.
  const line = (y, color, widthM = 0.05) => {
    const a = project(-hw, y), b = project(hw, y);
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, widthM * a.scale);
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  };
  const c1 = project(0, 0), c2 = project(0, SHEET.length);
  ctx.strokeStyle = 'rgba(30,90,160,0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(c1.x, c1.y); ctx.lineTo(c2.x, c2.y); ctx.stroke();
  line(SHEET.hogNear, '#d7263d', 0.11);
  line(SHEET.hogFar, '#d7263d', 0.11);
  line(SHEET.houseY, 'rgba(20,60,110,0.55)', 0.04);
  line(SHEET.backLine, '#14406e', 0.07);
  const hack = project(0, SHEET.hackY);
  ctx.fillStyle = '#22303f';
  ctx.fillRect(hack.x - 4, hack.y - hack.scale * 0.22, 8, hack.scale * 0.44);

  // The house: 12ft, 8ft, 4ft rings and the button, as projected ellipses.
  const house = project(0, SHEET.houseY);
  const ring = (r, fill) => ellipse(ctx, house.x, house.y, r * house.scale * 0.88, r * house.scale, fill);
  ring(1.83, '#2f6fd0'); ring(1.22, '#f4faff'); ring(0.61, '#d7263d'); ring(0.16, '#f4faff');
  ellipse(ctx, house.x, house.y, 1.83 * house.scale * 0.62, 1.83 * house.scale, null, 'rgba(10,40,80,0.5)', 2);
  ctx.fillStyle = 'rgba(10,40,80,0.8)';
  ctx.font = `800 ${Math.round(H * 0.022)}px system-ui, sans-serif`;
  ctx.fillText('HOUSE', house.x, house.y - 1.95 * house.scale);
  const hog = project(0, SHEET.hogFar);
  ctx.fillText('HOG LINE', hog.x, hog.y - hw * hog.scale - 8);
}

export function drawBrushTrail(ctx, project, stones) {
  for (const s of stones) {
    if (!s.trail || s.trail.length < 2) continue;
    for (let i = 1; i < s.trail.length; i += 3) {
      const p = project(s.trail[i].x, s.trail[i].y);
      const swept = s.trail[i].sweep > 0.1;
      ctx.fillStyle = swept ? 'rgba(255,255,255,0.85)' : 'rgba(140,190,230,0.4)';
      const w = (swept ? 0.34 : 0.2) * p.scale;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, w * 0.35, w, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

// A granite stone as a 3D cylinder: shadow, speckled side wall, dished top, team handle.
export function drawStone(ctx, project, s, highlight) {
  const p = project(s.x, s.y);
  const r = SHEET.stoneR * p.scale * 1.75;
  const hgt = r * 0.62;
  ellipse(ctx, p.x + r * 0.25, p.y + r * 0.35, r * 1.05, r * 0.62, 'rgba(8,30,55,0.35)');
  // side wall
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r, r * 0.62, 0, 0, Math.PI);
  ctx.lineTo(p.x - r, p.y - hgt);
  ctx.ellipse(p.x, p.y - hgt, r, r * 0.62, 0, Math.PI, 0, true);
  ctx.closePath();
  const wall = ctx.createLinearGradient(p.x - r, 0, p.x + r, 0);
  wall.addColorStop(0, '#4c5a68'); wall.addColorStop(0.45, '#93a5b5'); wall.addColorStop(1, '#3d4a58');
  ctx.fillStyle = wall; ctx.fill();
  // top dish
  ellipse(ctx, p.x, p.y - hgt, r, r * 0.62, '#b9c9d6', '#5a6b7a', 1.5);
  ellipse(ctx, p.x, p.y - hgt, r * 0.72, r * 0.44, '#9fb4c6');
  for (let i = 0; i < 7; i++) {
    const a = s.angle + i * 0.9;
    ctx.fillStyle = 'rgba(60,75,90,0.55)';
    ctx.fillRect(p.x + Math.cos(a) * r * 0.55, p.y - hgt + Math.sin(a) * r * 0.33, 2, 2);
  }
  // handle: two posts and a grip, rotated by the stone's spin angle
  const team = TEAM[s.team];
  const hx = Math.cos(s.angle) * r * 0.42, hy = Math.sin(s.angle) * r * 0.26;
  ctx.strokeStyle = team.dark; ctx.lineWidth = Math.max(2.5, r * 0.2); ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p.x - hx, p.y - hgt - r * 0.12);
  ctx.lineTo(p.x - hx, p.y - hgt - r * 0.55);
  ctx.lineTo(p.x + hx, p.y - hgt - r * 0.55 - hy * 0.4);
  ctx.lineTo(p.x + hx, p.y - hgt - r * 0.12 - hy * 0.4);
  ctx.stroke();
  ctx.strokeStyle = team.main; ctx.lineWidth = Math.max(2, r * 0.13);
  ctx.beginPath();
  ctx.moveTo(p.x - hx, p.y - hgt - r * 0.58);
  ctx.lineTo(p.x + hx, p.y - hgt - r * 0.58 - hy * 0.4);
  ctx.stroke();
  if (highlight) ellipse(ctx, p.x, p.y, r * 1.35, r * 0.85, null, '#ffd95e', 3);
  if (s.hitFlash > 0) ellipse(ctx, p.x, p.y - hgt, r * 1.2, r * 0.75, `rgba(255,240,170,${s.hitFlash * 0.5})`);
}

// A player figure standing on the ice: legs, team jacket, head, and a broom that
// scrubs back and forth while sweeping.
export function drawPlayer(ctx, project, x, y, teamIdx, pose, time) {
  const p = project(x, y);
  const u = p.scale * 0.58; // pixels per metre, figures slightly stylised
  const team = TEAM[teamIdx];
  ellipse(ctx, p.x + u * 0.08, p.y + u * 0.05, u * 0.34, u * 0.13, 'rgba(8,30,55,0.35)');
  const hipY = p.y - u * 0.85, shoulderY = p.y - u * 1.38, headY = p.y - u * 1.62;
  ctx.lineCap = 'round';
  // legs in a lunge
  ctx.strokeStyle = '#1c2733'; ctx.lineWidth = Math.max(3, u * 0.13);
  ctx.beginPath();
  ctx.moveTo(p.x, hipY); ctx.lineTo(p.x - u * 0.34, p.y);
  ctx.moveTo(p.x, hipY); ctx.lineTo(p.x + u * 0.3, p.y - u * 0.06);
  ctx.stroke();
  // jacket torso, leaning into the sweep
  const lean = pose === 'sweep' ? u * 0.22 : u * 0.05;
  ctx.strokeStyle = team.main; ctx.lineWidth = Math.max(5, u * 0.3);
  ctx.beginPath(); ctx.moveTo(p.x, hipY); ctx.lineTo(p.x + lean, shoulderY); ctx.stroke();
  ctx.strokeStyle = team.light; ctx.lineWidth = Math.max(2, u * 0.09);
  ctx.beginPath(); ctx.moveTo(p.x, hipY - u * 0.1); ctx.lineTo(p.x + lean, shoulderY + u * 0.08); ctx.stroke();
  // head with team cap
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(p.x + lean, headY, u * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = team.dark;
  ctx.beginPath(); ctx.arc(p.x + lean, headY - u * 0.04, u * 0.175, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillRect(p.x + lean, headY - u * 0.07, u * 0.26, u * 0.05);
  // arms and broom
  const scrub = pose === 'sweep' ? Math.sin(time * 16) * u * 0.3 : 0;
  const handX = p.x + lean + u * 0.42, handY = shoulderY + u * 0.34;
  const brushX = p.x + u * 0.85 + scrub, brushY = p.y - u * 0.04;
  ctx.strokeStyle = team.dark; ctx.lineWidth = Math.max(3, u * 0.11);
  ctx.beginPath(); ctx.moveTo(p.x + lean, shoulderY); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.strokeStyle = '#7a5230'; ctx.lineWidth = Math.max(2.5, u * 0.07);
  ctx.beginPath(); ctx.moveTo(handX - u * 0.12, handY - u * 0.3); ctx.lineTo(brushX, brushY); ctx.stroke();
  ctx.fillStyle = '#e8e2d4';
  ctx.save(); ctx.translate(brushX, brushY); ctx.rotate(0.25);
  ctx.fillRect(-u * 0.05, -u * 0.24, u * 0.1, u * 0.48);
  ctx.restore();
  if (pose === 'sweep') {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(brushX + Math.sin(time * 22 + i * 2.1) * u * 0.3, brushY - Math.abs(Math.cos(time * 18 + i)) * u * 0.22, 2.5, 2.5);
    }
  }
}

export function drawAimGuide(ctx, project, points) {
  if (points.length < 2) return;
  ctx.strokeStyle = 'rgba(255,217,94,0.95)';
  ctx.lineWidth = 3; ctx.setLineDash([9, 7]);
  ctx.beginPath();
  points.forEach((pt, i) => {
    const p = project(pt.x, pt.y);
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke(); ctx.setLineDash([]);
  const end = points[points.length - 1];
  const p = project(end.x, end.y);
  ellipse(ctx, p.x, p.y, SHEET.stoneR * p.scale * 1.15, SHEET.stoneR * p.scale * 0.72, null, '#ffd95e', 3);
}

// Broadcast scoreboard: end, hammer, score, stones left, and the current call.
export function drawScoreboard(ctx, W, H, state) {
  const bh = H * 0.105, bw = Math.min(W * 0.86, 980);
  const bx = (W - bw) / 2, by = H * 0.155;
  ctx.fillStyle = 'rgba(6,22,40,0.88)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(140,200,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  const cell = (cx, label, value, color = '#fff') => {
    ctx.fillStyle = '#9fc6e8';
    ctx.font = `700 ${Math.round(H * 0.02)}px system-ui, sans-serif`;
    ctx.fillText(label, cx, by + bh * 0.34);
    ctx.fillStyle = color;
    ctx.font = `900 ${Math.round(H * 0.042)}px system-ui, sans-serif`;
    ctx.fillText(value, cx, by + bh * 0.82);
  };
  cell(bx + bw * 0.11, 'END', `${Math.min(state.end, state.ends)} / ${state.ends}`);
  cell(bx + bw * 0.30, '🔨 HAMMER', TEAM[state.hammer].name, TEAM[state.hammer].light);
  cell(bx + bw * 0.52, 'SCORE', `${state.score[0]} — ${state.score[1]}`);
  cell(bx + bw * 0.74, 'STONES LEFT', `${state.left[0]} · ${state.left[1]}`);
  cell(bx + bw * 0.91, 'SHOT', state.shotLabel || '—');
  // team colour chips beside the score
  ctx.fillStyle = TEAM[0].main; ctx.beginPath(); ctx.arc(bx + bw * 0.435, by + bh * 0.68, H * 0.016, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEAM[1].main; ctx.beginPath(); ctx.arc(bx + bw * 0.605, by + bh * 0.68, H * 0.016, 0, Math.PI * 2); ctx.fill();
}

export function drawBanner(ctx, W, H, text, sub) {
  if (!text) return;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(6,22,40,0.82)';
  const bw = Math.min(W * 0.8, 860), bh = sub ? H * 0.17 : H * 0.12;
  ctx.beginPath(); ctx.roundRect((W - bw) / 2, H * 0.30, bw, bh, 18); ctx.fill();
  ctx.strokeStyle = '#ffd95e'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = `900 ${Math.round(H * 0.052)}px system-ui, sans-serif`;
  ctx.fillText(text, W / 2, H * 0.30 + bh * (sub ? 0.44 : 0.62));
  if (sub) {
    ctx.fillStyle = '#cfe6ff';
    ctx.font = `600 ${Math.round(H * 0.027)}px system-ui, sans-serif`;
    ctx.fillText(sub, W / 2, H * 0.30 + bh * 0.78);
  }
}

export function drawPower(ctx, W, H, power01, spin) {
  const bw = W * 0.42, bx = (W - bw) / 2, by = H * 0.925;
  ctx.fillStyle = 'rgba(6,22,40,0.85)';
  ctx.beginPath(); ctx.roundRect(bx - 14, by - H * 0.045, bw + 28, H * 0.085, 12); ctx.fill();
  ctx.fillStyle = '#9fc6e8';
  ctx.font = `700 ${Math.round(H * 0.021)}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText('WEIGHT', bx, by - H * 0.012);
  ctx.textAlign = 'right';
  ctx.fillText(spin < 0 ? 'CURL ⟲ IN-TURN' : spin > 0 ? 'CURL ⟳ OUT-TURN' : 'CURL —', bx + bw, by - H * 0.012);
  ctx.fillStyle = '#274b6e'; ctx.fillRect(bx, by, bw, H * 0.02);
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#37c978'); grad.addColorStop(0.62, '#ffd95e'); grad.addColorStop(1, '#d7263d');
  ctx.fillStyle = grad; ctx.fillRect(bx, by, bw * Math.max(0, Math.min(1, power01)), H * 0.02);
  // draw weight marker: the power that stops on the button
  ctx.fillStyle = '#fff';
  ctx.fillRect(bx + bw * 0.38 - 1.5, by - 4, 3, H * 0.02 + 8);
}
