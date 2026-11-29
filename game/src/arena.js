// Every picture the game draws: the yard at dusk, the two fighters in their
// poses, the sparks, the health bars and the screens between rounds.

import {
  VIEW_W,
  VIEW_H,
  GROUND_Y,
  FENCE_LEFT,
  FENCE_RIGHT,
  BODY_HALF,
  BODY_HEIGHT,
  ROSTER,
} from './fighter.js';
import { MOVES, ROUND_SECONDS } from './combat.js';

/** Darken a hex colour by a factor. */
function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.round(((n >> 16) & 0xff) * factor);
  const g = Math.round(((n >> 8) & 0xff) * factor);
  const b = Math.round((n & 0xff) * factor);
  return `rgb(${r},${g},${b})`;
}

/** A rounded-rectangle path. */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

function drawSky(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
  sky.addColorStop(0, '#2c2135');
  sky.addColorStop(0.55, '#5d3540');
  sky.addColorStop(1, '#8a5636');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_W, GROUND_Y);
  // Low sun.
  const glow = ctx.createRadialGradient(780, 118, 8, 780, 118, 90);
  glow.addColorStop(0, 'rgba(246,179,82,0.85)');
  glow.addColorStop(1, 'rgba(246,179,82,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(680, 18, 200, 200);
  ctx.fillStyle = '#f6b352';
  ctx.beginPath();
  ctx.arc(780, 118, 42, 0, Math.PI * 2);
  ctx.fill();
  // Rooftops behind the fence.
  ctx.fillStyle = '#241a2e';
  const roofs = [[40, 392, 150, 80], [210, 372, 120, 100], [350, 398, 170, 74], [540, 382, 130, 90], [690, 396, 150, 76], [850, 380, 90, 92]];
  for (const [x, top, w, h] of roofs) {
    ctx.fillRect(x, top, w, h);
    ctx.beginPath();
    ctx.moveTo(x - 8, top);
    ctx.lineTo(x + w / 2, top - 26);
    ctx.lineTo(x + w + 8, top);
    ctx.closePath();
    ctx.fill();
  }
}

