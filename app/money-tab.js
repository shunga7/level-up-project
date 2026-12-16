'use client';

import { useMemo, useState } from 'react';
import { ACCOUNT_KINDS, DEFAULT_GOAL, KINDS, formatClp, goalProgress, monthOf, monthSummary, netWorth } from '../lib/money';

function readGoal() {
  try { return Number(window.localStorage.getItem('lvl_goal')) || DEFAULT_GOAL; } catch { return DEFAULT_GOAL; }
}

export default function MoneyTab({ accounts, setAccounts, accountsMissing, onGoal, supabase, money, setMoney, setToast, today, tableMissing }) {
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

      <Accounts supabase={supabase} accounts={accounts} setAccounts={setAccounts} missing={accountsMissing} setToast={setToast} />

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

function Accounts({ supabase, accounts, setAccounts, missing, setToast }) {
  const [kind, setKind] = useState('asset');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const nw = useMemo(() => netWorth(accounts), [accounts]);
  const num = (v) => Math.round(Number(String(v).replace(/[^\d]/g, '')));

  async function add() {
    if (!name.trim()) return;
    setBusy(true);
    const row = { kind, name: name.trim(), amount: num(amount) || 0, target: kind === 'goal' && num(target) ? num(target) : null };
    const { data, error } = await supabase.from('accounts').insert(row).select().single();
    setBusy(false);
    if (error) { setToast({ msg: `No se guardó: ${error.message}`, err: true }); return; }
    setAccounts((prev) => [...prev, data]);
    setName(''); setAmount(''); setTarget('');
  }

  async function update(a, value) {
    const n = num(value);
    if (Number.isNaN(n) || n === a.amount) return;
    const stamp = new Date().toISOString();
    const { error } = await supabase.from('accounts').update({ amount: n, updated_at: stamp }).eq('id', a.id);
    if (error) { setToast({ msg: `No se guardó: ${error.message}`, err: true }); return; }
    setAccounts((prev) => prev.map((x) => (x.id === a.id ? { ...x, amount: n, updated_at: stamp } : x)));
  }

  async function remove(id) {
    const { error } = await supabase.from('accounts').delete().eq('id', id);
    if (error) { setToast({ msg: `No se pudo borrar: ${error.message}`, err: true }); return; }
    setAccounts((prev) => prev.filter((x) => x.id !== id));
  }

  const groups = [['asset', 'Lo que tengo'], ['owed', 'Plata que me deben'], ['debt', 'Lo que yo debo'], ['goal', 'Metas de ahorro']];

  return (
    <>
      <h2>Patrimonio</h2>
      {missing && <div className="card small">Falta correr <b>schema_005.sql</b> en Supabase para guardar esto.</div>}
      <div className="card">
        <div className="muted small">Patrimonio neto (tengo + me deben - debo)</div>
        <div className="level"><span className="num" style={{ fontSize: 40, color: nw.net < 0 ? 'var(--bad)' : 'var(--gold)' }}>{formatClp(nw.net)}</span></div>
        <div className="grid2" style={{ marginTop: 10 }}>
          <div><div className="muted small">Tengo</div><b>{formatClp(nw.assets)}</b></div>
          <div><div className="muted small">Me deben</div><b>{formatClp(nw.owed)}</b></div>
          <div><div className="muted small">Debo</div><b>{formatClp(nw.debts)}</b></div>
        </div>
      </div>
      {groups.map(([k, title]) => {
        const items = accounts.filter((a) => a.kind === k);
        if (items.length === 0) return null;
        return (
          <div key={k} style={{ marginTop: 12 }}>
            <div className="muted small" style={{ marginBottom: 4 }}>{title}</div>
            {items.map((a) => (
              <div key={a.id} className="hist" style={{ alignItems: 'stretch', flexDirection: 'column', gap: 6 }}>
                <div className="row between">
                  <span style={{ fontWeight: 600 }}>{a.name}</span>
                  <button className="lnk" onClick={() => remove(a.id)}>borrar</button>
                </div>
                <div className="row">
                  <input id={`acc-${a.id}`} className="field" inputMode="numeric" defaultValue={a.amount} style={{ padding: 8 }} onBlur={(e) => update(a, e.target.value)} />
                  {a.target ? <span className="muted small" style={{ whiteSpace: 'nowrap' }}>de {formatClp(a.target)}</span> : null}
                </div>
                {a.kind === 'goal' && a.target ? <div className="bar"><i style={{ width: `${goalProgress(a) * 100}%`, background: '#94CC6B' }} /></div> : null}
              </div>
            ))}
          </div>
        );
      })}
      <div className="card stack" style={{ marginTop: 12 }}>
        <div className="chips">
          {Object.entries(ACCOUNT_KINDS).map(([k, t]) => (
            <button key={k} className={`chip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>{t}</button>
          ))}
        </div>
        <input id="accname" className="field" placeholder={kind === 'debt' ? 'A quién le debes' : kind === 'owed' ? 'Quién te debe' : kind === 'goal' ? 'Nombre de la meta' : 'Dónde está (efectivo, banco…)'} value={name} onChange={(e) => setName(e.target.value)} />
        <input id="accamount" className="field" inputMode="numeric" placeholder={kind === 'goal' ? 'Cuánto llevas' : 'Monto en CLP'} value={amount} onChange={(e) => setAmount(e.target.value)} />
        {kind === 'goal' && <input id="acctarget" className="field" inputMode="numeric" placeholder="Monto objetivo" value={target} onChange={(e) => setTarget(e.target.value)} />}
        <button className="btn" disabled={busy || !name.trim()} onClick={add}>Agregar</button>
        <span className="muted small">Actualiza el monto tocándolo cuando cambie. Solo tú ves esto, protegido por tu cuenta.</span>
      </div>
    </>
  );
}
