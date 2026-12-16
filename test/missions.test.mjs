import test from 'node:test';
import assert from 'node:assert/strict';
import { missionList, currentStreak, bestStreak, achievementList } from '../lib/missions.js';
import { seedRows } from '../lib/chains.js';

const L = (key, category, day, extra = {}) => ({ activity_key: key, category, occurred_on: day, xp_awarded: 10, created_at: day + 'T12:00:00Z', undone_at: null, ...extra });
const TODAY = '2026-12-16'; // miércoles; la semana empieza el 2026-12-14

test('misión diaria mínima se completa con cualquier actividad de hoy', () => {
  const m = missionList([L('gym', 'physique', TODAY)], TODAY).find((x) => x.key === 'd_min');
  assert.equal(m.done, true);
  assert.equal(m.claimed, false);
});

test('misión foco exige las 3 categorías foco', () => {
  const logs = [L('sleep', 'lifestyle', TODAY), L('english', 'languages', TODAY)];
  const m = missionList(logs, TODAY).find((x) => x.key === 'd_focus');
  assert.equal(m.progress, 2);
  assert.equal(m.done, false);
  const m2 = missionList([...logs, L('work', 'wealth', TODAY)], TODAY).find((x) => x.key === 'd_focus');
  assert.equal(m2.done, true);
});

test('gym semanal cuenta solo la semana actual (lunes a domingo)', () => {
  const logs = [L('gym', 'physique', '2026-12-13'), L('gym', 'physique', '2026-12-14'), L('gym', 'physique', '2026-12-15')];
  const m = missionList(logs, TODAY).find((x) => x.key === 'w_gym');
  assert.equal(m.progress, 2); // el 13 es de la semana anterior
});

test('un turno de trabajo cumple la misión de wealth', () => {
  const m = missionList([L('work', 'wealth', TODAY)], TODAY).find((x) => x.key === 'w_wealth');
  assert.equal(m.done, true);
});

test('misión reclamada se detecta, y deshecha deja de contar', () => {
  const claim = L('mission:d_min:' + TODAY, 'lifestyle', TODAY);
  assert.equal(missionList([L('gym', 'physique', TODAY), claim], TODAY).find((x) => x.key === 'd_min').claimed, true);
  const undone = { ...claim, undone_at: 'x' };
  assert.equal(missionList([L('gym', 'physique', TODAY), undone], TODAY).find((x) => x.key === 'd_min').claimed, false);
});

test('los bonos de misión no cuentan como actividad', () => {
  const m = missionList([L('mission:w_gym:2026-12-14', 'physique', TODAY)], TODAY).find((x) => x.key === 'd_min');
  assert.equal(m.done, false);
});

test('racha: sigue viva si hoy aún no hay registro', () => {
  const logs = [L('gym', 'physique', '2026-12-15'), L('gym', 'physique', '2026-12-14'), L('gym', 'physique', '2026-12-13')];
  assert.equal(currentStreak(logs, TODAY), 3);
  assert.equal(currentStreak(logs, '2026-12-18'), 0); // se cortó
});

test('mejor racha', () => {
  const logs = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-10', '2026-12-11'].map((d) => L('gym', 'physique', d));
  assert.equal(bestStreak(logs), 3);
});

test('logros se desbloquean con los registros', () => {
  const logs = [L('application', 'wealth', TODAY)];
  const a = Object.fromEntries(achievementList(logs, TODAY).map((x) => [x.key, x.unlocked]));
  assert.equal(a.first, true);
  assert.equal(a.app1, true);
  assert.equal(a.gym10, false);
});

test('cadenas iniciales: pasos ya hechos no dan XP y el último paso da más', () => {
  const rows = seedRows();
  const done = rows.filter((r) => r.done_at);
  assert.equal(done.length, 1);
  assert.equal(done[0].xp, 0);
  const lic = rows.filter((r) => r.chain_key === 'licencia');
  assert.equal(lic.length, 7);
  assert.equal(lic[6].xp, 50);
  assert.equal(lic[0].xp, 20);
});
