'use strict';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');

const W = 800;
const H = 450;
const TRACK_X0 = 130;
const TRACK_X1 = 670;
const TOTAL_VOLTS = 12;
const WIPER_HALF_WIDTH = 0.012;

const COLORS = {
  cyan: '#35e0f0',
  amber: '#ffb020',
  red: '#ff4757'
};
const FONT_FAMILY = '"Trebuchet MS", "Segoe UI", sans-serif';

const LEVELS = window.CRYO_LEVELS;

const cfg = {
  prog: 0,
  bright: 100,
  sens: 100,
  muted: false,
  theme: 'auto',
  stars: {},
  bestTime: {}
};

try {
  Object.assign(cfg, JSON.parse(localStorage.getItem('g1253') || '{}'));
} catch (e) {}
if (!cfg.stars || typeof cfg.stars !== 'object') cfg.stars = {};
if (!cfg.bestTime || typeof cfg.bestTime !== 'object') cfg.bestTime = {};
if (!['auto', 'dark', 'light'].includes(cfg.theme)) cfg.theme = 'auto';

function saveConfig() {
  try {
    localStorage.setItem('g1253', JSON.stringify(cfg));
  } catch (e) {}
}

function applyBrightness() {
  canvas.style.filter = 'brightness(' + cfg.bright + '%)';
}

function applyTheme() {
  if (cfg.theme === 'auto') {
    document.documentElement.removeAttribute('data-theme');
  } else {
    document.documentElement.setAttribute('data-theme', cfg.theme);
  }
}

function syncMuteButton() {
  const mt = document.getElementById('mt');
  mt.textContent = 'Sound: ' + (cfg.muted ? 'off' : 'on');
  mt.setAttribute('aria-pressed', String(cfg.muted));
  window.CryoAudio.setMuted(cfg.muted);
}

function syncPauseButton() {
  const ps = document.getElementById('ps');
  ps.textContent = paused ? 'Resume' : 'Pause';
  ps.setAttribute('aria-pressed', String(paused));
}

let currentLevel = 0;
let screen = 'main';
let focusIndex = 0;
let uiItems = [];
let activeSlider = null;
let menuNote = '';
let paused = false;

let lanes = [];
let selectedLane = 0;
let elapsed = 0;
let holdTime = 0;
let integrity = 100;
let invulnTime = 0;
let timeLeft = 0;
let flashAlpha = 0;
const keys = {};
let isDragging = false;
let dragGoal = 0;
let spinAngle = 0;
let loseMsg = '';
let lastEarnedStars = 0;
let lastClearSeconds = 0;

const snow = Array.from({ length: 60 }, () => ({
  x: Math.random() * W,
  y: Math.random() * H,
  s: 0.3 + Math.random()
}));

const posToX = (p) => TRACK_X0 + p * (TRACK_X1 - TRACK_X0);

function go(nextScreen) {
  screen = nextScreen;
  focusIndex = 0;
  menuNote = '';
  paused = false;
  isDragging = false;
  syncPauseButton();
}

function startLevel(index) {
  currentLevel = index;
  const levelDef = LEVELS[index];
  lanes = levelDef.lanes.map((lane) => ({ ...lane, p: lane.start, wasAligned: false }));
  selectedLane = 0;
  elapsed = 0;
  holdTime = 0;
  integrity = 100;
  invulnTime = 0;
  timeLeft = levelDef.time;
  flashAlpha = 0;
  loseMsg = '';
  screen = 'play';
  paused = false;
  isDragging = false;
  syncPauseButton();
  window.CryoParticles.clear();
}

function getBarrierPhaseInfo(barrier, levelDef) {
  const [cyanDur, amberDur, redDur] = levelDef.cyc;
  const total = cyanDur + amberDur + redDur;
  const phaseTime = (elapsed + barrier.o) % total;
  if (phaseTime < cyanDur) {
    return { phase: 'cyan', remainingRatio: 1 - phaseTime / cyanDur };
  }
  if (phaseTime < cyanDur + amberDur) {
    return { phase: 'amber', remainingRatio: 1 - (phaseTime - cyanDur) / amberDur };
  }
  return { phase: 'red', remainingRatio: 1 - (phaseTime - cyanDur - amberDur) / redDur };
}

function getBarrierPhase(barrier, levelDef) {
  return getBarrierPhaseInfo(barrier, levelDef).phase;
}

