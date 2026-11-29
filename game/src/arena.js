// Everything Duel Yard draws: the yard at dusk, the two fighters posed by their
// state, the hit sparks, the health bars and clock, and the start and winner
// overlays. Drawing only reads the match (combat.js decides it); the one thing it
// writes back is each fighter's ghost health, the pale segment that trails behind
// fresh damage on a health bar.

import { ARENA } from './combat.js';
import { FIGHTER_HEIGHT } from './fighter.js';

const SKY_TOP = '#2c2135';
const SKY_LOW = '#8a5636';
const GROUND = '#5d422a';
const GROUND_DARK = '#4a3421';

// The whole frame: yard, fighters, sparks, then the furniture on top.
export function drawScene(ctx, match, ui) {
  drawYard(ctx);
  for (const fighter of match.fighters) drawFighter(ctx, fighter);
  drawSparks(ctx, match.sparks);
  drawHud(ctx, match);
  if (ui.mode === null) drawStartOverlay(ctx);
  else if (match.phase === 'intro') drawCountdown(ctx, match);
  else if (match.phase === 'over') drawWinnerBanner(ctx, match);
}

// The yard: a dusk sky, a back fence with a string of bulbs, and a plank floor.
function drawYard(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.groundY);
  sky.addColorStop(0, SKY_TOP);
  sky.addColorStop(1, SKY_LOW);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, ARENA.width, ARENA.groundY);

  // Back fence slats.
  ctx.fillStyle = 'rgba(30, 20, 14, 0.55)';
  for (let x = 8; x < ARENA.width; x += 46) ctx.fillRect(x, 268, 34, ARENA.groundY - 268);
  ctx.fillStyle = 'rgba(20, 13, 9, 0.6)';
  ctx.fillRect(0, 300, ARENA.width, 7);
  ctx.fillRect(0, 402, ARENA.width, 7);

  // A string of yard bulbs sagging between two posts.
  ctx.strokeStyle = 'rgba(15, 10, 6, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(30, 120);
  ctx.quadraticCurveTo(ARENA.width / 2, 190, ARENA.width - 30, 110);
  ctx.stroke();
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const x = (1 - t) * 30 + t * (ARENA.width - 30);
    const y = (1 - t) * (1 - t) * 120 + 2 * (1 - t) * t * 190 + t * t * 110;
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(x, y + 7, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Plank floor and the ground line the fighters stand on.
  ctx.fillStyle = GROUND;
  ctx.fillRect(0, ARENA.groundY, ARENA.width, ARENA.height - ARENA.groundY);
  ctx.fillStyle = GROUND_DARK;
  for (let x = 0; x < ARENA.width; x += 78) ctx.fillRect(x, ARENA.groundY + 16, 3, ARENA.height - ARENA.groundY - 16);
  ctx.fillStyle = '#77572f';
  ctx.fillRect(0, ARENA.groundY, ARENA.width, 4);

  // The fences that bound the duel.
  ctx.fillStyle = '#33241a';
  ctx.fillRect(ARENA.fenceLeft - 34, ARENA.groundY - 92, 10, 92);
  ctx.fillRect(ARENA.fenceRight + 24, ARENA.groundY - 92, 10, 92);
}

