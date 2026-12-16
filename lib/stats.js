// Estadísticas para la vista de categoría y el perfil de temporada.
import { activeLogs, addDays, categoryTotals, globalLevel, rankForXp, RANKS } from './xp.js';
import { achievementList, bestStreak, currentStreak } from './missions.js';

export function categoryStats(logs, category, today) {
  const mine = activeLogs(logs).filter((l) => l.category === category);
  const byActivity = {};
  mine.forEach((l) => {
    const k = l.activity_label;
    byActivity[k] = byActivity[k] || { label: k, count: 0, xp: 0 };
    byActivity[k].count += 1;
    byActivity[k].xp += l.xp_awarded;
  });
  const days = [];
  for (let i = 13; i >= 0; i -= 1) days.push(addDays(today, -i));
  const last14 = days.map((d) => ({ day: d, xp: mine.filter((l) => l.occurred_on === d).reduce((s, l) => s + l.xp_awarded, 0) }));
  return {
    total: mine.reduce((s, l) => s + l.xp_awarded, 0),
    count: mine.length,
    activities: Object.values(byActivity).sort((a, b) => b.xp - a.xp),
    last14,
    activeDays: new Set(mine.map((l) => l.occurred_on)).size,
  };
}

export function seasonSummary(logs, today) {
  const totals = categoryTotals(logs);
  const lvl = globalLevel(totals);
  const ranks = Object.values(totals).map((x) => rankForXp(x).index);
  const ach = achievementList(logs, today);
  return {
    totalXp: Object.values(totals).reduce((a, b) => a + b, 0),
    level: lvl.level,
    bestRank: RANKS[Math.max(...ranks)].name,
    streak: currentStreak(logs, today),
    bestStreak: bestStreak(logs),
    unlocked: ach.filter((a) => a.unlocked).length,
    achievements: ach.length,
    activeDays: new Set(activeLogs(logs).map((l) => l.occurred_on)).size,
  };
}
