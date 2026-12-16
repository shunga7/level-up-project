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

export const ACCOUNT_KINDS = { asset: 'Tengo', debt: 'Debo', goal: 'Meta de ahorro' };

// Patrimonio neto = lo que tienes menos lo que debes. Las metas de ahorro se muestran aparte
// (no se suman, para no contar dos veces la plata que ya está en "Tengo").
export function netWorth(accounts) {
  const assets = accounts.filter((a) => a.kind === 'asset').reduce((s, a) => s + a.amount, 0);
  const debts = accounts.filter((a) => a.kind === 'debt').reduce((s, a) => s + a.amount, 0);
  return { assets, debts, net: assets - debts };
}

export function goalProgress(account) {
  if (!account.target) return 0;
  return Math.min(1, account.amount / account.target);
}