function isCrackActive(crack, levelDef) {
  if (elapsed < levelDef.delay) return false;
  const [offDur, onDur] = levelDef.cc;
  const total = offDur + onDur;
  return (elapsed + crack.o) % total >= offDur;
}

function applyHit(damage, hitX, hitY, particleColor) {
  if (invulnTime > 0) return;
  integrity -= damage;
  invulnTime = 1;
  flashAlpha = 0.35;
  window.CryoAudio.playHit();
  if (typeof hitX === 'number' && typeof hitY === 'number') {
    window.CryoParticles.spawn(hitX, hitY, particleColor || '#ff4757', 16, 120);
  }
  if (integrity <= 0) {
    integrity = 0;
    screen = 'lose';
  }
}

function update(dt) {
  spinAngle += dt;
  window.CryoParticles.update(dt);
  if (screen !== 'play' || paused) return;

  const levelDef = LEVELS[currentLevel];
  elapsed += dt;
  invulnTime = Math.max(0, invulnTime - dt);
  flashAlpha = Math.max(0, flashAlpha - dt);

  if (levelDef.time) {
    timeLeft -= dt;
    if (timeLeft <= 0) {
      timeLeft = 0;
      screen = 'lose';
      loseMsg = 'Time ran out.';
    }
  }

  lanes.forEach((lane, idx) => {
    let dp = 0;
    if (idx === selectedLane) {
      const dir = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
      dp = dir * 0.4 * (cfg.sens / 100) * (keys.Shift ? 0.25 : 1) * dt;
      if (isDragging) {
        dp = Math.max(-0.9 * dt, Math.min(0.9 * dt, dragGoal - lane.p));
      }
    }

    const oldPos = lane.p;
    let nextPos = Math.max(0, Math.min(1, oldPos + dp));

    lane.bars.forEach((bar) => {
      if (getBarrierPhase(bar, levelDef) !== 'red') return;
      const minEdge = bar.p - bar.w / 2 - WIPER_HALF_WIDTH;
      const maxEdge = bar.p + bar.w / 2 + WIPER_HALF_WIDTH;
      if (nextPos > minEdge && nextPos < maxEdge) {
        if (oldPos <= minEdge) {
          nextPos = minEdge;
        } else if (oldPos >= maxEdge) {
          nextPos = maxEdge;
        } else {
          nextPos = oldPos - minEdge < maxEdge - oldPos ? minEdge : maxEdge;
          applyHit(12, posToX(nextPos), lane.y, '#ff4757');
        }
      }
    });

    lane.p = nextPos;

    lane.cr.forEach((crack) => {
      if (isCrackActive(crack, levelDef) && Math.abs(lane.p - crack.p) < 0.022) {
        applyHit(15, posToX(crack.p), lane.y, '#bfefff');
      }
    });

    const nowAligned = Math.abs(lane.p - lane.target) < lane.tol;
    if (nowAligned && !lane.wasAligned) {
      window.CryoAudio.playLockChime();
      window.CryoParticles.spawn(posToX(lane.p), lane.y - 24, '#5affaa', 12, 75);
    }
    lane.wasAligned = nowAligned;
  });

  if (screen === 'lose' && !loseMsg) {
    loseMsg = 'A frost fracture shattered the valve.';
  }

  const allAligned = lanes.every((lane) => Math.abs(lane.p - lane.target) < lane.tol);
  holdTime = allAligned ? holdTime + dt : Math.max(0, holdTime - dt * 2);

  if (screen === 'play' && holdTime >= levelDef.hold) {
    let stars = 1;
    if (integrity >= 70) stars = 2;
    if (integrity === 100 && (!levelDef.time || timeLeft >= levelDef.time * 0.45)) stars = 3;
    lastEarnedStars = stars;
    lastClearSeconds = elapsed;

    cfg.prog = Math.max(cfg.prog, currentLevel + 1);
    cfg.stars[currentLevel] = Math.max(cfg.stars[currentLevel] || 0, stars);
    const prevBest = cfg.bestTime[currentLevel];
    if (typeof prevBest !== 'number' || elapsed < prevBest) {
      cfg.bestTime[currentLevel] = Number(elapsed.toFixed(1));
    }
    saveConfig();
    screen = currentLevel === LEVELS.length - 1 ? 'done' : 'win';
    window.CryoAudio.playWinFanfare();
    lanes.forEach((lane) => {
      window.CryoParticles.spawn(posToX(lane.p), lane.y, '#5affaa', 18, 130);
    });
  }
}

