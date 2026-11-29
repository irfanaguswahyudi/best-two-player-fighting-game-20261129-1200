// Vector-drawn fighters. No images: every limb is a capsule, every
// costume piece a filled shape, posed from the fighter's combat state.
// Facing flips the pose around the root; text is never flipped.
import { FIELD } from './config.js';
function capsule(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Pose key points for one fighter, in local space (facing +x). */
function pose(f) {
  const d = f.def;
  const s = d.height / 220; // scale: veya ~0.95, orro ~1.05
  const t = f.stateT;
  const bob = f.state === 'idle' ? Math.sin(t * 0.12) * 2 : 0;
  const hipY = f.y - 96 * s + bob;
  const shoulderY = f.y - 158 * s + bob;
  const headY = f.y - 188 * s + bob;
  const p = {
    s, hip: { x: f.x, y: hipY }, shoulder: { x: f.x, y: shoulderY }, head: { x: f.x + f.facing * 4 * s, y: headY },
    frontFoot: { x: f.x + f.facing * 22 * s, y: f.y },
    backFoot: { x: f.x - f.facing * 20 * s, y: f.y },
    frontHand: { x: f.x + f.facing * 26 * s, y: shoulderY + 26 * s },
    backHand: { x: f.x - f.facing * 16 * s, y: shoulderY + 34 * s },
    lean: 0, crouch: 0,
  };
  if (f.state === 'walk') {
    const swing = Math.sin(t * 0.35) * 18 * s;
    p.frontFoot.x = f.x + f.facing * swing;
    p.backFoot.x = f.x - f.facing * swing;
    p.hip.y += 2;
  }
  if (f.state === 'jump') {
    p.frontFoot = { x: f.x + f.facing * 14 * s, y: f.y - 34 * s };
    p.backFoot = { x: f.x - f.facing * 12 * s, y: f.y - 22 * s };
    p.frontHand.y -= 10 * s;
  }
  if (f.state === 'block' || f.state === 'blockstun') {
    p.crouch = 14 * s;
    p.hip.y += p.crouch; p.shoulder.y += p.crouch; p.head.y += p.crouch;
    p.frontHand = { x: f.x + f.facing * 30 * s, y: p.shoulder.y + 6 * s };
    p.backHand = { x: f.x + f.facing * 26 * s, y: p.shoulder.y + 26 * s };
    p.lean = -6 * f.facing;
  }
  if (f.state === 'hitstun') {
    p.lean = -16 * f.facing;
    p.head.x -= f.facing * 10 * s;
    p.frontFoot.x -= f.facing * 8 * s;
    p.backHand.y -= 14 * s;
  }
  // A fighter hit during his own attack keeps the attack's shape for
  // the first frames of hitstun — the hit-stop freeze — so an extended
  // limb stays extended at the moment the punish lands.
  const frozenAttack = f.state === 'hitstun' && f.attack && f.stateT <= 4;
  if ((f.state === 'attack' || frozenAttack) && f.attack) {
    const mv = f.move ?? d.moves[f.attack];
    const total = mv.startup + mv.active + mv.recovery;
    const ph = Math.min(1, f.attackT / total);
    const active = f.attackT > mv.startup && f.attackT <= mv.startup + mv.active;
    const ext = active ? 1 : ph < mv.startup / total ? ph * 0.5 : 1 - (ph - (mv.startup + mv.active) / total) * 1.4;
    const e = Math.max(0.15, Math.min(1, ext));
    if (f.attack === 'throw') {
      p.frontHand = { x: f.x + f.facing * (26 + 42 * s * e), y: p.shoulder.y + 8 * s };
      p.backHand = { x: f.x + f.facing * (20 + 34 * s * e), y: p.shoulder.y + 30 * s };
      p.lean = 14 * f.facing * e;
      p.shoulder.x += f.facing * 8 * s * e;
    } else if (f.attack === 'cross' && f.attackT > mv.startup + mv.active) {
      // Exposed recovery: the cross overcommits — shoulders rolled
      // forward past the guard, head dropped, torso open. This is
      // the pose a punish is allowed to catch.
      const reach = 66 * s * e;
      p.frontHand = { x: f.x + f.facing * (26 + reach), y: p.shoulder.y + 10 * s };
      p.backHand = { x: f.x + f.facing * 6 * s, y: p.shoulder.y + 36 * s };
      p.lean = 17 * f.facing;
      p.shoulder.x += f.facing * 9 * s;
      p.shoulder.y += 7 * s;
      p.head.y += 6 * s;
      p.head.x += f.facing * 5 * s;
    } else if (f.attack === 'jab' || f.attack === 'cross') {
      const reach = (f.attack === 'jab' ? 52 : 66) * s * e;
      p.frontHand = { x: f.x + f.facing * (26 + reach), y: p.shoulder.y + (f.attack === 'cross' ? 4 : -2) * s };
      p.backHand = { x: f.x + f.facing * 10 * s, y: p.shoulder.y + 30 * s };
      p.lean = 10 * f.facing * e;
      p.shoulder.x += f.facing * 6 * s * e;
    } else if (f.attack === 'kick') {
      const reach = 78 * s * e;
      p.frontFoot = { x: f.x + f.facing * (22 + reach), y: f.y - (26 + 30 * e) * s };
      p.backFoot = { x: f.x - f.facing * 24 * s, y: f.y };
      p.lean = -8 * f.facing * e;
      p.hip.y -= 6 * s * e;
    } else if (f.attack === 'sweep') {
      // Deep crouch, one leg scythed out at ankle height: the whole
      // silhouette drops a head below the standing line, which is why
      // high attacks pass over it.
      const drop = 36 * s;
      p.hip.y += drop; p.shoulder.y += drop; p.head.y += drop;
      const reach = 76 * s * e;
      p.frontFoot = { x: f.x + f.facing * (22 + reach), y: f.y - 4 * s };
      p.backFoot = { x: f.x - f.facing * 26 * s, y: f.y - 12 * s };
      p.frontHand = { x: f.x + f.facing * 30 * s, y: p.shoulder.y + 32 * s };
      p.backHand = { x: f.x - f.facing * 14 * s, y: p.shoulder.y + 30 * s };
      p.lean = 8 * f.facing * e;
    } else if (f.attack === 'special') {
      p.frontHand = { x: f.x + f.facing * 58 * s * e, y: p.shoulder.y - 6 * s };
      p.backHand = { x: f.x + f.facing * 52 * s * e, y: p.shoulder.y + 22 * s };
      p.lean = 12 * f.facing * e;
      p.frontFoot = { x: f.x + f.facing * 30 * s, y: f.y };
    }
  }
  if (f.state === 'win') {
    if (f.attack === 'throw') {
      // A throw finish keeps the release pose on the win screen:
      // both hands still forward at grab height, leaning in over the
      // fallen opponent — the grasp that ended the match.
      p.frontHand = { x: f.x + f.facing * 46 * s, y: p.shoulder.y + 12 * s };
      p.backHand = { x: f.x + f.facing * 38 * s, y: p.shoulder.y + 36 * s };
      p.lean = 12 * f.facing;
      p.head.y += 2;
    } else {
      p.frontHand = { x: f.x + f.facing * 18 * s, y: p.shoulder.y - 62 * s };
      p.backHand = { x: f.x - f.facing * 20 * s, y: p.shoulder.y + 20 * s };
      p.head.y -= 4;
    }
  }
  return p;
}

export function drawFighter(ctx, f) {
  const d = f.def;
  const p = pose(f);
  const s = p.s;
  ctx.save();
  if (f.flash > 0) ctx.globalAlpha = 0.75;
  // Ground shadow: stays on the floor line and shrinks as the fighter
  // rises, so a launched fighter visibly leaves his shadow behind.
  const altitude = Math.max(0, FIELD.groundY - f.y);
  const shadowScale = Math.max(0.45, 1 - altitude / 260);
  ctx.globalAlpha = (f.flash > 0 ? 0.75 : 1) * (0.4 + 0.6 * shadowScale);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(f.x, FIELD.groundY + 6, 46 * s * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = f.flash > 0 ? 0.75 : 1;

  if (f.state === 'ko' && f.gripped) {
    // Caught in the throw that ended the match: still upright in the
    // winner's grip, slumped toward her, head down, arms limp, the
    // staff already fallen beside him. He collapses only when the
    // world releases the grip.
    ctx.translate(f.x, f.y);
    ctx.rotate(f.facing * 0.38);
    capsule(ctx, 0, -30 * s, 0, -118 * s, 34 * s, d.gi);
    capsule(ctx, -2 * s, -112 * s, 30 * s, -104 * s, 3 * s, d.trim);
    disc(ctx, 6 * s, -138 * s, 17 * s, d.skin);
    disc(ctx, 4 * s, -142 * s, 17 * s, d.hair);
    capsule(ctx, 0, -96 * s, 26 * s, -52 * s, 12 * s, d.giDark);
    capsule(ctx, 0, -96 * s, -20 * s, -50 * s, 12 * s, d.giDark);
    capsule(ctx, 0, -30 * s, 14 * s, 0, 15 * s, d.giDark);
    capsule(ctx, 0, -30 * s, -18 * s, -2 * s, 15 * s, d.giDark);
    ctx.rotate(f.facing * -0.38);
    if (d.id === 'orro') {
      capsule(ctx, -6 * s, -2 * s, 88 * s, 6 * s, 6 * s, '#6b4a2a');
      capsule(ctx, 88 * s, 6 * s, 100 * s, -6 * s, 4 * s, d.trim);
      capsule(ctx, 88 * s, 6 * s, 100 * s, 18 * s, 4 * s, d.trim);
    }
    ctx.restore();
    return;
  }

  if (f.state === 'ko') {
    // Lying flat, facing up: limbs spread, one arm flung out past the
    // head, a trim-coloured rim along the body so the fallen shape
    // stays readable against the dark floor.
    ctx.translate(f.x, f.y - 14 * s);
    ctx.rotate(f.facing * -0.06);
    capsule(ctx, -52 * s, 0, 52 * s, 0, 34 * s, d.gi);
    capsule(ctx, -50 * s, -15 * s, 48 * s, -15 * s, 3 * s, d.trim);
    disc(ctx, -58 * s, -6 * s, 15 * s, d.skin);
    disc(ctx, -58 * s, -8 * s, 15 * s, d.hair);
    capsule(ctx, -24 * s, -2 * s, -54 * s, -16 * s, 12 * s, d.giDark);
    capsule(ctx, 30 * s, 0, 66 * s, -18 * s, 13 * s, d.giDark);
    capsule(ctx, 30 * s, 0, 56 * s, 20 * s, 13 * s, d.giDark);
    if (d.id === 'orro') {
      // The resonance staff lies where it fell, beside the body.
      capsule(ctx, -6 * s, 16 * s, 88 * s, 24 * s, 6 * s, '#6b4a2a');
      capsule(ctx, 88 * s, 24 * s, 100 * s, 12 * s, 4 * s, d.trim);
      capsule(ctx, 88 * s, 24 * s, 102 * s, 30 * s, 4 * s, d.trim);
      disc(ctx, 84 * s, 23 * s, 5 * s, d.accent);
    }
    ctx.restore();
    return;
  }

  // Charged-meter glow: a soft halo behind the body (drawn before the
  // limbs, so it tints the air around the fighter instead of ringing
  // him like a target).
  if (f.meter >= 50) {
    ctx.fillStyle = d.glow;
    ctx.globalAlpha = (f.flash > 0 ? 0.75 : 1) * (0.1 + 0.03 * Math.sin(f.stateT * 0.2));
    ctx.beginPath();
    ctx.arc(f.x, f.y - 100 * s, 74 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = f.flash > 0 ? 0.75 : 1;
  }

  const hip = p.hip, sh = p.shoulder, hd = p.head;
  // Back leg + back arm first.
  capsule(ctx, hip.x, hip.y, p.backFoot.x, p.backFoot.y, 17 * s, d.giDark);
  capsule(ctx, sh.x, sh.y, p.backHand.x, p.backHand.y, 13 * s, d.giDark);
  // Torso: gi jacket with belt and trim.
  capsule(ctx, hip.x, hip.y, sh.x, sh.y, 48 * s, d.gi);
  ctx.strokeStyle = d.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hip.x - f.facing * 20 * s, hip.y - 6 * s);
  ctx.lineTo(hip.x + f.facing * 20 * s, hip.y - 6 * s);
  ctx.stroke();
  // Belt.
  capsule(ctx, hip.x - f.facing * 18 * s, hip.y + 2, hip.x + f.facing * 18 * s, hip.y + 2, 8 * s, d.trim);
  // Front leg.
  capsule(ctx, hip.x, hip.y, p.frontFoot.x, p.frontFoot.y, 18 * s, d.gi);
  // Head + hair.
  disc(ctx, hd.x, hd.y, 18 * s, d.skin);
  ctx.fillStyle = d.hair;
  ctx.beginPath();
  ctx.arc(hd.x, hd.y - 4 * s, 18 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  if (d.id === 'orro') {
    // Topknot + headband.
    disc(ctx, hd.x - f.facing * 4 * s, hd.y - 20 * s, 6 * s, d.hair);
    capsule(ctx, hd.x - 16 * s, hd.y - 8 * s, hd.x + 16 * s, hd.y - 8 * s, 4 * s, d.trim);
  } else {
    // Veya: swept fringe + ember hair tie.
    capsule(ctx, hd.x - 14 * s, hd.y - 12 * s, hd.x + f.facing * 14 * s, hd.y - 16 * s, 6 * s, d.hair);
    disc(ctx, hd.x - f.facing * 16 * s, hd.y - 2 * s, 4 * s, d.accent2);
  }
  // Eyes.
  disc(ctx, hd.x + f.facing * 7 * s, hd.y - 2 * s, 2.5 * s, '#14101f');

  // Front arm.
  capsule(ctx, sh.x, sh.y, p.frontHand.x, p.frontHand.y, 14 * s, d.gi);
  // Fighter-specific hands / weapons.
  if (d.id === 'veya') {
    // Oversized ring gauntlets, cyan.
    for (const hand of [p.frontHand, p.backHand]) {
      ctx.strokeStyle = d.accent;
      ctx.lineWidth = 6 * s;
      ctx.beginPath();
      ctx.arc(hand.x, hand.y, 13 * s, 0, Math.PI * 2);
      ctx.stroke();
      disc(ctx, hand.x, hand.y, 7 * s, d.accent2);
    }
    if (f.state === 'attack' && f.attack === 'special') {
      const pulse = 1 + 0.25 * Math.sin(f.attackT * 0.9);
      ctx.strokeStyle = d.accent;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 4;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(p.frontHand.x, p.frontHand.y - 10 * s, (26 + i * 22) * s * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  } else {
    // Orro: long forked resonance staff. At rest it rides in the back
    // hand, angled up beyond the front shoulder. Mid-attack it swings
    // through both hands and the tip travels most of the move's reach,
    // so a long staff strike visibly lands at staff distance.
    let staffTop, staffBot;
    if ((f.state === 'attack' || (f.state === 'hitstun' && f.attack && f.stateT <= 4)) && f.attack) {
      const mv = f.move ?? d.moves[f.attack];
      const total = mv.startup + mv.active + mv.recovery;
      const ph = Math.min(1, f.attackT / total);
      const activeNow = f.attackT > mv.startup && f.attackT <= mv.startup + mv.active;
      const ext = activeNow ? 1 : ph < mv.startup / total ? ph * 0.5 : 1 - (ph - (mv.startup + mv.active) / total) * 1.4;
      const e = Math.max(0.15, Math.min(1, ext));
      const reach = mv.range * (f.attack === 'kick' ? 0.85 : 0.72) * e;
      staffTop = { x: p.frontHand.x + f.facing * reach * s, y: p.frontHand.y + (f.attack === 'kick' ? 56 : 2) * s };
      staffBot = { x: p.backHand.x - f.facing * 26 * s, y: p.backHand.y + 18 * s };
    } else {
      staffTop = { x: p.backHand.x - f.facing * 30 * s, y: sh.y - 96 * s };
      staffBot = { x: p.backHand.x + f.facing * 34 * s, y: f.y - 4 };
    }
    capsule(ctx, staffTop.x, staffTop.y, staffBot.x, staffBot.y, 7 * s, '#6b4a2a');
    capsule(ctx, staffTop.x, staffTop.y, staffTop.x - f.facing * 12 * s, staffTop.y - 16 * s, 5 * s, d.trim);
    capsule(ctx, staffTop.x, staffTop.y, staffTop.x + f.facing * 12 * s, staffTop.y - 16 * s, 5 * s, d.trim);
    disc(ctx, staffTop.x, staffTop.y, 6 * s, d.accent);
    disc(ctx, p.frontHand.x, p.frontHand.y, 7 * s, d.skin);
    if (f.state === 'attack' && f.attack === 'special') {
      ctx.strokeStyle = d.accent;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(p.frontHand.x + f.facing * 40 * s, p.frontHand.y - 30 * s, 46 * s, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  // Guard shield: while blocking, a translucent cyan dome stands in
  // front of the fighter, so a blocked hit reads as a defence, not a
  // whiff — the dome is where the guard sparks land.
  if (f.state === 'block' || f.state === 'blockstun') {
    ctx.strokeStyle = '#7fe7ff';
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * 30 * s, f.y - 96 * s, 52 * s, f.facing > 0 ? -1.15 : Math.PI - 1.99, f.facing > 0 ? 1.15 : Math.PI + 1.99);
    ctx.stroke();
    ctx.fillStyle = '#7fe7ff';
    ctx.globalAlpha = 0.08;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * 30 * s, f.y - 96 * s, 52 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
