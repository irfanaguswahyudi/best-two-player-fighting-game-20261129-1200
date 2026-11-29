// Pure drawing: arena, fighters, effects, HUD, overlays. Reads state
// only — it never steps the world or consumes RNG.
import { FIELD, PALETTE as BASE_PALETTE, ARENAS, FONT, HUD, MAX_HP, MAX_METER, SPECIAL_COST, BODY_W } from './config.js';

/** Active palette: draw() points this at the current arena's light. */
let PALETTE = BASE_PALETTE;
import { PHASE_INTRO, PHASE_FIGHT, PHASE_ROUND_END, PHASE_MATCH_END } from './world.js';
import { drawFighter } from './fighters.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export const REMATCH_BTN = { x: 990, y: 540, w: 220, h: 46 };
export const START_BTN = { x: 490, y: 300, w: 300, h: 54 };

/** The solo-mode line shown on the title screen. */
let cpuHint = 'SOLO: press C to cycle the CPU opponent — player two, player one, both';
export function setCpuHint(label) { cpuHint = label; }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', bold = true) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? '700' : '400'} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function drawArena(ctx, state) {
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(0.45, PALETTE.skyMid);
  sky.addColorStop(0.75, PALETTE.skyLow);
  sky.addColorStop(1, PALETTE.near);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  // Sun + glow.
  ctx.fillStyle = PALETTE.sunGlow;
  ctx.globalAlpha = 0.25;
  disc(ctx, 980, 190, 120, PALETTE.sunGlow);
  ctx.globalAlpha = 1;
  disc(ctx, 980, 190, 58, PALETTE.sun);
  // Violet tidal basin (far).
  ctx.fillStyle = PALETTE.water;
  ctx.fillRect(0, 470, FIELD.width, 130);
  ctx.strokeStyle = PALETTE.waterLine;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= FIELD.width; x += 16) {
    ctx.moveTo(x, 486 + Math.sin((x + state.time * 20) * 0.02) * 3);
    ctx.lineTo(x + 8, 486 + Math.sin((x + state.time * 20) * 0.02) * 3);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Far machinery silhouettes.
  ctx.fillStyle = PALETTE.far;
  ctx.fillRect(60, 300, 90, 180);
  ctx.fillRect(1120, 330, 70, 150);
  ctx.fillRect(0, 380, 220, 100);
  ctx.fillRect(1080, 390, 200, 90);
  // The tuning-fork bank: three giant resonance forks on the skyline,
  // the Chimeyard's signature — the same fork shape that tips Orro's
  // staff, scaled up to architecture. Kept in the far tone so the
  // landmark reads as place, never as a fighter.
  ctx.strokeStyle = PALETTE.far;
  ctx.lineCap = 'round';
  for (const [fx, base, h, w] of [[350, 470, 190, 26], [640, 470, 250, 34], [905, 470, 165, 22]]) {
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(fx, base); ctx.lineTo(fx, base - h * 0.45);
    ctx.stroke();
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(fx - w / 2, base - h); ctx.lineTo(fx - w / 2, base - h * 0.45);
    ctx.moveTo(fx + w / 2, base - h); ctx.lineTo(fx + w / 2, base - h * 0.45);
    ctx.moveTo(fx - w / 2, base - h * 0.45); ctx.quadraticCurveTo(fx, base - h * 0.3, fx + w / 2, base - h * 0.45);
    ctx.stroke();
  }
  // Hanging chime frames (middle depth).
  ctx.strokeStyle = PALETTE.mid;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(210, 120); ctx.lineTo(210, 420);
  ctx.moveTo(1070, 120); ctx.lineTo(1070, 420);
  ctx.stroke();
  ctx.fillStyle = PALETTE.mid;
  for (let i = 0; i < 4; i++) {
    disc(ctx, 210, 170 + i * 62, 14, PALETTE.mid);
    disc(ctx, 1070, 170 + i * 62, 14, PALETTE.mid);
  }
  ctx.fillStyle = PALETTE.sun;
  ctx.globalAlpha = 0.8;
  disc(ctx, 210, 170, 5, PALETTE.sun);
  disc(ctx, 1070, 294, 5, PALETTE.sun);
  ctx.globalAlpha = 1;
  // Rooftop (near).
  const g = ctx.createLinearGradient(0, FIELD.groundY - 90, 0, FIELD.height);
  g.addColorStop(0, PALETTE.groundTop);
  g.addColorStop(1, PALETTE.ground);
  ctx.fillStyle = g;
  ctx.fillRect(0, FIELD.groundY - 90, FIELD.width, FIELD.height - FIELD.groundY + 90);
  // Resonance engraving: concentric circles at centre.
  ctx.strokeStyle = 'rgba(255,200,97,0.25)';
  ctx.lineWidth = 2;
  for (let r = 60; r <= 180; r += 60) {
    ctx.beginPath();
    ctx.ellipse(640, FIELD.groundY + 40, r * 1.6, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Floor edge highlight + rivets.
  ctx.fillStyle = PALETTE.groundLine;
  ctx.fillRect(0, FIELD.groundY - 90, FIELD.width, 3);
  ctx.fillStyle = 'rgba(255,200,97,0.5)';
  for (let x = 40; x < FIELD.width; x += 120) disc(ctx, x, FIELD.groundY - 60, 3, 'rgba(255,200,97,0.5)');
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawRangeRuler(ctx, f) {
  if (f.state !== 'attack' || !f.attack) return;
  const mv = f.def.moves[f.attack];
  const x0 = f.x + f.facing * BODY_W / 2;
  const x1 = f.x + f.facing * (BODY_W / 2 + mv.range);
  ctx.strokeStyle = f.def.accent;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x0, FIELD.groundY + 18);
  ctx.lineTo(x1, FIELD.groundY + 18);
  ctx.moveTo(x1, FIELD.groundY + 10);
  ctx.lineTo(x1, FIELD.groundY + 26);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // The label rides above the line, between the fighters' feet: below
  // the line it would hide behind the move card.
  text(ctx, `${mv.range} PX`, (x0 + x1) / 2, FIELD.groundY - 8, 13, f.def.accent, 'center');
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const a = 1 - p.life / p.max;
    ctx.globalAlpha = a;
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + p.life / p.max), 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'dust') {
      disc(ctx, p.x, p.y, p.size * a, p.color);
    } else {
      // Spark: 4-point star.
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.size);
      ctx.lineTo(p.x + p.size * 0.35, p.y - p.size * 0.35);
      ctx.lineTo(p.x + p.size, p.y);
      ctx.lineTo(p.x + p.size * 0.35, p.y + p.size * 0.35);
      ctx.lineTo(p.x, p.y + p.size);
      ctx.lineTo(p.x - p.size * 0.35, p.y + p.size * 0.35);
      ctx.lineTo(p.x - p.size, p.y);
      ctx.lineTo(p.x - p.size * 0.35, p.y - p.size * 0.35);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawNumbers(ctx, state) {
  for (const n of state.numbers) {
    const a = 1 - n.life / n.max;
    ctx.globalAlpha = Math.min(1, a * 1.5);
    const size = n.big ? 40 : 30;
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#14101f';
    ctx.strokeText(n.text, n.x, n.y);
    ctx.fillStyle = n.color;
    ctx.fillText(n.text, n.x, n.y);
  }
  ctx.globalAlpha = 1;
}

function drawHealthBar(ctx, x, y, w, h, hp, mirror, name, color) {
  ctx.fillStyle = PALETTE.panel;
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  rr(ctx, x - 3, y - 3, w + 6, h + 6, 6);
  ctx.stroke();
  ctx.fillStyle = PALETTE.hpBack;
  ctx.fillRect(x, y, w, h);
  const frac = Math.max(0, hp) / MAX_HP;
  const fillW = Math.round(w * frac);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, hp <= 25 ? PALETTE.hpLow : PALETTE.hpFull);
  ctx.fillStyle = grad;
  if (mirror) ctx.fillRect(x + w - fillW, y, fillW, h);
  else ctx.fillRect(x, y, fillW, h);
  // Ticks every 10 HP.
  ctx.fillStyle = 'rgba(20,16,31,0.55)';
  for (let i = 1; i < 10; i++) ctx.fillRect(x + (w * i) / 10 - 1, y, 2, h);
  text(ctx, `${Math.max(0, Math.ceil(hp))}`, mirror ? x + w - 10 : x + 10, y + h - 7, 17, '#14101f', mirror ? 'right' : 'left');
  void name;
}

