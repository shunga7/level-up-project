'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getSupabase } from '../lib/supabase';
import MissionsTab from './missions-tab';
import MoneyTab from './money-tab';
import { matchActivity } from '../lib/match';
import { categoryStats, seasonProgress, seasonSummary, titleForLevel } from '../lib/stats';
import CategoryPanels from './panels';
import { currentStreak, missionList } from '../lib/missions';
import {
  ACTIVITIES, CATEGORIES, CUSTOM_LEVELS, FOCUS, activeLogs, categoryTotals, computeAward,
  addDays, daysBetween, globalLevel, globalRankName, rankForXp, toDateString, weekStart,
} from '../lib/xp';

const LOW_KEYS = ['sleep', 'rest', 'english', 'third_lang', 'ranked'];
const DEFAULT_DEPARTURE = '2027-08-23'; // sin confirmar: se cambia en Ajustes
const REASON_TEXT = {
  limit_day: 'tope diario de la actividad',
  limit_week: 'tope semanal de la actividad',
  daily_cap: 'tope diario de la categoría (el exceso vale 25%)',
  retro: 'registro con más de 3 días de atraso (50%)',
};

const QUEUE_KEY = 'lvl_queue';
function readQueue() {
  try { return JSON.parse(window.localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return []; }
}
function writeQueue(q) {
  try { window.localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch {}
}
function newId() {
  return window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.floor(Math.random() * 16); return (c === 'x' ? r : (r % 4) + 8).toString(16); });
}
// Un error de red no trae código de Postgres; los errores del servidor sí.
function isOffline(error) {
  return !error.code && /fetch|network|load failed|internet/i.test(error.message || '');
}

function formulaText(activity, award) {
  if (award.reasons.length === 0) return `${activity.xp} XP base`;
  return `${activity.xp} XP base → ${award.xp} XP: ${award.reasons.map((r) => REASON_TEXT[r] || r).join(', ')}`;
}

function readStored(key, fallback) {
  try { return window.localStorage.getItem(key) || fallback; } catch { return fallback; }
}

