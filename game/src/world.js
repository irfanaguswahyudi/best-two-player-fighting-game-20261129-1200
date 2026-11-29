// Rivet Reverb simulation: fixed-step fighting, no rendering here.
// Two fighters, a 99 s timer, best-of-3 rounds, particles and damage
// numbers. All randomness comes from the seeded rng passed in, so a seed
// plus a fixed input script always replays the same fight.
import { FIELD, STEP, ROUND_TIME, ROUNDS_TO_WIN, MAX_HP, MAX_METER, SPECIAL_COST, BODY_W, FIGHTERS, BLOCK, HIT_METER_TAKEN } from './config.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const EVENT_KO = 1;
export const EVENT_ROUND = 2;
export const EVENT_MATCH = 4;

const GRAVITY = 2400;
const BODY_H = 150;

function makeFighter(def, x, facing) {
  return {
    def, x, y: FIELD.groundY, vx: 0, vy: 0, facing,
    hp: MAX_HP, meter: 0, wins: 0,
    state: 'idle', stateT: 0,
    attack: null, attackT: 0, attackId: 0, attackHit: false, move: null, confirmT: 0,
    meterGhost: 0, meterGhostT: 0, gripped: false,
    cooldowns: { jab: 0, cross: 0, kick: 0, sweep: 0, throw: 0, special: 0 },
    onGround: true, ko: false, winPose: false,
    flash: 0,
  };
}

