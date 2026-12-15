// SEVEN THINGS THE CAT MOVED — shared deterministic logic.
// Used by the browser game and by the Node verification scripts, so the
// answer table the player is judged against is the same object the tests
// re-derive independently. Coordinates are normalised to the source image
// (x: 0..1 across, y: 0..1 down, r: radius as a fraction of image width).
(function (root) {
  'use strict';

  // Each slot is a real painted object in the generated scene. A difference
  // is made by transforming that object's own patch on one panel (clone-cover,
  // hue shift, shift, scale, flip), never by pasting foreign clip-art, so the
  // two panels stay one painting.
  var SCENES = [
    {
      id: 'bookshop', title: 'The Bookshop Café', img: 'assets/bookshop.jpg',
      time: 150, subtle: 1,
      slots: [
        { name: 'wall clock', x: 0.425, y: 0.185, r: 0.040 },
        { name: 'green teapot', x: 0.258, y: 0.733, r: 0.040 },
        { name: 'terracotta teapot', x: 0.362, y: 0.735, r: 0.040 },
        { name: 'honey cake', x: 0.450, y: 0.633, r: 0.036 },
        { name: 'sleeping cat', x: 0.862, y: 0.832, r: 0.062 },
        { name: 'brass lamp', x: 0.265, y: 0.158, r: 0.034 },
        { name: 'bunting flag', x: 0.368, y: 0.070, r: 0.032 },
        { name: 'olive plant', x: 0.645, y: 0.638, r: 0.042 },
        { name: 'white teapot', x: 0.735, y: 0.643, r: 0.038 },
        { name: 'leaf picture', x: 0.440, y: 0.315, r: 0.036 },
        { name: 'shelf candle', x: 0.939, y: 0.502, r: 0.030 },
        { name: 'croissant plate', x: 0.270, y: 0.802, r: 0.040 },
        { name: 'lavender jar', x: 0.668, y: 0.875, r: 0.034 },
        { name: 'cactus pot', x: 0.963, y: 0.912, r: 0.034 },
        { name: 'green jars', x: 0.105, y: 0.455, r: 0.034 },
        { name: 'book stack', x: 0.762, y: 0.938, r: 0.040 }
      ]
    },
    {
      id: 'market', title: 'The Garden Market', img: 'assets/market.jpg',
      time: 135, subtle: 0.92,
      slots: [
        { name: 'hanging lantern', x: 0.150, y: 0.350, r: 0.036 },
        { name: 'orange crate', x: 0.138, y: 0.508, r: 0.052 },
        { name: 'sunflower head', x: 0.652, y: 0.428, r: 0.042 },
        { name: 'pink tulips', x: 0.855, y: 0.598, r: 0.050 },
        { name: 'honey jars', x: 0.465, y: 0.628, r: 0.044 },
        { name: 'watering can', x: 0.748, y: 0.798, r: 0.050 },
        { name: 'market cat', x: 0.855, y: 0.812, r: 0.050 },
        { name: 'lemon crate', x: 0.375, y: 0.498, r: 0.048 },
        { name: 'bread basket', x: 0.135, y: 0.812, r: 0.058 },
        { name: 'bunting flag', x: 0.293, y: 0.222, r: 0.032 },
        { name: 'butterfly', x: 0.828, y: 0.185, r: 0.028 },
        { name: 'herb pot', x: 0.455, y: 0.812, r: 0.040 },
        { name: 'ground lemons', x: 0.345, y: 0.912, r: 0.040 },
        { name: 'apple crate', x: 0.260, y: 0.498, r: 0.048 },
        { name: 'orange tulips', x: 0.755, y: 0.525, r: 0.046 },
        { name: 'stone wall flowers', x: 0.925, y: 0.655, r: 0.036 }
      ]
    },
    {
      id: 'bakery', title: 'The Harbour Bakery', img: 'assets/bakery.jpg',
      time: 120, subtle: 0.85,
      slots: [
        { name: 'sailboat', x: 0.745, y: 0.412, r: 0.040 },
        { name: 'seagull', x: 0.830, y: 0.558, r: 0.042 },
        { name: 'flour-sack cat', x: 0.790, y: 0.843, r: 0.056 },
        { name: 'cake dome', x: 0.175, y: 0.583, r: 0.044 },
        { name: 'copper lamp', x: 0.305, y: 0.103, r: 0.036 },
        { name: 'harbour painting', x: 0.460, y: 0.283, r: 0.046 },
        { name: 'counter candle', x: 0.280, y: 0.742, r: 0.034 },
        { name: 'croissant plate', x: 0.280, y: 0.848, r: 0.044 },
        { name: 'lavender vase', x: 0.590, y: 0.598, r: 0.040 },
        { name: 'bunting flag', x: 0.615, y: 0.112, r: 0.032 },
        { name: 'bread shelf', x: 0.065, y: 0.263, r: 0.044 },
        { name: 'spice jars', x: 0.375, y: 0.463, r: 0.042 },
        { name: 'window plant', x: 0.953, y: 0.543, r: 0.046 },
        { name: 'bread crate', x: 0.940, y: 0.798, r: 0.050 },
        { name: 'glass dome cake', x: 0.360, y: 0.618, r: 0.040 },
        { name: 'herb bundle', x: 0.545, y: 0.392, r: 0.036 }
      ]
    }
  ];

  var TYPES = ['gone', 'color', 'move', 'added', 'size', 'variant', 'gone'];

  // Deterministic RNG (mulberry32) — same seed, same seven moved things.
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Build one round: pick 7 distinct slots, assign a transformation type to
  // each, and record the answer table as we go (generation-side truth).
  function makeRound(sceneIdx, seed) {
    var scene = SCENES[sceneIdx];
    var rand = rng(seed * 7919 + sceneIdx * 104729 + 13);
    var order = scene.slots.map(function (_, i) { return i; });
    for (var i = order.length - 1; i > 0; i--) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
    var picked = order.slice(0, 7).sort(function (a, b) { return a - b; });
    var diffs = picked.map(function (slotIdx, k) {
      var s = scene.slots[slotIdx];
      return {
        slot: slotIdx, name: s.name, x: s.x, y: s.y,
        r: s.r * scene.subtle, type: TYPES[k % TYPES.length],
        // Warm-ward shift only, narrow band: a yellow sunflower becomes
        // orange-red, brass becomes copper, honey cake becomes berry.
        // A positive shift pushed warm objects into fluorescent green,
        // which leaked the answer by saturation instead of by looking.
        hue: -(30 + Math.floor(rand() * 18)),
        dir: rand() < 0.5 ? -1 : 1
      };
    });
    // Per-slot panel state: what each panel shows at that slot. This is the
    // rendered truth the independent checker re-reads.
    var left = {}, right = {};
    scene.slots.forEach(function (_, i) { left[i] = 'orig'; right[i] = 'orig'; });
    diffs.forEach(function (d) {
      if (d.type === 'added') left[d.slot] = 'covered';
      else right[d.slot] = d.type;
    });
    return { scene: sceneIdx, seed: seed, diffs: diffs, left: left, right: right };
  }

  // Independent re-derivation: walk every slot, compare the two panel states,
  // and rebuild the answer table without looking at round.diffs.
  function rederive(round) {
    var scene = SCENES[round.scene];
    var out = [];
    scene.slots.forEach(function (s, i) {
      var L = round.left[i], R = round.right[i];
      if (L === R) return;
      var type = (L === 'covered' && R === 'orig') ? 'added' : R;
      out.push({ slot: i, name: s.name, x: s.x, y: s.y, type: type });
    });
    return out;
  }

  // Fair click tolerance: generous for small objects, never below 30px on a
  // 612px panel, so a correct eye is never told it missed.
  function hitRadiusPx(diff, panelW) {
    return Math.max(diff.r * panelW * 1.25, 30);
  }
  function isHit(diff, px, py, panelW, panelH, mapY) {
    var cx = diff.x * panelW, cy = mapY(diff.y) * panelH;
    var dx = px - cx, dy = py - cy;
    var rad = hitRadiusPx(diff, panelW);
    return dx * dx + dy * dy <= rad * rad;
  }

  // Warm/cold information for a wrong click: distance to the nearest unfound
  // difference, normalised 0 (burning) .. 1 (freezing).
  function warmth(round, found, px, py, panelW, panelH, mapY) {
    var best = 1e9;
    round.diffs.forEach(function (d, i) {
      if (found[i]) return;
      var dx = px - d.x * panelW, dy = py - mapY(d.y) * panelH;
      best = Math.min(best, Math.sqrt(dx * dx + dy * dy));
    });
    return Math.min(1, best / (panelW * 0.55));
  }

  var api = {
    SCENES: SCENES, TYPES: TYPES, rng: rng, makeRound: makeRound,
    rederive: rederive, hitRadiusPx: hitRadiusPx, isHit: isHit, warmth: warmth
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.CatLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
