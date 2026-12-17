import { getEffectiveGain, resolveCustomAudioUrl } from './audioState.js';

const MUSIC_MAX_GAIN = 0.22;
const CUSTOM_MUSIC_MAX_VOLUME = 0.65;
const SFX_MAX_GAIN = 0.36;

// Tabla cromática amplia (Octavas 2 a 5) para composiciones PC-98 FM
const N = {
  C2: 65.41, Cs2: 69.30, D2: 73.42, Eb2: 77.78, E2: 82.41, F2: 87.31, Fs2: 92.50, G2: 98.00, Gs2: 103.83, A2: 110.00, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, Eb3: 155.56, E3: 164.81, F3: 174.61, Fs3: 185.00, G3: 196.00, Gs3: 207.65, A3: 220.00, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, Eb4: 311.13, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.00, Gs4: 415.30, A4: 440.00, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, Eb5: 622.25, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.00,
};

function seq(...bars) {
  return bars.flat();
}

// Percusión: 1 = Kick, 2 = Hi-Hat cerrado, 3 = Caja FM/ruido, 4 = Tom oscuro / Acento
const TRACKS = {
  title: {
    stepMs: 260,
    baseCutoff: 2100,
    lead: seq(
      [N.D4, 0, 0, 0, N.A4, 0, 0, 0, N.Bb4, 0, N.A4, 0, N.G4, 0, N.F4, 0],
      [N.E4, 0, N.F4, 0, N.G4, 0, N.E4, 0, N.D4, 0, 0, 0, N.Cs4, 0, 0, 0],
      [N.D4, 0, N.F4, 0, N.A4, 0, N.D5, 0, N.C5, 0, N.Bb4, 0, N.A4, 0, N.G4, 0],
      [N.F4, 0, N.G4, 0, N.A4, 0, N.E4, 0, N.F4, 0, N.E4, 0, N.D4, 0, 0, 0]
    ),
    arp: seq(
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      [N.D3, N.F3, N.A3, N.D4, N.C3, N.E3, N.G3, N.C4, N.Bb2, N.D3, N.F3, N.Bb3, N.A2, N.Cs3, N.E3, N.A3],
      [N.D3, N.A3, N.D4, N.F4, N.C3, N.G3, N.C4, N.E4, N.Bb2, N.F3, N.Bb3, N.D4, N.G2, N.D3, N.G3, N.Bb3],
      [N.D3, N.F3, N.A3, N.D4, N.G2, N.D3, N.G3, N.Bb3, N.A2, N.E3, N.A3, N.Cs4, N.D3, N.A3, N.D4, 0]
    ),
    bass: seq(
      [N.D2, 0, 0, 0, 0, 0, 0, 0, N.Bb2, 0, 0, 0, 0, 0, 0, 0],
      [N.C2, 0, 0, 0, 0, 0, 0, 0, N.A2, 0, 0, 0, 0, 0, N.A2, 0],
      [N.D2, 0, 0, 0, N.D3, 0, 0, 0, N.C2, 0, 0, 0, N.Bb2, 0, 0, 0],
      [N.D2, 0, 0, 0, N.G2, 0, 0, 0, N.A2, 0, 0, 0, N.D2, 0, 0, 0]
    ),
    pad: seq(
      [[N.D3, N.A3], 0, 0, 0, 0, 0, 0, 0, [N.Bb2, N.F3], 0, 0, 0, 0, 0, 0, 0],
      [[N.C3, N.G3], 0, 0, 0, 0, 0, 0, 0, [N.A2, N.E3], 0, 0, 0, 0, 0, 0, 0],
      [[N.D3, N.F3], 0, 0, 0, 0, 0, 0, 0, [N.C3, N.E3], 0, 0, 0, 0, 0, 0, 0],
      [[N.Bb2, N.D3], 0, 0, 0, 0, 0, 0, 0, [N.A2, N.Cs3], 0, 0, 0, 0, 0, 0, 0]
    ),
    percussion: seq(
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 4, 0, 2, 0],
      [1, 0, 2, 0, 4, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 0],
      [1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 4, 0, 1, 0, 0, 0]
    ),
    leadOpts: { carrierType: 'sine', modRatio: 2, modIndex: 1.8, gain: 0.24, decay: 0.56 },
    arpOpts: { carrierType: 'triangle', modRatio: 3, modIndex: 1.1, gain: 0.11, decay: 0.22 },
    bassOpts: { carrierType: 'triangle', modRatio: 1, modIndex: 1.2, gain: 0.34, decay: 0.72 },
    padOpts: { carrierType: 'sine', modRatio: 1, modIndex: 0.7, gain: 0.11, decay: 1.15, attack: 0.08 },
  },

  tavern: {
    stepMs: 245,
    baseCutoff: 2350,
    lead: seq(
      [N.A3, 0, N.C4, 0, N.E4, 0, N.D4, 0, N.C4, 0, N.B3, 0, N.A3, 0, 0, 0],
      [N.C4, 0, N.E4, 0, N.G4, 0, N.E4, 0, N.D4, 0, N.C4, 0, N.B3, 0, 0, 0],
      [N.A4, 0, N.G4, 0, N.E4, 0, N.D4, 0, N.C4, 0, N.D4, 0, N.E4, 0, N.C4, 0],
      [N.B3, 0, N.D4, 0, N.E4, 0, N.G4, 0, N.E4, 0, N.B3, 0, N.A3, 0, 0, 0]
    ),
    arp: seq(
      [0, N.E3, 0, N.A3, 0, N.E3, 0, N.A3, 0, N.E3, 0, N.G3, 0, N.E3, 0, N.A3],
      [N.C3, N.G3, N.C4, N.E4, N.G2, N.D3, N.G3, N.B3, N.F2, N.C3, N.F3, N.A3, N.E2, N.B2, N.E3, N.Gs3],
      [N.A2, N.E3, N.A3, N.C4, N.G2, N.D3, N.G3, N.B3, N.F2, N.C3, N.F3, N.A3, N.C3, N.G3, N.C4, N.E4],
      [N.D3, N.A3, N.D4, N.F4, N.E3, N.B3, N.E4, N.G4, N.E2, N.B2, N.E3, N.Gs3, N.A2, N.E3, N.A3, 0]
    ),
    bass: seq(
      [N.A2, 0, 0, 0, N.E2, 0, 0, 0, N.A2, 0, 0, 0, N.E2, 0, 0, 0],
      [N.C3, 0, 0, 0, N.G2, 0, 0, 0, N.F2, 0, 0, 0, N.E2, 0, 0, 0],
      [N.A2, 0, 0, N.E3, N.G2, 0, 0, N.D3, N.F2, 0, 0, N.C3, N.C3, 0, 0, 0],
      [N.D2, 0, 0, 0, N.E2, 0, 0, 0, N.E2, 0, N.E3, 0, N.A2, 0, 0, 0]
    ),
    pad: seq(
      [[N.A2, N.E3], 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      [[N.C3, N.G3], 0, 0, 0, 0, 0, 0, 0, [N.E3, N.B3], 0, 0, 0, 0, 0, 0, 0],
      [[N.A2, N.C3], 0, 0, 0, 0, 0, 0, 0, [N.F2, N.C3], 0, 0, 0, 0, 0, 0, 0],
      [[N.D3, N.A3], 0, 0, 0, 0, 0, 0, 0, [N.E2, N.B2], 0, 0, 0, 0, 0, 0, 0]
    ),
    percussion: seq(
      [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      [1, 0, 0, 2, 0, 0, 2, 0, 1, 0, 0, 2, 0, 0, 2, 0],
      [1, 0, 2, 0, 4, 0, 2, 0, 1, 0, 2, 0, 4, 0, 2, 2],
      [1, 0, 2, 0, 4, 0, 2, 0, 1, 0, 4, 0, 1, 0, 0, 0]
    ),
    leadOpts: { carrierType: 'triangle', modRatio: 2, modIndex: 1.3, gain: 0.22, decay: 0.34 },
    arpOpts: { carrierType: 'sine', modRatio: 2, modIndex: 0.9, gain: 0.12, decay: 0.19 },
    bassOpts: { carrierType: 'sine', modRatio: 1, modIndex: 1.0, gain: 0.30, decay: 0.44 },
    padOpts: { carrierType: 'sine', modRatio: 1, modIndex: 0.6, gain: 0.09, decay: 1.0, attack: 0.07 },
  },

  explore_day: {
    stepMs: 225,
    baseCutoff: 2450,
    lead: seq(
      [N.E4, 0, N.B3, 0, N.G4, 0, N.Fs4, 0, N.E4, 0, 0, 0, N.D4, 0, 0, 0],
      [N.E4, 0, N.G4, 0, N.B4, 0, N.A4, 0, N.G4, 0, N.Fs4, 0, N.E4, 0, 0, 0],
      [N.C4, 0, N.E4, 0, N.G4, 0, N.B4, 0, N.A4, 0, N.G4, 0, N.Fs4, 0, N.E4, 0],
      [N.D4, 0, N.Fs4, 0, N.A4, 0, N.Fs4, 0, N.B4, 0, N.G4, 0, N.E4, 0, 0, 0]
    ),
    arp: seq(
      [0, 0, N.E3, N.B3, 0, 0, N.E3, N.B3, 0, 0, N.D3, N.A3, 0, 0, N.D3, N.A3],
      [N.E3, N.G3, N.B3, N.E4, N.E3, N.G3, N.B3, N.E4, N.D3, N.Fs3, N.A3, N.D4, N.E3, N.G3, N.B3, N.E4],
      [N.C3, N.E3, N.G3, N.C4, N.C3, N.G3, N.C4, N.E4, N.A2, N.E3, N.A3, N.C4, N.B2, N.Fs3, N.B3, N.D4],
      [N.D3, N.A3, N.D4, N.Fs4, N.B2, N.Fs3, N.B3, N.Eb4, N.E3, N.B3, N.E4, N.G4, N.E3, N.B3, N.E4, 0]
    ),
    bass: seq(
      [N.E2, 0, 0, 0, N.E2, 0, 0, N.B2, N.E2, 0, 0, 0, N.D2, 0, 0, 0],
      [N.E2, 0, 0, N.B2, N.E2, 0, 0, N.B2, N.D2, 0, 0, N.A2, N.E2, 0, 0, 0],
      [N.C2, 0, 0, N.G2, N.C3, 0, 0, N.G2, N.A2, 0, 0, N.E2, N.B2, 0, 0, 0],
      [N.D2, 0, 0, N.A2, N.B2, 0, 0, N.Fs2, N.E2, 0, N.B2, 0, N.E2, 0, 0, 0]
    ),
    pad: seq(
      [[N.E3, N.B3], 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      [[N.E3, N.G3], 0, 0, 0, 0, 0, 0, 0, [N.D3, N.A3], 0, 0, 0, 0, 0, 0, 0],
      [[N.C3, N.G3], 0, 0, 0, 0, 0, 0, 0, [N.A2, N.E3], 0, 0, 0, 0, 0, 0, 0],
      [[N.D3, N.A3], 0, 0, 0, 0, 0, 0, 0, [N.B2, N.Fs3], 0, 0, 0, 0, 0, 0, 0]
    ),
    percussion: seq(
      [1, 0, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0, 0, 2, 0],
      [1, 0, 2, 0, 0, 0, 2, 0, 1, 0, 2, 0, 4, 0, 2, 0],
      [1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 2],
      [1, 0, 2, 0, 3, 0, 2, 1, 1, 2, 3, 0, 4, 0, 2, 0]
    ),
    leadOpts: { carrierType: 'triangle', modRatio: 3, modIndex: 1.3, gain: 0.21, decay: 0.28 },
    arpOpts: { carrierType: 'sine', modRatio: 2, modIndex: 1.0, gain: 0.11, decay: 0.18 },
    bassOpts: { carrierType: 'sine', modRatio: 1, modIndex: 1.0, gain: 0.30, decay: 0.34 },
    padOpts: { carrierType: 'sine', modRatio: 1, modIndex: 0.6, gain: 0.08, decay: 0.9, attack: 0.06 },
  },

  explore_corrupted: {
    stepMs: 215,
    baseCutoff: 2550,
    lead: seq(
      [N.Fs4, 0, 0, N.G4, 0, 0, N.Fs4, 0, N.E4, 0, 0, N.D4, N.Cs4, 0, 0, 0],
      [N.Fs4, 0, N.A4, 0, N.G4, 0, N.Fs4, 0, N.E4, 0, N.Fs4, 0, N.D4, 0, N.Cs4, 0],
      [N.B3, 0, N.D4, 0, N.Fs4, 0, N.A4, 0, N.G4, 0, N.Fs4, 0, N.E4, 0, N.G4, 0],
      [N.A4, 0, N.G4, 0, N.Fs4, 0, N.E4, 0, N.D4, 0, N.Cs4, 0, N.Fs4, 0, 0, 0]
    ),
    arp: seq(
      [N.Fs3, 0, N.Cs4, 0, N.Fs3, 0, N.Cs4, 0, N.E3, 0, N.B3, 0, N.Cs3, 0, N.G3, 0],
      [N.Fs3, N.A3, N.Cs4, N.Fs4, N.D3, N.G3, N.B3, N.D4, N.E3, N.G3, N.B3, N.E4, N.Cs3, N.E3, N.G3, N.Cs4],
      [N.B2, N.Fs3, N.B3, N.D4, N.G2, N.D3, N.G3, N.B3, N.E2, N.B2, N.E3, N.G3, N.Cs3, N.G3, N.Cs4, N.E4],
      [N.D3, N.A3, N.D4, N.Fs4, N.G2, N.D3, N.G3, N.B3, N.Cs3, N.Gs3, N.Cs4, N.F4, N.Fs3, N.Cs4, N.Fs4, 0]
    ),
    bass: seq(
      [N.Fs2, 0, 0, N.Cs3, N.Fs2, 0, 0, 0, N.E2, 0, 0, N.B2, N.Cs2, 0, 0, 0],
      [N.Fs2, 0, N.Fs2, 0, N.D2, 0, N.A2, 0, N.E2, 0, N.B2, 0, N.Cs2, 0, N.Gs2, 0],
      [N.B2, 0, 0, N.Fs2, N.G2, 0, 0, N.D2, N.E2, 0, 0, N.B2, N.Cs2, 0, N.G2, 0],
      [N.D2, 0, N.A2, 0, N.G2, 0, N.D3, 0, N.Cs2, 0, N.Gs2, 0, N.Fs2, 0, 0, 0]
    ),
    pad: seq(
      [[N.Fs3, N.Cs4], 0, 0, 0, 0, 0, 0, 0, [N.E3, N.B3], 0, 0, 0, 0, 0, 0, 0],
      [[N.Fs3, N.A3], 0, 0, 0, 0, 0, 0, 0, [N.Cs3, N.G3], 0, 0, 0, 0, 0, 0, 0],
      [[N.B2, N.Fs3], 0, 0, 0, 0, 0, 0, 0, [N.E3, N.G3], 0, 0, 0, 0, 0, 0, 0],
      [[N.D3, N.A3], 0, 0, 0, 0, 0, 0, 0, [N.Cs3, N.Gs3], 0, 0, 0, 0, 0, 0, 0]
    ),
    percussion: seq(
      [1, 0, 2, 0, 0, 0, 2, 0, 1, 0, 2, 0, 4, 0, 2, 0],
      [1, 0, 2, 2, 4, 0, 2, 0, 1, 0, 2, 2, 3, 0, 2, 0],
      [1, 0, 2, 0, 3, 0, 2, 1, 1, 0, 2, 0, 3, 2, 4, 2],
      [1, 2, 3, 0, 1, 2, 3, 1, 1, 0, 3, 2, 4, 3, 2, 0]
    ),
    leadOpts: { carrierType: 'sine', modRatio: 2.5, modIndex: 2.0, gain: 0.21, decay: 0.32 },
    arpOpts: { carrierType: 'triangle', modRatio: 2, modIndex: 1.4, gain: 0.12, decay: 0.17 },
    bassOpts: { carrierType: 'triangle', modRatio: 1, modIndex: 1.5, gain: 0.33, decay: 0.3 },
    padOpts: { carrierType: 'sine', modRatio: 1.5, modIndex: 0.9, gain: 0.08, decay: 0.85, attack: 0.05 },
  },

  explore_night: {
    stepMs: 225,
    baseCutoff: 2300,
    lead: seq(
      [N.C4, 0, 0, N.Eb4, 0, 0, N.D4, 0, N.C4, 0, 0, N.Gs4, N.G4, 0, 0, 0],
      [N.C5, 0, 0, N.B4, 0, N.G4, 0, N.Eb4, N.F4, 0, N.Eb4, 0, N.D4, 0, 0, 0],
      [N.C4, 0, N.G4, 0, N.Gs4, 0, N.G4, 0, N.F4, 0, N.Eb4, 0, N.D4, 0, N.Eb4, 0],
      [N.G4, 0, N.F4, 0, N.Eb4, 0, N.D4, 0, N.C4, 0, N.B3, 0, N.C4, 0, 0, 0]
    ),
    arp: seq(
      [N.C3, 0, N.G3, 0, N.Eb3, 0, N.G3, 0, N.Gs2, 0, N.Eb3, 0, N.G2, 0, N.D3, 0],
      [N.C3, N.Eb3, N.G3, N.C4, N.G2, N.D3, N.G3, N.B3, N.F2, N.C3, N.F3, N.Gs3, N.G2, N.D3, N.G3, N.B3],
      [N.C3, N.G3, N.C4, N.Eb4, N.Gs2, N.Eb3, N.Gs3, N.C4, N.F2, N.C3, N.F3, N.Gs3, N.G2, N.B2, N.D3, N.G3],
      [N.Gs2, N.Eb3, N.Gs3, N.C4, N.F2, N.C3, N.F3, N.Gs3, N.G2, N.D3, N.G3, N.B3, N.C3, N.G3, N.C4, 0]
    ),
    bass: seq(
      [N.C2, 0, 0, 0, N.C2, 0, N.G2, 0, N.Gs2, 0, 0, 0, N.G2, 0, 0, 0],
      [N.C2, 0, 0, N.G2, N.G2, 0, 0, N.D2, N.F2, 0, 0, N.C3, N.G2, 0, 0, 0],
      [N.C2, 0, N.C3, 0, N.Gs2, 0, N.Eb3, 0, N.F2, 0, N.C3, 0, N.G2, 0, N.D3, 0],
      [N.Gs2, 0, 0, 0, N.F2, 0, 0, 0, N.G2, 0, N.G2, 0, N.C2, 0, 0, 0]
    ),
    pad: seq(
      [[N.C3, N.G3], 0, 0, 0, 0, 0, 0, 0, [N.Gs2, N.Eb3], 0, 0, 0, 0, 0, 0, 0],
      [[N.C3, N.Eb3], 0, 0, 0, 0, 0, 0, 0, [N.G2, N.D3], 0, 0, 0, 0, 0, 0, 0],
      [[N.C3, N.G3], 0, 0, 0, 0, 0, 0, 0, [N.F2, N.C3], 0, 0, 0, 0, 0, 0, 0],
      [[N.Gs2, N.Eb3], 0, 0, 0, 0, 0, 0, 0, [N.G2, N.B2], 0, 0, 0, 0, 0, 0, 0]
    ),
    percussion: seq(
      [1, 0, 0, 0, 4, 0, 2, 0, 1, 0, 0, 0, 4, 0, 2, 0],
      [1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 2, 0, 3, 0, 4, 2],
      [1, 0, 2, 1, 3, 0, 2, 0, 1, 2, 4, 0, 3, 0, 2, 2],
      [1, 2, 3, 0, 1, 4, 3, 1, 1, 2, 3, 2, 4, 3, 1, 0]
    ),
    leadOpts: { carrierType: 'sine', modRatio: 2.5, modIndex: 2.2, gain: 0.22, decay: 0.44 },
    arpOpts: { carrierType: 'triangle', modRatio: 1.5, modIndex: 1.4, gain: 0.11, decay: 0.2 },
    bassOpts: { carrierType: 'triangle', modRatio: 0.5, modIndex: 1.6, gain: 0.35, decay: 0.42 },
    padOpts: { carrierType: 'sine', modRatio: 1, modIndex: 0.8, gain: 0.10, decay: 1.1, attack: 0.06 },
  },

  combat: {
    stepMs: 175,
    baseCutoff: 3000,
    lead: seq(
      [N.D4, 0, N.A4, 0, N.F4, N.E4, N.D4, 0, N.Bb4, 0, N.A4, 0, N.G4, N.F4, N.E4, 0],
      [N.D4, N.F4, N.A4, N.D5, N.C5, N.Bb4, N.A4, N.G4, N.F4, N.G4, N.A4, N.Bb4, N.A4, 0, N.E4, 0],
      [N.D5, 0, N.D5, N.C5, N.Bb4, 0, N.A4, N.G4, N.A4, 0, N.F4, N.G4, N.A4, 0, N.Cs5, 0],
      [N.D5, N.E5, N.F5, N.E5, N.D5, N.C5, N.Bb4, N.A4, N.G4, N.A4, N.Bb4, N.Cs5, N.D5, 0, N.A4, 0]
    ),
    arp: seq(
      [N.D3, N.A3, N.D4, N.A3, N.D3, N.A3, N.D4, N.A3, N.Bb2, N.F3, N.Bb3, N.F3, N.A2, N.E3, N.A3, N.E3],
      [N.D3, N.F3, N.A3, N.D4, N.C3, N.E3, N.G3, N.C4, N.Bb2, N.D3, N.F3, N.Bb3, N.A2, N.Cs3, N.E3, N.A3],
      [N.D4, N.A3, N.F3, N.A3, N.Bb3, N.F3, N.D3, N.F3, N.G3, N.D3, N.Bb2, N.D3, N.A3, N.E3, N.Cs3, N.E3],
      [N.D4, N.F4, N.A4, N.F4, N.C4, N.E4, N.G4, N.E4, N.Bb3, N.D4, N.F4, N.D4, N.A3, N.Cs4, N.E4, N.A4]
    ),
    bass: seq(
      [N.D2, 0, N.D3, 0, N.D2, 0, N.D3, 0, N.Bb2, 0, N.F2, 0, N.A2, 0, N.E2, 0],
      [N.D2, N.D2, N.D3, N.D2, N.C2, N.C2, N.C3, N.C2, N.Bb2, N.Bb2, N.F2, N.Bb2, N.A2, N.A2, N.Cs3, N.A2],
      [N.D2, N.D3, N.D2, N.D3, N.Bb2, N.F3, N.Bb2, N.F3, N.G2, N.D3, N.G2, N.D3, N.A2, N.E3, N.A2, N.Cs3],
      [N.D2, N.D3, N.D2, N.D3, N.C2, N.C3, N.C2, N.C3, N.Bb2, N.Bb2, N.G2, N.G2, N.A2, N.Cs3, N.E3, N.A2]
    ),
    pad: seq(
      [[N.D3, N.A3], 0, 0, 0, 0, 0, 0, 0, [N.Bb2, N.F3], 0, 0, 0, [N.A2, N.E3], 0, 0, 0],
      [[N.D3, N.F3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.Bb2, N.D3], 0, 0, 0, [N.A2, N.Cs3], 0, 0, 0],
      [[N.D3, N.A3], 0, 0, 0, [N.Bb2, N.F3], 0, 0, 0, [N.G2, N.D3], 0, 0, 0, [N.A2, N.E3], 0, 0, 0],
      [[N.D3, N.A3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.G2, N.D3], 0, 0, 0, [N.A2, N.Cs3], 0, 0, 0]
    ),
    percussion: seq(
      [1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 2, 0, 3, 0, 2, 2],
      [1, 2, 2, 0, 3, 0, 2, 1, 1, 2, 2, 0, 3, 2, 4, 2],
      [1, 2, 3, 2, 1, 2, 3, 1, 1, 2, 3, 2, 1, 3, 4, 2],
      [1, 2, 3, 2, 1, 1, 3, 2, 1, 2, 3, 1, 3, 3, 4, 1]
    ),
    leadOpts: { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.2, gain: 0.19, decay: 0.17 },
    arpOpts: { carrierType: 'triangle', modRatio: 2, modIndex: 1.4, gain: 0.11, decay: 0.12 },
    bassOpts: { carrierType: 'triangle', modRatio: 1, modIndex: 1.8, gain: 0.34, decay: 0.18 },
    padOpts: { carrierType: 'sine', modRatio: 1, modIndex: 0.8, gain: 0.08, decay: 0.7, attack: 0.04 },
  },

  boss: {
    stepMs: 162,
    baseCutoff: 3400,
    lead: seq(
      [N.E4, 0, N.B4, 0, N.C5, 0, N.B4, 0, N.G4, 0, N.Fs4, 0, N.E4, 0, N.D4, 0],
      [N.E4, N.G4, N.B4, N.E5, N.D5, N.C5, N.B4, N.A4, N.G4, N.A4, N.B4, N.C5, N.B4, 0, N.Fs4, 0],
      [N.E5, 0, N.Eb5, N.E5, N.G5, 0, N.Fs5, N.E5, N.D5, 0, N.C5, N.B4, N.A4, N.B4, N.C5, N.D5],
      [N.E5, N.D5, N.C5, N.B4, N.A4, N.G4, N.Fs4, N.G4, N.A4, N.B4, N.C5, N.Eb5, N.E5, 0, N.B4, 0]
    ),
    arp: seq(
      [N.E3, N.B3, N.E4, N.B3, N.C3, N.G3, N.C4, N.G3, N.D3, N.A3, N.D4, N.A3, N.B2, N.Fs3, N.B3, N.Fs3],
      [N.E3, N.G3, N.B3, N.E4, N.D3, N.Fs3, N.A3, N.D4, N.C3, N.E3, N.G3, N.C4, N.B2, N.Eb3, N.Fs3, N.B3],
      [N.E4, N.B3, N.G3, N.B3, N.C4, N.G3, N.E3, N.G3, N.A3, N.E3, N.C3, N.E3, N.B3, N.Fs3, N.Eb3, N.Fs3],
      [N.E4, N.G4, N.B4, N.G4, N.D4, N.Fs4, N.A4, N.Fs4, N.C4, N.E4, N.G4, N.E4, N.B3, N.Eb4, N.Fs4, N.B4]
    ),
    bass: seq(
      [N.E2, N.E2, N.E3, N.E2, N.C2, N.C2, N.G2, N.C2, N.D2, N.D2, N.A2, N.D2, N.B2, N.B2, N.Fs2, N.B2],
      [N.E2, N.E3, N.E2, N.E3, N.D2, N.A2, N.D2, N.A2, N.C2, N.G2, N.C2, N.G2, N.B2, N.Fs3, N.B2, N.Fs2],
      [N.E2, N.E3, N.B2, N.E3, N.C2, N.G2, N.C3, N.G2, N.A2, N.E3, N.A2, N.E3, N.B2, N.Fs3, N.Eb3, N.B2],
      [N.E2, N.E3, N.E2, N.E3, N.D2, N.D3, N.D2, N.D3, N.C2, N.C3, N.A2, N.A2, N.B2, N.Eb3, N.Fs3, N.B2]
    ),
    pad: seq(
      [[N.E3, N.B3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.D3, N.A3], 0, 0, 0, [N.B2, N.Fs3], 0, 0, 0],
      [[N.E3, N.G3], 0, 0, 0, [N.D3, N.A3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.B2, N.Eb3], 0, 0, 0],
      [[N.E3, N.B3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.A2, N.E3], 0, 0, 0, [N.B2, N.Fs3], 0, 0, 0],
      [[N.E3, N.B3], 0, 0, 0, [N.D3, N.A3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.B2, N.Eb3], 0, 0, 0]
    ),
    percussion: seq(
      [1, 2, 3, 2, 1, 2, 3, 1, 1, 2, 3, 2, 1, 3, 4, 2],
      [1, 2, 3, 2, 1, 1, 3, 2, 1, 2, 3, 2, 1, 3, 4, 2],
      [1, 2, 3, 1, 1, 2, 3, 1, 1, 2, 3, 1, 3, 3, 4, 2],
      [1, 1, 3, 2, 1, 1, 3, 1, 1, 2, 3, 3, 4, 3, 4, 1]
    ),
    leadOpts: { carrierType: 'sawtooth', modRatio: 3, modIndex: 2.6, gain: 0.20, decay: 0.16 },
    arpOpts: { carrierType: 'square', modRatio: 2, modIndex: 1.5, gain: 0.09, decay: 0.11 },
    bassOpts: { carrierType: 'sawtooth', modRatio: 1, modIndex: 2.1, gain: 0.30, decay: 0.16 },
    padOpts: { carrierType: 'sawtooth', modRatio: 1, modIndex: 1.0, gain: 0.07, decay: 0.65, attack: 0.03 },
  },

  boss_phase2: {
    stepMs: 138,
    baseCutoff: 4400,
    lead: seq(
      [N.E5, N.B4, N.G4, N.E5, N.F5, N.E5, N.D5, N.C5, N.B4, N.C5, N.D5, N.E5, N.Eb5, N.B4, N.Fs4, N.B4],
      [N.E5, N.Fs5, N.G5, N.E5, N.F5, N.D5, N.B4, N.D5, N.C5, N.D5, N.E5, N.G5, N.Fs5, N.Eb5, N.B4, N.Eb5],
      [N.G5, 0, N.Fs5, N.E5, N.F5, 0, N.E5, N.D5, N.E5, N.D5, N.C5, N.B4, N.A4, N.B4, N.C5, N.Eb5],
      [N.E5, N.G5, N.A5, N.G5, N.Fs5, N.E5, N.Eb5, N.E5, N.F5, N.E5, N.D5, N.C5, N.B4, N.Eb5, N.E5, 0]
    ),
    arp: seq(
      [N.E4, N.B3, N.G3, N.B3, N.F4, N.C4, N.A3, N.C4, N.D4, N.A3, N.F3, N.A3, N.Eb4, N.B3, N.Fs3, N.B3],
      [N.E4, N.G4, N.B4, N.E5, N.F4, N.A4, N.D5, N.F5, N.C4, N.E4, N.G4, N.C5, N.B3, N.Eb4, N.Fs4, N.B4],
      [N.E4, N.B4, N.G4, N.E4, N.D4, N.A4, N.F4, N.D4, N.C4, N.G4, N.E4, N.C4, N.B3, N.Fs4, N.Eb4, N.B3],
      [N.E4, N.G4, N.B4, N.E5, N.D4, N.Fs4, N.A4, N.D5, N.C4, N.E4, N.G4, N.C5, N.B3, N.Eb4, N.Fs4, N.B4]
    ),
    bass: seq(
      [N.E2, N.E3, N.E2, N.E3, N.F2, N.F3, N.F2, N.F3, N.D2, N.D3, N.D2, N.D3, N.B2, N.Fs3, N.B2, N.Eb3],
      [N.E2, N.E3, N.E2, N.E3, N.D2, N.D3, N.D2, N.D3, N.C2, N.C3, N.C2, N.C3, N.B2, N.Fs3, N.Eb3, N.B2],
      [N.E2, N.E3, N.B2, N.E3, N.D2, N.A2, N.D3, N.A2, N.C2, N.G2, N.C3, N.G2, N.B2, N.Fs3, N.B2, N.Eb3],
      [N.E2, N.E3, N.E2, N.E3, N.F2, N.C3, N.F2, N.C3, N.G2, N.D3, N.C2, N.G2, N.B2, N.Eb3, N.Fs3, N.B2]
    ),
    pad: seq(
      [[N.E3, N.B3], 0, 0, 0, [N.F3, N.C4], 0, 0, 0, [N.D3, N.A3], 0, 0, 0, [N.B2, N.Eb3], 0, 0, 0],
      [[N.E3, N.G3], 0, 0, 0, [N.D3, N.A3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.B2, N.Fs3], 0, 0, 0],
      [[N.E3, N.B3], 0, 0, 0, [N.D3, N.A3], 0, 0, 0, [N.C3, N.G3], 0, 0, 0, [N.B2, N.Eb3], 0, 0, 0],
      [[N.E3, N.B3], 0, 0, 0, [N.F3, N.C4], 0, 0, 0, [N.G3, N.D4], 0, 0, 0, [N.B2, N.Eb3], 0, 0, 0]
    ),
    percussion: seq(
      [1, 2, 3, 2, 1, 1, 3, 2, 1, 2, 3, 2, 1, 3, 4, 2],
      [1, 1, 3, 2, 1, 2, 3, 1, 1, 1, 3, 2, 1, 3, 4, 3],
      [1, 2, 3, 1, 1, 2, 3, 1, 1, 2, 3, 1, 4, 3, 3, 2],
      [1, 1, 3, 2, 1, 1, 3, 1, 1, 3, 1, 3, 4, 4, 3, 1]
    ),
    leadOpts: { carrierType: 'sawtooth', modRatio: 3, modIndex: 3.1, gain: 0.20, decay: 0.14 },
    arpOpts: { carrierType: 'square', modRatio: 2, modIndex: 1.8, gain: 0.10, decay: 0.1 },
    bassOpts: { carrierType: 'sawtooth', modRatio: 1, modIndex: 2.4, gain: 0.31, decay: 0.14 },
    padOpts: { carrierType: 'sawtooth', modRatio: 1, modIndex: 1.2, gain: 0.08, decay: 0.55, attack: 0.02 },
  },
};

export function createSoundEngine(initialState) {
  let state = { ...initialState };
  let ctx = null;
  let musicGain = null;
  let musicFilter = null;
  let sfxGain = null;
  let noiseBuffer = null;
  let unlocked = false;
  let currentTrack = null;
  let stepIndex = 0;
  let loopCount = 0;
  let intensity = 0;
  let timerId = null;
  let customAudio = null;
  let customAudioUrl = null;

  function ensureContext() {
    if (ctx) return true;
    const AudioCtx =
      typeof window !== 'undefined' &&
      (window.AudioContext || window.webkitAudioContext);
    if (!AudioCtx) return false;

    ctx = new AudioCtx();

    const masterComp = ctx.createDynamicsCompressor();
    masterComp.threshold.value = -12;
    masterComp.knee.value = 18;
    masterComp.ratio.value = 6;
    masterComp.attack.value = 0.004;
    masterComp.release.value = 0.18;
    masterComp.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicFilter = ctx.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = 2400;
    musicFilter.Q.value = 0.85;
    musicGain.connect(musicFilter);
    musicFilter.connect(masterComp);

    sfxGain = ctx.createGain();
    const sfxFilter = ctx.createBiquadFilter();
    sfxFilter.type = 'lowpass';
    sfxFilter.frequency.value = 5400;
    sfxFilter.Q.value = 0.7;
    sfxGain.connect(sfxFilter);
    sfxFilter.connect(masterComp);

    // Buffer de ruido blanco reutilizable para pasos, golpes y cortes
    const sampleRate = ctx.sampleRate;
    noiseBuffer = ctx.createBuffer(1, sampleRate, sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < sampleRate; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }

    applyVolumes(state);
    updateFilterCutoff();
    return true;
  }

  function updateFilterCutoff() {
    if (!ctx || !musicFilter) return;
    const track = currentTrack ? TRACKS[currentTrack] : null;
    const base = track?.baseCutoff || 2400;
    const boost = intensity >= 2 ? 1050 : intensity === 1 ? 450 : 0;
    const targetCutoff = Math.min(6200, base + boost);
    musicFilter.frequency.setTargetAtTime(targetCutoff, ctx.currentTime, 0.12);
  }

  function applyCustomAudioVolume() {
    if (!customAudio) return;
    customAudio.volume = getEffectiveGain(state.musicVolume, state.muted, CUSTOM_MUSIC_MAX_VOLUME);
  }

  function stopCustomAudio({ resetTime = false } = {}) {
    if (!customAudio) return;
    customAudio.pause();
    if (resetTime) {
      try {
        customAudio.currentTime = 0;
      } catch {
        // Ignorar si el medio aún no permite reposicionar currentTime
      }
    }
  }

  function startCustomAudio(url) {
    if (typeof Audio === 'undefined') return false;
    stopLoop();
    if (!customAudio || customAudioUrl !== url) {
      stopCustomAudio({ resetTime: true });
      customAudio = new Audio(url);
      customAudio.loop = true;
      customAudio.preload = 'auto';
      customAudioUrl = url;
    }
    applyCustomAudioVolume();
    const playPromise = customAudio.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {});
    }
    return true;
  }

  function applyVolumes(nextState) {
    state = { ...nextState };
    applyCustomAudioVolume();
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
    env.gain.linearRampToValueAtTime(gain, startTime + 0.004);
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
    const idx = stepIndex % 64;
    const bar = Math.floor(idx / 16); // 0..3 -> escala de tranquilo a tenso
    const barIntensity = Math.min(2, Math.floor((bar + (loopCount > 0 ? 1 : 0) + intensity) / 2));
    const modScale = bar === 0 && loopCount === 0 && intensity === 0 ? 0.82 : 0.95 + bar * 0.08 + intensity * 0.08;

    const leadFreq = track.lead[idx];
    const arpFreq = track.arp?.[idx];
    const bassFreq = track.bass[idx];
    const padChord = track.pad?.[idx];

    if (leadFreq) {
      playFmNote(musicGain, leadFreq, now, track.leadOpts.decay, {
        ...track.leadOpts,
        modIndex: track.leadOpts.modIndex * modScale,
      });
    }

    if (arpFreq && (bar >= 1 || loopCount > 0 || intensity > 0)) {
      const arpGainScale = bar === 0 && intensity === 0 ? 0.65 : bar >= 2 || intensity >= 2 ? 1.15 : 0.9;
      playFmNote(musicGain, arpFreq, now, track.arpOpts.decay, {
        ...track.arpOpts,
        gain: track.arpOpts.gain * arpGainScale,
        modIndex: track.arpOpts.modIndex * modScale,
      });
    }

    if (bassFreq) {
      playFmNote(musicGain, bassFreq, now, track.bassOpts.decay, track.bassOpts);
    }

    if (Array.isArray(padChord) && track.padOpts) {
      for (const noteFreq of padChord) {
        if (noteFreq) {
          playFmNote(musicGain, noteFreq, now, track.padOpts.decay, track.padOpts);
        }
      }
    }

    if (track.percussion) {
      const hit = track.percussion[idx];
      const percBoost = barIntensity >= 2 ? 1.15 : 1;
      if (hit === 1) {
        playFmNote(musicGain, 118, now, 0.095, {
          carrierType: 'sine',
          modRatio: 1,
          modIndex: 1.6,
          gain: 0.34 * percBoost,
          endFreq: 42,
        });
      } else if (hit === 2) {
        playNoise(musicGain, now, 0.048, {
          filterType: 'highpass',
          freq: 3800,
          q: 0.7,
          gain: 0.085 * percBoost,
        });
      } else if (hit === 3) {
        playNoise(musicGain, now, 0.09, {
          filterType: 'bandpass',
          freq: 1950,
          q: 0.9,
          gain: 0.16 * percBoost,
        });
        playFmNote(musicGain, 195, now, 0.075, {
          carrierType: 'triangle',
          modIndex: 1.4,
          gain: 0.16 * percBoost,
          endFreq: 95,
        });
      } else if (hit === 4) {
        playFmNote(musicGain, 155, now, 0.13, {
          carrierType: 'sine',
          modRatio: 1.5,
          modIndex: 1.8,
          gain: 0.25 * percBoost,
          endFreq: 68,
        });
      }
    }

    stepIndex = (stepIndex + 1) % 64;
    if (stepIndex === 0) {
      loopCount += 1;
    }
  }

  function startLoop() {
    stopLoop();
    if (!unlocked || state.muted || !currentTrack) return;
    const track = TRACKS[currentTrack];
    if (!track) return;
    updateFilterCutoff();
    tickSequencer();
    timerId = setInterval(tickSequencer, track.stepMs);
  }

  function syncActivePlayback() {
    if (!unlocked || state.muted || !currentTrack) {
      stopLoop();
      stopCustomAudio();
      return;
    }
    const customUrl = resolveCustomAudioUrl(currentTrack, state.musicMode);
    if (customUrl && startCustomAudio(customUrl)) {
      return;
    }
    stopCustomAudio({ resetTime: true });
    if (timerId === null) {
      startLoop();
    }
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
    updateFilterCutoff();
    syncActivePlayback();
    return true;
  }

  function setTrack(trackName) {
    if (!TRACKS[trackName]) return;
    if (currentTrack === trackName) {
      if (unlocked && !state.muted) {
        syncActivePlayback();
      }
      return;
    }
    currentTrack = trackName;
    stepIndex = 0;
    loopCount = 0;
    updateFilterCutoff();
    syncActivePlayback();
  }

  function setIntensity(level = 0) {
    const clamped = Math.max(0, Math.min(2, Number(level) || 0));
    if (intensity === clamped) return;
    intensity = clamped;
    updateFilterCutoff();
  }

  function syncMuteState(nextState) {
    applyVolumes(nextState);
    syncActivePlayback();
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
        playFmNote(sfxGain, 587.33, t + 0.14, 0.18, { gain: 0.28, modIndex: 2.2 });
        break;
      case 'step':
        playNoise(sfxGain, t, 0.055, { filterType: 'bandpass', freq: 520, q: 1.5, gain: 0.22 });
        playFmNote(sfxGain, 120, t, 0.045, { carrierType: 'sine', modIndex: 0.5, gain: 0.14, endFreq: 75 });
        break;
      case 'blocked':
        playFmNote(sfxGain, 150, t, 0.09, { carrierType: 'sawtooth', modIndex: 2.0, gain: 0.22, endFreq: 95 });
        break;
      case 'miss':
        playNoise(sfxGain, t, 0.11, { filterType: 'bandpass', freq: 1400, q: 1.4, gain: 0.22 });
        playFmNote(sfxGain, 340, t, 0.08, { carrierType: 'sine', modIndex: 0.6, gain: 0.14, endFreq: 180 });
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
        playNoise(sfxGain, t, 0.08, { filterType: 'bandpass', freq: 2400, q: 0.9, gain: 0.30 });
        playFmNote(sfxGain, 480, t, 0.085, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.3, gain: 0.26, endFreq: 160 });
        playFmNote(sfxGain, 920, t + 0.02, 0.05, { carrierType: 'triangle', modRatio: 3, modIndex: 1.4, gain: 0.14, endFreq: 640 });
        break;
      case 'attack_strong':
        playNoise(sfxGain, t, 0.15, { filterType: 'bandpass', freq: 1350, q: 0.8, gain: 0.36 });
        playFmNote(sfxGain, 260, t, 0.19, { carrierType: 'sawtooth', modRatio: 1.5, modIndex: 3.4, gain: 0.34, endFreq: 62 });
        playFmNote(sfxGain, 115, t + 0.03, 0.14, { carrierType: 'sine', modIndex: 1.2, gain: 0.30, endFreq: 48 });
        break;
      case 'crit':
        playNoise(sfxGain, t, 0.15, { filterType: 'bandpass', freq: 2900, q: 0.7, gain: 0.36 });
        playFmNote(sfxGain, 587.33, t, 0.13, { carrierType: 'square', modRatio: 2, modIndex: 3.2, gain: 0.28 });
        playFmNote(sfxGain, 880, t + 0.04, 0.18, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.8, gain: 0.30 });
        playFmNote(sfxGain, 1174.66, t + 0.08, 0.22, { carrierType: 'triangle', modRatio: 3, modIndex: 2.0, gain: 0.22 });
        playFmNote(sfxGain, 120, t, 0.14, { carrierType: 'sine', modIndex: 1.5, gain: 0.32, endFreq: 48 });
        break;
      case 'skill':
        playFmNote(sfxGain, 293.66, t, 0.11, { carrierType: 'sawtooth', modRatio: 2.5, modIndex: 2.4, gain: 0.24 });
        playFmNote(sfxGain, 440, t + 0.05, 0.13, { carrierType: 'sawtooth', modRatio: 2.5, modIndex: 2.4, gain: 0.25 });
        playFmNote(sfxGain, 659.25, t + 0.11, 0.22, { carrierType: 'triangle', modRatio: 2.5, modIndex: 2.2, gain: 0.28 });
        playNoise(sfxGain, t + 0.08, 0.12, { filterType: 'highpass', freq: 2400, q: 0.9, gain: 0.22 });
        break;
      case 'defend':
        playFmNote(sfxGain, 520, t, 0.14, { carrierType: 'triangle', modRatio: 1.41, modIndex: 3.2, gain: 0.28, endFreq: 480 });
        playFmNote(sfxGain, 780, t + 0.02, 0.18, { carrierType: 'sine', modRatio: 2.2, modIndex: 2.0, gain: 0.20 });
        break;
      case 'riposte':
        playNoise(sfxGain, t, 0.07, { filterType: 'highpass', freq: 2600, q: 1.1, gain: 0.24 });
        playFmNote(sfxGain, 740, t, 0.09, { carrierType: 'triangle', modRatio: 1.41, modIndex: 2.8, gain: 0.26, endFreq: 987.77 });
        playFmNote(sfxGain, 587.33, t + 0.05, 0.13, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.4, gain: 0.28, endFreq: 880 });
        break;
      case 'guard_break':
        playNoise(sfxGain, t, 0.22, { filterType: 'bandpass', freq: 1100, q: 0.7, gain: 0.38 });
        playFmNote(sfxGain, 145, t, 0.22, { carrierType: 'sawtooth', modRatio: 1.5, modIndex: 3.6, gain: 0.36, endFreq: 52 });
        playFmNote(sfxGain, 440, t + 0.06, 0.12, { carrierType: 'triangle', modRatio: 2, modIndex: 2.0, gain: 0.26 });
        playFmNote(sfxGain, 659.25, t + 0.13, 0.22, { carrierType: 'triangle', modRatio: 2, modIndex: 2.0, gain: 0.28 });
        break;
      case 'finisher_berserker':
        playNoise(sfxGain, t, 0.24, { filterType: 'bandpass', freq: 1200, q: 0.7, gain: 0.40 });
        playFmNote(sfxGain, 220, t, 0.24, { carrierType: 'sawtooth', modRatio: 1.5, modIndex: 4.0, gain: 0.38, endFreq: 48 });
        playFmNote(sfxGain, 329.63, t + 0.06, 0.2, { carrierType: 'square', modRatio: 2, modIndex: 3.0, gain: 0.28, endFreq: 98 });
        playFmNote(sfxGain, 98, t + 0.12, 0.26, { carrierType: 'sine', modIndex: 1.8, gain: 0.34, endFreq: 42 });
        break;
      case 'finisher_rogue':
        playNoise(sfxGain, t, 0.1, { filterType: 'highpass', freq: 3000, q: 0.9, gain: 0.28 });
        playFmNote(sfxGain, 659.25, t, 0.07, { carrierType: 'sawtooth', modRatio: 2.5, modIndex: 2.8, gain: 0.26, endFreq: 880 });
        playFmNote(sfxGain, 880, t + 0.06, 0.07, { carrierType: 'sawtooth', modRatio: 2.5, modIndex: 2.8, gain: 0.28, endFreq: 1174.66 });
        playFmNote(sfxGain, 1174.66, t + 0.12, 0.16, { carrierType: 'triangle', modRatio: 3, modIndex: 2.4, gain: 0.30 });
        break;
      case 'vulnerable':
        playFmNote(sfxGain, 523.25, t, 0.09, { carrierType: 'sine', modRatio: 2.4, modIndex: 2.1, gain: 0.20, endFreq: 349.23 });
        playFmNote(sfxGain, 392, t + 0.07, 0.14, { carrierType: 'triangle', modRatio: 2.2, modIndex: 2.0, gain: 0.20, endFreq: 261.63 });
        break;
      case 'momentum_gain':
        playFmNote(sfxGain, 783.99, t, 0.06, { carrierType: 'triangle', modRatio: 2, modIndex: 1.1, gain: 0.16 });
        playFmNote(sfxGain, 1046.5, t + 0.04, 0.09, { carrierType: 'sine', modRatio: 2, modIndex: 1.0, gain: 0.18 });
        break;
      case 'player_hit':
        playNoise(sfxGain, t, 0.12, { filterType: 'lowpass', freq: 880, q: 1.0, gain: 0.35 });
        playFmNote(sfxGain, 165, t, 0.16, { carrierType: 'sawtooth', modRatio: 1.4, modIndex: 2.8, gain: 0.34, endFreq: 55 });
        break;
      case 'poison':
        playFmNote(sfxGain, 260, t, 0.09, { carrierType: 'sine', modRatio: 3.1, modIndex: 2.5, gain: 0.22, endFreq: 380 });
        playFmNote(sfxGain, 340, t + 0.07, 0.12, { carrierType: 'sine', modRatio: 3.1, modIndex: 2.2, gain: 0.22, endFreq: 210 });
        break;
      case 'bleed':
        playNoise(sfxGain, t, 0.11, { filterType: 'bandpass', freq: 2200, q: 1.1, gain: 0.28 });
        playFmNote(sfxGain, 290, t, 0.11, { carrierType: 'sawtooth', modRatio: 1.7, modIndex: 2.6, gain: 0.24, endFreq: 120 });
        break;
      case 'stun':
        playFmNote(sfxGain, 130, t, 0.18, { carrierType: 'sine', modIndex: 2.0, gain: 0.32, endFreq: 45 });
        playFmNote(sfxGain, 740, t + 0.04, 0.22, { carrierType: 'sine', modRatio: 1.41, modIndex: 2.4, gain: 0.20, endFreq: 690 });
        break;
      case 'boss_phase':
        playNoise(sfxGain, t, 0.34, { filterType: 'lowpass', freq: 1100, q: 0.9, gain: 0.30 });
        playFmNote(sfxGain, 110, t, 0.26, { carrierType: 'sawtooth', modRatio: 2, modIndex: 3.0, gain: 0.30, endFreq: 220 });
        playFmNote(sfxGain, 164.81, t + 0.08, 0.28, { carrierType: 'sawtooth', modRatio: 2, modIndex: 3.0, gain: 0.26, endFreq: 329.63 });
        playFmNote(sfxGain, 440, t + 0.22, 0.26, { carrierType: 'square', modRatio: 3, modIndex: 2.5, gain: 0.22 });
        break;
      case 'victory':
        playFmNote(sfxGain, 293.66, t, 0.11, { gain: 0.26, modIndex: 1.8 });
        playFmNote(sfxGain, 349.23, t + 0.1, 0.11, { gain: 0.26, modIndex: 1.8 });
        playFmNote(sfxGain, 440, t + 0.2, 0.12, { gain: 0.28, modIndex: 1.8 });
        playFmNote(sfxGain, 587.33, t + 0.31, 0.34, { gain: 0.32, modIndex: 2.2 });
        break;
      case 'defeat':
        playFmNote(sfxGain, 293.66, t, 0.18, { carrierType: 'sawtooth', modIndex: 2.0, gain: 0.28 });
        playFmNote(sfxGain, 261.63, t + 0.18, 0.18, { carrierType: 'sawtooth', modIndex: 2.0, gain: 0.26 });
        playFmNote(sfxGain, 220, t + 0.36, 0.22, { carrierType: 'sawtooth', modIndex: 2.2, gain: 0.26 });
        playFmNote(sfxGain, 146.83, t + 0.56, 0.42, { carrierType: 'sawtooth', modIndex: 2.4, gain: 0.28, endFreq: 110 });
        break;
      case 'card_draw':
        playNoise(sfxGain, t, 0.065, { filterType: 'bandpass', freq: 2600, q: 1.4, gain: 0.22 });
        playFmNote(sfxGain, 660, t + 0.01, 0.055, { carrierType: 'triangle', modIndex: 1.0, gain: 0.18, endFreq: 920 });
        break;
      case 'card_whoosh':
        playNoise(sfxGain, t, 0.085, { filterType: 'bandpass', freq: 1350, q: 1.1, gain: 0.20 });
        playFmNote(sfxGain, 520, t, 0.075, { carrierType: 'triangle', modRatio: 1, modIndex: 0.7, gain: 0.14, endFreq: 240 });
        break;
      case 'combo_chime':
        playFmNote(sfxGain, 523.25, t, 0.07, { carrierType: 'triangle', modRatio: 2, modIndex: 1.3, gain: 0.20 });
        playFmNote(sfxGain, 659.25, t + 0.055, 0.08, { carrierType: 'triangle', modRatio: 2, modIndex: 1.3, gain: 0.22 });
        playFmNote(sfxGain, 783.99, t + 0.11, 0.13, { carrierType: 'sine', modRatio: 1, modIndex: 1.0, gain: 0.24 });
        break;
      case 'combo_tier_2':
        playFmNote(sfxGain, 523.25, t, 0.07, { carrierType: 'triangle', modRatio: 2, modIndex: 1.3, gain: 0.20 });
        playFmNote(sfxGain, 659.25, t + 0.055, 0.08, { carrierType: 'triangle', modRatio: 2, modIndex: 1.3, gain: 0.22 });
        playFmNote(sfxGain, 783.99, t + 0.11, 0.14, { carrierType: 'sine', modRatio: 1, modIndex: 1.0, gain: 0.24 });
        break;
      case 'combo_tier_3':
        playNoise(sfxGain, t, 0.09, { filterType: 'highpass', freq: 3200, q: 1.8, gain: 0.20 });
        playFmNote(sfxGain, 659.25, t, 0.065, { carrierType: 'triangle', modRatio: 2, modIndex: 1.5, gain: 0.21 });
        playFmNote(sfxGain, 830.61, t + 0.05, 0.07, { carrierType: 'triangle', modRatio: 2, modIndex: 1.5, gain: 0.22 });
        playFmNote(sfxGain, 987.77, t + 0.10, 0.08, { carrierType: 'triangle', modRatio: 2, modIndex: 1.6, gain: 0.23 });
        playFmNote(sfxGain, 1318.5, t + 0.15, 0.15, { carrierType: 'sine', modRatio: 1.5, modIndex: 1.2, gain: 0.25 });
        break;
      case 'combo_tier_4':
        playNoise(sfxGain, t, 0.16, { filterType: 'bandpass', freq: 2600, q: 1.4, gain: 0.26 });
        playFmNote(sfxGain, 110, t + 0.02, 0.26, { carrierType: 'sawtooth', modRatio: 1.5, modIndex: 2.2, gain: 0.25, endFreq: 48 });
        playFmNote(sfxGain, 783.99, t, 0.06, { carrierType: 'triangle', modRatio: 2, modIndex: 1.6, gain: 0.22 });
        playFmNote(sfxGain, 987.77, t + 0.045, 0.065, { carrierType: 'triangle', modRatio: 2, modIndex: 1.7, gain: 0.23 });
        playFmNote(sfxGain, 1174.66, t + 0.09, 0.075, { carrierType: 'triangle', modRatio: 2, modIndex: 1.8, gain: 0.24 });
        playFmNote(sfxGain, 1567.98, t + 0.14, 0.18, { carrierType: 'sine', modRatio: 2, modIndex: 1.4, gain: 0.26 });
        break;
      case 'combo_tier_5':
        playNoise(sfxGain, t, 0.26, { filterType: 'bandpass', freq: 2400, q: 1.2, gain: 0.30 });
        playFmNote(sfxGain, 95, t, 0.34, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.6, gain: 0.30, endFreq: 38 });
        playFmNote(sfxGain, 880, t, 0.06, { carrierType: 'square', modRatio: 2, modIndex: 1.6, gain: 0.20 });
        playFmNote(sfxGain, 1108.73, t + 0.045, 0.065, { carrierType: 'square', modRatio: 2, modIndex: 1.7, gain: 0.21 });
        playFmNote(sfxGain, 1318.51, t + 0.09, 0.07, { carrierType: 'triangle', modRatio: 2, modIndex: 1.8, gain: 0.23 });
        playFmNote(sfxGain, 1760, t + 0.135, 0.085, { carrierType: 'triangle', modRatio: 2, modIndex: 1.8, gain: 0.25 });
        playFmNote(sfxGain, 2217.46, t + 0.185, 0.22, { carrierType: 'sine', modRatio: 1.5, modIndex: 1.5, gain: 0.26 });
        break;
      case 'card_play':
        playNoise(sfxGain, t, 0.05, { filterType: 'highpass', freq: 1500, q: 1.2, gain: 0.22 });
        playFmNote(sfxGain, 440, t, 0.07, { carrierType: 'square', modRatio: 1.5, modIndex: 1.5, gain: 0.19, endFreq: 660 });
        break;
      case 'card_slash':
        playNoise(sfxGain, t, 0.08, { filterType: 'bandpass', freq: 1800, q: 1.1, gain: 0.26 });
        playFmNote(sfxGain, 320, t, 0.09, { carrierType: 'sawtooth', modRatio: 2.2, modIndex: 2.4, gain: 0.24, endFreq: 130 });
        break;
      case 'card_twin':
        playNoise(sfxGain, t, 0.055, { filterType: 'highpass', freq: 1700, q: 1.2, gain: 0.22 });
        playFmNote(sfxGain, 380, t, 0.065, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.0, gain: 0.21, endFreq: 170 });
        playNoise(sfxGain, t + 0.085, 0.06, { filterType: 'highpass', freq: 1900, q: 1.2, gain: 0.24 });
        playFmNote(sfxGain, 440, t + 0.085, 0.075, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.2, gain: 0.23, endFreq: 190 });
        break;
      case 'card_pierce':
        playNoise(sfxGain, t, 0.07, { filterType: 'highpass', freq: 2400, q: 1.8, gain: 0.24 });
        playFmNote(sfxGain, 880, t, 0.11, { carrierType: 'triangle', modRatio: 2.5, modIndex: 2.2, gain: 0.22, endFreq: 310 });
        break;
      case 'card_shield':
        playNoise(sfxGain, t, 0.06, { filterType: 'bandpass', freq: 1200, q: 1.5, gain: 0.20 });
        playFmNote(sfxGain, 329.63, t, 0.14, { carrierType: 'sine', modRatio: 2, modIndex: 1.4, gain: 0.24 });
        playFmNote(sfxGain, 493.88, t + 0.04, 0.16, { carrierType: 'triangle', modRatio: 2, modIndex: 1.2, gain: 0.22 });
        playFmNote(sfxGain, 659.25, t + 0.08, 0.14, { carrierType: 'sine', modRatio: 1, modIndex: 0.8, gain: 0.15 });
        break;
      case 'card_hex':
        playFmNote(sfxGain, 261.63, t, 0.14, { carrierType: 'sawtooth', modRatio: 1.41, modIndex: 2.8, gain: 0.22, endFreq: 164.81 });
        playFmNote(sfxGain, 155.56, t + 0.06, 0.18, { carrierType: 'sine', modRatio: 2, modIndex: 2.2, gain: 0.24, endFreq: 110 });
        break;
      case 'card_energy':
        playFmNote(sfxGain, 440, t, 0.07, { carrierType: 'triangle', modIndex: 1.4, gain: 0.20 });
        playFmNote(sfxGain, 554.37, t + 0.05, 0.08, { carrierType: 'triangle', modIndex: 1.4, gain: 0.22 });
        playFmNote(sfxGain, 659.25, t + 0.1, 0.12, { carrierType: 'sine', modIndex: 1.6, gain: 0.24, endFreq: 880 });
        break;
      case 'enemy_card_reveal':
        playNoise(sfxGain, t, 0.055, { filterType: 'bandpass', freq: 900, q: 1.6, gain: 0.26 });
        playFmNote(sfxGain, 196, t + 0.01, 0.11, { carrierType: 'triangle', modRatio: 1.5, modIndex: 2.0, gain: 0.22, endFreq: 146.83 });
        break;
      case 'field_shift':
        playNoise(sfxGain, t, 0.30, { filterType: 'bandpass', freq: 820, q: 1.0, gain: 0.28 });
        playFmNote(sfxGain, 98, t, 0.26, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.6, gain: 0.26, endFreq: 220 });
        playFmNote(sfxGain, 293.66, t + 0.08, 0.26, { carrierType: 'sine', modRatio: 2, modIndex: 1.9, gain: 0.23, endFreq: 587.33 });
        playFmNote(sfxGain, 440, t + 0.16, 0.22, { carrierType: 'triangle', modRatio: 2, modIndex: 1.4, gain: 0.16 });
        break;
      case 'pack_tear':
        playNoise(sfxGain, t, 0.22, { filterType: 'bandpass', freq: 1450, q: 1.2, gain: 0.34 });
        playFmNote(sfxGain, 110, t, 0.18, { carrierType: 'sawtooth', modRatio: 2, modIndex: 3.1, gain: 0.28, endFreq: 330 });
        playFmNote(sfxGain, 329.63, t + 0.12, 0.2, { carrierType: 'triangle', modRatio: 1.5, modIndex: 1.8, gain: 0.22, endFreq: 659.25 });
        break;
      case 'pack_reveal_common':
        playFmNote(sfxGain, 392, t, 0.08, { carrierType: 'triangle', modIndex: 1.2, gain: 0.2 });
        playFmNote(sfxGain, 523.25, t + 0.06, 0.14, { carrierType: 'sine', modIndex: 1.2, gain: 0.22 });
        break;
      case 'pack_reveal_rare':
        playFmNote(sfxGain, 440, t, 0.08, { carrierType: 'triangle', modIndex: 1.5, gain: 0.22 });
        playFmNote(sfxGain, 554.37, t + 0.06, 0.09, { carrierType: 'triangle', modIndex: 1.5, gain: 0.23 });
        playFmNote(sfxGain, 659.25, t + 0.12, 0.18, { carrierType: 'sine', modIndex: 1.8, gain: 0.26, endFreq: 880 });
        break;
      case 'pack_reveal_epic':
        playNoise(sfxGain, t, 0.12, { filterType: 'bandpass', freq: 1100, q: 1.4, gain: 0.24 });
        playFmNote(sfxGain, 220, t, 0.14, { carrierType: 'sawtooth', modRatio: 2, modIndex: 2.5, gain: 0.24 });
        playFmNote(sfxGain, 440, t + 0.05, 0.1, { carrierType: 'triangle', modIndex: 1.8, gain: 0.24 });
        playFmNote(sfxGain, 587.33, t + 0.11, 0.11, { carrierType: 'triangle', modIndex: 1.8, gain: 0.25 });
        playFmNote(sfxGain, 880, t + 0.17, 0.24, { carrierType: 'sine', modIndex: 2.0, gain: 0.27, endFreq: 1046.5 });
        break;
      case 'pack_reveal_mythic':
        playNoise(sfxGain, t, 0.24, { filterType: 'bandpass', freq: 1600, q: 1.1, gain: 0.32 });
        playFmNote(sfxGain, 146.83, t, 0.22, { carrierType: 'sawtooth', modRatio: 2, modIndex: 3.2, gain: 0.28 });
        playFmNote(sfxGain, 440, t + 0.05, 0.12, { carrierType: 'triangle', modIndex: 2.0, gain: 0.24 });
        playFmNote(sfxGain, 587.33, t + 0.11, 0.12, { carrierType: 'triangle', modIndex: 2.0, gain: 0.25 });
        playFmNote(sfxGain, 739.99, t + 0.17, 0.13, { carrierType: 'triangle', modIndex: 2.2, gain: 0.26 });
        playFmNote(sfxGain, 880, t + 0.23, 0.26, { carrierType: 'sine', modRatio: 2, modIndex: 2.4, gain: 0.3, endFreq: 1174.66 });
        playFmNote(sfxGain, 1760, t + 0.28, 0.22, { carrierType: 'sine', modIndex: 1.4, gain: 0.15 });
        break;
      default:
        break;
    }
  }

  function stopMusic() {
    currentTrack = null;
    stopLoop();
    stopCustomAudio({ resetTime: true });
  }

  function dispose() {
    stopMusic();
    customAudio = null;
    customAudioUrl = null;
    if (ctx && typeof ctx.close === 'function') {
      ctx.close().catch(() => {});
    }
    ctx = null;
    unlocked = false;
  }

  return {
    unlock,
    setTrack,
    setIntensity,
    applyVolumes: syncMuteState,
    playSfx,
    stopMusic,
    dispose,
  };
}
