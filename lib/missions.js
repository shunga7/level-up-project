// Misiones, logros y rachas. Todo se calcula a partir de los registros: no hay tablas extra.
import { CATEGORIES, FOCUS, activeLogs, addDays, categoryTotals, weekStart } from './xp.js';

// Registros que no cuentan como "actividad" (bonos y tareas sueltas).
export function isActivity(l) {
  return !l.activity_key.startsWith('mission:') && !l.activity_key.startsWith('review:') && !l.activity_key.startsWith('task:');
}

function acts(logs) {
  return activeLogs(logs).filter(isActivity);
}

const uniqueDays = (list) => new Set(list.map((l) => l.occurred_on)).size;

export function missionList(logs, today, focus = FOCUS) {
  const a = acts(logs);
  const ws = weekStart(today);
  const we = addDays(ws, 6);
  const todayL = a.filter((l) => l.occurred_on === today);
  const weekL = a.filter((l) => l.occurred_on >= ws && l.occurred_on <= we);
  const count = (list, keys) => list.filter((l) => keys.includes(l.activity_key)).length;

  const focusToday = focus.filter((c) => todayL.some((l) => l.category === c)).length;

  const defs = [
    { key: 'd_min', period: 'day', periodKey: today, label: 'Mínimo vital: haz una cosa hoy', category: 'lifestyle', xp: 10, progress: Math.min(1, todayL.length), target: 1 },
    { key: 'd_focus', period: 'day', periodKey: today, label: `Las ${focus.length} categorías foco hoy`, category: 'lifestyle', xp: 20, progress: focusToday, target: focus.length },
    { key: 'd_lang', period: 'day', periodKey: today, label: 'Estudia un idioma hoy', category: 'languages', xp: 10, progress: Math.min(1, count(todayL, ['english', 'third_lang'])), target: 1 },
    { key: 'w_gym', period: 'week', periodKey: ws, label: 'Gym 3 veces esta semana', category: 'physique', xp: 40, progress: Math.min(3, count(weekL, ['gym'])), target: 3 },
    { key: 'w_lang', period: 'week', periodKey: ws, label: 'Idiomas en 4 días distintos', category: 'languages', xp: 40, progress: Math.min(4, uniqueDays(weekL.filter((l) => l.category === 'languages'))), target: 4 },
    { key: 'w_wealth', period: 'week', periodKey: ws, label: '2 postulaciones o 1 turno de trabajo', category: 'wealth', xp: 40, progress: Math.min(2, count(weekL, ['work']) * 2 + count(weekL, ['application'])), target: 2 },
    { key: 'w_life', period: 'week', periodKey: ws, label: 'Una salida social y una exploración', category: 'lifestyle', xp: 30, progress: Math.min(1, count(weekL, ['social'])) + Math.min(1, count(weekL, ['explore'])), target: 2 },
    { key: 'w_sleep', period: 'week', periodKey: ws, label: 'Meta de sueño 4 días', category: 'lifestyle', xp: 30, progress: Math.min(4, uniqueDays(weekL.filter((l) => l.activity_key === 'sleep'))), target: 4 },
  ];

  const claimedKeys = new Set(activeLogs(logs).map((l) => l.activity_key));
  return defs.map((m) => {
    const claimKey = `mission:${m.key}:${m.periodKey}`;
    return { ...m, claimKey, done: m.progress >= m.target, claimed: claimedKeys.has(claimKey) };
  });
}

// Días seguidos con al menos una actividad. Si hoy aún no hay, la racha de ayer sigue viva.
export function currentStreak(logs, today) {
  const days = new Set(acts(logs).map((l) => l.occurred_on));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n += 1; d = addDays(d, -1); }
  return n;
}

export function bestStreak(logs) {
  const days = [...new Set(acts(logs).map((l) => l.occurred_on))].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  days.forEach((d) => {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  });
  return best;
}

export function achievementList(logs, today) {
  const a = acts(logs);
  const n = (key) => a.filter((l) => l.activity_key === key).length;
  const totals = categoryTotals(logs);
  const best = bestStreak(logs);
  const cats = new Set(a.map((l) => l.category));
  const defs = [
    ['first', 'Primer registro', 'Haz tu primer registro', a.length >= 1],
    ['streak3', 'Racha de 3', '3 días seguidos', best >= 3],
    ['streak7', 'Racha de 7', '7 días seguidos', best >= 7],
    ['streak14', 'Racha de 14', '14 días seguidos', best >= 14],
    ['gym10', 'Fierro', '10 sesiones de gym', n('gym') >= 10],
    ['eng20', 'Bilingüe en camino', '20 sesiones de inglés', n('english') >= 20],
    ['zh10', 'Primeros caracteres', '10 sesiones de chino', n('third_lang') >= 10],
    ['app1', 'Primera postulación', 'Postula a un trabajo', n('application') >= 1],
    ['work1', 'Primer turno', 'Haz un turno de trabajo', n('work') >= 1],
    ['video1', 'Primer video', 'Publica un video', n('video') >= 1],
    ['explore5', 'Explorador', '5 exploraciones', n('explore') >= 5],
    ['silver', 'Primer Silver', 'Una categoría en Silver o más', Math.max(...Object.values(totals)) >= 450],
    ['tilt5', 'Tilt Control', 'Respeta tu regla de corte 5 veces', n('tilt') >= 5],
    ['allcats', 'Todo el mapa', 'Actividad en las 7 categorías', cats.size >= Object.keys(CATEGORIES).length],
  ];
  return defs.map(([key, name, desc, unlocked]) => ({ key, name, desc, unlocked }));
}

export const SAD_THRESHOLD = 3; // satisfacción semanal <= 3: no hay misiones nuevas, solo apoyo