// One fighter, posed by its state: walking legs scissor, a strike throws the fist
// out to the move's full range, a guard raises a shield, a hit rocks it back, and
// a loser lies on the planks. A fresh hit paints it white for a beat (flashTime).
// An air strike tucks the front knee up, so a jump-in reads as a strike, not a hop.
function drawFighter(ctx, fighter) {
  const p = fighter.palette;
  const flash = fighter.flashTime > 0;
  const body = flash ? '#ffffff' : p.body;
  const trim = flash ? '#ffffff' : p.trim;
  const skin = flash ? '#ffffff' : p.skin;
  const dir = fighter.facing;
  const x = fighter.x;
  const feet = fighter.y;
  const tall = p.build === 'tall';

  ctx.save();
  ctx.translate(x, feet);

  if (fighter.state === 'ko') {
    // Fallen: the body lies along the ground, head at the back.
    ctx.fillStyle = body;
    ctx.fillRect(-46, -16, 74, 15);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-56, -10, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.fillRect(-46, -16, 74, 5);
    ctx.restore();
    return;
  }

  const shake = fighter.state === 'blockstun' ? Math.sin(fighter.stateTime * 90) * 1.6 : 0;
  const lean = fighter.state === 'hitstun' ? -dir * 0.16
    : fighter.state === 'dash' ? dir * 0.14
    : fighter.state === 'walk' ? dir * 0.05 : 0;
  if (fighter.state === 'dash') {
    // Speed lines trail a dash so the burst reads at a glance.
    ctx.strokeStyle = 'rgba(244, 234, 210, 0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      const ly = -78 + i * 22;
      ctx.beginPath();
      ctx.moveTo(-dir * 24, ly);
      ctx.lineTo(-dir * (44 + i * 7), ly);
      ctx.stroke();
    }
  }
  ctx.translate(shake, 0);
  ctx.rotate(lean);

  const hipY = -52;
  const shoulderY = tall ? -92 : -88;
  const legSwing = fighter.state === 'walk' ? Math.sin(fighter.stateTime * 11) * 13 : 0;
  const airborne = !fighter.grounded;
  const airStrike = fighter.state === 'attack' && airborne;

  // Legs: trousers in the trim shade, boots dark.
  ctx.strokeStyle = '#2e2320';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  const frontFoot = airStrike ? 16 : airborne ? 10 : legSwing;
  const backFoot = airStrike ? -12 : airborne ? -6 : -legSwing;
  ctx.beginPath();
  ctx.moveTo(0, hipY);
  ctx.lineTo(dir * frontFoot + 3, airStrike ? -34 : airborne ? -22 : -2);
  ctx.moveTo(0, hipY);
  ctx.lineTo(dir * backFoot - 3, airborne ? -16 : -2);
  ctx.stroke();

  // Torso: the body colour, wider on the stocky build.
  const torsoW = tall ? 30 : 38;
  ctx.fillStyle = body;
  ctx.fillRect(-torsoW / 2, shoulderY, torsoW, hipY - shoulderY + 6);
  ctx.fillStyle = trim;
  ctx.fillRect(-torsoW / 2, shoulderY, torsoW, 6); // collar band

  // Head, with the trim as a cap band for the brawler and a hair sweep for the dancer.
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(dir * 2, shoulderY - 11, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.arc(dir * 2, shoulderY - 13, 10, Math.PI, Math.PI * 2);
  ctx.fill();

  // Arms. The striking arm is drawn by the attack's phase; the rear arm guards.
  drawRearArm(ctx, fighter, shoulderY, skin);
  drawStrikeArm(ctx, fighter, shoulderY, body, skin);
  ctx.restore();

  // The guard shield reads as its own shape in front of the body.
  if (fighter.state === 'block' || fighter.state === 'blockstun') {
    ctx.save();
    ctx.translate(x + dir * 30, feet - 58);
    ctx.fillStyle = 'rgba(240, 244, 255, 0.28)';
    ctx.strokeStyle = 'rgba(240, 244, 255, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawRearArm(ctx, fighter, shoulderY, skin) {
  const dir = fighter.facing;
  ctx.strokeStyle = skin;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-dir * 6, shoulderY + 6);
  if (fighter.state === 'block' || fighter.state === 'blockstun') {
    ctx.lineTo(dir * 14, shoulderY + 16);
  } else if (fighter.state === 'hitstun') {
    ctx.lineTo(-dir * 18, shoulderY - 2);
  } else {
    ctx.lineTo(-dir * 12, shoulderY + 26);
  }
  ctx.stroke();
}

// The striking arm: wound back during startup, out at the move's full range while
// the strike is active (so a screenshot shows the reach), folding away in recovery.
// An air strike reaches a touch higher, from the tucked knee.
function drawStrikeArm(ctx, fighter, shoulderY, body, skin) {
  const dir = fighter.facing;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  let reach = 14;
  let glove = skin;
  // An air strike reaches down, from the tucked knee, so the drawn fist sits where
  // the strike actually lands instead of floating at chest height.
  const armY = fighter.state === 'attack' && !fighter.grounded ? shoulderY + 34 : shoulderY + 12;
  if (fighter.state === 'attack' && fighter.attack) {
    const move = fighter.attack;
    const t = fighter.stateTime;
    glove = body;
    if (t < move.startup) reach = 6; // wound back
    else if (t < move.startup + move.active) reach = 21 + move.range; // fully out
    else reach = 24; // folding away
  } else if (fighter.state === 'block' || fighter.state === 'blockstun') {
    reach = 18;
  } else if (fighter.state === 'hitstun') {
    reach = 4;
  }
  ctx.strokeStyle = skin;
  ctx.beginPath();
  ctx.moveTo(dir * 6, shoulderY + 6);
  ctx.lineTo(dir * reach, armY);
  ctx.stroke();
  ctx.fillStyle = glove;
  ctx.beginPath();
  ctx.arc(dir * (reach + 4), armY, 7, 0, Math.PI * 2);
  ctx.fill();
}

