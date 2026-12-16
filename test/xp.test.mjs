import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIVITIES, rankForXp, computeAward, categoryTotals, globalLevel, globalRankName,
  weekStart, daysBetween, addDays,
} from '../lib/xp.js';

const act = (key) => ACTIVITIES.find((a) => a.key === key);
const log = (key, occurred_on, xp_awarded, extra = {}) => {
  const a = act(key);
  return { activity_key: key, category: a.category, occurred_on, xp_awarded, created_at: '2026-12-10T12:00:00Z', undone_at: null, ...extra };
};
const base = { today: '2026-12-16', occurredOn: '2026-12-16', now: new Date('2026-12-16T15:00:00Z') };

test('rangos: umbrales exactos', () => {
  assert.equal(rankForXp(0).name, 'Iron');
  assert.equal(rankForXp(149).name, 'Iron');
  assert.equal(rankForXp(150).name, 'Bronze');
  assert.equal(rankForXp(449).name, 'Bronze');
  assert.equal(rankForXp(450).name, 'Silver');
  assert.equal(rankForXp(16000).name, 'Challenger');
  assert.equal(rankForXp(99999).progress, 1);
  assert.equal(rankForXp(300).progress, 0.5);
});

test('registro normal da el XP base', () => {
  const r = computeAward({ ...base, activity: act('gym'), logs: [] });
  assert.equal(r.xp, 25);
  assert.deepEqual(r.reasons, []);
});

test('el tope por día da 0 XP a la segunda sesión de gym', () => {
  const logs = [log('gym', '2026-12-16', 25)];
  const r = computeAward({ ...base, activity: act('gym'), logs });
  assert.equal(r.xp, 0);
  assert.ok(r.reasons.includes('limit_day'));
});

test('una actividad deshecha no cuenta para el tope', () => {
  const logs = [log('gym', '2026-12-16', 25, { undone_at: '2026-12-16T12:00:00Z' })];
  const r = computeAward({ ...base, activity: act('gym'), logs });
  assert.equal(r.xp, 25);
});

test('Job Application permite 2 por día y la tercera da 0', () => {
  const two = [log('application', '2026-12-16', 15), log('application', '2026-12-16', 15)];
  assert.equal(computeAward({ ...base, activity: act('application'), logs: [two[0]] }).xp, 15);
  assert.equal(computeAward({ ...base, activity: act('application'), logs: two }).xp, 0);
});

test('tope semanal: el tercer replay de la semana da 0', () => {
  const logs = [log('replay', '2026-12-14', 30), log('replay', '2026-12-15', 30)];
  const r = computeAward({ ...base, activity: act('replay'), logs });
  assert.equal(r.xp, 0);
  assert.ok(r.reasons.includes('limit_week'));
});

test('la semana empieza el lunes', () => {
  assert.equal(weekStart('2026-12-16'), '2026-12-14'); // miércoles
  assert.equal(weekStart('2026-12-14'), '2026-12-14'); // lunes
  assert.equal(weekStart('2026-12-20'), '2026-12-14'); // domingo
  assert.equal(weekStart('2026-12-21'), '2026-12-21'); // lunes siguiente
});

test('tope diario por categoría: lo que pasa de 60 vale 25%', () => {
  // lifestyle ya tiene 45 XP hoy; Explore vale 35: entran 15 completos + 20 al 25% = 5
  const logs = [log('social', '2026-12-16', 30), log('sleep', '2026-12-16', 15)];
  const r = computeAward({ ...base, activity: act('explore'), logs });
  assert.equal(r.xp, 15 + 5);
  assert.ok(r.reasons.includes('daily_cap'));
});

test('registro retroactivo: 3 días atrás vale 100%, 4 días vale 50%', () => {
  const a = computeAward({ ...base, occurredOn: '2026-12-13', activity: act('gym'), logs: [] });
  assert.equal(a.xp, 25);
  const b = computeAward({ ...base, occurredOn: '2026-12-12', activity: act('gym'), logs: [] });
  assert.equal(b.xp, 12);
  assert.ok(b.reasons.includes('retro'));
});

test('no se puede registrar en el futuro', () => {
  const r = computeAward({ ...base, occurredOn: '2026-12-17', activity: act('gym'), logs: [] });
  assert.equal(r.invalid, true);
  assert.equal(r.xp, 0);
});

test('aviso de duplicado dentro de 90 minutos', () => {
  const recent = [log('gym', '2026-12-16', 25, { created_at: '2026-12-16T14:00:00Z' })]; // hace 60 min
  const r = computeAward({ ...base, activity: act('gym'), logs: recent });
  assert.equal(r.needsConfirm, true);
  assert.equal(r.minutesAgo, 60);
  const old = [log('gym', '2026-12-16', 25, { created_at: '2026-12-16T12:00:00Z' })]; // hace 180 min
  assert.equal(computeAward({ ...base, activity: act('gym'), logs: old }).needsConfirm, false);
});

test('totales por categoría ignoran lo deshecho', () => {
  const logs = [log('gym', '2026-12-15', 25), log('gym', '2026-12-16', 25, { undone_at: 'x' }), log('english', '2026-12-16', 20)];
  const t = categoryTotals(logs);
  assert.equal(t.physique, 25);
  assert.equal(t.languages, 20);
  assert.equal(t.wealth, 0);
});

test('nivel global: ejemplo del documento (3 categorías en 4000 XP y 4 en 500)', () => {
  const totals = { lifestyle: 4000, wealth: 4000, languages: 4000, esports: 500, physique: 500, creator: 500, style: 500 };
  // 4 o más categorías en Silver (450) activa el bonus de 5%
  const g = globalLevel(totals);
  const raw = 3 * Math.sqrt(4000) + 4 * Math.sqrt(500);
  assert.ok(Math.abs(g.score - raw * 1.05) < 1e-9);
});

test('nivel global sin bonus y con una sola categoría', () => {
  const totals = { lifestyle: 900, wealth: 0, languages: 0, esports: 0, physique: 0, creator: 0, style: 0 };
  const g = globalLevel(totals); // sqrt(900) = 30 -> nivel 6
  assert.equal(g.level, 6);
  assert.equal(globalLevel({ lifestyle: 0 }).level, 1);
});

test('muchas acciones chicas no dominan: 10.000 XP en una sola categoría rinde menos que repartir', () => {
  const one = globalLevel({ a: 10000, b: 0, c: 0 }).score; // 100
  const spread = globalLevel({ a: 2500, b: 2500, c: 2500 }).score; // 150
  assert.ok(spread > one);
});

test('rango global por nivel', () => {
  assert.equal(globalRankName(1), 'Iron');
  assert.equal(globalRankName(15), 'Bronze');
  assert.equal(globalRankName(100), 'Challenger');
});

test('fechas', () => {
  assert.equal(daysBetween('2026-12-10', '2026-12-16'), 6);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