export function createWorld(random) {
  const state = {
    fighters: [makeFighter(FIGHTERS.veya, 420, 1), makeFighter(FIGHTERS.orro, 860, -1)],
    round: 1, timer: ROUND_TIME, timerAcc: 0,
    phase: PHASE_INTRO, phaseT: 0,
    hitStop: 0, shake: 0, shakeX: 0, shakeY: 0,
    particles: [], numbers: [],
    banner: 'ROUND 1', bannerSub: 'Veya vs Orro — first to 2 rounds',
    winner: -1, roundWinner: -1, draw: false,
    arena: 0,
    time: 0, combatFrame: 0,
    lastEvent: null,
  };

  function resetRound() {
    state.fighters[0] = makeFighter(FIGHTERS.veya, 420, 1);
    state.fighters[1] = makeFighter(FIGHTERS.orro, 860, -1);
    // Meter carries between rounds; wins carry too.
    state.fighters[0].meter = state._m0 ?? 0;
    state.fighters[1].meter = state._m1 ?? 0;
    state.fighters[0].wins = state._w0 ?? 0;
    state.fighters[1].wins = state._w1 ?? 0;
    state.timer = ROUND_TIME;
    state.timerAcc = 0;
    state.phase = PHASE_INTRO;
    state.phaseT = 0;
    state.hitStop = 0;
    state.shake = 0;
    state.particles.length = 0;
    state.numbers.length = 0;
    state.banner = `ROUND ${state.round}`;
    state.bannerSub = state.round === 1 ? 'Veya vs Orro — first to 2 rounds' : 'First to 2 rounds takes the match';
    state.roundWinner = -1;
    state.draw = false;
    state.combatFrame = 0;
  }

  function snapshotScores() {
    state._m0 = state.fighters[0].meter;
    state._m1 = state.fighters[1].meter;
    state._w0 = state.fighters[0].wins;
    state._w1 = state.fighters[1].wins;
  }

  function reset() {
    state.round = 1;
    state.winner = -1;
    state._m0 = 0; state._m1 = 0; state._w0 = 0; state._w1 = 0;
    resetRound();
  }

  function spawnSparks(x, y, color, n, speed) {
    for (let i = 0; i < n; i++) {
      const a = random.next() * Math.PI * 2;
      const v = speed * (0.4 + random.next() * 0.8);
      state.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
        life: 0, max: 0.25 + random.next() * 0.25, size: 2 + random.next() * 4, color, kind: 'spark',
      });
    }
    if (state.particles.length > 256) state.particles.splice(0, state.particles.length - 256);
  }
  function spawnRings(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      state.particles.push({
        x, y, vx: 0, vy: 0, life: 0, max: 0.5 + random.next() * 0.2,
        size: 20 + i * 26 + random.next() * 10, color, kind: 'ring',
      });
    }
  }
  function spawnDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      state.particles.push({
        x: x + (random.next() - 0.5) * 40, y: y - random.next() * 6,
        vx: (random.next() - 0.5) * 120, vy: -20 - random.next() * 60,
        life: 0, max: 0.4 + random.next() * 0.3, size: 3 + random.next() * 5, color: '#8a7a8f', kind: 'dust',
      });
    }
  }
  function addNumber(x, y, text, color, big) {
    state.numbers.push({ x, y, text, color, life: 0, max: 0.8, big: !!big });
  }

  function startAttack(f, moveName) {
    const move = f.def.moves[moveName];
    if (!move) return false;
    if (f.cooldowns[moveName] > 0) return false;
    if (moveName === 'special') {
      if (f.meter < SPECIAL_COST) return false;
      // The spend leaves a ghost on the meter bar: the pre-spend
      // level lingers and drains, so the cost is visible, not implied.
      f.meterGhost = f.meter;
      f.meterGhostT = 75;
      f.meter -= SPECIAL_COST;
    }
    // Hit-confirm: a jab that landed clean opens a short window in
    // which the cross starts at half startup — the reward for getting
    // inside and touching the opponent first.
    f.move = null;
    if (moveName === 'cross' && f.confirmT > 0) {
      f.move = { ...move, startup: Math.max(2, Math.ceil(move.startup / 2)), confirmed: true };
      f.confirmT = 0;
    }
    f.state = 'attack';
    f.stateT = 0;
    f.attack = moveName;
    f.attackT = 0;
    f.attackHit = false;
    f.attackId += 1;
    if (move.step) f.x += f.facing * move.step; // Slipcross advances
    return true;
  }

  /** Resolve one attack's active frames against the defender. Returns 'hit' | 'block' | null. */
  function resolveHit(att, def) {
    const move = att.move ?? att.def.moves[att.attack];
    const gap = Math.abs(att.x - def.x) - BODY_W; // edge-to-edge gap
    const verticalOk = Math.abs(att.y - def.y) < 110;
    if (gap > move.range || gap < -BODY_W || !verticalOk) return null;
    // Low profile: a fighter mid-sweep ducks under high attacks — the
    // jab or cross passes over her head and the sweep punishes it.
    const defMove = def.state === 'attack' && def.attack ? (def.move ?? def.def.moves[def.attack]) : null;
    if (defMove && defMove.lowProfile && move.height === 'high') return null;
    // A throw cannot be blocked, but it whiffs on a fighter who is
    // already attacking, already reeling, or airborne: strikes beat it.
    if (move.throw && (def.state === 'attack' || def.state === 'hitstun' || !def.onGround)) return null;
    att.attackHit = true;
    const hx = def.x - def.facing * 20;
    const hy = def.y - (move.contactY ?? 90);
    // A punish: the hit lands while the defender's own attack is in
    // its recovery — a decision and its consequence, flagged so the
    // renderer can call it out.
    const punish = !!(defMove && def.state === 'attack' && def.attackT > defMove.startup + defMove.active);
    const blocking = !move.throw && def.state === 'block' && def.onGround;
    if (blocking) {
      const chip = att.attack === 'special' ? BLOCK.specialChip : (move.chip ?? 0);
      def.hp = Math.max(0, def.hp - chip);
      def.meter = Math.min(MAX_METER, def.meter + BLOCK.defenderMeter);
      if (att.attack !== 'special') att.meter = Math.min(MAX_METER, att.meter + BLOCK.attackerMeter);
      def.state = 'blockstun';
      def.stateT = 0;
      def.vx = att.facing * move.knock * 0.25;
      spawnSparks(hx, hy, '#7fe7ff', 10, 220);
      addNumber(hx, hy - 20, chip > 0 ? `BLOCK ${chip}` : 'BLOCK', '#7fe7ff', false);
      state.hitStop = BLOCK.hitstop;
      state.shake = Math.max(state.shake, 3);
      state.lastEvent = { type: 'block', by: att.def.id, move: att.attack, at: state.combatFrame };
      return 'block';
    }
    const dmg = move.damage;
    def.hp = Math.max(0, def.hp - dmg);
    def.meter = Math.min(MAX_METER, def.meter + HIT_METER_TAKEN);
    if (att.attack !== 'special') att.meter = Math.min(MAX_METER, att.meter + move.meter);
    if (att.attack === 'jab') att.confirmT = 26; // a landed jab arms the confirm
    def.state = 'hitstun';
    def.stateT = 0;
    def.stunFrames = move.hitstun;
    def.flash = 4;
    def.vx = att.facing * move.knock * 0.9;
    if (move.launch) { def.vy = -move.launch; def.onGround = false; }
    spawnSparks(hx, hy, att.def.accent, dmg >= 12 ? 22 : 14, 380);
    spawnSparks(hx, hy, '#ffe66d', 6, 260);
    if (att.attack === 'special') spawnRings(att.x + att.facing * move.range * 0.6, hy, att.def.accent, 3);
    addNumber(hx, hy - 24, `${dmg}`, dmg >= 12 ? '#ffd166' : '#fff0c8', att.attack === 'special');
    state.hitStop = move.hitstop;
    state.shake = Math.max(state.shake, att.attack === 'special' ? 10 : dmg >= 12 ? 7 : 4);
    state.lastEvent = { type: 'hit', by: att.def.id, move: att.attack, damage: dmg, at: state.combatFrame, punish, confirmed: !!(att.move && att.move.confirmed) };
    return 'hit';
  }

  function stepFighter(f, foe, input) {
    f.stateT += 1;
    if (f.flash > 0) f.flash -= 1;
    if (f.confirmT > 0) f.confirmT -= 1;
    if (f.meterGhostT > 0) f.meterGhostT -= 1;
    for (const k of Object.keys(f.cooldowns)) if (f.cooldowns[k] > 0) f.cooldowns[k] -= 1;
    if ((f.state === 'idle' || f.state === 'walk' || f.state === 'block') && f.onGround) {
      f.facing = foe.x >= f.x ? 1 : -1;
    }
    switch (f.state) {
      case 'idle':
      case 'walk': {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (input.block && f.onGround) { f.state = 'block'; f.stateT = 0; f.vx = 0; break; }
        if (input.jump && f.onGround) {
          f.vy = -f.def.jumpV; f.onGround = false; f.state = 'jump'; f.stateT = 0;
          spawnDust(f.x, f.y, 4);
          break;
        }
        if (dir !== 0) { f.state = 'walk'; f.vx = dir * f.def.walk; }
        else { f.state = 'idle'; f.vx = 0; }
        break;
      }
      case 'block': {
        f.vx = 0;
        if (!input.block || !f.onGround) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'jump': {
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        f.vx = dir * f.def.walk * 0.8;
        if (f.onGround) { f.state = 'idle'; f.stateT = 0; spawnDust(f.x, f.y, 3); }
        break;
      }
      case 'attack': {
        const move = f.move ?? f.def.moves[f.attack];
        const total = move.startup + move.active + move.recovery;
        f.attackT += 1;
        const inActive = f.attackT > move.startup && f.attackT <= move.startup + move.active;
        f.vx = 0;
        // Contact is resolved after BOTH fighters step (see step()), so a
        // trade on the same frame lands for both sides.
        void inActive;
        if (f.attackT >= total) {
          f.cooldowns[f.attack] = f.attack === 'special' ? 150 : Math.round((move.startup + move.active + move.recovery) * 0.5);
          f.state = 'idle'; f.stateT = 0; f.attack = null; f.move = null;
        }
        break;
      }
      case 'hitstun': {
        if (f.stateT > (f.stunFrames ?? 14)) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'blockstun': {
        const move = foe.def.moves[foe.attack] ?? { blockstun: 10 };
        if (f.stateT > move.blockstun) { f.state = 'block'; f.stateT = 0; }
        break;
      }
      case 'ko': case 'win': break;
      default: break;
    }
    if ((f.state === 'idle' || f.state === 'walk' || f.state === 'block') && f.onGround) {
      for (const name of input.attacks || []) {
        // Attacking out of the crouch-guard throws the sweep instead:
        // the low move, thrown from the same key that blocks. The
        // throw chord is exempt — it is already a deliberate input.
        const chosen = f.state === 'block' && name !== 'special' && name !== 'throw' ? 'sweep' : name;
        if (startAttack(f, chosen)) break;
      }
    }
    f.vy += GRAVITY * STEP;
    f.x += f.vx * STEP;
    f.y += f.vy * STEP;
    if (f.y >= FIELD.groundY) { f.y = FIELD.groundY; f.vy = 0; f.onGround = true; }
    if (f.x < FIELD.leftWall + BODY_W / 2) f.x = FIELD.leftWall + BODY_W / 2;
    if (f.x > FIELD.rightWall - BODY_W / 2) f.x = FIELD.rightWall - BODY_W / 2;
    const overlap = BODY_W - Math.abs(f.x - foe.x);
    if (overlap > 0 && Math.abs(f.y - foe.y) < BODY_H) {
      const push = overlap / 2;
      const dir = f.x < foe.x ? -1 : 1;
      f.x += dir * push * 0.5;
      foe.x -= dir * push * 0.5;
    }
    if (f.onGround && (f.state === 'hitstun' || f.state === 'blockstun')) f.vx *= 0.82;
  }

  function endRound(winnerIdx, byTimeout, isDraw) {
    snapshotScores();
    if (isDraw) {
      state.draw = true;
      state.phase = PHASE_ROUND_END;
      state.phaseT = 0;
      state.banner = 'DRAW';
      state.bannerSub = 'No pip — the round is replayed';
      state.roundWinner = -1;
      return EVENT_ROUND;
    }
    state.roundWinner = winnerIdx;
    state.fighters[winnerIdx].wins += 1;
    snapshotScores();
    const loser = state.fighters[1 - winnerIdx];
    const winner = state.fighters[winnerIdx];
    loser.state = 'ko'; loser.stateT = 0; loser.ko = true; loser.vx = 0;
    // A throw finish holds the grip: the loser stays caught in the
    // winner's hands through the round-end and into the win screen,
    // and only slumps down once the result has been read.
    loser.gripped = loser.hp <= 0 && !!(state.lastEvent && state.lastEvent.type === 'hit' && state.lastEvent.move === 'throw');
    winner.state = 'win'; winner.stateT = 0; winner.winPose = true;
    winner.meter = Math.min(MAX_METER, winner.meter + 20);
    snapshotScores();
    state.phase = PHASE_ROUND_END;
    state.phaseT = 0;
    state.banner = byTimeout ? 'TIME UP' : 'K.O.!';
    state.bannerSub = `${winner.def.name} takes round ${state.round}`;
    spawnSparks(loser.x, loser.y - 80, '#ffe66d', 26, 520);
    spawnSparks(loser.x, loser.y - 60, winner.def.accent, 18, 420);
    spawnRings(loser.x, loser.y - 80, '#ffe66d', 2);
    state.shake = 14;
    state.hitStop = 14;
    state.lastEvent = { type: 'ko', by: winner.def.id, at: state.combatFrame, move: state.lastEvent && state.lastEvent.type === 'hit' ? state.lastEvent.move : null };
    return EVENT_KO | EVENT_ROUND;
  }

  /** Advance the world one fixed step. `inputs` = [{left,right,jump,block,attacks}, x2]. */
  function step(dt, inputs, quiet) {
    void dt;
    state.time += STEP;
    for (const p of state.particles) {
      p.life += STEP;
      if (p.kind !== 'ring') { p.x += p.vx * STEP; p.y += p.vy * STEP; p.vy += 500 * STEP; }
    }
    state.particles = state.particles.filter((p) => p.life < p.max);
    for (const n of state.numbers) { n.life += STEP; n.y -= 40 * STEP; }
    state.numbers = state.numbers.filter((n) => n.life < n.max);
    if (state.shake > 0) {
      state.shake *= 0.88;
      state.shakeX = (random.next() - 0.5) * state.shake;
      state.shakeY = (random.next() - 0.5) * state.shake;
      if (state.shake < 0.4) { state.shake = 0; state.shakeX = 0; state.shakeY = 0; }
    }
    if (state.hitStop > 0) { state.hitStop -= 1; return 0; }

    state.phaseT += 1;
    if (state.phase === PHASE_INTRO) {
      if (state.phaseT >= 90) {
        state.phase = PHASE_FIGHT;
        state.phaseT = 0;
        state.banner = 'FIGHT!';
        state.bannerSub = '';
      }
      return 0;
    }
    if (state.phase === PHASE_ROUND_END) {
      if (state.phaseT >= 150) {
        if (!state.draw && state.fighters[state.roundWinner].wins >= ROUNDS_TO_WIN) {
          state.winner = state.roundWinner;
          state.phase = PHASE_MATCH_END;
          state.phaseT = 0;
          state.banner = `${state.fighters[state.winner].def.name} WINS!`;
          state.bannerSub = 'Press R or click Rematch for another bout';
          return EVENT_MATCH;
        }
        if (!state.draw) state.round += 1;
        resetRound();
      }
      return 0;
    }
    if (state.phase === PHASE_MATCH_END) {
      // The held grip releases a beat after the win screen opens.
      if (state.phaseT > 90) for (const f of state.fighters) f.gripped = false;
      return 0;
    }

    // PHASE_FIGHT
    state.combatFrame += 1;
    state.timerAcc += STEP;
    if (state.timerAcc >= 1) { state.timerAcc -= 1; state.timer -= 1; }
    const [a, b] = state.fighters;
    // Simultaneous contact: step both, then resolve both attacks against the
    // post-move snapshot in one pass (each attack checks the other once).
    stepFighter(a, b, inputs[0]);
    stepFighter(b, a, inputs[1]);
    // Resolve contacts from the post-move snapshot: both attacks that are
    // active this frame connect, even if one of them KO'd the other.
    for (const [att, def] of [[a, b], [b, a]]) {
      if (!att.attack || att.attackHit) continue;
      const mv = att.move ?? att.def.moves[att.attack];
      if (att.attackT > mv.startup && att.attackT <= mv.startup + mv.active) resolveHit(att, def);
    }
    let events = 0;
    if (a.hp <= 0 || b.hp <= 0) {
      if (a.hp <= 0 && b.hp <= 0) events |= endRound(-1, false, true);
      else events |= endRound(a.hp <= 0 ? 1 : 0, false, false);
    } else if (state.timer <= 0) {
      if (a.hp === b.hp) events |= endRound(-1, true, true);
      else events |= endRound(a.hp > b.hp ? 0 : 1, true, false);
    }
    void quiet;
    return events;
  }

  return { state, reset, resetRound, step, spawnSparks, spawnDust };
}