function drawHud(ctx, state) {
  const [a, b] = state.fighters;
  // Names.
  text(ctx, `${a.def.name}  ·  ${a.def.title}`, HUD.p1BarX, HUD.nameY + 20, 24, PALETTE.p1, 'left');
  text(ctx, `${b.def.title}  ·  ${b.def.name}`, HUD.p2BarX + HUD.barW, HUD.nameY + 20, 24, PALETTE.p2, 'right');
  drawHealthBar(ctx, HUD.p1BarX, HUD.barY, HUD.barW, HUD.barH, a.hp, false, a.def.name, PALETTE.p1);
  drawHealthBar(ctx, HUD.p2BarX, HUD.barY, HUD.barW, HUD.barH, b.hp, true, b.def.name, PALETTE.p2);
  // Timer.
  ctx.fillStyle = PALETTE.panel;
  ctx.beginPath();
  ctx.arc(HUD.timerCx, HUD.timerCy, HUD.timerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = state.timer <= 10 ? PALETTE.hpLow : PALETTE.gold;
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, `${Math.max(0, Math.ceil(state.timer))}`, HUD.timerCx, HUD.timerCy + 15, 40, state.timer <= 10 ? PALETTE.hpLow : PALETTE.text, 'center');
  text(ctx, `ROUND ${state.round}`, HUD.timerCx, HUD.timerCy + HUD.timerR + 18, 16, PALETTE.muted, 'center');
  // Round pips.
  for (let i = 0; i < 2; i++) {
    disc(ctx, HUD.p1BarX + 8 + i * 26, HUD.pipY + 8, 8, i < a.wins ? PALETTE.gold : PALETTE.panelEdge);
    disc(ctx, HUD.p2BarX + HUD.barW - 8 - i * 26, HUD.pipY + 8, 8, i < b.wins ? PALETTE.gold : PALETTE.panelEdge);
  }
  // Meters. On the match-end screen the ready labels go quiet: the
  // result banner owns that frame, not the meters.
  const matchOver = state.phase === PHASE_MATCH_END;
  for (const [f, x, align] of [[a, HUD.p1BarX, 'left'], [b, HUD.p2BarX, 'right']]) {
    const y = HUD.meterY;
    text(ctx, !matchOver && f.meter >= SPECIAL_COST ? 'SPECIAL READY' : 'METER', x, y - 6, 13, !matchOver && f.meter >= SPECIAL_COST ? PALETTE.gold : PALETTE.muted, align);
    ctx.fillStyle = PALETTE.hpBack;
    ctx.fillRect(x, y, HUD.meterW, HUD.meterH);
    ctx.fillStyle = f.def.accent;
    ctx.fillRect(x, y, Math.round(HUD.meterW * (f.meter / MAX_METER)), HUD.meterH);
    // Spend ghost: after a special, the pre-spend level lingers as a
    // pale segment that drains away, with the debit written on it —
    // the cost of the special stays readable in the HUD.
    if (f.meterGhostT > 0 && f.meterGhost > f.meter) {
      const gx = x + HUD.meterW * (f.meter / MAX_METER);
      const gw = HUD.meterW * ((f.meterGhost - f.meter) / MAX_METER);
      ctx.globalAlpha = Math.min(0.55, f.meterGhostT / 40);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx, y, gw, HUD.meterH);
      ctx.globalAlpha = 1;
      text(ctx, `-${SPECIAL_COST}`, gx + gw / 2, y - 6, 13, '#ff8fa3', 'center');
    }
    ctx.strokeStyle = !matchOver && f.meter >= SPECIAL_COST ? PALETTE.gold : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, HUD.meterW + 2, HUD.meterH + 2);
  }
  // Punish callout: a hit that caught the defender in his own
  // recovery gets called out above the move card while it is fresh.
  const lastEv = state.lastEvent;
  if (state.present !== 'clean' && lastEv && lastEv.type === 'hit' && lastEv.punish && state.combatFrame - lastEv.at < 50) {
    text(ctx, 'PUNISH!', 640, 602, 26, PALETTE.gold, 'center');
  }
  // Confirm callout: a landed jab converted into the fast cross is a
  // two-hit link — one large label, sized to survive thumbnail scale,
  // shown in every presentation mode.
  if (lastEv && lastEv.type === 'hit' && lastEv.confirmed && state.combatFrame - lastEv.at < 50) {
    text(ctx, '2 HIT · CONFIRM', 640, 250, 54, PALETTE.gold, 'center');
  }
  // Active move card (cover frame and live play only, as with the ruler).
  const attacker = state.present === 'clean' ? null : (a.state === 'attack' ? a : b.state === 'attack' ? b : null);
  if (attacker) {
    const mv = attacker.def.moves[attacker.attack];
    ctx.fillStyle = 'rgba(20,16,31,0.85)';
    rr(ctx, 468, 618, 344, 40, 8);
    ctx.fill();
    ctx.strokeStyle = attacker.def.accent;
    ctx.lineWidth = 2;
    rr(ctx, 468, 618, 344, 40, 8);
    ctx.stroke();
    text(ctx, `${attacker.def.name} · ${mv.name} — ${mv.range} PX`, 640, 644, 18, PALETTE.text, 'center');
  }
  // Control hints belong to the round intro; once the fight is live
  // they only clutter the bottom of the frame.
  if (state.phase === PHASE_INTRO) {
    text(ctx, 'P1  A/D move · W jump · S block · F jab · G cross · H kick · J special', 56, HUD.hintY + 16, 15, PALETTE.muted, 'left', false);
    text(ctx, 'P2  ←/→ move · ↑ jump · ↓ block · , jab · . cross · / kick · Shift special', 1224, HUD.hintY + 16, 15, PALETTE.muted, 'right', false);
  }
}

