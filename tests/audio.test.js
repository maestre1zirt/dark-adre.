import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  CUSTOM_MUSIC_TRACKS,
  DEFAULT_AUDIO_SETTINGS,
  clampVolume,
  createAudioState,
  getEffectiveGain,
  resolveCustomAudioUrl,
  resolveTrackForContext,
  setMusicMode,
  setMusicVolume,
  setSfxVolume,
  toggleMusicMode,
  toggleMute,
} from '../src/audio/audioState.js';

test('estado de audio por defecto y restauración desde guardado', () => {
  const fresh = createAudioState();
  assert.deepEqual(fresh, DEFAULT_AUDIO_SETTINGS);

  const restored = createAudioState({ muted: true, musicVolume: 20, sfxVolume: 90 });
  assert.deepEqual(restored, { muted: true, musicVolume: 20, sfxVolume: 90, musicMode: 'custom' });

  const fmRestored = createAudioState({ muted: false, musicVolume: 50, sfxVolume: 70, musicMode: 'fm' });
  assert.equal(fmRestored.musicMode, 'fm');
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

test('modo de música personalizada alterna entre custom y fm y resuelve menú, taberna, exploración y jefe', () => {
  const state = createAudioState();
  assert.equal(state.musicMode, 'custom');
  assert.equal(resolveCustomAudioUrl('title', state.musicMode), 'assets/audio/menu-principal.mp3');
  assert.equal(resolveCustomAudioUrl('tavern', state.musicMode), 'assets/audio/taberna.mp3');
  assert.equal(resolveCustomAudioUrl('explore_day', state.musicMode), 'assets/audio/exploracion.mp3');
  assert.equal(resolveCustomAudioUrl('explore_corrupted', state.musicMode), 'assets/audio/exploracion.mp3');
  assert.equal(resolveCustomAudioUrl('explore_night', state.musicMode), 'assets/audio/exploracion.mp3');
  assert.equal(resolveCustomAudioUrl('combat', state.musicMode), null);
  assert.equal(resolveCustomAudioUrl('boss', state.musicMode), 'assets/audio/jefe.mp3');
  assert.equal(resolveCustomAudioUrl('boss_phase2', state.musicMode), 'assets/audio/jefe.mp3');

  toggleMusicMode(state);
  assert.equal(state.musicMode, 'fm');
  assert.equal(resolveCustomAudioUrl('title', state.musicMode), null);
  assert.equal(resolveCustomAudioUrl('tavern', state.musicMode), null);
  assert.equal(resolveCustomAudioUrl('explore_day', state.musicMode), null);
  assert.equal(resolveCustomAudioUrl('boss', state.musicMode), null);
  assert.equal(resolveCustomAudioUrl('boss_phase2', state.musicMode), null);

  setMusicMode(state, 'invalido');
  assert.equal(state.musicMode, 'fm');
  setMusicMode(state, 'custom');
  assert.equal(state.musicMode, 'custom');
});

test('archivos de música personalizada existen en disco y no están vacíos', () => {
  for (const relPath of Object.values(CUSTOM_MUSIC_TRACKS)) {
    const absUrl = new URL(`../${relPath}`, import.meta.url);
    const stat = fs.statSync(absUrl);
    assert.ok(stat.isFile() && stat.size > 0, `Falta archivo de audio válido: ${relPath}`);
  }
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
