export const DEFAULT_AUDIO_SETTINGS = {
  muted: false,
  musicVolume: 45,
  sfxVolume: 75,
};

export function clampVolume(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function createAudioState(saved = null) {
  if (!saved || typeof saved !== 'object') {
    return { ...DEFAULT_AUDIO_SETTINGS };
  }
  return {
    muted: Boolean(saved.muted),
    musicVolume: clampVolume(saved.musicVolume, DEFAULT_AUDIO_SETTINGS.musicVolume),
    sfxVolume: clampVolume(saved.sfxVolume, DEFAULT_AUDIO_SETTINGS.sfxVolume),
  };
}

export function toggleMute(state) {
  state.muted = !state.muted;
  return state;
}

export function setMusicVolume(state, value) {
  state.musicVolume = clampVolume(value, state.musicVolume);
  return state;
}

export function setSfxVolume(state, value) {
  state.sfxVolume = clampVolume(value, state.sfxVolume);
  return state;
}

export function getEffectiveGain(volume, muted, maxGain = 1) {
  if (muted) return 0;
  return (clampVolume(volume, 0) / 100) * maxGain;
}

export function resolveTrackForContext({
  screen,
  mode,
  corruptionTier,
  isNight,
  isBoss,
  bossPhase2 = false,
}) {
  if (screen === 'title' || screen === 'charselect') return 'title';
  if (screen === 'tavern') return 'tavern';
  if (mode === 'combat' && isBoss && bossPhase2) return 'boss_phase2';
  if (mode === 'combat' && isBoss) return 'boss';
  if (mode === 'combat') return 'combat';
  if (corruptionTier === 'abyss' || isNight) return 'explore_night';
  if (corruptionTier === 'corrupted') return 'explore_corrupted';
  return 'explore_day';
}