function drawText(text, x, y, size, color, align) {
  ctx.font = size + 'px ' + FONT_FAMILY;
  ctx.fillStyle = color || '#e6f4fa';
  ctx.textAlign = align || 'left';
  ctx.fillText(text, x, y);
}

function drawRoundRect(x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
}

function drawMotor(cx, cy, volts, name, aligned) {
  ctx.save();
  ctx.translate(cx, cy);
  if (aligned) {
    ctx.shadowColor = '#5affaa';
    ctx.shadowBlur = 12;
  }
  drawRoundRect(-26, -26, 52, 52, 26, '#0e2735', aligned ? '#5affaa' : '#35e0f0');
  ctx.shadowBlur = 0;
  ctx.rotate(spinAngle * volts * 0.9);
  ctx.strokeStyle = aligned ? '#b6ffdc' : '#9fe8f2';
  ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -18);
    ctx.stroke();
  }
  ctx.restore();
  drawText(name + ' ' + volts.toFixed(1) + ' V', cx, cy + 46, 14, aligned ? '#5affaa' : '#e6f4fa', 'center');
}

/* Menu widgets */
function drawButton(label, cx, y, fn, w, h) {
  w = w || 260;
  h = h || 48;
  const focused = uiItems.length === focusIndex;
  uiItems.push({ x: cx - w / 2, y, w, h, fn });
  drawRoundRect(
    cx - w / 2,
    y,
    w,
    h,
    10,
    focused ? '#12485a' : '#0e2735',
    focused ? '#35e0f0' : '#3b6b80'
  );
  drawText(label, cx, y + h / 2 + 6, 19, '#e6f4fa', 'center');
}

function drawSlider(label, y, key, min, max, step, formatter) {
  const focused = uiItems.length === focusIndex;
  const val = cfg[key];
  const knobX = 380 + (240 * (val - min)) / (max - min);
  uiItems.push({ x: 140, y: y - 22, w: 520, h: 44, fn() {}, s: { key, min, max, step } });

  if (focused) drawRoundRect(140, y - 22, 520, 44, 10, null, '#35e0f0');
  drawText(label, 160, y + 6, 18);
  drawRoundRect(380, y - 5, 240, 10, 5, '#12303f');
  drawRoundRect(380, y - 5, knobX - 380, 10, 5, '#35e0f0');
  ctx.beginPath();
  ctx.arc(knobX, y, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#e6f4fa';
  ctx.fill();
  drawText(formatter(val), 640, y + 6, 16, '#9fe8f2');
}

function setSliderFromX(item, qx) {
  const s = item.s;
  const raw = s.min + (s.max - s.min) * Math.max(0, Math.min(1, (qx - 380) / 240));
  cfg[s.key] = Math.max(s.min, Math.min(s.max, Math.round(raw / s.step) * s.step));
  applyBrightness();
}

function drawLevelCard(idx, levelDef) {
  const twoRows = LEVELS.length > 3;
  const cols = 3;
  const row = twoRows ? Math.floor(idx / cols) : 0;
  const col = twoRows ? idx % cols : idx;
  const itemsInRow = twoRows
    ? row === 0
      ? Math.min(cols, LEVELS.length)
      : LEVELS.length - cols
    : LEVELS.length;

  const cardW = 226;
  const cardH = twoRows ? 128 : 195;
  const gapX = 20;
  const cx = W / 2 + (col - (itemsInRow - 1) / 2) * (cardW + gapX);
  const y = twoRows ? 92 + row * (cardH + 16) : 130;

  const locked = idx > cfg.prog;
  const focused = uiItems.length === focusIndex;

  uiItems.push({
    x: cx - cardW / 2,
    y,
    w: cardW,
    h: cardH,
    fn() {
      if (locked) {
        menuNote = 'Clear Level ' + idx + ' to unlock this vault.';
      } else {
        startLevel(idx);
      }
    }
  });

  drawRoundRect(
    cx - cardW / 2,
    y,
    cardW,
    cardH,
    14,
    focused ? '#12485a' : '#0e2735',
    focused ? '#35e0f0' : locked ? '#2a3f4d' : '#3b6b80'
  );

  ctx.globalAlpha = locked ? 0.45 : 1;
  drawText('Level ' + (idx + 1), cx, y + (twoRows ? 34 : 52), twoRows ? 22 : 26, '#e6f4fa', 'center');
  drawText(levelDef.name.split(': ')[1], cx, y + (twoRows ? 58 : 82), 14, '#9fe8f2', 'center');
  drawText(
    levelDef.lanes.length +
      (levelDef.lanes.length > 1 ? ' lanes' : ' lane') +
      (levelDef.time ? ', ' + levelDef.time + ' s limit' : ', no timer'),
    cx,
    y + (twoRows ? 80 : 108),
    13,
    '#8ea6b6',
    'center'
  );
  ctx.globalAlpha = 1;

  if (locked) {
    const lockY = y + (twoRows ? 92 : 140);
    drawRoundRect(cx - 12, lockY, 24, 18, 4, '#ffb020');
    ctx.strokeStyle = '#ffb020';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, lockY, 8, Math.PI, 0);
    ctx.stroke();
    if (!twoRows) drawText('Locked', cx, y + 178, 13, '#ffb020', 'center');
  } else {
    const earned = cfg.stars[idx] || 0;
    const best = cfg.bestTime[idx];
    if (earned > 0) {
      const starStr = '★'.repeat(earned) + '☆'.repeat(3 - earned);
      drawText(starStr, cx, y + (twoRows ? 100 : 148), 14, '#ffb020', 'center');
      drawText(
        typeof best === 'number' ? 'Best ' + best.toFixed(1) + ' s' : 'Cleared',
        cx,
        y + (twoRows ? 117 : 170),
        12,
        '#5affaa',
        'center'
      );
    } else {
      drawText(
        idx < cfg.prog ? 'Cleared. Play again' : 'Play',
        cx,
        y + (twoRows ? 110 : 168),
        14,
        '#5affaa',
        'center'
      );
    }
  }
}

