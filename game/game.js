// SEVEN THINGS THE CAT MOVED — painterly spot-the-difference.
// Two panels show one generated painting; seven real objects in it were
// transformed on one side (clone-covered, hue-shifted, shifted, scaled,
// flipped). Chain finds for a combo multiplier, or spend a lantern to glow
// over one quarter of the room at the cost of the chain and the third star.
'use strict';
const L = window.CatLogic;
const $ = id => document.getElementById(id);
const PW = 612, PH = 378;                 // panel CSS size
const CW = 1224, CH = 756;                // panel canvas size (2x)
const CROP_TOP = 0.03125, CROP_FRAC = 0.9375; // image -> panel vertical crop
const mapY = y => (y - CROP_TOP) / CROP_FRAC;
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
const SEED = parseInt(params.get('seed') || '7', 10);

const state = {
  scene: 0, round: null, found: [], foundAt: [], points: [],
  score: 0, combo: 1, chain: 0, lastFind: -99, mistakes: 0,
  lanterns: 3, lanternUsed: 0, lanternUntil: 0, lanternQuad: -1,
  mode: 'timed', timeLeft: 150, started: 0, elapsed: 0, playing: false,
  muted: false, lens: false, mouse: null, cursor: { x: 306, y: 189, panel: 1 },
  fx: [], floats: [], wrong: null, shakeUntil: 0, over: false
};
const images = L.SCENES.map(s => { const im = new Image(); im.src = s.img; return im; });
let baseL = null, baseR = null; // pre-rendered panels with differences baked in

// ---------- audio: small procedural WebAudio, no assets ----------
let AC = null;
function tone(f, t0, dur, type, gain) {
  if (state.muted) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(gain || 0.12, AC.currentTime + t0);
    g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + t0 + dur);
    o.connect(g).connect(AC.destination);
    o.start(AC.currentTime + t0); o.stop(AC.currentTime + t0 + dur + 0.02);
  } catch (e) { /* audio is decoration */ }
}
const sfx = {
  find: c => { const b = 523 * Math.pow(1.059, Math.min(c, 8)); tone(b, 0, .35, 'sine', .14); tone(b * 1.5, .07, .4, 'sine', .1); tone(b * 2, .14, .45, 'triangle', .07); },
  wrong: () => tone(146, 0, .3, 'triangle', .1),
  lantern: () => { tone(392, 0, .5, 'sine', .08); tone(587, .12, .6, 'sine', .07); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * .13, .6, 'triangle', .11)),
  purr: () => tone(98, 0, .8, 'sine', .05)
};

// ---------- painting the panels ----------
function panelXY(x, y) { return [x * CW, mapY(y) * CH]; }

