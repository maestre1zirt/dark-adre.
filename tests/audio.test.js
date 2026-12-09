import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_AUDIO_SETTINGS,
  clampVolume,
  createAudioState,
  getEffectiveGain,
  resolveTrackForContext,
  setMusicVolume,
  setSfxVolume,
  toggleMute,
} from '../src/audio/audioState.js';

test('estado de audio por defecto y restauración desde guardado', () => {
  const fresh = createAudioState();
  assert.deepEqual(fresh, DEFAULT_AUDIO_SETTINGS);

  const restored = createAudioState({ muted: true, musicVolume: 20, sfxVolume: 90 });
  assert.deepEqual(restored, { muted: true, musicVolume: 20, sfxVolume: 90 });
});

test('clampVolume limita rango [0, 100] y maneja valores inválidos', () => {
  assert.equal(clampVolume(-15), 0);
  assert.equal(clampVolume(140), 100);
  assert.equal(clampVolume(45.6), 46);
  assert.equal(clampVolume('abc', 50), 50);
});

test('toggleMute, volumen de música/SFX y ganancia efectiva', () => {
  const state = createAudioState();
  setMusicVolume(state, 60);
  setSfxVolume(state, 80);

  assert.equal(getEffectiveGain(state.musicVolume, state.muted, 0.25), 0.15);
  assert.equal(getEffectiveGain(state.sfxVolume, state.muted, 0.5), 0.4);

  toggleMute(state);
  assert.equal(state.muted, true);
  assert.equal(getEffectiveGain(state.musicVolume, state.muted, 0.25), 0);
  assert.equal(getEffectiveGain(state.sfxVolume, state.muted, 0.5), 0);
});

test('resolveTrackForContext elige pista correcta por escena', () => {
  assert.equal(
    resolveTrackForContext({ screen: 'title', mode: 'explore', isNight: false, isBoss: false }),
    'title'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'charselect', mode: 'explore', isNight: false, isBoss: false }),
    'title'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'tavern', mode: 'explore', isNight: false, isBoss: false }),
    'tavern'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'game', mode: 'explore', corruptionTier: 'lucid', isBoss: false }),
    'explore_day'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'game', mode: 'explore', corruptionTier: 'corrupted', isBoss: false }),
    'explore_corrupted'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'game', mode: 'explore', corruptionTier: 'abyss', isBoss: false }),
    'explore_night'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'game', mode: 'combat', isNight: false, isBoss: false }),
    'combat'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'game', mode: 'combat', isNight: true, isBoss: true, bossPhase2: false }),
    'boss'
  );
  assert.equal(
    resolveTrackForContext({ screen: 'game', mode: 'combat', isNight: true, isBoss: true, bossPhase2: true }),
    'boss_phase2'
  );
});
