import { getEffectiveGain } from './audioState.js';

const MUSIC_MAX_GAIN = 0.24;
const SFX_MAX_GAIN = 0.36;

// Frecuencias de notas (Hz) para escalas oscuras en Re menor / Frigio
const NOTE = {
  D2: 73.42,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  Cs3: 138.59,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
};

// Secuencias estilo PC-98 FM (16 pasos por bucle)
const TRACKS = {
  title: {
    stepMs: 360,
    lead: [
      NOTE.D4, 0, NOTE.A4, 0,
      NOTE.Bb4, 0, NOTE.A4, 0,
      NOTE.G4, 0, NOTE.F4, 0,
      NOTE.E4, 0, NOTE.Cs4, 0,
    ],
    bass: [
      NOTE.D2, 0, 0, 0,
      NOTE.Bb2, 0, 0, 0,
      NOTE.G2, 0, 0, 0,
      NOTE.A2, 0, 0, 0,
    ],
    leadOpts: { carrierType: 'sine', modRatio: 2, modIndex: 1.8, gain: 0.28, decay: 0.65 },
    bassOpts: { carrierType: 'triangle', modRatio: 1, modIndex: 1.3, gain: 0.4, decay: 0.85 },
    percussion: null,
  },
  tavern: {
    stepMs: 285,
    lead: [
      NOTE.D4, 0, NOTE.F4, NOTE.A4,
      NOTE.G4, 0, NOTE.F4, NOTE.E4,
      NOTE.D4, 0, NOTE.A3, NOTE.C4,
      NOTE.D4, NOTE.E4, NOTE.F4, 0,
    ],
    bass: [
      NOTE.D2, 0, 0, 0,
      NOTE.Bb2, 0, 0, 0,
      NOTE.G2, 0, 0, 0,
      NOTE.A2, 0, NOTE.A2, 0,
    ],
    leadOpts: { carrierType: 'triangle', modRatio: 2, modIndex: 1.4, gain: 0.28, decay: 0.36 },
    bassOpts: { carrierType: 'sine', modRatio: 1, modIndex: 1.1, gain: 0.38, decay: 0.48 },
    percussion: null,
  },
  explore_day: {
    stepMs: 265,
    lead: [
      NOTE.A3, 0, NOTE.D4, 0,
      NOTE.F4, 0, NOTE.E4, NOTE.D4,
      NOTE.C4, 0, NOTE.A3, 0,
      NOTE.G3, 0, NOTE.A3, 0,
    ],
    bass: [
      NOTE.D2, 0, 0, NOTE.A2,
      NOTE.D2, 0, 0, 0,
      NOTE.C3, 0, 0, NOTE.G2,
      NOTE.A2, 0, 0, 0,
    ],
    leadOpts: { carrierType: 'triangle', modRatio: 3, modIndex: 1.2, gain: 0.22, decay: 0.32 },
    bassOpts: { carrierType: 'sine', modRatio: 1, modIndex: 0.9, gain: 0.34, decay: 0.42 },
    percussion: null,
  },
  explore_night: {
    stepMs: 340,
    lead: [
      NOTE.D4, 0, 0, NOTE.Eb4,
      0, 0, NOTE.Cs4, 0,
      NOTE.D4, 0, 0, NOTE.Bb3,
      0, 0, NOTE.A3, 0,
    ],
    bass: [
      NOTE.D2, 0, 0, 0,
      0, 0, NOTE.Eb3, 0,
      NOTE.D2, 0, 0, 0,
      NOTE.A2, 0, 0, 0,
    ],
    leadOpts: { carrierType: 'sine', modRatio: 2.5, modIndex: 2.1, gain: 0.22, decay: 0.55 },
    bassOpts: { carrierType: 'triangle', modRatio: 0.5, modIndex: 1.4, gain: 0.35, decay: 0.6 },
    percussion: null,
  },
  combat: {
    stepMs: 215,
    lead: [
      NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D4,
      NOTE.Bb4, NOTE.A4, NOTE.G4, NOTE.F4,
      NOTE.E4, NOTE.G4, NOTE.Bb4, NOTE.A4,
      NOTE.Cs5, NOTE.A4, NOTE.F4, NOTE.E4,
    ],
    bass: [
      NOTE.D2, NOTE.D2, NOTE.D3, NOTE.D2,
      NOTE.Bb2, NOTE.Bb2, NOTE.F2, NOTE.Bb2,
      NOTE.G2, NOTE.G2, NOTE.D3, NOTE.G2,
      NOTE.A2, NOTE.A2, NOTE.Cs3, NOTE.A2,
    ],
    leadOpts: { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.2, gain: 0.2, decay: 0.18 },
    bassOpts: { carrierType: 'triangle', modRatio: 1, modIndex: 1.8, gain: 0.36, decay: 0.2 },
    percussion: [1, 0, 2, 0, 1, 0, 2, 1, 1, 0, 2, 0, 1, 2, 1, 2],
  },
  boss: {
    stepMs: 190,
    lead: [
      NOTE.D4, NOTE.D5, NOTE.A4, NOTE.Bb4,
      NOTE.D5, NOTE.Cs5, NOTE.A4, NOTE.F4,
      NOTE.Eb4, NOTE.D5, NOTE.C5, NOTE.Bb4,
      NOTE.A4, NOTE.Cs5, NOTE.E5, NOTE.D5,
    ],
    bass: [
      NOTE.D2, NOTE.D3, NOTE.D2, NOTE.D3,
      NOTE.Bb2, NOTE.F3, NOTE.Bb2, NOTE.F2,
      NOTE.G2, NOTE.G3, NOTE.G2, NOTE.G3,
      NOTE.A2, NOTE.E3, NOTE.A2, NOTE.Cs3,
    ],
    leadOpts: { carrierType: 'sawtooth', modRatio: 3, modIndex: 2.6, gain: 0.22, decay: 0.17 },
    bassOpts: { carrierType: 'sawtooth', modRatio: 1, modIndex: 2.1, gain: 0.34, decay: 0.18 },
    percussion: [1, 2, 1, 2, 1, 2, 1, 1, 1, 2, 1, 2, 1, 1, 2, 1],
  },
};

