// Reglas de XP, rangos y nivel global de Project Level Up.
// Todo es lógica pura: no toca la base de datos, así se puede probar sola.

export const CATEGORIES = {
  lifestyle: { label: 'Lifestyle', color: '#5CC9C0' },
  wealth: { label: 'Wealth', color: '#94CC6B' },
  languages: { label: 'Languages', color: '#7FA8E0' },
  esports: { label: 'Esports', color: '#B391E6' },
  physique: { label: 'Physique', color: '#E88C6F' },
  creator: { label: 'Creator', color: '#E683AE' },
  style: { label: 'Style', color: '#AEB7C6' },
};

// Categorías en foco durante la Season 01 (se pueden cambiar cada mes).
export const FOCUS = ['lifestyle', 'wealth', 'languages'];

// maxPerDay / maxPerWeek: pasado el tope, el registro queda guardado pero da 0 XP.
export const ACTIVITIES = [
  { key: 'gym', label: 'Gym Session', category: 'physique', xp: 25, maxPerDay: 1 },
  { key: 'english', label: 'English Study', category: 'languages', xp: 20, maxPerDay: 1 },
  { key: 'third_lang', label: 'Chinese Study', category: 'languages', xp: 15, maxPerDay: 1 },
  { key: 'ranked', label: 'Ranked Session', category: 'esports', xp: 10, maxPerDay: 1 },
  { key: 'tilt', label: 'Tilt Control', category: 'esports', xp: 10, maxPerDay: 1 },
  { key: 'replay', label: 'Replay Review', category: 'esports', xp: 30, maxPerDay: 1, maxPerWeek: 2 },
  { key: 'video', label: 'Publish Video', category: 'creator', xp: 40, maxPerDay: 1, maxPerWeek: 3 },
  { key: 'work', label: 'Work Shift', category: 'wealth', xp: 30, maxPerDay: 1 },
  { key: 'application', label: 'Job Application', category: 'wealth', xp: 15, maxPerDay: 2 },
  { key: 'social', label: 'Social Activity', category: 'lifestyle', xp: 30, maxPerDay: 1, maxPerWeek: 3 },
  { key: 'explore', label: 'Explore', category: 'lifestyle', xp: 35, maxPerDay: 1 },
  { key: 'sleep', label: 'Sleep Goal', category: 'lifestyle', xp: 15, maxPerDay: 1 },
  { key: 'rest', label: 'Rest Day', category: 'lifestyle', xp: 10, maxPerDay: 1 },
];

export const CUSTOM_LEVELS = [
  { key: 'easy', label: 'Easy', xp: 10 },
  { key: 'medium', label: 'Medium', xp: 20 },
  { key: 'hard', label: 'Hard', xp: 35 },
];

export const DAILY_CATEGORY_CAP = 60; // XP completo por categoría y día
export const OVER_CAP_RATE = 0.25; // lo que sobra vale 25%
export const RETRO_FULL_DAYS = 3; // hasta 3 días atrás vale 100%
export const RETRO_RATE = 0.5; // más atrás vale 50%
export const DUPLICATE_MINUTES = 90;

export const RANKS = [
  { name: 'Iron', xp: 0 },
  { name: 'Bronze', xp: 150 },
  { name: 'Silver', xp: 450 },
  { name: 'Gold', xp: 1000 },
  { name: 'Platinum', xp: 1800 },
  { name: 'Emerald', xp: 3000 },
  { name: 'Diamond', xp: 4800 },
  { name: 'Master', xp: 7500 },
  { name: 'Grandmaster', xp: 11000 },
  { name: 'Challenger', xp: 16000 },
];

export function rankForXp(xp) {
  const total = Math.max(0, Math.floor(xp));
  let index = 0;
  for (let i = 0; i < RANKS.length; i += 1) {
    if (total >= RANKS[i].xp) index = i;
  }
  const current = RANKS[index];
  const next = RANKS[index + 1] || null;
  const progress = next ? (total - current.xp) / (next.xp - current.xp) : 1;
  return { name: current.name, index, xp: total, floor: current.xp, next, progress };
}

// ---------- fechas (todas como texto 'AAAA-MM-DD', en hora local) ----------

