// Cute Cartoon Web Audio Sound Effects + Gentle Background Music (BGM) Loop
(function (global) {
  const SOUND_KEY = "mm_quiz_sound_enabled_v1";
  const BGM_KEY = "mm_quiz_bgm_enabled_v1";

  let audioCtx = null;
  let sfxEnabled = true;
  let bgmEnabled = true;
  let bgmTimer = null;
  let bgmStep = 0;

  try {
    const savedSfx = localStorage.getItem(SOUND_KEY);
    if (savedSfx !== null) sfxEnabled = savedSfx === "true";
    const savedBgm = localStorage.getItem(BGM_KEY);
    if (savedBgm !== null) bgmEnabled = savedBgm === "true";
  } catch {}

  function getCtx() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "triangle", gainPeak = 0.16, delay = 0, ignoreSfxFlag = false) {
    if (!ignoreSfxFlag && !sfxEnabled) return;
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  // Cheerful gentle cartoon marimba/music-box loop (C major pentatonic)
  const BGM_MELODY = [
    523.25, 0, 659.25, 587.33, 659.25, 0, 783.99, 0,
    880.0, 783.99, 659.25, 0, 587.33, 659.25, 523.25, 0,
    440.0, 0, 523.25, 587.33, 659.25, 0, 523.25, 0,
    587.33, 659.25, 783.99, 659.25, 587.33, 0, 523.25, 0,
  ];
  const BGM_BASS = [
    261.63, 0, 0, 0, 196.0, 0, 0, 0,
    220.0, 0, 0, 0, 196.0, 0, 0, 0,
    174.61, 0, 0, 0, 261.63, 0, 0, 0,
    196.0, 0, 0, 0, 261.63, 0, 0, 0,
  ];

  function startBgmLoop() {
    if (!bgmEnabled || bgmTimer) return;
    const ctx = getCtx();
    if (!ctx) return;

    bgmTimer = setInterval(() => {
      if (!bgmEnabled || document.hidden) return;
      if (audioCtx && audioCtx.state === "suspended") return;

      const idx = bgmStep % BGM_MELODY.length;
      const mel = BGM_MELODY[idx];
      const bass = BGM_BASS[idx];
      bgmStep++;

      if (mel > 0) {
        playTone(mel, 0.24, "sine", 0.038, 0, true);
      }
      if (bass > 0) {
        playTone(bass, 0.45, "triangle", 0.025, 0, true);
      }
    }, 280);
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  // Unlock Web Audio and start gentle BGM on first user gesture
  function unlockAndStartBgm() {
    if (bgmEnabled) {
      getCtx();
      startBgmLoop();
    }
  }
  document.addEventListener("pointerdown", unlockAndStartBgm, { once: true });
  document.addEventListener("keydown", unlockAndStartBgm, { once: true });

  const SoundFX = {
    isEnabled() {
      return sfxEnabled;
    },
    isBgmEnabled() {
      return bgmEnabled;
    },
    toggle() {
      sfxEnabled = !sfxEnabled;
      try {
        localStorage.setItem(SOUND_KEY, String(sfxEnabled));
      } catch {}
      if (sfxEnabled) this.pop();
      return sfxEnabled;
    },
    toggleBgm() {
      bgmEnabled = !bgmEnabled;
      try {
        localStorage.setItem(BGM_KEY, String(bgmEnabled));
      } catch {}
      if (bgmEnabled) {
        getCtx();
        startBgmLoop();
      } else {
        stopBgmLoop();
      }
      return bgmEnabled;
    },
    ensureBgm() {
      if (bgmEnabled) {
        getCtx();
        startBgmLoop();
      }
    },
    pop() {
      playTone(540, 0.08, "sine", 0.12, 0);
      playTone(720, 0.07, "sine", 0.1, 0.04);
    },
    tick() {
      playTone(880, 0.05, "sine", 0.07, 0);
    },
    correct() {
      playTone(523.25, 0.11, "triangle", 0.18, 0);
      playTone(659.25, 0.11, "triangle", 0.18, 0.08);
      playTone(783.99, 0.18, "triangle", 0.2, 0.16);
    },
    wrong() {
      playTone(300, 0.14, "sawtooth", 0.1, 0);
      playTone(220, 0.22, "sawtooth", 0.11, 0.11);
    },
    timeout() {
      playTone(380, 0.12, "triangle", 0.14, 0);
      playTone(280, 0.14, "triangle", 0.14, 0.12);
      playTone(210, 0.26, "sawtooth", 0.1, 0.24);
    },
    fanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
      const times = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
      const durs = [0.1, 0.1, 0.12, 0.16, 0.12, 0.38];
      notes.forEach((n, i) => playTone(n, durs[i], "triangle", 0.2, times[i]));
    },
    tryAgain() {
      playTone(440, 0.14, "sine", 0.14, 0);
      playTone(392, 0.14, "sine", 0.14, 0.13);
      playTone(349.23, 0.26, "sine", 0.15, 0.26);
    },
  };

  global.SoundFX = SoundFX;
})(window);
