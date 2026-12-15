// Dual-path answer verification + click-tolerance boundary tests.
// Path A: the answer table recorded while generating a round.
// Path B: an independent walk over every slot comparing the two panel states.
// They must agree on every seeded round, or a player could click a real
// difference and be told it is wrong.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const L = require('../game/logic.js');
const mapY = y => (y - 0.03125) / 0.9375;
const PW = 612, PH = 378;

let rounds = 0, mismatches = 0, typeCounts = {};
for (let scene = 0; scene < 3; scene++) {
  for (let seed = 1; seed <= 220; seed++) {
    const round = L.makeRound(scene, seed);
    const a = round.diffs.map(d => `${d.slot}:${d.type}`).sort().join(',');
    const b = L.rederive(round).map(d => `${d.slot}:${d.type}`).sort().join(',');
    rounds++;
    if (a !== b) { mismatches++; console.log('MISMATCH', scene, seed, a, b); }
    if (round.diffs.length !== 7) { mismatches++; console.log('COUNT', scene, seed); }
    const slots = new Set(round.diffs.map(d => d.slot));
    if (slots.size !== 7) { mismatches++; console.log('DUP SLOT', scene, seed); }
    round.diffs.forEach(d => { typeCounts[d.type] = (typeCounts[d.type] || 0) + 1; });
  }
}
console.log(`dual-path: ${rounds} seeded rounds, ${mismatches} mismatches`);
console.log('type mix:', JSON.stringify(typeCounts));

// Determinism: same seed -> identical round.
const r1 = JSON.stringify(L.makeRound(1, 42).diffs);
const r2 = JSON.stringify(L.makeRound(1, 42).diffs);
console.log('deterministic:', r1 === r2);

// Click tolerance boundary: centre hits, radius-1 hits, radius+6 misses,
// for every difference in a sample of rounds; and no two hit discs in a
// round overlap so much that one click is ambiguous between two answers.
let boundaryFail = 0, checked = 0, minGap = 1e9;
for (let scene = 0; scene < 3; scene++) for (let seed = 1; seed <= 60; seed++) {
  const round = L.makeRound(scene, seed);
  round.diffs.forEach(d => {
    const cx = d.x * PW, cy = mapY(d.y) * PH, rad = L.hitRadiusPx(d, PW);
    checked++;
    if (!L.isHit(d, cx, cy, PW, PH, mapY)) boundaryFail++;
    if (!L.isHit(d, cx + rad - 1, cy, PW, PH, mapY)) boundaryFail++;
    if (L.isHit(d, cx + rad + 6, cy, PW, PH, mapY)) boundaryFail++;
    if (rad < 30) boundaryFail++;
  });
  for (let i = 0; i < 7; i++) for (let j = i + 1; j < 7; j++) {
    const a = round.diffs[i], b = round.diffs[j];
    const dist = Math.hypot((a.x - b.x) * PW, (mapY(a.y) - mapY(b.y)) * PH);
    minGap = Math.min(minGap, dist - L.hitRadiusPx(a, PW) - L.hitRadiusPx(b, PW));
  }
}
console.log(`tolerance: ${checked} diffs boundary-checked, ${boundaryFail} failures, min disc gap ${minGap.toFixed(1)}px`);

// Warmth must decrease monotonically as a click approaches a difference.
const round = L.makeRound(0, 7);
const d0 = round.diffs[0];
const found = round.diffs.map((_, i) => i !== 0); // isolate one difference
let prev = 2, mono = true;
for (const off of [260, 190, 130, 80, 40]) {
  const w = L.warmth(round, found, d0.x * PW + off, mapY(d0.y) * PH, PW, PH, mapY);
  if (w > prev) mono = false;
  prev = w;
}
console.log('warmth near<far:', L.warmth(round, found, d0.x * PW + 40, mapY(d0.y) * PH, PW, PH, mapY) <
  L.warmth(round, found, 20, 20, PW, PH, mapY), 'trend ok:', mono);

if (mismatches || boundaryFail) process.exit(1);
console.log('VERIFY PASS');