// Hit sparks: a star burst where a strike landed — warm for a clean hit, pale for
// one the guard turned.
function drawSparks(ctx, sparks) {
  for (const spark of sparks) {
    const k = spark.age / spark.life;
    const radius = 6 + k * 22;
    ctx.save();
    ctx.translate(spark.x, spark.y);
    ctx.strokeStyle = spark.blocked ? 'rgba(220, 230, 255, 0.9)' : 'rgba(255, 196, 64, 0.95)';
    ctx.globalAlpha = 1 - k;
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(angle) * radius * 0.35, Math.sin(angle) * radius * 0.35);
      ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// Health bars with names and win pips, and the round clock between them.
function drawHud(ctx, match) {
  const [a, b] = match.fighters;
  drawHealthBar(ctx, a, 36, 26, 380, false);
  drawHealthBar(ctx, b, ARENA.width - 36 - 380, 26, 380, true);

  const seconds = Math.ceil(match.timer);
  ctx.textAlign = 'center';
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillStyle = match.timer <= 10.5 && match.phase === 'fight' ? '#e0483c' : '#f4ead2';
  ctx.fillText(String(seconds), ARENA.width / 2, 62);
  ctx.font = '12px Georgia, serif';
  ctx.fillStyle = '#cbb489';
  ctx.fillText('DUEL YARD', ARENA.width / 2, 82);
}

function drawHealthBar(ctx, fighter, x, y, w, flip) {
  // The ghost segment eases toward the real health, so fresh damage shows pale
  // for a moment before the bar settles.
  if (fighter.ghostHealth === undefined) fighter.ghostHealth = fighter.health;
  if (fighter.ghostHealth > fighter.health) fighter.ghostHealth = Math.max(fighter.health, fighter.ghostHealth - 0.6);
  else fighter.ghostHealth = fighter.health;

  ctx.fillStyle = 'rgba(12, 8, 5, 0.72)';
  ctx.fillRect(x - 4, y - 4, w + 8, 30);
  ctx.fillStyle = '#3a1512';
  ctx.fillRect(x, y, w, 16);
  const frac = fighter.health / fighter.maxHealth;
  const ghostFrac = fighter.ghostHealth / fighter.maxHealth;
  const fillW = w * frac;
  const ghostW = w * ghostFrac;
  ctx.fillStyle = '#e8e3d5';
  ctx.fillRect(flip ? x + w - ghostW : x, y, ghostW, 16);
  ctx.fillStyle = frac > 0.5 ? '#79b83f' : frac > 0.25 ? '#e0a32e' : '#d23c2a';
  ctx.fillRect(flip ? x + w - fillW : x, y, fillW, 16);

  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillStyle = '#f4ead2';
  ctx.textAlign = flip ? 'right' : 'left';
  ctx.fillText(`${fighter.name} — ${fighter.epithet}`, flip ? x + w : x, y + 38);

  // Win pips under the name.
  ctx.fillStyle = fighter.palette.trim;
  for (let i = 0; i < fighter.wins; i++) {
    const px = flip ? x + w - 8 - i * 16 : x + 8 + i * 16;
    ctx.beginPath();
    ctx.arc(px, y + 48, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'left';
}

// The start overlay: title, the two ways in, and both players' keys — the whole
// game explained on one screen before a blow is thrown.
function drawStartOverlay(ctx) {
  ctx.fillStyle = 'rgba(14, 9, 6, 0.78)';
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('DUEL YARD', ARENA.width / 2, 150);
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('BRAM the Yard Brawler  vs  VESK the Fence Dancer', ARENA.width / 2, 186);

  ctx.font = 'bold 22px Georgia, serif';
  ctx.fillStyle = '#9fd08a';
  ctx.fillText('Press 1 — Practice against the yard hand', ARENA.width / 2, 248);
  ctx.fillStyle = '#f0987a';
  ctx.fillText('Press 2 — Two players, one keyboard', ARENA.width / 2, 284);

  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#e8ddc9';
  ctx.fillText('Player 1:  A / D move · W jump · S block · F snap punch · G haymaker', ARENA.width / 2, 340);
  ctx.fillText('Player 2:  ← / → move · ↑ jump · ↓ block · K snap punch · L haymaker', ARENA.width / 2, 368);
  ctx.fillStyle = '#cbb489';
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillText('Snap Punch — short reach, quick and safe.   Haymaker — long reach, heavy, slow to recover.   Double-tap a direction to dash.', ARENA.width / 2, 412);
  ctx.fillText('Jump, then strike in the air — a jump-in closes distance and threatens. Block turns a strike into a scratch; hold it through the stun and the guard stays up.', ARENA.width / 2, 438);
  ctx.fillText('First to empty the other bar — or ahead when the clock dies — takes the round.', ARENA.width / 2, 462);
  ctx.textAlign = 'left';
}

// The countdown over the fighters at their marks.
function drawCountdown(ctx, match) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 58px Georgia, serif';
  const text = match.phaseTime < 1.1 ? 'READY…' : 'FIGHT!';
  ctx.fillText(text, ARENA.width / 2, 240);
  ctx.textAlign = 'left';
}

// The end of the round: how it ended, who won, and how to run it back.
function drawWinnerBanner(ctx, match) {
  ctx.fillStyle = 'rgba(14, 9, 6, 0.66)';
  ctx.fillRect(0, 168, ARENA.width, 190);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e0483c';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(match.winReason === 'KO' ? 'K.O.!' : 'TIME UP', ARENA.width / 2, 238);
  ctx.fillStyle = '#f4ead2';
  ctx.font = 'bold 34px Georgia, serif';
  if (match.winner) {
    ctx.fillText(`${match.winner.name} WINS THE ROUND`, ARENA.width / 2, 288);
  } else {
    ctx.fillText('A DEAD-EVEN DRAW', ARENA.width / 2, 288);
  }
  ctx.font = '17px Georgia, serif';
  ctx.fillStyle = '#cbb489';
  ctx.fillText('Press Enter — rematch      1 — practice      2 — versus', ARENA.width / 2, 330);
  ctx.textAlign = 'left';
}
