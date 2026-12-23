/**
 * Kitty Tiptoe: Bridge Balance — 50 Progressive Levels Across 5 Arctic Chapters
 * Deterministic seeded generation ensures identical plank layouts on retries.
 */
(function (global) {
  'use strict';

  const CHAPTERS = [
    {
      id: 1,
      name: 'Frosty Dawn',
      subtitle: 'Gentle sway & wooden creaks',
      range: [1, 10],
      badgeColor: '#38bdf8',
      riverTop: '#0d3b5c',
      riverMid: '#12547d',
      riverBot: '#092a42',
      iceColor: '#d9f2ff',
      snowTint: '#eef8ff',
      aurora: false,
      auroraColors: ['#38bdf8', '#818cf8'],
      woodBase: '#8c5a32',
      woodLight: '#a97042',
      woodDark: '#5b371b',
      pineColor: '#17404f'
    },
    {
      id: 2,
      name: 'Howling Gusts',
      subtitle: 'Shifting canyon crosswinds',
      range: [11, 20],
      badgeColor: '#2dd4bf',
      riverTop: '#0b364d',
      riverMid: '#0f4c63',
      riverBot: '#082536',
      iceColor: '#ccfbf1',
      snowTint: '#e6fffb',
      aurora: false,
      auroraColors: ['#2dd4bf', '#38bdf8'],
      woodBase: '#7c5333',
      woodLight: '#9c6a43',
      woodDark: '#4f321c',
      pineColor: '#133a44'
    },
    {
      id: 3,
      name: 'Tremor Gorge',
      subtitle: 'Seismic quakes & crumbling boards',
      range: [21, 30],
      badgeColor: '#a78bfa',
      riverTop: '#16254a',
      riverMid: '#1e3666',
      riverBot: '#0d1730',
      iceColor: '#e0e7ff',
      snowTint: '#eef2ff',
      aurora: true,
      auroraColors: ['#818cf8', '#38bdf8'],
      woodBase: '#734b36',
      woodLight: '#916249',
      woodDark: '#472c1e',
      pineColor: '#1e2749'
    },
    {
      id: 4,
      name: 'Blizzard Night',
      subtitle: 'Slick black ice & snap traps',
      range: [31, 40],
      badgeColor: '#34d399',
      riverTop: '#071c2e',
      riverMid: '#0d2e47',
      riverBot: '#041220',
      iceColor: '#cffafe',
      snowTint: '#f0fdfa',
      aurora: true,
      auroraColors: ['#34d399', '#22d3ee'],
      woodBase: '#63483b',
      woodLight: '#805f4f',
      woodDark: '#3d2a22',
      pineColor: '#0c2838'
    },
    {
      id: 5,
      name: 'Glacial Gauntlet',
      subtitle: 'Master crossing under crimson aurora',
      range: [41, 50],
      badgeColor: '#fb7185',
      riverTop: '#1c122e',
      riverMid: '#2a1d42',
      riverBot: '#100a1c',
      iceColor: '#fce7f3',
      snowTint: '#fff1f2',
      aurora: true,
      auroraColors: ['#fb7185', '#fbbf24'],
      woodBase: '#6d4434',
      woodLight: '#8d5945',
      woodDark: '#42261b',
      pineColor: '#231636'
    }
  ];

  const LEVEL_NAMES = [
    // Ch 1: Frosty Dawn (1-10)
    'First Pawsteps', 'Morning Mist', 'Cedar Crossing', 'Creaky Planks', 'River Bend',
    'Loose Nails', 'Narrow Footing', 'Frosty Timber', 'Twin Sway', 'Dawn Overlook',
    // Ch 2: Howling Gusts (11-20)
    'Canyon Breeze', 'Whistling Rope', 'Sidewind Alley', 'Gale Warning', 'Drifting Planks',
    'Gust & Crackle', 'Windward Lean', 'Stormy Span', 'Crosswind Zigzag', 'Summit Zephyr',
    // Ch 3: Tremor Gorge (21-30)
    'First Rumble', 'Shaky Timber', 'Faultline Walk', 'Crumble Run', 'Aftershock',
    'Swaying Chasm', 'Seismic Rhythm', 'Rattling Bridge', 'Deep Tremor', 'Gorge Finale',
    // Ch 4: Blizzard Night (31-40)
    'Glazed Frost', 'Black Ice Drift', 'Snap Latch', 'Aurora Gale', 'Slippery Slope',
    'Trapdoor Run', 'Whiteout Steps', 'Frozen Springs', 'Midnight Flurry', 'Blizzard Peak',
    // Ch 5: Glacial Gauntlet (41-50)
    'Crimson Sky', 'Ice & Tremor', 'Razor Planks', 'Tempest Traps', 'Shattered Span',
    'Cyclone Sway', 'Glacier Fury', 'Nine-Lives Trial', 'Frostbite Finale', 'The Aurora Crossing'
  ];

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getChapterForLevel(levelNum) {
    const idx = Math.max(0, Math.min(4, Math.floor((levelNum - 1) / 10)));
    return CHAPTERS[idx];
  }

  function buildLevel(levelNum) {
    const num = Math.max(1, Math.min(50, Math.floor(levelNum)));
    const chapter = getChapterForLevel(num);
    const chapterIndex = chapter.id - 1; // 0..4
    const inChapter = (num - 1) % 10;    // 0..9
    const progress = (num - 1) / 49;     // 0..1
    const rng = mulberry32(num * 7919 + 1337);

    // Bridge plank count scales smoothly from 14 (Lv 1) to 36 (Lv 50)
    const plankCount = Math.round(14 + progress * 22 + (inChapter === 9 ? 3 : 0));
    const plankStepY = 58; // distance between plank centers
    const plankDepth = 50; // physical depth of each plank along Y

    // Base plank width tapers gently with difficulty (still very fair & readable)
    const baseWidth = Math.round(166 - progress * 54 - (inChapter === 9 ? 6 : 0));

    // Environmental hazards per chapter & level
    const swayAmp = 16 + progress * 44 + (chapterIndex >= 1 ? 8 : 0);
    const swayFreq = 0.72 + progress * 0.75;

    // Crosswinds unlock starting Chapter 2 (Lv 11+) and gently introduced on Lv 9-10
    const windEnabled = num >= 9;
    const windStrength = !windEnabled ? 0 : (num < 11 ? 38 : (62 + progress * 115 + (chapterIndex === 1 ? 22 : 0)));
    const windCycle = Math.max(3.2, 6.2 - progress * 2.2);

    // Quakes unlock starting Chapter 3 (Lv 21+)
    const quakeEnabled = num >= 21;
    const quakeStrength = !quakeEnabled ? 0 : (0.48 + progress * 0.65 + (chapterIndex === 2 ? 0.16 : 0));
    const quakeInterval = Math.max(4.4, 7.6 - progress * 2.4);

    // Blizzard snow intensity
    const snowCount = Math.round(35 + chapterIndex * 24 + inChapter * 3);
    const blizzardIntensity = chapterIndex >= 3 ? (0.55 + (num - 31) / 40) : (chapterIndex * 0.15);

    // Crumble duration for cracked planks (fair reaction time)
    const crumbleDuration = Math.max(0.56, 0.92 - progress * 0.34);

    // Hazard probabilities
    const crackedChance = num < 4 ? 0 : Math.min(0.32, 0.08 + progress * 0.24 + (chapterIndex === 2 ? 0.07 : 0));
    const iceChance = num < 16 ? 0 : Math.min(0.30, (chapterIndex >= 3 ? 0.19 : 0.08) + progress * 0.12);
    const trapChance = num < 26 ? 0 : Math.min(0.24, (chapterIndex >= 3 ? 0.12 : 0.07) + progress * 0.12);
    const narrowChance = num < 6 ? 0 : Math.min(0.28, 0.08 + progress * 0.20);

    const checkpointIndex = Math.floor(plankCount * 0.5);
    const planks = [];
    const fishes = [];

    let prevOffsetX = 0;
    let consecutiveHazards = 0;
    let lastWasTrap = false;

    for (let i = 0; i < plankCount; i++) {
      const worldY = 120 + i * plankStepY;
      const isEdgeSafe = i === 0 || i === 1 || i === plankCount - 1;
      const isCheckpoint = i === checkpointIndex;

      let type = 'normal';
      let width = baseWidth;
      let offsetX = 0;

      // Gentle winding bridge curve (increases slightly with level)
      const curveMax = Math.min(95, 18 + progress * 82);
      const waveOffset = Math.sin(i * (0.34 + progress * 0.16) + num * 0.9) * curveMax * 0.58;
      const jitter = (rng() - 0.5) * (isEdgeSafe || isCheckpoint ? 8 : (22 + progress * 34));
      offsetX = Math.max(-curveMax, Math.min(curveMax, prevOffsetX * 0.55 + (waveOffset + jitter) * 0.45));

      // Prevent impossible horizontal jumps between adjacent planks
      const maxDelta = Math.max(30, baseWidth * 0.34);
      if (offsetX - prevOffsetX > maxDelta) offsetX = prevOffsetX + maxDelta;
      if (offsetX - prevOffsetX < -maxDelta) offsetX = prevOffsetX - maxDelta;
      prevOffsetX = offsetX;

      if (isCheckpoint) {
        type = 'checkpoint';
        width = Math.max(baseWidth + 32, 162);
        consecutiveHazards = 0;
        lastWasTrap = false;
      } else if (isEdgeSafe) {
        type = 'normal';
        width = Math.max(baseWidth + 16, 150);
        consecutiveHazards = 0;
        lastWasTrap = false;
      } else {
        const roll = rng();
        // Guarantee fair breathers after 2 consecutive tough planks
        if (consecutiveHazards >= 2) {
          type = 'normal';
          consecutiveHazards = 0;
          lastWasTrap = false;
        } else if (!lastWasTrap && roll < trapChance) {
          type = 'trap';
          width = Math.round(baseWidth * 0.95);
          consecutiveHazards++;
          lastWasTrap = true;
        } else if (roll < trapChance + iceChance) {
          type = 'ice';
          width = Math.round(baseWidth * (0.94 + rng() * 0.12));
          consecutiveHazards++;
          lastWasTrap = false;
        } else if (roll < trapChance + iceChance + crackedChance) {
          type = 'cracked';
          width = Math.round(baseWidth * (0.9 + rng() * 0.1));
          consecutiveHazards++;
          lastWasTrap = false;
        } else if (roll < trapChance + iceChance + crackedChance + narrowChance) {
          type = 'narrow';
          width = Math.max(76, Math.round(baseWidth * (0.66 + rng() * 0.08)));
          consecutiveHazards++;
          lastWasTrap = false;
        } else {
          type = 'normal';
          width = Math.round(baseWidth * (0.96 + rng() * 0.12));
          consecutiveHazards = 0;
          lastWasTrap = false;
        }
      }

      const plank = {
        index: i,
        worldY: worldY,
        baseOffsetX: offsetX,
        width: width,
        depth: plankDepth,
        type: type,
        phase: i * 0.42 + rng() * 0.5,
        // Cracked state (reset on retry)
        crumbleTimer: 0,
        crumbling: false,
        broken: false,
        crumbleDuration: crumbleDuration,
        // Trap cycle parameters
        trapPeriod: 2.8 + rng() * 1.1,
        trapPhase: rng() * 3.5,
        trapState: 'safe', // 'safe' | 'warning' | 'open'
        // Wood grain visual variation
        tintShift: (rng() - 0.5) * 14,
        tiltAngle: 0
      };
      planks.push(plank);

      // Place golden fish collectibles along interesting planks (3 to 7 per level)
      const fishTarget = 3 + Math.min(4, Math.floor(num / 11));
      if (!isEdgeSafe && !isCheckpoint && fishes.length < fishTarget) {
        const spacing = Math.max(3, Math.floor((plankCount - 4) / fishTarget));
        if (i >= 2 && (i - 2) % spacing === 0) {
          fishes.push({
            id: fishes.length,
            plankIndex: i,
            localOffsetX: (rng() - 0.5) * Math.max(12, width * 0.34),
            worldY: worldY,
            collected: false,
            bobPhase: rng() * Math.PI * 2
          });
        }
      }
    }

    const bridgeEndY = 120 + plankCount * plankStepY + 34;
    const parTime = Math.round(plankCount * 0.72 + (windEnabled ? 2.5 : 0) + (quakeEnabled ? 2.5 : 0));

    // Build tip badge for newly introduced mechanics
    let tip = 'Steer gently & keep Kitty centered on the planks.';
    if (num === 1) tip = 'Drag with mouse/touch or use Arrow / WASD keys to tiptoe!';
    else if (num === 4) tip = 'Cracked planks break quickly — keep moving across them!';
    else if (num === 9 || num === 11) tip = 'Watch wind arrows & lean into crosswinds (Shift to brace)!';
    else if (num === 16) tip = 'Frosted blue planks are slippery — make gentle adjustments!';
    else if (num === 21) tip = 'Quakes shake the bridge! Hold steady until tremors pass.';
    else if (num === 26) tip = 'Brass trap planks snap open on a timer — watch the amber flash!';
    else if (num === 31) tip = 'Blizzard Night: stay focused through snow & slick black ice!';
    else if (num === 41) tip = 'Glacial Gauntlet: combine all skills for the summit crossing!';
    else if (num === 50) tip = 'Final Level! Cross the Aurora Bridge to the Grand Cabin!';

    return {
      number: num,
      name: LEVEL_NAMES[num - 1] || ('Bridge ' + num),
      chapter: chapter,
      tip: tip,
      plankCount: plankCount,
      plankStepY: plankStepY,
      bridgeEndY: bridgeEndY,
      checkpointIndex: checkpointIndex,
      planks: planks,
      fishes: fishes,
      swayAmp: swayAmp,
      swayFreq: swayFreq,
      windEnabled: windEnabled,
      windStrength: windStrength,
      windCycle: windCycle,
      quakeEnabled: quakeEnabled,
      quakeStrength: quakeStrength,
      quakeInterval: quakeInterval,
      snowCount: snowCount,
      blizzardIntensity: blizzardIntensity,
      parTime: parTime
    };
  }

  function getLevelSummary(levelNum) {
    const num = Math.max(1, Math.min(50, Math.floor(levelNum)));
    return {
      number: num,
      name: LEVEL_NAMES[num - 1] || ('Bridge ' + num),
      chapter: getChapterForLevel(num)
    };
  }

  global.KittyLevels = {
    TOTAL_LEVELS: 50,
    CHAPTERS: CHAPTERS,
    buildLevel: buildLevel,
    getLevelSummary: getLevelSummary,
    getChapterForLevel: getChapterForLevel
  };
})(window);
