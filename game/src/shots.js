// Screenshot scenes behind ?shot=cover|mid|confirm|ko. Each one plays the
// real rules forward from a fresh match for a fixed script of beats,
// steered by a spacing controller, so the frame is what a short game
// really looks like and the same seed always gives the same frame.
// Beats are keyed by (round, combatFrame); the controller walks each
// fighter to the beat's edge gap, fires the move, and the stager stops
// on the capture event (never on a guessed browser delay).
import { FIELD, BODY_W } from './config.js';
import { SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { PHASE_FIGHT, PHASE_MATCH_END, PHASE_ROUND_END } from './world.js';

const CEILING = 20000;
const DEFAULT_GAP = 200;

/** beats: { round, at, by (0/1), move, gap, blockBy (-1/0/1) } */
const SCRIPTS = {
  cover: {
    // The cover is a live fight frame, not the title screen. Veya
    // touches with a jab and confirms into the Slipcross (the landed
    // jab halves its startup), takes a Long Toll in trade, and the
    // frame freezes on the punish: Orro commits to a second Long
    // Toll, it passes over her low-profile sweep, and the Low Rivet
    // catches him in his recovery with the staff still extended.
    beats: [
      { round: 1, at: 61, by: 1, move: 'jab', gap: 72, blockBy: -1 },
      { round: 1, at: 181, by: 0, move: 'jab', gap: 54, blockBy: -1 },
      { round: 1, at: 200, by: 0, move: 'cross', gap: 100, blockBy: -1 },
      { round: 1, at: 301, by: 1, move: 'cross', gap: 144, blockBy: -1 },
      { round: 1, at: 641, by: 1, move: 'cross', gap: 144, blockBy: -1 },
      { round: 1, at: 648, by: 0, move: 'sweep', gap: 96, blockBy: -1 },
    ],
    capture: 'lastHit', lastBy: 0, lastMove: 'sweep',
    expect: { hp: [81, 75], round: 1 },
  },
  mid: {
    // Orro's showcase, ending on the resource read: the trade builds
    // his meter past 50, he spends it all on Bellfall from 240 px —
    // and Veya's raised guard answers the special too: guard dome,
    // cyan sparks, BLOCK 4 (chip only), his meter bar emptied. The
    // shot proves his reach, his resource, and that defence answers
    // both.
    beats: [
      { round: 1, at: 61, by: 0, move: 'jab', gap: 54, blockBy: -1 },
      { round: 1, at: 181, by: 1, move: 'jab', gap: 72, blockBy: -1 },
      { round: 1, at: 301, by: 0, move: 'cross', gap: 100, blockBy: -1 },
      { round: 1, at: 421, by: 1, move: 'sweep', gap: 130, blockBy: -1 },
      { round: 1, at: 541, by: 0, move: 'cross', gap: 100, blockBy: -1 },
      { round: 1, at: 661, by: 1, move: 'kick', gap: 174, blockBy: -1 },
      { round: 1, at: 781, by: 0, move: 'jab', gap: 54, blockBy: -1 },
      { round: 1, at: 901, by: 1, move: 'special', gap: 240, blockBy: 0 },
    ],
    capture: 'lastBlock', lastBy: 1, lastMove: 'special',
    expect: { hp: [64, 68], round: 1 },
  },
  confirm: {
    // Orro's conversion — the sheet must sell his threat too, not
    // only Veya's answers. An honest trade first (continuing the
    // round-1 scoreline: cover 81/75, mid 64/68), then the staff
    // fighter touches with the Ferrule Tap at his own range and
    // converts it into the confirmed Long Toll: the frame freezes
    // on the second hit with the 2 HIT · CONFIRM callout up.
    beats: [
      { round: 1, at: 241, by: 0, move: 'kick', gap: 108, blockBy: -1 },
      { round: 1, at: 361, by: 1, move: 'kick', gap: 174, blockBy: -1 },
      { round: 1, at: 481, by: 0, move: 'cross', gap: 100, blockBy: -1 },
      { round: 1, at: 601, by: 1, move: 'cross', gap: 144, blockBy: -1 },
      { round: 1, at: 721, by: 0, move: 'kick', gap: 108, blockBy: -1 },
      { round: 1, at: 860, by: 1, move: 'jab', gap: 72, blockBy: -1 },
      { round: 1, at: 879, by: 1, move: 'cross', gap: 144, blockBy: -1 },
    ],
    capture: 'confirmHit', lastBy: 1, lastMove: 'cross',
    expect: { hp: [55, 66], round: 1 },
  },
  ko: {
    beats: (() => {
      const beats = [];
      // Round 1: Veya kicks x8 (96) + jab (6) = KO. Round 2: Orro kicks
      // x7 (98) + jab (7) = KO. Round 3: the throw finish, 67 / 0.
      for (let i = 0; i < 8; i++) beats.push({ round: 1, at: 61 + 120 * i, by: 0, move: 'kick', gap: 108, blockBy: -1 });
      beats.push({ round: 1, at: 61 + 120 * 8, by: 0, move: 'jab', gap: 54, blockBy: -1 });
      for (let i = 0; i < 7; i++) beats.push({ round: 2, at: 61 + 120 * i, by: 1, move: 'kick', gap: 174, blockBy: -1 });
      beats.push({ round: 2, at: 61 + 120 * 7, by: 1, move: 'jab', gap: 72, blockBy: -1 });
      // Round 3 finishes through the guard: at 10 HP Orro holds his
      // block and Veya walks in and throws him for the KO — the
      // banner keeps the THROW FINISH label under the score.
      const r3 = [
        [61, 1, 'jab', 72], [181, 0, 'jab', 54], [301, 1, 'cross', 144],
        [421, 0, 'kick', 108], [541, 1, 'kick', 174], [661, 0, 'kick', 108],
        [781, 0, 'kick', 108], [901, 0, 'kick', 108], [1021, 0, 'kick', 108],
        [1141, 0, 'kick', 108], [1261, 0, 'kick', 108],
      ];
      for (const [at, by, move, gap] of r3) beats.push({ round: 3, at, by, move, gap, blockBy: -1 });
      beats.push({ round: 3, at: 1401, by: 0, move: 'throw', gap: 26, blockBy: 1 });
      return beats;
    })(),
    capture: 'matchEnd',
    expect: { hp: [67, 0], round: 3, wins: [2, 1] },
  },
};

function gapOf(state) {
  return Math.abs(state.fighters[0].x - state.fighters[1].x) - BODY_W;
}

/**
 * Stage the named shot. Steps the real simulation until the capture
 * event, then freezes. Returns { screen, best, ok, detail }.
 */
export function stageShot(name, world) {
  const script = SCRIPTS[name] ?? SCRIPTS.cover;
  const state = world.state;
  world.reset();
  // Presentation mode: the cover carries the full instrumentation
  // (ruler, move card); the small captures render clean, with only
  // the big event labels, so they survive thumbnail scale.
  state.present = name === 'cover' ? 'full' : 'clean';
  const fired = new Set();
  const contacts = [];
  const fires = [];
  let steps = 0;
  let captureAt = -1;
  let captureCountdown = -1;
  let lastHitEvent = null;
  let lastContactEvent = null;
  let fail = null;

  function nextBeat(fighter) {
    for (let i = 0; i < script.beats.length; i++) {
      const b = script.beats[i];
      if (!fired.has(i) && b.round === state.round && b.by === fighter) return { beat: b, index: i };
    }
    return null;
  }

  /** The gap both fighters hold: the next due beat's gap (whoever attacks),
   * so the defender never drifts away to a different target mid-approach. */
  function sharedGap() {
    let best = null;
    for (let i = 0; i < script.beats.length; i++) {
      const b = script.beats[i];
      if (!fired.has(i) && b.round === state.round && (best === null || b.at < best.at)) best = b;
    }
    if (best === null || best.at - state.combatFrame > 120) return DEFAULT_GAP;
    return best.gap;
  }

  function inputFor(fighter) {
    const foe = 1 - fighter;
    const f = state.fighters[fighter];
    const input = { left: false, right: false, jump: false, block: false, attacks: [] };
    // Hold block for a beat's time window only (b.at-2 .. b.at+45): the
    // window is time-bounded, so an old jab's window can never swallow a
    // later special — and it must stay open AFTER the jab fires, because
    // the jab only connects during its active frames a few steps later.
    for (let i = 0; i < script.beats.length; i++) {
      const b = script.beats[i];
      if (b.blockBy !== fighter || b.round !== state.round) continue;
      if (state.combatFrame >= b.at - 2 && state.combatFrame <= b.at + 45) {
        input.block = true;
      }
    }
    const found = nextBeat(fighter);
    const targetGap = sharedGap();
    if (found) {
      const mv = f.def.moves[found.beat.move];
      const effRange = mv.range + (mv.step ?? 0);
      // 5 px margin: the defender's input is computed one step before the
      // attacker's state flips to 'attack', so one step of drift must not
      // push the hit out of range during startup.
      const inRange = gapOf(state) <= effRange - 5;
      const ready = state.combatFrame >= found.beat.at
        && (f.state === 'idle' || f.state === 'walk' || f.state === 'block')
        && f.onGround && f.cooldowns[found.beat.move] <= 0;
      if (ready && inRange) {
        input.attacks.push(found.beat.move);
        fired.add(found.index);
        fires.push({ beat: found.index, by: fighter, move: found.beat.move, at: state.combatFrame, gap: Math.round(gapOf(state)) });
        // A sweep is thrown from the crouch-guard: block stays held as
        // it fires, and the world turns the strike low. Every other
        // attack fires with the guard dropped.
        input.block = found.beat.move === 'sweep';
      }
    }
    if (input.attacks.length === 0 && !input.block) {
      // Spacing controller: walk toward / away to hold the shared gap.
      // Never walk away while the opponent is mid-attack, or the hit
      // whiffs during startup — but closing in is always safe, and a
      // staged punish needs the punisher to step in during the whiff.
      const foeState = state.fighters[foe].state;
      const gap = gapOf(state);
      const toward = state.fighters[foe].x > f.x ? 1 : -1;
      if (gap > targetGap + 3) {
        if (toward === 1) input.right = true; else input.left = true;
      } else if (gap < targetGap - 3 && foeState !== 'attack') {
        if (toward === 1) input.left = true; else input.right = true;
      }
    }
    return input;
  }

  while (steps < CEILING) {
    steps += 1;
    const beforeHp = [state.fighters[0].hp, state.fighters[1].hp];
    const beforeEvent = state.lastEvent;
    const inputs = [inputFor(0), inputFor(1)];
    world.step(1 / 60, inputs, true);
    if (state.lastEvent !== beforeEvent && state.lastEvent && (state.lastEvent.type === 'hit' || state.lastEvent.type === 'block')) {
      contacts.push({ ...state.lastEvent, hp: [state.fighters[0].hp, state.fighters[1].hp], step: steps });
      lastContactEvent = state.lastEvent;
      if (state.lastEvent.type === 'hit') lastHitEvent = state.lastEvent;
    }
    void beforeHp;
    // Capture conditions.
    if (captureCountdown < 0) {
      if (script.capture === 'lastHit') {
        const wantId = script.lastBy === 0 ? 'veya' : 'orro';
        if (fired.has(script.beats.length - 1) && lastHitEvent && lastHitEvent.by === wantId && lastHitEvent.move === script.lastMove && state.hitStop > 0) captureCountdown = 2;
      } else if (script.capture === 'lastBlock') {
        const wantId = script.lastBy === 0 ? 'veya' : 'orro';
        if (fired.has(script.beats.length - 1) && lastContactEvent && lastContactEvent.type === 'block' && lastContactEvent.by === wantId && lastContactEvent.move === script.lastMove && state.hitStop > 0) captureCountdown = 2;
      } else if (script.capture === 'confirmHit') {
        const wantId = script.lastBy === 0 ? 'veya' : 'orro';
        if (fired.has(script.beats.length - 1) && lastHitEvent && lastHitEvent.by === wantId && lastHitEvent.move === script.lastMove && lastHitEvent.confirmed && state.hitStop > 0) captureCountdown = 2;
      } else if (script.capture === 'matchEnd') {
        if (state.phase === PHASE_MATCH_END && state.phaseT >= 12) captureCountdown = 0;
      }
    } else if (captureCountdown === 0) {
      captureAt = steps;
      break;
    } else {
      captureCountdown -= 1;
      // During hit-stop the world still steps (particles/shake), so
      // counting down here lands 2 presentation steps into the freeze.
      if (script.capture === 'lastHit' || script.capture === 'lastBlock' || script.capture === 'confirmHit') {
        if (captureCountdown === 0) { captureAt = steps; break; }
      }
    }
    // Safety: a round ended unexpectedly (e.g. a beat KO'd early).
    if (state.phase === PHASE_ROUND_END && script.capture !== 'matchEnd' && state.roundWinner >= 0) {
      fail = `round ${state.round} ended early (winner ${state.roundWinner}) at step ${steps}`;
      break;
    }
  }

  const expect = script.expect;
  const hpOk = state.fighters[0].hp === expect.hp[0] && state.fighters[1].hp === expect.hp[1];
  const roundOk = state.round === expect.round;
  const winsOk = !expect.wins || (state.fighters[0].wins === expect.wins[0] && state.fighters[1].wins === expect.wins[1]);
  const ok = captureAt >= 0 && hpOk && roundOk && winsOk && !fail;
  const screen = state.phase === PHASE_MATCH_END ? SCREEN_OVER : SCREEN_PLAY;
  return {
    screen,
    best: 0,
    ok,
    detail: {
      shot: name, steps, captureAt, fail,
      hp: [state.fighters[0].hp, state.fighters[1].hp],
      round: state.round, phase: state.phase,
      wins: [state.fighters[0].wins, state.fighters[1].wins],
      meter: [state.fighters[0].meter, state.fighters[1].meter],
      timer: state.timer,
      contacts: contacts.length,
      fires,
      firedBeats: fired.size, totalBeats: script.beats.length,
      expect,
    },
  };
}