function drawFence(ctx, now) {
  // Posts and rails.
  ctx.fillStyle = '#4a2f24';
  for (let x = 60; x <= 900; x += 84) ctx.fillRect(x, 384, 10, GROUND_Y - 384);
  ctx.fillStyle = '#5d3a28';
  ctx.fillRect(40, 398, 880, 10);
  ctx.fillRect(40, 438, 880, 10);
  // A string of bulbs sagging between the end posts.
  ctx.strokeStyle = '#3a2a22';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 356);
  ctx.quadraticCurveTo(480, 428, 900, 356);
  ctx.stroke();
  const twinkle = 0.75 + 0.25 * Math.sin(now * 3);
  for (let i = 0; i <= 14; i += 1) {
    const t = i / 14;
    const bx = (1 - t) * (1 - t) * 60 + 2 * (1 - t) * t * 480 + t * t * 900;
    const by = (1 - t) * (1 - t) * 356 + 2 * (1 - t) * t * 428 + t * t * 356;
    ctx.fillStyle = `rgba(255,209,102,${twinkle})`;
    ctx.beginPath();
    ctx.arc(bx, by + 7, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFloor(ctx) {
  ctx.fillStyle = '#6b4226';
  ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#5a3620';
  for (let y = GROUND_Y + 14; y < VIEW_H; y += 16) ctx.fillRect(0, y, VIEW_W, 2);
  ctx.fillStyle = '#7d4f2e';
  for (let x = 90; x < VIEW_W; x += 170) ctx.fillRect(x, GROUND_Y, 2, VIEW_H - GROUND_Y);
  ctx.fillStyle = '#3c2417';
  ctx.fillRect(0, GROUND_Y - 2, VIEW_W, 3);
}

/** Draw one fighter. (x, y) is the centre of the feet. */
function drawFighter(ctx, f, now) {
  const e = f.entry;
  const wide = e.build === 'stocky';
  const torsoW = wide ? 34 : 26;
  const legW = wide ? 9 : 7;
  const hipY = f.y - 52;
  const shoulderY = f.y - 84;
  const headY = f.y - 93;
  const headR = 11;
  const dir = f.facing;

  // Blockstun shakes; a hit leans the fighter back.
  let ox = 0;
  if (f.state === 'blockstun') ox = Math.sin(now * 90) * 2;
  if (f.state === 'hitstun') ox = -dir * 8;
  if (f.state === 'block') ox = dir * 2;

  ctx.save();
  ctx.translate(ox, 0);

  if (f.state === 'ko') {
    // Lying flat: draw the standing figure turned on its side.
    ctx.translate(f.x, f.y);
    ctx.rotate((-Math.PI / 2) * dir * 0.9);
    ctx.translate(-f.x, -f.y);
  }

  const swing = f.state === 'walk' ? Math.sin(f.walkPhase) * 10 : 0;
  const air = f.y < GROUND_Y - 0.001;
  const frontFoot = air ? [f.x + dir * 8, f.y - 16] : [f.x + dir * 12 + swing, f.y];
  const backFoot = air ? [f.x - dir * 6, f.y - 22] : [f.x - dir * 14 - swing, f.y];

  // Legs.
  ctx.strokeStyle = e.pants;
  ctx.lineWidth = legW;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.x, hipY);
  ctx.lineTo(backFoot[0], backFoot[1]);
  ctx.moveTo(f.x, hipY);
  ctx.lineTo(frontFoot[0], frontFoot[1]);
  ctx.stroke();

  // Back arm.
  ctx.strokeStyle = shade(e.body, 0.75);
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(f.x, shoulderY);
  ctx.lineTo(f.x - dir * 12, shoulderY + 20);
  ctx.stroke();

  // Torso.
  ctx.fillStyle = e.body;
  rr(ctx, f.x - torsoW / 2, shoulderY, torsoW, hipY - shoulderY + 8, 8);
  ctx.fill();
  ctx.fillStyle = e.trim;
  ctx.fillRect(f.x - torsoW / 2, shoulderY + 14, torsoW, 5);

  // Head with a band.
  ctx.fillStyle = e.skin;
  ctx.beginPath();
  ctx.arc(f.x + dir * 3, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = e.trim;
  ctx.fillRect(f.x + dir * 3 - headR, headY - 6, headR * 2, 4);
  ctx.fillStyle = '#1d1216';
  ctx.beginPath();
  ctx.arc(f.x + dir * 8, headY - 1, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Front arm: depends on what the fighter is doing.
  const fist = [f.x + dir * 10, shoulderY + 22];
  if (f.state === 'attack' && f.move) {
    const move = MOVES[f.move];
    const t = f.moveTime;
    const full = BODY_HALF + move.range;
    let reach;
    let fy;
    if (t < move.startup) {
      reach = -6;
      fy = shoulderY - 6;
    } else if (t < move.startup + move.active) {
      reach = full;
      fy = air ? f.y - 24 : f.y - 72;
    } else {
      const k = (t - move.startup - move.active) / move.recovery;
      reach = full * (1 - k) + 10 * k;
      fy = shoulderY + 22;
    }
    fist[0] = f.x + dir * reach;
    fist[1] = fy;
    ctx.strokeStyle = e.body;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(f.x, shoulderY);
    ctx.lineTo(fist[0], fist[1]);
    ctx.stroke();
    ctx.fillStyle = e.skin;
    ctx.beginPath();
    ctx.arc(fist[0], fist[1], 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'block' || f.state === 'blockstun') {
    ctx.fillStyle = e.trim;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(f.x + dir * 26, shoulderY + 6, 10, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (f.state === 'hitstun') {
    ctx.strokeStyle = e.body;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(f.x, shoulderY);
    ctx.lineTo(f.x - dir * 14, shoulderY - 22);
    ctx.stroke();
  } else if (f.state === 'dash') {
    // Speed lines behind a dash.
    ctx.strokeStyle = 'rgba(244,241,230,0.6)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const ly = shoulderY + i * 16;
      ctx.beginPath();
      ctx.moveTo(f.x - dir * (30 + i * 8), ly);
      ctx.lineTo(f.x - dir * (58 + i * 8), ly);
      ctx.stroke();
    }
    ctx.strokeStyle = e.body;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(f.x, shoulderY);
    ctx.lineTo(f.x + dir * 10, shoulderY + 22);
    ctx.stroke();
  } else {
    ctx.strokeStyle = e.body;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(f.x, shoulderY);
    ctx.lineTo(fist[0], fist[1]);
    ctx.stroke();
    ctx.fillStyle = e.skin;
    ctx.beginPath();
    ctx.arc(fist[0], fist[1], 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // White flash on a clean hit.
  if (f.flash > 0) {
    ctx.globalAlpha = 0.55 * (f.flash / 0.12);
    ctx.fillStyle = '#ffffff';
    rr(ctx, f.x - torsoW / 2, shoulderY, torsoW, hipY - shoulderY + 8, 8);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(f.x + dir * 3, headY, headR, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

function drawSparks(ctx, sparks) {
  for (const s of sparks) {
    const k = s.life / s.max;
    const colour = s.blocked ? '#dfe9e6' : '#ffd166';
    ctx.globalAlpha = k;
    ctx.strokeStyle = colour;
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      const len = 5 + 11 * k;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(a) * 3, s.y + Math.sin(a) * 3);
      ctx.lineTo(s.x + Math.cos(a) * len, s.y + Math.sin(a) * len);
      ctx.stroke();
    }
    ctx.fillStyle = s.blocked ? '#ffffff' : '#fff3b0';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 4 + 2 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function healthBar(ctx, f, x, w, flip) {
  const y = 18;
  const h = 18;
  ctx.fillStyle = '#241a20';
  rr(ctx, x, y, w, h, 5);
  ctx.fill();
  const ghost = Math.max(0, f.ghost) / 100;
  const health = Math.max(0, f.health) / 100;
  ctx.fillStyle = '#e8d8c8';
  if (flip) ctx.fillRect(x + w * (1 - ghost), y + 2, w * ghost - 2, h - 4);
  else ctx.fillRect(x + 2, y + 2, w * ghost - 2, h - 4);
  ctx.fillStyle = f.entry.body;
  if (flip) ctx.fillRect(x + w * (1 - health), y + 2, w * health - 2, h - 4);
  else ctx.fillRect(x + 2, y + 2, w * health - 2, h - 4);
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, 5);
  ctx.stroke();
}

function drawHUD(ctx, match) {
  const [a, b] = match.fighters;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#f4f1e6';
  ctx.textAlign = 'left';
  ctx.fillText(ROSTER[0].name, 24, 14);
  ctx.fillText(ROSTER[0].tag, 90, 14);
  ctx.textAlign = 'right';
  ctx.fillText(ROSTER[1].name, 936, 14);
  ctx.fillText(ROSTER[1].tag, 870, 14);
  healthBar(ctx, a, 24, 396, false);
  healthBar(ctx, b, 540, 396, true);
  // Win pips.
  for (let i = 0; i < Math.min(a.wins, 5); i += 1) {
    ctx.fillStyle = ROSTER[0].trim;
    ctx.beginPath();
    ctx.arc(30 + i * 16, 46, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < Math.min(b.wins, 5); i += 1) {
    ctx.fillStyle = ROSTER[1].trim;
    ctx.beginPath();
    ctx.arc(930 - i * 16, 46, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Clock.
  const low = match.clock <= 10.5;
  ctx.fillStyle = '#241a20';
  ctx.beginPath();
  ctx.arc(480, 28, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = low ? '#ff5a4e' : '#f4f1e6';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = low ? '#ff5a4e' : '#f4f1e6';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.ceil(match.clock)), 480, 35);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#f4f1e6';
  ctx.fillText('DUEL YARD', 480, 62);
}

function bigText(ctx, text, y, size, colour) {
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20,12,20,0.85)';
  ctx.strokeText(text, 480, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, 480, y);
}

function drawTitle(ctx) {
  ctx.fillStyle = 'rgba(20,12,20,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bigText(ctx, 'DUEL YARD', 110, 64, '#f2c14e');
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#f4f1e6';
  ctx.textAlign = 'center';
  ctx.fillText('BRAM vs VESK — one keyboard, two fighters', 480, 142);
  // Mode boxes.
  ctx.fillStyle = '#2c2135';
  rr(ctx, 150, 168, 300, 74, 10);
  ctx.fill();
  rr(ctx, 510, 168, 300, 74, 10);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2;
  rr(ctx, 150, 168, 300, 74, 10);
  ctx.stroke();
  rr(ctx, 510, 168, 300, 74, 10);
  ctx.stroke();
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('1 · PRACTICE', 300, 198);
  ctx.fillText('2 · VERSUS', 660, 198);
  ctx.fillStyle = '#f4f1e6';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('you against the yard brain', 300, 222);
  ctx.fillText('two players, one keyboard', 660, 222);
  // Controls and moves.
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('Player 1 — A/D move · W jump · S block · F snap punch · G haymaker', 480, 282);
  ctx.fillText('Player 2 — arrows move / jump / block · K snap punch · L haymaker', 480, 306);
  ctx.fillText('Double-tap a direction to dash · jump + punch for an air strike', 480, 330);
  ctx.fillText('Snap Punch is quick and short; Haymaker is slow, long, and launches.', 480, 354);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = '#f2c14e';
  ctx.fillText('Press 1 or 2 to begin', 480, 410);
}

function drawOver(ctx, match) {
  ctx.fillStyle = 'rgba(20,12,20,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const [a, b] = match.fighters;
  if (match.winReason === 'draw') {
    bigText(ctx, 'DRAW', 210, 72, '#f4f1e6');
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#f4f1e6';
    ctx.textAlign = 'center';
    ctx.fillText('No winner this time', 480, 260);
  } else {
    bigText(ctx, match.winReason === 'ko' ? 'K.O.!' : 'TIME UP', 210, 72, '#ff5a4e');
    const winner = match.fighters[match.winner];
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillStyle = winner.entry.trim;
    ctx.textAlign = 'center';
    ctx.fillText(`${winner.entry.name} WINS THE ROUND`, 480, 268);
  }
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#f4f1e6';
  ctx.fillText('Press Enter or R for a rematch', 480, 320);
  ctx.fillText(`BRAM ${a.wins} — ${b.wins} VESK`, 480, 348);
}

/** Draw the whole scene: yard, fighters, sparks, HUD and any overlay. */
export function drawScene(ctx, match, now, dt) {
  for (const f of match.fighters) {
    if (f.ghost > f.health) f.ghost = Math.max(f.health, f.ghost - dt * 30);
    else f.ghost = f.health;
  }
  drawSky(ctx);
  drawFence(ctx, now);
  drawFloor(ctx);
  for (const f of match.fighters) drawFighter(ctx, f, now);
  drawSparks(ctx, match.sparks);
  drawHUD(ctx, match);
  if (match.phase === 'title') drawTitle(ctx);
  else if (match.phase === 'intro') bigText(ctx, match.intro > 0.6 ? 'READY…' : 'FIGHT!', 250, 72, '#f2c14e');
  else if (match.phase === 'over') drawOver(ctx, match);
}
