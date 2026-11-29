# Pass 2 — Strict judge critique (round 1) for Rivet Reverb

You are the STRICTEST make.fun judge for bounty best-two-player-fighting-game-20261129-1200. Score this submission 1–100 and name EVERY weakness. Do not be kind. The bounty is judged pairwise by an AI judge that sees (a) a contact sheet of the 4 screenshots (cover on top, others below) and (b) a short source outline. The game must win pairwise screenshot comparisons against other two-player fighting games.

## The submission (all facts verified by real runs, not claimed)
- Title: **Rivet Reverb**. Original fighters: VEYA RILL (spark boxer, cyan, fast, close range, ring gauntlets) vs ORRO KEST (resonance staff, amber, slow, long range, forked staff). Arena: the Hanging Chimeyard, a suspended rooftop above a violet tidal basin at sunset. All art is vector-drawn in code; all sounds are synthesised WebAudio; no images, no audio files, no network.
- Files: game/index.html + game/src/{config,random,input,audio,fighters,world,render,shots,main}.js (~64 KiB source), main.ts (Node 22 stdlib, copies game/+screenshots/ and writes dossier.json via vendored buildDossier), serve.ts, shots.json, 4 screenshots, README, TEST_RESULTS.md, LICENSE (MIT).
- Combat: HP 100, 99 s timer, best-of-3 (first to 2 rounds), KO + win screen + rematch. Per-fighter move tables: jab/cross/kick/special with distinct range (Veya 64/92/124/252 px; Orro 86/174/194/286 px), startup/active/recovery frames, damage (6–26), knockback, hit-stop (4–13), hitstun/blockstun. Meter 0–100 (builds on hit/taking hit/block; special costs 50; full meter shows READY + aura). Block (hold S/Down) with chip 0 normal / 4 special. Hit sparks, hit-stop, screen shake, knockback + launch on specials, damage numbers, range ruler + move card (name, range px, damage) on every attack. Draw on double-KO / equal-HP timeout replays the round.
- Controls: P1 A/D move, W jump, S block, F jab, G cross, H kick, J special. P2 arrows + , . / attacks + Right Shift special. Mouse: click Start / Rematch. R rematch, P pause, M mute.
- Screenshots (all REAL renders of the game's own code, 1280x720, seeded, staged through the real simulation with a scripted autopilot + assertions; every shot's expected HP was hit exactly):
  1. `1-cover.jpg` (85 KiB): title screen over a live simultaneous trade — Orro cross vs Veya kick, both connect the same frame, HP 88/88, damage numbers "12" + sparks, HUD visible.
  2. `2-mid-fight.jpg` (68 KiB): round 1, HP 67/60, timer 86, Veya's Heelfan kick landing with "12", move card "VEYA · Heelfan — 124 PX · 12 DMG".
  3. `3-special.jpg` (76 KiB): Veya's Rivet Bloom special (meter spent 100→50, Orro launched 37 px airborne, "22", pulse rings), HP 100/78, timer 64.
  4. `4-ko-win.jpg` (74 KiB): match end, round 3, HP 67/0, "VEYA WINS! 2 — 1", round pips 2 vs 1, loser lying flat, winner victory pose, Rematch button.
- Verified execution proof (TEST_RESULTS.md): all 9 game modules parse; all 4 shots stage in Node with exact HP/score assertions; headless Chromium (CDP) captured all 4 shots with 0 console errors and 0 failed requests; interactive CDP test (click Start, both players move + attack) landed a real hit (Orro kick 14 → Veya HP 86); main.ts run twice from clean copies → byte-identical output (dossier 469,723 bytes < 1.5 MiB cap; text 64,322 < 160 KiB cap; game 10 files / 63,601 bytes; screenshots each ≤ 256 KiB).
- Known limits (be honest about them, do not invent others): no online multiplayer (same-keyboard 2P only, per bounty); no AI opponent in live play (title screen idles; shots use scripted autopilot); no crouching attacks; one arena; no character select (2 fixed fighters).

## Your job
1. Score the submission 1–100 as a pairwise screenshot judge would, with the score FIRST.
2. List every weakness, ordered by how much it would cost pairwise wins: visual (silhouette readability, cover composition, HUD legibility, fighter size, effects), gameplay depth (moveset, balance, modes), originality, and anything that looks generic, unfinished, or misleading in the screenshots.
3. For each weakness give a CONCRETE fix the builder can apply in its own edits (file + change), and say which fixes matter most before the 01:00 WIB blind-round cutoff.
4. State your ceiling: what score is this architecture capable of, and what structural change (not polish) would be needed to go higher?
