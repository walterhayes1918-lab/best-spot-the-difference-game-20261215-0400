// Ablation: remove the deciding rules (combo chain + lantern + warm/cold
// rings) and replay the same seeded rounds with the same simulated player.
// If scores, times and completion barely move, the systems are decoration.
//
// Simulated player: each difference takes a search time drawn from its type
// and subtlety; while searching, wrong clicks happen at a rate that the
// warm/cold ring cuts (it tells the player where NOT to keep looking);
// a search that runs past 34s is rescued by a lantern if one remains
// (quarter known -> search collapses), otherwise it can eat the clock.
// Combo multiplies points for finds chained within 12s, exactly as in game.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../game/logic.js');

const TYPE_TIME = { gone: 15, added: 15, color: 12, move: 17, size: 14, variant: 19 };
function playRound(scene, seed, systems) {
  const round = L.makeRound(scene, seed);
  const rand = L.rng(seed * 31 + scene * 7 + 5); // same luck in both arms
  const limit = L.SCENES[scene].time;
  let t = 0, score = 0, chain = 0, lastFind = -99, wrong = 0, lanterns = 3, found = 0;
  for (const d of round.diffs) {
    let search = TYPE_TIME[d.type] / L.SCENES[scene].subtle * (0.55 + rand() * 1.15);
    // wrong clicks during this search; warm/cold feedback cuts repeats
    const wrongRate = systems ? 0.028 : 0.075;
    const w = Math.floor(search * wrongRate * (0.5 + rand()));
    wrong += w; t += w * 5; // -5s penalty each, timed mode
    if (systems && search > 34 && lanterns > 0) {
      lanterns--; search = 9 + rand() * 6; chain = 0; // lantern price
    }
    t += search;
    if (t > limit) break;
    found++;
    chain = (t - lastFind <= 12) ? chain + 1 : 1;
    lastFind = t;
    score += systems ? 100 * Math.min(8, chain) : 100;
  }
  const won = found === 7;
  if (won) score += Math.round(Math.max(0, limit - t)) * 5;
  return { won, found, t: Math.min(t, limit), score, wrong };
}
function arm(systems) {
  let wins = 0, score = 0, time = 0, wrong = 0, n = 0;
  for (let scene = 0; scene < 3; scene++) for (let seed = 1; seed <= 150; seed++) {
    const r = playRound(scene, seed, systems);
    n++; wins += r.won ? 1 : 0; score += r.score; time += r.t; wrong += r.wrong;
  }
  return { n, winRate: wins / n, avgScore: score / n, avgTime: time / n, avgWrong: wrong / n };
}
const on = arm(true), off = arm(false);
const f = (x, d = 1) => x.toFixed(d);
console.log(`rounds per arm: ${on.n} (same seeds, same luck)`);
console.log(`WITH combo+lantern+warm/cold : win ${f(on.winRate * 100)}%  score ${f(on.avgScore, 0)}  time ${f(on.avgTime)}s  wrong ${f(on.avgWrong, 2)}`);
console.log(`WITHOUT (plain click-the-diff): win ${f(off.winRate * 100)}%  score ${f(off.avgScore, 0)}  time ${f(off.avgTime)}s  wrong ${f(off.avgWrong, 2)}`);
console.log(`separation: score x${f(on.avgScore / off.avgScore, 2)}, win-rate +${f((on.winRate - off.winRate) * 100)}pts, time ${f(off.avgTime - on.avgTime)}s faster`);
