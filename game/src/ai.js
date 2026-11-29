// A range-aware CPU policy for the second fighter, for solo play
// against the machine (press C on the title screen to toggle it).
// It thinks in plans, not frames: every few frames it re-reads the
// gap and picks an intention — approach to its favourite range,
// retreat, guard a telegraphed attack, or strike with the longest
// move that reaches. Every choice goes through the same input shape
// a keyboard produces, so the world cannot tell the difference.
import { BODY_W, SPECIAL_COST } from './config.js';

/** Frames between one plan and the next: long enough to commit. */
const THINK_EVERY = 10;

/**
 * Create the policy. `random` is a seeded source, so a given seed
 * plays the same CPU. Call the returned function once per step with
 * the world state and the CPU's fighter index; it returns an input.
 */
export function createCpuPolicy(random) {
  let plan = { until: -1, move: false, back: false, block: false, attack: null, jump: false };

  function replan(state, me, foe, frame) {
    const gap = Math.abs(me.x - foe.x) - BODY_W;
    const next = { until: frame + THINK_EVERY, move: false, back: false, block: false, attack: null, jump: false };
    const foeAttacking = foe.state === 'attack' && foe.attack;
    const foeMove = foeAttacking ? foe.def.moves[foe.attack] : null;
    // Guard a telegraphed attack that is about to reach: block when
    // the incoming move's range covers the gap and its startup is
    // nearly spent — the read a human player learns to make.
    if (foeMove && gap <= foeMove.range + 10 && foe.attackT >= foeMove.startup - 6) {
      next.block = random.next() < 0.8;
      if (next.block) return next;
    }
    // Strike: the special when it is charged and in range, else the
    // longest ready move that reaches, sometimes a jab to probe.
    if (me.meter >= SPECIAL_COST && gap <= me.def.moves.special.range - 6 && me.cooldowns.special <= 0) {
      if (random.next() < 0.55) { next.attack = 'special'; return next; }
    }
    // Answer a turtle properly: walk into throw range and throw —
    // the guard cannot stop it. From further out, close the distance
    // with intent instead of poking at the guard.
    if (foe.state === 'block' || foe.state === 'blockstun') {
      if (me.cooldowns.throw <= 0 && gap <= me.def.moves.throw.range + (me.def.moves.throw.step ?? 0)) {
        if (random.next() < 0.55) { next.attack = 'throw'; return next; }
      } else if (gap < 150 && me.cooldowns.throw <= 0 && random.next() < 0.5) {
        next.move = true; return next;
      }
    }
    // Or chip the guard with the sweep: it costs health through the
    // block, so holding block against it is not free either.
    if ((foe.state === 'block' || foe.state === 'blockstun') && me.cooldowns.sweep <= 0 && gap <= me.def.moves.sweep.range - 4) {
      if (random.next() < 0.6) { next.attack = 'sweep'; next.block = true; return next; }
    }
    // Duck a telegraphed high attack with the low-profile sweep.
    if (foeMove && foeMove.height === 'high' && me.cooldowns.sweep <= 0 && gap <= me.def.moves.sweep.range + 10) {
      if (random.next() < 0.4) { next.attack = 'sweep'; next.block = true; return next; }
    }
    const reaching = ['kick', 'cross', 'jab'].filter((name) => {
      const mv = me.def.moves[name];
      return me.cooldowns[name] <= 0 && gap <= mv.range + (mv.step ?? 0) - 4;
    });
    if (reaching.length > 0 && me.state !== 'attack') {
      next.attack = random.next() < 0.75 ? reaching[0] : reaching[reaching.length - 1];
      return next;
    }
    // Space: hold the band just inside this fighter's own cross
    // range, and step out when crowded inside jab range with the
    // opponent's meter charged.
    const home = Math.round(me.def.moves.cross.range * 0.85);
    if (gap > home + 26) next.move = true;
    else if (gap < 62 || (gap < 110 && foe.meter >= SPECIAL_COST)) next.back = true;
    else if (random.next() < 0.06) next.jump = true;
    return next;
  }

  return function cpuInput(state, index) {
    const me = state.fighters[index];
    const foe = state.fighters[1 - index];
    const frame = state.combatFrame;
    if (frame >= plan.until || me.state === 'hitstun') plan = replan(state, me, foe, frame);
    const toward = foe.x >= me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';
    const input = { left: false, right: false, jump: false, block: false, attacks: [] };
    if (plan.block) input.block = true;
    else if (plan.move) input[toward] = true;
    else if (plan.back) input[away] = true;
    if (plan.jump) input.jump = true;
    // The sweep is thrown from the guard: hold block and attack, and
    // the world turns the strike low.
    if (plan.attack === 'sweep') input.block = true;
    if (plan.attack && (me.state === 'idle' || me.state === 'walk' || me.state === 'block')) {
      input.attacks.push(plan.attack);
      plan.attack = null;
    }
    return input;
  };
}
