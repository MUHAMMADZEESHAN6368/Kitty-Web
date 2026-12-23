/**
 * Kitty Tiptoe: Bridge Balance — Synthesized Web Audio Engine
 * Unlocks strictly on first player click/tap (e.g. PLAY button).
 * Zero external audio files, zero console warnings, auto-suspends on tab blur.
 */
(function (global) {
  'use strict';

  let ctx = null;
  let masterGain = null;
  let ambientGain = null;
  let riverNode = null;
  let riverFilter = null;
  let windNode = null;
  let windFilter = null;
  let windGain = null;
  let quakeOsc = null;
  let quakeGain = null;
  let noiseBuffer = null;

  let unlocked = false;
  let muted = false;
  let lastCreakTime = 0;
  let lastStepTime = 0;
  let ambientRunning = false;

  function createNoiseBuffer(audioCtx) {
    const length = audioCtx.sampleRate * 2;
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    // Soft pink-ish filtered noise for natural water & wind
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.06) * 0.9;
    }
    return buffer;
  }

  function unlock() {
    if (unlocked && ctx) {
      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return true;
    }
    try {
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return false;

      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);

      ambientGain = ctx.createGain();
      ambientGain.gain.value = 0.0;
      ambientGain.connect(masterGain);

      noiseBuffer = createNoiseBuffer(ctx);

      setupAmbientLoops();
      unlocked = true;

      if (ctx.state === 'suspended') {
        ctx.resume().catch(function () {});
      }
      return true;
    } catch (_) {
      return false;
    }
  }

  function setupAmbientLoops() {
    if (!ctx || !noiseBuffer || ambientRunning) return;

    // 1. Icy river rushing water loop
    riverNode = ctx.createBufferSource();
    riverNode.buffer = noiseBuffer;
    riverNode.loop = true;

    riverFilter = ctx.createBiquadFilter();
    riverFilter.type = 'bandpass';
    riverFilter.frequency.value = 420;
    riverFilter.Q.value = 0.9;

    const rGain = ctx.createGain();
    rGain.gain.value = 0.24;

    riverNode.connect(riverFilter);
    riverFilter.connect(rGain);
    rGain.connect(ambientGain);
    riverNode.start();

    // 2. Wind / Blizzard howl loop
    windNode = ctx.createBufferSource();
    windNode.buffer = noiseBuffer;
    windNode.loop = true;

    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 540;
    windFilter.Q.value = 3.6;

    windGain = ctx.createGain();
    windGain.gain.value = 0.0;

    windNode.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(ambientGain);
    windNode.start();

    // 3. Quake sub-rumble oscillator
    quakeOsc = ctx.createOscillator();
    quakeOsc.type = 'triangle';
    quakeOsc.frequency.value = 46;

    quakeGain = ctx.createGain();
    quakeGain.gain.value = 0.0;

    quakeOsc.connect(quakeGain);
    quakeGain.connect(ambientGain);
    quakeOsc.start();

    ambientRunning = true;
  }

  function setAmbientState(active, windIntensity, quakeIntensity) {
    if (!unlocked || !ctx || !ambientGain) return;
    const now = ctx.currentTime;
    const targetAmb = active ? 0.65 : 0.14;
    ambientGain.gain.setTargetAtTime(targetAmb, now, 0.2);

    if (windGain && windFilter) {
      const w = Math.max(0, Math.min(1, windIntensity || 0));
      windGain.gain.setTargetAtTime(active ? w * 0.48 : 0.0, now, 0.14);
      windFilter.frequency.setTargetAtTime(340 + w * 760, now, 0.18);
    }

    if (quakeGain && quakeOsc) {
      const q = Math.max(0, Math.min(1, quakeIntensity || 0));
      quakeGain.gain.setTargetAtTime(active ? q * 0.35 : 0.0, now, 0.08);
      quakeOsc.frequency.setTargetAtTime(38 + q * 24, now, 0.08);
    }
  }

  function setMuted(isMuted) {
    muted = Boolean(isMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.05);
    }
  }

  function isMuted() {
    return muted;
  }

  // Cute cat meow synthesis (mood: 'happy', 'nervous', 'fall', 'win')
  function playMeow(mood) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sine';

    filter.type = 'bandpass';
    filter.Q.value = 2.4;

    if (mood === 'fall') {
      // Startled falling yowl!
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.52);

      osc2.frequency.setValueAtTime(1320, now);
      osc2.frequency.exponentialRampToValueAtTime(620, now + 0.52);

      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(700, now + 0.52);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.54);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.56);
      osc2.stop(now + 0.56);
    } else if (mood === 'nervous') {
      // Short worried chirp
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.1);
      osc.frequency.exponentialRampToValueAtTime(510, now + 0.24);
      osc2.frequency.setValueAtTime(1160, now);
      osc2.frequency.exponentialRampToValueAtTime(920, now + 0.24);
      filter.frequency.setValueAtTime(1250, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.28);
      osc2.stop(now + 0.28);
    } else if (mood === 'win') {
      // Joyful double trill meow
      osc.frequency.setValueAtTime(540, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.13);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.25);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.36);

      osc2.frequency.setValueAtTime(1080, now);
      osc2.frequency.exponentialRampToValueAtTime(1500, now + 0.36);
      filter.frequency.setValueAtTime(1550, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.44);
      osc2.stop(now + 0.44);
    } else {
      // Friendly start chirp
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.12);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.26);
      osc2.frequency.setValueAtTime(1040, now);
      osc2.frequency.exponentialRampToValueAtTime(1220, now + 0.26);
      filter.frequency.setValueAtTime(1350, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.20, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + 0.3);
      osc2.stop(now + 0.3);
    }

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
  }

  // Wooden bridge plank creak
  function playCreak(intensity) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    if (now - lastCreakTime < 0.22) return;
    lastCreakTime = now;

    const str = Math.max(0.2, Math.min(1, intensity || 0.5));
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    const baseFreq = 115 + Math.random() * 55;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.68, now + 0.22);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340 + str * 280, now);
    filter.Q.value = 6.5;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14 * str, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    osc.start(now);
    osc.stop(now + 0.26);
  }

  // Plank snap / crack sound
  function playCrack() {
    if (!unlocked || !ctx || muted || !noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1150;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);

    src.start(now, Math.random() * 0.6, 0.16);
  }

  // Soft wooden paw tap
  function playStep(isIce) {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    if (now - lastStepTime < 0.11) return;
    lastStepTime = now;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = isIce ? 'sine' : 'triangle';
    const freq = isIce ? (880 + Math.random() * 240) : (190 + Math.random() * 45);
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, now + 0.05);

    gain.gain.setValueAtTime(isIce ? 0.055 : 0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // Freezing river water splash
  function playSplash() {
    if (!unlocked || !ctx || muted || !noiseBuffer) return;
    const now = ctx.currentTime;

    // Splash burst
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.68);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.55, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(now, 0, 0.75);

    // Bubble bloop pops
    for (let i = 0; i < 3; i++) {
      const t = now + 0.16 + i * 0.12;
      const bOsc = ctx.createOscillator();
      const bGain = ctx.createGain();
      bOsc.type = 'sine';
      bOsc.frequency.setValueAtTime(240 + i * 70, t);
      bOsc.frequency.exponentialRampToValueAtTime(520 + i * 95, t + 0.07);
      bGain.gain.setValueAtTime(0.11, t);
      bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      bOsc.connect(bGain);
      bGain.connect(masterGain);
      bOsc.start(t);
      bOsc.stop(t + 0.09);
    }
  }

  // Golden fish treat pickup chime
  function playFish() {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880, 1174.66];
    notes.forEach(function (freq, idx) {
      const t = now + idx * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  // Checkpoint warm lantern bell
  function playCheckpoint() {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (freq, idx) {
      const t = now + idx * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  // Victory fanfare
  function playVictory() {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach(function (freq, idx) {
      const t = now + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.19, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(t);
      osc.stop(t + 0.48);
    });
    setTimeout(function () { playMeow('win'); }, 180);
  }

  // Subtle UI button click
  function playClick() {
    if (!unlocked || !ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.045);
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  // Auto-suspend audio cleanly when browser tab is hidden (CrazyGames policy friendly)
  document.addEventListener('visibilitychange', function () {
    if (!ctx || !unlocked) return;
    if (document.hidden) {
      ctx.suspend().catch(function () {});
    } else if (!muted) {
      ctx.resume().catch(function () {});
    }
  });

  global.KittyAudio = {
    unlock: unlock,
    setMuted: setMuted,
    isMuted: isMuted,
    setAmbientState: setAmbientState,
    playMeow: playMeow,
    playCreak: playCreak,
    playCrack: playCrack,
    playStep: playStep,
    playSplash: playSplash,
    playFish: playFish,
    playCheckpoint: playCheckpoint,
    playVictory: playVictory,
    playClick: playClick
  };
})(window);
