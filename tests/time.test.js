import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceTime,
  createTimeState,
  formatHour,
  isNight,
  restAtCampfire,
  spendEnergy,
} from '../src/engine/time.js';

test('límites de día y noche según la hora', () => {
  assert.equal(isNight(5), true);
  assert.equal(isNight(6), false);
  assert.equal(isNight(19), false);
  assert.equal(isNight(20), true);
  assert.equal(isNight(0), true);
});

test('formato de reloj y cambio de día al pasar las 24:00', () => {
  assert.equal(formatHour(8), '08:00');
  assert.equal(formatHour(23), '23:00');

  const initial = createTimeState();
  const res = advanceTime(initial, 18); // 8 + 18 = 26 -> día 2, 02:00
  assert.equal(res.time.day, 2);
  assert.equal(res.time.hour, 2);
  assert.equal(res.daysPassed, 1);
  assert.equal(res.expired, false);
});

test('expira la expedición al superar el día máximo (10)', () => {
  const nearEnd = { ...createTimeState(), day: 10, hour: 22 };
  const res = advanceTime(nearEnd, 3);
  assert.equal(res.time.day, 11);
  assert.equal(res.expired, true);
});

test('gasto de energía y descanso en hoguera sin escudo', () => {
  const t = createTimeState();
  const drained = spendEnergy(t, 120);
  assert.equal(drained.time.energy, 0);
  assert.equal(drained.exhausted, true);

  const rested = restAtCampfire(drained.time, { maxHp: 52 });
  assert.equal(rested.time.hour, 12);
  assert.equal(rested.time.energy, 45);
  assert.equal(rested.hpHealed, 13);
  assert.equal('shieldRestored' in rested, false);
});
