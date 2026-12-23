/**
 * Kitty Tiptoe: Bridge Balance — Local Storage Manager
 * Strictly localStorage only (zero backend calls, zero CORS, iframe-safe).
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'kitty_tiptoe_bridge_balance_v1';

  const COAT_SKINS = [
    {
      id: 'tabby',
      name: 'Marmalade',
      unlockStars: 0,
      fur: '#f59e42',
      furDark: '#c96f1d',
      belly: '#fff1dc',
      scarf: '#e63946',
      scarfStripe: '#ffb703'
    },
    {
      id: 'tuxedo',
      name: 'Snowbell',
      unlockStars: 12,
      fur: '#2b3445',
      furDark: '#161c26',
      belly: '#f8fafc',
      scarf: '#38bdf8',
      scarfStripe: '#e0f2fe'
    },
    {
      id: 'calico',
      name: 'Mochi',
      unlockStars: 30,
      fur: '#fff7ed',
      furDark: '#ea580c',
      belly: '#ffffff',
      scarf: '#10b981',
      scarfStripe: '#fef08a'
    },
    {
      id: 'aurora',
      name: 'Frostbite',
      unlockStars: 60,
      fur: '#7dd3fc',
      furDark: '#0284c7',
      belly: '#f0f9ff',
      scarf: '#a855f7',
      scarfStripe: '#f0abfc'
    },
    {
      id: 'golden',
      name: 'Sunpaw',
      unlockStars: 100,
      fur: '#fbbf24',
      furDark: '#b45309',
      belly: '#fef9c3',
      scarf: '#f43f5e',
      scarfStripe: '#fde047'
    }
  ];

  let memoryFallback = null;

  function createDefaultSave() {
    return {
      username: 'Whiskers',
      unlockedLevel: 1,
      selectedSkin: 'tabby',
      muted: false,
      totalFish: 0,
      levels: {} // { "1": { bestScore, stars, bestTime } }
    };
  }

  function safeRead() {
    try {
      const raw = global.localStorage ? global.localStorage.getItem(STORAGE_KEY) : null;
      if (!raw) return memoryFallback ? clone(memoryFallback) : createDefaultSave();
      const parsed = JSON.parse(raw);
      return sanitizeSave(parsed);
    } catch (_) {
      return memoryFallback ? clone(memoryFallback) : createDefaultSave();
    }
  }

  function safeWrite(data) {
    const clean = sanitizeSave(data);
    memoryFallback = clone(clean);
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (_) {
      // Sandboxed iframe or private mode — gracefully keep in memory
    }
    return clean;
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function sanitizeSave(raw) {
    const base = createDefaultSave();
    if (!raw || typeof raw !== 'object') return base;

    if (typeof raw.username === 'string' && raw.username.trim().length > 0) {
      base.username = raw.username.trim().slice(0, 16);
    }
    if (typeof raw.unlockedLevel === 'number' && Number.isFinite(raw.unlockedLevel)) {
      base.unlockedLevel = Math.max(1, Math.min(50, Math.floor(raw.unlockedLevel)));
    }
    if (typeof raw.selectedSkin === 'string' && COAT_SKINS.some(function (s) { return s.id === raw.selectedSkin; })) {
      base.selectedSkin = raw.selectedSkin;
    }
    base.muted = Boolean(raw.muted);
    if (typeof raw.totalFish === 'number' && Number.isFinite(raw.totalFish)) {
      base.totalFish = Math.max(0, Math.floor(raw.totalFish));
    }

    if (raw.levels && typeof raw.levels === 'object') {
      for (let i = 1; i <= 50; i++) {
        const entry = raw.levels[String(i)];
        if (entry && typeof entry === 'object') {
          base.levels[String(i)] = {
            bestScore: Math.max(0, Math.floor(Number(entry.bestScore) || 0)),
            stars: Math.max(0, Math.min(3, Math.floor(Number(entry.stars) || 0))),
            bestTime: Math.max(0, Number(entry.bestTime) || 0)
          };
        }
      }
    }
    return base;
  }

  let current = safeRead();

  function getTotalStars() {
    let total = 0;
    for (let i = 1; i <= 50; i++) {
      const rec = current.levels[String(i)];
      if (rec) total += rec.stars;
    }
    return total;
  }

  function getTotalBestScore() {
    let total = 0;
    for (let i = 1; i <= 50; i++) {
      const rec = current.levels[String(i)];
      if (rec) total += rec.bestScore;
    }
    return total;
  }

  function recordLevelWin(levelNum, score, stars, timeSec, fishCollected) {
    const key = String(levelNum);
    const prev = current.levels[key] || { bestScore: 0, stars: 0, bestTime: 0 };
    const isNewBest = score > prev.bestScore;

    current.levels[key] = {
      bestScore: Math.max(prev.bestScore, Math.floor(score)),
      stars: Math.max(prev.stars, Math.max(1, Math.min(3, stars))),
      bestTime: prev.bestTime === 0 ? Number(timeSec.toFixed(2)) : Math.min(prev.bestTime, Number(timeSec.toFixed(2)))
    };

    if (levelNum < 50 && current.unlockedLevel <= levelNum) {
      current.unlockedLevel = levelNum + 1;
    }
    current.totalFish += Math.max(0, Math.floor(fishCollected));
    current = safeWrite(current);

    return {
      isNewBest: isNewBest,
      bestScore: current.levels[key].bestScore,
      totalStars: getTotalStars()
    };
  }

  function setUsername(name) {
    const cleaned = String(name || '').replace(/[<>]/g, '').trim().slice(0, 16);
    current.username = cleaned.length > 0 ? cleaned : 'Whiskers';
    current = safeWrite(current);
    return current.username;
  }

  function setMuted(muted) {
    current.muted = Boolean(muted);
    current = safeWrite(current);
    return current.muted;
  }

  function setSelectedSkin(skinId) {
    const skin = COAT_SKINS.find(function (s) { return s.id === skinId; });
    if (!skin) return current.selectedSkin;
    if (getTotalStars() < skin.unlockStars) return current.selectedSkin;
    current.selectedSkin = skin.id;
    current = safeWrite(current);
    return current.selectedSkin;
  }

  function getActiveSkin() {
    return COAT_SKINS.find(function (s) { return s.id === current.selectedSkin; }) || COAT_SKINS[0];
  }

  function resetProgress() {
    const keepName = current.username;
    const keepMute = current.muted;
    current = createDefaultSave();
    current.username = keepName;
    current.muted = keepMute;
    current = safeWrite(current);
    return current;
  }

  global.KittyStorage = {
    COAT_SKINS: COAT_SKINS,
    getState: function () { return current; },
    getLevelRecord: function (levelNum) { return current.levels[String(levelNum)] || null; },
    getTotalStars: getTotalStars,
    getTotalBestScore: getTotalBestScore,
    getActiveSkin: getActiveSkin,
    recordLevelWin: recordLevelWin,
    setUsername: setUsername,
    setMuted: setMuted,
    setSelectedSkin: setSelectedSkin,
    resetProgress: resetProgress
  };
})(window);
