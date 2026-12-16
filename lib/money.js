// Resumen de dinero. Solo registro: el XP de Wealth premia acciones, nunca montos.
export const KINDS = { income: 'Ingreso', expense: 'Gasto', saving: 'Ahorro' };
export const DEFAULT_GOAL = 500000; // CLP al mes (meta que Agustín dijo)

export function monthOf(dateStr) {
  return dateStr.slice(0, 7);
}

export function monthSummary(entries, month) {
  const sum = { income: 0, expense: 0, saving: 0 };
  entries.filter((e) => monthOf(e.occurred_on) === month).forEach((e) => {
    if (sum[e.kind] !== undefined) sum[e.kind] += e.amount;
  });
  return { ...sum, available: sum.income - sum.expense - sum.saving };
}

export function formatClp(n) {
  return `$${Math.round(n).toLocaleString('es-CL')}`;
}
