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

import { titleForLevel, seasonProgress } from '../lib/stats.js';
import { SKILLS, seedSkillRows, skillState, skillChainKey } from '../lib/skills.js';
import { missionList } from '../lib/missions.js';

test('títulos por nivel y progreso de temporada', () => {
  assert.equal(titleForLevel(1), 'Recién llegado');
  assert.equal(titleForLevel(15), 'En marcha');
  assert.equal(titleForLevel(100), 'Challenger');
  assert.equal(seasonProgress('2026-12-15', '2027-08-23', '2026-12-15'), 0);
  assert.equal(seasonProgress('2026-12-15', '2027-08-23', '2030-01-01'), 1);
  const mid = seasonProgress('2026-12-15', '2027-08-23', '2027-04-19');
  assert.ok(mid > 0.4 && mid < 0.6);
});

test('árbol de habilidades: filas, niveles y bloqueos', () => {
  const rows = seedSkillRows('languages');
  assert.equal(rows.length, SKILLS.languages.length * 3);
  const tasks = rows.map((r, i) => ({ ...r, id: 't' + i, done_at: null }));
  const writing = SKILLS.languages.find((s) => s.key === 'writing');
  const pron = SKILLS.languages.find((s) => s.key === 'pronunciation');
  assert.equal(skillState('languages', writing, tasks, 0, 0).locked, true);
  assert.equal(skillState('languages', writing, tasks, 2, 0).locked, false); // Silver
  assert.equal(skillState('languages', pron, tasks, 0, 0).locked, true);
  tasks.filter((t) => t.chain_key === skillChainKey('languages', 'speaking')).slice(0, 2).forEach((t) => { t.done_at = 'x'; });
  const speaking = SKILLS.languages.find((s) => s.key === 'speaking');
  assert.equal(skillState('languages', speaking, tasks, 0, 0).level, 2);
  assert.equal(skillState('languages', pron, tasks, 0, 0).locked, false);
  const em = SKILLS.lifestyle.find((s) => s.key === 'emotional');
  assert.equal(skillState('lifestyle', em, [], 0, 9).level, 2);
});

test('misión foco usa las categorías foco que se le pasen', () => {
  const l = [{ activity_key: 'gym', category: 'physique', occurred_on: '2026-12-16', xp_awarded: 25, created_at: 'x', undone_at: null }];
  const m = missionList(l, '2026-12-16', ['physique']).find((x) => x.key === 'd_focus');
  assert.equal(m.done, true);
});