function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function Page() {
  const supabase = useMemo(() => getSupabase(), []);
  const [session, setSession] = useState(undefined); // undefined = cargando
  const [logs, setLogs] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [lowEnergy, setLowEnergy] = useState(false);
  const [money, setMoney] = useState([]);
  const [moneyMissing, setMoneyMissing] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [accountsMissing, setAccountsMissing] = useState(false);
  const [more, setMore] = useState('hist');
  const [tab, setTab] = useState('home');
  const [toast, setToast] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dateOn, setDateOn] = useState(toDateString(new Date()));
  const [departure, setDepartureState] = useState(DEFAULT_DEPARTURE);
  const [xpOverrides, setXpOverrides] = useState({});
  const [settingsSynced, setSettingsSynced] = useState(true);
  const [catView, setCatView] = useState(null);
  const settingsRef = useRef({});
  const [settings, setSettings] = useState({});
  const [entries, setEntries] = useState([]);
  const [entriesMissing, setEntriesMissing] = useState(false);

  const focus = settings.focus && settings.focus.length ? settings.focus : FOCUS;
  const activities = useMemo(
    () => [...ACTIVITIES, ...(settings.custom || [])]
      .filter((a) => !(settings.hidden || []).includes(a.key))
      .map((a) => ({ ...a, xp: xpOverrides[a.key] ?? a.xp })),
    [xpOverrides, settings.custom, settings.hidden],
  );

  // Guarda los ajustes en Supabase (sincroniza entre dispositivos) y en el teléfono.
  async function persistSettings(patch) {
    settingsRef.current = { ...settingsRef.current, ...patch };
    setSettings(settingsRef.current);
    try { window.localStorage.setItem('lvl_settings', JSON.stringify(settingsRef.current)); } catch {}
    if (!supabase) return;
    const { error } = await supabase.from('settings').upsert({ data: settingsRef.current, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    setSettingsSynced(!error);
  }
  function setDeparture(v) { setDepartureState(v); persistSettings({ departure: v }); }
  function changeLowEnergy(v) { setLowEnergy(v); persistSettings({ low: v }); }
  function setXpValue(key, value) {
    const next = { ...xpOverrides };
    if (value === null) delete next[key]; else next[key] = value;
    setXpOverrides(next);
    persistSettings({ xp: next });
  }

  function applySettings(d) {
    settingsRef.current = d;
    setSettings(d);
    if (d.departure) setDepartureState(d.departure);
    setLowEnergy(!!d.low);
    setXpOverrides(d.xp || {});
    if (d.goal) { try { window.localStorage.setItem('lvl_goal', String(d.goal)); } catch {} }
  }

  useEffect(() => {
    try { applySettings(JSON.parse(window.localStorage.getItem('lvl_settings') || '{}')); } catch {}
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);

  useEffect(() => {
    if (!supabase) { setSession(null); return undefined; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  const loadLogs = useCallback(async () => {
    if (!supabase) return;
    const { data, error } = await supabase
      .from('logs').select('*')
      .order('occurred_on', { ascending: false })
      .order('created_at', { ascending: false })
      .range(0, 4999);
    if (error) { setToast({ msg: `No pude cargar tus registros: ${error.message}`, err: true }); return; }
    setLogs(data);
    setLoaded(true);
  }, [supabase]);

  const loadExtra = useCallback(async () => {
    if (!supabase) return;
    const t = await supabase.from('tasks').select('*').order('created_at', { ascending: true }).range(0, 999);
    // Si la tabla aún no existe (falta correr schema_002.sql) simplemente no hay cadenas.
    if (!t.error) setTasks(t.data);
    const r = await supabase.from('reviews').select('*').order('week_start', { ascending: false }).range(0, 199);
    if (!r.error) setReviews(r.data);
    const st = await supabase.from('settings').select('data').maybeSingle();
    if (st.error) setSettingsSynced(false);
    else if (st.data) { applySettings(st.data.data || {}); setSettingsSynced(true); }
    const ac = await supabase.from('accounts').select('*').order('created_at', { ascending: true }).range(0, 499);
    if (ac.error) setAccountsMissing(true); else { setAccounts(ac.data); setAccountsMissing(false); }
    const en = await supabase.from('entries').select('*').order('occurred_on', { ascending: false }).order('created_at', { ascending: false }).range(0, 4999);
    if (en.error) setEntriesMissing(true); else { setEntries(en.data); setEntriesMissing(false); }
    const m = await supabase.from('money').select('*').order('occurred_on', { ascending: false }).range(0, 1999);
    if (m.error) setMoneyMissing(true); else { setMoney(m.data); setMoneyMissing(false); }
  }, [supabase]);

  useEffect(() => { if (session) { loadLogs(); loadExtra(); } }, [session, loadLogs, loadExtra]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), toast.err ? 7000 : 6000);
    return () => clearTimeout(t);
  }, [toast]);

  const today = toDateString(new Date());
  const totals = useMemo(() => categoryTotals(logs), [logs]);
  const lvl = useMemo(() => globalLevel(totals), [totals]);
  const todayXp = useMemo(
    () => activeLogs(logs).filter((l) => l.occurred_on === today).reduce((s, l) => s + l.xp_awarded, 0),
    [logs, today],
  );

  // Inserta un registro y lo agrega a la lista. Devuelve la fila, o null si falló.
  // Sin internet, el registro queda en el teléfono y se sube solo al volver la conexión.
  async function insertLog(rawRow, okMsg) {
    const row = { ...rawRow, id: newId() };
    const { data, error } = await supabase.from('logs').insert(row).select().single();
    if (error && isOffline(error)) {
      writeQueue([...readQueue(), row]);
      const local = { ...row, user_id: session.user.id, created_at: new Date().toISOString(), undone_at: null, pending: true };
      setLogs((prev) => [local, ...prev]);
      setToast({ msg: `Sin internet: guardado en el teléfono, se sube solo. ${okMsg}`, undoId: row.id });
      return local;
    }
    if (error) { setToast({ msg: `No se guardó: ${error.message}`, err: true }); return null; }
    setLogs((prev) => [data, ...prev]);
    setToast({ msg: okMsg, undoId: data.id });
    return data;
  }

  const flushQueue = useCallback(async () => {
    if (!supabase) return;
    let queue = readQueue();
    if (queue.length === 0) return;
    for (const row of queue) {
      const { error } = await supabase.from('logs').insert(row);
      if (error && isOffline(error)) return; // sigue sin conexión
      if (!error || error.code === '23505') queue = queue.filter((r) => r.id !== row.id); // subido o ya existía
      else queue = queue.filter((r) => r.id !== row.id); // rechazado por el servidor: no reintentar
    }
    writeQueue(queue);
    await loadLogs();
  }, [supabase, loadLogs]);

  useEffect(() => {
    if (!session) return undefined;
    flushQueue();
    window.addEventListener('online', flushQueue);
    return () => window.removeEventListener('online', flushQueue);
  }, [session, flushQueue]);

  // Enlaces rápidos: /?log=gym registra una actividad al abrir; /?tab=log abre esa pestaña.
  // Sirve para un atajo de iOS que abre la app y registra en un toque.
  const deepDone = useRef(false);
  useEffect(() => {
    if (!session || !loaded || deepDone.current) return;
    deepDone.current = true;
    const p = new URLSearchParams(window.location.search);
    const key = p.get('log');
    const t = p.get('tab');
    if (t && ['home', 'log', 'mis', 'money', 'more'].includes(t)) setTab(t);
    if (key) { setTab('log'); logActivity(key, {}); }
    if (key || t) window.history.replaceState(null, '', window.location.pathname);
  }, [session, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  async function addEntry(type, data) {
    const { data: row, error } = await supabase.from('entries').insert({ type, data, occurred_on: today }).select().single();
    if (error) { setToast({ msg: `No se guardó: ${error.message}`, err: true }); return null; }
    setEntries((prev) => [row, ...prev]);
    return row;
  }
  async function updateEntry(id, data) {
    const { error } = await supabase.from('entries').update({ data }).eq('id', id);
    if (error) { setToast({ msg: `No se guardó: ${error.message}`, err: true }); return; }
    setEntries((prev) => prev.map((e) => (e.id === id ? { ...e, data } : e)));
  }
  async function removeEntry(id) {
    const { error } = await supabase.from('entries').delete().eq('id', id);
    if (error) { setToast({ msg: `No se pudo borrar: ${error.message}`, err: true }); return; }
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  async function save(activity, award, note, label) {
    setBusy(true);
    const row = {
      activity_key: activity.key,
      activity_label: label || activity.label,
      category: activity.category,
      xp_base: activity.xp,
      xp_awarded: award.xp,
      formula: formulaText(activity, award),
      note: note || null,
      occurred_on: dateOn,
    };
    await insertLog(row, award.xp > 0 ? `+${award.xp} XP · ${row.activity_label}` : `Guardado con 0 XP · ${row.activity_label}`);
    setBusy(false);
  }

  function log(activity, opts = {}) {
    if (busy) return;
    const award = computeAward({ activity, logs, occurredOn: dateOn, today, now: new Date() });
    if (award.invalid) { setToast({ msg: 'No se puede registrar en el futuro.', err: true }); return; }
    if (award.needsConfirm && !opts.force) {
      setConfirm({ activity, award, note: opts.note, label: opts.label });
      return;
    }
    save(activity, award, opts.note, opts.label);
  }

  // Registra una actividad por su clave (lo usan las páginas de categoría).
  function logActivity(key, opts = {}) {
    const act = activities.find((a) => a.key === key) || ACTIVITIES.find((a) => a.key === key);
    if (act) log(act, opts);
  }

  async function undo(id) {
    const stamp = new Date().toISOString();
    if (readQueue().some((r) => r.id === id)) { // aún no subido: se descarta del teléfono
      writeQueue(readQueue().filter((r) => r.id !== id));
      setLogs((prev) => prev.filter((l) => l.id !== id));
      setToast({ msg: 'Deshecho.' });
      return;
    }
    const { error } = await supabase.from('logs').update({ undone_at: stamp }).eq('id', id);
    if (error) { setToast({ msg: `No se pudo deshacer: ${error.message}`, err: true }); return; }
    setLogs((prev) => prev.map((l) => (l.id === id ? { ...l, undone_at: stamp } : l)));
    setToast({ msg: 'Deshecho.' });
  }

  if (session === undefined) return <main className="app"><p className="muted">Cargando…</p></main>;
  if (!supabase) return <main className="app"><h1>Falta configuración</h1><p className="muted">Faltan las variables NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en Vercel.</p></main>;
  if (!session) return <Login supabase={supabase} />;

  return (
    <>
      <main className="app">
        {tab === 'home' && (catView ? <CategoryDetail cat={catView} logs={logs} today={today} onBack={() => setCatView(null)}
            ctx={{
              supabase, entries, addEntry, updateEntry, removeEntry, entriesMissing, logs, tasks, setTasks, settings, saveSetting: persistSettings,
              insertLog, undo, logActivity, setToast, today, money, accounts, reviews, rankIndex: rankForXp(totals[catView]).index,
            }} />
          : <Home logs={logs} totals={totals} lvl={lvl} todayXp={todayXp} departure={departure} today={today} loaded={loaded} onOpen={setCatView} onGo={setTab} reviews={reviews} light={settings.light || []} focus={focus} seasonStart={settings.seasonStart || '2026-12-15'} />)}
        {tab === 'log' && <LogTab activities={activities} lowEnergy={lowEnergy} log={log} busy={busy} dateOn={dateOn} setDateOn={setDateOn} today={today} />}
        {tab === 'mis' && (
          <MissionsTab
            supabase={supabase} logs={logs} tasks={tasks} setTasks={setTasks} reviews={reviews} setReviews={setReviews}
            insertLog={insertLog} undo={undo} setToast={setToast} today={today} lowEnergy={lowEnergy} focus={focus} light={settings.light || []}
          />
        )}
        {tab === 'money' && <MoneyTab accounts={accounts} setAccounts={setAccounts} accountsMissing={accountsMissing} onGoal={(n) => persistSettings({ goal: n })} supabase={supabase} money={money} setMoney={setMoney} setToast={setToast} today={today} tableMissing={moneyMissing} />}
        {tab === 'more' && (
          <div className="chips" style={{ marginBottom: 12 }}>
            <button className={`chip${more === 'hist' ? ' on' : ''}`} onClick={() => setMore('hist')}>Historial</button>
            <button className={`chip${more === 'season' ? ' on' : ''}`} onClick={() => setMore('season')}>Temporada</button>
            <button className={`chip${more === 'set' ? ' on' : ''}`} onClick={() => setMore('set')}>Ajustes</button>
          </div>
        )}
        {tab === 'more' && more === 'hist' && <History logs={logs} undo={undo} />}
        {tab === 'more' && more === 'season' && <Season logs={logs} tasks={tasks} reviews={reviews} departure={departure} today={today} seasonStart={settings.seasonStart || '2026-12-15'} />}
        {tab === 'more' && more === 'set' && (
          <Settings
            logs={logs} everything={{ logs, tasks, reviews, money, accounts, entries, settings }} email={session.user.email} departure={departure}
            lowEnergy={lowEnergy}
            setLowEnergy={changeLowEnergy}
            setDeparture={setDeparture}
            xpOverrides={xpOverrides} setXpValue={setXpValue} synced={settingsSynced}
            settings={settings} saveSetting={persistSettings} focus={focus}
            onLogout={() => supabase.auth.signOut()}
          />
        )}
      </main>

      {confirm && (
        <div className="toast" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
          <div>Ya registraste «{confirm.activity.label}» hace {confirm.award.minutesAgo} min. ¿Es otra vez?</div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button onClick={() => setConfirm(null)}>Cancelar</button>
            <button onClick={() => { const c = confirm; setConfirm(null); log(c.activity, { force: true, note: c.note, label: c.label }); }}>Registrar igual</button>
          </div>
        </div>
      )}
      {!confirm && toast && (
        <div className={`toast${toast.err ? ' err' : ''}`}>
          <span>{toast.msg}</span>
          {toast.undoId && <button onClick={() => undo(toast.undoId)}>Deshacer</button>}
        </div>
      )}

      <nav className="nav">
        <div>
          {[['home', 'Home'], ['log', 'Log'], ['mis', 'Misiones'], ['money', 'Dinero'], ['more', 'Más']].map(([k, t]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>
          ))}
        </div>
      </nav>
    </>
  );
}

function Login({ supabase }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) setError(err.message);
  }

  return (
    <main className="app">
      <h1>Level Up</h1>
      <p className="muted">The Road to Ball State · Season 01</p>
      <form className="stack" onSubmit={submit} style={{ marginTop: 24 }}>
        <input id="email" className="field" type="email" autoComplete="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input id="password" className="field" type="password" autoComplete="current-password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {error && <div className="err">{error}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
    </main>
  );
}

function Home({ onOpen, onGo, reviews, light, focus, seasonStart, logs, totals, lvl, todayXp, departure, today, loaded }) {
  const days = daysBetween(today, departure);
  const order = [...focus, ...Object.keys(CATEGORIES).filter((k) => !focus.includes(k))];
  const prog = seasonProgress(seasonStart, departure, today);
  const dailies = missionList(logs, today, focus).filter((m) => m.period === 'day' && !light.includes(m.category));
  const isSunday = new Date(`${today}T12:00:00`).getDay() === 0;
  const needsReview = isSunday && !reviews.some((r) => r.week_start === weekStart(today));
  return (
    <>
      <div className="row between">
        <h1>Level Up</h1>
        {days > 0 && <span className="muted small">{days} días para viajar</span>}
      </div>
      <div className="card" style={{ marginTop: 12 }}>
        <div className="level">
          <span className="num">{lvl.level}</span>
          <div>
            <div style={{ fontFamily: 'var(--head)', fontSize: 20, textTransform: 'uppercase' }}>{globalRankName(lvl.level)} · {titleForLevel(lvl.level)}</div>
            <div className="muted small">Hoy: +{todayXp} XP · racha {currentStreak(logs, today)}</div>
          </div>
        </div>
        <div className="bar" style={{ marginTop: 12 }}><i style={{ width: `${lvl.progress * 100}%`, background: 'var(--gold)' }} /></div>
        <div className="muted small" style={{ marginTop: 6 }}>Nivel global {lvl.level}{lvl.level < 100 ? ` · faltan ${lvl.pointsToNext.toFixed(1)} puntos para el siguiente` : ''}</div>
      </div>
      <div className="card" style={{ marginTop: 10 }}>
        <div className="row between"><span className="muted small">Progreso de la temporada</span><b>{Math.round(prog * 100)}%</b></div>
        <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${prog * 100}%`, background: 'var(--gold)' }} /></div>
      </div>
      {needsReview && (
        <button className="card" style={{ width: '100%', textAlign: 'left', marginTop: 10, borderColor: 'var(--gold)' }} onClick={() => onGo('mis')}>
          <b>Hoy es domingo: toca la revisión semanal</b>
          <div className="muted small">Son 2 minutos y suma 30 XP.</div>
        </button>
      )}
      <h2>Hoy</h2>
      <div className="stack">
        {dailies.map((m) => (
          <button key={m.key} className="card cat" style={{ '--c': CATEGORIES[m.category].color, textAlign: 'left', width: '100%', opacity: m.claimed ? 0.5 : 1 }} onClick={() => onGo('mis')}>
            <div className="row between"><span style={{ fontWeight: 600 }}>{m.label}</span><span className="small" style={{ color: 'var(--c)' }}>+{m.xp}</span></div>
            <div className="muted small">{m.claimed ? 'Cobrada' : m.done ? 'Lista para cobrar' : `${m.progress}/${m.target}`}</div>
          </button>
        ))}
      </div>
      <WeekBars logs={logs} today={today} />
      {!loaded && <p className="muted small">Cargando registros…</p>}
      <h2>Categorías</h2>
      <div className="stack">
        {order.map((k) => {
          const r = rankForXp(totals[k]);
          return (
            <button key={k} className="card cat" onClick={() => onOpen(k)} style={{ '--c': CATEGORIES[k].color, textAlign: 'left', width: '100%' }}>
              <div className="row between">
                <span className="name">{CATEGORIES[k].label}{focus.includes(k) ? ' ★' : ''}{light.includes(k) ? ' · ligero' : ''}</span>
                <span className="rank">{r.name}</span>
              </div>
              <div className="bar" style={{ margin: '8px 0 6px' }}><i style={{ width: `${r.progress * 100}%`, background: CATEGORIES[k].color }} /></div>
              <div className="muted small">{r.xp} XP{r.next ? ` · ${r.next.xp - r.xp} para ${r.next.name}` : ' · rango máximo'}</div>
            </button>
          );
        })}
      </div>
      <p className="muted small">★ categorías foco de estos primeros meses.</p>
    </>
  );
}

function WeekBars({ logs, today }) {
  const days = [];
  for (let i = 6; i >= 0; i -= 1) days.push(addDays(today, -i));
  const xp = days.map((d) => activeLogs(logs).filter((l) => l.occurred_on === d).reduce((sum, l) => sum + l.xp_awarded, 0));
  const max = Math.max(60, ...xp);
  return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="muted small" style={{ marginBottom: 8 }}>XP de los últimos 7 días: {xp.reduce((a, b) => a + b, 0)}</div>
      <div className="row" style={{ alignItems: 'flex-end', height: 70, gap: 6 }}>
        {days.map((d, i) => (
          <div key={d} style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ height: Math.max(3, (xp[i] / max) * 56), background: d === today ? 'var(--gold)' : '#3a4757', borderRadius: 3 }} />
            <div className="muted" style={{ fontSize: 10, marginTop: 3 }}>{['D', 'L', 'M', 'M', 'J', 'V', 'S'][new Date(`${d}T12:00:00`).getDay()]}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LogTab({ activities, lowEnergy, log, busy, dateOn, setDateOn, today }) {
  const [custom, setCustom] = useState(false);
  const [cCat, setCCat] = useState('lifestyle');
  const [cLevel, setCLevel] = useState('medium');
  const [cNote, setCNote] = useState('');
  const [free, setFree] = useState('');
  const [freeMsg, setFreeMsg] = useState('');

  function submitFree(e) {
    e.preventDefault();
    const key = matchActivity(free);
    const act = activities.find((a) => a.key === key);
    if (!act) { setFreeMsg('No entendí. Usa un botón o Custom.'); return; }
    setFreeMsg('');
    log(act, { note: free.trim() });
    setFree('');
  }

  function submitCustom() {
    const lv = CUSTOM_LEVELS.find((l) => l.key === cLevel);
    const label = cNote.trim() || 'Custom';
    log({ key: `custom_${lv.key}`, label, category: cCat, xp: lv.xp }, { note: cNote.trim(), label });
    setCNote('');
    setCustom(false);
  }

  return (
    <>
      <h1>Quick Log</h1>
      {lowEnergy && <p className="muted small">Modo energía baja: solo lo liviano. Con una cosa chica ya cumples.</p>}
      <div className="row" style={{ margin: '12px 0' }}>
        <label className="muted small" htmlFor="day">Fecha</label>
        <input id="day" className="field" type="date" max={today} value={dateOn} onChange={(e) => setDateOn(e.target.value || today)} style={{ width: 'auto', padding: 8 }} />
        {dateOn !== today && <button className="chip" onClick={() => setDateOn(today)}>Hoy</button>}
      </div>
      <form className="row" onSubmit={submitFree} style={{ marginBottom: 12 }}>
        <input id="free" className="field" placeholder="Escribe: hice gym, estudié chino…" value={free} onChange={(e) => setFree(e.target.value)} />
        <button className="btn" disabled={!free.trim() || busy}>OK</button>
      </form>
      {freeMsg && <div className="err" style={{ marginBottom: 10 }}>{freeMsg}</div>}
      <div className="grid2">
        {(lowEnergy ? activities.filter((a) => LOW_KEYS.includes(a.key)) : activities).map((a) => (
          <button key={a.key} className="act" style={{ '--c': CATEGORIES[a.category].color }} disabled={busy} onClick={() => log(a)}>
            <span className="t">{a.label}</span>
            <span className="x">{CATEGORIES[a.category].label} · +{a.xp}</span>
          </button>
        ))}
        <button className="act" style={{ '--c': '#c8aa6e' }} onClick={() => setCustom((v) => !v)}>
          <span className="t">Custom</span>
          <span className="x">Otra cosa</span>
        </button>
      </div>
      {custom && (
        <div className="card stack" style={{ marginTop: 12 }}>
          <input id="cnote" className="field" placeholder="¿Qué hiciste?" value={cNote} onChange={(e) => setCNote(e.target.value)} />
          <div className="chips">
            {Object.entries(CATEGORIES).map(([k, c]) => (
              <button key={k} className={`chip${cCat === k ? ' on' : ''}`} onClick={() => setCCat(k)}>{c.label}</button>
            ))}
          </div>
          <div className="chips">
            {CUSTOM_LEVELS.map((l) => (
              <button key={l.key} className={`chip${cLevel === l.key ? ' on' : ''}`} onClick={() => setCLevel(l.key)}>{l.label} · {l.xp} XP</button>
            ))}
          </div>
          <button className="btn" disabled={busy || !cNote.trim()} onClick={submitCustom}>Registrar</button>
        </div>
      )}
      <p className="muted small" style={{ marginTop: 16 }}>Hay topes diarios y semanales para que sumar XP signifique algo. Cada registro guarda cómo se calculó su XP; míralo en Historial.</p>
    </>
  );
}

function History({ logs, undo }) {
  const [filter, setFilter] = useState('all');
  const groups = useMemo(() => {
    const map = new Map();
    logs.filter((l) => filter === 'all' || l.category === filter).forEach((l) => { if (!map.has(l.occurred_on)) map.set(l.occurred_on, []); map.get(l.occurred_on).push(l); });
    return [...map.entries()];
  }, [logs, filter]);
  const [open, setOpen] = useState(null);

  return (
    <>
      <h1>Historial</h1>
      <div className="chips" style={{ margin: '10px 0' }}>
        <button className={`chip${filter === 'all' ? ' on' : ''}`} onClick={() => setFilter('all')}>Todo</button>
        {Object.entries(CATEGORIES).map(([k, c]) => (
          <button key={k} className={`chip${filter === k ? ' on' : ''}`} onClick={() => setFilter(k)}>{c.label}</button>
        ))}
      </div>
      {groups.length === 0 && <p className="muted">Todavía no hay registros. Haz el primero en Log.</p>}
      {groups.map(([day, items]) => (
        <div key={day}>
          <div className="day">{day} · {items.filter((l) => !l.undone_at).reduce((s, l) => s + l.xp_awarded, 0)} XP</div>
          {items.map((l) => (
            <div key={l.id}>
              <div className={`hist${l.undone_at ? ' undone' : ''}`}>
                <button style={{ background: 'none', border: 0, textAlign: 'left', padding: 0, flex: 1 }} onClick={() => setOpen(open === l.id ? null : l.id)}>
                  <div style={{ fontWeight: 600 }}>{l.activity_label}</div>
                  <div className="small" style={{ color: CATEGORIES[l.category]?.color }}>{CATEGORIES[l.category]?.label} · +{l.xp_awarded} XP</div>
                </button>
                {!l.undone_at && <button className="lnk" onClick={() => undo(l.id)}>deshacer</button>}
              </div>
              {open === l.id && <div className="muted small" style={{ padding: '6px 0 10px' }}>{l.formula}{l.note ? ` · «${l.note}»` : ''}</div>}
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

function Settings({ settings, saveSetting, focus, logs, everything, email, departure, setDeparture, lowEnergy, setLowEnergy, xpOverrides, setXpValue, synced, onLogout }) {
  function exportJson() {
    download(`level-up-${toDateString(new Date())}.json`, JSON.stringify({ exported_at: new Date().toISOString(), ...everything }, null, 2), 'application/json');
  }
  function exportCsv() {
    const cols = ['occurred_on', 'created_at', 'activity_key', 'activity_label', 'category', 'xp_base', 'xp_awarded', 'formula', 'note', 'undone_at'];
    const text = [cols.join(','), ...logs.map((l) => cols.map((c) => csvCell(l[c])).join(','))].join('\n');
    download(`level-up-${toDateString(new Date())}.csv`, text, 'text/csv');
  }

  return (
    <>
      <h1>Ajustes</h1>
      <h2>Fecha de viaje</h2>
      <input id="departure" className="field" type="date" value={departure} onChange={(e) => e.target.value && setDeparture(e.target.value)} />
      <p className="muted small">Fecha de ejemplo: cámbiala por la real. Se guarda solo en este dispositivo.</p>
      <h2>Modo energía baja</h2>
      <button className={`chip${lowEnergy ? ' on' : ''}`} onClick={() => setLowEnergy(!lowEnergy)}>{lowEnergy ? 'Activado' : 'Desactivado'}</button>
      <p className="muted small">Muestra solo actividades livianas y pausa las misiones semanales. Úsalo en semanas pesadas, sin culpa.</p>
      <h2>Categorías en foco</h2>
      <p className="muted small">Van primero en Home y cuentan para la misión diaria de foco. Elige las que quieras (mínimo 1).</p>
      <div className="chips">
        {Object.entries(CATEGORIES).map(([k, c]) => (
          <button key={k} className={`chip${focus.includes(k) ? ' on' : ''}`} onClick={() => {
            const next = focus.includes(k) ? focus.filter((x) => x !== k) : [...focus, k];
            if (next.length) saveSetting({ focus: next });
          }}>{c.label}</button>
        ))}
      </div>
      <h2>Temporada</h2>
      <div className="muted small">Inicio de la temporada</div>
      <input id="seasonStart" className="field" type="date" defaultValue={settings.seasonStart || '2026-12-15'} onBlur={(e) => e.target.value && saveSetting({ seasonStart: e.target.value })} />
      <ActivityEditor settings={settings} saveSetting={saveSetting} />
      <h2>Valores de XP</h2>
      <p className="muted small">Cambian solo los registros nuevos; el historial conserva lo que valía cuando lo hiciste.</p>
      <div className="stack">
        {ACTIVITIES.map((a) => (
          <div key={a.key} className="row between">
            <span style={{ color: CATEGORIES[a.category].color }}>{a.label}</span>
            <span className="row">
              <input id={`xp-${a.key}`} className="field" type="number" min="0" max="100" inputMode="numeric" style={{ width: 72, padding: 8 }}
                defaultValue={xpOverrides[a.key] ?? a.xp}
                onBlur={(e) => {
                  const n = Math.max(0, Math.min(100, Math.round(Number(e.target.value))));
                  if (Number.isNaN(n)) return;
                  setXpValue(a.key, n === a.xp ? null : n);
                }} />
              {xpOverrides[a.key] !== undefined && <button className="lnk" style={{ background: 'none', border: 0, color: 'var(--muted)', textDecoration: 'underline' }} onClick={() => { setXpValue(a.key, null); const el = document.getElementById(`xp-${a.key}`); if (el) el.value = a.xp; }}>reset</button>}
            </span>
          </div>
        ))}
      </div>
      {!synced && <p className="err small">Los ajustes se guardan solo en este dispositivo. Falta correr schema_004.sql en Supabase para sincronizarlos.</p>}
      <h2>Tus datos</h2>
      <div className="grid2">
        <button className="btn ghost" onClick={exportJson}>Exportar JSON</button>
        <button className="btn ghost" onClick={exportCsv}>Exportar CSV</button>
      </div>
      <p className="muted small">{logs.length} registros en total, incluidos los deshechos.</p>
      <h2>Cuenta</h2>
      <p className="muted small">{email}</p>
      <button className="btn ghost" onClick={onLogout}>Cerrar sesión</button>
    </>
  );
}

function CategoryDetail({ ctx, cat, logs, today, onBack }) {
  const c = CATEGORIES[cat];
  const st = useMemo(() => categoryStats(logs, cat, today), [logs, cat, today]);
  const r = rankForXp(st.total);
  const max = Math.max(30, ...st.last14.map((d) => d.xp));
  const recent = useMemo(() => activeLogs(logs).filter((l) => l.category === cat).slice(0, 8), [logs, cat]);
  return (
    <>
      <button className="chip" onClick={onBack}>← Volver</button>
      <h1 style={{ color: c.color, marginTop: 12 }}>{c.label}</h1>
      {(() => {
        const light = ctx.settings.light || [];
        const on = light.includes(cat);
        return (
          <div style={{ marginTop: 8 }}>
            <button className={`chip${on ? ' on' : ''}`} onClick={() => ctx.saveSetting({ light: on ? light.filter((x) => x !== cat) : [...light, cat] })}>Modo ligero: {on ? 'activado' : 'desactivado'}</button>
            <div className="muted small" style={{ marginTop: 4 }}>Solo registro, sin presión: sus misiones se ocultan.</div>
          </div>
        );
      })()}
      <div className="card" style={{ marginTop: 10, borderLeft: `3px solid ${c.color}` }}>
        <div className="row between"><b>{r.name}</b><span className="muted small">{r.xp} XP</span></div>
        <div className="bar" style={{ margin: '8px 0' }}><i style={{ width: `${r.progress * 100}%`, background: c.color }} /></div>
        <div className="muted small">{r.next ? `${r.next.xp - r.xp} XP para ${r.next.name}` : 'Rango máximo'} · {st.count} registros · {st.activeDays} días activos</div>
      </div>
      <CategoryPanels cat={cat} ctx={ctx} />
      <h2>Últimos 14 días</h2>
      <div className="card">
        <div className="row" style={{ alignItems: 'flex-end', height: 70, gap: 3 }}>
          {st.last14.map((d) => (
            <div key={d.day} style={{ flex: 1, height: Math.max(3, (d.xp / max) * 64), background: d.xp ? c.color : '#2a3441', borderRadius: 2 }} title={`${d.day}: ${d.xp} XP`} />
          ))}
        </div>
      </div>
      <h2>Qué te da más XP</h2>
      {st.activities.length === 0 && <p className="muted small">Todavía no hay registros en esta categoría.</p>}
      {st.activities.map((a) => (
        <div key={a.label} className="hist"><span>{a.label}</span><span className="muted small">{a.count}× · {a.xp} XP</span></div>
      ))}
      <h2>Reciente</h2>
      {recent.map((l) => (
        <div key={l.id} className="hist"><span>{l.activity_label}</span><span className="muted small">{l.occurred_on} · +{l.xp_awarded}</span></div>
      ))}
    </>
  );
}

function Season({ tasks, seasonStart, logs, reviews, departure, today }) {
  const sm = useMemo(() => seasonSummary(logs, today), [logs, today]);
  const days = daysBetween(today, departure);
  const rows = [
    ['XP total', sm.totalXp],
    ['Nivel global', sm.level],
    ['Mejor rango', sm.bestRank],
    ['Racha actual', `${sm.streak} días`],
    ['Mejor racha', `${sm.bestStreak} días`],
    ['Días con actividad', sm.activeDays],
    ['Logros', `${sm.unlocked}/${sm.achievements}`],
    ['Bosses vencidos', tasks.filter((t) => t.chain_key === 'boss' && t.done_at).length],
  ];
  return (
    <>
      <h1>Season 01</h1>
      <p className="muted small">The Road to Ball State · desde {seasonStart}{days > 0 ? ` · faltan ${days} días` : ''}</p>
      <p className="muted small">Título: <b>{titleForLevel(sm.level)}</b></p>
      <div className="card" style={{ marginTop: 10 }}>
        {rows.map(([k, v]) => (
          <div key={k} className="row between" style={{ padding: '6px 0' }}><span className="muted">{k}</span><b>{v}</b></div>
        ))}
      </div>
      <div className="card" style={{ marginTop: 10 }}>
        <b>Season 02: Freshman Year</b>
        <div className="muted small">Empieza cuando llegues a Ball State. Tu nivel, tus logros y tu historial pasan con tu perfil.</div>
      </div>
      <h2>Cómo te sentiste cada semana</h2>
      {reviews.length === 0 && <p className="muted small">Cuando hagas tu primera revisión semanal aparece aquí.</p>}
      {reviews.slice(0, 10).map((r) => (
        <div key={r.id} className="hist">
          <span>{r.week_start}</span>
          <span><b>{r.satisfaction}/10</b>{r.next_step ? <span className="muted small"> · {r.next_step}</span> : null}</span>
        </div>
      ))}
    </>
  );
}

// Crear actividades propias o esconder las que no uses.
function ActivityEditor({ settings, saveSetting }) {
  const hidden = settings.hidden || [];
  const custom = settings.custom || [];
  const [label, setLabel] = useState('');
  const [cat, setCat] = useState('lifestyle');
  const [xp, setXp] = useState('15');

  function add() {
    const n = Math.max(1, Math.min(100, Math.round(Number(xp)) || 15));
    saveSetting({ custom: [...custom, { key: `c_${Date.now()}`, label: label.trim(), category: cat, xp: n, maxPerDay: 1 }] });
    setLabel('');
  }

  return (
    <>
      <h2>Actividades</h2>
      <p className="muted small">Esconde las que no uses o crea las tuyas. Las actividades escondidas dejan de salir en Log; el historial no cambia.</p>
      <div className="stack">
        {[...ACTIVITIES, ...custom].map((a) => (
          <label key={a.key} className="row between">
            <span style={{ color: CATEGORIES[a.category].color }}>{a.label}{a.key.startsWith('c_') ? ' (tuya)' : ''}</span>
            <input type="checkbox" checked={!hidden.includes(a.key)} style={{ width: 20, height: 20 }}
              onChange={() => saveSetting({ hidden: hidden.includes(a.key) ? hidden.filter((x) => x !== a.key) : [...hidden, a.key] })} />
          </label>
        ))}
      </div>
      <div className="card stack" style={{ marginTop: 10 }}>
        <input id="newact" className="field" placeholder="Nueva actividad (ej. Leer 30 minutos)" value={label} onChange={(e) => setLabel(e.target.value)} />
        <div className="chips">{Object.entries(CATEGORIES).map(([k, c]) => <button key={k} className={`chip${cat === k ? ' on' : ''}`} onClick={() => setCat(k)}>{c.label}</button>)}</div>
        <div className="row"><span className="muted small">XP</span><input id="newxp" className="field" type="number" min="1" max="100" value={xp} onChange={(e) => setXp(e.target.value)} style={{ width: 80 }} /></div>
        <button className="btn" disabled={!label.trim()} onClick={add}>Crear actividad</button>
      </div>
    </>
  );
}