function exitGame() {
  screen = 'exit';
  try {
    window.close();
  } catch (e) {}
}

function isMenuScreen(s) {
  return s === 'main' || s === 'levels' || s === 'settings' || s === 'guide';
}

function drawMenu() {
  uiItems = [];
  if (screen === 'main') {
    drawText('G1253', W / 2, 72, 15, '#8ea6b6', 'center');
    drawText('Cryo Potentiometer', W / 2, 114, 38, '#e6f4fa', 'center');
    drawButton('Play', W / 2, 152, () => go('levels'), 260, 44);
    drawButton('How to Play', W / 2, 206, () => go('guide'), 260, 44);
    drawButton('Settings', W / 2, 260, () => go('settings'), 260, 44);
    drawButton('Exit', W / 2, 314, exitGame, 260, 44);
  } else if (screen === 'guide') {
    drawText('How to Play', W / 2, 66, 28, '#e6f4fa', 'center');
    drawRoundRect(70, 88, 660, 260, 14, '#0e2735', '#3b6b80');
    const tips = [
      ['1. Split 12 V', 'Slide each wiper to balance Motor A + Motor B = 12 V in the green target zone.', '#5affaa'],
      ['2. Time Barriers', 'Cyan is safe to cross, blinking Amber warns of closure, Red blocks & damages (-12%).', '#ffb020'],
      ['3. Dodging Cracks', 'Dim frost fractures are dormant; glowing white fractures shatter integrity (-15%).', '#bfefff'],
      ['4. Hold to Lock', 'Keep every lane aligned simultaneously until the bottom Lock bar fills completely.', '#35e0f0'],
      ['5. Controls', 'Drag or A/D (Left/Right) to move, Shift for precision, Tab or Up/Down for lanes.', '#e6f4fa']
    ];
    tips.forEach((tip, i) => {
      const ty = 120 + i * 46;
      drawText(tip[0], 96, ty, 15, tip[2], 'left');
      drawText(tip[1], 96, ty + 18, 13, '#b8d0de', 'left');
    });
    drawButton('Back', W / 2, 368, () => go('main'), 160, 42);
  } else if (screen === 'levels') {
    const twoRows = LEVELS.length > 3;
    drawText('Select a vault', W / 2, twoRows ? 64 : 90, 28, '#e6f4fa', 'center');
    LEVELS.forEach((levelDef, idx) => drawLevelCard(idx, levelDef));
    drawButton('Back', W / 2, twoRows ? 378 : 365, () => go('main'), 160, 40);
  } else if (screen === 'settings') {
    drawText('Settings', W / 2, 66, 28, '#e6f4fa', 'center');
    drawSlider('Brightness', 124, 'bright', 50, 150, 5, (v) => v + '%');
    drawSlider('Key sensitivity', 176, 'sens', 50, 200, 10, (v) => v + '%');
    drawButton(
      'Theme: ' + cfg.theme,
      W / 2,
      216,
      () => {
        const order = ['auto', 'dark', 'light'];
        cfg.theme = order[(order.indexOf(cfg.theme) + 1) % order.length];
        applyTheme();
        saveConfig();
      },
      260,
      40
    );
    drawButton(
      'Sound: ' + (cfg.muted ? 'off' : 'on'),
      W / 2,
      264,
      () => {
        cfg.muted = !cfg.muted;
        syncMuteButton();
        saveConfig();
      },
      260,
      40
    );
    drawButton(
      'Reset progress',
      W / 2,
      312,
      () => {
        cfg.prog = 0;
        cfg.stars = {};
        cfg.bestTime = {};
        saveConfig();
        menuNote = 'Progress reset. Only Level 1 is unlocked.';
      },
      260,
      40
    );
    drawButton(
      'Back',
      W / 2,
      364,
      () => {
        saveConfig();
        go('main');
      },
      160,
      40
    );
  } else {
    drawText('Thanks for playing', W / 2, 200, 34, '#e6f4fa', 'center');
    drawText('You can close this tab or window now.', W / 2, 240, 16, '#9fe8f2', 'center');
    drawText('Tap or press any key for the main menu', W / 2, 290, 16, '#ffb020', 'center');
    return;
  }

  if (menuNote) {
    drawText(menuNote, W / 2, 420, 15, '#ffb020', 'center');
  } else {
    drawText('Arrows + Enter, or click / tap', W / 2, 425, 13, '#8ea6b6', 'center');
  }
  focusIndex = Math.min(focusIndex, uiItems.length - 1);
}