// Feathered circular patch lifted from the painting itself.
function patch(ctx, img, sx, sy, sr, dx, dy, dr, filter, flip) {
  const d = Math.ceil(dr * 2);
  const off = document.createElement('canvas'); off.width = off.height = d;
  const o = off.getContext('2d');
  o.save();
  if (flip) { o.translate(d, 0); o.scale(-1, 1); }
  if (filter) o.filter = filter;
  // source rect in image pixels, mapped from normalised coords
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const scx = sx * iw, scy = sy * ih, scr = sr * iw;
  o.drawImage(img, scx - scr, scy - scr, scr * 2, scr * 2, 0, 0, d, d);
  o.restore();
  const g = o.createRadialGradient(dr, dr, dr * 0.42, dr, dr, dr);
  g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.68, 'rgba(0,0,0,0.92)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  o.globalCompositeOperation = 'destination-in';
  o.fillStyle = g; o.fillRect(0, 0, d, d);
  ctx.drawImage(off, dx - dr, dy - dr);
}
function cover(ctx, img, d) {
  // Clone neighbouring paint over the object, mirrored, so the room closes
  // over the gap the way a painter would repaint it.
  const [cx, cy] = panelXY(d.x, d.y);
  const off = d.dir * d.r * 2.3;
  const sx = Math.min(0.94, Math.max(0.06, d.x + off));
  patch(ctx, img, sx, d.y, d.r * 1.05, cx, cy, d.r * CW * 1.05, 'brightness(1.06) saturate(0.94)', true);
}
function applyDiff(ctx, img, d, side) {
  const [cx, cy] = panelXY(d.x, d.y);
  const rp = d.r * CW;
  if (d.type === 'added') { if (side === 'L') cover(ctx, img, d); return; }
  if (side === 'L') return;
  if (d.type === 'gone') cover(ctx, img, d);
  // Desaturate and hold lightness: the recoloured object should read as a
  // different real object in the same painting, never a neon tell.
  else if (d.type === 'color') patch(ctx, img, d.x, d.y, d.r * 0.86, cx, cy, rp * 0.86, `hue-rotate(${d.hue}deg) saturate(0.82) brightness(1.0)`, false);
  else if (d.type === 'variant') patch(ctx, img, d.x, d.y, d.r, cx, cy, rp, 'saturate(1.25)', true);
  else if (d.type === 'size') patch(ctx, img, d.x, d.y, d.r, cx, cy, rp * (d.dir > 0 ? 1.5 : 0.58), 'saturate(1.15)', false);
  else if (d.type === 'move') {
    cover(ctx, img, d);
    const nx = Math.min(0.93, Math.max(0.07, d.x + d.dir * d.r * 2.1));
    const [mx, my] = panelXY(nx, d.y);
    patch(ctx, img, d.x, d.y, d.r, mx, my, rp, null, false);
    d.movedX = nx; // clicking either the gap or the moved object counts
  }
}
function renderBase(side) {
  const img = images[state.scene];
  const c = document.createElement('canvas'); c.width = CW; c.height = CH;
  const ctx = c.getContext('2d');
  const iw = img.naturalWidth, ih = img.naturalHeight;
  ctx.drawImage(img, 0, CROP_TOP * ih, iw, CROP_FRAC * ih, 0, 0, CW, CH);
  state.round.diffs.forEach(d => applyDiff(ctx, img, d, side));
  // One warm glaze + identical grain on both panels: one painting, one light.
  const vg = ctx.createRadialGradient(CW / 2, CH * 0.42, CH * 0.3, CW / 2, CH / 2, CW * 0.72);
  vg.addColorStop(0, 'rgba(255,214,150,0.05)'); vg.addColorStop(1, 'rgba(84,44,18,0.16)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, CW, CH);
  const rand = L.rng(4242);
  ctx.fillStyle = 'rgba(60,36,16,0.05)';
  for (let i = 0; i < 2600; i++) ctx.fillRect(rand() * CW, rand() * CH, 2, 2);
  ctx.fillStyle = 'rgba(255,246,220,0.05)';
  for (let i = 0; i < 1800; i++) ctx.fillRect(rand() * CW, rand() * CH, 2, 2);
  return c;
}

// ---------- round flow ----------
function startRound(sceneIdx, seed) {
  state.scene = sceneIdx;
  state.round = L.makeRound(sceneIdx, seed);
  state.found = state.round.diffs.map(() => false);
  state.foundAt = state.round.diffs.map(() => 0);
  state.points = state.round.diffs.map(() => 0);
  state.score = 0; state.combo = 1; state.chain = 0; state.lastFind = -99;
  state.mistakes = 0; state.lanterns = 3; state.lanternUsed = 0;
  state.lanternUntil = 0; state.fx = []; state.floats = []; state.wrong = null;
  state.timeLeft = L.SCENES[sceneIdx].time; state.elapsed = 0;
  state.playing = true; state.over = false;
  baseL = renderBase('L'); baseR = renderBase('R');
  $('sceneName').innerHTML = L.SCENES[sceneIdx].title +
    `<small>Room ${sceneIdx + 1} of 3 · seed ${seed}</small>`;
  $('menuOv').classList.remove('show'); $('endOv').classList.remove('show');
  syncHud();
}
function leftCount() { return state.found.filter(f => !f).length; }
function syncHud() {
  $('leftNum').textContent = leftCount();
  $('score').innerHTML = state.score + '<small>SCORE</small>';
  $('combo').innerHTML = (state.combo > 1 ? '🔥 COMBO ×' + state.combo : 'COMBO ×1') +
    '<small>' + (state.combo > 1 ? 'keep the chain alive' : 'chain finds to multiply') + '</small>';
  $('lanternBtn').textContent = 'Lantern ×' + state.lanterns;
  $('lanternBtn').disabled = state.lanterns <= 0 || !state.playing;
  const paws = $('paws'); paws.innerHTML = '';
  state.found.forEach(f => {
    const s = document.createElement('span');
    s.className = 'paw' + (f ? ' on' : '');
    s.innerHTML = pawSvg(f ? '#BC5215' : '#878580');
    paws.appendChild(s);
  });
  const total = L.SCENES[state.scene].time;
  const frac = state.mode === 'timed' ? Math.max(0, state.timeLeft / total) : 1;
  $('timerFill').style.width = (frac * 100) + '%';
  $('timerFill').className = state.mode === 'timed' && state.timeLeft < 25 ? 'low' : '';
  $('timerTxt').textContent = state.mode === 'timed'
    ? fmt(Math.max(0, state.timeLeft)) + ' — before opening'
    : 'Relaxed — no clock, just the cat';
}
function pawSvg(color) {
  return `<svg viewBox="0 0 100 100" width="19" height="19"><g fill="${color}">
    <ellipse cx="50" cy="66" rx="24" ry="19"/><ellipse cx="20" cy="44" rx="10" ry="14" transform="rotate(-18 20 44)"/>
    <ellipse cx="40" cy="32" rx="10" ry="15" transform="rotate(-6 40 32)"/>
    <ellipse cx="61" cy="32" rx="10" ry="15" transform="rotate(6 61 32)"/>
    <ellipse cx="81" cy="44" rx="10" ry="14" transform="rotate(18 81 44)"/></g></svg>`;
}
function fmt(s) { s = Math.ceil(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

function clickAt(panel, px, py) {
  if (!state.playing || state.over) return;
  const diffs = state.round.diffs;
  // Nearest centre wins, so overlapping tolerance discs never steal a click
  // meant for the closer difference.
  let best = -1, bestDist = 1e9;
  for (let i = 0; i < diffs.length; i++) {
    const d = diffs[i];
    const spots = [{ x: d.x, y: d.y }];
    if (d.type === 'move' && d.movedX) spots.push({ x: d.movedX, y: d.y });
    spots.forEach(s => {
      if (!L.isHit({ x: s.x, y: s.y, r: d.r }, px, py, PW, PH, mapY)) return;
      const dist = Math.hypot(px - s.x * PW, py - mapY(s.y) * PH);
      if (dist < bestDist) { bestDist = dist; best = i; }
    });
  }
  if (best >= 0) {
    if (state.found[best]) { $('footMsg').textContent = 'Already restored — the cat approves.'; return; }
    findDiff(best);
    return;
  }
  // Wrong: information, not just punishment — a warm/cold ring.
  state.mistakes++;
  const warm = L.warmth(state.round, state.found, px, py, PW, PH, mapY);
  state.wrong = { panel, x: px, y: py, warm, until: performance.now() + 1400 };
  state.combo = 1; state.chain = 0;
  if (state.mode === 'timed') state.timeLeft = Math.max(0, state.timeLeft - 5);
  state.shakeUntil = performance.now() + 260;
  $('footMsg').textContent = warm < 0.25 ? 'Burning warm — it is right there.'
    : warm < 0.55 ? 'Warm… closer than you think.' : 'Cold. The cat moved nothing there.';
  sfx.wrong(); syncHud();
}
function findDiff(i, silent) {
  const d = state.round.diffs[i];
  state.found[i] = true; state.foundAt[i] = state.elapsed;
  const quick = state.elapsed - state.lastFind <= 12;
  state.chain = quick ? state.chain + 1 : 1;
  state.combo = Math.min(8, state.chain);
  state.lastFind = state.elapsed;
  const pts = 100 * state.combo;
  state.points[i] = pts; state.score += pts;
  const [cx, cy] = [d.x * PW, mapY(d.y) * PH];
  for (let p = 0; p < 16; p++) {
    const a = (p / 16) * Math.PI * 2, sp = 34 + (p % 5) * 13;
    state.fx.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 22,
      born: performance.now(), life: 750, hue: p % 3 });
  }
  state.floats.push({ x: cx, y: cy - 26, text: '+' + pts + (state.combo > 1 ? '  ×' + state.combo : ''),
    born: performance.now() });
  $('combo').classList.remove('hot'); void $('combo').offsetWidth; $('combo').classList.add('hot');
  $('footMsg').textContent = 'Restored: the ' + d.name + ' (' + d.type + '). ' + leftCount() + ' to go.';
  if (!silent) sfx.find(state.combo);
  syncHud();
  if (leftCount() === 0) finish(true);
}
function useLantern() {
  if (!state.playing || state.lanterns <= 0 || state.over) return;
  const idx = state.round.diffs.findIndex((d, i) => !state.found[i]);
  if (idx < 0) return;
  const d = state.round.diffs[idx];
  state.lanternQuad = (mapY(d.y) > 0.5 ? 2 : 0) + (d.x > 0.5 ? 1 : 0);
  state.lanterns--; state.lanternUsed++;
  state.combo = 1; state.chain = 0; // the price of certainty
  state.lanternUntil = performance.now() + 4200;
  $('footMsg').textContent = 'Lantern lit over one quarter — combo reset, third star gone.';
  sfx.lantern(); syncHud();
}
function stars() {
  if (leftCount() > 0) return 0;
  let s = 3;
  if (state.lanternUsed > 0) s = Math.min(s, 2);
  if (state.mistakes > 2) s = Math.min(s, 2);
  if (state.mistakes > 6) s = 1;
  if (state.mode === 'timed' && state.timeLeft < L.SCENES[state.scene].time * 0.12) s = Math.min(s, 2);
  return s;
}
function finish(won) {
  state.over = true; state.playing = false;
  if (won && state.mode === 'timed') state.score += Math.round(state.timeLeft) * 5;
  const st = stars();
  try {
    const key = 'cat-moved-stars';
    const saved = JSON.parse(localStorage.getItem(key) || '[0,0,0]');
    saved[state.scene] = Math.max(saved[state.scene] || 0, st);
    localStorage.setItem(key, JSON.stringify(saved));
  } catch (e) { /* private mode */ }
  const rows = state.round.diffs.map((d, i) => {
    const prev = i === 0 ? 0 : Math.max(...state.foundAt.slice(0, i).filter(v => v > 0), 0);
    const took = state.found[i] ? Math.max(1, Math.round(state.foundAt[i] - prev)) : '—';
    return `<tr><td>${state.found[i] ? '🐾' : '·'} the ${d.name}</td><td>${d.type}</td>
      <td class="n">${took}${state.found[i] ? 's' : ''}</td><td class="n">${state.points[i] || '—'}</td></tr>`;
  }).join('');
  $('endCard').innerHTML = `
    <h2>${won ? 'Room restored <i>before opening</i>' : 'Opening time — <i>the cat wins</i>'}</h2>
    <div class="stars">${'★'.repeat(st)}<span class="off">${'★'.repeat(3 - st)}</span></div>
    <p>${L.SCENES[state.scene].title} · ${7 - leftCount()}/7 found · ${state.mistakes} wrong clicks ·
       ${state.lanternUsed} lantern${state.lanternUsed === 1 ? '' : 's'} · ${fmt(state.elapsed)} searching</p>
    <table><tr><th>What the cat moved</th><th>How</th><th class="n">Took</th><th class="n">Points</th></tr>
    ${rows}<tr class="totalRow"><td colspan="3">Total${won && state.mode === 'timed' ? ' (incl. time bonus)' : ''}</td>
    <td class="n">${state.score}</td></tr></table>
    <div style="display:flex;gap:10px;justify-content:center">
      <button onclick="window.__again()">Play this room again</button>
      ${state.scene < 2 ? `<button class="primary" onclick="window.__next()">Next room →</button>`
        : `<button class="primary" onclick="window.__menu()">All three rooms restored 🐾</button>`}
    </div>`;
  $('endOv').classList.add('show');
  if (won) { sfx.win(); sfx.purr(); }
  syncHud();
}
window.__again = () => startRound(state.scene, SEED + Math.floor(Math.random() * 900) + 1);
window.__next = () => startRound(state.scene + 1, SEED);
window.__menu = () => { $('endOv').classList.remove('show'); buildMenu(); $('menuOv').classList.add('show'); };

// ---------- drawing overlays ----------
function ring(ctx, x, y, r, t) {
  ctx.save();
  ctx.strokeStyle = '#D0A215'; ctx.lineWidth = 5;
  ctx.shadowColor = 'rgba(16,15,15,.55)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = '#FFFCF0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function drawPanel(cv, base, side, now) {
  const ctx = cv.getContext('2d');
  ctx.clearRect(0, 0, CW, CH);
  if (base) ctx.drawImage(base, 0, 0);
  const S = 2; // canvas px per CSS px
  // lantern: dim everything but one quarter, warm glow inside it
  if (now < state.lanternUntil && state.lanternQuad >= 0) {
    const qx = (state.lanternQuad % 2) * CW / 2, qy = Math.floor(state.lanternQuad / 2) * CH / 2;
    ctx.fillStyle = 'rgba(24,16,40,0.52)';
    ctx.fillRect(0, 0, CW, qy); ctx.fillRect(0, qy + CH / 2, CW, CH / 2);
    ctx.fillRect(0, qy, qx, CH / 2); ctx.fillRect(qx + CW / 2, qy, CW / 2, CH / 2);
    const g = ctx.createRadialGradient(qx + CW / 4, qy + CH / 4, 40, qx + CW / 4, qy + CH / 4, CW * 0.42);
    g.addColorStop(0, 'rgba(255,196,86,0.34)'); g.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = g; ctx.fillRect(qx, qy, CW / 2, CH / 2);
    ctx.strokeStyle = '#D0A215'; ctx.lineWidth = 4; ctx.setLineDash([14, 10]);
    ctx.strokeRect(qx + 6, qy + 6, CW / 2 - 12, CH / 2 - 12); ctx.setLineDash([]);
  }
  // found rings on both panels
  state.round.diffs.forEach((d, i) => {
    if (!state.found[i]) return;
    const x = d.x * CW, y = mapY(d.y) * CH;
    const r = Math.max(d.r * CW * 1.18, 46);
    const age = state.fx.length ? 1 : 1;
    ring(ctx, x, y, r, now);
    if (d.type === 'move' && d.movedX) ring(ctx, d.movedX * CW, y, r, now);
  });
  // bloom particles + floating score (both panels, synchronised)
  state.fx = state.fx.filter(p => now - p.born < p.life);
  state.fx.forEach(p => {
    const t = (now - p.born) / 1000, k = 1 - (now - p.born) / p.life;
    const x = (p.x + p.vx * t) * S, y = (p.y + p.vy * t + 60 * t * t) * S;
    ctx.fillStyle = ['#D0A215', '#BC5215', '#FFFCF0'][p.hue];
    ctx.globalAlpha = k;
    ctx.beginPath(); ctx.arc(x, y, 5.5 * k + 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  });
  state.floats = state.floats.filter(f => now - f.born < 1300);
  state.floats.forEach(f => {
    const t = (now - f.born) / 1300;
    ctx.font = '800 34px Poppins'; ctx.textAlign = 'center';
    ctx.globalAlpha = 1 - t * t;
    ctx.lineWidth = 6; ctx.strokeStyle = '#100F0F';
    const y = (f.y - t * 44) * S;
    ctx.strokeText(f.text, f.x * S, y);
    ctx.fillStyle = '#FFD75E'; ctx.fillText(f.text, f.x * S, y);
    ctx.globalAlpha = 1;
  });
  // wrong click: red X + warm/cold ring
  if (state.wrong && now < state.wrong.until && ((side === 'L') === (state.wrong.panel === 0))) {
    const w = state.wrong, x = w.x * S, y = w.y * S;
    const heat = 1 - w.warm;
    const col = `rgb(${Math.round(32 + heat * 200)},${Math.round(94 - heat * 46)},${Math.round(166 - heat * 140)})`;
    ctx.strokeStyle = col; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(x, y, 44 + heat * 26, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#AF3029'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 15, y - 15); ctx.lineTo(x + 15, y + 15);
    ctx.moveTo(x + 15, y - 15); ctx.lineTo(x - 15, y + 15); ctx.stroke();
    ctx.font = '800 25px Poppins'; ctx.textAlign = 'center';
    ctx.lineWidth = 5; ctx.strokeStyle = '#100F0F';
    const label = w.warm < 0.25 ? 'BURNING' : w.warm < 0.55 ? 'WARM' : 'COLD';
    ctx.strokeText(label, x, y - 62); ctx.fillStyle = '#FFFCF0'; ctx.fillText(label, x, y - 62);
  }
  // magnifier lens, mirrored on both panels
  if (state.lens && state.mouse) {
    const mx = state.mouse.x * S, my = state.mouse.y * S, R = 150, zoom = 1.9;
    ctx.save();
    ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.clip();
    if (base) ctx.drawImage(base, mx - R / zoom, my - R / zoom, (R * 2) / zoom, (R * 2) / zoom,
      mx - R, my - R, R * 2, R * 2);
    state.round.diffs.forEach((d, i) => {
      if (!state.found[i]) return;
      const lx = mx + (d.x * CW - mx) * zoom, ly = my + (mapY(d.y) * CH - my) * zoom;
      ring(ctx, lx, ly, Math.max(d.r * CW * 1.18, 46) * zoom, now);
    });
    ctx.restore();
    ctx.strokeStyle = '#8A5A12'; ctx.lineWidth = 11;
    ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#D0A215'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(mx, my, R - 8, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#5C3A0E'; ctx.lineWidth = 17; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mx + R * 0.72, my + R * 0.72);
    ctx.lineTo(mx + R * 1.22, my + R * 1.22); ctx.stroke();
  }
  // keyboard crosshair
  if (state.kb && ((side === 'L') === (state.cursor.panel === 0))) {
    const x = state.cursor.x * S, y = state.cursor.y * S;
    ctx.strokeStyle = '#FFFCF0'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#AF3029'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 44, y); ctx.lineTo(x - 16, y);
    ctx.moveTo(x + 16, y); ctx.lineTo(x + 44, y);
    ctx.moveTo(x, y - 44); ctx.lineTo(x, y - 16);
    ctx.moveTo(x, y + 16); ctx.lineTo(x, y + 44); ctx.stroke();
  }
}
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  if (state.playing && !state.over && !SHOT) {
    state.elapsed += dt;
    if (state.mode === 'timed') {
      state.timeLeft -= dt;
      if (state.timeLeft <= 0) { state.timeLeft = 0; syncHud(); finish(false); }
      else if (Math.floor(state.timeLeft) !== Math.floor(state.timeLeft + dt)) syncHud();
    }
    if (state.combo > 1 && state.elapsed - state.lastFind > 12) {
      state.combo = 1; state.chain = 0; syncHud();
    }
  }
  const sh = $('shake');
  if (now < state.shakeUntil) {
    const k = (state.shakeUntil - now) / 260;
    sh.style.transform = `translate(${Math.sin(now / 16) * 5 * k}px,0)`;
  } else sh.style.transform = '';
  if (state.round) {
    drawPanel($('cvL'), baseL, 'L', now);
    drawPanel($('cvR'), baseR, 'R', now);
  }
  requestAnimationFrame(frame);
}

// ---------- input ----------
function bindPanel(cv, panel) {
  cv.addEventListener('click', e => {
    const r = cv.getBoundingClientRect();
    clickAt(panel, (e.clientX - r.left) * PW / r.width, (e.clientY - r.top) * PH / r.height);
  });
  cv.addEventListener('mousemove', e => {
    const r = cv.getBoundingClientRect();
    state.mouse = { x: (e.clientX - r.left) * PW / r.width, y: (e.clientY - r.top) * PH / r.height, panel };
  });
}
bindPanel($('cvL'), 0); bindPanel($('cvR'), 1);
$('lanternBtn').onclick = useLantern;
$('lensBtn').onclick = () => { state.lens = !state.lens; if (!state.mouse) state.mouse = { x: 306, y: 189 }; };
$('modeBtn').onclick = () => {
  state.mode = state.mode === 'timed' ? 'relaxed' : 'timed';
  $('modeBtn').textContent = state.mode === 'timed' ? 'Timed' : 'Relaxed';
  startRound(state.scene, SEED);
};
$('muteBtn').onclick = () => { state.muted = !state.muted; $('muteBtn').textContent = state.muted ? 'Muted' : 'Sound on'; };
$('playBtn').onclick = () => startRound(0, SEED);
document.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'z') { state.lens = true; if (!state.mouse) state.mouse = { x: state.cursor.x, y: state.cursor.y }; }
  else if (k === 'l') useLantern();
  else if (k === 'm') $('muteBtn').click();
  else if (k === 'r') startRound(state.scene, SEED + Math.floor(Math.random() * 900) + 1);
  else if (['1', '2', '3'].includes(k)) startRound(+k - 1, SEED);
  else if (k.startsWith('arrow')) {
    e.preventDefault(); state.kb = true;
    const step = e.shiftKey ? 42 : 14;
    if (k === 'arrowleft') state.cursor.x -= step;
    if (k === 'arrowright') state.cursor.x += step;
    if (k === 'arrowup') state.cursor.y -= step;
    if (k === 'arrowdown') state.cursor.y += step;
    if (state.cursor.x < 0) { state.cursor.panel = 0; state.cursor.x = PW - 8; }
    if (state.cursor.x > PW) { state.cursor.panel = 1; state.cursor.x = 8; }
    state.cursor.y = Math.min(PH - 6, Math.max(6, state.cursor.y));
    state.mouse = { x: state.cursor.x, y: state.cursor.y };
  }
  else if (k === 'enter' && state.kb) clickAt(state.cursor.panel, state.cursor.x, state.cursor.y);
});
document.addEventListener('keyup', e => { if (e.key.toLowerCase() === 'z') state.lens = false; });
// cat blinks
setInterval(() => {
  const eyes = $('eyes'); if (!eyes) return;
  eyes.setAttribute('transform', 'translate(0 30) scale(1 0.12) translate(0 -30)');
  setTimeout(() => eyes.removeAttribute('transform'), 140);
}, 3400);

