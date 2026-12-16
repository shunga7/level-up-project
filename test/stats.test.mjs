import test from 'node:test';
import assert from 'node:assert/strict';
import { categoryStats, seasonSummary } from '../lib/stats.js';

const L = (key, label, category, day, xp, extra = {}) => ({ activity_key: key, activity_label: label, category, occurred_on: day, xp_awarded: xp, created_at: day + 'T12:00:00Z', undone_at: null, ...extra });
const logs = [
  L('gym', 'Gym Session', 'physique', '2026-12-16', 25),
  L('gym', 'Gym Session', 'physique', '2026-12-15', 25),
  L('gym', 'Gym Session', 'physique', '2026-12-14', 25, { undone_at: 'x' }),
  L('english', 'English Study', 'languages', '2026-12-16', 20),
];

test('estadísticas por categoría ignoran lo deshecho', () => {
  const s = categoryStats(logs, 'physique', '2026-12-16');
  assert.equal(s.total, 50);
  assert.equal(s.count, 2);
  assert.equal(s.activeDays, 2);
  assert.equal(s.last14.length, 14);
  assert.equal(s.last14[13].xp, 25);
  assert.equal(s.activities[0].label, 'Gym Session');
});

test('resumen de temporada', () => {
  const s = seasonSummary(logs, '2026-12-16');
  assert.equal(s.totalXp, 70);
  assert.equal(s.bestRank, 'Iron');
  assert.equal(s.streak, 2);
  assert.ok(s.unlocked >= 1);
});
