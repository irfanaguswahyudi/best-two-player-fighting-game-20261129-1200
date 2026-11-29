# Pass 1 — Design brief for a 2-player fighting game (make.fun bounty best-two-player-fighting-game-20261129-1200)

You are the design architect. Do NOT write full final code — give detailed design + pseudocode only. The builder will write all shipped code in its own edits.

## Bounty facts
- 2-player fighting game, Canvas 2D, static files under game/, no build step, no network, desktop Chrome. Played with keyboard + mouse.
- Must show in screenshots (1280x720): two fighters on one screen, health bars, moves with RANGES, a round that ends with a WINNER.
- Round system: timer (99s), best-of-3 rounds, KO + win screen, rematch.
- Moveset per fighter: distinct jab / cross / kick / special with different range, damage, startup, recovery, cooldown.
- Hit feedback: hit sparks, hit-stop, screen shake, knockback, block, damage numbers.
- Sounds: synthesised WebAudio only (no audio files).
- Seeded deterministic demo: `?shot=` presets drive 4 screenshots: cover / mid-fight / special / KO-win. Same seed => same frame. Each shot stages the real simulation forward with a scripted autopilot, then paints twice and sets window.__shotReady = true (starter pattern: fixed 1/60s steps, autopilot function).
- Original idea/art/sounds/names only — NEVER copy a commercial game.
- Judging: AI judge compares entries pairwise by screenshots + source outline. Screenshots sell the game at a glance: HUD (names, health bars, timer, round pips) must be legible at 1280x720. The cover (first screenshot by name) dominates the judge's contact sheet.
- Dossier text cap 160 KiB; keep total game source compact (aim < 60 KiB source).
- File layout: game/index.html + game/src/{config,random,input,audio,fighters,world,render,shots,main}.js, classic script tags or one module entry (module main.js importing the rest). main.ts (Node 22 stdlib) copies game/ + screenshots/ to output dir and writes dossier.json via vendored buildDossier. serve.ts is a tiny static server.

## What I need from you
1. Two original fighters: names, visual identity (silhouette, palette, weapon/element), and how their movesets differ mechanically (one is faster/close-range, one is longer-range/slower, with one signature difference each). Give concrete numbers: walk speed, jump, HP 100, and a moves table per fighter: jab/cross/kick/special with range (px), startup frames, active frames, recovery frames, damage, knockback, cooldown, meter cost/gain.
2. Combat state machine: states (idle, walk, jump, crouch/block, attack-startup/active/recovery, hitstun, blockstun, KO, win pose), transitions, hit resolution order (who hits first when both attack, block rules, chip damage, cross-up/face direction, corner push), hit-stop frames, screen-shake decay, meter rules (build on hit/taking hit/block, special costs 50).
3. Round flow: intro ("ROUND 1 — FIGHT!"), timer countdown, KO slow-mo, round-win pips, match-win screen, rematch key/click. Timer expiry = higher HP wins the round.
4. Deterministic autopilot design for the 4 shots: how each shot's scripted inputs (per-fighter move schedule + seeded RNG decisions) produce: (a) cover — title screen with both fighters posed mid-clash behind the title, (b) mid-fight — round 1, both ~55-70% HP, a kick landing with sparks + damage number, (c) special — P1 special firing at full meter with big effect, P2 blocking or being launched, (d) KO-win — final round, KO banner, loser down, winner victory pose, "KIRA WINS" style banner. Give the step counts / HP targets each shot should aim for and how to make them robust (e.g. steer HP by choosing the step count, clamp the frame so the decisive hit lands on the captured frame).
5. Render layering for screenshot legibility: arena background (parallax, original — e.g. dusk rooftop / storm temple), HUD layout with exact pixel boxes at 1280x720 (health bar positions/sizes, timer circle, names, round pips, meter bars, control hints), fighter drawing approach (vector-drawn humanoid with limbs as capsules, squash/stretch, facing flip), particle system (sparks, dust, KO burst), damage numbers, banners. What must be visible in each shot.
6. Pseudocode (not full code) for: hit-box vs hurt-box resolution per frame, the fixed-step loop with hit-stop freeze, the shot stager, and the WebAudio synth functions (punch thump, kick whoosh, block clink, special charge, KO boom, round bell) as oscillator/noise recipes.
7. Top 5 risks that would make this lose pairwise to another fighting game in screenshots, and the concrete countermeasure for each.

Keep the answer dense and concrete. Numbers, tables, pixel boxes, frame counts.