function buildMenu() {
  let saved = [0, 0, 0];
  try { saved = JSON.parse(localStorage.getItem('cat-moved-stars') || '[0,0,0]'); } catch (e) {}
  $('sceneBtns').innerHTML = L.SCENES.map((s, i) =>
    `<button class="sceneBtn" onclick="window.__pick(${i})"><img src="${s.img}" alt="">
     <span>${s.title}<small>Room ${i + 1} · 7 moved · ${'★'.repeat(saved[i] || 0)}${'☆'.repeat(3 - (saved[i] || 0))}</small></span></button>`).join('');
}
window.__pick = i => startRound(i, SEED);

// ---------- deterministic screenshot states ----------
function shotSetup(n) {
  if (n === 1) {
    startRound(0, SEED);
    state.elapsed = 38; state.timeLeft = 96;
    [0, 1, 3].forEach((i, k) => { state.elapsed = 14 + k * 9; findDiff(i, true); });
    state.elapsed = 38; state.combo = 5; state.chain = 5; state.score = 1450;
    state.points = state.points.map((p, i) => [200, 350, 0, 500, 0, 0, 0][i]);
    bloomAt(3); syncHud();
  } else if (n === 2) {
    startRound(1, SEED);
    state.elapsed = 52; state.timeLeft = 71;
    [0, 2].forEach((i, k) => { state.elapsed = 18 + k * 12; findDiff(i, true); });
    state.elapsed = 52; state.score = 620; state.combo = 1;
    useLantern();
    const d = state.round.diffs[4];
    const wx = Math.min(PW - 78, d.x * PW + 88), wy = Math.min(PH - 40, mapY(d.y) * PH + 54);
    state.wrong = { panel: 1, x: wx, y: wy, warm: 0.16, until: performance.now() + 99999 };
    state.mistakes = 1; syncHud();
  } else if (n === 3) {
    startRound(2, SEED);
    state.elapsed = 44; state.timeLeft = 58;
    [0, 1, 2, 4].forEach((i, k) => { state.elapsed = 10 + k * 8; findDiff(i, true); });
    state.elapsed = 44; state.combo = 6; state.chain = 6; state.score = 2100;
    const d = state.round.diffs.find((q, i) => !state.found[i] && mapY(q.y) > 0.3 && mapY(q.y) < 0.72) || state.round.diffs[5];
    state.mouse = { x: Math.min(PW - 86, Math.max(86, d.x * PW)), y: Math.min(PH - 86, Math.max(86, mapY(d.y) * PH)), panel: 1 };
    state.lens = true; bloomAt(4); syncHud();
  } else if (n === 4) {
    startRound(0, SEED);
    state.round.diffs.forEach((d, i) => {
      state.found[i] = true; state.foundAt[i] = 12 + i * 13 + (i % 3) * 4;
      state.points[i] = 100 * Math.min(6, i + 1);
    });
    state.elapsed = 94; state.timeLeft = 56; state.mistakes = 1;
    state.score = state.points.reduce((a, b) => a + b, 0) + 280;
    finish(true);
  }
}
function bloomAt(i) {
  const d = state.round.diffs[i];
  const cx = d.x * PW, cy = mapY(d.y) * PH;
  state.fx = [];
  for (let p = 0; p < 18; p++) {
    const a = (p / 18) * Math.PI * 2, sp = 40 + (p % 5) * 15;
    state.fx.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 22,
      born: performance.now() - 240, life: 1400, hue: p % 3 });
  }
  state.floats = [{ x: cx, y: cy - 30, text: '+' + (state.points[i] || 500) + '  ×' + state.combo,
    born: performance.now() - 200 }];
}

