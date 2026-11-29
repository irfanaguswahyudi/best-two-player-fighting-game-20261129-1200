// Keyboard + mouse input. Two players share one keyboard:
//   P1 (Kira): A/D move, W jump, S block, F jab, G cross, H kick, J special
//   P2 (Sora): arrows move/jump/block, , jab, . cross, / kick, ShiftRight special
// Mouse: click buttons on title / win screens. R rematches, P pauses, Enter confirms.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_REMATCH = 4;

const P1_KEYS = {
  left: ['KeyA'], right: ['KeyD'], jump: ['KeyW'], block: ['KeyS'],
  jab: ['KeyF'], cross: ['KeyG'], kick: ['KeyH'], special: ['KeyJ'],
};
const P2_KEYS = {
  left: ['ArrowLeft'], right: ['ArrowRight'], jump: ['ArrowUp'], block: ['ArrowDown'],
  jab: ['Comma'], cross: ['Period'], kick: ['Slash'], special: ['ShiftRight', 'ShiftLeft'],
};

export function createInput(canvas) {
  const down = new Set();
  const pressed = new Set(); // edge-triggered, consumed by takePressed
  let actions = 0;
  let click = null; // {x, y} in canvas CSS pixels, consumed by takeClick

  function key(e) { return e.code; }

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Slash'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(key(e));
    down.add(key(e));
    if (e.code === 'Enter' || e.code === 'Space') actions |= ACTION_CONFIRM;
    if (e.code === 'KeyP' || e.code === 'Escape') actions |= ACTION_PAUSE;
    if (e.code === 'KeyR') actions |= ACTION_REMATCH;
  });
  window.addEventListener('keyup', (e) => down.delete(key(e)));
  window.addEventListener('blur', () => { down.clear(); });
  canvas.addEventListener('pointerdown', (e) => {
    const r = canvas.getBoundingClientRect();
    click = { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
    actions |= ACTION_CONFIRM;
  });

  function held(codes) { return codes.some((c) => down.has(c)); }
  function hit(codes) { return codes.some((c) => pressed.has(c)); }

  return {
    /** Per-frame held state for one player: {left, right, jump, block}. */
    held(player) {
      const map = player === 0 ? P1_KEYS : P2_KEYS;
      return {
        left: held(map.left), right: held(map.right),
        jump: held(map.jump), block: held(map.block),
      };
    },
    /** Edge-triggered attacks pressed since the last call, per player. */
    takeAttacks(player) {
      const map = player === 0 ? P1_KEYS : P2_KEYS;
      const out = [];
      if (hit(map.jab)) out.push('jab');
      if (hit(map.cross)) out.push('cross');
      if (hit(map.kick)) out.push('kick');
      if (hit(map.special)) out.push('special');
      return out;
    },
    takeActions() {
      const a = actions;
      actions = 0;
      // NOTE: pressed edges are NOT cleared here — the step loop reads
      // them via takeAttacks() after this call. The caller drains them
      // at the end of each frame (see main.js).
      return a;
    },
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** Drain pressed edges without acting (used when the game is paused). */
    drain() { pressed.clear(); },
  };
}
