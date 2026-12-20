// Cute Cartoon Web Audio Sound Effects + Gentle BGM + Authentic Burmese Voice Playback
(function (global) {
  const SOUND_KEY = "mm_quiz_sound_enabled_v1";
  const BGM_KEY = "mm_quiz_bgm_enabled_v1";

  let audioCtx = null;
  let bgmFilter = null;
  let sfxEnabled = true;
  let bgmEnabled = true;
  let bgmTimer = null;
  let bgmStep = 0;
  let bgmLoopCount = 0;
  let bgmBag = [];
  let bgmTrackIdx = -1;

  // Speech state (single reusable Audio element for smooth iOS/Android playback)
  const speechAudio = typeof Audio !== "undefined" ? new Audio() : null;
  if (speechAudio) {
    speechAudio.preload = "auto";
  }
  const ttsBlobCache = new Map();
  let isSpeaking = false;
  let sequenceToken = 0;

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
    if (!bgmFilter) {
      bgmFilter = audioCtx.createBiquadFilter();
      bgmFilter.type = "lowpass";
      bgmFilter.frequency.value = 1850;
      bgmFilter.Q.value = 0.7;
      bgmFilter.connect(audioCtx.destination);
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

  // 5 Pleasant Melodic BGM Tracks (Shuffled Non-Repeating Playlist)
  const BGM_TRACKS = [
    {
      name: "☀️ Morning Music Box",
      stepMs: 255,
      filterHz: 2100,
      melType: "sine",
      shimmer: true,
      melVol: 0.04,
      chordVol: 0.014,
      bassVol: 0.026,
      melody: [
        659.25, 0, 783.99, 880.0, 783.99, 0, 659.25, 523.25,
        587.33, 0, 783.99, 0, 987.77, 880.0, 783.99, 0,
        880.0, 0, 659.25, 783.99, 659.25, 0, 523.25, 587.33,
        659.25, 587.33, 523.25, 0, 587.33, 659.25, 783.99, 0,
      ],
      chords: [
        [261.63, 329.63, 392.0],
        [196.0, 246.94, 293.66],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
      ],
      bass: [
        130.81, 0, 0, 0, 196.0, 0, 0, 0,
        196.0, 0, 0, 0, 146.83, 0, 0, 0,
        220.0, 0, 0, 0, 164.81, 0, 0, 0,
        174.61, 0, 0, 0, 196.0, 0, 0, 0,
      ],
    },
    {
      name: "🌴 Breezy Kalimba",
      stepMs: 265,
      filterHz: 1850,
      melType: "triangle",
      shimmer: false,
      melVol: 0.04,
      chordVol: 0.013,
      bassVol: 0.026,
      melody: [
        493.88, 587.33, 783.99, 0, 739.99, 587.33, 493.88, 0,
        440.0, 587.33, 739.99, 0, 659.25, 587.33, 440.0, 0,
        392.0, 493.88, 659.25, 0, 587.33, 493.88, 392.0, 440.0,
        493.88, 523.25, 659.25, 783.99, 739.99, 659.25, 587.33, 0,
      ],
      chords: [
        [196.0, 246.94, 293.66],
        [146.83, 220.0, 293.66],
        [164.81, 196.0, 246.94],
        [261.63, 329.63, 392.0],
      ],
      bass: [
        196.0, 0, 0, 0, 146.83, 0, 0, 0,
        146.83, 0, 0, 0, 220.0, 0, 0, 0,
        164.81, 0, 0, 0, 246.94, 0, 0, 0,
        130.81, 0, 0, 0, 146.83, 0, 0, 0,
      ],
    },
    {
      name: "🌸 Sakura Lullaby",
      stepMs: 300,
      filterHz: 1700,
      melType: "sine",
      shimmer: true,
      melVol: 0.04,
      chordVol: 0.015,
      bassVol: 0.025,
      melody: [
        440.0, 0, 523.25, 587.33, 698.46, 0, 523.25, 0,
        783.99, 0, 698.46, 659.25, 523.25, 0, 392.0, 0,
        440.0, 0, 587.33, 698.46, 880.0, 0, 783.99, 698.46,
        587.33, 0, 698.46, 783.99, 659.25, 0, 523.25, 0,
      ],
      chords: [
        [174.61, 220.0, 261.63],
        [261.63, 329.63, 392.0],
        [146.83, 174.61, 220.0],
        [233.08, 293.66, 349.23],
      ],
      bass: [
        174.61, 0, 0, 0, 130.81, 0, 0, 0,
        130.81, 0, 0, 0, 196.0, 0, 0, 0,
        146.83, 0, 0, 0, 220.0, 0, 0, 0,
        233.08, 0, 0, 0, 130.81, 0, 0, 0,
      ],
    },
    {
      name: "🎈 Happy Quiz Walk",
      stepMs: 235,
      filterHz: 1950,
      melType: "triangle",
      shimmer: false,
      melVol: 0.038,
      chordVol: 0.012,
      bassVol: 0.025,
      melody: [
        739.99, 0, 587.33, 659.25, 739.99, 880.0, 739.99, 0,
        659.25, 0, 554.37, 587.33, 659.25, 880.0, 659.25, 0,
        587.33, 0, 493.88, 587.33, 739.99, 659.25, 587.33, 493.88,
        493.88, 587.33, 783.99, 739.99, 659.25, 587.33, 659.25, 0,
      ],
      chords: [
        [146.83, 220.0, 293.66],
        [220.0, 277.18, 329.63],
        [246.94, 293.66, 369.99],
        [196.0, 246.94, 293.66],
      ],
      bass: [
        146.83, 0, 0, 0, 220.0, 0, 0, 0,
        220.0, 0, 0, 0, 164.81, 0, 0, 0,
        246.94, 0, 0, 0, 185.0, 0, 0, 0,
        196.0, 0, 0, 0, 220.0, 0, 0, 0,
      ],
    },
    {
      name: "🌙 Starlight Lo-Fi Rhodes",
      stepMs: 315,
      filterHz: 1450,
      melType: "sine",
      shimmer: false,
      melVol: 0.04,
      chordVol: 0.014,
      bassVol: 0.025,
      melody: [
        659.25, 0, 0, 523.25, 440.0, 0, 523.25, 659.25,
        587.33, 0, 0, 493.88, 392.0, 0, 493.88, 587.33,
        523.25, 0, 440.0, 0, 349.23, 440.0, 523.25, 659.25,
        783.99, 0, 659.25, 0, 587.33, 523.25, 493.88, 0,
      ],
      chords: [
        [174.61, 220.0, 261.63, 329.63],
        [164.81, 196.0, 246.94, 293.66],
        [146.83, 174.61, 220.0, 261.63],
        [261.63, 329.63, 392.0, 493.88],
      ],
      bass: [
        174.61, 0, 0, 0, 130.81, 0, 0, 0,
        164.81, 0, 0, 0, 246.94, 0, 0, 0,
        146.83, 0, 0, 0, 220.0, 0, 0, 0,
        130.81, 0, 0, 0, 196.0, 0, 0, 0,
      ],
    },
  ];

  function drawNextBgmTrack() {
    if (bgmBag.length === 0) {
      const indices = [0, 1, 2, 3, 4];
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      if (indices.length > 1 && indices[0] === bgmTrackIdx) {
        const swap = 1 + Math.floor(Math.random() * (indices.length - 1));
        [indices[0], indices[swap]] = [indices[swap], indices[0]];
      }
      bgmBag = indices;
    }
    bgmTrackIdx = bgmBag.shift();
    bgmStep = 0;
    bgmLoopCount = 0;
    if (bgmFilter && audioCtx) {
      bgmFilter.frequency.setTargetAtTime(BGM_TRACKS[bgmTrackIdx].filterHz, audioCtx.currentTime, 0.15);
    }
    return bgmTrackIdx;
  }

  function playBgmNote(freq, duration, type, gainPeak, delay) {
    const ctx = getCtx();
    if (!ctx || !bgmFilter || freq <= 0) return;
    const now = ctx.currentTime + (delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0006, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.022);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + duration);
    osc.connect(gain);
    gain.connect(bgmFilter);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  function scheduleBgmStep() {
    if (!bgmEnabled) {
      stopBgmLoop();
      return;
    }
    if (bgmTrackIdx < 0) drawNextBgmTrack();
    const track = BGM_TRACKS[bgmTrackIdx] || BGM_TRACKS[0];

    if (!document.hidden && audioCtx && audioCtx.state === "running") {
      const idx = bgmStep % track.melody.length;
      const mel = track.melody[idx];
      const bass = track.bass[idx];
      const duck = isSpeaking ? 0.25 : 1;

      if (mel > 0) {
        playBgmNote(mel, track.stepMs * 0.00145, track.melType, track.melVol * duck, 0);
        if (track.shimmer) {
          playBgmNote(mel * 2, track.stepMs * 0.0009, "sine", track.melVol * 0.22 * duck, 0.01);
        }
      }
      if (bass > 0) {
        playBgmNote(bass, track.stepMs * 0.0032, "triangle", track.bassVol * duck, 0);
      }
      if (idx % 8 === 0) {
        const chord = track.chords[Math.floor(idx / 8) % track.chords.length];
        if (chord) {
          chord.forEach((f, ci) => {
            playBgmNote(f, track.stepMs * 0.0065, "sine", track.chordVol * duck, ci * 0.028);
          });
        }
      }

      bgmStep++;
      if (bgmStep >= track.melody.length) {
        bgmStep = 0;
        bgmLoopCount++;
        if (bgmLoopCount >= 2) {
          drawNextBgmTrack();
        }
      }
    }

    const nextTrack = BGM_TRACKS[bgmTrackIdx] || track;
    bgmTimer = setTimeout(scheduleBgmStep, nextTrack.stepMs);
  }

  function startBgmLoop() {
    if (!bgmEnabled || bgmTimer) return;
    const ctx = getCtx();
    if (!ctx) return;
    if (bgmTrackIdx < 0) drawNextBgmTrack();
    scheduleBgmStep();
  }

  function stopBgmLoop() {
    if (bgmTimer) {
      clearTimeout(bgmTimer);
      bgmTimer = null;
    }
  }

  function unlockAndStartBgm() {
    if (bgmEnabled) {
      getCtx();
      startBgmLoop();
    }
  }
  document.addEventListener("pointerdown", unlockAndStartBgm, { once: true });
  document.addEventListener("keydown", unlockAndStartBgm, { once: true });

  function canUseTtsApi() {
    try {
      return window.location.protocol === "http:" || window.location.protocol === "https:";
    } catch {
      return false;
    }
  }

  function speakFallbackBrowser(text) {
    return new Promise((resolve) => {
      try {
        if (!("speechSynthesis" in window)) return resolve(false);
        window.speechSynthesis.cancel();
        const utt = new SpeechSynthesisUtterance(text);
        utt.lang = "my-MM";
        utt.rate = 0.9;
        utt.onend = () => resolve(true);
        utt.onerror = () => resolve(false);
        window.speechSynthesis.speak(utt);
      } catch {
        resolve(false);
      }
    });
  }

  async function playSingleBurmese(text) {
    const clean = String(text || "").trim();
    if (!clean) return false;

    isSpeaking = true;
    try {
      if (speechAudio && canUseTtsApi()) {
        let audioUrl = ttsBlobCache.get(clean);
        if (!audioUrl) {
          const res = await fetch(`/api/tts?text=${encodeURIComponent(clean)}`);
          if (res.ok) {
            const blob = await res.blob();
            if (blob.size > 100) {
              audioUrl = URL.createObjectURL(blob);
              ttsBlobCache.set(clean, audioUrl);
            }
          }
        }

        if (audioUrl) {
          return await new Promise((resolve) => {
            speechAudio.pause();
            speechAudio.currentTime = 0;
            speechAudio.src = audioUrl;
            const cleanup = (ok) => {
              speechAudio.onended = null;
              speechAudio.onerror = null;
              resolve(ok);
            };
            speechAudio.onended = () => cleanup(true);
            speechAudio.onerror = () => cleanup(false);
            const playPromise = speechAudio.play();
            if (playPromise && typeof playPromise.catch === "function") {
              playPromise.catch(() => cleanup(false));
            }
          });
        }
      }
      return await speakFallbackBrowser(clean);
    } finally {
      isSpeaking = false;
    }
  }

  function stopSpeech() {
    sequenceToken++;
    isSpeaking = false;
    if (speechAudio) {
      try {
        speechAudio.pause();
        speechAudio.currentTime = 0;
      } catch {}
    }
    try {
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch {}
  }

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
    nextBgmTrack() {
      if (!bgmEnabled) {
        bgmEnabled = true;
        try { localStorage.setItem(BGM_KEY, "true"); } catch {}
      }
      getCtx();
      drawNextBgmTrack();
      stopBgmLoop();
      scheduleBgmStep();
      return this.getBgmTrackInfo();
    },
    getBgmTrackInfo() {
      const idx = bgmTrackIdx >= 0 ? bgmTrackIdx : 0;
      return { index: idx + 1, total: BGM_TRACKS.length, name: BGM_TRACKS[idx].name };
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
    speakBurmese(text) {
      stopSpeech();
      return playSingleBurmese(text);
    },
    stopSpeech,
    async speakSequence(wordsList, onHighlight, onDone) {
      stopSpeech();
      const myToken = ++sequenceToken;
      for (let i = 0; i < wordsList.length; i++) {
        if (myToken !== sequenceToken) return;
        if (typeof onHighlight === "function") onHighlight(i);
        await playSingleBurmese(wordsList[i]);
        if (myToken !== sequenceToken) return;
        await new Promise((r) => setTimeout(r, 650));
      }
      if (myToken === sequenceToken && typeof onDone === "function") {
        onDone();
      }
    },
  };

  global.SoundFX = SoundFX;
})(window);