// Headless playthrough hook (?autotest=1): clicks a wrong spot, lights the
// lantern, then clicks every difference on alternating panels and reports
// the outcome in the DOM title for the verification script to read.
function autotest() {
  startRound(0, SEED);
  clickAt(1, 24, 24);                       // wrong click -> warm/cold + penalty
  const afterWrong = { mistakes: state.mistakes, warm: !!state.wrong };
  useLantern();
  const afterLantern = { lanterns: state.lanterns, quad: state.lanternQuad };
  state.round.diffs.forEach((d, i) => {
    state.elapsed += 6;
    clickAt(i % 2, d.x * PW, mapY(d.y) * PH);
  });
  document.title = 'AUTOTEST ' + JSON.stringify({
    wrong: afterWrong, lantern: afterLantern,
    found: 7 - leftCount(), over: state.over, score: state.score,
    stars: stars(), endShown: $('endOv').classList.contains('show')
  });
}

// boot once paintings are in
let loaded = 0;
images.forEach(im => {
  const done = () => {
    if (++loaded < images.length) return;
    buildMenu();
    if (params.get('autotest')) autotest();
    else if (SHOT) shotSetup(parseInt(SHOT, 10));
    else { startRound(0, SEED); $('menuOv').classList.add('show'); state.playing = false; }
    requestAnimationFrame(frame);
  };
  if (im.complete && im.naturalWidth) done();
  else { im.onload = done; im.onerror = done; }
});
