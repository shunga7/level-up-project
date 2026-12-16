import test from 'node:test';
import assert from 'node:assert/strict';
import { matchActivity } from '../lib/match.js';
import { monthSummary, formatClp } from '../lib/money.js';

test('texto libre reconoce actividades', () => {
  assert.equal(matchActivity('Hice gym hoy'), 'gym');
  assert.equal(matchActivity('estudié inglés 30 min'), 'english');
  assert.equal(matchActivity('estudié chino'), 'third_lang');
  assert.equal(matchActivity('Postulé a un trabajo'), 'application');
  assert.equal(matchActivity('hice un turno en el restaurante'), 'work');
  assert.equal(matchActivity('dormí bien'), 'sleep');
  assert.equal(matchActivity('salí con amigos'), 'social');
});

test('texto libre no inventa cuando no entiende', () => {
  assert.equal(matchActivity('blablabla'), null);
  assert.equal(matchActivity('   '), null);
});

test('resumen mensual de dinero', () => {
  const e = [
    { kind: 'income', amount: 300000, occurred_on: '2026-12-05' },
    { kind: 'expense', amount: 50000, occurred_on: '2026-12-10' },
    { kind: 'saving', amount: 100000, occurred_on: '2026-12-11' },
    { kind: 'income', amount: 999999, occurred_on: '2026-11-30' },
  ];
  const s = monthSummary(e, '2026-12');
  assert.equal(s.income, 300000);
  assert.equal(s.expense, 50000);
  assert.equal(s.saving, 100000);
  assert.equal(s.available, 150000);
});

test('formato CLP', () => {
  assert.match(formatClp(500000), /^\$500[.,\s]?000$/);
});
