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

import { netWorth, goalProgress } from '../lib/money.js';

test('patrimonio neto: tengo + me deben - debo, metas aparte', () => {
  const a = [
    { kind: 'asset', amount: 120000 },
    { kind: 'asset', amount: 30000 },
    { kind: 'debt', amount: 50000 },
    { kind: 'owed', amount: 30000 },
    { kind: 'goal', amount: 80000, target: 400000 },
  ];
  const n = netWorth(a);
  assert.equal(n.assets, 150000);
  assert.equal(n.debts, 50000);
  assert.equal(n.owed, 30000);
  assert.equal(n.net, 130000);
  assert.equal(goalProgress(a[4]), 0.2);
  assert.equal(goalProgress({ amount: 5, target: null }), 0);
  assert.equal(goalProgress({ amount: 900, target: 400 }), 1);
});