function drawGame() {
  const levelDef = LEVELS[currentLevel];
  const compact = lanes.length >= 3;
  const barHalfH = compact ? 34 : 44;
  const crackHalfH = compact ? 28 : 36;

  lanes.forEach((lane, idx) => {
    const y = lane.y;
    const voltsA = TOTAL_VOLTS * lane.p;
    const voltsB = TOTAL_VOLTS * (1 - lane.p);
    const aligned = Math.abs(lane.p - lane.target) < lane.tol;

    if (lanes.length > 1) {
      if (idx === selectedLane) {
        drawRoundRect(
          TRACK_X0 - 96,
          y - (compact ? 46 : 62),
          TRACK_X1 - TRACK_X0 + 192,
          compact ? 104 : 124,
          12,
          null,
          '#35e0f0'
        );
      }
      drawRoundRect(
        TRACK_X0 - 92,
        y - (compact ? 42 : 58),
        20,
        18,
        4,
        idx === selectedLane ? '#35e0f0' : '#12303f'
      );
      drawText(
        String(idx + 1),
        TRACK_X0 - 82,
        y - (compact ? 29 : 45),
        12,
        idx === selectedLane ? '#050d14' : '#8ea6b6',
        'center'
      );
    }

    drawRoundRect(TRACK_X0, y - 8, TRACK_X1 - TRACK_X0, 16, 8, '#12303f', '#3b6b80');

    const wiperPosX = posToX(lane.p);
    ctx.save();
    ctx.setLineDash([6, 10]);
    ctx.lineWidth = 2;
    ctx.strokeStyle = aligned ? 'rgba(90, 255, 170, 0.7)' : 'rgba(53, 224, 240, 0.55)';
    ctx.lineDashOffset = spinAngle * (16 + voltsA * 4);
    ctx.beginPath();
    ctx.moveTo(wiperPosX, y);
    ctx.lineTo(TRACK_X0, y);
    ctx.stroke();

    ctx.lineDashOffset = spinAngle * (16 + voltsB * 4);
    ctx.beginPath();
    ctx.moveTo(wiperPosX, y);
    ctx.lineTo(TRACK_X1, y);
    ctx.stroke();
    ctx.restore();

    drawRoundRect(
      posToX(lane.target - lane.tol),
      y - 14,
      posToX(lane.target + lane.tol) - posToX(lane.target - lane.tol),
      28,
      6,
      'rgba(90, 255, 170, 0.22)',
      '#5affaa'
    );

    ctx.strokeStyle = 'rgba(150, 210, 230, 0.25)';
    ctx.lineWidth = 1;
    for (let k = 0; k <= 20; k++) {
      const tickX = TRACK_X0 + (k * (TRACK_X1 - TRACK_X0)) / 20;
      ctx.beginPath();
      ctx.moveTo(tickX, y + 8);
      ctx.lineTo(tickX, y + (k % 5 ? 12 : 16));
      ctx.stroke();
    }

    lane.bars.forEach((bar) => {
      const { phase, remainingRatio } = getBarrierPhaseInfo(bar, levelDef);
      const visible = phase !== 'amber' || Math.floor(elapsed * 6) % 2;
      const barX = posToX(bar.p - bar.w / 2);
      const barW = posToX(bar.p + bar.w / 2) - barX;
      ctx.globalAlpha = phase === 'cyan' ? 0.4 : 1;
      if (visible) {
        drawRoundRect(barX, y - barHalfH, barW, barHalfH * 2, 5, COLORS[phase]);
      }
      ctx.globalAlpha = 1;
      if (phase === 'cyan') {
        drawRoundRect(barX, y - barHalfH, barW, barHalfH * 2, 5, null, COLORS.cyan);
      }
      drawRoundRect(barX, y - barHalfH - 6, barW * remainingRatio, 3, 1.5, COLORS[phase]);
    });

    lane.cr.forEach((crack) => {
      const active = isCrackActive(crack, levelDef);
      const cx = posToX(crack.p);
      ctx.strokeStyle = active ? '#ffffff' : 'rgba(200, 235, 250, 0.22)';
      ctx.lineWidth = active ? 3 : 1.5;
      ctx.shadowColor = '#bfefff';
      ctx.shadowBlur = active ? 14 : 0;
      ctx.beginPath();
      ctx.moveTo(cx, y - crackHalfH);
      ctx.lineTo(cx + 7, y - crackHalfH * 0.5);
      ctx.lineTo(cx - 6, y - 4);
      ctx.lineTo(cx + 6, y + crackHalfH * 0.4);
      ctx.lineTo(cx - 4, y + crackHalfH);
      ctx.stroke();
      ctx.shadowBlur = 0;
    });

    const wiperX = posToX(lane.p);
    ctx.strokeStyle = aligned ? '#5affaa' : '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(wiperX, y - (compact ? 26 : 30));
    ctx.lineTo(wiperX, y + 8);
    ctx.stroke();

    ctx.globalAlpha = invulnTime > 0 && Math.floor(elapsed * 14) % 2 ? 0.3 : 1;
    drawRoundRect(wiperX - 9, y - (compact ? 38 : 42), 18, 16, 4, aligned ? '#5affaa' : '#e6f4fa');
    ctx.globalAlpha = 1;

    drawMotor(TRACK_X0 - 60, y, voltsA, 'A', aligned);
    drawMotor(TRACK_X1 + 60, y, voltsB, 'B', aligned);
    drawText(
      'target A ' +
        (TOTAL_VOLTS * lane.target).toFixed(1) +
        ' V / B ' +
        (TOTAL_VOLTS * (1 - lane.target)).toFixed(1) +
        ' V  (±' +
        (TOTAL_VOLTS * lane.tol).toFixed(2) +
        ')',
      (TRACK_X0 + TRACK_X1) / 2,
      y + (compact ? 50 : 58),
      13,
      aligned ? '#5affaa' : '#8ea6b6',
      'center'
    );
  });

  drawText(levelDef.name, 16, 26, 17);
  drawRoundRect(16, 38, 170, 10, 5, '#12303f');
  drawRoundRect(16, 38, 1.7 * integrity, 10, 5, integrity > 35 ? '#35e0f0' : '#ff4757');
  drawText('Integrity ' + Math.round(integrity) + '%', 196, 48, 12, '#8ea6b6');

  if (levelDef.time) {
    drawText('Time ' + Math.ceil(timeLeft) + ' s', W - 16, 26, 17, timeLeft < 15 ? '#ff4757' : '#e6f4fa', 'right');
  }
  if (levelDef.delay && elapsed < levelDef.delay) {
    drawText(
      'Fractures wake in ' + Math.ceil(levelDef.delay - elapsed) + ' s: align first',
      W - 16,
      26,
      14,
      '#ffb020',
      'right'
    );
  }

  drawRoundRect(W / 2 - 150, H - 34, 300, 12, 6, '#12303f');
  drawRoundRect(W / 2 - 150, H - 34, 300 * Math.min(1, holdTime / levelDef.hold), 12, 6, '#5affaa');
  drawText('Lock ' + (holdTime > 0 ? 'holding' : 'align all motors'), W / 2, H - 42, 12, '#8ea6b6', 'center');

  if (flashAlpha > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, ' + flashAlpha + ')';
    ctx.fillRect(0, 0, W, H);
  }

  window.CryoParticles.draw(ctx);

  if (paused) {
    ctx.fillStyle = 'rgba(4, 9, 14, 0.8)';
    ctx.fillRect(0, 0, W, H);
    drawText('Paused', W / 2, 205, 32, '#e6f4fa', 'center');
    drawText('P or tap: resume   Esc: level menu', W / 2, 245, 16, '#9fe8f2', 'center');
  }

  if (screen !== 'play') {
    ctx.fillStyle = 'rgba(4, 9, 14, 0.82)';
    ctx.fillRect(0, 0, W, H);
    const messages = {
      win: ['Vault stabilized', 'Level ' + (currentLevel + 2) + ' unlocked. Space or tap: next level. Esc: levels'],
      lose: ['Valve failed', (loseMsg || 'Integrity depleted.') + ' Space or tap: retry. Esc: levels'],
      done: ['All vaults complete', 'Space or tap: level menu. R: replay from Level 1']
    }[screen];
    drawText(messages[0], W / 2, 185, 32, screen === 'lose' ? '#ff4757' : '#5affaa', 'center');
    if (screen === 'win' || screen === 'done') {
      const starStr = '★'.repeat(lastEarnedStars) + '☆'.repeat(3 - lastEarnedStars);
      drawText(
        starStr + '   Time: ' + lastClearSeconds.toFixed(1) + ' s   Integrity: ' + Math.round(integrity) + '%',
        W / 2,
        220,
        16,
        '#ffb020',
        'center'
      );
    }
    drawText(messages[1], W / 2, 255, 16, '#e6f4fa', 'center');
  }
}

