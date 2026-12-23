/**
 * Kitty Tiptoe: Bridge Balance — Core Engine & Input Controller
 * - Desktop PC: Smooth Mouse Click-and-Hold / Drag (0px offset) + Keyboard (Arrows/WASD/Space/Shift)
 * - Mobile Web: Smooth Touch Drag with +55px upward visibility offset ONLY on touchscreens
 * - Zero AdMob, zero Android bridges, zero server calls (strictly localStorage)
 */
(function (global) {
  'use strict';

  const TOUCH_OFFSET_Y = 55; // Strictly applied ONLY for touch pointers, NEVER mouse cursors!

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const stageEl = document.getElementById('game-stage');

  // UI DOM References
  const ui = {
    hud: document.getElementById('hud'),
    hudBottom: document.getElementById('hud-bottom'),
    hudLevelBadge: document.getElementById('hud-level-badge'),
    hudLevelName: document.getElementById('hud-level-name'),
    hudProgressFill: document.getElementById('hud-progress-fill'),
    hudProgressPct: document.getElementById('hud-progress-pct'),
    hudFish: document.getElementById('hud-fish'),
    hudScore: document.getElementById('hud-score'),
    hudTip: document.getElementById('hud-tip-pill'),
    hudControls: document.getElementById('hud-controls-chip'),
    hudHazard: document.getElementById('hud-hazard-banner'),
    hudHazardIcon: document.getElementById('hud-hazard-icon'),
    hudHazardText: document.getElementById('hud-hazard-text'),
    iconSoundOn: document.getElementById('icon-sound-on'),
    iconSoundOff: document.getElementById('icon-sound-off'),

    screenMenu: document.getElementById('screen-menu'),
    screenLevels: document.getElementById('screen-levels'),
    screenPause: document.getElementById('screen-pause'),
    screenGameover: document.getElementById('screen-gameover'),
    screenVictory: document.getElementById('screen-victory'),

    inputUsername: document.getElementById('input-username'),
    menuStars: document.getElementById('menu-stars'),
    menuBest: document.getElementById('menu-best'),
    skinSelector: document.getElementById('skin-selector'),
    btnPlay: document.getElementById('btn-play'),
    btnPlayLabel: document.getElementById('btn-play-label'),
    btnOpenLevels: document.getElementById('btn-open-levels'),
    btnMenuMute: document.getElementById('btn-menu-mute'),

    btnCloseLevels: document.getElementById('btn-close-levels'),
    chapterTabs: document.getElementById('chapter-tabs'),
    chapterBanner: document.getElementById('chapter-banner'),
    levelsGrid: document.getElementById('levels-grid'),

    btnHudMenu: document.getElementById('btn-hud-menu'),
    btnHudMute: document.getElementById('btn-hud-mute'),
    btnHudPause: document.getElementById('btn-hud-pause'),

    pauseLevelInfo: document.getElementById('pause-level-info'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),
    btnPauseLevels: document.getElementById('btn-pause-levels'),
    btnPauseMenu: document.getElementById('btn-pause-menu'),

    gameoverTitle: document.getElementById('gameover-title'),
    gameoverReason: document.getElementById('gameover-reason'),
    goProgress: document.getElementById('go-progress'),
    goScore: document.getElementById('go-score'),
    btnFreeRevive: document.getElementById('btn-free-revive'),
    btnRetry: document.getElementById('btn-retry'),
    btnGoLevels: document.getElementById('btn-go-levels'),

    victoryStars: document.getElementById('victory-stars'),
    victoryTitle: document.getElementById('victory-title'),
    victorySub: document.getElementById('victory-sub'),
    vicScore: document.getElementById('vic-score'),
    vicFish: document.getElementById('vic-fish'),
    vicTime: document.getElementById('vic-time'),
    vicNewBest: document.getElementById('vic-new-best'),
    btnNextLevel: document.getElementById('btn-next-level'),
    btnVicReplay: document.getElementById('btn-vic-replay'),
    btnVicLevels: document.getElementById('btn-vic-levels')
  };

  // Core Game State
  const state = {
    viewW: 1280,
    viewH: 720,
    dpr: 1,
    phase: 'menu', // 'menu' | 'playing' | 'paused' | 'fallen' | 'victory'
    levelNum: 1,
    level: null,
    skin: KittyStorage.getActiveSkin(),
    time: 0,
    runTime: 0,
    cameraY: 0,

    // Environmental forces
    windForce: 0,
    windTarget: 0,
    windDir: 1,
    quakeTimer: 0,
    quakeWarning: 0,
    quakeActive: 0,
    shakeX: 0,
    shakeY: 0,

    // Progress & score
    score: 0,
    fishCollected: 0,
    checkpointReached: false,
    reviveUsed: false,
    reviveCooldownTimer: 0,
    checkpointBannerTimer: 0,
    fallReason: '',

    // Kitty physics state
    kitty: {
      x: 0,
      y: 28,
      vx: 0,
      vy: 0,
      balance: 0, // -1..+1
      stepPhase: 0,
      bracing: false,
      falling: false,
      fallTimer: 0,
      fallSpin: 0,
      nervousCooldown: 0
    },

    // Unified Input state
    inputMode: 'mouse', // 'mouse' | 'touch' | 'keyboard'
    pointerActive: false,
    pointerId: null,
    pointerScreenX: 0,
    pointerScreenY: 0,
    keys: {
      left: false,
      right: false,
      up: false,
      down: false,
      brace: false
    },

    // Scene props
    iceFloes: [],
    snowflakes: [],
    particles: [],
    selectedChapterTab: 1,

    getPlankCenterX: function (plank) {
      const lv = state.level;
      if (!lv) return plank.baseOffsetX;
      // Natural bridge suspension wave + wind push + quake jitter
      const bridgeMidFactor = Math.sin(((plank.index + 1) / (lv.plankCount + 1)) * Math.PI);
      const naturalSway = Math.sin(state.time * lv.swayFreq + plank.phase) * lv.swayAmp * (0.38 + 0.62 * bridgeMidFactor);
      const windBend = (state.windForce * 0.24) * bridgeMidFactor;
      const quakeJolt = state.quakeActive > 0
        ? Math.sin(state.time * 32 + plank.index * 1.3) * 14 * lv.quakeStrength * bridgeMidFactor
        : 0;
      return plank.baseOffsetX + naturalSway + windBend + quakeJolt;
    }
  };

  // ===================== RESPONSIVE CANVAS SIZING =====================
  function resizeCanvas() {
    const rect = stageEl.getBoundingClientRect();
    const cssW = Math.max(320, Math.round(rect.width));
    const cssH = Math.max(240, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Keep consistent logical world width feel across 16:9 desktop & mobile portrait
    const isLandscape = cssW >= cssH * 1.1;
    let logicalW, logicalH;
    if (isLandscape) {
      logicalH = 720;
      logicalW = Math.round(720 * (cssW / cssH));
    } else {
      logicalW = 460;
      logicalH = Math.round(460 * (cssH / cssW));
    }

    state.viewW = logicalW;
    state.viewH = logicalH;
    state.dpr = dpr;

    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    initSnowflakes();
  }

  function screenToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const nx = (clientX - rect.left) / Math.max(1, rect.width);
    const ny = (clientY - rect.top) / Math.max(1, rect.height);
    return {
      x: nx * state.viewW,
      y: ny * state.viewH,
      scaleY: state.viewH / Math.max(1, rect.height)
    };
  }

  // ===================== ENVIRONMENT PROPS =====================
  function initIceFloes() {
    state.iceFloes = [];
    const maxY = (state.level ? state.level.bridgeEndY : 1600) + 450;
    const count = 26;
    for (let i = 0; i < count; i++) {
      const r = 18 + Math.random() * 26;
      const sides = 5 + Math.floor(Math.random() * 3);
      const verts = [];
      for (let s = 0; s < sides; s++) {
        const ang = (s / sides) * Math.PI * 2;
        const rad = r * (0.72 + Math.random() * 0.45);
        verts.push({ x: Math.cos(ang) * rad, y: Math.sin(ang) * rad * 0.65 });
      }
      state.iceFloes.push({
        x: Math.random() * (state.viewW + 200) - 100,
        worldY: -150 + Math.random() * maxY,
        speed: 14 + Math.random() * 24,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.18,
        verts: verts
      });
    }
  }

  function initSnowflakes() {
    const count = state.level ? state.level.snowCount : 55;
    state.snowflakes = [];
    for (let i = 0; i < count; i++) {
      state.snowflakes.push({
        x: Math.random() * state.viewW,
        y: Math.random() * state.viewH,
        r: 1.4 + Math.random() * 2.6,
        vy: 34 + Math.random() * 68,
        vx: (Math.random() - 0.5) * 24,
        alpha: 0.32 + Math.random() * 0.58
      });
    }
  }

  function spawnParticles(x, y, count, opts) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (opts.speedMin || 25) + Math.random() * ((opts.speedMax || 110) - (opts.speedMin || 25));
      state.particles.push({
        x: x + (Math.random() - 0.5) * (opts.spread || 10),
        y: y + (Math.random() - 0.5) * (opts.spread || 10),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: (opts.sizeMin || 3) + Math.random() * ((opts.sizeMax || 6) - (opts.sizeMin || 3)),
        life: opts.life || 0.7,
        maxLife: opts.life || 0.7,
        color: Array.isArray(opts.color) ? opts.color[i % opts.color.length] : (opts.color || '#ffffff'),
        kind: opts.kind || 'dot',
        layer: opts.layer || 'over',
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 8
      });
    }
  }

  // ===================== LEVEL LOADING & RESET =====================
  function loadLevel(levelNum, autoStart) {
    const clamped = Math.max(1, Math.min(50, Math.floor(levelNum)));
    state.levelNum = clamped;
    state.level = KittyLevels.buildLevel(clamped);
    state.skin = KittyStorage.getActiveSkin();
    state.selectedChapterTab = state.level.chapter.id;

    resetRunState(false);
    initIceFloes();
    initSnowflakes();

    if (autoStart) {
      startPlaying();
    } else {
      showScreen('menu');
    }
  }

  function resetRunState(fromCheckpoint) {
    const lv = state.level;
    state.runTime = fromCheckpoint ? state.runTime : 0;
    state.windForce = 0;
    state.windTarget = 0;
    state.quakeTimer = lv.quakeEnabled ? (lv.quakeInterval * 0.55) : 999;
    state.quakeWarning = 0;
    state.quakeActive = 0;
    state.shakeX = 0;
    state.shakeY = 0;
    state.particles = [];
    state.pointerActive = false;

    // Reset all planks (or planks ahead of checkpoint if reviving)
    const cpPlank = lv.planks[lv.checkpointIndex];
    for (let i = 0; i < lv.planks.length; i++) {
      const p = lv.planks[i];
      p.crumbling = false;
      p.crumbleTimer = 0;
      p.broken = false;
    }

    if (fromCheckpoint && cpPlank) {
      state.kitty.x = state.getPlankCenterX(cpPlank);
      state.kitty.y = cpPlank.worldY;
      state.reviveUsed = true;
    } else {
      state.score = 0;
      state.fishCollected = 0;
      state.checkpointReached = false;
      state.reviveUsed = false;
      for (let i = 0; i < lv.fishes.length; i++) {
        lv.fishes[i].collected = false;
      }
      state.kitty.x = 0;
      state.kitty.y = 26;
    }

    state.kitty.vx = 0;
    state.kitty.vy = 0;
    state.kitty.balance = 0;
    state.kitty.stepPhase = 0;
    state.kitty.bracing = false;
    state.kitty.falling = false;
    state.kitty.fallTimer = 0;
    state.kitty.fallSpin = 0;
    state.kitty.nervousCooldown = 0;
    state.cameraY = Math.max(0, state.kitty.y - 40);

    updateHudStatic();
    updateHudDynamic();
  }

  function startPlaying() {
    KittyAudio.unlock();
    KittyAudio.setMuted(KittyStorage.getState().muted);
    KittyAudio.playMeow('happy');
    state.phase = 'playing';
    showScreen('playing');
    updateHudStatic();
  }

  // ===================== UI MANAGEMENT =====================
  function showScreen(mode) {
    ui.screenMenu.classList.add('hidden');
    ui.screenLevels.classList.add('hidden');
    ui.screenPause.classList.add('hidden');
    ui.screenGameover.classList.add('hidden');
    ui.screenVictory.classList.add('hidden');

    const showHud = mode === 'playing' || mode === 'paused' || mode === 'fallen' || mode === 'victory';
    ui.hud.classList.toggle('hidden', !showHud);
    ui.hudBottom.classList.toggle('hidden', mode !== 'playing');

    if (mode === 'menu') {
      state.phase = 'menu';
      refreshMenuUI();
      ui.screenMenu.classList.remove('hidden');
      KittyAudio.setAmbientState(false, 0, 0);
    } else if (mode === 'levels') {
      refreshLevelsModal();
      ui.screenLevels.classList.remove('hidden');
    } else if (mode === 'paused') {
      state.phase = 'paused';
      ui.pauseLevelInfo.textContent = 'Level ' + state.level.number + ' — ' + state.level.name;
      ui.screenPause.classList.remove('hidden');
      KittyAudio.setAmbientState(false, 0, 0);
    } else if (mode === 'fallen') {
      state.phase = 'fallen';
      showGameOverModal();
      ui.screenGameover.classList.remove('hidden');
      KittyAudio.setAmbientState(false, 0, 0);
    } else if (mode === 'victory') {
      state.phase = 'victory';
      ui.screenVictory.classList.remove('hidden');
      KittyAudio.setAmbientState(false, 0, 0);
    }
  }

  function refreshMenuUI() {
    const save = KittyStorage.getState();
    const totalStars = KittyStorage.getTotalStars();
    ui.inputUsername.value = save.username;
    ui.menuStars.textContent = totalStars + '/150';
    ui.menuBest.textContent = KittyStorage.getTotalBestScore().toLocaleString();
    ui.btnPlayLabel.textContent = 'PLAY LEVEL ' + save.unlockedLevel;
    syncMuteButtons();

    // Render skin buttons
    ui.skinSelector.innerHTML = '';
    KittyStorage.COAT_SKINS.forEach(function (skin) {
      const unlocked = totalStars >= skin.unlockStars;
      const isSelected = save.selectedSkin === skin.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skin-btn' + (isSelected ? ' active' : '') + (!unlocked ? ' locked' : '');
      btn.setAttribute('aria-label', skin.name + (unlocked ? '' : ' (Requires ' + skin.unlockStars + ' stars)'));
      btn.innerHTML =
        '<div class="skin-swatch" style="background:' + skin.fur + ';">' +
          '<div class="skin-scarf-stripe" style="background:' + skin.scarf + ';"></div>' +
        '</div>' +
        '<span>' + skin.name + '</span>' +
        (!unlocked ? '<span class="skin-req">★' + skin.unlockStars + '</span>' : '');

      btn.addEventListener('click', function () {
        KittyAudio.unlock();
        if (!unlocked) return;
        KittyAudio.playClick();
        KittyStorage.setSelectedSkin(skin.id);
        state.skin = KittyStorage.getActiveSkin();
        refreshMenuUI();
      });
      ui.skinSelector.appendChild(btn);
    });
  }

  function refreshLevelsModal() {
    const save = KittyStorage.getState();

    // Render Chapter tabs
    ui.chapterTabs.innerHTML = '';
    KittyLevels.CHAPTERS.forEach(function (ch) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'ch-tab' + (state.selectedChapterTab === ch.id ? ' active' : '');
      tab.textContent = 'CH ' + ch.id + ' (' + ch.range[0] + '-' + ch.range[1] + ')';
      tab.addEventListener('click', function () {
        KittyAudio.unlock();
        KittyAudio.playClick();
        state.selectedChapterTab = ch.id;
        refreshLevelsModal();
      });
      ui.chapterTabs.appendChild(tab);
    });

    const activeCh = KittyLevels.CHAPTERS[state.selectedChapterTab - 1] || KittyLevels.CHAPTERS[0];
    ui.chapterBanner.style.borderLeftColor = activeCh.badgeColor;
    ui.chapterBanner.innerHTML =
      '<strong>Chapter ' + activeCh.id + ': ' + activeCh.name + '</strong>' +
      '<span style="color:#94a3b8;">' + activeCh.subtitle + '</span>';

    ui.levelsGrid.innerHTML = '';
    for (let n = activeCh.range[0]; n <= activeCh.range[1]; n++) {
      const rec = KittyStorage.getLevelRecord(n);
      const locked = n > save.unlockedLevel;
      const isCurrent = n === save.unlockedLevel;

      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'lvl-tile' + (locked ? ' locked' : '') + (isCurrent ? ' current' : '');

      const stars = rec ? rec.stars : 0;
      let starHtml = '';
      for (let s = 1; s <= 3; s++) {
        starHtml += s <= stars ? '★' : '<span class="dim">★</span>';
      }

      tile.innerHTML =
        '<span class="lvl-num">' + (locked ? '🔒' : n) + '</span>' +
        '<span class="lvl-stars">' + starHtml + '</span>' +
        '<span class="lvl-best">' + (rec && rec.bestScore > 0 ? rec.bestScore : (locked ? 'Locked' : 'Play')) + '</span>';

      if (!locked) {
        (function (targetLevel) {
          tile.addEventListener('click', function () {
            KittyAudio.unlock();
            KittyAudio.playClick();
            loadLevel(targetLevel, true);
          });
        })(n);
      }
      ui.levelsGrid.appendChild(tile);
    }
  }

  function showGameOverModal() {
    const pct = Math.min(99, Math.max(0, Math.round((state.kitty.y / state.level.bridgeEndY) * 100)));
    ui.gameoverReason.textContent = state.fallReason || 'Kitty slipped off the wooden bridge into the icy river.';
    ui.goProgress.textContent = pct + '%';
    ui.goScore.textContent = Math.floor(state.score).toLocaleString();

    // Clean FREE Nine-Lives Checkpoint Revive (no rewarded ads!)
    const canRevive = state.checkpointReached && !state.reviveUsed;
    if (canRevive) {
      ui.btnFreeRevive.classList.remove('hidden');
      state.reviveCooldownTimer = 1.2; // short clean cooldown before clicking revive
      ui.btnFreeRevive.disabled = true;
      ui.btnFreeRevive.textContent = '🐾 NINE-LIVES READY IN 1s...';
    } else {
      ui.btnFreeRevive.classList.add('hidden');
    }
  }

  function handleVictory() {
    KittyAudio.playVictory();
    spawnParticles(state.kitty.x, state.kitty.y + 10, 42, {
      color: ['#fde047', '#38bdf8', '#fb7185', '#34d399', '#ffffff'],
      speedMin: 40,
      speedMax: 185,
      sizeMin: 3,
      sizeMax: 7,
      life: 1.4,
      layer: 'over'
    });

    const lv = state.level;
    const timeBonus = Math.max(0, Math.round((lv.parTime * 1.5 - state.runTime) * 35));
    const fishBonus = state.fishCollected * 180;
    const cleanBonus = state.reviveUsed ? 0 : 250;
    const finalScore = Math.round(500 + lv.number * 40 + timeBonus + fishBonus + cleanBonus);
    state.score = finalScore;

    // 1-3 Stars based on fish + time + clean crossing
    let stars = 1;
    const fishRatio = lv.fishes.length > 0 ? (state.fishCollected / lv.fishes.length) : 1;
    if (fishRatio >= 0.5 || state.runTime <= lv.parTime * 1.25) stars = 2;
    if (fishRatio >= 0.8 && state.runTime <= lv.parTime * 1.15 && !state.reviveUsed) stars = 3;
    else if (fishRatio >= 1 && !state.reviveUsed) stars = 3;

    const record = KittyStorage.recordLevelWin(lv.number, finalScore, stars, state.runTime, state.fishCollected);

    // Populate Victory Dialog
    const starEls = ui.victoryStars.querySelectorAll('.v-star');
    starEls.forEach(function (el, idx) {
      el.classList.toggle('earned', idx < stars);
    });

    ui.victoryTitle.textContent = lv.number === 50 ? 'AURORA CHAMPION!' : 'SAFE AT THE CABIN!';
    ui.victorySub.textContent = 'Level ' + lv.number + ' — ' + lv.name;
    ui.vicScore.textContent = finalScore.toLocaleString();
    ui.vicFish.textContent = state.fishCollected + '/' + lv.fishes.length;
    ui.vicTime.textContent = state.runTime.toFixed(1) + 's';
    ui.vicNewBest.classList.toggle('hidden', !record.isNewBest);

    if (lv.number >= 50) {
      ui.btnNextLevel.textContent = '🏆 ALL 50 COMPLETE! PLAY LEVEL 1';
    } else {
      ui.btnNextLevel.textContent = 'NEXT BRIDGE (LV ' + (lv.number + 1) + ') ▶';
    }

    showScreen('victory');
  }

  function updateHudStatic() {
    if (!state.level) return;
    ui.hudLevelBadge.textContent = 'LV ' + state.level.number;
    ui.hudLevelName.textContent = state.level.name;
    ui.hudTip.textContent = state.level.tip;
    syncMuteButtons();
  }

  function updateHudDynamic() {
    if (!state.level) return;
    const pct = Math.min(100, Math.max(0, Math.round((state.kitty.y / state.level.bridgeEndY) * 100)));
    ui.hudProgressFill.style.width = pct + '%';
    ui.hudProgressPct.textContent = pct + '%';
    ui.hudFish.textContent = state.fishCollected + '/' + state.level.fishes.length;
    ui.hudScore.textContent = Math.floor(state.score).toLocaleString();

    // Contextual Hazard / Checkpoint Banner
    if (state.checkpointBannerTimer > 0) {
      ui.hudHazard.className = 'hazard-banner checkpoint';
      ui.hudHazardIcon.textContent = '🏮';
      ui.hudHazardText.textContent = 'CHECKPOINT SAVED!';
    } else if (state.quakeActive > 0) {
      ui.hudHazard.className = 'hazard-banner';
      ui.hudHazardIcon.textContent = '🌋';
      ui.hudHazardText.textContent = 'BRIDGE QUAKE!';
    } else if (state.quakeWarning > 0) {
      ui.hudHazard.className = 'hazard-banner';
      ui.hudHazardIcon.textContent = '⚠️';
      ui.hudHazardText.textContent = 'TREMOR INCOMING...';
    } else if (Math.abs(state.windForce) > 36) {
      ui.hudHazard.className = 'hazard-banner wind';
      ui.hudHazardIcon.textContent = state.windForce > 0 ? '💨→' : '←💨';
      ui.hudHazardText.textContent = state.windForce > 0 ? 'STRONG EAST GUST' : 'STRONG WEST GUST';
    } else {
      ui.hudHazard.className = 'hazard-banner hidden';
    }
  }

  function syncMuteButtons() {
    const muted = KittyStorage.getState().muted;
    KittyAudio.setMuted(muted);
    ui.iconSoundOn.classList.toggle('hidden', muted);
    ui.iconSoundOff.classList.toggle('hidden', !muted);
    ui.btnMenuMute.textContent = muted ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
  }

  function toggleMute() {
    KittyAudio.unlock();
    const next = !KittyStorage.getState().muted;
    KittyStorage.setMuted(next);
    syncMuteButtons();
    if (!next) KittyAudio.playClick();
  }

  // ===================== PHYSICS & GAMEPLAY UPDATE =====================
  function triggerFall(reason) {
    if (state.kitty.falling) return;
    state.kitty.falling = true;
    state.kitty.fallTimer = 0;
    state.kitty.fallSpin = state.kitty.balance >= 0 ? 0.5 : -0.5;
    state.fallReason = reason;

    KittyAudio.playMeow('fall');
    setTimeout(function () {
      KittyAudio.playSplash();
      spawnParticles(state.kitty.x, state.kitty.y, 18, {
        color: ['#e0f2fe', '#7dd3fc', '#ffffff'],
        speedMin: 35,
        speedMax: 135,
        sizeMin: 3,
        sizeMax: 6.5,
        life: 0.72,
        layer: 'over'
      });
      spawnParticles(state.kitty.x, state.kitty.y, 3, {
        color: '#bae6fd',
        speedMin: 0,
        speedMax: 5,
        sizeMin: 12,
        sizeMax: 18,
        life: 0.9,
        kind: 'ring',
        layer: 'under'
      });
    }, 220);
  }

  function findPlankUnderKitty(ky) {
    const planks = state.level.planks;
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < planks.length; i++) {
      const p = planks[i];
      const d = Math.abs(ky - p.worldY);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return bestDist <= 34 ? best : null;
  }

  function updatePhysics(dt) {
    const lv = state.level;
    const kitty = state.kitty;
    state.time += dt;

    // Update drifting ice floes
    for (let i = 0; i < state.iceFloes.length; i++) {
      const f = state.iceFloes[i];
      f.x += f.speed * dt;
      f.rot += f.rotSpeed * dt;
      if (f.x > state.viewW + 100) f.x = -100;
    }

    // Update snow particles
    for (let i = 0; i < state.snowflakes.length; i++) {
      const s = state.snowflakes[i];
      s.y += s.vy * (1 + lv.blizzardIntensity * 0.75) * dt;
      s.x += (s.vx + state.windForce * 1.65) * dt;
      if (s.y > state.viewH + 10) {
        s.y = -10;
        s.x = Math.random() * state.viewW;
      }
      if (s.x > state.viewW + 10) s.x = -10;
      if (s.x < -10) s.x = state.viewW + 10;
    }

    // Update FX particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vRot * dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }

    // Revive button free cooldown tick when fallen
    if (state.phase === 'fallen' && state.reviveCooldownTimer > 0) {
      state.reviveCooldownTimer = Math.max(0, state.reviveCooldownTimer - dt);
      if (state.reviveCooldownTimer <= 0) {
        ui.btnFreeRevive.disabled = false;
        ui.btnFreeRevive.textContent = '🐾 NINE-LIVES REVIVE (FREE)';
      }
    }

    if (state.phase !== 'playing') {
      // Gentle idle bridge sway preview on menu
      if (state.phase === 'menu') {
        state.cameraY = 120 + Math.sin(state.time * 0.35) * 45;
      }
      return;
    }

    state.runTime += dt;
    if (state.checkpointBannerTimer > 0) state.checkpointBannerTimer -= dt;
    if (kitty.nervousCooldown > 0) kitty.nervousCooldown -= dt;

    // 1. Update Wind Gust Cycle
    if (lv.windEnabled) {
      const cyclePos = (state.runTime % lv.windCycle) / lv.windCycle;
      if (cyclePos < 0.25) {
        state.windTarget = 0;
      } else if (cyclePos < 0.78) {
        // Flip wind direction deterministically each gust
        const gustIndex = Math.floor(state.runTime / lv.windCycle);
        state.windDir = (gustIndex % 2 === 0) ? 1 : -1;
        state.windTarget = state.windDir * lv.windStrength;
      } else {
        state.windTarget = 0;
      }
      state.windForce += (state.windTarget - state.windForce) * Math.min(1, dt * 3.1);
    } else {
      state.windForce = 0;
    }

    // 2. Update Quake Cycle
    if (lv.quakeEnabled) {
      state.quakeTimer -= dt;
      if (state.quakeTimer <= 1.0 && state.quakeTimer > 0) {
        state.quakeWarning = 1;
        state.quakeActive = 0;
      } else if (state.quakeTimer <= 0 && state.quakeTimer > -1.8) {
        state.quakeWarning = 0;
        state.quakeActive = lv.quakeStrength;
      } else if (state.quakeTimer <= -1.8) {
        state.quakeWarning = 0;
        state.quakeActive = 0;
        state.quakeTimer = lv.quakeInterval;
      } else {
        state.quakeWarning = 0;
        state.quakeActive = 0;
      }
    }

    // Screen shake during quake
    if (state.quakeActive > 0) {
      state.shakeX = (Math.random() - 0.5) * 10 * state.quakeActive;
      state.shakeY = (Math.random() - 0.5) * 6 * state.quakeActive;
    } else {
      state.shakeX *= 0.8;
      state.shakeY *= 0.8;
    }

    // Update Ambient Web Audio
    KittyAudio.setAmbientState(
      true,
      Math.min(1, Math.abs(state.windForce) / 130 + lv.blizzardIntensity * 0.35),
      state.quakeActive
    );

    // 3. Update Planks (Traps & Crumbling)
    for (let i = 0; i < lv.planks.length; i++) {
      const p = lv.planks[i];
      if (p.type === 'trap') {
        const tCycle = (state.time + p.trapPhase) % p.trapPeriod;
        if (tCycle < p.trapPeriod - 1.55) {
          p.trapState = 'safe';
        } else if (tCycle < p.trapPeriod - 0.85) {
          p.trapState = 'warning';
        } else {
          p.trapState = 'open';
        }
      }
      if (p.crumbling && !p.broken) {
        p.crumbleTimer += dt;
        if (p.crumbleTimer >= p.crumbleDuration) {
          p.broken = true;
          KittyAudio.playCrack();
          spawnParticles(state.getPlankCenterX(p), p.worldY, 12, {
            color: ['#784829', '#a97042', '#3f2210'],
            speedMin: 35,
            speedMax: 120,
            sizeMin: 4,
            sizeMax: 8,
            life: 0.75,
            kind: 'splinter',
            layer: 'over'
          });
        }
      }
    }

    // 4. Handle Falling Animation
    if (kitty.falling) {
      kitty.fallTimer += dt;
      kitty.fallSpin += (kitty.balance >= 0 ? 4.8 : -4.8) * dt;
      kitty.y -= 18 * dt;
      if (kitty.fallTimer >= 0.92) {
        showScreen('fallen');
      }
      return;
    }

    // 5. Inspect surface currently under Kitty
    const onStartPier = kitty.y < 94;
    const onFinishDock = kitty.y >= lv.bridgeEndY - 22;
    const activePlank = (!onStartPier && !onFinishDock) ? findPlankUnderKitty(kitty.y) : null;
    const isIcePlank = activePlank && activePlank.type === 'ice';

    // 6. Compute Player Movement from Unified Input (Touch / Mouse / Keyboard)
    kitty.bracing = state.keys.brace;
    const maxWalkForward = kitty.bracing ? 95 : 195;
    const maxWalkBack = 115;
    const maxStrafe = kitty.bracing ? 135 : 260;

    let desiredVx = 0;
    let desiredVy = 0;

    if (state.pointerActive) {
      // Convert pointer target into world space
      const centerX = state.viewW * 0.5;
      const baseScreenY = state.viewH * 0.72;
      // CRITICAL: Apply 55px upward offset ONLY for touchscreen pointers, NEVER for mouse cursors!
      const verticalOffsetLogical = state.inputMode === 'touch'
        ? (TOUCH_OFFSET_Y * (state.pointerScaleY || 1))
        : 0;

      const targetWorldX = state.pointerScreenX - centerX;
      const targetWorldY = state.cameraY + (baseScreenY - (state.pointerScreenY - verticalOffsetLogical));

      const dx = targetWorldX - kitty.x;
      const dy = targetWorldY - kitty.y;

      desiredVx = Math.max(-maxStrafe, Math.min(maxStrafe, dx * 6.4));
      desiredVy = Math.max(-maxWalkBack, Math.min(maxWalkForward, dy * 4.2));
      if (Math.abs(dx) < 3) desiredVx = 0;
      if (Math.abs(dy) < 4) desiredVy = 0;
    } else {
      // Keyboard controls (Arrow keys / WASD / Space)
      let kx = 0;
      let ky = 0;
      if (state.keys.left) kx -= 1;
      if (state.keys.right) kx += 1;
      if (state.keys.up) ky += 1;
      if (state.keys.down) ky -= 1;

      desiredVx = kx * maxStrafe;
      desiredVy = ky > 0 ? maxWalkForward : (ky < 0 ? -maxWalkBack : 0);
    }

    // Apply ice slipperiness vs crisp timber grip
    const grip = isIcePlank ? 2.8 : 11.5;
    kitty.vx += (desiredVx - kitty.vx) * Math.min(1, dt * grip);
    kitty.vy += (desiredVy - kitty.vy) * Math.min(1, dt * (isIcePlank ? 6.0 : 12.0));

    // Apply environmental forces (Wind + Quake) when on bridge planks
    if (!onStartPier && !onFinishDock) {
      const braceDamp = kitty.bracing ? 0.36 : 1.0;
      const iceBoost = isIcePlank ? 1.38 : 1.0;
      const windPush = state.windForce * 0.62 * braceDamp * iceBoost;
      const quakePush = state.quakeActive > 0
        ? Math.sin(state.time * 27) * 85 * state.quakeActive * braceDamp
        : 0;

      kitty.x += (kitty.vx + windPush + quakePush) * dt;
    } else {
      kitty.x += kitty.vx * dt;
    }

    kitty.y = Math.max(8, kitty.y + kitty.vy * dt);

    // Footstep animations & soft wood/ice paw taps
    const speedMag = Math.hypot(kitty.vx, kitty.vy);
    if (speedMag > 16) {
      kitty.stepPhase += dt * Math.min(16, speedMag * 0.085);
      KittyAudio.playStep(Boolean(isIcePlank));
    }

    // Score ticks upward gently as Kitty advances further down the bridge
    const progressRatio = Math.max(0, Math.min(1, kitty.y / lv.bridgeEndY));
    state.score = Math.max(state.score, Math.floor(progressRatio * 500) + state.fishCollected * 180);

    // 7. Footing, Balance & Hazard Checks
    if (onFinishDock) {
      kitty.balance *= 0.85;
      kitty.x = Math.max(-105, Math.min(105, kitty.x));
      if (kitty.y >= lv.bridgeEndY + 12) {
        handleVictory();
        return;
      }
    } else if (onStartPier) {
      kitty.balance *= 0.85;
      kitty.x = Math.max(-102, Math.min(102, kitty.x));
    } else {
      // Must be supported by an intact, closed plank!
      if (!activePlank || activePlank.broken) {
        triggerFall('A cracked plank collapsed beneath Kitty\'s paws!');
        return;
      }
      if (activePlank.type === 'trap' && activePlank.trapState === 'open') {
        triggerFall('Kitty stepped onto an open spring trap plank!');
        return;
      }

      const plankCenter = state.getPlankCenterX(activePlank);
      const relX = kitty.x - plankCenter;
      const halfWidth = activePlank.width * 0.5;
      const edgeRatio = relX / Math.max(24, halfWidth);

      // Update dynamic kitty balance indicator
      const windTilt = (state.windForce / 170) * (kitty.bracing ? 0.35 : 0.65);
      const targetBalance = Math.max(-1.2, Math.min(1.2, edgeRatio * 0.92 + windTilt));
      kitty.balance += (targetBalance - kitty.balance) * Math.min(1, dt * 8.5);

      // Trigger cracked plank decay on touch
      if (activePlank.type === 'cracked' && !activePlank.crumbling) {
        activePlank.crumbling = true;
        KittyAudio.playCreak(0.95);
      }

      // Occasional wooden creak when leaning or under gust
      if (Math.abs(kitty.balance) > 0.55 || state.quakeActive > 0) {
        KittyAudio.playCreak(Math.abs(kitty.balance));
      }

      // Nervous meow warning near edge
      if (Math.abs(kitty.balance) > 0.78 && kitty.nervousCooldown <= 0) {
        KittyAudio.playMeow('nervous');
        kitty.nervousCooldown = 2.4;
      }

      // Checkpoint Lantern activation
      if (activePlank.type === 'checkpoint' && !state.checkpointReached) {
        state.checkpointReached = true;
        state.checkpointBannerTimer = 2.1;
        KittyAudio.playCheckpoint();
        spawnParticles(plankCenter, activePlank.worldY, 20, {
          color: ['#fde047', '#34d399', '#ffffff'],
          speedMin: 35,
          speedMax: 120,
          sizeMin: 3,
          sizeMax: 6,
          life: 0.9,
          layer: 'over'
        });
      }

      // Fell off the left or right edge of the plank!
      const margin = 10; // forgiving paw margin
      if (Math.abs(relX) > halfWidth + margin) {
        triggerFall(
          Math.abs(state.windForce) > 45
            ? 'A howling crosswind blew Kitty off the bridge!'
            : 'Kitty lost balance on the edge of the plank!'
        );
        return;
      }
    }

    // 8. Golden Fish Pickup Checks
    for (let i = 0; i < lv.fishes.length; i++) {
      const f = lv.fishes[i];
      if (f.collected) continue;
      const plank = lv.planks[f.plankIndex];
      if (!plank || plank.broken) continue;
      const fx = state.getPlankCenterX(plank) + f.localOffsetX;
      const fy = f.worldY;
      if (Math.hypot(kitty.x - fx, kitty.y - fy) < 30) {
        f.collected = true;
        state.fishCollected++;
        state.score += 180;
        KittyAudio.playFish();
        spawnParticles(fx, fy, 16, {
          color: ['#fde047', '#fbbf24', '#ffffff'],
          speedMin: 35,
          speedMax: 125,
          sizeMin: 2.5,
          sizeMax: 5.5,
          life: 0.65,
          layer: 'over'
        });
      }
    }

    // 9. Smooth Camera Follow (keeps plenty of bridge visible ahead of Kitty!)
    const desiredCamY = Math.max(0, Math.min(lv.bridgeEndY - 120, kitty.y - 32));
    state.cameraY += (desiredCamY - state.cameraY) * Math.min(1, dt * 6.5);

    updateHudDynamic();
  }

  // ===================== UNIFIED INPUT HANDLERS =====================
  function updateControlHint(mode) {
    state.inputMode = mode;
    if (mode === 'touch') {
      ui.hudControls.textContent = 'Touch & Drag • Auto +55px visibility offset';
    } else if (mode === 'keyboard') {
      ui.hudControls.textContent = 'WASD / Arrows • Space: Forward • Shift: Brace • R: Retry';
    } else {
      ui.hudControls.textContent = 'Click & Drag Mouse (Direct Cursor) • or WASD / Arrows';
    }
  }

  // Pointer Events (handles Mouse Drag AND Mobile Touch cleanly & distinctly!)
  canvas.addEventListener('pointerdown', function (e) {
    if (state.phase !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    KittyAudio.unlock();
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}

    const pt = screenToLogical(e.clientX, e.clientY);
    state.pointerActive = true;
    state.pointerId = e.pointerId;
    state.pointerScreenX = pt.x;
    state.pointerScreenY = pt.y;
    state.pointerScaleY = pt.scaleY;

    updateControlHint(e.pointerType === 'touch' ? 'touch' : 'mouse');
  }, { passive: false });

  canvas.addEventListener('pointermove', function (e) {
    if (!state.pointerActive || e.pointerId !== state.pointerId) return;
    e.preventDefault();
    const pt = screenToLogical(e.clientX, e.clientY);
    state.pointerScreenX = pt.x;
    state.pointerScreenY = pt.y;
    state.pointerScaleY = pt.scaleY;
  }, { passive: false });

  function releasePointer(e) {
    if (e.pointerId === state.pointerId) {
      state.pointerActive = false;
      state.pointerId = null;
    }
  }

  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);
  canvas.addEventListener('lostpointercapture', function () {
    state.pointerActive = false;
    state.pointerId = null;
  });

  // Keyboard Controls (Desktop PC)
  function isTypingTarget(el) {
    return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
  }

  window.addEventListener('keydown', function (e) {
    if (isTypingTarget(document.activeElement)) return;

    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(code) !== -1) {
      e.preventDefault(); // Prevent scrolling in CrazyGames iframe
    }

    if (code === 'KeyM') {
      toggleMute();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (state.phase === 'playing') {
        showScreen('paused');
      } else if (state.phase === 'paused') {
        state.phase = 'playing';
        showScreen('playing');
      }
      return;
    }

    if (code === 'KeyR' && (state.phase === 'playing' || state.phase === 'fallen' || state.phase === 'paused')) {
      KittyAudio.unlock();
      resetRunState(false);
      startPlaying();
      return;
    }

    if (code === 'Enter' || code === 'Space') {
      if (state.phase === 'victory') {
        const next = state.levelNum >= 50 ? 1 : state.levelNum + 1;
        loadLevel(next, true);
        return;
      }
    }

    let usedMoveKey = false;
    if (code === 'ArrowLeft' || code === 'KeyA') { state.keys.left = true; usedMoveKey = true; }
    if (code === 'ArrowRight' || code === 'KeyD') { state.keys.right = true; usedMoveKey = true; }
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') { state.keys.up = true; usedMoveKey = true; }
    if (code === 'ArrowDown' || code === 'KeyS') { state.keys.down = true; usedMoveKey = true; }
    if (code === 'ShiftLeft' || code === 'ShiftRight') { state.keys.brace = true; usedMoveKey = true; }

    if (usedMoveKey) {
      KittyAudio.unlock();
      updateControlHint('keyboard');
    }
  });

  window.addEventListener('keyup', function (e) {
    const code = e.code;
    if (code === 'ArrowLeft' || code === 'KeyA') state.keys.left = false;
    if (code === 'ArrowRight' || code === 'KeyD') state.keys.right = false;
    if (code === 'ArrowUp' || code === 'KeyW' || code === 'Space') state.keys.up = false;
    if (code === 'ArrowDown' || code === 'KeyS') state.keys.down = false;
    if (code === 'ShiftLeft' || code === 'ShiftRight') state.keys.brace = false;
  });

  window.addEventListener('blur', function () {
    state.keys.left = state.keys.right = state.keys.up = state.keys.down = state.keys.brace = false;
    state.pointerActive = false;
    if (state.phase === 'playing') {
      showScreen('paused');
    }
  });

  // ===================== BUTTON BINDINGS =====================
  ui.inputUsername.addEventListener('change', function () {
    ui.inputUsername.value = KittyStorage.setUsername(ui.inputUsername.value);
  });
  ui.inputUsername.addEventListener('blur', function () {
    ui.inputUsername.value = KittyStorage.setUsername(ui.inputUsername.value);
  });

  ui.btnPlay.addEventListener('click', function () {
    KittyAudio.unlock();
    KittyAudio.playClick();
    KittyStorage.setUsername(ui.inputUsername.value);
    loadLevel(KittyStorage.getState().unlockedLevel, true);
  });

  ui.btnOpenLevels.addEventListener('click', function () {
    KittyAudio.unlock();
    KittyAudio.playClick();
    state.selectedChapterTab = KittyLevels.getChapterForLevel(KittyStorage.getState().unlockedLevel).id;
    showScreen('levels');
  });

  ui.btnMenuMute.addEventListener('click', toggleMute);
  ui.btnHudMute.addEventListener('click', toggleMute);

  ui.btnCloseLevels.addEventListener('click', function () {
    KittyAudio.playClick();
    showScreen('menu');
  });

  ui.btnHudMenu.addEventListener('click', function () {
    KittyAudio.playClick();
    state.selectedChapterTab = state.level.chapter.id;
    showScreen('levels');
  });

  ui.btnHudPause.addEventListener('click', function () {
    KittyAudio.playClick();
    if (state.phase === 'playing') showScreen('paused');
  });

  ui.btnResume.addEventListener('click', function () {
    KittyAudio.playClick();
    state.phase = 'playing';
    showScreen('playing');
  });

  ui.btnPauseRestart.addEventListener('click', function () {
    KittyAudio.playClick();
    resetRunState(false);
    startPlaying();
  });

  ui.btnPauseLevels.addEventListener('click', function () {
    KittyAudio.playClick();
    state.selectedChapterTab = state.level.chapter.id;
    showScreen('levels');
  });

  ui.btnPauseMenu.addEventListener('click', function () {
    KittyAudio.playClick();
    showScreen('menu');
  });

  ui.btnFreeRevive.addEventListener('click', function () {
    if (ui.btnFreeRevive.disabled) return;
    KittyAudio.unlock();
    KittyAudio.playCheckpoint();
    resetRunState(true);
    state.phase = 'playing';
    showScreen('playing');
  });

  ui.btnRetry.addEventListener('click', function () {
    KittyAudio.unlock();
    KittyAudio.playClick();
    resetRunState(false);
    startPlaying();
  });

  ui.btnGoLevels.addEventListener('click', function () {
    KittyAudio.playClick();
    state.selectedChapterTab = state.level.chapter.id;
    showScreen('levels');
  });

  ui.btnNextLevel.addEventListener('click', function () {
    KittyAudio.unlock();
    KittyAudio.playClick();
    const next = state.levelNum >= 50 ? 1 : state.levelNum + 1;
    loadLevel(next, true);
  });

  ui.btnVicReplay.addEventListener('click', function () {
    KittyAudio.unlock();
    KittyAudio.playClick();
    resetRunState(false);
    startPlaying();
  });

  ui.btnVicLevels.addEventListener('click', function () {
    KittyAudio.playClick();
    state.selectedChapterTab = state.level.chapter.id;
    showScreen('levels');
  });

  // ===================== MAIN LOOP =====================
  let lastTs = 0;

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    updatePhysics(dt);
    if (state.level) {
      KittyRenderer.drawScene(ctx, state);
    }
    requestAnimationFrame(frame);
  }

  // Boot cleanly
  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(stageEl);
  }

  loadLevel(KittyStorage.getState().unlockedLevel, false);
  resizeCanvas();
  requestAnimationFrame(frame);
})(window);