export function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDate(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function daysBetween(fromStr, toStr) {
  return Math.round((parseDate(toStr) - parseDate(fromStr)) / 86400000);
}

export function addDays(dateStr, n) {
  const d = parseDate(dateStr);
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

// La semana va de lunes a domingo.
export function weekStart(dateStr) {
  const dow = parseDate(dateStr).getUTCDay(); // 0 = domingo
  const back = dow === 0 ? 6 : dow - 1;
  return addDays(dateStr, -back);
}

// ---------- registros ----------

export function activeLogs(logs) {
  return logs.filter((l) => !l.undone_at);
}

export function categoryTotals(logs) {
  const totals = {};
  Object.keys(CATEGORIES).forEach((k) => { totals[k] = 0; });
  activeLogs(logs).forEach((l) => {
    if (totals[l.category] !== undefined) totals[l.category] += l.xp_awarded;
  });
  return totals;
}

// Calcula el XP de un registro nuevo sin guardar nada.
// activity: { key, category, xp, maxPerDay?, maxPerWeek? }
// logs: registros ya guardados (con o sin deshacer)
// today / occurredOn: 'AAAA-MM-DD'. now: Date (para el aviso de duplicado).
export function computeAward({ activity, logs, occurredOn, today, now }) {
  const reasons = [];
  const existing = activeLogs(logs);
  const daysAgo = daysBetween(occurredOn, today);

  if (daysAgo < 0) {
    return { xp: 0, base: activity.xp, reasons: ['future'], invalid: true, needsConfirm: false };
  }

  let xp = activity.xp;
  if (daysAgo > RETRO_FULL_DAYS) {
    xp = Math.floor(xp * RETRO_RATE);
    reasons.push('retro');
  }

  const sameActivity = existing.filter((l) => l.activity_key === activity.key);

  if (activity.maxPerDay) {
    const today_ = sameActivity.filter((l) => l.occurred_on === occurredOn).length;
    if (today_ >= activity.maxPerDay) {
      xp = 0;
      reasons.push('limit_day');
    }
  }
  if (xp > 0 && activity.maxPerWeek) {
    const ws = weekStart(occurredOn);
    const inWeek = sameActivity.filter((l) => weekStart(l.occurred_on) === ws).length;
    if (inWeek >= activity.maxPerWeek) {
      xp = 0;
      reasons.push('limit_week');
    }
  }

  if (xp > 0) {
    const used = existing
      .filter((l) => l.category === activity.category && l.occurred_on === occurredOn)
      .reduce((sum, l) => sum + l.xp_awarded, 0);
    const room = Math.max(0, DAILY_CATEGORY_CAP - used);
    if (xp > room) {
      const over = xp - room;
      xp = room + Math.floor(over * OVER_CAP_RATE);
      reasons.push('daily_cap');
    }
  }

  let needsConfirm = false;
  let minutesAgo = null;
  if (now) {
    const recent = sameActivity
      .map((l) => (now - new Date(l.created_at)) / 60000)
      .filter((m) => m >= 0 && m < DUPLICATE_MINUTES);
    if (recent.length > 0) {
      needsConfirm = true;
      minutesAgo = Math.floor(Math.min(...recent));
    }
  }

  return { xp, base: activity.xp, reasons, invalid: false, needsConfirm, minutesAgo };
}

// ---------- nivel global ----------

export function globalScore(totals) {
  const values = Object.values(totals);
  let score = values.reduce((sum, xp) => sum + Math.sqrt(Math.max(0, xp)), 0);
  const atSilver = values.filter((xp) => xp >= RANKS[2].xp).length;
  if (atSilver >= 4) score *= 1.05; // bonus por equilibrio
  return score;
}

export function globalLevel(totals) {
  const score = globalScore(totals);
  const level = Math.min(100, Math.floor(score / 6) + 1);
  const intoLevel = score - (level - 1) * 6;
  return { score, level, progress: level >= 100 ? 1 : Math.min(1, intoLevel / 6), pointsToNext: Math.max(0, 6 - intoLevel) };
}

// Niveles 1-9 Iron, 10-19 Bronze, ..., 90-100 Challenger.
export function globalRankName(level) {
  const idx = Math.min(RANKS.length - 1, Math.floor(level / 10));
  return RANKS[idx].name;
}
