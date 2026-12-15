# SEVEN THINGS THE CAT MOVED — 3 cozy rooms, 7 differences each

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261215-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/walterhayes1918-lab/best-spot-the-difference-game-20261215-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261215-0400/walterhayes1918-lab/best-spot-the-difference-game-20261215-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261215-0400)

Overnight, the shop cat rearranged seven things in every room. Compare
**last night** with **this morning** across three painterly rooms — a bookshop
café, a garden market, a harbour bakery — and click each change before opening.

**The choice:** trust your eyes and chain quick finds to grow a combo
multiplier (a wrong click breaks the chain and costs 5 seconds), or light the
lantern to glow over one quarter of the room — at the price of your combo and
the third star. Wrong clicks are never pure punishment: they glow warm or cold
by distance to the nearest thing the cat moved.

- 3 dense hand-painted-style rooms, 7 seeded differences each (gone / added /
  recolored / moved / resized / flipped), every difference a real object in
  the painting, transformed in place
- Combo multiplier, lantern hints, warm/cold rings, synchronised magnifier
  (hold Z), timed & relaxed modes, star ratings, per-difference settlement
  breakdown (what, how, how long, how many points)
- Keyboard + mouse (arrows + Enter), procedural WebAudio, progress saved
  locally, fully offline static files under `game/`

Play: serve `game/` with any static server and open `index.html`.
Verify: `node tools/verify.mjs` (dual-path answer check, 660 seeded rounds)
and `node tools/ablation.mjs` (removing combo+lantern+warm/cold separation).
Hand in: `MAKEFUN_OUTPUT_DIR=out node main.ts` writes `dossier.json`.

MIT licensed. Original art, code, sounds and names.
