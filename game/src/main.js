// Rivet Reverb boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps (several in a slow frame, none in
// a fast one), and the renderer paints what is there. The game moves
// between four screens: title, play, paused and match over.
//
// ?seed=N fixes the fight's randomness. ?shot=cover|mid|special|ko
// (with &seed=N) stages that scene instead of running the loop, paints
// it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, PHASE_MATCH_END, EVENT_KO, EVENT_MATCH } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_REMATCH, createInput } from './input.js';
import { sfx, unlockAudio, toggleMute } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, REMATCH_BTN, START_BTN, setCpuHint } from './render.js';
import { stageShot } from './shots.js';
import { createCpuPolicy } from './ai.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 0x6e6f7632;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  window.__shotDetail = scene.detail;
  window.__shotOk = scene.ok;
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  // Solo mode: C cycles who the CPU policy drives — nobody, player
  // two, player one, or both (an attract-mode demo bout).
  let cpuMode = 0;
  const cpuPolicies = [createCpuPolicy(createRandom(0xc0ffee)), createCpuPolicy(createRandom(0xbeef01))];
  const CPU_LABELS = [
    'SOLO: press C to cycle the CPU opponent — player two, player one, both',
    'CPU drives ORRO — press C to change, again for a demo bout',
    'CPU drives VEYA — press C to change, again for a demo bout',
    'DEMO BOUT: the CPU drives both fighters — press C for human play',
  ];
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    unlockAudio();
    input.drain();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sfx.bell();
    announce('Rivet Reverb. Veya versus Orro. First to 2 rounds.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const score = world.state.fighters[0].wins * 10 + world.state.fighters[1].wins;
    if (score > best) { best = score; saveBest(best); }
    sfx.roundWin();
    announce(`${world.state.fighters[world.state.winner].def.name} wins the match. Press R to rematch.`);
  }

  function clickInside(click, btn) {
    if (!click) return false;
    const sx = FIELD_W / click.w;
    const sy = FIELD_H / click.h;
    const x = click.x * sx;
    const y = click.y * sy;
    return x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h;
  }
  // Logical size, for click mapping (render.js uses the same 1280x720).
  const FIELD_W = 1280;
  const FIELD_H = 720;

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM || clickInside(click, START_BTN))) startGame();
    else if (screen === SCREEN_OVER && ((actions & ACTION_REMATCH) || (actions & ACTION_CONFIRM) || clickInside(click, REMATCH_BTN))) startGame();
    if (actions & ACTION_REMATCH && screen === SCREEN_PLAY) startGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        const inputs = [0, 1].map((i) => {
          if (cpuMode === 3 || cpuMode === i + 1) return cpuPolicies[i](world.state, i);
          const raw = input.takeAttacks(i);
          // Jab + cross pressed together throw: the unblockable
          // close-range answer to a held guard.
          const attacks = raw.length > 1 && raw.includes('jab') && raw.includes('cross') ? ['throw'] : raw;
          return { ...input.held(i), attacks };
        });
        const events = world.step(STEP, inputs, false);
        if (events & EVENT_KO) sfx.ko();
        if (events & EVENT_MATCH) endMatch();
        accumulator -= STEP;
        if (world.state.phase === PHASE_MATCH_END) break;
      }
      input.drain(); // consume this frame's attack edges now
      // Sound effects for contacts, read off the world's last event.
      const ev = world.state.lastEvent;
      if (ev && ev._played !== true) {
        ev._played = true;
        if (ev.type === 'hit') {
          if (ev.move === 'special') sfx.special();
          else if (ev.move === 'kick') sfx.kick();
          else if (ev.move === 'cross') sfx.cross();
          else sfx.jab();
        } else if (ev.type === 'block') sfx.block();
      }
    } else if (screen === SCREEN_TITLE) {
      // Attract mode: the title screen idles the fighters.
      while (accumulator >= STEP) {
        world.step(STEP, [{}, {}], true);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
      input.drain();
    }
    renderer.draw(world.state, screen, best);
    // Tiny live probe for automated play-tests (HP / phase / timer).
    window.__live = {
      hp: [world.state.fighters[0].hp, world.state.fighters[1].hp],
      phase: world.state.phase, timer: world.state.timer,
      wins: [world.state.fighters[0].wins, world.state.fighters[1].wins],
    };
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') toggleMute();
    if (e.code === 'KeyC') {
      cpuMode = (cpuMode + 1) % 4;
      setCpuHint(CPU_LABELS[cpuMode]);
      announce(CPU_LABELS[cpuMode]);
    }
    if (e.code === 'KeyV' && screen !== SCREEN_PLAY) {
      world.state.arena = ((world.state.arena ?? 0) + 1) % 2;
      announce(world.state.arena === 1 ? 'Venue: Chimeyard at Night.' : 'Venue: Chimeyard at Dusk.');
    }
  });

  announce('Rivet Reverb. Press Enter or click to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