function drawBanner(ctx, state, screen) {
  if (screen === SCREEN_TITLE) return;
  const big = state.phase === PHASE_INTRO || state.phase === PHASE_ROUND_END || state.phase === PHASE_MATCH_END;
  if (state.phase === PHASE_FIGHT && state.phaseT < 40 && state.banner === 'FIGHT!') {
    text(ctx, 'FIGHT!', 640, 300, 72, PALETTE.gold, 'center');
    return;
  }
  if (!big) return;
  ctx.fillStyle = 'rgba(20,16,31,0.55)';
  ctx.fillRect(0, 200, FIELD.width, 110);
  text(ctx, state.banner, 640, 268, 64, state.banner === 'K.O.!' ? '#ff4757' : PALETTE.gold, 'center');
  if (state.bannerSub) text(ctx, state.bannerSub, 640, 298, 20, PALETTE.text, 'center', false);
  if (state.phase === PHASE_MATCH_END) {
    const [a, b] = state.fighters;
    text(ctx, `${a.wins} — ${b.wins}`, 640, 350, 30, PALETTE.text, 'center');
    // Name the finishing move under the score: a throw through a held
    // guard is the finish this game's triangle is built around.
    const koEv = state.lastEvent;
    if (koEv && koEv.type === 'ko' && koEv.move) {
      text(ctx, `${koEv.move.toUpperCase()} FINISH`, 640, 388, 24, PALETTE.gold, 'center');
    }
    ctx.fillStyle = PALETTE.gold;
    rr(ctx, REMATCH_BTN.x, REMATCH_BTN.y, REMATCH_BTN.w, REMATCH_BTN.h, 8);
    ctx.fill();
    text(ctx, 'REMATCH  (R)', REMATCH_BTN.x + REMATCH_BTN.w / 2, REMATCH_BTN.y + 31, 20, '#14101f', 'center');
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / FIELD.width, 0, 0, canvas.height / FIELD.height, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(state, screen, best) {
    PALETTE = (ARENAS[state.arena ?? 0] || ARENAS[0]).palette;
    ctx.save();
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    // Screen shake moves the world, never the HUD.
    ctx.translate(state.shakeX || 0, state.shakeY || 0);
    // Dynamic camera: as the fighters close in, the view pushes in
    // around their midpoint (anchored near the floor line, so the
    // ground never slides) — up to 1.3x at clinch range, easing back
    // to the full stage when they separate. HUD stays in screen space.
    {
      const [fa, fb] = state.fighters;
      const spread = Math.abs(fa.x - fb.x);
      const zoom = 1 + 0.38 * Math.max(0, Math.min(1, (580 - spread) / 430));
      if (zoom > 1.001) {
        const anchorX = (fa.x + fb.x) / 2;
        const anchorY = FIELD.groundY - 30;
        ctx.translate(anchorX, anchorY);
        ctx.scale(zoom, zoom);
        ctx.translate(-anchorX, -anchorY);
      }
    }
    drawArena(ctx, state);
    // The range ruler is instrumentation: it belongs to the large
    // cover frame and to live play. In the small staged captures
    // ('clean' presentation) it would only shrink to illegibility.
    if (state.present !== 'clean') {
      drawRangeRuler(ctx, state.fighters[0]);
      drawRangeRuler(ctx, state.fighters[1]);
    }
    // Far fighter first so overlap reads correctly.
    const [a, b] = state.fighters;
    const order = a.x < b.x ? [a, b] : [b, a];
    for (const f of order) drawFighter(ctx, f);
    drawParticles(ctx, state);
    drawNumbers(ctx, state);
    ctx.restore();
    drawHud(ctx, state);
    drawBanner(ctx, state, screen);
    if (screen === SCREEN_TITLE) {
      // Title sits high so the staged fight behind it stays visible; the
      // Start button sits in the empty sky above the fighters' heads.
      ctx.fillStyle = 'rgba(16,12,28,0.30)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text(ctx, 'RIVET REVERB', 640, 170, 84, PALETTE.gold, 'center');
      text(ctx, 'VEYA RILL  ·  the spark boxer      —  versus  —      ORRO KEST  ·  the resonance staff', 640, 212, 20, PALETTE.text, 'center', false);
      text(ctx, 'A two-player fighting game on the Hanging Chimeyard', 640, 244, 18, PALETTE.muted, 'center', false);
      ctx.fillStyle = PALETTE.gold;
      rr(ctx, START_BTN.x, START_BTN.y, START_BTN.w, START_BTN.h, 10);
      ctx.fill();
      text(ctx, 'CLICK OR PRESS ENTER TO FIGHT', 640, START_BTN.y + 35, 20, '#14101f', 'center');
      text(ctx, 'P1: A/D move · W jump · S block · F/G/H attacks · J special', 640, 570, 17, PALETTE.text, 'center', false);
      text(ctx, 'P2: Arrows + , . / attacks · Right Shift special', 640, 596, 17, PALETTE.text, 'center', false);
      text(ctx, cpuHint, 640, 626, 15, PALETTE.muted, 'center', false);
      text(ctx, `Venue: ${(ARENAS[state.arena ?? 0] || ARENAS[0]).name} — press V to change the light`, 640, 652, 15, PALETTE.muted, 'center', false);
      if (best > 0) text(ctx, `Best match score: ${best}`, 640, 640, 15, PALETTE.muted, 'center', false);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(16,12,28,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text(ctx, 'PAUSED', 640, 330, 64, PALETTE.text, 'center');
      text(ctx, 'Press P or Esc to resume', 640, 368, 20, PALETTE.muted, 'center', false);
    }
  }
  return { draw, resize };
}