function drawFrame() {
  ctx.clearRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#0a1d2a');
  grad.addColorStop(1, '#04090e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = 'rgba(220, 245, 255, 0.5)';
  snow.forEach((flake) => {
    flake.y = (flake.y + flake.s * 0.25) % H;
    ctx.fillRect(flake.x, flake.y, 1.6, 1.6);
  });

  if (screen === 'play' || screen === 'win' || screen === 'lose' || screen === 'done') {
    drawGame();
  } else {
    drawMenu();
  }
}

function handleAction() {
  if (paused) {
    paused = false;
    syncPauseButton();
    return;
  }
  if (screen === 'win') startLevel(currentLevel + 1);
  else if (screen === 'lose') startLevel(currentLevel);
  else if (screen === 'done') go('levels');
}

function restartLevel() {
  if (screen === 'play' || screen === 'win' || screen === 'lose' || screen === 'done') {
    startLevel(screen === 'done' ? 0 : currentLevel);
  }
}

function togglePause() {
  if (screen === 'play') {
    paused = !paused;
    syncPauseButton();
  }
}

addEventListener('keydown', (e) => {
  const k = e.key;
  keys[k] = true;
  keys[k.toLowerCase()] = true;

  if (screen === 'exit') {
    go('main');
    return;
  }

  if (isMenuScreen(screen)) {
    const item = uiItems[focusIndex];
    if (k === 'ArrowDown' || (k === 'ArrowRight' && screen !== 'settings')) {
      focusIndex = (focusIndex + 1) % uiItems.length;
    } else if (k === 'ArrowUp' || (k === 'ArrowLeft' && screen !== 'settings')) {
      focusIndex = (focusIndex - 1 + uiItems.length) % uiItems.length;
    } else if (screen === 'settings' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
      if (item && item.s) {
        const s = item.s;
        cfg[s.key] = Math.max(
          s.min,
          Math.min(s.max, cfg[s.key] + (k === 'ArrowRight' ? 1 : -1) * s.step)
        );
        applyBrightness();
        saveConfig();
      }
    } else if (k === 'Enter' || k === ' ') {
      if (item) {
        window.CryoAudio.playClick();
        item.fn();
      }
    } else if (k === 'Escape') {
      saveConfig();
      go('main');
    }
    if (k.startsWith('Arrow') || k === ' ') e.preventDefault();
    return;
  }

  if (k === 'r' || k === 'R') restartLevel();
  else if (k === 'Escape') {
    if (screen === 'play' && !paused) paused = true;
    else go('levels');
  } else if (k === 'p' || k === 'P') togglePause();
  else if (k === 'm' || k === 'M') document.getElementById('mt').click();
  else if (k === 'f' || k === 'F') document.getElementById('fs').click();
  else if (k === ' ' || k === 'Enter') {
    e.preventDefault();
    handleAction();
  } else if (screen === 'play' && (k === '1' || k === '2' || k === '3')) {
    const idx = Number(k) - 1;
    if (idx < lanes.length && idx !== selectedLane) {
      selectedLane = idx;
      window.CryoAudio.playLaneSwitch();
    }
  } else if (
    screen === 'play' &&
    (k === 'Tab' || k === 'ArrowDown' || k === 'ArrowUp' || k === 'w' || k === 's')
  ) {
    e.preventDefault();
    if (lanes.length > 1) {
      selectedLane = (selectedLane + 1) % lanes.length;
      window.CryoAudio.playLaneSwitch();
    }
  } else if (k.startsWith('Arrow')) {
    e.preventDefault();
  }
});

addEventListener('keyup', (e) => {
  keys[e.key] = false;
  keys[e.key.toLowerCase()] = false;
});

function getPointerCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) * W) / rect.width,
    y: ((e.clientY - rect.top) * H) / rect.height
  };
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.focus();
  const q = getPointerCoords(e);

  if (screen === 'exit') {
    go('main');
    return;
  }

  if (isMenuScreen(screen)) {
    const idx = uiItems.findIndex(
      (u) => q.x >= u.x && q.x <= u.x + u.w && q.y >= u.y && q.y <= u.y + u.h
    );
    if (idx >= 0) {
      focusIndex = idx;
      const item = uiItems[idx];
      if (item.s) {
        activeSlider = item;
        setSliderFromX(item, q.x);
        canvas.setPointerCapture(e.pointerId);
      } else {
        item.fn();
      }
    }
    return;
  }

  if (screen !== 'play' || paused) {
    handleAction();
    return;
  }

  let bestIdx = 0;
  let bestDist = 1e9;
  lanes.forEach((lane, idx) => {
    const dist = Math.abs(lane.y - q.y);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = idx;
    }
  });
  selectedLane = bestIdx;
  isDragging = true;
  dragGoal = Math.max(0, Math.min(1, (q.x - TRACK_X0) / (TRACK_X1 - TRACK_X0)));
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (activeSlider) {
    setSliderFromX(activeSlider, getPointerCoords(e).x);
    return;
  }
  if (isDragging) {
    dragGoal = Math.max(0, Math.min(1, (getPointerCoords(e).x - TRACK_X0) / (TRACK_X1 - TRACK_X0)));
  }
});

['pointerup', 'pointercancel'].forEach((evt) =>
  canvas.addEventListener(evt, () => {
    if (activeSlider) saveConfig();
    activeSlider = null;
    isDragging = false;
  })
);

document.getElementById('mn').onclick = () => go('main');
document.getElementById('rs').onclick = restartLevel;
document.getElementById('ps').onclick = togglePause;
document.getElementById('fs').onclick = () => {
  if (document.fullscreenElement) {
    document.exitFullscreen();
  } else if (canvas.requestFullscreen) {
    canvas.requestFullscreen();
  }
};
document.getElementById('mt').onclick = () => {
  cfg.muted = !cfg.muted;
  syncMuteButton();
  saveConfig();
};

document.addEventListener('visibilitychange', () => {
  if (document.hidden && screen === 'play') {
    paused = true;
    syncPauseButton();
  }
});

applyBrightness();
applyTheme();
syncMuteButton();

let lastFrameTime = performance.now();
(function loop(now) {
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  update(dt);
  drawFrame();
  requestAnimationFrame(loop);
})(lastFrameTime);