export function createSoundEngine(initialState) {
  let state = { ...initialState };
  let ctx = null;
  let musicGain = null;
  let sfxGain = null;
  let noiseBuffer = null;
  let unlocked = false;
  let currentTrack = null;
  let stepIndex = 0;
  let timerId = null;

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx =
      typeof window !== 'undefined' &&
      (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;

    ctx = new AudioCtx();

    musicGain = ctx.createGain();
    const musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 2400;
    musicFilter.Q.value = 0.8;
    musicGain.connect(musicFilter);
    musicFilter.connect(ctx.destination);

    sfxGain = ctx.createGain();
    const sfxFilter = ctx.createBiquadFilter();
    sfxFilter.type = 'lowpass';
    sfxFilter.frequency.value = 4600;
    sfxFilter.Q.value = 0.7;
    sfxGain.connect(sfxFilter);
    sfxFilter.connect(ctx.destination);

    // Buffer de ruido blanco reutilizable para pasos, golpes y fuego
    const sampleRate = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, sampleRate, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleRate; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    applyVolumes(state);
    return true;
  }

  function applyVolumes(nextState) {
    state = { ...nextState };
    if (!ctx || !musicGain || !sfxGain) return;
    const now = ctx.currentTime;
    musicGain.gain.setTargetAtTime(
      getEffectiveGain(state.musicVolume, state.muted, MUSIC_MAX_GAIN),
      now,
      0.03
    );
    sfxGain.gain.setTargetAtTime(
      getEffectiveGain(state.sfxVolume, state.muted, SFX_MAX_GAIN),
      now,
      0.02
    );
  }

  function playFmNote(destGain, freq, startTime, duration, opts = {}) {
    if (!ctx || !destGain || !freq) return;
    const {
      carrierType = 'triangle',
      modType = 'sine',
      modRatio = 2,
      modIndex = 1.6,
      gain = 0.3,
      attack = 0.008,
      decay = duration,
      endFreq = freq,
    } = opts;

    const carrier = ctx.createOscillator();
    const modulator = ctx.createOscillator();
    const modGain = ctx.createGain();
    const env = ctx.createGain();

    carrier.type = carrierType;
    modulator.type = modType;

    carrier.frequency.setValueAtTime(freq, startTime);
    if (endFreq !== freq) {
      carrier.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
    }

    modulator.frequency.setValueAtTime(freq * modRatio, startTime);
    modGain.gain.setValueAtTime(freq * modIndex, startTime);
    modGain.gain.exponentialRampToValueAtTime(0.01, startTime + Math.max(0.03, decay * 0.85));

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    modulator.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(env);
    env.connect(destGain);

    modulator.start(startTime);
    carrier.start(startTime);
    modulator.stop(startTime + duration + 0.02);
    carrier.stop(startTime + duration + 0.02);
  }

  function playNoise(destGain, startTime, duration, opts = {}) {
    if (!ctx || !destGain || !noiseBuffer) return;
    const { filterType = 'bandpass', freq = 1200, q = 1.2, gain = 0.25 } = opts;

    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, startTime);
    filter.Q.value = q;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gain, startTime + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(destGain);

    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  function stopLoop() {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function tickSequencer() {
    if (!ctx || !unlocked || state.muted || !currentTrack) return;
    if (ctx.state === 'suspended') return;
    const track = TRACKS[currentTrack];
    if (!track) return;

    const now = ctx.currentTime + 0.02;
    const idx = stepIndex % 16;
    const leadFreq = track.lead[idx];
    const bassFreq = track.bass[idx];

    if (leadFreq) {
      playFmNote(musicGain, leadFreq, now, track.leadOpts.decay, track.leadOpts);
    }
    if (bassFreq) {
      playFmNote(musicGain, bassFreq, now, track.bassOpts.decay, track.bassOpts);
    }
    if (track.percussion) {
      const hit = track.percussion[idx];
      if (hit === 1) {
        playFmNote(musicGain, 110, now, 0.09, {
          carrierType: 'sine',
          modRatio: 1,
          modIndex: 1.5,
          gain: 0.35,
          endFreq: 42,
        });
      } else if (hit === 2) {
        playNoise(musicGain, now, 0.055, { filterType: 'highpass', freq: 3400, q: 0.7, gain: 0.09 });
      }
    }

    stepIndex = (stepIndex + 1) % 16;
  }

  function startLoop() {
    stopLoop();
    if (!unlocked || state.muted || !currentTrack) return;
    const track = TRACKS[currentTrack];
    if (!track) return;
    tickSequencer();
    timerId = setInterval(tickSequencer, track.stepMs);
  }

  async function unlock() {
    if (!ensureContext()) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    unlocked = true;
    applyVolumes(state);
    if (currentTrack && timerId === null && !state.muted) {
      startLoop();
    }
    return true;
  }

  function setTrack(trackName) {
    if (!TRACKS[trackName]) return;
    if (currentTrack === trackName) {
      if (unlocked && !state.muted && timerId === null) {
        startLoop();
      }
      return;
    }
    currentTrack = trackName;
    stepIndex = 0;
    if (unlocked && !state.muted) {
      startLoop();
    } else {
      stopLoop();
    }
  }

  function syncMuteState(nextState) {
    applyVolumes(nextState);
    if (state.muted) {
      stopLoop();
    } else if (unlocked && currentTrack && timerId === null) {
      startLoop();
    }
  }

  function playSfx(name) {
    if (state.muted || !unlocked || !ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.005;

    switch (name) {
      case 'ui_click':
        playFmNote(sfxGain, 660, t, 0.05, { carrierType: 'square', modIndex: 0.6, gain: 0.18 });
        break;
      case 'class_select':
        playFmNote(sfxGain, 440, t, 0.07, { carrierType: 'triangle', modRatio: 2, modIndex: 1.4, gain: 0.22 });
        playFmNote(sfxGain, 659.25, t + 0.05, 0.1, { carrierType: 'triangle', modRatio: 2, modIndex: 1.2, gain: 0.22 });
        break;
      case 'upgrade':
        playFmNote(sfxGain, 392, t, 0.09, { gain: 0.24 });
        playFmNote(sfxGain, 493.88, t + 0.07, 0.09, { gain: 0.24 });
        playFmNote(sfxGain, 587.33, t + 0.14, 0.16, { gain: 0.28, modIndex: 2.2 });
        break;
      case 'step':
        playNoise(sfxGain, t, 0.055, { filterType: 'bandpass', freq: 520, q: 1.5, gain: 0.22 });
        playFmNote(sfxGain, 120, t, 0.045, { carrierType: 'sine', modIndex: 0.5, gain: 0.14, endFreq: 75 });
        break;
      case 'blocked':
        playFmNote(sfxGain, 150, t, 0.08, { carrierType: 'sawtooth', modIndex: 2.0, gain: 0.22, endFreq: 95 });
        break;
      case 'campfire':
        playNoise(sfxGain, t, 0.28, { filterType: 'bandpass', freq: 950, q: 1.1, gain: 0.18 });
        playFmNote(sfxGain, 293.66, t + 0.04, 0.18, { gain: 0.22, modIndex: 1.1 });
        playFmNote(sfxGain, 440, t + 0.16, 0.24, { gain: 0.24, modIndex: 1.2 });
        break;
      case 'chest_loot':
        playFmNote(sfxGain, 523.25, t, 0.09, { modRatio: 2, modIndex: 1.8, gain: 0.24 });
        playFmNote(sfxGain, 659.25, t + 0.07, 0.1, { modRatio: 2, modIndex: 1.8, gain: 0.24 });
        playFmNote(sfxGain, 783.99, t + 0.14, 0.2, { modRatio: 2, modIndex: 2.0, gain: 0.28 });
        break;
      case 'equip':
        playNoise(sfxGain, t, 0.06, { filterType: 'highpass', freq: 2200, q: 1.0, gain: 0.18 });
        playFmNote(sfxGain, 330, t + 0.02, 0.09, { carrierType: 'triangle', modRatio: 3, modIndex: 1.6, gain: 0.22 });
        break;
      case 'potion':
        playFmNote(sfxGain, 440, t, 0.08, { carrierType: 'sine', modIndex: 0.9, gain: 0.22, endFreq: 660 });
        playFmNote(sfxGain, 587.33, t + 0.07, 0.12, { carrierType: 'sine', modIndex: 0.9, gain: 0.24, endFreq: 880 });
        break;
      case 'attack_quick':
        playNoise(sfxGain, t, 0.08, { filterType: 'bandpass', freq: 1800, q: 0.9, gain: 0.28 });
        playFmNote(sfxGain, 340, t, 0.09, { carrierType: 'sawtooth', modIndex: 2.2, gain: 0.26, endFreq: 130 });
        break;
      case 'attack_strong':
        playNoise(sfxGain, t, 0.14, { filterType: 'lowpass', freq: 1400, q: 0.8, gain: 0.34 });
        playFmNote(sfxGain, 240, t, 0.18, { carrierType: 'sawtooth', modRatio: 1.5, modIndex: 3.2, gain: 0.34, endFreq: 65 });
        break;
      case 'crit':
        playNoise(sfxGain, t, 0.12, { filterType: 'bandpass', freq: 2600, q: 0.7, gain: 0.32 });
        playFmNote(sfxGain, 587.33, t, 0.12, { carrierType: 'square', modRatio: 2, modIndex: 3.0, gain: 0.28 });
        playFmNote(sfxGain, 880, t + 0.06, 0.18, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.5, gain: 0.28 });
        break;
      case 'skill':
        playFmNote(sfxGain, 293.66, t, 0.12, { modRatio: 2.5, modIndex: 2.4, gain: 0.26 });
        playFmNote(sfxGain, 440, t + 0.06, 0.14, { modRatio: 2.5, modIndex: 2.4, gain: 0.26 });
        playFmNote(sfxGain, 659.25, t + 0.12, 0.2, { modRatio: 2.5, modIndex: 2.0, gain: 0.28 });
        break;
      case 'player_hit':
        playNoise(sfxGain, t, 0.12, { filterType: 'lowpass', freq: 850, q: 1.0, gain: 0.35 });
        playFmNote(sfxGain, 165, t, 0.16, { carrierType: 'sawtooth', modRatio: 1.4, modIndex: 2.8, gain: 0.34, endFreq: 55 });
        break;
      case 'victory':
        playFmNote(sfxGain, 293.66, t, 0.11, { gain: 0.26, modIndex: 1.8 });
        playFmNote(sfxGain, 349.23, t + 0.1, 0.11, { gain: 0.26, modIndex: 1.8 });
        playFmNote(sfxGain, 440, t + 0.2, 0.12, { gain: 0.28, modIndex: 1.8 });
        playFmNote(sfxGain, 587.33, t + 0.31, 0.32, { gain: 0.32, modIndex: 2.2 });
        break;
      case 'defeat':
        playFmNote(sfxGain, 293.66, t, 0.18, { carrierType: 'sawtooth', modIndex: 2.0, gain: 0.28 });
        playFmNote(sfxGain, 261.63, t + 0.18, 0.18, { carrierType: 'sawtooth', modIndex: 2.0, gain: 0.26 });
        playFmNote(sfxGain, 220, t + 0.36, 0.22, { carrierType: 'sawtooth', modIndex: 2.2, gain: 0.26 });
        playFmNote(sfxGain, 146.83, t + 0.56, 0.42, { carrierType: 'sawtooth', modIndex: 2.4, gain: 0.28, endFreq: 110 });
        break;
      default:
        break;
    }
  }

  function stopMusic() {
    currentTrack = null;
    stopLoop();
  }

  function dispose() {
    stopMusic();
    if (ctx && typeof ctx.close === 'function') {
      ctx.close().catch(() => {});
    }
    ctx = null;
    unlocked = false;
  }

  return {
    unlock,
    setTrack,
    applyVolumes: syncMuteState,
    playSfx,
    stopMusic,
    dispose,
  };
}
