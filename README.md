[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/irfanaguswahyudi/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/irfanaguswahyudi/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Rivet Reverb — Two-Player Fighting Game

A complete two-player fighting game for the make.fun bounty
`best-two-player-fighting-game-20261129-1200`. Veya Rill, the spark
boxer, versus Orro Kest, the resonance staff wielder, on the Hanging
Chimeyard — a suspended rooftop above a violet tidal basin at sunset.

## What it does

- Two fighters on one screen, health bars, 99 s timer, best-of-3
  rounds, KO + win screen, rematch.
- Per-fighter movesets with real ranges: jab / cross / kick / sweep /
  throw / special (Veya 64/92/124/112/34/252 px; Orro
  86/174/194/158/38/286 px), each with its own startup, active and
  recovery frames, damage, knockback and hit-stop. Attacks have
  heights: jabs and crosses are high, kicks and specials mid, sweeps
  low.
- The sweep is thrown from the crouch-guard (hold block + any attack):
  it ducks under high attacks — a jab or cross passes over it — chips
  3 through a standing guard, and punishes commitments. A hit that
  catches a fighter in his recovery is called out as a PUNISH.
- The throw (jab + cross together, point blank) cannot be blocked —
  it is the answer to a held guard — but it whiffs on an attacking or
  airborne opponent and recovers slowly, so a missed throw is itself
  punishable. Strike, guard, throw: each beats one and loses to one.
- Hit-confirm: a jab that lands clean opens a short window in which
  the cross starts at half startup — Veya's reward for getting inside
  Orro's reach is a link the staff can never match.
- Meter (0–100) builds on hitting, taking hits and blocking; a special
  costs 50. Full meter shows READY and a soft charge glow.
- Hit feedback: sparks, hit-stop, screen shake, knockback, launch on
  specials, damage numbers, a ground range ruler and a move card
  (name, range, damage) on every attack. Block (hold S / ↓) behind a
  visible guard dome, with chip damage on specials. Draws replay the
  round.
- A dynamic camera pushes in as the fighters close (up to 1.3x at
  clinch range) and eases back when they separate.
- Solo mode: press C to cycle a range-aware CPU policy (it spaces to
  its own cross range, guards telegraphed attacks, sweeps turtles and
  spends its own meter) across player two, player one, or both — the
  last is a demo bout. The Chimeyard also has two lights, dusk and
  night (V on the title screen): same rooftop, different evening.
- Original vector art drawn in code, synthesised WebAudio sounds, no
  images, no audio files, no network. Seeded RNG: `?seed=N` replays
  the same fight; `?shot=` presets stage the four screenshots through
  the real simulation.

## How to run

```sh
node serve.ts            # game/ on http://localhost:8080
node serve.ts --port 8091
```

Open `http://localhost:8080` in desktop Chrome. Click or press Enter
to fight. No build step, no install.

## How to play

| | P1 — Veya | P2 — Orro |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S | ↓ |
| Jab / Cross / Kick | F / G / H | , / . / / |
| Sweep (low) | S + F/G/H | ↓ + ,/./ |
| Throw (beats guard) | F + G together | , + . together |
| Special (50 meter) | J | Right Shift |

R rematches, P pauses, M mutes, C cycles the CPU opponent,
V changes the venue light on the title screen.

## How to test in seconds

```sh
# 1. Syntax: all 10 game modules parse
for f in game/src/*.js; do cp "$f" /tmp/check/$(basename $f .js).mjs; done
for f in /tmp/check/*.mjs; do node --check "$f" || echo "FAIL $f"; done

# 2. Shot staging (Node): all 4 shots must print ok=true with exact HP
node /tmp/check/stage-shots.mjs

# 3. Entrypoint determinism: two runs, byte-identical output
mkdir -p out out2 && MAKEFUN_OUTPUT_DIR=out node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts && diff -r out out2
```

Full evidence (real outputs, nothing estimated): see
[TEST_RESULTS.md](TEST_RESULTS.md).

## Files

- `game/index.html`, `game/src/*.js` — the game (Canvas 2D, no deps)
- `main.ts` — entrypoint: copies `game/` + `screenshots/`, writes
  `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged)
- `serve.ts` — tiny static server for local play
- `shots.json` — the four `?shot=` presets behind `screenshots/`
- `screenshots/` — 4 real renders, 1280x720, each ≤ 256 KiB
