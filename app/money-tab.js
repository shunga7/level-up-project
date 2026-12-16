'use client';

import { useMemo, useState } from 'react';
import { DEFAULT_GOAL, KINDS, formatClp, monthOf, monthSummary } from '../lib/money';

function readGoal() {
  try { return Number(window.localStorage.getItem('lvl_goal')) || DEFAULT_GOAL; } catch { return DEFAULT_GOAL; }
}

export default function MoneyTab({ onGoal, supabase, money, setMoney, setToast, today, tableMissing }) {
  const [kind, setKind] = useState('income');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [goal, setGoal] = useState(readGoal);

  const month = monthOf(today);
  const sum = useMemo(() => monthSummary(money, month), [money, month]);
  const list = useMemo(() => money.filter((m) => monthOf(m.occurred_on) === month), [money, month]);
  const pct = Math.min(1, sum.income / goal);

  async function add() {
    const n = Math.round(Number(amount.replace(/[^\d]/g, '')));
    if (!n) return;
    setBusy(true);
    const { data, error } = await supabase.from('money').insert({ kind, amount: n, note: note.trim() || null, occurred_on: today }).select().single();
    setBusy(false);
    if (error) { setToast({ msg: `No se guardó: ${error.message}`, err: true }); return; }
    setMoney((prev) => [data, ...prev]);
    setAmount('');
    setNote('');
    setToast({ msg: `${KINDS[kind]} guardado: ${formatClp(n)}` });
  }

  async function remove(id) {
    const { error } = await supabase.from('money').delete().eq('id', id);
    if (error) { setToast({ msg: `No se pudo borrar: ${error.message}`, err: true }); return; }
    setMoney((prev) => prev.filter((m) => m.id !== id));
  }

  function changeGoal(v) {
    const n = Number(v.replace(/[^\d]/g, ''));
    setGoal(n || DEFAULT_GOAL);
    try { window.localStorage.setItem('lvl_goal', String(n || DEFAULT_GOAL)); } catch {}
    if (onGoal) onGoal(n || DEFAULT_GOAL);
  }

  return (
    <>
      <h1>Dinero</h1>
      {tableMissing && <div className="card small" style={{ marginTop: 10 }}>Falta correr <b>schema_003.sql</b> en Supabase para guardar movimientos.</div>}
      <div className="card" style={{ marginTop: 12 }}>
        <div className="muted small">Ingresos del mes, meta {formatClp(goal)}</div>
        <div className="level"><span className="num" style={{ fontSize: 40 }}>{formatClp(sum.income)}</span></div>
        <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${pct * 100}%`, background: '#94CC6B' }} /></div>
        <div className="grid2" style={{ marginTop: 12 }}>
          <div><div className="muted small">Gastos</div><b>{formatClp(sum.expense)}</b></div>
          <div><div className="muted small">Ahorro</div><b>{formatClp(sum.saving)}</b></div>
        </div>
        <div className="muted small" style={{ marginTop: 8 }}>Disponible: {formatClp(sum.available)}</div>
      </div>
      <p className="muted small">Esto es solo registro. El XP de Wealth se gana por acciones (postular, trabajar), nunca por la cantidad de plata.</p>

      <h2>Nuevo movimiento</h2>
      <div className="card stack">
        <div className="chips">
          {Object.entries(KINDS).map(([k, t]) => (
            <button key={k} className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{t}</button>
          ))}
        </div>
        <input id="amount" className="field" inputMode="numeric" placeholder="Monto en CLP" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input id="mnote" className="field" placeholder="Nota (opcional)" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn" disabled={busy || !amount} onClick={add}>Guardar</button>
      </div>

      <h2>Este mes</h2>
      {list.length === 0 && <p className="muted small">Todavía no hay movimientos este mes.</p>}
      {list.map((m) => (
        <div key={m.id} className="hist">
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 600 }}>{KINDS[m.kind]} · {formatClp(m.amount)}</div>
            <div className="muted small">{m.occurred_on}{m.note ? ` · ${m.note}` : ''}</div>
          </div>
          <button className="lnk" onClick={() => remove(m.id)}>borrar</button>
        </div>
      ))}

      <h2>Meta mensual</h2>
      <input id="goal" className="field" inputMode="numeric" defaultValue={goal} onBlur={(e) => changeGoal(e.target.value)} />
      <p className="muted small">Se sincroniza con tus otros dispositivos si corriste schema_004.sql.</p>
    </>
  );
}
